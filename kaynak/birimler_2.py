# Elfler, olumsuzler ve cuceler.

def elf2(name, **options):
    f = man(name, **{"s": 1.02, "b": .95, "m": .92, "torso": "leafcloth", "upper": "mosscloth", "fore": "leather", "thigh": "greencloth", "skin": "elfskin", "robed": True, **options})
    collar(f, options.get("torso", "leafcloth"), "gold")
    face(f, "elf")
    hair(f)
    return f


def leaf_skirt(f, mats=("leafcloth", "mosscloth"), rows=2, length=.34, count=13, flare=.07):
    """Yaprak yaprak dilimlenmis etek."""
    s, w = f.s, leg_blend(f)
    ring = around(f, f.hz + .07 * f.s, .014, count * 2)
    for row in range(rows):
        for i in range(count):
            p = ring[(i * 2 + row) % (count * 2)]
            d = unit(np.array([p[0], p[1], 0]))
            t = np.array([-d[1], d[0], 0])
            l = length * (1 - .26 * row) * s

            def leaf(u, v, p=p, d=d, t=t, l=l, row=row):
                wide = math.sin(math.pi * min(1, .16 + v * .84)) ** .7 * (1 - v ** 6)
                return p + d * (flare * s * v + .010 * s * row + .012 * s * math.sin(v * 3)) + t * (u - .5) * .120 * s * wide - np.array([0, 0, l * v]) + d * abs(u - .5) * -.02 * s
            f.hard(cloth(leaf, 5, 7, .006 * s), mats[(i + row) % len(mats)], "hips", weights=w)


def elffighter():
    f = elf2("elffighter", torso="leafcloth", upper="greenscale", fore="leather")
    cuirass(f, "greenscale", "gold", .012, ridge=False)
    leaf_skirt(f)
    panel(f, .06, -.42, (.075, .09))
    band(f, f.hz + .075, "leather", .045)
    pauldrons(f, "bronze", "gold", .94, 3)
    limb_guard(f, "fore", "bronze", "gold", r=(.047, .035))
    limb_guard(f, "shin", "bronze", "gold")
    scabbard(f, "L", .62, "leather", "gold")
    sword(f, length=.86, width=.023, mat="brightsteel")
    shield(f, "leaf", .95, rim="gold")
    return f


def elfhero():
    f = elf2("elfhero", s=1.04, m=.98, torso="mail", upper="mail", fore="mail")
    helm(f, "elven", "brightsteel", "gold", mail=None)
    cuirass(f, "brightsteel", "gold", .016)
    leaf_skirt(f, ("leafcloth", "greenscale"), 2, .40, 14)
    panel(f, .06, -.50, (.085, .10), emblem=None)
    band(f, f.hz + .08, "gold", .04, buckle="gem")
    pauldrons(f, "brightsteel", "gold", 1.10, 3)
    limb_guard(f, "fore", "brightsteel", "gold", r=(.049, .037))
    limb_guard(f, "shin", "brightsteel", "gold")
    cape(f, "Team", 1.02, .18, .28)
    scabbard(f, "L", .74, "leafcloth", "gold")
    longsword(f, length=1.02, width=.026)
    shield(f, "leaf", 1.05, rim="gold", emblem=STAR)
    return f


def elfchampion():
    f = elf2("elfchampion", s=1.07, m=1.02, torso="mail", upper="mail", fore="mail")
    helm(f, "elven", "silver", "gold", mail=None)
    horsetail(f, "Team", .36)
    cuirass(f, "silver", "gold", .020)
    gorget(f, "silver")
    leaf_skirt(f, ("silver", "leafcloth"), 2, .44, 14, .09)
    panel(f, .06, -.56, (.09, .11), emblem=None)
    band(f, f.hz + .08, "gold", .05, buckle="gem")
    medallion(f, "gold", "greenfire", .36)
    pauldrons(f, "silver", "gold", 1.26, 3)
    limb_guard(f, "fore", "silver", "gold", r=(.051, .039))
    limb_guard(f, "shin", "silver", "gold")
    cape(f, "Team", 1.14, .20, .34)
    longsword(f, length=1.24, width=.030, mat="silver")
    two_hands(f, UP, -.10)
    return f


def elfcaptain():
    f = elf2("elfcaptain", s=1.04, m=.98, torso="mail", upper="mail", fore="mail")
    circlet(f, "gold", "gem")
    cuirass(f, "bronzescale", "gold", .016, ridge=False)
    leaf_skirt(f, ("leafcloth", "mosscloth"), 2, .42, 14)
    panel(f, .06, -.52, (.09, .11), emblem=None)
    band(f, f.hz + .08, "leather", .05, buckle="gold")
    cape(f, "Team", 1.12)
    mantle(f, "leafcloth", "gold", .16, dag=.026)
    pauldrons(f, "bronze", "gold", 1.05, 3)
    limb_guard(f, "shin", "bronze", "gold")
    limb_guard(f, "fore", "bronze", "gold", r=(.048, .036))
    quiver(f, "leather_dark")
    longsword(f, length=.98, width=.026, mat="brightsteel")
    recurve(f, size=.70, mat="wood_dark")
    return f


def elfmarshal():
    f = elf2("elfmarshal", s=1.07, m=1.02, torso="mail", upper="mail", fore="mail")
    crown(f, "gold", 9, .085)
    cuirass(f, "goldscale", "gold", .020, ridge=False)
    gorget(f, "gold")
    leaf_skirt(f, ("gildcloth", "leafcloth"), 2, .46, 14, .09)
    panel(f, .06, -.58, (.10, .12), emblem=None)
    band(f, f.hz + .08, "gold", .055, buckle="greenfire")
    medallion(f, "gold", "greenfire", .36, .036)
    cape(f, "Team", 1.20, .24, .38)
    fur_collar(f, "leaf2", "leaf", .95, 130, drop=.03)
    pauldrons(f, "goldscale", "gold", 1.24, 3)
    limb_guard(f, "shin", "gold", "brightsteel")
    limb_guard(f, "fore", "gold", "brightsteel", r=(.050, .038))
    halberd(f, reach=1.06, tail=.84, kind="glaive", mat="silver", wood="wood_dark")
    two_hands(f, SHAFT, .23)
    back_banner(f, 1.0, "Team", STAR, "gold")
    return f


def elfarcher():
    f = elf2("elfarcher", robed="female", b=.90, m=.84, upper="linen")
    leaf_skirt(f, ("mosscloth", "leafcloth"), 2, .32, 12)
    panel(f, .06, -.36, (.065, .075))
    band(f, f.hz + .075, "leather", .04)
    baldric(f, "leather", r=.013)
    quiver(f)
    mantle(f, "Team", None, .13, dag=.024)
    limb_guard(f, "fore", "leather_dark", "gold", r=(.044, .033))
    limb_guard(f, "shin", "leather", "gold", knee=False)
    recurve(f, size=.88)
    arrow_hand(f)
    return f


