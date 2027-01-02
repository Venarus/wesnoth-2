# Gercekci karakter motoru. Govdeler yumusak birlesen hacimlerden (SDF) orulur, iskelete
# yumusak agirliklarla baglanir; silah ve zirh ayrintilari sert parca olarak eklenir.
# Olculer metre, karakter -Y yonune bakar.
import base64
import gzip
import json
import math
import random

import numpy as np
from scipy.spatial import cKDTree

# ad: (renk, metal, puruz, isima, taraf rengi, yuzey dokusu)
# doku: 0 duz, 1 kumas, 2 deri, 3 zincir zirh, 4 plaka, 5 ten, 6 kil, 7 pul, 8 kabuk, 9 kemik/tas, 10 tuy, 11 kapitone, 12 percinli, 13 islemeli kumas, 14 pullu zirh, 15 islemeli plaka
MATS = {
    "Team": ("#b3aea4", 0, .88, 0, 1, 13), "TeamPlain": ("#a8a39a", 0, .9, 0, 1, 1), "TeamDark": ("#6b675f", 0, .9, 0, 1, 1), "TeamMetal": ("#c9c4bb", .6, .42, 0, 1, 4), "skin": ("#c4906e", 0, .55, 0, 0, 5),
    "skin_dark": ("#8a5a3c", 0, .55, 0, 0, 5), "elfskin": ("#e0b592", 0, .5, 0, 0, 5), "orcskin": ("#5a6638", 0, .58, 0, 0, 5), "orcdark": ("#4a5238", 0, .6, 0, 0, 5), "fairskin": ("#d9ae90", 0, .5, 0, 0, 5),
    "goblinskin": ("#68713a", 0, .55, 0, 0, 5), "trollskin": ("#56685a", 0, .75, 0, 0, 9), "deadskin": ("#7e8a6c", 0, .7, 0, 0, 5),
    "ghoulskin": ("#8b7d74", 0, .7, 0, 0, 5), "merskin": ("#4b8d87", 0, .35, 0, 0, 5), "nagaskin": ("#6d8f4a", 0, .4, 0, 0, 7),
    "nagabelly": ("#c9bd84", 0, .45, 0, 0, 7), "nagablue": ("#3f7f86", 0, .4, 0, 0, 7), "nagasand": ("#a08446", 0, .4, 0, 0, 7), "nagadark": ("#4a5a63", 0, .4, 0, 0, 7),
    "stone": ("#7d7870", 0, .9, 0, 0, 9), "leaf3": ("#b8742a", 0, .85, 0, 0, 10), "leaf4": ("#8f3f1d", 0, .85, 0, 0, 10), "lip": ("#a5604d", 0, .45, 0, 0, 5), "eyewhite": ("#ded6c8", 0, .15, 0, 0, 0),
    "iris": ("#3d2a18", 0, .1, 0, 0, 0), "pupil": ("#050404", 0, .1, 0, 0, 0), "eyered": ("#ff4a16", 0, .3, 1.6, 0, 0),
    "eyeblue": ("#66d4ff", 0, .3, 2.2, 0, 0), "eyegreen": ("#8dff4e", 0, .3, 2.0, 0, 0), "eyegold": ("#ffb52a", 0, .2, .8, 0, 0),
    "steel": ("#9aa0a6", .9, .36, 0, 0, 4), "brightsteel": ("#c3c8cc", .92, .26, 0, 0, 15), "darksteel": ("#53565c", .85, .44, 0, 0, 4), "blacksteel": ("#2b2c31", .8, .42, 0, 0, 15), "bluesteel": ("#5c6d80", .9, .33, 0, 0, 15), "silver": ("#d6d8d4", .95, .24, 0, 0, 15), "scalemail": ("#8d9196", .85, .4, 0, 0, 14), "bronzescale": ("#96703c", .85, .4, 0, 0, 14), "goldscale": ("#c2963c", .9, .34, 0, 0, 14), "darkscale": ("#4a4d54", .8, .45, 0, 0, 14), "greenscale": ("#56713f", .6, .42, 0, 0, 14), "brigandine": ("#5b3a26", .05, .7, 0, 0, 12), "darkbrigandine": ("#2e2a2c", .05, .7, 0, 0, 12), "TeamBrig": ("#8f8a81", 0, .8, 0, 1, 12),
    "gold": ("#c99a3c", .95, .3, 0, 0, 4), "bronze": ("#8f6636", .88, .4, 0, 0, 15), "copper": ("#a0593a", .88, .4, 0, 0, 4), "rust": ("#6e4a35", .45, .75, 0, 0, 4),
    "mail": ("#7d848c", .7, .5, 0, 0, 3), "darkmail": ("#44484f", .65, .55, 0, 0, 3), "gambeson": ("#8b7c60", 0, .95, 0, 0, 11), "darkgambeson": ("#4c4238", 0, .95, 0, 0, 11), "TeamGambeson": ("#9b958a", 0, .95, 0, 1, 11),
    "linen": ("#c4b592", 0, .95, 0, 0, 1), "brown": ("#5a4028", 0, .95, 0, 0, 1), "greencloth": ("#434f2e", 0, .95, 0, 0, 1), "redcloth": ("#6e2320", 0, .92, 0, 0, 1), "bluecloth": ("#2c3e5a", 0, .92, 0, 0, 1), "greycloth": ("#6a665f", 0, .95, 0, 0, 1), "gildcloth": ("#a67c33", .25, .6, 0, 0, 13), "velvet": ("#4a1d2e", 0, .8, 0, 0, 13), "pearlcloth": ("#cfc8b8", 0, .85, 0, 0, 13),
    "leafcloth": ("#4c6336", 0, .9, 0, 0, 13), "mosscloth": ("#5f6c3c", 0, .92, 0, 0, 1), "darkcloth": ("#23212a", 0, .95, 0, 0, 1), "blackcloth": ("#141217", 0, .9, 0, 0, 13), "stealth": ("#2a3038", 0, .92, 0, 0, 1), "purple": ("#3b2a4c", 0, .85, 0, 0, 13),
    "rag": ("#4c4234", 0, 1, 0, 0, 1), "sandcloth": ("#cdb27e", 0, .95, 0, 0, 1), "whitecloth": ("#ddd6c6", 0, .92, 0, 0, 1),
    "leather": ("#6b4224", 0, .62, 0, 0, 2), "leather_dark": ("#36241a", 0, .6, 0, 0, 2), "wood": ("#77502d", 0, .8, 0, 0, 8),
    "wood_dark": ("#46301e", 0, .8, 0, 0, 8), "bark": ("#59432e", 0, .95, 0, 0, 8), "leaf": ("#4b7a2c", 0, .85, 0, 0, 10),
    "leaf2": ("#6d9a3a", 0, .85, 0, 0, 10), "hair": ("#4a2d18", 0, .6, 0, 0, 6), "blond": ("#c7a052", 0, .55, 0, 0, 6),
    "black": ("#17141a", 0, .5, 0, 0, 6), "grey": ("#a8a49c", 0, .65, 0, 0, 6), "white": ("#dcd8ce", 0, .65, 0, 0, 6),
    "red": ("#8f3a17", 0, .6, 0, 0, 6), "bone": ("#d9ccab", 0, .6, 0, 0, 9), "bone_old": ("#a3946f", 0, .75, 0, 0, 9),
    "string": ("#e8dfc8", 0, .7, 0, 0, 0), "crystal": ("#ffb347", 0, .1, 2.4, 0, 0), "gem": ("#4fd8ff", 0, .1, 2.2, 0, 0),
    "greenfire": ("#86ff4f", 0, .3, 2.6, 0, 0), "ember": ("#ff6a1a", 0, .5, 2.8, 0, 0), "ghost": ("#8fb2ea", 0, .6, .55, 0, 1),
    "ghost2": ("#5a72c4", 0, .6, .4, 0, 1), "shade": ("#2a2436", 0, .7, .12, 0, 1), "shade2": ("#4a2a4e", 0, .7, .16, 0, 1), "gildfeather": ("#b98a3a", .1, .6, 0, 0, 10), "drake_black": ("#2e2624", .1, .45, 0, 0, 7), "drake_white": ("#b9b2a0", 0, .45, 0, 0, 7), "wing_blue": ("#4a6f96", 0, .6, .04, 0, 2), "magma_dim": ("#7a2410", 0, .6, .12, 0, 2), "ember_steel": ("#c8562a", .6, .35, .25, 0, 4), "lizard_red": ("#8a4a2a", 0, .4, 0, 0, 7), "lizard_dark": ("#33433e", 0, .4, 0, 0, 7), "lizard_pale": ("#9fb0a0", 0, .4, 0, 0, 7), "feathercloak": ("#3f6a7a", 0, .8, 0, 0, 10), "nagapurple": ("#5a4478", 0, .4, 0, 0, 7), "nagared": ("#8a4030", 0, .4, 0, 0, 7), "nagapale": ("#8fa8ac", 0, .4, 0, 0, 7), "crab_red": ("#8a2f22", .15, .3, 0, 0, 4), "chitin_black": ("#1e1a1c", .25, .28, 0, 0, 4), "ember_silk": ("#c2571e", 0, .8, .02, 0, 13), "basil": ("#5a6b45", 0, .42, 0, 0, 7), "horse": ("#5f4029", 0, .5, 0, 0, 6), "horse_grey": ("#8d8a85", 0, .55, 0, 0, 6), "horse_white": ("#d8d2c6", 0, .55, 0, 0, 6),
    "horse_black": ("#241c1a", 0, .45, 0, 0, 6), "hoof": ("#2a211b", 0, .5, 0, 0, 0), "wolf": ("#5c5a5e", 0, .9, 0, 0, 6),
    "wolf2": ("#98938c", 0, .9, 0, 0, 6), "camel": ("#b98f58", 0, .85, 0, 0, 6), "feather": ("#8c6234", 0, .8, 0, 0, 10),
    "feather2": ("#e4d9bf", 0, .8, 0, 0, 10), "batfur": ("#35262d", 0, .9, 0, 0, 6), "batwing": ("#5b3340", 0, .6, 0, 0, 2),
    "drake": ("#93381a", 0, .45, 0, 0, 7), "drake_green": ("#3d6b3c", 0, .45, 0, 0, 7), "drake_blue": ("#35557f", 0, .45, 0, 0, 7),
    "drake_gold": ("#ab7420", .15, .4, 0, 0, 7), "drakebelly": ("#c99a5f", 0, .5, 0, 0, 7), "membrane": ("#a8562a", 0, .6, .04, 0, 2),
    "lizard": ("#4a7d52", 0, .4, 0, 0, 7), "lizard2": ("#b4bb7c", 0, .5, 0, 0, 7), "chitin": ("#5b3a22", .15, .3, 0, 0, 4),
    "chitin2": ("#2b1d18", .2, .28, 0, 0, 4), "magma": ("#ff5a12", 0, .7, 1.9, 0, 0), "basalt": ("#2c2725", 0, .85, 0, 0, 9),
}


