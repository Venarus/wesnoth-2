# Butun birimler, binekler, canavarlar ve doga. Son satirdaki build_pack hepsini oyuna yazar.

SPLIT = {"FL": (1, -1), "FR": (-1, -1), "BL": (1, 1), "BR": (-1, 1)}


def infantry(name, helm=None, plate=True, **options):
    f = man(name, **options)
    return f


# ------------------------------------------------------------------ insanlar

def lieutenant():
    f = man("lieutenant", torso="mail", fore="mail", thigh="darkmail", shin="leather_dark", hands="leather")
    face(f)
    hair(f, "hair", .15, 40)
    beard(f, "hair", .05, 26)
    crown(f)
    cuirass(f)
    gorget(f)
    skirt(f, "mail", .28, .04, trim="gold")
    panel(f, .06, -.44, (.10, .12), emblem=None)
    band(f, f.hz + .075)
    pauldrons(f, size=1.1)
    limb_guard(f, "fore", r=(.050, .038))
    limb_guard(f, "shin")
    cape(f)
    sword(f, length=.86)
    shield(f, "kite", 1.0, emblem=CROSS)
    elite(f)
    return f


def spearman():
    f = man("spearman", torso="mail", fore="gambeson")
    face(f)
    hair(f, "hair", .09, 20)
    helmet(f, "norman")
    skirt(f, "mail", .26, .035)
    panel(f, emblem=CROSS)
    band(f, f.hz + .07)
    pauldrons(f, layers=2)
    limb_guard(f, "shin")
    spear(f)
    shield(f, "round")
    elite(f)
    return f


def bowman():
    f = man("bowman", torso="greencloth", upper="linen", fore="leather", thigh="brown", m=.96)
    face(f)
    hair(f, "hair", .06, 14)
    hood(f, "greencloth")
    skirt(f, "greencloth", .24, .05, 8)
    panel(f, .06, -.34, (.08, .09))
    band(f, f.hz + .07)
    bundle(f)
    quiver(f)
    limb_guard(f, "fore", "leather_dark", "bronze", r=(.048, .036))
    bow(f, size=.72)
    fist(f, "R")
    elite(f)
    return f


def mage():
    f = man("mage", b=.94, m=.86, torso="Team", thigh="Team", shin="brown")
    face(f)
    hair(f, "white", .20, 40)
    beard(f, "white", .26)
    s, c = f.hs, f.c + np.array([0, .02, .055]) * f.hs
    brim = lambda u, v: c + np.array([math.cos(u * math.tau) * (.09 + .15 * v), math.sin(u * math.tau) * (.10 + .15 * v), .012 + .018 * math.sin(u * 12) * v - .03 * v]) * s
    f.hard(cloth(brim, 31, 4, .010 * s), "Team", "head")
    f.hard(tube([c + np.array(q) * s for q in ((0, 0, 0), (0, .005, .09), (.01, .03, .19), (.03, .08, .27), (.05, .15, .30))], np.array([.098, .078, .052, .026, .003]) * s, 14), "Team", "head")
    f.hard(tube([c + np.array([0, 0, .008]) * s, c + np.array([0, 0, .034]) * s], .102 * s, 16), "gold", "head")
    skirt(f, "Team", .86, .17, 11, .022, .10, trim="gold")
    band(f, f.hz + .09, "leather")
    bundle(f)
    cape(f, "darkcloth", 1.12, trim=None)
    staff(f)
    fist(f, "L")
    elite(f)
    return f


def heavy():
    f = man("heavy", s=1.03, b=1.22, m=1.18, torso="mail", thigh="darkmail", shin="darkmail", hands="darksteel")
    face(f, tris=700)
    helmet(f, "great")
    cuirass(f, "steel", grow=.026)
    gorget(f)
    skirt(f, "steel", .22, .06, 6, .006, trim="gold")
    panel(f, .04, -.36, (.09, .10))
    band(f, f.hz + .075, "leather_dark", .055)
    pauldrons(f, size=1.32)
    limb_guard(f, "fore", r=(.056, .044))
    limb_guard(f, "shin", r=(.064, .048))
    mace(f, length=.58)
    shield(f, "tower", .92, emblem=CROSS)
    elite(f)
    return f


# ------------------------------------------------------------------ binekler

def four_legs(f, z, xs, ys, top, mats, r=(.085, .046, .032), hoof="hoof", claws=False, hock=True):
    g = f.soft(voxel=.018, tris=2200, blend=.03, bump=(.003, 20))
    for key, (sx, sy) in SPLIT.items():
        front = sy < 0
        a = np.array([sx * xs, ys[0] if front else ys[1], z])
        b = a + np.array([sx * .01, .02 if front else -.07, -top * .47])
        c = a + np.array([sx * .01, .0 if front else (.09 if hock else .02), -top * .90])
        f.bone("m" + key, a, "mbody")
        f.bone("m" + key + "2", b, "m" + key)
        thick = 1.0 if front else 1.28
        g.cap(a + [0, 0, .05], b, r[0] * thick, r[1], mats[0], "m" + key)
        g.cap(b, c, r[1], r[2], mats[1], "m" + key + "2")
        g.ell(b, np.array([1.12, 1.15, 1.2]) * r[1], mats[1], "m" + key + "2")
        end = np.array([c[0], c[1] - .02, z - top])
        if claws:
            g.ell(end + [0, -.02, .03], (r[2] * 1.5, r[2] * 2.3, .034), mats[1], "m" + key + "2")
            for i in (-1, 0, 1):
                o = end + np.array([i * r[2] * .9, -.02 - r[2] * 1.7, .028])
                f.hard(tube([o, o + [0, -.03, .004], o + [0, -.055, -.024]], [.012, .010, .001], 6), "hoof", "m" + key + "2")
        else:
            f.hard(lathe([(r[2] * 1.5, 0), (r[2] * 1.25, .05), (r[2] * 1.02, .062)], end, sides=12, flat=1.15), hoof, "m" + key + "2")
            g.cap(c, end + [0, 0, .05], r[2], r[2] * 1.12, mats[1], "m" + key + "2")
    return g


def horse(f, coat="horse", mane="black", cloth_mat="Team", armor=False):
    z = f.bind["mbody"][2]
    g = f.soft(voxel=.021, tris=3000, blend=.06, bump=(.003, 14))
    g.ell((0, .0, z), (.20, .44, .225), coat, "mbody")
    g.ell((0, -.36, z + .02), (.185, .19, .235), coat, "mbody")
    g.ell((0, .37, z + .045), (.205, .22, .22), coat, "mbody")
    f.bone("mneck", (0, -.44, z + .10), "mbody")
    f.bone("mhead", (0, -.76, z + .56), "mneck")
    g.cap((0, -.42, z + .06), (0, -.74, z + .52), .155, .088, coat, "mneck")
    g.ell((0, -.80, z + .56), (.072, .10, .085), coat, "mhead")
    g.cap((0, -.84, z + .55), (0, -1.03, z + .335), .070, .046, coat, "mhead", k=.03)
    g.ell((.035, -.85, z + .49), (.035, .06, .06), coat, "mhead", both=True)
    g.ell((0, -1.045, z + .315), (.045, .042, .042), "leather_dark" if coat != "horse_white" else coat, "mhead")
    g.ell((.055, -.865, z + .565), (.022, .024, .018), coat, "mhead", k=.012, both=True)
    for x in (1, -1):
        f.hard(ball((x * .066, -.868, z + .555), .0165, 9, 7), "pupil", "mhead")
        f.hard(tube([(x * .042, -.765, z + .62), (x * .052, -.77, z + .67), (x * .048, -.775, z + .73)], [.022, .024, .002], 7, flat=.55), coat, "mhead")
        f.hard(ball((x * .024, -1.078, z + .325), .009, 6, 5), "pupil", "mhead")
    four_legs(f, z - .05, .115, (-.36, .36), z - .05, (coat, coat))
    rnd, strands = random.Random(5), []
    for i in range(34):
        t = i / 33
        o = np.array([0, -.38 - .40 * t, z + .20 + .43 * t])
        side = rnd.choice((-1, 1))
        l = rnd.uniform(.13, .22)
        strands.append(tube([o, o + [side * .05, .03, .015], o + [side * .10, .05, -l * .5], o + [side * .105, .06, -l]], [.018, .018, .013, .002], 5, flat=.6))
    f.hard(merge(*strands), mane, "mneck")
    f.bone("tail", (0, .57, z + .13), "mbody")
    strands = []
    for i in range(18):
        x, l = rnd.uniform(-.035, .035), rnd.uniform(.45, .68)
        strands.append(tube([(x * .4, .55, z + .13), (x, .66, z + .06), (x * 1.6, .70, z - l * .5), (x * 1.2, .69 + rnd.uniform(-.04, .04), z - l)], [.018, .022, .018, .002], 5, flat=.7))
    f.hard(merge(*strands), mane, "tail")
    tack(f, z, (.225, .24), cloth_mat, .34 if not armor else .52)
    rein = [(.05, -.99, z + .36), (.10, -.80, z + .42), (.13, -.45, z + .36), (.05, -.20, z + .32)]
    for x in (1, -1):
        f.hard(tube([(x * a, b, c) for a, b, c in rein], .0075, 5), "leather_dark", "mneck")
    f.hard(tube([(math.cos(a) * .058, -.955 + math.sin(a) * .02, z + .42 + math.sin(a) * .055) for a in np.linspace(0, math.tau, 13)], .0085, 5), "leather_dark", "mhead")
    if armor:
        f.hard(plate(np.array([(-.03, -.12), (.03, -.12), (.052, .05), (.03, .10), (-.03, .10), (-.052, .05)]), .02, .006, euler(x=-46), (0, -.945, z + .50)), "steel", "mhead")
        f.hard(lathe([(.215, -.02), (.205, .06), (.15, .13), (.05, .17), (.001, .175)], (0, -.42, z + .03), (0, -.95, .15), 18, 1.15), "steel", "mbody")


def tack(f, z, r, mat, drop):
    def side(u, v):
        a = (u - .5) * math.pi * (1 + drop)
        fall = max(0, abs(a) - 1.35)
        y = -.30 + .62 * v
        return np.array([math.sin(min(max(a, -1.45), 1.45)) * r[0] * 1.03, y, z + math.cos(min(max(a, -1.45), 1.45)) * r[1] - fall * .23 + math.sin(v * 14) * .008 * fall])
    f.hard(cloth(side, 19, 9, .012), mat, "mbody")
    edge = [side(u, v) for u, v in [(0, t) for t in np.linspace(0, 1, 8)] + [(t, 1) for t in np.linspace(0, 1, 15)] + [(1, t) for t in np.linspace(1, 0, 8)] + [(t, 0) for t in np.linspace(1, 0, 15)]]
    f.hard(tube(edge, .011, 5), "gold", "mbody")
    g = f.soft(voxel=.018, tris=700, blend=.03)
    g.ell((0, .02, z + r[1] + .015), (.14, .20, .045), "leather", "mbody")
    g.ell((0, .20, z + r[1] + .07), (.12, .05, .08), "leather", "mbody")
    g.ell((0, -.15, z + r[1] + .06), (.05, .04, .07), "leather", "mbody")


def rider(name, saddle=1.22, **options):
    return man(name, saddle=saddle, **{"s": .92, "scale": .70, "tris": 2800, **options})


def cavalry():
    f = rider("cavalry", torso="mail", fore="mail", thigh="leather_dark")
    face(f, tris=1600)
    helmet(f, "cheek", plume="Team")
    horse(f)
    cuirass(f)
    pauldrons(f, layers=2)
    limb_guard(f, "shin")
    skirt(f, "mail", .16, .05, 7)
    sword(f, length=.84)
    shield(f, "round", .86)
    elite(f)
    return f


