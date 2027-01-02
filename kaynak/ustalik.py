# Yenilenen ortak kaliplar: kas yapisi belirgin govde, oranli at, kurt ve pencereli ayaklar, daha okunur bas, el ve gozler.
# Oteki betiklerden sonra calisir ve ayni adli islevlerin yerine gecer; butun birimler bunlari kullanir.

BARE = {"orcskin", "orcdark", "trollskin", "ghoulskin", "deadskin", "merskin", "goblinskin", "frostskin", "yetiskin", "oniskin", "ogreskin", "bark", "stone"}


def _master_man(name, s=1.0, b=1.0, m=1.0, leg=1.0, arm=1.0, torso="gambeson", upper=None, fore=None, thigh="brown", shin="leather_dark",
        boot="leather_dark", skin="skin", belly=0.0, hands=None, scale=.73, tris=4600, pose=None, legs=True, stoop=0, saddle=None, bump=(.0035, 16), robed=False):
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

    naked = torso == skin
    big = m > 1.32 and naked
    g = f.soft(voxel=(.0118 if naked else .0145) * s, tris=int(tris * (1.35 if naked else 1.0)), blend=.030 * s, bump=(bump[0] * (.45 if naked else 1), bump[1]))
    z = lambda k: hz + k * s
    K = dict(both=True)
    # --- govde kutlesi
    g.ell((0, .004, z(.335)), (.150 * s * b, .100 * s * w, .185 * s), torso, "chest")
    g.ell((0, -.012 - belly * .05, z(.13)), ((.116 + belly * .05) * s * b, (.084 + belly * .09) * s * w, .13 * s), torso, "chest")
    g.ell((0, .005, z(.025)), (.144 * s * w, .10 * s * w, .095 * s), thigh, "hips")
    g.ell((.115 * s * b, .034 * s, z(.30)), (.060 * s * b, .064 * s, .145 * s), torso, "chest", **K)
    g.ell((.06 * s * b, .07 * s, z(.40)), (.075 * s * b, .040 * s, .10 * s), torso, "chest", **K)
    # boyundan omza inen trapez
    g.cap((.026 * s, .028 * s, z(.600)), (.150 * s * b, .022 * s, z(.500)), .043 * s * m, .046 * s * m, torso, "chest", **K)
    if naked:
        # Gogus: iki kalin yaprak, altinda ve ortasinda belirgin olukla.
        g.ell((.074 * s * b, -.064 * s * w, z(.418)), (.082 * s * b, .046 * s * m ** .5, .060 * s), torso, "chest", k=.016 * s, rot=euler(y=-10), **K)
        g.cap((.028 * s * b, -.092 * s * w, z(.392)), (.135 * s * b, -.058 * s * w, z(.440)), .021 * s * m ** .5, .030 * s * m ** .5, torso, "chest", k=.014 * s, **K)
        g.cap((0, -.118 * s * w, z(.445)), (0, -.116 * s * w, z(.350)), .0075 * s, .0055 * s, torso, "chest", cut=True, k=.014 * s)
        g.ell((.082 * s * b, -.106 * s * w, z(.352)), (.060 * s * b, .016 * s, .009 * s), torso, "chest", cut=True, k=.012 * s, **K)
        # kopru kemigi
        g.cap((.020 * s, -.060 * s * w, z(.492)), (.150 * s * b, -.018 * s, z(.512)), .0095 * s, .0080 * s, torso, "chest", k=.008 * s, **K)
        # Karin: dort sira, iki sutun; buyuk gobekte yumusar.
        firm = max(0.0, 1 - belly * 1.5)
        for row in range(4):
            g.ell((.032 * s * b, -(.083 + .004 * row) * s * w - belly * .1, z(.285 - row * .055)), np.array([.030 * b, .016 + .007 * firm, .0245]) * s, torso, "chest", k=.0075 * s, **K)
        g.cap((0, -.113 * s * w - belly * .1, z(.300)), (0, -.105 * s * w - belly * .1, z(.090)), .0050 * s, .0045 * s, torso, "chest", cut=True, k=.010 * s)
        # yan karin ve kaburga disleri
        g.cap((.105 * s * b, -.052 * s * w, z(.235)), (.112 * s * b, -.040 * s, z(.090)), .034 * s, .030 * s, torso, "chest", k=.018 * s, **K)
        for i in range(3):
            g.cap(((.098 + .010 * i) * s * b, -(.074 - .012 * i) * s * w, z(.325 - .036 * i)), ((.136 - .002 * i) * s * b, -(.030 - .008 * i) * s, z(.345 - .034 * i)), .0125 * s, .0100 * s, torso, "chest", k=.008 * s, **K)
        # sirt: kanat kasi, kurek kemigi, omurga olugu
        g.cap((.055 * s * b, .070 * s, z(.160)), (.140 * s * b, .040 * s, z(.380)), .040 * s, .052 * s * m ** .5, torso, "chest", k=.024 * s, **K)
        g.ell((.082 * s * b, .088 * s, z(.420)), (.050 * s * b, .026 * s, .062 * s), torso, "chest", k=.014 * s, rot=euler(y=14), **K)
        g.cap((0, .125 * s, z(.520)), (0, .112 * s, z(.080)), .0085 * s, .0095 * s, torso, "chest", cut=True, k=.022 * s)
    elif not robed:
        g.ell((.078 * s * b, -.066 * s * w, z(.405)), (.080 * s * b, .031 * s * m ** .5, .058 * s), torso, "chest", **K)
    if robed == "female":
        g.ell((.058 * s * b, -.080 * s * w, z(.365)), (.056 * s, .050 * s, .056 * s), torso, "chest", **K)
    # --- kollar: uc basli omuz, pazi, arka kol, on kol
    bare_arm = upper == skin
    fine = .010 * s if bare_arm else .026 * s
    g.ell(sh, np.array([.064, .064, .074]) * s * m, upper, "armL", **K)
    if bare_arm or not robed:
        g.ell(sh + np.array([.020, -.036, .004]) * s * m, np.array([.040, .036, .066]) * s * m, upper, "armL", k=fine * 1.3, rot=euler(y=-26), **K)
        g.ell(sh + np.array([.036, .006, .006]) * s * m, np.array([.037, .041, .070]) * s * m, upper, "armL", k=fine * 1.3, rot=euler(y=-30), **K)
        g.ell(sh + np.array([.014, .042, .000]) * s * m, np.array([.038, .034, .062]) * s * m, upper, "armL", k=fine * 1.3, rot=euler(y=-26), **K)
    g.cap(sh, el, .047 * s * m, .036 * s * m, upper, "armL", **K)
    mid = sh + (el - sh) * .56
    if bare_arm or not robed:
        g.ell(mid + np.array([.000, -.026, .002]) * s * m ** .5, np.array([.034, .036, .068]) * s * m, upper, "armL", k=fine, rot=euler(y=-33), **K)
        g.ell(mid + np.array([.010, .026, .020]) * s * m ** .5, np.array([.036, .033, .080]) * s * m, upper, "armL", k=fine, rot=euler(y=-33), **K)
    g.cap(el, wr, .040 * s * m, .0265 * s * m ** .5, fore, "foreL", **K)
    low_ = el + (wr - el) * .30
    g.ell(low_ + np.array([.012, -.010, .0]) * s * m, np.array([.036, .037, .078]) * s * m, fore, "foreL", k=.012 * s if fore == skin else .026 * s, rot=euler(y=-30), **K)
    g.ell(low_ + np.array([-.010, .012, .006]) * s * m, np.array([.032, .034, .070]) * s * m, fore, "foreL", k=.012 * s if fore == skin else .026 * s, rot=euler(y=-30), **K)
    if legs:
        bare_leg = thigh == skin
        kk = .012 * s if bare_leg else .030 * s
        g.ell((.070 * s * w, .052 * s, z(-.02)), (.078 * s * w, .075 * s, .09 * s), thigh, "hips", **K)
        g.cap(hj + [0, 0, -.02 * s], kn, .082 * s * w * m ** .6, .048 * s * m ** .3, thigh, "legL", **K)
        top = hj + (kn - hj) * .40
        g.ell(top + np.array([.020, -.030, 0]) * s * w, np.array([.050 * w, .050, .150 * leg]) * s, thigh, "legL", k=kk, **K)
        g.ell(top + np.array([-.022, -.026, -.030]) * s * w, np.array([.044 * w, .046, .120 * leg]) * s, thigh, "legL", k=kk, **K)
        g.ell(top + np.array([0, .034, -.010]) * s * w, np.array([.056 * w, .048, .140 * leg]) * s, thigh, "legL", k=kk, **K)
        g.ell(kn + [0, -.016 * s, 0], np.array([.042, .042, .048]) * s * m ** .3, thigh, "shinL", k=.016 * s, **K)
        g.cap(kn, an, .047 * s * m ** .3, .032 * s * m ** .2, shin, "shinL", **K)
        g.ell(kn + (an - kn) * .30 + np.array([.016, .024, 0]) * s, np.array([.036, .046, .100 * leg]) * s * m ** .3, shin, "shinL", k=kk, **K)
        g.ell(kn + (an - kn) * .34 + np.array([-.014, .026, 0]) * s, np.array([.034, .044, .094 * leg]) * s * m ** .3, shin, "shinL", k=kk, **K)
        # Ayak: topuk, tarak, burun; ciplak ayakta parmaklar
        g.ell(an + np.array([.002, -.030, -.040]) * s, np.array([.042, .088, .042]) * s, boot, "footL", **K)
        g.ell(an + np.array([.008, -.098, -.058]) * s, np.array([.047, .060, .027]) * s, boot, "footL", **K)
        g.ell(an + np.array([0, .038, -.046]) * s, np.array([.036, .040, .042]) * s, boot, "footL", **K)
        if boot == skin:
            for i in range(4):
                g.ell(an + np.array([-.024 + i * .022, -.158 + abs(i - 1) * .010, -.068]) * s, np.array([.0125, .026, .0140]) * s, boot, "footL", k=.006 * s, **K)
    # --- boyun: kalin sutun ve yandan inen iki kas
    g.cap((0, .020 * s, z(.52)), (0, .012 * s, z(.66)), .058 * s * m ** .7, .050 * s * m ** .5, skin, "head", k=.02)
    if naked and not robed:
        g.cap((.042 * s, .016 * s, z(.660)), (.014 * s, -.048 * s * w, z(.505)), .0150 * s * m ** .5, .0110 * s, skin, "head", k=.010 * s, **K)
    return f