def hex_linear(text):
    rgb = np.array([int(text[i:i + 2], 16) / 255 for i in (1, 3, 5)])
    return np.where(rgb <= .04045, rgb / 12.92, ((rgb + .055) / 1.055) ** 2.4)


MAT_NAMES = list(MATS)
MAT_ID = {name: i for i, name in enumerate(MAT_NAMES)}
MAT_RGB = np.array([hex_linear(MATS[n][0]) for n in MAT_NAMES])
MAT_FX = np.array([[MATS[n][1], MATS[n][2], min(MATS[n][3] / 3, 1), MATS[n][4]] for n in MAT_NAMES], float)
MAT_DETAIL = np.array([MATS[n][5] for n in MAT_NAMES])


def occlusion(v, n, f, cell):
    """Butun parcalar birbirini golgeler: yuzey bir izgaraya islenir, onunde ne kadar dolu yer varsa o kadar koyulasir."""
    from scipy.ndimage import gaussian_filter, map_coordinates
    a, b, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]
    area = np.linalg.norm(np.cross(b - a, c - a), axis=1) / 2
    rnd = np.random.default_rng(1)
    count = np.minimum(np.ceil(area / (cell * cell) * 2.5).astype(int) + 1, 400)
    pick = np.repeat(np.arange(len(f)), count)
    r1, r2 = np.sqrt(rnd.random(len(pick))), rnd.random(len(pick))
    p = a[pick] * (1 - r1)[:, None] + b[pick] * (r1 * (1 - r2))[:, None] + c[pick] * (r1 * r2)[:, None]
    low = v.min(0) - 14 * cell
    shape = np.ceil((v.max(0) + 14 * cell - low) / cell).astype(int) + 1
    grid = np.zeros(shape, np.float32)
    grid[tuple(((p - low) / cell).round().astype(int).T)] = 1
    dark = np.zeros(len(v))
    for sigma, away, share in ((1.1, 1.8, .34), (2.4, 4.0, .36), (5.0, 8.5, .42)):
        soft = gaussian_filter(grid, sigma, truncate=3)
        seen = map_coordinates(soft, ((v + n * away * cell - low) / cell).T, order=1)
        plain = math.exp(-away * away / (2 * sigma * sigma)) / (sigma * 2.5066)
        dark += share * np.clip((seen - plain) * sigma * 1.9, 0, 1.15)
    return np.clip(1 - dark, .2, 1)


