# Buz halkinin birimleri, savas makineleri, gemiler ve kusatma yapilari. Digerlerinden sonra calisir.

for _name, _row in {
    "frostfur": ("#cfd6da", 0, .85, 0, 0, 6), "frostfur2": ("#9fb0ba", 0, .85, 0, 0, 6), "polar": ("#d9d8cf", 0, .9, 0, 0, 6), "polar2": ("#b7b5aa", 0, .9, 0, 0, 6), "yetiskin": ("#6f8796", 0, .7, 0, 0, 9), "yetifur": ("#d3dce0", 0, .9, 0, 0, 6),
    "icesteel": ("#8fb4c9", .75, .22, .05, 0, 15), "ice": ("#a9e4ff", 0, .08, .55, 0, 4), "icecloth": ("#3f5d72", 0, .92, 0, 0, 13), "palecloth": ("#8ea6b4", 0, .92, 0, 0, 1), "hidecloth": ("#6d5844", 0, .92, 0, 0, 2),
    "deck": ("#8a6a45", 0, .85, 0, 0, 8), "hull": ("#5e4128", 0, .85, 0, 0, 8), "tar": ("#2b201a", 0, .8, 0, 0, 8), "sailcloth": ("#cfc3a3", 0, .95, 0, 0, 1),
}.items():
    MATS[_name] = _row
MAT_NAMES = list(MATS)
MAT_ID = {name: i for i, name in enumerate(MAT_NAMES)}
MAT_RGB = np.array([hex_linear(MATS[n][0]) for n in MAT_NAMES])
MAT_FX = np.array([[MATS[n][1], MATS[n][2], min(MATS[n][3] / 3, 1), MATS[n][4]] for n in MAT_NAMES], float)
MAT_DETAIL = np.array([MATS[n][5] for n in MAT_NAMES])

FACES.update({
    "frostjarl": ("kare", dict(iris="#7fb0cc", skin="skin_pale", hair=("orgu", "ashblond", .22), beard=("orgulu", "ashblond", .26), brows="ashblond", scar="goz", paint="run", age=.45)),
    "frostking": ("yasli", dict(iris="#9fd4ee", skin="skin_pale", hair=("uzun", "white", .24), beard=("uzun", "white", .34), brows="white", jaw=1.12, ba=.5, paint="run")),
    "klansman": ("genc", dict(iris="#5f8ca6", skin="skin_ruddy", hair=("dokuk", "blond", .14), beard=("kisa", "blond", .07), brows="blond", freckles=1)),
    "huskarl": ("kaba", dict(iris="#4f7896", skin="skin_pale", hair=("orgu", "auburn", .18), beard=("catal", "auburn", .22), brows="auburn", paint="savas")),
    "winterlord": ("asil", dict(iris="#a5dcf2", skin="skin_pale", hair=("geri", "silverhair", .20), beard=("dolgun", "silverhair", .16), brows="silverhair", scar="sol", ba=.5)),
    "snowhunter": ("kiz", dict(iris="#6a8f6a", skin="skin_pale", hair=("kuyruk", "darkhair", .24), brows="darkhair", freckles=1)),
    "snowstalker": ("kadin", dict(iris="#86a9b8", skin="skin_pale", hair=("orgu", "ashblond", .26), brows="ashblond", scar="kas")),
    "stormeye": ("kartal", dict(iris="#c5e6f4", skin="skin_ruddy", hair=("uzun", "salt", .20), beard=("keci", "salt", .10), brows="salt", female=False)),
    "icewitch": ("kadin", dict(iris="#9fdcf4", skin="skin_pale", hair=("uzun", "black", .30), brows="black", cheek=1.3, tilt=9, lips=1.1, paint="run")),
    "frostcaller": ("sivri", dict(iris="#c2ecff", skin="skin_pale", female=True, hair=("uzun", "silverhair", .34), brows="silverhair", paint="run")),
    "wintermother": ("kocakari", dict(iris="#d8f4ff", skin="skin_pale", hair=("uzun", "white", .40), brows="white", paint="run")),
    "bearrider": ("sisman", dict(iris="#4a6a80", skin="skin_ruddy", hair=("dokuk", "darkhair", .13), beard=("dolgun", "darkhair", .16), brows="darkhair")),
    "bearknight": ("kaba", dict(iris="#6a94ac", skin="skin_tan", hair=("kisa", "ashblond", .10), beard=("dolgun", "ashblond", .20), brows="ashblond", scar="goz")),
    "bearlord": ("yasli", dict(iris="#8fc0d8", skin="skin_pale", hair=("geri", "white", .18), beard=("orgulu", "white", .30), brows="white", W=1.06)),
})


def frostman(name, **options):
    f = soldier(name, **{"torso": "icecloth", "upper": "palecloth", "fore": "leather", "thigh": "hidecloth", "b": 1.12, "m": 1.12, "s": 1.02, **options})
    face(f, **({"female": True} if options.get("robed") == "female" else {}))
    hair(f)
    if FACES[name][1].get("beard"):
        beard(f)
    return f


def furs(f, size=1.0, count=130, coat="frostfur", under="frostfur2"):
    fur_collar(f, coat, under, size, count, drop=.05)