_plain_man = _master_man


# ------------------------------------------------------------------ bas, el, goz

_first_face, _first_fist = face, fist


def face(f, kind="human", skin=None, eyes=None, hs=1.0, tris=4300, **options):
    """Bas bir tik buyuk: oyunda uzaktan da okunur."""
    grow = 1.10 if kind in ("human", "elf") else 1.06
    return _first_face(f, kind, skin, eyes, hs * grow, tris, **options)


def fist(f, side, grip=(0, -.3, 1), mat=None):
    """Eller minyaturlerdeki gibi biraz iri; silah dolu dolu kavranir."""
    kept = f.s
    f.s = kept * 1.13
    try:
        return _first_fist(f, side, grip, mat)
    finally:
        f.s = kept


def eye(f, centre, radius, kind):
    if kind == "iris":
        # Iris buyuk, ak golgeli; ustten vuran isik icin kucuk bir parilti.
        a = np.radians([1, 12, 12.8, 29, 31.5, 34, 52, 80, 120])
        mesh = lathe([(math.sin(t), math.cos(t)) for t in a], axis=(0, -1, 0), sides=18)
        d = mesh[0]
        polar = np.arccos(np.clip(-d[:, 1], -1, 1))
        base = np.clip(hex_linear(getattr(f, "iris", "#4a3420")) * 1.55, 0, 1)
        white = hex_linear("#b3a798")

        def tint(v, rgb):
            up = np.clip(d[:, 2] / np.maximum(np.sin(polar), 1e-3), -1, 1)
            ring = base * (1.25 - .55 * up)[:, None]
            out = np.where((polar < .215)[:, None], hex_linear("#040303"), np.where((polar < .515)[:, None], ring, np.where((polar < .585)[:, None], hex_linear("#1d1410"), white * (1 - .45 * np.clip(up, 0, 1))[:, None])))
            return np.clip(out, 0, 1)
        f.keep_hard((mesh[0] * radius + centre, mesh[1], mesh[2][:, ::-1]), "eyewhite", "head", tint=tint)
        glint = centre + unit((.20, -.93, .30)) * radius * 1.005
        f.keep_hard(ball(glint, radius * .115, 6, 4), "glint", "head")
    else:
        f.hard(ball(centre, radius * .98, 12, 8), kind, "head")


