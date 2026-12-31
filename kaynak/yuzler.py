# Yuzler: her birimin kendi yuzu vardir. donanim_ek.py'den sonra calisir; face, hair ve beard buradakilerle degisir.
CURRENT = ""

SKIN_TONES = {"skin_pale": "#cf9f84", "skin_ruddy": "#bd7b60", "skin_tan": "#b37e58", "skin_olive": "#a87a52", "skin_brown": "#84573a", "skin_ebony": "#553624",
              "elf_pale": "#d6ac90", "elf_gold": "#cf9f76", "elf_dusk": "#a98468", "orc_moss": "#5b6a37", "orc_ash": "#66705a", "orc_brown": "#6d5a38", "orc_black": "#3c4634", "orc_sick": "#7f8747",
              "dead_blue": "#76848a", "dead_green": "#7c8a64", "dead_grey": "#8d887c", "lich": "#a7a48c"}
for _name, _hex in SKIN_TONES.items():
    if _name not in MATS:
        MATS[_name] = (_hex, 0, .54, 0, 0, 5)
for _name, _hex, _rough in (("auburn", "#6b3018", .6), ("darkhair", "#241912", .55), ("ashblond", "#a58d63", .6), ("silverhair", "#c4c2bd", .5), ("salt", "#77716a", .65), ("lash", "#1c120d", .7), ("tear", "#b87868", .4), ("gumline", "#4a1c18", .6)):
    MATS[_name] = (_hex, 0, _rough, 0, 0, 6 if _name not in ("lash", "tear", "gumline") else 0)
MAT_NAMES = list(MATS)
MAT_ID = {name: i for i, name in enumerate(MAT_NAMES)}
MAT_RGB = np.array([hex_linear(MATS[n][0]) for n in MAT_NAMES])
MAT_FX = np.array([[MATS[n][1], MATS[n][2], min(MATS[n][3] / 3, 1), MATS[n][4]] for n in MAT_NAMES], float)
MAT_DETAIL = np.array([MATS[n][5] for n in MAT_NAMES])

# W genislik, L alt yuz boyu, jaw cene, chin cene ucu, out cene cikintisi, cheek elmacik, full yanak eti, brow kas kemeri,
# eye goz boyu, gap goz araligi, tilt goz egimi, lid kapak dusuklugu, bag goz alti, nw/nl/no burun en-boy-cikinti, hump kemer,
# droop uc dusuklugu, bent kirik burun, mouth agiz eni, lips dudak, smile, age yas, ear kulak, bt/ba kas kalinligi-catikligi, stub tirassiz
PLAIN = dict(W=1., L=1., jaw=1., chin=1., out=0., cleft=0., cheek=1., full=1., brow=1., eye=1., gap=1., tilt=2., lid=.15, bag=.1, nw=1., nl=1., no=1., hump=0., droop=0., bent=0., mouth=1., lips=1.,
             smile=0., age=.2, ear=1., bt=1., ba=.2, arch=.2, stub=0., female=False, iris="#4a3420", brows="hair", eyes="iris", freckles=0, scar=None, paint=None)
TYPES_OF_FACE = {
    "genc": dict(jaw=.94, full=1.08, age=.0, brow=.85, eye=1.08, lid=.05, nl=.94, bt=.9, bag=0),
    "asil": dict(jaw=1.02, cheek=1.12, full=.86, nl=1.08, hump=.35, age=.35, cleft=.6, lid=.22, L=1.03),
    "kare": dict(W=1.04, jaw=1.22, chin=1.22, cleft=.8, brow=1.16, full=.95, nl=.98, nw=1.08, age=.3, bt=1.2, ba=.5, stub=.4),
    "kaba": dict(W=1.08, jaw=1.26, chin=1.15, brow=1.35, eye=.88, nw=1.30, bent=.9, lips=1.1, age=.45, bt=1.35, ba=.7, ear=1.12, stub=.5, lid=.3),
    "zayif": dict(W=.92, L=1.07, jaw=.88, cheek=1.25, full=.48, eye=1.0, nl=1.12, nw=.86, age=.5, bag=.6, lips=.75, lid=.3),
    "sisman": dict(W=1.12, jaw=1.12, chin=.85, full=1.48, cheek=.9, eye=.92, nw=1.22, nl=.92, age=.3, lips=1.15, smile=.4),
    "kartal": dict(W=.95, L=1.03, jaw=.98, cheek=1.15, full=.72, no=1.22, nl=1.16, hump=1.0, droop=.6, eye=.95, brow=1.12, age=.45, ba=.45),
    "yasli": dict(jaw=.96, full=.66, cheek=1.12, age=1.0, bag=.9, lid=.5, nl=1.12, nw=1.12, droop=.4, lips=.65, ear=1.18, bt=1.35, ba=.1),
    "babacan": dict(W=1.06, full=1.24, jaw=1.05, nw=1.25, nl=1.0, no=1.08, age=.65, bag=.4, smile=.6, bt=1.4, ba=-.2, eye=.95),
    "sivri": dict(W=.90, jaw=.82, chin=.82, L=1.05, cheek=1.12, full=.74, eye=1.02, tilt=6, nw=.82, no=1.08, age=.15, lips=.85, ba=.35),
    "kiz": dict(female=True, W=.94, jaw=.80, chin=.80, cheek=1.0, full=1.10, brow=.5, eye=1.16, tilt=5, lid=.05, nw=.80, nl=.88, no=.88, droop=-.4, lips=1.25, mouth=.94, age=0, bt=.62, ba=-.05, arch=.5, bag=0, ear=.9),
    "kadin": dict(female=True, W=.95, jaw=.84, chin=.86, cheek=1.18, full=.88, brow=.62, eye=1.10, tilt=6, lid=.18, nw=.84, nl=.98, no=.96, lips=1.18, age=.25, bt=.72, ba=.1, arch=.55, ear=.9),
    "kocakari": dict(female=True, W=.94, jaw=.86, chin=1.0, out=.5, cheek=1.2, full=.6, eye=1.0, lid=.45, nw=.98, nl=1.18, hump=.7, droop=.8, lips=.6, age=1.0, bag=.8, bt=.7, ear=1.1),
}
ORC = dict(W=1.12, L=1.02, jaw=1.34, chin=1.15, out=.9, cheek=1.15, brow=1.75, eye=.92, nw=1.55, nl=.82, no=.82, hump=-.4, lips=1.1, mouth=1.18, bt=0, ba=.6, ear=1.15, age=.4, eyes="eyered", tusk=1.0, lid=.25)
DWARF = dict(W=1.12, L=.94, jaw=1.10, brow=1.28, nw=1.50, nl=1.06, no=1.28, full=1.16, bt=1.7, ba=.35, age=.45, ear=1.12)
ELF = dict(W=.93, L=1.0, jaw=.88, chin=.95, cheek=1.06, full=.98, brow=.72, eye=1.10, tilt=7, nw=.80, nl=1.02, no=.94, age=0, bt=.7, ba=.05, arch=.4, lips=.95, bag=0, stub=0)

