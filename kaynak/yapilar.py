# Yaprakli agaclar, sivri kayalar, irklara ozgu koyler, kaleler ve harita susleri. doga.py'den sonra calisir.
from scipy.spatial import ConvexHull

for _name, _row in {
    "slate": ("#4c5560", 0, .7, 0, 0, 9), "tile": ("#8a3f2a", 0, .8, 0, 0, 9), "thatch": ("#a98a4e", 0, .95, 0, 0, 10), "plaster": ("#c9b894", 0, .95, 0, 0, 9), "beam": ("#4a3322", 0, .85, 0, 0, 8),
    "plank": ("#7d5c3a", 0, .85, 0, 0, 8), "ashlar": ("#8d877c", 0, .92, 0, 0, 9), "ashlar2": ("#7a756d", 0, .92, 0, 0, 9), "moss": ("#5b6b34", 0, .95, 0, 0, 9), "adobe": ("#c49a68", 0, .95, 0, 0, 9), "adobe2": ("#d8b888", 0, .95, 0, 0, 9),
    "window": ("#ffb45a", 0, 0, .9, 0, 0), "snow": ("#e8edf2", 0, .9, 0, 0, 9), "granite": ("#77726b", 0, .95, 0, 0, 9), "granite2": ("#8c8478", 0, .95, 0, 0, 9), "redrock": ("#a8623c", 0, .95, 0, 0, 9), "redrock2": ("#c07a4c", 0, .95, 0, 0, 9),
    "basalt2": ("#3a3330", 0, .95, 0, 0, 9), "crypt": ("#6c6a72", 0, .95, 0, 0, 9), "shell": ("#c9b8a0", .05, .4, 0, 0, 9), "coral": ("#b85a4a", 0, .7, 0, 0, 9), "hay": ("#b99b4a", 0, .95, 0, 0, 10), "wheat": ("#c9a54a", 0, .9, 0, 0, 10),
    "petal1": ("#d8c23a", 0, .8, 0, 0, 0), "petal2": ("#c8d0ea", 0, .8, 0, 0, 0), "petal3": ("#b8485a", 0, .8, 0, 0, 0), "petal4": ("#7a5ab8", 0, .8, 0, 0, 0), "blade1": ("#5f7f34", 0, .9, 0, 0, 0), "blade2": ("#88a04a", 0, .9, 0, 0, 0), "blade3": ("#b0a052", 0, .9, 0, 0, 0),
    "birchbark": ("#cfc9bb", 0, .9, 0, 0, 8), "ironwork": ("#3c3e42", .7, .55, 0, 0, 4), "ropes": ("#9a8258", 0, .95, 0, 0, 1), "hide": ("#9a7a54", 0, .9, 0, 0, 2), "hide2": ("#7a5a3c", 0, .9, 0, 0, 2), "marble": ("#c9c5b8", 0, .7, 0, 0, 9), "goldleaf": ("#c99a3c", .9, .35, 0, 0, 4), "sail": ("#b8ab8c", 0, .95, 0, 0, 1),
}.items():
    MATS[_name] = _row
MAT_NAMES = list(MATS)
MAT_ID = {name: i for i, name in enumerate(MAT_NAMES)}
MAT_RGB = np.array([hex_linear(MATS[n][0]) for n in MAT_NAMES])
MAT_FX = np.array([[MATS[n][1], MATS[n][2], min(MATS[n][3] / 3, 1), MATS[n][4]] for n in MAT_NAMES], float)
MAT_DETAIL = np.array([MATS[n][5] for n in MAT_NAMES])


def new_prop():
    f = Fig("prop", 1.0)
    f.s = f.b = 1.0
    f.bone("root", (0, 0, 0))
    return f


def raw_mesh(v, n, faces, rgb, detail, fx=(0, .9, 0, 0)):
    k = len(v)
    return {"v": np.asarray(v, float), "n": unit(n), "f": np.asarray(faces, int), "rgb": np.asarray(rgb, float), "fx": np.tile(np.array(fx, float), (k, 1)), "detail": np.full(k, detail), "bone": np.zeros((k, 4), int),
            "weight": np.tile([1., 0, 0, 0], (k, 1)), "part": np.zeros(k)}


def plus(*meshes):
    out = meshes[0]
    for i, m in enumerate(meshes[1:], 1):
        m = {**m, "part": m["part"] + 100 * i}
        out = join(out, m)
    return out


# ------------------------------------------------------------------ yaprak

def leaves(points, outward, size, tones, rnd, long=1.5, droop=0.0, fold=.25, shade=None):
    """Her noktaya iki ucgenlik bir yaprak. Normal, tacin disina bakar: golgeleme pamuk gibi yumusak olur."""
    k = len(points)
    out = unit(outward)
    spin = unit(rnd.normal(size=(k, 3)))
    axis = unit(out * .55 + spin * .8 + [0, 0, -droop])
    side = unit(np.cross(axis, out) + 1e-4)
    s = size * rnd.uniform(.7, 1.25, k)[:, None]
    tip, mid = points + axis * s * long, points + axis * s * long * .45
    a, b = mid + side * s * .5 + out * s * fold * .3, mid - side * s * .5 + out * s * fold * .3
    v = np.stack([points, a, tip, b], 1).reshape(-1, 3)
    n = np.repeat(unit(out + [0, 0, .35]), 4, 0)
    base = np.arange(k)[:, None] * 4
    f = np.concatenate([base + [0, 1, 2], base + [0, 2, 3], base + [0, 2, 1], base + [0, 3, 2]])
    pick = rnd.integers(0, len(tones), k)
    rgb = np.array([hex_linear(t) for t in tones])[pick] * rnd.uniform(.78, 1.22, (k, 1))
    if shade is not None:
        rgb = rgb * shade[:, None]
    rgb = np.repeat(rgb, 4, 0)
    rgb[2::4] *= 1.18
    rgb[0::4] *= .72
    return raw_mesh(v, n, f, np.clip(rgb, 0, 1), 0)


def bough(f, points, radii, mat="bark", sides=7):
    f.hard(tube(points, radii, sides), mat, "root")


def broadleaf(level, height, seed, tones, spread=.34, bark="bark", clusters=11, trunk=.075, long=1.45, weep=0.0):
    rnd, py = np.random.default_rng(seed), random.Random(seed)
    f = new_prop()
    fork = height * .34
    lean = np.array([py.uniform(-.05, .05), py.uniform(-.05, .05), 0])
    bough(f, [(0, 0, -.12), lean * .4 + [0, 0, fork * .5], lean + [0, 0, fork], lean * 1.6 + [0, 0, height * .62]], [trunk * 1.35, trunk * .86, trunk * .70, trunk * .30], bark, 9 if level == 0 else 6)
    for i in range(5):
        a = i * math.tau / 5 + .4
        f.hard(tube([(0, 0, .05), (math.cos(a) * trunk * 1.5, math.sin(a) * trunk * 1.5, .0), (math.cos(a) * trunk * 2.6, math.sin(a) * trunk * 2.6, -.05)], [trunk * .6, trunk * .4, .004], 5), bark, "root")
    blobs = []
    for i in range(clusters):
        a = i * 2.4 + py.uniform(-.3, .3)
        t = (i + .5) / clusters
        d = spread * (1.0 - .62 * t ** 1.6) * py.uniform(.75, 1.1) * (0 if i == clusters - 1 else 1)
        c = lean * 1.5 + np.array([math.cos(a) * d, math.sin(a) * d, height * (.50 + .40 * t)])
        blobs.append((c, spread * py.uniform(.44, .60) * (1.05 - .25 * t)))
        bough(f, [lean + [0, 0, fork * (.85 + .4 * t)], (lean + [0, 0, fork] + c) / 2 + [0, 0, .02], c], [trunk * .42, trunk * .26, .006], bark, 5)
    wood = f.export()
    if level:
        wood = lower_detail(wood, (.5, .22)[level - 1])
    # Ici dolu gorunsun diye koyu cekirdek
    core = new_prop()
    for c, r in blobs:
        core.hard(ball(c, np.array([r, r, r * .8]) * .72, 8 if level == 0 else 6, 6 if level == 0 else 4), "leaf", "root")
    dark = core.export()
    dark["rgb"] = np.tile(hex_linear(tones[0]) * .60, (len(dark["v"]), 1))
    dark["detail"][:] = 0
    count, size = ((86, .058), (30, .098), (11, .165))[level]
    centre = np.mean([c for c, _ in blobs], 0) - [0, 0, height * .10]
    pts, outs, shades = [], [], []
    for c, r in blobs:
        d = unit(rnd.normal(size=(count, 3)) + [0, 0, .25])
        p = c + d * np.array([r, r, r * .82]) * rnd.uniform(.72, 1.04, (count, 1))
        pts.append(p)
        outs.append(unit(d * .6 + unit(p - centre) * .8))
        shades.append(np.clip(.62 + .55 * (p[:, 2] - height * .45) / (height * .5), .5, 1.15))
    green = leaves(np.concatenate(pts), np.concatenate(outs), size * height ** .5, tones, rnd, long, weep, shade=np.concatenate(shades))
    return plus(wood, dark, green)


def conifer(level, height, seed, tones, tiers=8, width=.36, snow=False):
    rnd = np.random.default_rng(seed)
    f = new_prop()
    bough(f, [(0, 0, -.1), (0, 0, height * .5), (0, 0, height * .97)], [.055, .036, .006], "bark", 8 if level == 0 else 5)
    wood = f.export()
    tiers = (tiers, max(5, tiers - 2), 4)[level]
    fronds = (15, 9, 7)[level]
    V, N, F, C = [], [], [], []
    start = 0
    for i in range(tiers):
        t = i / (tiers - 1)
        z = height * (.17 + .74 * t)
        r = width * (1 - t) ** .82 + .035
        for layer in range(2 if level == 0 else 1):
            for k in range(fronds):
                a = (k + .5 * (i % 2) + .25 * layer) * math.tau / fronds + rnd.uniform(-.12, .12)
                l = r * rnd.uniform(.85, 1.12) * (1 - .22 * layer)
                d = np.array([math.cos(a), math.sin(a), 0])
                s = np.array([-d[1], d[0], 0])
                w = l * (.20 if level == 0 else .34 if level == 1 else .48) + .012
                drop = .34 + .22 * (1 - t)
                q = lambda u, x, up=0: np.array([0, 0, z + .05 * layer]) + d * l * u + s * x * w + np.array([0, 0, -drop * l * u ** 1.5 + .05 * (1 - u) + up])
                pts = [q(.02, 0, .02), q(.42, 1.0, -.015), q(.45, 0, .02), q(.42, -1.0, -.015), q(.74, .72, -.018), q(.76, 0, .012), q(.74, -.72, -.018), q(1.06, 0, -.005)]
                tri = [(0, 1, 2), (0, 2, 3), (2, 1, 4), (2, 4, 5), (2, 5, 6), (2, 6, 3), (5, 4, 7), (5, 7, 6)]
                V += pts
                n = unit(d * .75 + [0, 0, .75])
                N += [n] * 8
                F += [(x + start, y + start, zz + start) for x, y, zz in tri] + [(x + start, zz + start, y + start) for x, y, zz in tri]
                tone = hex_linear(tones[int(rnd.integers(0, len(tones)))]) * rnd.uniform(.8, 1.2)
                fall = np.array([.42, .95, .62, .95, 1.10, .85, 1.10, 1.30])
                colour = tone * fall[:, None] * (.72 + .4 * t)
                if snow:
                    k_ = np.array([.35, .75, .95, .75, .7, .95, .7, .6])[:, None] * rnd.uniform(.65, 1.0)
                    colour = colour * (1 - k_) + hex_linear("#e6ecf2") * k_
                C.append(colour)
                start += 8
    green = raw_mesh(np.array(V), np.array(N), np.array(F), np.clip(np.concatenate(C), 0, 1), 0)
    core = new_prop()
    core.hard(lathe([(width * .55, height * .16), (width * .30, height * .52), (.01, height * .95)], sides=8), "leaf", "root")
    dark = core.export()
    dark["rgb"] = np.tile(hex_linear(tones[0]) * .60, (len(dark["v"]), 1))
    dark["detail"][:] = 0
    return plus(wood, dark, green)


