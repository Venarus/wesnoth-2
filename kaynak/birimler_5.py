# Japon ordusu: samuraylar, yumi okculari, atli mizraklilar, ninjalar, kitsuneler ve orumcek kadinlar. Digerlerinden sonra calisir.

for _name, _row in {
    "lacquer": ("#1d1b20", .10, .30, 0, 0, 0), "lacquer_red": ("#7d1d18", .05, .30, 0, 0, 0), "lacquer_gold": ("#b98a35", .85, .30, 0, 0, 4), "teamlacquer": ("#b3aea4", .05, .34, 0, 1, 0),
    "hakama": ("#2c3042", 0, .92, 0, 0, 13), "hakama2": ("#4a4238", 0, .92, 0, 0, 13), "kimono": ("#d8cfbd", 0, .92, 0, 0, 13), "kimono_red": ("#7a2430", 0, .88, 0, 0, 13), "indigo": ("#1f2a3f", 0, .95, 0, 0, 1), "ninjacloth": ("#191b22", 0, .95, 0, 0, 1),
    "tabi": ("#cfc7b6", 0, .9, 0, 0, 1), "straw": ("#b3955a", 0, .95, 0, 0, 8), "bamboo": ("#a08a4e", 0, .7, 0, 0, 8), "wrap": ("#e4dccb", 0, .9, 0, 0, 3), "katana": ("#c7ced4", .85, .16, 0, 0, 4),
    "foxfur": ("#c8662a", 0, .85, 0, 0, 6), "foxfur2": ("#8f3f1c", 0, .85, 0, 0, 6), "foxwhite": ("#ece4d6", 0, .85, 0, 0, 6), "foxsilver": ("#cfd2da", 0, .85, 0, 0, 6), "foxfire": ("#7fd4ff", 0, .4, 1.6, 0, 0), "foxfire2": ("#c08bff", 0, .4, 1.6, 0, 0),
    "spider": ("#231a24", 0, .45, 0, 0, 5), "spider2": ("#3a2836", 0, .5, 0, 0, 5), "spiderred": ("#b3202a", 0, .35, .15, 0, 0), "web": ("#e3edf4", 0, .5, .35, 0, 0), "eyeruby": ("#ff3448", 0, .3, 1.2, 0, 0),
}.items():
    MATS[_name] = _row
MAT_NAMES = list(MATS)
MAT_ID = {name: i for i, name in enumerate(MAT_NAMES)}
MAT_RGB = np.array([hex_linear(MATS[n][0]) for n in MAT_NAMES])
MAT_FX = np.array([[MATS[n][1], MATS[n][2], min(MATS[n][3] / 3, 1), MATS[n][4]] for n in MAT_NAMES], float)
MAT_DETAIL = np.array([MATS[n][5] for n in MAT_NAMES])

FACES.update({
    "daimyo": ("asil", dict(iris="#2a1b12", skin="skin_pale", hair=("geri", "black", .10), beard=("keci", "black", .07), brows="black", tilt=7, lid=.35, hump=.1, no=.9, age=.5)),
    "shogun": ("yasli", dict(iris="#20140e", skin="skin_tan", hair=("geri", "salt", .10), beard=("uzun", "salt", .16), brows="salt", tilt=7, lid=.45, no=.9)),
    "samurai": ("genc", dict(iris="#2d1d13", skin="skin_pale", hair=("geri", "black", .08), brows="black", tilt=7, lid=.3, no=.86, nw=1.04)),
    "hatamoto": ("kare", dict(iris="#2a1a10", skin="skin_tan", hair=("geri", "black", .08), beard=("biyik", "black", .05), brows="black", tilt=6, lid=.32, no=.88, scar="sol")),
    "kensei": ("zayif", dict(iris="#1c120c", skin="skin_tan", hair=("kuyruk", "black", .26), beard=("ince", "black", .06), brows="black", tilt=7, lid=.4, no=.92, scar="goz")),
    "yumi": ("genc", dict(iris="#2c1c12", skin="skin_pale", hair=("geri", "black", .08), brows="black", tilt=7, lid=.25, no=.84, L=1.02)),
    "yumimaster": ("kadin", dict(iris="#2a1a12", skin="skin_pale", hair=("kuyruk", "black", .34), brows="black", tilt=9, lid=.3, no=.86)),
    "windarcher": ("asil", dict(iris="#25170f", skin="skin_pale", hair=("uzun", "silverhair", .30), brows="silverhair", tilt=8, lid=.4, no=.9)),
    "yaririder": ("sivri", dict(iris="#2d1d13", skin="skin_tan", hair=("geri", "black", .08), brows="black", tilt=7, lid=.3, no=.88)),
    "kibarider": ("kare", dict(iris="#24160e", skin="skin_ruddy", hair=("geri", "black", .08), beard=("kisa", "black", .05), brows="black", tilt=6, lid=.3, no=.9)),
    "redrider": ("kartal", dict(iris="#1c120c", skin="skin_tan", hair=("geri", "black", .08), beard=("biyik", "black", .06), brows="black", tilt=6, lid=.35, no=.95, hump=.3)),
    "ninja": ("zayif", dict(iris="#241710", skin="skin_pale", hair=("yok", "black", .05), brows="black", tilt=7, lid=.25)),
    "shinobi": ("kiz", dict(iris="#3a2416", skin="skin_pale", hair=("kuyruk", "black", .34), brows="black", tilt=9, lid=.2)),
    "shadowninja": ("sivri", dict(iris="#b8332a", skin="skin_pale", hair=("yok", "black", .05), brows="black", tilt=8, lid=.3)),
    "jorogumo": ("kadin", dict(iris="#b3202a", skin="skin_pale", hair=("uzun", "black", .42), brows="black", tilt=10, lid=.35, lips=1.25, cheek=1.2)),
    "webweaver": ("kadin", dict(iris="#d23a48", skin="skin_pale", hair=("uzun", "black", .50), brows="black", tilt=11, lid=.4, lips=1.3, cheek=1.3, W=.93)),
    "silkqueen": ("sivri", dict(iris="#ff5868", skin="skin_pale", female=True, hair=("uzun", "silverhair", .56), brows="silverhair", tilt=11, lid=.4, lips=1.3, cheek=1.3)),
})


# ------------------------------------------------------------------ zirh ve donanim

def lamellar(f, z0, z1, off0, off1, mat="lacquer", lace="Team", bone="hips", weights=None, n=36):
    """Bir sira lame: ustunde renkli orgu, altinda cila."""
    ring_strip(f, z0, z1, off0, off1, mat, bone, weights, thick=.012, n=n)
    ring_strip(f, z0 - (z0 - z1) * .10, z0 - (z0 - z1) * .52, off0 + (off1 - off0) * .1 + .004, off0 + (off1 - off0) * .52 + .004, lace, bone, weights, thick=.012, n=n)


def do_armor(f, mat="lacquer", lace="Team", trim="gold", grow=.020):
    """Govde zirhi: ciladan gogus, karinda ust uste lameler."""
    s = f.s
    cuirass(f, mat, trim, grow, ridge=False)
    for i in range(3):
        z = f.hz + (.225 - i * .058) * s
        lamellar(f, z, z - .056 * s, .020 + grow * .6, .024 + grow * .6, mat, lace, "chest")
    # Gogusun ust seridi ve dugumleri
    for x in (1, -1):
        z = f.hz + .455 * s
        x_ = x * .085 * s * f.b
        y = float(np.nan_to_num(f.surface_y(x_, z), nan=-.10)) - .020 * s - grow * s
        f.hard(tube([(x_, y, z + .05 * s), (x_, y - .004, z), (x_ * .98, y - .004, z - .06 * s)], np.array([.012, .013, .010]) * s, 6), lace, "chest")
        f.hard(ball((x_, y - .010 * s, z), .015 * s, 8, 6), trim, "chest")


