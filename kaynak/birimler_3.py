# Ejderler, kertenkeleler, nagalar, col halki ve canavarlar.

# birim: (boynuz bicimi, burun boyu, sorguc, goz)
SNOUTS = {
    "drakeflare": ("koc", 1.0, None, "eyegold"), "flameheart": ("tac", 1.05, "ember", "ember"), "drakeburner": ("geri", 1.10, None, "eyegold"), "firedrake": ("cift", 1.12, "ember", "ember"),
    "inferno": ("tac", 1.18, "ember", "ember"), "drakefighter": ("geri", .98, None, "eyegreen"), "drakewarrior": ("koc", 1.0, None, "eyegold"), "drakeblade": ("mizrak", 1.02, "Team", "eyered"),
    "drakeclasher": ("kisa", .92, None, "eyegold"), "drakethrasher": ("koc", .94, None, "eyered"), "drakeenforcer": ("tac", .95, None, "ember"), "arbiter": ("mizrak", 1.0, None, "eyeblue"), "warden": ("cift", 1.0, "Team", "eyeblue"),
    "drakeglider": ("mizrak", 1.22, "Team", "eyeblue"), "skydrake": ("cift", 1.26, "Team", "eyeblue"), "hurricane": ("tac", 1.28, "Team", "eyeblue"),
    "saurian": ("yok", .95, "Team", "eyegold"), "sauriansoldier": ("yok", 1.02, "leaf3", "eyered"), "saurianflanker": ("yok", 1.08, "ember", "eyered"), "augur": ("yok", .90, "Team", "eyeblue"), "soothsayer": ("kisa", .92, "feather2", "eyeblue"), "oracle": ("mizrak", .95, "purple", "eyegreen"),
}


def snout2(f, mat, under, hs):
    look, long, crest_, eyes = SNOUTS[CURRENT]
    snout_head(f, mat, under, hs, False, long, eyes, crest=crest_)
    s, c = f.hs, f.c
    p = lambda x, y, z: c + np.array([x, y, z]) * s
    horn = lambda pts, r0, m="bone_old": f.hard(tube([p(*q) for q in pts], np.linspace(r0, .001, len(pts)) * s, 9), m, "head")
    for x in (1, -1):
        if look in ("geri", "cift", "tac"):
            horn([(x * .042, .05, .065), (x * .075, .13, .12), (x * .088, .23, .145), (x * .075, .33, .20)], .027)
        if look in ("cift", "tac"):
            horn([(x * .066, .055, .030), (x * .115, .12, .050), (x * .140, .20, .080), (x * .130, .27, .130)], .021)
        if look == "tac":
            horn([(x * .020, .02, .080), (x * .028, .05, .130), (x * .024, .10, .185)], .016)
            horn([(x * .060, -.030, .058), (x * .085, -.010, .100), (x * .090, .03, .135)], .012)
        if look == "koc":
            horn([(x * .050, .04, .062), (x * .105, .085, .085), (x * .150, .080, .040), (x * .155, .030, -.010), (x * .130, -.015, .000), (x * .122, -.020, .030)], .031)
        if look == "mizrak":
            horn([(x * .036, .045, .070), (x * .050, .20, .125), (x * .058, .38, .165)], .024)
        if look == "kisa":
            horn([(x * .045, .03, .070), (x * .075, .06, .115), (x * .080, .06, .150)], .024)
        horn([(x * .070, .05, .0), (x * .11, .11, .0), (x * .125, .17, .03)], .015)
        for i in range(4):
            horn([(x * (.040 - .006 * i), .0 - .05 * i, -.052 - .002 * i), (x * (.048 - .006 * i), .015 - .05 * i, -.078)], .008)


def drake2(name, mat, rank, wing=1.0, belly="drakebelly", **options):
    k = rank - 1
    f = man(name, **{"s": 1.08 + .05 * k, "b": 1.24 + .04 * k, "m": 1.32 + .05 * k, "leg": .90, "torso": mat, "skin": mat, "thigh": mat, "shin": mat, "boot": mat, "bump": (.007, 34), "tris": 4600, "scale": .72, **options})
    g = f.softs[0]
    g.tint((0, -.14, f.hz + .22), (.13, .12, .30), MATS[belly][0], .85)
    f.bind["head"] = f.bind["head"] + np.array([0, -.09, .10])
    g.cap((0, .01, f.hz + .52), (0, -.07, f.hz + .76), .105, .078, mat, "head")
    snout2(f, mat, belly, 1.18)
    f.bind["crest"] = f.c + [0, 0, .05]
    long_tail(f, mat, belly, 1.05 + .06 * k)
    # Karinda enine plakalar
    for i in range(7):
        z = f.hz + .44 - i * .062
        surface_line(f, [(-.075 * f.b + .006 * i, z), (0, z - .014), (.075 * f.b - .006 * i, z)], .012, belly, flat=.6, lift=-.002, steps=4)
    for i in range(6):
        o = np.array([0, float(np.nan_to_num(f.surface_y(0, f.hz + (.50 - i * .08), False), nan=.12)), f.hz + .50 - i * .08])
        l = 1 + .28 * k
        f.hard(tube([o - [0, .03, 0], o + np.array([0, .05, .03]) * l, o + np.array([0, .085, .075]) * l], np.array([.024, .015, .001]) * l, 6), "bone_old", "chest")
    if wing:
        wings(f, wing, mat, "membrane" if mat in ("drake", "drake_gold") else {"drake_green": "leaf3", "drake_blue": "wing_blue", "drake_black": "magma_dim"}.get(mat, "membrane"))
    for side in "LR":
        q = f.bind["foot" + side]
        for i in (-1, 0, 1):
            o = q + np.array([i * .034, -.16, -.055])
            f.hard(tube([o, o + [0, -.05, .008], o + [0, -.085, -.026]], [.017, .012, .001], 6), "bone_old", "foot" + side)
    return f