def horseman():
    f = rider("horseman", torso="mail", fore="mail", thigh="darkmail", hands="darksteel", pose={"foreR": (.05, -.98, -.10)})
    face(f, tris=600)
    helmet(f, "great", plume="Team")
    horse(f, "horse_black", "black", armor=True)
    cuirass(f, grow=.024)
    gorget(f)
    pauldrons(f, size=1.15)
    limb_guard(f, "shin")
    limb_guard(f, "fore", r=(.050, .038))
    skirt(f, "steel", .14, .05, 7)
    g, _ = fist(f, "R", (0, -1, .16))
    d = unit((.02, -1, .16))
    f.hard(tube([g - d * .55, g - d * .1, g + d * .12, g + d * 1.55], [.020, .026, .030, .012], 10), "wood", "handR", True)
    f.hard(lathe([(.020, .0), (.075, .02), (.055, .10), (.026, .16)], g + d * .04, d, 14), "steel", "handR", True)
    f.hard(blade([(0, .014), (.05, .024), (.17, .0005)], .010, g + d * 1.53, d), "steel", "handR", True)
    f.hard(cloth(lambda u, v: g + d * (1.40 - .20 * v * (1 - u * .5)) + np.array([.01 * math.sin(u * 5), .02 * u, -.02 - .24 * u]), 7, 4, .005), "Team", "handR", True)
    shield(f, "kite", .74, emblem=CROSS)
    elite(f)
    return f


def fish_tail(f, mat, mats2, fin="Team"):
    s, z = f.s, f.hz
    f.bone("tail", (0, .03, z - .12 * s), "hips")
    f.bone("tail2", (0, .34 * s, z - .50 * s), "tail")
    g = f.soft(voxel=.017, tris=1700, blend=.05, bump=(.002, 30))
    pts = [np.array(p) * s + [0, 0, z] for p in ((0, .0, .02), (0, .02, -.26), (0, .20, -.50), (0, .46, -.56), (0, .66, -.42))]
    rr = [.155, .145, .110, .068, .034]
    for i, bone in enumerate(("hips", "tail", "tail2", "tail2")):
        g.cap(pts[i], pts[i + 1], rr[i] * s, rr[i + 1] * s, mat, bone)
    end = pts[-1]
    for x in (1, -1):
        def fin_shape(u, v, x=x):
            a = -.5 + u * 1.15
            return end + np.array([x * math.sin(max(a, 0) + .12) * v * .36, .02 + v * .10, math.cos(a) * v * .30]) * s * (1 - .25 * abs(u - .55))
        f.hard(cloth(fin_shape, 7, 5, .008), fin, "tail2")
    return pts


def merman():
    f = man("merman", b=1.06, m=1.12, torso="merskin", skin="merskin", legs=False, thigh="merskin")
    face(f, "elf", eyes="eyegold")
    fish_tail(f, "merskin", None)
    s, c = f.hs, f.c
    f.hard(cloth(lambda u, v: c + np.array([.012 * math.sin(v * 9) * u, .03 + .11 * math.sin(v * 2.9 - .5) + u * .10 * math.sin(v * 2.9 - .5), .05 + .10 * math.cos(v * 2.9 - .5) + u * .12 * math.cos(v * 2.9 - .5)]) * s, 5, 12, .008), "Team", "head")
    band(f, f.hz + .06, "gold", .06, buckle="gem")
    pauldrons(f, "bronze", "gold", .95, 2)
    limb_guard(f, "fore", "bronze", "gold", r=(.052, .038))
    spear(f, reach=.95, tail=.6, mat="gold", prongs=3, team=False)
    shield(f, "leaf", .82, rim="gold")
    elite(f)
    return f


# ------------------------------------------------------------------ orklar

def orc(name, s=1.02, b=1.24, m=1.28, torso="orcskin", eyes="eyered", hs=1.10, **options):
    f = man(name, s=s, b=b, m=m, torso=torso, skin="orcskin", **{"thigh": "leather_dark", "shin": "leather", **options})
    face(f, "orc", eyes=eyes, hs=hs, stern=1)
    return f


def tuft(f, mat="black", high=.12):
    s, c, rnd, strands = f.hs, f.c, random.Random(8), []
    for i in range(22):
        a, l = rnd.uniform(0, math.tau), rnd.uniform(.7, 1.2) * high * 2
        o = c + np.array([math.cos(a) * .022, .045 + math.sin(a) * .022, .110]) * s
        strands.append(tube([o, o + np.array([math.cos(a) * .02, .03, high * .7]) * s, o + np.array([math.cos(a) * .05, .10, high * .5]) * s, o + np.array([math.cos(a) * .06, .15, high * .5 - l]) * s], np.array([.014, .013, .010, .002]) * s, 5))
    f.hard(merge(*strands), mat, "head")
    f.hard(tube([c + np.array([0, .045, .10]) * s, c + np.array([0, .055, .145]) * s], .032 * s, 9), "gold", "head")


def fur(f, mat="wolf", z=.47, r=.045, count=70):
    """Omuzda post."""
    rnd, s, strands = random.Random(6), f.s, []
    ring = around(f, f.hz + z * s, .0, 40)
    for i in range(count):
        p = ring[rnd.randrange(40)] + np.array([0, 0, rnd.uniform(-.03, .05)]) * s
        d = unit(np.array([p[0], p[1], .02]))
        l = rnd.uniform(.08, .16) * s
        strands.append(tube([p - d * .01, p + d * r * s, p + d * r * 1.2 * s - [0, 0, l]], np.array([.020, .020, .002]) * s, 5, flat=.6))
    f.hard(merge(*strands), mat, "chest")


def ruler():
    f = orc("ruler", s=1.07, b=1.32, m=1.34, torso="darkmail", upper="orcskin")
    helmet(f, "horned", "darksteel", "bronze")
    cuirass(f, "darksteel", "bronze", .024)
    skirt(f, "leather", .30, .07, 8, trim="bronze")
    panel(f, .06, -.46, (.10, .12), emblem=None)
    band(f, f.hz + .075, "leather_dark", .075)
    cape(f, "Team", 1.05, ragged=True)
    fur(f)
    pauldrons(f, "darksteel", "bronze", 1.28, 3, spikes=3)
    limb_guard(f, "fore", "darksteel", "bronze", r=(.060, .046))
    limb_guard(f, "shin", "darksteel", "bronze", r=(.062, .046))
    cleaver(f, length=.92, heavy=1.35)
    shield(f, "round", .98, rim="rust")
    elite(f)
    return f


def grunt():
    f = orc("grunt")
    tuft(f)
    skirt(f, "leather", .24, .05, 7, .012)
    panel(f, .06, -.38, (.09, .10), trim=None)
    band(f, f.hz + .07, "leather_dark", .07, buckle="rust")
    pauldrons(f, "rust", "darksteel", 1.12, 2, spikes=3)
    limb_guard(f, "fore", "leather_dark", "rust", r=(.056, .044))
    limb_guard(f, "shin", "leather_dark", "rust", r=(.060, .046))
    cleaver(f, heavy=1.25)
    fist(f, "L")
    elite(f, "darksteel")
    return f


def orcarcher():
    f = orc("orcarcher", s=.99, b=1.10, m=1.12, torso="leather", upper="orcskin", fore="orcskin")
    tuft(f, "black", .09)
    f.hard(tube([f.c + np.array([math.cos(a) * .083, .02 + math.sin(a) * .10, .050]) * f.hs for a in np.linspace(0, math.tau, 25)], .015 * f.hs, 6, flat=.5), "Team", "head")
    skirt(f, "leather", .24, .05, 7)
    panel(f, .06, -.34, (.08, .09), trim=None)
    band(f, f.hz + .07, "leather_dark")
    quiver(f, "leather_dark")
    pauldrons(f, "leather_dark", "rust", .95, 2)
    bow(f, size=.70, mat="wood_dark")
    fist(f, "R")
    elite(f, "darksteel")
    return f


def assassin():
    f = man("assassin", s=.95, b=.95, m=.92, torso="darkcloth", thigh="darkcloth", shin="darkcloth", skin="goblinskin", stoop=10)
    face(f, "orc", eyes="eyered", hs=1.02, stern=1)
    hood(f, "darkcloth", 1)
    s, c = f.hs, f.c
    f.hard(cloth(lambda u, v: c + np.array([math.sin((u - .5) * 3.0) * (.084 + .01 * v), -math.cos((u - .5) * 3.0) * (.108 + .006 * v), -.030 - .085 * v]) * s, 13, 5, .010 * s), "Team", "head")
    skirt(f, "darkcloth", .28, .06, 9)
    panel(f, .06, -.40, (.08, .09), trim=None)
    band(f, f.hz + .07, "leather")
    bundle(f, count=3)
    cape(f, "darkcloth", .9, ragged=True, trim=None)
    limb_guard(f, "fore", "leather_dark", "darksteel", r=(.046, .036))
    dagger(f, "R", .36)
    dagger(f, "L", .36)
    elite(f, "darksteel")
    return f


def troll():
    f = man("troll", s=1.16, b=1.42, m=1.55, leg=.84, arm=1.16, torso="trollskin", skin="trollskin", thigh="trollskin", shin="trollskin", boot="trollskin", belly=.5, stoop=20, bump=(.016, 13), tris=4600)
    face(f, "troll", eyes="eyegold", hs=1.16, stern=1)
    hair(f, "black", .16, 26, bald=True)
    g = f.soft(voxel=.022, tris=900, blend=.02, bump=(.02, 16))
    for i in range(5):
        g.ell((0, .15 + .02 * math.sin(i), f.hz + (.52 - i * .10)), (.07, .06, .055), "basalt", "chest")
    for x in (1, -1):
        g.ell(f.bind["arm" + ("L" if x > 0 else "R")] + [x * .02, .02, .08], (.10, .10, .06), "basalt", "armL" if x > 0 else "armR")
    skirt(f, "rag", .28, .0, 9, .015)
    panel(f, .05, -.38, (.13, .14), trim=None)
    band(f, f.hz + .06, "leather_dark", .08, buckle="bone")
    fist(f, "L")
    fist(f, "R")
    for side in "LR":
        r, t = f.pose()["hand" + side]
        for i in range(4):
            o = t + np.array([(i - 1.5) * .034, -.10, .0])
            f.hard(tube([o, o + [0, -.05, .01], o + [0, -.10, -.03]], [.016, .012, .001], 6), "bone", "hand" + side, True)
    elite(f, "bone")
    return f


def wolf_body(f, coat="wolf", under="wolf2"):
    z = f.bind["mbody"][2]
    g = f.soft(voxel=.020, tris=3200, blend=.05, bump=(.012, 26))
    g.ell((0, -.24, z + .02), (.165, .24, .20), coat, "mbody")
    g.ell((0, .14, z), (.135, .32, .155), coat, "mbody")
    g.ell((0, -.30, z - .08), (.11, .16, .12), under, "mbody")
    f.bone("mneck", (0, -.42, z + .08), "mbody")
    f.bone("mhead", (0, -.62, z + .20), "mneck")
    g.cap((0, -.38, z + .08), (0, -.62, z + .20), .17, .115, coat, "mneck")
    g.ell((0, -.68, z + .22), (.10, .11, .095), coat, "mhead")
    g.cap((0, -.74, z + .20), (0, -.93, z + .155), .062, .040, coat, "mhead", k=.025)
    g.cap((0, -.72, z + .15), (0, -.89, z + .105), .045, .026, under, "mhead", k=.012)
    for x in (1, -1):
        f.hard(tube([(x * .06, -.65, z + .29), (x * .078, -.64, z + .36), (x * .075, -.65, z + .43)], [.036, .030, .001], 7, flat=.5), coat, "mhead")
        f.hard(ball((x * .055, -.765, z + .245), .0135, 8, 6), "eyered", "mhead")
        for i in range(3):
            f.hard(tube([(x * .032, -.90 + i * .035, z + .135), (x * .033, -.905 + i * .035, z + .095)], [.008, .0006], 5), "bone", "mhead")
    f.hard(ball((0, -.965, z + .165), (.022, .018, .017), 8, 6), "pupil", "mhead")
    four_legs(f, z - .03, .10, (-.26, .32), z - .03, (coat, coat), (.075, .040, .030), claws=True)
    f.bone("tail", (0, .44, z + .06), "mbody")
    g.cap((0, .42, z + .06), (0, .62, z + .02), .045, .062, coat, "tail")
    g.cap((0, .62, z + .02), (0, .84, z - .10), .062, .012, under, "tail")
    rnd, strands = random.Random(9), []
    for i in range(90):
        y = rnd.uniform(-.60, .30)
        a = rnd.uniform(-1.1, 1.1)
        top = z + (.21 if y < -.05 else .16)
        o = np.array([math.sin(a) * .13, y, top * 1.0 - (1 - math.cos(a)) * .13])
        strands.append(tube([o, o + [math.sin(a) * .03, .05, .035], o + [math.sin(a) * .05, .13, -.005]], [.020, .016, .001], 4))
    f.hard(merge(*strands), coat, "mbody")


