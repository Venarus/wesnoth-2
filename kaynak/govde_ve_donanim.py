# Govdeler, yuzler, zirhlar, silahlar. karakter_motoru.py'den sonra ayni ad alaninda calisir.

READY = {
    "armR": (-.34, -.12, -.93), "foreR": (.02, -.95, .10), "armL": (.38, -.16, -.90), "foreL": (-.22, -.95, .08),
    "legL": (.13, -.12, -1), "shinL": (.05, .10, -1), "legR": (-.15, .07, -1), "shinR": (-.07, .14, -1),
}


def man(name, s=1.0, b=1.0, m=1.0, leg=1.0, arm=1.0, torso="gambeson", upper=None, fore=None, thigh="brown", shin="leather_dark",
        boot="leather_dark", skin="skin", belly=0.0, hands=None, scale=.73, tris=3600, pose=None, legs=True, stoop=0, saddle=None, bump=(.0035, 16), robed=False):
    """Anatomik govde: gogus, karin, sirt, kol ve bacak kaslari ayri hacimlerdir."""
    f = Fig(name, scale)
    f.s, f.b, f.m, f.skin, f.handmat = s, b, m, skin, hands or skin
    f.robed = robed
    upper, fore = upper or torso, fore or upper or torso
    long = .95 * s * leg
    hz = saddle or long
    w = b ** .75
    f.bone("root", (0, 0, 0))
    if saddle:
        f.bone("mbody", (0, 0, hz - .22), "root")
        pose = {"legL": (.60, -.62, -.60), "shinL": (.10, .34, -1), "legR": (-.60, -.62, -.60), "shinR": (-.10, .34, -1), **(pose or {})}
    f.bone("hips", (0, 0, hz + .03 * s), "mbody" if saddle else "root")
    f.bone("chest", (0, .01, hz + .19 * s), "hips")
    f.bone("head", (0, .005, hz + .60 * s), "chest")
    sh = np.array([.182 * s * b, .012, hz + .488 * s])
    el = sh + np.array([.155, .02, -.235]) * s * arm
    wr = el + np.array([.125, -.03, -.215]) * s * arm
    ha = wr + np.array([.012, -.004, -.02]) * s
    hj, kn, an = np.array([.093 * s * w, 0, hz]), np.array([.112 * s * w, -.012, hz - long * .465]), np.array([.12 * s * w, .03 * s, hz - long * .908])
    for side, x in (("L", 1), ("R", -1)):
        flip = np.array([x, 1, 1])
        for bone, at, parent in (("arm", sh, "chest"), ("fore", el, "arm" + side), ("hand", ha, "fore" + side)):
            f.bone(bone + side, at * flip, parent)
        if legs:
            for bone, at, parent in (("leg", hj, "hips"), ("shin", kn, "leg" + side), ("foot", an, "shin" + side)):
                f.bone(bone + side, at * flip, parent)
            f.level.add("foot" + side)
    f.bone("cape", (0, .10 * s, hz + .47 * s), "chest")
    f.bone("elite", (0, 0, hz + .45 * s), "chest")
    f.bone("crest", (0, 0, hz + .75 * s), "head")
    stance = {**READY, **(pose or {})}
    for bone, child in (("arm", "fore"), ("fore", "hand"), ("leg", "shin"), ("shin", "foot")):
        for side in "LR":
            if bone + side in f.bind and bone + side in stance:
                f.aims[bone + side] = (child + side, stance[bone + side])
    if stoop:
        f.turns["chest"] = euler(x=stoop)
        f.turns["head"] = euler(x=-stoop * .8)
    f.hz = hz

    g = f.soft(voxel=.015 * s, tris=tris, blend=.032 * s, bump=bump)
    z = lambda k: hz + k * s
    g.ell((0, 0, z(.33)), (.150 * s * b, .102 * s * w, .19 * s), torso, "chest")
    # Kumasin altinda kas secilmez: giyimli govdede gogus tek, yumusak bir hacimdir.
    if torso == skin or not robed:
        chest_deep = .040 if torso == skin else .031
        g.ell((.078 * s * b, -.066 * s * w, z(.405)), (.080 * s * b, chest_deep * s * m ** .5, .058 * s), torso, "chest", both=True)
    if robed == "female":
        g.ell((.058 * s * b, -.080 * s * w, z(.365)), (.056 * s, .050 * s, .056 * s), torso, "chest", both=True)
    if torso == skin:
        for row in range(3):
            g.ell((.034 * s * b, -.082 * s * w - belly * .1, z(.245 - row * .062)), np.array([.032 * b, .022, .029]) * s, torso, "chest", k=.012 * s, both=True)
    g.ell((.115 * s * b, .035 * s, z(.29)), (.062 * s * b, .066 * s, .15 * s), torso, "chest", both=True)
    g.ell((.06 * s * b, .07 * s, z(.40)), (.075 * s * b, .04 * s, .10 * s), torso, "chest", both=True)
    g.ell((0, -.012 - belly * .05, z(.13)), ((.118 + belly * .05) * s * b, (.085 + belly * .09) * s * w, .13 * s), torso, "chest")
    g.ell((0, .005, z(.025)), (.146 * s * w, .10 * s * w, .095 * s), thigh, "hips")
    if legs:
        g.ell((.07 * s * w, .05 * s, z(-.02)), (.078 * s * w, .075 * s, .09 * s), thigh, "hips", both=True)
    g.cap((.03 * s, .025 * s, z(.58)), (.165 * s * b, .02 * s, z(.495)), .045 * s * m, .05 * s * m, torso, "chest", both=True)
    g.ell(sh, np.array([.067, .068, .075]) * s * m, upper, "armL", both=True)
    g.cap(sh, el, .05 * s * m, .038 * s * m, upper, "armL", both=True)
    mid = sh + (el - sh) * .52
    if upper == skin or not robed:
        g.ell(mid + np.array([0, -.022, .0]) * s, np.array([.036, .036, .07]) * s * m, upper, "armL", both=True, rot=euler(y=-33))
        g.ell(mid + np.array([.004, .024, .01]) * s, np.array([.034, .032, .075]) * s * m, upper, "armL", both=True, rot=euler(y=-33))
    g.cap(el, wr, .042 * s * m, .026 * s, fore, "foreL", both=True)
    g.ell(el + (wr - el) * .28, np.array([.04, .041, .075]) * s * m, fore, "foreL", both=True, rot=euler(y=-30))
    if legs:
        g.cap(hj + [0, 0, -.02 * s], kn, .084 * s * w * m ** .6, .05 * s, thigh, "legL", both=True)
        g.ell(hj + (kn - hj) * .42 + np.array([.0, -.025, 0]) * s, np.array([.07 * w, .062, .15 * leg]) * s, thigh, "legL", both=True)
        g.ell(kn + [0, -.012 * s, 0], np.array([.048, .05, .055]) * s, thigh, "shinL", both=True)
        g.cap(kn, an, .049 * s, .034 * s, shin, "shinL", both=True)
        g.ell(kn + (an - kn) * .32 + np.array([.004, .026, 0]) * s, np.array([.046, .052, .105 * leg]) * s, shin, "shinL", both=True)
        g.ell(an + np.array([.002, -.045, -.045]) * s, np.array([.046, .115, .042]) * s, boot, "footL", both=True)
        g.ell(an + np.array([0, .035, -.035]) * s, np.array([.04, .045, .052]) * s, boot, "footL", both=True)
    g.cap((0, .018 * s, z(.52)), (0, .012 * s, z(.66)), .058 * s * m ** .7, .05 * s * m ** .5, skin, "head", k=.02)
    return f