def drake_dress(f, skirt_="leather", trim=None, faulds_=None):
    skirt(f, skirt_, .20, .05, 7, trim=trim)
    panel(f, .06, -.38, (.10, .11), trim=trim or None)
    if faulds_:
        faulds(f, faulds_, trim, 3, .15, .06)
    band(f, f.hz + .07, "leather_dark", .065, buckle="gold" if trim == "gold" else "bone")


def drake_leader(rank):
    f = drake2(CURRENT, "drake_gold", rank + 1, 1.06 + .06 * rank, s=1.12 + .05 * rank)
    plate_ = "darksteel" if rank == 1 else "blacksteel"
    drake_dress(f, "leather_dark", "gold", plate_)
    cuirass(f, plate_, "gold", .024)
    pauldrons(f, plate_, "gold", 1.32 + .12 * rank, 3, spikes=1 + rank)
    limb_guard(f, "fore", plate_, "gold", r=(.060, .046))
    limb_guard(f, "shin", plate_, "gold", r=(.066, .050))
    medallion(f, "gold", "ember", .34, .045)
    if rank > 1:
        shoulder_beast(f, "dragon", "gold", 1.0)
        back_banner(f, .95, "Team", FANG, "gold")
    longsword(f, length=1.06 + .10 * rank, width=.040, mat="darksteel" if rank == 1 else "ember_steel")
    claws(f, "L")
    return f


def burner(rank):
    f = drake2(CURRENT, "drake" if rank < 3 else "drake_black", rank, 1.0 + .06 * (rank - 1))
    drake_dress(f, "leather" if rank < 3 else "leather_dark", None if rank == 1 else "bronze", "darksteel" if rank == 3 else None)
    limb_guard(f, "fore", ("leather_dark", "bronze", "blacksteel")[rank - 1], "bronze", r=(.060, .046))
    baldric(f, "leather_dark", r=.022, buckle="bone")
    if rank > 1:
        pauldrons(f, ("bronze", "blacksteel")[rank - 2], "gold", 1.1 + .1 * rank, 2, spikes=rank)
        # Gogsunde kor gibi yanan catlaklar
        rnd = random.Random(rank)
        for i in range(5 + 4 * (rank - 1)):
            x, z = rnd.uniform(-.10, .10), rnd.uniform(.16, .48)
            surface_line(f, [(x, z), (x + rnd.uniform(-.03, .03), z - .03), (x + rnd.uniform(-.05, .05), z - .07)], .0065, "magma", flat=.8, lift=.004, steps=2)
    claws(f, "L")
    claws(f, "R")
    for side in ("LR" if rank > 1 else ""):
        t = f.pose()["hand" + side][1]
        f.hard(ball(t + [0, -.10, .06], .035 + .01 * rank, 9, 7), "ember", "hand" + side, True)
    return f


def fighter(rank):
    f = drake2(CURRENT, "drake_green", rank, .92 + .05 * rank)
    metal = ("bronze", "steel", "brightsteel")[rank - 1]
    drake_dress(f, "leather", None if rank == 1 else "gold", metal if rank > 1 else None)
    if rank > 1:
        cuirass(f, metal, "gold", .018, abdomen=rank > 2)
    pauldrons(f, metal, "gold", 1.12 + .13 * rank, 1 + rank)
    limb_guard(f, "fore", metal, "gold", r=(.060, .046))
    if rank > 1:
        limb_guard(f, "shin", metal, "gold", r=(.066, .050))
    if rank == 1:
        cleaver(f, length=.86, mat="steel")
        claws(f, "L")
    elif rank == 2:
        longsword(f, length=1.08, width=.040)
        shield(f, "round", .86, rim="gold")
    else:
        longsword(f, "R", 1.02, .036)
        longsword(f, "L", 1.02, .036)
        cape(f, "Team", .70, ragged=True)
    return f


def clasher(rank, holy=False):
    f = drake2(CURRENT, "drake" if not holy else "drake_white", rank, 0, s=1.12 + .05 * (rank - 1), b=1.34, m=1.42, belly="drakebelly")
    metal = ("steel", "darksteel", "blacksteel")[rank - 1] if not holy else ("steel", "brightsteel", "silver")[rank - 1]
    trim = "bronze" if rank == 1 else "gold"
    drake_dress(f, "leather_dark", trim, metal)
    cuirass(f, metal, trim, .028)
    gorget(f, metal)
    pauldrons(f, metal, trim, 1.40 + .12 * (rank - 1), 3, spikes=0 if holy else 2 * (rank - 1))
    limb_guard(f, "fore", metal, trim, r=(.064, .050))
    limb_guard(f, "shin", metal, trim, r=(.070, .052))
    if rank > 1:
        medallion(f, "gold", "gem" if holy else "ember", .30, .045)
        cape(f, "Team", .78, ragged=not holy)
    if holy:
        halberd(f, reach=1.16 + .08 * rank, tail=.75, kind="halberd", mat=metal)
        two_hands(f, SHAFT, .23)
    elif rank < 3:
        spear(f, reach=1.1 + .06 * rank, tail=.7, mat=metal)
        shield(f, "tower", .95 + .06 * rank, rim="darksteel", emblem=FANG if rank > 1 else None)
    else:
        morningstar(f, length=.72, size=1.4)
        shield(f, "tower", 1.16, rim="gold", emblem=FANG)
    return f