def wolfrider():
    f = rider("wolfrider", .92, s=.80, b=1.05, m=1.0, torso="leather", upper="goblinskin", skin="goblinskin", scale=.76)
    face(f, "orc", eyes="eyered", hs=1.12, tris=1600, stern=1)
    helmet(f, "cone", "rust", "darksteel")
    wolf_body(f)
    tack(f, .70, (.17, .20), "Team", .1)
    skirt(f, "leather", .16, .05, 7)
    pauldrons(f, "rust", "darksteel", .95, 2, spikes=2)
    spear(f, reach=.8, tail=.5, mat="darksteel")
    fist(f, "L")
    elite(f, "darksteel")
    return f


# ------------------------------------------------------------------ elfler

def elf(name, **options):
    f = man(name, **{"s": 1.0, "b": .92, "m": .88, "torso": "leafcloth", "upper": "linen", "fore": "leather", "thigh": "greencloth", "skin": "elfskin", **options})
    face(f, "elf")
    return f


def elffighter():
    f = elf("elffighter")
    hair(f, "blond", .30, 52)
    cuirass(f, "bronze", "gold", .014)
    skirt(f, "leafcloth", .34, .06, 10)
    panel(f, .06, -.46, (.08, .10), emblem=None)
    band(f, f.hz + .075)
    pauldrons(f, "bronze", "gold", .92, 3)
    limb_guard(f, "shin", "bronze", "gold")
    sword(f, length=.86, width=.021)
    shield(f, "leaf", .95, rim="gold")
    elite(f)
    return f


def elfarcher():
    f = elf("elfarcher")
    hair(f, "hair", .22, 34)
    hood(f, "leafcloth")
    skirt(f, "leafcloth", .30, .06, 9)
    panel(f, .06, -.40, (.07, .08))
    band(f, f.hz + .075)
    quiver(f)
    cape(f, "greencloth", .95, trim=None)
    limb_guard(f, "fore", "leather_dark", "gold", r=(.046, .034))
    bow(f, size=.86)
    fist(f, "R")
    elite(f)
    return f


def elfshaman():
    f = elf("elfshaman", upper="leafcloth", fore="leafcloth", thigh="leafcloth", m=.8)
    hair(f, "blond", .42, 60)
    skirt(f, "leafcloth", .86, .16, 12, .022, .10, trim="gold")
    panel(f, .36, -.70, (.07, .10), emblem=None)
    band(f, f.hz + .09, "gold", .03, buckle="gem")
    s, c = f.hs, f.c
    for i in range(14):
        a = i * math.tau / 14
        o = c + np.array([math.cos(a) * .090, .025 + math.sin(a) * .105, .052]) * s
        f.hard(tube([o, o + np.array([math.cos(a) * .022, math.sin(a) * .022, .035]) * s], [.014 * s, .001], 5, flat=.4), "leaf2" if i % 2 else "leaf", "head")
    staff(f, orb="greenfire", claw="wood")
    magic_hand(f)
    elite(f, "leaf2")
    return f


def elfcaptain():
    f = elf("elfcaptain", s=1.03, m=.95, torso="mail", upper="mail", fore="mail")
    hair(f, "white", .34, 56)
    crown(f, "gold", 7, .075)
    cuirass(f, "bronze", "gold", .016)
    skirt(f, "leafcloth", .44, .08, 10, trim="gold")
    panel(f, .06, -.52, (.09, .11), emblem=None)
    band(f, f.hz + .075)
    cape(f, "Team", 1.12)
    pauldrons(f, "bronze", "gold", 1.05, 3)
    limb_guard(f, "shin", "bronze", "gold")
    limb_guard(f, "fore", "bronze", "gold", r=(.048, .036))
    sword(f, length=.94, width=.022)
    bow(f, size=.60, mat="wood_dark")
    elite(f)
    return f


def elfscout():
    f = rider("elfscout", b=.92, m=.88, torso="leafcloth", upper="linen", fore="leather", thigh="greencloth", skin="elfskin")
    face(f, "elf", tris=1600)
    hair(f, "blond", .30, 40)
    horse(f, "horse_white", "grey")
    cuirass(f, "bronze", "gold", .012)
    skirt(f, "leafcloth", .16, .05, 8)
    pauldrons(f, "bronze", "gold", .88, 2)
    cape(f, "Team", .7)
    quiver(f)
    sword(f, length=.80, width=.020)
    bow(f, size=.52)
    elite(f)
    return f


def wose():
    f = man("wose", s=1.24, b=1.10, m=1.22, leg=.88, arm=1.2, torso="bark", skin="bark", thigh="bark", shin="bark", boot="bark", bump=(.034, 15), tris=5200)
    face(f, "troll", eyes="eyegreen", hs=1.18, stern=1, skin="bark")
    rnd = random.Random(12)
    for x in (1, -1):
        bone = "arm" + ("L" if x > 0 else "R")
        at = f.bind[bone]
        for i in range(4):
            d = unit([x * rnd.uniform(.2, .9), rnd.uniform(-.4, .7), rnd.uniform(.6, 1.1)])
            e = at + d * rnd.uniform(.26, .46)
            f.hard(tube([at + d * .02, at + d * .15 + [0, .02, .01], e], [.042, .026, .008], 7), "bark", "chest")
            g = f.soft(voxel=.026, tris=520, blend=.05, bump=(.055, 13))
            for _ in range(3):
                g.ell(e + np.array([rnd.uniform(-.08, .08) for _ in range(3)]), np.array([.12, .12, .09]) * rnd.uniform(.8, 1.15), rnd.choice(("leaf", "leaf2")), "chest")
    g = f.soft(voxel=.026, tris=1100, blend=.05, bump=(.06, 13))
    for i in range(9):
        a = i * math.tau / 9
        g.ell(f.c + np.array([math.cos(a) * .13, .05 + math.sin(a) * .13, .17 + .05 * (i % 3)]), (.13, .13, .10), rnd.choice(("leaf", "leaf2")), "head")
    f.hard(merge(*[tube([f.c + np.array([x, -.09, -.09]), f.c + np.array([x * 1.4, -.13, -.2 - abs(x) * .6]), f.c + np.array([x * 1.2, -.11, -.34])], [.022, .016, .002], 5) for x in (-.05, -.03, -.01, .012, .035, .055)]), "leaf", "head")
    for side, x in (("L", 1), ("R", -1)):
        foot = f.bind["foot" + side]
        for i in range(6):
            a = i * math.tau / 6
            d = np.array([math.cos(a), math.sin(a), 0])
            f.hard(tube([foot + [0, 0, .06], foot + d * .12 - [0, 0, .06], foot + d * .23 - [0, 0, foot[2] - .01]], [.05, .032, .006], 6), "bark", "foot" + side)
    panel(f, .30, -.30, (.09, .10), trim="gold")
    for side in "LR":
        fist(f, side, mat="bark")
        t = f.pose()["hand" + side][1]
        for i in range(4):
            o = t + np.array([(i - 1.5) * .04, -.08, .01])
            f.hard(tube([o, o + [0, -.09, .02], o + [0, -.17, -.05]], [.020, .013, .002], 6), "bark", "hand" + side, True)
    elite(f, "leaf2")
    return f


# ------------------------------------------------------------------ olumsuzler

def skull(f, hs=1.0, eyes="eyeblue", mat="bone"):
    s = f.s * hs
    c = f.bind["head"] + np.array([0, -.012, .115]) * s
    f.c, f.hs = c, s
    p, r = (lambda x, y, z: c + np.array([x, y, z]) * s), (lambda *a: np.array(a) * s)
    g = f.soft(voxel=.0078 * s, tris=1900, blend=.014 * s, bump=(.0025, 40))
    g.ell(p(0, .024, .036), r(.073, .092, .076), mat, "head")
    g.ell(p(0, -.050, -.012), r(.052, .040, .042), mat, "head")
    g.cap(p(.030, -.080, .022), p(.056, -.052, .010), .010 * s, .010 * s, mat, "head", both=True)
    g.cap(p(.050, -.056, -.022), p(.068, .0, -.012), .0085 * s, .008 * s, mat, "head", both=True)
    g.cap(p(.052, .004, -.048), p(.016, -.070, -.090), .012 * s, .015 * s, mat, "head", both=True, k=.006 * s)
    g.cap(p(.018, -.078, -.044), p(0, -.086, -.044), .012 * s, .012 * s, mat, "head", both=True)
    g.ell(p(.030, -.092, .0), r(.020, .030, .018), mat, "head", cut=True, k=.006 * s, both=True)
    g.ell(p(0, -.098, -.024), r(.010, .022, .014), mat, "head", cut=True, k=.004 * s)
    g.tint(p(.030, -.075, .0), r(.026, .03, .024), "#120d08", .95, both=True)
    g.tint(p(0, -.088, -.024), r(.012, .02, .017), "#120d08", .95)
    for i in range(7):
        x = (i - 3) * .0095
        y = -.093 + abs(i - 3) ** 2 * .0016
        f.hard(tube([p(x, y, -.050), p(x, y - .002, -.066)], [.0048 * s, .0036 * s], 5), "bone", "head")
        f.hard(tube([p(x, y + .003, -.084), p(x, y, -.069)], [.0048 * s, .0036 * s], 5), "bone", "head")
    for x in (1, -1):
        f.hard(ball(p(x * .030, -.070, .0), .0095 * s, 8, 6), eyes, "head")


def strip_to_bones(f, mat="bone"):
    """Kumaslar oturduktan sonra eti kaldirir, yerine kemik koyar."""
    f.softs.pop(0)
    s, z = f.s, lambda k: f.hz + k * f.s
    g = f.soft(voxel=.0125 * s, tris=2600, blend=.012 * s, bump=(.002, 40))
    spine = [(0, .045, .02), (0, .035, .14), (0, .055, .26), (0, .065, .38), (0, .045, .50), (0, .02, .62)]
    for i, (a, b) in enumerate(zip(spine, spine[1:])):
        for t in (0, .33, .66):
            q = np.array(a) + (np.array(b) - np.array(a)) * t
            g.ell(q * s + [0, 0, f.hz], np.array([.026, .024, .018]) * s, mat, "chest" if i else "hips")
    for i in range(7):
        zc, w = z(.45 - i * .045), (.105, .125, .138, .142, .138, .126, .105)[i] * s
        for x in (1, -1):
            pts = [np.array([x * w * math.sin(a), .055 * s - (.16 if i < 5 else .12) * s * (1 - math.cos(a)) / 2, zc - .03 * s * a / math.pi]) for a in np.radians([8, 45, 80, 115, 150, 172 if i < 5 else 140])]
            f.hard(tube(pts, .0085 * s, 6), mat, "chest")
    g.cap((0, -.098 * s, z(.45)), (0, -.105 * s, z(.27)), .017 * s, .013 * s, mat, "chest")
    g.cap((.02 * s, -.085 * s, z(.475)), (.165 * s * f.b, .01 * s, z(.495)), .010 * s, .012 * s, mat, "chest", both=True)
    g.ell((.085 * s * f.b, .075 * s, z(.40)), np.array([.045, .012, .065]) * s, mat, "chest", both=True)
    g.ell((.055 * s, .03 * s, z(.03)), np.array([.062, .045, .055]) * s, mat, "hips", both=True)
    g.ell((.045 * s, -.01 * s, z(-.035)), np.array([.03, .035, .03]) * s, mat, "hips", both=True)
    for a, b, bone, ra in (("arm", "fore", "arm", .017), ("fore", "hand", "fore", .013), ("leg", "shin", "leg", .022), ("shin", "foot", "shin", .018)):
        for side in "LR":
            p, q = f.bind[a + side], f.bind[b + side]
            g.cap(p, q, ra * s, ra * s * .85, mat, bone + side)
            g.ell(p, np.ones(3) * ra * 1.75 * s, mat, bone + side)
            g.ell(q, np.ones(3) * ra * 1.5 * s, mat, bone + side)
    for side in "LR":
        q = f.bind["foot" + side]
        g.cap(q, q + np.array([0, -.10, -.06]) * s, .022 * s, .016 * s, mat, "foot" + side)
        for i in (-1, 0, 1):
            f.hard(tube([q + np.array([i * .012, -.09, -.06]) * s, q + np.array([i * .022, -.16, -.078]) * s], [.011 * s, .006 * s], 5), mat, "foot" + side)


