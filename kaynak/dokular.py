# Zemin dokulari: Blender icinde calisir. Her doku, kenarlari birbirine saran gercek geometriden (ot, yaprak, tas) tepeden cizilir.
# Blender'in metin duzenleyicisinde: exec(open("dokular.py", encoding="utf-8").read()); draw("cim")
import math
import os

import bpy
import numpy as np

T = 2.0        # karonun gercekteki boyu
EDGE = .22     # kenardan tasan parcalarin karsi tarafta tekrarlandigi pay


def linear(text):
    c = np.array([int(text[i:i + 2], 16) for i in (1, 3, 5)]) / 255
    return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)


def lattice(cells, seed, channels=1):
    return np.random.default_rng(seed).random((cells, cells, channels))


def noise(x, y, cells, seed):
    """Karo boyunca tekrar eden yumusak gurultu, 0..1."""
    grid = lattice(cells, seed)[..., 0]
    u, v = x / T * cells, y / T * cells
    i, j = np.floor(u).astype(int), np.floor(v).astype(int)
    a, b = u - i, v - j
    a, b = a * a * (3 - 2 * a), b * b * (3 - 2 * b)
    at = lambda p, q: grid[(i + p) % cells, (j + q) % cells]
    return (at(0, 0) * (1 - a) + at(1, 0) * a) * (1 - b) + (at(0, 1) * (1 - a) + at(1, 1) * a) * b


def fbm(x, y, cells, seed, octaves=4):
    total, weight = 0, 0
    for k in range(octaves):
        total = total + noise(x, y, cells * 2 ** k, seed + k * 17) * .5 ** k
        weight += .5 ** k
    return total / weight


def cracks(x, y, cells, seed, jitter=.9):
    """Hucre desenleri: en yakin iki noktaya uzaklik ve hucre numarasi (0..1)."""
    points = lattice(cells, seed, 3)
    u, v = x / T * cells, y / T * cells
    i, j = np.floor(u).astype(int), np.floor(v).astype(int)
    first = np.full(x.shape, 9.0)
    second = np.full(x.shape, 9.0)
    label = np.zeros(x.shape)
    for p in (-1, 0, 1):
        for q in (-1, 0, 1):
            cell = points[(i + p) % cells, (j + q) % cells]
            d = np.hypot(i + p + .5 + (cell[..., 0] - .5) * jitter - u, j + q + .5 + (cell[..., 1] - .5) * jitter - v)
            closer = d < first
            second = np.where(closer, first, np.minimum(second, d))
            label = np.where(closer, cell[..., 2], label)
            first = np.where(closer, d, first)
    return first, second, label


def facets(x, y, cells, seed, tilt=1.0, jitter=1.1):
    """Egik kirik yuzler: her hucre baska yone yatan bir duzlem; ust uste gelenlerin en yuksegi gorunur."""
    points = lattice(cells, seed, 5)
    u, v = x / T * cells, y / T * cells
    i, j = np.floor(u).astype(int), np.floor(v).astype(int)
    top = np.full(x.shape, -9.0)
    for p in range(-2, 3):
        for q in range(-2, 3):
            cell = points[(i + p) % cells, (j + q) % cells]
            du = u - (i + p + .5 + (cell[..., 0] - .5) * jitter)
            dv = v - (j + q + .5 + (cell[..., 1] - .5) * jitter)
            away = np.hypot(du, dv)
            plane = cell[..., 2] * .60 + tilt * ((cell[..., 3] - .5) * du + (cell[..., 4] - .5) * dv) * 1.2 - 1.9 * np.maximum(away - .12, 0) ** 1.15
            top = np.maximum(top, plane)
    return np.maximum(top + .75, 0) / 1.45


def mix(a, b, k):
    return a + (b - a) * np.asarray(k)[..., None]


