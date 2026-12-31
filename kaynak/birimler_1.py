# Insan ve ork ordulari. Her birimin kendi modeli vardir; seviye arttikca zirh ve silah degisir.

def two_hands(f, direction, offset=.34, mat=None, side="L"):
    """Bos eli, oteki elin tuttugu sapa goturur (iki kemikli ters kinematik)."""
    x = 1 if side == "L" else -1
    other = "R" if side == "L" else "L"
    d = unit(direction)
    r, t = f.pose()["hand" + other]
    along = unit(t - f.pose()["fore" + other][1])
    target = t + along * .062 * f.s + d * offset * f.s
    pose = f.pose()
    s0 = pose["arm" + side][1]
    l1 = np.linalg.norm(f.bind["fore" + side] - f.bind["arm" + side])
    l2 = np.linalg.norm(f.bind["hand" + side] - f.bind["fore" + side])
    reach = target - s0
    dist = np.linalg.norm(reach)
    # Bilek hedefin biraz gerisinde kalir; avuc sapi kavrar.
    aim = min(max(dist - .06 * f.s, abs(l1 - l2) + .02), l1 + l2 - .004)
    u = unit(reach)
    pole = unit(np.array([x * .8, .25, -.75]) - u * (np.array([x * .8, .25, -.75]) @ u))
    a = (l1 * l1 - l2 * l2 + aim * aim) / (2 * aim)
    elbow = s0 + u * a + pole * math.sqrt(max(l1 * l1 - a * a, 0))
    f.aims["arm" + side] = ("fore" + side, elbow - s0)
    f.aims["fore" + side] = ("hand" + side, s0 + u * aim - elbow)
    fist(f, side, d, mat)


SHAFT = (0, -.16, 1)
CARRY = {"armR": (-.30, -.30, -.88), "foreR": (.30, -.94, .16)}


def soldier(name, **options):
    f = man(name, **{"b": 1.05, "m": 1.04, "s": 1.0, "robed": True, **options})
    collar(f, options.get("torso", "gambeson"))
    return f


# ------------------------------------------------------------------ insanlar

def lieutenant():
    f = soldier("lieutenant", torso="mail", fore="mail", thigh="darkmail", hands="leather")
    face(f, stern=.6)
    hair(f, "hair", .15, 44)
    beard(f, "hair", .045, 28)
    cuirass(f, "steel", "gold", .020)
    gorget(f)
    skirt(f, "Team", .34, .06, 9, trim="gold")
    faulds(f, "steel", "gold", 3, .17, .05)
    tassets(f, "steel", "gold", .20, .075)
    band(f, f.hz + .095, "leather_dark", .042)
    pauldrons(f, "steel", "gold", 1.12, 3)
    limb_guard(f, "fore", r=(.052, .040))
    limb_guard(f, "shin")
    cape(f)
    fur_collar(f, "wolf2", "white", .92, 120)
    medallion(f, "gold", "gem", .33)
    scabbard(f, "L", .70)
    longsword(f, length=.90, width=.030)
    shield(f, "kite", .96, emblem=CROSS, rim="gold")
    return f


def general():
    f = soldier("general", s=1.04, b=1.10, m=1.08, torso="mail", fore="mail", thigh="darkmail", hands="steel")
    face(f, stern=.8, brows="grey")
    beard(f, "grey", .09, 36)
    helm(f, "winged", "brightsteel", "gold")
    cuirass(f, "brightsteel", "gold", .026)
    gorget(f, "brightsteel")
    skirt(f, "Team", .42, .07, 10, trim="gold")
    faulds(f, "brightsteel", "gold", 4, .22, .06)
    tassets(f, "brightsteel", "gold", .25, .085)
    band(f, f.hz + .10, "leather_dark", .05, buckle="gold")
    pauldrons(f, "brightsteel", "gold", 1.32, 3)
    shoulder_beast(f, "lion", "gold", .92)
    limb_guard(f, "fore", "brightsteel", r=(.056, .044))
    limb_guard(f, "shin", "brightsteel", r=(.060, .046))
    cape(f, "Team", 1.16, .24, .36)
    fur_collar(f, "white", "wolf2", 1.05, 150)
    medallion(f, "gold", "crystal", .36, .036)
    scabbard(f, "L", .80, "Team", "gold")
    longsword(f, length=1.12, width=.036)
    two_hands(f, UP, -.10)
    back_banner(f, 1.10)
    return f


def spearman():
    f = soldier("spearman", torso="TeamGambeson", fore="gambeson", thigh="brown", shin="leather_dark")
    face(f)
    hair(f, "hair", .07, 16)
    helm(f, "kettle", "steel", "bronze", mail="mail")
    skirt(f, "TeamGambeson", .24, .05, 8)
    band(f, f.hz + .07)
    baldric(f, "leather")
    bundle(f, count=2)
    pauldrons(f, "steel", None, .84, 1)
    limb_guard(f, "fore", "leather", "bronze", r=(.048, .036))
    limb_guard(f, "shin", "leather_dark", "bronze", knee=False)
    spear(f, reach=1.12, team=False)
    shield(f, "round", .96)
    return f


def swordsman():
    f = soldier("swordsman", torso="mail", fore="mail", thigh="darkmail", hands="leather")
    face(f, stern=.5)
    helm(f, "sallet", "steel", "bronze")
    skirt(f, "mail", .28, .04)
    panel(f, .42, -.46, (.105, .125), emblem=CROSS)
    panel(f, .40, -.40, (.10, .12), front=False)
    band(f, f.hz + .07, "leather_dark")
    pauldrons(f, "steel", "bronze", 1.02, 3)
    gorget(f)
    limb_guard(f, "fore", r=(.050, .038))
    limb_guard(f, "shin")
    scabbard(f, "L", .68)
    sword(f, length=.86, width=.030)
    shield(f, "kite", .98, emblem=STAR)
    return f


def master_at_arms():
    f = soldier("master_at_arms", s=1.03, b=1.09, torso="mail", fore="mail", thigh="darkmail", hands="steel")
    face(f, tris=900)
    helm(f, "visor", "brightsteel", "gold")
    horsetail(f, "Team", .30)
    cuirass(f, "brightsteel", "gold", .026)
    gorget(f, "brightsteel")
    skirt(f, "Team", .32, .05, 9, trim="gold")
    faulds(f, "brightsteel", "gold", 4, .22, .055)
    tassets(f, "brightsteel", "gold", .25, .08)
    band(f, f.hz + .10, "leather_dark", .045)
    pauldrons(f, "brightsteel", "gold", 1.24, 3)
    limb_guard(f, "fore", "brightsteel", r=(.056, .044))
    limb_guard(f, "shin", "brightsteel", r=(.060, .046))
    cape(f, "Team", .92, .16, .22)
    scabbard(f, "L", .84, "velvet", "gold")
    longsword(f, length=1.16, width=.036)
    two_hands(f, UP, -.10)
    return f