def bare_tree(level, height=1.15, seed=5, mat="bark", snow=False):
    rnd = random.Random(seed)
    f = new_prop()

    def grow(o, d, l, r, depth):
        mid = o + d * l * .5 + np.array([rnd.uniform(-.06, .06), rnd.uniform(-.06, .06), rnd.uniform(-.01, .04)]) * l * 1.6
        e = o + d * l + np.array([rnd.uniform(-.1, .1), rnd.uniform(-.1, .1), 0]) * l
        f.hard(tube([o, mid, e], [r, r * .78, r * .56 if depth else .002], 7 if depth > 1 else 5), mat, "root")
        if depth:
            for i in range(3 if depth > 1 else 2):
                a = rnd.uniform(0, math.tau)
                grow(e if i else mid, unit(d * .8 + np.array([math.cos(a), math.sin(a), rnd.uniform(.0, .5)]) * .8), l * rnd.uniform(.55, .75), r * .52, depth - 1)
    grow(np.array([0, 0, -.1]), unit([.06, .02, 1]), height * .48, .075, 3)
    for i in range(5):
        a = i * 1.26
        f.hard(tube([(0, 0, .06), (math.cos(a) * .10, math.sin(a) * .10, 0), (math.cos(a) * .20, math.sin(a) * .20, -.05)], [.045, .028, .003], 5), mat, "root")
    m = f.export()
    if snow:
        m = cover(m, "snow", .35)
    return m if level == 0 else lower_detail(m, (.45, .2)[level - 1])


# ------------------------------------------------------------------ kaya

def stone_hull(rnd, size, at, squash=(1, 1, 1), points=22, taper=0.0, lean=(0, 0)):
    """Rastgele noktalarin dis kabugu: kirik, duz yuzlu kaya."""
    p = unit(rnd.normal(size=(points, 3))) * rnd.uniform(.82, 1.0, (points, 1)) * np.array(squash)
    k = (p[:, 2] / squash[2] + 1) / 2
    p[:, :2] *= (1 - taper * k)[:, None]
    p[:, 0] += lean[0] * k
    p[:, 1] += lean[1] * k
    hull = ConvexHull(p)
    tri = p[hull.simplices]
    flip = np.einsum("ij,ij->i", np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]), hull.equations[:, :3]) < 0
    tri[flip] = tri[flip][:, ::-1]
    # Buyuk yuzler bolunup hafifce kirilir.
    a, b, c = tri[:, 0], tri[:, 1], tri[:, 2]
    m = (a + b + c) / 3 + unit(np.cross(b - a, c - a)) * rnd.uniform(-.05, .035, (len(tri), 1))
    tri = np.concatenate([np.stack([a, b, m], 1), np.stack([b, c, m], 1), np.stack([c, a, m], 1)])
    v = tri.reshape(-1, 3) * size + np.array(at)
    n = np.repeat(unit(np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])), 3, 0)
    return v, n, np.arange(len(v)).reshape(-1, 3)


def crag2_(height, seed, mats=("granite", "granite2"), cap=None, spires=6):
    rnd = np.random.default_rng(seed)
    f = new_prop()
    for i in range(spires):
        a = i * 2.4 + rnd.uniform(-.4, .4)
        d = 0 if i == 0 else rnd.uniform(.16, .34)
        h = height * (1 if i == 0 else rnd.uniform(.38, .78))
        w = .26 * (1.1 if i == 0 else rnd.uniform(.55, .9))
        f.hard(stone_hull(rnd, 1, (math.cos(a) * d, math.sin(a) * d, h * .36 - .08), (w, w * rnd.uniform(.75, 1.1), h * .64), 26, .62, (rnd.uniform(-.07, .07), rnd.uniform(-.07, .07))), mats[i % len(mats)], "root")
    for i in range(5):
        a = rnd.uniform(0, math.tau)
        d = rnd.uniform(.30, .46)
        r = rnd.uniform(.05, .11)
        f.hard(stone_hull(rnd, r, (math.cos(a) * d, math.sin(a) * d, r * .3), (1, .9, .7), 14), mats[1 % len(mats)], "root")
    m = f.export()
    # Katman cizgileri
    band_ = .88 + .16 * np.sin(m["v"][:, 2] * 34 + 3 * noise3(m["v"] * 3))
    m["rgb"] = np.clip(m["rgb"] * band_[:, None], 0, 1)
    if cap:
        m = cover(m, cap[0], cap[1], height * cap[2])
    return m


def peak(height, radius, seed, tones=("#7d766c", "#5f5a55", "#968d80"), low="#5d6b3c", snow=None, spurs=3):
    """Yagmurun oydugu sirtlari olan dag: birkac doruk ve aralarinda inen dereler."""
    rnd = np.random.default_rng(seed)
    turns, rings = 40, 15
    a = np.linspace(0, math.tau, turns, endpoint=False)
    k = np.linspace(0, 1, rings) ** .92
    grid = np.stack([np.outer(k, np.cos(a)), np.outer(k, np.sin(a))], -1).reshape(-1, 2)
    grid += rnd.normal(size=grid.shape) * .018 * (np.repeat(k, turns)[:, None] > .02)
    tops = [(0, 0, 1.0, .98)]
    for i in range(spurs):
        w = i * math.tau / spurs + rnd.uniform(-.5, .5)
        d = rnd.uniform(.30, .46)
        tops.append((math.cos(w) * d, math.sin(w) * d, rnd.uniform(.42, .72), rnd.uniform(.50, .62)))
    flat = np.column_stack([grid * 2.6, np.full(len(grid), seed * 3.1)])
    unitary = lambda s, w: (s - s.min()) / max(1e-6, s.max() - s.min()) * w
    ridge = 1 - np.abs(unitary(noise3(flat, seed), 2) - 1)
    fine = unitary(noise3(flat * 3.1, seed + 5), 1)
    z = np.zeros(len(grid))
    for x, y, h, r in tops:
        far = np.clip(1 - np.linalg.norm(grid - [x, y], axis=1) / r, 0, 1)
        z = np.maximum(z, h * far ** 1.12)
    edge = np.clip(1 - np.linalg.norm(grid, axis=1), 0, 1)
    # Doruktan inen keskin sirtlar ve aralarindaki dereler; asagi indikce derinlesir.
    far = np.linalg.norm(grid, axis=1)
    bend = unitary(noise3(np.column_stack([grid * 1.7, np.full(len(grid), seed * 1.7)]), seed + 9), 1)
    count = 5 + seed % 3
    phase = (np.arctan2(grid[:, 1], grid[:, 0]) / math.tau * count + bend * 1.5 + far * .5) % 1
    gully = np.abs(phase - .5) * 2
    z = z * (1 - .52 * gully ** .8 * np.clip(far * 1.9, 0, 1))
    grid = grid * (1 - .16 * gully * np.clip(far * 1.3, 0, 1))[:, None]
    z = z * (.72 + .40 * ridge) + (fine - .5) * .10 * np.minimum(1, edge * 4) * (z > .02)
    v = np.column_stack([grid * radius, z * height - .06])
    i, j = np.meshgrid(np.arange(rings - 1), np.arange(turns), indexing="ij")
    at = (i * turns + j).ravel()
    side = (i * turns + (j + 1) % turns).ravel()
    faces = np.concatenate([np.column_stack([at, at + turns, side]), np.column_stack([side, at + turns, side + turns])])
    tri = v[faces]
    cross = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])
    keep = np.linalg.norm(cross, axis=1) > 1e-7
    tri, n, faces = tri[keep], unit(cross[keep]), faces[keep]
    middle = tri.mean(1)
    # Kose normali yuz ile yumusak yuzey arasinda: hem kirik hem dogal durur.
    soft = np.zeros_like(v)
    for c in range(3):
        np.add.at(soft, faces[:, c], n)
    normals = unit(np.repeat(n, 3, 0) * .62 + unit(soft)[faces].reshape(-1, 3) * .38)
    grain = unitary(noise3(middle * 9, seed + 1), 1)
    rgb = hex_linear(tones[0]) + (hex_linear(tones[1]) - hex_linear(tones[0])) * grain[:, None]
    strata = .5 + .5 * np.sin(middle[:, 2] * 42 + 4 * noise3(middle * 4, seed + 2))
    rgb = rgb * (1 - .30 * strata[:, None]) + hex_linear(tones[2]) * .30 * strata[:, None]
    level = middle[:, 2] / height
    if low:
        green = np.clip((n[:, 2] - .38) * 3, 0, 1) * np.clip((.42 - level + .2 * (grain - .5)) * 5, 0, 1)
        rgb = rgb * (1 - green[:, None]) + hex_linear(low) * rnd.uniform(.8, 1.15, (len(rgb), 1)) * green[:, None]
    if snow is not None:
        white = np.clip((level - snow + .25 * (grain - .5)) * 7, 0, 1) * np.clip((n[:, 2] - (.22 if snow > .3 else .02)) * 4, 0, 1)
        rgb = rgb * (1 - white[:, None]) + hex_linear("#eef3f8") * white[:, None]
    hollow = np.clip(.62 + .55 * ridge[faces].mean(1), .5, 1.1) * (.92 - .34 * (gully * np.clip(far * 1.9, 0, 1))[faces].mean(1))
    rgb = np.repeat(np.clip(rgb * hollow[:, None], 0, 1), 3, 0)
    return raw_mesh(tri.reshape(-1, 3), normals, np.arange(len(tri) * 3).reshape(-1, 3), rgb, 9)


def crag3_(height, seed, tones=("#7d766c", "#5f5a55", "#968d80"), low="#5d6b3c", snow=None, mats=("granite", "granite2"), radius=.62):
    rnd = np.random.default_rng(seed)
    f = new_prop()
    for i in range(6):
        a = rnd.uniform(0, math.tau)
        d = radius * rnd.uniform(.72, .98)
        r = rnd.uniform(.05, .12)
        f.hard(stone_hull(rnd, r, (math.cos(a) * d, math.sin(a) * d, r * .3), (1, .9, .7), 14), mats[i % 2], "root")
    rubble = f.export()
    if snow is not None and snow < .3:
        rubble = cover(rubble, "snow", .4)
    return plus(peak(height, radius, seed, tones, low, snow), rubble)