def elfranger():
    f = elf2("elfranger", torso="mosscloth", upper="greencloth")
    hood(f, "mosscloth")
    cuirass(f, "leather", "bronze", .010, ridge=False)
    leaf_skirt(f, ("greencloth", "mosscloth"), 2, .36, 13)
    panel(f, .06, -.40, (.07, .08), trim="bronze")
    band(f, f.hz + .075, "leather_dark", .05)
    cape(f, "greencloth", 1.08, .19, .30, ragged=True, trim=None)
    fur_collar(f, "leaf", "leaf2", .85, 90, drop=.05)
    quiver(f, "leather_dark")
    scabbard(f, "L", .60)
    limb_guard(f, "fore", "leather_dark", "bronze", r=(.046, .034))
    limb_guard(f, "shin", "leather_dark", "bronze", knee=False)
    recurve(f, size=.92, mat="wood_dark", inlay="bronze")
    arrow_hand(f)
    return f


def elfmarksman():
    f = elf2("elfmarksman", robed="female", b=.92, m=.86, torso="leafcloth", upper="linen")
    cuirass(f, "greenscale", "gold", .010, ridge=False, abdomen=False)
    leaf_skirt(f, ("leafcloth", "Team"), 2, .36, 13)
    band(f, f.hz + .075, "gold", .035, buckle="gem")
    circlet(f, "gold", "gem")
    cape(f, "Team", .96)
    pauldrons(f, "bronze", "gold", .86, 2)
    quiver(f)
    limb_guard(f, "fore", "bronze", "gold", r=(.045, .034))
    limb_guard(f, "shin", "leather", "gold")
    recurve(f, size=1.00, mat="wood", inlay="gold")
    arrow_hand(f, head="silver")
    return f


def elfsharpshooter():
    f = elf2("elfsharpshooter", s=1.05, robed="female", b=.94, m=.90, torso="mail", upper="mail")
    helm(f, "elven", "silver", "gold", mail=None)
    cuirass(f, "silver", "gold", .012, ridge=False, abdomen=False)
    leaf_skirt(f, ("Team", "leafcloth"), 2, .42, 14, .09)
    band(f, f.hz + .08, "gold", .045, buckle="greenfire")
    cape(f, "Team", 1.12, .20, .34)
    fur_collar(f, "feather2", "white", .90, 110, drop=.04)
    pauldrons(f, "silver", "gold", 1.02, 3)
    quiver(f, "leather_dark")
    limb_guard(f, "fore", "silver", "gold", r=(.046, .035))
    limb_guard(f, "shin", "silver", "gold")
    recurve(f, size=1.14, mat="white", inlay="gold", tips="gem")
    arrow_hand(f, head="gem", glow="gem")
    return f


def elf_mystic(name, rank, main, trim, orb, dark=False):
    f = elf2(name, robed="female", b=.90, m=.80, s=1.0 + .02 * rank, torso=main, upper=main, fore=main, thigh=main)
    robe(f, main, trim, 12 + rank, .88, .15 + .02 * rank)
    sleeves(f, main, .078 + .012 * rank, trim)
    panel(f, .36, -.74, (.060, .095), emblem=None, trim=trim)
    band(f, f.hz + .09, trim, .03 + .008 * rank, buckle=orb)
    if dark:
        circlet(f, trim, orb)
    else:
        leaf_wreath(f, ("leaf", "leaf2") if rank < 3 else ("leaf2", "gold"), 16 + 5 * rank, .9 + .12 * rank)
    if rank > 1:
        mantle(f, "Team", trim, .14 + .02 * rank, dag=.022)
        cape(f, "Team", 1.02 + .06 * rank, .18 + .02 * rank, .26 + .04 * rank, trim=trim)
        medallion(f, trim, orb, .34)
    if rank > 2 and not dark:
        antlers(f, "gold", .82)
    if rank > 2:
        # Kelebek kanadi gibi isikli tul
        for x in (1, -1):
            for lift, size in ((.30, .62), (-.05, .44)):
                wing = lambda u, v, x=x, lift=lift, size=size: np.array([x * (.05 + size * v * (1 - .25 * u)), .15 + .08 * v, f.hz + .34 + lift * v + (u - .5) * size * .8 * math.sin(math.pi * min(1, v * .85 + .12))]) * [1, 1, 1]
                f.hard(cloth(wing, 6, 8, .004), "ghost" if not dark else "ghost2", "cape")
    if dark:
        staff(f, orb=orb, claw=trim, reach=.90 + .06 * rank)
    else:
        tree_staff(f, orb=orb, reach=.86 + .06 * rank, size=.9 + .15 * rank)
    magic_hand(f, orb=orb)
    return f


def elf_rider(name, rank):
    f = rider(name, s=.92 + .02 * rank, b=.94, m=.90 + .03 * rank, torso="leafcloth" if rank == 1 else "mail", upper="linen" if rank == 1 else "mail", fore="leather", thigh="greencloth", skin="elfskin", robed=True)
    collar(f, "leafcloth", "gold")
    face(f, "elf", tris=2800)
    hair(f)
    if rank > 1:
        helm(f, "elven", ("bronze", "silver")[rank - 2], "gold", mail=None)
    horse(f, ("horse", "horse_white", "horse_grey")[rank - 1], ("blond", "white", "white")[rank - 1], armor=rank > 2)
    if rank > 2:
        caparison(f, "Team", "gold", .26)
    cuirass(f, ("greenscale", "bronzescale", "silver")[rank - 1], "gold", .012 + .003 * rank, ridge=False)
    skirt(f, "leafcloth", .18, .05, 8, trim="gold")
    pauldrons(f, ("bronze", "bronze", "silver")[rank - 1], "gold", .86 + .12 * rank, 1 + rank)
    cape(f, "Team", .66 + .05 * rank)
    quiver(f)
    limb_guard(f, "shin", "leather" if rank == 1 else "bronze" if rank == 2 else "silver", "gold")
    if rank == 3:
        halberd(f, reach=1.05, tail=.6, kind="glaive", mat="silver")
    else:
        sword(f, length=.84 + .06 * rank, width=.022, mat="brightsteel")
    recurve(f, size=.52 + .04 * rank)
    return f


