// Ses dosyası kullanmadan, WebAudio ile üretilen küçük efektler.
(function () {
  "use strict";
  let context = null;
  let output = null;
  let muted = false;

  function start() {
    if (context) return;
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    context = new Audio();
    output = context.createGain();
    output.gain.value = 0.32;
    output.connect(context.destination);
  }

  function envelope(volume, at, length) {
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(volume, at + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    gain.connect(output);
    return gain;
  }

  function tone(type, from, to, length, volume, delay = 0) {
    const at = context.currentTime + delay;
    const oscillator = context.createOscillator();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, at);
    oscillator.frequency.exponentialRampToValueAtTime(to, at + length);
    oscillator.connect(envelope(volume, at, length));
    oscillator.start(at);
    oscillator.stop(at + length + 0.02);
  }

  function hiss(filterType, frequency, q, length, volume, delay = 0) {
    const at = context.currentTime + delay;
    const buffer = context.createBuffer(1, Math.ceil(context.sampleRate * length), context.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    source.connect(filter);
    filter.connect(envelope(volume, at, length));
    source.start(at);
  }

  const chord = (notes, gap, length, volume, type = "triangle") =>
    notes.forEach((note, i) => tone(type, note, note, length, volume, i * gap));

  const EFFECTS = {
    click: () => tone("triangle", 620, 480, 0.06, 0.2),
    step: () => hiss("lowpass", 420, 1, 0.09, 0.3),
    bow: () => { tone("sawtooth", 240, 90, 0.12, 0.18); hiss("highpass", 2600, 1, 0.13, 0.12, 0.02); },
    whoosh: () => hiss("bandpass", 900, 1.5, 0.3, 0.4),
    magic: () => { tone("sine", 320, 1100, 0.35, 0.22); tone("sine", 480, 1500, 0.35, 0.12, 0.05); },
    blade: () => { hiss("bandpass", 4200, 5, 0.16, 0.7); tone("square", 1900, 1250, 0.12, 0.07); hiss("lowpass", 500, 1, 0.12, 0.5); },
    thud: () => { tone("sine", 150, 45, 0.2, 0.75); hiss("lowpass", 700, 1, 0.12, 0.5); },
    arrowhit: () => { tone("sine", 210, 70, 0.13, 0.5); hiss("bandpass", 1500, 2, 0.07, 0.4); },
    miss: () => hiss("bandpass", 1700, 2, 0.16, 0.22),
    death: () => { tone("sawtooth", 220, 55, 0.55, 0.22); hiss("lowpass", 360, 1, 0.4, 0.4, 0.12); },
    wing: () => hiss("lowpass", 650, 1, 0.14, 0.32),
    gun: () => { hiss("lowpass", 1500, 0.7, 0.35, 1.1); tone("sine", 120, 38, 0.3, 0.8); },
    power: () => { tone("sawtooth", 110, 220, 0.7, 0.16); chord([330, 494, 659], 0.08, 0.6, 0.18); },
    swing: () => hiss("bandpass", 1300, 1.2, 0.17, 0.3),
    fire: () => { hiss("lowpass", 900, 0.8, 0.5, 0.9); hiss("bandpass", 2400, 1, 0.3, 0.25, 0.05); tone("sine", 90, 40, 0.35, 0.5); },
    ice: () => { hiss("highpass", 5200, 2, 0.3, 0.35); chord([1760, 2349, 2793], 0.03, 0.3, 0.09, "sine"); },
    breath: () => { hiss("lowpass", 700, 0.6, 0.75, 1.1); hiss("bandpass", 1600, 0.8, 0.6, 0.4); },
    roar: () => { tone("sawtooth", 130, 42, 1.3, 0.4); tone("sawtooth", 97, 35, 1.4, 0.35, 0.05); hiss("lowpass", 520, 1, 1.2, 0.8); },
    capture: () => chord([523, 659, 784], 0.07, 0.24, 0.2),
    recruit: () => chord([392, 523], 0.09, 0.28, 0.22),
    levelup: () => chord([523, 659, 784, 1047], 0.09, 0.42, 0.22),
    turn: () => { tone("sine", 392, 390, 1.1, 0.3); tone("sine", 987, 984, 0.7, 0.09); },
    win: () => chord([392, 523, 659, 784, 1047], 0.15, 0.8, 0.24),
    lose: () => chord([392, 349, 311, 261], 0.22, 0.9, 0.24),
  };

  window.Sound = {
    start,
    play(name) {
      if (!context || muted) return;
      EFFECTS[name]?.();
    },
    toggle() {
      muted = !muted;
      return muted;
    },
  };
})();