def kusazuri(f, mat="lacquer", lace="Team", rows=4, length=.27, panels=7, flare=.070):
    """Kalcadan sarkan, aralikli lame etekler."""
    s, w = f.s, leg_blend(f)
    ring = around(f, f.hz + .055 * s, .020 * s, 64)
    loop = np.concatenate([ring, ring[:1]])
    for k in range(panels):
        u0, u1 = (k + .06) / panels, (k + .94) / panels
        for i in range(rows):
            def sheet(u, v, i=i, out=0.0):
                p = _along(loop, u0 + (u1 - u0) * u)
                d = unit(np.array([p[0], p[1], 0]))
                t = (i + v * 1.10) / rows
                return p + d * (flare * t ** .85 + .012 * (1 - v) + out) * s - np.array([0, 0, length * t]) * s
            f.hard(cloth(lambda u, v: sheet(u, v), 8, 3, .011 * s), mat, "hips", weights=w)
            f.hard(cloth(lambda u, v: sheet(.03 + u * .94, .12 + v * .42, out=.007), 8, 2, .009 * s), lace, "hips", weights=w)


def sode(f, mat="lacquer", lace="Team", trim="gold", size=1.0, rows=5):
    """Omuzdan sarkan dikdortgen lame kalkanlar."""
    s = f.s * size
    for side, x in (("L", 1), ("R", -1)):
        shoulder, elbow = f.bind["arm" + side], f.bind["fore" + side]
        down = unit(elbow - shoulder)
        out = unit(np.array([x * .80, 0, .52]) - down * (np.array([x * .80, 0, .52]) @ down))
        front = np.cross(down, out) * -x
        top = shoulder + out * .078 * s + np.array([0, 0, .030]) * s * f.m
        for i in range(rows):
            def sheet(u, v, i=i, lift=0.0):
                a = (u - .5) * 2
                return top + down * (.205 * (i + v * 1.12) / rows) * s + front * a * (.094 + .010 * i / rows) * s + out * (.016 - .040 * a * a + .012 * (1 - v) + lift + .012 * i / rows) * s
            f.hard(cloth(lambda u, v: sheet(u, v), 9, 3, .010 * s), mat, "arm" + side)
            f.hard(cloth(lambda u, v: sheet(.03 + u * .94, .12 + v * .42, lift=.007), 9, 2, .009 * s), lace, "arm" + side)
        f.hard(tube([top + front * a * .100 * s + out * (.022 - .040 * a * a) * s - down * .012 * s for a in np.linspace(-1, 1, 9)], .0125 * s, 6), trim, "arm" + side)


def kabuto(f, mat="lacquer", lace="Team", trim="gold", front="ay", size=1.0, menpo=None):
    """Samuray migferi: kaburgali tas, ense lameleri, geri kivrik yanaklar, alinda sus."""
    s = f.hs * 1.10
    c = f.c + np.array([0, .014, .034]) * f.hs
    at = lambda x, y, z: c + np.array([x, y, z]) * s
    f.hard(lathe([(.104, -.014), (.107, .014), (.103, .048), (.087, .083), (.058, .108), (.024, .121), (.001, .124)], at(0, .002, 0), sides=26, flat=1.13), mat, "head")
    for i in range(16):
        a = i * math.tau / 16
        f.hard(tube([at(math.cos(a) * r, .002 + math.sin(a) * r * 1.13, z) for r, z in ((.108, .010), (.104, .049), (.088, .085), (.059, .110), (.026, .123))], .0030 * s, 4), trim if i % 4 == 0 else mat, "head")
    f.hard(lathe([(.012, .0), (.018, .006), (.012, .014), (.001, .016)], at(0, .002, .118), sides=10), trim, "head")
    # Siperlik
    f.hard(cloth(lambda u, v: at(math.sin((u - .5) * 2.3) * (.104 + .012 * v), .002 - math.cos((u - .5) * 2.3) * (.118 + .044 * v), .004 - .012 * v), 15, 4, .010 * s), mat, "head")
    f.hard(tube([at(math.sin((u - .5) * 2.3) * .117, .002 - math.cos((u - .5) * 2.3) * .163, -.008) for u in np.linspace(0, 1, 13)], .0045 * s, 5), trim, "head")
    # Ense lameleri
    for i in range(4):
        def sheet(u, v, i=i, lift=0.0):
            a = math.pi * (u * 1.44 - .22)
            t = (i + v * 1.08) / 4
            return at(math.cos(a) * (.104 + .080 * t + lift), .006 + math.sin(a) * (.118 + .078 * t + lift), -.006 - .112 * t)
        f.hard(cloth(lambda u, v: sheet(u, v), 21, 3, .010 * s), mat, "head")
        f.hard(cloth(lambda u, v: sheet(.01 + u * .98, .12 + v * .42, lift=.006), 21, 2, .008 * s), lace, "head")
    for x in (1, -1):
        a = math.pi * (-.22 if x > 0 else 1.22)
        o = at(math.cos(a) * .106, .006 + math.sin(a) * .120, -.004)
        f.hard(cloth(lambda u, v, x=x, o=o: o + np.array([x * (.006 + .046 * u + .010 * v), -.012 * u + .050 * u * u, -.004 - .052 * v + .010 * u]) * s, 5, 4, .010 * s), mat, "head")
        f.hard(ball(o + np.array([x * .034, .010, -.024]) * s, np.array([.010, .006, .010]) * s, 8, 6), trim, "head")
    crest_ = lambda points, radii, m=trim: f.hard(tube([at(*p) for p in points], np.array(radii) * s, 6, flat=.45), m, "head")
    if front == "ay":
        # Genis hilal
        pts = [(math.sin(t) * .120 * size, -.150 + .010 * abs(t), .135 - math.cos(t) * .100 * size) for t in np.linspace(-1.45, 1.45, 17)]
        f.hard(tube([at(*p) for p in pts], [(.004 + .015 * math.cos(t * 1.05) ** 1) * s for t in np.linspace(-1.45, 1.45, 17)], 6, flat=.5), trim, "head")
    elif front == "boynuz":
        for x in (1, -1):
            crest_([(x * .014, -.150, .030), (x * .050 * size, -.156, .090 * size), (x * .100 * size, -.150, .165 * size), (x * .112 * size, -.140, .245 * size), (x * .092 * size, -.132, .300 * size)], [.012, .016, .018, .015, .002])
        f.hard(ball(at(0, -.156, .034), np.array([.022, .008, .022]) * s, 12, 8), trim, "head")
    elif front == "gunes":
        f.hard(lathe([(.001, -.006), (.036 * size, -.006), (.036 * size, .006), (.001, .006)], at(0, -.158, .090), (0, 1, 0), 20), trim, "head")
        for i in range(16):
            a = i * math.tau / 16
            crest_([(math.cos(a) * .040 * size, -.158, .090 + math.sin(a) * .040 * size), (math.cos(a) * .072 * size, -.158, .090 + math.sin(a) * .072 * size)], [.007, .001])
        f.hard(tube([at(0, -.150, .010), at(0, -.156, .060)], .007 * s, 6), trim, "head")
    elif front == "yaprak":
        f.hard(plate(np.array([(-.012, 0), (.012, 0), (.030, .052), (.018, .096), (0, .130), (-.018, .096), (-.030, .052)]) * s * size, .010 * s, .003 * s, None, at(0, -.154, .016)), trim, "head")
    if menpo:
        # Alt yuzu orten savas maskesi
        f.hard(cloth(lambda u, v: f.c + np.array([math.sin((u - .5) * 2.5) * (.074 - .020 * v), -math.cos((u - .5) * 2.5) * (.094 + .010 * math.sin(v * 3)) - .012 * math.exp(-((u - .5) * 9) ** 2) * (1 - v), -.022 - .078 * v]) * f.hs, 17, 6, .010 * f.hs), menpo, "head")
        for x in (1, -1):
            f.hard(tube([f.c + np.array(p) * f.hs for p in [(x * .010, -.112, -.036), (x * .034, -.110, -.040), (x * .056, -.094, -.052)]], np.array([.006, .007, .001]) * f.hs, 5), "wrap", "head")
            f.hard(tube([f.c + np.array(p) * f.hs for p in [(x * .016, -.108, -.058), (x * .017, -.114, -.049)]], np.array([.005, .001]) * f.hs, 5), "bone", "head")
        f.hard(tube([f.c + np.array(p) * f.hs for p in [(-.026, -.104, -.060), (0, -.111, -.063), (.026, -.104, -.060)]], .0045 * f.hs, 5), "pupil", "head")