def undead(name, **options):
    f = man(name, **{"b": .95, "m": .9, "torso": "bone", "skin": "bone", "thigh": "bone", "shin": "bone", "boot": "bone", **options})
    skull(f)
    return f


def skeleton():
    f = undead("skeleton")
    helmet(f, "norman", "rust", "bronze")
    skirt(f, "rag", .28, .04, 9, .016)
    panel(f, .06, -.36, (.08, .09), trim=None)
    band(f, f.hz + .06, "leather_dark")
    pauldrons(f, "rust", "bronze", 1.0, 2)
    limb_guard(f, "shin", "rust", "bronze")
    elite(f, "darksteel")
    strip_to_bones(f)
    axe(f, length=.60, mat="rust")
    shield(f, "round", .92, rim="rust")
    return f


def skelarcher():
    f = undead("skelarcher")
    skirt(f, "rag", .28, .04, 9, .016)
    panel(f, .06, -.36, (.08, .09), trim=None)
    band(f, f.hz + .06, "leather_dark")
    quiver(f, "leather_dark")
    hood(f, "rag")
    elite(f, "darksteel")
    strip_to_bones(f)
    bow(f, size=.74, mat="bone_old")
    fist(f, "R")
    return f


def ghoul():
    f = man("ghoul", s=.98, b=1.08, m=1.05, leg=.90, arm=1.14, torso="ghoulskin", skin="ghoulskin", thigh="rag", shin="ghoulskin", boot="ghoulskin", stoop=26, bump=(.010, 22))
    face(f, "orc", eyes="eyegreen", hs=1.06, stern=1)
    hair(f, "black", .14, 16, bald=True)
    skirt(f, "rag", .24, .04, 8, .018)
    panel(f, .06, -.32, (.09, .10), trim=None)
    for i in range(6):
        o = np.array([0, float(f.surface_y(0, f.hz + (.48 - i * .075), False)), f.hz + .48 - i * .075])
        f.hard(tube([o - [0, .02, 0], o + [0, .05, .02], o + [0, .09, .06]], [.020, .013, .001], 6), "bone_old", "chest")
    for side in "LR":
        fist(f, side)
        t = f.pose()["hand" + side][1]
        for i in range(4):
            o = t + np.array([(i - 1.5) * .024, -.07, .01])
            f.hard(tube([o, o + [0, -.08, .02], o + [0, -.17, -.05]], [.010, .008, .0008], 6), "bone", "hand" + side, True)
    elite(f, "bone")
    return f


def corpse():
    f = man("corpse", torso="rag", upper="deadskin", fore="deadskin", thigh="brown", skin="deadskin", stoop=12, m=.92, bump=(.007, 22), pose={"armR": (-.25, -.75, -.62), "foreR": (.05, -1, .05), "armL": (.25, -.62, -.74), "foreL": (-.05, -1, -.12)})
    face(f, eyes="eyered", stern=1, scar=True)
    hair(f, "black", .08, 18)
    skirt(f, "rag", .22, .04, 9, .018)
    panel(f, .40, -.10, (.09, .08), trim=None)
    band(f, f.hz + .06, "leather_dark")
    fist(f, "L")
    fist(f, "R")
    elite(f, "bone")
    return f


def ghost():
    f = man("ghost", torso="ghost", skin="ghost2", thigh="ghost", legs=False, m=.72, b=.9, pose={"armR": (-.35, -.75, -.55), "foreR": (.05, -.9, .35), "armL": (.35, -.75, -.55), "foreL": (-.05, -.9, .35)})
    skull(f, mat="ghost")
    hood(f, "ghost2", 1)
    skirt(f, "ghost", .98, .10, 9, .03, .12)
    cape(f, "ghost2", 1.25, ragged=True, trim=None)
    panel(f, .40, -.55, (.07, .06), trim=None)
    for side in "LR":
        for t0, w in ((.15, .062), (.55, .085), (.95, .12)):
            a, b = f.bind["fore" + side], f.bind["hand" + side]
            f.hard(tube([a + (b - a) * (t0 - .3), a + (b - a) * t0, a + (b - a) * (t0 + .12)], [w * .7, w, w * .6], 10), "ghost", "fore" + side)
        fist(f, side, mat="ghost2")
    elite(f, "gold")
    return f


def wings(f, size=1.0, bone_mat="drake", skin="membrane", parent="chest", root=None, feathers=False, up=1.0):
    """Kemikli, sarkan zarli ya da tuylu kanat cifti."""
    s = f.s * size
    o = np.array(root if root is not None else (.07 * f.b, .12, f.hz + .46 * f.s), float)
    for side, x in (("L", 1), ("R", -1)):
        k = np.array([x, 1, 1])
        p = lambda a, b, c: (o + np.array([a, b, c * up]) * s) * k
        r0, e, w = p(0, 0, 0), p(.36, .16, .30), p(.66, .20, .66)
        f.bone("wing" + side, r0, parent)
        f.bone("wing" + side + "2", w, "wing" + side)
        a, b = "wing" + side, "wing" + side + "2"
        f.hard(tube([r0, (r0 + e) / 2 + [0, 0, .02 * s], e], np.array([.050, .046, .034]) * s, 8), bone_mat, a)
        f.hard(tube([e, (e + w) / 2, w], np.array([.036, .030, .026]) * s, 8), bone_mat, a)
        split = lambda v, w=w, a=a, b=b: (lambda q: {a: 1 - q, b: q})(np.clip((np.abs(v[:, 0]) - abs(w[0]) * .82) / (.22 * s), 0, 1))
        if feathers:
            rnd, quills = random.Random(3), []
            line = [r0, e, w, p(.98, .24, .62)]
            for row, (count, long, mat_i) in enumerate(((17, .74, 0), (17, .48, 1), (18, .28, 0))):
                for i in range(count):
                    t = i / (count - 1) * 2.98
                    j = min(2, int(t))
                    q = line[j] + (line[j + 1] - line[j]) * (t - j)
                    l = long * s * (1 + .30 * (t / 3)) * (.75 if t < .5 else 1)
                    d = unit(np.array([x * (.10 + .34 * t), .20, -1.0 + .22 * t]))
                    q = q + np.array([0, .012 * row, 0])
                    quills.append((blade([(0, .018 * s), (l * .3, .040 * s), (l * .8, .038 * s), (l, .004)], .006, q, d, (x, 0, .3)), mat_i))
            for tone, mat in ((0, bone_mat), (1, "feather2")):
                mesh = merge(*[m for m, i in quills if i == tone])
                f.hard(mesh, mat, a, weights=split)
            continue
        ribs = [(w, p(1.34, .34, .60)), (w, p(1.22, .40, .02)), (w, p(.86, .38, -.26)), (e, p(.46, .30, -.30)), (r0, p(.10, .16, -.30))]
        for i, (q, tip) in enumerate(ribs[:4]):
            mid = (q + tip) / 2 + np.array([0, .03, .035]) * s
            f.hard(tube([q, mid, tip], np.array([.020, .014, .003]) * s, 6), bone_mat, b if i < 3 else a)
        for (q0, t0), (q1, t1) in zip(ribs, ribs[1:]):
            def patch(u, v, q0=q0, t0=t0, q1=q1, t1=t1):
                v = v * (1 - .20 * math.sin(math.pi * u))
                c0 = q0 + (t0 - q0) * v + np.array([0, .03, .035]) * s * math.sin(math.pi * v)
                c1 = q1 + (t1 - q1) * v + np.array([0, .03, .035]) * s * math.sin(math.pi * v)
                return c0 + (c1 - c0) * u + np.array([0, .07 * s * math.sin(math.pi * u) * v, 0])
            f.hard(cloth(patch, 6, 6, .006), skin, a, weights=split)
        f.hard(tube([w, w + np.array([x * .02, -.05, .08]) * s], [.018 * s, .001], 6), "bone", b)


def bat():
    f = Fig("bat", .74)
    f.s, f.b, f.hz = 1.0, 1.0, .60
    f.bone("root", (0, 0, 0))
    f.bone("hips", (0, 0, 1.05), "root")
    f.bone("chest", (0, 0, 1.15), "hips")
    f.bone("head", (0, -.05, 1.36), "chest")
    f.bone("elite", (0, 0, 1.3), "chest")
    g = f.soft(voxel=.014, tris=3000, blend=.04, bump=(.014, 38))
    g.ell((0, 0, 1.16), (.13, .12, .19), "batfur", "chest")
    g.ell((0, -.05, 1.24), (.12, .10, .11), "batfur", "chest")
    g.ell((0, -.08, 1.42), (.095, .095, .088), "batfur", "head")
    g.cap((0, -.14, 1.40), (0, -.20, 1.385), .045, .030, "batwing", "head", k=.015)
    for x in (1, -1):
        g.cap((x * .05, -.05, 1.48), (x * .115, -.03, 1.66), .040, .010, "batwing", "head", k=.015)
        f.hard(ball((x * .045, -.155, 1.44), .016, 9, 7), "eyered", "head")
        f.hard(tube([(x * .018, -.215, 1.372), (x * .019, -.222, 1.325)], [.007, .0005], 5), "bone", "head")
        for i in range(3):
            o = np.array([x * .06 + (i - 1) * .016, -.04, .99])
            f.hard(tube([o, o + [0, -.03, -.05], o + [0, -.01, -.09]], [.010, .007, .001], 5), "bone_old", "hips")
    f.c, f.hs = np.array([0, -.08, 1.42]), 1.0
    f.hard(cloth(lambda u, v: np.array([(u - .5) * .15, -.155 + abs(u - .5) * .06 + .03 * v, 1.28 - .20 * v]), 6, 6, .006), "Team", "chest")
    f.s = .95
    wings(f, 1.02, "batfur", "batwing", root=(.09, .03, 1.24), up=.72)
    f.s = 1.0
    f.hard(tube([(math.cos(a) * .105, -.03 + math.sin(a) * .10, 1.33) for a in np.linspace(0, math.tau, 21)], .014, 6), "gold", "elite")
    return f


def caster(name, leader):
    cloth_mat = "purple" if leader else "darkcloth"
    f = man(name, m=.84, b=.96, torso=cloth_mat, thigh=cloth_mat, shin="darkcloth", skin="deadskin" if leader else "skin")
    face(f, eyes="eyegreen", stern=1)
    if leader:
        beard(f, "grey", .20)
    hood(f, cloth_mat)
    skirt(f, cloth_mat, .88, .16, 12, .024, .10, trim="gold" if leader else "bone_old")
    panel(f, .40, -.72, (.07, .10), trim="gold" if leader else None)
    band(f, f.hz + .09, "leather_dark", buckle="bone")
    if leader:
        cape(f, "darkcloth", 1.14, ragged=True, trim=None)
        crown(f, "bronze", 9, .09)
        pauldrons(f, "bone", "bone_old", 1.0, 1, spikes=4)
        staff(f, orb="greenfire", claw="bone", reach=.95)
    else:
        bundle(f, count=3)
        staff(f, orb="greenfire", claw="bone_old", reach=.80)
    magic_hand(f)
    elite(f, "bone")
    return f


# ------------------------------------------------------------------ cuceler