class Tile:
    def __init__(self, seed):
        self.rnd = np.random.default_rng(seed)
        self.v, self.f, self.c = [], [], []
        self.count = 0
        self.height = None

    def add(self, v, f, c):
        self.v.append(v)
        self.f.append(np.asarray(f) + self.count)
        self.c.append(np.clip(c, 0, 1))
        self.count += len(v)

    def ground(self, height, colour, n=460):
        """height(x, y) ve colour(x, y, z): zeminin kendisi."""
        self.height = height
        axis = np.linspace(-EDGE, T + EDGE, n)
        x, y = np.meshgrid(axis, axis, indexing="ij")
        z = height(x, y)
        at = np.arange(n * n).reshape(n, n)
        f = np.column_stack([at[:-1, :-1].ravel(), at[1:, :-1].ravel(), at[1:, 1:].ravel(), at[:-1, 1:].ravel()])
        self.add(np.stack([x, y, z], -1).reshape(-1, 3), np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]]), colour(x, y, z).reshape(-1, 3))

    def spread(self, shapes, f, colours, where, lift=0.0):
        """shapes: (adet, kose, 3) yerel parcalar; where: (adet, 2) konumlar. Kenardakiler karsi kenarda da durur."""
        z = self.height(where[:, 0], where[:, 1]) + lift
        for sx in (-T, 0, T):
            for sy in (-T, 0, T):
                p = where + [sx, sy]
                inside = (p > -EDGE).all(1) & (p < T + EDGE).all(1)
                if not inside.any():
                    continue
                v = shapes[inside] + np.column_stack([p[inside], z[inside]])[:, None]
                n, k = v.shape[:2]
                faces = (np.asarray(f)[None] + np.arange(n)[:, None, None] * k).reshape(-1, 3)
                c = np.broadcast_to(colours[inside] if colours.ndim == 3 else colours[inside][:, None], (n, k, 3))
                self.add(v.reshape(-1, 3), faces, c.reshape(-1, 3))

    def spots(self, count, mask=None):
        p = self.rnd.random((count, 2)) * T
        if mask is not None:
            p = p[self.rnd.random(count) < mask(p[:, 0], p[:, 1])]
        return p

    def tones(self, names, count, spread=.16):
        table = np.array([linear(n) for n in names])
        return table[self.rnd.integers(0, len(table), count)] * self.rnd.uniform(1 - spread, 1 + spread, (count, 1))

    def grass(self, count, height, wide, tones, bend=.7, mask=None):
        where = self.spots(count, mask)
        n = len(where)
        r = self.rnd
        a = r.uniform(0, math.tau, n)
        h = height * r.uniform(.55, 1.25, n)
        out = np.column_stack([np.cos(a), np.sin(a), np.zeros(n)])
        side = np.column_stack([-np.sin(a), np.cos(a), np.zeros(n)]) * (wide * r.uniform(.7, 1.3, n))[:, None]
        up = np.array([0, 0, 1.0])
        lean = (bend * h * r.uniform(.6, 1.3, n))[:, None]
        rows = []
        for t in (0, .35, .7):
            middle = out * lean * t ** 1.6 + up * (h * t * (1 - .28 * t))[:, None]
            rows += [middle - side * (1 - .45 * t), middle + side * (1 - .45 * t)]
        rows.append(out * lean + up * (h * .72)[:, None])
        shape = np.stack(rows, 1)
        faces = [(0, 1, 3), (0, 3, 2), (2, 3, 5), (2, 5, 4), (4, 5, 6)]
        tone = self.tones(tones, n)
        shade = np.array([.34, .34, .75, .75, 1.05, 1.05, 1.28])
        self.spread(shape, faces, tone[:, None] * shade[None, :, None], where, -.004)

    def leaves(self, count, size, tones, mask=None, lift=.012, tilt=.5):
        where = self.spots(count, mask)
        n = len(where)
        r = self.rnd
        outline = np.array([(-1, 0, 0), (-.45, .42, .10), (.25, .46, .12), (1.05, 0, .02), (.25, -.46, .12), (-.45, -.42, .10), (-.4, 0, 0), (.3, 0, 0)])
        faces = [(0, 6, 1), (6, 7, 2), (6, 2, 1), (7, 3, 2), (0, 5, 6), (6, 5, 4), (6, 4, 7), (7, 4, 3)]
        scale = size * r.uniform(.6, 1.25, n)
        turn = rotations(r.normal(0, tilt, n), r.normal(0, tilt, n), r.uniform(0, math.tau, n))
        shape = np.einsum("nij,kj->nki", turn, outline) * scale[:, None, None]
        tone = self.tones(tones, n, .25)
        shade = np.array([.7, 1, 1.05, .85, 1.05, 1, .62, .62])
        self.spread(shape, faces, tone[:, None] * shade[None, :, None], where, lift + r.uniform(0, lift, n))

    def stones(self, count, size, tones, mask=None, sink=.35, flat=.62, small=.35):
        where = self.spots(count, mask)
        n = len(where)
        r = self.rnd
        base, faces = ball(2)
        scale = size * (small + (1 - small) * r.random(n) ** 2.2)
        lumps = 1 + .16 * r.normal(size=(n, len(base), 1))
        squash = np.stack([r.uniform(.75, 1.25, n), r.uniform(.75, 1.1, n), flat * r.uniform(.7, 1.2, n)], 1)
        turn = rotations(r.normal(0, .2, n), r.normal(0, .2, n), r.uniform(0, math.tau, n))
        shape = np.einsum("nij,nkj->nki", turn, base[None] * lumps * squash[:, None]) * scale[:, None, None]
        self.spread(shape, faces, self.tones(tones, n, .2), where, scale * flat * (1 - 2 * sink) * .5)

    def twigs(self, count, length, thick, tones, mask=None):
        where = self.spots(count, mask)
        n = len(where)
        r = self.rnd
        ring = np.array([(0, math.cos(k * math.tau / 5), math.sin(k * math.tau / 5)) for k in range(5)])
        rows = []
        for t, w in ((-.5, 1), (-.1, .9), (.25, .75), (.5, .3)):
            rows.append(ring * [0, thick * w, thick * w] + [length * t, 0, 0])
        base = np.concatenate(rows)
        faces = [(a * 5 + k, a * 5 + (k + 1) % 5, a * 5 + 5 + k) for a in range(3) for k in range(5)] + [(a * 5 + (k + 1) % 5, a * 5 + 5 + (k + 1) % 5, a * 5 + 5 + k) for a in range(3) for k in range(5)]
        shape = np.broadcast_to(base, (n, *base.shape)) * r.uniform(.5, 1.3, (n, 1, 1))
        bend = r.normal(0, .35, n)
        shape = shape + np.stack([np.zeros((n, len(base))), bend[:, None] * shape[..., 0] ** 2 / length, np.zeros((n, len(base)))], -1)
        turn = rotations(np.zeros(n), r.normal(0, .08, n), r.uniform(0, math.tau, n))
        self.spread(np.einsum("nij,nkj->nki", turn, shape), faces, self.tones(tones, n, .25), where, thick * 1.2)


