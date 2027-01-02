// Birimlerin ruhu: her birimin kendi silah izi, uçuşan parçası, sahneye gelişi, duruşu, temposu ve bitirici vuruşu.
// Aile satırı ortak karakteri, UNITS satırı o birime özel farkı verir; kalan küçük farklar birimin adından türetilir.
(function () {
  "use strict";

  const MELEE = {};
  const RANGED = {};
  const move = (ms, hit, keys, arcs = [], more = {}) => ({ ms, hit, keys: [[0, {}], ...keys, [1, {}]], arcs, ...more });
  const shot = (wait, free, keys, more = {}) => ({ wait, free, rest: 320, keys: [[0, {}], ...keys, [1, {}]], ...more });
  const STEP = { legL: -0.5, shinL: 0.4, legR: 0.3, crouch: 0.06 };

  // ---------------------------------------------------------------- bitirici vuruşlar

  // Sıçrayıp iki elle gökten indirme.
  MELEE.judgement = move(880, 0.56, [
    [0.2, { crouch: 0.18, lean: 0.3, armR: 0.4, armL: -0.3, legL: -0.6, shinL: 1.1, legR: -0.4, shinR: 1.0 }],
    [0.4, { hop: 0.62, armR: -3.0, armL: -2.7, outL: -0.3, foreR: -0.5, foreL: -0.5, lean: -0.34, nod: -0.1, legL: -0.9, shinL: 1.3, legR: 0.3, lunge: 0.5 }],
    [0.57, { armR: -0.55, armL: -0.8, outL: -0.3, foreR: 0.35, handR: 1.75, lean: 0.62, lunge: 1, crouch: 0.18, legL: -0.9, shinL: 1.1, legR: 0.4 }],
    [0.78, { armR: -0.45, armL: -0.7, outL: -0.3, foreR: 0.35, handR: 1.75, lean: 0.55, lunge: 0.96, crouch: 0.17, legL: -0.85, shinL: 1.0, legR: 0.35 }],
  ], [[0.47, 1.35, 1.35, 1.05]], { heavy: true, ground: true });
  // Üç tur dönen fırtına.
  MELEE.tempest = move(980, 0.62, [
    [0.14, { crouch: 0.1, twist: -0.8, outR: -1.0, swingR: -0.8, handR: 2.1 }],
    [0.38, { spin: 6.283, outR: -1.45, outL: 1.0, handR: 2.6, lunge: 0.45, lean: 0.1, hop: 0.06 }],
    [0.62, { spin: 12.566, outR: -1.45, outL: 1.0, handR: 2.6, lunge: 1, lean: 0.16, crouch: 0.05 }],
    [0.8, { spin: 18.85, outR: -1.3, outL: 0.6, swingR: 1.6, handR: 2.5, lunge: 0.92, ...STEP }],
    [0.999, { spin: 18.85 }],
  ], [[0.22, 0.05, 1.0, 0.65], [0.42, 0.05, 1.15, 0.8], [0.56, 0.1, 1.3, 0.9]]);
  // Kınından tek çekiş: hedefin içinden geçip arkasında durur.
  MELEE.iai = move(900, 0.42, [
    [0.3, { crouch: 0.16, lean: 0.32, armR: -0.3, outR: -0.2, swingR: 2.3, foreR: -0.9, handR: 1.6, armL: 0.25, twist: 0.85, legL: -0.5, shinL: 0.9, legR: 0.3, shinR: 0.5 }],
    [0.36, { crouch: 0.17, lean: 0.36, armR: -0.3, outR: -0.2, swingR: 2.35, foreR: -0.9, handR: 1.6, armL: 0.25, twist: 0.9, legL: -0.5, shinL: 0.95, legR: 0.35, shinR: 0.5 }],
    [0.46, { lunge: 3.1, lean: 0.35, crouch: 0.12, armR: -0.2, outR: -1.4, swingR: -0.3, handR: 2.6, twist: -0.7, legL: -0.8, shinL: 0.7, legR: 0.6 }],
    [0.84, { lunge: 3.15, lean: 0.25, crouch: 0.12, armR: -0.2, outR: -1.4, swingR: -0.5, handR: 2.6, twist: -0.75, legL: -0.7, shinL: 0.7, legR: 0.5, nod: 0.2 }],
  ], [[0.37, 0.05, 1.5, 0.78]], { heavy: true });
  // Yıldırım gibi üç dürtüş.
  MELEE.flurry = move(820, 0.66, [
    [0.12, { armR: 0.8, foreR: -0.9, handR: 1.6, twist: -0.5, crouch: 0.06 }],
    [0.22, { armR: -1.1, foreR: 0.4, handR: 2.1, twist: 0.5, lean: 0.25, lunge: 0.9, ...STEP }],
    [0.32, { armR: 0.5, foreR: -0.8, handR: 1.7, twist: -0.4, lunge: 0.7, ...STEP }],
    [0.42, { armR: -1.3, foreR: 0.4, handR: 2.2, twist: 0.5, lean: 0.28, lunge: 0.95, ...STEP }],
    [0.54, { armR: 0.9, foreR: -1.0, handR: 1.5, twist: -0.65, lunge: 0.6, lean: -0.05, legR: 0.2 }],
    [0.67, { armR: -1.0, foreR: 0.5, handR: 2.1, twist: 0.7, lean: 0.42, lunge: 1.1, legL: -0.75, shinL: 0.5, legR: 0.5, crouch: 0.1 }],
    [0.82, { armR: -0.9, foreR: 0.45, handR: 2.1, twist: 0.6, lean: 0.34, lunge: 1, legL: -0.6, shinL: 0.45, legR: 0.4, crouch: 0.08 }],
  ], [[0.19, 0.1, 0.5, 0.9], [0.39, 0.2, 0.5, 0.95]]);
  // Saplayıp havaya kaldırma.
  MELEE.impale = move(960, 0.42, [
    [0.24, { armR: 0.9, foreR: -0.6, handR: 1.15, twist: -0.5, lunge: -0.2, crouch: 0.1, legR: 0.3 }],
    [0.43, { armR: -0.85, foreR: 0.65, handR: 1.55, armL: -1.0, twist: 0.5, lean: 0.36, lunge: 1.05, legL: -0.65, shinL: 0.5, legR: 0.4, crouch: 0.1 }],
    [0.66, { armR: -2.0, foreR: 0.3, handR: 1.5, armL: -2.0, lean: -0.2, nod: -0.2, lunge: 1, legL: -0.25, legR: 0.2 }],
    [0.82, { armR: -1.9, foreR: 0.3, handR: 1.5, armL: -1.9, lean: -0.16, nod: -0.2, lunge: 0.95, legL: -0.2, legR: 0.2 }],
  ], [], { heavy: true });
  // Kalkanla sarsıp kılıçla bitirme.
  MELEE.bash = move(900, 0.64, [
    [0.14, { armL: 0.2, foreL: -1.0, twist: 0.6, crouch: 0.08 }],
    [0.28, { armL: -1.5, foreL: 0.1, twist: -0.6, lean: 0.34, lunge: 1, ...STEP }],
    [0.48, { armR: -2.5, foreR: -0.7, outR: -0.5, armL: -0.6, outL: 0.8, twist: -0.65, lean: -0.08, lunge: 0.8 }],
    [0.65, { armR: -0.35, foreR: 0.35, outR: 0.35, handR: 1.5, outL: 0.9, twist: 0.8, lean: 0.4, lunge: 1, ...STEP }],
    [0.82, { armR: 0.1, foreR: 0.4, outR: 0.4, handR: 1.6, outL: 0.7, twist: 0.75, lean: 0.3, lunge: 0.95, legL: -0.4, shinL: 0.3 }],
  ], [[0.22, 0.1, 0.45, 0.8, true], [0.56, 0.75, 1.2, 0.9]], { heavy: true });
  // Arkasına süzülüp bitirme.
  MELEE.assassinate = move(900, 0.6, [
    [0.16, { crouch: 0.2, lean: 0.35, armR: 0.5, armL: 0.5, legL: -0.7, shinL: 1.3, legR: -0.2, shinR: 1.1 }],
    [0.34, { lunge: 2.4, hop: 0.34, spin: 2.2, crouch: 0.1, armR: -1.0, outR: -0.8 }],
    [0.48, { lunge: 2.35, spin: 3.14, armR: -1.9, foreR: -0.9, outR: -0.4, handR: 1.8, armL: -1.6, outL: 0.3, lean: 0.05 }],
    [0.61, { lunge: 2.25, spin: 3.14, armR: -0.9, foreR: 0.3, swingR: 0.9, handR: 2.2, armL: -1.4, lean: 0.3, legL: -0.4, shinL: 0.3 }],
    [0.84, { lunge: 2.25, spin: 3.14, armR: -0.5, outR: -0.8, handR: 2.0, lean: 0.14, crouch: 0.08 }],
    [0.999, { spin: 6.283 }],
  ], [[0.53, 0.1, 0.8, 0.9, true]]);
  // Üstüne atlayıp parçalama.
  MELEE.pounce = move(800, 0.5, [
    [0.2, { crouch: 0.16, lean: 0.4, rear: 0.16, armR: 0.5, armL: 0.5, legL: -0.5, shinL: 1.0, legR: -0.4, shinR: 1.0, bite: 0.2 }],
    [0.38, { hop: 0.5, lunge: 0.7, rear: -0.45, armR: -2.3, armL: -2.3, outR: -0.5, outL: 0.5, bite: 0.5, wing: 0.7, gallop: 0.3 }],
    [0.52, { hop: 0.06, lunge: 1.1, rear: 0.2, lean: 0.5, armR: -0.9, armL: -0.9, bite: -0.45, wing: -0.4 }],
    [0.64, { lunge: 1.1, rear: 0.1, twist: 0.5, lean: 0.45, bite: -0.3, armR: -0.7, armL: -1.2 }],
    [0.76, { lunge: 1.05, rear: 0.14, twist: -0.5, lean: 0.45, bite: -0.45, armR: -1.2, armL: -0.7 }],
  ], [[0.44, 0.6, 0.95, 0.8], [0.46, 0.9, 0.95, 0.75, true]]);
  // Yumrukları birleştirip yeri çatlatma.
  MELEE.groundbreak = move(980, 0.58, [
    [0.34, { armR: -3.0, armL: -3.0, foreR: -0.3, foreL: -0.3, lean: -0.42, nod: -0.35, hop: 0.14, bite: 0.35, legR: 0.2 }],
    [0.46, { armR: -3.05, armL: -3.05, foreR: -0.3, foreL: -0.3, lean: -0.46, nod: -0.4, hop: 0.2, bite: 0.4 }],
    [0.59, { armR: -0.7, armL: -0.7, lean: 0.75, crouch: 0.18, lunge: 1, legL: -0.7, shinL: 0.9, legR: 0.1, shinR: 0.7, bite: -0.3 }],
    [0.8, { armR: -0.6, armL: -0.6, lean: 0.66, crouch: 0.16, lunge: 0.96, legL: -0.65, shinL: 0.85, shinR: 0.6 }],
  ], [], { heavy: true, ground: true });
  // Binek şahlanıp ön ayaklarıyla iner.
  MELEE.trample = move(980, 0.58, [
    [0.3, { rear: -0.72, lean: 0.34, armR: -2.6, foreR: -0.3, bite: 0.25, lunge: 0.3 }],
    [0.45, { rear: -0.78, lean: 0.38, armR: -2.9, foreR: -0.2, bite: 0.3, lunge: 0.55 }],
    [0.59, { rear: 0.18, lean: 0.1, armR: -0.5, foreR: 0.3, handR: 1.4, twist: 0.5, lunge: 1, gallop: 0.3 }],
    [0.8, { rear: 0.08, armR: -0.2, handR: 1.4, twist: 0.5, lunge: 0.9 }],
  ], [[0.5, 1.1, 1.1, 1.2]], { heavy: true, ground: true, hooves: true });
  // Dörtnala içinden geçen mızrak.
  MELEE.ride = move(900, 0.44, [
    [0.2, { gallop: 1, lunge: -0.5, armR: -0.2, lean: 0.1, rear: -0.15 }],
    [0.44, { gallop: 1, lunge: 1, armR: -0.5, lean: 0.34, rear: 0.05 }],
    [0.7, { gallop: 1, lunge: 3.2, armR: -0.3, lean: 0.24 }],
    [0.86, { gallop: 0.3, lunge: 3.3, armR: -1.8, rear: -0.25 }],
  ], [], { heavy: true, hooves: true });
  // Silahını göğe kaldırır, ışık çeker, indirir.
  MELEE.smite = move(1000, 0.62, [
    [0.3, { armR: -2.9, foreR: -0.1, handR: 0.1, armL: -0.5, outL: 0.7, lean: -0.2, nod: -0.35, hop: 0.04 }],
    [0.48, { armR: -3.0, foreR: -0.1, handR: 0.1, armL: -0.6, outL: 0.8, lean: -0.24, nod: -0.4, hop: 0.06 }],
    [0.63, { armR: -0.6, foreR: 0.35, handR: 1.7, outL: 0.4, lean: 0.5, lunge: 1, crouch: 0.08, ...STEP }],
    [0.82, { armR: -0.45, foreR: 0.35, handR: 1.7, lean: 0.42, lunge: 0.95, ...STEP }],
  ], [[0.53, 1.35, 1.2, 1.0]], { heavy: true, sky: true });
  // Kuyrukla tam tur süpürme.
  MELEE.tailspin = move(860, 0.5, [
    [0.2, { twist: -0.6, whip: -0.8, crouch: 0.05 }],
    [0.52, { spin: 4.4, whip: 1.5, tail: 0.3, lunge: 1, lean: 0.1 }],
    [0.78, { spin: 6.283, whip: 0.5, lunge: 0.9 }],
    [0.999, { spin: 6.283 }],
  ], [[0.34, 0.0, 1.3, 0.35]], { heavy: true });
  // Devin yakalayıp savuruşu.
  MELEE.swat = move(900, 0.54, [
    [0.34, { armR: -0.5, outR: -1.6, swingR: -1.1, twist: -1.0, lean: -0.1, bite: 0.3, rear: -0.12 }],
    [0.55, { armR: -0.6, outR: -1.0, swingR: 1.6, twist: 0.9, lean: 0.4, lunge: 1, crouch: 0.08, bite: -0.3, ...STEP }],
    [0.78, { armR: -0.5, outR: -0.9, swingR: 2.1, twist: 1.1, lean: 0.3, lunge: 0.92, legL: -0.4, shinL: 0.3 }],
  ], [[0.45, 0.1, 1.3, 0.9]], { heavy: true, ground: true });

  // Uzaktan bitiriciler: volley art arda kaç atış, sky gökten iner, grand büyük büyü.
  const DRAW = { armL: -1.42, foreL: 1.28, armR: -0.7, foreR: -1.1, outR: -0.95, twist: 0.72, lean: -0.1, legL: -0.25, legR: 0.25 };
  RANGED.volley = shot(520, 0.6, [[0.3, { armL: -1.2, foreL: 1.0, armR: -0.9, foreR: -0.8, twist: 0.5, crouch: 0.1, legL: -0.6, shinL: 1.0, shinR: 1.1 }], [0.58, { ...DRAW, crouch: 0.14, legL: -0.7, shinL: 1.1, shinR: 1.3 }], [0.66, { ...DRAW, foreR: -0.3, outR: -1.2, crouch: 0.13, legL: -0.7, shinL: 1.1, shinR: 1.3 }], [0.85, { armL: -1.1, foreL: 0.9, twist: 0.4, crouch: 0.06 }]], { volley: 3 });
  RANGED.skyshot = shot(560, 0.6, [[0.3, { armL: -1.8, foreL: 0.9, armR: -1.4, foreR: -0.8, lean: -0.2, nod: -0.3 }], [0.58, { ...DRAW, armL: -2.3, armR: -1.5, lean: -0.34, nod: -0.4 }], [0.66, { ...DRAW, armL: -2.25, armR: -1.2, foreR: -0.3, lean: -0.24, nod: -0.4 }], [0.85, { armL: -1.4, foreL: 0.7, nod: -0.3 }]], { sky: true });
  RANGED.grand = shot(620, 0.6, [
    [0.3, { armR: -1.2, armL: -1.2, outR: -0.7, outL: 0.7, foreR: -0.6, foreL: -0.6, lean: -0.1, nod: -0.2, hop: 0.12 }],
    [0.52, { armR: -2.9, armL: -2.9, outR: -0.4, outL: 0.4, lean: -0.3, nod: -0.45, hop: 0.3 }],
    [0.61, { armR: -1.35, armL: -1.45, foreR: 0.3, foreL: 0.2, handR: 1.1, lean: 0.36, hop: 0.12 }],
    [0.84, { armR: -1.15, armL: -1.25, foreR: 0.3, lean: 0.24 }],
  ], { grand: true });
  RANGED.hurl = shot(560, 0.6, [
    [0.3, { crouch: 0.14, lean: -0.3, armR: 0.7, foreR: -0.5, armL: -1.5, twist: -0.8, legR: 0.45 }],
    [0.46, { hop: 0.26, armR: -2.9, foreR: -0.8, armL: -0.8, lean: -0.34, twist: -0.6, legL: -0.6, legR: 0.4 }],
    [0.61, { armR: -1.1, foreR: 0.4, handR: 1.7, twist: 0.8, lean: 0.5, lunge: 0.3, crouch: 0.08, legL: -0.7, shinL: 0.5, legR: 0.5 }],
    [0.84, { armR: -0.5, foreR: 0.3, twist: 0.6, lean: 0.3, lunge: 0.2, legL: -0.45, shinL: 0.3 }],
  ], { grand: true });

  // ---------------------------------------------------------------- karakterler
  // edge: çeliğin kenarı, tail: izin rengi, bit/bitTone: uçuşan parça, come: geliş sahnesi, end: bitirici (yakın), far: bitirici (uzak)
  // stand: duruş farkı, pace: soluk ve kıpırtı hızı

  const RACES = {
    human: { edge: 0xf4f8ff, tail: 0x9fc0f0, come: "banner", end: "judgement", far: "volley" },
    mer: { edge: 0xe4fbff, tail: 0x3fb4d0, bit: "drop", bitTone: 0xaeeaf6, come: "water", end: "impale", far: "grand" },
    orc: { edge: 0xffe2c0, tail: 0xc8442a, come: "war", end: "judgement", far: "volley" },
    goblin: { edge: 0xf2ffd0, tail: 0x8fae3a, come: "war", end: "flurry", far: "hurl" },
    troll: { edge: 0xf0ffe8, tail: 0x6a9a7a, bit: "splinter", bitTone: 0x8a8a78, come: "stone", end: "groundbreak", far: "hurl" },
    elf: { edge: 0xf4ffe0, tail: 0x7fc84a, bit: "leaf", bitTone: 0x9bd65a, come: "leaf", end: "tempest", far: "volley" },
    wose: { edge: 0xf4ffd0, tail: 0x6a8a3a, bit: "leaf", bitTone: 0x7fb83a, come: "leaf", end: "groundbreak" },
    undead: { edge: 0xe8fff0, tail: 0x4fa88a, bit: "bone", bitTone: 0xd8ceb0, come: "bone", end: "judgement", far: "volley" },
    bat: { edge: 0xffd0d0, tail: 0x8a1f34, bit: "bat", bitTone: 0x3a1a26, come: "bone", end: "pounce" },
    dwarf: { edge: 0xfff0d0, tail: 0xe09a3a, bit: "rune", bitTone: 0xffc24a, come: "stone", end: "judgement", far: "hurl" },
    gryphon: { edge: 0xfff6e0, tail: 0xd8b06a, bit: "feather", bitTone: 0xe8d8b4, come: "wing", end: "pounce", far: "hurl" },
    drake: { edge: 0xffe6b0, tail: 0xff6a1a, bit: "scale", bitTone: 0xd85a2a, come: "flame", end: "tempest" },
    saurian: { edge: 0xe8ffe0, tail: 0x3fa86a, bit: "scale", bitTone: 0x5fae72, come: "leaf", end: "flurry", far: "hurl" },
    naga: { edge: 0xe0fff4, tail: 0x2fa89a, bit: "scale", bitTone: 0x6fc0a4, come: "water", end: "tailspin", far: "volley" },
    nomad: { edge: 0xfff4d8, tail: 0xe0a84a, bit: "sand", bitTone: 0xe6c88c, come: "sand", end: "tempest", far: "volley" },
    frost: { edge: 0xf4fcff, tail: 0x6fbdf0, bit: "snow", bitTone: 0xe2f4ff, come: "frost", end: "judgement", far: "volley" },
    yeti: { edge: 0xf4fcff, tail: 0x8fd0f6, bit: "snow", bitTone: 0xf2faff, come: "frost", end: "groundbreak", far: "hurl" },
    wolf: { edge: 0xf4fcff, tail: 0xa8cfe6, bit: "snow", bitTone: 0xf2faff, come: "frost", end: "pounce" },
    japan: { edge: 0xfff4f6, tail: 0xe8507a, bit: "petal", bitTone: 0xffb4ca, come: "petal", end: "iai", far: "volley" },
    kami: { edge: 0xf0faff, tail: 0x5fb8ff, bit: "petal", bitTone: 0xffd0ec, come: "fox", end: "pounce", far: "grand" },
    yokai: { edge: 0xffe0e4, tail: 0xc8203a, bit: "petal", bitTone: 0xc8283c, come: "smoke", end: "pounce", far: "grand" },
    beast: { edge: 0xfff0dc, tail: 0xb06a3a, bit: "scale", bitTone: 0x8a5232, come: "sand", end: "pounce" },
    monster: { edge: 0xffe8c8, tail: 0xc8481a, bit: "scale", bitTone: 0x8a3a20, come: "flame", end: "groundbreak" },
    ogre: { edge: 0xfff0d4, tail: 0xa8824a, bit: "splinter", bitTone: 0x8a6a40, come: "stone", end: "swat" },
    spirit: { edge: 0xffffff, tail: 0xffb050, bit: "star", bitTone: 0xffd88a, come: "flame", end: "tempest" },
    wagon: { edge: 0xfff0d4, tail: 0xb08a5a, come: "gear" }, engine: { edge: 0xfff0d4, tail: 0xb08a5a, come: "gear" },
  };

  const FAMILIES = {
    lieutenant: { end: "smite", stand: { armL: 0.1, lean: -0.05, nod: -0.05 }, pace: 0.8 }, spearman: { stand: { crouch: 0.03, lean: 0.06, legL: -0.12 } }, bowman: { end: "flurry", stand: { twist: 0.14, lean: -0.02 } },
    mage: { edge: 0xe8e0ff, tail: 0x7a8aff, bit: "rune", bitTone: 0x9fb4ff, come: "light", end: "smite", far: "grand", stand: { nod: 0.12, armL: -0.12 }, pace: 0.7 },
    heavy: { tail: 0xc8ccd8, end: "judgement", stand: { lean: 0.05, outR: -0.12, outL: 0.12 }, pace: 0.6 }, cavalry: { end: "trample" }, horseman: { end: "ride", tail: 0xffe08a }, thief: { edge: 0xe8f0ff, tail: 0x50607a, come: "smoke", end: "assassinate", stand: { crouch: 0.08, lean: 0.14, legL: -0.2, shinL: 0.35, shinR: 0.3 }, pace: 1.3 },
    fencer: { edge: 0xffffff, tail: 0xffd24a, come: "banner", end: "flurry", stand: { twist: 0.3, armL: 0.45, outL: 0.35, legL: -0.2, crouch: 0.03 }, pace: 1.35 },
    merman: { end: "impale" }, mermaid: { edge: 0xe8fbff, tail: 0x6ad8ea, bit: "drop", bitTone: 0xbff2fa, far: "grand", end: "smite", stand: { armL: -0.25, outL: 0.2, nod: -0.05 }, pace: 0.8 },
    ruler: { end: "tempest", tail: 0xe03a1a, stand: { lean: -0.06, outR: -0.2, outL: 0.25, nod: -0.1 } }, grunt: { stand: { lean: 0.1, crouch: 0.04, outR: -0.15, outL: 0.2 }, pace: 1.1 }, wolfrider: { end: "pounce", tail: 0x9a8a7a }, orcarcher: { stand: { lean: 0.08, twist: 0.1 }, tail: 0xff7a2a }, assassin: { tail: 0x8fd04a, edge: 0xe8ffd0, come: "smoke", end: "assassinate", stand: { crouch: 0.1, lean: 0.18, legL: -0.25, shinL: 0.45, shinR: 0.4 }, pace: 1.4 },
    goblin: { stand: { crouch: 0.08, lean: 0.14, nod: -0.1, shinL: 0.3, shinR: 0.3 }, pace: 1.7 },
    elfcaptain: { end: "smite", tail: 0xffd86a }, elffighter: { end: "tempest" }, elfarcher: { far: "volley", end: "flurry", stand: { twist: 0.18 } }, elfshaman: { edge: 0xf0ffd8, tail: 0x9be85a, far: "grand", end: "smite", stand: { armL: -0.2, nod: 0.05 }, pace: 0.7 }, elfscout: { end: "trample" },
    wose: { pace: 0.35, stand: { outR: -0.2, outL: 0.2 } },
    necromancer: { edge: 0xe0ffd0, tail: 0x6adf3a, bit: "skull", bitTone: 0x9aff6a, far: "grand", end: "smite", stand: { lean: 0.06, nod: 0.1, armL: -0.3, outL: 0.25 }, pace: 0.6 }, adept: { edge: 0xe0ffd0, tail: 0x6adf3a, bit: "skull", bitTone: 0x8fe85a, come: "bone", far: "grand", end: "smite", stand: { lean: 0.12, nod: 0.2 }, pace: 0.8 },
    skeleton: { end: "tempest", stand: { lean: 0.08, nod: -0.06, outR: -0.1 }, pace: 1.2 }, skelarcher: { end: "flurry" }, ghoul: { tail: 0x9ac04a, end: "pounce", stand: { lean: 0.28, nod: -0.2, armR: -0.5, armL: -0.45, crouch: 0.07, shinL: 0.4, shinR: 0.4 }, pace: 1.1 }, ghost: { edge: 0xe8f0ff, tail: 0x7a9aff, bit: "star", bitTone: 0xbcd0ff, far: "grand", end: "pounce", pace: 0.5 }, bat: {}, corpse: { stand: { lean: 0.16, nod: 0.3, armR: -0.8, armL: -0.7, twist: 0.1 }, pace: 0.5, end: "pounce", bit: "drop", bitTone: 0x4a5a2a }, boneknight: { end: "trample", tail: 0x9a5cff },
    dwarflord: { end: "smite", stand: { lean: -0.05 } }, dwarffighter: { stand: { crouch: 0.03, outR: -0.1, outL: 0.1 } }, thunderer: { tail: 0xffb04a, bit: "cross", bitTone: 0xffd080, stand: { lean: 0.05 } }, guardsman: { end: "bash", stand: { crouch: 0.05, armL: -0.25, twist: -0.1 }, pace: 0.7 }, ulfserker: { tail: 0xff3a2a, end: "tempest", stand: { lean: 0.2, crouch: 0.08, outR: -0.35, outL: 0.35, shinL: 0.3, shinR: 0.3 }, pace: 2.1 }, dwarfscout: { end: "flurry", tail: 0x8ab05a, bit: "leaf", bitTone: 0xa8b85a, come: "smoke", stand: { lean: 0.1, twist: 0.12 }, pace: 1.3 },
    drakeflare: { end: "smite", bit: "sun", bitTone: 0xffc24a }, drakeburner: { end: "pounce" }, drakefighter: { end: "tempest" }, drakeclasher: { end: "bash", tail: 0xe0b06a, stand: { armL: -0.2, crouch: 0.04 } }, drakeglider: { end: "pounce", tail: 0x6ab0ff, bit: "scale", bitTone: 0x5a8ac8, come: "wing" },
    saurian: { stand: { crouch: 0.07, lean: 0.14, shinL: 0.3, shinR: 0.3 }, pace: 1.6 }, augur: { tail: 0x6ad8c8, far: "grand", end: "smite", bit: "rune", bitTone: 0x8ff0dc, pace: 0.9 },
    nagaqueen: { end: "impale", far: "grand", pace: 0.7 }, nagawarrior: { end: "tempest" }, nagahunter: { end: "tailspin", tail: 0x9ad04a }, nagawitch: { far: "grand", end: "smite", tail: 0x6fd8ff },
    crab: { end: "pounce", tail: 0xe06a4a, pace: 1.4 }, scorpion: { end: "pounce", tail: 0x9ad04a, pace: 1.3 }, spider: { end: "pounce", tail: 0x9ad04a, come: "smoke", pace: 1.5 },
    desertlord: { end: "tempest", bit: "sun", bitTone: 0xffd070 }, dunesword: { end: "tempest", stand: { outR: -0.25, outL: 0.25, crouch: 0.04 }, pace: 1.2 }, dunespear: { end: "impale" }, dunearcher: { far: "skyshot", end: "assassinate" }, firedancer: { edge: 0xffe8b0, tail: 0xff7a1a, bit: "cross", bitTone: 0xffa040, come: "flame", end: "tempest", far: "grand", stand: { outR: -0.3, outL: 0.3, hipX: 0.03 }, pace: 1.5 }, camelrider: { end: "trample" }, herbalist: { edge: 0xf4ffd8, tail: 0x9ad06a, bit: "leaf", bitTone: 0xa8d870, end: "smite", far: "hurl", stand: { nod: 0.1, armL: -0.15 }, pace: 0.8 },
    frostjarl: { end: "judgement", far: "hurl", stand: { lean: -0.05, outR: -0.12 } }, klansman: { end: "judgement", far: "hurl" }, snowhunter: { far: "skyshot", end: "assassinate", stand: { crouch: 0.04, twist: 0.12 } }, icewitch: { far: "grand", end: "smite", tail: 0xa8dcff, pace: 0.7 }, bearrider: { end: "pounce" }, yeti: { stand: { lean: 0.2, outR: -0.15, outL: 0.15 }, pace: 0.7 }, snowwolf: { end: "pounce", pace: 1.4 }, mammoth: { end: "trample", come: "frost", pace: 0.5 },
    daimyo: { end: "iai", bit: "petal", stand: { lean: -0.04, armR: 0.05 }, pace: 0.7 }, samurai: { end: "iai", stand: { crouch: 0.05, legL: -0.22, legR: 0.14, lean: 0.06 }, pace: 0.6 }, yumi: { far: "volley", end: "iai", stand: { twist: 0.16 }, pace: 0.7 }, yaririder: { end: "ride" }, ninja: { edge: 0xe0e6ff, tail: 0x3a3f5a, bit: "star", bitTone: 0x9aa6c8, come: "smoke", end: "assassinate", far: "volley", stand: { crouch: 0.13, lean: 0.24, legL: -0.35, shinL: 0.6, legR: 0.1, shinR: 0.5, armR: 0.2 }, pace: 1.5 }, kitsune: { end: "pounce", far: "grand", pace: 1.2 }, jorogumo: { end: "pounce", far: "grand", pace: 0.9 }, oni: { edge: 0xffe0d0, tail: 0xff3a1a, bit: "petal", bitTone: 0xd83a2a, come: "war", end: "groundbreak", stand: { lean: 0.1, crouch: 0.05, outR: -0.25, outL: 0.3, nod: -0.1 }, pace: 0.9 },
    elderdragon: { end: "pounce", pace: 0.45 }, lavagolem: { end: "groundbreak", bit: "splinter", bitTone: 0x3a2a24, pace: 0.4 }, basilisk: { end: "pounce", come: "leaf", tail: 0xa8c84a, pace: 0.8 }, ogre: { stand: { lean: 0.14, outR: -0.2, outL: 0.25 }, pace: 0.7 }, bonedragon: { edge: 0xe8fff0, tail: 0x5fe0b0, bit: "bone", bitTone: 0xd8ceb0, come: "bone", end: "pounce", pace: 0.5 }, seaserpent: { edge: 0xe8fbff, tail: 0x3fa8c8, bit: "drop", bitTone: 0xaeeaf6, come: "water", end: "pounce", pace: 0.7 }, firespirit: { end: "tempest", far: "grand", pace: 1.6 },
  };

  /** Tek tek birimler: ailesinden ayrıldığı yer. */
  const UNITS = {
    general: { tail: 0xffd86a, bit: "star", bitTone: 0xffe08a, end: "smite" }, swordsman: { end: "bash" }, pikeman: { end: "impale" }, javelineer: { far: "volley", end: "impale" }, master_at_arms: { end: "tempest", tail: 0xffe08a }, halberdier: { end: "tempest", tail: 0xc8d8ff },
    longbowman: { far: "skyshot" }, masterbowman: { far: "skyshot", tail: 0xffe08a, bit: "feather", bitTone: 0xf4f0e0 }, huntsman: { bit: "leaf", bitTone: 0x9aa84a, end: "assassinate" }, ranger: { bit: "leaf", bitTone: 0x7f9a3a, end: "assassinate", far: "volley" },
    mage: { tail: 0xff9a4a, bit: "cross", bitTone: 0xffb060 }, whitemage: { tail: 0xffe9a0, bit: "star", bitTone: 0xfff2c0, edge: 0xffffff }, lightmage: { tail: 0xffe08a, bit: "sun", bitTone: 0xfff0b0, edge: 0xffffff }, redmage: { tail: 0xff5a1a, bit: "cross", bitTone: 0xff8a3a, come: "flame" }, archmage: { tail: 0xff3a1a, bit: "rune", bitTone: 0xffa04a, come: "flame" }, silvermage: { tail: 0xa8c8ff, bit: "moon", bitTone: 0xdfe8ff, edge: 0xf4f8ff },
    shocktrooper: { end: "groundbreak" }, ironmauler: { end: "groundbreak", tail: 0xff9a4a }, dragoon: { end: "trample" }, cavalier: { end: "trample", tail: 0xffe08a }, knight: { tail: 0xfff0b0 }, grandknight: { tail: 0xffd24a, bit: "star", bitTone: 0xffe8a0 }, paladin: { edge: 0xffffff, tail: 0xffe9a0, bit: "sun", bitTone: 0xfff0b8, come: "light", end: "trample", sky: true },
    duelist: { end: "iai" }, virtuoso: { end: "iai", bit: "star", bitTone: 0xffe08a }, rogue: { bit: "star", bitTone: 0x8a98b8 }, shadowblade: { tail: 0x6a3ad0, bit: "moon", bitTone: 0xa88cff },
    mermanwarrior: { end: "tempest" }, sovereign: { bit: "skull", bitTone: 0xff8a5a }, warrior: { end: "tempest" }, orcwarlord: { end: "judgement", tail: 0xff2a1a, bit: "skull", bitTone: 0xff7a4a }, bigtroll: { end: "swat" }, trollwarrior: { end: "groundbreak", tail: 0xc8a04a }, trollhurler: { far: "hurl", end: "swat" }, pillager: { tail: 0xff7a1a, bit: "cross", bitTone: 0xffa040 }, direrider: { tail: 0xa01a2a }, slayer: { bit: "star", bitTone: 0xa8e05a }, nightblade: { tail: 0x5a2aa0, bit: "moon", bitTone: 0x9a7aff }, orcslurbow: { far: "skyshot" },
    impaler: { end: "impale" }, rouser: { end: "flurry", bit: "skull", bitTone: 0xffb05a },
    elfmarshal: { bit: "sun", bitTone: 0xffe08a }, elfhero: { end: "bash" }, elfchampion: { end: "iai", tail: 0xd8ffb0, bit: "star", bitTone: 0xe8ffc8 }, elfranger: { end: "assassinate" }, elfmarksman: { far: "skyshot" }, elfsharpshooter: { far: "skyshot", tail: 0xe8ffd0, bit: "feather", bitTone: 0xf4fff0 }, elfshyde: { bit: "petal", bitTone: 0xf0ffd8, tail: 0xf4ffb0 }, elfsorceress: { tail: 0xb49cff, bit: "star", bitTone: 0xdccfff }, elfenchantress: { tail: 0xa06bff, bit: "star", bitTone: 0xe8d8ff }, elfrider: { end: "ride" }, elfoutrider: { end: "ride", tail: 0xd8ffb0 }, elderwose: { bitTone: 0xc8a03a }, ancientwose: { bitTone: 0xd86a2a, tail: 0xc8702a },
    lich: { tail: 0x4affc0, bitTone: 0x7affd8 }, revenant: { end: "bash" }, draug: { end: "judgement", tail: 0x6a5cff, bit: "skull", bitTone: 0xb0a8ff }, deathblade: { end: "tempest", tail: 0xff4a6a }, banebow: { far: "skyshot", tail: 0x8a5cff }, necrophage: { end: "pounce" }, ghast: { end: "pounce", tail: 0xb04a5a }, spectre: { tail: 0x9fc8ff }, shadow: { tail: 0x8a3dff, bit: "moon", bitTone: 0xa880ff, end: "assassinate" }, nightgaunt: { tail: 0x6a1fd0, bit: "moon", bitTone: 0xc8a0ff, end: "assassinate" }, dreadbat: { tail: 0xff2a3a, bitTone: 0x5a0f1a }, darksorcerer: { tail: 0x9a5cff }, soulless: { end: "judgement" }, deathknight: { tail: 0x6affd0, bit: "skull", bitTone: 0xa8ffe0 },
    dwarfking: { bit: "sun", bitTone: 0xffd060 }, steelclad: { end: "bash", tail: 0xd8dce6 }, runemaster: { tail: 0x5ad0ff, bitTone: 0x8ae4ff, end: "smite", sky: true }, thunderguard: { end: "assassinate" }, dragonguard: { tail: 0xff6a1a }, sentinel: { tail: 0xffd86a }, berserker: { tail: 0xff1a1a, bit: "drop", bitTone: 0xa01410 }, gryphonlord: { tail: 0xffd24a, bitTone: 0xffe8a0 }, explorer: { end: "assassinate" },
    flameheart: { tail: 0xff3a1a }, firedrake: { breath: [0xffe08a, 0xff4a0a] }, inferno: { tail: 0xff2a0a, breath: [0xfff0b0, 0xff2a0a], bitTone: 0x2a1410 }, drakewarrior: { tail: 0x8ad05a, bitTone: 0x5a9a4a }, drakefighter: { tail: 0x8ad05a, bitTone: 0x5a9a4a }, drakeblade: { tail: 0xb8ff6a, bitTone: 0x4a8a3a, end: "iai" }, skydrake: { breath: [0xd8f0ff, 0x4a9aff] }, hurricane: { breath: [0xe8f8ff, 0x3a8aff], tail: 0x9ad0ff }, drakeglider: { breath: [0xd8f0ff, 0x5aa8ff] }, arbiter: { end: "tempest" }, warden: { end: "judgement", tail: 0xfff0c8 }, drakeenforcer: { end: "groundbreak" },
    sauriansoldier: { bitTone: 0xc86a3a }, saurianflanker: { bitTone: 0x3a5a52, end: "assassinate" }, soothsayer: { tail: 0xb8f0c0 }, oracle: { tail: 0x9a5cff, bitTone: 0xb890ff }, nagaempress: { tail: 0xa05ad8, bitTone: 0x9a7ac8 }, nagablademaster: { bitTone: 0xc85a4a }, nagamyrmidon: { end: "iai", bitTone: 0x5a6a78 }, nagastalker: { tail: 0x3a5a4a, end: "assassinate" }, nagaoracle: { tail: 0xd0f0ff }, enchantress: { tail: 0x5ad0c0 }, siren: { tail: 0xff9ad0, bit: "star", bitTone: 0xffd0ec }, emperorscorpion: { tail: 0xd03a3a }, kingcrab: { tail: 0xff5a3a },
    sultan: { bitTone: 0xffe08a }, bladedancer: { bitTone: 0xf0a870 }, sandstorm: { tail: 0x8a7a5a, end: "tempest" }, sunguard: { bit: "sun", bitTone: 0xffe08a }, duneraider: { far: "hurl", end: "pounce" }, sandreaver: { far: "hurl", end: "assassinate" }, flamecaller: { tail: 0xff4a0a, bit: "sun", bitTone: 0xffb050 }, physician: { tail: 0xd0f0a0, bit: "star", bitTone: 0xe8ffc8 },
    frostking: { end: "groundbreak", tail: 0x9ae0ff }, huskarl: { end: "tempest" }, winterlord: { end: "tempest", tail: 0xb8ecff }, stormeye: { tail: 0x8ad8ff }, wintermother: { tail: 0xe0f4ff }, bearknight: { end: "swat" }, bearlord: { end: "tempest" }, whitefang: { tail: 0xc8f0ff }, mountainyeti: { end: "swat", tail: 0xb8ecff },
    shogun: { end: "judgement", tail: 0xffb03a, bitTone: 0xffd0a0 }, samurai: {}, hatamoto: { end: "judgement" }, kensei: { end: "iai", tail: 0xff2a4a, bitTone: 0xff6a8a }, windarcher: { far: "skyshot", tail: 0xa8e8ff, bit: "feather", bitTone: 0xf0faff }, redrider: { tail: 0xff3a3a, bitTone: 0xff7a7a }, shadowninja: { tail: 0x6a1fd0, bit: "moon", bitTone: 0xa880ff }, shinobi: { tail: 0x4a5a9a }, kitsune9: { tail: 0xc08bff, bitTone: 0xf0d0ff }, silkqueen: { tail: 0xf0e0ff, bitTone: 0xffe0e8 }, oniboss: { tail: 0xff1a0a, bit: "skull", bitTone: 0xff6a4a },
  };

  // ---------------------------------------------------------------- hep süren haller

  const A = (every, at, radius, life, size, tone, gain, lift, more = {}) => ({ count: 1, every, at, radius, life, size, tone, gain, lift, ...more });
  const AURAS = {
    ghost: A(0.13, 0.25, 0.3, 1.1, [0.3, 0.6], 0x5f7ad0, 0.22, 0.3, { smoke: true }), lavagolem: A(0.09, 0.9, 0.55, 1.2, [0.06, 0.01], 0xff8a2a, 1.8, 0.8), elderdragon: A(0.16, 1.55, 0.35, 1.3, [0.16, 0.5], 0x2c211c, 0.35, 0.6, { smoke: true }),
    firedancer: A(0.12, 0.85, 0.35, 0.7, [0.07, 0.01], 0xff8a2a, 1.5, 1.4), necromancer: A(0.16, 0.95, 0.35, 1.0, [0.07, 0.01], 0x7dff4a, 1.2, 0.7), adept: A(0.22, 0.9, 0.3, 0.9, [0.06, 0.01], 0x7dff4a, 1.1, 0.7), mage: A(0.24, 1.25, 0.12, 0.8, [0.07, 0.01], 0xffb347, 1.2, 0.5),
    elfshaman: A(0.4, 0.7, 0.45, 1.6, [0.1, 0.07], 0x9be85a, 0.9, -0.1, { shape: "leaf" }), whitemage: A(0.24, 1.25, 0.12, 0.9, [0.08, 0.01], 0xfff0b8, 1.3, 0.5), lightmage: A(0.14, 1.3, 0.22, 1.0, [0.09, 0.01], 0xfff0b8, 1.4, 0.5), silvermage: A(0.2, 1.2, 0.25, 0.9, [0.1, 0.02], 0xc8dcff, 1.3, 0.3, { shape: "star", shine: 1 }),
    basilisk: A(0.2, 0.8, 0.3, 1.1, [0.1, 0.3], 0xa8c84a, 0.5, 0.3, { smoke: true }), nagawitch: A(0.2, 0.9, 0.3, 0.9, [0.07, 0.01], 0x6fd8ff, 1.1, 0.4), kitsune: A(0.26, 0.75, 0.4, 1.1, [0.08, 0.01], 0x6fc4ff, 1.2, 0.5), kitsune9: A(0.12, 1.0, 0.6, 1.2, [0.1, 0.01], 0xc08bff, 1.4, 0.5),
    shadowninja: A(0.16, 0.4, 0.35, 1.2, [0.3, 0.7], 0x141018, 0.45, 0.4, { smoke: true }), silkqueen: A(0.24, 0.9, 0.5, 1.1, [0.05, 0.01], 0xe8f2fa, 0.9, -0.15), icewitch: A(0.34, 0.95, 0.4, 1.5, [0.1, 0.07], 0xdff3ff, 1.1, -0.15, { shape: "snow", shine: 0.5 }), frostking: A(0.24, 1.1, 0.45, 1.5, [0.11, 0.08], 0xe8f7ff, 1.2, -0.2, { shape: "snow", shine: 0.5 }),
    mountainyeti: A(0.16, 1.2, 0.45, 1.4, [0.2, 0.6], 0xe8f4fc, 0.3, -0.15, { smoke: true }), paladin: A(0.2, 1.3, 0.35, 1.0, [0.1, 0.01], 0xffe9a0, 1.4, 0.5), siren: A(0.24, 0.9, 0.35, 1.0, [0.08, 0.02], 0xffb0dc, 1.2, 0.4), mermaid: A(0.34, 0.8, 0.35, 0.9, [0.07, 0.04], 0xaeeaf6, 1.0, 0.25, { shape: "drop", shine: 0.4 }),
    deathknight: A(0.12, 0.8, 0.45, 0.9, [0.14, 0.02], 0x4affc0, 1.1, 1.0), boneknight: A(0.3, 0.7, 0.4, 0.9, [0.08, 0.01], 0x8a5cff, 1.1, 0.7), bonedragon: A(0.1, 1.4, 0.5, 1.1, [0.2, 0.03], 0x4affb8, 1.1, 0.8), firespirit: A(0.04, 0.7, 0.3, 0.7, [0.34, 0.04], 0xff7a1a, 1.2, 1.7), oniboss: A(0.14, 1.3, 0.35, 0.9, [0.12, 0.02], 0xff3a1a, 1.2, 0.9), oni: A(0.3, 1.2, 0.3, 0.8, [0.08, 0.01], 0xff5a2a, 1.0, 0.8),
    seaserpent: A(0.14, 0.3, 0.5, 0.8, [0.1, 0.05], 0xbfeaf6, 1.0, -2, { shape: "drop", shine: 0.3 }), runemaster: A(0.3, 1.0, 0.35, 1.1, [0.13, 0.03], 0x6ad8ff, 1.2, 0.5, { shape: "rune", shine: 1 }), sovereign: A(0.3, 1.0, 0.3, 0.9, [0.07, 0.01], 0xff5a2a, 1.1, 0.8), inferno: A(0.1, 1.0, 0.4, 0.9, [0.12, 0.02], 0xff5a1a, 1.2, 1.0), ancientwose: A(0.3, 1.5, 0.6, 2.0, [0.13, 0.1], 0xd8702a, 1, -0.5, { shape: "leaf" }), wose: A(0.7, 1.4, 0.5, 2.0, [0.12, 0.09], 0x7fb83a, 1, -0.5, { shape: "leaf" }),
    elfshyde: A(0.2, 1.1, 0.5, 1.6, [0.1, 0.06], 0xf0ffd8, 1, -0.1, { shape: "petal", shine: 0.5 }), elfenchantress: A(0.2, 1.1, 0.45, 1.2, [0.11, 0.02], 0xc8a8ff, 1.2, 0.3, { shape: "star", shine: 1 }), kensei: A(0.5, 1.1, 0.5, 2.0, [0.1, 0.08], 0xffa0b8, 1, -0.4, { shape: "petal" }), shogun: A(0.5, 1.2, 0.5, 2.0, [0.1, 0.08], 0xffc0a0, 1, -0.4, { shape: "petal" }), berserker: A(0.2, 0.9, 0.3, 0.7, [0.3, 0.6], 0x8a1410, 0.2, 0.6, { smoke: true }),
    nightgaunt: A(0.14, 0.6, 0.4, 1.0, [0.3, 0.7], 0x2a1048, 0.5, 0.5, { smoke: true }), draug: A(0.22, 1.0, 0.3, 0.9, [0.1, 0.01], 0x8a7aff, 1.2, 0.8), hurricane: A(0.2, 1.0, 0.5, 0.8, [0.1, 0.01], 0x9ad8ff, 1.3, 0.1), mammoth: A(0.4, 1.0, 0.7, 1.5, [0.12, 0.08], 0xf0f9ff, 1, -0.5, { shape: "snow", shine: 0.4 }), general: A(0.5, 1.2, 0.35, 1.0, [0.1, 0.01], 0xffe08a, 1.2, 0.4),
  };

  // ---------------------------------------------------------------- birleştirme

  const memory = new Map();
  /** Addan türeyen küçük sapmalar: aynı ailedeki iki birim bile aynı kıpırdamaz. */
  function quirk(name, slot) {
    let h = 2166136261 ^ slot * 977;
    for (let i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 16777619);
    h ^= h >>> 13;
    return ((Math.imul(h, 1274126177) ^ (h >>> 16)) >>> 0) / 4294967295 * 2 - 1;
  }
  function of(typeId) {
    if (memory.has(typeId)) return memory.get(typeId);
    const type = window.Engine.TYPES[typeId];
    const mine = UNITS[typeId] || UNITS[type?.model] || {};
    const family = FAMILIES[type?.family] || {};
    const soul = { ...RACES.human, ...(RACES[type?.race] || {}), ...family, ...mine };
    const stand = { ...(family.stand || {}), ...(mine.stand || {}) };
    for (const [slot, name, size] of [[1, "twist", 0.07], [2, "nod", 0.06], [3, "armR", 0.09], [4, "armL", 0.1], [5, "outL", 0.06], [6, "lean", 0.03]]) stand[name] = (stand[name] || 0) + quirk(typeId, slot) * size;
    soul.stand = stand;
    soul.pace = (soul.pace || 1) * (1 + quirk(typeId, 7) * 0.12);
    soul.reach = 1 + quirk(typeId, 8) * 0.14;
    soul.tempo = 1 + quirk(typeId, 9) * 0.09;
    soul.order = Math.floor((quirk(typeId, 10) + 1) * 8);
    soul.aura = AURAS[typeId] || AURAS[type?.model] || AURAS[type?.family] || null;
    memory.set(typeId, soul);
    return soul;
  }
  const LOUD = ["armR", "armL", "foreR", "foreL", "outR", "outL", "twist", "lean", "hop", "nod"];
  const shaped = new Map();
  /** Ortak hareketin birime özel hâli: genliği ve süresi farklıdır. */
  function own(motion, typeId) {
    const key = `${typeId}|${motion.id ??= ++serial}`;
    if (shaped.has(key)) return shaped.get(key);
    const soul = of(typeId);
    const keys = motion.keys.map(([at, pose]) => [at, Object.fromEntries(Object.entries(pose).map(([name, value]) => [name, LOUD.includes(name) ? value * soul.reach : value]))]);
    const made = { ...motion, keys };
    if (made.ms) made.ms *= soul.tempo;
    if (made.wait) made.wait *= soul.tempo;
    shaped.set(key, made);
    return made;
  }
  let serial = 0;
  /** Bitirici vuruş: öldürücü son darbede birimin kendi sahnesi. */
  function finisher(typeId, weapon, style) {
    const soul = of(typeId);
    if (weapon.range === "ranged") {
      if (["gun", "breath", "gaze", "scream", "net"].includes(style)) return null;
      const name = ["fireball", "holy", "frost", "shadow", "vine", "foxfire", "web", "star", "water"].includes(weapon.anim) ? "grand" : ["boulder", "axethrow", "javelin", "flick"].includes(style) ? (style === "flick" ? "volley" : "hurl") : soul.far || "volley";
      return RANGED[name] && own(RANGED[name], typeId);
    }
    if (["bite", "claw", "pincer", "sting", "ram"].includes(style) && !["pounce", "swat", "tailspin"].includes(soul.end)) return own(MELEE.pounce, typeId);
    return MELEE[soul.end] ? own(MELEE[soul.end], typeId) : null;
  }

  window.Soul = { of, own, finisher, AURAS, MELEE, RANGED };
})();