def katana(f, side="R", length=.86, direction=UP, facing=(0, 1, 0), wide=.017, bend=.075, grip="wrap", trim="gold"):
    """Tek agizli, hafif kavisli kilic."""
    g, _ = fist(f, side, direction)
    s, d, bone = f.s, unit(direction), "hand" + side
    across = unit(np.array(facing, float) - d * (np.array(facing, float) @ d))
    n = np.cross(d, across)
    f.hard(tube([g - d * .135 * s, g, g + d * .080 * s], np.array([.0150, .0145, .0155]) * s, 8, flat=.8), grip, bone, True)
    for i in range(6):
        o = g + d * (-.115 + i * .036) * s
        f.hard(tube([o - n * .012 * s, o + d * .012 * s, o + n * .012 * s], .0045 * s, 4), "lacquer", bone, True)
    f.hard(lathe([(.001 * s, -.006 * s), (.034 * s, -.005 * s), (.036 * s, 0), (.034 * s, .005 * s), (.001 * s, .006 * s)], g + d * .088 * s, d, 16), trim, bone, True)
    o = g + d * .094 * s
    steps = 16
    line = lambda t: o + d * length * t * s - across * bend * t * t * s
    polys = []
    for i in range(steps):
        t0, t1 = i / steps, (i + 1) / steps
        def rib(t):
            w = wide * (1 - .18 * t) * (1 if t < .93 else max(.02, (1 - t) / .07)) * s
            p = line(t)
            return p - across * w, p + across * w, .0046 * s * (1 - .3 * t)
        (b0, e0, k0), (b1, e1, k1) = rib(t0), rib(t1)
        for sn in (1, -1):
            m0, m1 = b0 + (e0 - b0) * .35 + n * sn * k0, b1 + (e1 - b1) * .35 + n * sn * k1
            r0, r1 = b0 + n * sn * k0 * .8, b1 + n * sn * k1 * .8
            for q in ([r0, m0, m1, r1], [m0, e0, e1, m1]):
                polys.append(q if sn > 0 else q[::-1])
        polys.append([b0 - n * k0 * .8, b0 + n * k0 * .8, b1 + n * k1 * .8, b1 - n * k1 * .8])
    f.hard(facets(polys), "katana", bone, True)


def saya(f, side="L", length=.70, mat="lacquer", trim="gold", low=0.0):
    """Kemerde, agzi yukari bakan kin."""
    scabbard(f, side, length, mat, trim, curve=.035)


def nobori(f, height=.98, mat="Team", mark="gunes"):
    """Sirttaki dar, uzun savas flamasi."""
    s = f.s
    a = np.array([.02, .150, .20]) * s + [0, .015 * f.b, f.hz]
    b = a + np.array([0, .06, height]) * s
    f.hard(tube([a, b], .011 * s, 7), "bamboo", "cape")
    f.hard(tube([b, b + np.array([.21, .0, .0]) * s], .008 * s, 6), "bamboo", "cape")
    flag = lambda u, v: b + np.array([.012 + u * .19, .012 * math.sin(v * 7 + u * 3) + .02 * v, -.012 - .56 * v]) * s
    f.hard(cloth(flag, 7, 13, .006 * s), mat, "cape")
    centre = flag(.5, .30)
    for y in (-.010, .010):
        f.hard(lathe([(.001, -.002 * s), (.062 * s, -.002 * s), (.062 * s, .002 * s), (.001, .002 * s)], centre + np.array([0, y, 0]) * s, (0, 1, 0), 22), "wrap" if mark == "gunes" else "gold", "cape")
    f.hard(ball(b + np.array([0, 0, .012]) * s, .018 * s, 9, 7), "gold", "cape")


def hakama(f, mat="hakama", length=.62, flare=.13):
    skirt(f, mat, length, flare, 14, .020, .05)


def obi(f, mat="Team"):
    ring_strip(f, f.hz + .115 * f.s, f.hz + .035 * f.s, .016, .020, mat, "hips", thick=.016)
    f.hard(ball((0, -.118 * f.s * f.b ** .75, f.hz + .070 * f.s), np.array([.036, .020, .026]) * f.s, 10, 7), mat, "hips")


def topknot(f, mat="black"):
    s, c = f.hs, f.c
    o = c + np.array([0, .040, .118]) * s
    f.hard(ball(o, np.array([.020, .022, .018]) * s, 10, 7), mat, "head")
    f.hard(tube([o, o + np.array([0, -.004, .028]) * s, o + np.array([0, -.040, .034]) * s], np.array([.012, .013, .005]) * s, 7), mat, "head")
    f.hard(tube([o + np.array([math.cos(a) * .015, math.sin(a) * .015, .010]) * s for a in np.linspace(0, math.tau, 11)], .0040 * s, 5), "Team", "head")


def yumi_bow(f, size=1.0, mat="lacquer", wraps="wrap"):
    """Kabzasi asagida duran uzun Japon yayi."""
    g, _ = fist(f, "L", (0, -.05, 1))
    s, bone = f.s * size, "handL"
    ts = np.linspace(-.56, 1.0, 27)
    def shape(t):
        k = t / .56 if t < 0 else t
        curve_ = .24 * abs(k) ** 1.7 - .12 * max(0, abs(k) - .80) / .20
        return g + np.array([0, curve_ * (.72 if t < 0 else 1.0) - .012, 1.08 * t]) * s
    pts = [shape(t) for t in ts]
    f.hard(tube(pts, [(.0165 - .0085 * abs(t / (.56 if t < 0 else 1))) * s for t in ts], 7, flat=1.2), mat, bone, True)
    f.hard(tube([pts[0], pts[-1]], .0022 * s, 4), "string", bone, True)
    f.hard(tube([g - np.array([0, 0, .07]) * s, g + np.array([0, 0, .07]) * s], .0205 * s, 8), "Team", bone, True)
    for t in (-.40, -.22, .20, .38, .56, .74, .90):
        f.hard(tube([shape(t - .012), shape(t + .012)], .0165 * s, 7), wraps, bone, True)


