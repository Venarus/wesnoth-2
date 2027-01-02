# Yeni birimler: eskrimciler, paladin, goblinler, kemik suvariler, dehset yarasasi, cuce izciler, deniz kizlari, otacilar, mamut, oni,
# ogre, dev orumcek, kemik ejderha, deniz yilani, ates ruhu ve elflerin geyikleri. Digerlerinden sonra calisir.

for _name, _row in {
    "oniskin": ("#9c2f22", 0, .52, 0, 0, 5), "oniblue": ("#3a5f86", 0, .52, 0, 0, 5), "ogreskin": ("#a98a62", 0, .62, 0, 0, 5), "merpale": ("#9fd0c4", 0, .38, 0, 0, 5), "mertail": ("#2f8f8a", .15, .34, 0, 0, 7), "mertail2": ("#7a4f9c", .15, .34, 0, 0, 7), "mertail3": ("#c05a7a", .15, .34, 0, 0, 7),
    "tigerhide": ("#b8782a", 0, .85, 0, 0, 6), "stag": ("#7a5230", 0, .6, 0, 0, 6), "stagpale": ("#b59a74", 0, .6, 0, 0, 6), "stagwhite": ("#d9d0c0", 0, .6, 0, 0, 6), "mammoth": ("#5a3a24", 0, .9, 0, 0, 6), "mammoth2": ("#43291a", 0, .9, 0, 0, 6), "tusk": ("#e6dcc0", 0, .38, 0, 0, 0),
    "soulflame": ("#4affc0", 0, .4, 2.0, 0, 0), "soulviolet": ("#9a6bff", 0, .4, 1.9, 0, 0), "flamecore": ("#ffd060", 0, .5, 2.9, 0, 0), "flame1": ("#ff7a1a", 0, .5, 2.2, 0, 0), "flame2": ("#d8300a", 0, .5, 1.3, 0, 0), "charcoal": ("#1c1614", 0, .85, 0, 0, 9),
    "coral": ("#e0694e", 0, .55, 0, 0, 9), "pearl": ("#f2ece2", .1, .2, .05, 0, 0), "serpent": ("#1f6f86", .1, .32, 0, 0, 7), "serpent2": ("#c8d8b0", 0, .4, 0, 0, 7), "chitin_grey": ("#4a4038", .1, .4, 0, 0, 2), "herb": ("#5f8a34", 0, .85, 0, 0, 10),
}.items():
    MATS[_name] = _row


def refresh_materials():
    global MAT_NAMES, MAT_ID, MAT_RGB, MAT_FX, MAT_DETAIL
    MAT_NAMES = list(MATS)
    MAT_ID = {name: i for i, name in enumerate(MAT_NAMES)}
    MAT_RGB = np.array([hex_linear(MATS[n][0]) for n in MAT_NAMES])
    MAT_FX = np.array([[MATS[n][1], MATS[n][2], min(MATS[n][3] / 3, 1), MATS[n][4]] for n in MAT_NAMES], float)
    MAT_DETAIL = np.array([MATS[n][5] for n in MAT_NAMES])


refresh_materials()

FACES.update({
    "fencer": ("genc", dict(iris="#3a5a78", skin="skin", hair=("kuyruk", "auburn", .22), beard=("ince", "auburn", .04), brows="auburn", smile=.5)),
    "duelist": ("asil", dict(iris="#4a3a20", skin="skin_olive", hair=("uzun", "black", .22), beard=("keci", "black", .07), brows="black", ba=.3, smile=.3)),
    "virtuoso": ("kadin", dict(iris="#3f7a5a", skin="skin_pale", hair=("kuyruk", "blond", .40), brows="ashblond", smile=.35)),
    "paladin": ("asil", dict(iris="#5a8ab0", skin="skin", hair=("uzun", "blond", .20), beard=("kisa", "blond", .06), brows="blond")),
    "goblin": ("sivri", dict(ear=2.1, eye=1.25, skin="goblinskin", jaw=.9, chin=.8)), "impaler": ("zayif", dict(ear=2.0, eye=1.2, skin="goblinskin", scar="sol")), "rouser": ("kartal", dict(ear=2.2, eye=1.2, skin="goblinskin")),
    "dwarfscout": ("genc", dict(iris="#4a6a3a", skin="skin_ruddy", hair=("kisa", "auburn", .08), beard=("kisa", "auburn", .09), brows="auburn")), "pathfinder": ("kare", dict(iris="#3a5a6a", skin="skin_tan", hair=("orgu", "ashblond", .26), beard=("orgu", "ashblond", .18), brows="ashblond")), "explorer": ("babacan", dict(iris="#5a4a24", skin="skin_ruddy", hair=("uzun", "salt", .20), beard=("dolgun", "salt", .22), brows="salt")),
    "mermaid": ("kiz", dict(iris="#3fb0a0", skin="merpale", hair=("uzun", "auburn", .46), brows="auburn")), "enchantress": ("kadin", dict(iris="#a07ad8", skin="merpale", hair=("uzun", "darkhair", .56), brows="darkhair")), "siren": ("sivri", dict(iris="#ff8ac0", skin="merpale", female=True, hair=("uzun", "silverhair", .66), brows="silverhair", lips=1.3)),
    "herbalist": ("kocakari", dict(iris="#4a6a2a", skin="skin_brown", hair=("orgu", "salt", .34), brows="salt", smile=.5)), "physician": ("yasli", dict(iris="#4a3a1c", skin="skin_olive", hair=("yok", "", 0), beard=("uzun", "white", .24), brows="white", smile=.3)),
    "oni": ("kaba", dict(skin="oniblue", ear=1.3)), "akaoni": ("kaba", dict(skin="oniskin", ear=1.35)), "oniboss": ("kare", dict(skin="oniskin", ear=1.4)),
    "ogre": ("sisman", dict(skin="ogreskin", ear=1.1)), "ogrechief": ("kaba", dict(skin="ogreskin", ear=1.15)),
})


# ------------------------------------------------------------------ eskrimciler ve paladin

def feather_hat(f, mat="leather_dark", feather="Team", wide=1.0, plumes=1):
    s, c = f.hs, f.c + np.array([0, .018, .058]) * f.hs
    brim = lambda u, v: c + np.array([math.cos(u * math.tau) * (.098 + .125 * wide * v), math.sin(u * math.tau) * (.112 + .125 * wide * v), .012 + .070 * v ** 1.5 * max(0, math.cos(u * math.tau - 2.6)) ** 2 - .012 * v]) * s
    f.hard(cloth(brim, 41, 5, .011 * s), mat, "head")
    f.hard(lathe([(.104, 0), (.101, .050), (.092, .078), (.058, .092), (.001, .094)], c, sides=24, flat=1.12), mat, "head")
    f.hard(tube([c + np.array([0, 0, .006]) * s, c + np.array([0, 0, .030]) * s], .1075 * s, 22), "gold", "head")
    for k in range(plumes):
        pts = [c + np.array([.088 - .012 * k, .03 + .02 * k, .03]) * s, c + np.array([.118, .11 + .02 * k, .125 + .02 * k]) * s, c + np.array([.105 - .03 * k, .215, .150 + .03 * k]) * s, c + np.array([.070 - .03 * k, .325, .085 + .05 * k]) * s]
        f.hard(tube(pts, np.array([.007, .030, .034, .002]) * s, 9, flat=.32), feather, "head")


def rapier(f, side="R", length=.98, guard="gold", mat="brightsteel"):
    """Sepet kabzali ince kilic."""
    d = unit((0, -.72, .69))
    g, _ = fist(f, side, d)
    s = f.s
    bone = "hand" + side
    f.hard(blade([(0, .0095), (length * .6, .0075), (length, .0006)], .0055, g + d * .055 * s, d, (1, 0, 0)), mat, bone, True)
    f.hard(tube([g - d * .075 * s, g + d * .05 * s], .0125 * s, 8), "leather_dark", bone, True)
    f.hard(ball(g - d * .090 * s, .021 * s, 10, 8), guard, bone, True)
    f.hard(tube([g + d * .055 * s + np.array([x, 0, 0]) * s for x in (-.085, 0, .085)], [.006 * s, .009 * s, .006 * s], 7), guard, bone, True)
    f.hard(lathe([(.010, 0), (.046, .010), (.052, .030), (.040, .034), (.010, .008)], g + d * .028 * s, d, 18), guard, bone, True)
    for a in (0, 2.1, 4.2):
        e = np.array([math.cos(a), math.sin(a) * .5, 0])
        f.hard(tube([g + d * .05 * s + e * .05 * s, g + e * .062 * s, g - d * .07 * s + e * .022 * s], .0045 * s, 5), guard, bone, True)
    return g, d


def half_cape(f, mat="Team", trim="gold", length=.62):
    """Tek omuzdan sarkan kisa pelerin."""
    s = f.s
    top = f.bind["armL"] + np.array([-.02, .02, .085]) * s

    def sheet(u, v):
        a = -.9 + 2.5 * u
        r = .075 + .12 * v
        return top + np.array([math.cos(a) * r * .9 + .02, math.sin(a) * r * 1.35 + .03, -length * v - .012 * math.cos(u * 15) * v]) * s
    f.hard(cloth(sheet, 17, 9, .011 * s), mat, "cape")
    f.hard(tube([sheet(u, 1) for u in np.linspace(0, 1, 17)], .008 * s, 5), trim, "cape")
    f.hard(ball(top + np.array([.0, -.085, -.01]) * s, .020 * s, 10, 8), trim, "chest")