def edge_wear(v, n, f, part):
    """Disbukey kenarlar 1'e, icbukey yerler -1'e yaklasir: madenin kenari parlar, dikis yeri kararir."""
    keyed = np.column_stack([np.round(v, 5), part])
    _, first, back = np.unique(keyed, axis=0, return_index=True, return_inverse=True)
    back = back.reshape(-1)
    m = len(first)
    normal = np.zeros((m, 3))
    np.add.at(normal, back, n)
    normal = unit(normal)
    p = v[first]
    e = np.sort(np.concatenate([back[f[:, [0, 1]]], back[f[:, [1, 2]]], back[f[:, [2, 0]]]]), 1)
    e = np.unique(e[e[:, 0] != e[:, 1]], axis=0)
    d = unit(p[e[:, 1]] - p[e[:, 0]])
    total, uses = np.zeros(m), np.zeros(m)
    np.add.at(total, e[:, 0], -(normal[e[:, 0]] * d).sum(1))
    np.add.at(total, e[:, 1], (normal[e[:, 1]] * d).sum(1))
    np.add.at(uses, e[:, 0], 1)
    np.add.at(uses, e[:, 1], 1)
    return (total / np.maximum(uses, 1))[back]


def unit(v):
    v = np.asarray(v, float)
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


def noise3(points, seed=0):
    base = np.floor(points).astype(np.int64)
    f = points - base
    f = f * f * (3 - 2 * f)
    total = np.zeros(len(points), np.float32)
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                h = (base[:, 0] + dx) * 73856093 ^ (base[:, 1] + dy) * 19349663 ^ (base[:, 2] + dz) * 83492791 ^ seed * 2654435
                h = ((h ^ (h >> 13)) * 1274126177) & 0xffffff
                w = (f[:, 0] if dx else 1 - f[:, 0]) * (f[:, 1] if dy else 1 - f[:, 1]) * (f[:, 2] if dz else 1 - f[:, 2])
                total += w * (h / 0xffffff)
    return total


def rotation_between(a, b):
    a, b = unit(a), unit(b)
    v, c = np.cross(a, b), float(a @ b)
    if c < -.9999:
        return np.diag([1., -1., -1.])
    k = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    return np.eye(3) + k + k @ k / (1 + c)


def euler(x=0, y=0, z=0):
    x, y, z = (math.radians(a) for a in (x, y, z))
    rx = np.array([[1, 0, 0], [0, math.cos(x), -math.sin(x)], [0, math.sin(x), math.cos(x)]])
    ry = np.array([[math.cos(y), 0, math.sin(y)], [0, 1, 0], [-math.sin(y), 0, math.cos(y)]])
    rz = np.array([[math.cos(z), -math.sin(z), 0], [math.sin(z), math.cos(z), 0], [0, 0, 1]])
    return rz @ ry @ rx


# ------------------------------------------------------------------ yumusak hacim