def pikeman():
    f = soldier("pikeman", torso="TeamBrig", upper="mail", fore="gambeson", thigh="brown", pose=CARRY)
    face(f, stern=.4)
    beard(f, "hair", .04, 22)
    helm(f, "kettle", "darksteel", "bronze")
    skirt(f, "TeamBrig", .22, .05, 7)
    faulds(f, "steel", None, 2, .11, .04)
    band(f, f.hz + .075, "leather_dark", .05)
    pauldrons(f, "steel", "bronze", 1.05, 3)
    limb_guard(f, "fore", r=(.050, .038))
    limb_guard(f, "shin")
    bundle(f, count=2)
    halberd(f, reach=1.42, tail=.72, kind="pike", wood="wood")
    two_hands(f, SHAFT, .23)
    return f


def halberdier():
    f = soldier("halberdier", s=1.03, b=1.10, m=1.10, torso="mail", fore="mail", thigh="darkmail", hands="steel", pose=CARRY)
    face(f, tris=900)
    helm(f, "bascinet", "brightsteel", "gold")
    crest(f, "Team", .11)
    cuirass(f, "brightsteel", "gold", .024)
    gorget(f, "brightsteel")
    skirt(f, "Team", .36, .06, 9, trim="gold")
    faulds(f, "brightsteel", "gold", 3, .17, .05)
    band(f, f.hz + .095, "leather", .045)
    pauldrons(f, "brightsteel", "gold", 1.22, 3)
    limb_guard(f, "fore", "brightsteel", r=(.055, .043))
    limb_guard(f, "shin", "brightsteel", r=(.058, .045))
    mantle(f, "Team", "gold", .13)
    halberd(f, reach=1.12, tail=.78, mat="brightsteel")
    two_hands(f, SHAFT, .23)
    return f


def javelineer():
    f = soldier("javelineer", torso="brigandine", upper="Team", fore="leather", thigh="Team", shin="leather_dark")
    face(f)
    hair(f, "blond", .10, 24)
    helm(f, "bascinet", "steel", "bronze", mail=None)
    skirt(f, "brigandine", .22, .05, 7)
    panel(f, .05, -.36, (.08, .10))
    band(f, f.hz + .07, "leather_dark")
    pauldrons(f, "steel", "bronze", .98, 2)
    javelins(f, 4)
    limb_guard(f, "fore", "leather_dark", "bronze", r=(.048, .036))
    limb_guard(f, "shin")
    spear(f, reach=.78, tail=.62, team=False)
    shield(f, "round", .86, rim="bronze")
    return f


def bowman():
    f = soldier("bowman", m=.98, torso="greencloth", upper="linen", fore="leather", thigh="brown")
    face(f)
    hair(f, "hair", .06, 14)
    hood(f, "Team")
    skirt(f, "greencloth", .24, .05, 8)
    panel(f, .06, -.32, (.075, .085))
    band(f, f.hz + .07)
    bundle(f)
    quiver(f)
    limb_guard(f, "fore", "leather_dark", "bronze", r=(.048, .036))
    limb_guard(f, "shin", "leather", None, knee=False)
    bow(f, size=.78)
    arrow_hand(f)
    return f


def longbowman():
    f = soldier("longbowman", torso="brigandine", upper="Team", fore="leather", thigh="greencloth")
    face(f, stern=.4)
    beard(f, "hair", .05, 24)
    helm(f, "kettle", "steel", "bronze", mail=None)
    hair(f, "hair", .12, 26, bald=True)
    skirt(f, "brigandine", .22, .05, 7)
    skirt(f, "Team", .32, .05, 9)
    mantle(f, "Team", None, .15, dag=.030)
    band(f, f.hz + .07, "leather_dark")
    bundle(f, count=3)
    quiver(f, "leather_dark")
    scabbard(f, "L", .50)
    limb_guard(f, "fore", "leather_dark", "bronze", r=(.050, .038))
    limb_guard(f, "shin", "leather_dark", "bronze", knee=False)
    bow(f, size=.95, mat="wood")
    arrow_hand(f)
    return f


def masterbowman():
    f = soldier("masterbowman", s=1.02, torso="mail", upper="mail", fore="leather", thigh="darkgambeson")
    face(f, stern=.6, brows="grey")
    beard(f, "grey", .06, 28)
    hair(f, "grey", .10, 20)
    hood(f, "Team")
    cuirass(f, "darkbrigandine", "gold", .014, ridge=False)
    skirt(f, "Team", .36, .06, 9, trim="gold")
    band(f, f.hz + .08, "leather_dark", .055)
    baldric(f, "leather", buckle="gold")
    pauldrons(f, "steel", "gold", 1.05, 3)
    cape(f, "greencloth", 1.05, trim="gold")
    fur_collar(f, "wolf", None, .86, 100, drop=.05)
    quiver(f, "leather_dark")
    scabbard(f, "L", .62, "leather_dark", "gold")
    limb_guard(f, "fore", "steel", "gold", r=(.050, .038))
    limb_guard(f, "shin", "steel", "gold")
    recurve(f, size=.98, mat="wood_dark")
    arrow_hand(f, head="gold")
    return f


def robe(f, mat, trim="gold", folds=11, long=.88, flare=.17):
    skirt(f, mat, long, flare, folds, .022, .10, trim=trim)


def wizard_hat(f, mat="Team", trim="gold", tall=1.0, bent=1.0, brim=1.0):
    s, c = f.hs, f.c + np.array([0, .02, .052]) * f.hs
    rim = lambda u, v: c + np.array([math.cos(u * math.tau) * (.088 + .13 * brim * v), math.sin(u * math.tau) * (.100 + .13 * brim * v), .010 + .022 * math.sin(u * 12.566) * v - .034 * v]) * s
    f.hard(cloth(rim, 37, 5, .011 * s), mat, "head")
    f.hard(tube([rim(u, 1.0) for u in np.linspace(0, 1, 37)], .006 * s, 5), trim, "head")
    path = [(0, 0, 0), (0, .004, .07), (.006, .016, .15), (.014, .042, .22), (.022, .082, .275), (.03, .132, .31), (.034, .175, .315)]
    pts = [c + np.array([x, y * bent, z * tall + (0 if bent > .4 else z * .1)]) * s for x, y, z in path]
    rr = np.array([.100, .086, .066, .046, .030, .016, .003]) * s
    rr[2] *= 1.05
    f.hard(tube(pts, rr, 16), mat, "head")
    f.hard(tube([c + np.array([0, 0, .006]) * s, c + np.array([0, .001, .034]) * s], np.array([.1045, .101]) * s, 20), trim, "head")
    f.hard(plate(np.array([(-.018, -.018), (.018, -.018), (.018, .018), (-.018, .018)]) * s, .010 * s, .004, origin=c + np.array([0, -.104, .020]) * s), "gem", "head")


def mage():
    f = soldier("mage", b=.98, m=.88, torso="Team", thigh="Team", shin="brown")
    face(f, brows="hair")
    hair(f, "hair", .14, 34)
    hood(f, "TeamDark")
    robe(f, "Team", "gold")
    sleeves(f, "Team", .078)
    band(f, f.hz + .09, "leather")
    panel(f, .06, -.62, (.06, .08), mat="linen", trim=None)
    bundle(f, count=3)
    staff(f)
    tome(f, "L", "velvet", "gold")
    return f