def wose2(rank):
    k = rank - 1
    f = man("wose", s=1.24 + .09 * k, b=1.10 + .06 * k, m=1.22 + .08 * k, leg=.88, arm=1.2, torso="bark", skin="bark", thigh="bark", shin="bark", boot="bark", bump=(.034 + .006 * k, 15), tris=5200)
    face(f, "troll", hs=1.18 + .03 * k, skin="bark")
    rnd = random.Random(12 + rank)
    tones = (("leaf", "leaf2"), ("leaf2", "leaf3", "leaf"), ("leaf", "leaf4", "leaf3"))[k]

    def foliage(at, spread, count, size, bone, parts):
        for _ in range(count):
            d = unit(np.array([rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(.25, .8)]))
            o = at + d * spread * rnd.uniform(.35, 1)
            e = unit(d + np.array([rnd.uniform(-.7, .7), rnd.uniform(-.7, .7), rnd.uniform(-.6, .4)]))
            parts[rnd.choice(tones)].append(blade([(0, .008 * size), (.045 * size, .034 * size), (.115 * size, .0006)], .003, o, e, np.cross(e, d) + 1e-3))
    for x in (1, -1):
        bone = "arm" + ("L" if x > 0 else "R")
        at, parts = f.bind[bone], {t: [] for t in tones}
        for i in range(4 + k):
            d = unit([x * rnd.uniform(.2, .9), rnd.uniform(-.4, .7), rnd.uniform(.6, 1.1)])
            e = at + d * rnd.uniform(.26, .46) * (1 + .12 * k)
            f.hard(tube([at + d * .02, at + d * .15 + [0, .02, .01], e], [.044, .026, .008], 7), "bark", "chest")
            foliage(e, .15, 26, 1.0, "chest", parts)
        for t, items in parts.items():
            if items:
                f.hard(merge(*items), t, "chest")
    parts = {t: [] for t in tones}
    top = f.c + np.array([0, .05, .16])
    for i in range(7):
        a = i * math.tau / 7
        f.hard(tube([f.c + np.array([math.cos(a) * .06, .04 + math.sin(a) * .06, .08]), top + np.array([math.cos(a) * .15, math.sin(a) * .15, .08 + .03 * (i % 3)])], [.026, .006], 6), "bark", "head")
    foliage(top + [0, 0, .06], .24 + .03 * k, 120 + 20 * k, 1.05, "head", parts)
    for t, items in parts.items():
        if items:
            f.hard(merge(*items), t, "head")
    f.hard(merge(*[tube([f.c + np.array([x, -.10, -.09]), f.c + np.array([x * 1.4, -.14, -.2 - abs(x) * .6]), f.c + np.array([x * 1.2, -.11, -.34 - .06 * k])], [.022, .016, .002], 5) for x in (-.06, -.042, -.024, -.006, .012, .030, .048, .062)]), "leaf" if rank < 3 else "white", "head")
    for side, x in (("L", 1), ("R", -1)):
        foot = f.bind["foot" + side]
        for i in range(6):
            a = i * math.tau / 6
            d = np.array([math.cos(a), math.sin(a), 0])
            f.hard(tube([foot + [0, 0, .06], foot + d * .12 - [0, 0, .06], foot + d * .23 - [0, 0, foot[2] - .01]], [.05, .032, .006], 6), "bark", "foot" + side)
    panel(f, .30, -.30, (.09, .10), trim="gold" if rank > 1 else None)
    baldric(f, "leaf", r=.020, buckle=None)
    if rank > 1:
        for i in range(6 + 4 * k):
            a = rnd.uniform(-1.2, 1.2)
            z = f.hz + rnd.uniform(.05, .5)
            y = f.surface_y(math.sin(a) * .16, z, i % 2 == 0)
            if not np.isnan(y):
                f.hard(lathe([(.012, -.012), (.045, .0), (.040, .012), (.001, .022)], (math.sin(a) * .16, float(y), z), (0, -1 if i % 2 == 0 else 1, .5), 10), "leather" if i % 3 else "lip", "chest")
    if rank > 2:
        antlers(f, "bark", 1.5)
        medallion(f, "gold", "greenfire", .36, .05)
    for side in "LR":
        fist(f, side, mat="bark")
        t = f.pose()["hand" + side][1]
        for i in range(4):
            o = t + np.array([(i - 1.5) * .04, -.08, .01])
            f.hard(tube([o, o + [0, -.09, .02], o + [0, -.17, -.05]], [.020, .013, .002], 6), "bark", "hand" + side, True)
    return f


# ------------------------------------------------------------------ olumsuzler

def skeleton2(name, rank, blade_=False):
    f = undead(name, s=1.0 + .035 * (rank - 1), b=.95 + .05 * (rank - 1))
    metal = ("rust", "darksteel", "blacksteel")[rank - 1]
    if blade_:
        hood(f, "rag", 0, cowl=True)
    elif rank == 1:
        helmet(f, "norman", "rust", "bronze")
    elif rank == 2:
        helm(f, "barbute", "rust", "bronze", mail="darkmail")
    else:
        helm(f, "spiked", "blacksteel", "gold", mail="darkmail")
        crown(f, "gold", 9, .06)
    skirt(f, "rag" if rank < 3 else "blackcloth", .28 + .06 * (rank - 1), .05, 9, .016, trim="bronze" if rank > 1 else None)
    panel(f, .06, -.36 - .05 * (rank - 1), (.08, .09), trim=None if rank < 3 else "bronze")
    band(f, f.hz + .06, "leather_dark", buckle="bone")
    if not blade_:
        pauldrons(f, metal, "bronze", 1.0 + .16 * (rank - 1), 2, spikes=2 * (rank > 1))
        limb_guard(f, "shin", metal, "bronze")
    if rank > 1:
        limb_guard(f, "fore", metal, "bronze", r=(.050, .038))
    if rank > 2 or blade_:
        cape(f, "Team" if rank > 2 else "rag", 1.02, .20, .30, ragged=True, trim=None)
    if rank > 2:
        cuirass(f, "blacksteel", "bronze", .018)
        faulds(f, "blacksteel", "bronze", 3, .16, .05)
        medallion(f, "bone", "eyeblue", .36, .035)
    strip_to_bones(f, "bone" if rank < 3 else "bone_old")
    if blade_:
        longsword(f, length=1.18, width=.030, mat="darksteel", guard="bronze")
        two_hands(f, UP, -.10)
    else:
        axe(f, length=.60 + .10 * (rank - 1), mat=("rust", "darksteel", "darksteel")[rank - 1], double=rank > 2, size=1 + .12 * (rank - 1))
        shield(f, "round" if rank < 3 else "kite", .92 + .06 * rank, rim=("rust", "bronze", "gold")[rank - 1], emblem=STAR if rank > 2 else None)
    return f