class Soft:
    """Yumusak birlesen elips ve kapsuller. Her parcanin malzemesi ve kemigi vardir."""

    def __init__(self, voxel=.016, tris=3000, blend=.03, bump=None):
        self.ops, self.voxel, self.tris, self.blend, self.bump, self.tints = [], voxel, tris, blend, bump, []
        self.keep = False

    def _add(self, kind, data, mat, bone, k, cut, both):
        self.ops.append((kind, data, mat, bone, self.blend if k is None else k, cut))
        if both:
            flip = np.array([-1, 1, 1])
            if kind == "ell":
                c, r, rot = data
                mirrored = (c * flip, r, np.diag([-1., 1, 1]) @ rot @ np.diag([-1., 1, 1]))
            else:
                a, b, ra, rb = data
                mirrored = (a * flip, b * flip, ra, rb)
            other = bone[:-1] + "R" if bone.endswith("L") else bone
            self.ops.append((kind, mirrored, mat, other, self.blend if k is None else k, cut))

    def ell(self, c, r, mat, bone, k=None, rot=None, cut=False, both=False):
        self._add("ell", (np.array(c, float), np.array(r, float), np.eye(3) if rot is None else rot), mat, bone, k, cut, both)

    def cap(self, a, b, ra, rb, mat, bone, k=None, cut=False, both=False):
        self._add("cap", (np.array(a, float), np.array(b, float), ra, rb), mat, bone, k, cut, both)

    def tint(self, c, r, colour, strength=.6, both=False):
        """Yuzeyde boyali bolge: dudak, yanak, goz cevresi, is lekesi."""
        self.tints.append((np.array(c, float), np.array(r, float), hex_linear(colour), strength))
        if both:
            self.tints.append((np.array(c, float) * [-1, 1, 1], np.array(r, float), hex_linear(colour), strength))

    @staticmethod
    def distance(kind, data, p):
        if kind == "ell":
            c, r, rot = data
            q = (p - c) @ rot
            k0 = np.sqrt(((q / r) ** 2).sum(1))
            k1 = np.sqrt(((q / (r * r)) ** 2).sum(1))
            return k0 * (k0 - 1) / np.maximum(k1, 1e-6)
        a, b, ra, rb = data
        ab = b - a
        t = np.clip((p - a) @ ab / max(ab @ ab, 1e-9), 0, 1)
        return np.sqrt(((p - a - t[:, None] * ab) ** 2).sum(1)) - (ra + t * (rb - ra))

    def field(self, p, torso=False):
        d = None
        for kind, data, _, bone, k, cut in self.ops:
            if torso and bone[:3] in ("arm", "for", "han"):
                continue
            di = self.distance(kind, data, p)
            if d is None:
                d = di
            elif cut:
                h = np.clip(.5 - .5 * (d + di) / k, 0, 1)
                d = d * (1 - h) - di * h + k * h * (1 - h)
            else:
                h = np.clip(.5 + .5 * (d - di) / k, 0, 1)
                d = d * (1 - h) + di * h - k * h * (1 - h)
        if self.bump and d is not None:
            amount, scale = self.bump
            d = d + amount * (noise3(p * scale) + .5 * noise3(p * scale * 2.3, 5) - .75)
        return d

    def gradient(self, p, e):
        axes = np.eye(3) * e
        return unit(np.stack([self.field(p + a) - self.field(p - a) for a in axes], 1))

    def mesh(self):
        low, high = [], []
        for kind, data, _, _, _, cut in self.ops:
            if cut:
                continue
            if kind == "ell":
                size = max(data[1])
                low.append(data[0] - size)
                high.append(data[0] + size)
            else:
                size = max(data[2], data[3])
                low.append(np.minimum(data[0], data[1]) - size)
                high.append(np.maximum(data[0], data[1]) + size)
        h = self.voxel
        origin = np.min(low, 0) - 3 * h
        shape = np.ceil((np.max(high, 0) + 3 * h - origin) / h).astype(int) + 1
        # Once kaba izgara, sonra yalniz yuzeye yakin noktalar: zaman kazandirir.
        grid = np.stack(np.meshgrid(*(np.arange(n, dtype=np.int16) for n in shape), indexing="ij"), -1)
        coarse = grid[::4, ::4, ::4]
        far = self.field((origin + coarse.reshape(-1, 3) * h)).reshape(coarse.shape[:3])
        near = np.abs(far) < h * 7.5
        mask = np.repeat(np.repeat(np.repeat(near, 4, 0), 4, 1), 4, 2)[:shape[0], :shape[1], :shape[2]]
        values = np.repeat(np.repeat(np.repeat(far, 4, 0), 4, 1), 4, 2)[:shape[0], :shape[1], :shape[2]].copy()
        values[mask] = self.field(origin + grid[mask] * h)
        verts, faces = surface_nets(values)
        verts = origin + verts * h
        for _ in range(2):
            verts = verts - self.field(verts)[:, None] * self.gradient(verts, h * .5) * .9
        verts, faces = decimate(verts, faces, self.tris)
        normals = self.gradient(verts, h * .45)
        flipped = np.einsum("ij,ij->i", np.cross(verts[faces[:, 1]] - verts[faces[:, 0]], verts[faces[:, 2]] - verts[faces[:, 0]]), normals[faces[:, 0]]) < 0
        faces[flipped] = faces[flipped][:, ::-1]
        return verts, normals, faces

    def attributes(self, p, sigma=.016):
        rows = [(self.distance(k, d, p), mat, bone) for k, d, mat, bone, _, cut in self.ops if not cut]
        distances = np.stack([r[0] for r in rows], 1)
        mats = np.array([MAT_ID[r[1]] for r in rows])[distances.argmin(1)]
        weight = np.exp(-(distances - distances.min(1, keepdims=True)) / sigma)
        return mats, weight, [r[2] for r in rows]


CORNERS = [(i, j, k) for i in (0, 1) for j in (0, 1) for k in (0, 1)]
EDGES = [(a, b) for a in CORNERS for b in CORNERS if a < b and sum(abs(x - y) for x, y in zip(a, b)) == 1]


def surface_nets(d):
    inside = d < 0
    nx, ny, nz = d.shape
    count = sum(inside[i:nx - 1 + i, j:ny - 1 + j, k:nz - 1 + k].astype(np.int8) for i, j, k in CORNERS)
    active = (count > 0) & (count < 8)
    index = np.full(active.shape, -1)
    index[active] = np.arange(active.sum())
    cells = np.argwhere(active)
    total, crossings = np.zeros((len(cells), 3)), np.zeros(len(cells))
    for a, b in EDGES:
        da = d[tuple((cells + a).T)]
        db = d[tuple((cells + b).T)]
        cross = (da < 0) != (db < 0)
        t = np.where(cross, da / np.where(cross, da - db, 1), 0)
        total += (np.array(a) + t[:, None] * (np.array(b) - np.array(a))) * cross[:, None]
        crossings += cross
    verts = cells + total / crossings[:, None]
    faces = []
    for axis in range(3):
        u, v = [i for i in range(3) if i != axis]
        head = [slice(None)] * 3
        tail = [slice(None)] * 3
        head[axis], tail[axis] = slice(0, -1), slice(1, None)
        change = np.argwhere(inside[tuple(head)] != inside[tuple(tail)])
        change = change[(change[:, u] > 0) & (change[:, v] > 0) & (change[:, u] < d.shape[u] - 1) & (change[:, v] < d.shape[v] - 1)]
        du, dv = np.eye(3, dtype=int)[u], np.eye(3, dtype=int)[v]
        quad = [index[tuple((change - o).T)] for o in (du + dv, dv, 0 * du, du)]
        faces += [np.stack([quad[0], quad[1], quad[2]], 1), np.stack([quad[0], quad[2], quad[3]], 1)]
    faces = np.concatenate(faces)
    return verts, faces[(faces >= 0).all(1)]