def shards(f, bone, spots, size=1.0, mat="ice"):
    """Buz kristalleri: (konum, yon) listesi."""
    for spot, way in spots:
        spot, way = np.array(spot, float), unit(np.array(way, float))
        f.hard(tube([spot - way * .02, spot + way * .05 * size, spot + way * .13 * size], np.array([.020, .017, .001]) * size, 5), mat, bone)


def ice_axe(f, side="R", length=.62, size=1.0, double=False):
    axe(f, side, length, double=double, mat="icesteel", size=size)


def klansman():
    f = frostman("klansman")
    skirt(f, "hidecloth", .30, .06, 8)
    panel(f, .06, -.42, (.10, .12), trim="bronze")
    band(f, f.hz + .07, "leather_dark", .06, buckle="bronze")
    furs(f, .95, 110)
    limb_guard(f, "fore", "leather_dark", "bronze", r=(.054, .042))
    limb_guard(f, "shin", "leather_dark", "bronze", r=(.060, .046), knee=False)
    baldric(f, "leather_dark", r=.018)
    ice_axe(f, "R", .52, 1.0)
    shield(f, "round", .92, rim="bronze")
    return f


def huskarl():
    f = frostman("huskarl", torso="mail", upper="mail", b=1.20, m=1.20, s=1.05)
    helm(f, "spiked", "icesteel", "bronze", mail="mail")
    skirt(f, "mail", .30, .06, 8)
    cuirass(f, "icesteel", "bronze", .020)
    faulds(f, "icesteel", "bronze", 2, .12, .05)
    panel(f, .06, -.46, (.11, .13), trim="bronze", emblem=None)
    band(f, f.hz + .08, "leather_dark", .07, buckle="bronze")
    furs(f, 1.08, 150)
    pauldrons(f, "icesteel", "bronze", 1.14, 2, spikes=1)
    limb_guard(f, "fore", "icesteel", "bronze", r=(.058, .046))
    limb_guard(f, "shin", "icesteel", "bronze", r=(.064, .048))
    halberd(f, reach=.86, tail=.70, kind="halberd", mat="icesteel")
    two_hands(f, SHAFT, .26)
    return f


def winterlord():
    f = frostman("winterlord", torso="mail", upper="mail", b=1.24, m=1.24, s=1.08)
    circlet(f, "silver", "ice")
    cuirass(f, "icesteel", "silver", .024)
    gorget(f, "icesteel")
    skirt(f, "mail", .34, .07, 9)
    faulds(f, "icesteel", "silver", 3, .18, .06)
    panel(f, .06, -.52, (.12, .14), trim="silver")
    band(f, f.hz + .08, "leather_dark", .07, buckle="gem")
    cape(f, "Team", 1.05, .23, .34, trim="silver")
    furs(f, 1.20, 190, "polar", "frostfur2")
    pauldrons(f, "icesteel", "silver", 1.30, 3, spikes=2)
    limb_guard(f, "fore", "icesteel", "silver", r=(.060, .048))
    limb_guard(f, "shin", "icesteel", "silver", r=(.066, .050))
    ice_axe(f, "R", .58, 1.20)
    ice_axe(f, "L", .58, 1.20)
    return f


def frostjarl():
    f = frostman("frostjarl", torso="mail", upper="hidecloth", b=1.24, m=1.22, s=1.07)
    antlers(f, "bone_old", .95)
    circlet(f, "bronze", "ice")
    cuirass(f, "darksteel", "bronze", .022)
    skirt(f, "hidecloth", .36, .07, 9)
    faulds(f, "darksteel", "bronze", 2, .14, .06)
    panel(f, .06, -.52, (.12, .14), trim="bronze")
    band(f, f.hz + .08, "leather_dark", .08, buckle="gold")
    cape(f, "Team", 1.02, .24, .34, trim="bronze", ragged=True)
    furs(f, 1.22, 190)
    pauldrons(f, "darksteel", "bronze", 1.18, 2, spikes=1)
    limb_guard(f, "fore", "leather_dark", "bronze", r=(.060, .048))
    limb_guard(f, "shin", "darksteel", "bronze", r=(.066, .050))
    ice_axe(f, "R", .74, 1.46, True)
    two_hands(f, UP, .24)
    return f


def frostking():
    f = frostman("frostking", torso="scalemail", upper="mail", b=1.28, m=1.26, s=1.12)
    crown(f, "ice", 9, .10)
    antlers(f, "silver", 1.05)
    cuirass(f, "icesteel", "gold", .026)
    gorget(f, "icesteel")
    skirt(f, "scalemail", .40, .08, 10)
    faulds(f, "icesteel", "gold", 3, .18, .06)
    panel(f, .06, -.58, (.13, .15), trim="gold")
    band(f, f.hz + .08, "leather_dark", .08, buckle="gem")
    cape(f, "Team", 1.12, .26, .38, trim="gold")
    furs(f, 1.36, 240, "polar", "frostfur2")
    pauldrons(f, "icesteel", "gold", 1.34, 3)
    for x in (1, -1):
        bone = "arm" + ("L" if x > 0 else "R")
        o = f.bind[bone]
        shards(f, bone, [(o + [x * .03, .0, .11], (x * .3, 0, 1)), (o + [x * .08, .02, .09], (x * .7, .1, .8)), (o + [x * -.02, .03, .10], (x * -.1, .2, 1))], 1.15)
    limb_guard(f, "fore", "icesteel", "gold", r=(.062, .050))
    limb_guard(f, "shin", "icesteel", "gold", r=(.068, .052))
    medallion(f, "gold", "ice", .34, .042)
    warhammer(f, "R", .92, "icesteel", 1.45, True, "gold")
    two_hands(f, UP, .24)
    return f