def redmage():
    f = soldier("redmage", b=1.0, m=.90, torso="redcloth", thigh="redcloth", shin="brown")
    face(f, stern=.5, brows="red", iris="#7a3a14")
    hair(f, "red", .18, 40)
    beard(f, "red", .12, 34)
    wizard_hat(f, "redcloth", "gold", .85, 1.2)
    robe(f, "redcloth", "gold", 12)
    sleeves(f, "redcloth", .088)
    mantle(f, "Team", "gold", .15)
    panel(f, .30, -.70, (.060, .085))
    band(f, f.hz + .09, "leather_dark", .05)
    bundle(f, count=3)
    cape(f, "darkcloth", 1.08, trim="gold")
    staff(f, orb="ember", claw="bronze", reach=.92)
    magic_hand(f, orb="ember")
    return f


def archmage():
    f = soldier("archmage", s=1.03, m=.90, torso="velvet", thigh="velvet", shin="brown")
    face(f, stern=.8, brows="white", iris="#a04a10")
    hair(f, "white", .26, 50)
    beard(f, "white", .32, 46)
    wizard_hat(f, "velvet", "gold", 1.12, 1.0, 1.15)
    robe(f, "velvet", "gold", 13, .90, .20)
    sleeves(f, "velvet", .102)
    panel(f, .30, -.76, (.068, .095))
    mantle(f, "Team", "gold", .19, dag=.022)
    band(f, f.hz + .09, "gold", .045, buckle="crystal")
    cape(f, "Team", 1.18, .24, .36)
    pauldrons(f, "gold", "bronze", .92, 1)
    staff(f, orb="ember", claw="gold", reach=1.02)
    magic_hand(f, orb="ember")
    f.hard(tube([f.pose()["handL"][1] + np.array([math.cos(a) * .10, -.02 + math.sin(a) * .10, .13]) for a in np.linspace(0, math.tau, 21)], .008, 6), "ember", "handL", True)
    return f


def whitemage():
    f = soldier("whitemage", b=.98, m=.88, torso="pearlcloth", thigh="pearlcloth", shin="linen", skin="fairskin")
    face(f, brows="blond", iris="#4a6a80")
    hair(f, "blond", .20, 46)
    hood(f, "whitecloth")
    robe(f, "pearlcloth", "gold", 12)
    sleeves(f, "pearlcloth", .085)
    panel(f, .40, -.74, (.065, .09), emblem=CROSS)
    mantle(f, "Team", "gold", .14)
    band(f, f.hz + .09, "gold", .04, buckle="gem")
    medallion(f, "gold", "crystal", .30)
    morningstar(f, "R", .50, .72, "gold", 0)
    tome(f, "L", "whitecloth", "gold", "crystal")
    return f


def lightmage():
    f = soldier("lightmage", s=1.03, m=.90, torso="pearlcloth", thigh="pearlcloth", shin="linen", skin="fairskin")
    face(f, stern=.3, brows="white", iris="#5b86a6")
    hair(f, "white", .30, 54)
    beard(f, "white", .22, 42)
    robe(f, "pearlcloth", "gold", 13, .90, .20)
    sleeves(f, "pearlcloth", .102)
    panel(f, .40, -.80, (.070, .10), emblem=STAR)
    mantle(f, "Team", "gold", .19)
    band(f, f.hz + .09, "gold", .05, buckle="crystal")
    cape(f, "Team", 1.18, .24, .36)
    s, c = f.hs, f.c
    # Tac yerine isik halesi
    halo = [c + np.array([math.cos(a) * .165, .105, .055 + math.sin(a) * .165]) * s for a in np.linspace(0, math.tau, 33)]
    f.hard(tube(halo, .008 * s, 7), "gold", "head")
    for i in range(12):
        a = i * math.tau / 12
        o = c + np.array([math.cos(a) * .165, .105, .055 + math.sin(a) * .165]) * s
        d = np.array([math.cos(a), 0, math.sin(a)])
        f.hard(blade([(0, .008 * s), ((.05 if i % 2 else .085) * s, .0004)], .004 * s, o, d), "gold", "head")
    circlet(f, "gold", "crystal")
    staff(f, orb="crystal", claw="gold", reach=1.02)
    magic_hand(f, orb="crystal")
    return f


def heavy():
    f = soldier("heavy", s=1.03, b=1.24, m=1.18, torso="mail", thigh="darkmail", shin="darkmail", hands="darksteel")
    face(f, tris=700)
    helmet(f, "great", "steel", "bronze")
    cuirass(f, "steel", "bronze", .026)
    gorget(f)
    skirt(f, "mail", .28, .05, 7, .008)
    faulds(f, "steel", None, 4, .20, .06)
    panel(f, .05, -.38, (.095, .11), trim="bronze")
    band(f, f.hz + .095, "leather_dark", .055, buckle="bronze")
    pauldrons(f, "steel", "bronze", 1.30, 3)
    limb_guard(f, "fore", trim="bronze", r=(.058, .046))
    limb_guard(f, "shin", trim="bronze", r=(.066, .050))
    mace(f, length=.58)
    shield(f, "tower", .92, emblem=CROSS)
    return f


def shocktrooper():
    f = soldier("shocktrooper", s=1.06, b=1.30, m=1.24, torso="darkmail", thigh="darkmail", shin="darkmail", hands="darksteel")
    face(f, tris=700)
    helm(f, "visor", "darksteel", "bronze", mail="darkmail")
    crest(f, "Team", .08)
    cuirass(f, "darksteel", "bronze", .030)
    gorget(f, "darksteel")
    skirt(f, "darkmail", .30, .05, 7, .008)
    faulds(f, "darksteel", "bronze", 4, .22, .07)
    tassets(f, "darksteel", "bronze", .24, .09)
    band(f, f.hz + .10, "leather_dark", .055, buckle="bronze")
    pauldrons(f, "darksteel", "bronze", 1.46, 3, spikes=2)
    limb_guard(f, "fore", "darksteel", "bronze", r=(.062, .050))
    limb_guard(f, "shin", "darksteel", "bronze", r=(.070, .054))
    morningstar(f, length=.60, size=1.12)
    shield(f, "tower", 1.0, emblem=STAR, rim="darksteel")
    return f


def ironmauler():
    f = soldier("ironmauler", s=1.10, b=1.36, m=1.32, torso="darkmail", thigh="darkmail", shin="darkmail", hands="blacksteel", pose={"armR": (-.36, -.34, -.84), "foreR": (.34, -.92, .20)})
    face(f, tris=700)
    helmet(f, "great", "blacksteel", "gold")
    for x in (1, -1):
        s, c = f.hs, f.c
        f.hard(tube([c + np.array([x * .095, .0, .06]) * s, c + np.array([x * .17, -.01, .09]) * s, c + np.array([x * .20, -.05, .17]) * s], np.array([.026, .018, .001]) * s, 9), "gold", "head")
    cuirass(f, "blacksteel", "gold", .034)
    gorget(f, "blacksteel")
    skirt(f, "Team", .40, .07, 8, trim="gold")
    faulds(f, "blacksteel", "gold", 5, .26, .08)
    band(f, f.hz + .10, "leather_dark", .06)
    medallion(f, "gold", "ember", .30, .042)
    pauldrons(f, "blacksteel", "gold", 1.62, 3)
    shoulder_beast(f, "ram", "gold", 1.1)
    limb_guard(f, "fore", "blacksteel", "gold", r=(.068, .056))
    limb_guard(f, "shin", "blacksteel", "gold", r=(.076, .060))
    cape(f, "Team", .95, .24, .30, ragged=True)
    warhammer(f, length=.86, size=1.75, mat="darksteel")
    two_hands(f, UP, .34)
    return f