def decimate(verts, faces, target, survivors=False):
    """Karesel hata ile kenar buzme. Her turda birbirine degmeyen en ucuz kenarlar birlikte buzulur."""
    v, f = verts.astype(float).copy(), faces.copy()
    tolerance = .15
    for _ in range(140):
        if len(f) <= target:
            break
        a, b, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]
        cross = np.cross(b - a, c - a)
        area = np.linalg.norm(cross, axis=1)
        n = cross / np.maximum(area, 1e-12)[:, None]
        plane = np.column_stack([n, -(n * a).sum(1)])
        k = plane[:, :, None] * plane[:, None, :] * area[:, None, None]
        q = np.zeros((len(v), 4, 4))
        for i in range(3):
            np.add.at(q, f[:, i], k)
        half = np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]])
        owner = np.tile(np.arange(len(f)), 3)
        ends = np.sort(half, 1)
        edges, first, uses = np.unique(ends, axis=0, return_index=True, return_counts=True)
        rim = uses == 1
        if rim.any():
            e, t = edges[rim], owner[first[rim]]
            m = unit(np.cross(v[e[:, 1]] - v[e[:, 0]], n[t]))
            p = np.column_stack([m, -(m * v[e[:, 0]]).sum(1)])
            w = ((v[e[:, 1]] - v[e[:, 0]]) ** 2).sum(1) * 14
            kk = p[:, :, None] * p[:, None, :] * w[:, None, None]
            np.add.at(q, e[:, 0], kk)
            np.add.at(q, e[:, 1], kk)
        s = q[edges[:, 0]] + q[edges[:, 1]]
        mid = (v[edges[:, 0]] + v[edges[:, 1]]) / 2
        length = np.linalg.norm(v[edges[:, 0]] - v[edges[:, 1]], axis=1)
        scale = np.trace(s[:, :3, :3], axis1=1, axis2=2)[:, None, None] * 1e-3 + 1e-14
        lhs = s[:, :3, :3] + np.eye(3) * scale
        best = np.linalg.solve(lhs, (-s[:, :3, 3] + (np.eye(3) * scale @ mid[:, :, None])[:, :, 0])[:, :, None])[:, :, 0]
        far = np.linalg.norm(best - mid, axis=1) > length
        best[far] = mid[far]
        h = np.column_stack([best, np.ones(len(best))])
        cost = np.abs(np.einsum("ni,nij,nj->n", h, s, h)) + length ** 2 * area.mean() * 1e-4
        order = np.argsort(cost)
        rank = np.empty(len(edges), int)
        rank[order] = np.arange(len(edges))
        near1 = np.full(len(v), len(edges))
        np.minimum.at(near1, edges[:, 0], rank)
        np.minimum.at(near1, edges[:, 1], rank)
        near2 = near1.copy()
        np.minimum.at(near2, edges[:, 0], near1[edges[:, 1]])
        np.minimum.at(near2, edges[:, 1], near1[edges[:, 0]])
        chosen = (rank == near2[edges[:, 0]]) & (rank == near2[edges[:, 1]]) & (rank < len(edges) * .45)
        pick = np.flatnonzero(chosen)
        pick = pick[np.argsort(rank[pick])][:max(1, (len(f) - target) // 2 + 1)]
        # Yuzu ters ceviren buzmeler atilir.
        move = np.arange(len(v))
        place = v.copy()
        place[edges[pick, 0]] = place[edges[pick, 1]] = best[pick]
        cross2 = np.cross(place[f[:, 1]] - place[f[:, 0]], place[f[:, 2]] - place[f[:, 0]])
        bad = ((cross2 * cross).sum(1) < tolerance * area * np.linalg.norm(cross2, axis=1)) & (np.linalg.norm(cross2, axis=1) > 1e-12)
        spoiled = np.zeros(len(v), bool)
        spoiled[f[bad].ravel()] = True
        pick = pick[~(spoiled[edges[pick, 0]] | spoiled[edges[pick, 1]])]
        if len(pick) < max(2, len(f) // 400):
            # Kucuk parcalar tikaniyorsa kosul gevser.
            tolerance -= .6
            if tolerance < -2:
                break
        if not len(pick):
            continue
        v[edges[pick, 0]] = best[pick]
        move[edges[pick, 1]] = edges[pick, 0]
        f = move[f]
        f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 2] != f[:, 0])]
        _, keep = np.unique(np.sort(f, 1), axis=0, return_index=True)
        f = f[np.sort(keep)]
    used, back = np.unique(f, return_inverse=True)
    if survivors:
        return v[used], back.reshape(-1, 3), used
    return v[used], back.reshape(-1, 3)


# ------------------------------------------------------------------ sert parcalar: (kose, normal, ucgen)

def tube(points, radii, sides=8, flat=1.0):
    p = np.array(points, float)
    n = len(p)
    radii = np.broadcast_to(np.array(radii, float), (n,))
    t = unit(np.gradient(p, axis=0))
    x = np.cross([0, 0, 1] if abs(t[0][2]) < .9 else [0, 1, 0], t[0])
    rings, normals = [], []
    a = np.linspace(0, math.tau, sides, endpoint=False)
    for i in range(n):
        x = unit(x - t[i] * (x @ t[i]))
        y = np.cross(t[i], x)
        ring = np.outer(np.cos(a), x) + np.outer(np.sin(a), y) * flat
        rings.append(p[i] + ring * radii[i])
        normals.append(unit(np.outer(np.cos(a), x) * flat + np.outer(np.sin(a), y)))
    v = np.concatenate(rings + [p[:1], p[-1:]])
    nn = np.concatenate(normals + [-t[:1], t[-1:]])
    f = []
    for i in range(n - 1):
        for j in range(sides):
            a0, a1 = i * sides + j, i * sides + (j + 1) % sides
            f += [(a0, a1, a1 + sides), (a0, a1 + sides, a0 + sides)]
    for j in range(sides):
        f += [(n * sides, (j + 1) % sides, j), (n * sides + 1, (n - 1) * sides + j, (n - 1) * sides + (j + 1) % sides)]
    return v, nn, np.array(f)


def lathe(profile, origin=(0, 0, 0), axis=(0, 0, 1), sides=18, flat=1.0, arc=360):
    """(yaricap, yukseklik) profilini eksen etrafinda dondurur."""
    pr = np.array(profile, float)
    turn = rotation_between((0, 0, 1), axis)
    closed = arc >= 360
    a = np.radians(np.linspace(0, arc, sides, endpoint=not closed)) - math.radians(arc / 2) - math.pi / 2
    slope = np.gradient(pr, axis=0)
    normal = unit(np.stack([slope[:, 1], -slope[:, 0]], 1))
    ring = np.stack([np.cos(a), np.sin(a) * flat], 1)
    v = np.concatenate([np.column_stack([ring * r, np.full(sides, z)]) for r, z in pr])
    nn = np.concatenate([np.column_stack([ring * nr, np.full(sides, nz)]) for nr, nz in normal])
    f = []
    for i in range(len(pr) - 1):
        for j in range(sides if closed else sides - 1):
            a0, a1 = i * sides + j, i * sides + (j + 1) % sides
            f += [(a0, a1, a1 + sides), (a0, a1 + sides, a0 + sides)]
    return v @ turn.T + np.array(origin, float), unit(nn) @ turn.T, np.array(f)


def ball(c, r, sides=12, rings=8):
    r = np.broadcast_to(np.array(r, float), (3,))
    a = np.linspace(0, math.pi, rings)
    v, n, f = lathe([(math.sin(t) + 1e-4, -math.cos(t)) for t in a], sides=sides)
    return v * r + np.array(c, float), unit(v / r), f