def bone_archer(name, rank):
    f = undead(name, s=1.0 + .03 * (rank - 1))
    skirt(f, "rag" if rank < 3 else "blackcloth", .28 + .06 * (rank - 1), .04, 9, .016)
    panel(f, .06, -.36, (.08, .09), trim=None)
    band(f, f.hz + .06, "leather_dark", buckle="bone")
    quiver(f, "leather_dark")
    if rank == 2:
        helm(f, "kettle", "rust", "bronze", mail=None)
    else:
        hood(f, "rag" if rank == 1 else "blackcloth")
    if rank > 1:
        baldric(f, "leather_dark", buckle="bone")
        pauldrons(f, ("rust", "blacksteel")[rank - 2], "bronze", .90 + .1 * rank, 2, spikes=rank - 1)
        limb_guard(f, "fore", ("rust", "blacksteel")[rank - 2], "bronze", r=(.046, .036))
    if rank > 2:
        cape(f, "Team", 1.0, ragged=True, trim=None)
        cuirass(f, "darkbrigandine", "bronze", .012, ridge=False)
        fur_collar(f, "black", None, .82, 80, drop=.05)
    strip_to_bones(f)
    recurve(f, size=.76 + .13 * (rank - 1), mat="bone_old", inlay=("rust", "bronze", "gold")[rank - 1])
    arrow_hand(f, head="darksteel", fletch="batwing" if rank > 1 else "rag", glow="greenfire" if rank > 2 else None)
    return f


def ghoul2(name, rank):
    k = rank - 1
    f = man(name, s=.98 + .08 * k, b=1.08 + .12 * k, m=1.05 + .14 * k, leg=.90, arm=1.14 + .03 * k, torso="ghoulskin", skin="ghoulskin", thigh="rag", shin="ghoulskin", boot="ghoulskin", stoop=26, belly=.0 + .35 * (rank == 2), bump=(.010 + .002 * k, 22))
    face(f, "orc", hs=1.06 + .05 * k)
    hair(f, "black", .14, 16 + 6 * k, bald=True)
    skirt(f, "rag", .24, .04, 8, .018)
    panel(f, .06, -.32, (.09, .10), trim=None)
    band(f, f.hz + .05, "leather_dark", .04, buckle="bone")
    tattoo(f, "#5a3a3a")
    for i in range(6 + k):
        o = np.array([0, float(np.nan_to_num(f.surface_y(0, f.hz + (.50 - i * .075), False), nan=.12)), f.hz + .50 - i * .075])
        l = 1 + .5 * k
        f.hard(tube([o - [0, .02, 0], o + np.array([0, .05, .02]) * l, o + np.array([0, .09, .06]) * l], np.array([.020, .013, .001]) * l, 6), "bone_old", "chest")
    if rank > 1:
        # Boynunda kemik kolye, sirtinda zincir
        for i in range(11):
            a = math.pi + (i - 5) * .27
            o = np.array([-math.sin(a) * .13 * f.b, math.cos(a) * .12, f.hz + (.44 + .05 * abs(i - 5) / 5) * f.s])
            f.hard(ball(o, np.array([.016, .014, .020]) * (1.5 if i == 5 else 1), 7, 5), "bone", "chest")
        limb_guard(f, "fore", "rust", "darksteel", r=(.056, .046))
    if rank > 2:
        pauldrons(f, "bone_old", None, 1.2, 1, spikes=4)
        for side in "LR":
            for i in range(3):
                q = f.bind["fore" + side] + (f.bind["hand" + side] - f.bind["fore" + side]) * (.2 + .28 * i)
                f.hard(tube([q, q + [0, .06, .02], q + [0, .13, .07]], [.018, .012, .001], 6), "bone_old", "fore" + side)
    for side in "LR":
        fist(f, side)
        t = f.pose()["hand" + side][1]
        for i in range(4):
            o = t + np.array([(i - 1.5) * .024 * (1 + .2 * k), -.07, .01])
            l = 1 + .35 * k
            f.hard(tube([o, o + np.array([0, -.08, .02]) * l, o + np.array([0, -.17, -.05]) * l], np.array([.010, .008, .0008]) * l, 6), "bone", "hand" + side, True)
    return f


def ghost2_(name, rank, dark=False):
    main, second = ("ghost", "ghost2") if not dark else ("shade", "shade2")
    f = man(name, torso=main, skin=second, thigh=main, legs=False, s=1.0 + .05 * (rank - 1), m=.72, b=.9, pose={"armR": (-.35, -.75, -.55), "foreR": (.05, -.9, .35), "armL": (.35, -.75, -.55), "foreL": (-.05, -.9, .35)})
    skull(f, mat=main, eyes="eyeblue" if not dark else "eyered")
    hood(f, second, 1)
    skirt(f, main, .98 + .08 * (rank - 1), .10, 9, .03, .12)
    skirt(f, second, .62, .13, 7, .035, .10)
    cape(f, second, 1.25 + .06 * (rank - 1), .20, .34, ragged=True, trim=None)
    panel(f, .40, -.55, (.07, .06), trim=None)
    sleeves(f, main, .11, None, .16)
    if rank > 1:
        # Bilek ve boyunda kirik prangalar
        for side in "LR":
            a, b = f.bind["fore" + side], f.bind["hand" + side]
            f.hard(tube([a + (b - a) * .82, a + (b - a) * .98], .048, 12), "rust" if not dark else "blacksteel", "fore" + side)
            o = b.copy()
            for i in range(5):
                o = o + [0, .004, -.045]
                f.hard(tube([o + np.array([math.cos(t) * (.012 if i % 2 else .004), math.sin(t) * (.004 if i % 2 else .012), math.sin(t) * .02]) for t in np.linspace(0, math.tau, 9)], .005, 4), "darksteel", "fore" + side)
        fur_collar(f, second, None, .9, 60, drop=.05)
    if rank > 2:
        crown(f, "silver" if not dark else "blacksteel", 9, .10)
        pauldrons(f, "darksteel", "silver", 1.0, 2, spikes=2)
        medallion(f, "silver", "eyeblue" if not dark else "eyered", .34, .034)
    if dark:
        dagger(f, "R", .52 if rank > 2 else .42, "blacksteel")
        dagger(f, "L", .52 if rank > 2 else .42, "blacksteel")
    else:
        for side in "LR":
            fist(f, side, mat=second)
            t = f.pose()["hand" + side][1]
            for i in range(4):
                o = t + np.array([(i - 1.5) * .020, -.07, .01])
                f.hard(tube([o, o + [0, -.06, .015], o + [0, -.12, -.02]], [.008, .006, .0008], 5), main, "hand" + side, True)
    return f