def hunter(rank):
    name = CURRENT
    f = frostman(name, robed="female" if rank < 3 else True, torso=("hidecloth", "palecloth", "icecloth")[rank - 1], upper=("hidecloth", "palecloth", "palecloth")[rank - 1], b=.94 + .05 * rank, m=.88 + .06 * rank, s=.97 + .02 * rank)
    hood(f, ("frostfur2", "frostfur", "polar")[rank - 1])
    skirt(f, ("hidecloth", "palecloth", "icecloth")[rank - 1], .28 + .02 * rank, .06, 9)
    panel(f, .06, -.36, (.09, .11), trim=None if rank == 1 else "silver")
    band(f, f.hz + .07, "leather_dark", .05, buckle="bone")
    furs(f, .74 + .10 * rank, 70 + 30 * rank)
    if rank > 1:
        cape(f, "Team" if rank == 3 else "palecloth", .78 + .1 * rank, .18, .26, trim=None, ragged=True)
        scabbard(f, length=.46)
    if rank > 2:
        pauldrons(f, "icesteel", "silver", .92, 2)
    limb_guard(f, "fore", "leather_dark" if rank < 3 else "icesteel", "bronze" if rank < 3 else "silver", r=(.050, .038))
    limb_guard(f, "shin", "leather_dark", "bronze", r=(.056, .042), knee=False)
    quiver(f)
    recurve(f, size=.72 + .07 * rank, mat=("wood", "bone_old", "icesteel")[rank - 1], inlay=("bronze", "silver", "ice")[rank - 1])
    arrow_hand(f, head=("steel", "icesteel", "ice")[rank - 1])
    return f


def witch(rank):
    name = CURRENT
    f = frostman(name, robed="female", torso="icecloth", upper="icecloth", fore="icecloth", thigh="icecloth", b=.90 + .03 * rank, m=.82, s=.98 + .02 * rank)
    robe(f, "icecloth" if rank < 3 else "palecloth", ("bronze", "silver", "silver")[rank - 1], 12 + rank, .88, .15 + .02 * rank)
    sleeves(f, "icecloth" if rank < 3 else "palecloth", .080 + .010 * rank, ("bronze", "silver", "silver")[rank - 1])
    panel(f, .36, -.74, (.062, .098), trim=("bronze", "silver", "silver")[rank - 1])
    band(f, f.hz + .09, "leather_dark", .045, buckle="gem")
    furs(f, .82 + .14 * rank, 90 + 45 * rank, "frostfur" if rank < 3 else "polar", "frostfur2")
    if rank == 1:
        circlet(f, "bone", "ice")
    elif rank == 2:
        crown(f, "ice", 7, .075)
        cape(f, "Team", 1.02, .20, .30, trim="silver")
    else:
        antlers(f, "ice", .92)
        circlet(f, "silver", "ice")
        cape(f, "Team", 1.12, .24, .36, trim="silver")
        medallion(f, "silver", "ice", .34, .038)
    staff(f, orb="ice", claw=("bone_old", "silver", "silver")[rank - 1], reach=.86 + .07 * rank)
    r, t = f.pose()["handR"]
    top = t + np.array([0, -.02, .98 + .07 * rank])
    shards(f, "handR", [], 1)
    magic_hand(f, orb="ice")
    return f