def dwarf(name, colour="red", torso="mail", plate_mat="steel", helm="norman", long=.22, **options):
    f = man(name, **{"s": .90, "b": 1.38, "m": 1.30, "leg": .70, "arm": .86, "torso": torso, "thigh": "brown", "shin": "leather_dark", "belly": .35, "scale": .80, **options})
    face(f, "dwarf", hs=1.12)
    hair(f, colour, .13, 26)
    beard(f, colour, long, 46, 1.15)
    if helm:
        helmet(f, helm, plate_mat, "gold")
    skirt(f, "mail" if torso == "mail" else torso, .24, .045, 8)
    panel(f, .05, -.32, (.10, .11))
    band(f, f.hz + .075, "leather", .065)
    limb_guard(f, "shin", plate_mat, "gold", r=(.062, .048))
    return f


def dwarffighter():
    f = dwarf("dwarffighter")
    cuirass(f, grow=.022)
    pauldrons(f, size=1.18, layers=2)
    axe(f, length=.50, double=True)
    shield(f, "round", 1.0)
    elite(f)
    return f


def dwarflord():
    f = dwarf("dwarflord", "white", helm="horned", long=.34, s=.95)
    cuirass(f, "steel", "gold", .026)
    gorget(f)
    cape(f, "Team", .82)
    pauldrons(f, size=1.32)
    limb_guard(f, "fore", r=(.058, .046))
    axe(f, length=.62, double=True, mat="gold", size=1.15)
    shield(f, "round", 1.08, rim="gold")
    elite(f)
    return f


def thunderer():
    f = dwarf("thunderer", "hair", "leather", "darksteel", None, .20, pose={"foreR": (.28, -.92, .20)})
    s, c = f.hs, f.c + np.array([0, .02, .05]) * f.hs
    f.hard(cloth(lambda u, v: c + np.array([math.cos(u * math.tau) * (.098 + .12 * v), math.sin(u * math.tau) * (.11 + .12 * v), .03 * v * math.cos(u * math.tau * 2)]) * s, 29, 4, .012 * s), "leather_dark", "head")
    f.hard(lathe([(.100, 0), (.098, .06), (.082, .10), (.001, .108)], c, sides=20, flat=1.12), "leather_dark", "head")
    f.hard(blade([(0, .006), (.08, .022), (.22, .014), (.30, .001)], .003, c + np.array([.09, .03, .03]) * s, (.35, .55, .8), (0, 1, 0)), "Team", "head")
    pauldrons(f, "leather_dark", "bronze", 1.05, 2)
    bundle(f, count=3)
    g, _ = fist(f, "R", (.30, -1, .30))
    d = unit((.30, -1, .30))
    n = unit(np.cross(d, (1, 0, 0)))
    f.hard(tube([g - d * .30, g - d * .12, g + d * .04, g + d * .34], [.034, .024, .022, .018], 8, flat=1.5), "wood", "handR", True)
    f.hard(tube([g + d * .02 + n * .0 + [0, 0, .028], g + d * .72 + [0, 0, .028]], .0165, 10), "darksteel", "handR", True)
    f.hard(lathe([(.017, 0), (.027, .02), (.024, .05), (.014, .052)], g + d * .69 + [0, 0, .028], d, 12), "gold", "handR", True)
    f.hard(tube([g + d * .06 + [0, 0, .045], g + d * .02 + [0, 0, .085]], [.010, .007], 6), "gold", "handR", True)
    fist(f, "L", (.3, -1, .3))
    elite(f)
    return f


def guardsman():
    f = dwarf("guardsman", "black")
    cuirass(f, grow=.024)
    gorget(f)
    pauldrons(f, size=1.24)
    spear(f, reach=.95, tail=.6)
    shield(f, "tower", 1.0, emblem=STAR)
    elite(f)
    return f


def ulfserker():
    f = dwarf("ulfserker", "red", "skin", "leather_dark", None, .24, m=1.42, upper="skin", fore="skin")
    tuft(f, "red", .14)
    f.hards = [h for h in f.hards if h[4] != "chest" or h[3] != "mail"]
    for i, (a, b) in enumerate((((-.10, .42), (.07, .16)), ((.11, .42), (-.06, .17)))):
        pts = [np.array([a[0] + (b[0] - a[0]) * t, 0, f.hz + (a[1] + (b[1] - a[1]) * t) * f.s]) for t in np.linspace(0, 1, 7)]
        f.hard(tube([np.array([q[0], float(f.surface_y(q[0], q[2])) - .010, q[2]]) for q in pts], .020, 6, flat=.45), "leather_dark", "chest")
    limb_guard(f, "fore", "leather_dark", "bronze", r=(.056, .044))
    axe(f, "R", .40)
    axe(f, "L", .40)
    elite(f)
    return f


def gryphon():
    f = rider("gryphon", 1.16, s=.72, b=1.36, m=1.28, leg=.72, arm=.86, torso="mail", scale=.74)
    face(f, "dwarf", hs=1.12, tris=1500)
    beard(f, "red", .20, 34, 1.15)
    helmet(f, "norman", "steel")
    z = f.bind["mbody"][2]
    g = f.soft(voxel=.021, tris=3000, blend=.06, bump=(.012, 24))
    g.ell((0, .10, z), (.17, .44, .20), "feather", "mbody")
    g.ell((0, -.32, z + .04), (.185, .20, .23), "feather2", "mbody")
    g.ell((0, .42, z), (.175, .19, .19), "feather", "mbody")
    f.bone("mneck", (0, -.42, z + .14), "mbody")
    f.bone("mhead", (0, -.62, z + .48), "mneck")
    g.cap((0, -.40, z + .10), (0, -.62, z + .46), .16, .10, "feather2", "mneck")
    g.ell((0, -.67, z + .50), (.088, .115, .092), "feather2", "mhead")
    f.hard(tube([(0, -.75, z + .51), (0, -.86, z + .50), (0, -.92, z + .44), (0, -.915, z + .37)], [.052, .042, .024, .001], 9), "gold", "mhead")
    f.hard(tube([(0, -.75, z + .455), (0, -.85, z + .435)], [.030, .010], 7), "bronze", "mhead")
    for x in (1, -1):
        f.hard(ball((x * .068, -.735, z + .535), .017, 9, 7), "eyegold", "mhead")
        f.hard(tube([(x * .05, -.62, z + .575), (x * .075, -.56, z + .66)], [.026, .001], 6, flat=.5), "feather", "mhead")
    rnd, quills = random.Random(2), []
    for i in range(90):
        a, t = rnd.uniform(0, math.tau), rnd.random()
        q = np.array([0, -.40 - .24 * t, z + .12 + .36 * t])
        d = np.array([math.cos(a), -math.sin(a) * .6, math.sin(a)])
        r = .165 - .06 * t
        quills.append(blade([(0, .010), (.05, .024), (.13, .002)], .004, q + d * r, unit(d * .5 + [0, .5, -.7]), np.cross(d, (0, 1, 0))))
    f.hard(merge(*quills), "feather2", "mneck")
    four_legs(f, z - .04, .115, (-.32, .38), z - .04, ("feather", "gold"), (.078, .042, .030), claws=True)
    f.bone("tail", (0, .58, z + .06), "mbody")
    g.cap((0, .56, z + .06), (0, .95, z - .02), .030, .020, "feather", "tail")
    g.ell((0, 1.0, z - .02), (.05, .09, .05), "leather_dark", "tail")
    f.s, keep = 1.0, f.s
    wings(f, 1.05, "feather", "feather2", "mbody", (.13, -.10, z + .14), True, .85)
    f.s = keep
    tack(f, z, (.19, .215), "Team", .15)
    cuirass(f, grow=.02)
    pauldrons(f, size=1.1, layers=2)
    axe(f, length=.55)
    fist(f, "L")
    elite(f)
    return f


def thief():
    f = man("thief", b=.94, m=.90, torso="leather", upper="darkcloth", fore="leather_dark", thigh="darkcloth", stoop=6)
    face(f)
    hair(f, "black", .08, 16)
    hood(f, "darkcloth")
    s, c = f.hs, f.c
    f.hard(cloth(lambda u, v: c + np.array([math.sin((u - .5) * 3.0) * (.080 + .01 * v), -math.cos((u - .5) * 3.0) * (.106 + .006 * v), -.030 - .080 * v]) * s, 13, 5, .010 * s), "Team", "head")
    skirt(f, "darkcloth", .24, .05, 8)
    panel(f, .06, -.32, (.07, .08), trim=None)
    band(f, f.hz + .07)
    bundle(f, count=3)
    cape(f, "darkcloth", .86, trim=None)
    dagger(f, "R", .34)
    dagger(f, "L", .34)
    elite(f)
    return f


# ------------------------------------------------------------------ ejderler ve kertenkeleler

def snout_head(f, mat, under, hs=1.0, horns=True, long=1.0, eyes="eyegold", crest=None):
    s = f.s * hs
    c = f.bind["head"] + np.array([0, -.03, .06]) * s
    f.c, f.hs = c, s
    p, r = (lambda x, y, z: c + np.array([x, y, z]) * s), (lambda *a: np.array(a) * s)
    g = f.soft(voxel=.0085 * s, tris=2600, blend=.02 * s, bump=(.004, 42))
    tip = -.21 * long
    g.ell(p(0, .01, .02), r(.074, .095, .070), mat, "head")
    g.cap(p(0, -.05, .015), p(0, tip, -.012), .056 * s, .030 * s, mat, "head")
    g.cap(p(0, -.03, -.045), p(0, tip + .02, -.052), .036 * s, .020 * s, under, "head", k=.008 * s)
    g.ell(p(.042, .012, -.03), r(.032, .045, .034), mat, "head", both=True)
    g.cap(p(.030, -.075, .055), p(.060, .0, .062), .0115 * s, .016 * s, mat, "head", k=.01 * s, both=True)
    g.ell(p(.020, tip - .004, .010), r(.012, .015, .010), mat, "head", k=.008 * s, both=True)
    g.ell(p(.022, tip - .018, .012), r(.006, .010, .006), mat, "head", cut=True, k=.003 * s, both=True)
    g.ell(p(.054, -.050, .030), r(.017, .020, .012), mat, "head", cut=True, k=.006 * s, both=True)
    for x in (1, -1):
        f.hard(ball(p(x * .047, -.050, .030), .0145 * s, 10, 7), eyes, "head")
        f.hard(ball(p(x * .0605, -.053, .030), np.array([.003, .0035, .010]) * s, 7, 5), "pupil", "head")
        for i in range(6):
            y = -.075 + (tip + .095) * i / 5
            f.hard(tube([p(x * (.044 - .019 * i / 5), y, -.026), p(x * (.044 - .019 * i / 5), y - .003, -.048 - .006 * (i % 2))], [.0058 * s, .0006], 5), "bone", "head")
        if horns:
            f.hard(tube([p(x * .042, .05, .065), p(x * .075, .13, .12), p(x * .088, .23, .145), p(x * .075, .33, .20)], np.array([.026, .021, .013, .001]) * s, 9), "bone_old", "head")
            f.hard(tube([p(x * .070, .05, .0), p(x * .11, .11, .0), p(x * .125, .17, .03)], np.array([.015, .010, .001]) * s, 7), "bone_old", "head")
    if crest:
        f.hard(cloth(lambda u, v: p(0, -.03 + .20 * v + .03 * u, .068 + .02 * math.sin(v * 3.1) + u * (.09 * math.sin(v * 2.8 + .3) + .025 * abs(math.sin(v * 12)))), 4, 16, .008 * s), crest, "head")


def long_tail(f, mat, under, size=1.0, spikes=True):
    s, z = f.s * size, f.hz
    pts = [np.array(q) * s + [0, 0, z] for q in ((0, .04, .02), (0, .34, -.20), (0, .66, -.46), (0, 1.0, -.62), (0, 1.34, -.56))]
    f.bone("tail", pts[0], "hips")
    f.bone("tail2", pts[2], "tail")
    g = f.soft(voxel=.019, tris=1300, blend=.05, bump=(.006, 26))
    rr = [.125, .095, .066, .040, .010]
    for i, bone in enumerate(("tail", "tail", "tail2", "tail2")):
        g.cap(pts[i], pts[i + 1], rr[i] * s, rr[i + 1] * s, mat, bone)
    if spikes:
        for i in range(12):
            t = i / 12 * 3.6
            j = int(t)
            q = pts[j] + (pts[j + 1] - pts[j]) * (t - j) + np.array([0, .02, rr[j] * s * .9])
            f.hard(tube([q - [0, 0, .02], q + np.array([0, .03, .05]) * s * (1 - t / 5)], [.014 * s, .001], 5), "bone_old", "tail" if t < 2 else "tail2")