def fist(f, side, grip=(0, -.3, 1), mat=None):
    """Kavrayan el; silahin tutulacagi noktayi dondurur (durus uzayinda)."""
    mat, s = mat or f.handmat, f.s * max(1.0, f.m ** .75)
    r, t = f.pose()["hand" + side]
    fr = f.pose()["fore" + side]
    along = unit(t - fr[1])
    axis = unit(np.array(grip, float) - along * (np.array(grip, float) @ along) * .3)
    centre = t + along * .062 * s
    across = unit(np.cross(axis, along))
    parts = [ball(t + along * .022 * s, np.array([.034, .034, .034]) * s, 10, 7)]
    for i in range(4):
        base = centre + axis * (1.4 - i) * .0205 * s
        arc = [base + (along * math.cos(a) + across * math.sin(a)) * .0245 * s for a in np.radians([205, 130, 65, 0, -65, -120])]
        parts.append(tube(arc, [.013 * s, .0125 * s, .012 * s, .0115 * s, .011 * s, .008 * s], 6))
    arc = [centre + axis * .030 * s + (along * math.cos(a) + across * math.sin(a)) * .026 * s for a in np.radians([-170, -120, -60, -10])]
    parts.append(tube(arc, [.0145 * s, .013 * s, .012 * s, .009 * s], 6))
    f.hard(merge(*parts), mat, "hand" + side, posed=True)
    return centre, axis


# ------------------------------------------------------------------ yuzler

def face(f, kind="human", skin=None, eyes="iris", hs=1.0, tris=2600, stern=0, scar=False, female=False, brows="hair", iris="#4a3420"):
    hs *= 1.09 if kind in ("human", "elf") else 1.04
    skin, s = skin or f.skin, f.s * hs
    c = f.bind["head"] + np.array([0, -.012, .115]) * s
    f.c, f.hs = c, s
    p = lambda x, y, z: c + np.array([x, y, z]) * s
    r = lambda *a: np.array(a) * s
    g = f.soft(voxel=.0068 * s, tris=tris, blend=.016 * s, bump=(.0009, 60))
    orc, elf, dwarf = kind in ("orc", "troll"), kind == "elf", kind == "dwarf"
    wide = 1.16 if orc else 1.12 if dwarf else .93 if elf else 1.0
    H = "head"
    g.ell(p(0, .022, .035), r(.074 * wide, .094, .082 if not orc else .072), skin, H)
    g.ell(p(0, -.028, -.03), r(.055 * wide, .058, .072), skin, H)
    jaw = 1.35 if orc else 1.08 if dwarf else .78 if female else .88 if elf else 1
    g.cap(p(.046 * jaw, -.004, -.068), p(.012, -.062 - .008 * orc, -.094), .021 * s * jaw, .02 * s * jaw, skin, H, both=True)
    g.ell(p(0, -.068 - .012 * orc, -.092), r(.021 * jaw, .017, .016), skin, H)
    g.ell(p(.041 * wide, -.056, -.024), r(.021, .019, .014), skin, H, both=True)
    brow = .0155 if orc else .012 if dwarf else .0062 if female else .0085 if elf else .0100
    g.cap(p(.011, -.083, .0155 - .004 * stern), p(.047 * wide, -.063, .017), brow * s, brow * .8 * s, skin, H, both=True, k=.012 * s)
    if orc:
        g.cap(p(0, -.088, .004), p(0, -.104, -.024), .012 * s, .019 * s, skin, H, k=.012 * s)
        g.ell(p(.016, -.098, -.029), r(.012, .011, .010), skin, H, k=.008 * s, both=True)
        g.ell(p(0, -.078, -.06), r(.040, .026, .022), skin, H)
    else:
        nose = 1.45 if dwarf else .68 if female else .84 if elf else 1
        # Yanak eti: elmacik kemigiyle cene arasi cokuk kalmaz.
        g.ell(p(.034, -.046, -.050), r(.028, .031, .038), skin, H, both=True)
        g.cap(p(0, -.086, .008), p(0, -.107 - .006 * nose, -.032), .0072 * s * nose ** .5, .0105 * s * nose, skin, H, k=.01 * s)
        g.ell(p(.0105 * nose, -.0975, -.0355), r(.0082, .0088, .0072) * nose, skin, H, k=.007 * s, both=True)
        g.ell(p(0, -.076, -.058), r(.030, .016, .017), skin, H)
    g.cap(p(.021 * jaw, -.082 - .01 * orc, -.0575), p(0, -.0915 - .012 * orc, -.0555), .0052 * s, .0062 * s, skin, H, k=.004 * s, both=True)
    g.cap(p(.018 * jaw, -.082 - .01 * orc, -.0665), p(0, -.0905 - .012 * orc, -.068), .0056 * s, .0072 * s, skin, H, k=.004 * s, both=True)
    g.ell(p(.031, -.0985, .0005), r(.0205, .0165, .0100), skin, H, cut=True, k=.009 * s, both=True)
    if elf or kind in ("orc", "troll"):
        g.cap(p(.074 * wide, .012, -.008), p(.108 * wide + .02, .05, .055 if elf else .03), .014 * s, .003 * s, skin, H, both=True, k=.008 * s)
    else:
        g.ell(p(.077 * wide, .016, -.004), r(.0085, .019, .030), skin, H, both=True, k=.006 * s)
    fleshy = kind in ("human", "elf", "dwarf")
    g.tint(p(0, -.094, -.0615), r(.022 * max(jaw, .9), .02, .0085), "#a14a3f" if female else "#8f4a3c" if fleshy else "#4c4a2c", .75 if female else .55)
    g.tint(p(.031, -.085, .002), r(.022, .025, .012), "#3a1f16" if fleshy else "#23260f", .42 if female else .3 if fleshy else .5, both=True)
    g.tint(p(.043, -.060, -.034), r(.026, .024, .022), "#c25f48" if fleshy else "#5a5a2a", .24, both=True)
    g.tint(p(0, -.112, -.030), r(.016, .014, .012), "#b85a45" if fleshy else "#4c4a2c", .22)
    if kind == "human" and not female:
        g.tint(p(0, -.06, -.085), r(.056, .05, .026), "#6b5442", .2)
    if scar:
        g.tint(p(.036, -.07, -.02), r(.005, .03, .035), "#6d2a20", .8)
    f.iris = iris
    for x in (1, -1):
        eye(f, p(x * .031, -.0716, .0), (.0160 if fleshy else .0150) * s, eyes)
        if fleshy and brows:
            arch = .0035 if female else 0
            line = [p(x * a, y, zz) for a, y, zz in ((.0125, -.0950, .0165 - .003 * stern), (.026, -.0945, .0215 + arch), (.041, -.0835, .0205 + arch), (.052, -.0690, .0130))]
            f.hard(tube(line, np.array([.0036, .0046, .0038, .0012]) * s * (.72 if female else 1.0 if not dwarf else 1.5), 6, flat=.7), brows, H)
        lid = [p(x * a, y, zz) for a, y, zz in ((.0165, -.0815, .003), (.024, -.0878, .0088), (.034, -.0875, .0092), (.0455, -.077, .003))]
        f.hard(tube(lid, [.0022 * s, .0034 * s, .0034 * s, .002 * s], 5), skin, H, tint=lambda v, rgb: rgb * .6)
    if orc:
        for x in (1, -1):
            f.hard(tube([p(x * .027, -.092, -.066), p(x * .030, -.106, -.050), p(x * .031, -.108, -.028)], [.0075 * s, .006 * s, .0012 * s], 7), "bone", H)
    return g