def bear_body(f, coat="polar", under="polar2", armor=0):
    z = f.bind["mbody"][2]
    g = f.soft(voxel=.022, tris=4200, blend=.07, bump=(.014, 22))
    g.ell((0, -.24, z + .04), (.235, .30, .27), coat, "mbody")
    g.ell((0, .22, z + .02), (.235, .34, .26), coat, "mbody")
    g.ell((0, .02, z - .10), (.18, .36, .16), under, "mbody")
    g.ell((0, -.34, z + .20), (.15, .18, .12), coat, "mbody")
    f.bone("mneck", (0, -.48, z + .10), "mbody")
    f.bone("mhead", (0, -.70, z + .14), "mneck")
    g.cap((0, -.42, z + .10), (0, -.70, z + .14), .20, .145, coat, "mneck")
    g.ell((0, -.78, z + .16), (.135, .14, .125), coat, "mhead")
    g.cap((0, -.86, z + .12), (0, -1.02, z + .085), .075, .056, coat, "mhead", k=.03)
    g.cap((0, -.84, z + .07), (0, -.98, z + .035), .052, .038, under, "mhead", k=.014)
    for x in (1, -1):
        g.ell((x * .095, -.74, z + .275), (.040, .026, .040), coat, "mhead", k=.014)
        f.hard(ball((x * .066, -.885, z + .185), .0135, 8, 6), "pupil", "mhead")
        for i in range(2):
            f.hard(tube([(x * .034, -.985 + i * .05, z + .062), (x * .035, -.99 + i * .05, z + .024)], [.009, .0006], 5), "bone", "mhead")
    f.hard(ball((0, -1.062, z + .098), (.032, .022, .023), 9, 7), "pupil", "mhead")
    four_legs(f, z - .02, .15, (-.28, .36), z - .02, (coat, coat), (.115, .074, .058), claws=True, hock=False)
    f.bone("tail", (0, .54, z + .08), "mbody")
    g.ell((0, .565, z + .08), (.05, .05, .045), coat, "tail")
    rnd, strands = random.Random(4), []
    for i in range(120):
        y_ = rnd.uniform(-.55, .50)
        a = rnd.uniform(-1.35, 1.35)
        o = np.array([math.sin(a) * .225, y_, z + .04 + math.cos(a) * .245])
        strands.append(tube([o, o + [math.sin(a) * .035, .05, .02], o + [math.sin(a) * .06, .12, -.03]], [.024, .018, .001], 4))
    f.hard(merge(*strands), coat, "mbody")
    if armor:
        metal, trim = ("icesteel", "bronze") if armor == 1 else ("icesteel", "silver")
        f.hard(lathe([(.250, -.02), (.240, .06), (.185, .15), (.08, .20), (.001, .205)], (0, -.42, z + .06), (0, -.95, .12), 18, 1.12), metal, "mbody")
        f.hard(tube([(math.sin(a) * .262, -.415, z + .06 + math.cos(a) * .292) for a in np.linspace(-1.9, 1.9, 21)], .013, 6), trim, "mbody")
        f.hard(cloth(lambda u, v: np.array([(u - .5) * .20 * (1 - .4 * v), -.70 - .26 * v, z + .30 - .10 * v - .30 * (u - .5) ** 2]), 7, 7, .012), metal, "mhead")
        if armor > 1:
            for x in (1, -1):
                for i in range(3):
                    o = np.array([x * .15, -.40 + .11 * i, z + .28 - .01 * i])
                    f.hard(tube([o, o + [x * .05, .02, .10]], [.022, .001], 6), "ice", "mbody")


def bear_rider(rank):
    name = CURRENT
    f = rider(name, 1.06, s=.90 + .03 * rank, b=1.06 + .05 * rank, m=1.06 + .05 * rank, torso="hidecloth" if rank == 1 else "mail", upper="palecloth" if rank == 1 else "mail", fore="leather", thigh="hidecloth", scale=.76, robed=True)
    collar(f, "hidecloth")
    face(f, tris=2400)
    hair(f)
    beard(f)
    bear_body(f, "polar" if rank < 3 else "frostfur", "polar2" if rank < 3 else "frostfur2", rank - 1)
    tack(f, .84, (.255, .265), "Team", .1)
    skirt(f, "hidecloth", .18, .05, 7)
    if rank > 1:
        cuirass(f, "icesteel", "bronze" if rank == 2 else "silver", .020)
        helm(f, "spiked", "icesteel", "bronze" if rank == 2 else "silver", mail=None)
        limb_guard(f, "fore", "icesteel", "bronze", r=(.056, .044))
    pauldrons(f, "leather_dark" if rank == 1 else "icesteel", "bronze" if rank < 3 else "silver", .92 + .14 * rank, 2, spikes=rank - 1)
    furs(f, .90 + .12 * rank, 90 + 40 * rank)
    if rank == 3:
        cape(f, "Team", .74, .22, .30, trim="silver")
    if rank == 1:
        spear(f, reach=.95, tail=.55, mat="icesteel")
        shield(f, "round", .80, rim="bronze")
    elif rank == 2:
        ice_axe(f, "R", .66, 1.25)
        shield(f, "round", .88, rim="bronze")
    else:
        halberd(f, reach=1.0, tail=.6, kind="glaive", mat="icesteel")
        fist(f, "L")
    return f