def rotations(ax, ay, az):
    cx, sx, cy, sy, cz, sz = np.cos(ax), np.sin(ax), np.cos(ay), np.sin(ay), np.cos(az), np.sin(az)
    return np.array([[cz * cy, cz * sy * sx - sz * cx, cz * sy * cx + sz * sx], [sz * cy, sz * sy * sx + cz * cx, sz * sy * cx - cz * sx], [-sy, cy * sx, cy * cx]]).transpose(2, 0, 1)


def ball(detail):
    g = (1 + 5 ** .5) / 2
    v = [(-1, g, 0), (1, g, 0), (-1, -g, 0), (1, -g, 0), (0, -1, g), (0, 1, g), (0, -1, -g), (0, 1, -g), (g, 0, -1), (g, 0, 1), (-g, 0, -1), (-g, 0, 1)]
    f = [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]
    v = [np.array(p) / np.linalg.norm(p) for p in v]
    for _ in range(detail - 1):
        seen, out = {}, []
        def half(a, b):
            key = (min(a, b), max(a, b))
            if key not in seen:
                m = v[a] + v[b]
                v.append(m / np.linalg.norm(m))
                seen[key] = len(v) - 1
            return seen[key]
        for a, b, c in f:
            p, q, r = half(a, b), half(b, c), half(c, a)
            out += [(a, p, r), (b, q, p), (c, r, q), (p, q, r)]
        f = out
    return np.array(v), f


# ------------------------------------------------------------------ dokular