def cavalry():
    f = rider("cavalry", torso="mail", fore="mail", thigh="leather_dark", robed=True)
    face(f, tris=1500)
    helm(f, "kettle", "steel", "bronze")
    horse(f, "horse", "black")
    skirt(f, "mail", .16, .05, 7)
    panel(f, .42, -.02, (.105, .11), emblem=CROSS, trim="gold")
    pauldrons(f, "steel", "bronze", 1.0, 2)
    limb_guard(f, "shin", trim="bronze")
    limb_guard(f, "fore", "leather", "bronze", r=(.048, .036))
    sword(f, length=.86, width=.030)
    shield(f, "round", .86)
    return f


def dragoon():
    f = rider("dragoon", s=.94, b=1.06, torso="mail", fore="mail", thigh="darkmail", hands="leather", robed=True)
    face(f, tris=1400, stern=.5)
    beard(f, "hair", .05, 22)
    helm(f, "sallet", "steel", "gold")
    horsetail(f, "Team", .28)
    horse(f, "horse_grey", "white", armor=True)
    cuirass(f, "steel", "gold", .020)
    pauldrons(f, "steel", "gold", 1.12, 3)
    limb_guard(f, "shin")
    limb_guard(f, "fore", r=(.050, .038))
    skirt(f, "mail", .16, .05, 7)
    cape(f, "Team", .66, .18, .30)
    longsword(f, length=.98, width=.032)
    shield(f, "kite", .74, emblem=STAR)
    return f


def lance(f, mat="wood", tip="steel", length=1.55, stripes=True):
    g, _ = fist(f, "R", (0, -1, .16))
    d = unit((.02, -1, .16))
    f.hard(tube([g - d * .55, g - d * .1, g + d * .12, g + d * length], [.020, .026, .030, .012], 10), mat, "handR", True)
    f.hard(lathe([(.020, .0), (.080, .02), (.058, .10), (.026, .16)], g + d * .04, d, 16), tip, "handR", True)
    f.hard(blade([(0, .014), (.05, .026), (.19, .0005)], .010, g + d * (length - .02), d), tip, "handR", True)
    if stripes:
        for t in (.35, .60, .85):
            f.hard(tube([g + d * length * t, g + d * (length * t + .11)], [.0265 - .013 * t, .0250 - .013 * t], 10), "Team", "handR", True)
    f.hard(cloth(lambda u, v: g + d * (length - .15 - .20 * v * (1 - u * .5)) + np.array([.01 * math.sin(u * 5), .02 * u, -.02 - .26 * u]), 7, 4, .005), "Team", "handR", True)


LANCER = {"foreR": (.05, -.98, -.10)}


def horseman():
    f = rider("horseman", torso="mail", fore="mail", thigh="darkmail", hands="darksteel", pose=LANCER, robed=True)
    face(f, tris=600)
    helmet(f, "great", "steel", "bronze")
    horse(f, "horse_black", "black", cloth_mat="Team")
    skirt(f, "mail", .16, .05, 7)
    panel(f, .42, -.02, (.11, .115), emblem=CROSS)
    gorget(f)
    pauldrons(f, "steel", "bronze", 1.10, 2)
    limb_guard(f, "shin", trim="bronze")
    limb_guard(f, "fore", trim="bronze", r=(.050, .038))
    lance(f)
    shield(f, "kite", .74, emblem=CROSS)
    return f


def knight():
    f = rider("knight", s=.94, b=1.07, torso="mail", fore="mail", thigh="darkmail", hands="steel", pose=LANCER, robed=True)
    face(f, tris=600)
    helm(f, "visor", "brightsteel", "gold")
    crest(f, "Team", .13)
    horse(f, "horse", "blond", armor=True)
    cuirass(f, "brightsteel", "gold", .024)
    gorget(f, "brightsteel")
    faulds(f, "brightsteel", "gold", 2, .11, .05)
    pauldrons(f, "brightsteel", "gold", 1.22, 3)
    limb_guard(f, "shin", "brightsteel")
    limb_guard(f, "fore", "brightsteel", r=(.052, .040))
    lance(f, "wood_dark", "brightsteel", 1.62)
    shield(f, "kite", .76, emblem=STAR, rim="gold")
    return f


def caparison(f, mat="Team", trim="gold", drop=.42):
    """Atin ustunu bacaklarina kadar ortten zirh ortusu."""
    z = f.bind["mbody"][2]
    for y0, y1, r in ((.06, .56, .235), (-.52, -.12, .225)):
        def side(u, v, y0=y0, y1=y1, r=r):
            a = (u - .5) * 2
            hang = max(0, abs(a) - .42) / .58
            ang = min(abs(a), .42) / .42 * 1.5
            x = math.copysign(math.sin(ang) * (r + .012) + hang * .035 + .012 * math.sin(v * 16) * hang, a)
            return np.array([x, y0 + (y1 - y0) * v, z + .02 + math.cos(ang) * .225 - hang * drop + .018 * math.cos(v * 22) * (hang > .98)])
        f.hard(cloth(side, 25, 9, .012), mat, "mbody")
        f.hard(tube([side(0, v) for v in np.linspace(0, 1, 14)], .010, 5), trim, "mbody")
        f.hard(tube([side(1, v) for v in np.linspace(0, 1, 14)], .010, 5), trim, "mbody")


def grandknight():
    f = rider("grandknight", s=.97, b=1.10, m=1.05, torso="mail", fore="mail", thigh="darkmail", hands="brightsteel", pose=LANCER, robed=True)
    face(f, tris=600)
    helm(f, "winged", "brightsteel", "gold")
    helm(f, "visor", "brightsteel", "gold", mail=None)
    horse(f, "horse_white", "white", armor=True)
    caparison(f)
    cuirass(f, "brightsteel", "gold", .028)
    gorget(f, "brightsteel")
    faulds(f, "brightsteel", "gold", 3, .15, .06)
    medallion(f, "gold", "gem", .35)
    pauldrons(f, "brightsteel", "gold", 1.36, 3)
    shoulder_beast(f, "lion", "gold", .84)
    limb_guard(f, "shin", "brightsteel")
    limb_guard(f, "fore", "brightsteel", r=(.055, .043))
    cape(f, "Team", .72, .20, .34)
    lance(f, "wood_dark", "gold", 1.72)
    shield(f, "kite", .80, emblem=CROSS, rim="gold")
    back_banner(f, .95)
    return f