def boulder(size, seed, mats=("granite", "granite2"), cap=None):
    rnd = np.random.default_rng(seed)
    f = new_prop()
    f.hard(stone_hull(rnd, size, (0, 0, size * .38), (1.1, .95, .75), 24), mats[0], "root")
    f.hard(stone_hull(rnd, size * .56, (size * 1.05, -size * .5, size * .20), (1, 1.1, .75), 18), mats[1], "root")
    f.hard(stone_hull(rnd, size * .36, (-size * .75, -size * .8, size * .12), (1.1, .9, .7), 14), mats[0], "root")
    m = f.export()
    return cover(m, *cap) if cap else m


# ------------------------------------------------------------------ ot, cicek, ekin

def grass_clump(seed, count=16, height=.15, spread=.10, tones=("blade1", "blade2"), bend=.5, wide=.0085, flowers=None):
    rnd = np.random.default_rng(seed)
    V, N, F, C = [], [], [], []
    k = 0
    for i in range(count):
        a, d = rnd.uniform(0, math.tau), spread * rnd.random() ** .6
        o = np.array([math.cos(a) * d, math.sin(a) * d, -.01])
        h = height * rnd.uniform(.6, 1.2)
        out = unit(np.array([math.cos(a), math.sin(a), 0]) + rnd.normal(size=3) * [.6, .6, 0])
        s = np.array([-out[1], out[0], 0]) * wide * rnd.uniform(.8, 1.3)
        b = bend * rnd.uniform(.4, 1.2) * h
        p = [o - s, o + s, o + out * b * .3 + [0, 0, h * .55] - s * .8, o + out * b * .3 + [0, 0, h * .55] + s * .8, o + out * b + [0, 0, h * .95]]
        V += p
        N += [unit(out * .25 + [0, 0, 1])] * 5
        tri = [(0, 1, 3), (0, 3, 2), (2, 3, 4)]
        F += [(x + k, y + k, z + k) for x, y, z in tri] + [(x + k, z + k, y + k) for x, y, z in tri]
        tone = MAT_RGB[MAT_ID[tones[int(rnd.integers(0, len(tones)))]]] * rnd.uniform(.8, 1.2)
        C += [tone * .45, tone * .45, tone * .9, tone * .9, tone * 1.35]
        k += 5
        if flowers and i % 3 == 0:
            top = o + out * b * 1.02 + [0, 0, h * 1.02]
            petal = MAT_RGB[MAT_ID[flowers[int(rnd.integers(0, len(flowers)))]]]
            for j in range(5):
                t = j * math.tau / 5
                e = np.array([math.cos(t), math.sin(t), .25]) * .020
                w = np.array([-math.sin(t), math.cos(t), 0]) * .009
                V += [top, top + e * .6 + w, top + e, top + e * .6 - w]
                N += [np.array([0, 0, 1.])] * 4
                F += [(k, k + 1, k + 2), (k, k + 2, k + 3), (k, k + 2, k + 1), (k, k + 3, k + 2)]
                C += [hex_linear("#c99a2a"), petal, petal * 1.1, petal]
                k += 4
    return raw_mesh(np.array(V), np.array(N), np.array(F), np.clip(np.array(C), 0, 1), 0)


# ------------------------------------------------------------------ yapi parcalari

def block(f, size, at, mat, turn=0.0, bevel=None, tilt=None):
    """Kenari pahli kutu; at alt yuzun ortasidir."""
    x, y, z = np.array(size) / 2
    b = min(size) * .10 if bevel is None else bevel
    r = euler(z=turn) if tilt is None else euler(z=turn) @ euler(*tilt)
    c = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
    low = [np.array([a * x, q * y, -z]) for a, q in c]
    mid = [np.array([a * x, q * y, z - b]) for a, q in c]
    top = [np.array([a * (x - b), q * (y - b), z]) for a, q in c]
    polys = [top]
    for i in range(4):
        j = (i + 1) % 4
        polys += [[low[i], low[j], mid[j], mid[i]], [mid[i], mid[j], top[j], top[i]]]
    v, n, faces = facets(polys)
    f.hard((v @ r.T + np.array(at, float) + [0, 0, z], n @ r.T, faces), mat, "root")


def masonry(f, length, height, thick, at, turn=0.0, rows=5, mats=("ashlar", "ashlar2"), seed=1, per=5.0):
    """Sasirtmali taslardan duvar."""
    rnd = random.Random(seed)
    r = euler(z=turn)
    h = height / rows
    for row in range(rows):
        x = -length / 2
        first = True
        while x < length / 2 - 1e-3:
            w = (length / per) * rnd.uniform(.75, 1.25) * (.55 if first and row % 2 else 1)
            w = min(w, length / 2 - x)
            if length / 2 - x - w < .03:
                w = length / 2 - x
            first = False
            depth = thick * rnd.uniform(.94, 1.08)
            block(f, (w - .006, depth, h - .004), np.array(at) + r @ np.array([x + w / 2, rnd.uniform(-.004, .004), row * h]), mats[0] if rnd.random() < .6 else mats[1], turn, .008)
            x += w


def gable(f, size, at, mat="tile", turn=0.0, over=.05, rows=6, ridge="beam", sag=.0):
    """Kiremit ya da saz sirali besik cati. size: (boy x, en y, yukseklik)."""
    L, W, H = size
    r = euler(z=turn)
    o = np.array(at, float)
    for side in (1, -1):
        for i in range(rows):
            t0, t1 = i / rows, (i + 1.35) / rows
            for k in range(max(3, int(L / .07))):
                n = max(3, int(L / .07))
                x0, x1 = -L / 2 - over + (L + 2 * over) * k / n, -L / 2 - over + (L + 2 * over) * (k + 1) / n
                jig = .006 * math.sin(k * 7.1 + i * 3.7)
                y = lambda t: side * (W / 2 + over) * (1 - t)
                z = lambda t, x: H * t - sag * (1 - (2 * x / (L + 2 * over)) ** 2)
                lift = .012 + jig
                q = [np.array([x0, y(t0), z(t0, x0) + lift]), np.array([x1 - .004, y(t0), z(t0, x1) + lift]), np.array([x1 - .004, y(min(t1, 1)), z(min(t1, 1), x1)]), np.array([x0, y(min(t1, 1)), z(min(t1, 1), x0)])]
                low = [p - [0, 0, .016] for p in q[:2]]
                polys = [q if side < 0 else q[::-1], ([low[0], low[1], q[1], q[0]] if side < 0 else [low[1], low[0], q[0], q[1]])]
                v, n_, faces = facets(polys)
                f.hard((v @ r.T + o, n_ @ r.T, faces), mat, "root", tint=lambda vv, rgb, k=k, i=i: rgb * (.80 + .36 * ((k * 37 + i * 17) % 11) / 10))
    f.hard(tube([o + r @ np.array([x, 0, H + .008 - sag * (1 - (2 * x / (L + 2 * over)) ** 2)]) for x in np.linspace(-L / 2 - over, L / 2 + over, 5)], .016, 6), ridge, "root")
    for x in (-L / 2, L / 2):
        tri = [np.array([x, -W / 2, 0]), np.array([x, W / 2, 0]), np.array([x, 0, H])]
        v, n_, faces = facets([tri if x > 0 else tri[::-1]])
        f.hard((v @ r.T + o, n_ @ r.T, faces), "plaster" if mat in ("tile", "slate", "thatch") else "plank", "root")


def house(f, size, at, turn=0.0, wall="plaster", roof="tile", stone=.30, seed=1, storey=True, chimney=True):
    """Ahsap hatilli orta cag evi."""
    L, W, H = size
    rnd = random.Random(seed)
    r = euler(z=turn)
    o = np.array(at, float)
    p = lambda x, y, z: o + r @ np.array([x, y, z])
    masonry(f, L, H * stone, W, o, turn, 2, ("ashlar", "ashlar2"), seed, 6)
    block(f, (L * (1.06 if storey else .98), W * (1.06 if storey else .98), H * (1 - stone)), p(0, 0, H * stone), wall, turn, .004)
    k = 1.06 if storey else .98
    b = .020
    z0, z1 = H * stone, H
    for sx in (-1, 1):
        for sy in (-1, 1):
            block(f, (b * 1.3, b * 1.3, z1 - z0), p(sx * L * k / 2, sy * W * k / 2, z0), "beam", turn, .003)
    for sy in (-1, 1):
        y = sy * (W * k / 2 + .004)
        for z in (z0, (z0 + z1) / 2, z1 - b):
            block(f, (L * k, b * .7, b), p(0, y, z), "beam", turn, .003)
        for x in np.linspace(-.5, .5, 5)[1:-1]:
            block(f, (b * .8, b * .7, z1 - z0), p(x * L * k, y, z0), "beam", turn, .003)
        for x in (-.375, .375):
            f.hard(tube([p((x - .11) * L * k, y, z0 + .01), p((x + .11) * L * k, y, (z0 + z1) / 2)], .008, 4), "beam", "root")
        for x in (-.13, .13):
            block(f, (L * .13, b, H * .17), p(x * L * k, y, (z0 + z1) / 2 + .02), "window", turn, .002)
            block(f, (L * .16, b * 1.3, .010), p(x * L * k, y, (z0 + z1) / 2 + .012), "beam", turn, .002)
    for sx in (-1, 1):
        x = sx * (L * k / 2 + .004)
        for z in (z0, z1 - b):
            block(f, (b * .7, W * k, b), p(x, 0, z), "beam", turn, .003)
        block(f, (b, W * .20, H * .17), p(x, 0, (z0 + z1) / 2 + .01), "window", turn, .002)
    # Kapi
    block(f, (L * .16, .022, H * .46), p(-L * .30, -W * k / 2 - .006, 0), "plank", turn, .004)
    block(f, (L * .20, .05, .016), p(-L * .30, -W * k / 2 - .02, H * .46), "beam", turn, .003)
    gable(f, (L * k, W * k, H * .78), p(0, 0, H), roof, turn, .05, 6)
    if chimney:
        masonry(f, .07, H * .95, .07, p(L * .28, W * .16, H * .95), turn, 5, ("ashlar2", "ashlar"), seed + 3, 2)


def fence(f, points, mat="plank", high=.12):
    for a, b in zip(points, points[1:]):
        a, b = np.array(a, float), np.array(b, float)
        n = max(2, int(np.linalg.norm(b - a) / .09))
        for i in range(n):
            q = a + (b - a) * i / n
            f.hard(tube([q + [0, 0, -.02], q + [0, 0, high * (1 + .12 * math.sin(i * 5))]], [.009, .008], 5), mat, "root")
        for z in (.45, .82):
            f.hard(tube([a + [0, 0, high * z], b + [0, 0, high * z]], .006, 4), mat, "root")


def barrel(f, at, r=.032, h=.075):
    f.hard(lathe([(.001, 0), (r * .85, 0), (r, h * .5), (r * .85, h), (.001, h)], at, sides=10), "plank", "root")
    for z in (.2, .8):
        f.hard(lathe([(r * .95, h * z - .004), (r * .98, h * z), (r * .95, h * z + .006)], at, sides=10), "ironwork", "root")