MATS["glint"] = ("#ffffff", 0, .1, .55, 0, 0)
MAT_NAMES = list(MATS)
MAT_ID = {name: i for i, name in enumerate(MAT_NAMES)}
MAT_RGB = np.array([hex_linear(MATS[n][0]) for n in MAT_NAMES])
MAT_FX = np.array([[MATS[n][1], MATS[n][2], min(MATS[n][3] / 3, 1), MATS[n][4]] for n in MAT_NAMES], float)
MAT_DETAIL = np.array([MATS[n][5] for n in MAT_NAMES])
for _name, (_kind, _extra) in list(FACES.items()):
    # Kapaklar biraz inik: faltasi gibi bakan gozler yerine dinlenmis, kararli bakis.
    _extra["lid"] = min(1.0, _extra.get("lid", TYPES_OF_FACE.get(_kind, {}).get("lid", PLAIN.get("lid", .2))) + .30)


# ------------------------------------------------------------------ dort ayaklilar

def strands_of(rows, sides=5, flat=.55):
    return merge(*[tube(points, radii, sides, flat=flat) for points, radii in rows])


def horse(f, coat="horse", mane="black", cloth_mat="Team", armor=False):
    """Savas ati: derin gogus, kabarik sagri, kavisli boyun, cene diski belirgin bas, eklemli bacaklar."""
    z = f.bind["mbody"][2]
    K = dict(both=True)
    g = f.soft(voxel=.0178, tris=5600, blend=.050, bump=(.0016, 26))
    g.ell((0, .02, z + .010), (.192, .400, .205), coat, "mbody")
    g.ell((0, -.30, z + .005), (.168, .190, .228), coat, "mbody")
    g.ell((.072, -.455, z - .055), (.078, .072, .105), coat, "mbody", k=.030, **K)
    g.cap((.112, -.235, z + .165), (.138, -.395, z - .050), .066, .082, coat, "mbody", k=.030, **K)
    g.ell((0, -.19, z + .200), (.062, .165, .050), coat, "mbody", k=.045)
    g.ell((.072, .355, z + .080), (.122, .205, .150), coat, "mbody", k=.040, **K)
    g.ell((.118, .400, z - .060), (.080, .165, .190), coat, "mbody", k=.045, **K)
    g.ell((.090, .150, z - .060), (.090, .120, .110), coat, "mbody", k=.05, **K)
    f.bone("mneck", (0, -.42, z + .11), "mbody")
    f.bone("mhead", (0, -.735, z + .605), "mneck")
    f.turns["mneck"] = euler(z=-5)
    f.turns["mhead"] = euler(x=4, z=-6)
    g.cap((0, -.36, z + .070), (0, -.565, z + .370), .158, .112, coat, "mneck", k=.060)
    g.cap((0, -.565, z + .370), (0, -.715, z + .575), .112, .082, coat, "mneck", k=.040)
    g.cap((0, -.30, z + .215), (0, -.610, z + .555), .060, .050, coat, "mneck", k=.040)
    g.cap((0, -.495, z + .060), (0, -.735, z + .450), .078, .052, coat, "mneck", k=.035)
    g.cap((.070, -.400, z + .040), (.046, -.700, z + .480), .052, .034, coat, "mneck", k=.026, **K)
    # bas
    g.ell((0, -.775, z + .600), (.062, .080, .070), coat, "mhead", k=.030)
    g.ell((.033, -.812, z + .518), (.031, .066, .076), coat, "mhead", k=.016, **K)
    g.cap((0, -.830, z + .590), (0, -1.015, z + .390), .050, .037, coat, "mhead", k=.022)
    g.cap((0, -.835, z + .470), (0, -1.000, z + .335), .032, .026, coat, "mhead", k=.016)
    g.ell((0, -1.040, z + .358), (.043, .043, .047), "leather_dark" if coat not in ("horse_white", "horse_grey") else "horse_grey", "mhead", k=.018)
    g.ell((.049, -.850, z + .592), (.020, .032, .015), coat, "mhead", k=.010, **K)
    g.ell((.027, -1.074, z + .378), (.011, .015, .013), "leather_dark", "mhead", cut=True, k=.006, **K)
    g.cap((.040, -1.050, z + .333), (.034, -.985, z + .345), .0045, .003, "leather_dark", "mhead", cut=True, k=.006, **K)
    for x in (1, -1):
        f.hard(ball((x * .0545, -.853, z + .571), .0185, 12, 9), "pupil", "mhead")
        f.hard(ball((x * .0715, -.858, z + .580), .0035, 6, 4), "glint", "mhead")
        f.hard(tube([(x * .036, -.752, z + .655), (x * .050, -.752, z + .700), (x * .048, -.768, z + .768)], [.020, .024, .002], 8, flat=.50), coat, "mhead")
        f.hard(tube([(x * .038, -.764, z + .668), (x * .049, -.768, z + .700), (x * .047, -.778, z + .745)], [.010, .013, .001], 6, flat=.4), "leather_dark", "mhead")
    # bacaklar
    for key, (sx, sy) in SPLIT.items():
        if sy < 0:
            points = [(.118, -.350, z - .060), (.122, -.345, z - .480), (.120, -.335, z - .815), (.120, -.385, z - .925)]
            r = [.080, .046, .0315, .034]
        else:
            points = [(.118, .370, z - .060), (.128, .475, z - .500), (.122, .430, z - .815), (.122, .385, z - .925)]
            r = [.104, .050, .034, .036]
        a, b, c, d = [np.array(p) * [sx, 1, 1] for p in points]
        b, c, d = [np.array([p[0], p[1], z + (p[2] - z) * (z - .0) / 1.0]) for p in (b, c, d)]
        up, down = "m" + key, "m" + key + "2"
        f.bone(up, a, "mbody")
        f.bone(down, b, up)
        g.cap(a + [0, 0, .06], b, r[0], r[1] * .92, coat, up, k=.040)
        if sy < 0:
            g.ell(a + (b - a) * .30 + [sx * .012, -.012, 0], (.056, .070, .130), coat, up, k=.022)
        else:
            g.ell(a + [sx * .010, -.060, -.150], (.070, .090, .140), coat, up, k=.030)
            g.ell(a + (b - a) * .62 + [0, .018, 0], (.046, .052, .120), coat, up, k=.020)
            g.ell(b + [0, .030, .010], (.030, .034, .050), coat, down, k=.012)
        g.ell(b, (r[1] * 1.12, r[1] * 1.10, r[1] * 1.25), coat, down, k=.014)
        g.cap(b, c, r[1] * .82, r[2], coat, down, k=.016)
        g.cap(b + [0, .020, -.06], c + [0, .016, .02], .016, .014, coat, down, k=.010)
        g.ell(c + [0, .008, 0], (r[3] * 1.10, r[3] * 1.20, r[3] * 1.15), coat, down, k=.012)
        g.cap(c, d, r[2] * .98, r[3] * 1.05, coat, down, k=.012)
        foot = np.array([d[0], d[1] - .012, 0.0])
        f.hard(lathe([(.060, .0), (.057, .012), (.045, .070), (.040, .080), (.001, .082)], foot, (0, .12, 1), 16, 1.12), "hoof", down)
        if coat in ("horse_white", "horse_black", "horse_grey"):
            rows, rnd = [], random.Random(key)
            for i in range(14):
                t = i / 14 * math.tau
                o = c + np.array([math.cos(t), math.sin(t), 0]) * .034
                rows.append(([o, o + np.array([math.cos(t) * .016, math.sin(t) * .016, -.055]), o + np.array([math.cos(t) * .014, math.sin(t) * .018, -.112])], [.014, .013, .001]))
            f.hard(strands_of(rows, 4), coat, down)
    # yele, percem, kuyruk
    rnd, rows = random.Random(5), []
    for i in range(62):
        t = (i + rnd.random()) / 62
        o = np.array([0, -.285 - .425 * t - .03 * math.sin(t * 3.1), z + .262 + .390 * t])
        side = 1 if rnd.random() < .78 else -1
        l = rnd.uniform(.15, .27) * (1 - .25 * t)
        rows.append(([o, o + [side * .035, .012, .022], o + [side * .088, .030, -l * .35], o + [side * .118, .045 + rnd.uniform(-.02, .03), -l * .75], o + [side * .112, .060 + rnd.uniform(-.03, .05), -l * 1.15]], [.016, .020, .018, .012, .0015]))
    f.hard(strands_of(rows), mane, "mneck")
    rows = []
    for i in range(9):
        x = (i - 4) * .010
        rows.append(([(x * .5, -.762, z + .668), (x, -.820, z + .668), (x * 1.5, -.868, z + .620), (x * 1.6, -.890, z + .545 + rnd.uniform(-.02, .02))], [.010, .013, .010, .001]))
    f.hard(strands_of(rows), mane, "mhead")
    f.bone("tail", (0, .555, z + .150), "mbody")
    rows = []
    for i in range(34):
        x, l = rnd.uniform(-.05, .05), rnd.uniform(.50, .80)
        rows.append(([(x * .25, .540, z + .150), (x * .6, .625, z + .145), (x * 1.3, .700, z + .020), (x * 1.9, .725, z - l * .45), (x * 1.5, .705 + rnd.uniform(-.05, .06), z - l)], [.016, .020, .022, .017, .0015]))
    f.hard(strands_of(rows), mane, "tail")
    tack(f, z, (.222, .240), cloth_mat, .34 if not armor else .52)
    for x in (1, -1):
        f.hard(tube([(x * a, b_, c_) for a, b_, c_ in [(.046, -1.005, z + .375), (.092, -.800, z + .405), (.142, -.450, z + .330), (.050, -.200, z + .330)]], .0075, 5), "leather_dark", "mneck")
    f.hard(tube([(math.cos(a) * .050, -.965 + math.sin(a) * .016, z + .425 + math.sin(a) * .050) for a in np.linspace(0, math.tau, 17)], .0080, 5), "leather_dark", "mhead")
    f.hard(tube([(math.cos(a) * .070, -.800 + math.sin(a) * .050, z + .590 + math.sin(a) * .050) for a in np.linspace(0, math.tau, 17)], .0075, 5), "leather_dark", "mhead")
    if armor:
        f.hard(plate(np.array([(-.028, -.13), (.028, -.13), (.050, .04), (.040, .11), (0, .15), (-.040, .11), (-.050, .04)]), .018, .006, euler(x=-47), (0, -.930, z + .525)), "brightsteel" if cloth_mat == "Team" else "steel", "mhead")
        f.hard(plate(np.array([(-.006, -.11), (.006, -.11), (.010, .08), (0, .12), (-.010, .08)]), .014, .004, euler(x=-47), (0, -.945, z + .538)), "gold", "mhead")
        for i in range(5):
            t = i / 4
            o = np.array([0, -.345 - .335 * t, z + .262 + .345 * t])
            n = unit((0, -.72, .70)) if i else unit((0, -.5, .86))
            f.hard(lathe([(.085 - .016 * t, -.030), (.088 - .016 * t, 0), (.060 - .010 * t, .040), (.001, .052)], o, unit((0, .62, .78)), 14, 1.25), "steel", "mneck")
        f.hard(lathe([(.212, -.02), (.204, .05), (.160, .115), (.060, .160), (.001, .166)], (0, -.400, z + .010), (0, -.96, .10), 22, 1.12), "steel", "mbody")
        f.hard(tube([(math.cos(a) * .214, -.392 - .006, z + .010 + math.sin(a) * .238) for a in np.linspace(0, math.tau, 25)], .0105, 5), "gold", "mbody")