# birim: (yuz tipi, farklar). hair: (bicim, renk, boy); beard: (bicim, renk, boy); skin: ten
FACES = {
    # --- insanlar
    "lieutenant": ("asil", dict(iris="#3f6078", skin="skin", hair=("geri", "hair", .15), beard=("kisa", "hair", .05), hump=.2, age=.25)),
    "general": ("yasli", dict(age=.75, jaw=1.12, chin=1.15, iris="#5a7486", skin="skin_ruddy", hair=("geri", "silverhair", .18), beard=("dolgun", "silverhair", .11), scar="sol", brows="silverhair", full=.85)),
    "spearman": ("genc", dict(iris="#5a4a24", skin="skin", freckles=1, hair=("kisa", "auburn", .07), brows="auburn", nl=.98, smile=.2)),
    "swordsman": ("kare", dict(iris="#4f6b52", skin="skin_tan", hair=("kisa", "darkhair", .08), brows="darkhair", scar="kas")),
    "master_at_arms": ("kartal", dict(iris="#48606e", skin="skin_ruddy", brows="salt", beard=("biyik", "salt", .06))),
    "pikeman": ("kaba", dict(iris="#4a3420", skin="skin_ruddy", hair=("kisa", "hair", .07), beard=("favori", "hair", .05))),
    "halberdier": ("sivri", dict(iris="#6b7a84", skin="skin_pale", brows="ashblond", age=.35, jaw=.95, hair=("kisa", "ashblond", .07))),
    "javelineer": ("genc", dict(iris="#3c2818", skin="skin_brown", hair=("kivircik", "darkhair", .07), brows="darkhair", nw=1.22, lips=1.3, W=1.03)),
    "bowman": ("sivri", dict(iris="#5d6b3a", skin="skin_pale", hair=("kisa", "ashblond", .08), brows="ashblond", freckles=1, age=0)),
    "longbowman": ("babacan", dict(iris="#4a3420", skin="skin_ruddy", hair=("dokuk", "hair", .13), beard=("dolgun", "hair", .08))),
    "masterbowman": ("zayif", dict(iris="#7d8f98", skin="skin_tan", hair=("geri", "salt", .14), beard=("keci", "salt", .08), brows="salt", scar="goz")),
    "mage": ("genc", dict(iris="#5b7fa0", skin="skin_pale", hair=("kisa", "darkhair", .10), brows="darkhair", W=.94, jaw=.86, full=.95, bag=.4)),
    "redmage": ("kartal", dict(iris="#8a4a1a", skin="skin_ruddy", hair=("uzun", "red", .20), beard=("keci", "red", .12), brows="red")),
    "archmage": ("yasli", dict(iris="#a85a18", skin="skin", hair=("uzun", "white", .28), beard=("uzun", "white", .34), brows="white", W=.96, hump=.8, no=1.15)),
    "whitemage": ("kadin", dict(iris="#4a7a92", skin="skin_pale", hair=("uzun", "blond", .30), brows="ashblond")),
    "lightmage": ("babacan", dict(iris="#6c9ab8", skin="skin_brown", hair=("kel", "white", .10), beard=("dolgun", "white", .18), brows="white", age=.9, smile=.35)),
    "heavy": ("kaba", dict(skin="skin")), "shocktrooper": ("kare", dict(skin="skin_tan")), "ironmauler": ("kaba", dict(skin="skin_brown")),
    "cavalry": ("asil", dict(iris="#4a3420", skin="skin_tan", hair=("kisa", "darkhair", .08), beard=("biyik", "darkhair", .05), brows="darkhair", hump=.6, age=.2)),
    "dragoon": ("kare", dict(iris="#59707c", skin="skin_pale", hair=("kisa", "blond", .08), beard=("kisa", "ashblond", .05), brows="ashblond", bent=.5)),
    "horseman": ("genc", dict(skin="skin")), "knight": ("asil", dict(skin="skin_pale")), "grandknight": ("asil", dict(skin="skin_tan")),
    "merman": ("sivri", dict(eyes="eyegold", skin="merskin", hair=("yok", "", 0), beard=("orgulu", "darkhair", .14), W=1.0, jaw=1.0, nw=1.0)),
    "mermanwarrior": ("asil", dict(eyes="eyegold", skin="merskin", hair=("yok", "", 0), beard=("uzun", "white", .22), jaw=1.12, age=.6)),
    "thief": ("kiz", dict(iris="#5a6a2c", skin="skin_olive", hair=("kisa", "darkhair", .10), brows="darkhair", tilt=8, scar="kas")),
    "rogue": ("sivri", dict(iris="#8a7a3a", skin="skin_tan", hair=("yan", "darkhair", .18), beard=("ince", "darkhair", .05), brows="darkhair", age=.4, scar="sol", smile=.5)),
    "necromancer": ("zayif", dict(eyes="eyegreen", skin="lich", hair=("uzun", "salt", .26), beard=("keci", "salt", .20), brows="salt", age=.9, ba=.7, bag=1.0)),
    "adept": ("sivri", dict(iris="#7aa04a", skin="skin_pale", hair=("dokuk", "black", .16), brows="black", bag=.8, age=.1, full=.7)),
    "darksorcerer": ("kartal", dict(eyes="eyegreen", skin="lich", hair=("kel", "black", .1), beard=("ince", "black", .10), brows="black", ba=.8, bag=.9, full=.6)),
    "huntsman": ("kaba", dict(iris="#5a6a3a", skin="skin_tan", hair=("dokuk", "auburn", .13), beard=("dolgun", "auburn", .10), brows="auburn", scar="kas", bent=.6)),
    "ranger": ("asil", dict(iris="#7a8a4a", skin="skin_tan", hair=("uzun", "darkhair", .16), beard=("kisa", "darkhair", .05), brows="darkhair", age=.45, stub=.5)),
    "cavalier": ("sivri", dict(iris="#4f7a9a", skin="skin_ruddy", hair=("uzun", "auburn", .18), beard=("biyik", "auburn", .07), brows="auburn")),
    "silvermage": ("asil", dict(iris="#a8c0d8", skin="skin_pale", hair=("uzun", "silverhair", .26), beard=("keci", "silverhair", .14), brows="silverhair", age=.6)),
    "shadowblade": ("kadin", dict(iris="#9ab0b8", skin="skin_pale", hair=("kisa", "black", .10), brows="black", ba=.5, scar="goz")),
    # --- orklar
    "nightblade": ("kartal", dict(skin="orc_black", tusk=.7, ear=1.6, jaw=1.0, W=.98, nl=1.1, scar="goz", eyes="eyered")),
    "pillager": ("sisman", dict(skin="orc_sick", tusk=.6, ear=1.7, W=1.04, smile=.8)),
    "direrider": ("kaba", dict(skin="orc_ash", tusk=1.0, ear=1.45, scar="kas", ring=1)),
    "trollhurler": ("sisman", dict(skin="trollskin", eyes="eyegold", tusk=1.1, nw=1.8, ear=1.3, W=1.18)),
    "ruler": ("kare", dict(skin="orc_moss", tusk=1.35, scar="sol", beard=("yok", "", 0), ring=1, age=.5)),
    "sovereign": ("kaba", dict(skin="orc_black", tusk=1.7, beard=("orgulu", "black", .22), age=.8, scar="goz", eyes="eyegold", ring=1)),
    "grunt": ("kaba", dict(skin="orc_moss", tusk=1.0, ear=1.25, bent=.5)),
    "warrior": ("kare", dict(skin="orc_ash", tusk=1.15, scar="kas", nw=1.35, out=1.3, eyes="eyegold")),
    "orcwarlord": ("kartal", dict(skin="orc_brown", tusk=1.5, scar="goz", full=.8, brow=1.9, W=1.10, ring=1)),
    "orcarcher": ("sivri", dict(skin="orc_sick", tusk=.65, ear=1.45, jaw=1.12, W=1.0, eyes="eyegold")),
    "crossbowman": ("sisman", dict(skin="orc_brown", tusk=.85, ear=1.0, smile=.2)),
    "orcslurbow": ("zayif", dict(skin="orc_ash", tusk=1.1, jaw=1.2, W=1.04)),
    "assassin": ("sivri", dict(skin="orc_sick", tusk=.4, ear=1.7, jaw=.95, W=.94, nl=1.2, no=1.15, nw=1.1)),
    "slayer": ("zayif", dict(skin="orc_ash", tusk=.55, ear=1.55, jaw=1.0, W=.96, nl=1.1, scar="goz", eyes="eyegold")),
    "wolfrider": ("sivri", dict(skin="orc_sick", tusk=.5, ear=1.8, W=1.0, jaw=1.0, nl=1.25, no=1.2, smile=.6)),
    "wolfknight": ("kare", dict(skin="orc_moss", tusk=.8, ear=1.5, scar="sol", ring=1)),
    "troll": ("kaba", dict(skin="trollskin", eyes="eyegold", tusk=1.2, nl=1.2, no=1.3, nw=1.6, ear=1.4)),
    "bigtroll": ("kare", dict(skin="trollskin", eyes="eyegold", tusk=1.6, out=1.8, nw=1.9, ear=1.2, scar="kas")),
    "trollwarrior": ("yasli", dict(skin="trollskin", eyes="eyered", tusk=1.9, out=1.6, jaw=1.45, nw=1.7, ear=1.6, scar="goz", brow=2.1)),
    # --- elfler
    "elfcaptain": ("asil", dict(iris="#5d8a6a", skin="elf_pale", hair=("uzun", "silverhair", .34), brows="salt", age=.1, hump=.15)),
    "elfmarshal": ("kartal", dict(iris="#8fa8b4", skin="elf_gold", hair=("uzun", "darkhair", .40), brows="darkhair", age=.3, no=1.0, hump=.5)),
    "elffighter": ("genc", dict(iris="#6a8a3e", skin="elf_gold", hair=("uzun", "blond", .28), brows="ashblond")),
    "elfhero": ("kare", dict(iris="#4f7a88", skin="elf_pale", hair=("kuyruk", "auburn", .34), brows="auburn", stub=0, jaw=1.0, bt=.9)),
    "elfchampion": ("asil", dict(iris="#a08a3a", skin="elf_dusk", hair=("uzun", "white", .38), brows="silverhair", scar="sol", age=.25)),
    "elfarcher": ("kiz", dict(iris="#5f8a44", skin="elf_gold", hair=("orgu", "auburn", .34), brows="auburn", freckles=1)),
    "elfranger": ("sivri", dict(iris="#7a7a3a", skin="elf_dusk", hair=("kuyruk", "darkhair", .30), brows="darkhair", age=.15)),
    "elfmarksman": ("kadin", dict(iris="#6fa0a8", skin="elf_pale", hair=("kuyruk", "silverhair", .36), brows="salt")),
    "elfsharpshooter": ("kadin", dict(iris="#c09a3a", skin="elf_dusk", hair=("orgu", "black", .40), brows="black", ba=.4, cheek=1.3)),
    "elfshaman": ("kiz", dict(iris="#4f9a5a", skin="elf_pale", hair=("uzun", "blond", .42), brows="ashblond", full=1.15)),
    "elfdruid": ("kadin", dict(iris="#7fae3e", skin="elf_gold", hair=("orgu", "hair", .44), brows="hair", paint="yaprak")),
    "elfshyde": ("kiz", dict(iris="#a8d0c0", skin="elf_pale", hair=("uzun", "white", .50), brows="silverhair", eye=1.22, cheek=1.2, full=.95)),
    "elfscout": ("genc", dict(iris="#7a9a4a", skin="elf_gold", hair=("kuyruk", "blond", .30), brows="ashblond", W=.90, freckles=1)),
    "elfrider": ("sivri", dict(iris="#5a86a0", skin="elf_pale", hair=("uzun", "darkhair", .32), brows="darkhair", age=.15)),
    "wose": ("kaba", dict(skin="bark", eyes="eyegreen", tusk=0, nl=1.5, no=1.5, nw=1.3, out=.4, age=.9)),
    "elderwose": ("yasli", dict(skin="bark", eyes="eyegold", tusk=0, nl=1.9, no=1.7, nw=1.1, out=.6, jaw=1.2)),
    "ancientwose": ("babacan", dict(skin="bark", eyes="eyegreen", tusk=0, nl=1.7, no=1.8, nw=1.7, out=.8, jaw=1.4, brow=2.0, age=1)),
    "elfsorceress": ("kadin", dict(iris="#a070c8", skin="elf_pale", hair=("uzun", "auburn", .44), brows="auburn", ba=.2)),
    "elfenchantress": ("kadin", dict(iris="#c890e8", skin="elf_dusk", hair=("orgu", "white", .50), brows="silverhair", age=.2, cheek=1.35, paint="run")),
    "elfoutrider": ("asil", dict(iris="#7aa0b0", skin="elf_dusk", hair=("kuyruk", "white", .36), brows="silverhair", scar="sol")),
    # --- olumsuzler
    "ghast": ("kaba", dict(eyes="eyered", skin="dead_blue", tusk=1.5, ear=1.4, jaw=1.6, out=2.0, W=1.2, age=.9, mouth=1.5)),
    "corpse": ("sisman", dict(iris="#c8c8b0", eyes="iris", skin="dead_green", hair=("dokuk", "black", .08), brows="black", smile=-.6, bag=1, age=.6, scar="sol", lid=.4)),
    "soulless": ("zayif", dict(eyes="eyered", skin="dead_blue", hair=("dokuk", "salt", .14), brows="", smile=-.4, bag=1, age=.9, scar="goz", full=.35)),
    "ghoul": ("zayif", dict(eyes="eyegreen", skin="ghoulskin", tusk=.5, ear=1.5, jaw=1.15, W=1.0, age=.9, bag=1)),
    "necrophage": ("sisman", dict(eyes="eyered", skin="dead_grey", tusk=.9, ear=1.3, jaw=1.4, out=1.4, W=1.16, age=.8, mouth=1.4)),
    # --- cuceler
    "dwarflord": ("asil", dict(iris="#5a7a90", skin="skin_ruddy", hair=("geri", "white", .16), beard=("orgulu", "white", .36), brows="white", age=.85)),
    "dwarfking": ("yasli", dict(iris="#a07a2a", skin="skin", hair=("uzun", "silverhair", .20), beard=("catal", "silverhair", .42), brows="silverhair", W=1.16, nw=1.6, scar="sol")),
    "dwarffighter": ("kare", dict(iris="#4a6a3a", skin="skin_ruddy", hair=("dokuk", "red", .13), beard=("dolgun", "red", .24), brows="red")),
    "steelclad": ("kaba", dict(iris="#4a3420", skin="skin_tan", hair=("kisa", "darkhair", .10), beard=("catal", "darkhair", .30), brows="darkhair", scar="kas")),
    "runemaster": ("kartal", dict(iris="#6ab0d8", skin="skin", hair=("geri", "auburn", .16), beard=("orgulu", "auburn", .38), brows="auburn", paint="run", nw=1.3)),
    "thunderer": ("babacan", dict(iris="#4a3420", skin="skin_ruddy", hair=("dokuk", "hair", .12), beard=("dolgun", "hair", .20), brows="hair")),
    "thunderguard": ("zayif", dict(iris="#5a6a70", skin="skin_tan", hair=("kisa", "salt", .10), beard=("biyik", "salt", .16), brows="salt", W=1.04, scar="goz")),
    "dragonguard": ("kaba", dict(iris="#8a4a1a", skin="skin_brown", hair=("kel", "black", .1), beard=("uzun", "black", .30), brows="black")),
    "guardsman": ("sisman", dict(iris="#4a3420", skin="skin", hair=("kisa", "black", .10), beard=("dolgun", "black", .22), brows="black")),
    "stalwart": ("kare", dict(iris="#50708a", skin="skin_pale", hair=("kisa", "blond", .10), beard=("dolgun", "blond", .28), brows="ashblond")),
    "sentinel": ("yasli", dict(iris="#7a8a90", skin="skin_ruddy", hair=("geri", "salt", .14), beard=("uzun", "salt", .38), brows="salt")),
    "ulfserker": ("kaba", dict(iris="#d0c8a0", skin="skin_ruddy", hair=("ibik", "red", .16), beard=("catal", "red", .26), brows="red", ba=1.0, smile=-.4, paint="savas")),
    "berserker": ("zayif", dict(iris="#e0d8b0", skin="skin_pale", hair=("ibik", "black", .20), beard=("orgulu", "black", .30), brows="black", ba=1.1, W=1.06, scar="goz", paint="savas")),
    "gryphon": ("genc", dict(iris="#5a7a4a", skin="skin_tan", hair=("kisa", "auburn", .10), beard=("dolgun", "auburn", .18), brows="auburn")),
    "gryphonmaster": ("kartal", dict(iris="#c0a040", skin="skin_ruddy", hair=("uzun", "blond", .18), beard=("orgulu", "blond", .28), brows="ashblond")),
    "gryphonlord": ("yasli", dict(iris="#a0c0d0", skin="skin_tan", hair=("geri", "white", .16), beard=("catal", "white", .32), brows="white")),
    # --- nagalar
    "nagastalker": ("kartal", dict(eyes="eyegreen", hair=("yok", "", 0), brows="", tilt=13, scar="kas", W=1.0)),
    "nagaqueen": ("kadin", dict(eyes="eyegold", hair=("yok", "", 0), brows="", cheek=1.35, tilt=10, lips=1.2)),
    "nagaempress": ("kocakari", dict(eyes="eyered", hair=("yok", "", 0), brows="", age=.45, cheek=1.4, tilt=12, hump=.3, droop=.1, lips=1.1, full=.7)),
    "nagawarrior": ("kare", dict(eyes="eyegold", hair=("yok", "", 0), brows="", jaw=1.05, tilt=9)),
    "nagablademaster": ("kartal", dict(eyes="eyegreen", hair=("yok", "", 0), brows="", tilt=11, scar="goz")),
    "nagamyrmidon": ("kaba", dict(eyes="eyered", hair=("yok", "", 0), brows="", tilt=8, scar="sol", W=1.04)),
    "nagahunter": ("sivri", dict(eyes="eyegold", hair=("yok", "", 0), brows="", tilt=12)),
    "nagadeadeye": ("zayif", dict(eyes="eyered", hair=("yok", "", 0), brows="", tilt=10, W=.96)),
    "nagawitch": ("kiz", dict(eyes="eyeblue", hair=("yok", "", 0), brows="", tilt=11)),
    "nagaoracle": ("kocakari", dict(eyes="eyeblue", hair=("yok", "", 0), brows="", tilt=9, age=.9)),
    # --- col halki
    "desertlord": ("kartal", dict(iris="#4a2f18", skin="skin_olive", hair=("yok", "", 0), beard=("dolgun", "black", .08), brows="black", bt=1.4)),
    "sultan": ("babacan", dict(iris="#6a4a1c", skin="skin_brown", hair=("yok", "", 0), beard=("uzun", "salt", .18), brows="salt", age=.8, bt=1.5)),
    "dunesword": ("genc", dict(iris="#3c2412", skin="skin_brown", hair=("yok", "", 0), beard=("ince", "black", .04), brows="black", bt=1.2)),
    "bladedancer": ("kadin", dict(iris="#7a5a20", skin="skin_olive", hair=("yok", "", 0), brows="black", ba=.3)),
    "sandstorm": ("zayif", dict(iris="#c09040", skin="skin_ebony", hair=("yok", "", 0), beard=("keci", "white", .10), brows="white", scar="goz", nw=1.2, lips=1.1)),
    "dunespear": ("kare", dict(iris="#3c2412", skin="skin_ebony", hair=("yok", "", 0), beard=("kisa", "black", .04), brows="black", nw=1.32, lips=1.4)),
    "sunguard": ("asil", dict(iris="#5a3a18", skin="skin_tan", hair=("yok", "", 0), beard=("biyik", "black", .08), brows="black", bt=1.3)),
    "dunearcher": ("sivri", dict(iris="#6a5a2a", skin="skin_olive", hair=("yok", "", 0), beard=("yok", "", 0), brows="black")),
    "hawkeye": ("kartal", dict(iris="#d0a030", skin="skin_brown", hair=("yok", "", 0), beard=("yok", "", 0), brows="salt", age=.7, no=1.3)),
    "firedancer": ("kiz", dict(iris="#8a5a1a", skin="skin_olive", hair=("kuyruk", "black", .46), brows="black", lips=1.35)),
    "flamecaller": ("kadin", dict(iris="#e08a20", skin="skin_ebony", hair=("orgu", "black", .50), brows="black", lips=1.4, nw=1.0, paint="alev")),
    "duneraider": ("kartal", dict(iris="#7a4a1c", skin="skin_brown", hair=("yok", "", 0), beard=("ince", "black", .06), brows="black", scar="sol", age=.35)),
    "sandreaver": ("kaba", dict(iris="#a07030", skin="skin_olive", hair=("yok", "", 0), beard=("dolgun", "salt", .10), brows="salt", scar="goz")),
    "camelrider": ("genc", dict(iris="#4a2f18", skin="skin_brown", hair=("yok", "", 0), beard=("yok", "", 0), brows="black", bt=1.3)),
    "camelknight": ("kare", dict(iris="#4a2f18", skin="skin_olive", hair=("yok", "", 0), beard=("biyik", "black", .10), brows="black", bt=1.5, scar="kas")),
}