def samurai_base(name, rank, **options):
    lace = "Team"
    f = soldier(name, **{"torso": "indigo", "upper": "kimono", "fore": "indigo", "thigh": "hakama", "shin": "indigo", "boot": "tabi", "b": 1.12 + .04 * rank, "m": 1.06 + .03 * rank, "s": 1.0 + .03 * rank, **options})
    face(f)
    return f


def samurai_unit(rank):
    name = CURRENT
    f = samurai_base(name, rank)
    mat, trim = ("lacquer", "bronze") if rank == 1 else ("lacquer", "gold") if rank == 2 else ("lacquer_red", "gold")
    hakama(f, "hakama" if rank < 3 else "lacquer", .56, .11)
    do_armor(f, mat, "Team", trim, .022)
    kusazuri(f, mat, "Team", 4, .28 + .02 * rank, 7)
    obi(f, "wrap" if rank == 3 else "Team")
    sode(f, mat, "Team", trim, 1.02 + .06 * rank)
    limb_guard(f, "fore", mat, trim, r=(.054, .042))
    limb_guard(f, "shin", mat, trim, r=(.060, .046))
    saya(f, "L", .74, "lacquer" if rank < 3 else "lacquer_red", trim)
    if rank < 3:
        kabuto(f, mat, "Team", trim, "yaprak" if rank == 1 else "boynuz", .9 if rank == 1 else .92, menpo=None if rank == 1 else "lacquer_red")
        katana(f, "R", .86 if rank == 1 else 1.12, wide=.017 if rank == 1 else .021, bend=.07 if rank == 1 else .10, trim=trim)
        two_hands(f, UP, -.10 if rank == 1 else -.12)
    else:
        kabuto(f, "lacquer_red", "Team", "gold", "ay", 1.15, menpo="lacquer")
        katana(f, "R", .92, trim="gold")
        katana(f, "L", .66, (0, -.70, .70), (0, .7, .7), trim="gold")
        nobori(f, .92)
    if rank == 2:
        cape(f, "Team", .62, .20, .22, trim=trim)
    return f


def daimyo(rank):
    name = CURRENT
    f = samurai_base(name, 2 + rank, b=1.20, m=1.14, s=1.05 + .04 * rank)
    mat, trim = ("lacquer", "gold") if rank == 1 else ("lacquer_gold", "gold")
    hakama(f, "kimono" if rank == 1 else "kimono_red", .62, .15)
    do_armor(f, mat, "Team", trim, .024)
    kusazuri(f, mat, "Team", 4, .30, 8, .080)
    obi(f, "gold")
    sode(f, mat, "Team", trim, 1.22)
    limb_guard(f, "fore", mat, trim, r=(.056, .044))
    limb_guard(f, "shin", mat, trim, r=(.062, .047))
    # Kolsuz savas cubbesi
    cape(f, "Team", .96 + .08 * rank, .24, .36, trim="gold")
    kabuto(f, mat, "Team", "gold", "ay" if rank == 1 else "gunes", 1.45 if rank == 1 else 1.5, menpo=None)
    saya(f, "L", .78, "lacquer_red", "gold")
    if rank == 1:
        katana(f, "R", .92, trim="gold")
        # Savas yelpazesi
        g, _ = fist(f, "L", (0, -.25, 1))
        s = f.s
        d = unit((0, -.25, 1))
        f.hard(tube([g - d * .10 * s, g + d * .10 * s], .013 * s, 7), "lacquer", "handL", True)
        fan = [(math.sin(a) * .115 * (1 + .12 * math.cos(2 * a)), .20 - math.cos(a) * .115) for a in np.linspace(0, math.tau, 25)[:-1]]
        f.hard(plate(np.array(fan) * s, .012 * s, .004 * s, None, g + np.array([0, -.02, .0]) * s), "lacquer", "handL", True)
        for y in (-.010, .010):
            f.hard(lathe([(.001, -.001 * s), (.052 * s, -.001 * s), (.052 * s, .001 * s), (.001, .001 * s)], g + np.array([0, -.02 + y, .20]) * s, (0, 1, 0), 20), "gold", "handL", True)
    else:
        katana(f, "R", 1.24, wide=.023, bend=.11, trim="gold", grip="gold")
        two_hands(f, UP, -.13)
        nobori(f, 1.02, "Team", "gold")
    return f


def yumi_unit(rank):
    name = CURRENT
    f = soldier(name, torso="kimono", upper="kimono" if rank < 3 else "Team", fore="kimono", thigh="hakama", shin="hakama", boot="tabi", b=1.0 + .03 * rank, m=.94 + .03 * rank, s=.98 + .02 * rank, **({"robed": "female"} if rank == 2 else {}))
    face(f)
    if rank > 1:
        hair(f)
    hakama(f, "Team" if rank == 1 else "hakama" if rank == 2 else "lacquer", .74, .16)
    obi(f, "wrap" if rank < 3 else "gold")
    # Gogus onlugu ve yaka
    for x in (1, -1):
        surface_line(f, [(x * .085, .52), (x * .050, .40), (-x * .020, .22)], .016, "Team" if rank < 3 else "gold", steps=5)
    if rank == 1:
        # Konik lake sapka
        s, c = f.hs, f.c
        o = c + np.array([0, .010, .060]) * s
        f.hard(lathe([(.196, -.030), (.200, -.022), (.120, .040), (.050, .080), (.001, .096)], o, sides=28), "lacquer", "head")
        f.hard(lathe([(.202, -.032), (.206, -.024), (.198, -.018)], o, sides=28), "bronze", "head")
        f.hard(lathe([(.001, -.002), (.030, -.002), (.030, .002), (.001, .002)], o + np.array([0, -.124, .036]) * s, (0, -.55, .82), 16), "gold", "head")
        hair(f)
    else:
        mat, trim = ("lacquer", "bronze") if rank == 2 else ("lacquer", "gold")
        do_armor(f, mat, "Team", trim, .012)
        sode(f, mat, "Team", trim, .98 + .06 * rank)
        kusazuri(f, mat, "Team", 3, .20, 7)
        if rank == 3:
            circlet(f, "gold", "gem")
            cape(f, "Team", .92, .20, .32, trim="gold")
    limb_guard(f, "fore", "leather_dark" if rank < 3 else "lacquer", "bronze" if rank < 3 else "gold", r=(.048, .036))
    quiver(f, "lacquer", "Team")
    saya(f, "L", .54, "lacquer", "bronze")
    yumi_bow(f, .92 + .05 * rank, ("bamboo", "lacquer", "lacquer_red")[rank - 1], ("wrap", "wrap", "gold")[rank - 1])
    arrow_hand(f, head="steel" if rank < 3 else "crystal")
    return f