def head_fin(f, mat="Team", size=1.0):
    s, c = f.hs * size, f.c
    ray = lambda u, v: c + np.array([.012 * math.sin(v * 9) * u, .03 + .11 * math.sin(v * 2.9 - .5) + u * .12 * math.sin(v * 2.9 - .5) * (1 + .16 * abs(math.sin(v * 15))), .05 + .10 * math.cos(v * 2.9 - .5) + u * .14 * math.cos(v * 2.9 - .5) * (1 + .16 * abs(math.sin(v * 15)))]) * s
    f.hard(cloth(ray, 5, 22, .008 * s), mat, "head")
    for v in np.linspace(.04, .96, 8):
        f.hard(tube([ray(u, v) for u in (0, .5, 1.0)], np.array([.006, .0045, .001]) * s, 5), "merskin", "head")


def merman(rank=1):
    f = man("merman", b=1.06 + .05 * rank, m=1.08 + .06 * rank, torso="merskin", skin="merskin", legs=False, thigh="merskin")
    face(f, "elf", eyes="eyegold")
    fish_tail(f, "merskin", None)
    head_fin(f, "Team", 1 + .12 * (rank - 1))
    beard(f, "hair" if rank == 1 else "white", .08 + .06 * rank, 34)
    band(f, f.hz + .06, "gold", .06, buckle="gem")
    skirt(f, "bronzescale" if rank > 1 else "leather", .15, .03, 9, trim="gold")
    tattoo(f, "#1f4c55")
    pauldrons(f, "bronze", "gold", .95 + .2 * (rank - 1), 2)
    limb_guard(f, "fore", "bronze", "gold", r=(.052, .038))
    baldric(f, "leather_dark", buckle="gold")
    if rank > 1:
        cuirass(f, "bronzescale", "gold", .012, abdomen=False, ridge=False)
        circlet(f, "gold", "gem", .055)
        mantle(f, "Team", "gold", .15, dag=.028)
        shoulder_beast(f, "dragon", "gold", .8)
    spear(f, reach=.95 + .12 * (rank - 1), tail=.6, mat="gold", prongs=3, team=False)
    shield(f, "leaf", .82 + .12 * (rank - 1), rim="gold", emblem=STAR if rank > 1 else None)
    return f


# ------------------------------------------------------------------ orklar

def orc_face(f, paint=None, colour="#7a2a1c"):
    if paint:
        warpaint(f, colour, paint)


def ruler():
    f = orc("ruler", s=1.07, b=1.32, m=1.32, torso="darkmail", upper="orcskin")
    orc_face(f, "stripes")
    helmet(f, "horned", "darksteel", "bronze")
    cuirass(f, "darksteel", "bronze", .024)
    skirt(f, "leather", .32, .07, 8, trim="bronze")
    faulds(f, "darksteel", "rust", 3, .17, .06)
    panel(f, .06, -.46, (.10, .12))
    band(f, f.hz + .095, "leather_dark", .075, buckle="bone")
    cape(f, "Team", 1.05, ragged=True)
    fur_collar(f, "wolf", "wolf2", 1.12, 150)
    pauldrons(f, "darksteel", "bronze", 1.28, 3, spikes=3)
    limb_guard(f, "fore", "darksteel", "bronze", r=(.060, .046))
    limb_guard(f, "shin", "darksteel", "bronze", r=(.062, .046))
    bundle(f, .06, "bone", 3)
    cleaver(f, length=.94, heavy=1.35)
    shield(f, "round", .98, rim="rust")
    return f


def sovereign():
    f = orc("sovereign", s=1.13, b=1.40, m=1.40, torso="darkmail", upper="orcskin", skin_="orcdark") if False else orc("sovereign", s=1.13, b=1.40, m=1.40, torso="darkmail", upper="orcskin")
    orc_face(f, "half", "#8a1f16")
    beard(f, "black", .16, 34)
    helm(f, "skull", "blacksteel", "bronze", mail="darkmail")
    cuirass(f, "blacksteel", "bronze", .030)
    skirt(f, "leather_dark", .38, .08, 8, trim="bronze")
    faulds(f, "blacksteel", "bronze", 4, .24, .07)
    tassets(f, "blacksteel", "bronze", .26, .10)
    panel(f, .06, -.50, (.11, .13))
    band(f, f.hz + .10, "leather_dark", .085, buckle="bone")
    cape(f, "Team", 1.12, .25, .38, ragged=True)
    fur_collar(f, "black", "wolf", 1.25, 180)
    pauldrons(f, "blacksteel", "bronze", 1.46, 3, spikes=4)
    shoulder_beast(f, "skull", "bone", 1.05)
    limb_guard(f, "fore", "blacksteel", "bronze", r=(.066, .052))
    limb_guard(f, "shin", "blacksteel", "bronze", r=(.068, .050))
    cleaver(f, length=1.20, heavy=1.75, mat="darksteel")
    two_hands(f, UP, -.14)
    back_banner(f, 1.05, "Team", FANG, "bone")
    return f


def grunt():
    f = orc("grunt")
    orc_face(f, "stripes", "#8c8470")
    tuft(f)
    tattoo(f, "#2c3318")
    skirt(f, "leather", .24, .05, 7, .012)
    panel(f, .06, -.38, (.09, .10), trim=None)
    band(f, f.hz + .07, "leather_dark", .07, buckle="rust")
    baldric(f, "leather_dark", r=.024, buckle="bone")
    pauldrons(f, "rust", "darksteel", 1.12, 2, spikes=3)
    limb_guard(f, "fore", "leather_dark", "rust", r=(.056, .044))
    limb_guard(f, "shin", "leather_dark", "rust", r=(.060, .046))
    cleaver(f, heavy=1.25)
    fist(f, "L")
    return f


def warrior():
    f = orc("warrior", s=1.05, b=1.30, m=1.34, torso="brigandine", upper="orcskin", fore="orcskin", belly=.1)
    orc_face(f, "mask", "#7a2a1c")
    helm(f, "spiked", "rust", "darksteel", mail=None)
    skirt(f, "brigandine", .26, .06, 7, .010)
    faulds(f, "rust", None, 2, .12, .05)
    panel(f, .06, -.42, (.095, .11), trim="rust")
    band(f, f.hz + .085, "leather_dark", .08, buckle="bone")
    fur_collar(f, "wolf", None, 1.0, 100, drop=.04)
    pauldrons(f, "darksteel", "rust", 1.24, 3, spikes=3)
    limb_guard(f, "fore", "rust", "darksteel", r=(.060, .048))
    limb_guard(f, "shin", "rust", "darksteel", r=(.064, .048))
    cleaver(f, length=1.10, heavy=1.55)
    two_hands(f, UP, -.13)
    return f