def facets(polygons):
    """Duz yuzlu cokgenler: her yuzun kendi koseleri olur, kenarlar keskin kalir."""
    v, n, f = [], [], []
    for poly in polygons:
        poly = np.array(poly, float)
        normal = unit(np.cross(poly[1] - poly[0], poly[2] - poly[0]))
        start = len(v)
        v += list(poly)
        n += [normal] * len(poly)
        f += [(start, start + i, start + i + 1) for i in range(1, len(poly) - 1)]
    return np.array(v), np.array(n), np.array(f)


def plate(outline, thick, bevel=.006, matrix=None, origin=(0, 0, 0)):
    """2B hat (x, z) kalinlastirilir; kenari pahli. y ekseni kalinliktir."""
    o = np.array(outline, float)
    c = o.mean(0)
    inner = c + (o - c) * (1 - bevel / max(np.abs(o - c).max(), 1e-6) * 1.6)
    lift = lambda q, y: np.column_stack([q[:, 0], np.full(len(q), y), q[:, 1]])
    front, back = lift(inner, -thick / 2), lift(inner, thick / 2)
    rim_f, rim_b = lift(o, -thick / 2 + bevel), lift(o, thick / 2 - bevel)
    m = len(o)
    polys = [front[::1], back[::-1]]
    for i in range(m):
        j = (i + 1) % m
        polys += [[front[j], front[i], rim_f[i], rim_f[j]], [rim_f[j], rim_f[i], rim_b[i], rim_b[j]], [rim_b[j], rim_b[i], back[i], back[j]]]
    area = sum(o[i][0] * o[(i + 1) % m][1] - o[(i + 1) % m][0] * o[i][1] for i in range(m))
    if area < 0:
        polys = [list(p)[::-1] for p in polys]
    v, n, f = facets(polys)
    r = np.eye(3) if matrix is None else matrix
    return v @ r.T + np.array(origin, float), n @ r.T, f


def blade(stations, thick, origin, direction, side=(1, 0, 0)):
    """Kilic, mizrak ucu: (boy, yarim genislik) istasyonlari, ortasi sirtli kesit. Genislik 'side' yonunde."""
    d = unit(direction)
    s = unit(np.array(side, float) - d * (np.array(side, float) @ d))
    n = np.cross(d, s)
    o = np.array(origin, float)
    polys = []
    for (l0, w0), (l1, w1) in zip(stations, stations[1:]):
        for sx in (-1, 1):
            for sn in (-1, 1):
                t0, t1 = thick * min(1, w0 / .012), thick * min(1, w1 / .012)
                q = [o + d * l0 + n * sn * t0, o + d * l0 + s * sx * w0, o + d * l1 + s * sx * w1, o + d * l1 + n * sn * t1]
                polys.append(q if sx * sn > 0 else q[::-1])
    return facets(polys)


def cloth(point, nu, nv, thick=.008):
    """point(u, v) -> konum; u, v 0..1. Iki yuzlu ince kumas."""
    grid = np.array([[point(u, v) for u in np.linspace(0, 1, nu)] for v in np.linspace(0, 1, nv)], float)
    n = unit(np.cross(np.gradient(grid, axis=1), np.gradient(grid, axis=0)))
    v = np.concatenate([(grid + n * thick / 2).reshape(-1, 3), (grid - n * thick / 2).reshape(-1, 3)])
    nn = np.concatenate([n.reshape(-1, 3), -n.reshape(-1, 3)])
    f, m = [], nu * nv
    for j in range(nv - 1):
        for i in range(nu - 1):
            a, b, c, d = j * nu + i, j * nu + i + 1, (j + 1) * nu + i + 1, (j + 1) * nu + i
            f += [(a, c, b), (a, d, c), (m + a, m + b, m + c), (m + a, m + c, m + d)]
    f = np.array(f)
    wrong = np.einsum("ij,ij->i", np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]), nn[f[:, 0]]) < 0
    f[wrong] = f[wrong][:, ::-1]
    return v, nn, f


def merge(*meshes):
    v, n, f, start = [], [], [], 0
    for a, b, c in meshes:
        v.append(a)
        n.append(b)
        f.append(c + start)
        start += len(a)
    return np.concatenate(v), np.concatenate(n), np.concatenate(f)


# ------------------------------------------------------------------ figur