def four_legs(f, z, xs, ys, top, mats, r=(.085, .046, .032), hoof="hoof", claws=False, hock=True):
    """Yirtici ve surungen bacaklari: omuz ve but kutlesi, kemikli eklem, ayri parmaklar."""
    g = f.soft(voxel=.0165, tris=3200, blend=.026, bump=(.0018, 24))
    for key, (sx, sy) in SPLIT.items():
        front = sy < 0
        a = np.array([sx * xs, ys[0] if front else ys[1], z])
        b = a + np.array([sx * .012, .035 if front else (.060 if hock else -.030), -top * (.50 if front else .54)])
        c = a + np.array([sx * .010, .0 if front else (.030 if hock else .020), -top * .90])
        up, down = "m" + key, "m" + key + "2"
        f.bone(up, a, "mbody")
        f.bone(down, b, up)
        thick = 1.0 if front else 1.30
        g.cap(a + [0, 0, .05], b, r[0] * thick, r[1], mats[0], up)
        g.ell(a + [sx * r[0] * .18, -.01 if front else -.030, -top * .16], np.array([.80, 1.15 if not front else .95, 1.55]) * r[0] * thick, mats[0], up, k=.024)
        if not front:
            g.ell(a + (b - a) * .55 + [0, -.030, 0], np.array([.78, .95, 1.6]) * r[1] * 1.2, mats[0], up, k=.020)
        g.ell(b, np.array([1.08, 1.12, 1.15]) * r[1], mats[1], down, k=.012)
        g.cap(b, c, r[1] * .88, r[2], mats[1], down)
        g.ell(b + (c - b) * .32 + [0, .010, 0], np.array([.85, .95, 1.9]) * r[1] * .92, mats[1], down, k=.012)
        end = np.array([c[0], c[1] - .02, z - top])
        if claws:
            g.ell(end + [0, .000, .032], (r[2] * 1.45, r[2] * 1.7, .034), mats[1], down, k=.016)
            for i in range(4):
                x = (i - 1.5) * r[2] * .74
                toe = end + np.array([x, -.020 - r[2] * (1.55 - .28 * abs(i - 1.5)), .024])
                g.ell(toe, (r[2] * .46, r[2] * .95, .0215), mats[1], down, k=.007)
                tip = toe + np.array([0, -r[2] * .85, -.002])
                f.hard(tube([tip + [0, .012, .004], tip + [0, -.018, .004], tip + [0, -.042, -.018]], [.0100, .0085, .0008], 7, flat=.8), "hoof", down)
        else:
            f.hard(lathe([(r[2] * 1.5, 0), (r[2] * 1.25, .05), (r[2] * 1.02, .062)], end, sides=14, flat=1.15), hoof, down)
            g.cap(c, end + [0, 0, .05], r[2], r[2] * 1.12, mats[1], down)
    return g