def well(f, at):
    o = np.array(at, float)
    for i in range(9):
        a = i * math.tau / 9
        for row in range(2):
            block(f, (.045, .030, .034), o + [math.cos(a + row * .35) * .062, math.sin(a + row * .35) * .062, row * .035], "ashlar" if (i + row) % 2 else "ashlar2", math.degrees(a + row * .35) + 90, .005)
    f.hard(ball(o + [0, 0, .045], (.052, .052, .004), 10, 4), "nagablue", "root")
    for x in (-.075, .075):
        f.hard(tube([o + [x, 0, 0], o + [x, 0, .20]], .009, 5), "beam", "root")
    f.hard(tube([o + [-.075, 0, .165], o + [.075, 0, .165]], .008, 5), "beam", "root")
    gable(f, (.17, .13, .06), o + [0, 0, .19], "tile", 0, .015, 2)


def village_human():
    f = new_prop()
    house(f, (.40, .27, .27), (-.18, .12, 0), 14, "plaster", "tile", seed=3)
    house(f, (.28, .22, .21), (.26, .20, 0), -28, "plaster", "thatch", seed=8, storey=False)
    house(f, (.24, .20, .19), (.30, -.22, 0), 62, "plaster", "tile", seed=5, storey=False, chimney=False)
    well(f, (-.02, -.22, 0))
    fence(f, [(-.50, -.05, 0), (-.46, -.32, 0), (-.22, -.40, 0)])
    barrel(f, (-.40, -.08, 0))
    barrel(f, (-.35, -.10, 0), .026, .06)
    for q in ((-.36, -.26, 0), (.06, .36, 0)):
        f.hard(lathe([(.075, 0), (.085, .05), (.060, .11), (.001, .15)], q, sides=11), "hay", "root")
    return f.export()


def village_elf():
    f = new_prop()
    # Dev agacin govdesine kurulmus evler
    f.hard(tube([(0, .05, -.1), (.02, .05, .22), (-.02, .06, .50), (.02, .04, .78)], [.17, .115, .095, .06], 11), "bark", "root")
    for i in range(7):
        a = i * math.tau / 7
        f.hard(tube([(0, .05, .10), (math.cos(a) * .16, .05 + math.sin(a) * .16, .02), (math.cos(a) * .30, .05 + math.sin(a) * .30, -.04)], [.08, .05, .008], 6), "bark", "root")
    for z, r, a0 in ((.24, .20, .4), (.48, .16, 3.4)):
        f.hard(lathe([(.10, z - .02), (r, z), (r + .008, z + .012), (.10, z + .014)], (0, .05, 0), sides=18), "plank", "root")
        for i in range(12):
            a = i * math.tau / 12
            o = np.array([math.cos(a) * r, .05 + math.sin(a) * r, z])
            f.hard(tube([o, o + [0, 0, .055]], .005, 4), "beam", "root")
        f.hard(tube([(math.cos(a) * r, .05 + math.sin(a) * r, z + .055) for a in np.linspace(0, math.tau, 19)], .005, 4), "beam", "root")
        c = np.array([math.cos(a0) * .13, .05 + math.sin(a0) * .13, z + .01])
        f.hard(lathe([(.085, 0), (.088, .06), (.080, .11)], c, sides=12), "plaster", "root")
        f.hard(lathe([(.125, .095), (.100, .13), (.050, .19), (.014, .27), (.001, .33)], c, sides=14), "leafcloth", "root")
        for i in range(3):
            q = a0 + (i - 1) * .8
            block(f, (.018, .034, .045), c + [math.cos(q) * .086, math.sin(q) * .086, .04], "window", math.degrees(q), .002)
    # Yerdeki kemerli koskler
    for x, y, t in ((-.36, -.12, 20), (.36, -.16, -30)):
        o = np.array([x, y, 0])
        for i in range(6):
            a = i * math.tau / 6
            f.hard(tube([o + [math.cos(a) * .085, math.sin(a) * .085, 0], o + [math.cos(a) * .080, math.sin(a) * .080, .13]], [.010, .008], 6), "marble", "root")
        f.hard(lathe([(.115, .125), (.100, .15), (.050, .20), (.012, .27), (.001, .31)], o, sides=14), "leafcloth", "root")
        f.hard(ball(o + [0, 0, .05], (.022, .022, .030), 8, 6), "greenfire", "root")
    for i in range(5):
        a = -2.4 + i * .45
        f.hard(ball((math.cos(a) * .42, .05 + math.sin(a) * .42, .10), .014, 7, 5), "crystal", "root")
        f.hard(tube([(math.cos(a) * .42, .05 + math.sin(a) * .42, 0), (math.cos(a) * .42, .05 + math.sin(a) * .42, .09)], .005, 4), "beam", "root")
    wood = f.export()
    rnd = np.random.default_rng(4)
    d = unit(rnd.normal(size=(300, 3)) + [0, 0, .5])
    p = np.array([0, .05, .82]) + d * np.array([.34, .34, .20]) * rnd.uniform(.5, 1.05, (300, 1))
    return plus(wood, leaves(p, d, .062, ("#5a7a34", "#6f8f3e", "#87a04a"), rnd))


def village_dwarf():
    f = new_prop()
    # Tepeye oyulmus tas salon
    rnd = np.random.default_rng(2)
    for x, y, r, h in ((0, .16, .34, .34), (-.26, .20, .24, .24), (.28, .18, .25, .28)):
        f.hard(stone_hull(rnd, 1, (x, y, h * .3), (r, r * .8, h * .8), 26, .3), "granite", "root")
    masonry(f, .42, .30, .12, (0, -.10, 0), 0, 5, ("ashlar", "ashlar2"), 4, 5)
    block(f, (.50, .16, .05), (0, -.10, .30), "ashlar2", 0, .012)
    gable(f, (.50, .20, .12), (0, -.10, .34), "slate", 0, .02, 3, "goldleaf")
    block(f, (.15, .03, .20), (0, -.165, 0), "plank", 0, .004)
    for x in (-.10, .10):
        block(f, (.045, .055, .25), (x, -.17, 0), "ashlar2", 0, .008)
        block(f, (.060, .070, .03), (x, -.17, .25), "goldleaf", 0, .006)
    f.hard(tube([(-.10, -.18, .24), (0, -.18, .29), (.10, -.18, .24)], .018, 7), "goldleaf", "root")
    for x in (-.165, .165):
        block(f, (.05, .02, .07), (x, -.165, .12), "window", 0, .003)
    house(f, (.24, .20, .15), (-.36, -.22, 0), 24, "ashlar", "slate", .5, 7, False)
    # Demirci ocagi
    masonry(f, .14, .10, .12, (.36, -.24, 0), -20, 2, ("ashlar2", "ashlar"), 9, 3)
    f.hard(ball((.36, -.24, .105), (.05, .045, .015), 9, 5), "ember", "root")
    masonry(f, .06, .20, .06, (.40, -.18, .08), -20, 5, ("ashlar2", "ashlar"), 11, 2)
    block(f, (.07, .035, .045), (.24, -.32, .03), "ironwork", 10, .008)
    f.hard(tube([(.24, -.32, 0), (.24, -.32, .035)], .02, 7), "beam", "root")
    barrel(f, (-.18, -.32, 0))
    barrel(f, (-.12, -.34, 0), .026, .06)
    m = f.export()
    return cover(m, "moss", .55, .22)


def village_orc():
    f = new_prop()
    for x, y, s, t in ((-.16, .12, 1.0, 0), (.27, .14, .78, 40), (.14, -.27, .62, 80)):
        o = np.array([x, y, 0])
        n = 9
        for i in range(n):
            a = i * math.tau / n + math.radians(t)
            b = o + np.array([math.cos(a) * .19, math.sin(a) * .19, 0]) * s
            tip = o + np.array([-math.cos(a) * .05, -math.sin(a) * .05, .47]) * s
            f.hard(tube([b, tip], [.013 * s, .008 * s], 5), "beam", "root")
        top = o + np.array([0, 0, .40]) * s
        for i in range(n):
            a0, a1 = i * math.tau / n + math.radians(t), (i + 1) * math.tau / n + math.radians(t)
            if i == 6:
                continue
            q = lambda u, v, a0=a0, a1=a1: o + np.array([math.cos(a0 + (a1 - a0) * u), math.sin(a0 + (a1 - a0) * u), 0]) * .185 * s * (1 - v * .90) * (1 - .10 * math.sin(math.pi * u)) + np.array([0, 0, .40 * s * v])
            f.hard(cloth(q, 5, 6, .007), "hide" if i % 2 else "hide2", "root")
        f.hard(lathe([(.05 * s, 0), (.03 * s, .03), (.034 * s, .035)], top, sides=8), "hide2", "root")
    # Kemik totem ve ates
    f.hard(tube([(-.42, -.16, -.02), (-.42, -.16, .42)], [.020, .014], 7), "beam", "root")
    g = f.soft(voxel=.012, tris=500, blend=.015)
    g.ell((-.42, -.18, .43), (.050, .055, .048), "bone", "root")
    g.cap((-.42, -.21, .42), (-.42, -.26, .39), .030, .020, "bone", "root")
    for x in (1, -1):
        f.hard(tube([(-.42 + x * .04, -.17, .46), (-.42 + x * .10, -.17, .50), (-.42 + x * .12, -.19, .57)], [.016, .011, .001], 6), "bone_old", "root")
        f.hard(ball((-.42 + x * .020, -.225, .435), .010, 6, 5), "ember", "root")
    f.hard(tube([(-.52, -.16, .28), (-.32, -.16, .28)], .010, 5), "beam", "root")
    for i in range(7):
        a = i * math.tau / 7
        f.hard(stone_hull(np.random.default_rng(i), .028, (-.14 + math.cos(a) * .075, -.27 + math.sin(a) * .075, .01), (1, 1, .8), 12), "granite", "root")
        f.hard(tube([(-.14 + math.cos(a) * .05, -.27 + math.sin(a) * .05, 0), (-.14, -.27, .07)], .010, 5), "beam", "root")
    for i in range(6):
        a = i * math.tau / 6
        f.hard(tube([(-.14 + math.cos(a) * .02, -.27 + math.sin(a) * .02, .03), (-.14 + math.cos(a) * .025, -.27 + math.sin(a) * .025, .09), (-.14, -.27, .17)], [.022, .016, .001], 5), "ember", "root")
    for i in range(8):
        a = -.5 + i * .30
        o = np.array([math.cos(a) * .48, math.sin(a) * .48, -.02])
        f.hard(tube([o, o + [math.cos(a) * .05, math.sin(a) * .05, .20]], [.018, .001], 6), "beam", "root")
    return f.export()