def yeti(rank):
    k = rank - 1
    f = man("yeti", s=1.10 + .09 * k, b=1.44 + .05 * k, m=1.60 + .07 * k, leg=.78, arm=1.26, torso="yetifur", skin="yetiskin", thigh="yetifur", shin="yetifur", boot="yetiskin", upper="yetifur", fore="yetifur", hands="yetiskin", belly=.3, stoop=24, bump=(.018, 15), tris=4600)
    face(f, "troll", eyes="eyeblue", hs=1.14, stern=1)
    rnd, strands = random.Random(20 + rank), []
    # Butun govdeyi saran uzun post
    for i in range(230 + 50 * k):
        z_ = f.hz + rnd.uniform(-.05, .62)
        ring = around(f, z_, .0, 40)
        p = ring[rnd.randrange(40)]
        d = unit(np.array([p[0], p[1], .01]))
        l = rnd.uniform(.09, .17) * f.s
        strands.append(tube([p - d * .012, p + d * .040 * f.s, p + d * .052 * f.s - [0, 0, l]], np.array([.026, .024, .002]) * f.s, 5, flat=.6))
    f.hard(merge(*strands), "yetifur", "chest")
    pose_ = {"armL": 1, "armR": -1}
    for bone, x in pose_.items():
        fringe = []
        o, e = f.bind[bone], f.bind["fore" + bone[-1]]
        for i in range(46 + 10 * k):
            t = rnd.random()
            a = rnd.uniform(0, math.tau)
            p = o + (e - o) * t + np.array([math.cos(a) * .085, math.sin(a) * .085, 0]) * f.s
            fringe.append(tube([p, p + np.array([math.cos(a) * .03, math.sin(a) * .03, -.05]) * f.s, p + np.array([math.cos(a) * .035, math.sin(a) * .035, -.14]) * f.s], np.array([.024, .020, .001]) * f.s, 4))
        f.hard(merge(*fringe), "yetifur", bone)
        lower = []
        o, e = f.bind["fore" + bone[-1]], f.bind["hand" + bone[-1]]
        for i in range(46):
            t = rnd.random()
            a = rnd.uniform(0, math.tau)
            p = o + (e - o) * t + np.array([math.cos(a) * .070, math.sin(a) * .070, 0]) * f.s
            lower.append(tube([p, p + np.array([math.cos(a) * .03, math.sin(a) * .03, -.05]) * f.s, p + np.array([math.cos(a) * .03, math.sin(a) * .03, -.13]) * f.s], np.array([.022, .018, .001]) * f.s, 4))
        f.hard(merge(*lower), "yetifur", "fore" + bone[-1])
    # Bas cevresinde yele ve boynuz
    s, c, mane = f.hs, f.c, []
    # Kafatasini izleyen post: tepeden enseye taranmis, yuzun cevresinde sakala inen uzun tutamlar.
    for i in range(190):
        phi = rnd.uniform(-.55, 1.45)
        a = rnd.uniform(0, math.tau)
        front = math.cos(a + math.pi / 2)  # 1: yuz yonu
        if front > .45 and phi < .95:
            continue
        d = np.array([math.cos(a) * math.cos(phi), math.sin(a) * math.cos(phi), math.sin(phi)])
        p = c + (np.array([0, .018, .018]) + d * np.array([.088, .098, .112])) * s
        sweep = np.array([d[0] * .05, d[1] * .05 + .035, 0])
        fall = .05 + .10 * (1 - max(0, d[2])) * rnd.uniform(.7, 1.2)
        mane.append(tube([p - d * .01 * s, p + (d * .030 + sweep * .4) * s, p + (d * .034 + sweep - np.array([0, 0, fall])) * s], np.array([.024, .019, .001]) * s, 5, flat=.6))
    f.hard(merge(*mane), "yetifur", "head")
    if rank > 1:
        for x in (1, -1):
            pts = [c + np.array(q) * s for q in ((x * .075, .0, .075), (x * .145, .02, .10), (x * .185, .0, .165), (x * .175, -.03, .235 + .03 * k))]
            f.hard(tube(pts, np.array([.030, .026, .017, .001]) * s, 9), "bone_old" if rank == 2 else "ice", "head")
    skirt(f, "hidecloth", .26, .0, 9, .015)
    band(f, f.hz + .06, "leather_dark", .08, buckle="bone")
    if rank > 2:
        for x in (1, -1):
            bone = "arm" + ("L" if x > 0 else "R")
            o = f.bind[bone]
            shards(f, bone, [(o + [x * .02, .02, .12], (x * .2, .2, 1)), (o + [x * .09, .02, .10], (x * .6, .1, .8)), (o + [x * .05, .09, .10], (x * .3, .6, .9))], 1.5)
        club(f, length=1.0, mat="ice", spikes=14, size=1.35)
    else:
        fist(f, "R")
    fist(f, "L")
    for side in ("L", "R") if rank < 3 else ("L",):
        t = f.pose()["hand" + side][1]
        for i in range(4):
            o = t + np.array([(i - 1.5) * .036, -.11, .0])
            f.hard(tube([o, o + [0, -.06, .01], o + [0, -.12, -.03]], [.017, .013, .001], 6), "bone_old", "hand" + side, True)
    return f


def lone_wolf(rank):
    """Binicisiz kurt: govdesi binek kemiklerini kullanir."""
    f = Fig(CURRENT, .72 + .10 * (rank - 1))
    f.s, f.b, f.hz = 1.0, 1.0, .62
    for bone, at, parent in (("root", (0, 0, 0), None), ("mbody", (0, 0, .62), "root"), ("hips", (0, .05, .70), "mbody"), ("chest", (0, -.2, .72), "hips"), ("head", (0, -.62, .84), "chest")):
        f.bone(bone, at, parent)
    wolf_body(f, "frostfur" if rank == 1 else "polar", "frostfur2")
    if rank > 1:
        z = f.bind["mbody"][2]
        rnd, spikes_ = random.Random(3), []
        for i in range(9):
            o = np.array([rnd.uniform(-.05, .05), -.42 + .08 * i, z + .20 - .012 * i])
            spikes_.append(tube([o, o + [rnd.uniform(-.03, .03), .03, .11 - .006 * i]], [.020, .001], 5))
        f.hard(merge(*spikes_), "ice", "mbody")
    f.c, f.hs = f.bind["mhead"] + np.array([0, -.06, .03]), 1.35
    return f


# ------------------------------------------------------------------ savas makineleri

def engine_figure(name, scale, joints):
    f = Fig(name, scale)
    f.s, f.b, f.hz = 1.0, 1.0, .5
    for bone, at, parent in joints:
        f.bone(bone, at, parent)
    return f


