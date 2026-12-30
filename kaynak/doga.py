# Agaclar, kayalar, magara ve lav susleri; eski yapilar da ayni bicime cevrilir.
import json as _json
import struct as _struct


def prop(build, tris):
    f = Fig("prop", 1.0)
    f.s = f.b = 1.0
    f.bone("root", (0, 0, 0))
    build(f)
    mesh = f.export()
    if len(mesh["f"]) > tris:
        mesh = lower_detail(mesh, tris / len(mesh["f"]))
    return mesh


def cover(mesh, mat, above=.45, height=None):
    """Yukari bakan yuzeyleri karla (ya da yosunla) kaplar."""
    k = np.clip((mesh["n"][:, 2] - above) / .18, 0, 1)
    if height is not None:
        k = k * np.clip((mesh["v"][:, 2] - height) / .15, 0, 1)
    mesh["rgb"] = mesh["rgb"] * (1 - k[:, None]) + MAT_RGB[MAT_ID[mat]] * k[:, None]
    return mesh


def pine_shape(height, layers, seed):
    def build(f):
        rnd = random.Random(seed)
        f.hard(tube([(0, 0, -.1), (0, 0, height * .5), (0, 0, height * .95)], [.055, .035, .006], 7), "bark", "root")
        g = f.soft(voxel=.028, tris=1500, blend=.012, bump=(.075, 9))
        for i in range(layers):
            t = i / layers
            z = height * (.16 + .74 * t)
            r = .40 * (1 - t * .78) * rnd.uniform(.92, 1.08)
            g.cap((rnd.uniform(-.02, .02), rnd.uniform(-.02, .02), z), (0, 0, z + height * .27), r, .012, "leaf", "root")
            for k in range(7):
                a = k * math.tau / 7 + i
                g.cap((math.cos(a) * r * .5, math.sin(a) * r * .5, z + .02), (math.cos(a) * r * 1.12, math.sin(a) * r * 1.12, z - .07), .075 * (1 - t * .5), .018, "leaf", "root", k=.03)
        g.ell((0, 0, -.62), (1.6, 1.6, .74), "leaf", "root", cut=True, k=.03)
    return build


def oak_shape(height, seed, tones=("leaf", "leaf2")):
    def build(f):
        rnd = random.Random(seed)
        f.hard(tube([(0, 0, -.1), (.02, 0, height * .25), (0, .02, height * .55)], [.085, .058, .040], 8), "bark", "root")
        for i in range(5):
            a = i * 1.26 + rnd.random()
            e = np.array([math.cos(a) * .27, math.sin(a) * .27, height * rnd.uniform(.55, .78)])
            f.hard(tube([(0, 0, height * .33), e * [.5, .5, .85], e], [.034, .022, .010], 6), "bark", "root")
        g = f.soft(voxel=.034, tris=1700, blend=.035, bump=(.085, 8))
        for i in range(13):
            a, d = rnd.uniform(0, math.tau), rnd.uniform(.05, .30)
            g.ell((math.cos(a) * d, math.sin(a) * d, height * rnd.uniform(.58, .98)), np.array([.17, .17, .13]) * rnd.uniform(.8, 1.15), tones[i % len(tones)], "root")
    return build


def dead_shape(f):
    rnd = random.Random(3)
    f.hard(tube([(0, 0, -.1), (.02, 0, .3), (.04, .02, .55)], [.08, .055, .035], 8), "bark", "root")
    for i in range(9):
        a = i * 2.4
        z = .28 + i * .035
        o = np.array([.03, .01, z])
        d = np.array([math.cos(a), math.sin(a), rnd.uniform(.5, 1.3)])
        l = rnd.uniform(.22, .42)
        f.hard(tube([o, o + d * l * .5 + [0, 0, .02], o + d * l + [rnd.uniform(-.06, .06), rnd.uniform(-.06, .06), .05]], [.026, .015, .002], 6), "bark", "root")


def palm_shape(f):
    pts = [np.array([.12 * t ** 1.6, 0, .92 * t - .08]) for t in np.linspace(0, 1, 9)]
    f.hard(tube(pts, [.062 - .025 * i / 8 + .006 * (i % 2) for i in range(9)], 9), "bark", "root")
    top = pts[-1]
    for i in range(10):
        a, droop = i * math.tau / 10, .30 + .12 * (i % 3)
        d = np.array([math.cos(a), math.sin(a), 0])
        side = np.array([-d[1], d[0], 0])
        spine = lambda t: top + d * .50 * t + np.array([0, 0, .20 * t - droop * 1.5 * t * t])
        f.hard(cloth(lambda u, v: spine(v) + side * (u - .5) * .17 * math.sin(math.pi * min(1, v * .9 + .1)) * (1 + .25 * math.sin(v * 40)) - np.array([0, 0, abs(u - .5) * .10]), 5, 11, .006), "leaf2" if i % 2 else "leaf", "root")
    for i in range(3):
        f.hard(ball(top + [math.cos(i * 2) * .045, math.sin(i * 2) * .045, -.04], .032, 9, 7), "leather", "root")