def village_undead():
    f = new_prop()
    # Mozole, kirik mezar taslari ve olu agac
    masonry(f, .36, .24, .28, (-.10, .14, 0), 0, 4, ("crypt", "ashlar2"), 4, 5)
    block(f, (.44, .36, .03), (-.10, .14, .24), "crypt", 0, .008)
    gable(f, (.42, .34, .16), (-.10, .14, .265), "slate", 0, .02, 4, "crypt")
    for x in (-.25, -.16, -.04, .05):
        f.hard(lathe([(.022, 0), (.022, .012), (.015, .02), (.014, .20), (.022, .215), (.022, .23)], (x, -.045, 0), sides=10), "crypt", "root")
    block(f, (.09, .03, .17), (-.10, -.005, 0), "pupil", 0, .003)
    f.hard(ball((-.10, -.03, .10), (.020, .012, .030), 8, 6), "greenfire", "root")
    rnd = random.Random(3)
    for i in range(11):
        a, d = rnd.uniform(-2.9, .4), rnd.uniform(.30, .50)
        o = np.array([math.cos(a) * d, math.sin(a) * d, -.01])
        w, h = rnd.uniform(.045, .065), rnd.uniform(.07, .12)
        out = [(-w / 2, 0), (w / 2, 0), (w / 2, h * .7), (w * .3, h * .93), (0, h), (-w * .3, h * .93), (-w / 2, h * .7)] if i % 3 else [(-w * .15, 0), (w * .15, 0), (w * .15, h * .6), (w * .5, h * .6), (w * .5, h * .8), (w * .15, h * .8), (w * .15, h * 1.1), (-w * .15, h * 1.1), (-w * .15, h * .8), (-w * .5, h * .8), (-w * .5, h * .6), (-w * .15, h * .6)]
        f.hard(plate(np.array(out), .018, .003, euler(x=rnd.uniform(-12, 12), y=rnd.uniform(-14, 14), z=rnd.uniform(-25, 25)), o), "crypt", "root")
    for x in (-.36, .36):
        f.hard(tube([(x, -.32, 0), (x, -.32, .24)], [.012, .010], 6), "ironwork", "root")
        f.hard(lathe([(.020, 0), (.040, .03), (.036, .035)], (x, -.32, .23), sides=9), "ironwork", "root")
        f.hard(tube([(x, -.32, .25), (x, -.32, .34)], [.026, .001], 7), "greenfire", "root")
    m = f.export()
    tree = bare_tree(0, .85, 9)
    tree["v"] = tree["v"] + [.32, .22, 0]
    return plus(m, tree)


def village_drake():
    f = new_prop()
    rnd = np.random.default_rng(6)
    # Yanardag tasindan yuva kuleleri
    for x, y, h, r in ((-.14, .12, .56, .17), (.22, .16, .40, .14), (.10, -.24, .28, .12)):
        o = np.array([x, y, 0])
        f.hard(lathe([(r, -.03), (r * .92, h * .2), (r * .66, h * .55), (r * .74, h * .74), (r * .60, h * .92), (r * .34, h)], o, sides=11), "basalt2", "root")
        for i in range(7):
            a = i * math.tau / 7
            q = o + np.array([math.cos(a) * r * .60, math.sin(a) * r * .60, h * .86])
            f.hard(tube([q, q + [math.cos(a) * .05, math.sin(a) * .05, .07], q + [math.cos(a) * .035, math.sin(a) * .035, .16]], [.022, .014, .001], 6), "bone_old", "root")
        f.hard(ball(o + [0, 0, h * .97], (r * .30, r * .30, .03), 9, 5), "ember", "root")
        a = -math.pi / 2 + .3 * x * 5
        f.hard(ball(o + [math.cos(a) * r * .74, math.sin(a) * r * .74, h * .32], (r * .34, r * .34, r * .42), 10, 7), "pupil", "root")
        for k in range(9):
            t = k * math.tau / 9
            c = o + [math.cos(a) * r * .93, math.sin(a) * r * .93, h * .32]
            s_ = np.array([-math.sin(a), math.cos(a), 0])
            f.hard(stone_hull(rnd, r * .16, c + s_ * math.cos(t) * r * .38 + [0, 0, math.sin(t) * r * .46], (1, 1, 1), 10), "granite", "root")
    # Kaburga kemer ve lav havuzu
    for y in (-.36, -.28, -.20):
        f.hard(tube([(-.44, y, -.02), (-.42, y, .14), (-.32, y, .22), (-.22, y, .14), (-.20, y, -.02)], [.016, .018, .014, .018, .016], 6), "bone", "root")
    f.hard(ball((.36, -.16, .005), (.10, .08, .012), 14, 5), "magma", "root")
    for i in range(10):
        a = i * math.tau / 10
        f.hard(stone_hull(rnd, .035, (.36 + math.cos(a) * .115, -.16 + math.sin(a) * .095, .01), (1, 1, .8), 12), "basalt2", "root")
    return f.export()


def village_naga():
    f = new_prop()
    for x, y, r, h in ((-.14, .12, .19, .34), (.24, .14, .14, .26), (.10, -.24, .11, .20)):
        o = np.array([x, y, 0])
        # Sarmal deniz kabugu evler
        turns = 34
        pts, rr = [], []
        for i in range(turns):
            t = i / (turns - 1)
            a = t * 15
            k = (1 - t) ** .9
            pts.append(o + [math.cos(a) * r * .52 * k, math.sin(a) * r * .52 * k, h * t ** .9])
            rr.append(max(.004, r * .52 * k + .008))
        f.hard(tube(pts, rr, 10), "shell", "root", tint=lambda v, rgb: rgb * (.82 + .3 * np.sin(v[:, 2:3] * 90)))
        a = -1.5
        f.hard(ball(o + [math.cos(a) * r * .95, math.sin(a) * r * .95, h * .18], (r * .28, r * .22, r * .36), 10, 7), "pupil", "root")
        f.hard(ball(o + [math.cos(a) * r * .98, math.sin(a) * r * .98, h * .16], .016, 7, 5), "gem", "root")
    rnd = random.Random(4)
    for i in range(9):
        a, d = rnd.uniform(0, math.tau), rnd.uniform(.36, .50)
        o = np.array([math.cos(a) * d, math.sin(a) * d, -.02])
        for k in range(4):
            q = o + np.array([rnd.uniform(-.05, .05), rnd.uniform(-.05, .05), rnd.uniform(.08, .18)])
            f.hard(tube([o, (o + q) / 2 + [rnd.uniform(-.02, .02), 0, 0], q], [.016, .012, .008], 6), "coral" if i % 2 else "lip", "root")
            f.hard(ball(q, .012, 6, 5), "coral" if i % 2 else "lip", "root")
    f.hard(lathe([(.10, 0), (.12, .02), (.11, .035), (.02, .03)], (-.34, -.24, 0), sides=14), "marble", "root")
    f.hard(ball((-.34, -.24, .03), (.095, .095, .012), 12, 5), "nagablue", "root")
    f.hard(ball((-.34, -.24, .10), .030, 10, 7), "gem", "root")
    return f.export()


def village_desert():
    f = new_prop()
    def adobe(size, at, turn, dome=False, mat="adobe"):
        L, W, H = size
        r = euler(z=turn)
        o = np.array(at, float)
        block(f, size, o, mat, turn, .012)
        for sx in (-1, 1):
            for sy in (-1, 1):
                block(f, (.035, .035, .035), o + r @ np.array([sx * (L / 2 - .018), sy * (W / 2 - .018), H - .002]), mat, turn, .006)
        for i in range(4):
            x = -L * .34 + i * L * .227
            f.hard(tube([o + r @ np.array([x, -W / 2 - .03, H * .84]), o + r @ np.array([x, W / 2 + .03, H * .84])], .008, 5), "beam", "root")
        block(f, (.075, .02, H * .50), o + r @ np.array([-L * .18, -W / 2, 0]), "pupil", turn, .003)
        block(f, (.045, .02, .05), o + r @ np.array([L * .22, -W / 2, H * .50]), "window", turn, .003)
        if dome:
            f.hard(lathe([(W * .36, 0), (W * .38, .03), (W * .30, .10), (W * .14, .155), (.010, .18), (.008, .22), (.001, .24)], o + [0, 0, H], sides=16), "nagablue" if mat == "adobe2" else "adobe2", "root")
            f.hard(ball(o + [0, 0, H + .25], .014, 7, 5), "goldleaf", "root")
    adobe((.32, .28, .26), (-.16, .13, 0), 10, True, "adobe2")
    adobe((.24, .22, .17), (.24, .16, 0), -18)
    adobe((.18, .16, .12), (.16, .15, .17), -18)
    adobe((.20, .18, .15), (.30, -.22, 0), 50)
    # Tente, kilim ve kupler
    canopy = lambda u, v: np.array([-.44 + .28 * u, -.36 + .22 * v, .17 - .035 * math.sin(math.pi * u) - .03 * v])
    f.hard(cloth(canopy, 9, 5, .006), "redcloth", "root", tint=lambda v, rgb: np.where((np.floor(v[:, :1] * 26) % 2) > 0, hex_linear("#d8c9a0"), rgb))
    for u, v in ((0, 0), (1, 0), (0, 1), (1, 1)):
        q = canopy(u, v)
        f.hard(tube([[q[0], q[1], 0], q], .008, 5), "beam", "root")
    for x, y, r in ((-.36, -.26, .030), (-.29, -.29, .024), (-.32, -.21, .022), (-.02, -.12, .026)):
        f.hard(lathe([(.001, 0), (r * .7, 0), (r, r * .9), (r * .8, r * 1.8), (r * .45, r * 2.1), (r * .55, r * 2.3)], (x, y, 0), sides=10), "tile", "root")
    well(f, (.02, -.32, 0))
    return f.export()


# ------------------------------------------------------------------ kale

def wall_stone():
    f = new_prop()
    masonry(f, 1.0, .36, .15, (0, 0, 0), 0, 6, ("ashlar", "ashlar2"), 2, 6.5)
    block(f, (1.0, .19, .028), (0, 0, .36), "ashlar2", 0, .006)
    for i in range(5):
        x = -.40 + i * .20
        block(f, (.105, .055, .105), (x, .066, .386), "ashlar" if i % 2 else "ashlar2", 0, .012)
    for x in (-.25, .25):
        block(f, (.022, .16, .11), (x, 0, .15), "pupil", 0, .001)
    for i, x in enumerate((-.44, 0, .44)):
        block(f, (.10, .22, .20), (x, 0, 0), "ashlar2", 0, .03)
    return cover(f.export(), "moss", .75, .0)


def round_tower(f, r=.17, h=.62, mats=("ashlar", "ashlar2"), roof=None, seed=1, at=(0, 0, 0)):
    rnd, o = random.Random(seed), np.array(at, float)
    rows = int(h / .062)
    for row in range(rows):
        n = 11
        for i in range(n):
            a = (i + .5 * (row % 2)) * math.tau / n
            k = r * (1.10 - .10 * min(1, row / 3))
            block(f, (math.tau * k / n * .97, .07, h / rows - .003), o + [math.cos(a) * (k - .03), math.sin(a) * (k - .03), row * h / rows], mats[0] if rnd.random() < .6 else mats[1], math.degrees(a) + 90, .007)
    f.hard(lathe([(r * .9, h - .02), (r * .86, h)], o, sides=14), "pupil", "root")
    f.hard(lathe([(r * 1.0, h - .01), (r * 1.22, h + .035), (r * 1.22, h + .06), (.001, h + .06)], o, sides=16), mats[1], "root")
    for i in range(8):
        a = i * math.tau / 8
        block(f, (.075, .045, .085), o + [math.cos(a) * r * 1.10, math.sin(a) * r * 1.10, h + .055], mats[i % 2], math.degrees(a) + 90, .010)
    for a in (-1.57, .52, 2.6):
        block(f, (.020, .03, .10), o + [math.cos(a) * r * 1.02, math.sin(a) * r * 1.02, h * .52], "pupil", math.degrees(a) + 90, .001)
    if roof:
        for i in range(10):
            a = i * math.tau / 10
            f.hard(tube([o + [math.cos(a) * r * 1.0, math.sin(a) * r * 1.0, h + .06], o + [math.cos(a) * r * 1.0, math.sin(a) * r * 1.0, h + .20]], .010, 5), "beam", "root")
        rows_ = 7
        for i in range(rows_):
            t0, t1 = i / rows_, (i + 1.3) / rows_
            R = lambda t: r * 1.45 * (1 - t) ** 1.08 + .004
            f.hard(lathe([(R(t0) + .010, h + .185 + .42 * t0), (R(t0) + .010, h + .195 + .42 * t0), (R(min(1, t1)), h + .195 + .42 * min(1, t1))], o, sides=16), roof, "root", tint=lambda v, rgb, i=i: rgb * (.82 + .3 * noise3(v * 30, i))[:, None])
        f.hard(ball(o + [0, 0, h + .63], .018, 8, 6), "goldleaf", "root")