def fencer_unit(rank):
    name = CURRENT
    f = soldier(name, s=.99 + .01 * rank, b=.96 + .02 * rank, m=.92 + .03 * rank, torso=("TeamGambeson", "TeamBrig", "pearlcloth")[rank - 1], upper=("linen", "linen", "pearlcloth")[rank - 1], fore="leather", thigh="TeamDark" if rank < 3 else "blackcloth", shin="leather_dark", robed="female" if rank == 3 else True,
                pose={"armL": (.62, .10, -.78), "foreL": (.10, -.62, .78), "armR": (-.30, -.42, -.86), "foreR": (.02, -.93, .36)})
    face(f)
    hair(f)
    if rank < 3:
        beard(f)
        feather_hat(f, "leather_dark" if rank == 1 else "blackcloth", "Team", .85 + .15 * rank, rank)
    else:
        circlet(f, "gold", "gem", .050)
    for side in "LR":
        a, b_ = f.bind["fore" + side], f.bind["hand" + side]
        f.hard(lathe([(.040, 0), (.064, .03), (.060, .05), (.038, .07)], a + (b_ - a) * .66, b_ - a, 16), "linen", "fore" + side)
    collar(f, "linen", "gold" if rank > 1 else None)
    skirt(f, "Team" if rank > 1 else "TeamDark", .20 + .03 * rank, .08, 7, .012, trim="gold" if rank > 1 else "bronze")
    band(f, f.hz + .085, "leather_dark", .05, buckle="gold")
    surface_line(f, [(.11, .50), (.0, .34), (-.10, .14)], .022, "Team" if rank > 1 else "leather", steps=7)
    if rank > 1:
        cuirass(f, "brightsteel" if rank == 3 else "darksteel", "gold", .012, abdomen=False)
        pauldrons(f, "brightsteel" if rank == 3 else "darksteel", "gold", .86, 2)
    half_cape(f, "Team", "gold", .52 + .10 * rank)
    limb_guard(f, "shin", "leather_dark", "bronze" if rank < 3 else "gold", r=(.058, .044))
    scabbard(f, "L", .74, "leather_dark" if rank < 3 else "velvet", "gold")
    rapier(f, "R", .92 + .05 * rank)
    if rank > 1:
        dagger(f, "L", .40, "brightsteel", (0, -.55, .85))
    else:
        fist(f, "L", (0, -.4, .9))
    if rank == 3:
        medallion(f, "gold", "gem", .44, .026)
    return f


def paladin():
    f = rider("paladin", s=.95, b=1.08, torso="mail", fore="mail", thigh="mail", hands="brightsteel", robed=True, pose={"armR": (-.34, -.10, .92), "foreR": (.05, -.45, .90)})
    face(f)
    hair(f)
    beard(f)
    circlet(f, "gold", "gem", .050)
    # Basin ardinda isik halesi
    s, c = f.hs, f.c
    f.hard(tube([c + np.array([math.cos(a) * .165, .075, .035 + math.sin(a) * .165]) * s for a in np.linspace(0, math.tau, 41)], .0075 * s, 7), "crystal", "head")
    for i in range(12):
        a = i * math.tau / 12
        d = np.array([math.cos(a), 0, math.sin(a)])
        f.hard(tube([c + (np.array([0, .075, .035]) + d * .175) * s, c + (np.array([0, .075, .035]) + d * (.225 if i % 2 else .205)) * s], [.0055 * s, .0008], 5), "crystal", "head")
    horse(f, "horse_white", "blond", armor=True)
    caparison(f, "pearlcloth", "gold", .40)
    cuirass(f, "brightsteel", "gold", .024)
    gorget(f, "brightsteel")
    panel(f, .40, -.10, (.07, .09), mat="Team", trim="gold", emblem=STAR)
    faulds(f, "brightsteel", "gold", 3, .15, .05)
    pauldrons(f, "brightsteel", "gold", 1.28, 3)
    shoulder_beast(f, "lion", "gold", .8)
    limb_guard(f, "shin", "brightsteel")
    limb_guard(f, "fore", "brightsteel", r=(.052, .040))
    cape(f, "pearlcloth", .86, .18, .26)
    longsword(f, "R", 1.12, .038, (0, -.10, 1), "brightsteel", "gold", "velvet")
    shield(f, "kite", .84, emblem=STAR, rim="gold")
    return f


# ------------------------------------------------------------------ goblinler

def goblin_unit(rank):
    name = CURRENT
    f = man(name, s=.74 + .03 * rank, b=.98, m=.92, leg=.84, arm=1.10, torso="goblinskin", skin="goblinskin", thigh="rag", shin="goblinskin", boot="goblinskin", stoop=14, belly=.25, scale=.78, bump=(.004, 20))
    face(f, "orc", eyes="eyegold", hs=1.42, stern=1)
    skirt(f, "rag" if rank == 1 else "leather", .24, .05, 7, .016)
    panel(f, .06, -.34, (.10, .11), trim=None if rank == 1 else "bronze")
    band(f, f.hz + .06, "leather_dark", .055, buckle="bone")
    s, c = f.hs, f.c
    if rank == 1:
        hair(f, "black", .14, 26)
        baldric(f, "leather_dark", buckle="bone")
    else:
        helm(f, "barbute" if rank == 2 else "spiked", "rust" if rank == 2 else "darksteel", "bronze", mail=None) if rank == 2 else None
        cuirass(f, "rust" if rank == 2 else "brigandine", "bronze", .012, abdomen=False, ridge=False)
        pauldrons(f, "rust" if rank == 2 else "leather", "bronze", 1.08, 2, spikes=2)
        limb_guard(f, "fore", "leather_dark", "bronze", r=(.050, .040))
    # Kulaklarda halkalar
    for x in (1, -1):
        o = c + np.array([x * .118, .045, .010]) * s
        f.hard(tube([o + np.array([0, math.cos(a), math.sin(a)]) * .015 * s for a in np.linspace(0, math.tau, 11)], .0036 * s, 5), "gold" if rank > 1 else "bronze", "head")
    if name == "rouser":
        # Sirtinda savas davulu ve tuylu sancak
        hair(f, "red", .18, 40)
        o = np.array([0, .24, f.hz + .30 * f.s])
        f.hard(lathe([(.001, -.12), (.150, -.12), (.168, 0), (.150, .12), (.001, .12)], o, (0, 1, .15), 20), "wood", "chest")
        for y in (-.12, .12):
            f.hard(tube([o + np.array([math.cos(a) * .156, y, math.sin(a) * .156]) for a in np.linspace(0, math.tau, 21)], .014, 6), "leather_dark", "chest")
        back_banner(f, .95, "Team", STAR, "bone")
        fur_collar(f, "wolf", None, .9, 90)
        spear(f, "R", .74, .46, mat="darksteel", prongs=1)
        horn = [np.array(p) * f.s for p in ((0, -.02, 0), (0, -.10, .03), (.02, -.19, .09), (.04, -.25, .19))]
        g, _ = fist(f, "L", (0, -.4, .9))
        f.hard(tube([g + p for p in horn], np.array([.012, .024, .038, .058]) * f.s, 12), "bone", "handL", True)
    elif rank == 2:
        spear(f, "R", 1.20, .62, mat="steel", prongs=1)
        two_hands(f, unit((0, -.16, 1)), -.16)
    else:
        spear(f, "R", .86, .52, mat="rust", prongs=1, team=False)
        shield(f, "round", .74, rim="wood_dark")
    return f


# ------------------------------------------------------------------ kemik suvariler