def drake(name, mat, wing=1.0, s=1.10, b=1.26, m=1.34, armor=None, horns=True):
    f = man(name, s=s, b=b, m=m, leg=.90, torso=mat, skin=mat, thigh=mat, shin=mat, boot=mat, bump=(.007, 34), tris=4600, scale=.72)
    f.softs[0].tint((0, -.14, f.hz + .22), (.13, .12, .30), MATS["drakebelly"][0], .85)
    f.bind["head"] = f.bind["head"] + np.array([0, -.09, .10])
    g = f.softs[0]
    g.cap((0, .01, f.hz + .52), (0, -.07, f.hz + .76), .105, .078, mat, "head")
    snout_head(f, mat, "drakebelly", 1.18, horns, 1.05)
    f.bind["crest"] = f.c + [0, 0, .05]
    long_tail(f, mat, "drakebelly", 1.05)
    skirt(f, armor or "leather", .20, .05, 7, trim="gold" if armor else None)
    panel(f, .06, -.38, (.10, .11))
    band(f, f.hz + .07, "leather_dark", .065)
    for i in range(6):
        o = np.array([0, float(np.nan_to_num(f.surface_y(0, f.hz + (.50 - i * .08), False), nan=.12)), f.hz + .50 - i * .08])
        f.hard(tube([o - [0, .03, 0], o + [0, .05, .03], o + [0, .085, .075]], [.024, .015, .001], 6), "bone_old", "chest")
    if wing:
        wings(f, wing, mat, "membrane")
    for side in "LR":
        q = f.bind["foot" + side]
        for i in (-1, 0, 1):
            o = q + np.array([i * .034, -.16, -.055])
            f.hard(tube([o, o + [0, -.05, .008], o + [0, -.085, -.026]], [.017, .012, .001], 6), "bone_old", "foot" + side)
    return f


def claws(f, side):
    fist(f, side)
    t = f.pose()["hand" + side][1]
    for i in range(4):
        o = t + np.array([(i - 1.5) * .028, -.085, .0])
        f.hard(tube([o, o + [0, -.06, .012], o + [0, -.115, -.035]], [.013, .010, .0008], 6), "bone_old", "hand" + side, True)


def drakeflare():
    f = drake("drakeflare", "drake_gold", 1.06, 1.14, armor="darksteel")
    cuirass(f, "darksteel", "gold", .024)
    pauldrons(f, "darksteel", "gold", 1.35, 3, spikes=2)
    limb_guard(f, "fore", "darksteel", "gold", r=(.060, .046))
    sword(f, length=.98, width=.036)
    claws(f, "L")
    elite(f)
    return f


def drakeburner():
    f = drake("drakeburner", "drake", 1.0)
    limb_guard(f, "fore", "leather_dark", "bronze", r=(.060, .046))
    claws(f, "L")
    claws(f, "R")
    elite(f)
    return f


def drakefighter():
    f = drake("drakefighter", "drake_green", .92)
    pauldrons(f, "bronze", "gold", 1.2, 2)
    limb_guard(f, "fore", "bronze", "gold", r=(.060, .046))
    cleaver(f, length=.86, mat="steel")
    claws(f, "L")
    elite(f)
    return f


def drakeclasher():
    f = drake("drakeclasher", "drake", 0, 1.12, 1.34, 1.42, armor="steel")
    cuirass(f, "steel", "gold", .028)
    gorget(f)
    pauldrons(f, "steel", "gold", 1.45, 3)
    limb_guard(f, "fore", r=(.064, .050))
    limb_guard(f, "shin", r=(.070, .052))
    spear(f, reach=1.1, tail=.7)
    shield(f, "tower", .95, rim="darksteel")
    elite(f)
    return f


def drakeglider():
    f = drake("drakeglider", "drake_blue", 1.22, 1.06, 1.06, 1.1)
    claws(f, "L")
    claws(f, "R")
    elite(f)
    return f


def lizard(name, caster_=False):
    f = man(name, s=.90, b=.94, m=.90, leg=.92, torso="lizard", skin="lizard", thigh="lizard", shin="lizard", boot="lizard", stoop=16, bump=(.005, 40))
    f.softs[0].tint((0, -.12, f.hz + .22), (.10, .10, .26), MATS["lizard2"][0], .85)
    snout_head(f, "lizard", "lizard2", 1.12, False, .95, crest="Team")
    long_tail(f, "lizard", "lizard2", .86, False)
    skirt(f, "leather", .20, .05, 7)
    panel(f, .06, -.32, (.08, .09), trim=None)
    band(f, f.hz + .07, "leather_dark")
    if caster_:
        cape(f, "Team", .72, trim="bone_old")
        for i in range(9):
            a = math.pi + (i - 4) * .33
            o = np.array([math.sin(a) * -.12, math.cos(a) * .11, f.hz + .42])
            f.hard(tube([o, o * [1.15, 1.2, 1] - [0, 0, .06]], [.012, .002], 5), "bone", "chest")
        staff(f, orb="gem", claw="bone", reach=.72, tail=.72)
        magic_hand(f, orb="gem")
    else:
        pauldrons(f, "leather_dark", "bronze", .92, 2)
        limb_guard(f, "fore", "leather_dark", "bronze", r=(.046, .036))
        spear(f, reach=.95, tail=.6)
        shield(f, "leaf", .76, rim="bronze")
    elite(f)
    return f


# ------------------------------------------------------------------ nagalar

def naga(name, hair_mat="black", crown_=False, armor=None, **options):
    tone = options.pop("tone", "nagaskin")
    f = man(name, **{"torso": tone, "skin": tone, "thigh": tone, "legs": False, "b": .98, "m": .98, "bump": (.004, 40), **options})
    face(f, "elf", eyes="eyegold", hs=1.05, stern=1)
    f.softs[0].tint((0, -.12, f.hz + .16), (.10, .10, .28), MATS["nagabelly"][0], .85)
    s, z, c = f.s, f.hz, f.c
    f.bone("tail", (0, .02, z - .15), "hips")
    f.bone("tail2", (0, .42, z - .86), "tail")
    g = f.soft(voxel=.021, tris=3000, blend=.05, bump=(.005, 30))
    path = [(0, .0, .02), (0, -.04, -.28), (0, .06, -.60), (.10, .34, -.82), (.34, .55, -.84), (.42, .86, -.85), (.16, 1.06, -.86), (-.14, .92, -.87), (-.28, 1.12, -.88)]
    rr = [.150, .150, .140, .125, .108, .085, .062, .040, .010]
    pts = [np.array(q) * s * [1, 1, 1] + [0, 0, z] for q in path]
    for i in range(len(pts) - 1):
        g.cap(pts[i], pts[i + 1], rr[i] * s, rr[i + 1] * s, tone, "hips" if i == 0 else "tail" if i < 4 else "tail2")
    g.tint((0, -.13, z - .35), (.11, .12, .40), MATS["nagabelly"][0], .85)
    # Kobra basligi
    hood_shape = lambda u, v: c + np.array([math.sin((u - .5) * 2.5) * (.10 + .13 * math.sin(v * 2.6)), .055 + .07 * math.cos((u - .5) * 2.5) - .03 * v, .14 - .42 * v]) * f.hs
    f.hard(cloth(hood_shape, 13, 9, .020 * f.hs), tone, "head", tint=lambda v, rgb: np.where((v[:, 1:2] < c[1] + .075 * f.hs), hex_linear("#b8a868"), rgb))
    skirt(f, "leather" if not armor else armor, .16, .04, 9, trim="gold")
    panel(f, .04, -.34, (.08, .09))
    band(f, f.hz + .06, "gold", .05, buckle="gem")
    return f


def nagaqueen():
    f = naga("nagaqueen", s=1.05, tone="nagablue")
    crown(f, "gold", 9, .10)
    cuirass(f, "gold", "gold", .012, abdomen=False, ridge=False)
    pauldrons(f, "gold", "gold", 1.0, 2, spikes=2)
    cape(f, "Team", .72)
    limb_guard(f, "fore", "gold", "gold", r=(.048, .036))
    spear(f, reach=1.05, tail=.7, mat="gold", prongs=3, team=False)
    magic_hand(f, orb="gem")
    elite(f)
    return f


def nagawarrior():
    f = naga("nagawarrior", b=1.10, m=1.16)
    pauldrons(f, "bronze", "gold", 1.05, 2)
    limb_guard(f, "fore", "bronze", "gold", r=(.052, .040))
    cleaver(f, "R", .78, mat="steel", heavy=.8)
    cleaver(f, "L", .78, mat="steel", heavy=.8)
    elite(f)
    return f


def nagahunter():
    f = naga("nagahunter", tone="nagasand")
    quiver(f, "leather_dark")
    limb_guard(f, "fore", "leather_dark", "bronze", r=(.048, .036))
    bow(f, size=.74, mat="bone_old")
    fist(f, "R")
    elite(f)
    return f


def nagawitch():
    f = naga("nagawitch", m=.84, tone="nagadark")
    cape(f, "purple", .74, ragged=True, trim=None)
    staff(f, orb="gem", claw="gold", reach=.72, tail=.76)
    magic_hand(f, orb="gem")
    elite(f)
    return f


def many_legs(f, z, mat, count, reach_, lift, r=.022, width=.16, spread=.75):
    """Akrep ve yengec bacaklari; dortlu bacak kemiklerine dagitilir."""
    keys = {(1, 0): "FL", (-1, 0): "FR", (1, 1): "BL", (-1, 1): "BR"}
    for (x, back), key in keys.items():
        f.bone("m" + key, (x * width, -.10 + back * .24, z), "mbody")
    for i in range(count):
        y = (i / (count - 1) - .5) * spread
        for x in (1, -1):
            bone = "m" + keys[(x, int((i + (x > 0)) % 2))]
            a = np.array([x * width, y * .62, z])
            k = a + np.array([x * reach_ * .45, y * .35, lift])
            e = a + np.array([x * reach_, y * .8, 0])
            e[2] = 0
            f.hard(tube([a, (a + k) / 2 + [0, 0, .02], k], [r * 1.25, r * 1.2, r], 7), mat, bone)
            f.hard(tube([k, (k + e) / 2 + [x * .03, 0, .01], e], [r * 1.05, r * .75, .002], 7), mat, bone)


def pincer(f, side, x, shoulder, elbow, hand, mat, size=1.0):
    f.bone("arm" + side, shoulder, "chest")
    f.bone("fore" + side, elbow, "arm" + side)
    f.bone("hand" + side, hand, "fore" + side)
    f.hard(tube([shoulder, (np.array(shoulder) + elbow) / 2, elbow], np.array([.045, .055, .040]) * size, 9), mat, "arm" + side)
    f.hard(tube([elbow, (np.array(elbow) + hand) / 2, hand], np.array([.042, .058, .045]) * size, 9), mat, "fore" + side)
    g = f.soft(voxel=.016, tris=900, blend=.03, bump=(.004, 24))
    h = np.array(hand, float)
    g.ell(h + [0, -.09 * size, 0], np.array([.085, .13, .062]) * size, mat, "hand" + side)
    for k in (1, -1):
        g.cap(h + np.array([k * .045, -.17, 0]) * size, h + np.array([k * .058, -.29, 0]) * size, .036 * size, .022 * size, mat, "hand" + side)
        g.cap(h + np.array([k * .058, -.29, 0]) * size, h + np.array([k * .012, -.38, 0]) * size, .022 * size, .004 * size, mat, "hand" + side)