def mounted_yari(rank):
    name = CURRENT
    f = rider(name, s=.92 + .02 * rank, b=1.08 + .04 * rank, m=1.02 + .03 * rank, torso="indigo", upper="kimono", fore="indigo", thigh="hakama", shin="indigo", boot="tabi", pose=LANCER, robed=True)
    face(f, tris=2400)
    coat, mane = (("horse", "black"), ("horse_black", "black"), ("horse_black", "black"))[rank - 1]
    horse(f, coat, mane, armor=False)
    mat, trim = (("lacquer", "bronze"), ("lacquer", "gold"), ("lacquer_red", "gold"))[rank - 1]
    do_armor(f, mat, "Team", trim, .020)
    kusazuri(f, mat, "Team", 3, .20, 6, .070)
    sode(f, mat, "Team", trim, .98 + .06 * rank, 4)
    kabuto(f, mat, "Team", trim, ("yaprak", "ay", "boynuz")[rank - 1], (.9, .95, 1.05)[rank - 1], menpo=(None, None, "lacquer")[rank - 1])
    limb_guard(f, "fore", mat, trim, r=(.050, .040))
    limb_guard(f, "shin", mat, trim, r=(.056, .044))
    # Atin yular suslemesi ve gogus puskulleri
    z = f.bind["mbody"][2]
    for i in range(7):
        a = (i / 6 - .5) * 2.2
        o = np.array([math.sin(a) * .20, -.42 - math.cos(a) * .13, z + .02 - .05 * math.cos(a)])
        f.hard(tube([o, o + [0, -.012, -.06], o + [0, -.010, -.13]], [.014, .020, .012], 6), "Team", "mbody")
    if rank > 1:
        # At zirhi: lameli gogusluk ve alinlik
        for i in range(3 + rank):
            f.hard(cloth(lambda u, v, i=i: np.array([math.sin((u - .5) * 2.5) * (.235 + .008 * i), -.36 - math.cos((u - .5) * 2.5) * (.215 + .008 * i), z + .14 - .062 * (i + v * 1.1)]), 13, 3, .012), mat, "mbody")
            f.hard(cloth(lambda u, v, i=i: np.array([math.sin((u - .5) * 2.4) * (.243 + .008 * i), -.36 - math.cos((u - .5) * 2.4) * (.223 + .008 * i), z + .134 - .062 * (i + v * .45)]), 13, 2, .010), "Team", "mbody")
        f.hard(plate(np.array([(-.03, -.12), (.03, -.12), (.050, .05), (.028, .10), (-.028, .10), (-.050, .05)]), .02, .006, euler(x=-46), (0, -.945, z + .50)), mat, "mhead")
    # Uzun duz mizrak
    g, _ = fist(f, "R", (0, -1, .16))
    d = unit((.02, -1, .16))
    long = 1.52 + .06 * rank
    f.hard(tube([g - d * .62, g + d * long], [.0185, .0155], 9), "lacquer" if rank < 3 else "lacquer_red", "handR", True)
    for t in (.30, .52, .74, 1.0):
        f.hard(tube([g + d * long * t, g + d * (long * t + .03)], .021, 8), "gold" if rank > 1 else "bronze", "handR", True)
    f.hard(blade([(0, .012), (.05, .020), (.24, .016), (.31, .0005)], .008, g + d * long, d), "katana", "handR", True)
    if rank > 1:
        side_ = unit(np.cross(d, (0, 0, 1)))
        for x in (1, -1):
            f.hard(blade([(0, .010), (.08, .009), (.11, .0004)], .006, g + d * (long + .05), side_ * x + d * .35, d), "katana", "handR", True)
    f.hard(tube([g + d * (long - .05), g + d * (long - .05) + np.array([0, .02, -.10])], [.022, .012], 6), "Team", "handR", True)
    nobori(f, (.74, .86, .98)[rank - 1], "Team", "gunes" if rank < 3 else "gold")
    fist(f, "L")
    return f


def shuriken(f, centre, normal, r, mat, bone, posed=False, points=4):
    n = unit(np.array(normal, float))
    a = unit(np.cross(n, (0, 0, 1) if abs(n[2]) < .9 else (1, 0, 0)))
    b = np.cross(n, a)
    ring = []
    for i in range(points * 2):
        t = i * math.pi / points
        k = r if i % 2 == 0 else r * .34
        ring.append((math.cos(t) * k, math.sin(t) * k))
    polys = []
    for i in range(len(ring)):
        p, q = ring[i], ring[(i + 1) % len(ring)]
        for sn in (1, -1):
            tri = [centre + n * sn * r * .10, centre + a * p[0] + b * p[1], centre + a * q[0] + b * q[1]]
            polys.append(tri if sn > 0 else tri[::-1])
    f.hard(facets(polys), mat, bone, posed)


def ninja_unit(rank):
    name = CURRENT
    female = rank == 2
    f = man(name, s=.96 + .02 * rank, b=.96 + .02 * rank, m=.94 + .03 * rank, torso="ninjacloth", thigh="ninjacloth", shin="ninjacloth", boot="ninjacloth", skin="skin_pale", hands="ninjacloth", stoop=8, robed="female" if female else True,
            pose={"armR": (-.52, -.10, -.80), "foreR": (.14, -.72, .62), "armL": (.46, -.20, -.80), "foreL": (-.30, -.90, .22)})
    collar(f, "ninjacloth")
    face(f)
    s, c = f.hs, f.c
    if female:
        hair(f)
        f.hard(cloth(lambda u, v: c + np.array([math.sin((u - .5) * 6.2) * (.090 + .004 * v), .016 - math.cos((u - .5) * 6.2) * .108, .062 - .030 * v]) * s, 25, 2, .008 * s), "Team", "head")
        f.hard(plate(np.array([(-.036, -.013), (.036, -.013), (.036, .013), (-.036, .013)]) * s, .008 * s, .003 * s, None, c + np.array([0, -.100, .046]) * s), "steel", "head")
    else:
        hood(f, "ninjacloth", 0, cowl=True)
        if rank == 3:
            for x in (1, -1):
                f.hard(tube([c + np.array(p) * s for p in [(x * .040, -.096, .076), (x * .060, -.112, .110), (x * .056, -.116, .150)]], np.array([.012, .010, .001]) * s, 7), "lacquer_red", "head")
    # Yuzu orten pece
    f.hard(cloth(lambda u, v: c + np.array([math.sin((u - .5) * 3.0) * (.082 - .010 * v), -math.cos((u - .5) * 3.0) * (.104 + .006 * math.sin(v * 3)) - .010 * math.exp(-((u - .5) * 8) ** 2) * (1 - v), -.018 - .084 * v]) * s, 17, 6, .009 * s), "ninjacloth" if rank < 3 else "lacquer_red", "head")
    # Uzun atki
    neck = f.bind["head"] + np.array([0, 0, -.03]) * f.s
    f.hard(tube([neck + np.array([math.cos(a) * .078, .004 + math.sin(a) * .082, .008 * math.sin(a * 2)]) * f.s for a in np.linspace(0, math.tau, 17)], .024 * f.s, 7, flat=.8), "Team", "chest")
    for x, long in ((.035, .74), (-.045, .56)):
        f.hard(cloth(lambda u, v, x=x, long=long: neck + np.array([x + (u - .5) * (.070 + .03 * v) + .05 * math.sin(v * 5 + x * 30) * v, .10 + .34 * v * long + .02 * math.sin(v * 9), -.03 - long * v * .62 + .03 * math.sin(v * 7)]) * f.s, 5, 11, .006 * f.s), "Team", "cape")
    skirt(f, "ninjacloth", .22, .045, 7)
    ring_strip(f, f.hz + .11 * f.s, f.hz + .045 * f.s, .012, .016, "Team", "hips", thick=.014)
    baldric(f, "leather_dark", buckle="darksteel")
    bundle(f, count=2)
    limb_guard(f, "fore", "darksteel" if rank > 1 else "leather_dark", "darksteel", r=(.046, .036))
    limb_guard(f, "shin", "leather_dark", None, r=(.050, .038), knee=False)
    if rank > 1:
        do = "lacquer"
        cuirass(f, do, "darksteel", .010, ridge=False)
        for i in range(3):
            z = f.hz + (.215 - i * .056) * f.s
            lamellar(f, z, z - .054 * f.s, .016, .019, do, "Team", "chest")
    if rank == 3:
        sode(f, "lacquer", "Team", "darksteel", .92, 4)
    # Sirtta capraz kisa kilic (ve ustada ikinci kin)
    for x in ((1,) if rank < 3 else (1, -1)):
        a = np.array([x * .15, .135, .56]) * f.s + [0, 0, f.hz]
        b = np.array([-x * .13, .155, .10]) * f.s + [0, 0, f.hz]
        d = unit(b - a)
        f.hard(tube([a, b], .021 * f.s, 8, flat=.6), "lacquer", "chest")
        f.hard(tube([a - d * .035 * f.s, a - d * .20 * f.s], .0145 * f.s, 7), "wrap", "chest")
        f.hard(lathe([(.001, -.005 * f.s), (.030 * f.s, -.005 * f.s), (.030 * f.s, .005 * f.s), (.001, .005 * f.s)], a - d * .02 * f.s, d, 4), "darksteel", "chest")
    # Sag elde kisa duz kilic, sol elde yildizlar
    katana(f, "R", .56 + .04 * rank, (0, -.86, .50), (0, .5, .86), .015, .018, "wrap", "darksteel")
    g, _ = fist(f, "L", (1, 0, 0))
    for i in range(1 if rank == 1 else 3):
        shuriken(f, g + np.array([.010 * i, -.045 - .012 * i, .040 + .026 * i]) * f.s, (.2 + .1 * i, -1, .3), .058 * f.s, "steel", "handL", True, 4 if rank < 3 else 6)
        f.hard(ball(g + np.array([.010 * i, -.045 - .012 * i, .040 + .026 * i]) * f.s, .010 * f.s, 7, 5), "greenfire", "handL", True)
    return f