def traits():
    """Bu birimin yuz sayilari: tip + kucuk rastgele sapma + birime ozel farklar."""
    kind, extra = FACES.get(CURRENT, ("asil", {}))
    out = dict(TYPES_OF_FACE[kind])
    rnd = random.Random(CURRENT or "yuz")
    for key in ("W", "L", "jaw", "chin", "cheek", "full", "brow", "eye", "gap", "nw", "nl", "no", "mouth", "lips", "ear"):
        out[key] = out.get(key, 1.0) * rnd.uniform(.95, 1.055)
    return out, extra


_plain_man = man


def man(name, *args, **options):
    """Ten rengini yuz tablosundan alir; ciplak govde ve eller de ayni tende olur."""
    tone = FACES.get(CURRENT, ("", {}))[1].get("skin")
    old = options.get("skin", "skin")
    if tone and tone != old:
        for key in ("skin", "torso", "upper", "fore", "thigh", "shin", "boot", "hands"):
            if options.get(key) == old:
                options[key] = tone
        options["skin"] = tone
    return _plain_man(name, *args, **options)


def face(f, kind="human", skin=None, eyes=None, hs=1.0, tris=4300, stern=0, scar=False, female=False, brows=None, iris=None, **more):
    orc, elf, dwarf = kind in ("orc", "troll"), kind == "elf", kind == "dwarf"
    hs *= 1.09 if kind in ("human", "elf") else 1.05
    skin, s = skin or f.skin, f.s * hs
    if skin != f.skin and skin in MATS and f.skin == "bark":
        skin = f.skin
    own, extra = traits()
    q = {**PLAIN, **own}
    base = ORC if orc else DWARF if dwarf else ELF if elf else {}
    for key, value in base.items():
        # Irkin kalibi ile kisinin farki carpilir: ork suvari de ork okcusu da kendine benzer.
        q[key] = value * q[key] if key in ("W", "L", "jaw", "chin", "cheek", "full", "brow", "eye", "nw", "nl", "no", "mouth", "lips", "ear") else max(value, q[key]) if key == "age" and not elf else value
    if stern:
        q["ba"] = max(q["ba"], .25 + .45 * stern)
    for key, value in (("eyes", eyes), ("brows", brows), ("iris", iris)):
        if value:
            q[key] = value
    if female:
        q["female"] = True
    q.update(more)
    for key, value in extra.items():
        q[key] = base.get(key, 1.0) * value if orc and key in ("jaw", "W", "nw", "nl", "no", "brow", "ear", "out") and key in base and value < 1.45 and key != "out" else value
    f.traits = q
    f.iris = q["iris"]
    rnd = random.Random("cift" + CURRENT)
    c = f.bind["head"] + np.array([0, -.012, .115]) * s
    f.c, f.hs = c, s
    L, H, woman = q["L"], "head", q["female"]
    low = lambda z: z if z > -.02 else -.02 + (z + .02) * L
    p = lambda x, y, z: c + np.array([x, y, low(z)]) * s
    r = lambda *a: np.array(a) * s
    W, jaw, age, full = q["W"], q["jaw"], q["age"], q["full"]
    fine = tris > 2000
    g = f.soft(voxel=(.0050 if fine else .0078) * s, tris=tris, blend=.015 * s, bump=(.0007, 70))
    g.keep = True
    # --- kafatasi, alin, cene
    g.ell(p(0, .022, .035), r(.073 * W, .093, .081 if not orc else .071), skin, H)
    g.ell(p(0, -.044, .042 if not orc else .034), r(.054 * W, .044, .046 if not orc else .036), skin, H)
    g.ell(p(0, -.026, -.030), r(.051 * W, .055, .070), skin, H)
    g.cap(p(.0445 * jaw * W ** .5, .004, -.060), p(.014 * jaw, -.060 - .010 * q["out"], -.096), .0180 * s * jaw ** .5, .0165 * s * jaw ** .5, skin, H, both=True, k=.020 * s)
    g.ell(p(0, -.071 - .013 * q["out"], -.099), r(.0185 * q["chin"], .0155, .0145 * q["chin"]), skin, H)
    if q["cleft"] and not woman:
        g.cap(p(0, -.0885 - .013 * q["out"], -.106), p(0, -.0885 - .013 * q["out"], -.094), .0026 * s * q["cleft"], .0018 * s, skin, H, cut=True, k=.005 * s)
    # --- yanaklar
    g.ell(p(.0420 * W, -.0515, -.019), r(.0215, .0185 * q["cheek"], .0135), skin, H, both=True, k=.020 * s)
    g.ell(p(.0315 * W, -.0420, -.050), r(.0225 * full ** .5, .0255 * full ** .8, .036), skin, H, both=True, k=.024 * s)
    if full < .8:
        g.ell(p(.047 * W, -.066, -.052), r(.013, .012, .019) * (1.6 - full), skin, H, cut=True, k=.018 * s, both=True)
    if full > 1.25:
        g.ell(p(0, -.040, -.112), r(.040, .036, .018) * full ** .4, skin, H)
    if age > .55:
        g.ell(p(.034 * W, -.052, -.082), r(.014, .016, .016) * age, skin, H, both=True)
    # --- kas kemeri
    br = .0098 * q["brow"]
    g.cap(p(.010, -.0815, .0155 - .003 * q["ba"]), p(.047 * W, -.0625, .0175), br * s, br * .78 * s, skin, H, both=True, k=.012 * s)
    # --- burun
    nw, nl, no = q["nw"], q["nl"], q["no"]
    tipz, tipy, bend = -.012 - .0235 * nl - .004 * q["droop"], -.0905 - .0195 * no, .004 * q["bent"]
    g.cap(p(0, -.0780, .0125), p(bend, -.0890 - .0085 * no - .0065 * q["hump"], -.0075), .0066 * s * nw ** .4, .0068 * s * nw ** .5, skin, H, k=.009 * s)
    g.cap(p(bend, -.0890 - .0085 * no - .0065 * q["hump"], -.0075), p(bend * .4, tipy + .003, tipz + .003), .0066 * s * nw ** .5, .0082 * s * nw ** .7, skin, H, k=.006 * s)
    g.ell(p(bend * .3, tipy + .0015, tipz), r(.0088 * nw ** .7, .0082, .0074), skin, H, k=.005 * s)
    g.ell(p(.0108 * nw, tipy + .0125, tipz - .0015), r(.0068 * nw ** .6, .0088, .0064), skin, H, k=.005 * s, both=True)
    g.ell(p(.0056 * nw, tipy + .0072, tipz - .0078), r(.0034 * nw ** .6, .0052, .0034), skin, H, cut=True, k=.0025 * s, both=True)
    # --- agiz cevresi
    mw, lip, mz = .0262 * q["mouth"] * (.96 if woman else 1), q["lips"], -.0665 - .002 * (nl - 1) * 10
    out = .010 * q["out"] * (1 if orc else .5)
    if orc:
        g.ell(p(0, -.0745 - out * .7, -.062), r(.0370, .0175, .020), skin, H)
    else:
        # Agiz cevresi yanaklara yumusak baglanir; cikik durmaz.
        g.ell(p(0, -.0480, -.047), r(.0440 * W, .0350, .0400), skin, H, k=.022 * s)
        g.ell(p(0, -.0680 - out * .7, -.062), r(.0300, .0170, .0230), skin, H, k=.020 * s)
        out -= .0048
    if not orc:
        g.cap(p(0, -.0905, tipz - .012), p(0, -.0900, mz + .0085), .0024 * s, .0032 * s, skin, H, cut=True, k=.004 * s)
    corner = mz + .0045 * q["smile"] - .0015
    g.cap(p(.0055, -.0925 - out, mz + .0036), p(mw, -.0790 - out * .8, corner + .0010), .0034 * s * lip, .0020 * s, skin, H, k=.0030 * s, both=True)
    g.cap(p(.0060, -.0918 - out * 1.15, mz - .0050), p(mw * .86, -.0790 - out * .9, corner - .0020), .0044 * s * lip, .0022 * s, skin, H, k=.0030 * s, both=True)
    g.ell(p(0, -.0945 - out, mz - .0145), r(.013, .006, .0038), skin, H, cut=True, k=.005 * s)
    # --- goz cukuru
    ex, tilt = .0310 * q["gap"] * W ** .4, math.radians(q["tilt"])
    g.ell(p(ex, -.0965, .0000), r(.0180, .0165, .0112) * q["eye"] ** .5, skin, H, cut=True, k=.0085 * s, both=True)
    # --- kulak
    er = q["ear"]
    if elf or orc or skin == "merskin":
        reach_ = .050 * er if elf else .046 * er
        g.cap(p(.073 * W, .012, -.010), p(.073 * W + reach_ * .75, .036 + reach_ * .35, .012 + reach_ * (.95 if elf else .45)), .0135 * s, .0022 * s, skin, H, both=True, k=.007 * s)
        g.cap(p(.082 * W, .004, -.004), p(.076 * W + reach_ * .55, .026 + reach_ * .25, .010 + reach_ * (.7 if elf else .32)), .0058 * s, .0012 * s, skin, H, both=True, k=.003 * s, cut=True)
    else:
        g.ell(p(.0765 * W, .016, -.004), r(.0082, .0185 * er ** .5, .0300 * er), skin, H, both=True, k=.005 * s)
        g.ell(p(.0850 * W, .010, .000), r(.0052, .0095, .0165 * er), skin, H, both=True, k=.003 * s, cut=True)
        g.ell(p(.0770 * W, .006, -.0285 * er), r(.0062, .0070, .0070), skin, H, both=True, k=.004 * s)
    # --- boyun
    if not f.robed or not orc:
        g.cap(p(.044, .030, -.066), p(.014, -.012, -.186), .0125 * s, .0105 * s, skin, H, both=True, k=.014 * s)

    def on_face(x, z):
        """Yuzun on yuzeyi: ince parcalar tam ustune oturur."""
        x, z = np.broadcast_arrays(np.asarray(x, float), np.asarray(z, float))
        pts = np.column_stack([c[0] + x * s, np.full(x.size, c[1] - .19 * s), c[2] + np.array([low(v) for v in z]) * s])
        for _ in range(60):
            pts[:, 1] += np.clip(g.field(pts), -.004, .02) * .9
        return pts

    if fine:
        # --- yas: alin cizgileri, burun-dudak kivrimi, kaz ayaklari
        def crease(line, size):
            pts = on_face([a for a, _ in line], [b for _, b in line])
            for a, b in zip(pts, pts[1:]):
                g.cap(a, b, size * s, size * s, skin, H, cut=True, k=.0032 * s)
        if age > .28 or orc:
            k = max(age, .5 if orc else 0)
            for i, z in enumerate((.043, .055, .066)):
                if i < 1 + 2.4 * k and not orc:
                    crease([(-.030 + .004 * i, z - .003), (-.010, z + .001), (.012, z), (.031 - .003 * i, z - .003)], .0011 + .0010 * k)
            for x in (1, -1):
                crease([(x * .0165 * nw ** .5, tipz + .004), (x * (.0245 + .004 * (nw - 1)), (tipz + mz) / 2), (x * (mw + .006), mz - .004)], .0011 + .0016 * k)
        if age > .6:
            for x in (1, -1):
                for dz in (-.004, .001, .006):
                    crease([(x * (ex + .0195), dz * .7), (x * (ex + .027), dz * 1.7)], .0014)
                crease([(x * (ex - .014), -.0135), (x * ex, -.0175), (x * (ex + .013), -.0145)], .0012 + .0008 * q["bag"])
        if q["ba"] > .55:
            for x in (1, -1):
                crease([(x * .0045, .0120), (x * .0055, .0255)], .0016)

    # --- renk: dudak, yanak, burun ucu, goz cevresi
    fleshy = kind in ("human", "elf", "dwarf") and skin.startswith(("skin", "elf", "fair"))
    dark = MAT_RGB[MAT_ID[skin]].mean() < .16
    if not orc:
        out += .0048
    lipc = ("#7a3a30" if dark else "#b0483f" if woman else "#a3604e") if fleshy else "#3d3a22" if orc else "#6a5a4c"
    g.tint(p(0, -.092 - out, mz - .0008), r(mw * .98, .016, .0072 * lip ** .5), lipc, .80 if woman else .55)
    blush = ("#6e3422" if dark else "#c9634a") if fleshy else "#4d4a26" if orc else "#5c5048"
    g.tint(p(.041 * W, -.060, -.032), r(.024, .024, .019), blush, .26 if woman or dwarf else .18, both=True)
    g.tint(p(0, tipy, tipz), r(.013 * nw, .013, .012), blush, .34 if dwarf else .16)
    g.tint(p(.080 * W, .02, .0), r(.012, .03, .034), blush, .22, both=True)
    g.tint(p(ex, -.085, .001), r(.0195, .025, .0115), "#5a2f22" if fleshy else "#1c1a0c", .26 + .26 * q["bag"], both=True)
    if q["bag"] > .3:
        g.tint(p(ex, -.082, -.0145), r(.015, .02, .006), "#54303a" if fleshy else "#22200f", .5 * q["bag"], both=True)
    if q["stub"] and fleshy:
        tone = MATS.get(q["brows"], MATS["hair"])[0]
        g.tint(p(0, -.060, -.088), r(.054 * W, .05, .030), tone, .34 * q["stub"])
        g.tint(p(0, -.090, tipz - .013), r(.022, .02, .007), tone, .34 * q["stub"])
    if q["freckles"]:
        for _ in range(26):
            x = rnd.gauss(0, .027)
            g.tint(p(x, -.085, rnd.gauss(-.018, .009)), r(.0022, .03, .0022), "#8a4a2c", .55)

    # --- goz yuvarlagi ve kapaklar
    for x in (1, -1):
        wob = 1 + rnd.uniform(-.03, .03)
        size = (.0130 if kind != "troll" else .0122) * q["eye"] * s
        at = p(x * ex, -.0690 - .0012 * q["eye"], .0002)
        eye(f, at, size, q["eyes"])
        top, bottom, wide = math.radians((25 - 17 * q["lid"] + 6 * woman) * wob), math.radians(18 - 5 * q["lid"] + 1.5 * woman), math.radians(63)

        def lid(u, v, up, at=at, x=x, size=size, top=top, bottom=bottom):
            a = (u - .5) * 2 * wide * 1.06
            bow = max(0, 1 - (a / wide) ** 2)
            # Ic kose asagida, dis kose egime gore yukarida.
            slope = tilt * a / wide * x
            edge = slope + (top if up else -bottom) * bow ** .8
            far = math.radians(78 if up else -66)
            phi = edge + (far - edge) * v
            big = size * (1.085 + .10 * math.sin(math.pi * min(1, v * 1.1)) * (1 if up else .5 + .8 * q["bag"]) + .05 * v)
            return at + np.array([math.sin(a) * math.cos(phi), -math.cos(a) * math.cos(phi), math.sin(phi)]) * big
        shade_ = lambda v, rgb: rgb * (np.array([.86, .74, .70]) if fleshy else .72)
        for up in (True, False):
            f.keep_hard(cloth(lambda u, v, up=up: lid(u, v, up), 11 if fine else 7, 5 if fine else 3, size * .10), skin, H, tint=shade_)
        lash = [lid(u, 0, True) + np.array([0, -.0008, 0]) * s for u in np.linspace(.02, .98, 9)]
        f.keep_hard(tube(lash, np.array([.3, .8, 1, 1.1, 1.1, 1.1, 1.05, .9, .4]) * (.00155 if woman else .00105) * s, 5), "lash", H)
        if fleshy:
            f.keep_hard(ball(lid(.02 if x > 0 else .98, .0, False), .0017 * s, 6, 4), "tear", H)
        # --- kas
        if q["brows"] and q["bt"] > 0:
            xs = np.array([ex - .0185, ex - .008, ex + .004, ex + .015, ex + .0245])
            zs = np.array([.0150 - .0062 * q["ba"], .0185 - .0030 * q["ba"], .0205 + .0045 * q["arch"], .0195 + .0040 * q["arch"], .0140]) + rnd.uniform(-.0008, .0008)
            line = on_face(x * xs, zs) + np.array([0, -.0006, 0]) * s
            f.keep_hard(tube(line, np.array([.0034, .0046, .0044, .0032, .0009]) * s * q["bt"] ** .8, 7, flat=.62), q["brows"], H)
    # --- dudak arasi cizgi
    ms = np.linspace(-1, 1, 9)
    seam = on_face(ms * mw * .98, mz - .0006 + (corner - mz) * np.abs(ms) ** 1.6)
    f.keep_hard(tube(seam + np.array([0, .0004, 0]) * s, np.array([.4, .8, 1, 1, .9, 1, 1, .8, .4]) * .00120 * s, 5), "gumline", H)

    # --- ork disleri, halka, yara, boya
    if orc and q.get("tusk", 1):
        t = q["tusk"]
        for x in (1, -1):
            k = t * (1 if x > 0 or CURRENT not in ("grunt", "orcwarlord", "bigtroll") else .45)
            o = p(x * mw * .80, -.0865 - out, mz - .004)
            f.keep_hard(tube([o, o + np.array([x * .003, -.010, .012 * k]) * s, o + np.array([x * .004, -.010, .030 * k]) * s], np.array([.0068, .0056, .0009]) * s * k ** .4, 8), "bone", H)
    if q.get("ring"):
        z0 = tipz - .010
        f.keep_hard(tube([p(math.cos(a) * .0085, tipy + .004 - .002, z0 + math.sin(a) * .0085) for a in np.linspace(0, math.tau, 15)], .0016 * s, 6), "gold", H)
        f.keep_hard(tube([p(.076 * W + math.cos(a) * .008, .012, -.040 + math.sin(a) * .008) for a in np.linspace(0, math.tau, 13)], .0018 * s, 6), "gold", H)
    mark = q["scar"] or ("sol" if scar else None)
    if mark:
        line = {"sol": [(.052, -.004), (.046, -.026), (.038, -.048), (.034, -.066)], "kas": [(-.020, .040), (-.026, .020), (-.031, .012)], "goz": [(-.024, .046), (-.029, .018), (-.034, -.016), (-.040, -.044)]}[mark]
        pts = on_face([a * W for a, _ in line], [b for _, b in line])
        f.keep_hard(tube(pts + np.array([0, .0006, 0]) * s, np.linspace(.0024, .0014, len(line)) * s, 6, flat=.7), skin, H, tint=lambda v, rgb: np.clip(rgb * [1.35, .95, .9], 0, 1))
        for a in pts:
            g.tint(a, r(.005, .012, .008), "#7a2e26" if fleshy else "#2c2a16", .5)
    paints = {"yaprak": ("#3f6a2a", [(.040, -.028, .006, .022), (.052, -.020, .005, .018), (0, .052, .005, .018)]), "run": ("#4a9ac0", [(0, .050, .004, .020), (.018, .046, .003, .013), (.050, -.030, .004, .020)]),
              "savas": ("#30506a", [(.046, -.030, .010, .034), (.022, .046, .006, .026)]), "alev": ("#d08a2a", [(.050, -.012, .004, .020), (.057, -.020, .004, .024), (0, .050, .004, .020)])}
    if q["paint"]:
        tone, spots = paints[q["paint"]]
        for x, z, a, b in spots:
            g.tint(p(x, -.075, z), r(a, .05, b), tone, .85, both=x != 0)
    return g