def crab():
    f = Fig("crab", .74)
    f.s, f.b, f.hz = 1.0, 1.0, .5
    for name, at, parent in (("root", (0, 0, 0), None), ("mbody", (0, 0, .42), "root"), ("hips", (0, 0, .42), "mbody"), ("chest", (0, -.05, .48), "hips"), ("head", (0, -.30, .56), "chest"), ("elite", (0, 0, .7), "chest")):
        f.bone(name, at, parent)
    g = f.soft(voxel=.020, tris=3200, blend=.05, bump=(.012, 14))
    g.ell((0, 0, .46), (.40, .30, .16), "chitin", "chest")
    g.ell((0, .02, .54), (.33, .25, .14), "chitin", "chest")
    g.ell((0, -.06, .38), (.30, .22, .10), "nagabelly", "chest")
    for i in range(9):
        a = (i - 4) * .36
        f.hard(tube([(math.sin(a) * .36, .05 + math.cos(a) * .24, .56), (math.sin(a) * .46, .06 + math.cos(a) * .33, .64)], [.035, .001], 6), "chitin2", "chest")
    for x in (1, -1):
        f.hard(tube([(x * .09, -.27, .52), (x * .11, -.33, .62)], [.018, .015], 7), "chitin", "head")
        f.hard(ball((x * .11, -.335, .635), .028, 10, 7), "pupil", "head")
        pincer(f, "L" if x > 0 else "R", x, (x * .33, -.20, .46), (x * .52, -.38, .56), (x * .40, -.56, .50), "chitin", 1.25 if x < 0 else 1.0)
    many_legs(f, .42, "chitin", 4, .50, .22, .026, .34)
    f.c, f.hs = np.array([0, -.25, .55]), 1.6
    f.hard(cloth(lambda u, v: np.array([(u - .5) * .30, .22 - .44 * v, .690 + .03 * math.sin(v * 3.14) - abs(u - .5) * .09]), 7, 9, .010), "Team", "chest")
    f.hard(tube([(math.cos(a) * .19, .02 + math.sin(a) * .15, .69) for a in np.linspace(0, math.tau, 25)], .014, 6), "gold", "elite")
    return f


# ------------------------------------------------------------------ col halki

def turban(f, mat="whitecloth", jewel=True, veil=False):
    s, c = f.hs, f.c + np.array([0, .018, .05]) * f.hs
    for i in range(5):
        tilt = (i - 2) * .10
        ring = [c + np.array([math.cos(a) * (.094 - i * .006), math.sin(a) * (.107 - i * .006), .006 + i * .020 + math.sin(a + i * 1.3) * .012 + tilt * math.cos(a) * .10]) * s for a in np.linspace(0, math.tau, 25)]
        f.hard(tube(ring, (.0225 - i * .0012) * s, 8), mat, "head")
    f.hard(ball(c + np.array([0, 0, .085]) * s, np.array([.072, .084, .045]) * s, 14, 9), mat, "head")
    f.hard(cloth(lambda u, v: c + np.array([(u - .5) * (.11 + .05 * v), .10 + .03 * v + .012 * math.sin(u * 9), .02 - .30 * v]) * s, 9, 8, .008 * s), mat, "head")
    if jewel:
        f.hard(ball(c + np.array([0, -.128, .040]) * s, np.array([.014, .008, .018]) * s, 9, 7), "gem", "head")
    if veil:
        f.hard(cloth(lambda u, v: f.c + np.array([math.sin((u - .5) * 3.1) * (.082 + .012 * v), -math.cos((u - .5) * 3.1) * (.108 + .008 * v), -.022 - .10 * v]) * s, 13, 5, .010 * s), mat, "head")


def nomad(name, cover="sandcloth", veil=False, **options):
    f = man(name, **{"torso": "whitecloth", "fore": "leather", "thigh": "sandcloth", "shin": "leather", "skin": "skin_dark", "m": .96, **options})
    face(f)
    beard(f, "black", .06, 26)
    turban(f, cover, veil=veil)
    skirt(f, "whitecloth", .46, .10, 11, .02)
    panel(f, .06, -.50, (.09, .11))
    band(f, f.hz + .08, "Team", .10, buckle="gold")
    return f


def desertlord():
    f = nomad("desertlord", "whitecloth", s=1.03, m=1.04, torso="mail", upper="mail")
    cuirass(f, "bronze", "gold", .018)
    cape(f, "Team", 1.10)
    pauldrons(f, "bronze", "gold", 1.12, 3)
    limb_guard(f, "fore", "bronze", "gold", r=(.050, .038))
    limb_guard(f, "shin", "bronze", "gold")
    scimitar(f, "R", .92)
    shield(f, "round", .82, rim="gold")
    elite(f)
    return f


def scimitar(f, side="R", length=.84, mat="steel"):
    g, _ = fist(f, side, UP)
    s, d, bone = f.s, unit(UP), "hand" + side
    front = unit(np.array([0, -1, 0]) - d * (np.array([0., -1, 0]) @ d))
    f.hard(tube([g - d * .08 * s, g + d * .07 * s], .0145 * s, 8), "leather_dark", bone, True)
    f.hard(ball(g - d * .095 * s, .019 * s, 8, 6), "gold", bone, True)
    o = g + d * .08 * s
    f.hard(tube([o - front * .07 * s + d * .01 * s, o, o + front * .07 * s - d * .01 * s], .009 * s, 7), "gold", bone, True)
    L = length * s
    curve = lambda t: o + d * L * t - front * L * .26 * t ** 2.0
    for t0, t1 in zip(np.linspace(0, 1, 9)[:-1], np.linspace(0, 1, 9)[1:]):
        w = lambda t: (.022 + .020 * math.sin(math.pi * min(1, t * 1.15)) * t) * (1 if t < .86 else max(.02, (1 - t) / .14)) * s
        a, b = curve(t0), curve(t1)
        f.hard(blade([(0, w(t0)), (np.linalg.norm(b - a), w(t1))], .0055 * s, a, b - a, front), mat, bone, True)


def dunesword():
    f = nomad("dunesword")
    pauldrons(f, "bronze", "gold", .95, 2)
    scimitar(f, "R")
    scimitar(f, "L")
    elite(f)
    return f


def dunespear():
    f = nomad("dunespear", torso="mail")
    pauldrons(f, "bronze", "gold", 1.0, 2)
    limb_guard(f, "shin", "bronze", "gold")
    spear(f, reach=1.2)
    shield(f, "round", 1.0, rim="bronze")
    elite(f)
    return f


def dunearcher():
    f = nomad("dunearcher", veil=True, m=.9)
    quiver(f)
    cape(f, "sandcloth", .86, trim=None)
    bow(f, size=.66)
    fist(f, "R")
    elite(f)
    return f


def firedancer():
    f = man("firedancer", b=.92, m=.88, torso="skin_dark", skin="skin_dark", fore="skin_dark", thigh="Team", shin="skin_dark")
    face(f)
    hair(f, "black", .46, 56)
    skirt(f, "Team", .60, .16, 13, .03, trim="gold")
    band(f, f.hz + .07, "gold", .07, buckle="gem")
    limb_guard(f, "fore", "gold", "gold", r=(.046, .034))
    cape(f, "Team", .60)
    gorget(f, "gold")
    for side in "LR":
        g, _ = fist(f, side, (1, 0, .3))
        f.hard(ball(g + [0, -.02, .10], .040, 10, 8), "ember", "hand" + side, True)
        for i in range(5):
            a = i * math.tau / 5
            q = g + np.array([math.cos(a) * .03, -.02 + math.sin(a) * .03, .11])
            f.hard(tube([q, q + [math.cos(a) * .02, math.sin(a) * .02, .05], q + [0, 0, .12]], [.018, .014, .001], 5), "ember", "hand" + side, True)
    elite(f)
    return f


def camelrider():
    f = rider("camelrider", 1.52, s=.88, torso="whitecloth", fore="leather", thigh="sandcloth", skin="skin_dark", scale=.62)
    face(f, tris=1500)
    turban(f, "whitecloth", veil=True)
    z = f.bind["mbody"][2]
    g = f.soft(voxel=.024, tris=3200, blend=.07, bump=(.010, 18))
    g.ell((0, .02, z), (.21, .50, .24), "camel", "mbody")
    g.ell((0, .20, z + .22), (.13, .18, .17), "camel", "mbody")
    f.bone("mneck", (0, -.46, z + .02), "mbody")
    f.bone("mhead", (0, -.86, z + .60), "mneck")
    g.cap((0, -.42, z - .02), (0, -.68, z - .02), .15, .105, "camel", "mneck")
    g.cap((0, -.68, z - .02), (0, -.84, z + .30), .105, .075, "camel", "mneck")
    g.cap((0, -.84, z + .30), (0, -.86, z + .58), .075, .068, "camel", "mneck")
    g.ell((0, -.90, z + .64), (.066, .10, .072), "camel", "mhead")
    g.cap((0, -.96, z + .62), (0, -1.12, z + .56), .054, .046, "camel", "mhead", k=.03)
    for x in (1, -1):
        f.hard(ball((x * .058, -.95, z + .665), .015, 8, 6), "pupil", "mhead")
        f.hard(tube([(x * .05, -.85, z + .69), (x * .085, -.83, z + .74)], [.020, .001], 6, flat=.5), "camel", "mhead")
    four_legs(f, z - .06, .125, (-.36, .38), z - .06, ("camel", "camel"), (.080, .046, .032))
    f.bone("tail", (0, .52, z + .08), "mbody")
    f.hard(tube([(0, .50, z + .08), (0, .60, z - .10), (0, .59, z - .34)], [.022, .015, .020], 6), "camel", "tail")
    tack(f, z + .05, (.22, .24), "Team", .30)
    skirt(f, "whitecloth", .22, .06, 9)
    band(f, f.hz + .08, "Team", .08)
    cape(f, "sandcloth", .7, trim=None)
    scimitar(f, "R", .86)
    shield(f, "round", .72, rim="bronze")
    elite(f)
    return f


def scorpion(name="scorpion", size=.78):
    f = Fig(name, size)
    f.s, f.b, f.hz = 1.0, 1.0, .5
    for bone, at, parent in (("root", (0, 0, 0), None), ("mbody", (0, 0, .34), "root"), ("hips", (0, 0, .34), "mbody"), ("chest", (0, -.12, .36), "hips"), ("head", (0, -.42, .40), "chest"), ("elite", (0, 0, .5), "chest"), ("tail", (0, .36, .40), "hips"), ("tail2", (0, .74, .86), "tail")):
        f.bone(bone, at, parent)
    g = f.soft(voxel=.020, tris=3000, blend=.03, bump=(.006, 18))
    g.ell((0, -.26, .37), (.20, .20, .105), "chitin", "chest")
    for i in range(6):
        g.ell((0, -.08 + i * .095, .38 + .01 * math.sin(i)), (.195 - i * .012, .075, .110 - i * .005), "chitin" if i % 2 else "chitin2", "chest" if i < 2 else "hips")
    path = [(0, .42, .40), (0, .60, .50), (0, .74, .68), (0, .78, .90), (0, .70, 1.10), (0, .54, 1.22), (0, .36, 1.24)]
    for i, (a, b) in enumerate(zip(path, path[1:])):
        mid = (np.array(a) + b) / 2
        g.ell(mid, np.array([.075, .10, .075]) * (1 - i * .06), "chitin" if i % 2 else "chitin2", "tail" if i < 3 else "tail2", rot=euler(x=(20, 50, 80, 110, 145, 175)[i]))
        g.cap(a, b, .052 - i * .004, .050 - i * .004, "chitin2", "tail" if i < 3 else "tail2")
    g.ell((0, .28, 1.22), (.070, .09, .075), "chitin", "tail2")
    f.hard(tube([(0, .22, 1.22), (0, .12, 1.20), (0, .06, 1.10), (0, .06, 1.02)], [.038, .028, .014, .001], 9), "eyegreen", "tail2")
    for x in (1, -1):
        for i in range(3):
            f.hard(ball((x * (.035 + i * .035), -.44 + i * .022, .445 - i * .008), .014 - i * .002, 8, 6), "eyered", "head")
        f.hard(tube([(x * .05, -.44, .35), (x * .06, -.52, .32), (x * .025, -.55, .29)], [.026, .018, .002], 7), "chitin2", "head")
        pincer(f, "L" if x > 0 else "R", x, (x * .17, -.36, .37), (x * .42, -.52, .48), (x * .36, -.74, .42), "chitin")
    many_legs(f, .33, "chitin2", 4, .56, .24, .022, .17, .9)
    f.c, f.hs = np.array([0, -.40, .45]), 1.5
    f.hard(cloth(lambda u, v: np.array([(u - .5) * .24, -.30 + .46 * v, .493 - abs(u - .5) ** 2 * .22]), 7, 9, .010), "Team", "chest")
    f.hard(tube([(math.cos(a) * .15, -.05 + math.sin(a) * .22, .485) for a in np.linspace(0, math.tau, 25)], .013, 6), "gold", "elite")
    return f


