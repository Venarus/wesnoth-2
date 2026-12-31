# Ek donanim: katmanli zirhlar, migferler, kumas ve kurk, silahlar. govde_ve_donanim.py'den sonra calisir.


def ring_strip(f, z0, z1, off0, off1, mat, bone="hips", weights=None, thick=.010, n=36, wave=0, dag=0):
    """Govdeyi saran, asagi dogru acilan tek bant."""
    s = f.s
    top = around(f, z0, off0 * s, n)
    loop = np.concatenate([top, top[:1]])

    def point(u, v):
        p = _along(loop, u)
        d = unit(np.array([p[0], p[1], 0]))
        drop = (z0 - z1) * v * (1 + (dag * (1 if int(u * n) % 2 else -1) if v > .95 else 0))
        return p + d * ((off1 - off0) * s * v + wave * s * v * math.cos(u * math.tau * 9)) - np.array([0, 0, drop])
    f.hard(cloth(point, n + 1, 3, thick * s), mat, bone, weights=weights)


def faulds(f, mat="steel", trim=None, rows=4, length=.26, flare=.055, top=.085):
    """Kalcayi saran, ust uste binen celik halkalar."""
    s, w = f.s, leg_blend(f)
    step = length / rows
    for i in range(rows):
        z0 = f.hz + (top - i * step) * s
        ring_strip(f, z0, z0 - step * 1.28 * s, .016 + flare * (i / rows), .026 + flare * ((i + 1) / rows), mat, weights=w, thick=.012)
        if trim:
            ring_strip(f, z0 - step * 1.16 * s, z0 - step * 1.30 * s, .027 + flare * ((i + 1) / rows), .029 + flare * ((i + 1) / rows), trim, weights=w, thick=.013)


def tassets(f, mat="steel", trim="gold", length=.24, wide=.085):
    """Baldirlarin onunde iki levha."""
    s = f.s
    for x in (1, -1):
        o = np.array([(-wide, .02), (wide, .02), (wide * 1.05, -length * .55), (wide * .5, -length), (-wide * .5, -length), (-wide * 1.05, -length * .55)]) * s
        at = np.array([x * .095 * s * f.b ** .75, -.135 * s * f.b ** .75 - .02 * s, f.hz - .02 * s])
        bone = "legL" if x > 0 else "legR"
        turn = euler(x=-7, z=x * 24)
        f.hard(plate(o * 1.07, .010 * s, .004 * s, turn, at + [0, .004 * s, 0]), trim, bone)
        f.hard(plate(o, .016 * s, .005 * s, turn, at), mat, bone)


def surface_line(f, points, r, mat, bone="chest", front=True, flat=.45, lift=.008, sides=6, steps=6):
    """Govdenin ustunden giden cizgi: kayis, islemeli serit, kabartma. points: (x, z) figur biriminde."""
    s, pts = f.s, []
    for (x0, z0), (x1, z1) in zip(points, points[1:]):
        for t in np.linspace(0, 1, steps, endpoint=False):
            pts.append((x0 + (x1 - x0) * t, z0 + (z1 - z0) * t))
    pts.append(points[-1])
    x = np.array([p[0] for p in pts]) * s
    z = f.hz + np.array([p[1] for p in pts]) * s
    y = f.surface_y(x, z, front)
    good = ~np.isnan(y)
    if good.sum() < 2:
        return
    y = np.interp(np.arange(len(y)), np.flatnonzero(good), y[good]) + (-lift if front else lift) * s
    f.hard(tube(np.column_stack([x, y, z]), r * s, sides, flat=flat), mat, bone)


def baldric(f, mat="leather", x=1, r=.018, buckle="bronze", low=.10):
    """Omuzdan belin karsi yanina capraz kayis, onde ve arkada."""
    line = [(x * .115 * f.b, .50), (x * .045 * f.b, .38), (-x * .05 * f.b, .24), (-x * .115 * f.b, low)]
    surface_line(f, line, r, mat, lift=.010)
    surface_line(f, line, r, mat, front=False, lift=.010)
    if buckle:
        s = f.s
        y = float(np.nan_to_num(f.surface_y(0, f.hz + .31 * s), nan=-.12))
        f.hard(plate(np.array([(-.020, -.020), (.020, -.020), (.020, .020), (-.020, .020)]) * s, .012 * s, .004 * s, euler(y=x * 38), (0, y - .020 * s, f.hz + .31 * s)), buckle, "chest")


def medallion(f, mat="gold", gem=None, z=.40, r=.030):
    s = f.s
    y = float(np.nan_to_num(f.surface_y(0, f.hz + z * s), nan=-.12))
    f.hard(lathe([(r * s, 0), (r * s, .006 * s), (r * .7 * s, .014 * s), (.001, .016 * s)], (0, y - .004 * s, f.hz + z * s), (0, -1, .15), 14), mat, "chest")
    if gem:
        f.hard(ball((0, y - .020 * s, f.hz + z * s), r * .42 * s, 9, 6), gem, "chest")
    surface_line(f, [(0, z), (.05, z + .06), (.085, z + .11)], .006, mat, flat=1, lift=.006)
    surface_line(f, [(0, z), (-.05, z + .06), (-.085, z + .11)], .006, mat, flat=1, lift=.006)


def mantle(f, mat="Team", trim="gold", length=.17, dag=0, thick=.014):
    """Boyundan omuzlara inen pelerinlik."""
    s, n = f.s, 33
    top = f.hz + .575 * s

    def point(u, v):
        a = u * math.tau
        rx = (.070 + (.150 * f.b + .055 * f.m) * v ** .80) * s
        ry = (.066 + .085 * f.b ** .6 * v ** .8) * s
        wave = .007 * s * v * math.cos(a * 11)
        low = dag * s * (1 if round(u * (n - 1)) % 2 else -1) * (v > .97)
        return np.array([math.cos(a) * (rx + wave), .012 * s + math.sin(a) * (ry + wave), top - (length * (.45 * v + .55 * v ** 2.2) + .012 * v) * s + low])
    f.hard(cloth(point, n, 7, thick * s), mat, "chest")
    if trim:
        f.hard(tube([point(u, 1.0) for u in np.linspace(0, 1, n)], .0085 * s, 6), trim, "chest")
        f.hard(tube([point(u, 0.0) for u in np.linspace(0, 1, n)], .010 * s, 6), trim, "chest")
    return point