def eye(f, centre, radius, kind):
    if kind == "iris":
        a = np.radians([1, 10.6, 11.2, 26.4, 27.4, 50, 80, 120])
        mesh = lathe([(math.sin(t), math.cos(t)) for t in a], axis=(0, -1, 0), sides=16)
        polar = np.arccos(np.clip(-mesh[0][:, 1], -1, 1))
        colours = [hex_linear("#060404"), np.clip(hex_linear(getattr(f, "iris", "#4a3420")) * 1.35, 0, 1), hex_linear("#c4b9aa")]
        tint = lambda v, rgb: np.where((polar < .190)[:, None], colours[0], np.where((polar < .470)[:, None], colours[1], colours[2]))
        f.keep_hard((mesh[0] * radius + centre, mesh[1], mesh[2][:, ::-1]), "eyewhite", "head", tint=tint)
    else:
        f.hard(ball(centre, radius * .96, 10, 7), kind, "head")


def hair(f, mat="hair", length=.12, count=46, back=True, bald=False, seed=1):
    """Kafa derisini saran, asagi dokulen tutamlar."""
    s, c, rnd = f.hs, f.c, random.Random(seed)
    if not bald:
        g = f.soft(voxel=.010 * s, tris=700, blend=.02 * s, bump=(.006, 48))
        g.ell(c + np.array([0, .030, .046]) * s, np.array([.080, .096, .080]) * s, mat, "head")
        g.ell(c + np.array([0, -.075, -.03]) * s, np.array([.10, .078, .078]) * s, mat, "head", cut=True, k=.02 * s)
    strands = []
    for i in range(count):
        a = rnd.uniform(-.62, math.pi + .62) if back else rnd.uniform(0, math.pi)
        up = rnd.uniform(.1, 1.25)
        d = np.array([math.cos(a) * math.cos(up), math.sin(a) * math.cos(up), math.sin(up)])
        root = c + (np.array([0, .028, .036]) + d * [.077, .094, .082]) * s
        out = unit([d[0], d[1] + .2, 0.02])
        l = length * s * rnd.uniform(.7, 1.15)
        pts = [root, root + out * .012 * s + [0, 0, -.25 * l], root + out * .016 * s + [0, 0, -.62 * l], root + out * .008 * s + [rnd.uniform(-.01, .01), 0, -l]]
        strands.append(tube(pts, [.013 * s, .014 * s, .010 * s, .002 * s], 5, flat=.6))
    if strands:
        f.hard(merge(*strands), mat, "head")


def beard(f, mat="hair", length=.14, count=34, wide=1.0, seed=3):
    s, c, rnd = f.hs, f.c, random.Random(seed)
    g = f.soft(voxel=.009 * s, tris=700, blend=.018 * s, bump=(.006, 55))
    g.cap(c + np.array([.054 * wide, -.012, -.055]) * s, c + np.array([.012, -.068, -.088]) * s, .017 * s, .022 * s, mat, "head", both=True)
    g.cap(c + np.array([.026, -.083, -.048]) * s, c + np.array([.004, -.094, -.044]) * s, .007 * s, .0075 * s, mat, "head", both=True, k=.006 * s)
    g.cap(c + np.array([0, -.07, -.09]) * s, c + np.array([0, -.07, -.08 - length * .62]) * s, .032 * s * wide, .014 * s, mat, "head")
    strands = []
    for i in range(count):
        x = rnd.uniform(-1, 1)
        root = c + np.array([x * .052 * wide, -.074 + abs(x) * .055, -.07 - (1 - abs(x)) * .022]) * s
        l = length * s * (1 - abs(x) * .45) * rnd.uniform(.75, 1.15)
        pts = [root, root + np.array([x * .004, -.012, -.35 * l / s]) * s, root + np.array([-x * .012, -.004, -l / s]) * s]
        strands.append(tube(pts, [.012 * s, .011 * s, .002 * s], 5, flat=.7))
    f.hard(merge(*strands), mat, "head")


# ------------------------------------------------------------------ giysi ve zirh