def cim(t):
    t.ground(lambda x, y: .05 * fbm(x, y, 4, 1), lambda x, y, z: mix(linear("#2c3a16"), linear("#4a4422"), noise(x, y, 7, 5) ** 2))
    t.grass(15000, .10, .0062, ("#5f8a2c", "#6f9a34", "#4f7a28", "#7fa440"), .8)
    t.grass(3800, .13, .0056, ("#86ac48", "#97b356", "#6d9438"), .9, lambda x, y: noise(x, y, 5, 8) ** 1.5)
    t.leaves(300, .017, ("#6f9a34", "#88ae4a"), None, .05)


def cim_guz(t):
    t.ground(lambda x, y: .05 * fbm(x, y, 4, 1), lambda x, y, z: mix(linear("#3f3518"), linear("#584626"), noise(x, y, 7, 5)))
    t.grass(13500, .10, .0060, ("#a08a3a", "#b39848", "#8a7c34", "#8f8c3c"), .85)
    t.grass(3500, .13, .0055, ("#c2a659", "#cdb068", "#9d9444"), .9, lambda x, y: noise(x, y, 5, 8))
    t.leaves(520, .034, ("#b5642a", "#c9812f", "#9c4a22", "#c79a3e"), lambda x, y: noise(x, y, 4, 3) ** 1.4, .055)


def bozkir(t):
    # Catlaklar yalniz kuruyup buzusmus duzluklerde gorunur.
    def split(x, y):
        a, b, _ = cracks(x + .06 * noise(x, y, 12, 3), y, 11, 4, 1.0)
        return np.clip(1 - (b - a) * 9, 0, 1) * np.clip(noise(x, y, 4, 12) * 4 - 2.4, 0, 1)
    t.ground(lambda x, y: .06 * fbm(x, y, 5, 2, 5) + .010 * fbm(x, y, 34, 8, 2) - .016 * split(x, y), lambda x, y, z: mix(mix(linear("#c0a072"), linear("#a07c54"), np.clip(fbm(x, y, 7, 9, 5) * 1.9 - .45, 0, 1)), linear("#5d4630"), split(x, y) * .8), 620)
    t.stones(1700, .018, ("#b09674", "#96765a", "#c9b08a"))
    t.stones(120, .045, ("#a68a68", "#8c6e52"), None, .5)
    t.grass(3000, .10, .0052, ("#b8a25c", "#a58e4c", "#8f8648"), 1.0, lambda x, y: np.clip(noise(x, y, 5, 6) * 2.6 - 1.3, 0, 1))


def kar(t):
    t.ground(lambda x, y: .10 * fbm(x, y, 3, 1, 3) + .010 * fbm(x + .4 * noise(x, y, 4, 7), y, 22, 2, 2), lambda x, y, z: mix(linear("#dfe8f2"), linear("#f6f9fc"), fbm(x, y, 6, 4)))
    t.stones(2600, .0055, ("#f4f8fc", "#ffffff"), None, .3)


def orman(t):
    t.ground(lambda x, y: .09 * fbm(x, y, 4, 1), lambda x, y, z: mix(linear("#2e2214"), linear("#4a3a24"), fbm(x, y, 9, 2)))
    t.leaves(5200, .036, ("#5a4224", "#6e5230", "#4a3a1e", "#7a6236", "#55602a"), None, .014)
    t.leaves(900, .034, ("#5f7a30", "#74903c", "#8a6a34"), None, .035)
    t.twigs(170, .20, .0060, ("#4a3826", "#5e4a32", "#3a2c1e"))
    t.grass(3200, .10, .0065, ("#4f7a2c", "#628e38", "#3f6626"), .9, lambda x, y: np.clip(noise(x, y, 5, 6) * 2.6 - 1.2, 0, 1))
    t.stones(90, .035, ("#6f6a60", "#57584a"))


def orman_guz(t):
    t.ground(lambda x, y: .09 * fbm(x, y, 4, 1), lambda x, y, z: mix(linear("#33230f"), linear("#4e3820"), fbm(x, y, 9, 2)))
    t.leaves(6800, .040, ("#a84f1e", "#c26a26", "#8a3a18", "#c98f34", "#6e4a22", "#b03e1c"), None, .018)
    t.leaves(1500, .038, ("#d6963a", "#d0622a", "#dbb04e"), None, .045)
    t.twigs(150, .20, .0060, ("#4a3826", "#5e4a32"))
    t.grass(900, .10, .0060, ("#8f8c3c", "#7a7a34"), .9, lambda x, y: np.clip(noise(x, y, 5, 6) * 2.2 - 1.2, 0, 1))