def orcwarlord():
    f = orc("orcwarlord", s=1.10, b=1.38, m=1.42, torso="darkmail", upper="darkmail")
    orc_face(f, "half", "#8a1f16")
    helm(f, "dragon", "blacksteel", "bone", mail="darkmail")
    cuirass(f, "blacksteel", "rust", .030)
    skirt(f, "leather_dark", .32, .07, 8, trim="rust")
    faulds(f, "blacksteel", "rust", 4, .22, .07)
    panel(f, .06, -.46, (.10, .12), trim="bronze")
    band(f, f.hz + .10, "leather_dark", .085, buckle="bone")
    fur_collar(f, "wolf2", "wolf", 1.18, 150)
    cape(f, "Team", .92, .22, .32, ragged=True, trim=None)
    pauldrons(f, "blacksteel", "rust", 1.50, 3, spikes=4)
    limb_guard(f, "fore", "blacksteel", "rust", r=(.066, .052))
    limb_guard(f, "shin", "blacksteel", "rust", r=(.068, .050))
    cleaver(f, "R", .98, heavy=1.5)
    cleaver(f, "L", .98, heavy=1.5)
    bundle(f, .06, "bone", 3)
    return f


def orcarcher():
    f = orc("orcarcher", s=.99, b=1.10, m=1.12, torso="leather", upper="orcskin", fore="orcskin")
    orc_face(f, "mask", "#26282a")
    tuft(f, "black", .09)
    f.hard(tube([f.c + np.array([math.cos(a) * .083, .02 + math.sin(a) * .10, .050]) * f.hs for a in np.linspace(0, math.tau, 25)], .015 * f.hs, 6, flat=.5), "Team", "head")
    skirt(f, "leather", .24, .05, 7)
    panel(f, .06, -.34, (.08, .09), trim=None)
    band(f, f.hz + .07, "leather_dark")
    quiver(f, "leather_dark")
    pauldrons(f, "leather_dark", "rust", .95, 2)
    limb_guard(f, "fore", "leather_dark", "rust", r=(.052, .040))
    recurve(f, size=.74, mat="wood_dark", inlay="rust")
    arrow_hand(f, head="ember", glow="ember")
    return f


def crossbowman():
    f = orc("crossbowman", s=1.02, b=1.18, m=1.18, torso="brigandine", upper="orcskin", fore="leather", pose={"armR": (-.30, -.34, -.86), "foreR": (.28, -.95, .06)})
    helm(f, "bascinet", "rust", "darksteel", mail=None)
    skirt(f, "brigandine", .24, .05, 7)
    panel(f, .06, -.36, (.085, .095), trim="rust")
    band(f, f.hz + .07, "leather_dark", .07)
    baldric(f, "leather_dark", r=.022)
    quiver(f, "leather_dark")
    fur_collar(f, "wolf", None, .92, 80, drop=.05)
    pauldrons(f, "rust", "darksteel", 1.10, 2, spikes=2)
    limb_guard(f, "fore", "leather_dark", "rust", r=(.054, .042))
    limb_guard(f, "shin", "leather_dark", "rust", r=(.060, .046))
    scabbard(f, "L", .46)
    crossbow(f, size=1.05)
    two_hands(f, (.16, -1, .10), .22)
    return f


def orcslurbow():
    f = orc("orcslurbow", s=1.06, b=1.26, m=1.28, torso="darkmail", upper="darkmail", fore="leather", pose={"armR": (-.30, -.34, -.86), "foreR": (.28, -.95, .06)})
    orc_face(f, "mask", "#7a2a1c")
    helm(f, "barbute", "darksteel", "rust", mail="darkmail")
    cuirass(f, "darksteel", "rust", .024)
    skirt(f, "leather_dark", .30, .06, 7, trim="rust")
    faulds(f, "darksteel", None, 3, .16, .06)
    panel(f, .06, -.42, (.09, .11), trim="bronze")
    band(f, f.hz + .095, "leather_dark", .08, buckle="bone")
    quiver(f, "leather_dark", "ember")
    fur_collar(f, "black", "wolf", 1.05, 110)
    pauldrons(f, "darksteel", "rust", 1.30, 3, spikes=3)
    limb_guard(f, "fore", "darksteel", "rust", r=(.058, .046))
    limb_guard(f, "shin", "darksteel", "rust", r=(.064, .048))
    crossbow(f, size=1.38, heavy=True, mat="wood")
    two_hands(f, (.16, -1, .10), .28)
    return f


def assassin(rank=1):
    f = man("assassin", s=.95 + .04 * (rank - 1), b=.97, m=.94, torso="darkcloth", thigh="darkcloth", shin="darkcloth", skin="goblinskin", stoop=10, robed=True)
    face(f, "orc", eyes="eyered", hs=1.02, stern=1)
    hood(f, ("darkcloth", "purple", "blackcloth")[rank - 1], 1)
    s, c = f.hs, f.c
    f.hard(cloth(lambda u, v: c + np.array([math.sin((u - .5) * 3.0) * (.084 + .01 * v), -math.cos((u - .5) * 3.0) * (.108 + .006 * v), -.030 - .085 * v]) * s, 13, 5, .010 * s), "Team", "head")
    skirt(f, "darkcloth", .28, .06, 9)
    panel(f, .06, -.40, (.08, .09), trim=None if rank == 1 else "bronze")
    band(f, f.hz + .07, "leather")
    baldric(f, "leather_dark", buckle="bronze")
    baldric(f, "leather_dark", x=-1, buckle=None)
    bundle(f, count=3)
    cape(f, "darkcloth", .9, ragged=True, trim=None)
    limb_guard(f, "fore", "leather_dark", "darksteel", r=(.046, .036))
    limb_guard(f, "shin", "leather_dark", None, knee=False)
    if rank > 1:
        cuirass(f, "darkbrigandine", "bronze", .012, ridge=False)
        pauldrons(f, "blacksteel", "bronze", .98, 3, spikes=2)
        mantle(f, "darkcloth", None, .16, dag=.035)
    # Gogus kayisinda firlatma bicaklari
    for i in range(4 if rank == 1 else 6):
        t = i / 5
        x, z = (.09 - .18 * t) * s, f.hz + (.46 - .30 * t) * f.s
        y = float(np.nan_to_num(f.surface_y(x, z), nan=-.11)) - .028
        f.hard(blade([(0, .008), (.03, .010), (.085, .0004)], .003, (x, y, z), (.25, -.05, -1)), "steel", "chest")
    if rank == 1:
        dagger(f, "R", .36)
        dagger(f, "L", .36)
    else:
        sword(f, "R", .52, .024, (0, -.9, .45), "blacksteel", "bronze", (0, 0, 1))
        sword(f, "L", .52, .024, (0, -.9, .45), "blacksteel", "bronze", (0, 0, 1))
    return f