def tower_stone():
    f = new_prop()
    round_tower(f, .16, .56, seed=3)
    return cover(f.export(), "moss", .8, .0)


def keep_tower():
    f = new_prop()
    round_tower(f, .19, .86, roof="slate", seed=5)
    return f.export()


def log(f, a, b, r, mat="plank"):
    f.hard(tube([a, b], [r, r * .94], 8), mat, "root")


def wall_wood():
    f = new_prop()
    rnd = random.Random(4)
    for i in range(12):
        x = -.46 + i * .0836
        h = .42 + rnd.uniform(-.03, .04)
        o = np.array([x, rnd.uniform(-.008, .008), -.03])
        f.hard(tube([o, o + [0, 0, h * .86], o + [0, 0, h]], [.041, .039, .003], 8), "plank" if i % 3 else "beam", "root")
    for z in (.12, .29):
        log(f, (-.5, -.050, z), (.5, -.050, z), .018, "beam")
        log(f, (-.5, .050, z), (.5, .050, z), .018, "beam")
        for x in (-.38, -.05, .30):
            f.hard(tube([(x + math.cos(a) * .022, -.05 + 0 * a, z + math.sin(a) * .026) for a in np.linspace(0, math.tau, 9)], .006, 5), "ropes", "root")
    for i in range(4):
        x = -.36 + i * .24
        f.hard(tube([(x, .10, -.02), (x + .02, .22, .16)], [.018, .001], 6), "beam", "root")
    block(f, (.96, .10, .018), (0, -.10, .22), "plank", 0, .004)
    return f.export()


def tower_wood():
    f = new_prop()
    for x in (-.12, .12):
        for y in (-.12, .12):
            log(f, (x * 1.15, y * 1.15, -.03), (x * .85, y * .85, .62), .022, "beam")
    for a, b in (((-.13, -.13, .06), (.12, -.12, .40)), ((.13, -.13, .06), (-.12, -.12, .40)), ((-.13, .13, .06), (.12, .12, .40)), ((.13, .13, .06), (-.13, .12, .40))):
        log(f, a, b, .011, "plank")
    block(f, (.34, .34, .022), (0, 0, .42), "plank", 0, .004)
    for i in range(7):
        for sy in (-1, 1):
            f.hard(tube([(-.15 + i * .05, sy * .165, .42), (-.15 + i * .05, sy * .165, .56 + .02 * (i % 2)), (-.15 + i * .05, sy * .165, .60)], [.018, .017, .002], 6), "plank", "root")
            f.hard(tube([(sy * .165, -.15 + i * .05, .42), (sy * .165, -.15 + i * .05, .56 + .02 * (i % 2)), (sy * .165, -.15 + i * .05, .60)], [.018, .017, .002], 6), "plank", "root")
    f.hard(lathe([(.27, .66), (.18, .75), (.06, .86), (.001, .94)], sides=9), "hide", "root", tint=lambda v, rgb: rgb * (.75 + .5 * noise3(v * 12))[:, None])
    for x in (-.105, .105):
        for y in (-.105, .105):
            log(f, (x, y, .43), (x, y, .72), .013, "beam")
    for i in range(3):
        a = i * 2.1
        f.hard(tube([(math.cos(a) * .05, math.sin(a) * .05, .88), (math.cos(a) * .10, math.sin(a) * .10, .98), (math.cos(a) * .09, math.sin(a) * .09, 1.07)], [.014, .010, .001], 6), "bone_old", "root")
    return f.export()


def bridge():
    f = new_prop()
    # Iki kemerli tas kopru; yol x ekseni boyunca gecer.
    n = 15
    high = lambda x: .115 + .055 * math.cos(x * 1.55)
    for i in range(n):
        x = -.93 + i * 1.86 / (n - 1)
        for y in (-.21, -.07, .07, .21):
            block(f, (.128, .136, .05), (x + .02 * math.sin(i * 3 + y * 40), y, high(x) - .045), "ashlar" if (i + int(y * 10)) % 2 else "ashlar2", 0, .008, (0, math.degrees(.085 * math.sin(x * 1.55)), 0))
        for y in (-.31, .31):
            block(f, (.120, .06, .10), (x, y, high(x) - .01), "ashlar2" if i % 2 else "ashlar", 0, .010)
            if i % 7 == 0:
                block(f, (.10, .09, .20), (x, y, high(x) - .02), "ashlar", 0, .014)
                block(f, (.12, .11, .03), (x, y, high(x) + .17), "ashlar2", 0, .008)
    for side in (-.29, .29):
        for c in (-.48, .48):
            for k in range(9):
                a = math.pi * (k + .5) / 9
                block(f, (.085, .07, .085), (c + math.cos(a) * .37, side, -.30 + math.sin(a) * .34), "ashlar2" if k % 2 else "ashlar", 0, .008, (0, 90 - math.degrees(a), 0))
    for x in (0, -.95, .95):
        block(f, (.18, .64, .52), (x, 0, -.50), "ashlar2", 0, .03)
    return cover(f.export(), "moss", .85, .0)


def wood_bridge():
    f = new_prop()
    for i in range(24):
        x = -.95 + i * .0826
        block(f, (.074, .56 + .02 * math.sin(i * 5), .024), (x, .012 * math.sin(i * 3), .115 + .006 * math.sin(i * 2.3)), "plank" if i % 3 else "beam", 2 * math.sin(i * 7), .004)
    for y in (-.25, .25):
        log(f, (-1.0, y, .10), (1.0, y, .10), .030, "beam")
        for x in (-.90, -.45, 0, .45, .90):
            log(f, (x, y, -.45), (x, y, .30), .024, "beam")
        f.hard(tube([(x, y, .28 - .05 * abs(math.sin(x * 3.49))) for x in np.linspace(-.9, .9, 25)], .010, 5), "ropes", "root")
    return f.export()


# ------------------------------------------------------------------ harita susleri

def windmill():
    f = new_prop()
    f.hard(lathe([(.21, 0), (.19, .12), (.150, .42), (.140, .52)], sides=16), "plaster", "root")
    masonry_ring = [(i, row) for row in range(3) for i in range(12)]
    for i, row in masonry_ring:
        a = (i + .5 * (row % 2)) * math.tau / 12
        block(f, (.105, .05, .048), (math.cos(a) * .19, math.sin(a) * .19, row * .05), "ashlar" if (i + row) % 2 else "ashlar2", math.degrees(a) + 90, .007)
    for i in range(6):
        t0, t1 = i / 6, (i + 1.3) / 6
        R = lambda t: .19 * (1 - t) + .005
        f.hard(lathe([(R(t0) + .012, .51 + .22 * t0), (R(min(1, t1)), .52 + .22 * min(1, t1))], sides=14), "thatch", "root")
    block(f, (.08, .03, .14), (0, -.20, 0), "plank", 0, .004)
    for z in (.26, .40):
        block(f, (.05, .03, .06), (0, -.168 + z * .03, z), "window", 0, .003)
    hub = np.array([0, -.21, .54])
    f.hard(tube([hub + [0, .12, 0], hub], .018, 7), "beam", "root")
    for k in range(4):
        a = k * math.pi / 2 + .5
        d = np.array([math.cos(a), 0, math.sin(a)])
        s = np.array([-math.sin(a), 0, math.cos(a)])
        f.hard(tube([hub, hub + d * .46], [.010, .006], 5), "beam", "root")
        f.hard(cloth(lambda u, v, d=d, s=s: hub + d * (.10 + .35 * v) + s * (.012 + .11 * u) + np.array([0, -.006 - .02 * u, 0]), 4, 7, .004), "sail", "root")
        for t in np.linspace(.10, .45, 7):
            f.hard(tube([hub + d * t, hub + d * t + s * .125 - [0, .028, 0]], .004, 4), "beam", "root")
    return f.export()


def wheat_field():
    rnd = np.random.default_rng(3)
    parts = []
    for row in range(7):
        for k in range(9):
            m = grass_clump(row * 20 + k, 9, .19, .045, ("wheat", "blade3"), .22, .0070)
            m["v"] = m["v"] + [-.46 + k * .115 + rnd.uniform(-.02, .02), -.40 + row * .13, 0]
            parts.append(m)
    f = new_prop()
    fence(f, [(-.58, -.50, 0), (.58, -.50, 0), (.58, .48, 0)], high=.13)
    # Korkuluk
    f.hard(tube([(.10, .05, 0), (.10, .05, .34)], .010, 5), "beam", "root")
    f.hard(tube([(-.04, .05, .25), (.24, .05, .25)], .009, 5), "beam", "root")
    f.hard(lathe([(.07, .13), (.045, .22), (.03, .27)], (.10, .05, 0), sides=9), "rag", "root")
    f.hard(ball((.10, .05, .33), .034, 9, 7), "hay", "root")
    f.hard(lathe([(.075, .345), (.035, .35), (.030, .40), (.001, .41)], (.10, .05, 0), sides=10), "leather_dark", "root")
    return plus(f.export(), *parts)


def standing_stones():
    f = new_prop()
    rnd = np.random.default_rng(8)
    for i in range(7):
        a = i * math.tau / 7
        o = np.array([math.cos(a) * .40, math.sin(a) * .40, 0])
        h = rnd.uniform(.38, .56)
        f.hard(stone_hull(rnd, 1, o + [0, 0, h * .45], (.075, .055, h * .6), 20, .25, (rnd.uniform(-.05, .05), rnd.uniform(-.05, .05))), "granite" if i % 2 else "granite2", "root")
        d = np.array([-math.cos(a), -math.sin(a), 0])
        for k in range(3):
            q = o + d * .060 + [0, 0, .14 + .09 * k]
            s = np.array([-d[1], d[0], 0])
            f.hard(tube([q + s * .012 + [0, 0, .02], q, q - s * .012 + [0, 0, .02], q - [0, 0, .02]], .0035, 4), "gem", "root")
    for a in (.45, 1.35):
        p, q = np.array([math.cos(a) * .40, math.sin(a) * .40, .52]), np.array([math.cos(a + .9) * .40, math.sin(a + .9) * .40, .52])
        if a < 1:
            f.hard(stone_hull(rnd, 1, (p + q) / 2, (.22, .060, .045), 18), "granite2", "root")
    f.hard(lathe([(.13, 0), (.13, .05), (.11, .06), (.001, .06)], sides=8), "granite", "root")
    f.hard(ball((0, 0, .10), .030, 9, 7), "gem", "root")
    return cover(f.export(), "moss", .7, .02)