def bone_horse(f, mat="bone", flame="soulflame", cloth_mat="Team", armor=0):
    """Iskelet at: omurga, kaburgalar, kafatasi, yele yerine ruh alevi."""
    z = f.bind["mbody"][2]
    g = f.soft(voxel=.0175, tris=4600, blend=.018, bump=(.002, 30))
    f.bone("mneck", (0, -.42, z + .11), "mbody")
    f.bone("mhead", (0, -.735, z + .605), "mneck")
    f.bone("tail", (0, .555, z + .150), "mbody")
    back = lambda y: z + .205 - .045 * math.cos(y * 4.0)
    for i in range(20):
        y = -.38 + i * .047
        g.ell((0, y, back(y)), (.030, .021, .028), mat, "mbody")
        f.hard(tube([(0, y, back(y) + .01), (0, y + .018, back(y) + .070 - .002 * abs(i - 6))], [.012, .003], 5), mat, "mbody")
    for i in range(10):
        y = -.34 + i * .064
        w, deep = .165 + .030 * math.sin(i / 9 * math.pi), .30 - .012 * abs(i - 3)
        for x in (1, -1):
            f.hard(tube([np.array([x * w * math.sin(a), y + .05 * (1 - math.cos(a)), back(y) - deep * (1 - math.cos(a)) * .52]) for a in np.radians([6, 40, 75, 110, 145, 168 if i < 7 else 125])], [.013, .0125, .0115, .011, .010, .008], 6), mat, "mbody")
    g.cap((0, -.36, z - .115), (0, .05, z - .105), .024, .018, mat, "mbody")
    for x in (1, -1):
        g.cap((x * .085, -.20, z + .19), (x * .130, -.385, z - .02), .040, .034, mat, "mbody")
        g.ell((x * .085, .40, z + .11), (.055, .120, .060), mat, "mbody", k=.02)
        g.ell((x * .105, .46, z - .02), (.040, .070, .085), mat, "mbody", k=.02)
    neck = [np.array(p) for p in ((0, -.38, z + .15), (0, -.47, z + .27), (0, -.55, z + .385), (0, -.625, z + .485), (0, -.69, z + .565))]
    for a, b in zip(neck, neck[1:]):
        for t in (0, .5):
            g.ell(a + (b - a) * t, (.036, .032, .032), mat, "mneck")
    # kafatasi
    g.ell((0, -.775, z + .600), (.056, .078, .062), mat, "mhead", k=.02)
    g.cap((0, -.830, z + .590), (0, -1.030, z + .385), .044, .028, mat, "mhead", k=.016)
    g.cap((.036, -.800, z + .500), (.014, -1.010, z + .330), .016, .013, mat, "mhead", k=.010, both=True)
    g.ell((.046, -.845, z + .560), (.022, .030, .026), mat, "mhead", cut=True, k=.008, both=True)
    g.ell((.018, -1.030, z + .405), (.010, .024, .016), mat, "mhead", cut=True, k=.006, both=True)
    g.tint((.046, -.845, z + .560), (.03, .04, .034), "#120d08", .95, both=True)
    for x in (1, -1):
        f.hard(ball((x * .040, -.842, z + .562), .0125, 9, 7), flame, "mhead")
        for i in range(5):
            f.hard(tube([(x * .014, -1.035 + i * .022, z + .362 + i * .012), (x * .013, -1.045 + i * .022, z + .340 + i * .012)], [.0058, .0045], 5), mat, "mhead")
    # bacak kemikleri
    for key, (sx, sy) in SPLIT.items():
        pts = [(.118, -.350, z - .02), (.122, -.345, z - .480), (.120, -.335, z - .815), (.120, -.385, z - .925)] if sy < 0 else [(.110, .42, z - .02), (.128, .475, z - .500), (.122, .430, z - .815), (.122, .385, z - .925)]
        a, b, c, d = [np.array(p) * [sx, 1, 1] for p in pts]
        up, down = "m" + key, "m" + key + "2"
        f.bone(up, a, "mbody")
        f.bone(down, b, up)
        for p, q, bone, r in ((a, b, up, .024), (b, c, down, .0175), (c, d, down, .016)):
            g.cap(p, q, r, r * .88, mat, bone)
            g.ell(q, np.ones(3) * r * 1.65, mat, bone if q is not b else down)
        g.ell(a, np.ones(3) * .044, mat, up)
        if sy > 0:
            g.ell(a + (b - a) * .45 + [0, -.05, 0], (.026, .030, .060), mat, up, k=.03)
        f.hard(lathe([(.056, 0), (.052, .014), (.040, .066), (.001, .072)], (d[0], d[1] - .012, 0), (0, .12, 1), 14, 1.1), "hoof", down)
        for i in range(7):
            t = i / 7 * math.tau
            o = np.array([d[0] + math.cos(t) * .040, d[1] + math.sin(t) * .045, .070])
            f.hard(tube([o, o + [0, .012, .045], o + [0, .030, .100 + .02 * (i % 3)]], [.011, .010, .0008], 5), flame, down)
    rnd, rows = random.Random(6), []
    for i in range(40):
        t = (i + rnd.random()) / 40
        o = np.array([rnd.uniform(-.015, .015), -.30 - .41 * t, z + .235 + .40 * t])
        l = rnd.uniform(.14, .26)
        rows.append(([o, o + [rnd.uniform(-.02, .02), .06, .08], o + [rnd.uniform(-.03, .03), .14, .08 + l * .4], o + [rnd.uniform(-.05, .05), .20 + l * .4, .06 + l * .6]], [.015, .021, .014, .001]))
    f.hard(strands_of(rows), flame, "mneck")
    rows = []
    for i in range(20):
        x, l = rnd.uniform(-.04, .04), rnd.uniform(.34, .58)
        rows.append(([(x * .3, .54, z + .16), (x, .64, z + .15), (x * 1.8, .74, z + .02), (x * 2.4, .80 + rnd.uniform(-.03, .06), z - l)], [.014, .022, .016, .001]))
    f.hard(strands_of(rows), flame, "tail")
    tack(f, z + .02, (.205, .225), cloth_mat, .40 + .10 * armor)
    if armor:
        f.hard(plate(np.array([(-.028, -.13), (.028, -.13), (.050, .04), (.040, .11), (0, .15), (-.040, .11), (-.050, .04)]), .018, .006, euler(x=-47), (0, -.935, z + .525)), "blacksteel", "mhead")
        f.hard(tube([(0, -.885, z + .60), (0, -.935, z + .69), (0, -.95, z + .80)], [.020, .014, .001], 8), "bone_old", "mhead")
        f.hard(lathe([(.205, -.02), (.198, .05), (.150, .115), (.060, .155), (.001, .160)], (0, -.38, z + .02), (0, -.96, .10), 20, 1.12), "blacksteel", "mbody")
        f.hard(tube([(math.cos(a) * .208, -.378, z + .02 + math.sin(a) * .230) for a in np.linspace(0, math.tau, 25)], .011, 5), "bronze", "mbody")


def bone_rider(rank):
    name = CURRENT
    f = undead(name, saddle=1.22, s=.90 + .03 * rank, b=.94 + .04 * rank, scale=.70 + .02 * (rank - 1), pose={"armR": (-.42, -.20, -.50 if rank < 3 else .88), "foreR": (.05, -.72, .70)})
    flame = ("soulviolet", "soulviolet", "soulflame")[rank - 1]
    metal = ("rust", "darksteel", "blacksteel")[rank - 1]
    helm(f, ("kettle", "barbute", "spiked")[rank - 1], metal, ("rust", "bronze", "gold")[rank - 1], mail=None if rank == 1 else "darkmail")
    if rank == 3:
        crown(f, "gold", 9, .075)
        antlers(f, "bone_old", .62)
    bone_horse(f, "bone" if rank < 3 else "bone_old", flame, "Team", rank - 1)
    skirt(f, "rag" if rank == 1 else "blackcloth", .20, .06, 8, .016)
    if rank > 1:
        cuirass(f, metal, "bronze", .016)
        limb_guard(f, "fore", metal, "bronze", r=(.050, .038))
    pauldrons(f, metal, "bronze", 1.0 + .14 * (rank - 1), 2 + (rank > 2), spikes=2 * (rank > 1))
    limb_guard(f, "shin", metal, "bronze")
    cape(f, "Team" if rank > 1 else "rag", .80 + .08 * rank, .18, .28, ragged=True, trim=None)
    strip_to_bones(f, "bone" if rank < 3 else "bone_old")
    if rank == 3:
        longsword(f, "R", 1.24, .040, (0, -.20, 1), "blacksteel", "gold", "leather_dark")
        medallion(f, "bone", "soulflame", .36, .035)
    elif rank == 2:
        morningstar(f, "R", .62, 1.1, "darksteel", 16, (0, -.3, 1))
    else:
        axe(f, "R", .74, mat="rust", size=1.1, direction=(0, -.3, 1))
    shield(f, "kite" if rank > 1 else "round", .80 + .04 * rank, rim=("rust", "bronze", "gold")[rank - 1], emblem=STAR if rank > 1 else None)
    return f


def dread_bat():
    f = bat2(2)
    f.scale *= 1.22
    f.hards = [(v, n, t, {"blackcloth": "batfur", "redcloth": "wing_blue" if False else "velvet"}.get(m, m), b, w, c) for v, n, t, m, b, w, c in f.hards]
    for x in (1, -1):
        f.hard(tube([(x * .045, -.16, 1.56), (x * .10, -.22, 1.66), (x * .16, -.20, 1.76), (x * .15, -.14, 1.86)], [.022, .018, .010, .001], 8), "bone_old", "head")
        for i in range(4):
            o = np.array([x * .03 * (i % 2 + 1), .09 + .02 * i, 1.48 - .09 * i])
            f.hard(tube([o, o + [0, .06, .03], o + [0, .11, .08]], [.020, .013, .001], 6), "bone_old", "chest")
    f.hard(tube([(math.cos(a) * .105, -.03 + math.sin(a) * .100, 1.36) for a in np.linspace(0, math.tau, 21)], .016, 6), "gold", "chest")
    f.hard(ball((0, -.135, 1.345), .030, 10, 8), "eyeruby", "chest")
    return f


# ------------------------------------------------------------------ cuce izciler

def dwarf_ranger(rank):
    name = CURRENT
    f = dwarf2(name, ("leather", "brigandine", "scalemail")[rank - 1], ("leather", "steel", "brightsteel")[rank - 1], None, ("bronze", "bronze", "gold")[rank - 1], b=1.24 + .03 * rank, m=1.16 + .03 * rank, belly=.15, leg=.74, upper="linen" if rank < 3 else "mail", fore="leather_dark", stoop=6)
    hood(f, ("greencloth", "mosscloth", "TeamDark")[rank - 1], 0)
    beard(f)
    cape(f, ("greencloth", "mosscloth", "Team")[rank - 1], .74 + .05 * rank, .22, .30, trim="gold" if rank == 3 else None)
    baldric(f, "leather_dark", buckle="bronze")
    limb_guard(f, "fore", "leather_dark", "bronze", r=(.058, .046))
    # Sirt cantasi, yatak rulosu, ip ve tencere
    o = np.array([0, .215 * f.s, f.hz + .26 * f.s])
    g = f.soft(voxel=.018, tris=900, blend=.03, bump=(.006, 18))
    g.ell(o, np.array([.150, .085, .165]) * f.s, "leather", "chest")
    g.ell(o + np.array([.085, .045, -.05]) * f.s, np.array([.060, .040, .060]) * f.s, "leather_dark", "chest", both=True)
    f.hard(tube([o + np.array([x, .02, .20]) * f.s for x in (-.19, 0, .19)], .062 * f.s, 12), "TeamPlain", "chest")
    for x in (-.11, .11):
        f.hard(tube([o + np.array([x + .0, .02 + math.cos(a) * .066, .20 + math.sin(a) * .066]) * f.s for a in np.linspace(0, math.tau, 13)], .008 * f.s, 5), "leather_dark", "chest")
    for k in range(4):
        f.hard(tube([o + np.array([-.165 + math.sin(a) * .010, .03 + math.cos(a) * .050, -.06 + math.sin(a) * .060 + .008 * k]) * f.s for a in np.linspace(0, math.tau, 13)], .007 * f.s, 5), "string", "chest")
    if rank > 1:
        pauldrons(f, ("leather", "steel", "brightsteel")[rank - 1], "bronze" if rank < 3 else "gold", .98, 2)
    if rank == 1:
        axe(f, "R", .56, mat="steel", size=.95)
        fist(f, "L", (0, -.3, 1))
        g_, _ = fist(f, "L", (0, -.1, 1))
        f.hard(tube([g_ + np.array([0, 0, -.62]) * f.s, g_ + np.array([.01, 0, .25]) * f.s, g_ + np.array([0, -.01, .78]) * f.s], [.014, .016, .013], 8), "wood", "handL", True)
    else:
        axe(f, "R", .58, mat="steel" if rank == 2 else "brightsteel", size=1.0, double=rank == 3)
        if rank == 2:
            axe(f, "L", .52, mat="steel", size=.9)
        else:
            lantern(f, "L", "crystal")
    return f