def bat2(rank):
    f = bat()
    f.hards = [h for h in f.hards if h[4] != "elite"]
    if rank > 1:
        f.scale *= 1.18
        f.hards = [(v, n, t, {"batfur": "blackcloth", "batwing": "redcloth"}.get(m, m), b, w, c) for v, n, t, m, b, w, c in f.hards]
        for x in (1, -1):
            f.hard(tube([(x * .05, -.10, 1.49), (x * .09, -.13, 1.58), (x * .08, -.19, 1.64)], [.018, .012, .001], 6), "bone_old", "head")
        for i in range(18):
            a = i * math.tau / 18
            o = np.array([math.cos(a) * .10, -.03 + math.sin(a) * .095, 1.33])
            f.hard(tube([o, o + [math.cos(a) * .05, math.sin(a) * .05, -.05]], [.022, .002], 5), "white", "chest")
    return f


def corpse2(rank):
    f = man("corpse", s=1.0 + .04 * (rank - 1), torso="rag" if rank == 1 else "darkmail", upper="deadskin", fore="deadskin", thigh="brown", skin="deadskin", stoop=12, m=.92, bump=(.007, 22),
            pose={"armR": (-.25, -.75, -.62), "foreR": (.05, -1, .05), "armL": (.25, -.62, -.74), "foreL": (-.05, -1, -.12)})
    face(f)
    hair(f)
    skirt(f, "rag", .22, .04, 9, .018)
    panel(f, .40, -.10, (.09, .08), trim=None)
    band(f, f.hz + .06, "leather_dark", buckle="rust")
    if rank > 1:
        helm(f, "kettle", "rust", "darksteel", mail=None)
        pauldrons(f, "rust", None, 1.0, 1)
        limb_guard(f, "shin", "rust", None)
    # Sirta saplanmis ok ve kilic
    for x, z, l in ((.06, .36, .34), (-.05, .24, .30)):
        d = unit((x * 3, .9, .35))
        o = np.array([x, .09, f.hz + z])
        f.hard(tube([o, o + d * l], .006, 5), "wood", "chest")
        f.hard(plate(np.array([(-.014, -.05), (.014, -.05), (.011, .02), (-.011, .02)]), .002, .0004, rotation_between((0, 0, 1), d), o + d * (l - .02)), "Team", "chest")
    fist(f, "L")
    if rank > 1:
        cleaver(f, "R", .62, (0, -.7, .7), "rust", .8)
    else:
        fist(f, "R")
    return f


def dark_mage(name, rank):
    """1 cirak, 2 buyucu; onder: olum cagiran 2, lich 3."""
    leader = name in ("necromancer", "lich")
    cloth_ = {"adept": "stealth", "darksorcerer": "blackcloth", "necromancer": "purple", "lich": "blackcloth"}[name]
    lich = name == "lich"
    f = man(name, s=1.0 + .025 * (rank - 1), m=.86, b=.98, torso=cloth_, thigh=cloth_, shin="darkcloth", skin="bone" if lich else "deadskin" if leader else "skin", robed=True)
    if lich:
        skull(f, 1.05, "eyegreen", "bone_old")
        beard_ = None
    else:
        face(f)
        hair(f)
        beard(f)
    trim = {"adept": None, "darksorcerer": "bronze", "necromancer": "gold", "lich": "gold"}[name]
    if name in ("adept", "necromancer"):
        hood(f, cloth_)
    collar(f, cloth_, trim)
    robe(f, cloth_, trim, 11 + rank, .88, .15 + .02 * rank)
    sleeves(f, cloth_, .080 + .012 * rank, trim)
    panel(f, .40, -.74, (.065, .10), trim=trim)
    band(f, f.hz + .09, "leather_dark", .045, buckle="bone")
    bundle(f, .06, "bone" if rank > 1 else "leather", 3)
    if rank > 1:
        cape(f, "darkcloth", 1.14, .20, .32, ragged=True, trim=None)
        mantle(f, "Team", trim, .15, dag=.030)
    if leader:
        crown(f, "bronze" if not lich else "gold", 9, .10)
        pauldrons(f, "bone", "bone_old", 1.0 + .12 * lich, 1, spikes=4)
        shoulder_beast(f, "skull", "bone", .85)
    if lich:
        medallion(f, "gold", "greenfire", .34, .044)
        for i in range(5):
            a = math.pi * (.15 + .175 * i)
            o = f.c + np.array([math.cos(a) * .30, .22, .02 + math.sin(a) * .26])
            f.hard(ball(o, .024, 8, 6), "greenfire", "cape")
    staff(f, orb="greenfire", claw="bone" if rank > 1 else "bone_old", reach=.80 + .07 * rank)
    if name in ("darksorcerer", "lich"):
        tome(f, "L", "velvet", "bone", "greenfire")
    else:
        magic_hand(f)
    return f


# ------------------------------------------------------------------ cuceler

def dwarf2(name, torso="mail", plate_mat="steel", helm_=None, trim="bronze", hatless=False, **options):
    f = man(name, **{"s": .90, "b": 1.38, "m": 1.28, "leg": .70, "arm": .86, "torso": torso, "thigh": "brown", "shin": "leather_dark", "belly": .35, "scale": .80, "robed": True, **options})
    face(f, "dwarf", hs=1.14)
    hair(f)
    beard(f)
    if helm_:
        helm(f, helm_, plate_mat, trim, mail=None)
    skirt(f, "mail" if "mail" in torso else torso if torso not in ("skin",) else "leather", .24, .045, 8)
    panel(f, .05, -.32, (.10, .11), trim=trim)
    band(f, f.hz + .075, "leather", .065, buckle=trim)
    limb_guard(f, "shin", plate_mat, trim, r=(.062, .048))
    return f


def dwarffighter():
    f = dwarf2("dwarffighter", helm_="sallet")
    cuirass(f, "darkbrigandine", "bronze", .020, ridge=False)
    pauldrons(f, "steel", "bronze", 1.12, 2)
    limb_guard(f, "fore", "leather_dark", "bronze", r=(.056, .044))
    axe(f, length=.50, double=True)
    shield(f, "round", 1.0, rim="steel")
    return f


def steelclad():
    f = dwarf2("steelclad", plate_mat="steel", helm_="barbute", trim="gold", s=.93)
    cuirass(f, "steel", "gold", .026)
    gorget(f)
    faulds(f, "steel", "gold", 3, .16, .05)
    pauldrons(f, "steel", "gold", 1.32, 3)
    limb_guard(f, "fore", "steel", "gold", r=(.060, .048))
    fur_collar(f, "wolf", None, .95, 80, drop=.06)
    axe(f, length=.60, double=True, size=1.15)
    shield(f, "round", 1.10, rim="gold", emblem=STAR)
    return f