def dragon_bones():
    f = new_prop()
    spine = [np.array([-.52 + 1.04 * t, .10 * math.sin(t * 4), .13 + .06 * math.sin(t * 3)]) for t in np.linspace(0, 1, 13)]
    for i, q in enumerate(spine):
        f.hard(ball(q, np.array([.045, .038, .036]) * (1 - .04 * i), 8, 6), "bone_old", "root")
        f.hard(tube([q, q + [.02, 0, .085 * (1 - .05 * i)]], [.018, .002], 5), "bone_old", "root")
    for i in range(2, 9):
        q, r = spine[i], .17 * math.sin(math.pi * (i - .5) / 9.5)
        for x in (1, -1):
            f.hard(tube([q, q + [0, x * r * .7, .03], q + [.01, x * r * 1.15, -.08], q + [.02, x * r * .95, -.20]], [.016, .015, .012, .003], 6), "bone", "root")
    c = np.array([.66, .06, .10])
    g = f.soft(voxel=.016, tris=900, blend=.02, bump=(.004, 30))
    g.ell(c, (.11, .075, .060), "bone", "root")
    g.cap(c + [.06, 0, -.01], c + [.22, 0, -.035], .050, .030, "bone", "root")
    g.ell(c + [.05, .052, .022], (.030, .030, .024), "bone", "root", cut=True, k=.008)
    g.ell(c + [.05, -.052, .022], (.030, .030, .024), "bone", "root", cut=True, k=.008)
    for x in (1, -1):
        f.hard(tube([c + [-.06, x * .05, .03], c + [-.16, x * .09, .09], c + [-.26, x * .08, .12]], [.024, .016, .001], 7), "bone_old", "root")
        for i in range(5):
            f.hard(tube([c + [.10 + i * .026, x * .034, -.045], c + [.10 + i * .026, x * .036, -.080]], [.007, .001], 5), "bone", "root")
    return f.export()


def shrine():
    f = new_prop()
    for i, (r, z) in enumerate(((.34, 0), (.27, .04), (.20, .08))):
        f.hard(lathe([(r, z), (r, z + .035), (r - .012, z + .042), (.001, z + .042)], sides=8), "marble", "root")
    # Kilicina dayanan sovalye heykeli
    g = f.soft(voxel=.014, tris=1800, blend=.02, bump=(.003, 30))
    g.cap((0, 0, .13), (0, 0, .30), .075, .055, "marble", "root")
    g.ell((0, 0, .36), (.068, .048, .080), "marble", "root")
    g.ell((0, -.005, .480), (.034, .038, .042), "marble", "root")
    for x in (1, -1):
        g.ell((x * .072, 0, .405), (.030, .030, .032), "marble", "root")
        g.cap((x * .075, 0, .39), (x * .065, -.045, .30), .022, .018, "marble", "root")
        g.cap((x * .065, -.045, .30), (0, -.075, .285), .018, .015, "marble", "root")
    f.hard(blade([(0, .012), (.16, .011), (.19, .001)], .005, (0, -.078, .30), (0, 0, -1)), "ironwork", "root")
    f.hard(tube([(-.035, -.078, .30), (.035, -.078, .30)], .006, 5), "goldleaf", "root")
    f.hard(tube([(0, -.078, .30), (0, -.078, .35)], .006, 5), "leather_dark", "root")
    for a in (.8, 2.35, 3.95, 5.5):
        o = np.array([math.cos(a) * .29, math.sin(a) * .29, .04])
        f.hard(lathe([(.030, 0), (.022, .03), (.022, .12), (.036, .14), (.030, .145)], o, sides=8), "marble", "root")
        f.hard(tube([o + [0, 0, .145], o + [0, 0, .20]], [.020, .001], 7), "ember", "root")
    return cover(f.export(), "moss", .85, .05)


def ruin2():
    f = new_prop()
    masonry(f, .50, .34, .11, (-.12, .26, 0), 8, 5, ("ashlar", "ashlar2"), 3, 5)
    masonry(f, .30, .20, .11, (-.38, .06, 0), 96, 3, ("ashlar2", "ashlar"), 6, 4)
    for x, y, h in ((.18, -.06, .52), (.40, .12, .34), (.05, -.34, .20)):
        for i in range(int(h / .085)):
            f.hard(lathe([(.060, 0), (.056, .004), (.054, .078), (.058, .083)], (x + .004 * math.sin(i * 3), y, .05 + i * .085), sides=12), "marble", "root")
        block(f, (.16, .16, .05), (x, y, 0), "marble", 12, .010)
    block(f, (.15, .15, .045), (.18, -.06, .56), "marble", 20, .010)
    f.hard(tube([(-.10, -.12, .05), (.02, -.26, .055)], .056, 12), "marble", "root")
    rnd = np.random.default_rng(3)
    for i in range(9):
        a, d = rnd.uniform(0, math.tau), rnd.uniform(.15, .5)
        block(f, (.07, .055, .045), (math.cos(a) * d, math.sin(a) * d, -.01), "ashlar", rnd.uniform(0, 180), .010, (rnd.uniform(-20, 20), rnd.uniform(-20, 20), 0))
    return cover(f.export(), "moss", .62, .0)


def watchtower():
    f = new_prop()
    for x in (-.17, .17):
        for y in (-.17, .17):
            log(f, (x, y, -.03), (x * .66, y * .66, .80), .022, "beam")
    for z0, z1 in ((.05, .36), (.38, .68)):
        for s in ((-1, -1, 1, -1), (1, 1, -1, 1), (-1, 1, -1, -1), (1, -1, 1, 1)):
            log(f, (s[0] * .165, s[1] * .165, z0), (s[2] * .13, s[3] * .13, z1), .010, "plank")
    block(f, (.34, .34, .022), (0, 0, .68), "plank", 0, .004)
    for x in (-.155, .155):
        block(f, (.02, .32, .09), (x, 0, .70), "plank", 0, .004)
        block(f, (.32, .02, .09), (0, x, .70), "plank", 0, .004)
        for y in (-.14, .14):
            log(f, (x * .92, y, .70), (x * .92, y, .96), .012, "beam")
    gable(f, (.36, .36, .18), (0, 0, .95), "thatch", 0, .03, 4)
    for i in range(12):
        z = .04 + i * .054
        log(f, (-.045, -.215 + z * .07, z), (.045, -.215 + z * .07, z), .006, "plank")
    for x in (-.05, .05):
        log(f, (x, -.22, 0), (x, -.165, .70), .008, "beam")
    return f.export()


def boat():
    f = new_prop()
    hull = lambda u, v: np.array([(u - .5) * .86, math.sin((v - .5) * 2.6) * .16 * max(.02, 1 - (abs(u - .5) * 2) ** 2.6), .10 - math.cos((v - .5) * 2.6) * .13 + .12 * (abs(u - .5) * 2) ** 3])
    f.hard(cloth(hull, 21, 9, .014), "plank", "root", tint=lambda v, rgb: rgb * (.8 + .3 * (np.floor(v[:, 2:3] * 40) % 2)))
    for v in (0, 1):
        f.hard(tube([hull(u, v) for u in np.linspace(0, 1, 15)], .010, 5), "beam", "root")
    for x in (-.18, .10):
        block(f, (.06, .25, .014), (x, 0, .085), "plank", 0, .003)
    f.hard(tube([(-.03, 0, .0), (-.03, 0, .60)], [.013, .009], 6), "beam", "root")
    f.hard(tube([(-.03, -.20, .52), (-.03, .20, .52)], .008, 5), "beam", "root")
    f.hard(cloth(lambda u, v: np.array([-.03 + .06 * math.sin(math.pi * v), -.19 + .38 * u, .51 - .34 * v]), 8, 8, .005), "sail", "root")
    return f.export()


def camp():
    f = new_prop()
    for x, y, t in ((-.24, .14, 20), (.26, .10, -35)):
        r = euler(z=t)
        o = np.array([x, y, 0])
        tent = lambda u, v: o + r @ np.array([(v - .5) * .34, (u - .5) * .30 * (1 + .05), .24 * (1 - abs(u - .5) * 2) ** .92])
        f.hard(cloth(tent, 11, 7, .008), "sail", "root")
        for v in (0, 1):
            f.hard(tube([tent(.5, v) * [1, 1, 0], tent(.5, v) + [0, 0, .04]], .008, 5), "beam", "root")
    for i in range(7):
        a = i * math.tau / 7
        f.hard(stone_hull(np.random.default_rng(i + 9), .026, (.02 + math.cos(a) * .070, -.20 + math.sin(a) * .070, .008), (1, 1, .8), 12), "granite", "root")
    for i in range(5):
        a = i * math.tau / 5
        f.hard(tube([(.02 + math.cos(a) * .05, -.20 + math.sin(a) * .05, .0), (.02, -.20, .06)], .010, 5), "beam", "root")
        f.hard(tube([(.02 + math.cos(a) * .018, -.20 + math.sin(a) * .018, .03), (.02 + math.cos(a) * .022, -.20 + math.sin(a) * .022, .08), (.02, -.20, .15)], [.020, .014, .001], 5), "ember", "root")
    log(f, (-.16, -.30, .03), (.00, -.36, .03), .026, "plank")
    log(f, (.14, -.34, .03), (.26, -.24, .03), .026, "plank")
    barrel(f, (-.34, -.08, 0))
    for i in range(3):
        f.hard(tube([(.40 + .02 * i, -.10 + .03 * i, 0), (.37, -.06, .34)], .006, 5), "beam", "root")
    return f.export()


def mine():
    f = new_prop()
    rnd = np.random.default_rng(12)
    for x, y, r, h in ((0, .20, .36, .50), (-.30, .16, .24, .34), (.30, .14, .26, .38)):
        f.hard(stone_hull(rnd, 1, (x, y, h * .32), (r, r * .85, h * .78), 26, .35), "granite" if x else "granite2", "root")
    f.hard(ball((0, -.10, .12), (.11, .06, .15), 10, 7), "pupil", "root")
    for x in (-.12, .12):
        block(f, (.035, .05, .26), (x, -.16, 0), "beam", 0, .005)
    block(f, (.32, .055, .04), (0, -.16, .25), "beam", 0, .006)
    for y in np.linspace(-.18, -.52, 6):
        block(f, (.20, .035, .012), (0, y, 0), "beam", 3 * math.sin(y * 40), .003)
    for x in (-.065, .065):
        f.hard(tube([(x, -.14, .018), (x, -.55, .018)], .006, 4), "ironwork", "root")
    block(f, (.15, .19, .09), (0, -.38, .04), "ironwork", 0, .010)
    for i in range(7):
        f.hard(stone_hull(rnd, .034, (rnd.uniform(-.05, .05), -.38 + rnd.uniform(-.06, .06), .135), (1, 1, .9), 11), ("goldleaf", "granite", "gem")[i % 3], "root")
    for x in (-.075, .075):
        for y in (-.44, -.32):
            f.hard(lathe([(.001, 0), (.028, 0), (.028, .012), (.001, .012)], (x, y, .032), (math.copysign(1, x), 0, 0), 9), "ironwork", "root")
    return cover(f.export(), "moss", .6, .25)