def troll(rank=1):
    k = rank - 1
    f = man("troll", s=1.16 + .07 * k, b=1.42 + .04 * k, m=1.55 + .06 * k, leg=.84, arm=1.16, torso="trollskin", skin="trollskin", thigh="trollskin", shin="trollskin", boot="trollskin", belly=.5, stoop=20, bump=(.016, 13), tris=4600)
    face(f, "troll", eyes="eyegold", hs=1.16, stern=1)
    hair(f, "black", .16 + .06 * k, 26 + 10 * k, bald=True)
    g = f.soft(voxel=.022, tris=900, blend=.02, bump=(.02, 16))
    for i in range(5 + k):
        g.ell((0, .15 + .02 * math.sin(i), f.hz + (.54 - i * .10)), (.07 + .012 * k, .06 + .015 * k, .055), "basalt", "chest")
    for x in (1, -1):
        bone = "arm" + ("L" if x > 0 else "R")
        g.ell(f.bind[bone] + [x * .02, .02, .08], np.array([.10, .10, .06]) * (1 + .22 * k), "basalt", bone)
        for i in range(2 + k):
            o = f.bind[bone] + np.array([x * (.01 + .05 * i), .03 - .05 * i, .11])
            f.hard(tube([o, o + [x * .04, .02, .07 + .03 * k], o + [x * .06, .04, .13 + .05 * k]], [.030, .020, .001], 7), "basalt", bone)
    tattoo(f, "#38463e")
    skirt(f, "rag" if rank < 3 else "leather", .28, .0, 9, .015)
    panel(f, .05, -.38, (.13, .14), trim=None)
    band(f, f.hz + .06, "leather_dark", .08 + .02 * k, buckle="bone")
    if rank > 1:
        baldric(f, "leather_dark", r=.030, buckle="rust")
        limb_guard(f, "fore", "leather_dark", "rust", r=(.066, .054))
        fur_collar(f, "wolf", None, 1.12, 90, drop=.06)
    if rank > 2:
        helm(f, "spiked", "rust", "darksteel", mail=None)
        pauldrons(f, "darksteel", "rust", 1.50, 2, spikes=4)
        limb_guard(f, "shin", "darksteel", "rust", r=(.080, .064))
    if rank == 1:
        fist(f, "R")
    else:
        club(f, length=.80 + .14 * k, size=1.05 + .15 * k, spikes=6 + 5 * k)
    fist(f, "L")
    for side in ("L", "R") if rank == 1 else ("L",):
        t = f.pose()["hand" + side][1]
        for i in range(4):
            o = t + np.array([(i - 1.5) * .034, -.10, .0])
            f.hard(tube([o, o + [0, -.05, .01], o + [0, -.10, -.03]], [.016, .012, .001], 6), "bone", "hand" + side, True)
    return f


def wolfrider(rank=1):
    f = rider("wolfrider", .92, s=.80 + .05 * (rank - 1), b=1.05 + .08 * (rank - 1), m=1.0 + .1 * (rank - 1), torso="leather" if rank == 1 else "darkmail", upper="goblinskin", skin="goblinskin", scale=.76)
    face(f, "orc", eyes="eyered", hs=1.12, tris=1600, stern=1)
    if rank == 1:
        helmet(f, "cone", "rust", "darksteel")
    else:
        helm(f, "spiked", "darksteel", "rust", mail="darkmail")
        cuirass(f, "darksteel", "rust", .018)
    wolf_body(f, "wolf" if rank == 1 else "black", "wolf2" if rank == 1 else "wolf")
    tack(f, .70, (.17, .20), "Team", .1)
    skirt(f, "leather", .16, .05, 7)
    fur_collar(f, "wolf2" if rank == 1 else "wolf", None, .9, 70, drop=.05)
    pauldrons(f, "rust", "darksteel", .95 + .18 * (rank - 1), 2, spikes=2 + rank - 1)
    if rank > 1:
        z = f.bind["mbody"][2]
        f.hard(lathe([(.190, -.02), (.180, .05), (.135, .11), (.05, .15), (.001, .155)], (0, -.36, z + .04), (0, -.95, .15), 16, 1.15), "darksteel", "mbody")
        for x in (1, -1):
            for i in range(3):
                o = np.array([x * .10, -.34 + .10 * i, z + .20 - .02 * i])
                f.hard(tube([o, o + [x * .05, .02, .08]], [.018, .001], 6), "rust", "mbody")
        back_banner(f, .75, "Team", FANG, "bone")
        cleaver(f, length=.80, heavy=1.2)
        shield(f, "round", .74, rim="rust")
    else:
        spear(f, reach=.8, tail=.5, mat="darksteel")
        fist(f, "L")
    return f


def huntsman():
    f = soldier("huntsman", b=1.10, m=1.10, torso="leather", upper="greencloth", fore="leather_dark", thigh="brown")
    face(f)
    hair(f)
    beard(f)
    skirt(f, "leather", .26, .05, 7)
    panel(f, .06, -.34, (.08, .09), trim=None)
    band(f, f.hz + .07, "leather_dark", .055)
    baldric(f, "leather_dark")
    fur_collar(f, "wolf", None, 1.0, 110, drop=.03)
    bundle(f, count=3)
    quiver(f, "leather_dark")
    cape(f, "greencloth", .80, ragged=True, trim=None)
    limb_guard(f, "fore", "leather_dark", "bronze", r=(.052, .040))
    limb_guard(f, "shin", "leather_dark", None, knee=False)
    scabbard(f, "L", .44)
    bow(f, size=.88, mat="wood_dark")
    arrow_hand(f)
    return f


def ranger():
    f = soldier("ranger", s=1.03, torso="darkbrigandine", upper="mosscloth", fore="leather", thigh="darkgambeson")
    face(f)
    hair(f)
    beard(f)
    leaf_wreath(f, ("leaf", "leaf2"), 16, .8, .062)
    skirt(f, "mosscloth", .36, .06, 9, trim="bronze")
    panel(f, .06, -.44, (.08, .10))
    band(f, f.hz + .08, "leather_dark", .055, buckle="gold")
    baldric(f, "leather", buckle="gold")
    pauldrons(f, "leather_dark", "bronze", 1.05, 3)
    cape(f, "Team", 1.08, trim="bronze")
    fur_collar(f, "wolf", "wolf2", 1.0, 120, drop=.03)
    quiver(f, "leather_dark")
    scabbard(f, "L", .66, "leather_dark", "gold")
    limb_guard(f, "fore", "leather_dark", "gold", r=(.052, .040))
    limb_guard(f, "shin", "leather_dark", "gold")
    recurve(f, size=.96, mat="wood_dark", inlay="bronze")
    arrow_hand(f, head="silver")
    return f


def cavalier():
    f = rider("cavalier", s=.96, b=1.08, torso="mail", fore="mail", thigh="darkmail", hands="leather", robed=True)
    face(f, tris=3000)
    hair(f)
    beard(f)
    s, c = f.hs, f.c + np.array([0, .02, .052]) * f.hs
    rim = lambda u, v: c + np.array([math.cos(u * math.tau) * (.088 + .11 * v), math.sin(u * math.tau) * (.100 + .11 * v), .012 + .05 * v * max(0, math.cos(u * math.tau))]) * s
    f.hard(cloth(rim, 33, 4, .011 * s), "TeamDark", "head")
    f.hard(lathe([(.102, 0), (.100, .05), (.086, .085), (.001, .092)], c, sides=20, flat=1.12), "TeamDark", "head")
    f.hard(tube([c + np.array([.08, .03, .03]) * s, c + np.array([.12, .12, .10]) * s, c + np.array([.10, .24, .08]) * s, c + np.array([.07, .32, .0]) * s], np.array([.010, .030, .026, .003]) * s, 8, flat=.4), "white", "head")
    horse(f, "horse_white", "grey", armor=True)
    caparison(f, "Team", "gold", .30)
    cuirass(f, "brightsteel", "gold", .022)
    gorget(f, "brightsteel")
    pauldrons(f, "brightsteel", "gold", 1.18, 3)
    limb_guard(f, "shin", "brightsteel")
    limb_guard(f, "fore", "brightsteel", r=(.052, .040))
    faulds(f, "brightsteel", "gold", 2, .11, .05)
    cape(f, "Team", .72, .20, .34)
    crossbow(f, "L", .70)
    longsword(f, length=1.02, width=.034)
    return f