_plain_hair, _plain_beard, _plain_tuft = hair, beard, tuft if "tuft" in globals() else None


def scalp(f, mat, line=0.0, tris=900):
    """Kafa derisini saran sac tabani. line: alindaki sac cizgisi (arti: acik alin)."""
    s, c, W = f.hs, f.c, f.traits["W"]
    g = f.soft(voxel=.0085 * s, tris=tris, blend=.016 * s, bump=(.0050, 55))
    g.ell(c + np.array([0, .028, .040]) * s, np.array([.0800 * W, .0975, .0825]) * s, mat, "head")
    # Sac alnin ustunu de orter; cizgisi kaslarin uc parmak ustundedir.
    g.ell(c + np.array([0, -.034, .058]) * s, np.array([.0610 * W, .0600, .0560]) * s, mat, "head")
    g.ell(c + np.array([0, -.100, -.010 + line * .035]) * s, np.array([.0680 * W, .0640, .0710]) * s, mat, "head", cut=True, k=.008 * s)
    g.ell(c + np.array([0, -.060, -.045]) * s, np.array([.12, .070, .055]) * s, mat, "head", cut=True, k=.012 * s)
    g.ell(c + np.array([0, .04, -.10]) * s, np.array([.12, .12, .060]) * s, mat, "head", cut=True, k=.012 * s)
    return g