class Fig:
    """Kemikler + yumusak govdeler + sert parcalar. export() tek agda toplar."""

    def __init__(self, name, scale=.73):
        self.name, self.scale = name, scale
        self.bind, self.parent, self.aims, self.turns = {}, {}, {}, {}
        self.softs, self.hards, self.level, self.kept = [], [], set(), set()

    def bone(self, name, at, parent=None):
        self.bind[name] = np.array(at, float)
        self.parent[name] = parent

    def soft(self, **options):
        shape = Soft(**options)
        self.softs.append(shape)
        return shape

    def pose(self):
        """Durus: kemik yonleri hedefe cevrilir. {kemik: (donus, konum)} (dunya)."""
        world = {}
        for name, parent in self.parent.items():
            rp, tp = world[parent] if parent else (np.eye(3), np.zeros(3))
            offset = self.bind[name] - (self.bind[parent] if parent else 0)
            if name in self.aims:
                child, direction = self.aims[name]
                r = rotation_between(self.bind[child] - self.bind[name], direction)
            elif name in self.level:
                r = np.eye(3)
            else:
                r = rp @ self.turns.get(name, np.eye(3))
            world[name] = (r, tp + rp @ offset)
        return world

    def hard(self, mesh, mat, bone, posed=False, weights=None, tint=None):
        v, n, f = mesh
        if posed:
            r, t = self.pose()[bone]
            v, n = (v - t) @ r + self.bind[bone], n @ r
        self.hards.append((v, n, f, mat, bone, weights, tint))

    def keep_hard(self, mesh, mat, bone, tint=None):
        """Yuz gibi ince parcalar: ayrintili modelde sadelestirilmez."""
        self.hard(mesh, mat, bone, tint=tint)
        self.kept.add(id(self.hards[-1][0]))

    def body_field(self, p, torso=False):
        d = np.full(len(p), 9.)
        for shape in self.softs:
            part = shape.field(p, torso)
            if part is not None:
                d = np.minimum(d, part)
        return d

    def surface_y(self, x, z, front=True, limit=.6):
        """Verilen x, z'de govdenin on (ya da arka) yuzeyinin y'si. Kumas buna gore oturur."""
        x, z = np.broadcast_arrays(np.asarray(x, float), np.asarray(z, float))
        shape = x.shape
        y = np.full(x.size, -limit if front else limit)
        p = np.column_stack([x.ravel(), y, z.ravel()])
        for _ in range(40):
            d = self.body_field(p, True)
            p[:, 1] += np.clip(d, 0, .08) * (1 if front else -1)
        missed = np.abs(p[:, 1]) > .25 if front else np.abs(p[:, 1]) > .3
        p[missed, 1] = np.nan
        return p[:, 1].reshape(shape)

    def export(self):
        names = list(self.bind)
        chunks = []
        for shape in self.softs:
            v, n, f = shape.mesh()
            mats, weight, bones = shape.attributes(v)
            table = np.zeros((len(v), len(names)))
            for column, bone in enumerate(bones):
                table[:, names.index(bone)] += weight[:, column]
            rgb = MAT_RGB[mats].copy()
            for c, r, colour, strength in shape.tints:
                k = np.clip(1.6 - np.sqrt((((v - c) / r) ** 2).sum(1)) * 1.1, 0, 1)[:, None] * strength
                rgb = rgb * (1 - k) + colour * k
            chunks.append((v, n, f, mats, rgb, table))
        for v, n, f, mat, bone, weights, tint in self.hards:
            table = np.zeros((len(v), len(names)))
            if weights is None:
                table[:, names.index(bone)] = 1
            else:
                for other, values in weights(v).items():
                    table[:, names.index(other)] += values
            mats = np.full(len(v), MAT_ID[mat])
            rgb = MAT_RGB[mats].copy()
            if tint is not None:
                rgb = tint(v, rgb)
            chunks.append((v, n, f, mats, rgb, table))
        self.keep_parts = [i for i, shape in enumerate(self.softs) if shape.keep] + [len(self.softs) + i for i, h in enumerate(self.hards) if id(h[0]) in self.kept]
        v = np.concatenate([c[0] for c in chunks])
        n = np.concatenate([c[1] for c in chunks])
        starts = np.cumsum([0] + [len(c[0]) for c in chunks[:-1]])
        f = np.concatenate([c[2] + s for c, s in zip(chunks, starts)])
        mats = np.concatenate([c[3] for c in chunks])
        rgb = np.concatenate([c[4] for c in chunks])
        table = np.concatenate([c[5] for c in chunks])
        # Kuytular koyulasir (ortam golgesi), yuzey hafif lekelenir, kenarlar asinir.
        part = np.repeat(np.arange(len(chunks)), [len(c[0]) for c in chunks]).astype(float)
        ao = occlusion(v, unit(n), f, .0135 * max(1.0, np.ptp(v, axis=0).max() / 2.6))
        mottled = .84 + .22 * noise3(v * 9) + .12 * noise3(v * 31, 3)
        wear = edge_wear(v, unit(n), f, part)
        fx = MAT_FX[mats]
        hard = np.where(fx[:, 0] > .4, 1.0, np.where(np.isin(MAT_DETAIL[mats], (2, 8, 9, 12)), .55, .15))
        edge = 1 + hard * np.clip(wear * 2.2 - .28, 0, .8) - .4 * hard * np.clip(-wear * 2.2 - .12, 0, .8)
        glowing = fx[:, 2:3] > .1
        # Goz aki kapagin golgesinde bogulmaz.
        ao = np.where(mats == MAT_ID["eyewhite"], np.maximum(ao, .82), ao)
        mottled = np.where(mats == MAT_ID["eyewhite"], 1, mottled)
        warm = np.array([1, .93, .88])
        shade = ao[:, None] ** (1.05 / warm)
        # "base" golgesiz boyadir: atolye.py onu Blender'da pisirilen gercek isikla carpar.
        base = np.where(glowing, rgb, np.clip(rgb * (mottled * edge)[:, None], 0, 1))
        rgb = np.where(glowing, rgb, np.clip(rgb * shade * (mottled * edge)[:, None], 0, 1))
        if table.shape[1] < 4:
            table = np.column_stack([table, np.zeros((len(table), 4 - table.shape[1]))])
        order = np.argsort(-table, 1)[:, :4]
        weights = np.take_along_axis(table, order, 1)
        weights /= weights.sum(1, keepdims=True)
        return {"v": v, "n": unit(n), "f": f, "rgb": rgb, "base": base, "fx": MAT_FX[mats], "detail": MAT_DETAIL[mats], "bone": order, "weight": weights, "part": np.repeat(np.arange(len(chunks)), [len(c[0]) for c in chunks]).astype(float)}


def nearest(source, target):
    return cKDTree(source).query(target)[1]


def reorder(f, count):
    """Ucgenleri komsuluga, koseleri ilk kullanima gore siralar: art arda gelen sayilar birbirine benzer, dosya kuculur."""
    f = np.asarray(f)
    edges = np.sort(np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]), axis=1)
    owner = np.tile(np.arange(len(f)), 3)
    key = edges[:, 0].astype(np.int64) * count + edges[:, 1]
    order = np.argsort(key, kind="stable")
    key, owner = key[order], owner[order]
    near = [[] for _ in range(len(f))]
    for i in np.nonzero(key[1:] == key[:-1])[0]:
        a, b = int(owner[i]), int(owner[i + 1])
        near[a].append(b)
        near[b].append(a)
    done = np.zeros(len(f), bool)
    out = []
    for start in range(len(f)):
        stack = [] if done[start] else [start]
        while stack:
            t = stack.pop()
            if done[t]:
                continue
            done[t] = True
            out.append(t)
            stack.extend(n for n in near[t] if not done[n])
    flat = f[out].ravel()
    _, first = np.unique(flat, return_index=True)
    used = flat[np.sort(first)]
    rank = np.full(count, -1)
    rank[used] = np.arange(len(used))
    return rank[f[out]], used