def fur_collar(f, mat="wolf", tip=None, size=1.0, count=150, seed=4, drop=.02):
    """Omuzlari ortmus gur post."""
    s, rnd = f.s, random.Random(seed)
    layers = {mat: [], tip or mat: []}
    for i in range(count):
        a, v = rnd.uniform(0, math.tau), rnd.random()
        rx, ry = (.085 + (.15 * f.b + .04 * f.m) * v) * s * size, (.075 + .085 * v) * s * size
        o = np.array([math.cos(a) * rx, .015 * s + math.sin(a) * ry, f.hz + (.575 - drop - .115 * v ** 1.5) * s])
        d = unit(np.array([math.cos(a), math.sin(a) * .8, .25 - .7 * v]))
        l = rnd.uniform(.055, .095) * s * size
        side = np.array([-math.sin(a), math.cos(a), 0]) * rnd.uniform(-.02, .02) * s
        layers[tip if tip and i % 3 == 0 else mat].append(tube([o - d * .015 * s, o + d * l * .45 + [0, 0, .012 * s], o + d * l + side - [0, 0, l * .55]], np.array([.021, .020, .002]) * s * size, 5, flat=.65))
    for m, parts in layers.items():
        if parts:
            f.hard(merge(*parts), m, "chest")


def sleeves(f, mat="Team", wide=.075, trim="gold", drop=.07, upper=True):
    """Bilekte genisleyen bol kol."""
    s = f.s
    for side in "LR":
        a, b, c = f.bind["arm" + side], f.bind["fore" + side], f.bind["hand" + side]
        if upper:
            f.hard(tube([a, a + (b - a) * .35, a + (b - a) * .8, b + (c - b) * .06], np.array([.066 * f.m, .060 * f.m, .056, .054]) * s, 12), mat, "arm" + side)
        d = c - b
        down = np.array([0, 0, -1.0]) * drop * s

        def point(u, v, b=b, d=d, down=down):
            ang = u * math.tau
            axis = unit(d)
            x = unit(np.cross(axis, (0, 0, 1)))
            y = np.cross(x, axis)
            r = (.050 + (wide - .050) * v ** 1.6) * s
            hang = max(0, -(x * math.cos(ang) + y * math.sin(ang))[2]) ** 2
            return b + d * (.02 + .93 * v) + (x * math.cos(ang) + y * math.sin(ang)) * r + down * hang * v ** 1.8
        f.hard(cloth(point, 17, 6, .008 * s), mat, "fore" + side)
        if trim:
            f.hard(tube([point(u, 1.0) for u in np.linspace(0, 1, 17)], .0075 * s, 5), trim, "fore" + side)


def scabbard(f, side="L", length=.66, mat="leather_dark", metal="bronze", curve=0.0):
    s, x = f.s, 1 if side == "L" else -1
    a = np.array([x * (.165 * f.b ** .75 + .025), -.05, .055]) * s + [0, 0, f.hz]
    b = a + np.array([x * .07, .40 * length / .66, -.58 * length / .66]) * s
    mid = (a + b) / 2 + np.array([0, curve, -curve]) * s
    f.hard(tube([a, mid, b], np.array([.027, .025, .016]) * s, 8, flat=.55), mat, "hips")
    d = unit(b - mid)
    f.hard(tube([b - d * .09 * s, b, b + d * .015 * s], np.array([.0215, .0185, .006]) * s, 8, flat=.6), metal, "hips")
    d = unit(mid - a)
    f.hard(tube([a, a + d * .05 * s], .0305 * s, 8, flat=.6), metal, "hips")
    for t in (.10, .26):
        q = a + (mid - a) * t * 2
        f.hard(tube([q, q + np.array([-x * .05, -.02, .07]) * s], .008 * s, 5, flat=.5), "leather", "hips")


def javelins(f, count=3, mat="steel"):
    s = f.s
    for i in range(count):
        a = np.array([.10 - i * .055, .135 + .012 * i, -.20]) * s + [0, .02 * f.b, f.hz]
        b = a + np.array([-.26, .035, 1.02]) * s
        d = unit(b - a)
        f.hard(tube([a, b], .0095 * s, 6), "wood", "chest")
        f.hard(blade([(0, .010 * s), (.03 * s, .020 * s), (.14 * s, .0004)], .006 * s, b, d), mat, "chest")
    surface_line(f, [(.12 * f.b, .20), (0, .32), (-.12 * f.b, .44)], .014, "leather_dark", front=False, lift=.03)


def back_banner(f, height=1.05, mat="Team", emblem=STAR, metal="gold"):
    """Sirtta tasinan sancak."""
    s = f.s
    a = np.array([-.03, .165, .18]) * s + [0, .015 * f.b, f.hz]
    b = a + np.array([0, .10, height]) * s
    f.hard(tube([a, b], .012 * s, 7), "wood_dark", "cape")
    f.hard(tube([b - np.array([.17, 0, .01]) * s, b + np.array([.17, 0, -.01]) * s], .009 * s, 6), metal, "cape")
    f.hard(blade([(0, .014 * s), (.03 * s, .024 * s), (.11 * s, .0004)], .007 * s, b, (0, .1, 1)), metal, "cape")

    def flag(u, v):
        cut = .07 * abs(u - .5) * 2 * (v > .9)
        return b + np.array([(u - .5) * .32, .012 * math.sin(v * 6 + u * 3) + .10 * v * .3, -.02 - .46 * v + cut * 1.2]) * s
    f.hard(cloth(flag, 9, 9, .007 * s), mat, "cape")
    for u in (0, 1):
        f.hard(tube([flag(u, v) for v in np.linspace(0, 1, 9)], .006 * s, 5), metal, "cape")
    if emblem is not None:
        for y in (-.012, .012):
            f.hard(plate(np.array(emblem) * 1.5 * s, .006 * s, .002 * s, None, flag(.5, .42) + np.array([0, y, 0]) * s), metal, "cape")