def strand(points, size, flat=.55):
    n = len(points)
    return tube(points, [size * (.75 + .5 * math.sin(math.pi * min(1, i / (n - 1) * 1.15))) * (1 if i < n - 1 else .12) for i in range(n)], 5, flat=flat)


def hair(f, mat="hair", length=.12, count=46, back=True, bald=False, seed=1):
    """Bicimler: kisa, geri, yan, uzun, kuyruk, orgu, dokuk, kivircik, kel, ibik."""
    style = FACES.get(CURRENT, ("", {}))[1].get("hair") if hasattr(f, "traits") else None
    if style is None:
        return _plain_hair(f, mat, length, count, back, bald, seed)
    look, mat, length = style
    if look == "yok":
        return
    s, c, W, rnd = f.hs, f.c, f.traits["W"], random.Random("sac" + CURRENT)
    P = lambda x, y, z: c + np.array([x, y, z]) * s
    shell = lambda a, up, k=1.0: P(math.cos(a) * math.cos(up) * .080 * W * k, .028 + math.sin(a) * math.cos(up) * .098 * k, .038 + math.sin(up) * .083 * k)
    parts = []
    if look == "kel":
        # Tepesi acik, yanlarda ve ensede sac.
        for i in range(44):
            a, up = rnd.uniform(-.35, math.pi + .35), rnd.uniform(-.45, .22)
            o = shell(a, up)
            parts.append(strand([o, o + np.array([math.cos(a) * .010, .010, -.25 * length]) * s, o + np.array([math.cos(a) * .008, .012, -.8 * length]) * s], .0105 * s))
        f.hard(merge(*parts), mat, "head")
        return
    if look == "ibik":
        for i in range(34):
            t = i / 33
            a = math.pi * (.12 + .80 * t)
            o = P(rnd.uniform(-.012, .012), .028 - .096 * math.cos(a), .036 + .083 * math.sin(a))
            d = np.array([rnd.uniform(-.012, .012), -.030 * math.cos(a) + .030 * t, .085 * math.sin(a) + .03]) * length / .16
            parts.append(strand([o, o + d * .5 * s, o + d * s], .0125 * s, .8))
        f.hard(merge(*parts), mat, "head")
        return
    scalp(f, mat, {"geri": -.12, "kuyruk": -.10, "orgu": -.12, "kisa": -.18, "yan": -.1, "dokuk": -.2, "uzun": .0, "kivircik": -.05}.get(look, 0))
    if look == "kivircik":
        for i in range(90):
            a, up = rnd.uniform(-.75, math.pi + .75), rnd.uniform(-.25, 1.45)
            if math.sin(a) < -.35 and up < .75:
                continue
            parts.append(ball(shell(a, up, 1.03), rnd.uniform(.0095, .0140) * s, 6, 5))
    elif look in ("kisa", "geri", "kuyruk", "orgu"):
        sweep = 1.0 if look != "kisa" else .55
        for i in range(56):
            a, up = rnd.uniform(-.95, math.pi + .95), rnd.uniform(.25, 1.35)
            o = shell(a, up, 1.0)
            e = shell(math.pi / 2 + (a - math.pi / 2) * (1 - .35 * sweep), up - .55 * sweep if math.sin(a) > 0 else min(1.5, up + .5 * sweep), 1.05)
            parts.append(strand([o, (o + e) / 2 + np.array([0, .004, .008]) * s, e], .0100 * s))
        if look == "geri":
            for i in range(34):
                a = rnd.uniform(.05, math.pi - .05)
                o, l = shell(a, rnd.uniform(-.15, .35), 1.02), length * rnd.uniform(.7, 1.1)
                parts.append(strand([o, o + np.array([math.cos(a) * .008, .014, -l * .4]) * s, o + np.array([math.cos(a) * .010, .016, -l]) * s], .0120 * s))
        if look == "kuyruk":
            root = P(0, .118, .058)
            f.hard(tube([root - np.array([0, .012, 0]) * s, root + np.array([0, .014, -.002]) * s], .0165 * s, 9), "gold", "head")
            for i in range(26):
                x, l = rnd.uniform(-1, 1), length * rnd.uniform(.75, 1.08)
                parts.append(strand([root, root + np.array([x * .018, .034, .004]) * s, root + np.array([x * .032, .052, -l * .35]) * s, root + np.array([x * .034, .046, -l * .72]) * s, root + np.array([x * .020, .036, -l]) * s], .0120 * s))
        if look == "orgu":
            for x in (1, -1):
                pts = [P(x * (.062 * W + .022 * math.sin(t * 2.2)), .062 - .100 * t ** .8, .012 - (length + .03) * t) for t in np.linspace(0, 1, 13)]
                parts.append(tube(pts, [(.0135 + .0040 * (j % 2)) * s * (1.05 - .4 * j / 12) for j in range(13)], 7))
                f.hard(tube([pts[-3], pts[-2]], .0135 * s, 8), "gold", "head")
                parts.append(strand([pts[-2], pts[-1], pts[-1] + np.array([0, 0, -.035]) * s], .0100 * s))
    else:
        # yan, uzun, dokuk: alindan ayrilip yanlardan dokulen perdeler
        part_x = {"yan": .030, "uzun": .0, "dokuk": -.012}[look]
        for i in range(62 if look == "uzun" else 50):
            side = 1 if i % 2 else -1
            back_ = rnd.random()
            o = P(part_x + side * .006, -.045 + .135 * back_, .108 - .020 * back_ ** 2 - .010 * (1 - back_))
            a = (-.55 + 2.05 * back_) if side > 0 else math.pi - (-.55 + 2.05 * back_)
            m, e = shell(a, .55, 1.06), shell(a, -.05, 1.07)
            l = length * rnd.uniform(.72, 1.10) * (1 if look != "yan" or back_ > .25 else .5)
            curl = rnd.uniform(-.010, .010) * (2.2 if look == "dokuk" else 1)
            parts.append(strand([o, m, e, e + np.array([math.cos(a) * .004 + curl, .004, -l * .5]) * s, e + np.array([math.cos(a) * -.004 - curl, .006, -l]) * s], .0118 * s))
        if look == "yan":
            for i in range(9):
                o = P(.028 - i * .004, -.050, .104)
                parts.append(strand([o, P(-.020 - .003 * i, -.082, .080 - .002 * i), P(-.058 * W, -.060, .040 - .003 * i)], .0115 * s))
    f.hard(merge(*parts), mat, "head")