def rock(t, dark, mid, light, seed, relief=.34, moss=None):
    def height(x, y):
        bend = .20 * fbm(x, y, 4, seed + 3)
        big = facets(x + bend, y + bend * .7, 4, seed, 1.3)
        small = facets(x + bend * .5, y - bend * .4, 11, seed + 9, 1.5)
        shelf = big * 5
        shelf = (np.floor(shelf) + np.clip((shelf % 1) * 2.2, 0, 1)) / 5
        return relief * (.60 * big + .30 * shelf + .26 * small + .20 * fbm(x, y, 8, seed + 5, 5))
    def colour(x, y, z):
        c = mix(linear(mid), linear(light), np.clip(fbm(x, y, 10, seed + 1) * 1.7 - .4, 0, 1))
        c = mix(c, linear(dark), np.clip(1.15 - z / relief * 1.6, 0, 1) * .75)
        c = c * (.86 + .28 * noise(x + .3 * fbm(x, y, 4, seed), y * 1, 26, seed + 6))[..., None]
        if moss:
            c = mix(c, linear(moss), np.clip(noise(x, y, 6, seed + 2) * 3.2 - 1.9, 0, 1) * .8)
        return c
    t.ground(height, colour, 620)
    t.stones(420, .017, (mid, light))
    t.stones(36, .050, (mid, light), None, .5)


def kaya(t):
    rock(t, "#3f3c3a", "#7d7870", "#a39c90", 21, moss="#5a6a34")


def kaya_kizil(t):
    rock(t, "#5a3422", "#a56a48", "#c99468", 31)


def kaya_kara(t):
    rock(t, "#1d1a1c", "#413a3c", "#5d5450", 41)


def cakil(t):
    t.ground(lambda x, y: .08 * fbm(x, y, 5, 1), lambda x, y, z: mix(linear("#574a32"), linear("#6e6244"), fbm(x, y, 8, 4)))
    t.stones(900, .062, ("#8b857a", "#a09a8c", "#756e62", "#8a7c66"), lambda x, y: np.clip(noise(x, y, 5, 3) * 2.2 - .4, 0, 1))
    t.stones(2600, .022, ("#8b857a", "#a09a8c", "#6c655a", "#94866c"))
    t.grass(5200, .09, .0060, ("#75853c", "#8a9548", "#667a34", "#a09a54"), .8, lambda x, y: np.clip(1.5 - noise(x, y, 5, 3) * 2.2, 0, 1))


def kum(t):
    def height(x, y):
        bend = .30 * noise(x, y, 3, 2) + .08 * noise(x, y, 8, 5)
        return .030 * (.5 + .5 * np.sin((y / T * 13 + bend * 6) * math.tau)) ** 1.6 * (.5 + noise(x, y, 4, 9)) + .05 * fbm(x, y, 3, 1)
    t.ground(height, lambda x, y, z: mix(linear("#d9bf8c"), linear("#ecd8ac"), fbm(x, y, 40, 4, 2)))
    t.stones(240, .013, ("#e6d6b4", "#b89c74", "#cdb48a"))


def toprak(t):
    t.ground(lambda x, y: .06 * fbm(x, y, 5, 1, 5) + .012 * fbm(x, y, 40, 6, 2), lambda x, y, z: mix(linear("#8a6a44"), linear("#ab8a5e"), np.clip(fbm(x, y, 9, 2, 5) * 1.8 - .4, 0, 1)), 560)
    t.stones(1500, .020, ("#a08a6c", "#8a7760", "#b8a486", "#6f5f4a"))
    t.stones(110, .045, ("#948670", "#7d705c"), None, .55)
    t.twigs(60, .09, .003, ("#a08c5c", "#8a744a"))