# ------------------------------------------------------------------ deniz kizlari

def mermaid_unit(rank):
    name = CURRENT
    tail_ = ("mertail", "mertail2", "mertail3")[rank - 1]
    f = man(name, s=.96 + .02 * rank, b=.90, m=.82, torso="merpale", skin="merpale", legs=False, thigh=tail_, robed="female", tris=3000, pose={"armL": (.50, -.34, -.70), "foreL": (.04, -.80, .58)})
    face(f, eyes=None)
    hair(f)
    fish_tail(f, tail_, None, "Team")
    s, c = f.hs, f.c
    # Mercan tac
    rnd = random.Random(rank)
    for i in range(5 + 2 * rank):
        a = math.pi * (i / (4 + 2 * rank)) * 1.25 - .4
        o = c + np.array([math.cos(a) * .086, .010 - math.sin(a) * .030, .068]) * s
        up = np.array([math.cos(a) * .035, 0, .055 + .02 * rank * math.sin(a) ** 2 + .01 * (i % 2)]) * s
        f.hard(tube([o, o + up * .5 + np.array([rnd.uniform(-.01, .01), 0, 0]) * s, o + up], np.array([.009, .0065, .002]) * s, 6), "coral" if rank < 3 else "gold", "head")
        f.hard(tube([o + up * .5, o + up * .75 + np.array([.016 * (1 if i % 2 else -1), 0, .012]) * s], np.array([.0055, .0015]) * s, 5), "coral" if rank < 3 else "gold", "head")
    # Istiridye gogusluk, inci dizileri, pul kemer
    z = f.hz + .385 * f.s
    for x in (1, -1):
        y = float(np.nan_to_num(f.surface_y(x * .060 * f.s, z), nan=-.1)) - .010
        def shell(u, v, x=x, y=y):
            a = (u - .5) * 2.5
            r = .070 * v * f.s
            return np.array([x * .058 * f.s + math.sin(a) * r, y - .030 * f.s * (1 - v ** 2) - .004 * math.cos(u * 40) * v, z - .040 * f.s + math.cos(a) * r * 1.15])
        f.hard(cloth(shell, 19, 6, .010 * f.s), "pearl" if rank < 3 else "gold", "chest")
    for k in range(1 + rank):
        pts = [np.array([math.sin(a) * (.110 + .012 * k), -.5, math.cos(a) * 0]) for a in np.linspace(-1, 1, 9)]
        for i in range(17):
            a = (i / 16 - .5) * 2
            x, h = a * .105 * f.s, f.hz + (.500 - (.050 + .035 * k) * (1 - a * a)) * f.s
            y = float(np.nan_to_num(f.surface_y(x, h), nan=-.08)) - .006
            f.hard(ball((x, y, h), .0075 * f.s, 6, 5), "pearl", "chest")
    band(f, f.hz + .050, "gold", .045, buckle="gem")
    skirt(f, "Team", .22 + .05 * rank, .07, 9, .022, trim="gold")
    sleeves(f, "Team", .070 + .015 * rank, "gold", .10 + .05 * rank, upper=False)
    limb_guard(f, "fore", "gold", "gold", r=(.040, .030))
    if rank > 1:
        cape(f, "Team", .78 + .08 * rank, .17, .34, ragged=True, trim="gold" if rank == 3 else None)
        medallion(f, "gold", "gem", .46, .024)
    # Inci asa
    g_, _ = fist(f, "R", (0, -.08, 1))
    d = unit((0, -.08, 1))
    f.hard(tube([g_ - d * .70, g_, g_ + d * .56], [.011, .013, .012], 8), "coral" if rank == 1 else "gold", "handR", True)
    top = g_ + d * .62
    for x in (1, -1):
        f.hard(tube([top - d * .06, top + np.array([x * .075, 0, .0]), top + np.array([x * .085, 0, .085]), top + np.array([x * .040, 0, .150])], [.012, .013, .010, .001], 7), "gold", "handR", True)
    f.hard(ball(top + d * .050, .040 + .006 * rank, 16, 12), "gem", "handR", True)
    # Bos elde su kuresi
    h, _ = fist(f, "L", (1, 0, 0))
    f.hard(ball(h + np.array([0, -.05, .10]) * f.s, (.040 + .008 * rank) * f.s, 14, 10), "gem", "handL", True)
    for i in range(3 + rank):
        a = i * math.tau / (3 + rank)
        o = h + np.array([math.cos(a) * .10, -.05 + math.sin(a) * .06, .10 + .03 * math.sin(a * 2)]) * f.s
        f.hard(ball(o, .012 * f.s, 7, 5), "gem", "handL", True)
    return f


# ------------------------------------------------------------------ otacilar

def healer_unit(rank):
    name = CURRENT
    f = nomad2("mosscloth" if rank == 1 else "whitecloth", False, "sandcloth" if rank == 1 else "pearlcloth", rank == 1, rank == 2, s=.96 + .03 * rank, stoop=8 if rank == 1 else 0)
    robe(f, "sandcloth" if rank == 1 else "pearlcloth", "bronze" if rank == 1 else "gold", 11, .80, .16)
    panel(f, .30, -.60, (.07, .09), mat="Team", trim="bronze" if rank == 1 else "gold")
    band(f, f.hz + .09, "leather", .05, buckle="bronze" if rank == 1 else "gold")
    sleeves(f, "sandcloth" if rank == 1 else "pearlcloth", .085, "bronze" if rank == 1 else "gold", .10)
    bundle(f, count=4)
    baldric(f, "leather", buckle="bronze")
    rnd = random.Random(4)
    # Sirttaki sepet ve tasan otlar
    o = np.array([0, .225 * f.s, f.hz + .22 * f.s])
    f.hard(lathe([(.001, -.14), (.085, -.14), (.115, .02), (.130, .13), (.118, .13), (.100, .02)], o, (0, .12, 1), 18), "straw" if "straw" in MATS else "wood", "chest")
    for i in range(5):
        h = -.11 + i * .05
        f.hard(tube([o + np.array([math.cos(a) * (.095 + .035 * (h + .14) / .27), .03 * h + math.sin(a) * (.095 + .035 * (h + .14) / .27), h]) for a in np.linspace(0, math.tau, 21)], .008, 5), "leather", "chest")
    for i in range(34):
        a, r = rnd.uniform(0, math.tau), rnd.uniform(0, .10)
        p = o + np.array([math.cos(a) * r, math.sin(a) * r, .11])
        t = p + np.array([math.cos(a) * .09, math.sin(a) * .09, rnd.uniform(.08, .20)])
        f.hard(tube([p, (p + t) / 2, t], [.006, .018, .001], 5, flat=.3), rnd.choice(["herb", "leaf", "leaf2", "herb"]) if i % 6 else "coral", "chest")
    if rank == 1:
        tree_staff(f, "R", "greenfire", .78, .86, True, .9)
        g_, _ = fist(f, "L", (0, -.3, 1))
        for i in range(9):
            a = i * .7
            f.hard(tube([g_, g_ + np.array([math.cos(a) * .03, -.03 + math.sin(a) * .02, .09]), g_ + np.array([math.cos(a) * .07, -.05 + math.sin(a) * .05, .15 + .02 * (i % 3)])], [.006, .016, .001], 5, flat=.35), "herb" if i % 3 else "leaf2", "handL", True)
    else:
        mantle(f, "Team", "gold", .16)
        serpent_staff(f, "R", "gold", "greenfire", .86, .86)
        tome(f, "L", "mosscloth", "gold", glow="greenfire")
        medallion(f, "gold", "gem", .40, .030)
    return f


# ------------------------------------------------------------------ mamut