def encode(mesh):
    """Fark kodlu bayt duzlemleri: her nitelik ayri sirada, komsu koseyle arasindaki farkla yazilir (figures.js acar)."""
    faces, used = reorder(mesh["f"], len(mesh["v"]))
    data = {k: mesh[k][used] for k in ("v", "n", "rgb", "fx", "detail", "bone", "weight")}
    rgb = np.clip(data["rgb"], 0, 1)
    srgb = np.where(rgb <= .0031308, rgb * 12.92, 1.055 * rgb ** (1 / 2.4) - .055)
    turn = lambda a: np.column_stack([a[:, 0], a[:, 2], -a[:, 1]])
    position = turn(data["v"])
    span = float(np.abs(position).max())
    step = np.diff(np.round(position / span * 8191).astype(np.int32), axis=0, prepend=0)
    zigzag = (step << 1) ^ (step >> 31)
    planes = [plane for i in range(3) for plane in (zigzag[:, i] & 255, zigzag[:, i] >> 8)]
    shade = np.column_stack([np.round(turn(data["n"]) * 63), np.round(srgb * 127), data["detail"], np.round(data["fx"] * 63)]).astype(np.int32)
    planes += list((np.diff(shade, axis=0, prepend=0) & 255).T)
    planes += list(data["bone"].astype(np.int32).T) + list(np.round(data["weight"] * 63).astype(np.int32).T)
    flat = faces.ravel()
    peak = np.maximum.accumulate(np.concatenate([[-1], flat]))[:-1] + 1
    planes += [(peak - flat) & 255, (peak - flat) >> 8]
    return b"".join(np.asarray(p).astype("u1").tobytes() for p in planes), len(used), len(faces), span


class Pack:
    """Butun modelleri tek ikili dosyada toplar."""

    def __init__(self):
        self.blob, self.index = bytearray(), {}

    def add(self, key, meshes, joints=None, scale=1):
        entry = {"lods": [], "scale": scale, "joints": joints or []}
        for mesh in meshes:
            data, verts, tris, span = encode(mesh)
            entry["lods"].append([len(self.blob), verts, tris, round(span, 5)])
            self.blob += data
        self.index[key] = entry

    def write(self, path, parts=4):
        """Sikistirir ve barindirma sitelerinin sinirina takilmayacak parcalara boler."""
        head = json.dumps(self.index, separators=(",", ":"))
        text = base64.b64encode(gzip.compress(bytes(self.blob), 9)).decode()
        size = -(-len(text) // parts // 4) * 4  # her parca tek basina cozulebilsin diye 4'un kati
        stem = path[:-3] if path.endswith(".js") else path
        for i in range(parts):
            with open(f"{stem}-{i + 1}.js", "w", encoding="utf-8", newline="\n") as handle:
                if i == 0:
                    handle.write("// kaynak/uret.py ve paketle.py tarafindan uretildi\n")
                    handle.write(f"window.MODEL_INDEX={head};\nwindow.MODEL_DATA=[];\n")
                handle.write(f'window.MODEL_DATA[{i}]="{text[i * size:(i + 1) * size]}";\n')
        return len(text)


def lower_detail(mesh, share):
    """Ayni gorunumun az ucgenli hali: once ayni yerdeki koseler kaynatilir, sonra buzulur."""
    part = mesh.get("part", np.zeros(len(mesh["v"])))
    keyed = np.column_stack([np.round(mesh["v"], 5), part])
    _, first, back = np.unique(keyed, axis=0, return_index=True, return_inverse=True)
    welded = back.reshape(-1)[mesh["f"]]
    welded = welded[(welded[:, 0] != welded[:, 1]) & (welded[:, 1] != welded[:, 2]) & (welded[:, 2] != welded[:, 0])]
    v, f, kept = decimate(mesh["v"][first], welded, int(len(mesh["f"]) * share), True)
    # Renk yalniz ayni parcadan alinir; ust uste duran kumaslar birbirine karismaz.
    label = part[first][kept]
    match = nearest(np.column_stack([mesh["v"], part * 9]), np.column_stack([v, label * 9]))
    # Normal, en yakin koseden degil yeni yuzeyden: ince levhalarda ters donmesin.
    n = np.zeros_like(v)
    cross = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    for i in range(3):
        np.add.at(n, f[:, i], cross)
    return {"v": v, "n": unit(n), "f": f, "part": label, **{k: mesh[k][match] for k in ("rgb", "base", "fx", "detail", "bone", "weight") if k in mesh}}


def split_parts(mesh, chosen):
    """Agi, parca numarasina gore ikiye ayirir."""
    mask = np.isin(mesh["part"], chosen)
    out = []
    for want in (mask, ~mask):
        index = np.cumsum(want) - 1
        faces = mesh["f"][want[mesh["f"][:, 0]]]
        out.append({**{k: mesh[k][want] for k in mesh if k != "f"}, "f": index[faces]})
    return out


def join(a, b):
    # Yapraklar ve baslar dogrudan boyanir; golgesiz rengi olmayan parcanin kendi rengi onun yerine gecer.
    a, b = (m if "base" in m else {**m, "base": m["rgb"]} for m in (a, b))
    return {**{k: np.concatenate([a[k], b[k]]) for k in a if k != "f"}, "f": np.concatenate([a["f"], b["f"] + len(a["v"])])}


def thin(mesh, cap, kept):
    """Ucgen sayisini sinira indirir; korunan parcalara (yuz) dokunmaz."""
    if len(mesh["f"]) <= cap:
        return mesh
    if not kept:
        return lower_detail(mesh, cap / len(mesh["f"]))
    face_, rest = split_parts(mesh, kept)
    room = max(cap - len(face_["f"]), int(cap * .5))
    return join(face_, lower_detail(rest, room / len(rest["f"])) if len(rest["f"]) > room else rest)


def quaternion(r):
    w = math.sqrt(max(0, 1 + r[0, 0] + r[1, 1] + r[2, 2])) / 2
    x = math.copysign(math.sqrt(max(0, 1 + r[0, 0] - r[1, 1] - r[2, 2])) / 2, r[2, 1] - r[1, 2])
    y = math.copysign(math.sqrt(max(0, 1 - r[0, 0] + r[1, 1] - r[2, 2])) / 2, r[0, 2] - r[2, 0])
    z = math.copysign(math.sqrt(max(0, 1 - r[0, 0] - r[1, 1] + r[2, 2])) / 2, r[1, 0] - r[0, 1])
    # Blender (x, y, z) -> three (x, z, -y)
    return [round(a, 5) for a in (x, z, -y, w)]


def joints_of(fig):
    world = fig.pose()
    names = list(fig.bind)
    rows = []
    for name in names:
        parent = fig.parent[name]
        local = world[parent][0].T @ world[name][0] if parent else world[name][0]
        b = fig.bind[name]
        rows.append([name, names.index(parent) if parent else -1, [round(float(a), 4) for a in (b[0], b[2], -b[1])], quaternion(local)])
    return rows