def camur(t):
    wet = lambda x, y: np.clip((.50 - fbm(x, y, 4, 1)) * 9, 0, 1)
    t.ground(lambda x, y: np.maximum(.10 * fbm(x, y, 4, 1), .047) + .010 * fbm(x, y, 30, 6, 2) * (1 - wet(x, y)), lambda x, y, z: mix(mix(linear("#4c4228"), linear("#5e5632"), fbm(x, y, 9, 2)), linear("#232a1a"), wet(x, y)))
    t.grass(3400, .13, .0068, ("#5a6e30", "#6e7c3a", "#48602a", "#807c44"), .7, lambda x, y: (1 - wet(x, y)) * np.clip(noise(x, y, 6, 6) * 2 - .5, 0, 1))
    t.leaves(500, .022, ("#5a7030", "#6c8238", "#5c4c2a"), None, .006, .15)


def flags(t, seed, tones, joint, moss):
    """Duzensiz kesme tas doseme."""
    rows = 6
    rnd = np.random.default_rng(seed)
    cuts = []
    for r in range(rows):
        n = int(rnd.integers(4, 7))
        c = np.cumsum(rnd.uniform(.7, 1.4, n))
        cuts.append(((c / c[-1] * T), rnd.uniform(0, T)))
    level = rnd.random((rows, 8))
    def stone(x, y):
        y = y + .025 * (noise(x, y, 5, seed) - .5)
        x = x + .025 * (noise(x, y, 5, seed + 1) - .5)
        r = np.floor(y / T * rows).astype(int) % rows
        v = (y / T * rows) % 1
        edge = np.minimum(v, 1 - v) * T / rows
        which = np.zeros(x.shape, int)
        for k, (c, shift) in enumerate(cuts):
            u = (x + shift) % T
            i = np.searchsorted(c, u)
            i = np.minimum(i, len(c) - 1)
            left = np.where(i > 0, c[i - 1], 0)
            side = np.minimum(u - left, c[i] - u)
            edge = np.where(r == k, np.minimum(edge, side), edge)
            which = np.where(r == k, i, which)
        return edge, level[r, which]
    def height(x, y):
        edge, k = stone(x, y)
        return .085 * np.clip((edge - .008) / .030, 0, 1) ** .5 * (.75 + .3 * k) + .016 * fbm(x, y, 14, seed + 4, 4)
    def colour(x, y, z):
        edge, k = stone(x, y)
        c = mix(linear(tones[0]), linear(tones[1]), k)
        c = c * (.80 + .4 * fbm(x, y, 12, seed + 7, 4))[..., None]
        c = mix(c, linear(moss), np.clip(noise(x, y, 7, seed + 8) * 3 - 1.9, 0, 1) * .55)
        return mix(linear(joint), c, np.clip((edge - .006) / .014, 0, 1))
    t.ground(height, colour, 640)
    joints = lambda x, y: np.clip(1 - stone(x, y)[0] / .014, 0, 1)
    t.grass(9000, .045, .0045, ("#6d8038", "#7d8c44", "#566a2e"), .8, joints)
    t.stones(260, .012, (tones[0], tones[1]))


def kaldirim(t):
    flags(t, 5, ("#8a8478", "#aaa494"), "#3c372c", "#66703e")


def tahta(t):
    rows = 9
    rnd = np.random.default_rng(3)
    level, shift = rnd.random((rows, 3)), rnd.random(rows) * T
    def plank(x, y):
        r = np.floor(y / T * rows).astype(int) % rows
        v = (y / T * rows) % 1
        u = (x + shift[r]) % T
        half = (u > T * .55).astype(int)
        side = np.minimum(np.minimum(v, 1 - v) * T / rows, np.minimum(np.abs(u - T * .55), np.minimum(u, T - u)))
        return side, level[r, half], r * 2 + half, v
    grain = lambda x, y: noise(x, y, 3, 8) * .4 + .6 * noise((x * 1 + .1 * noise(x, y, 6, 2)) , y * 1, 64, 5)
    def height(x, y):
        side, k, _, v = plank(x, y)
        return .05 * np.clip(side / .012, 0, 1) ** .5 + .018 * k + .006 * noise(x * 1, y, 64, 5) - .012 * (2 * v - 1) ** 2
    def colour(x, y, z):
        side, k, n, _ = plank(x, y)
        stripe = np.sin((y / T * 90 + 2.5 * noise(x, y, 5, 12) + n * 1.7) * math.tau) * .5 + .5
        c = mix(linear("#7a5634"), linear("#a27a4c"), k) * (.72 + .22 * stripe + .28 * noise(x, y, 40, 3))[..., None]
        return mix(linear("#241810"), c, np.clip(side / .009, 0, 1))
    t.ground(height, colour, 640)
    t.stones(160, .010, ("#5a4630", "#8a7452"))