def mammoth(rank):
    name = CURRENT
    f = Fig(name, .86 + .09 * (rank - 1))
    f.s, f.b, f.hz = 1.0, 1.0, 1.15
    z = 1.10
    for bone, at, parent in (("root", (0, 0, 0), None), ("mbody", (0, 0, z), "root"), ("hips", (0, .1, z), "mbody"), ("chest", (0, -.2, z + .1), "hips"), ("mneck", (0, -.50, z + .16), "mbody"), ("mhead", (0, -.70, z + .28), "mneck"), ("elite", (0, 0, z + .6), "chest"), ("tail", (0, .70, z + .1), "mbody")):
        f.bone(bone, at, parent)
    coat, dark = ("mammoth", "mammoth2") if rank == 1 else ("frostfur2", "mammoth")
    K = dict(both=True)
    g = f.soft(voxel=.030, tris=5200, blend=.09, bump=(.010, 16))
    g.ell((0, -.14, z + .10), (.40, .46, .44), coat, "mbody")
    g.ell((0, .30, z + .02), (.37, .42, .38), coat, "mbody")
    g.ell((0, -.22, z + .42), (.24, .30, .18), coat, "mbody")
    g.cap((0, -.44, z + .18), (0, -.72, z + .28), .32, .27, coat, "mneck")
    g.ell((0, -.82, z + .34), (.235, .22, .27), coat, "mhead", k=.06)
    g.ell((0, -.80, z + .58), (.15, .15, .12), coat, "mhead", k=.06)
    g.ell((.10, -.93, z + .16), (.10, .11, .12), coat, "mhead", k=.05, **K)
    # Hortum: kivrimli, bogumlu
    path = [np.array(p) for p in ((0, -.98, z + .22), (0, -1.12, z + .02), (0, -1.16, z - .24), (0, -1.10, z - .50), (0, -1.16, z - .70), (.02, -1.30, z - .74))]
    rr = [.125, .105, .088, .070, .056, .044]
    for i in range(5):
        g.cap(path[i], path[i + 1], rr[i], rr[i + 1], dark, "mhead", k=.03)
    for i in range(18):
        t = i / 17 * 4.6
        j = min(4, int(t))
        o = path[j] + (path[j + 1] - path[j]) * (t - j)
        d = unit(path[j + 1] - path[j])
        r = rr[j] + (rr[j + 1] - rr[j]) * (t - j)
        u_ = unit(np.cross(d, (1, 0, 0)))
        f.hard(tube([o + (np.array([1, 0, 0]) * math.cos(a) + u_ * math.sin(a)) * r * 1.01 for a in np.linspace(0, math.tau, 15)], .0075, 5), coat, "mhead")
    for x in (1, -1):
        # Kivrik dev disler
        pts = [np.array([x * a, b, z + c]) for a, b, c in ((.13, -.98, .06), (.22, -1.14, -.16), (.34, -1.38, -.30), (.40, -1.62, -.22), (.34, -1.78, .02), (.20, -1.80, .20))]
        f.hard(tube(pts, [.060, .062, .055, .043, .028, .002], 14), "tusk", "mhead")
        for k in (1, 2):
            f.hard(tube([pts[k] + (pts[k + 1] - pts[k]) * t for t in (.0, .18)], .068 - .006 * k, 14), "bronze" if rank == 1 else "silver", "mhead")
        ear = lambda u, v, x=x: np.array([x * (.225 + .16 * v * math.sin(math.pi * (.15 + .7 * u))), -.74 + .05 * v + .03 * math.sin(u * 6), z + .46 - .34 * u - .05 * v])
        f.hard(cloth(ear, 9, 5, .030), coat, "mhead")
        f.hard(ball((x * .190, -.945, z + .375), .022, 10, 8), "eyegold" if rank == 1 else "eyeblue", "mhead")
        f.hard(tube([(x * .155, -.985, z + .410), (x * .200, -.955, z + .420), (x * .235, -.900, z + .400)], [.016, .020, .010], 7), dark, "mhead")
    for key, (sx, sy) in SPLIT.items():
        a = np.array([sx * .235, -.32 if sy < 0 else .42, z - .10])
        b = a + [0, .02 if sy < 0 else -.03, -.48]
        f.bone("m" + key, a, "mbody")
        f.bone("m" + key + "2", b, "m" + key)
        g.cap(a + [0, 0, .12], b, .185, .135, coat, "m" + key)
        g.cap(b, (b[0], b[1], .10), .135, .140, dark, "m" + key + "2")
        g.ell((b[0], b[1] - .02, .07), (.150, .165, .075), dark, "m" + key + "2", k=.03)
        for i in range(4):
            q = (i - 1.5) * .38
            f.hard(ball((b[0] + math.sin(q) * .140, b[1] - .02 - math.cos(q) * .150, .045), (.032, .022, .036), 8, 6), "hoof", "m" + key + "2")
    # Post: uzun sacaklar
    rnd = random.Random(rank)
    spots = []
    for i in range(260):
        y_, a = rnd.uniform(-.50, .62), rnd.uniform(-1.9, 1.9)
        spots.append(((math.sin(a) * (.395 - .03 * (y_ > .2)), y_, z + .08 + math.cos(a) * .42), (math.sin(a), 0, math.cos(a)), (math.sin(a) * .3, .35, -1.0)))
    pelt(f, spots, coat, "mbody", .22, .034, 2, .045)
    pelt(f, [((math.sin(a) * .25, -.74 + .10 * math.cos(a * 2), z + .36 + math.cos(a) * .26), (math.sin(a), -.2, math.cos(a)), (math.sin(a) * .5, .3, -1)) for a in [rnd.uniform(-1.6, 1.6) for _ in range(70)]], coat, "mhead", .17, .028, 5, .035)
    for key, (sx, sy) in SPLIT.items():
        o = np.array([sx * .235, -.32 if sy < 0 else .42, z - .34])
        pelt(f, [(o + np.array([math.cos(a) * .160, math.sin(a) * .160, rnd.uniform(-.08, .12)]), (math.cos(a), math.sin(a), 0), (0, 0, -1)) for a in np.linspace(0, math.tau, 15)], coat, "m" + key, .18, .030, 7, .030)
    f.hard(tube([(0, .70, z + .10), (0, .78, z - .10), (0, .76, z - .34)], [.040, .030, .014], 8), dark, "tail")
    # Semer ortusu, sancakli kule
    def drape(u, v):
        a = (u - .5) * 3.0
        return np.array([math.sin(a) * .435, -.26 + .62 * v, z + .10 + math.cos(a) * .485 + .012 * math.sin(v * 20) * abs(a)])
    f.hard(cloth(drape, 23, 11, .020), "Team", "mbody")
    f.hard(tube([drape(t, 0) for t in np.linspace(0, 1, 23)], .018, 6), "gold", "mbody")
    f.hard(tube([drape(t, 1) for t in np.linspace(0, 1, 23)], .018, 6), "gold", "mbody")
    top = z + .60
    wood = "wood_dark" if rank == 1 else "wood"
    for x in (-.20, .20):
        for y in (-.12, .22):
            f.hard(tube([(x, y, top - .06), (x, y, top + .34)], .020, 7), wood, "elite")
    for h in (.02, .16, .30):
        ring_ = [(-.21, -.13, top + h), (.21, -.13, top + h), (.21, .23, top + h), (-.21, .23, top + h), (-.21, -.13, top + h)]
        for p, q in zip(ring_, ring_[1:]):
            f.hard(tube([p, q], .016, 6), wood if h else "leather_dark", "elite")
    for x in (1, -1):
        f.hard(plate(np.array([(-.15, -.12), (.15, -.12), (.15, .12), (-.15, .12)]), .018, .004, euler(z=90), (x * .225, .05, top + .17)), "Team", "elite")
    f.hard(tube([(0, .24, top), (0, .25, top + .78)], .014, 7), wood, "elite")
    f.hard(cloth(lambda u, v: np.array([.02 + .30 * u, .25 + .03 * math.sin(u * 7), top + .76 - .26 * v - .05 * u]), 9, 5, .008), "Team", "elite")
    if rank == 2:
        f.hard(plate(np.array([(-.16, -.14), (.16, -.14), (.20, .04), (.10, .16), (-.10, .16), (-.20, .04)]), .030, .008, euler(x=-28), (0, -1.035, z + .42)), "icesteel" if "icesteel" in MATS else "bluesteel", "mhead")
        for i in range(5):
            f.hard(tube([(0, -.98 + .09 * i, z + .58 + .02 * i), (0, -1.02 + .09 * i, z + .72 + .02 * i)], [.026, .001], 7), "ice" if "ice" in MATS else "gem", "mhead")
    f.c, f.hs = np.array([0, -.80, z + .34]), 2.2
    return f


# ------------------------------------------------------------------ oni ve ogre

def kanabo(f, side="R", length=1.05, size=1.0, mat="blacksteel", studs="bronze"):
    """Demir civili dev sopa."""
    d = unit((0, -.20, 1))
    g, _ = fist(f, side, d)
    s = f.s * size
    bone = "hand" + side
    f.hard(tube([g - d * .16 * s, g + d * .18 * s], .019 * s, 9), "leather_dark", bone, True)
    f.hard(lathe([(.022, 0), (.032, .05), (.060, length * .55), (.072, length * .92), (.060, length), (.001, length + .01)], g + d * .16 * s, d, 8), mat, bone, True)
    u_ = unit(np.cross(d, (1, 0, 0)))
    for row in range(6):
        h = .30 + row * .125
        r = .032 + .040 * min(1, h / .9)
        for k in range(8):
            a = k * math.tau / 8 + row * .39
            e = np.array([1, 0, 0]) * math.cos(a) + u_ * math.sin(a)
            o = g + d * (.16 + h) * s + e * r * s
            f.hard(tube([o - e * .008 * s, o + e * .032 * s], [.013 * s, .002 * s], 5), studs, bone, True)
    f.hard(lathe([(.001, -.01), (.036, -.01), (.036, .012), (.001, .016)], g - d * .17 * s, -d, 12), studs, bone, True)
    return g, d