# ------------------------------------------------------------------ kitsune

def kitsune(rank):
    """Tilki ruhu: seviyesi arttikca kuyrugu cogalir."""
    name = CURRENT
    coat, dark, belly, flame = (("foxfur", "foxfur2", "foxwhite", "foxfire"), ("foxfur", "foxfur2", "foxwhite", "foxfire"), ("foxwhite", "foxsilver", "foxwhite", "foxfire2"))[rank - 1]
    f = Fig(name, .60 + .10 * (rank - 1))
    f.s, f.b, f.hz = 1.0, 1.0, .60
    for bone, at, parent in (("root", (0, 0, 0), None), ("mbody", (0, 0, .60), "root"), ("hips", (0, .05, .66), "mbody"), ("chest", (0, -.2, .68), "hips"), ("head", (0, -.58, .92), "chest"), ("elite", (0, 0, .7), "chest")):
        f.bone(bone, at, parent)
    z = .60
    g = f.soft(voxel=.0165, tris=4200, blend=.045, bump=(.009, 30))
    g.ell((0, -.22, z + .02), (.118, .20, .155), coat, "mbody")
    g.ell((0, .10, z + .01), (.098, .28, .125), coat, "mbody")
    g.ell((0, .30, z + .02), (.105, .13, .135), coat, "mbody")
    g.ell((0, -.30, z - .05), (.082, .14, .110), belly, "mbody")
    f.bone("mneck", (0, -.36, z + .10), "mbody")
    f.bone("mhead", (0, -.52, z + .30), "mneck")
    g.cap((0, -.34, z + .08), (0, -.52, z + .30), .125, .080, coat, "mneck")
    g.cap((0, -.42, z + .06), (0, -.57, z + .25), .085, .050, belly, "mneck", k=.03)
    g.ell((0, -.57, z + .335), (.086, .090, .076), coat, "mhead")
    g.cap((0, -.63, z + .318), (0, -.80, z + .278), .046, .017, coat, "mhead", k=.022)
    g.cap((0, -.61, z + .285), (0, -.785, z + .262), .034, .013, belly, "mhead", k=.012)
    g.ell((.055, -.585, z + .300), (.034, .050, .034), belly, "mhead", k=.014, both=True)
    f.hard(ball((0, -.822, z + .280), (.013, .012, .011), 8, 6), "pupil", "mhead")
    for x in (1, -1):
        f.hard(tube([(x * .050, -.535, z + .385), (x * .074, -.525, z + .455), (x * .082, -.530, z + .545)], [.040, .032, .001], 9, flat=.45), coat, "mhead")
        f.hard(tube([(x * .051, -.552, z + .395), (x * .073, -.543, z + .455), (x * .080, -.545, z + .515)], [.024, .018, .001], 7, flat=.4), dark if rank < 3 else "spiderred", "mhead")
        f.hard(ball((x * .044, -.640, z + .345), (.017, .012, .010), 9, 7), flame, "mhead")
        f.hard(tube([(x * .030, -.655, z + .350), (x * .050, -.640, z + .360), (x * .072, -.612, z + .372)], [.004, .005, .001], 5), "spiderred", "mhead")
        # Yanak isareti
        f.hard(tube([(x * .068, -.60, z + .308), (x * .082, -.565, z + .300)], [.005, .001], 5), "spiderred", "mhead")
    # Alindaki alev damgasi
    f.hard(tube([(0, -.640, z + .395), (0, -.628, z + .415), (0, -.606, z + .428)], [.010, .008, .001], 6, flat=.5), "spiderred", "mhead")
    four_legs(f, z - .02, .070, (-.24, .27), z - .02, (coat, dark if rank < 3 else "foxsilver"), (.056, .029, .022), claws=True)
    # Gogus postu
    rnd, strands = random.Random(5), []
    for i in range(70):
        a = rnd.uniform(-1.1, 1.1)
        t = rnd.random()
        o = np.array([math.sin(a) * (.085 + .03 * (1 - t)), -.36 - .10 * t - math.cos(a) * .045, z + .02 + .22 * t])
        strands.append(tube([o, o + [math.sin(a) * .02, -.028, -.03], o + [math.sin(a) * .03, -.030, -.10]], [.017, .014, .001], 4))
    f.hard(merge(*strands), belly, "mbody")
    # Kuyruklar yelpaze gibi acilir
    count = (1, 5, 9)[rank - 1]
    f.bone("tail", (0, .40, z + .06), "mbody")
    f.bone("tail2", (0, .60, z + .30), "tail")
    for k in range(count):
        a = 0 if count == 1 else (k / (count - 1) - .5) * (1.9 if count == 5 else 2.7)
        up = 1.0 - .24 * abs(a)
        # Dipte ince, ortada dolgun, ucta kivrilan kuyruk
        def way(t, a=a, up=up):
            swing = .055 * math.sin(t * 5.2 + k)
            return np.array([math.sin(a) * (.05 * t + .50 * t * t) + swing * (.4 + .6 * abs(math.cos(a))) * t, .39 + .30 * math.sin(t * 2.5) * (1 - .25 * abs(a)) + .10 * t * t, z + .06 + .04 * t + (.78 * t ** 1.25 - .06 * math.sin(t * 6.2)) * up])
        n = 17
        ts = [i / (n - 1) for i in range(n)]
        pts = [way(t) for t in ts]
        fat = (.088, .074, .068)[rank - 1]
        r = [(.020 + fat * math.sin(math.pi * (.04 + .93 * t ** .82)) ** .8) * (1 if i < n - 1 else .15) for i, t in enumerate(ts)]
        bone_ = "tail" if k % 2 else "tail2"
        cut_ = 11
        f.hard(tube(pts[:cut_ + 1], r[:cut_ + 1], 11), coat, bone_)
        f.hard(tube(pts[cut_:], np.array(r[cut_:]) * 1.02, 11), belly if rank < 3 else flame, bone_)
        # Tuyler: kuyrugun cevresinden uca dogru tarali tutamlar
        for i in range(46 if count == 1 else 22):
            t = rnd.uniform(.12, .93)
            o, o2 = way(t), way(min(1, t + .11))
            q = rnd.uniform(0, math.tau)
            wide_ = .020 + fat * math.sin(math.pi * (.04 + .93 * t ** .82)) ** .8
            d = unit(o2 - o)
            u_ = unit(np.cross(d, (1, 0, .2)))
            side_ = u_ * math.cos(q) + np.cross(d, u_) * math.sin(q)
            f.hard(tube([o + side_ * wide_ * .80, (o + o2) / 2 + side_ * wide_ * 1.08, o2 + side_ * wide_ * 1.16], [.020, .015, .001], 4), (belly if rank < 3 else flame) if t > .64 else coat, bone_)
    # Kutsal ip, puskuller ve cinlar
    loop = [np.array([math.cos(a) * .118, -.40 - .02 * math.sin(a), z + .115 + math.sin(a) * .115]) for a in np.linspace(0, math.tau, 25)]
    f.hard(tube(loop, .019, 7), "Team", "mneck")
    f.hard(tube(loop[::2], .0205, 5), "wrap", "mneck") if rank == 3 else None
    for x in (-.05, .05):
        o = np.array([x, -.445, z + .0])
        f.hard(ball(o, .019, 9, 7), "gold", "mneck")
        f.hard(tube([o, o + [0, -.004, -.09]], [.008, .015], 6), "Team", "mneck")
    # Tilki atesi
    for i in range((1, 2, 4)[rank - 1]):
        a = (.9, 2.3, -.6, 3.6)[i]
        o = np.array([math.cos(a) * .34, .10 + math.sin(a) * .22, z + .50 + .08 * i])
        f.hard(ball(o, .034, 10, 8), flame, "elite")
        f.hard(tube([o, o + [0, .008, .05], o + [.012, .012, .105]], [.030, .020, .001], 7), flame, "elite")
    f.c, f.hs = np.array([0, -.58, z + .34]), 1.2
    return f