def glider(rank):
    f = drake2(CURRENT, "drake_blue", rank, 1.22 + .10 * (rank - 1), s=1.04 + .04 * (rank - 1), b=1.06, m=1.08)
    drake_dress(f, "leather", None if rank == 1 else "silver")
    if rank > 1:
        pauldrons(f, ("bronze", "silver")[rank - 2], "gold", 1.0 + .1 * rank, 2)
        limb_guard(f, "fore", ("bronze", "silver")[rank - 2], "gold", r=(.054, .042))
        medallion(f, "silver", "gem", .36, .034)
    if rank > 2:
        circlet_ = [f.c + np.array([math.cos(a) * .10, .02 + math.sin(a) * .11, .055]) * f.hs for a in np.linspace(0, math.tau, 25)]
        f.hard(tube(circlet_, .008, 6), "silver", "head")
        cuirass(f, "silver", "gold", .014, abdomen=False)
    claws(f, "L")
    claws(f, "R")
    return f


def lizard2(rank, magic=0):
    """magic: 0 savasci, 1 buz kahini, 2 lanet kahini"""
    tone = {0: ("lizard", "lizard_red", "lizard_dark"), 1: ("lizard", "lizard_pale", "lizard_pale"), 2: ("lizard_dark", "lizard_dark", "lizard_dark")}[magic][rank - 1]
    k = rank - 1
    f = man(CURRENT, s=.90 + .05 * k, b=.94 + .04 * k, m=.90 + .06 * k, leg=.92, torso=tone, skin=tone, thigh=tone, shin=tone, boot=tone, stoop=16, bump=(.005, 40))
    f.softs[0].tint((0, -.12, f.hz + .22), (.10, .10, .26), MATS["lizard2"][0], .85)
    snout2(f, tone, "lizard2", 1.12)
    long_tail(f, tone, "lizard2", .86 + .05 * k, rank > 1)
    tattoo(f, "#7a2a1c" if not magic else "#e0d8b0", rank + 3)
    skirt(f, "leather", .20, .05, 7)
    panel(f, .06, -.32, (.08, .09), trim="bronze" if rank > 1 else None)
    band(f, f.hz + .07, "leather_dark", buckle="bone")
    for i in range(7):
        a = math.pi + (i - 3) * .36
        o = np.array([-math.sin(a) * .125, math.cos(a) * .115, f.hz + .42 + .02 * abs(i - 3)])
        f.hard(tube([o, o * [1.15, 1.2, 1] - [0, 0, .06 + .02 * (i % 2)]], [.012, .002], 5), "bone", "chest")
    if magic:
        cape(f, "Team" if magic == 1 else "purple", .72 + .1 * k, trim="bone_old", ragged=magic == 2)
        mantle(f, "feathercloak" if rank > 1 else "Team", None, .15, dag=.035)
        if rank > 1:
            # Tuy tac
            for i in range(9):
                a = math.pi * (i / 8)
                o = f.c + np.array([math.cos(a) * .08, .06, .05 + math.sin(a) * .05]) * f.hs
                f.hard(blade([(0, .008), (.05, .020), (.20 + .05 * math.sin(a), .001)], .003, o, (math.cos(a) * .7, .35, .3 + math.sin(a)), (math.sin(a), 0, -math.cos(a))), ("feather2", "Team", "ember")[i % 3], "head")
        if magic == 2:
            serpent_staff(f, mat="bone_old", gem="greenfire", reach=.80)
        else:
            staff(f, orb="gem", claw="bone", reach=.72 + .08 * k, tail=.72)
        magic_hand(f, orb="gem" if magic == 1 else "greenfire")
    else:
        pauldrons(f, ("leather_dark", "bronze", "darksteel")[k], "bronze", .92 + .12 * k, 2, spikes=k)
        limb_guard(f, "fore", ("leather_dark", "bronze", "darksteel")[k], "bronze", r=(.046, .036))
        baldric(f, "leather", r=.014, buckle="bone")
        if rank > 1:
            javelins(f, 3, "bone")
            cuirass(f, "greenscale" if rank == 2 else "darkscale", "bronze", .010, abdomen=False, ridge=False)
        spear(f, reach=.95 + .08 * k, tail=.6, mat=("bone", "steel", "darksteel")[k])
        shield(f, "leaf", .76 + .08 * k, rim="bronze", emblem=FANG if rank > 1 else None)
    return f


# ------------------------------------------------------------------ nagalar