def catapult():
    f = engine_figure("catapult", .74, (("root", (0, 0, 0), None), ("hips", (0, 0, .5), "root"), ("chest", (0, .12, .62), "hips"), ("head", (0, .12, .9), "chest"), ("armR", (0, .20, .62), "chest"), ("wheelF", (0, -.42, .26), "hips"), ("wheelB", (0, .48, .26), "hips")))
    beam_ = lambda a, b, r, mat="wood_dark", bone="hips": f.hard(tube([a, b], [r, r], 4), mat, bone)
    for x in (1, -1):
        beam_((x * .30, -.62, .34), (x * .30, .70, .34), .062, "wood")
        beam_((x * .30, .20, .36), (x * .27, -.06, .98), .046)
        beam_((x * .30, -.40, .36), (x * .27, -.06, .98), .046)
        beam_((x * .30, .44, .36), (x * .28, .08, .72), .034)
        for y_, wheel in ((-.42, "wheelF"), (.48, "wheelB")):
            c = np.array([x * .40, y_, .26])
            f.hard(tube([c + [0, math.cos(a) * .22, math.sin(a) * .22] for a in np.linspace(0, math.tau, 21)], .034, 7), "wood_dark", wheel)
            f.hard(tube([c + [x * .004, math.cos(a) * .245, math.sin(a) * .245] for a in np.linspace(0, math.tau, 21)], .012, 5), "darksteel", wheel)
            f.hard(lathe([(.001, -.02), (.20, -.02), (.20, .02), (.001, .02)], c, (1, 0, 0), 14), "wood", wheel)
            f.hard(ball(c + [x * .04, 0, 0], .045, 9, 7), "darksteel", wheel)
    for y_ in (-.56, -.10, .62):
        beam_((-.32, y_, .36), (.32, y_, .36), .046, "wood")
    beam_((-.33, -.06, .98), (.33, -.06, .98), .050, "wood")
    f.hard(tube([(x, -.055, .985) for x in np.linspace(-.18, .18, 9)], .066, 8), "leather", "hips")
    for i in range(7):
        x = -.21 + i * .07
        f.hard(tube([(x + math.cos(a) * .001, .20 + math.cos(a) * .078, .44 + math.sin(a) * .078) for a in np.linspace(0, math.tau, 13)], .016, 5), "ropes" if "ropes" in MATS else "leather", "hips")
    f.hard(tube([(-.34, .20, .44), (.34, .20, .44)], .050, 10), "darksteel", "hips")
    # Atis kolu: armR kemigiyle doner
    f.hard(tube([(0, .20, .46), (0, .12, .70), (0, .54, 1.06), (0, .74, 1.22)][0:1] + [(0, .34, .70), (0, .56, 1.00), (0, .72, 1.22)], [.050, .046, .040, .036], 8), "wood", "armR")
    f.hard(lathe([(.001, 0), (.11, .02), (.135, .075), (.12, .075), (.09, .035), (.001, .03)], (0, .755, 1.235), (0, -.55, .83), 14), "darksteel", "armR")
    f.hard(ball((0, .725, 1.30), .088, 11, 9), "stone", "armR")
    # On siper ve sancak
    for i in range(5):
        block_x = -.22 + i * .11
        f.hard(tube([(block_x, -.66, .36), (block_x, -.70, .74)], .052, 4), "wood" if i % 2 else "wood_dark", "hips")
    f.hard(cloth(lambda u, v: np.array([-.20 + .40 * u, -.755 - .01 * math.sin(v * 6), .70 - .26 * v]), 6, 6, .008), "Team", "hips")
    f.c, f.hs = np.array([0, .0, .85]), 2.0
    return f