def warpaint(f, colour="#7a2a1c", kind="stripes"):
    g, p = f.softs[1] if len(f.softs) > 1 else f.softs[0], lambda x, y, z: f.c + np.array([x, y, z]) * f.hs
    r = lambda *a: np.array(a) * f.hs
    if kind == "stripes":
        g.tint(p(.046, -.075, -.030), r(.007, .05, .030), colour, .85, both=True)
        g.tint(p(.064, -.055, -.026), r(.006, .05, .026), colour, .85, both=True)
    elif kind == "mask":
        g.tint(p(0, -.08, .004), r(.09, .05, .017), colour, .8)
    elif kind == "half":
        g.tint(p(.05, -.06, .0), r(.048, .09, .12), colour, .72)


def tattoo(f, colour="#26343c", seed=5):
    """Govde ve kollarda cizgi doveler."""
    rnd, g, s = random.Random(seed), f.softs[0], f.s
    for i in range(7):
        x, z = rnd.uniform(.03, .15) * f.b, rnd.uniform(.14, .46)
        g.tint((x * s, -.09 * s, f.hz + z * s), np.array([.010, .07, rnd.uniform(.03, .07)]) * s, colour, .7, both=True)
    for t in (.3, .55, .8):
        for side in "LR":
            q = f.bind["arm" + side] + (f.bind["fore" + side] - f.bind["arm" + side]) * t
            g.tint(q, np.array([.09, .09, .010]) * s, colour, .7)


# ------------------------------------------------------------------ migferler