def naga2(tone, pattern, **options):
    f = naga(CURRENT, tone=tone, **options)
    # Sirtta ve baslikta desen
    c, z = f.c, f.hz
    rnd = random.Random(CURRENT)
    body = f.softs[0]
    for i in range(12):
        body.tint((rnd.uniform(-.14, .14), .10, z + rnd.uniform(-.05, .5)), (.03, .08, .02), pattern, .75)
    tail = f.softs[-1]
    for i in range(16):
        t = i / 15
        tail.tint((.05 * math.sin(t * 9), -.02 + .5 * t, z - .30 - .55 * t), (.16, .035, .05), pattern, .65)
    return f


def naga_queen(rank):
    f = naga2("nagablue" if rank == 1 else "nagapurple", "#e0b040", s=1.05 + .05 * (rank - 1), robed="female")
    crown(f, "gold", 9, .10 + .03 * (rank - 1))
    cuirass(f, "goldscale" if rank > 1 else "gold", "gold", .012, abdomen=False, ridge=False)
    pauldrons(f, "gold", "gold", 1.0 + .14 * (rank - 1), 2, spikes=2)
    cape(f, "Team", .74, .20 + .03 * rank, .32)
    medallion(f, "gold", "gem" if rank == 1 else "eyered", .36, .036)
    limb_guard(f, "fore", "gold", "gold", r=(.048, .036))
    mantle(f, "Team", "gold", .13, dag=.02)
    if rank > 1:
        shoulder_beast(f, "dragon", "gold", .9)
        for x in (1, -1):
            f.hard(cloth(lambda u, v, x=x: f.c + np.array([x * (.12 + .16 * v), .08 + .06 * v, .02 + .24 * u * (1 - .4 * v) - .06 * v]) * f.hs, 6, 7, .008), "Team", "head")
    spear(f, reach=1.05 + .1 * (rank - 1), tail=.7, mat="gold", prongs=3, team=False)
    magic_hand(f, orb="gem")
    return f


def naga_blade(rank):
    f = naga2(("nagaskin", "nagared", "nagadark")[rank - 1], ("#2f4a1c", "#3a1410", "#b0c0c8")[rank - 1], b=1.10 + .04 * (rank - 1), m=1.16 + .05 * (rank - 1), s=1.0 + .04 * (rank - 1))
    metal = ("bronze", "steel", "blacksteel")[rank - 1]
    pauldrons(f, metal, "gold", 1.05 + .14 * (rank - 1), 1 + rank, spikes=rank - 1)
    limb_guard(f, "fore", metal, "gold", r=(.052, .040))
    baldric(f, "leather_dark")
    if rank > 1:
        cuirass(f, ("bronzescale", "darkscale")[rank - 2], "gold", .012, abdomen=rank > 2, ridge=False)
        baldric(f, "leather_dark", x=-1, buckle=None)
    if rank > 2:
        helm(f, "dragon", "blacksteel", "gold", mail=None)
        cape(f, "Team", .72, ragged=True)
        medallion(f, "gold", "eyered", .32, .036)
    if rank < 3:
        scimitar(f, "R", .84 + .08 * rank)
        scimitar(f, "L", .84 + .08 * rank)
    else:
        cleaver(f, "R", 1.0, mat="steel", heavy=1.0)
        cleaver(f, "L", 1.0, mat="steel", heavy=1.0)
    return f


def naga_archer(rank):
    f = naga2(("nagasand", "nagared", "nagadark")[rank - 1], ("#5a3a14", "#2a100c", "#6fd08a")[rank - 1], s=1.0 + .03 * (rank - 1))
    quiver(f, "leather_dark", "Team")
    baldric(f, "leather_dark", r=.014, buckle="bone")
    limb_guard(f, "fore", ("leather_dark", "bronze", "darksteel")[rank - 1], "bronze", r=(.048, .036))
    if rank > 1:
        pauldrons(f, ("bronze", "darksteel")[rank - 2], "gold", .92 + .1 * rank, 2)
        circlet(f, "gold", "eyegreen")
    if rank > 2:
        cape(f, "stealth", .74, ragged=True, trim=None)
        cuirass(f, "darkscale", "gold", .010, abdomen=False, ridge=False)
    recurve(f, size=.76 + .12 * (rank - 1), mat="bone_old", inlay="gold")
    arrow_hand(f, head="eyegreen", glow="eyegreen" if rank > 1 else None)
    return f


def naga_mage(rank):
    f = naga2("nagadark" if rank == 1 else "nagapale", "#6fb8d8", m=.84, robed="female")
    cape(f, "purple" if rank == 1 else "Team", .74 + .06 * rank, ragged=rank == 1, trim=None if rank == 1 else "silver")
    mantle(f, "Team", "silver" if rank > 1 else None, .14, dag=.022)
    band(f, f.hz + .09, "gold", .035, buckle="gem")
    limb_guard(f, "fore", "gold" if rank == 1 else "silver", "gold", r=(.044, .034))
    if rank > 1:
        crown(f, "silver", 7, .08)
        medallion(f, "silver", "gem", .34, .036)
        serpent_staff(f, mat="silver", gem="gem", reach=.92)
    else:
        serpent_staff(f, mat="bronze", gem="gem", reach=.80)
    magic_hand(f, orb="gem")
    return f