def oni_unit(rank):
    name = CURRENT
    hide = "oniblue" if rank == 1 else "oniskin"
    f = man(name, s=1.06 + .05 * rank, b=1.34 + .05 * rank, m=1.42 + .07 * rank, leg=.90, arm=1.10, torso=hide, skin=hide, thigh=hide, shin=hide, boot=hide, belly=.25, stoop=12, tris=4800)
    face(f, "orc", eyes="eyegold", hs=1.14 + .02 * rank, stern=1)
    s, c = f.hs, f.c
    rnd, rows = random.Random(rank), []
    tone = ("black", "white", "white")[rank - 1]
    for i in range(70):
        a, up = rnd.uniform(-.5, math.pi + .5), rnd.uniform(.0, 1.3)
        d = np.array([math.cos(a) * math.cos(up), math.sin(a) * math.cos(up), math.sin(up)])
        o = c + (np.array([0, .024, .032]) + d * [.080, .095, .080]) * s
        l = rnd.uniform(.16, .30) * s
        rows.append(([o, o + d * .05 * s, o + (d * .10 + [0, .05, -.02]) * s, o + np.array([d[0] * .5, .55 + d[1] * .4, -.55]) * l + d * .07 * s], np.array([.016, .019, .015, .001]) * s))
    f.hard(strands_of(rows), tone, "head")
    for x in (1, -1):
        long = 1 + .22 * (rank - 1)
        f.hard(tube([c + np.array(p) * s for p in [(x * .045, -.070, .075), (x * .070, -.110, .120 * long), (x * .075, -.105, .175 * long), (x * .055, -.075, .225 * long)]], np.array([.024, .020, .013, .001]) * s, 10), "tusk" if rank < 3 else "gold", "head")
    # Kaplan postu etek, seritleriyle
    for k in range(3):
        skirt(f, "tigerhide", .20 + .05 * k, .05 + .02 * k, 7, .020)
        break
    panel(f, .05, -.30, (.11, .13), mat="Team", trim="bronze" if rank < 3 else "gold")
    w = leg_blend(f)
    ring = around(f, f.hz - .05 * f.s, .050 * f.s, 48)
    for i in range(0, 48, 4):
        p = ring[i]
        d = unit([p[0], p[1], 0])
        f.hard(tube([p + d * .012 + [0, 0, .07 * f.s], p + d * .022, p + d * .030 - [0, 0, .06 * f.s]], np.array([.004, .014, .002]) * f.s, 5, flat=.5), "pupil", "hips", weights=w)
    band(f, f.hz + .07, "string", .075, buckle="gold")
    # Iri tespih
    for i in range(15):
        a = i / 15 * math.tau
        x, zc = math.sin(a) * .165 * f.s * f.b * .8, f.hz + (.43 + .09 * math.cos(a)) * f.s
        front_ = math.cos(a) < .55
        y = float(np.nan_to_num(f.surface_y(x, zc, front_), nan=-.10 if front_ else .10)) + (-.028 if front_ else .028)
        f.hard(ball((x, y, zc), .030 * f.s, 9, 7), "lacquer_red" if i % 5 else "gold", "chest")
    for side in "LR":
        a, b_ = f.bind["fore" + side], f.bind["hand" + side]
        for t in (.55, .78):
            f.hard(tube([a + (b_ - a) * t, a + (b_ - a) * (t + .14)], [.058 * f.s * f.m ** .5, .054 * f.s * f.m ** .5], 14), "gold" if rank > 1 else "bronze", "fore" + side)
        a, b_ = f.bind["shin" + side], f.bind["foot" + side]
        f.hard(tube([a + (b_ - a) * .76, a + (b_ - a) * .92], .062 * f.s, 14), "gold" if rank > 1 else "bronze", "shin" + side)
    if rank > 1:
        sode(f, "lacquer", "Team", "gold", 1.12 + .08 * rank, 4)
    if rank == 3:
        # Omuzdan dolanan simsek halkasi: davullar
        for i in range(7):
            a = math.pi * (i / 6) * 1.15 - .24
            o = np.array([math.cos(a) * .44, .22, f.hz + .46 * f.s + math.sin(a) * .42])
            f.hard(lathe([(.001, -.045), (.062, -.045), (.070, 0), (.062, .045), (.001, .045)], o, (0, 1, 0), 14), "lacquer_red", "chest")
            f.hard(ball(o + [0, -.047, 0], (.026, .006, .026), 10, 6), "gold", "chest")
        pts = [np.array([math.cos(a) * .44, .225, f.hz + .46 * f.s + math.sin(a) * .42]) for a in np.linspace(-.24, math.pi * 1.15 - .24, 25)]
        f.hard(tube(pts, .014, 7), "gold", "chest")
        kanabo(f, "R", 1.16, 1.12, "blacksteel", "gold")
    elif rank == 2:
        kanabo(f, "R", 1.02, 1.02)
    else:
        club(f, "R", .95, "wood_dark", 12, 1.1)
    fist(f, "L")
    f.c, f.hs = c, s
    return f


def ogre_unit(rank):
    name = CURRENT
    f = man(name, s=1.20 + .08 * rank, b=1.52 + .05 * rank, m=1.50 + .08 * rank, leg=.80, arm=1.18, torso="ogreskin", skin="ogreskin", thigh="brown", shin="ogreskin", boot="ogreskin", belly=1.25, stoop=16, tris=4800)
    face(f, "orc", eyes="iris", hs=1.02, stern=1)
    hair(f, "darkhair", .12, 22, bald=True)
    topknot(f, "darkhair")
    skirt(f, "leather", .30, .04, 8, .018)
    panel(f, .03, -.34, (.14, .15), trim=None, mat="Team")
    band(f, f.hz + .03, "leather_dark", .11, buckle="bone_old")
    baldric(f, "leather_dark", r=.026, buckle="bronze")
    for side in "LR":
        a, b_ = f.bind["fore" + side], f.bind["hand" + side]
        f.hard(tube([a + (b_ - a) * .45, a + (b_ - a) * .95], [.074 * f.s, .062 * f.s], 14), "leather_dark", "fore" + side)
    # Boynunda kemik dizisi
    for i in range(9):
        a = (i - 4) * .24
        x, zc = math.sin(a) * .17 * f.s * 1.2, f.hz + (.44 - .07 * math.cos(a)) * f.s
        y = float(np.nan_to_num(f.surface_y(x, zc), nan=-.12)) - .016
        f.hard(tube([(x, y, zc + .02), (x * 1.02, y - .012, zc - .055)], [.015, .003], 6), "bone", "chest")
    axis = unit((.62, 0, .78))
    if rank == 2:
        pauldrons(f, "rust", "darksteel", 1.20, 3, spikes=3)
        cuirass(f, "rust", "darksteel", .018, abdomen=True, ridge=False)
        fur_collar(f, "wolf", None, 1.1, 120)
        kanabo(f, "R", 1.14, 1.10, "wood_dark", "darksteel")
    else:
        o = f.bind["armL"] + axis * .075 * f.s
        f.hard(lathe([(.135, -.05), (.130, .0), (.100, .055), (.045, .085), (.001, .088)], o, axis, 16), "wood_dark", "armL")
        for i in range(4):
            a = i * 1.57
            e = unit(axis + np.array([math.cos(a) * .6, math.sin(a) * .6, 0]))
            f.hard(tube([o + e * .09, o + e * .19], [.022, .001], 7), "bone", "armL")
        club(f, "R", 1.12, "bark", 9, 1.35)
    fist(f, "L")
    return f


# ------------------------------------------------------------------ dev orumcek

def giant_spider():
    f = Fig("spider", .92)
    f.s, f.b, f.hz = 1.0, 1.0, .55
    z = .52
    for bone, at, parent in (("root", (0, 0, 0), None), ("mbody", (0, 0, z), "root"), ("hips", (0, .05, z), "mbody"), ("chest", (0, -.1, z + .05), "hips"), ("head", (0, -.34, z + .06), "chest"), ("elite", (0, .5, z + .5), "chest"), ("tail", (0, .28, z + .08), "mbody")):
        f.bone(bone, at, parent)
    body, limb = "chitin_grey", "chitin2"
    g = f.soft(voxel=.0215, tris=5200, blend=.045, bump=(.007, 24))
    g.ell((0, -.06, z + .05), (.215, .240, .135), body, "chest")
    g.ell((0, -.32, z + .065), (.135, .130, .110), body, "head")
    g.ell((0, .20, z + .07), (.090, .090, .080), body, "mbody")
    g.ell((0, .60, z + .24), (.360, .430, .340), body, "tail")
    g.ell((0, .36, z + .14), (.190, .200, .180), body, "tail")
    g.tint((0, .60, z + .58), (.10, .36, .12), "#c9a24a", .9)
    g.tint((.16, .66, z + .50), (.06, .12, .12), "#c9a24a", .8, both=True)
    # Sekiz goz, zehir dislileri, dokunaclar
    for x, y, h, r in ((.030, -.438, .100, .026), (.078, -.412, .105, .019), (.055, -.400, .142, .014), (.100, -.370, .130, .012)):
        for k in (1, -1):
            f.hard(ball((k * x, y, z + h), r, 12, 9), "eyeruby", "head")
            f.hard(ball((k * (x + r * .3), y - r * .8, z + h + r * .4), r * .2, 6, 4), "glint" if "glint" in MATS else "pearl", "head")
    for x in (1, -1):
        g.cap((x * .045, -.43, z + .035), (x * .050, -.475, z - .060), .034, .026, limb, "head", k=.014)
        f.hard(tube([(x * .050, -.478, z - .055), (x * .040, -.500, z - .115), (x * .014, -.488, z - .165)], [.020, .014, .001], 8), "pupil", "head")
        f.hard(ball((x * .016, -.488, z - .172), .009, 7, 5), "greenfire", "head")
        f.hard(tube([(x * .115, -.40, z + .05), (x * .19, -.56, z + .10), (x * .17, -.68, z - .02), (x * .13, -.72, z - .12)], [.022, .019, .015, .003], 7), limb, "head")
    many_legs(f, z + .07, limb, 4, .98, .46, .044, .19, 1.25)
    for x in (1, -1):
        for i in range(4):
            y = (i / 3 - .5) * 1.25
            bone = "m" + (("FL" if x > 0 else "FR") if (i + (x > 0)) % 2 == 0 else ("BL" if x > 0 else "BR"))
            k = np.array([x * (.19 + .98 * .45), y * .62 + y * .35, z + .07 + .46])
            f.hard(ball(k, .056, 9, 7), body, bone)
            for j in range(7):
                t = j / 7
                a = np.array([x * .19, y * .62, z + .07])
                o = a + (k - a) * (.25 + .75 * t)
                f.hard(tube([o, o + [x * .02, 0, .055]], [.006, .0005], 4), body, bone)
    rnd, rows = random.Random(8), []
    for i in range(190):
        a, b = rnd.uniform(0, math.tau), rnd.uniform(-.2, 1.3)
        d = np.array([math.cos(a) * math.cos(b), math.sin(a) * math.cos(b), math.sin(b)])
        o = np.array([0, .60, z + .24]) + d * np.array([.355, .425, .335])
        rows.append(([o, o + d * .030 + [0, .02, 0], o + d * .050 + [0, .055, -.01]], [.0095, .007, .0005]))
    f.hard(strands_of(rows, 4), limb, "tail")
    f.hard(cloth(lambda u, v: np.array([(u - .5) * .26, .44 + .34 * v, z + .24 + .36 * math.sqrt(max(.02, 1 - ((u - .5) * .26 / .36) ** 2 - ((.44 + .34 * v - .60) / .43) ** 2)) + .010]), 7, 9, .012), "Team", "tail")
    f.c, f.hs = np.array([0, -.34, z + .08]), 1.4
    return f


# ------------------------------------------------------------------ kemik ejderha