def ship(kind):
    war = kind == "warship"
    f = engine_figure(kind, .80 if war else .78, (("root", (0, 0, 0), None), ("hips", (0, 0, .2), "root"), ("chest", (0, 0, .5), "hips"), ("head", (0, 0, 1.2), "chest"), ("cape", (0, .02, 1.45), "chest")))
    long, wide, tall = (1.08, .30, .34) if war else (.98, .36, .32)
    def hull(u, v):
        # u: bastan kica, v: bir borda ustunden otekine
        t = (u - .5) * 2
        beam_ = wide * max(.03, (1 - abs(t) ** (2.4 if t < 0 else 3.4)) ** .8)
        a = (v - .5) * math.pi * 1.04
        rise = .20 * max(0, -t) ** 3 + .14 * max(0, t) ** 3
        return np.array([math.sin(a) * beam_, t * long, .02 + tall - math.cos(a) * (tall + .06) * (1 - .35 * abs(t) ** 3) + rise])
    f.hard(cloth(hull, 31, 17, .026), "hull", "hips", tint=lambda v, rgb: rgb * (.78 + .34 * (np.floor(v[:, 2:3] * 26) % 2)))
    for v_ in (0, 1):
        f.hard(tube([hull(u, v_) for u in np.linspace(0, 1, 27)], .026, 6), "wood", "hips")
        f.hard(tube([hull(u, .10 if v_ == 0 else .90) * [1.02, 1, 1] for u in np.linspace(.04, .96, 25)], .013, 5), "Team", "hips")
    deck_ = lambda u, v: np.array([(v - .5) * 2 * wide * .93 * max(.02, (1 - abs((u - .5) * 2) ** 3) ** .8), (u - .5) * 2 * long * .94, .27 + tall * .10 + .10 * abs((u - .5) * 2) ** 3])
    f.hard(cloth(deck_, 25, 9, .012), "deck", "hips", tint=lambda v, rgb: rgb * (.82 + .3 * (np.floor(v[:, 0:1] * 22) % 2)))
    # Direk, seren, yelken
    f.hard(tube([(0, .02, .2), (0, .02, 1.62)], [.036, .022], 9), "wood_dark", "hips")
    f.hard(tube([(-.46, -.02, 1.44), (.46, -.02, 1.44)], .020, 7), "wood_dark", "cape")
    sail = lambda u, v: np.array([(u - .5) * (.88 - .06 * v), -.03 - .20 * math.sin(math.pi * (.15 + .75 * v)) * (1 - (2 * u - 1) ** 2 * .35), 1.43 - .74 * v])
    f.hard(cloth(sail, 13, 13, .008), "sailcloth", "cape")
    f.hard(cloth(lambda u, v: sail(.30 + .40 * u, .16 + .62 * v) + [0, -.012, 0], 9, 9, .006), "Team", "cape")
    for x in (1, -1):
        for y_ in (-.86, .80):
            f.hard(tube([(0, .02, 1.56), (x * .12, y_, .42)], .006, 4), "leather_dark", "hips")
    f.hard(cloth(lambda u, v: np.array([.005 * math.sin(u * 8), .03 + .26 * u, 1.66 - .10 * v * (1 - .8 * u) - .05 * u]), 9, 4, .005), "Team", "cape")
    # Bas heykeli ve kic evi
    prow = hull(.0, .5) + np.array([0, -.02, .16])
    if war:
        f.hard(tube([prow, prow + [0, -.12, .10], prow + [0, -.16, .24], prow + [0, -.26, .30], prow + [0, -.34, .24]], [.050, .046, .040, .036, .012], 9), "gold", "hips")
        for x in (1, -1):
            f.hard(ball(prow + [x * .026, -.25, .315], .010, 6, 5), "eyered", "hips")
        f.hard(tube([(0, -long * .92, .10), (0, -long * 1.14, .08), (0, -long * 1.30, .07)], [.070, .050, .006], 8), "bronze", "hips")
        for y_ in np.linspace(-.62, .62, 6):
            for x in (1, -1):
                p = hull(.5 + y_ / 2 / long, .06 if x < 0 else .94)
                f.hard(lathe([(.001, 0), (.078, .004), (.078, .014), (.024, .028), (.001, .030)], p + [x * .014, 0, .02], (x, 0, .12), 14), "Team" if int(round(y_ * 10)) % 2 else "steel", "hips")
        # Guvertede balista
        f.hard(tube([(0, -.44, .36), (0, -.44, .56)], .030, 7), "wood_dark", "hips")
        f.hard(tube([(0, -.24, .57), (0, -.70, .62)], .024, 6), "wood", "hips")
        f.hard(tube([(-.22, -.50, .60), (-.12, -.60, .61), (0, -.63, .615), (.12, -.60, .61), (.22, -.50, .60)], .015, 6), "darksteel", "hips")
        f.hard(tube([(0, -.30, .60), (0, -.78, .65)], [.009, .009], 5), "steel", "hips")
    else:
        f.hard(tube([prow, prow + [0, -.06, .12], prow + [0, -.03, .20]], [.046, .036, .020], 8), "wood", "hips")
        for x, y_, s_ in ((.12, -.44, .15), (-.13, -.40, .13), (.02, -.60, .12), (-.12, .30, .14)):
            f.hard(tube([(x, y_, .34), (x, y_, .34 + s_)], s_ * .60, 4), "wood" if s_ > .13 else "wood_dark", "hips")
    house_ = .30 if war else .26
    for x in (1, -1):
        f.hard(cloth(lambda u, v, x=x: np.array([x * wide * (.72 - .16 * u), long * (.52 + .40 * u), .34 + house_ * v + .06 * u]), 7, 4, .020), "hull", "hips")
    f.hard(cloth(lambda u, v: np.array([(u - .5) * 2 * wide * .72, long * .52, .34 + house_ * v]), 7, 4, .020), "wood", "hips")
    f.hard(cloth(lambda u, v: np.array([(u - .5) * 2 * wide * (.76 - .16 * v), long * (.51 + .43 * v), .35 + house_ + .06 * v]), 7, 6, .020), "deck", "hips")
    f.hard(ball((0, long * .96, .50 + house_), (.030, .030, .040), 8, 7), "crystal", "hips")
    f.c, f.hs = np.array([0, 0, .9]), 2.6
    return f


# ------------------------------------------------------------------ kusatma yapilari

def rampart():
    """Sur parcasi: kenari 1 birimlik, 1.2 yuksek; ustunde mazgallar."""
    f = new_prop()
    masonry(f, 1.04, .98, .17, (0, 0, -.10), 0, 13, ("ashlar", "ashlar2"), 12, 5.5)
    block(f, (1.06, .24, .05), (0, .01, .88), "ashlar2", 0, .008)
    for i in range(4):
        x = -.39 + i * .26
        block(f, (.15, .075, .16), (x, .070, .93), "ashlar" if i % 2 else "ashlar2", 0, .014)
    for x in (-.26, .26):
        block(f, (.026, .19, .16), (x, 0, .52), "pupil", 0, .001)
    for x in (-.46, .46):
        block(f, (.13, .26, .74), (x, .03, -.10), "ashlar2", 0, .03)
    return cover(f.export(), "moss", .72, .0)