def pelt(f, spots, coat, bone, length=.11, size=.020, seed=3, lift=.030):
    """Ust uste binen kalin tuy tutamlari. spots: (nokta, disari yon, geri yon)."""
    rnd, rows = random.Random(seed), []
    for o, out, back in spots:
        o, out, back = np.array(o, float), unit(out), unit(back)
        l = length * rnd.uniform(.75, 1.25)
        w = np.array([rnd.uniform(-.02, .02), rnd.uniform(-.01, .01), rnd.uniform(-.015, .015)])
        rows.append(([o - out * .012, o + out * lift * .7 + back * l * .35, o + out * lift + back * l * .75 + w, o + out * lift * .35 + back * l * 1.15 + w], [size, size * 1.05, size * .70, size * .05]))
    f.hard(strands_of(rows, 5, .48), coat, bone)


def wolf_body(f, coat="wolf", under="wolf2"):
    """Savas kurdu: derin gogus, cekik karin, kabarik yele, alin cikintili bas."""
    z = f.bind["mbody"][2]
    K = dict(both=True)
    g = f.soft(voxel=.0165, tris=5000, blend=.040, bump=(.0055, 30))
    g.ell((0, -.235, z + .020), (.150, .235, .205), coat, "mbody")
    g.ell((0, .130, z + .030), (.122, .300, .140), coat, "mbody")
    g.ell((.060, .300, z + .010), (.088, .140, .140), coat, "mbody", **K)
    g.ell((0, -.300, z - .085), (.105, .165, .120), under, "mbody")
    g.ell((0, .080, z - .070), (.085, .190, .075), under, "mbody")
    g.cap((.090, -.150, z + .130), (.110, -.290, z - .030), .060, .070, coat, "mbody", k=.030, **K)
    f.bone("mneck", (0, -.400, z + .080), "mbody")
    f.bone("mhead", (0, -.610, z + .225), "mneck")
    f.turns["mhead"] = euler(x=-6)
    g.cap((0, -.350, z + .090), (0, -.600, z + .215), .158, .104, coat, "mneck")
    g.ell((0, -.655, z + .245), (.088, .098, .080), coat, "mhead", k=.030)
    g.ell((.056, -.640, z + .205), (.040, .058, .052), coat, "mhead", k=.020, **K)
    g.cap((0, -.725, z + .228), (0, -.915, z + .172), .052, .034, coat, "mhead", k=.018)
    g.ell((0, -.770, z + .250), (.026, .060, .014), coat, "mhead", k=.014)
    g.cap((0, -.710, z + .160), (0, -.880, z + .118), .040, .022, under, "mhead", k=.010)
    g.ell((.044, -.722, z + .272), (.024, .030, .013), coat, "mhead", k=.008, **K)
    g.ell((.042, -.748, z + .250), (.016, .020, .010), coat, "mhead", cut=True, k=.006, **K)
    rows = []
    for x in (1, -1):
        f.hard(tube([(x * .050, -.625, z + .300), (x * .072, -.612, z + .360), (x * .070, -.625, z + .435)], [.034, .032, .001], 8, flat=.45), coat, "mhead")
        f.hard(tube([(x * .052, -.640, z + .310), (x * .070, -.630, z + .358), (x * .068, -.637, z + .410)], [.018, .018, .001], 6, flat=.35), under, "mhead")
        f.hard(ball((x * .0420, -.7420, z + .2470), .0125, 10, 7), "eyered", "mhead")
        for i in range(4):
            big = 1.6 if i == 0 else 1
            f.hard(tube([(x * (.024 + .003 * i), -.895 + i * .034, z + .152), (x * (.025 + .003 * i), -.902 + i * .034, z + .152 - .026 * big)], [.0072 * big ** .5, .0005], 6), "bone", "mhead")
            f.hard(tube([(x * (.018 + .003 * i), -.865 + i * .030, z + .128), (x * (.019 + .003 * i), -.868 + i * .030, z + .150)], [.0055, .0005], 5), "bone", "mhead")
    f.hard(ball((0, -.948, z + .186), (.021, .017, .016), 10, 7), "pupil", "mhead")
    four_legs(f, z - .03, .098, (-.265, .315), z - .03, (coat, coat), (.072, .038, .028), claws=True)
    f.bone("tail", (0, .420, z + .070), "mbody")
    g.cap((0, .400, z + .070), (0, .600, z + .040), .040, .066, coat, "tail")
    g.cap((0, .600, z + .040), (0, .860, z - .090), .066, .012, under, "tail")
    rnd = random.Random(9)
    spots = []
    for i in range(150):
        y = rnd.uniform(-.46, .34)
        a = rnd.uniform(-1.25, 1.25)
        rx, rz = (.148, .200) if y < -.05 else (.120, .150)
        spots.append(((math.sin(a) * rx, y, z + .022 + math.cos(a) * rz * .96), (math.sin(a), -.1, math.cos(a)), (math.sin(a) * .25, 1, -.25)))
    pelt(f, spots, coat, "mbody", .105, .019, 4)
    spots = []
    for i in range(120):
        t, a = rnd.random(), rnd.uniform(-2.4, 2.4)
        centre = np.array([0, -.340 - .240 * t, z + .095 + .115 * t])
        rr = .160 - .050 * t
        spots.append((centre + np.array([math.sin(a) * rr, 0, math.cos(a) * rr * 1.02]), (math.sin(a), -.25, math.cos(a)), (math.sin(a) * .35, .9, -.35)))
    pelt(f, spots, coat, "mneck", .125, .022, 6, .036)
    spots = [((math.cos(a) * .050, .520 + .25 * t, z + .050 - .09 * t + math.sin(a) * .050), (math.cos(a), 0, math.sin(a)), (0, 1, -.5)) for t, a in [(rnd.random(), rnd.uniform(0, math.tau)) for _ in range(46)]]
    pelt(f, spots, coat, "tail", .120, .020, 8)
    spots = [((x * .078, -.635 + rnd.uniform(-.02, .04), z + .185 + rnd.uniform(-.04, .05)), (x, 0, 0), (x * .6, .8, -.3)) for x in (1, -1) for _ in range(12)]
    pelt(f, spots, under, "mhead", .070, .014, 10)