def runemaster():
    f = dwarf2("runemaster", plate_mat="bluesteel", helm_="dragon", trim="gold", s=.97, b=1.44)
    cuirass(f, "bluesteel", "gold", .030)
    gorget(f, "bluesteel")
    faulds(f, "bluesteel", "gold", 4, .20, .06)
    pauldrons(f, "bluesteel", "gold", 1.50, 3)
    limb_guard(f, "fore", "bluesteel", "gold", r=(.064, .052))
    cape(f, "Team", .84, .24, .30)
    # Zirhta parlayan runlar
    for x, z in ((-.09, .34), (.09, .34), (-.07, .20), (.07, .20)):
        surface_line(f, [(x - .018, z + .035), (x, z), (x + .018, z + .035), (x, z + .010), (x, z - .035)], .0055, "gem", flat=.8, lift=.010, steps=2)
    axe(f, length=.70, double=True, size=1.42, mat="bluesteel")
    two_hands(f, UP, .22)
    return f


def dwarflord():
    f = dwarf2("dwarflord", helm_="winged", trim="gold", s=.95)
    cuirass(f, "steel", "gold", .026)
    gorget(f)
    faulds(f, "steel", "gold", 3, .16, .05)
    cape(f, "Team", .84)
    fur_collar(f, "white", "wolf2", 1.0, 120, drop=.05)
    pauldrons(f, "steel", "gold", 1.32, 3)
    limb_guard(f, "fore", "steel", "gold", r=(.058, .046))
    medallion(f, "gold", "gem", .22, .04)
    axe(f, length=.62, double=True, mat="brightsteel", size=1.2)
    shield(f, "round", 1.08, rim="gold", emblem=STAR)
    return f


def dwarfking():
    f = dwarf2("dwarfking", plate_mat="brightsteel", trim="gold", s=1.0, b=1.46)
    crown(f, "gold", 10, .10)
    cuirass(f, "goldscale", "gold", .030, ridge=False)
    gorget(f, "gold")
    faulds(f, "brightsteel", "gold", 4, .20, .06)
    cape(f, "Team", .92, .28, .36)
    fur_collar(f, "white", "wolf2", 1.15, 160, drop=.04)
    pauldrons(f, "brightsteel", "gold", 1.50, 3)
    shoulder_beast(f, "ram", "gold", 1.05)
    limb_guard(f, "fore", "brightsteel", "gold", r=(.062, .050))
    warhammer(f, length=.76, size=1.55, mat="brightsteel", trim="gold")
    two_hands(f, UP, .22)
    back_banner(f, .95, "Team", STAR, "gold")
    return f


def rifle(f, size=1.0, kind=1):
    direction = (.30, -1, .30)
    g, _ = fist(f, "R", direction)
    d = unit(direction)
    up = unit(np.array([0, 0, 1]) - d * d[2])
    s = size
    f.hard(tube([g - d * .30 * s, g - d * .12 * s, g + d * .04 * s, g + d * .36 * s], np.array([.036, .025, .023, .019]) * s, 8, flat=1.5), "wood", "handR", True)
    length = (.72, .86, .96)[kind - 1] * s
    b = g + up * .030 * s
    f.hard(tube([b + d * .02 * s, b + d * length], np.array([.0190, .0175]) * s * (1 + .22 * (kind - 1)), 11), "darksteel" if kind < 3 else "blacksteel", "handR", True)
    for t in (.25, .5, .75):
        f.hard(tube([b + d * length * t, b + d * (length * t + .022)], .0235 * s * (1 + .2 * (kind - 1)), 11), "gold" if kind > 1 else "bronze", "handR", True)
    if kind < 3:
        f.hard(lathe([(.018 * s, 0), (.030 * s, .02), (.027 * s, .05), (.015 * s, .052)], b + d * (length - .03), d, 14), "bronze" if kind == 1 else "gold", "handR", True)
    else:
        # Ejder agizli namlu
        m = b + d * length
        x = np.cross(d, up)
        for k, l in ((1, .11), (-1, .085)):
            f.hard(tube([m - d * .06, m + up * .018 * k, m + d * l + up * .034 * k], [.030, .028, .006], 8), "gold", "handR", True)
        for k in (1, -1):
            f.hard(ball(m + up * .034 + x * .024 * k, .009, 7, 5), "ember", "handR", True)
            f.hard(tube([m + up * .03 + x * .03 * k - d * .03, m + up * .07 + x * .05 * k - d * .12], [.012, .001], 6), "gold", "handR", True)
        f.hard(ball(m + d * .03, .020, 8, 6), "ember", "handR", True)
    f.hard(tube([b + d * .06 * s + up * .012, b + d * .02 * s + up * .055 * s], np.array([.010, .007]) * s, 6), "gold", "handR", True)
    two_hands(f, direction, .24 * s)


def dwarf_hat(f, mat="leather_dark", feather="Team"):
    s, c = f.hs, f.c + np.array([0, .02, .055]) * f.hs
    brim = lambda u, v: c + np.array([math.cos(u * math.tau) * (.100 + .105 * v), math.sin(u * math.tau) * (.112 + .105 * v), .012 + .045 * v * abs(math.cos(u * math.tau)) ** 2]) * s
    f.hard(cloth(brim, 33, 4, .012 * s), mat, "head")
    f.hard(lathe([(.106, 0), (.103, .055), (.086, .095), (.001, .103)], c, sides=20, flat=1.10), mat, "head")
    f.hard(tube([c + np.array([0, 0, .006]) * s, c + np.array([0, 0, .028]) * s], .1085 * s, 18), "bronze", "head")
    f.hard(tube([c + np.array([.09, .02, .03]) * s, c + np.array([.13, .09, .11]) * s, c + np.array([.12, .20, .10]) * s], np.array([.008, .024, .002]) * s, 7, flat=.35), feather, "head")


