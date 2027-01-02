// Sesler. Önce ses/ klasöründeki gerçek kayıtlar çalınır (liste: sesler.js, kaynakları: ses/LICENSE.txt).
// Kaydı olmayan ya da okunamayan ses tarifinden bir kez hesaplanır, sonra hazır çalınır.
// Üç katman: efektler (silah, çarpma, büyü), insan ve yaratık sesleri, çevre (orman, su, rüzgâr, yağmur, savaş uğultusu).
(function () {
  "use strict";
  const LOUDEST = 0.62;
  let context = null;
  let master = null;
  let room = null;
  let muted = false;
  let volume = 0.7;
  let ambience = 0.7;

  function start() {
    if (context) {
      if (context.state === "suspended") context.resume();
      return;
    }
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    context = new Audio();
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -10;
    limiter.ratio.value = 6;
    limiter.release.value = 0.18;
    master = context.createGain();
    master.gain.value = LOUDEST * volume;
    master.connect(limiter);
    limiter.connect(context.destination);
    // Açık alan yankısı: kısa, koyu bir kuyruk.
    room = context.createConvolver();
    const tail = context.createBuffer(2, Math.floor(context.sampleRate * 1.1), context.sampleRate);
    for (let channel = 0; channel < 2; channel++) {
      const samples = tail.getChannelData(channel);
      let low = 0;
      for (let i = 0; i < samples.length; i++) {
        low += ((Math.random() * 2 - 1) - low) * 0.35;
        samples[i] = low * Math.pow(1 - i / samples.length, 3.2);
      }
    }
    room.buffer = tail;
    const wet = context.createGain();
    wet.gain.value = 0.22;
    room.connect(wet);
    wet.connect(master);
    // En sık duyulanlar önceden hesaplanır.
    ["step", "swing", "blade", "miss", "parry", "thud", "arrowhit", "release-bow", "click", "bodydrop"].forEach((name, i) => setTimeout(() => render(name, 0), 200 + i * 60));
  }

  // ---------------------------------------------------------------- ses atölyesi

  /** Kapalı bir atölyede bir efekt kurar; araçlar aynı, süre bellidir. */
  function studio(desk, out) {
    const noise = desk.createBuffer(1, desk.sampleRate * 2, desk.sampleRate);
    const grain = noise.getChannelData(0);
    for (let i = 0; i < grain.length; i++) grain[i] = Math.random() * 2 - 1;
    const vary = (value, share = 0.06) => value * (1 + (Math.random() - 0.5) * 2 * share);
    function gate(gain, at, length, attack = 0.004, curve = 1) {
      const node = desk.createGain();
      node.gain.setValueAtTime(0.0001, at);
      node.gain.linearRampToValueAtTime(gain, at + attack);
      if (curve === 1) node.gain.exponentialRampToValueAtTime(0.0001, at + length);
      else node.gain.linearRampToValueAtTime(0, at + length);
      node.connect(out);
      return node;
    }
    const tool = {
      desk, out, vary, gate,
      tone(type, from, to, length, gain, at = 0, attack = 0.004) {
        const wave = desk.createOscillator();
        wave.type = type;
        wave.frequency.setValueAtTime(from, at);
        wave.frequency.exponentialRampToValueAtTime(Math.max(1, to), at + length);
        wave.connect(gate(gain, at, length, attack));
        wave.start(at);
        wave.stop(at + length + 0.02);
      },
      hiss(kind, from, to, q, length, gain, at = 0, attack = 0.004) {
        const source = desk.createBufferSource();
        source.buffer = noise;
        source.loop = true;
        const filter = desk.createBiquadFilter();
        filter.type = kind;
        filter.Q.value = q;
        filter.frequency.setValueAtTime(from, at);
        filter.frequency.exponentialRampToValueAtTime(to, at + length);
        source.connect(filter);
        filter.connect(gate(gain, at, length, attack));
        source.start(at, Math.random());
        source.stop(at + length + 0.02);
      },
      /** Maden çınlaması: birbirine tam oturmayan üst sesler. */
      metal(pitch, length, gain, at = 0, bright = 1) {
        [1, 2.76, 4.07, 5.4, 6.8, 8.93].forEach((ratio, i) => {
          const f = vary(pitch * ratio, 0.012);
          if (f < 15000) tool.tone("sine", f, f * 0.997, length / (1 + i * 0.55), gain * Math.pow(0.62, i) * (i ? bright : 1), at, 0.001);
        });
        tool.hiss("highpass", 5200, 4200, 0.7, 0.035, gain * 1.5 * bright, at, 0.001);
      },
      /** Tok gövde darbesi. */
      thump(pitch, length, gain, at = 0) {
        tool.tone("sine", pitch * 2.2, pitch, length, gain, at, 0.002);
        tool.hiss("lowpass", 900, 220, 0.8, length * 0.55, gain * 0.8, at, 0.002);
      },
      /** Et ve deri: ıslak, kısa. */
      flesh(gain, at = 0) {
        tool.hiss("bandpass", vary(950), 320, 1.4, 0.11, gain, at, 0.002);
        tool.hiss("bandpass", vary(2400), 900, 2.2, 0.06, gain * 0.5, at + 0.012, 0.002);
        tool.thump(vary(85), 0.13, gain * 0.7, at);
      },
      wood(gain, at = 0, pitch = 320) {
        [1, 1.62, 2.7].forEach((ratio, i) => tool.tone("triangle", vary(pitch * ratio, 0.03), pitch * ratio * 0.92, 0.09 - i * 0.02, gain * (1 - i * 0.28), at, 0.001));
        tool.hiss("bandpass", 1500, 800, 1.2, 0.05, gain * 0.7, at, 0.001);
      },
      /** Gırtlak: testere dişi dalga ve nefes, ünlü süzgeçlerinden geçer. */
      throat({ pitch, bend = [1, 0.8], length, gain, vowel = [600, 1100, 2500], breath = 0.4, rough = 0, at = 0, attack = 0.03 }) {
        const mix = desk.createGain();
        const source = desk.createOscillator();
        source.type = "sawtooth";
        bend.forEach((share, i) => {
          const when = at + length * i / (bend.length - 1);
          if (i) source.frequency.linearRampToValueAtTime(pitch * share, when);
          else source.frequency.setValueAtTime(pitch * share, when);
        });
        const body = desk.createGain();
        body.gain.value = 1;
        source.connect(body);
        if (rough) {
          // Hırıltı: sesi hızla kısıp açan ikinci bir titreşim.
          const growl = desk.createOscillator();
          growl.type = "sawtooth";
          growl.frequency.value = vary(27 + pitch * 0.12);
          const depth = desk.createGain();
          depth.gain.value = rough;
          growl.connect(depth);
          depth.connect(body.gain);
          growl.start(at);
          growl.stop(at + length + 0.02);
        }
        body.connect(mix);
        const air = desk.createBufferSource();
        air.buffer = noise;
        air.loop = true;
        const airGain = desk.createGain();
        airGain.gain.value = breath;
        air.connect(airGain);
        airGain.connect(mix);
        // Ses bir süre tutulur, sonra söner; hemen sönen ünlü tıkırtı gibi duyulur.
        const end = desk.createGain();
        end.gain.setValueAtTime(0.0001, at);
        end.gain.linearRampToValueAtTime(gain, at + attack);
        end.gain.linearRampToValueAtTime(gain * 0.8, at + length * 0.6);
        end.gain.linearRampToValueAtTime(0.0001, at + length);
        end.connect(out);
        vowel.forEach((f, i) => {
          const formant = desk.createBiquadFilter();
          formant.type = "bandpass";
          formant.frequency.value = f;
          formant.Q.value = 6 + i * 3;
          const level = desk.createGain();
          level.gain.value = [1.4, 0.8, 0.35][i];
          mix.connect(formant);
          formant.connect(level);
          level.connect(end);
        });
        source.start(at);
        source.stop(at + length + 0.02);
        air.start(at, Math.random());
        air.stop(at + length + 0.02);
      },
      chord(notes, gap, length, gain, type = "triangle", at = 0) {
        notes.forEach((note, i) => {
          tool.tone(type, note, note, length, gain, at + i * gap, 0.008);
          tool.tone("sine", note * 2, note * 2, length * 0.6, gain * 0.25, at + i * gap, 0.008);
        });
      },
    };
    return tool;
  }

  // ---------------------------------------------------------------- tarifler: [süre, kaç çeşit, kurulum]

  const RECIPES = {
    click: [0.12, 1, (s) => { s.wood(0.28, 0, 620); }],
    step: [0.16, 4, (s) => { s.hiss("lowpass", s.vary(620, 0.2), 180, 0.8, 0.1, 0.5); s.hiss("bandpass", s.vary(2100, 0.2), 900, 1, 0.05, 0.12, 0.02); }],
    splash: [0.4, 3, (s) => { s.hiss("bandpass", 900, 2600, 0.9, 0.22, 0.5); s.tone("sine", s.vary(420), 900, 0.09, 0.16, 0.05); s.tone("sine", s.vary(620), 1300, 0.07, 0.12, 0.13); }],
    hooves: [0.75, 2, (s) => { [0, 0.11, 0.2, 0.36, 0.47, 0.56].forEach((at) => { s.thump(s.vary(95, 0.15), 0.08, 0.5, at); s.hiss("bandpass", 700, 300, 1, 0.06, 0.25, at); }); }],
    wing: [0.32, 3, (s) => { s.hiss("lowpass", 300, 900, 0.9, 0.14, 0.6, 0, 0.05); s.hiss("lowpass", 800, 200, 0.9, 0.15, 0.4, 0.12, 0.03); }],
    // savurma
    swing: [0.3, 3, (s) => { s.hiss("bandpass", s.vary(700), 2600, 1.6, 0.11, 0.55, 0, 0.05); s.hiss("bandpass", 2400, 800, 1.6, 0.13, 0.35, 0.09, 0.01); }],
    heavyswing: [0.42, 3, (s) => { s.hiss("bandpass", s.vary(260), 1000, 1.2, 0.2, 0.9, 0, 0.09); s.hiss("bandpass", 900, 260, 1.2, 0.18, 0.6, 0.16, 0.01); }],
    quickswing: [0.2, 3, (s) => { s.hiss("bandpass", s.vary(1500), 4200, 2, 0.12, 0.45, 0, 0.04); }],
    whip: [0.4, 2, (s) => { s.hiss("bandpass", 600, 3000, 1.5, 0.2, 0.35, 0, 0.12); s.hiss("highpass", 2600, 5200, 0.7, 0.05, 1.1, 0.2, 0.001); }],
    miss: [0.26, 3, (s) => { s.hiss("bandpass", s.vary(1500, 0.15), 600, 1.4, 0.2, 0.3, 0, 0.03); }],
    // çarpma
    blade: [0.4, 4, (s) => { s.hiss("bandpass", s.vary(5200), 2600, 1.6, 0.07, 0.75); s.metal(s.vary(1180, 0.12), 0.16, 0.1); s.flesh(0.55, 0.012); }],
    bladearmor: [0.7, 3, (s) => { s.metal(s.vary(820, 0.14), 0.5, 0.26); s.thump(130, 0.12, 0.45); }],
    axe: [0.45, 3, (s) => { s.thump(s.vary(78), 0.2, 0.8); s.hiss("bandpass", 3400, 1100, 1.2, 0.08, 0.7); s.wood(0.24, 0.015, 210); s.flesh(0.5, 0.02); }],
    mace: [0.5, 3, (s) => { s.thump(s.vary(62), 0.26, 1); s.metal(s.vary(430, 0.1), 0.2, 0.12, 0, 0.6); s.flesh(0.4, 0.01); }],
    thud: [0.35, 3, (s) => { s.thump(s.vary(70), 0.22, 0.95); s.flesh(0.35, 0.008); }],
    pierce: [0.32, 3, (s) => { s.hiss("bandpass", s.vary(3000), 1100, 2, 0.06, 0.6); s.flesh(0.7, 0.01); }],
    claw: [0.4, 3, (s) => { [0, 0.035, 0.07].forEach((at) => s.hiss("bandpass", s.vary(2600, 0.2), 900, 1.7, 0.09, 0.42, at)); s.flesh(0.5, 0.05); }],
    bite: [0.36, 3, (s) => { s.wood(0.3, 0, 520); s.wood(0.24, 0.045, 430); s.flesh(0.6, 0.03); s.hiss("lowpass", 500, 200, 1, 0.2, 0.3, 0.05); }],
    bone: [0.45, 3, (s) => { [0, 0.04, 0.09, 0.15].forEach((at, i) => s.wood(0.36 - i * 0.06, at, s.vary(720, 0.25))); }],
    timberhit: [0.4, 2, (s) => { s.wood(0.6, 0, 170); s.wood(0.3, 0.05, 260); s.thump(80, 0.16, 0.5); }],
    scale: [0.4, 2, (s) => { s.wood(0.28, 0, 340); s.hiss("bandpass", 2800, 1200, 1.2, 0.1, 0.4); s.thump(85, 0.16, 0.6); }],
    parry: [0.9, 4, (s) => { s.metal(s.vary(1500, 0.2), 0.7, 0.24); s.metal(s.vary(1130, 0.2), 0.5, 0.14, 0.012); s.hiss("highpass", 6000, 3800, 0.8, 0.16, 0.3, 0.02); }],
    woodparry: [0.3, 2, (s) => { s.wood(0.6, 0, s.vary(420, 0.15)); s.wood(0.3, 0.03, 610); }],
    arrowhit: [0.32, 3, (s) => { s.wood(0.24, 0, s.vary(520, 0.15)); s.flesh(0.5); s.tone("triangle", 190, 150, 0.16, 0.12, 0.02); }],
    boulderhit: [0.7, 2, (s) => { s.thump(46, 0.4, 1.2); s.hiss("lowpass", 1400, 250, 0.7, 0.35, 0.8); [0.09, 0.16, 0.25, 0.33].forEach((at) => s.wood(0.2, at, s.vary(260, 0.3))); }],
    bodydrop: [0.4, 3, (s) => { s.thump(s.vary(58), 0.2, 0.7); s.hiss("lowpass", 900, 200, 0.8, 0.18, 0.35, 0.03); s.metal(s.vary(1900, 0.2), 0.1, 0.03, 0.05); }],
    bodyfall: [0.8, 2, (s) => { s.thump(40, 0.45, 1.2); s.hiss("lowpass", 700, 140, 0.8, 0.5, 0.7, 0.02); s.thump(55, 0.2, 0.4, 0.22); }],
    // uzaktan
    draw: [0.5, 2, (s) => { [0, 0.08, 0.15, 0.21, 0.26].forEach((at) => s.wood(0.09, at + Math.random() * 0.02, s.vary(260, 0.3))); s.hiss("bandpass", 500, 900, 4, 0.36, 0.14, 0, 0.2); }],
    "release-bow": [0.4, 3, (s) => { s.tone("triangle", s.vary(170), 105, 0.26, 0.42, 0, 0.001); s.tone("sawtooth", 340, 200, 0.09, 0.1, 0, 0.001); s.hiss("bandpass", 1800, 3800, 1.4, 0.18, 0.34, 0.01, 0.01); }],
    "release-crossbow": [0.36, 2, (s) => { s.wood(0.6, 0, 300); s.metal(900, 0.06, 0.06); s.hiss("bandpass", 2400, 4600, 1.5, 0.12, 0.34, 0.01); }],
    "release-javelin": [0.34, 2, (s) => { s.hiss("bandpass", 500, 1800, 1.4, 0.24, 0.6, 0, 0.05); }],
    "release-axethrow": [0.6, 2, (s) => { [0, 0.09, 0.18, 0.27].forEach((at, i) => s.hiss("bandpass", 700, 1500, 2, 0.08, 0.5 - i * 0.08, at, 0.03)); }],
    "release-flick": [0.24, 2, (s) => { s.hiss("bandpass", 2600, 6000, 3, 0.14, 0.4, 0, 0.02); s.metal(2600, 0.12, 0.03); }],
    "release-boulder": [0.5, 2, (s) => { s.hiss("lowpass", 300, 900, 0.8, 0.4, 0.7, 0, 0.12); }],
    "release-net": [0.5, 2, (s) => { s.hiss("bandpass", 700, 1500, 1, 0.4, 0.5, 0, 0.08); }],
    "release-gun": [1.1, 2, (s) => { s.hiss("lowpass", 5200, 320, 0.6, 0.5, 1.6, 0, 0.001); s.tone("sine", 160, 34, 0.42, 1.2, 0, 0.001); s.hiss("bandpass", 900, 240, 0.7, 0.9, 0.5, 0.04); }],
    // büyü
    "cast-fireball": [0.7, 2, (s) => { s.hiss("lowpass", 260, 1700, 0.9, 0.5, 0.8, 0, 0.35); s.tone("sine", 90, 190, 0.5, 0.3, 0, 0.3); }],
    "cast-holy": [0.9, 1, (s) => { s.chord([523, 784, 1047, 1568], 0.06, 0.6, 0.1, "sine"); s.hiss("highpass", 5000, 9000, 1, 0.6, 0.08, 0.05, 0.4); }],
    "cast-frost": [0.8, 2, (s) => { [2093, 2637, 3136, 3951].forEach((f, i) => s.tone("sine", s.vary(f, 0.02), f * 1.02, 0.35, 0.07, i * 0.07, 0.01)); s.hiss("highpass", 7000, 3500, 1, 0.55, 0.22, 0, 0.3); }],
    "cast-shadow": [0.9, 2, (s) => { s.tone("sawtooth", 62, 49, 0.8, 0.2, 0, 0.3); s.tone("sawtooth", 65.5, 52, 0.8, 0.2, 0, 0.3); s.hiss("bandpass", 420, 1200, 3, 0.7, 0.4, 0, 0.45); }],
    "cast-vine": [0.7, 2, (s) => { [0, 0.07, 0.13, 0.22, 0.28, 0.37, 0.43].forEach((at) => s.wood(0.17, at, s.vary(180, 0.35))); s.hiss("lowpass", 300, 800, 1, 0.55, 0.4, 0, 0.3); }],
    "cast-foxfire": [0.7, 2, (s) => { s.hiss("lowpass", 300, 1500, 0.8, 0.5, 0.5, 0, 0.2); s.chord([740, 988, 1480], 0.05, 0.5, 0.05, "sine"); }],
    "cast-water": [0.8, 2, (s) => { s.hiss("lowpass", 420, 1500, 0.9, 0.6, 0.6, 0, 0.3); [0.1, 0.2, 0.31, 0.4, 0.5].forEach((at) => s.tone("sine", s.vary(460, 0.3), 980, 0.09, 0.14, at, 0.004)); }],
    "cast-star": [0.9, 2, (s) => { [1175, 1480, 1760, 2217, 2960].forEach((f, i) => s.tone("sine", f, f * 1.01, 0.5, 0.09, i * 0.08, 0.02)); s.throat({ pitch: 440, bend: [0.96, 1.05, 1], length: 0.75, gain: 0.16, vowel: [700, 1150, 2900], breath: 0.1, attack: 0.3 }); }],
    water: [0.9, 3, (s) => { s.hiss("lowpass", 3200, 420, 0.7, 0.5, 1, 0, 0.004); s.hiss("bandpass", 1400, 3000, 0.9, 0.3, 0.5, 0.04); [0.06, 0.13, 0.2, 0.3, 0.38].forEach((at) => s.tone("sine", s.vary(560, 0.35), 1200, 0.07, 0.13, at, 0.003)); s.thump(70, 0.2, 0.55); }],
    "cast-web": [0.6, 2, (s) => { s.hiss("highpass", 2600, 5200, 1, 0.4, 0.3, 0, 0.2); s.tone("sine", 620, 1240, 0.4, 0.05, 0, 0.1); }],
    "cast-gaze": [0.7, 1, (s) => { s.tone("sine", 180, 720, 0.6, 0.24, 0, 0.3); s.tone("sine", 186, 735, 0.6, 0.24, 0, 0.3); }],
    "release-push": [0.4, 2, (s) => { s.hiss("lowpass", 1800, 500, 0.8, 0.32, 0.8, 0, 0.01); }],
    "release-raise": [0.6, 1, (s) => { s.chord([1047, 1319, 1568], 0.03, 0.4, 0.1, "sine"); s.hiss("highpass", 4200, 8000, 1, 0.3, 0.2); }],
    "release-sweep": [0.5, 2, (s) => { s.hiss("highpass", 3000, 6500, 1, 0.35, 0.35, 0, 0.05); s.tone("sine", 1300, 2400, 0.22, 0.08); }],
    "release-curse": [0.6, 2, (s) => { s.hiss("bandpass", 1500, 300, 2, 0.45, 0.7, 0, 0.02); s.tone("sawtooth", 130, 45, 0.45, 0.2); }],
    "release-plant": [0.6, 2, (s) => { s.thump(52, 0.3, 0.9); s.hiss("lowpass", 900, 260, 1, 0.4, 0.5, 0.04); }],
    "release-gaze": [0.6, 1, (s) => { s.tone("sine", 900, 220, 0.45, 0.3); s.tone("sine", 930, 232, 0.45, 0.25); }],
    "release-scream": [1.0, 2, (s) => { s.throat({ pitch: 690, bend: [0.8, 1.25, 1.1, 0.7], length: 0.85, gain: 0.5, vowel: [900, 1700, 3200], breath: 0.9 }); s.throat({ pitch: 730, bend: [0.8, 1.2, 1.05, 0.65], length: 0.85, gain: 0.35, vowel: [1000, 2100, 3400], breath: 0.7 }); }],
    fire: [0.8, 3, (s) => { s.hiss("lowpass", 2400, 260, 0.7, 0.6, 1.1, 0, 0.004); s.tone("sine", 120, 40, 0.35, 0.6); [0.1, 0.17, 0.26, 0.34, 0.45].forEach((at) => s.hiss("highpass", s.vary(3000, 0.4), 2000, 1, 0.025, 0.4, at, 0.001)); }],
    ice: [0.8, 3, (s) => { s.hiss("highpass", 6500, 3000, 1, 0.14, 0.6); [0, 0.03, 0.05, 0.09, 0.13, 0.2].forEach((at, i) => s.tone("sine", s.vary(2600, 0.35), 2400, 0.22, 0.11 - i * 0.012, at, 0.001)); s.thump(90, 0.14, 0.4); }],
    shatter: [1.0, 2, (s) => { s.hiss("highpass", 5000, 2600, 0.8, 0.2, 0.8); for (let i = 0; i < 14; i++) s.tone("sine", s.vary(3000, 0.5), 2700, 0.16 + Math.random() * 0.2, 0.08, Math.random() * 0.35, 0.001); }],
    holy: [1.0, 2, (s) => { s.chord([784, 988, 1175, 1568], 0.02, 0.8, 0.13, "sine"); s.hiss("highpass", 6000, 9000, 1, 0.35, 0.22); s.thump(110, 0.16, 0.35); }],
    dark: [0.8, 2, (s) => { s.tone("sawtooth", 110, 38, 0.6, 0.32); s.tone("sawtooth", 117, 41, 0.6, 0.26); s.hiss("bandpass", 1400, 260, 1.5, 0.45, 0.6); }],
    vines: [0.7, 2, (s) => { [0, 0.05, 0.09, 0.15, 0.22, 0.3].forEach((at) => s.wood(0.24, at, s.vary(230, 0.4))); s.flesh(0.4, 0.05); }],
    thunder: [1.6, 2, (s) => { s.hiss("highpass", 1800, 5200, 0.7, 0.09, 1.2, 0, 0.001); s.hiss("lowpass", 1100, 90, 0.7, 1.4, 1.2, 0.02, 0.01); s.tone("sine", 74, 32, 1.0, 0.5, 0.03); }],
    breath: [1.0, 2, (s) => { s.hiss("lowpass", 420, 1500, 0.8, 0.3, 1.1, 0, 0.12); s.hiss("lowpass", 1500, 260, 0.8, 0.7, 1.1, 0.22, 0.02); s.hiss("bandpass", 2600, 1100, 0.9, 0.7, 0.35, 0.1, 0.1); }],
    magic: [0.7, 1, (s) => { s.tone("sine", 320, 1100, 0.4, 0.18); s.tone("sine", 480, 1500, 0.4, 0.1, 0.05); s.hiss("highpass", 5000, 9000, 1, 0.4, 0.1, 0.05, 0.1); }],
    // büyük anlar
    power: [1.6, 1, (s) => { s.throat({ pitch: 98, bend: [1, 1.02, 1], length: 1.3, gain: 0.3, vowel: [420, 900, 2300], breath: 0.05, attack: 0.15 }); s.throat({ pitch: 147, bend: [1, 1.01, 1], length: 1.3, gain: 0.26, vowel: [450, 950, 2400], breath: 0.05, attack: 0.18 }); s.chord([330, 494, 659], 0.09, 0.9, 0.12); s.thump(48, 0.5, 0.8); }],
    roar: [2.0, 1, (s) => { s.throat({ pitch: 74, bend: [0.7, 1.35, 1.1, 0.6], length: 1.7, gain: 0.9, vowel: [330, 760, 1800], breath: 1, rough: 0.8, attack: 0.12 }); s.throat({ pitch: 51, bend: [0.8, 1.2, 1, 0.6], length: 1.8, gain: 0.8, vowel: [230, 560, 1400], breath: 0.8, rough: 0.8, attack: 0.1 }); }],
    capture: [0.7, 1, (s) => { s.chord([523, 659, 784], 0.07, 0.34, 0.16); s.metal(1320, 0.4, 0.03, 0.14); }],
    recruit: [1.0, 1, (s) => { s.throat({ pitch: 196, bend: [1, 1], length: 0.18, gain: 0.3, vowel: [480, 1000, 2500], breath: 0.04, attack: 0.02 }); s.throat({ pitch: 294, bend: [1, 1], length: 0.42, gain: 0.32, vowel: [520, 1100, 2700], breath: 0.04, at: 0.19, attack: 0.02 }); }],
    levelup: [1.3, 1, (s) => { s.chord([523, 659, 784, 1047], 0.09, 0.55, 0.16); s.chord([1568, 2093], 0.09, 0.6, 0.05, "sine", 0.36); }],
    turn: [1.8, 1, (s) => { s.tone("sine", 392, 390, 1.5, 0.3, 0, 0.004); s.tone("sine", 784, 781, 0.9, 0.12); s.tone("sine", 1086, 1082, 0.6, 0.06); s.thump(66, 0.2, 0.4); }],
    drum: [0.7, 2, (s) => { s.tone("sine", 118, 58, 0.5, 0.9, 0, 0.002); s.hiss("lowpass", 700, 160, 0.8, 0.18, 0.5, 0, 0.002); }],
    win: [2.4, 1, (s) => { s.chord([392, 523, 659, 784, 1047], 0.15, 1.0, 0.2); s.chord([196, 261], 0.3, 1.6, 0.16); }],
    lose: [2.4, 1, (s) => { s.chord([392, 349, 311, 261], 0.26, 1.1, 0.2); s.tone("sine", 65, 60, 2.0, 0.3, 0.2, 0.2); }],
    coin: [0.5, 2, (s) => { s.metal(s.vary(3100, 0.08), 0.24, 0.1); s.metal(s.vary(3700, 0.08), 0.3, 0.1, 0.07); }],
    // yeni çağ: savunma, nişan, yapı, gök olayları
    brace: [0.5, 2, (s) => { s.wood(0.5, 0, s.vary(190)); s.thump(s.vary(82), 0.16, 0.7, 0.01); s.metal(s.vary(620), 0.28, 0.1, 0.015, 0.6); s.hiss("bandpass", 900, 500, 1, 0.14, 0.25, 0.05); }],
    honor: [1.7, 1, (s) => { [[196, 0], [294, 0.15], [392, 0.3]].forEach(([pitch, at], i) => s.throat({ pitch, bend: [1, 1.01, 1], length: i === 2 ? 0.95 : 0.2, gain: 0.3, vowel: [500, 1050, 2600], breath: 0.03, at, attack: 0.02 })); s.chord([784, 988, 1175, 1568], 0.07, 0.9, 0.06, "sine", 0.34); s.tone("sine", 98, 97, 0.9, 0.22, 0.3, 0.02); }],
    build: [1.3, 2, (s) => { [0, 0.19, 0.38, 0.5, 0.72].forEach((at, i) => { s.wood(0.55, at, s.vary(i === 4 ? 210 : 420, 0.08)); s.metal(s.vary(1900, 0.06), 0.12, 0.05, at + 0.004, 0.7); }); s.thump(70, 0.25, 0.8, 0.74); s.hiss("lowpass", 800, 260, 0.8, 0.4, 0.35, 0.74, 0.02); }],
    star: [1.1, 3, (s) => { s.tone("sine", 2400, 620, 0.22, 0.2, 0, 0.01); s.thump(64, 0.3, 0.8, 0.14); s.hiss("highpass", 5200, 8200, 1, 0.5, 0.25, 0.14, 0.01); [1319, 1760, 2217, 2637, 3520].forEach((f, i) => s.tone("sine", s.vary(f, 0.01), f, 0.5, 0.1, 0.16 + i * 0.05, 0.002)); }],
    omen: [2.2, 1, (s) => { s.tone("sine", 220, 219, 1.9, 0.32, 0, 0.006); s.tone("sine", 606, 604, 1.2, 0.12, 0, 0.004); s.tone("sine", 1190, 1186, 0.7, 0.05); s.chord([440, 554, 659], 0.16, 1.1, 0.06, "sine", 0.3); }],
    "omen-kanli": [3.4, 1, (s) => { [0, 0.34, 1.3, 1.64].forEach((at) => s.thump(44, 0.28, 1.1, at)); s.tone("sawtooth", 55, 52, 3.1, 0.16, 0, 0.7); s.tone("sawtooth", 58.3, 54, 3.1, 0.14, 0, 0.9); s.throat({ pitch: 78, bend: [0.9, 1, 0.94], length: 2.6, gain: 0.3, vowel: [300, 620, 2100], breath: 0.3, attack: 0.9, at: 0.5 }); s.hiss("bandpass", 300, 900, 2, 2.4, 0.25, 0.6, 1.2); }],
    "omen-yildiz": [3.0, 1, (s) => { [1047, 1319, 1568, 2093, 2637, 3136, 2637, 3520, 4186].forEach((f, i) => s.tone("sine", s.vary(f, 0.004), f, 0.9, 0.1, i * 0.13, 0.004)); s.chord([262, 392, 523], 0.05, 2.5, 0.1, "sine"); s.hiss("highpass", 6000, 10000, 1, 2.2, 0.08, 0.2, 0.8); }],
    "omen-tutulma": [3.4, 1, (s) => { s.metal(98, 3.0, 0.34, 0, 0.5); s.tone("sine", 147, 92, 2.8, 0.3, 0.1, 0.3); s.tone("sawtooth", 73, 46, 2.9, 0.16, 0.2, 0.6); s.hiss("lowpass", 1600, 140, 0.8, 2.6, 0.5, 0.1, 0.5); }],
    "omen-safak": [3.2, 1, (s) => { [[196, 0], [247, 0.25], [294, 0.5], [392, 0.75]].forEach(([pitch, at]) => s.throat({ pitch, bend: [1, 1.01, 1], length: 2.3 - at, gain: 0.16, vowel: [560, 1000, 2600], breath: 0.06, attack: 0.5, at })); s.chord([784, 988, 1175, 1568], 0.16, 1.6, 0.07, "sine", 0.9); }],
    "omen-hasat": [2.4, 1, (s) => { [0, 0.22, 0.44, 0.88, 1.1, 1.32].forEach((at, i) => s.metal([880, 1109, 1319, 1319, 1109, 1760][i], 0.9, 0.13, at, 0.4)); s.chord([220, 277, 330], 0.04, 1.9, 0.1, "triangle"); }],
    // vuruşun altındaki ağırlık ve bitirici vuruşun yükselişi
    sub: [0.5, 2, (s) => { s.tone("sine", s.vary(92), 34, 0.42, 1.1, 0, 0.002); s.hiss("lowpass", 260, 90, 0.8, 0.22, 0.6, 0, 0.002); }],
    riser: [0.7, 2, (s) => { s.hiss("bandpass", 260, 3200, 1.6, 0.55, 0.5, 0, 0.42); s.tone("sine", 110, 420, 0.52, 0.14, 0, 0.4); }],
    hover: [0.06, 2, (s) => { s.wood(0.12, 0, s.vary(1150, 0.05)); }],
    // birim seçilince: zırh, kumaş ya da post kıpırtısı
    "gear-metal": [0.35, 4, (s) => { [0, 0.05, 0.11].forEach((at, i) => s.metal(s.vary([2100, 1500, 2600][i], 0.15), 0.1, 0.045, at + Math.random() * 0.02, 0.6)); s.hiss("bandpass", 1500, 900, 1, 0.16, 0.18, 0, 0.02); }],
    "gear-cloth": [0.3, 3, (s) => { s.hiss("bandpass", s.vary(1300), 2400, 0.9, 0.12, 0.3, 0, 0.03); s.hiss("bandpass", 2300, 1100, 0.9, 0.12, 0.22, 0.1, 0.02); }],
    "gear-beast": [0.45, 3, (s) => { s.hiss("lowpass", s.vary(520), 260, 1.2, 0.34, 0.55, 0, 0.09); s.thump(s.vary(74), 0.12, 0.3, 0.05); }],
    page: [0.35, 2, (s) => { s.hiss("bandpass", 2200, 4200, 0.8, 0.22, 0.28, 0, 0.08); s.hiss("highpass", 3500, 2500, 0.8, 0.09, 0.14, 0.16, 0.02); }],
  };

  // Irkların sesi: perde, ünlüler, nefes ve hırıltı.
  const VOICES = {
    ogre: { pitch: 60, scale: 0.72, breath: 0.7, rough: 0.5 }, yeti: { pitch: 66, scale: 0.72, breath: 0.9, rough: 0.7 }, oni: { pitch: 70, scale: 0.76, breath: 0.6, rough: 0.65 }, spirit: { hiss: 900 }, wolf: { pitch: 118, scale: 0.9, breath: 0.9, rough: 0.9 }, engine: { creak: 200 },
    human: { pitch: 128, scale: 1, breath: 0.35 }, nomad: { pitch: 138, scale: 1.02, breath: 0.35 }, mer: { pitch: 150, scale: 1.04, breath: 0.4 }, elf: { pitch: 186, scale: 1.13, breath: 0.45, gain: 0.8 },
    dwarf: { pitch: 98, scale: 0.92, breath: 0.35, rough: 0.2 }, orc: { pitch: 84, scale: 0.85, breath: 0.6, rough: 0.55 }, troll: { pitch: 58, scale: 0.7, breath: 0.6, rough: 0.6 }, goblin: { pitch: 210, scale: 1.18, breath: 0.5, rough: 0.35 },
    frost: { pitch: 92, scale: 0.88, breath: 0.6, rough: 0.25 }, drake: { pitch: 72, scale: 0.78, breath: 1, rough: 0.7 }, naga: { hiss: 3200 }, saurian: { hiss: 4200 }, beast: { hiss: 2400 }, bat: { squeak: 2900 }, gryphon: { squeak: 1500 },
    japan: { pitch: 134, scale: 1, breath: 0.35 }, kami: { squeak: 1900 }, yokai: { hiss: 3600 },
    undead: { hollow: true }, wose: { creak: 120 }, monster: { pitch: 52, scale: 0.66, breath: 1, rough: 0.8 }, wagon: { creak: 260 },
  };
  const VOWEL = { attack: [720, 1240, 2600], hurt: [560, 1000, 2400], death: [620, 1050, 2400], cheer: [680, 1300, 2700] };
  const SHAPE = {
    attack: { bend: [0.95, 1.25, 0.95], length: 0.22, gain: 0.34 }, hurt: { bend: [1.25, 0.95], length: 0.24, gain: 0.32 },
    death: { bend: [1.3, 1.1, 0.72, 0.6], length: 0.75, gain: 0.36 }, cheer: { bend: [0.95, 1.35, 1.4, 1.1], length: 0.62, gain: 0.36 },
  };
  for (const [race, tone] of Object.entries(VOICES)) {
    for (const [kind, shape] of Object.entries(SHAPE)) {
      const { bend, length } = shape;
      const gain = shape.gain * (tone.gain || 1);
      RECIPES[`voice-${race}-${kind}`] = [length + 0.25, 2, (s) => {
        if (tone.hiss) {
          s.hiss("bandpass", s.vary(tone.hiss), tone.hiss * (kind === "death" ? 0.45 : 1.25), 1.6, length * 1.15, gain * 1.1, 0, 0.05);
          s.hiss("highpass", tone.hiss * 1.7, tone.hiss * 1.3, 1, length, gain * 0.35, 0.02, 0.05);
          if (kind !== "attack") s.throat({ pitch: 110, bend, length, gain: gain * 0.5, vowel: [420, 900, 2000], breath: 0.8, rough: 0.6 });
        } else if (tone.squeak) {
          s.tone("sawtooth", s.vary(tone.squeak), tone.squeak * (kind === "death" ? 0.4 : 1.35), length * 0.8, gain * 0.22, 0, 0.02);
          s.tone("triangle", tone.squeak * 1.5, tone.squeak * 1.1, length * 0.7, gain * 0.3, 0.02, 0.02);
        } else if (tone.creak) {
          for (let i = 0; i < 9; i++) s.wood(gain * 0.75, i * length / 9 + Math.random() * 0.02, s.vary(tone.creak * (1 + i * 0.05), 0.12));
        } else if (tone.hollow) {
          s.throat({ pitch: s.vary(74), bend, length: length * 1.1, gain: gain * 0.55, vowel: [380, 820, 1900], breath: 1.5, rough: 0.7 });
          for (let i = 0; i < (kind === "death" ? 9 : 4); i++) s.wood(gain * 0.5, i * length / 7, s.vary(860, 0.3));
        } else {
          s.throat({ pitch: s.vary(tone.pitch), bend, length, gain, vowel: VOWEL[kind].map((f) => s.vary(f * tone.scale, 0.04)), breath: tone.breath, rough: tone.rough || 0 });
        }
      }];
    }
  }

  // ---------------------------------------------------------------- çalma

  const TAPES = window.RECORDINGS || {};
  const tapes = new Map();
  /** Kaydı okur; başındaki sessizliği atar. Bulunamazsa null döner ve hesaplanan ses çalınır. */
  function tape(name, version) {
    const key = `${name}-${version}`;
    if (!tapes.has(key)) {
      tapes.set(key, (async () => {
        try {
          const answer = await fetch(`ses/${key}.mp3`);
          if (!answer.ok) return null;
          const whole = await context.decodeAudioData(await answer.arrayBuffer());
          const samples = whole.getChannelData(0);
          let from = 0;
          while (from < samples.length && Math.abs(samples[from]) < 0.012) from++;
          from = Math.max(0, from - 60);
          const cut = context.createBuffer(1, Math.max(1, samples.length - from), whole.sampleRate);
          cut.copyToChannel(samples.subarray(from), 0);
          return cut;
        } catch {
          return null;
        }
      })());
    }
    return tapes.get(key);
  }
  /** Hazır çalınacak ses: varsa kayıt, yoksa hesaplanan. */
  async function pick(name) {
    if (TAPES[name]) {
      const found = await tape(name, Math.floor(Math.random() * TAPES[name]));
      if (found) return found;
    }
    return RECIPES[name] ? render(name, Math.floor(Math.random() * RECIPES[name][1])) : null;
  }

  const ready = new Map();
  async function render(name, version) {
    const key = `${name}#${version}`;
    if (!ready.has(key)) {
      const [seconds, , make] = RECIPES[name];
      const Desk = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      const desk = new Desk(1, Math.ceil(context.sampleRate * (seconds + 0.05)), context.sampleRate);
      make(studio(desk, desk.destination));
      // Tarifler farklı kuvvettedir; taşan kısılır, cılız kalan yükseltilir.
      ready.set(key, desk.startRendering().then((buffer) => {
        const samples = buffer.getChannelData(0);
        let peak = 0;
        for (const value of samples) peak = Math.max(peak, Math.abs(value));
        const fix = peak > 0.85 ? 0.85 / peak : peak > 0 && peak < 0.3 ? 0.3 / peak : 1;
        if (fix !== 1) for (let i = 0; i < samples.length; i++) samples[i] *= fix;
        return buffer;
      }));
    }
    return ready.get(key);
  }

  const last = new Map();
  /** rate: perde, gain: kuvvet, pan: -1 sol .. 1 sağ, echo: yankı payı */
  async function play(name, { rate = 1, gain = 1, pan = 0, echo = 0.35 } = {}) {
    if (!context || muted || !(RECIPES[name] || TAPES[name]) || document.hidden || (window.View?.stage && name !== "click" && name !== "page")) return;
    // Aynı ses aynı anda üst üste binmesin.
    const now = context.currentTime;
    pan = pan || Sound.spot * 0.6;
    if (now - (last.get(name) ?? -1) < 0.03) return;
    last.set(name, now);
    const buffer = await pick(name);
    if (!buffer) return;
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = rate * (0.97 + Math.random() * 0.06);
    const level = context.createGain();
    level.gain.value = gain;
    source.connect(level);
    let end = level;
    if (pan && context.createStereoPanner) {
      end = context.createStereoPanner();
      end.pan.value = Math.max(-1, Math.min(1, pan));
      level.connect(end);
    }
    end.connect(master);
    if (echo) {
      const send = context.createGain();
      send.gain.value = echo;
      end.connect(send);
      send.connect(room);
    }
    source.start();
  }

  const SWING = { great: "heavyswing", halberd: "heavyswing", hammer: "heavyswing", mace: "heavyswing", axe: "heavyswing", smash: "heavyswing", tail: "heavyswing", fist: "heavyswing", ram: "wing", dagger: "quickswing", claw: "quickswing", berserk: "quickswing", whip: "whip", bite: null, sting: "quickswing", touch: null, lance: "swing" };
  const HIT = { axe: "axe", great: "axe", halberd: "axe", berserk: "axe", hammer: "mace", mace: "mace", fist: "thud", smash: "boulderhit", tail: "thud", ram: "thud", kick: "thud", staff: "timberhit", claw: "claw", pincer: "claw", bite: "bite", sting: "pierce", whip: "claw", spear: "pierce", pike: "pierce", lance: "pierce", dagger: "blade", boulder: "boulderhit", axethrow: "axe", flick: "blade", bow: "arrowhit", crossbow: "arrowhit", javelin: "arrowhit", gun: "pierce", net: "thud" };
  // Hangi ırk hangi kayıttan, hangi perdeyle konuşur; ilk bulunan çalınır. Listede olmayan ırkın sesi hesaplanır.
  const SPEAKS = {
    human: [["human", 1]], nomad: [["human", 1.03]], mer: [["human", 1.08]], elf: [["human", 1.12]], japan: [["japan", 1], ["human", 1.02]],
    dwarf: [["dwarf", 0.9], ["human", 0.86]], frost: [["dwarf", 0.82], ["human", 0.8]], orc: [["orc", 1]], troll: [["troll", 0.9]], goblin: [["goblin", 1.15]],
    ogre: [["troll", 0.82]], yeti: [["troll", 0.95]], oni: [["troll", 1.08], ["orc", 0.84]], undead: [["undead", 1]], drake: [["drake", 1]], beast: [["beast", 1]], monster: [["monster", 0.8]],
  };
  const HARD = { undead: "bone", wose: "timberhit", wagon: "timberhit", engine: "timberhit", drake: "scale", naga: "scale", saurian: "scale", monster: "scale" };

  // ---------------------------------------------------------------- çevre

  /** Kesintisiz dönen gürültü yatakları: [süzgeç, frekans, Q, dalgalanma hızı, dalgalanma payı, kuvvet] */
  const BEDS = {
    wind: [["bandpass", 340, 0.7, 0.09, 0.55, 0.5], ["bandpass", 760, 1.6, 0.13, 0.7, 0.16]],
    leaves: [["bandpass", 3400, 0.6, 0.17, 0.6, 0.12], ["highpass", 5600, 0.5, 0.23, 0.6, 0.045]],
    water: [["bandpass", 900, 0.6, 0.31, 0.22, 0.2], ["bandpass", 2300, 0.8, 0.47, 0.3, 0.1]],
    rain: [["highpass", 2400, 0.4, 0.07, 0.15, 0.2], ["bandpass", 800, 0.5, 0.05, 0.2, 0.14]],
    blizzard: [["bandpass", 520, 1.3, 0.16, 0.65, 0.62], ["bandpass", 1300, 2.4, 0.21, 0.8, 0.2]],
    cave: [["lowpass", 130, 0.8, 0.05, 0.4, 0.9], ["bandpass", 260, 2.5, 0.08, 0.6, 0.18]],
    lava: [["lowpass", 210, 0.9, 0.33, 0.45, 1.0]],
    crowd: [["bandpass", 420, 0.9, 0.36, 0.35, 0.4], ["bandpass", 900, 1.2, 0.51, 0.4, 0.16]],
  };
  // Kaydı olan yataklar: [kayıt, hız, kuvvet]
  const BED_TAPES = { rain: ["bed-rain", 1, 1], wind: ["bed-wind", 1, 1.5], blizzard: ["bed-wind", 1.3, 1.9], water: ["bed-water", 1, 1], lava: ["bed-lava", 0.85, 1.1], crowd: ["bed-crowd", 0.9, 1], swamp: ["bed-swamp", 1, 1] };
  const beds = {};
  let bed = null;
  /** Sonu başına karıştırılır; dönerken ek yeri duyulmaz. */
  function seamless(whole) {
    const samples = whole.getChannelData(0);
    const fade = Math.min(Math.floor(whole.sampleRate * 1.2), Math.floor(samples.length / 3));
    const length = samples.length - fade;
    const round = context.createBuffer(1, length, whole.sampleRate);
    const out = round.getChannelData(0);
    for (let i = 0; i < length; i++) {
      const share = i / fade;
      out[i] = share < 1 ? samples[i] * Math.sin(share * Math.PI / 2) + samples[length + i] * Math.cos(share * Math.PI / 2) : samples[i];
    }
    return round;
  }
  function bedOf(name) {
    if (beds[name]) return beds[name];
    const level = context.createGain();
    level.gain.value = 0;
    level.connect(master);
    beds[name] = level;
    const [file, rate, gain] = BED_TAPES[name] || [];
    if (!TAPES[file]) hum(name, level);
    else tape(file, 0).then((whole) => {
      if (!whole) return hum(name, level);
      const source = context.createBufferSource();
      source.buffer = seamless(whole);
      source.loop = true;
      source.playbackRate.value = rate;
      const part = context.createGain();
      part.gain.value = gain;
      source.connect(part);
      part.connect(level);
      source.start(0, Math.random() * source.buffer.duration);
    });
    return level;
  }
  /** Kayıtsız yatak: süzülmüş, ağır ağır dalgalanan gürültü. */
  function hum(name, level) {
    if (!BEDS[name]) return;
    if (!bed) {
      const seconds = 7;
      bed = context.createBuffer(2, context.sampleRate * seconds, context.sampleRate);
      for (let channel = 0; channel < 2; channel++) {
        const samples = bed.getChannelData(channel);
        for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      }
    }
    for (const [kind, frequency, q, speed, depth, gain] of BEDS[name]) {
      const source = context.createBufferSource();
      source.buffer = bed;
      source.loop = true;
      const filter = context.createBiquadFilter();
      filter.type = kind;
      filter.frequency.value = frequency;
      filter.Q.value = q;
      const part = context.createGain();
      part.gain.value = gain;
      const wave = context.createOscillator();
      wave.frequency.value = speed;
      const swell = context.createGain();
      swell.gain.value = gain * depth;
      wave.connect(swell);
      swell.connect(part.gain);
      source.connect(filter);
      filter.connect(part);
      part.connect(level);
      source.start(0, Math.random() * 6);
      wave.start();
    }
  }

  // Ara sıra duyulanlar: kuş, cırcır böceği, kurbağa, damla, baykuş, kurt, uzak kılıç.
  Object.assign(RECIPES, {
    bird: [0.9, 5, (s) => { const base = s.vary(3300, 0.3); const count = 2 + Math.floor(Math.random() * 4); for (let i = 0; i < count; i++) s.tone("sine", base * (1 + Math.random() * 0.25), base * (0.85 + Math.random() * 0.5), 0.07 + Math.random() * 0.07, 0.16, i * 0.13, 0.01); }],
    cricket: [0.9, 3, (s) => { const f = s.vary(4300, 0.08); for (let i = 0; i < 12; i++) s.tone("sine", f, f, 0.028, 0.08, i * 0.045 + (i > 5 ? 0.16 : 0), 0.006); }],
    owl: [1.4, 1, (s) => { s.tone("sine", 390, 370, 0.24, 0.2, 0, 0.06); s.tone("sine", 395, 360, 0.5, 0.22, 0.42, 0.08); }],
    frog: [0.6, 3, (s) => { const f = s.vary(170, 0.2); for (let i = 0; i < 7; i++) s.tone("sawtooth", f, f * 0.9, 0.03, 0.12, i * 0.04, 0.004); }],
    drip: [0.4, 3, (s) => { s.tone("sine", s.vary(1100, 0.25), 1900, 0.06, 0.3, 0, 0.002); s.tone("sine", s.vary(1500, 0.25), 2300, 0.05, 0.12, 0.09, 0.002); }],
    bubble: [0.4, 3, (s) => { s.tone("sine", s.vary(120, 0.3), 320, 0.14, 0.6, 0, 0.02); s.hiss("lowpass", 500, 200, 1, 0.14, 0.3, 0.1); }],
    gull: [0.8, 2, (s) => { [0, 0.24, 0.45].forEach((at) => { s.tone("sawtooth", s.vary(1500), 1050, 0.17, 0.05, at, 0.03); s.tone("sine", 1560, 1090, 0.17, 0.12, at, 0.03); }); }],
    wolf: [2.2, 1, (s) => { s.throat({ pitch: 330, bend: [0.75, 1.25, 1.28, 1.2, 0.85], length: 2.0, gain: 0.3, vowel: [500, 900, 2300], breath: 0.12, attack: 0.3 }); }],
    clash: [0.8, 4, (s) => { s.metal(s.vary(1300, 0.35), 0.3, 0.12); s.metal(s.vary(1500, 0.35), 0.25, 0.08, 0.1 + Math.random() * 0.3); }],
  });

  let scene = {};
  let nextBird = 0;
  const near = (value) => Math.max(0, Math.min(1, value));
  /**
   * Kameranın baktığı yer değişince çağrılır. Alanlar 0..1: forest, water, swamp, cave, lava, sand, crowd; night ve weather.
   */
  function ambient(next) {
    if (!context) return;
    scene = next;
    const quiet = muted || document.hidden || !next.on;
    const wet = next.weather === "rain";
    const goal = {
      wind: 0.10 + 0.16 * near(next.open ?? 0) + (next.weather === "sand" ? 0.45 : next.weather === "ash" ? 0.12 : 0) + 0.2 * near(next.sand || 0),
      leaves: near(next.forest || 0) * 1.1, water: near((next.water || 0) * 1.5) * 0.9, rain: wet ? 0.9 : 0, blizzard: next.weather === "snow" ? 0.45 : 0,
      cave: next.cave ? 0.55 : 0, lava: near((next.lava || 0) * 2) * 0.55, crowd: near(next.crowd || 0) * 0.42,
      swamp: next.weather === "snow" ? 0 : near((next.swamp || 0) * 1.6) * 0.5,
    };
    for (const [name, value] of Object.entries(goal)) {
      if (!beds[name] && (value === 0 || quiet)) continue;
      bedOf(name).gain.setTargetAtTime(quiet ? 0 : value * ambience * (0.55 + 0.45 * near(next.close ?? 0.5)), context.currentTime, 0.9);
    }
  }
  function chatter() {
    if (!context || muted || document.hidden || !scene.on || ambience <= 0) return;
    const now = performance.now();
    if (now < nextBird) return;
    nextBird = now + 900 + Math.random() * 3800;
    const list = [];
    const put = (name, weight, gain) => { if (weight > 0) list.push([name, weight, gain]); };
    const wet = ["rain", "sand", "snow", "ash"].includes(scene.weather);
    if (!scene.cave && !wet) {
      if (scene.night) {
        put("cricket", 1 + (scene.forest || 0) * 3, 0.5);
        put("owl", (scene.forest || 0) * 1.4, 0.7);
        put("wolf", 0.12, 0.35);
      } else {
        put("bird", 0.4 + (scene.forest || 0) * 5, 0.7);
        put("gull", (scene.water || 0) > 0.35 ? 0.7 : 0, 0.45);
      }
    }
    put("frog", (scene.swamp || 0) * 4, 0.6);
    put("drip", scene.cave ? 2 : 0, 0.8);
    put("bubble", (scene.lava || 0) * 6, 0.7);
    put("clash", (scene.crowd || 0) * 2.2, 0.35);
    if (scene.weather === "rain") put("thunder", 0.22, 0.35);
    const total = list.reduce((sum, [, weight]) => sum + weight, 0);
    let roll = Math.random() * Math.max(total, 3);
    const chosen = list.find(([, weight]) => (roll -= weight) <= 0);
    if (chosen) play(chosen[0], { gain: chosen[2] * ambience, pan: Math.random() * 1.6 - 0.8, rate: 0.9 + Math.random() * 0.2, echo: 0.9 });
  }
  setInterval(chatter, 450);

  const Sound = window.Sound = {
    /** Sesin ekrandaki yeri: -1 sol, 1 sağ. Görüntü her darbede ve adımda yazar. */
    spot: 0,
    /** Seçilen birimin üstündekiler kıpırdar. */
    gear(type) {
      const E = window.Engine;
      const beast = ["beast", "monster", "wolf", "bat", "kami", "gryphon", "yeti", "troll", "ogre", "drake", "wose"].includes(type.race);
      const plated = (type.resist?.blade ?? E.MOVETYPE[type.move].resist.blade) >= 15;
      play(beast ? "gear-beast" : plated ? "gear-metal" : "gear-cloth", { gain: 0.5, echo: 0.1 });
    },
    start, play, ambient, RECIPES, render: (name, version = 0) => render(name, version),
    /** Silah havada: üslubuna göre ıslık. */
    swing(style, giant) {
      const name = style in SWING ? SWING[style] : "swing";
      if (name) play(name, { rate: giant ? 0.7 : 1 });
    },
    /** Vuruş yerini buldu: silahın sesi, sonra gövdenin sesi. */
    hit(weapon, style, race, strong, plated = false) {
      const magic = { fireball: "fire", breath: "fire", firearrow: "fire", holy: "holy", frost: "ice", shadow: "dark", vine: "vines", gaze: "dark", foxfire: "fire", web: "vines", water: "water", star: "holy" }[weapon.anim];
      const name = magic || (weapon.type === "fire" ? "fire" : HIT[style] || "blade");
      play(name, { rate: strong ? 0.86 : 1, gain: strong ? 1.15 : 0.95 });
      if (HARD[race] && !magic) play(HARD[race], { gain: 0.6 });
      else if (!magic && plated && ["blade", "pierce"].includes(weapon.type)) play("bladearmor", { gain: 0.6, rate: weapon.type === "pierce" ? 1.2 : 1 });
      else if (style === "sword" && Math.random() < 0.3) play("bladearmor", { gain: 0.5 });
      if (strong) play("sub", { gain: 0.9, echo: 0.1 });
    },
    parry(style) { play(style === "staff" ? "woodparry" : "parry", { gain: 0.8 }); },
    cast(anim) { play(`cast-${anim}`, { gain: 0.8 }); },
    release(style, anim) {
      if (style === "scream" || style !== "twirl") play(`release-${style}`, { gain: style === "gun" ? 1.1 : 0.9 });
      else play("release-push");
      if (anim === "firearrow") play("cast-fireball", { gain: 0.4, rate: 1.4 });
    },
    voice(race, kind, tone = 1) {
      const gain = kind === "attack" ? 0.55 : 0.75;
      for (const [who, pitch] of SPEAKS[race] || []) {
        if (TAPES[`voice-${who}-${kind}`]) return play(`voice-${who}-${kind}`, { rate: tone * pitch, gain });
      }
      play(`voice-${VOICES[race] ? race : "human"}-${kind}`, { rate: tone, gain });
    },
    get muted() { return muted; },
    set muted(value) {
      muted = value;
      ambient(scene);
    },
    get volume() { return volume; },
    set volume(value) {
      volume = Math.max(0, Math.min(1, value));
      if (master) master.gain.setTargetAtTime(LOUDEST * volume, context.currentTime, 0.03);
    },
    get ambience() { return ambience; },
    set ambience(value) {
      ambience = Math.max(0, Math.min(1, value));
      ambient(scene);
    },
  };
})();