# ------------------------------------------------------------------ canavarlar ve kervan

def elderdragon():
    f = Fig("elderdragon", 1.0)
    f.s, f.b, f.hz = 1.0, 1.0, 1.0
    z = 1.0
    f.bone("root", (0, 0, 0))
    f.bone("mbody", (0, 0, z), "root")
    f.bone("hips", (0, .1, z), "mbody")
    f.bone("chest", (0, -.2, z + .05), "hips")
    f.bone("mneck", (0, -.48, z + .14), "chest")
    f.bone("head", (0, -.98, z + .72), "mneck")
    f.bone("elite", (0, -.2, z + .4), "chest")
    f.bone("tail", (0, .55, z), "hips")
    f.bone("tail2", (0, 1.15, z - .42), "tail")
    g = f.soft(voxel=.030, tris=6500, blend=.09, bump=(.014, 22))
    g.ell((0, 0, z), (.30, .52, .30), "drake", "hips")
    g.ell((0, -.36, z + .04), (.31, .28, .33), "drake", "chest")
    g.ell((0, .42, z), (.26, .26, .26), "drake", "hips")
    g.tint((0, -.1, z - .28), (.22, .8, .16), MATS["drakebelly"][0], .9)
    for a, b, ra, rb in (((0, -.46, z + .12), (0, -.72, z + .34), .22, .16), ((0, -.72, z + .34), (0, -.92, z + .66), .16, .12)):
        g.cap(a, b, ra, rb, "drake", "mneck")
    path = [(0, .55, z), (0, .90, z - .22), (0, 1.25, z - .48), (.16, 1.62, z - .66), (.40, 1.92, z - .72), (.60, 2.12, z - .62)]
    rr = [.20, .15, .11, .075, .045, .010]
    for i in range(5):
        g.cap(path[i], path[i + 1], rr[i], rr[i + 1], "drake", "tail" if i < 2 else "tail2")
    snout_head(f, "drake", "drakebelly", 2.3, True, 1.12, "ember")
    four_legs(f, z - .06, .25, (-.34, .42), z - .06, ("drake", "drake"), (.15, .085, .060), claws=True)
    wings(f, 1.75, "drake", "membrane", "chest", (.20, -.16, z + .24), up=.95)
    for i in range(20):
        t = i / 19
        o = np.array([0, -.80 + 1.7 * t, z + (.56 - 1.2 * t if t < .22 else .31 - .06 * abs(t - .4) if t < .72 else .31 - (t - .72) * 1.35)])
        f.hard(tube([o - [0, .02, .05], o + [0, .05, .07], o + [0, .11, .15 * (1 - t * .5)]], [.042, .026, .001], 6), "bone_old", "mneck" if t < .22 else "chest" if t < .5 else "hips" if t < .8 else "tail")
    return f


def lavagolem():
    f = man("lavagolem", s=1.42, b=1.5, m=1.65, leg=.82, arm=1.18, torso="basalt", skin="basalt", thigh="basalt", shin="basalt", boot="basalt", bump=(.05, 9), tris=6000, scale=.80)
    face(f, "troll", eyes="ember", hs=1.05, stern=1)
    body = f.softs[0]
    rnd = random.Random(7)
    for i in range(26):
        t = rnd.random()
        c = np.array([rnd.uniform(-.25, .25), -.13 + rnd.uniform(-.04, .3), f.hz + rnd.uniform(-.05, .55)]) * [1.2, 1, 1]
        body.tint(c, np.array([rnd.uniform(.015, .05), .09, rnd.uniform(.03, .12)]), "#000000", 0)
    g = f.soft(voxel=.032, tris=1500, blend=.02, bump=(.05, 12))
    for i in range(12):
        a = i * 2.4
        g.ell((math.cos(a) * .24, .10 + math.sin(a) * .12, f.hz + .10 + i * .042), (.13, .11, .08), "basalt", "chest")
    for x in (1, -1):
        bone = "arm" + ("L" if x > 0 else "R")
        at = f.bind[bone]
        for i in range(5):
            d = unit([x * (.4 + .3 * i % 3), rnd.uniform(-.5, .6), 1])
            f.hard(tube([at, at + d * .16, at + d * .34], [.09, .055, .003], 6), "basalt", bone)
        for part, w in (("arm", .088), ("fore", .075)):
            a, b = f.bind[part + ("L" if x > 0 else "R")], f.bind[("fore" if part == "arm" else "hand") + ("L" if x > 0 else "R")]
            for k in range(3):
                q = a + (b - a) * (.25 + k * .25)
                ring = [q + np.array([math.cos(t) * w, math.sin(t) * w, math.sin(t * 3) * .03]) * 1.42 for t in np.linspace(0, math.tau, 14)]
                f.hard(tube(ring, .013, 5), "magma", part + ("L" if x > 0 else "R"))
    for i in range(7):
        a = [np.array([rnd.uniform(-.2, .2), 0, f.hz + rnd.uniform(.05, .6)])]
        for _ in range(4):
            a.append(a[-1] + [rnd.uniform(-.09, .09), 0, -rnd.uniform(.03, .09)])
        pts = [np.array([q[0], float(np.nan_to_num(f.surface_y(q[0], q[2]), nan=-.2)) - .004, q[2]]) for q in a]
        f.hard(tube(pts, [.006, .014, .017, .012, .003], 5), "magma", "chest")
    f.hard(ball((0, float(f.surface_y(0, f.hz + .36)) + .02, f.hz + .36), (.085, .05, .085), 12, 8), "magma", "chest")
    for side in "LR":
        fist(f, side, mat="basalt")
        t = f.pose()["hand" + side][1]
        f.hard(ball(t + [0, -.08, 0], (.14, .15, .13), 9, 6), "basalt", "hand" + side, True)
    return f


def caravan():
    f = Fig("caravan", .62)
    f.s, f.b, f.hz = 1.0, 1.0, 1.0
    z = .98
    for bone, at, parent in (("root", (0, 0, 0), None), ("mbody", (0, -.95, z), "root"), ("hips", (0, .45, .75), "root"), ("chest", (0, .45, .9), "hips"), ("head", (0, .45, 1.6), "chest"), ("elite", (0, .4, 1.8), "chest"), ("wheelF", (0, .02, .38), "hips"), ("wheelB", (0, .92, .38), "hips")):
        f.bone(bone, at, parent)
    keep = {k: v.copy() for k, v in f.bind.items()}
    horse_part = Fig("x")
    horse_part.s, horse_part.b, horse_part.hz = 1.0, 1.0, 1.0
    horse_part.bone("root", (0, 0, 0))
    horse_part.bone("mbody", (0, 0, z), "root")
    horse(horse_part, "horse", "black")
    shift = np.array([0, -.95, 0])
    for name, at in horse_part.bind.items():
        if name not in ("root", "mbody"):
            f.bone(name, at + shift, horse_part.parent[name])
    for shape in horse_part.softs:
        for i, (kind, data, *rest) in enumerate(shape.ops):
            moved = (data[0] + shift, data[1], data[2]) if kind == "ell" else (data[0] + shift, data[1] + shift, data[2], data[3])
            shape.ops[i] = (kind, moved, *rest)
        f.softs.append(shape)
    f.hards += [(v + shift, n, t, mat, bone, w, c) for v, n, t, mat, bone, w, c in horse_part.hards]
    box = lambda size, at, mat, turn=None: f.hard(plate(np.array([(-size[0] / 2, -size[2] / 2), (size[0] / 2, -size[2] / 2), (size[0] / 2, size[2] / 2), (-size[0] / 2, size[2] / 2)]), size[1], .01, turn, at), mat, "hips")
    box((.74, 1.42, .07), (0, .46, .66), "wood")
    for x in (1, -1):
        for i in range(3):
            box((.045, 1.42, .10), (x * .37, .46, .75 + i * .115), "wood" if i % 2 else "wood_dark")
    for y in (-.24, 1.16):
        for i in range(3):
            box((.74, .045, .10), (0, y, .75 + i * .115), "wood_dark" if i % 2 else "wood")
    cover = lambda u, v: np.array([math.cos(math.pi * u) * .41, -.26 + 1.44 * v, 1.02 + math.sin(math.pi * u) * .52 + .018 * math.cos(v * math.tau * 4)])
    f.hard(cloth(cover, 17, 21, .014), "linen", "hips")
    f.hard(cloth(lambda u, v: cover(.36 + .28 * u, .30 + .40 * v) * [1.02, 1, 1] + [0, 0, .012], 7, 6, .008), "Team", "hips")
    for wheel, y in (("wheelF", .02), ("wheelB", .92)):
        for x in (1, -1):
            c = np.array([x * .46, y, .38])
            f.hard(tube([c + [0, math.cos(a) * .35, math.sin(a) * .35] for a in np.linspace(0, math.tau, 25)], .032, 7), "wood_dark", wheel)
            f.hard(tube([c + [x * .004, math.cos(a) * .378, math.sin(a) * .378] for a in np.linspace(0, math.tau, 25)], .012, 5), "darksteel", wheel)
            for i in range(8):
                a = i * math.tau / 8
                f.hard(tube([c, c + [0, math.cos(a) * .34, math.sin(a) * .34]], .018, 6), "wood", wheel)
            f.hard(ball(c + [x * .03, 0, 0], .06, 10, 7), "darksteel", wheel)
    for x in (1, -1):
        f.hard(tube([(x * .28, -.20, .70), (x * .27, -.70, .80), (x * .25, -1.25, .92)], .022, 7), "wood", "hips")
    f.c, f.hs = np.array([0, .3, 1.4]), 2.2
    return f


UNITS = {
    "lieutenant": lieutenant, "spearman": spearman, "bowman": bowman, "mage": mage, "heavy": heavy, "cavalry": cavalry, "horseman": horseman, "merman": merman,
    "ruler": ruler, "grunt": grunt, "orcarcher": orcarcher, "assassin": assassin, "troll": troll, "wolfrider": wolfrider,
    "elfcaptain": elfcaptain, "elffighter": elffighter, "elfarcher": elfarcher, "elfshaman": elfshaman, "elfscout": elfscout, "wose": wose,
    "necromancer": lambda: caster("necromancer", True), "skeleton": skeleton, "skelarcher": skelarcher, "ghoul": ghoul, "ghost": ghost, "bat": bat, "corpse": corpse, "adept": lambda: caster("adept", False),
    "dwarflord": dwarflord, "dwarffighter": dwarffighter, "thunderer": thunderer, "guardsman": guardsman, "ulfserker": ulfserker, "gryphon": gryphon, "thief": thief,
    "drakeflare": drakeflare, "drakeburner": drakeburner, "drakefighter": drakefighter, "drakeclasher": drakeclasher, "drakeglider": drakeglider, "saurian": lambda: lizard("saurian"), "augur": lambda: lizard("augur", True),
    "nagaqueen": nagaqueen, "nagawarrior": nagawarrior, "nagahunter": nagahunter, "nagawitch": nagawitch, "crab": crab,
    "desertlord": desertlord, "dunesword": dunesword, "dunespear": dunespear, "dunearcher": dunearcher, "firedancer": firedancer, "camelrider": camelrider, "scorpion": scorpion,
    "elderdragon": elderdragon, "lavagolem": lavagolem, "caravan": caravan,
}


def make_unit(name):
    """(ayrintili ag, sade ag, eklemler, figur)"""
    global CURRENT
    CURRENT = name
    f = UNITS[name]()
    full = thin(f.export(), 14500, f.keep_parts)
    return full, lower_detail(full, 3400 / max(len(full["f"]), 3401)), joints_of(f), f
