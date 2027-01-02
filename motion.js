// Hareketler: her silahın kendi vuruşları, ölüm sahneleri, zafer duruşları ve boştayken kıpırtılar.
// Bir hareket anahtar pozlardan oluşur: [[an, { alan: açı }], ...]. Alanların anlamı view.js'teki animateUnit'tedir.
//   armR/L öne-arkaya, outR/L yana, swingR/L yatay savurma; spin/pitch/roll bütün gövde; hop yükseklik; push geriye itilme.
(function () {
  "use strict";

  const ease = (a, b, k) => a + (b - a) * (k * k * (3 - 2 * k));
  /** Hareketin k anındaki (0..1) pozu. */
  function at(keys, k) {
    let index = 0;
    while (index < keys.length - 2 && k > keys[index + 1][0]) index += 1;
    const [t0, a] = keys[index];
    const [t1, b] = keys[index + 1];
    const share = Math.min(1, Math.max(0, (k - t0) / (t1 - t0)));
    const pose = {};
    for (const name of new Set([...Object.keys(a), ...Object.keys(b)])) pose[name] = ease(a[name] || 0, b[name] || 0, share);
    return pose;
  }

  // ---------------------------------------------------------------- yakın dövüş
  // hit: vuruşun değdiği an. ms: süre. arcs: havada kalan parıltı [an, eğim, büyüklük, yükseklik, ters mi].

  const STANCE = { legL: -0.45, shinL: 0.35, legR: 0.25, crouch: 0.05 };
  const move = (ms, hit, keys, arcs = [], more = {}) => ({ ms, hit, keys: [[0, {}], ...keys, [1, {}]], arcs, ...more });

  const CUT = move(620, 0.49, [
    [0.32, { armR: -2.3, foreR: -0.8, outR: -0.45, handR: 0.1, twist: -0.6, lean: -0.12, legR: 0.18 }],
    [0.5, { armR: -0.35, foreR: 0.35, outR: 0.25, handR: 1.45, twist: 0.7, lean: 0.32, lunge: 1, ...STANCE }],
    [0.7, { armR: 0.15, foreR: 0.4, outR: 0.35, handR: 1.6, twist: 0.7, lean: 0.26, lunge: 0.92, legL: -0.4, shinL: 0.3 }],
  ], [[0.4, 0.75, 0.95, 0.85]]);
  const SIDE = move(620, 0.49, [
    [0.32, { armR: -0.1, outR: -1.35, swingR: -0.8, foreR: -0.5, handR: 2.0, twist: -0.75, lean: 0.02, legR: 0.22 }],
    [0.5, { armR: -0.1, outR: -1.35, swingR: 1.5, handR: 2.5, twist: 0.55, lean: 0.22, lunge: 1, ...STANCE }],
    [0.68, { armR: -0.1, outR: -1.25, swingR: 2.2, handR: 2.4, twist: 0.85, lean: 0.2, lunge: 0.92, legL: -0.4, shinL: 0.3 }],
  ], [[0.4, 0.05, 1.0, 0.78]]);
  const BACKHAND = move(600, 0.48, [
    [0.3, { armR: -0.2, outR: -1.1, swingR: 2.3, foreR: -0.4, handR: 2.2, twist: 0.7, lean: 0.06, legL: 0.15 }],
    [0.49, { armR: -0.15, outR: -1.35, swingR: 0.9, handR: 2.6, twist: -0.25, lean: 0.24, lunge: 1, ...STANCE }],
    [0.66, { armR: -0.1, outR: -1.4, swingR: -0.3, handR: 2.5, twist: -0.65, lean: 0.14, lunge: 0.92, legL: -0.4, shinL: 0.3 }],
  ], [[0.39, 0.12, 1.0, 0.82, true]]);
  const OVERHEAD = move(680, 0.5, [
    [0.36, { armR: -2.9, foreR: -0.5, handR: -0.2, twist: -0.2, lean: -0.22, nod: -0.1, legR: 0.2, hop: 0.03 }],
    [0.51, { armR: -0.75, foreR: 0.35, handR: 1.75, twist: 0.25, lean: 0.45, lunge: 1, crouch: 0.08, legL: -0.55, shinL: 0.5, legR: 0.3 }],
    [0.72, { armR: -0.5, foreR: 0.35, handR: 1.8, twist: 0.25, lean: 0.4, lunge: 0.92, crouch: 0.07, legL: -0.5, shinL: 0.45, legR: 0.25 }],
  ], [[0.42, 1.35, 1.0, 0.95]]);
  const POINT = move(560, 0.48, [
    [0.3, { armR: 0.75, foreR: -0.9, handR: 1.6, twist: -0.5, lean: 0.02, crouch: 0.05 }],
    [0.48, { armR: -1.15, foreR: 0.3, handR: 2.3, twist: 0.6, lean: 0.3, lunge: 1.05, legL: -0.6, shinL: 0.4, legR: 0.4, crouch: 0.07 }],
    [0.64, { armR: -1.0, foreR: 0.25, handR: 2.2, twist: 0.5, lean: 0.24, lunge: 0.95, legL: -0.5, shinL: 0.35, legR: 0.3 }],
  ]);
  const UPPER = move(600, 0.48, [
    [0.3, { armR: 0.55, foreR: -0.2, handR: 2.3, twist: -0.45, lean: 0.28, crouch: 0.12, legL: -0.5, shinL: 0.8, legR: 0.1, shinR: 0.5 }],
    [0.5, { armR: -1.7, foreR: -0.1, handR: 2.4, twist: 0.4, lean: 0.02, lunge: 1, hop: 0.05, legL: -0.3, legR: 0.35 }],
    [0.68, { armR: -2.5, foreR: -0.2, handR: 1.9, twist: 0.55, lean: -0.12, lunge: 0.9, legL: -0.25, legR: 0.25 }],
  ], [[0.4, -1.0, 0.95, 0.75]]);
  const SPINCUT = move(760, 0.56, [
    [0.24, { armR: -0.1, outR: -1.2, swingR: -0.7, handR: 2.2, twist: -0.6, crouch: 0.05, lean: 0.05 }],
    [0.57, { armR: -0.1, outR: -1.4, swingR: 0.9, handR: 2.6, spin: 6.0, twist: 0.2, lean: 0.18, lunge: 1, outL: 0.8, legL: -0.4, shinL: 0.3 }],
    [0.74, { armR: -0.1, outR: -1.3, swingR: 1.8, handR: 2.5, spin: 6.283, twist: 0.7, lean: 0.18, lunge: 0.92, outL: 0.6, legL: -0.4, shinL: 0.3 }],
    [0.999, { spin: 6.283 }],
  ], [[0.36, 0.05, 1.05, 0.7], [0.46, 0.05, 1.1, 0.85]]);

  // İki elle: balta, teber, koca pala.
  const CHOP2 = move(760, 0.53, [
    [0.4, { armR: -2.8, armL: -2.7, outL: -0.35, foreR: -0.6, foreL: -0.6, handR: -0.2, lean: -0.3, nod: -0.15, legR: 0.25, hop: 0.03 }],
    [0.54, { armR: -0.7, armL: -0.95, outL: -0.35, foreR: 0.35, foreL: 0.2, handR: 1.75, lean: 0.55, lunge: 1, crouch: 0.1, legL: -0.6, shinL: 0.6, legR: 0.35 }],
    [0.76, { armR: -0.55, armL: -0.85, outL: -0.35, foreR: 0.35, foreL: 0.2, handR: 1.8, lean: 0.48, lunge: 0.93, crouch: 0.09, legL: -0.5, shinL: 0.5, legR: 0.3 }],
  ], [[0.46, 1.35, 1.2, 1.0]], { heavy: true });
  const CLEAVE = move(740, 0.52, [
    [0.36, { armR: -0.35, outR: -1.25, swingR: -1.0, handR: 2.1, armL: -1.1, outL: -0.9, foreL: -0.4, twist: -0.95, lean: 0.05, crouch: 0.05, legR: 0.3 }],
    [0.53, { armR: -0.2, outR: -1.35, swingR: 1.3, handR: 2.6, armL: -0.9, outL: 0.2, twist: 0.6, lean: 0.26, lunge: 1, crouch: 0.06, ...STANCE }],
    [0.74, { armR: -0.2, outR: -1.25, swingR: 2.3, handR: 2.5, armL: -0.5, outL: 0.6, twist: 1.05, lean: 0.2, lunge: 0.93, legL: -0.4, shinL: 0.3 }],
  ], [[0.43, 0.0, 1.25, 0.72]], { heavy: true });

  // İki silahla.
  const CROSS = move(620, 0.49, [
    [0.32, { armR: -2.0, armL: -2.0, outR: -0.8, outL: 0.8, foreR: -0.6, foreL: -0.6, lean: -0.16, legR: 0.15 }],
    [0.5, { armR: -0.7, armL: -0.7, outR: 0.5, outL: -0.5, foreR: 0.3, foreL: 0.3, handR: 1.6, handL: 1.6, lean: 0.34, lunge: 1, ...STANCE }],
    [0.68, { armR: -0.3, armL: -0.3, outR: 0.7, outL: -0.7, foreR: 0.3, foreL: 0.3, handR: 1.6, handL: 1.6, lean: 0.3, lunge: 0.92, legL: -0.4, shinL: 0.3 }],
  ], [[0.39, 0.8, 0.95, 0.85], [0.42, 0.8, 0.95, 0.85, true]]);
  const TWICE = move(660, 0.46, [
    [0.26, { armR: -2.1, foreR: -0.6, outR: -0.5, twist: -0.55, armL: 0.3, legR: 0.15 }],
    [0.44, { armR: -0.4, foreR: 0.35, outR: 0.3, handR: 1.5, twist: 0.6, lean: 0.28, armL: -2.0, foreL: -0.6, outL: 0.6, lunge: 1, ...STANCE }],
    [0.62, { armL: -0.4, foreL: 0.35, outL: -0.3, handL: 1.5, twist: -0.55, lean: 0.32, armR: 0.2, handR: 1.4, lunge: 1, ...STANCE }],
  ], [[0.35, 0.75, 0.9, 0.85], [0.52, 0.75, 0.9, 0.85, true]]);
  const WHIRL = move(430, 0.5, [
    [0.15, { outR: -1.2, outL: 1.2, handR: 2.4, handL: 2.4, crouch: 0.05, spin: 0.6 }],
    [0.5, { outR: -1.45, outL: 1.45, handR: 2.8, handL: 2.8, crouch: 0.07, lean: 0.12, spin: 4.4, lunge: 1 }],
    [0.8, { outR: -1.45, outL: 1.45, handR: 2.8, handL: 2.8, crouch: 0.05, lean: 0.08, spin: 6.283, lunge: 0.9 }],
    [0.999, { spin: 6.283 }],
  ], [[0.2, 0.0, 1.0, 0.7], [0.42, 0.0, 1.05, 0.8]]);

  // Asa.
  const POLE = move(640, 0.5, [
    [0.34, { armR: -0.9, outR: -0.9, foreR: -0.3, armL: -1.2, outL: -0.5, twist: -0.75, lean: -0.04, legR: 0.2 }],
    [0.51, { armR: -1.0, outR: 0.2, foreR: 0.4, handR: 0.9, armL: -1.0, outL: -0.2, twist: 0.7, lean: 0.24, lunge: 1, ...STANCE }],
    [0.7, { armR: -0.7, outR: 0.4, foreR: 0.4, handR: 0.8, armL: -0.7, outL: 0.1, twist: 0.75, lean: 0.18, lunge: 0.92, legL: -0.4, shinL: 0.3 }],
  ], [[0.42, 0.25, 0.9, 0.85]]);
  // Hançer.
  const JAB = move(520, 0.47, [
    [0.28, { armR: 0.5, armL: 0.35, foreR: -0.8, foreL: -0.6, handR: 1.2, lean: 0.16, crouch: 0.12, legL: -0.3, shinL: 0.7, legR: 0.1, shinR: 0.5 }],
    [0.46, { armR: -1.1, armL: -0.3, foreR: 0.3, handR: 2.2, lean: 0.42, lunge: 1.12, twist: 0.4, legL: -0.6, shinL: 0.5, legR: 0.4, crouch: 0.08 }],
    [0.62, { armR: -0.7, armL: -0.9, foreL: 0.4, handR: 2.0, lean: 0.36, lunge: 1, twist: -0.2, legL: -0.5, shinL: 0.4 }],
  ]);
  const SLIT = move(540, 0.47, [
    [0.26, { armR: -0.4, outR: -0.9, swingR: 2.2, foreR: -0.6, handR: 2.0, twist: 0.6, crouch: 0.1, lean: 0.14 }],
    [0.46, { armR: -0.3, outR: -1.3, swingR: 0.9, handR: 2.4, twist: -0.2, lean: 0.36, lunge: 1.12, legL: -0.6, shinL: 0.5, legR: 0.35, crouch: 0.07 }],
    [0.62, { armR: -0.2, outR: -1.3, swingR: -0.2, handR: 2.4, twist: -0.6, lean: 0.28, lunge: 1, legL: -0.45, shinL: 0.4 }],
  ], [[0.38, 0.1, 0.75, 0.85, true]]);

  // Mızrak: orta, yüksek, alçaktan savurma.
  const THRUST = move(620, 0.49, [
    [0.32, { armR: 0.85, foreR: -0.6, handR: 1.15, twist: -0.4, lean: 0.04, lunge: -0.12, crouch: 0.05 }],
    [0.5, { armR: -0.85, foreR: 0.65, handR: 1.55, twist: 0.5, lean: 0.3, lunge: 1, legL: -0.55, shinL: 0.4, legR: 0.35, crouch: 0.07 }],
    [0.68, { armR: -0.7, foreR: 0.55, handR: 1.5, twist: 0.42, lean: 0.24, lunge: 0.9, legL: -0.45, shinL: 0.35 }],
  ]);
  const HIGHTHRUST = move(640, 0.5, [
    [0.34, { armR: -2.2, foreR: -1.0, outR: -0.35, handR: 2.0, twist: -0.5, lean: -0.1, lunge: -0.1, legR: 0.15 }],
    [0.51, { armR: -1.75, foreR: 0.1, outR: -0.1, handR: 3.0, twist: 0.45, lean: 0.34, lunge: 1, ...STANCE }],
    [0.68, { armR: -1.6, foreR: 0.05, outR: -0.1, handR: 2.9, twist: 0.4, lean: 0.28, lunge: 0.9, legL: -0.45, shinL: 0.35 }],
  ]);
  const REAP = move(700, 0.52, [
    [0.36, { armR: 0.3, outR: -0.9, swingR: -0.5, handR: 1.9, armL: -0.7, outL: -0.5, twist: -0.8, crouch: 0.12, lean: 0.14, legL: -0.4, shinL: 0.7, legR: 0.1, shinR: 0.5 }],
    [0.53, { armR: -0.1, outR: -0.95, swingR: 1.2, handR: 2.2, armL: -0.6, twist: 0.5, crouch: 0.12, lean: 0.3, lunge: 1, legL: -0.55, shinL: 0.7, legR: 0.3 }],
    [0.72, { armR: -0.2, outR: -0.8, swingR: 1.9, handR: 2.1, twist: 0.85, crouch: 0.08, lean: 0.24, lunge: 0.92, legL: -0.45, shinL: 0.5 }],
  ], [[0.43, -0.25, 1.15, 0.45]]);
  // Süvari: geriden hız alır, kargıyla biçer geçer.
  const CHARGE = move(860, 0.6, [
    [0.3, { lunge: -0.75, rear: -0.2, armR: 0.35, foreR: -0.3, handR: 0.15, lean: 0.05 }],
    [0.6, { lunge: 1.1, rear: 0.05, armR: -0.25, foreR: 0.2, handR: 0.02, lean: 0.38, gallop: 1 }],
    [0.76, { lunge: 1.0, rear: -0.12, armR: -0.1, foreR: 0.1, handR: 0.1, lean: 0.2 }],
  ], [], { heavy: true, hooves: true });
  const SABRE = move(660, 0.5, [
    [0.32, { armR: -2.3, foreR: -0.5, outR: -0.5, handR: 0.4, twist: -0.45, lean: -0.06, rear: -0.16 }],
    [0.51, { armR: -0.4, foreR: 0.3, outR: -0.35, handR: 1.9, twist: 0.5, lean: 0.32, lunge: 1, rear: 0.06, gallop: 0.6 }],
    [0.7, { armR: 0.3, foreR: 0.3, outR: -0.3, handR: 1.8, twist: 0.55, lean: 0.24, lunge: 0.92 }],
  ], [[0.41, 0.85, 1.05, 1.15]], { hooves: true });
  const SABRESIDE = move(660, 0.5, [
    [0.32, { armR: -0.4, outR: -1.35, swingR: -0.8, handR: 2.2, twist: -0.6, rear: -0.1 }],
    [0.51, { armR: 0.1, outR: -1.3, swingR: 1.2, handR: 2.6, twist: 0.5, lean: 0.24, lunge: 1, rear: 0.05, gallop: 0.6 }],
    [0.7, { armR: 0.1, outR: -1.2, swingR: 2.0, handR: 2.5, twist: 0.7, lean: 0.18, lunge: 0.92 }],
  ], [[0.41, 0.15, 1.1, 1.05]], { hooves: true });

  // Çıplak el, iri yumruk.
  const HOOKR = move(600, 0.49, [
    [0.32, { armR: 0.5, outR: -0.6, foreR: -1.1, twist: -0.75, lean: 0.02, legR: 0.2, whip: 0.4 }],
    [0.5, { armR: -1.25, outR: -0.35, foreR: -0.35, twist: 0.75, lean: 0.3, lunge: 1, ...STANCE, whip: -0.5 }],
    [0.68, { armR: -1.0, outR: 0.35, foreR: -0.4, twist: 0.8, lean: 0.24, lunge: 0.92, legL: -0.4, shinL: 0.3 }],
  ], [], { heavy: true });
  const HOOKL = move(600, 0.49, [
    [0.32, { armL: 0.5, outL: 0.6, foreL: -1.1, twist: 0.75, lean: 0.02, legL: 0.2 }],
    [0.5, { armL: -1.25, outL: 0.35, foreL: -0.35, twist: -0.75, lean: 0.3, lunge: 1, legR: -0.45, shinR: 0.35, legL: 0.25, crouch: 0.05 }],
    [0.68, { armL: -1.0, outL: -0.35, foreL: -0.4, twist: -0.8, lean: 0.24, lunge: 0.92, legR: -0.4, shinR: 0.3 }],
  ], [], { heavy: true });
  const SMASH = move(780, 0.53, [
    [0.4, { armR: -2.8, armL: -2.8, foreR: -0.3, foreL: -0.3, lean: -0.3, nod: -0.25, whip: 0.7, hop: 0.06 }],
    [0.54, { armR: -0.45, armL: -0.45, foreR: 0.4, foreL: 0.4, handR: 0.8, lean: 0.6, lunge: 0.98, crouch: 0.12, legL: -0.5, shinL: 0.7, legR: 0.2, shinR: 0.3, whip: -1.1 }],
    [0.76, { armR: -0.35, armL: -0.35, foreR: 0.4, foreL: 0.4, handR: 0.8, lean: 0.52, lunge: 0.92, crouch: 0.1, legL: -0.45, shinL: 0.6 }],
  ], [], { heavy: true, ground: true });

  // Pençe, diş, iğne, kuyruk.
  const RAKE = move(640, 0.48, [
    [0.28, { armR: -1.8, foreR: -0.5, outR: -0.6, armL: 0.3, twist: -0.55, wing: 0.55, bite: 0.2 }],
    [0.48, { armR: -0.2, foreR: 0.5, outR: 0.3, armL: -1.7, foreL: -0.4, outL: 0.5, twist: 0.6, lean: 0.32, lunge: 1.05, wing: -0.45, bite: -0.25 }],
    [0.64, { armL: -0.15, foreL: 0.5, outL: -0.3, twist: -0.45, lean: 0.3, lunge: 0.95 }],
  ], [[0.38, 0.7, 0.9, 0.85], [0.54, 0.7, 0.85, 0.8, true]]);
  const POUNCE = move(720, 0.52, [
    [0.32, { crouch: 0.16, lean: 0.35, armR: 0.5, armL: 0.5, legL: -0.7, shinL: 1.2, legR: -0.5, shinR: 1.1, wing: 0.7, bite: 0.25 }],
    [0.46, { hop: 0.42, lean: 0.1, armR: -2.4, armL: -2.4, outR: -0.4, outL: 0.4, lunge: 0.65, wing: -0.5, legL: 0.3, legR: 0.4 }],
    [0.54, { hop: 0.08, lean: 0.5, armR: -0.7, armL: -0.7, lunge: 1.08, crouch: 0.08, wing: -0.2, bite: -0.3, legL: -0.4, shinL: 0.4 }],
    [0.72, { lean: 0.35, armR: -0.4, armL: -0.4, lunge: 0.95, crouch: 0.08 }],
  ], [[0.46, 1.1, 0.95, 0.9], [0.48, 1.1, 0.95, 0.9, true]]);
  const BITE = move(620, 0.49, [
    [0.32, { bite: 0.45, rear: -0.18, nod: 0.3, sting: -0.4, tail: -0.2, armR: -0.8, foreR: -0.4, lean: -0.05 }],
    [0.5, { bite: -0.55, rear: 0.12, nod: -0.35, lean: 0.25, lunge: 1.15, tail: 0.2, armR: 0.1, foreR: 0.3, handR: 0.9 }],
    [0.6, { bite: -0.25, twist: 0.3, lunge: 1.05, lean: 0.2 }],
    [0.7, { bite: -0.35, twist: -0.3, lunge: 1.0, lean: 0.2 }],
  ]);
  const STING = move(680, 0.5, [
    [0.34, { rear: 0.12, sting: -0.7, tail: -0.35, bite: 0.2 }],
    [0.5, { rear: -0.05, sting: 1.15, tail: 0.5, lunge: 1.0 }],
    [0.66, { sting: 0.95, tail: 0.42, lunge: 0.92 }],
  ]);
  const TAIL = move(760, 0.53, [
    [0.3, { twist: -0.5, whip: 0.9, lean: 0.1, spin: -0.5 }],
    [0.54, { spin: 3.0, whip: -1.3, lean: 0.24, lunge: 0.95 }],
    [0.76, { spin: 4.6, whip: -0.8, lean: 0.15, lunge: 0.85 }],
    [0.999, { spin: 6.283 }],
  ], [[0.42, 0.0, 1.15, 0.4]], { heavy: true });
  const TOUCH = move(700, 0.5, [
    [0.34, { armR: -0.6, armL: -0.6, foreR: -0.9, foreL: -0.9, outR: -0.3, outL: 0.3, lean: -0.14, nod: -0.2 }],
    [0.5, { armR: -1.55, armL: -1.45, foreR: 0.1, foreL: 0.1, handR: -0.4, lean: 0.36, lunge: 1.02, hop: 0.03, legL: -0.4, shinL: 0.3 }],
    [0.74, { armR: -1.35, armL: -1.5, foreR: -0.3, foreL: -0.2, handR: -0.4, lean: 0.24, lunge: 0.95, nod: -0.2, legL: -0.3 }],
  ]);
  const KICK = move(680, 0.5, [
    [0.28, { twist: -0.6, armR: -0.8, armL: -0.8, outR: -0.6, outL: 0.6, crouch: 0.06, legR: 0.4, shinR: 0.9, spin: -0.4 }],
    [0.5, { spin: 1.0, legR: -1.75, shinR: 0.1, lean: -0.3, armR: 0.3, armL: -1.2, outR: -0.8, outL: 0.9, lunge: 0.9, hop: 0.05 }],
    [0.68, { spin: 3.4, legR: -0.8, shinR: 0.6, lean: -0.05, lunge: 0.85, outR: -0.8, outL: 0.8 }],
    [0.999, { spin: 6.283 }],
  ], [[0.4, 0.25, 0.95, 0.9]]);
  const LASH = move(680, 0.52, [
    [0.36, { armR: -2.7, foreR: -0.8, outR: -0.3, twist: -0.4, lean: -0.12 }],
    [0.53, { armR: -1.0, foreR: 0.4, handR: 1.2, twist: 0.4, lean: 0.22, lunge: 0.7 }],
    [0.68, { armR: -0.7, foreR: 0.3, handR: 1.0, twist: 0.3, lean: 0.12, lunge: 0.6 }],
  ], [[0.44, 1.1, 1.2, 0.9]]);
  const WINGBEAT = move(660, 0.5, [
    [0.32, { wing: 0.9, lean: -0.22, hop: 0.16, armR: -0.4, armL: -0.4, tail: -0.2 }],
    [0.5, { wing: -0.8, lean: 0.42, hop: 0.05, lunge: 1.05, armR: -1.0, armL: -1.0, tail: 0.3 }],
    [0.68, { wing: -0.3, lean: 0.25, lunge: 0.95 }],
  ], [], { heavy: true });

  const MELEE = {
    sword: [CUT, BACKHAND, OVERHEAD, POINT], scimitar: [SIDE, SPINCUT, CUT, UPPER], great: [CHOP2, CLEAVE], axe: [OVERHEAD, SIDE, CUT], halberd: [CLEAVE, CHOP2, THRUST],
    berserk: [WHIRL, CROSS, WHIRL, TWICE], dual: [TWICE, CROSS, SPINCUT], mace: [OVERHEAD, SIDE, UPPER], hammer: [CHOP2, SIDE], staff: [POLE, OVERHEAD, THRUST], dagger: [JAB, SLIT],
    spear: [THRUST, HIGHTHRUST, REAP], lance: [CHARGE], sabre: [SABRE, SABRESIDE], pike: [THRUST, HIGHTHRUST], fist: [HOOKR, HOOKL, SMASH], smash: [SMASH, HOOKR], claw: [RAKE, POUNCE], pincer: [RAKE], bite: [BITE], sting: [STING],
    tail: [TAIL], touch: [TOUCH], kick: [KICK], whip: [LASH], ram: [WINGBEAT],
  };

  // ---------------------------------------------------------------- uzaktan
  // free: elden çıktığı an; wait: gerilme süresi (ms); rest: toparlanma (ms).

  const shot = (wait, free, keys, more = {}) => ({ wait, free, rest: 300, keys: [[0, {}], ...keys, [1, {}]], ...more });
  const RANGED = {
    bow: [shot(460, 0.58, [
      [0.24, { armL: -0.9, foreL: 0.5, armR: -0.2, foreR: -0.4, twist: 0.3 }],
      [0.46, { armL: -1.4, foreL: 1.25, armR: -1.1, foreR: -0.8, outR: -0.7, twist: 0.65, lean: -0.05, legL: -0.2, legR: 0.2 }],
      [0.56, { armL: -1.42, foreL: 1.28, armR: -0.7, foreR: -1.1, outR: -0.95, twist: 0.72, lean: -0.1, legL: -0.2, legR: 0.2 }],
      [0.63, { armL: -1.38, foreL: 1.26, armR: -0.5, foreR: -0.4, outR: -1.1, twist: 0.6, lean: 0.02, legL: -0.2, legR: 0.2 }],
      [0.82, { armL: -1.0, foreL: 0.8, armR: -0.3, twist: 0.35 }],
    ])],
    crossbow: [shot(380, 0.55, [
      [0.36, { armR: -1.25, foreR: -0.25, handR: 1.2, armL: -1.35, foreL: 0.2, outL: -0.3, twist: 0.15, lean: 0.04, nod: 0.1, legL: -0.25, legR: 0.2 }],
      [0.55, { armR: -1.25, foreR: -0.25, handR: 1.2, armL: -1.35, foreL: 0.2, outL: -0.3, twist: 0.15, lean: 0.04, nod: 0.1, legL: -0.25, legR: 0.2 }],
      [0.61, { armR: -1.5, foreR: -0.45, handR: 1.1, armL: -1.5, foreL: 0, outL: -0.3, twist: 0.08, lean: -0.14, legL: -0.2, legR: 0.2 }],
      [0.8, { armR: -0.7, handR: 0.8, armL: -0.7, foreL: 0.3 }],
    ])],
    javelin: [shot(460, 0.56, [
      [0.36, { armR: -2.6, foreR: -0.9, outR: -0.35, handR: 1.6, armL: -1.2, twist: -0.75, lean: -0.26, legR: 0.35, legL: -0.2 }],
      [0.56, { armR: -1.35, foreR: 0.4, handR: 1.8, armL: 0.3, twist: 0.7, lean: 0.36, lunge: 0.18, legL: -0.55, shinL: 0.35, legR: 0.35 }],
      [0.76, { armR: -0.5, foreR: 0.3, twist: 0.6, lean: 0.28, lunge: 0.12, legL: -0.4, shinL: 0.3 }],
    ])],
    axethrow: [shot(440, 0.55, [
      [0.36, { armR: -2.95, foreR: -0.8, handR: -0.3, armL: -1.0, twist: -0.5, lean: -0.24, legR: 0.3 }],
      [0.55, { armR: -1.1, foreR: 0.4, handR: 1.4, armL: 0.3, twist: 0.6, lean: 0.4, lunge: 0.15, legL: -0.5, shinL: 0.4 }],
      [0.76, { armR: -0.3, foreR: 0.3, twist: 0.5, lean: 0.24, legL: -0.35 }],
    ])],
    flick: [shot(300, 0.52, [
      [0.3, { armR: -0.7, outR: -0.5, swingR: 1.9, foreR: -1.0, twist: 0.55, lean: 0.05, crouch: 0.05 }],
      [0.52, { armR: -0.5, outR: -1.2, swingR: 1.2, foreR: 0.2, twist: -0.25, lean: 0.2, lunge: 0.1, legL: -0.4, shinL: 0.3 }],
      [0.72, { armR: -0.3, outR: -1.2, swingR: 0.2, twist: -0.5, lean: 0.12, legL: -0.3 }],
    ]), shot(320, 0.52, [
      [0.3, { armR: -2.2, foreR: -1.2, outR: -0.3, twist: -0.4, lean: -0.08 }],
      [0.52, { armR: -1.3, foreR: 0.2, twist: 0.4, lean: 0.22, lunge: 0.1, legL: -0.35 }],
      [0.72, { armR: -0.7, foreR: 0.3, twist: 0.3, lean: 0.14 }],
    ])],
    boulder: [shot(640, 0.6, [
      [0.28, { crouch: 0.16, lean: 0.55, armR: -0.5, armL: -0.5, legL: -0.5, shinL: 0.9, legR: -0.4, shinR: 0.9 }],
      [0.48, { armR: -2.9, armL: -2.9, foreR: -0.3, foreL: -0.3, lean: -0.32, nod: -0.2 }],
      [0.62, { armR: -1.4, armL: -1.4, foreR: 0.2, foreL: 0.2, lean: 0.45, lunge: 0.15, legL: -0.5, shinL: 0.5, crouch: 0.05 }],
      [0.8, { armR: -0.6, armL: -0.6, lean: 0.3 }],
    ])],
    net: [shot(620, 0.6, [
      [0.2, { armR: -2.4, outR: -0.5, twist: -0.4, lean: -0.1 }],
      [0.34, { armR: -2.7, outR: 0.3, twist: 0.2 }],
      [0.48, { armR: -2.4, outR: -0.6, twist: -0.5, lean: -0.15 }],
      [0.62, { armR: -1.3, foreR: 0.3, twist: 0.5, lean: 0.28 }],
      [0.8, { armR: -0.7, twist: 0.3, lean: 0.12 }],
    ])],
    gun: [shot(520, 0.58, [
      [0.34, { armR: -0.42, foreR: 0.12, armL: -0.8, foreL: 0.3, twist: 0.2, nod: 0.12, crouch: 0.03, legL: -0.25, legR: 0.25 }],
      [0.57, { armR: -0.42, foreR: 0.12, armL: -0.8, foreL: 0.3, twist: 0.2, nod: 0.14, crouch: 0.03, legL: -0.25, legR: 0.25 }],
      [0.64, { armR: -0.95, foreR: -0.2, armL: -1.05, foreL: 0, twist: 0, lean: -0.34, nod: -0.1, legL: -0.1, legR: 0.35, push: 0.1 }],
      [0.82, { armR: -0.6, armL: -0.6, lean: -0.12, push: 0.05 }],
    ])],
    breath: [shot(480, 0.55, [
      [0.42, { lean: -0.36, nod: -0.4, bite: 0.45, wing: 0.7, armR: 0.5, armL: 0.5, outR: -0.5, outL: 0.5, tail: -0.2 }],
      [0.55, { lean: 0.4, nod: 0.14, bite: -0.3, wing: -0.4, armR: 0.3, armL: 0.3, outR: -0.7, outL: 0.7, legL: -0.4, shinL: 0.3 }],
      [0.82, { lean: 0.34, nod: 0.06, bite: -0.25, wing: -0.2, outR: -0.5, outL: 0.5, legL: -0.3 }],
    ])],
    // Büyü: itme, gökten indirme, dönerek savurma.
    push: [shot(480, 0.56, [
      [0.4, { armR: 0.3, foreR: -1.2, armL: 0.4, foreL: -1.3, lean: -0.2, nod: -0.1, crouch: 0.06, legR: 0.25 }],
      [0.56, { armR: -1.4, foreR: 0.25, handR: 1.2, armL: -1.5, foreL: 0.1, lean: 0.34, legL: -0.45, shinL: 0.35, legR: 0.3 }],
      [0.8, { armR: -1.25, foreR: 0.2, handR: 1.1, armL: -1.35, lean: 0.24, legL: -0.35, shinL: 0.25 }],
    ]), shot(520, 0.57, [
      [0.4, { armR: -2.9, foreR: -0.2, armL: -2.4, foreL: -0.4, outL: 0.5, lean: -0.24, nod: -0.3, hop: 0.05 }],
      [0.57, { armR: -1.15, foreR: 0.4, handR: 0.9, armL: -1.2, foreL: 0.4, lean: 0.36, crouch: 0.06, legL: -0.45, shinL: 0.4 }],
      [0.8, { armR: -1.0, foreR: 0.3, handR: 0.8, armL: -1.0, lean: 0.26, legL: -0.35, shinL: 0.3 }],
    ])],
    twirl: [shot(520, 0.57, [
      [0.3, { spin: 2.2, outR: -1.3, outL: 1.3, armR: -0.4, armL: -0.4, crouch: 0.06, legR: 0.3 }],
      [0.57, { spin: 6.283, armR: -1.45, armL: -1.45, outR: -0.2, outL: 0.2, lean: 0.24, legL: -0.45, shinL: 0.35 }],
      [0.8, { spin: 6.283, armR: -1.1, armL: -1.1, lean: 0.16, legL: -0.3 }],
      [0.999, { spin: 6.283 }],
    ])],
    sweep: [shot(500, 0.57, [
      [0.38, { armL: -0.6, outL: -0.8, foreL: -0.7, armR: -0.7, outR: -0.5, twist: 0.6, lean: -0.08, crouch: 0.04 }],
      [0.57, { armL: -1.3, outL: 0.7, foreL: 0.1, armR: -1.1, outR: -0.2, handR: 0.6, twist: -0.4, lean: 0.26, legL: -0.4, shinL: 0.3 }],
      [0.8, { armL: -1.0, outL: 1.0, armR: -0.8, twist: -0.55, lean: 0.16, legL: -0.3 }],
    ]), shot(500, 0.57, [
      [0.4, { armR: -2.4, foreR: -0.4, armL: -1.0, foreL: -0.8, lean: -0.2, nod: -0.15 }],
      [0.57, { armR: -1.2, foreR: 0.35, handR: 1.0, armL: -1.5, foreL: 0.2, lean: 0.3, legL: -0.4, shinL: 0.35 }],
      [0.8, { armR: -1.0, foreR: 0.3, handR: 0.8, armL: -1.2, lean: 0.2, legL: -0.3 }],
    ])],
    curse: [shot(560, 0.58, [
      [0.44, { armR: -2.0, outR: -0.7, foreR: -0.5, armL: -2.3, outL: 0.7, foreL: -0.5, lean: -0.22, nod: -0.35, hop: 0.06 }],
      [0.58, { armL: -1.55, foreL: 0.1, armR: -0.9, foreR: 0.3, handR: 0.5, lean: 0.26, nod: 0.15, legL: -0.35, shinL: 0.25 }],
      [0.82, { armL: -1.45, foreL: 0, armR: -0.7, lean: 0.18, nod: 0.1, legL: -0.25 }],
    ])],
    raise: [shot(560, 0.58, [
      [0.34, { armR: -1.0, foreR: -0.3, armL: -1.0, foreL: -0.6, nod: 0.25, lean: 0.06 }],
      [0.58, { armR: -3.0, foreR: -0.1, armL: -2.6, outL: 0.5, foreL: 0, lean: -0.24, nod: -0.4, hop: 0.05 }],
      [0.82, { armR: -2.8, armL: -2.2, outL: 0.6, lean: -0.16, nod: -0.25 }],
    ])],
    plant: [shot(560, 0.56, [
      [0.36, { armR: -2.5, foreR: -0.3, armL: -2.3, outL: -0.3, lean: -0.2, hop: 0.05 }],
      [0.54, { armR: -0.9, foreR: 0.2, armL: -0.9, outL: -0.3, lean: 0.4, crouch: 0.16, legL: -0.7, shinL: 1.1, legR: 0.1, shinR: 0.9 }],
      [0.82, { armR: -0.8, foreR: 0.2, armL: -0.8, outL: -0.3, lean: 0.34, crouch: 0.14, legL: -0.6, shinL: 1.0, legR: 0.1, shinR: 0.8 }],
    ])],
    scream: [shot(480, 0.55, [
      [0.4, { armR: -0.4, armL: -0.4, foreR: -1.0, foreL: -1.0, lean: -0.3, nod: -0.4, hop: 0.05 }],
      [0.55, { armR: -0.9, armL: -0.9, outR: -1.0, outL: 1.0, lean: 0.35, nod: 0.1, hop: 0.12, lunge: 0.12 }],
      [0.82, { armR: -0.8, armL: -0.8, outR: -0.9, outL: 0.9, lean: 0.28, nod: 0.05, hop: 0.08 }],
    ])],
    gaze: [shot(520, 0.55, [
      [0.4, { bite: 0.4, rear: -0.14, nod: -0.3, lean: -0.15 }],
      [0.55, { bite: -0.3, rear: 0.05, nod: 0.1, lean: 0.2 }],
      [0.85, { bite: -0.25, rear: 0.03, nod: 0.08, lean: 0.15 }],
    ])],
  };

  // ---------------------------------------------------------------- hangi silah hangi hareket

  const RULES = [
    [/kargısı|hücumu/, "lance"], [/nodaçi|iki elli|tek kesik/, "great"], [/bacak/, "pincer"], [/çılgın/, "berserk"], [/^çift/, "dual"], [/koca pala/, "great"], [/pala/, "scimitar"], [/teber savurma/, "halberd"], [/çekiç/, "hammer"], [/gürz|topuz|tokmak/, "mace"],
    [/balta|meşale/, "axe"], [/asa|değneği/, "staff"], [/kamçı/, "whip"], [/hançer|av bıçağı/, "dagger"], [/tekme/, "kick"], [/ölüm eli|soğuk el|dokunuş/, "touch"], [/ezme/, "smash"], [/yumru/, "fist"],
    [/kuyruk/, "tail"], [/iğne/, "sting"], [/kıskaç/, "pincer"], [/çarpma/, "ram"], [/diş|çene/, "bite"], [/kargı/, "pike"], [/kılıc|kılıç/, "sword"],
  ];
  const SHOTS = {
    arrow: "bow", firearrow: "bow", spear: "javelin", knife: "flick", boulder: "boulder", net: "net", gun: "gun", breath: "breath", fireball: "push", holy: "raise", frost: "sweep", shadow: "curse", vine: "plant", gaze: "gaze", shuriken: "flick", foxfire: "gaze", web: "sweep", water: "sweep", star: "raise",
  };
  const FALLBACK = { slash: "sword", thrust: "spear", stab: "dagger", slam: "fist", claw: "claw", bite: "bite" };

  /** Silahın dövüş üslubu: aynı üslup hem hareketi hem sesi belirler. */
  function styleOf(weapon, view = {}) {
    const name = (weapon.name || "").toLocaleLowerCase("tr");
    if (weapon.range === "ranged") {
      if (/arbalet|tatar/.test(name)) return "crossbow";
      if (/balta/.test(name)) return "axethrow";
      if (/çığlık/.test(name)) return "scream";
      if (/alev topu/.test(name)) return "twirl";
      if (/kusma/.test(name)) return "breath";
      return SHOTS[weapon.anim] || "push";
    }
    let style = RULES.find(([rule]) => rule.test(name))?.[1] || FALLBACK[weapon.anim] || "sword";
    // Şövalye kargısını hep yatık taşır; kılıç vuruşu da onunla yapılır.
    if (view.family === "horseman") return "lance";
    if (view.mounted && ["sword", "scimitar", "axe", "great"].includes(style)) style = "sabre";
    if (view.mounted && ["spear", "pike"].includes(style)) style = "pike";
    return style;
  }

  /** Bu darbenin hareketi; art arda darbeler hep aynı olmasın diye sıra numarasıyla değişir. */
  function strike(weapon, view, turn) {
    const style = styleOf(weapon, view);
    const list = MELEE[style] || RANGED[style];
    return { style, motion: list[Math.abs(turn) % list.length] };
  }

  // ---------------------------------------------------------------- isabet ve ıska

  const REACT = {
    flinch: [[0, {}], [0.25, { lean: -0.38, nod: 0.35, twist: 0.35, armR: -0.4, armL: -0.5, rear: -0.1, legR: 0.25 }], [1, {}]],
    gut: [[0, {}], [0.28, { lean: 0.5, nod: 0.3, armR: -0.7, armL: -0.9, foreR: -0.8, foreL: -0.8, crouch: 0.08, legL: -0.2, shinL: 0.5, legR: 0.1, shinR: 0.5, rear: 0.08 }], [1, {}]],
    reel: [[0, {}], [0.24, { lean: -0.25, twist: -0.75, nod: 0.2, armR: 0.3, armL: -1.0, outL: 0.6, outR: -0.5, legL: 0.3, rear: -0.14 }], [0.6, { lean: -0.12, twist: -0.4, outL: 0.3 }], [1, {}]],
    knock: [[0, {}], [0.22, { lean: -0.55, nod: 0.5, armR: -1.2, armL: -1.3, outR: -0.6, outL: 0.6, hop: 0.08, legL: -0.4, legR: 0.3, rear: -0.24 }], [0.5, { lean: 0.2, crouch: 0.12, legL: -0.5, shinL: 0.9, legR: 0.2, shinR: 0.6, armR: -0.3, armL: -0.3 }], [1, {}]],
    side: [[0, {}], [0.3, { lean: -0.18, twist: -0.5, crouch: 0.08, armL: -0.7, legL: -0.2 }], [1, {}]],
    duck: [[0, {}], [0.3, { lean: 0.4, crouch: 0.2, legL: -0.8, shinL: 1.4, legR: -0.5, shinR: 1.3, armL: -0.6, nod: 0.2, rear: 0.1 }], [1, {}]],
    parry: [[0, {}], [0.24, { armR: -1.5, foreR: -0.9, outR: 0.3, handR: 0.5, armL: -1.3, foreL: -0.8, twist: 0.35, lean: -0.1, legR: 0.25, rear: -0.06 }], [0.45, { armR: -1.7, foreR: -0.5, outR: -0.2, twist: 0, lean: -0.2 }], [1, {}]],
  };
  const PARRIES = new Set(["sword", "scimitar", "great", "axe", "halberd", "berserk", "dual", "mace", "hammer", "staff", "dagger", "spear", "pike", "sabre"]);
  /** Vurulanın tepkisi. Yakın dövüşte silahı olan kimi ıskayı silahıyla karşılar. */
  function react(strike, foe, foeStyle, strong) {
    if (strike.hit) return strong ? "knock" : ["flinch", "gut", "reel"][Math.floor(Math.random() * 3)];
    if (strike.weapon.range === "melee" && PARRIES.has(foeStyle) && Math.random() < 0.55) return "parry";
    return Math.random() < 0.4 && !foe.mounted ? "duck" : "side";
  }

  // ---------------------------------------------------------------- ölüm sahneleri
  // ash: külün başladığı an. bits: dağılırken saçılanlar.

  const KNEES = { legL: -1.0, shinL: 2.0, legR: -0.1, shinR: 1.5, crouch: 0.3 };
  const DEATHS = {
    back: { ms: 1350, ash: 0.62, keys: [[0, {}], [0.16, { lean: -0.4, nod: 0.4, armR: -0.9, armL: -1.1, legL: -0.4, twist: 0.2 }], [0.44, { pitch: -1.45, hop: 0.1, armR: -1.4, armL: -1.7, outR: -0.9, outL: 0.8, legL: -0.3, shinL: 0.4, nod: 0.1 }], [0.5, { pitch: -1.36, hop: 0.13, armR: -1.5, armL: -1.8, outR: -1.1, outL: 1.0, legL: -0.2, shinL: 0.4 }], [0.56, { pitch: -1.47, hop: 0.1, armR: -1.5, armL: -1.8, outR: -1.2, outL: 1.1, legL: -0.2, shinL: 0.3 }], [1, { pitch: -1.47, hop: 0.1, armR: -1.5, armL: -1.8, outR: -1.2, outL: 1.1, legL: -0.2, shinL: 0.3 }]] },
    front: { ms: 1500, ash: 0.68, keys: [[0, {}], [0.2, { lean: 0.3, nod: 0.3, armR: -0.5, armL: -0.9, foreL: -1.0, ...KNEES }], [0.42, { lean: 0.15, nod: 0.45, armR: 0.1, armL: -0.8, foreL: -1.1, ...KNEES }], [0.62, { pitch: 1.35, hop: 0.02, nod: -0.3, armR: -2.0, armL: -0.4, outR: -0.5, legL: 0, shinL: 0.4, shinR: 0.2 }], [1, { pitch: 1.42, hop: 0.05, nod: -0.4, armR: -2.1, armL: -0.4, outR: -0.6, shinL: 0.3, shinR: 0.2 }]] },
    spin: { ms: 1350, ash: 0.62, keys: [[0, {}], [0.22, { spin: 1.6, lean: -0.2, twist: 0.6, armR: -0.6, armL: -1.4, outL: 0.8, outR: -0.8 }], [0.48, { spin: 2.7, pitch: 1.2, hop: 0.04, armR: -0.8, armL: -1.8, outL: 0.9, legL: -0.3, shinL: 0.7 }], [0.56, { spin: 2.8, pitch: 1.42, hop: 0.06, armL: -2.0, outL: 0.8, outR: -0.7, shinL: 0.5 }], [1, { spin: 2.8, pitch: 1.42, hop: 0.06, armL: -2.0, outL: 0.8, outR: -0.7, shinL: 0.5 }]] },
    side: { ms: 1350, ash: 0.62, keys: [[0, {}], [0.2, { lean: 0.35, twist: 0.4, armR: -0.4, armL: -1.0, foreL: -1.0, crouch: 0.12, legL: -0.4, shinL: 0.9, shinR: 0.6 }], [0.5, { roll: 1.4, hop: 0.14, lean: 0.35, armR: -0.8, armL: -1.2, legL: -0.8, shinL: 1.1, legR: -0.3, shinR: 0.6 }], [1, { roll: 1.46, hop: 0.12, lean: 0.4, armR: -0.7, armL: -1.1, legL: -0.8, shinL: 1.2, legR: -0.4, shinR: 0.8 }]] },
    blown: { ms: 1350, ash: 0.6, keys: [[0, {}], [0.2, { pitch: -0.7, hop: 0.55, push: 0.45, armR: -1.8, armL: -1.8, outR: -0.8, outL: 0.8, legL: -0.7, legR: -0.4 }], [0.42, { pitch: -1.5, hop: 0.12, push: 0.95, armR: -2.0, armL: -2.0, outR: -1.0, outL: 1.0, legL: -0.4 }], [0.5, { pitch: -1.38, hop: 0.18, push: 1.05, armR: -2.0, armL: -2.0, outR: -1.1, outL: 1.1 }], [0.58, { pitch: -1.48, hop: 0.1, push: 1.1, armR: -2.0, armL: -2.0, outR: -1.2, outL: 1.2 }], [1, { pitch: -1.48, hop: 0.1, push: 1.1, armR: -2.0, armL: -2.0, outR: -1.2, outL: 1.2 }]] },
    burn: { ms: 1600, ash: 0.5, fire: true, keys: [[0, {}], [0.12, { lean: -0.3, armR: -2.2, armL: -1.6, outR: -0.6, outL: 0.8, twist: 0.5 }], [0.24, { lean: 0.2, armR: -1.5, armL: -2.4, outR: -0.8, outL: 0.6, twist: -0.6, spin: 0.5 }], [0.36, { lean: -0.15, armR: -2.4, armL: -1.6, outR: -0.5, outL: 0.9, twist: 0.5, spin: 1.0 }], [0.56, { spin: 1.2, lean: 0.35, nod: 0.4, armR: -0.8, armL: -0.8, foreR: -1.2, foreL: -1.2, ...KNEES }], [1, { spin: 1.2, lean: 0.7, nod: 0.5, armR: -0.7, armL: -0.7, foreR: -1.2, foreL: -1.2, ...KNEES }]] },
    freeze: { ms: 1350, ash: 0.72, ice: true, keys: [[0, {}], [0.16, { lean: -0.25, nod: 0.2, armR: -1.0, armL: -1.3, outR: -0.4, outL: 0.4, foreR: -0.6, foreL: -0.6 }], [1, { lean: -0.27, nod: 0.2, armR: -1.02, armL: -1.32, outR: -0.4, outL: 0.4, foreR: -0.6, foreL: -0.6 }]] },
    light: { ms: 1500, ash: 0.45, glow: true, keys: [[0, {}], [0.2, { lean: -0.3, nod: -0.3, armR: -0.6, armL: -0.6, outR: -0.6, outL: 0.6 }], [0.6, { hop: 0.38, lean: -0.3, nod: -0.5, armR: -0.5, armL: -0.5, outR: -1.3, outL: 1.3, legL: -0.1, shinL: 0.4, shinR: 0.3 }], [1, { hop: 0.55, lean: -0.35, nod: -0.55, armR: -0.5, armL: -0.5, outR: -1.4, outL: 1.4, shinL: 0.5, shinR: 0.4 }]] },
    bones: { ms: 1200, ash: 0.42, bits: "bone", keys: [[0, {}], [0.14, { lean: -0.3, nod: 0.6, twist: 0.4, armR: -0.5, armL: -0.6 }], [0.4, { crouch: 0.5, legL: -1.4, shinL: 2.3, legR: -1.1, shinR: 2.2, lean: 0.9, nod: 1.0, armR: 0.3, armL: 0.4, outR: -0.8, outL: 0.8 }], [1, { crouch: 0.62, legL: -1.5, shinL: 2.4, legR: -1.3, shinR: 2.3, lean: 1.3, nod: 1.2, armR: 0.2, armL: 0.3, outR: -1.0, outL: 1.0 }]] },
    fade: { ms: 1300, ash: 0.2, bits: "soul", keys: [[0, {}], [0.25, { lean: -0.4, nod: -0.5, armR: -1.4, armL: -1.4, outR: -1.0, outL: 1.0, hop: 0.1 }], [1, { hop: 0.75, spin: 2.4, lean: -0.5, nod: -0.6, armR: -2.4, armL: -2.4, outR: -0.8, outL: 0.8 }]] },
    timber: { ms: 1700, ash: 0.7, bits: "leaf", thud: 0.56, keys: [[0, {}], [0.16, { lean: -0.12, twist: 0.2, armR: -1.2, armL: -0.4 }], [0.34, { pitch: 0.16, lean: 0.05, armR: -0.9, armL: -1.2 }], [0.56, { pitch: 1.5, hop: 0.12, armR: -1.6, armL: -1.4 }], [0.62, { pitch: 1.4, hop: 0.16, armR: -1.6, armL: -1.4 }], [0.68, { pitch: 1.5, hop: 0.12, armR: -1.6, armL: -1.4 }], [1, { pitch: 1.5, hop: 0.12, armR: -1.6, armL: -1.4 }]] },
    horse: { ms: 1500, ash: 0.64, thud: 0.46, keys: [[0, {}], [0.18, { rear: -0.5, bite: 0.5, lean: -0.2, armR: -1.6, armL: -1.2 }], [0.46, { roll: 1.25, hop: 0.12, rear: 0.1, bite: -0.3, lean: 0.2, armR: -1.8, armL: -0.8, fold: 0.8 }], [1, { roll: 1.36, hop: 0.12, bite: -0.4, lean: 0.2, armR: -1.9, armL: -0.8, fold: 1 }]] },
    beast: { ms: 1300, ash: 0.6, thud: 0.4, keys: [[0, {}], [0.16, { rear: -0.35, bite: 0.5, tail: -0.4, sting: -0.4 }], [0.42, { roll: 1.0, hop: 0.06, bite: -0.4, tail: 0.5, sting: 0.6, fold: 1 }], [1, { roll: 1.2, hop: 0.06, bite: -0.5, tail: 0.6, sting: 0.8, fold: 1.2 }]] },
    drop: { ms: 1350, ash: 0.62, thud: 0.42, keys: [[0, {}], [0.16, { wing: 0.9, lean: -0.4, armR: -1.2, armL: -1.2, bite: 0.4, hop: 0.1 }], [0.42, { wing: -0.7, pitch: 1.15, hop: 0.02, lean: 0.2, armR: -1.4, armL: -1.0, shinL: 0.8, shinR: 0.5, tail: 0.3 }], [1, { wing: -0.95, pitch: 1.32, hop: 0.05, lean: 0.2, armR: -1.5, armL: -1.0, shinL: 0.7, shinR: 0.4, tail: 0.4, bite: -0.3 }]] },
    coil: { ms: 1350, ash: 0.62, keys: [[0, {}], [0.18, { lean: -0.5, nod: 0.3, whip: 0.6, armR: -1.2, armL: -1.2 }], [0.36, { lean: 0.3, whip: -0.7, armR: -0.4, armL: -0.4 }], [0.56, { roll: 1.1, hop: 0.05, lean: 0.4, whip: 0.9, armR: -1.2, armL: -0.9 }], [1, { roll: 1.3, hop: 0.05, lean: 0.5, whip: 1.0, armR: -1.3, armL: -0.9 }]] },
    wreck: { ms: 1300, ash: 0.6, thud: 0.4, bits: "wood", keys: [[0, {}], [0.2, { roll: -0.2, rear: -0.1 }], [0.42, { roll: 0.75, hop: 0.02 }], [1, { roll: 0.85, hop: 0 }]] },
    giant: { ms: 2300, ash: 0.6, thud: 0.52, keys: [[0, {}], [0.16, { lean: -0.35, nod: -0.5, bite: 0.6, wing: 0.9, armR: -2.0, armL: -2.0, rear: -0.25 }], [0.34, { lean: 0.35, nod: 0.3, bite: 0.1, wing: 0.2, armR: -0.4, armL: -0.4, crouch: 0.12, legL: -0.4, shinL: 0.9, shinR: 0.7, rear: 0.1 }], [0.54, { pitch: 0.55, lean: 0.55, nod: 0.5, wing: -0.6, crouch: 0.3, armR: -1.2, armL: -0.9, legL: -1.0, shinL: 1.8, shinR: 1.4, bite: -0.4, roll: 0.25 }], [1, { pitch: 0.7, lean: 0.6, nod: 0.6, wing: -0.8, crouch: 0.32, armR: -1.2, armL: -0.9, legL: -1.0, shinL: 1.9, shinR: 1.5, bite: -0.5, roll: 0.35 }]] },
  };

  /** Kim, neyle öldü? Ona uygun sahne. */
  function death(view, race, weapon) {
    const pick = (...names) => names[Math.floor(Math.random() * names.length)];
    const kind = weapon?.type;
    if (view.giant) return DEATHS.giant;
    if (view.family === "caravan") return DEATHS.wreck;
    if (view.hover) return DEATHS.fade;
    if (race === "wose") return kind === "fire" ? DEATHS.burn : DEATHS.timber;
    if (kind === "cold" && race !== "undead") return DEATHS.freeze;
    if (view.mounted && view.parts.legL) return DEATHS.horse;
    if (view.parts.mbody && !view.parts.legL) return DEATHS.beast;
    if (race === "undead" && kind !== "arcane") return DEATHS.bones;
    if (kind === "arcane") return DEATHS.light;
    if (kind === "fire" && view.parts.legL) return DEATHS.burn;
    if (view.flying) return DEATHS.drop;
    if (!view.parts.legL) return DEATHS.coil;
    if (kind === "impact") return DEATHS[pick("blown", "blown", "back", "side")];
    if (weapon?.range === "ranged") return DEATHS[pick("back", "spin", "front")];
    return DEATHS[pick("front", "spin", "back", "side")];
  }

  // ---------------------------------------------------------------- zafer duruşları ve kıpırtılar

  const CHEERS = {
    raise: [[0, {}], [0.2, { armR: -0.6, foreR: -0.8, crouch: 0.05, lean: 0.06 }], [0.38, { armR: -2.9, foreR: -0.1, handR: 0.15, lean: -0.16, nod: -0.25, hop: 0.05 }], [0.5, { armR: -2.5, foreR: -0.5, handR: 0.1, lean: -0.08, nod: -0.15 }], [0.64, { armR: -2.95, foreR: -0.05, handR: 0.15, lean: -0.18, nod: -0.28, hop: 0.05 }], [0.82, { armR: -2.6, foreR: -0.3, lean: -0.08, nod: -0.12 }], [1, {}]],
    roar: [[0, {}], [0.22, { lean: 0.3, crouch: 0.1, armR: -0.5, armL: -0.5, foreR: -0.9, foreL: -0.9, legL: -0.3, shinL: 0.6, shinR: 0.5 }], [0.42, { lean: -0.32, nod: -0.4, armR: -0.7, armL: -0.7, outR: -1.0, outL: 1.0, foreR: -0.6, foreL: -0.6, wing: 0.7, bite: 0.5 }], [0.72, { lean: -0.3, nod: -0.36, armR: -0.8, armL: -0.8, outR: -1.1, outL: 1.1, foreR: -0.5, foreL: -0.5, wing: 0.5, bite: 0.45 }], [1, {}]],
    salute: [[0, {}], [0.28, { armR: -1.1, foreR: -1.35, handR: 0.1, nod: 0.12 }], [0.52, { armR: -1.1, foreR: -1.35, handR: 0.1, nod: 0.15 }], [0.7, { armR: -0.3, outR: -0.9, foreR: 0, handR: 1.6, lean: 0.1, nod: 0.1 }], [0.84, { armR: -0.2, outR: -0.8, handR: 1.6, lean: 0.08 }], [1, {}]],
    plant: [[0, {}], [0.26, { armR: -1.5, foreR: -0.6, hop: 0.03, lean: -0.05 }], [0.38, { armR: -0.9, foreR: -0.5, crouch: 0.02, lean: 0.04 }], [0.56, { armR: -1.5, foreR: -0.6, hop: 0.03, nod: -0.1 }], [0.68, { armR: -0.9, foreR: -0.5, nod: -0.12, lean: -0.05 }], [0.86, { armR: -0.9, foreR: -0.5, nod: -0.1 }], [1, {}]],
    flourish: [[0, {}], [0.3, { spin: 3.1, outR: -1.2, outL: 1.0, handR: 2.2, crouch: 0.04 }], [0.55, { spin: 6.283, armR: -2.7, foreR: -0.1, outL: 0.7, lean: -0.1, nod: -0.15 }], [0.85, { spin: 6.283, armR: -2.6, foreR: -0.1, outL: 0.6, lean: -0.08 }], [0.999, { spin: 6.283 }], [1, { spin: 6.283 }]],
    rear: [[0, {}], [0.3, { rear: -0.55, lean: 0.2, armR: -2.7, foreR: -0.1, bite: 0.25 }], [0.58, { rear: -0.6, lean: 0.24, armR: -2.9, bite: 0.3 }], [0.8, { rear: 0.04, armR: -2.0 }], [1, {}]],
    menace: [[0, {}], [0.3, { lean: 0.25, nod: -0.2, armR: -0.9, armL: -0.9, foreR: -0.7, foreL: -0.7, outR: -0.4, outL: 0.4 }], [0.5, { lean: -0.25, nod: -0.45, armR: -1.0, armL: -1.0, outR: -0.9, outL: 0.9, hop: 0.03 }], [0.62, { lean: -0.18, nod: -0.3, armR: -1.0, armL: -1.0, outR: -0.9, outL: 0.9 }], [0.74, { lean: -0.25, nod: -0.45, armR: -1.0, armL: -1.0, outR: -0.9, outL: 0.9, hop: 0.03 }], [1, {}]],
    fists: [[0, {}], [0.22, { armR: -2.8, armL: -2.8, foreR: -0.4, foreL: -0.4, hop: 0.12, nod: -0.2 }], [0.36, { armR: -1.4, armL: -1.4, foreR: -1.2, foreL: -1.2, crouch: 0.05 }], [0.54, { armR: -2.9, armL: -2.9, foreR: -0.2, foreL: -0.2, hop: 0.14, nod: -0.25 }], [0.72, { armR: -2.5, armL: -2.5, foreR: -0.6, foreL: -0.6 }], [1, {}]],
    glow: [[0, {}], [0.35, { armR: -2.6, foreR: -0.1, armL: -1.6, outL: 0.9, lean: -0.14, nod: -0.3, hop: 0.04 }], [0.7, { armR: -2.8, foreR: 0, armL: -1.8, outL: 1.0, lean: -0.16, nod: -0.32, hop: 0.05 }], [1, {}]],
  };
  /** Kazananın duruşu: ırkına, bineğine ve silahına göre. */
  function cheer(view, race, style) {
    if (view.mounted) return CHEERS.rear;
    if (view.giant || race === "drake" || race === "troll" || (view.parts?.mbody && !view.parts.legL)) return CHEERS.roar;
    if (race === "undead" || race === "bat") return CHEERS.menace;
    if (["push", "raise", "plant", "curse", "sweep", "staff"].includes(style)) return CHEERS.glow;
    if (["spear", "pike", "halberd"].includes(style)) return CHEERS.plant;
    if (race === "orc" || race === "goblin") return Math.random() < 0.6 ? CHEERS.roar : CHEERS.fists;
    if (race === "dwarf") return Math.random() < 0.5 ? CHEERS.fists : CHEERS.raise;
    if (race === "elf" || race === "nomad") return Math.random() < 0.55 ? CHEERS.flourish : CHEERS.salute;
    return Math.random() < 0.55 ? CHEERS.raise : CHEERS.salute;
  }

  const KNEEL = [[0, {}], [0.3, { ...KNEES, lean: 0.25, nod: 0.45, armR: -0.4, armL: -0.4, bite: -0.3 }], [1, { ...KNEES, lean: 0.28, nod: 0.5, armR: -0.4, armL: -0.4, bite: -0.3 }]];
  const FIDGETS = [
    [[0, {}], [0.3, { gaze: 0.7, twist: 0.12 }], [0.45, { gaze: 0.75, twist: 0.12 }], [0.7, { gaze: -0.6, twist: -0.1 }], [0.85, { gaze: -0.6 }], [1, {}]],
    [[0, {}], [0.3, { armR: -0.35, foreR: -0.6, handR: 0.3, nod: 0.2 }], [0.7, { armR: -0.4, foreR: -0.7, handR: -0.2, nod: 0.25 }], [1, {}]],
    [[0, {}], [0.25, { outR: -0.25, outL: 0.25, lean: -0.12, nod: -0.12 }], [0.55, { outR: -0.2, outL: 0.2, lean: 0.05, twist: 0.2 }], [1, {}]],
    [[0, {}], [0.25, { hipX: 0.05, legL: -0.12, shinL: 0.2, twist: 0.1 }], [0.75, { hipX: -0.05, legR: -0.12, shinR: 0.2, twist: -0.1 }], [1, {}]],
  ];

  window.Motion = { at, MELEE, RANGED, REACT, DEATHS, CHEERS, KNEEL, FIDGETS, styleOf, strike, react, death, cheer };
})();