def cactus_shape(f):
    g = f.soft(voxel=.018, tris=1500, blend=.03, bump=(.010, 26))
    g.cap((0, 0, -.05), (0, 0, .58), .075, .068, "leafcloth", "root")
    for x, z, h in ((1, .22, .22), (-1, .32, .18)):
        g.cap((0, 0, z), (x * .17, 0, z + .03), .045, .045, "leafcloth", "root")
        g.cap((x * .17, 0, z + .03), (x * .175, 0, z + h), .046, .040, "leafcloth", "root")
    f.hard(ball((0, 0, .655), (.022, .022, .018), 8, 6), "lip", "root")


def crag_shape(height, seed, mat="stone"):
    def build(f):
        rnd = random.Random(seed)
        g = f.soft(voxel=.030, tris=1800, blend=.045, bump=(.11, 5.5))
        for i in range(6):
            a = i * 1.05 + rnd.random()
            d = 0 if i == 0 else rnd.uniform(.12, .27)
            h = height * (1 if i == 0 else rnd.uniform(.40, .75))
            o = np.array([math.cos(a) * d, math.sin(a) * d, -.15])
            g.cap(o, o * [.7, .7, 0] + [rnd.uniform(-.06, .06), rnd.uniform(-.06, .06), h], .20 if i == 0 else .15, .022, mat, "root")
    return build


def rocks(size, seed, mat="stone"):
    def build(f):
        rnd = random.Random(seed)
        g = f.soft(voxel=.020, tris=700, blend=.012, bump=(.05, 9))
        g.ell((0, 0, size * .3), (size * 1.1, size * .9, size * .72), mat, "root", rot=euler(x=12, z=30))
        g.ell((size * 1.0, -size * .5, size * .1), np.array([.55, .6, .42]) * size, mat, "root")
        g.ell((-size * .7, -size * .75, size * .05), np.array([.34, .3, .26]) * size, mat, "root")
    return build


def stalagmites(f):
    g = f.soft(voxel=.022, tris=1500, blend=.03, bump=(.035, 11))
    for i, (x, y, h, r) in enumerate(((0, 0, .78, .13), (.20, .06, .46, .09), (-.17, .10, .55, .10), (.05, -.19, .32, .08), (-.12, -.14, .24, .06))):
        g.cap((x, y, -.06), (x * .9, y * .9, h), r, .008, "basalt" if i % 2 else "stone", "root")


def mushrooms(f):
    for i, (x, y, h, r) in enumerate(((0, 0, .62, .26), (.24, .10, .38, .16), (-.20, .14, .44, .18), (.08, -.22, .24, .11))):
        f.hard(tube([(x, y, -.05), (x + .02, y, h * .5), (x, y, h)], [r * .30, r * .22, r * .24], 9), "bone", "root")
        f.hard(lathe([(r * .2, h - r * .10), (r * .92, h - r * .16), (r, h - r * .02), (r * .86, h + r * .22), (r * .5, h + r * .42), (.001, h + r * .48)], (x, y, 0), sides=18), "purple" if i % 2 else "leather", "root")
        for k in range(7):
            a = k * 2.4
            d = r * (.25 + .09 * k)
            f.hard(ball((x + math.cos(a) * d, y + math.sin(a) * d, h + r * (.46 - .42 * (d / r) ** 2)), r * .07, 7, 5), "gem", "root")


def crystals(f):
    rnd = random.Random(6)
    for i in range(8):
        a = i * 2.4
        d = unit([math.cos(a) * .55, math.sin(a) * .55, 1.1])
        o, l, r = np.array([math.cos(a) * .10, math.sin(a) * .10, -.04]), rnd.uniform(.22, .52), rnd.uniform(.032, .06)
        v, n, faces = tube([o, o + d * l * .8, o + d * l], [r, r, .001], 6)
        v = v[faces.ravel()]
        nn = np.repeat(unit(np.cross(v[1::3] - v[::3], v[2::3] - v[::3])), 3, 0)
        f.hard((v, nn, np.arange(len(v)).reshape(-1, 3)), "gem", "root", tint=lambda q, rgb: rgb * (.25 + .5 * np.clip(q[:, 2:3] * 2, 0, 1)))


def lava_vent(f):
    g = f.soft(voxel=.022, tris=1300, blend=.03, bump=(.05, 10))
    for i in range(9):
        a = i * math.tau / 9
        g.cap((math.cos(a) * .24, math.sin(a) * .24, -.05), (math.cos(a) * .13, math.sin(a) * .13, .20 + .05 * (i % 3)), .09, .035, "basalt", "root")
    f.hard(ball((0, 0, .12), (.12, .12, .05), 12, 7), "magma", "root")


def ruin(f):
    for x, y, h in ((-.42, .10, .82), (.0, .42, .60), (.44, .12, .34)):
        f.hard(lathe([(.13, -.05), (.13, .06), (.10, .08), (.088, .12), (.084, h), (.10, h + .03), (.12, h + .05), (.12, h + .10), (.001, h + .10)], (x, y, 0), sides=14), "bone", "root")
    g = f.soft(voxel=.022, tris=500, blend=.01, bump=(.03, 12))
    g.cap((.15, -.35, .06), (.55, -.25, .06), .085, .085, "bone", "root")