def bone_dragon():
    f = Fig("bonedragon", 1.0)
    f.s, f.b, f.hz = 1.0, 1.0, 1.0
    z = 1.0
    mat, old, flame = "bone", "bone_old", "soulflame"
    for bone, at, parent in (("root", (0, 0, 0), None), ("mbody", (0, 0, z), "root"), ("hips", (0, .1, z), "mbody"), ("chest", (0, -.2, z + .05), "hips"), ("mneck", (0, -.48, z + .14), "chest"), ("head", (0, -.98, z + .72), "mneck"), ("elite", (0, -.2, z + .4), "chest"), ("tail", (0, .55, z), "hips"), ("tail2", (0, 1.15, z - .42), "tail")):
        f.bone(bone, at, parent)
    g = f.soft(voxel=.026, tris=6800, blend=.022, bump=(.006, 22))
    spine = lambda y: z + .24 - .05 * math.cos(y * 3)
    for i in range(18):
        y = -.48 + i * .060
        g.ell((0, y, spine(y)), (.052, .030, .046), mat, "chest" if y < .05 else "hips")
        f.hard(tube([(0, y, spine(y) + .02), (0, y + .05, spine(y) + .15 - .004 * abs(i - 6) ** 1.5)], [.022, .002], 6), old, "chest" if y < .05 else "hips")
    for i in range(9):
        y = -.42 + i * .090
        w, deep = .25 + .060 * math.sin(i / 8 * math.pi), .50 - .020 * abs(i - 3)
        for x in (1, -1):
            f.hard(tube([np.array([x * w * math.sin(a), y + .09 * (1 - math.cos(a)), spine(y) - deep * (1 - math.cos(a)) * .5]) for a in np.radians([6, 36, 70, 104, 138, 165 if i < 6 else 118])], [.024, .023, .020, .018, .015, .010], 7), mat, "chest" if y < .05 else "hips")
    g.cap((0, -.48, z - .18), (0, .12, z - .20), .045, .030, mat, "chest")
    # Gogus kafesinde yanan ruh
    g2 = f.soft(voxel=.030, tris=700, blend=.06, bump=(.03, 9))
    g2.ell((0, -.16, z + .02), (.110, .150, .130), flame, "chest")
    for x in (1, -1):
        g.cap((x * .10, -.30, z + .26), (x * .24, -.42, z + .02), .060, .048, mat, "chest")
        g.ell((x * .13, .44, z + .10), (.085, .150, .075), mat, "hips", k=.03)
    neck = [np.array(p) for p in ((0, -.46, z + .20), (0, -.60, z + .30), (0, -.73, z + .42), (0, -.84, z + .55), (0, -.93, z + .68))]
    for a, b in zip(neck, neck[1:]):
        for t in (0, .5):
            o = a + (b - a) * t
            g.ell(o, (.056, .050, .050), mat, "mneck")
            f.hard(tube([o, o + [0, .08, .09]], [.022, .002], 6), old, "mneck")
    path = [np.array(p) for p in ((0, .55, z + .08), (0, .90, z - .16), (0, 1.25, z - .44), (.16, 1.62, z - .64), (.40, 1.92, z - .70), (.60, 2.12, z - .60))]
    for i, (a, b) in enumerate(zip(path, path[1:])):
        for k in range(5):
            o = a + (b - a) * k / 5
            r = .060 - .0095 * (i + k / 5)
            g.ell(o, (r, r * 1.1, r), mat, "tail" if i < 2 else "tail2")
            f.hard(tube([o, o + [0, .03, .12 - .018 * i]], [r * .45, .001], 5), old, "tail" if i < 2 else "tail2")
    # Kafatasi
    c, s = np.array([0, -1.02, z + .78]), 2.25
    p, r = (lambda x, y, h: c + np.array([x, y, h]) * s), (lambda *a: np.array(a) * s)
    h_ = f.soft(voxel=.0165, tris=3800, blend=.030, bump=(.004, 30))
    h_.ell(p(0, .01, .02), r(.066, .085, .058), mat, "head")
    h_.cap(p(0, -.05, .012), p(0, -.225, -.018), .050 * s, .026 * s, mat, "head")
    h_.cap(p(.040, -.02, -.050), p(.012, -.205, -.072), .017 * s, .014 * s, mat, "head", k=.02, both=True)
    h_.ell(p(.046, .012, -.022), r(.022, .050, .030), mat, "head", both=True, k=.02)
    h_.cap(p(.030, -.075, .050), p(.060, .0, .058), .012 * s, .016 * s, mat, "head", k=.02, both=True)
    h_.ell(p(.048, -.048, .024), r(.026, .030, .024), mat, "head", cut=True, k=.012, both=True)
    h_.ell(p(.018, -.215, .006), r(.011, .020, .010), mat, "head", cut=True, k=.008, both=True)
    h_.tint(p(.048, -.048, .024), r(.034, .04, .032), "#0d0a07", .95, both=True)
    for x in (1, -1):
        f.hard(ball(p(x * .044, -.046, .024), .0150 * s, 12, 9), flame, "head")
        for i in range(8):
            y = -.070 - .145 * i / 7
            big = .034 if i in (5, 6) else .022
            f.hard(tube([p(x * (.044 - .020 * i / 7), y, -.024), p(x * (.043 - .020 * i / 7), y - .004, -.024 - big)], [.0062 * s, .0006], 6), "tusk", "head")
            f.hard(tube([p(x * (.036 - .018 * i / 7), y + .008, -.062), p(x * (.036 - .018 * i / 7), y + .006, -.040)], [.0052 * s, .0006], 5), "tusk", "head")
        f.hard(tube([p(x * .042, .05, .060), p(x * .080, .13, .110), p(x * .100, .24, .130), p(x * .085, .36, .195)], np.array([.026, .022, .014, .001]) * s, 10), old, "head")
        f.hard(tube([p(x * .066, .05, .0), p(x * .110, .12, -.01), p(x * .130, .19, .02)], np.array([.016, .011, .001]) * s, 8), old, "head")
    # Bacaklar
    for key, (sx, sy) in SPLIT.items():
        a = np.array([sx * .25, -.36 if sy < 0 else .44, z - .02])
        b = a + np.array([sx * .05, .07 if sy < 0 else -.10, -.46])
        d = a + np.array([sx * .04, -.02 if sy < 0 else .08, -.88])
        up, down = "m" + key, "m" + key + "2"
        f.bone(up, a, "mbody")
        f.bone(down, b, up)
        g.cap(a, b, .050, .042, mat, up)
        g.ell(a, np.ones(3) * .078, mat, up)
        g.ell(b, np.ones(3) * .064, mat, down)
        g.cap(b, d, .038, .032, mat, down)
        g.ell(d, np.ones(3) * .052, mat, down)
        for i in range(4):
            q = (i - 1.5) * .42
            o = d + np.array([math.sin(q) * .05, -math.cos(q) * .05, -.04])
            e = np.array([d[0] + math.sin(q) * .17, d[1] - math.cos(q) * .19, .045])
            f.hard(tube([o, (o + e) / 2 + [0, 0, .02], e], [.026, .022, .018], 7), mat, down)
            f.hard(tube([e, e + np.array([math.sin(q) * .05, -math.cos(q) * .06, .0]), e + np.array([math.sin(q) * .08, -math.cos(q) * .10, -.04])], [.020, .015, .001], 7), "hoof", down)
    wings(f, 1.80, old, "rag", "chest", (.18, -.16, z + .26), up=.95)
    f.c, f.hs = c, s
    return f


# ------------------------------------------------------------------ deniz yilani

def sea_serpent():
    f = Fig("seaserpent", .96)
    f.s, f.b, f.hz = 1.0, 1.0, .8
    z = .55
    for bone, at, parent in (("root", (0, 0, 0), None), ("mbody", (0, .1, z), "root"), ("hips", (0, .1, z), "mbody"), ("chest", (0, -.1, z + .3), "hips"), ("mneck", (0, -.25, z + .55), "chest"), ("head", (0, -.46, z + 1.02), "mneck"), ("elite", (0, 0, z + .6), "chest"), ("tail", (0, .45, z - .1), "hips"), ("tail2", (0, 1.05, z + .10), "tail")):
        f.bone(bone, at, parent)
    body, under = "serpent", "serpent2"
    g = f.soft(voxel=.024, tris=7200, blend=.045, bump=(.008, 24))
    neck = [(0, .20, -.10), (0, -.05, .24), (0, -.28, .62), (0, -.30, 1.00), (0, -.34, 1.32), (0, -.50, 1.52)]
    rr = [.235, .240, .205, .165, .140, .125]
    for i in range(5):
        g.cap(neck[i], neck[i + 1], rr[i], rr[i + 1], body, ("hips", "chest", "chest", "mneck", "mneck")[i])
    for i in range(1, 6):
        o = np.array(neck[i])
        g.ell(o + [0, -rr[i] * .62, 0], (rr[i] * .62, rr[i] * .55, .15), under, ("hips", "chest", "chest", "mneck", "mneck", "mneck")[i], k=.03)
    humps = [(0, .20, -.10), (0, .46, .18), (0, .78, .30), (0, 1.06, .08), (0, 1.26, -.12), (.10, 1.50, .05), (.26, 1.74, .22), (.42, 1.92, .16), (.58, 2.02, -.06)]
    hr = [.225, .215, .195, .170, .150, .125, .095, .060, .030]
    for i in range(8):
        g.cap(humps[i], humps[i + 1], hr[i], hr[i + 1], body, "hips" if i < 1 else "tail" if i < 4 else "tail2")
    SNOUTS["seaserpent"] = ("tac", 1.10, "gem", "gem") if "SNOUTS" in globals() else None
    f.bind["head"] = np.array([0, -.50, 1.52])
    snout_head(f, body, under, 2.05, True, 1.15, "eyegold", None)
    # Sirt ve yanak yuzgecleri
    for i in range(22):
        t = i / 21
        k = t * 4.9
        j = min(4, int(k))
        a, b = np.array(neck[5 - j]), np.array(neck[4 - j])
        o = a + (b - a) * (k - j)
        r = rr[5 - j] + (rr[4 - j] - rr[5 - j]) * (k - j)
        back = np.array([0, 1, .15 + .2 * t])
        q = o + unit(back) * r * .9
        f.hard(tube([q, q + [0, .10 + .05 * math.sin(t * 3), .07], q + [0, .19 + .07 * math.sin(t * 3), .05]], [.030, .018, .001], 6, flat=.4), "Team", ("mneck", "mneck", "chest", "chest", "hips")[min(4, j)])
    for x in (1, -1):
        c, s = f.c, f.hs
        for k in range(5):
            a = -.5 + k * .42
            o = c + np.array([x * .070, .040, -.005]) * s
            e = o + np.array([x * (.085 + .02 * math.sin(k)), .070 + .01 * k, math.sin(a) * .095]) * s
            f.hard(tube([o, (o + e) / 2, e], np.array([.0085, .0065, .001]) * s, 5), "gold", "head")
        def frill(u, v, x=x, c=c, s=s):
            a = -.5 + u * 1.68
            return c + np.array([x * (.070 + .080 * v), .040 + .072 * v + .012 * u, -.005 + math.sin(a) * .090 * v]) * s
        f.hard(cloth(frill, 13, 5, .010), "Team", "head")
    for i, (h, r_) in enumerate(zip(humps[1:4], hr[1:4])):
        for k in range(4):
            q = np.array(h) + [0, (k - 1.5) * .10, r_ * .92 - .02 * (k - 1.5) ** 2]
            f.hard(tube([q, q + [0, .05, .10], q + [0, .11, .16]], [.028, .017, .001], 6, flat=.4), "Team", "tail")
    end = np.array(humps[-2])
    for x in (1, -1):
        f.hard(cloth(lambda u, v, x=x: end + np.array([.10 + .16 * v, .08 + .10 * v + .05 * u, x * (.02 + .22 * v * (1 - .4 * u))]), 6, 5, .010), "Team", "tail2")
    return f