def silvermage():
    f = soldier("silvermage", s=1.02, m=.92, torso="silver", upper="bluecloth", fore="bluecloth", thigh="bluecloth", shin="darkcloth")
    face(f)
    hair(f)
    beard(f)
    robe(f, "bluecloth", "silver", 12)
    sleeves(f, "bluecloth", .095, "silver")
    cuirass(f, "silver", "brightsteel", .012, ridge=False)
    panel(f, .06, -.72, (.065, .09), trim="silver")
    mantle(f, "Team", "silver", .16)
    band(f, f.hz + .09, "silver", .05, buckle="gem")
    circlet(f, "silver", "gem")
    cape(f, "Team", 1.14, .22, .34, trim="silver")
    staff(f, orb="gem", claw="silver", reach=.98)
    magic_hand(f, orb="gem")
    for i in range(3):
        a = i * math.tau / 3
        o = f.pose()["handL"][1] + np.array([math.cos(a) * .11, -.03 + math.sin(a) * .11, .15])
        f.hard(blade([(0, .001), (.03, .014), (.07, .0004)], .010, o - np.array([0, 0, .03]), (0, 0, 1)), "gem", "handL", True)
    return f


def pillager():
    f = rider("pillager", .92, s=.84, b=1.10, m=1.04, torso="brigandine", upper="goblinskin", skin="goblinskin", scale=.76)
    face(f, "orc", tris=2600)
    helm(f, "samur", "leather_dark", "wolf2", mail=None)
    wolf_body(f, "red", "wolf2")
    tack(f, .70, (.17, .20), "Team", .1)
    skirt(f, "leather", .16, .05, 7)
    baldric(f, "leather_dark", r=.022)
    pauldrons(f, "leather_dark", "rust", 1.0, 2, spikes=2)
    # Omzunda ag, elinde mesale
    net = lambda u, v: np.array([.10 + .16 * u, .12 + .05 * math.sin(v * 5), f.hz + (.52 - .55 * v) * f.s])
    for k in np.linspace(0, 1, 6):
        f.hard(tube([net(k, v) for v in np.linspace(0, 1, 8)], .006, 4), "string", "chest")
        f.hard(tube([net(u, k) for u in np.linspace(0, 1, 6)], .006, 4), "string", "chest")
    g, _ = fist(f, "R", UP)
    d = unit(UP)
    f.hard(tube([g - d * .12, g + d * .34], [.013, .020], 8), "wood", "handR", True)
    f.hard(tube([g + d * .30, g + d * .42], [.030, .034], 9), "rag", "handR", True)
    for i in range(6):
        a = i * math.tau / 6
        q = g + d * .40 + np.array([math.cos(a) * .022, math.sin(a) * .022, 0])
        f.hard(tube([q, q + [math.cos(a) * .02, math.sin(a) * .02, .06], q + [0, 0, .16]], [.022, .017, .001], 6), "ember", "handR", True)
    fist(f, "L")
    return f


def direrider():
    f = rider("direrider", .98, s=.92, b=1.18, m=1.18, torso="darkmail", upper="orcskin", skin="orcskin", scale=.78)
    face(f, "orc", tris=2600)
    helm(f, "skull", "blacksteel", "bronze", mail="darkmail")
    cuirass(f, "blacksteel", "rust", .022)
    wolf_body(f, "black", "wolf2")
    z = f.bind["mbody"][2]
    tack(f, z - .22 + .22, (.17, .20), "Team", .16)
    skirt(f, "leather_dark", .18, .05, 7, trim="rust")
    fur_collar(f, "wolf2", "black", 1.05, 90, drop=.04)
    pauldrons(f, "blacksteel", "rust", 1.24, 3, spikes=4)
    f.hard(lathe([(.196, -.02), (.186, .05), (.140, .11), (.05, .15), (.001, .155)], (0, -.36, z + .04), (0, -.95, .15), 16, 1.15), "blacksteel", "mbody")
    for i in range(6):
        o = np.array([0, -.42 + .12 * i, z + .22 - .01 * i])
        f.hard(tube([o, o + [0, .03, .10], o + [0, .08, .15]], [.026, .015, .001], 6), "bone_old", "mbody")
    back_banner(f, .85, "Team", FANG, "bone")
    halberd(f, reach=.95, tail=.55, kind="glaive", mat="darksteel", team=False)
    shield(f, "round", .80, rim="rust")
    return f


def trollhurler():
    f = troll(1)
    baldric(f, "leather_dark", r=.034, buckle="bone")
    baldric(f, "leather_dark", x=-1, r=.034, buckle=None)
    limb_guard(f, "fore", "leather_dark", "rust", r=(.068, .056))
    g = f.soft(voxel=.024, tris=700, blend=.02, bump=(.05, 9))
    # Omuzunun ustune kaldirdigi kaya
    r, t = f.pose()["handR"]
    rock = Soft(voxel=.022, tris=520, blend=.03, bump=(.06, 8))
    rock.ell((0, 0, 0), (.20, .18, .17), "stone", "handR")
    rock.ell((.09, .03, .05), (.12, .13, .11), "stone", "handR")
    v, n, faces = rock.mesh()
    f.hard((v + t + np.array([-.02, -.16, .13]), n, faces), "stone", "handR", True)
    f.softs.remove(g)
    for i in range(3):
        a = i * 2.1
        f.hard(ball(np.array([math.cos(a) * .10, .24, f.hz + .10 + .13 * i]), .085, 8, 6), "stone", "chest")
    return f


UNITS_1 = {
    **{n: globals()[n] for n in ("lieutenant", "general", "spearman", "swordsman", "master_at_arms", "pikeman", "halberdier", "javelineer", "bowman", "longbowman", "masterbowman", "mage", "redmage", "archmage", "whitemage", "lightmage",
                                 "heavy", "shocktrooper", "ironmauler", "cavalry", "dragoon", "horseman", "knight", "grandknight", "ruler", "sovereign", "grunt", "warrior", "orcwarlord", "orcarcher", "crossbowman", "orcslurbow")},
    "merman": merman, "mermanwarrior": lambda: merman(2), "assassin": assassin, "slayer": lambda: assassin(2), "nightblade": lambda: assassin(3),
    **{n: globals()[n] for n in ("huntsman", "ranger", "cavalier", "silvermage", "pillager", "direrider", "trollhurler")},
    "troll": troll, "bigtroll": lambda: troll(2), "trollwarrior": lambda: troll(3), "wolfrider": wolfrider, "wolfknight": lambda: wolfrider(2),
}