def crab2(rank):
    f = crab()
    f.hards = [h for h in f.hards if h[4] != "elite"]
    if rank > 1:
        f.scale *= 1.2
        for shape in f.softs:
            shape.ops = [(k, d, {"chitin": "crab_red"}.get(m, m), b, kk, c) for k, d, m, b, kk, c in shape.ops]
        f.hards = [(v, n, t, {"chitin": "crab_red", "chitin2": "bone_old"}.get(m, m), b, w, c) for v, n, t, m, b, w, c in f.hards]
        # Kabugunda tac ve denizkizi hazinesi
        for i in range(8):
            a = i * math.tau / 8
            o = np.array([math.cos(a) * .17, .03 + math.sin(a) * .13, .685])
            f.hard(tube([o, o + [math.cos(a) * .03, math.sin(a) * .03, .10 + .05 * (i % 2)]], [.024, .001], 6), "gold", "chest")
        f.hard(tube([(math.cos(a) * .17, .03 + math.sin(a) * .13, .69) for a in np.linspace(0, math.tau, 25)], .018, 6), "gold", "chest")
        rnd = random.Random(4)
        for _ in range(14):
            a, d = rnd.uniform(0, math.tau), rnd.uniform(.2, .33)
            f.hard(lathe([(.030, -.01), (.022, .015), (.012, .03), (.006, .03)], (math.cos(a) * d, .02 + math.sin(a) * d * .78, .60 - .1 * (d - .2) * 5), sides=8), "stone", "chest")
    return f


# ------------------------------------------------------------------ col halki

def nomad2(cover="sandcloth", veil=False, main="whitecloth", female=False, jewel=True, **options):
    f = man(CURRENT, **{"s": 1.01, "torso": main, "fore": "leather", "thigh": "sandcloth", "shin": "leather", "skin": "skin_dark", "m": .98, "b": 1.02, "robed": "female" if female else True, **options})
    collar(f, options.get("torso", main))
    face(f)
    hair(f)
    beard(f) if FACES[CURRENT][1].get("beard") else None
    turban(f, cover, jewel, veil)
    return f


def desert_dress(f, main="whitecloth", trim="gold", long=.46):
    skirt(f, main, long, .10, 11, .02, trim=trim)
    panel(f, .06, -.04 - long, (.09, .11), trim=trim)
    band(f, f.hz + .08, "Team", .10, buckle="gold")


def desert_lord(rank):
    f = nomad2("whitecloth" if rank == 1 else "gildcloth", s=1.03 + .04 * (rank - 1), m=1.04, torso="mail", upper="mail")
    desert_dress(f, "pearlcloth" if rank > 1 else "whitecloth")
    metal = "bronze" if rank == 1 else "gold"
    cuirass(f, "bronzescale" if rank == 1 else "goldscale", "gold", .018, ridge=False)
    cape(f, "Team", 1.10 + .06 * rank, .20 + .03 * rank, .30 + .05 * rank)
    pauldrons(f, metal, "gold", 1.12 + .14 * (rank - 1), 3)
    limb_guard(f, "fore", metal, "gold", r=(.050, .038))
    limb_guard(f, "shin", metal, "gold")
    medallion(f, "gold", "gem" if rank == 1 else "ember", .36, .036)
    if rank > 1:
        fur_collar(f, "camel", "gildfeather", 1.05, 130, drop=.03)
        shoulder_beast(f, "lion", "gold", 1.0)
        for x in (-.03, 0, .03):
            c = f.c + np.array([x, -.10, .10]) * f.hs
            f.hard(blade([(0, .008), (.05, .020), (.22 - abs(x) * 2, .001)], .003, c, (x * 4, .2, 1), (1, 0, 0)), "feather2" if x else "Team", "head")
        back_banner(f, 1.0, "Team", STAR, "gold")
    scimitar(f, "R", .92 + .08 * rank)
    shield(f, "round", .82 + .06 * rank, rim="gold", emblem=STAR if rank > 1 else None)
    return f


def dune_blade(rank):
    f = nomad2(("sandcloth", "redcloth", "darkcloth")[rank - 1], veil=rank == 3, main=("whitecloth", "sandcloth", "stealth")[rank - 1], female=rank == 2)
    desert_dress(f, ("whitecloth", "sandcloth", "stealth")[rank - 1], "gold" if rank > 1 else None, .44)
    pauldrons(f, ("bronze", "bronze", "gold")[rank - 1], "gold", .95 + .1 * (rank - 1), 2)
    baldric(f, "leather")
    baldric(f, "leather", x=-1, buckle=None)
    limb_guard(f, "fore", "leather" if rank == 1 else "bronze", "gold", r=(.048, .036))
    limb_guard(f, "shin", "leather" if rank == 1 else "bronze", "gold", knee=rank > 1)
    if rank > 1:
        cuirass(f, ("bronzescale", "darkscale")[rank - 2], "gold", .012, ridge=False)
        sleeves(f, "sandcloth" if rank == 2 else "stealth", .08, "gold")
    if rank > 2:
        cape(f, "Team", 1.0, ragged=True, trim="gold")
        medallion(f, "gold", "ember", .34)
    scimitar(f, "R", .84 + .08 * (rank - 1), "steel" if rank < 3 else "brightsteel")
    scimitar(f, "L", .84 + .08 * (rank - 1), "steel" if rank < 3 else "brightsteel")
    return f