def kabuk(t):
    def height(x, y):
        bend = .12 * fbm(x, y, 5, 3)
        a, b, c = cracks(x + bend, y - bend, 6, 8)
        return .16 * np.clip((b - a) * 3.5, 0, 1) ** .7 * (.6 + .5 * c) + .05 * fbm(x, y, 9, 2, 5)
    def colour(x, y, z):
        c = mix(linear("#2a2322"), linear("#4c403c"), fbm(x, y, 9, 5, 5))
        heat = np.clip(1 - z / .060, 0, 1)
        return mix(mix(c, linear("#8a2c10"), np.clip(heat * 1.4, 0, 1)), linear("#f08030"), np.clip(heat * 2 - 1, 0, 1))
    t.ground(height, colour, 620)


def kul(t):
    t.ground(lambda x, y: .07 * fbm(x, y, 5, 1, 5), lambda x, y, z: mix(linear("#4a403c"), linear("#6e625a"), np.clip(fbm(x, y, 8, 2, 5) * 1.8 - .4, 0, 1)))
    t.stones(2100, .026, ("#3a3230", "#524844", "#6a5c54", "#2c2626"))
    t.stones(170, .060, ("#443a38", "#352e2e"), None, .45)
    t.grass(380, .09, .0050, ("#7a6a50", "#6a5c48"), 1.0, lambda x, y: np.clip(noise(x, y, 5, 6) * 2.4 - 1.3, 0, 1))


def magara(t):
    def height(x, y):
        return .10 * facets(x + .16 * noise(x, y, 5, 2), y, 5, 14, .8) + .05 * facets(x, y, 13, 19, 1.2) + .06 * fbm(x, y, 6, 1, 5)
    t.ground(height, lambda x, y, z: mix(mix(linear("#57504a"), linear("#807468"), fbm(x, y, 8, 4, 5)), linear("#2e2a2a"), np.clip(.7 - z / .11, 0, 1)), 560)
    t.stones(1100, .030, ("#6a625a", "#857a6e", "#4e4846"))
    t.leaves(260, .020, ("#4f6a4a", "#5d7c58"), lambda x, y: np.clip(noise(x, y, 5, 9) * 2.5 - 1.3, 0, 1), .006, .2)


def dere(t):
    t.ground(lambda x, y: .05 * fbm(x, y, 5, 1), lambda x, y, z: mix(linear("#7a6a4a"), linear("#94825a"), fbm(x, y, 9, 2)))
    t.stones(1500, .060, ("#8f8a7c", "#a29a86", "#6f6c60", "#9a8662", "#7c8274"), None, .4, .5, .4)
    t.stones(2400, .024, ("#a89c80", "#8a8068", "#c0b496"))


TEXTURES = {f.__name__: f for f in (cim, cim_guz, bozkir, kar, orman, orman_guz, kaya, kaya_kizil, kaya_kara, cakil, kum, toprak, camur, kaldirim, tahta, kabuk, kul, magara, dere)}


# ------------------------------------------------------------------ sahne

def material(name, height=None):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    tree = m.node_tree
    tree.nodes.clear()
    out = tree.nodes.new("ShaderNodeOutputMaterial")
    if height is None:
        surface = tree.nodes.new("ShaderNodeBsdfPrincipled")
        tone = tree.nodes.new("ShaderNodeAttribute")
        tone.attribute_name = "Tone"
        surface.inputs["Roughness"].default_value = .92
        tree.links.new(tone.outputs["Color"], surface.inputs["Base Color"])
        tree.links.new(surface.outputs[0], out.inputs[0])
        return m
    low, high = height
    place = tree.nodes.new("ShaderNodeNewGeometry")
    split = tree.nodes.new("ShaderNodeSeparateXYZ")
    scale = tree.nodes.new("ShaderNodeMapRange")
    glow = tree.nodes.new("ShaderNodeEmission")
    scale.inputs["From Min"].default_value = low
    scale.inputs["From Max"].default_value = high
    tree.links.new(place.outputs["Position"], split.inputs[0])
    tree.links.new(split.outputs["Z"], scale.inputs["Value"])
    tree.links.new(scale.outputs[0], glow.inputs["Color"])
    tree.links.new(glow.outputs[0], out.inputs[0])
    return m