# ------------------------------------------------------------------ orumcek kadin

def spider_woman(rank):
    name = CURRENT
    body, mark = (("spider", "spiderred"), ("spider", "spiderred"), ("wrap", "eyeruby"))[rank - 1]
    limb = ("spider2", "spider2", "foxsilver")[rank - 1]
    f = man(name, legs=False, saddle=.80 + .02 * rank, s=.94 + .03 * rank, b=.88, m=.80, scale=.74 + .03 * rank, torso="Team", upper="Team", fore="skin_pale", thigh=body, skin="skin_pale", robed="female", tris=2800,
            pose={"armR": (-.46, -.22, -.72), "foreR": (.10, -.72, .66), "armL": (.52, -.18, -.76), "foreL": (.02, -.86, .46)})
    z = f.bind["mbody"][2]
    face(f, tris=2600)
    hair(f)
    collar(f, "kimono")
    s, c = f.hs, f.c
    # Alindaki kucuk gozler
    for i, (x, h) in enumerate(((.018, .072), (.036, .062), (.028, .084))):
        for k in (1, -1):
            f.hard(ball(c + np.array([k * x, -.098 + .10 * abs(x), h]) * s, .0062 * s, 7, 5), "eyeruby", "head")
    # Sac igneleri
    for x in (1, -1):
        a = c + np.array([x * .05, .06, .10]) * s
        f.hard(tube([a, a + np.array([x * .13, .02, .055]) * s], .0045 * s, 5), "gold", "head")
        f.hard(ball(a + np.array([x * .13, .02, .055]) * s, .013 * s, 8, 6), "spiderred" if rank < 3 else "gem", "head")
    if rank == 3:
        crown(f, "gold", 9, .085)
    # Kimono: capraz yaka, genis kollar, kalin kusak
    for x in (1, -1):
        surface_line(f, [(x * .075, .53), (x * .045, .42), (-x * .015, .24)], .017, "kimono", steps=5)
    sleeves(f, "Team", .115 + .015 * rank, "gold" if rank > 1 else "kimono", .16)
    ring_strip(f, f.hz + .205 * f.s, f.hz + .075 * f.s, .014, .018, "kimono_red" if rank < 3 else "gold", "chest", thick=.018)
    f.hard(tube([(math.cos(a) * .128 * f.s, math.sin(a) * .112 * f.s, f.hz + .140 * f.s) for a in np.linspace(0, math.tau, 25)], .011 * f.s, 6), "gold", "chest")
    f.hard(ball((0, .125 * f.s, f.hz + .150 * f.s), np.array([.080, .045, .060]) * f.s, 12, 8), "kimono_red" if rank < 3 else "gold", "chest")
    skirt(f, "Team", .22, .13, 10, .016, trim="gold" if rank > 1 else "kimono")
    # Orumcek govdesi
    g = f.soft(voxel=.0205, tris=4200, blend=.045, bump=(.005, 26))
    g.ell((0, -.02, z + .06), (.190, .215, .130), body, "mbody")
    g.ell((0, .20, z + .07), (.085, .085, .075), body, "mbody")
    g.ell((0, .58, z + .20), (.330, .410, .310), body, "mbody")
    g.ell((0, .40, z + .11), (.180, .200, .170), body, "mbody")
    f.bone("tail", (0, .28, z + .10), "mbody")
    for i in range(3):
        f.hard(tube([(x * .02, .90 + .03 * i, z + .10 - .02 * i) for x in (-1, 1)], .016, 6), limb, "mbody")
    # Sirttaki kizil kum saati
    def top(u, v):
        x_, y_ = (u - .5) * 2 * (.034 + .120 * abs(v - .5) * 2), .30 + .56 * v
        return np.array([x_, y_, z + .20 + .316 * math.sqrt(max(.02, 1 - ((y_ - .58) / .416) ** 2 - (x_ / .336) ** 2))])
    f.hard(cloth(top, 7, 13, .012), mark, "mbody")
    rnd, strands = random.Random(8), []
    for i in range(120):
        a, b = rnd.uniform(0, math.tau), rnd.uniform(-.15, 1.2)
        d = np.array([math.cos(a) * math.cos(b), math.sin(a) * math.cos(b), math.sin(b)])
        o = np.array([0, .58, z + .20]) + d * np.array([.325, .405, .305])
        strands.append(tube([o, o + d * .045 + [0, .02, 0]], [.0075, .0005], 4))
    f.hard(merge(*strands), limb, "mbody")
    many_legs(f, z + .05, limb, 4, .80, .30, .046, .17, 1.05)
    for x in (1, -1):
        for i in range(4):
            y = (i / 3 - .5) * 1.05
            o = np.array([x * (.17 + .80 * .45), y * .62 + y * .35, z + .35])
            f.hard(ball(o, .056, 9, 7), body if rank < 3 else "gold", "m" + ("FL" if x > 0 else "FR") if (i + (x > 0)) % 2 == 0 else "m" + ("BL" if x > 0 else "BR"))
    # Elde isildayan ag yumagi
    for side in (("L",) if rank == 1 else ("L", "R")):
        h, _ = fist(f, side, (1, 0, 0))
        o = h + np.array([0, -.05, .12]) * f.s
        f.hard(ball(o, .052 * f.s, 12, 9), "web", "hand" + side, True)
        for i in range(7):
            q = i * math.tau / 7
            w = np.array([math.cos(q), .4 * math.sin(q * 2), math.sin(q)])
            f.hard(tube([o, o + w * .10 * f.s, o + w * (.15 + .03 * (i % 3)) * f.s - np.array([0, 0, .03]) * f.s], [.007 * f.s, .004 * f.s, .0006], 4), "web", "hand" + side, True)
    if rank == 1:
        fist(f, "R", (0, -.5, .8))
    if rank > 1:
        medallion(f, "gold", "gem", .40, .030)
    f.c, f.hs = c, s
    return f