def dune_spear(rank, raid=False):
    f = nomad2("whitecloth" if rank == 1 else "Team" if not raid else "darkcloth", torso="mail" if rank > 1 or not raid else "leather", main="mail", veil=raid)
    desert_dress(f, "whitecloth" if not raid else "sandcloth", "gold" if rank > 1 else None, .44)
    metal = ("bronze", "gold")[min(rank, 2) - 1] if not raid else "darksteel"
    if rank > 1:
        cuirass(f, "goldscale" if not raid else "darkbrigandine", "gold", .018, ridge=False)
    pauldrons(f, metal, "gold", 1.0 + .15 * (rank - 1), 1 + rank)
    limb_guard(f, "shin", metal, "gold")
    limb_guard(f, "fore", metal, "gold", r=(.050, .038))
    if raid:
        cape(f, "sandcloth", .92, ragged=True, trim=None)
        fur_collar(f, "camel", None, .9, 90, drop=.05)
        javelins(f, 4)
        if rank == 3:
            halberd(f, reach=1.04, tail=.7, kind="glaive")
            two_hands(f, SHAFT, .23)
        else:
            spear(f, reach=.95, tail=.7)
            shield(f, "round", .84, rim="bronze")
    else:
        if rank > 1:
            cape(f, "Team", 1.0)
            # Gunes sorguclu migfer turbanin ustunde
            c = f.c + np.array([0, -.118, .085]) * f.hs
            for i in range(9):
                a = math.pi * i / 8
                f.hard(blade([(0, .006), (.03, .010), (.085, .0004)], .003, c, (math.cos(a), -.1, math.sin(a) + .1), (math.sin(a), 0, -math.cos(a))), "gold", "head")
        spear(f, reach=1.20 + .05 * rank, mat="steel" if rank == 1 else "gold")
        shield(f, "round", 1.0 + .06 * rank, rim="bronze" if rank == 1 else "gold", emblem=STAR if rank > 1 else None)
    return f


def dune_archer(rank):
    f = nomad2("whitecloth" if rank == 1 else "Team", veil=True, main="whitecloth" if rank == 1 else "sandcloth", m=.9)
    desert_dress(f, "whitecloth" if rank == 1 else "sandcloth", None if rank == 1 else "gold", .42)
    quiver(f)
    cape(f, "sandcloth", .90, trim=None if rank == 1 else "gold")
    limb_guard(f, "fore", "leather_dark" if rank == 1 else "bronze", "gold", r=(.046, .034))
    if rank > 1:
        cuirass(f, "brigandine", "gold", .012, ridge=False)
        pauldrons(f, "bronze", "gold", .95, 2)
        # Omuzunda sahin
        o = f.bind["armL"] + np.array([.02, .02, .13])
        g = f.soft(voxel=.012, tris=700, blend=.02, bump=(.004, 40))
        g.ell(o + [0, .02, .05], (.040, .055, .070), "feather", "chest")
        g.ell(o + [0, -.015, .135], (.030, .034, .032), "feather2", "chest")
        g.cap(o + [0, .05, .02], o + [0, .12, -.07], .026, .012, "feather", "chest")
        f.hard(tube([o + [0, -.045, .135], o + [0, -.066, .125], o + [0, -.066, .110]], [.012, .008, .001], 6), "gold", "chest")
        for x in (1, -1):
            f.hard(ball(o + [x * .020, -.036, .145], .006, 6, 5), "eyegold", "chest")
    recurve(f, size=.68 + .10 * rank, inlay="gold")
    arrow_hand(f)
    return f


def fire_dancer(rank):
    f = man(CURRENT, s=.98 + .03 * rank, b=.90, m=.84, torso="skin", skin="skin", fore="skin", upper="skin", thigh="Team", shin="skin", robed="female")
    face(f)
    hair(f)
    cuirass(f, "gold" if rank == 1 else "goldscale", "gold", .010, abdomen=False, ridge=False)
    skirt(f, "Team", .62, .17, 13, .03, trim="gold")
    skirt(f, "ember_silk", .40, .14, 9, .035, trim="gold")
    band(f, f.hz + .07, "gold", .07, buckle="gem" if rank == 1 else "ember")
    limb_guard(f, "fore", "gold", "gold", r=(.044, .033))
    limb_guard(f, "shin", "gold", "gold", r=(.046, .036), knee=False)
    circlet(f, "gold", "ember")
    cape(f, "Team", .60 + .16 * rank, trim="gold")
    if rank > 1:
        gorget(f, "gold")
        pauldrons(f, "gold", "ember", .80, 1, spikes=2)
        # Basinin ardinda alev halesi
        for i in range(11):
            a = math.pi * (i / 10)
            o = f.c + np.array([math.cos(a) * .115, .085, .03 + math.sin(a) * .115]) * f.hs
            f.hard(tube([o, o + np.array([math.cos(a) * .05, .01, math.sin(a) * .05]), o + np.array([math.cos(a) * .10, .02, math.sin(a) * .10 + .03])], [.018, .013, .001], 5), "ember", "head")
    for side in "LR":
        g, _ = fist(f, side, (1, 0, .3))
        f.hard(ball(g + [0, -.02, .10], .040 + .008 * rank, 10, 8), "ember", "hand" + side, True)
        for i in range(6):
            a = i * math.tau / 6
            q = g + np.array([math.cos(a) * .03, -.02 + math.sin(a) * .03, .11])
            f.hard(tube([q, q + np.array([math.cos(a) * .02, math.sin(a) * .02, .05]) * rank, q + np.array([0, 0, .12 * (1 + .4 * (rank - 1))])], [.018, .014, .001], 5), "ember", "hand" + side, True)
    return f