def beard(f, mat="hair", length=.14, count=34, wide=1.0, seed=3):
    """Bicimler: kisa, dolgun, uzun, keci, biyik, favori, ince, orgulu, catal."""
    style = FACES.get(CURRENT, ("", {}))[1].get("beard") if hasattr(f, "traits") else None
    if style is None:
        return _plain_beard(f, mat, length, count, wide, seed)
    look, mat, length = style
    if look == "yok":
        return
    q, s, c, rnd = f.traits, f.hs, f.c, random.Random("sakal" + CURRENT)
    L, W, out = q["L"], q["W"], q["out"] * .010
    low = lambda z: z if z > -.02 else -.02 + (z + .02) * L
    P = lambda x, y, z: c + np.array([x, y, low(z)]) * s
    jw, parts = q["jaw"] ** .6 * W ** .5, []
    lipz = -.0665 - .02 * (q["nl"] - 1)
    if look not in ("favori", "ince"):
        # Biyik
        k = {"biyik": 1.35, "dolgun": 1.1, "uzun": 1.05, "catal": 1.15, "orgulu": 1.1}.get(look, .72)
        droop = {"biyik": .8, "orgulu": 1.0, "catal": .7}.get(look, .35)
        for x in (1, -1):
            for i in range(7):
                o = P(x * (.002 + .003 * i), -.0940 - out + .0008 * i, lipz + .0105 - .0004 * i)
                m = P(x * (.013 + .0030 * i), -.0915 - out + .001 * i, lipz + .0055 - .0012 * i)
                e = P(x * (.026 + .0025 * i * k), -.0800 - out, lipz - .004 - (.012 + (length * .9 if look == "biyik" else .014) * droop) * (.5 + .07 * i))
                parts.append(strand([o, m, e], .0052 * s * k, .7))
    if look == "biyik":
        f.keep_hard(merge(*parts), mat, "head")
        return
    if look in ("kisa", "dolgun", "uzun", "orgulu", "catal", "favori", "ince"):
        g = f.soft(voxel=.0078 * s, tris=800, blend=.013 * s, bump=(.0052, 62))
        thick = {"kisa": .0105, "ince": .0060, "favori": .0120}.get(look, .0165)
        g.cap(P(.0600 * jw, -.002, -.022), P(.0500 * jw, -.018, -.064), thick * .75 * s, thick * s, mat, "head", both=True)
        if look != "favori":
            g.cap(P(.0500 * jw, -.018, -.064), P(.0170 * jw, -.069 - out, -.1005), thick * s, thick * 1.05 * s, mat, "head", both=True)
            g.ell(P(0, -.0745 - out * 1.2, -.1030), np.array([.022, .0165, .0135 + thick * .3]) * s, mat, "head")
        else:
            g.cap(P(.0500 * jw, -.018, -.064), P(.0380 * jw, -.052, -.080), thick * s, thick * .8 * s, mat, "head", both=True)
        g.ell(P(0, -.098 - out, lipz - .001), np.array([.022, .020, .0095]) * s, mat, "head", cut=True, k=.005 * s)
    if look in ("keci", "kisa", "ince"):
        for i in range(16 if look == "keci" else 9):
            x = rnd.uniform(-1, 1)
            o = P(x * .015, -.0855 - out * 1.2 + abs(x) * .004, -.094 - .006 * (1 - abs(x)))
            l = length * (1 - .5 * abs(x)) * rnd.uniform(.8, 1.1) * (1 if look == "keci" else .5)
            parts.append(strand([o, o + np.array([x * .002, -.010, -l * .45]) * s, o + np.array([-x * .010, -.006, -l]) * s], .0078 * s))
    if look in ("dolgun", "uzun", "catal", "orgulu"):
        fork = {"catal": .030}.get(look, 0)
        for i in range(48):
            x = rnd.uniform(-1, 1)
            o = P(x * .056 * jw, -.078 - out + abs(x) ** 1.5 * .062, -.080 - (1 - abs(x)) * .020 + rnd.uniform(-.008, .008))
            l = length * (1 - abs(x) * .55) * rnd.uniform(.72, 1.08)
            tip = np.array([(-x * .020 + math.copysign(fork, x)), -.006, -l])
            parts.append(strand([o, o + np.array([x * .005, -.014, -.32 * l]) * s, o + (tip * [.6, 1.8, .68]) * s, o + tip * s], .0112 * s))
    if look == "orgulu":
        for x in (-.030, 0, .030):
            n = 11
            pts = [P(x * (1 - .25 * t), -.097 - out + .010 * t, -.105) - np.array([0, 0, length * (1.0 if x == 0 else .8) * t]) * s for t in np.linspace(0, 1, n)]
            parts.append(tube(pts, [(.0110 + .0034 * (j % 2)) * s * (1.05 - .45 * j / n) for j in range(n)], 7))
            for j in (4, 8):
                f.hard(tube([pts[j], pts[j] - np.array([0, 0, .012]) * s], .0138 * s, 9), "gold", "head")
    if parts:
        f.keep_hard(merge(*parts), mat, "head")