def rampart_tower():
    f = new_prop()
    round_tower(f, .19, 1.06, seed=8)
    return cover(f.export(), "moss", .8, .0)


def gatehouse(broken=False):
    """Kapi: x boyunca duvar, y boyunca gecit."""
    f = new_prop()
    for x in (-.62, .62):
        round_tower(f, .24, 1.02 if not broken or x < 0 else .56, seed=11 if x < 0 else 12, at=(x, 0, 0))
    if not broken:
        masonry(f, .80, .40, .34, (0, 0, .74), 0, 5, ("ashlar", "ashlar2"), 15, 5)
        for i in range(4):
            block(f, (.12, .08, .14), (-.30 + i * .20, .14, 1.14), "ashlar" if i % 2 else "ashlar2", 0, .012)
            block(f, (.12, .08, .14), (-.30 + i * .20, -.14, 1.14), "ashlar2" if i % 2 else "ashlar", 0, .012)
        for x in (1, -1):
            for i in range(4):
                block(f, (.088, .060, .74), (x * (.05 + i * .098), .0, 0), "plank" if i % 2 else "beam", 0, .006)
        for z_ in (.14, .40, .62):
            block(f, (.80, .080, .050), (0, 0, z_), "iron" if "iron" in MATS else "darksteel", 0, .006)
        for x in (-.09, .09):
            f.hard(tube([(x + math.cos(a) * .035, -.055, .36 + math.sin(a) * .035) for a in np.linspace(0, math.tau, 11)], .007, 5), "darksteel", "root")
    else:
        rnd = random.Random(5)
        for i in range(26):
            s_ = rnd.uniform(.06, .15)
            block(f, (s_, s_ * .8, s_ * .7), (rnd.uniform(-.55, .60), rnd.uniform(-.45, .45), -.01), "ashlar" if i % 2 else "ashlar2", rnd.uniform(0, 90), .010, (rnd.uniform(-20, 20), rnd.uniform(-20, 20), 0))
        for i in range(8):
            a = np.array([rnd.uniform(-.4, .4), rnd.uniform(-.4, .4), .04])
            log(f, a, a + [rnd.uniform(-.25, .25), rnd.uniform(-.25, .25), rnd.uniform(.0, .20)], .028, "beam" if i % 2 else "plank")
    return f.export()


def rubble():
    f = new_prop()
    rnd = random.Random(9)
    for i in range(34):
        s_ = rnd.uniform(.07, .19)
        d = rnd.random() ** .6 * .72
        a = rnd.uniform(0, math.tau)
        block(f, (s_, s_ * .8, s_ * .75), (math.cos(a) * d, math.sin(a) * d, -.02 + max(0, .20 - d * .30) * rnd.random()), "ashlar" if i % 2 else "ashlar2", rnd.uniform(0, 90), .010, (rnd.uniform(-25, 25), rnd.uniform(-25, 25), 0))
    return f.export()


def stone_barrier():
    """Buyuyle yukselen kayalar."""
    parts = [crag2_(.95, 61 + i, ("granite2", "granite"), None, 5) for i in range(1)]
    return parts[0]


def pier():
    f = new_prop()
    for i in range(15):
        y_ = -.70 + i * .10
        block(f, (.40, .088, .024), (.004 * math.sin(i * 5), y_, .10), "plank" if i % 3 else "beam", 2 * math.sin(i * 3), .004)
    for x in (-.18, .18):
        for y_ in (-.66, -.20, .28, .70):
            log(f, (x, y_, -.55), (x, y_, .20), .026, "beam")
    barrel(f, (.12, .52, .124))
    return f.export()


UNITS_4 = {
    "frostjarl": frostjarl, "frostking": frostking, "klansman": klansman, "huskarl": huskarl, "winterlord": winterlord,
    "snowhunter": lambda: hunter(1), "snowstalker": lambda: hunter(2), "stormeye": lambda: hunter(3),
    "icewitch": lambda: witch(1), "frostcaller": lambda: witch(2), "wintermother": lambda: witch(3),
    "bearrider": lambda: bear_rider(1), "bearknight": lambda: bear_rider(2), "bearlord": lambda: bear_rider(3),
    "youngyeti": lambda: yeti(1), "yeti": lambda: yeti(2), "mountainyeti": lambda: yeti(3),
    "snowwolf": lambda: lone_wolf(1), "whitefang": lambda: lone_wolf(2),
    "catapult": catapult, "transport": lambda: ship("transport"), "warship": lambda: ship("warship"),
}
PROPS2.update({
    "rampart": solid_prop(rampart), "rampart_tower": solid_prop(rampart_tower), "gatehouse": solid_prop(gatehouse), "gate_broken": solid_prop(lambda: gatehouse(True)), "rubble": solid_prop(rubble),
    "barrier": solid_prop(stone_barrier), "pier": solid_prop(pier),
})