def gunner(name, rank):
    metal = ("leather_dark", "darksteel", "blacksteel")[rank - 1]
    f = dwarf2(name, torso=("leather", "darkbrigandine", "darkmail")[rank - 1], plate_mat=metal, trim=("bronze", "bronze", "gold")[rank - 1], s=.90 + .03 * (rank - 1), pose={"foreR": (.28, -.92, .20)})
    if rank == 1:
        dwarf_hat(f)
    elif rank == 2:
        helm(f, "kettle", "darksteel", "bronze", mail=None)
        cuirass(f, "darksteel", "bronze", .022)
    else:
        helm(f, "dragon", "blacksteel", "gold", mail=None)
        cuirass(f, "blacksteel", "gold", .028)
        gorget(f, "blacksteel")
        faulds(f, "blacksteel", "gold", 3, .16, .05)
        cape(f, "Team", .80)
    pauldrons(f, metal, "bronze" if rank < 3 else "gold", 1.05 + .14 * (rank - 1), 1 + rank)
    baldric(f, "leather", buckle="bronze")
    # Barutluk kayisi
    for i in range(6):
        t = i / 5
        x, z = (.105 - .21 * t) * f.b * f.s, f.hz + (.46 - .32 * t) * f.s
        y = float(np.nan_to_num(f.surface_y(x, z), nan=-.14)) - .034
        f.hard(tube([(x, y, z + .02), (x, y, z - .028)], [.011, .013], 7), "bone" if i % 2 else "bronze", "chest")
    bundle(f, count=3)
    limb_guard(f, "fore", "leather_dark" if rank == 1 else metal, "bronze", r=(.056, .044))
    rifle(f, 1.0 + .06 * (rank - 1), rank)
    return f


def dwarf_guard(name, rank):
    metal = ("steel", "steel", "brightsteel")[rank - 1]
    trim = ("bronze", "gold", "gold")[rank - 1]
    f = dwarf2(name, plate_mat=metal, helm_=("kettle", "bascinet", "visor")[rank - 1], trim=trim, s=.91 + .03 * (rank - 1), b=1.40 + .04 * (rank - 1))
    cuirass(f, metal, trim, .024 + .003 * rank)
    gorget(f, metal)
    if rank > 1:
        faulds(f, metal, trim, 2 + rank, .12 + .03 * rank, .06)
        crest(f, "Team", .08 + .02 * rank)
    pauldrons(f, metal, trim, 1.20 + .16 * (rank - 1), 3)
    limb_guard(f, "fore", metal, trim, r=(.058, .046))
    if rank > 2:
        cape(f, "Team", .80)
        shoulder_beast(f, "lion", "gold", 1.0)
    halberd(f, reach=.92 + .06 * rank, tail=.55, kind="pike" if rank < 3 else "halberd", mat=metal, team=rank > 1)
    shield(f, "tower", .98 + .08 * rank, rim=("darksteel", "steel", "gold")[rank - 1], emblem=STAR)
    return f


def dwarf_mad(name, rank):
    f = man(name, s=.90 + .04 * (rank - 1), b=1.40, m=1.42 + .08 * (rank - 1), leg=.70, arm=.88, torso="skin", upper="skin", fore="skin", thigh="brown", shin="leather_dark", belly=.30, scale=.80)
    face(f, "dwarf", hs=1.14)
    hair(f)
    beard(f)
    tattoo(f, "#2f4f6a", 3 + rank)
    skirt(f, "leather", .24, .05, 8)
    panel(f, .05, -.32, (.10, .11), trim=None)
    band(f, f.hz + .07, "leather_dark", .08, buckle="rust")
    baldric(f, "leather_dark", r=.022)
    baldric(f, "leather_dark", x=-1, r=.022, buckle="bone")
    limb_guard(f, "fore", "leather_dark", "bronze", r=(.058, .046))
    limb_guard(f, "shin", "leather_dark", "bronze", r=(.062, .048), knee=False)
    if rank > 1:
        fur_collar(f, "wolf", "wolf2", 1.05, 120, drop=.04)
        pauldrons(f, "rust", "darksteel", 1.10, 1, spikes=3)
        bundle(f, .04, "bone", 3)
    axe(f, "R", .42 + .08 * (rank - 1), size=1 + .2 * (rank - 1), double=rank > 1)
    axe(f, "L", .42 + .08 * (rank - 1), size=1 + .2 * (rank - 1), double=rank > 1)
    return f


def gryphon_base(name, rank):
    f = rider(name, 1.16, s=.72 + .03 * (rank - 1), b=1.36, m=1.28, leg=.72, arm=.86, torso="mail", scale=.74 + .02 * (rank - 1), robed=True)
    face(f, "dwarf", hs=1.14, tris=2600)
    hair(f)
    beard(f)
    helm(f, ("sallet", "winged", "winged")[rank - 1], ("steel", "steel", "brightsteel")[rank - 1], "bronze" if rank == 1 else "gold", mail=None)
    z = f.bind["mbody"][2]
    coat, pale = (("feather", "feather2"), ("wolf2", "white"), ("gildfeather", "white"))[rank - 1]
    g = f.soft(voxel=.021, tris=3000, blend=.06, bump=(.012, 24))
    g.ell((0, .10, z), (.17, .44, .20), coat, "mbody")
    g.ell((0, -.32, z + .04), (.185, .20, .23), pale, "mbody")
    g.ell((0, .42, z), (.175, .19, .19), coat, "mbody")
    f.bone("mneck", (0, -.42, z + .14), "mbody")
    f.bone("mhead", (0, -.62, z + .48), "mneck")
    g.cap((0, -.40, z + .10), (0, -.62, z + .46), .16, .10, pale, "mneck")
    g.ell((0, -.67, z + .50), (.088, .115, .092), pale, "mhead")
    f.hard(tube([(0, -.75, z + .51), (0, -.86, z + .50), (0, -.92, z + .44), (0, -.915, z + .37)], [.052, .042, .024, .001], 9), "gold", "mhead")
    f.hard(tube([(0, -.75, z + .455), (0, -.85, z + .435)], [.030, .010], 7), "bronze", "mhead")
    for x in (1, -1):
        f.hard(ball((x * .068, -.735, z + .535), .017, 9, 7), "eyegold", "mhead")
        f.hard(tube([(x * .05, -.62, z + .575), (x * .075, -.56, z + .66)], [.026, .001], 6, flat=.5), coat, "mhead")
    rnd, quills = random.Random(2), []
    for i in range(100):
        a, t = rnd.uniform(0, math.tau), rnd.random()
        q = np.array([0, -.40 - .24 * t, z + .12 + .36 * t])
        d = np.array([math.cos(a), -math.sin(a) * .6, math.sin(a)])
        quills.append(blade([(0, .010), (.05, .024), (.13, .002)], .004, q + d * (.165 - .06 * t), unit(d * .5 + [0, .5, -.7]), np.cross(d, (0, 1, 0))))
    f.hard(merge(*quills), pale, "mneck")
    four_legs(f, z - .04, .115, (-.32, .38), z - .04, (coat, "gold"), (.078, .042, .030), claws=True)
    f.bone("tail", (0, .58, z + .06), "mbody")
    g.cap((0, .56, z + .06), (0, .95, z - .02), .030, .020, coat, "tail")
    g.ell((0, 1.0, z - .02), (.05, .09, .05), "leather_dark", "tail")
    f.s, keep = 1.0, f.s
    wings(f, 1.05 + .07 * (rank - 1), coat, pale, "mbody", (.13, -.10, z + .14), True, .85)
    f.s = keep
    tack(f, z, (.19, .215), "Team", .15 + .1 * (rank - 1))
    if rank > 1:
        f.hard(lathe([(.205, -.02), (.195, .06), (.15, .12), (.05, .16), (.001, .165)], (0, -.36, z + .05), (0, -.95, .15), 18, 1.15), "steel" if rank == 2 else "brightsteel", "mbody")
        cape(f, "Team", .60, ragged=rank == 2)
    cuirass(f, "steel" if rank < 3 else "goldscale", "bronze" if rank == 1 else "gold", .02)
    pauldrons(f, "steel" if rank < 3 else "brightsteel", "gold" if rank > 1 else "bronze", 1.1 + .12 * (rank - 1), 2)
    if rank == 1:
        axe(f, length=.55)
    elif rank == 2:
        warhammer(f, length=.62, size=1.2)
    else:
        halberd(f, reach=1.0, tail=.5, kind="glaive", mat="brightsteel")
        back_banner(f, .8)
    fist(f, "L")
    return f