def stage():
    """Dokularin cizildigi bos sahne: tepeden bakan paralel kamera, gokyuzu ve gunes."""
    scene = bpy.data.scenes.get("Doku") or bpy.data.scenes.new("Doku")
    if scene.camera is None:
        camera = bpy.data.objects.new("Doku Kamera", bpy.data.cameras.new("Doku Kamera"))
        camera.data.type = "ORTHO"
        camera.data.ortho_scale = T
        camera.location = (T / 2, T / 2, 5)
        scene.collection.objects.link(camera)
        scene.camera = camera
        sun = bpy.data.objects.new("Doku Gunes", bpy.data.lights.new("Doku Gunes", "SUN"))
        sun.data.energy = 1.7
        sun.data.angle = .35
        sun.rotation_euler = (.62, .30, 0)
        scene.collection.objects.link(sun)
        world = bpy.data.worlds.new("Doku Gok")
        world.use_nodes = True
        world.node_tree.nodes["Background"].inputs[0].default_value = (.92, .96, 1, 1)
        world.node_tree.nodes["Background"].inputs[1].default_value = .46
        scene.world = world
    scene.render.engine = "CYCLES"
    scene.render.resolution_x = scene.render.resolution_y = 512
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.cycles.max_bounces = 4
    scene.cycles.use_denoising = False
    return scene


def build(name):
    old = bpy.data.objects.get(name)
    if old:
        mesh = old.data
        bpy.data.objects.remove(old, do_unlink=True)
        bpy.data.meshes.remove(mesh)
    t = Tile(sum(map(ord, name)))
    TEXTURES[name](t)
    v, f, c = np.concatenate(t.v), np.concatenate(t.f), np.concatenate(t.c)
    mesh = bpy.data.meshes.new(name)
    mesh.vertices.add(len(v))
    mesh.vertices.foreach_set("co", v.astype(np.float32).ravel())
    mesh.loops.add(len(f) * 3)
    mesh.loops.foreach_set("vertex_index", f.astype(np.int32).ravel())
    mesh.polygons.add(len(f))
    mesh.polygons.foreach_set("loop_start", np.arange(0, len(f) * 3, 3, dtype=np.int32))
    mesh.update(calc_edges=True)
    tone = mesh.attributes.new("Tone", "FLOAT_COLOR", "POINT")
    tone.data.foreach_set("color", np.column_stack([c, np.ones(len(c))]).astype(np.float32).ravel())
    mesh.materials.append(material("Doku"))
    thing = bpy.data.objects.new(name, mesh)
    stage().collection.objects.link(thing)
    inside = (v[:, :2] > 0).all(1) & (v[:, :2] < T).all(1)
    return thing, (float(np.percentile(v[inside, 2], .5)), float(np.percentile(v[inside, 2], 99.8)))


def draw(name, folder, samples=110):
    """Dokunun rengini ve yuksekligini iki resim olarak cizer."""
    scene = stage()
    thing, span = build(name)
    for other in scene.collection.objects:
        if other.type == "MESH":
            other.hide_render = other is not thing
            other.hide_viewport = other is not thing
    layer = scene.view_layers[0]
    for suffix, transform, count, override in (("renk", "Standard", samples, None), ("boy", "Raw", 12, material("Doku Boy", span))):
        layer.material_override = override
        scene.view_settings.view_transform = transform
        scene.cycles.samples = count
        scene.render.filepath = os.path.join(folder, f"{name}-{suffix}.png")
        bpy.ops.render.render(write_still=True, scene=scene.name)
    layer.material_override = None
    return span