def camel2(rank):
    f = camelrider()
    f.hards = [h for h in f.hards if h[4] != "elite"]
    if rank > 1:
        z = f.bind["mbody"][2]
        cuirass(f, "goldscale", "gold", .016, ridge=False)
        pauldrons(f, "bronze", "gold", 1.05, 3)
        caparison(f, "Team", "gold", .30)
        back_banner(f, .85, "Team", STAR, "gold")
        f.hard(lathe([(.16, -.02), (.15, .05), (.10, .10), (.001, .13)], (0, -.44, z - .02), (0, -1, .1), 14, 1.2), "bronze", "mbody")
        for i in range(7):
            a = math.pi * (i / 6) - math.pi
            o = np.array([math.cos(a) * .11, -.80, z + .26 + math.sin(a) * .11])
            f.hard(ball(o, .016, 6, 5), ("gem", "gold", "ember")[i % 3], "mneck")
    return f


def scorpion2(rank):
    f = scorpion(CURRENT, .78 + .16 * (rank - 1))
    f.hards = [h for h in f.hards if h[4] != "elite"]
    if rank > 1:
        table = {"chitin": "chitin_black", "chitin2": "crab_red"}
        for shape in f.softs:
            shape.ops = [(k, d, table.get(m, m), b, kk, c) for k, d, m, b, kk, c in shape.ops]
        f.hards = [(v, n, t, table.get(m, m), b, w, c) for v, n, t, m, b, w, c in f.hards]
        for i in range(6):
            for x in (1, -1):
                o = np.array([x * (.15 - i * .008), -.10 + i * .095, .44])
                f.hard(tube([o, o + [x * .05, .02, .07], o + [x * .07, .05, .12]], [.022, .014, .001], 6), "bone_old", "chest" if i < 2 else "hips")
    return f


# ------------------------------------------------------------------ canavarlar

def elderdragon2():
    f = elderdragon()
    rnd = random.Random(9)
    c, s = f.c, f.hs
    p = lambda x, y, z: c + np.array([x, y, z]) * s
    for x in (1, -1):
        for a, b, d, r in (((.020, .02, .075), (.034, .07, .150), (.026, .14, .215), .020), ((.062, .02, .050), (.115, .06, .095), (.140, .13, .150), .018), ((.050, .06, -.05), (.090, .12, -.070), (.110, .19, -.060), .014)):
            f.hard(tube([p(x * a[0], *a[1:]), p(x * b[0], *b[1:]), p(x * d[0], *d[1:])], np.array([r, r * .7, .001]) * s, 8), "bone_old", "head")
        for i in range(7):
            f.hard(tube([p(x * .040, -.03 - .022 * i, -.056), p(x * .046, -.025 - .022 * i, -.056 - .030 - .006 * (i % 2))], np.array([.007, .0008]) * s, 5), "bone_old", "head")
    # Gogsunde parlayan kor catlaklari
    for i in range(26):
        y, z = -.50 + rnd.uniform(-.05, .35), 1.0 + rnd.uniform(-.22, .05)
        x = rnd.uniform(-.22, .22)
        yy = f.surface_y(x, z, True, 1.2)
        if np.isnan(yy):
            continue
        o = np.array([x, float(yy) - .004, z])
        f.hard(tube([o, o + [rnd.uniform(-.04, .04), -.004, rnd.uniform(-.06, .06)], o + [rnd.uniform(-.07, .07), .006, rnd.uniform(-.10, .10)]], [.006, .011, .002], 5), "magma", "chest")
    # Sirtina saplanmis eski kiliclar
    for x, y, tilt in ((.12, .10, .3), (-.14, -.15, -.5), (.05, .38, .2)):
        o = np.array([x, y, 1.26])
        f.hard(blade([(0, .018), (.30, .014)], .005, o, (tilt, .4, 1)), "rust", "hips" if y > 0 else "chest")
        d = unit((tilt, .4, 1))
        f.hard(tube([o + d * .30 - [.06, 0, 0], o + d * .30 + [.06, 0, 0]], .010, 6), "bronze", "hips" if y > 0 else "chest")
        f.hard(tube([o + d * .30, o + d * .40], .010, 6), "leather_dark", "hips" if y > 0 else "chest")
    return f