def thief2(name, rank):
    f = soldier(name, s=.98 + .02 * rank, b=.94, m=.90, torso="leather" if rank == 1 else "darkbrigandine", upper="stealth", fore="leather_dark", thigh="stealth", stoop=6, robed="female" if rank != 2 else True)
    face(f)
    hair(f)
    if rank == 2:
        beard(f)
        dwarf_hat(f, "leather_dark", "Team")
    else:
        hood(f, "stealth" if rank == 1 else "blackcloth")
    skirt(f, "stealth", .24, .05, 8)
    panel(f, .06, -.32, (.07, .08), trim=None if rank == 1 else "bronze")
    band(f, f.hz + .07, "leather", .05)
    baldric(f, "leather_dark", r=.014)
    bundle(f, count=3)
    cape(f, "Team" if rank > 1 else "stealth", .86 + .06 * rank, ragged=rank == 3, trim=None)
    limb_guard(f, "fore", "leather_dark", "bronze", r=(.046, .036))
    limb_guard(f, "shin", "leather_dark", None, knee=False)
    if rank > 1:
        pauldrons(f, "leather_dark", "bronze", .92, 2)
    if rank > 2:
        cuirass(f, "darkscale", "bronze", .012, ridge=False)
        mantle(f, "blackcloth", "bronze", .14, dag=.03)
    for i in range(3 + rank):
        t = i / 5
        x, z = (.09 - .18 * t) * f.s, f.hz + (.46 - .30 * t) * f.s
        y = float(np.nan_to_num(f.surface_y(x, z), nan=-.11)) - .028
        f.hard(blade([(0, .007), (.03, .009), (.075, .0004)], .003, (x, y, z), (.25, -.05, -1)), "steel", "chest")
    if rank == 1:
        dagger(f, "R", .34)
        dagger(f, "L", .34)
    else:
        sword(f, "R", .66 if rank == 2 else .74, .020, (0, -.55, .85), "brightsteel" if rank == 2 else "blacksteel", "gold", (0, 0, 1))
        dagger(f, "L", .38)
    return f


UNITS_2 = {
    **{n: globals()[n] for n in ("elffighter", "elfhero", "elfchampion", "elfcaptain", "elfmarshal", "elfarcher", "elfranger", "elfmarksman", "elfsharpshooter", "dwarffighter", "steelclad", "runemaster", "dwarflord", "dwarfking")},
    "elfshaman": lambda: elf_mystic("elfshaman", 1, "leafcloth", "gold", "greenfire"), "elfdruid": lambda: elf_mystic("elfdruid", 2, "mosscloth", "bronze", "greenfire"), "elfshyde": lambda: elf_mystic("elfshyde", 3, "pearlcloth", "gold", "greenfire"),
    "elfsorceress": lambda: elf_mystic("elfsorceress", 2, "purple", "silver", "gem", True), "elfenchantress": lambda: elf_mystic("elfenchantress", 3, "velvet", "silver", "gem", True),
    "elfscout": lambda: elf_rider("elfscout", 1), "elfrider": lambda: elf_rider("elfrider", 2), "elfoutrider": lambda: elf_rider("elfoutrider", 3),
    "wose": lambda: wose2(1), "elderwose": lambda: wose2(2), "ancientwose": lambda: wose2(3),
    "skeleton": lambda: skeleton2("skeleton", 1), "revenant": lambda: skeleton2("revenant", 2), "draug": lambda: skeleton2("draug", 3), "deathblade": lambda: skeleton2("deathblade", 2, True),
    "skelarcher": lambda: bone_archer("skelarcher", 1), "boneshooter": lambda: bone_archer("boneshooter", 2), "banebow": lambda: bone_archer("banebow", 3),
    "ghoul": lambda: ghoul2("ghoul", 1), "necrophage": lambda: ghoul2("necrophage", 2), "ghast": lambda: ghoul2("ghast", 3),
    "ghost": lambda: ghost2_("ghost", 1), "wraith": lambda: ghost2_("wraith", 2), "spectre": lambda: ghost2_("spectre", 3), "shadow": lambda: ghost2_("shadow", 2, True), "nightgaunt": lambda: ghost2_("nightgaunt", 3, True),
    "bat": lambda: bat2(1), "bloodbat": lambda: bat2(2), "corpse": lambda: corpse2(1), "soulless": lambda: corpse2(2),
    "adept": lambda: dark_mage("adept", 1), "darksorcerer": lambda: dark_mage("darksorcerer", 2), "necromancer": lambda: dark_mage("necromancer", 2), "lich": lambda: dark_mage("lich", 3),
    "thunderer": lambda: gunner("thunderer", 1), "thunderguard": lambda: gunner("thunderguard", 2), "dragonguard": lambda: gunner("dragonguard", 3),
    "guardsman": lambda: dwarf_guard("guardsman", 1), "stalwart": lambda: dwarf_guard("stalwart", 2), "sentinel": lambda: dwarf_guard("sentinel", 3),
    "ulfserker": lambda: dwarf_mad("ulfserker", 1), "berserker": lambda: dwarf_mad("berserker", 2),
    "gryphon": lambda: gryphon_base("gryphon", 1), "gryphonmaster": lambda: gryphon_base("gryphonmaster", 2), "gryphonlord": lambda: gryphon_base("gryphonlord", 3),
    "thief": lambda: thief2("thief", 1), "rogue": lambda: thief2("rogue", 2), "shadowblade": lambda: thief2("shadowblade", 3),
}