def leg_blend(f):
    """Etek ve onluklerin alt kismi bacaklarla birlikte oynar."""
    hz, s = f.hz, f.s

    def weights(v):
        k = np.clip((hz + .02 * s - v[:, 2]) / (.42 * s), 0, 1) * .72
        side = np.clip(.5 + v[:, 0] / (.16 * s), 0, 1)
        up = np.clip((v[:, 2] - hz - .12 * s) / (.10 * s), 0, 1)
        if "legL" not in f.bind:
            return {"hips": 1 - up, "chest": up}
        return {"hips": (1 - k) * (1 - up), "chest": up, "legL": k * side * (1 - up), "legR": k * (1 - side) * (1 - up)}
    return weights


def around(f, z, off=.012, n=28):
    a = np.linspace(0, math.tau, n, endpoint=False)
    d = np.stack([np.cos(a), np.sin(a), np.zeros(n)], 1)
    # Kasik altinda isin iki bacagin arasindan gecer; orada kalca cevresi kullanilir.
    p = d * .5 + [0, 0, max(z, f.hz - .012 * f.s)]
    for _ in range(36):
        p -= d * np.clip(f.body_field(p, True), 0, .1)[:, None]
    p[:, 2] = z
    return p + d * off


def band(f, z, mat="leather", height=.045, off=.010, bone="hips", buckle="gold"):
    ring = around(f, z, off)
    loop = np.concatenate([ring, ring[:1]])
    v, n, faces = cloth(lambda u, t: _along(loop, u) + np.array([0, 0, (t - .5) * height * f.s]), 29, 3, .012 * f.s)
    f.hard((v, n, faces), mat, bone)
    if buckle:
        front = ring[np.argmin(ring[:, 1])]
        f.hard(plate(np.array([(-.03, -.026), (.03, -.026), (.03, .026), (-.03, .026)]) * f.s, .014 * f.s, .005, origin=front + [0, -.008 * f.s, 0]), buckle, bone)


def _along(points, u):
    k = u * (len(points) - 1)
    i = min(int(k), len(points) - 2)
    return points[i] + (points[i + 1] - points[i]) * (k - i)


def skirt(f, mat="mail", length=.30, flare=.05, folds=9, depth=.010, top=.06, trim=None):
    ring = around(f, f.hz + top * f.s, .012, 40)
    loop = np.concatenate([ring, ring[:1]])
    s = f.s

    def point(u, v):
        p = _along(loop, u)
        d = unit(np.array([p[0], p[1], 0]))
        wave = math.cos(u * math.tau * folds) * depth * s * v * 1.6
        return p + d * (flare * s * v ** .8 + wave + .012 * s * v) + np.array([0, 0, -(length + top) * s * v])
    f.hard(cloth(point, 41, 7, .010 * s), mat, "hips", weights=leg_blend(f))
    if trim:
        f.hard(cloth(lambda u, v: point(u, .93 + v * .08) * np.array([1.012, 1.012, 1]), 41, 2, .014 * s), trim, "hips", weights=leg_blend(f))
    return point