# ------------------------------------------------------------------ ates ruhu

def fire_spirit():
    f = man("firespirit", s=1.04, b=1.10, m=1.10, torso="charcoal", skin="charcoal", thigh="charcoal", legs=False, hands="charcoal", bump=(.016, 15), pose={"armR": (-.62, -.20, -.62), "foreR": (.10, -.70, .70), "armL": (.62, -.20, -.62), "foreL": (-.10, -.70, .70)})
    skull(f, 1.06, "flamecore", "charcoal")
    rnd = random.Random(3)
    s, c = f.hs, f.c

    def blaze(bone, centre, radius, count, high, tones, out=.25, size=.030):
        for tone in tones:
            rows = []
            for i in range(count):
                a = rnd.uniform(0, math.tau)
                d = np.array([math.cos(a), math.sin(a), 0])
                o = np.array(centre) + d * np.array(radius)[[0, 1, 1]] * [1, 1, 0] + [0, 0, rnd.uniform(-1, 1) * radius[2]]
                l = high * rnd.uniform(.55, 1.15)
                side = np.array([rnd.uniform(-.05, .05), rnd.uniform(-.02, .08), 0])
                rows.append(([o, o + d * out * l * .5 + [0, 0, l * .35], o + d * out * l * .6 + [0, 0, l * .75] + side, o + d * out * l * .3 + [0, 0, l * 1.15] + side * 2], [size, size * 1.25, size * .7, size * .04]))
            f.hard(strands_of(rows, 6, .62), tone, bone)
    # Bacak yerine donen alev girdabi
    f.bone("tail", (0, .02, f.hz - .10), "hips")
    for k, tone in enumerate(("flame2", "flame1", "flamecore")):
        for j in range(5):
            a0 = j * math.tau / 5 + k * .5
            pts = []
            for t in np.linspace(0, 1, 10):
                a = a0 + t * 4.2
                r = (.190 - .165 * t ** .8) * (1 - .18 * k)
                pts.append((math.cos(a) * r, math.sin(a) * r + .05 * t, f.hz - .02 - .80 * t))
            f.hard(tube(pts, np.linspace(.062 - .010 * k, .006, 10), 7, flat=.7), tone, "tail")
    blaze("hips", (0, 0, f.hz), (.150, .110, .05), 16, .34, ("flame2", "flame1"), .5)
    blaze("chest", (0, .02, f.hz + .40 * f.s), (.150, .090, .10), 18, .34, ("flame1", "flame2"), .45)
    blaze("head", c + np.array([0, .03, .05]) * s, np.array([.070, .080, .03]) * s, 24, .36, ("flame2", "flame1", "flamecore"), .22, .026)
    for side in "LR":
        r, t = f.pose()["hand" + side]
        fist(f, side)
        for tone, n_, size in (("flame2", 9, .030), ("flame1", 9, .024), ("flamecore", 6, .018)):
            rows = []
            for i in range(n_):
                a = rnd.uniform(0, math.tau)
                o = t + np.array([math.cos(a) * .035, math.sin(a) * .035 - .03, .0])
                l = rnd.uniform(.14, .28)
                rows.append(([o, o + [math.cos(a) * .03, math.sin(a) * .03, l * .4], o + [0, .02, l]], [size, size * 1.1, .001]))
            f.hard(strands_of(rows, 6), tone, "hand" + side, True)
        blaze("arm" + side, f.bind["arm" + side], (.060, .060, .03), 8, .22, ("flame1",), .5, .022)
    # Gogus catlaklarindan kor
    for pts in ([(-.10, .44), (-.03, .38), (.02, .42), (.09, .35)], [(-.06, .30), (.0, .25), (.06, .28)], [(.03, .42), (.01, .30), (.04, .18)]):
        surface_line(f, pts, .010, "flamecore", steps=4, lift=.002)
    band(f, f.hz + .05, "blacksteel", .05, buckle="flamecore")
    pauldrons(f, "blacksteel", "bronze", 1.02, 2, spikes=2)
    panel(f, .04, -.30, (.07, .05), mat="Team", trim=None)
    return f


# ------------------------------------------------------------------ elflerin geyikleri

_plain_elf_rider = elf_rider


def elf_rider(name, rank):
    """Elf gozculeri at yerine dallanan boynuzlu geyiklere biner."""
    coat = ("stag", "stagpale", "stagwhite")[rank - 1]
    kept = globals()["horse"]

    def stag(f, coat_="", mane="", cloth_mat="Team", armor=False):
        kept(f, coat, coat, cloth_mat, False)
        f.hards = [h for h in f.hards if not (h[3] == coat and h[4] in ("mneck", "tail") and len(h[0]) > 900)]
        z = f.bind["mbody"][2]
        for x in (1, -1):
            beam = [np.array([x * a, b, z + c_]) for a, b, c_ in ((.030, -.745, .665), (.070, -.700, .80), (.170, -.640, .95), (.255, -.640, 1.12), (.250, -.700, 1.30 + .05 * rank))]
            f.hard(tube(beam, [.020, .019, .016, .012, .002], 9), "bone_old" if rank < 3 else "gildfeather", "mhead")
            for k, (i, t, d) in enumerate(((0, .6, (.02, -.14, .10)), (1, .5, (.03, -.15, .12)), (2, .2, (-.03, .04, .17)), (2, .9, (.13, -.04, .12)), (3, .4, (.12, .02, .14)), (3, .1, (-.07, -.05, .16)))[:3 + rank]):
                o = beam[i] + (beam[i + 1] - beam[i]) * t
                d = np.array(d) * [x, 1, 1]
                f.hard(tube([o, o + d * .6 + [0, 0, -.01], o + d], [.012, .009, .001], 7), "bone_old" if rank < 3 else "gildfeather", "mhead")
        rnd = random.Random(rank)
        pelt(f, [(np.array([math.sin(a) * .12, -.44 - .16 * t - .06 * math.cos(a), z + .08 + .26 * t]), (math.sin(a), -math.cos(a), 0), (math.sin(a) * .2, .1, -1)) for t, a in [(rnd.random(), rnd.uniform(-1.5, 1.5)) for _ in range(60)]], "stagwhite" if rank < 3 else "stagpale", "mneck", .13, .020, 3, .020)
        g = f.soft(voxel=.018, tris=400, blend=.03)
        g.ell((0, .575, z + .11), (.035, .055, .085), "stagwhite", "tail")
        leaf_ = [(np.array([x * (.20 + .02 * math.sin(i)), -.30 + i * .07, z + .26 - .03 * abs(i - 4)]), i) for x in (1, -1) for i in range(9)]
        for o, i in leaf_:
            f.hard(tube([o, o + [0, .03, -.02], o + [0, .07, -.05]], [.008, .024, .001], 6, flat=.35), "leaf" if i % 2 else "leaf2", "mbody")
    globals()["horse"] = stag
    try:
        return _plain_elf_rider(name, rank)
    finally:
        globals()["horse"] = kept


UNITS_6 = {
    "fencer": lambda: fencer_unit(1), "duelist": lambda: fencer_unit(2), "virtuoso": lambda: fencer_unit(3), "paladin": paladin,
    "goblin": lambda: goblin_unit(1), "impaler": lambda: goblin_unit(2), "rouser": lambda: goblin_unit(3),
    "skelrider": lambda: bone_rider(1), "boneknight": lambda: bone_rider(2), "deathknight": lambda: bone_rider(3), "dreadbat": dread_bat,
    "dwarfscout": lambda: dwarf_ranger(1), "pathfinder": lambda: dwarf_ranger(2), "explorer": lambda: dwarf_ranger(3),
    "mermaid": lambda: mermaid_unit(1), "enchantress": lambda: mermaid_unit(2), "siren": lambda: mermaid_unit(3),
    "herbalist": lambda: healer_unit(1), "physician": lambda: healer_unit(2),
    "mammoth": lambda: mammoth(1), "warmammoth": lambda: mammoth(2),
    "oni": lambda: oni_unit(1), "akaoni": lambda: oni_unit(2), "oniboss": lambda: oni_unit(3),
    "ogre": lambda: ogre_unit(1), "ogrechief": lambda: ogre_unit(2),
    "spider": giant_spider, "bonedragon": bone_dragon, "seaserpent": sea_serpent, "firespirit": fire_spirit,
    "elfscout": lambda: elf_rider("elfscout", 1), "elfrider": lambda: elf_rider("elfrider", 2), "elfoutrider": lambda: elf_rider("elfoutrider", 3),
}