def signpost():
    f = new_prop()
    log(f, (0, 0, -.02), (.01, 0, .34), .014, "beam")
    for z, t, l in ((.28, 14, .16), (.22, 196, .14), (.17, 60, .12)):
        r = euler(z=t)
        o = np.array([-.01, -.02, z])
        v, n, faces = plate(np.array([(0, -.018), (l, -.018), (l + .03, 0), (l, .018), (0, .018)]), .012, .002)
        f.hard((v @ r.T + o, n @ r.T, faces), "plank", "root")
    return f.export()


def chest2():
    f = new_prop()
    block(f, (.26, .17, .11), (0, 0, 0), "plank", 0, .006)
    lid = lambda u, v: np.array([-.132 + .264 * v, math.cos(math.pi * u) * .087, .112 + math.sin(math.pi * u) * .062])
    f.hard(cloth(lid, 11, 5, .010), "plank", "root")
    for x in (-.115, 0, .115):
        f.hard(tube([(x, math.cos(a) * .092, .112 + math.sin(a) * .067) for a in np.linspace(0, math.pi, 11)], .008, 5), "goldleaf", "root")
        for y in (-.088, .088):
            block(f, (.018, .008, .11), (x, y, 0), "goldleaf", 0, .002)
    block(f, (.040, .016, .045), (0, -.092, .085), "goldleaf", 0, .004)
    f.hard(ball((0, -.102, .105), .008, 7, 5), "gem", "root")
    for i, (x, y) in enumerate(((-.17, -.10), (.18, -.06), (.15, -.13), (-.20, .02))):
        for k in range(2 + i % 2):
            f.hard(lathe([(.018, 0), (.018, .005), (.001, .006)], (x + .006 * k, y, .006 * k), sides=9), "goldleaf", "root")
    return f.export()


def reeds2():
    m = grass_clump(5, 18, .42, .13, ("blade1", "blade3"), .22, .0085)
    f = new_prop()
    rnd = random.Random(3)
    for i in range(6):
        a, d = rnd.uniform(0, math.tau), rnd.uniform(0, .10)
        o = np.array([math.cos(a) * d, math.sin(a) * d, 0])
        h = rnd.uniform(.32, .46)
        f.hard(tube([o, o + [.02, 0, h]], .004, 4), "blade1", "root")
        f.hard(tube([o + [.018, 0, h * .84], o + [.021, 0, h * 1.02]], [.011, .010], 6), "leather_dark", "root")
    return plus(f.export(), m)


def lily2():
    f = new_prop()
    for x, y, r, t in ((0, 0, .075, 0), (.12, .05, .055, 2), (-.07, .11, .050, 4)):
        pad = [(x, y, .004)] + [(x + math.cos(a) * r, y + math.sin(a) * r, .006) for a in np.linspace(t + .25, t + math.tau - .25, 14)]
        pad = np.array(pad)
        faces = np.array([(0, i, i + 1) for i in range(1, 14)])
        f.hard((pad, np.tile([0, 0, 1.], (15, 1)), faces), "leafcloth", "root")
    for i in range(12):
        a = i * math.tau / 6 + (.5 if i > 5 else 0)
        l = .034 if i < 6 else .022
        o = np.array([.02, -.01, .012])
        f.hard(blade([(0, .003), (l * .5, .009), (l, .001)], .002, o, (math.cos(a), math.sin(a), .5 + .5 * (i > 5))), "petal2" if i % 2 else "lip", "root")
    f.hard(ball((.02, -.01, .022), .007, 6, 5), "petal1", "root")
    return f.export()


def flag_pole():
    f = new_prop()
    f.hard(tube([(0, 0, -.05), (0, 0, 1.22)], [.017, .012], 8), "beam", "root")
    f.hard(ball((0, 0, 1.24), .026, 9, 7), "goldleaf", "root")
    f.hard(blade([(0, .008), (.03, .016), (.09, .001)], .006, (0, 0, 1.25), (0, 0, 1)), "goldleaf", "root")
    f.hard(tube([(-.01, 0, 1.17), (.38, 0, 1.17)], .008, 6), "beam", "root")
    f.hard(ball((.385, 0, 1.17), .013, 7, 5), "goldleaf", "root")
    f.hard(lathe([(.055, -.02), (.050, .03), (.022, .05)], sides=9), "ashlar", "root")
    return f.export()


def flag_cloth():
    # Yatay kola asili, ucu catal sancak: bayrak direginin yerel konumu z=.88'dir.
    f = new_prop()
    top = 1.165 - .88
    shape = lambda u, v: np.array([.030 + .33 * u, .020 * math.sin(v * 5.5 + u * 3) * v, top - (.56 + .10 * abs(u - .5) * 2) * v])
    f.hard(cloth(shape, 11, 13, .007), "TeamPlain", "root")
    for u in (0, 1):
        f.hard(tube([shape(u, v) for v in np.linspace(0, 1, 13)], .007, 5), "goldleaf", "root")
    f.hard(tube([shape(u, 1) for u in np.linspace(0, 1, 11)], .007, 5), "goldleaf", "root")
    for y in (-.008, .008):
        f.hard(plate(np.array(CROSS) * 1.5, .004, .001, None, shape(.5, .42) + [0, y, 0]), "goldleaf", "root")
    return f.export()


GREENS = {"pine": ("#3d5a2c", "#4a6a32", "#5a7a3a"), "fir": ("#2f4d34", "#3b5d3c", "#4a6e44"), "oak": ("#5b7a30", "#6d8c38", "#86a044"), "oak2": ("#4f6e2e", "#648436", "#7a9a40"), "birch": ("#8a9e3c", "#a2b04a", "#b8bc58"),
          "autumn1": ("#a8541e", "#c4702a", "#d89438"), "autumn2": ("#8f3a1c", "#b04e22", "#c86a2c"), "autumn3": ("#b8902e", "#cca83c", "#d8bc54"), "ash": ("#5a5048", "#6a5e50", "#4a4440")}


def three(build):
    """Uc ayrinti duzeyi olan agac."""
    return lambda: [build(0), build(1), build(2)]


def shrink(build, low=.42, tiny=.16):
    def run():
        m = build()
        return [m, lower_detail(m, low), lower_detail(m, tiny)]
    return run


def ground_plant(build):
    return lambda: [build()]


def solid_prop(build):
    """Yapilar kesme bloklardan orulur; sadelestirilirse duvarlar dagilir, o yuzden tek duzeyleri var."""
    return lambda: [build()]


PROPS2 = {
    "pine1": three(lambda l: conifer(l, 1.62, 2, GREENS["pine"], 9, .40)), "pine2": three(lambda l: conifer(l, 1.24, 7, GREENS["fir"], 8, .36)),
    "kar_pine1": three(lambda l: conifer(l, 1.62, 2, GREENS["fir"], 9, .40, True)), "kar_pine2": three(lambda l: conifer(l, 1.24, 7, GREENS["fir"], 8, .36, True)),
    "oak1": three(lambda l: broadleaf(l, 1.30, 3, GREENS["oak"], .36)), "oak2": three(lambda l: broadleaf(l, 1.14, 11, GREENS["oak2"], .34)), "birch": three(lambda l: broadleaf(l, 1.42, 17, GREENS["birch"], .24, "birchbark", 9, .045, 1.3, .25)),
    "autumn1": three(lambda l: broadleaf(l, 1.26, 5, GREENS["autumn1"], .35)), "autumn2": three(lambda l: broadleaf(l, 1.14, 21, GREENS["autumn2"], .33)), "autumn3": three(lambda l: broadleaf(l, 1.38, 29, GREENS["autumn3"], .25, "birchbark", 9, .045, 1.3, .25)),
    "deadtree": three(lambda l: bare_tree(l, 1.20, 5)), "kar_deadtree": three(lambda l: bare_tree(l, 1.20, 5, "bark", True)), "ashtree": three(lambda l: bare_tree(l, 1.05, 13, "basalt")),
    "crag1": shrink(lambda: crag3_(1.25, 3)), "crag2": shrink(lambda: crag3_(.92, 10, radius=.55)), "crag3": shrink(lambda: crag3_(1.75, 31, snow=.52, radius=.78)),
    "kar_crag1": shrink(lambda: crag3_(1.30, 3, low=None, snow=.12)), "kar_crag2": shrink(lambda: crag3_(.95, 10, low=None, snow=.05, radius=.55)),
    "redcrag": shrink(lambda: crag3_(1.20, 21, ("#96664c", "#7a4e3c", "#b08a6c"), None, None, ("redrock", "redrock2"))), "redcrag2": shrink(lambda: crag3_(.85, 41, ("#8c5f48", "#a2745a", "#b89478"), None, None, ("redrock2", "redrock"), .55)),
    "blackcrag": shrink(lambda: crag3_(1.25, 27, ("#4a4244", "#332d30", "#5c4c48"), None, None, ("basalt2", "basalt"))), "cavecrag": shrink(lambda: crag2_(1.20, 37, ("crypt", "basalt2"))),
    "boulder1": shrink(lambda: boulder(.19, 5, cap=("moss", .7))), "boulder2": shrink(lambda: boulder(.12, 19)), "kar_boulder1": shrink(lambda: boulder(.19, 5, cap=("snow", .4))), "redboulder": shrink(lambda: boulder(.16, 23, ("redrock", "redrock2"))), "blackboulder": shrink(lambda: boulder(.16, 33, ("basalt2", "basalt"))),
    "tuft": ground_plant(lambda: grass_clump(1)), "tuft2": ground_plant(lambda: grass_clump(2, 22, .20, .14, ("blade1", "blade2"), .6)), "tuft_dry": ground_plant(lambda: grass_clump(3, 16, .17, .11, ("blade3", "blade2"), .5)),
    "flower1": ground_plant(lambda: grass_clump(4, 15, .15, .11, ("blade1", "blade2"), .4, .0085, ("petal1", "petal3"))), "flower2": ground_plant(lambda: grass_clump(6, 15, .15, .11, ("blade1", "blade2"), .4, .0085, ("petal2", "petal4"))),
    "reeds": ground_plant(reeds2), "lily": ground_plant(lily2), "stones": solid_prop(standing_stones), "chest": solid_prop(chest2),
    **{n: solid_prop(globals()[n]) for n in ("village_human", "village_elf", "village_dwarf", "village_orc", "village_undead", "village_drake", "village_naga", "village_desert")},
    "wall_stone": solid_prop(wall_stone), "tower_stone": solid_prop(tower_stone), "keep_tower": solid_prop(keep_tower), "wall_wood": solid_prop(wall_wood), "tower_wood": solid_prop(tower_wood), "bridge": solid_prop(bridge), "wood_bridge": solid_prop(wood_bridge),
    "flag": solid_prop(flag_pole), "flag_cloth": ground_plant(flag_cloth), "windmill": solid_prop(windmill), "field": solid_prop(wheat_field), "dragonbones": solid_prop(dragon_bones), "shrine": solid_prop(shrine), "ruin": solid_prop(ruin2), "watchtower": solid_prop(watchtower), "boat": solid_prop(boat),
    "camp": solid_prop(camp), "mine": solid_prop(mine), "signpost": solid_prop(signpost),
}