def panel(f, top=.42, bottom=-.42, wide=(.12, .13), front=True, mat="Team", trim="gold", emblem=None):
    """Govdeye oturan onluk; kalcadan asagisi serbest sarkar."""
    s, nu, nv = f.s, 9, 15
    zs = f.hz + np.linspace(top, bottom, nv) * s
    us = np.linspace(-1, 1, nu)
    half = np.interp(np.linspace(0, 1, nv), [0, .5, 1], [wide[0], (wide[0] + wide[1]) / 2, wide[1]]) * s
    grid = np.zeros((nv, nu, 3))
    sign = -1 if front else 1
    for j in range(nv):
        x = us * half[j]
        y = f.surface_y(x, np.full(nu, zs[j]), front) if zs[j] > f.hz + .01 * s else np.full(nu, np.nan)
        if np.isnan(y).all():
            y = grid[j - 1, :, 1] + sign * .006 * s
        else:
            y = np.where(np.isnan(y), np.nanmean(y), y) + sign * .016 * s
            y = np.minimum(y, grid[j - 1, :, 1] + .012 * s) if front and j else np.maximum(y, grid[j - 1, :, 1] - .012 * s) if j else y
        hang = max(0, j / nv - .45)
        grid[j] = np.column_stack([x, y + np.sin(us * 7 + j * .2) * .010 * s * hang * 2, np.full(nu, zs[j])])
    pick = lambda u, v: grid[min(nv - 1, round(v * (nv - 1))), min(nu - 1, round(u * (nu - 1)))]
    f.hard(cloth(pick, nu, nv, .007 * s), mat, "hips", weights=leg_blend(f))
    if trim:
        edge = [grid[j, 0] for j in range(nv)] + [grid[-1, i] for i in range(1, nu)] + [grid[j, -1] for j in range(nv - 2, -1, -1)]
        f.hard(tube(edge, .0065 * s, 5), trim, "hips", weights=leg_blend(f))
    if emblem is not None:
        at = grid[4, nu // 2] + np.array([0, sign * .008 * s, 0])
        f.hard(plate(np.array(emblem) * s, .010 * s, .003, origin=at), "gold", "chest")


CROSS = [(-.012, -.055), (.012, -.055), (.012, .005), (.045, .005), (.045, .028), (.012, .028), (.012, .055), (-.012, .055), (-.012, .028), (-.045, .028), (-.045, .005), (-.012, .005)]
STAR = [(math.sin(i * math.pi / 5) * (.045 if i % 2 == 0 else .019), math.cos(i * math.pi / 5) * (.045 if i % 2 == 0 else .019)) for i in range(10)]
FANG = [(-.035, .04), (.035, .04), (.02, .0), (.006, -.055), (-.006, -.055), (-.02, .0)]


def cape(f, mat="Team", length=1.05, wide=.21, flare=.30, trim="gold", ragged=False, seed=2):
    s, rnd = f.s, random.Random(seed)
    top = f.hz + .50 * s
    nu, nv = 13, 11
    grid = np.zeros((nv, nu, 3))
    us = np.linspace(-1, 1, nu)
    for j in range(nv):
        v = j / (nv - 1)
        half = (wide * f.b + (flare - wide) * v) * s
        z = top - length * s * v
        x = us * half
        y = f.surface_y(np.clip(x, -.15 * s * f.b, .15 * s * f.b), np.full(nu, max(z, f.hz + .08 * s)), False)
        y = np.where(np.isnan(y), .1 * s, y) + .026 * s
        y = y - np.abs(us) ** 3 * .05 * s * (1 - v)
        y = y + .20 * s * v ** 1.6 + np.cos(us * 9.5) * .024 * s * v ** .7
        drop = rnd.uniform(-.05, .05) * s if ragged and j == nv - 1 else 0
        grid[j] = np.column_stack([x, y, np.full(nu, z) + (np.array([rnd.uniform(-.09, .02) for _ in us]) * s if ragged and j == nv - 1 else drop)])
    pick = lambda u, v: grid[min(nv - 1, round(v * (nv - 1))), min(nu - 1, round(u * (nu - 1)))]

    def weights(v):
        k = np.clip((top - .06 * s - v[:, 2]) / (.5 * s), 0, 1)
        return {"chest": 1 - k, "cape": k}
    f.hard(cloth(pick, nu, nv, .010 * s), mat, "cape", weights=weights)
    if trim:
        f.hard(tube([grid[-1, i] for i in range(nu)], .009 * s, 5), trim, "cape")
        f.hard(tube([grid[0, i] for i in range(nu)], .012 * s, 5), trim, "chest")


def cuirass(f, mat="steel", trim="gold", grow=.018, abdomen=True, ridge=True):
    s, b, w, z = f.s, f.b, f.b ** .75, lambda k: f.hz + k * f.s
    g = f.soft(voxel=.0135 * s, tris=1500, blend=.03 * s)
    a = grow * s
    g.ell((0, 0, z(.33)), (.150 * s * b + a, .102 * s * w + a, .185 * s + a * .4), mat, "chest")
    # Levha gogus: iki yani birlesik, ortasi hafif sirtli tek kabuk.
    g.ell((.045 * s * b, -.052 * s * w, z(.375)), (.100 * s * b + a, .050 * s + a, .100 * s + a * .5), mat, "chest", both=True, k=.045 * s)
    if abdomen:
        g.ell((0, -.012 * s, z(.155)), (.120 * s * b + a, .087 * s * w + a, .085 * s), mat, "chest")
    if ridge:
        g.cap((0, -.120 * s * w - a * .4, z(.42)), (0, -.105 * s * w - a * .4, z(.13)), .010 * s, .010 * s, mat, "chest", k=.022 * s)
    g.ell((.20 * s * b, .0, z(.48)), np.array([.062, .085, .085]) * s, mat, "chest", cut=True, k=.012 * s, both=True)
    g.ell((0, -.01, z(.60)), np.array([.088, .098, .10]) * s, mat, "chest", cut=True, k=.012 * s)
    if trim:
        ring = around(f, z(.085), .006, 32)
        f.hard(tube(np.concatenate([ring, ring[:1]]), .0085 * s, 5), trim, "chest")
    return g


def gorget(f, mat="steel"):
    z = f.hz + .505 * f.s
    f.hard(lathe([(.105, 0), (.088, .03), (.074, .062), (.079, .078), (.070, .076), (.066, .05)], (0, .008, z), sides=20, flat=.92), mat, "chest")


def pauldrons(f, mat="steel", trim="gold", size=1.0, layers=3, bone=None, spikes=0):
    s = f.s * size
    for side, x in (("L", 1), ("R", -1)):
        axis = unit(np.array([x * .62, 0, .78]))
        at = f.bind["arm" + side] + axis * (f.m - 1) * .075 * f.s
        where = bone or "arm" + side
        f.hard(lathe([(.093, -.036), (.092, -.006), (.080, .028), (.056, .052), (.026, .064), (.001, .067)], at + axis * .012 * s, axis, 16), mat, where)
        if trim:
            f.hard(lathe([(.090, -.042), (.0985, -.036), (.0965, -.026), (.090, -.028)], at + axis * .012 * s, axis, 16), trim, where)
        down = unit(f.bind["fore" + side] - at)
        for i in range(layers - 1):
            o = at + down * (.062 + i * .036) * s
            f.hard(lathe([(.074 - i * .006, .0), (.083 - i * .006, .036), (.076 - i * .006, .040), (.068 - i * .006, .010)], o, -down, 14), mat, "arm" + side)
        for i in range(spikes):
            d = unit(axis + np.array([x * .35 * i, (i - (spikes - 1) / 2) * .5, 0]))
            f.hard(tube([at + d * .05 * s, at + d * .15 * s], [.018 * s, .001], 7), "bone" if mat != "steel" else mat, where)


def elite(f, mat="gold", crest="horsehair"):
    """2. seviyeden sonra gorunen susler: omuz kabartmasi ve sorguc."""
    s = f.s
    for x in (1, -1):
        at = f.bind["arm" + ("L" if x > 0 else "R")] + np.array([x * .01, 0, .055]) * s
        for k in (-1, 0, 1):
            f.hard(tube([at, at + np.array([x * .055, k * .055, .04]) * s, at + np.array([x * .10, k * .09, .10]) * s], [.018 * s, .013 * s, .001], 6), mat, "elite")
    ring = around(f, f.hz + .43 * s, .012, 30)
    f.hard(tube(np.concatenate([ring, ring[:1]]), .0085 * s, 5), mat, "elite")


def limb_guard(f, part="shin", mat="steel", trim="gold", grow=.012, knee=True, r=(.056, .042)):
    s = f.s
    for side in "LR":
        a, b = f.bind[part + side], f.bind[("foot" if part == "shin" else "hand") + side]
        d = b - a
        pts = [a + d * t for t in (.10, .14, .35, .6, .84, .88)]
        rr = np.array([r[0] - .006, r[0], r[0] * 1.02, (r[0] + r[1]) / 2, r[1], r[1] + .007]) * s + grow * s * .5
        off = np.array([0, -.004 if part == "shin" else 0, 0])
        f.hard(tube([q + off for q in pts], rr, 12), mat, part + side)
        if trim:
            for t, q in ((.12, r[0]), (.87, r[1] + .004)):
                f.hard(tube([a + d * (t - .012) + off, a + d * (t + .012) + off], (q + .011) * s, 12), trim, part + side)
        if knee and part == "shin":
            f.hard(ball(a + [0, -.020 * s, .01 * s], np.array([.056, .046, .062]) * s, 12, 8), mat, part + side)


def hood(f, mat="greencloth", deep=.0, cowl=True):
    s, c = f.hs, f.c
    g = f.soft(voxel=.011 * s, tris=1300, blend=.03 * s, bump=(.005, 22))
    g.ell(c + np.array([0, .028, .036]) * s, np.array([.100, .116, .108]) * s, mat, "head")
    g.cap(c + np.array([0, .07, .09]) * s, c + np.array([0, .15, .02]) * s, .05 * s, .012 * s, mat, "head")
    g.cap(c + np.array([0, .03, -.05]) * s, c + np.array([0, .03, -.13]) * s, .085 * s, .10 * s, mat, "head")
    if cowl:
        g.cap(c + np.array([.05, .03, -.155]) * s, c + np.array([.13 * f.b, .025, -.185]) * s, .062 * s, .045 * s, mat, "chest", both=True)
    g.ell(c + np.array([0, -.105 - deep * .01, -.012]) * s, np.array([.070, .10 - deep * .03, .092]) * s, mat, "head", cut=True, k=.014 * s)


def helmet(f, kind="norman", mat="steel", trim="gold", plume=None):
    s = f.hs * 1.085
    c = f.c + np.array([0, .016, .026]) * f.hs
    at = lambda x, y, z: c + np.array([x, y, z]) * s
    if kind == "great":
        f.hard(lathe([(.098, -.135), (.104, -.10), (.104, .035), (.098, .065), (.070, .098), (.001, .112)], at(0, -.012, 0), sides=22, flat=1.12), mat, "head")
        f.hard(lathe([(.106, -.140), (.111, -.132), (.106, -.118)], at(0, -.012, 0), sides=22, flat=1.12), trim, "head")
        f.hard(plate(np.array([(-.075, -.0065), (.075, -.0065), (.075, .0065), (-.075, .0065)]) * s, .02 * s, .002, origin=at(0, -.119, -.012)), "pupil", "head")
        f.hard(plate(np.array([(-.007, -.115), (.007, -.115), (.007, .07), (-.007, .07)]) * s, .016 * s, .003, origin=at(0, -.125, 0)), trim, "head")
        for i in range(6):
            f.hard(ball(at(.028 + .014 * (i % 3), -.117 + (i % 3) * .006, -.062 - .02 * (i // 3)), .0035 * s, 6, 4), "pupil", "head")
    else:
        dome = [(.102, -.012), (.1035, .012), (.098, .045), (.080, .080), (.052, .104), (.022, .118), (.001, .122 if kind != "cone" else .16)]
        f.hard(lathe(dome, at(0, 0, .0), sides=22, flat=1.13), mat, "head")
        f.hard(lathe([(.098, -.020), (.108, -.016), (.109, .004), (.101, .010)], at(0, 0, 0), sides=22, flat=1.13), trim, "head")
        if kind in ("norman", "horned"):
            f.hard(plate(np.array([(-.009, -.058), (.009, -.058), (.012, .03), (-.012, .03)]) * s, .010 * s, .003, origin=at(0, -.119, 0), matrix=euler(x=4)), mat, "head")
        if kind in ("cheek", "spartan"):
            for x in (1, -1):
                o = np.array([(-.035, .0), (.030, .0), (.022, -.075), (-.004, -.105), (-.030, -.07)]) * s
                f.hard(plate(o, .010 * s, .003, matrix=euler(z=x * 74), origin=at(x * .092, -.028, -.012)), mat, "head")
        f.hard(tube([at(0, -.115, .012), at(0, -.075, .088), at(0, .0, .126), at(0, .078, .088), at(0, .115, .012)], .0075 * s, 6), trim, "head")
        if kind == "horned":
            for x in (1, -1):
                f.hard(tube([at(x * .092, 0, .04), at(x * .155, -.005, .055), at(x * .20, -.02, .10), at(x * .205, -.045, .165), at(x * .185, -.06, .21)], np.array([.026, .024, .019, .011, .001]) * s, 9), "bone", "head")
        neck = lambda u, v: at(math.cos(math.pi * (u * 1.1 - .05)) * (.100 + .018 * v), math.sin(math.pi * (u * 1.1 - .05)) * (.112 + .02 * v), -.01 - .10 * v)
        f.hard(cloth(neck, 13, 5, .008 * s), "mail" if kind != "horned" else "leather_dark", "head")
    if plume:
        g = f.soft(voxel=.011 * s, tris=600, blend=.03 * s, bump=(.012, 40))
        for t in np.linspace(-.5, 2.5, 9):
            g.ell(at(0, .10 * math.sin(t), .055 + .11 * math.cos(t)), np.array([.016, .032, .036]) * s, plume, "head")


def crown(f, mat="gold", points=8, high=.055):
    s, c = f.hs, f.c + np.array([0, .018, .05]) * f.hs
    f.hard(lathe([(.090, 0), (.0935, .004), (.0935, .026), (.089, .026)], c, sides=24, flat=1.14), mat, "head")
    for i in range(points):
        a = i * math.tau / points - math.pi / 2
        o = c + np.array([math.cos(a) * .092, math.sin(a) * .104, .02]) * s
        f.hard(tube([o, o + np.array([math.cos(a) * .008, math.sin(a) * .008, high]) * s], [.013 * s, .001], 5), mat, "head")
        if i % 2 == 0:
            f.hard(ball(o + np.array([math.cos(a) * .006, math.sin(a) * .006, -.007]) * s, .006 * s, 7, 5), "gem", "head")


# ------------------------------------------------------------------ silahlar (durus uzayinda)

UP = (0, -.32, 1)


def sword(f, side="R", length=.78, width=.026, direction=UP, mat="steel", guard="gold", facing=(0, 1, 0)):
    g, _ = fist(f, side, direction)
    s, d, bone = f.s, unit(direction), "hand" + side
    f.hard(tube([g - d * .085 * s, g + d * .075 * s], .0145 * s, 8), "leather_dark", bone, True)
    f.hard(ball(g - d * .10 * s, .021 * s, 9, 6), guard, bone, True)
    across = unit(np.array(facing, float) - d * (np.array(facing, float) @ d))
    o = g + d * .085 * s
    f.hard(tube([o - across * .105 * s, o - across * .05 * s - d * .004 * s, o + across * .05 * s - d * .004 * s, o + across * .105 * s], np.array([.012, .009, .009, .012]) * s, 7), guard, bone, True)
    f.hard(blade([(0, width * s), (length * .55 * s, width * .88 * s), (length * .86 * s, width * .72 * s), (length * s, .0005)], .0052 * s, o, d, across), mat, bone, True)


def cleaver(f, side="R", length=.8, direction=UP, mat="darksteel", heavy=1.0):
    """Ork palasi: one dogru genisleyen, centikli agiz."""
    g, _ = fist(f, side, direction)
    s, d, bone = f.s, unit(direction), "hand" + side
    front = unit(np.array([0, -1, 0]) - d * (np.array([0., -1, 0]) @ d))
    m = np.stack([front, np.cross(d, front), d], 1)
    L, h = length, heavy
    shape = [(-.022, 0), (.026, 0), (.040 * h, L * .22), (.050 * h, L * .30), (.044 * h, L * .36), (.066 * h, L * .55), (.088 * h, L * .78), (.070 * h, L * .93), (.012, L), (-.016, L * .86), (-.026, L * .5)]
    f.hard(plate(np.array(shape) * s, .016 * s, .006 * s, m, g + d * .07 * s), mat, bone, True)
    f.hard(tube([g - d * .12 * s, g + d * .08 * s], .0165 * s, 8), "leather_dark", bone, True)
    f.hard(ball(g - d * .13 * s, .022 * s, 8, 6), "rust", bone, True)


def axe(f, side="R", length=.62, double=False, mat="steel", direction=UP, size=1.0):
    g, _ = fist(f, side, direction)
    s, d, bone = f.s, unit(direction), "hand" + side
    front = unit(np.array([0, -1, 0]) - d * (np.array([0., -1, 0]) @ d))
    top = g + d * length * s
    f.hard(tube([g - d * .16 * s, g + d * .2 * s, top + d * .05 * s], [.015 * s, .0145 * s, .013 * s], 8), "wood_dark", bone, True)
    head = np.array([(.0, -.035), (.055, -.050), (.120, -.115), (.150, -.05), (.158, .02), (.150, .085), (.120, .14), (.060, .055), (.0, .038)]) * s * size
    for sign in ((1, -1) if double else (1,)):
        m = np.stack([front * sign, np.cross(d, front * sign), d], 1)
        f.hard(plate(head, .026 * s, .010 * s, m, top - d * .03 * s), mat, bone, True)
    f.hard(tube([top - d * .07 * s, top + d * .02 * s], .023 * s, 8), "darksteel", bone, True)


def mace(f, side="R", length=.52, direction=UP, mat="darksteel", hammer=False):
    g, _ = fist(f, side, direction)
    s, d, bone = f.s, unit(direction), "hand" + side
    top = g + d * length * s
    f.hard(tube([g - d * .13 * s, top], .015 * s, 8), "wood_dark", bone, True)
    front = unit(np.array([0, -1, 0]) - d * (np.array([0., -1, 0]) @ d))
    m = np.stack([front, np.cross(d, front), d], 1)
    if hammer:
        f.hard(plate(np.array([(-.10, -.05), (.10, -.055), (.115, .0), (.10, .055), (-.10, .05), (-.115, 0)]) * s, .10 * s, .012 * s, m, top), mat, bone, True)
        return
    f.hard(ball(top, .052 * s, 12, 9), mat, bone, True)
    for i in range(7):
        a = i * math.tau / 7
        o = unit(np.cos(a) * m[:, 0] + np.sin(a) * m[:, 1])
        for up in (-.35, .45):
            q = unit(o + d * up)
            f.hard(tube([top + q * .045 * s, top + q * .098 * s], [.015 * s, .0008], 6), "steel", bone, True)


def spear(f, side="R", reach=1.15, tail=.75, direction=(0, -.16, 1), mat="steel", prongs=1, team=True):
    g, _ = fist(f, side, direction)
    s, d, bone = f.s, unit(direction), "hand" + side
    tip = g + d * reach * s
    f.hard(tube([g - d * tail * s, g, tip], [.0125 * s, .0145 * s, .0125 * s], 8), "wood", bone, True)
    f.hard(tube([g - d * (tail + .05) * s, g - d * tail * s], [.002, .015 * s], 7), mat, bone, True)
    f.hard(tube([tip - d * .09 * s, tip + d * .02 * s], [.0185 * s, .015 * s], 8), "darksteel", bone, True)
    for i in range(prongs):
        k = i - (prongs - 1) / 2
        o = tip + np.array([k * .062, 0, 0]) * s
        if k:
            f.hard(tube([tip, tip + np.array([k * .05, 0, .02]) * s, o + d * .06 * s], .010 * s, 6), mat, bone, True)
        f.hard(blade([(0, .012 * s), (.055 * s, .032 * s if prongs == 1 else .018 * s), (.10 * s, .027 * s if prongs == 1 else .015 * s), (.235 * s, .0004)], .007 * s, o + d * (.0 if prongs == 1 else .05) * s, d), mat, bone, True)
    if team:
        flag = lambda u, v: tip - d * (.10 + .17 * v * (1 - u * .55)) * s + np.array([math.sin(u * 5) * .012, .012 + .23 * u, -.03 * u]) * s
        f.hard(cloth(flag, 7, 4, .005 * s), "Team", bone, True)


def dagger(f, side="R", length=.30, mat="steel", direction=(0, -.9, .45)):
    sword(f, side, length, .018, direction, mat, "bronze", (0, 0, 1))


def bow(f, side="L", size=.62, mat="wood", tips="bone"):
    g, _ = fist(f, side, (0, -.05, 1))
    s, bone = f.s, "hand" + side
    pts = [g + np.array([0, .21 * abs(t) ** 1.8 - .055 * (abs(t) > .93) - .01, size * t]) * s for t in np.linspace(-1, 1, 15)]
    f.hard(tube(pts, [(.0165 - .009 * abs(t)) * s for t in np.linspace(-1, 1, 15)], 7), mat, bone, True)
    f.hard(tube([pts[0], pts[-1]], .0022 * s, 4), "string", bone, True)
    f.hard(tube([g - np.array([0, 0, .06]) * s, g + np.array([0, 0, .06]) * s], .0205 * s, 8), "leather", bone, True)


def quiver(f, mat="leather", fletch="Team"):
    s, a, b = f.s, np.array([-.10, .135, .13]), np.array([.12, .15, .50])
    a, b = a * f.s + [0, .02 * f.b, f.hz], b * f.s + [0, .02 * f.b, f.hz]
    d = unit(b - a)
    f.hard(tube([a, a + d * .02 * s, b - d * .03 * s, b], np.array([.045, .052, .058, .062]) * s, 12), mat, "chest")
    f.hard(tube([b - d * .035 * s, b - d * .01 * s], .065 * s, 12), "gold", "chest")
    rnd = random.Random(4)
    for _ in range(9):
        o = np.array([rnd.uniform(-.035, .035), rnd.uniform(-.03, .03), 0]) * s
        e = b + o + d * rnd.uniform(.12, .17) * s
        f.hard(tube([b + o - d * .1 * s, e], .0042 * s, 5), "wood", "chest")
        for ang in (0, 90):
            f.hard(plate(np.array([(-.012, -.045), (.012, -.045), (.010, .0), (-.010, .0)]) * s, .002, .0004, rotation_between((0, 0, 1), d) @ euler(z=ang), e), fletch, "chest")
    strap = [(np.nan_to_num(f.surface_y(x * s, f.hz + zz * s, True), nan=-.10 * s) - .010 * s, x, zz) for x, zz in ((-.13, .16), (-.06, .25), (.01, .34), (.08, .42), (.13, .49))]
    f.hard(tube([np.array([x * s, float(y), f.hz + zz * s]) for y, x, zz in strap], .012 * s, 6, flat=.5), mat, "chest")


def shield(f, kind="round", size=1.0, face="Team", rim="steel", side="L", emblem=None):
    x = 1 if side == "L" else -1
    r, t = f.pose()["fore" + side]
    end = f.pose()["hand" + side][1]
    s, bone = f.s, "fore" + side
    normal = unit([x * .62, -.78, .06])
    at = t + (end - t) * .74 + normal * .105 * s
    # Kolun gectigi deri kulplar
    for q in (.42, .92):
        o = t + (end - t) * q
        f.hard(tube([o + normal * .10 * s, o + normal * .02 * s + np.array([0, 0, .05]) * s, o - normal * .05 * s, o + normal * .02 * s - np.array([0, 0, .05]) * s, o + normal * .10 * s], .010 * s, 6, flat=1.6), "leather_dark", bone, True)
    m = np.stack([unit(np.cross(normal, (0, 0, 1))) * -1, -normal, unit(np.cross(np.cross(normal, (0, 0, 1)), normal))], 1)
    if kind == "round":
        q = .29 * size * s
        f.hard(lathe([(q, -.004 * s), (q * .97, .010 * s), (q * .72, .034 * s), (q * .36, .054 * s), (.001, .060 * s)], at, normal, 26), face, bone, True)
        f.hard(lathe([(.001, -.012 * s), (q, -.010 * s)], at, normal, 26), "wood", bone, True)
        ring = [at + (m[:, 0] * math.cos(a) + m[:, 2] * math.sin(a)) * q for a in np.linspace(0, math.tau, 27)]
        f.hard(tube(ring, .0135 * s, 7), rim, bone, True)
        f.hard(lathe([(.066 * s, .046 * s), (.060 * s, .066 * s), (.036 * s, .085 * s), (.001, .092 * s)], at, normal, 14), rim, bone, True)
        for i in range(8):
            a = i * math.tau / 8
            f.hard(ball(at + (m[:, 0] * math.cos(a) + m[:, 2] * math.sin(a)) * q * .84 + normal * .024 * s, .011 * s, 7, 5), "gold", bone, True)
        return
    outline = {"kite": [(0, -.46), (.09, -.33), (.18, -.10), (.215, .12), (.20, .27), (.11, .335), (0, .35), (-.11, .335), (-.20, .27), (-.215, .12), (-.18, -.10), (-.09, -.33)],
               "tower": [(-.23, -.42), (0, -.46), (.23, -.42), (.245, 0), (.23, .40), (0, .44), (-.23, .40), (-.245, 0)],
               "leaf": [(0, -.42), (.12, -.22), (.17, .04), (.12, .28), (0, .46), (-.12, .28), (-.17, .04), (-.12, -.22)]}[kind]
    o = np.array(outline) * size * s
    for scale_, thick, mat, lift in ((1.0, .030, rim, 0), (.90, .022, face, .012)):
        v, n, faces = plate(o * scale_, thick * s, .010 * s, None)
        # Kalkan yanlara dogru geriye kavislenir.
        v[:, 1] += (v[:, 0] / (.22 * s)) ** 2 * .045 * s - lift * s
        n = unit(n + np.column_stack([np.zeros(len(n)), np.zeros(len(n)), np.zeros(len(n))]) - np.column_stack([v[:, 0] * 0, v[:, 0] * 0, v[:, 0] * 0]))
        f.hard((v @ m.T + at, n @ m.T, faces), mat, bone, True)
    if emblem:
        v, n, faces = plate(np.array(emblem) * 2.3 * size * s, .014 * s, .004 * s)
        f.hard((v @ m.T + at + normal * .024 * s, n @ m.T, faces), "gold", bone, True)


def staff(f, side="R", orb="crystal", reach=.88, tail=.95, claw="gold", crook=False):
    g, _ = fist(f, side, (0, -.10, 1))
    s, d, bone = f.s, unit((0, -.10, 1)), "hand" + side
    pts = [g + d * t * s + np.array([math.sin(t * 7) * .008, math.cos(t * 5) * .006, 0]) * s for t in np.linspace(-tail, reach, 14)]
    f.hard(tube(pts, [(.0135 + .005 * (i / 13)) * s for i in range(14)], 8), "wood_dark", bone, True)
    top = pts[-1] + d * .075 * s
    for i in range(4):
        a = i * math.tau / 4
        o = np.array([math.cos(a), math.sin(a), 0])
        f.hard(tube([pts[-1] - d * .03 * s, pts[-1] + (o * .055 + d * .035) * s, top + (o * .050 + d * .045) * s, top + (o * .016 + d * .085) * s], np.array([.012, .010, .008, .002]) * s, 6), claw, bone, True)
    f.hard(ball(top, .040 * s, 12, 9), orb, bone, True)


def magic_hand(f, side="L", orb="greenfire"):
    g, _ = fist(f, side, (1, 0, 0))
    f.hard(ball(g + np.array([0, -.03, .10]) * f.s, .036 * f.s, 10, 8), orb, "hand" + side, True)


def bundle(f, z=.05, mat="leather", count=2):
    """Kemerde keseler."""
    ring = around(f, f.hz + z * f.s, .02, 28)
    for i in range(count):
        p = ring[(3 + i * 8) % 28]
        d = unit(np.array([p[0], p[1], 0]))
        f.hard(ball(p + d * .02 * f.s - [0, 0, .03 * f.s], np.array([.036, .036, .045]) * f.s, 9, 7), mat, "hips")