def basilisk():
    """Tasbakis: sekiz bacakli, taclı dev kertenkele."""
    f = Fig("basilisk", .92)
    f.s, f.b, f.hz = 1.0, 1.0, .5
    z = .50
    for bone, at, parent in (("root", (0, 0, 0), None), ("mbody", (0, 0, z), "root"), ("hips", (0, .1, z), "mbody"), ("chest", (0, -.25, z + .02), "hips"), ("mneck", (0, -.50, z + .06), "chest"), ("head", (0, -.80, z + .30), "mneck"), ("elite", (0, 0, z + .3), "chest"), ("tail", (0, .60, z), "hips"), ("tail2", (0, 1.15, z - .22), "tail")):
        f.bone(bone, at, parent)
    g = f.soft(voxel=.022, tris=5200, blend=.07, bump=(.012, 24))
    for y, r in ((-.42, .20), (-.12, .24), (.20, .235), (.48, .18)):
        g.ell((0, y, z), (r, .26, r * .82), "basil", "chest" if y < -.2 else "hips")
    g.tint((0, 0, z - .2), (.2, .9, .12), "#c9b880", .85)
    g.cap((0, -.46, z + .04), (0, -.78, z + .28), .155, .10, "basil", "mneck")
    path = [(0, .55, z), (0, .90, z - .10), (.10, 1.25, z - .26), (.34, 1.52, z - .34), (.60, 1.60, z - .30)]
    rr = [.15, .11, .075, .045, .010]
    for i in range(4):
        g.cap(path[i], path[i + 1], rr[i], rr[i + 1], "basil", "tail" if i < 2 else "tail2")
    global CURRENT
    SNOUTS["basilisk"] = ("tac", 1.15, "greenfire", "greenfire")
    snout2(f, "basil", "lizard2", 1.75)
    four_legs(f, z - .02, .20, (-.40, .42), z - .02, ("basil", "basil"), (.085, .052, .040), claws=True)
    # Orta ayaklar govdeye sabittir
    for x in (1, -1):
        for y, key in ((-.12, "FL" if x > 0 else "FR"), (.16, "BL" if x > 0 else "BR")):
            a = np.array([x * .20, y, z - .02])
            k = a + [x * .16, .02, .04]
            e = np.array([x * .40, y - .05, .02])
            g.cap(a, k, .070, .050, "basil", "m" + key)
            g.cap(k, e, .048, .034, "basil", "m" + key)
            for i in (-1, 0, 1):
                f.hard(tube([e + [i * .025, -.02, .015], e + [i * .032 + x * .02, -.075, -.008]], [.015, .001], 6), "bone_old", "m" + key)
    for i in range(18):
        t = i / 17
        y = -.42 + 1.15 * t
        zz = z + .20 * math.sin(math.pi * (.15 + .8 * t)) + .02
        l = .20 * math.sin(math.pi * (.1 + .85 * t))
        f.hard(tube([(0, y, zz - .03), (0, y + .04, zz + l * .5), (0, y + .10, zz + l)], [.030, .018, .001], 6), "bone_old", "chest" if t < .3 else "hips" if t < .8 else "tail")
    f.hard(cloth(lambda u, v: np.array([(u - .5) * .34, -.20 + .36 * v, z + .205 - abs(u - .5) ** 2 * .35]), 9, 8, .012), "Team", "hips")
    return f


def drop_elite(build):
    f = build()
    f.hards = [h for h in f.hards if h[4] != "elite"]
    return f


UNITS_3 = {
    "drakeflare": lambda: drake_leader(1), "flameheart": lambda: drake_leader(2),
    "drakeburner": lambda: burner(1), "firedrake": lambda: burner(2), "inferno": lambda: burner(3),
    "drakefighter": lambda: fighter(1), "drakewarrior": lambda: fighter(2), "drakeblade": lambda: fighter(3),
    "drakeclasher": lambda: clasher(1), "drakethrasher": lambda: clasher(2), "drakeenforcer": lambda: clasher(3), "arbiter": lambda: clasher(2, True), "warden": lambda: clasher(3, True),
    "drakeglider": lambda: glider(1), "skydrake": lambda: glider(2), "hurricane": lambda: glider(3),
    "saurian": lambda: lizard2(1), "sauriansoldier": lambda: lizard2(2), "saurianflanker": lambda: lizard2(3), "augur": lambda: lizard2(1, 1), "soothsayer": lambda: lizard2(2, 1), "oracle": lambda: lizard2(2, 2),
    "nagaqueen": lambda: naga_queen(1), "nagaempress": lambda: naga_queen(2), "nagawarrior": lambda: naga_blade(1), "nagablademaster": lambda: naga_blade(2), "nagamyrmidon": lambda: naga_blade(3),
    "nagahunter": lambda: naga_archer(1), "nagadeadeye": lambda: naga_archer(2), "nagastalker": lambda: naga_archer(3), "nagawitch": lambda: naga_mage(1), "nagaoracle": lambda: naga_mage(2), "crab": lambda: crab2(1), "kingcrab": lambda: crab2(2),
    "desertlord": lambda: desert_lord(1), "sultan": lambda: desert_lord(2), "dunesword": lambda: dune_blade(1), "bladedancer": lambda: dune_blade(2), "sandstorm": lambda: dune_blade(3),
    "dunespear": lambda: dune_spear(1), "sunguard": lambda: dune_spear(2), "duneraider": lambda: dune_spear(2, True), "sandreaver": lambda: dune_spear(3, True),
    "dunearcher": lambda: dune_archer(1), "hawkeye": lambda: dune_archer(2), "firedancer": lambda: fire_dancer(1), "flamecaller": lambda: fire_dancer(2),
    "camelrider": lambda: camel2(1), "camelknight": lambda: camel2(2), "scorpion": lambda: scorpion2(1), "emperorscorpion": lambda: scorpion2(2),
    "elderdragon": elderdragon2, "basilisk": basilisk, "lavagolem": lavagolem, "caravan": lambda: drop_elite(caravan),
}