PROPS = {
    "pine1": (pine_shape(1.25, 5, 2), 2300), "pine2": (pine_shape(.95, 4, 7), 1900), "oak1": (oak_shape(.98, 3), 2300), "oak2": (oak_shape(.86, 11, ("leaf3", "leaf4", "leaf2")), 2300),
    "deadtree": (dead_shape, 900), "palm": (palm_shape, 1700), "cactus": (cactus_shape, 1300), "crag1": (crag_shape(1.05, 3), 1700), "crag2": (crag_shape(.76, 10), 1500),
    "boulder1": (rocks(.19, 5), 600), "boulder2": (rocks(.13, 19), 450), "stalagmite": (stalagmites, 1400), "mushroom": (mushrooms, 1900), "crystal": (crystals, 600), "lavavent": (lava_vent, 1200),
    "redcrag": (crag_shape(.95, 21, "leather"), 1600), "ruin": (ruin, 1300),
}
OLD = ["village_human", "village_orc", "wall_stone", "tower_stone", "wall_wood", "tower_wood", "flag", "flag_cloth", "bridge", "reeds", "lily", "tuft", "flower1", "flower2", "stones", "chest"]


def old_model(name):
    """Ilk surumde Blender'da yapilan yapilar (modeller.glb)."""
    raw = open(HERE / "eski" / "modeller.glb", "rb").read()
    size = _struct.unpack("<I", raw[12:16])[0]
    doc, blob = _json.loads(raw[20:20 + size]), raw[28 + size:]

    def read(index):
        a = doc["accessors"][index]
        view = doc["bufferViews"][a["bufferView"]]
        kind = {5126: "<f4", 5123: "<u2", 5125: "<u4", 5121: "u1"}[a["componentType"]]
        width = {"SCALAR": 1, "VEC3": 3}[a["type"]]
        return np.frombuffer(blob, kind, a["count"] * width, view.get("byteOffset", 0) + a.get("byteOffset", 0)).reshape(-1, width)
    node = next(n for n in doc["nodes"] if n.get("name") == name)
    out, start = {k: [] for k in ("v", "n", "f", "rgb", "fx", "detail")}, 0
    for part in doc["meshes"][node["mesh"]]["primitives"]:
        mat = doc["materials"][part["material"]]
        pbr, label = mat.get("pbrMetallicRoughness", {}), mat["name"]
        p, n = read(part["attributes"]["POSITION"]), read(part["attributes"]["NORMAL"])
        glow = max(mat.get("emissiveFactor", [0])) * mat.get("extensions", {}).get("KHR_materials_emissive_strength", {}).get("emissiveStrength", 1)
        colour = np.array(mat["emissiveFactor"] if glow > .05 else pbr.get("baseColorFactor", [1, 1, 1])[:3])
        detail = 8 if "wood" in label or "roof" in label else 9 if "stone" in label or "plaster" in label or "rock" in label else 6 if "thatch" in label else 2 if "hide" in label or "leather" in label else 1 if label == "Team" else 0
        team = label == "Team" and name == "flag_cloth"
        if label == "Team" and not team:
            colour = hex_linear("#8a6a3c")
        out["v"].append(np.column_stack([p[:, 0], -p[:, 2], p[:, 1]]))
        out["n"].append(np.column_stack([n[:, 0], -n[:, 2], n[:, 1]]))
        out["f"].append(read(part["indices"]).reshape(-1, 3).astype(int) + start)
        shade = .84 + .28 * noise3(out["v"][-1] * 7)
        out["rgb"].append(np.tile(np.ones(3) if team else colour, (len(p), 1)) * (shade[:, None] if glow < .05 else 1))
        # Pencereler: isima yerine 'gece' kanali (y=0 puruz ile isaretli)
        window = label == "WindowGlow"
        out["fx"].append(np.tile([pbr.get("metallicFactor", 0), 0 if window else pbr.get("roughnessFactor", .8), min(glow / 3, 1), float(team)], (len(p), 1)))
        out["detail"].append(np.full(len(p), detail))
        start += len(p)
    mesh = {k: np.concatenate(v) for k, v in out.items()}
    mesh["bone"], mesh["weight"] = np.zeros((start, 4), int), np.tile([1., 0, 0, 0], (start, 1))
    return mesh


def make_prop(name):
    if name in OLD:
        mesh = old_model(name)
        return mesh, mesh
    snow = name.startswith("kar_")
    build, tris = PROPS[name[4:] if snow else name]
    mesh = prop(build, tris)
    if snow or name.startswith("crag"):
        mesh = cover(mesh, "white", .30 if snow else .25, None if snow else .45)
    return mesh, lower_detail(mesh, .30)


ALL_PROPS = list(PROPS) + ["kar_pine1", "kar_pine2", "kar_deadtree", "kar_crag1", "kar_crag2", "kar_boulder1"] + OLD