def helm(f, kind="kettle", mat="steel", trim="gold", plume=None, mail="mail"):
    """kettle, sallet, bascinet, barbute, winged, elven, visor, skull, spiked, samur (kurklu), dragon"""
    # Migfer kafatasindan bir parmak genistir; genis kenarlisi gozleri kapatmasin diye yukarida durur.
    s = f.hs * 1.085
    c = f.c + np.array([0, .016, .052 if kind == "kettle" else .034 if kind in ("bascinet", "spiked") else .028]) * f.hs
    at = lambda x, y, z: c + np.array([x, y, z]) * s
    H = "head"
    dome = lambda top, r=1.0, point=0.0: [(.103 * r, -.015), (.1045 * r, .012), (.099 * r, .045), (.081 * r, .080), (.052 * r, .104 + point * .3), (.022 * r, .118 + point * .7), (.001, .122 + point)]
    if mail:
        neck = lambda u, v: at(math.cos(math.pi * (u * 1.36 - .18)) * (.100 + .040 * v ** 1.4), .004 + math.sin(math.pi * (u * 1.36 - .18)) * (.108 + .030 * v), -.012 - .150 * v)
        f.hard(cloth(neck, 19, 6, .009 * s), mail, H)
    if kind == "kettle":
        f.hard(lathe(dome(0), at(0, 0, .004), sides=24, flat=1.12), mat, H)
        f.hard(lathe([(.100, .018), (.112, .012), (.158, -.022), (.165, -.030), (.160, -.034), (.106, .002)], at(0, 0, .004), sides=28, flat=1.10), mat, H)
        f.hard(tube([at(0, -.118, .018), at(0, -.076, .090), at(0, 0, .128), at(0, .078, .090), at(0, .118, .018)], .0068 * s, 6), trim, H)
        for i in range(12):
            a = i * math.tau / 12
            f.hard(ball(at(math.cos(a) * .108, math.sin(a) * .119, .020), .0052 * s, 6, 4), trim, H)
        f.hard(tube([at(.088, -.02, -.01), at(.066, -.052, -.085), at(0, -.066, -.108), at(-.066, -.052, -.085), at(-.088, -.02, -.01)], .0055 * s, 5, flat=.6), "leather_dark", H)
    elif kind in ("sallet", "visor"):
        f.hard(lathe(dome(0, 1.02), at(0, .004, .0), sides=24, flat=1.14), mat, H)
        tail = lambda u, v: at(math.cos(math.pi * u) * (.104 + .012 * v), .004 + math.sin(math.pi * u) * (.118 + .085 * v ** 1.2), -.012 - .062 * v)
        f.hard(cloth(tail, 17, 5, .012 * s), mat, H)
        f.hard(tube([at(0, -.114, .02), at(0, -.076, .092), at(0, .004, .128), at(0, .084, .092), at(0, .124, .02)], .0085 * s, 6), trim, H)
        if kind == "visor":
            face_ = lambda u, v: at(math.sin((u - .5) * 2.9) * (.101 - .022 * v), .004 - math.cos((u - .5) * 2.9) * (.119 + .040 * math.sin(v * 2.6)), .022 - .128 * v)
            f.hard(cloth(face_, 21, 8, .011 * s), mat, H)
            for x in (1, -1):
                f.hard(tube([at(x * .012, -.146, -.004), at(x * .040, -.137, -.001), at(x * .066, -.108, -.003)], .0055 * s, 5, flat=.8), "pupil", H)
                for i in range(6):
                    f.hard(ball(at(x * (.018 + .014 * (i % 3)), -.155 + .010 * (i % 3), -.052 - .020 * (i // 3)), .0036 * s, 6, 4), "pupil", H)
                f.hard(ball(at(x * .102, -.004, .018), .013 * s, 10, 6), trim, H)
        else:
            f.hard(lathe([(.1035, -.018), (.111, -.012), (.110, .006), (.103, .010)], at(0, 0, 0), sides=24, flat=1.14), trim, H)
    elif kind in ("bascinet", "spiked"):
        f.hard(lathe(dome(0, 1.0, .055 if kind == "bascinet" else .02), at(0, .002, 0), sides=24, flat=1.14), mat, H)
        f.hard(lathe([(.100, -.022), (.108, -.016), (.108, .004), (.101, .010)], at(0, .002, 0), sides=24, flat=1.14), trim, H)
        for x in (1, -1):
            f.hard(plate(np.array([(-.034, .006), (.026, .006), (.020, -.070), (-.006, -.100), (-.030, -.066)]) * s, .010 * s, .003 * s, euler(z=x * 74), at(x * .094, -.026, -.010)), mat, H)
        if kind == "spiked":
            f.hard(tube([at(0, .008, .125), at(0, .008, .165), at(0, .008, .235)], np.array([.020, .013, .001]) * s, 8), trim, H)
            for i in range(9):
                a = math.pi + (i + .5) * math.pi / 9
                o = at(math.cos(a) * .102, .008 + math.sin(a) * .114, .0)
                f.hard(tube([o, o + np.array([math.cos(a) * .035, math.sin(a) * .035, .012]) * s], [.009 * s, .0005], 5), mat, H)
    elif kind == "barbute":
        f.hard(lathe(dome(0, 1.03, .012), at(0, 0, .0), sides=24, flat=1.14), mat, H)
        for x in (1, -1):
            side = lambda u, v, x=x: at(x * math.sin(.24 + u * 2.55) * (.106 - .010 * v), -math.cos(.24 + u * 2.55) * (.121 - .006 * v), .004 - (.128 - .030 * u) * v)
            f.hard(cloth(side, 13, 6, .012 * s), mat, H)
            edge = [side(0, v) for v in np.linspace(0, 1, 6)] + [side(u, 1) for u in np.linspace(.1, 1, 9)]
            f.hard(tube(edge, .0062 * s, 5), trim, H)
        f.hard(plate(np.array([(-.0085, -.046), (.0085, -.046), (.014, .036), (-.014, .036)]) * s, .012 * s, .003 * s, euler(x=3), at(0, -.124, -.004)), trim, H)
        f.hard(tube([at(0, -.112, .034), at(0, -.076, .094), at(0, 0, .136), at(0, .080, .094), at(0, .118, .016)], .0085 * s, 6), trim, H)
    elif kind == "elven":
        f.hard(lathe(dome(0, .99, .085), at(0, .010, 0), sides=24, flat=1.13), mat, H)
        f.hard(lathe([(.099, -.020), (.106, -.014), (.106, .002), (.100, .008)], at(0, .010, 0), sides=24, flat=1.13), trim, H)
        f.hard(plate(np.array([(-.006, -.052), (.006, -.052), (.016, .030), (0, .078), (-.016, .030)]) * s, .009 * s, .003 * s, euler(x=6), at(0, -.110, .004)), trim, H)
        for x in (1, -1):
            f.hard(plate(np.array([(-.026, .006), (.030, .010), (.010, -.050), (-.012, -.112), (-.022, -.05)]) * s, .008 * s, .003 * s, euler(z=x * 74), at(x * .096, -.024, -.008)), mat, H)
            for k in range(3):
                q = at(x * .102, .012 + .016 * k, .012 + .012 * k)
                f.hard(blade([(0, .011 * s), (.05 * s, .016 * s), (.12 * s + .02 * s * (2 - k), .0004)], .0035 * s, q, (x * .34, .62 + .10 * k, .72 - .12 * k), (0, .7, -.7)), trim, H)
    elif kind == "winged":
        f.hard(lathe(dome(0, 1.02), at(0, 0, 0), sides=24, flat=1.13), mat, H)
        f.hard(lathe([(.100, -.022), (.111, -.016), (.111, .008), (.102, .014)], at(0, 0, 0), sides=24, flat=1.13), trim, H)
        f.hard(plate(np.array([(-.009, -.056), (.009, -.056), (.013, .030), (-.013, .030)]) * s, .011 * s, .003 * s, euler(x=4), at(0, -.120, 0)), trim, H)
        f.hard(tube([at(0, -.117, .014), at(0, -.078, .092), at(0, 0, .130), at(0, .080, .092), at(0, .118, .014)], .0085 * s, 6), trim, H)
        for x in (1, -1):
            f.hard(lathe([(.024 * s, 0), (.022 * s, .008 * s), (.001, .012 * s)], at(x * .106, 0, .020), (x, 0, 0), 12), trim, H)
            for k in range(6):
                a = math.radians(28 + k * 17)
                d = np.array([x * .30, math.cos(a), math.sin(a)])
                f.hard(blade([(0, .009 * s), (.05 * s, .0165 * s), ((.185 - .014 * k) * s, .0004)], .004 * s, at(x * .114, .0, .024), d, (0, -math.sin(a), math.cos(a))), "feather2" if trim == "gold" else trim, H)
    elif kind == "skull":
        f.hard(lathe(dome(0, 1.02), at(0, .012, -.002), sides=22, flat=1.12), mat, H)
        g = f.soft(voxel=.0095 * s, tris=900, blend=.014 * s, bump=(.003, 40))
        g.ell(at(0, -.050, .066), np.array([.066, .062, .046]) * s, "bone", H)
        g.cap(at(0, -.085, .055), at(0, -.150, .020), .040 * s, .022 * s, "bone", H)
        g.ell(at(.030, -.108, .060), np.array([.017, .024, .015]) * s, "bone", H, cut=True, k=.006 * s, both=True)
        for x in (1, -1):
            f.hard(ball(at(x * .030, -.094, .060), .011 * s, 8, 6), "pupil", H)
            f.hard(tube([at(x * .058, -.030, .085), at(x * .125, -.010, .110), at(x * .165, -.045, .165), at(x * .150, -.085, .205)], np.array([.022, .018, .011, .001]) * s, 8), "bone_old", H)
            for i in range(3):
                f.hard(tube([at(x * (.010 + i * .010), -.148 + i * .014, .010), at(x * (.010 + i * .010), -.150 + i * .014, -.014)], [.0048 * s, .0006], 5), "bone", H)
    elif kind == "dragon":
        f.hard(lathe(dome(0, 1.03, .01), at(0, .004, 0), sides=24, flat=1.13), mat, H)
        f.hard(lathe([(.101, -.022), (.112, -.016), (.112, .006), (.103, .012)], at(0, .004, 0), sides=24, flat=1.13), trim, H)
        for i in range(7):
            t = i / 6
            o = at(0, -.110 + .225 * t, .030 + .105 * math.sin(math.pi * (t * .86 + .08)))
            f.hard(blade([(0, .020 * s), (.030 * s, .017 * s), (.075 * s, .0004)], .005 * s, o, (0, .55 + .3 * t, .8 - .2 * t), (0, 1, 0)), trim, H)
        for x in (1, -1):
            f.hard(tube([at(x * .088, .020, .045), at(x * .125, .075, .080), at(x * .130, .150, .100), at(x * .110, .220, .150)], np.array([.021, .017, .011, .001]) * s, 8), trim, H)
            f.hard(plate(np.array([(-.034, .006), (.030, .010), (.024, -.066), (-.004, -.098), (-.030, -.064)]) * s, .010 * s, .003 * s, euler(z=x * 74), at(x * .096, -.026, -.010)), mat, H)
    elif kind == "samur":
        f.hard(lathe(dome(0, .98, .06), at(0, .006, .01), sides=20, flat=1.10), mat, H)
        rnd, strands = random.Random(3), []
        for i in range(80):
            a = rnd.uniform(0, math.tau)
            o = at(math.cos(a) * .100, .006 + math.sin(a) * .110, .008 + rnd.uniform(-.014, .018))
            d = np.array([math.cos(a), math.sin(a), rnd.uniform(-.5, .5)])
            strands.append(tube([o, o + d * .022 * s, o + d * .040 * s + [0, 0, -.012 * s]], np.array([.016, .015, .002]) * s, 5))
        f.hard(merge(*strands), trim, H)
    if plume:
        crest(f, plume, tall=.075)


def crest(f, mat="Team", tall=.085, length=1.0, spread=.018):
    """Migferin tepesinde onden arkaya firca sorguc."""
    s, c, parts, rnd = f.hs * 1.085, f.c + np.array([0, .016, .026]) * f.hs, [], random.Random(5)
    for i in range(44):
        t = i / 43
        a = math.pi * (.10 + .86 * t * length)
        o = c + np.array([rnd.uniform(-1, 1) * spread * .3, -.120 * math.cos(a), .012 + .122 * math.sin(a)]) * s
        d = unit(np.array([rnd.uniform(-.14, .14), -.55 * math.cos(a) + .35, .35 + math.sin(a)]))
        l = tall * (.75 + .45 * math.sin(math.pi * t)) * s
        parts.append(tube([o, o + d * l * .6, o + d * l + np.array([0, .030, -.012]) * s], np.array([.011, .010, .002]) * s, 5))
    f.hard(merge(*parts), mat, "head")


def horsetail(f, mat="Team", length=.34):
    """Tepeden arkaya dokulen at kuyrugu sorguc."""
    s, c, parts, rnd = f.hs * 1.085, f.c + np.array([0, .016, .026]) * f.hs, [], random.Random(7)
    top = c + np.array([0, .012, .140]) * s
    f.hard(tube([c + np.array([0, .008, .112]) * s, top + np.array([0, 0, .03]) * s], np.array([.013, .010]) * s, 8), "gold", "head")
    for i in range(26):
        x, l = rnd.uniform(-1, 1), length * rnd.uniform(.75, 1.1)
        parts.append(tube([top + np.array([0, 0, .02]) * s, top + np.array([x * .025, .05, .055]) * s, top + np.array([x * .045, .12, .01]) * s, top + np.array([x * .06, .15, -l * .6]) * s, top + np.array([x * .05, .14, -l]) * s], np.array([.010, .013, .013, .010, .002]) * s, 5))
    f.hard(merge(*parts), mat, "head")


def antlers(f, mat="bone_old", size=1.0):
    s, c = f.hs * size, f.c + np.array([0, .02, .06]) * f.hs
    for x in (1, -1):
        p = lambda a, b, d: c + np.array([x * a, b, d]) * s
        f.hard(tube([p(.050, 0, .02), p(.095, .03, .09), p(.150, .035, .16), p(.165, .0, .26), p(.140, -.04, .34)], np.array([.015, .0135, .012, .009, .001]) * s, 7), mat, "head")
        for a, b in (((.095, .03, .09), (.100, -.06, .15)), ((.150, .035, .16), (.225, .02, .22)), ((.162, .010, .22), (.120, .09, .30)), ((.165, .0, .26), (.215, -.02, .34))):
            f.hard(tube([p(*a), (p(*a) + p(*b)) / 2 + [0, 0, .01 * s], p(*b)], np.array([.0105, .008, .0008]) * s, 6), mat, "head")


def leaf_wreath(f, mats=("leaf", "leaf2"), count=22, size=1.0, z=.055):
    s, c, rnd = f.hs, f.c, random.Random(6)
    for m in mats:
        parts = []
        for i in range(count // len(mats)):
            a = (i + rnd.random() * .6) * math.tau / (count // len(mats))
            o = c + np.array([math.cos(a) * .085 * f.traits["W"], .020 + math.sin(a) * .109, z + rnd.uniform(-.010, .012)]) * s
            d = unit(np.array([math.cos(a) * .8, math.sin(a) * .8, rnd.uniform(.2, .9)]) + np.array([-math.sin(a), math.cos(a), 0]) * rnd.uniform(-.6, .6))
            parts.append(blade([(0, .004 * s), (.018 * s, .012 * s), (.045 * s * size, .0004)], .002 * s, o, d, (-math.sin(a), math.cos(a), .3)))
        f.hard(merge(*parts), m, "head")


def circlet(f, mat="gold", gem="gem", z=.045):
    s, c = f.hs, f.c
    W = f.traits["W"]
    f.keep_hard(tube([c + np.array([math.cos(a) * .0850 * W, .019 + math.sin(a) * .1105, z + .012 * max(0, -math.sin(a)) ** 4]) * s for a in np.linspace(0, math.tau, 33)], .0048 * s, 6), mat, "head")
    if gem:
        f.keep_hard(ball(c + np.array([0, -.0935, z + .014]) * s, np.array([.0085, .006, .011]) * s, 8, 6), gem, "head")


def braids(f, mat="blond", length=.34, count=2, metal="gold"):
    s, c = f.hs, f.c
    for i in range(count):
        x = 1 if i % 2 == 0 else -1
        k = i // 2
        pts = [c + np.array([x * (.078 + .010 * k), -.012 + .03 * k, -.01 - length * t]) * s + np.array([0, -.035 * math.sin(math.pi * t), 0]) * s for t in np.linspace(0, 1, 11)]
        f.hard(tube(pts, [(.0135 + .0035 * (j % 2)) * s * (1 - .3 * j / 10) for j in range(11)], 7), mat, "head")
        f.hard(tube([pts[-2], pts[-2] + (pts[-1] - pts[-2]) * .5], .0145 * s, 8), metal, "head")


# ------------------------------------------------------------------ silahlar

def longsword(f, side="R", length=1.05, width=.032, direction=UP, mat="brightsteel", guard="gold", grip="leather_dark"):
    """Iki ellik kilic: uzun kabza, oluklu namlu."""
    g, _ = fist(f, side, direction)
    s, d, bone = f.s, unit(direction), "hand" + side
    f.hard(tube([g - d * .17 * s, g - d * .05 * s, g + d * .075 * s], np.array([.013, .016, .0145]) * s, 8), grip, bone, True)
    f.hard(ball(g - d * .19 * s, np.array([.024, .024, .024]) * s, 10, 7), guard, bone, True)
    across = unit(np.array([0, 1., 0]) - d * d[1])
    o = g + d * .085 * s
    f.hard(tube([o - across * .150 * s + d * .022 * s, o - across * .07 * s, o + across * .07 * s, o + across * .150 * s + d * .022 * s], np.array([.013, .010, .010, .013]) * s, 8), guard, bone, True)
    f.hard(blade([(0, width * s), (length * .6 * s, width * .86 * s), (length * .88 * s, width * .66 * s), (length * s, .0005)], .0060 * s, o, d, across), mat, bone, True)
    f.hard(tube([o + d * .02 * s, o + d * length * .5 * s], [.0085 * s, .004 * s], 6, flat=.9), "darksteel", bone, True)


def halberd(f, side="R", reach=1.05, tail=.85, mat="steel", wood="wood_dark", team=True, kind="halberd"):
    g, _ = fist(f, side, (0, -.16, 1))
    s, d, bone = f.s, unit((0, -.16, 1)), "hand" + side
    tip = g + d * reach * s
    f.hard(tube([g - d * tail * s, g, tip], np.array([.0135, .0155, .0135]) * s, 8), wood, bone, True)
    front = unit(np.array([0, -1, 0]) - d * (np.array([0., -1, 0]) @ d))
    m = np.stack([front, np.cross(d, front), d], 1)
    f.hard(tube([tip - d * .20 * s, tip + d * .04 * s], .020 * s, 8), "darksteel", bone, True)
    if kind == "halberd":
        f.hard(plate(np.array([(.0, -.030), (.050, -.050), (.135, -.120), (.165, -.040), (.168, .050), (.145, .120), (.050, .055), (.0, .045)]) * s, .022 * s, .009 * s, m, tip - d * .09 * s), mat, bone, True)
        f.hard(plate(np.array([(.0, -.022), (-.055, -.030), (-.135, -.070), (-.060, .015), (.0, .024)]) * s, .018 * s, .007 * s, m, tip - d * .09 * s), mat, bone, True)
        f.hard(blade([(0, .014 * s), (.05 * s, .022 * s), (.27 * s, .0004)], .008 * s, tip, d), mat, bone, True)
    elif kind == "pike":
        f.hard(blade([(0, .013 * s), (.05 * s, .026 * s), (.12 * s, .021 * s), (.30 * s, .0004)], .008 * s, tip, d), mat, bone, True)
        for x in (1, -1):
            f.hard(tube([tip - d * .02 * s, tip + (d * .02 + np.array([x * .06, 0, 0])) * s, tip + (d * .075 + np.array([x * .085, 0, 0])) * s], np.array([.010, .008, .0008]) * s, 6), mat, bone, True)
    elif kind == "glaive":
        f.hard(plate(np.array([(-.018, -.02), (.018, -.02), (.045, .10), (.058, .24), (.040, .36), (-.012, .43), (-.010, .22), (-.024, .10)]) * s, .016 * s, .007 * s, m, tip), mat, bone, True)
    if team:
        for x in (1, -1):
            f.hard(cloth(lambda u, v, x=x: tip - d * (.21 + .02 * u) * s + np.array([x * (.012 + .035 * u), .02 + .012 * math.sin(v * 7), -.22 * v]) * s, 4, 7, .005 * s), "Team", bone, True)


def warhammer(f, side="R", length=.62, mat="darksteel", size=1.0, spike=True, trim="gold", direction=UP):
    g, _ = fist(f, side, direction)
    s, d, bone = f.s, unit(direction), "hand" + side
    top = g + d * length * s
    f.hard(tube([g - d * .17 * s, top + d * .05 * s], .0165 * s, 8), "wood_dark", bone, True)
    front = unit(np.array([0, -1, 0]) - d * (np.array([0., -1, 0]) @ d))
    m = np.stack([front, np.cross(d, front), d], 1)
    k = size
    f.hard(plate(np.array([(-.075, -.045), (.075, -.050), (.075, .050), (-.075, .045)]) * s * k, .092 * s * k, .012 * s, m, top), mat, bone, True)
    f.hard(plate(np.array([(.072, -.062), (.110, -.062), (.110, .062), (.072, .062)]) * s * k, .118 * s * k, .012 * s, m, top), mat, bone, True)
    f.hard(plate(np.array([(.058, -.054), (.074, -.054), (.074, .054), (.058, .054)]) * s * k, .102 * s * k, .003 * s, m, top), trim, bone, True)
    if spike:
        o = top - front * .070 * s * k
        f.hard(tube([o, o - front * .06 * s * k, o - front * .155 * s * k - d * .02 * s], np.array([.032, .020, .001]) * s * k, 8), mat, bone, True)
        f.hard(blade([(0, .013 * s), (.03 * s, .018 * s), (.11 * s, .0004)], .007 * s, top + d * .05 * s, d), mat, bone, True)


def morningstar(f, side="R", length=.56, size=1.0, mat="darksteel", spikes=16, direction=UP):
    g, _ = fist(f, side, direction)
    s, d, bone = f.s, unit(direction), "hand" + side
    top = g + d * length * s
    f.hard(tube([g - d * .15 * s, top], np.array([.0155, .0175]) * s, 8), "wood_dark", bone, True)
    for t in (.62, .74, .86):
        f.hard(tube([g + d * length * t * s, g + d * (length * t + .02) * s], .0225 * s, 8), "steel", bone, True)
    f.hard(ball(top, .062 * s * size, 14, 10), mat, bone, True)
    for i in range(spikes):
        z = 1 - 2 * (i + .5) / spikes
        a = i * 2.39996
        q = np.array([math.cos(a) * math.sqrt(1 - z * z), math.sin(a) * math.sqrt(1 - z * z), z])
        f.hard(tube([top + q * .052 * s * size, top + q * .118 * s * size], [.0145 * s * size, .0008], 6), "steel", bone, True)


def crossbow(f, side="R", size=1.0, mat="wood_dark", heavy=False):
    direction = (.16, -1, .10)
    g, _ = fist(f, side, (0, -.4, 1))
    s, d, bone = f.s * size, unit(direction), "hand" + side
    up = unit(np.array([0, 0, 1]) - d * d[2])
    x = np.cross(d, up)
    base = g + up * .035 * s
    f.hard(tube([base - d * .26 * s, base - d * .12 * s, base + d * .12 * s, base + d * .36 * s], np.array([.036, .024, .024, .020]) * s, 8, flat=1.3), mat, bone, True)
    o = base + d * .33 * s
    arms = [o + x * a * .30 * s - d * (.16 * abs(a) ** 1.7) * s for a in np.linspace(-1, 1, 13)]
    f.hard(tube(arms, [(.020 - .010 * abs(a)) * s * (1.35 if heavy else 1) for a in np.linspace(-1, 1, 13)], 7), "darksteel" if heavy else "bone_old", bone, True)
    f.hard(tube([arms[0], base + d * .02 * s + up * .022 * s, arms[-1]], .003 * s, 4), "string", bone, True)
    f.hard(tube([base + d * .0 * s + up * .026 * s, base + d * .42 * s + up * .024 * s], .0062 * s, 6), "wood", bone, True)
    f.hard(blade([(0, .007 * s), (.02 * s, .014 * s), (.06 * s, .0004)], .005 * s, base + d * .42 * s + up * .024 * s, d, x), "steel", bone, True)
    f.hard(tube([base + d * .37 * s, base + d * .40 * s + up * .02 * s, base + d * .46 * s, base + d * .40 * s - up * .025 * s, base + d * .37 * s], .006 * s, 5), "darksteel", bone, True)
    f.hard(tube([base - d * .02 * s - up * .02 * s, base - d * .06 * s - up * .075 * s], .006 * s, 5), "darksteel", bone, True)
    if heavy:
        for k in (1, -1):
            f.hard(lathe([(.030 * s, 0), (.030 * s, .012 * s), (.001, .014 * s)], base - d * .10 * s + x * k * .028 * s, x * k, 12), "bronze", bone, True)


def recurve(f, side="L", size=.8, mat="wood", inlay="gold", tips="bone"):
    """Uclari kivrik, islemeli yay."""
    g, _ = fist(f, side, (0, -.05, 1))
    s, bone = f.s, "hand" + side
    ts = np.linspace(-1, 1, 23)
    shape = lambda t: g + np.array([0, .25 * abs(t) ** 1.6 - (.20 * max(0, abs(t) - .78) / .22 * .55) - .012, size * t * (1 - .04 * abs(t))]) * s
    pts = [shape(t) for t in ts]
    f.hard(tube(pts, [(.0185 - .0105 * abs(t)) * s for t in ts], 8, flat=1.15), mat, bone, True)
    f.hard(tube([pts[1], pts[-2]], .0024 * s, 4), "string", bone, True)
    f.hard(tube([g - np.array([0, 0, .07]) * s, g + np.array([0, 0, .07]) * s], .0225 * s, 9), "leather", bone, True)
    for t in (-.86, -.42, -.14, .14, .42, .86):
        f.hard(tube([shape(t - .018), shape(t + .018)], (.0225 - .0105 * abs(t)) * s, 8), inlay, bone, True)
    for i in (0, -1):
        f.hard(ball(pts[i], .0105 * s, 7, 5), tips, bone, True)


def arrow_hand(f, side="R", head="steel", fletch="Team", glow=None):
    """Sag elde hazir ok."""
    g, _ = fist(f, side, (0, -1, .25))
    s, d, bone = f.s, unit((0, -1, .25)), "hand" + side
    f.hard(tube([g - d * .30 * s, g + d * .36 * s], .0052 * s, 5), "wood", bone, True)
    f.hard(blade([(0, .006 * s), (.018 * s, .013 * s), (.055 * s, .0004)], .004 * s, g + d * .36 * s, d), head, bone, True)
    for a in (0, 90):
        f.hard(plate(np.array([(-.014, -.05), (.014, -.05), (.011, .02), (-.011, .02)]) * s, .002 * s, .0004, rotation_between((0, 0, 1), d) @ euler(z=a), g - d * .25 * s), fletch, bone, True)
    if glow:
        f.hard(ball(g + d * .39 * s, .026 * s, 8, 6), glow, bone, True)


def tome(f, side="L", cover="velvet", metal="gold", glow=None):
    """Acik buyu kitabi."""
    g, _ = fist(f, side, (1, 0, .1))
    s, bone = f.s, "hand" + side
    base = g + np.array([0, -.055, .055]) * s
    for x in (1, -1):
        turn = euler(y=-x * 16, x=-32)
        o = np.array([(0, -.085), (.115, -.085), (.115, .085), (0, .085)]) * s * [x, 1]
        up = np.array([[1, 0, 0], [0, 0, 1], [0, 1, 0]], float)
        f.hard(plate(o, .008 * s, .002 * s, turn @ up, base), cover, bone, True)
        f.hard(plate(o * .93, .022 * s, .004 * s, turn @ up, base + turn @ np.array([0, 0, .014]) * s), "linen", bone, True)
        f.hard(ball(base + turn @ np.array([x * .105, -.075, -.002]) * s, .010 * s, 6, 5), metal, bone, True)
    if glow:
        f.hard(ball(base + np.array([0, -.02, .11]) * s, .022 * s, 9, 7), glow, bone, True)


def lantern(f, side="L", glow="crystal"):
    g, _ = fist(f, side, (1, 0, 0))
    s, bone = f.s, "hand" + side
    o = g - np.array([0, 0, .17]) * s
    f.hard(tube([g, o + np.array([0, 0, .07]) * s], .004 * s, 5), "darksteel", bone, True)
    f.hard(lathe([(.040, -.06), (.044, -.05), (.036, -.045)], o, sides=8), "bronze", bone, True)
    f.hard(lathe([(.036, .045), (.046, .050), (.022, .075), (.001, .080)], o / 1, sides=8), "bronze", bone, True)
    for i in range(4):
        a = i * math.pi / 2
        q = o + np.array([math.cos(a) * .036, math.sin(a) * .036, 0]) * s
        f.hard(tube([q - [0, 0, .05 * s], q + [0, 0, .05 * s]], .004 * s, 5), "bronze", bone, True)
    f.hard(ball(o, np.array([.024, .024, .034]) * s, 9, 7), glow, bone, True)


def club(f, side="R", length=.85, mat="bark", spikes=8, size=1.0):
    g, _ = fist(f, side, UP)
    s, d, bone = f.s * size, unit(UP), "hand" + side
    ts = np.linspace(-.16, length, 9)
    f.hard(tube([g + d * t * s + np.array([math.sin(t * 9) * .012, 0, 0]) * s for t in ts], [(.022 + .052 * max(0, t / length) ** 1.5) * s for t in ts], 10), mat, bone, True)
    for i in range(spikes):
        a = i * 2.4
        o = g + d * (length * (.62 + .36 * i / spikes)) * s
        q = unit(np.array([math.cos(a), math.sin(a), .1]))
        f.hard(tube([o + q * .05 * s, o + q * .125 * s], [.015 * s, .0008], 6), "darksteel", bone, True)
    for t in (.52, .80):
        f.hard(tube([g + d * length * t * s, g + d * (length * t + .035) * s], (.032 + .052 * t ** 1.5) * s, 10), "darksteel", bone, True)


def serpent_staff(f, side="R", mat="bronze", gem="greenfire", reach=.85, tail=.85):
    g, _ = fist(f, side, (0, -.10, 1))
    s, d, bone = f.s, unit((0, -.10, 1)), "hand" + side
    f.hard(tube([g - d * tail * s, g + d * reach * s], .0145 * s, 8), "wood_dark", bone, True)
    pts = [g + d * (reach * (.35 + .65 * t)) * s + np.array([math.cos(t * 15) * .030, math.sin(t * 15) * .030, 0]) * s for t in np.linspace(0, 1, 26)]
    f.hard(tube(pts, [(.010 + .004 * math.sin(math.pi * i / 25)) * s for i in range(26)], 7), mat, bone, True)
    top = g + d * (reach + .06) * s
    f.hard(tube([pts[-1], top + np.array([0, .03, .02]) * s, top + np.array([0, -.03, .065]) * s, top + np.array([0, -.085, .05]) * s], np.array([.013, .016, .022, .008]) * s, 8), mat, bone, True)
    f.hard(ball(top + np.array([0, -.02, -.005]) * s, .026 * s, 10, 8), gem, bone, True)


def tree_staff(f, side="R", orb="greenfire", reach=.92, tail=.95, leaves=True, size=1.0):
    """Dallanan canli asa."""
    g, _ = fist(f, side, (0, -.10, 1))
    s, d, bone, rnd = f.s, unit((0, -.10, 1)), "hand" + side, random.Random(3)
    pts = [g + d * t * s + np.array([math.sin(t * 6) * .014, math.cos(t * 5) * .010, 0]) * s for t in np.linspace(-tail, reach, 14)]
    f.hard(tube(pts, [(.0125 + .008 * i / 13) * s for i in range(14)], 8), "bark", bone, True)
    top = pts[-1] + d * .085 * s * size
    for i in range(5):
        a = i * math.tau / 5
        o = np.array([math.cos(a), math.sin(a), 0]) * size
        tip = top + (o * .075 + d * (.10 + .03 * (i % 2))) * s
        f.hard(tube([pts[-1] - d * .02 * s, pts[-1] + (o * .060 + d * .040) * s, tip], np.array([.012, .009, .0015]) * s, 6), "bark", bone, True)
        if leaves:
            for _ in range(5):
                q = pts[-1] + (tip - pts[-1]) * rnd.uniform(.3, 1)
                e = unit(o + np.array([rnd.uniform(-.8, .8), rnd.uniform(-.8, .8), rnd.uniform(-.2, 1)]))
                f.hard(blade([(0, .004 * s), (.018 * s, .012 * s), (.045 * s, .0004)], .002 * s, q, e), rnd.choice(("leaf", "leaf2")), bone, True)
    f.hard(ball(top, .032 * s * size, 11, 8), orb, bone, True)


def shoulder_beast(f, kind="lion", mat="gold", size=1.0):
    """Omuzda hayvan basi kabartma."""
    for side, x in (("L", 1), ("R", -1)):
        c = f.bind["arm" + side] + np.array([x * .045, -.020, .070]) * f.s
        s = f.s * size
        g = f.soft(voxel=.0125 * s, tris=420, blend=.012 * s, bump=(.003, 40))
        q = lambda a, b, d: c + np.array([x * a, b, d]) * s
        g.ell(q(.0, .0, .0), np.array([.056, .060, .048]) * s, mat, "arm" + side)
        g.cap(q(.015, -.040, -.004), q(.030, -.090, -.022), .032 * s, .022 * s, mat, "arm" + side)
        for k in (1, -1):
            f.hard(ball(c + np.array([x * .020 + k * .022, -.058, .020]) * s, .0075 * s, 6, 5), "pupil" if kind != "skull" else "eyered", "arm" + side)
            if kind in ("ram", "dragon"):
                f.hard(tube([c + np.array([k * .040, .01, .035]) * s, c + np.array([k * .080, .045, .055]) * s, c + np.array([k * .085, .03, .110 if kind == "dragon" else .0]) * s], np.array([.016, .012, .001]) * s, 7), "bone_old", "arm" + side)


def collar(f, mat="Team", trim=None):
    """Boynu saran dik yaka: tenle kumasin birlestigi yer."""
    s, m = f.s, f.m ** .5
    base = (0, .014 * s, f.hz + .515 * s)
    f.hard(lathe([(.098 * s * m, 0), (.084 * s * m, .022 * s), (.074 * s * m, .052 * s), (.0745 * s * m, .068 * s), (.066 * s * m, .069 * s), (.063 * s * m, .046 * s)], base, sides=22, flat=.94), mat, "chest")
    if trim:
        f.hard(tube([np.array(base) + np.array([math.cos(a) * .0735 * m, math.sin(a) * .069 * m, .068]) * s for a in np.linspace(0, math.tau, 25)], .0050 * s, 5), trim, "chest")