# ------------------------------------------------------------------ koy

def curved_roof(f, size, at, mat="slate", ridge="lacquer_red"):
    """Kosesi yukari kivrilan genis catili ev ortusu."""
    x, y, h = size
    o = np.array(at, float)
    for side in (1, -1):
        def sheet(u, v, side=side):
            a = (u - .5) * 2
            lift = .10 * h * abs(a) ** 3 * v + .16 * h * v ** 3
            return o + np.array([a * x * (.62 + .38 * v), side * y * v, h * (1 - v) ** 1.35 + lift])
        f.hard(cloth(sheet, 13, 9, .022), mat, "root")
        for i in range(12):
            u = (i + .5) / 12
            f.hard(tube([sheet(u, v) + [0, 0, .014] for v in np.linspace(.02, 1, 7)], .0085, 4), mat, "root")
        f.hard(tube([sheet(u, 1) for u in np.linspace(0, 1, 13)], .014, 5), ridge, "root")
    f.hard(tube([o + np.array([a * x * .66, 0, h + .012 + .05 * h * abs(a) ** 2]) for a in np.linspace(-1, 1, 9)], .026, 7), ridge, "root")


def village_japan():
    f = new_prop()
    # Buyuk ev: tas ayak, ahsap govde, iki katli kivrik cati
    block(f, (.66, .46, .07), (0, 0, 0), "ashlar", 0, .012)
    block(f, (.56, .36, .24), (0, 0, .07), "plaster", 0, .006)
    for x in np.linspace(-.27, .27, 5):
        for y in (-.185, .185):
            block(f, (.030, .030, .26), (x, y, .07), "beam", 0, .004)
    for z_ in (.10, .29):
        for y in (-.188, .188):
            block(f, (.58, .022, .022), (0, y, z_), "beam", 0, .003)
    for x in (-.135, .0, .135):
        block(f, (.100, .012, .150), (x, -.190, .10), "window", 0, .002)
        for k in (-.025, .025):
            block(f, (.006, .016, .150), (x + k, -.193, .10), "beam", 0, .001)
    curved_roof(f, (.48, .40, .17), (0, 0, .315))
    block(f, (.30, .20, .13), (0, 0, .42), "plaster", 0, .005)
    for x in (-.14, 0, .14):
        for y in (-.105, .105):
            block(f, (.022, .022, .14), (x, y, .42), "beam", 0, .003)
    curved_roof(f, (.30, .27, .14), (0, 0, .555))
    # Kucuk ev
    block(f, (.30, .26, .17), (.56, .20, 0), "plaster", 0, .005)
    for x in (.42, .70):
        for y in (.075, .325):
            block(f, (.026, .026, .18), (x, y, 0), "beam", 0, .003)
    f2 = np.array([.56, .20, .175])
    curved_roof(f, (.26, .24, .13), f2)
    # Torii kapisi
    for x in (-.17, .17):
        f.hard(tube([(x * 1.06 - .50, -.40, 0), (x - .50, -.40, .40)], [.024, .020], 9), "lacquer_red", "root")
        f.hard(lathe([(.034, 0), (.034, .03), (.026, .04)], (x * 1.06 - .50, -.40, 0), sides=10), "lacquer", "root")
    f.hard(tube([(-.50 + a * .27, -.40, .405 + .035 * abs(a) ** 2.2) for a in np.linspace(-1, 1, 11)], .024, 6), "lacquer_red", "root")
    f.hard(tube([(-.50 + a * .29, -.40, .432 + .040 * abs(a) ** 2.2) for a in np.linspace(-1, 1, 11)], .015, 5), "lacquer", "root")
    f.hard(tube([(-.70, -.40, .32), (-.30, -.40, .32)], .015, 6), "lacquer_red", "root")
    # Tas fener
    block(f, (.09, .09, .04), (.30, -.36, 0), "ashlar", 0, .006)
    f.hard(tube([(.30, -.36, .04), (.30, -.36, .17)], .018, 7), "ashlar2", "root")
    block(f, (.075, .075, .055), (.30, -.36, .17), "window", 0, .004)
    f.hard(lathe([(.068, 0), (.040, .030), (.001, .050)], (.30, -.36, .225), sides=6), "ashlar", "root")
    # Kiraz agaci
    rnd = random.Random(12)
    trunk = np.array([-.55, .26, 0])
    tips = []
    f.hard(tube([trunk, trunk + [.02, -.02, .14], trunk + [-.03, .0, .27]], [.040, .030, .022], 8), "bark", "root")
    for i in range(6):
        a = i * math.tau / 6 + .3
        tip = trunk + np.array([math.cos(a) * .17, math.sin(a) * .15, .36 + .07 * (i % 3)])
        f.hard(tube([trunk + [-.03, 0, .25], (trunk + [-.03, 0, .25] + tip) / 2 + [0, 0, .03], tip], [.016, .011, .005], 6), "bark", "root")
        tips.append(tip)
    tips.append(trunk + np.array([-.03, 0, .50]))
    solid = f.export()
    points, outward = [], []
    for tip in tips:
        for _ in range(120):
            d = unit(np.array([rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1)]))
            points.append(tip + d * np.array([.135, .130, .095]) * rnd.uniform(.55, 1))
            outward.append(d)
    bloom = leaves(points, outward, .036, ("#e9a3b8", "#f4c6d2", "#d9829d", "#f8dfe4"), np.random.default_rng(12), 1.0)
    return plus(solid, bloom)


UNITS_5 = {
    "daimyo": lambda: daimyo(1), "shogun": lambda: daimyo(2),
    "samurai": lambda: samurai_unit(1), "hatamoto": lambda: samurai_unit(2), "kensei": lambda: samurai_unit(3),
    "yumi": lambda: yumi_unit(1), "yumimaster": lambda: yumi_unit(2), "windarcher": lambda: yumi_unit(3),
    "yaririder": lambda: mounted_yari(1), "kibarider": lambda: mounted_yari(2), "redrider": lambda: mounted_yari(3),
    "ninja": lambda: ninja_unit(1), "shinobi": lambda: ninja_unit(2), "shadowninja": lambda: ninja_unit(3),
    "kitsune": lambda: kitsune(1), "kitsune5": lambda: kitsune(2), "kitsune9": lambda: kitsune(3),
    "jorogumo": lambda: spider_woman(1), "webweaver": lambda: spider_woman(2), "silkqueen": lambda: spider_woman(3),
}
PROPS2.update({"village_japan": solid_prop(village_japan)})
