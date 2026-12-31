"""Oyunun müziklerini besteler ve WAV olarak yazar: python kaynak/muzik.py [klasör]

Hazır kayıt ya da örnek ses kullanılmaz; notalar da enstrümanlar da bu dosyadadır.
Gereken: numpy, scipy. MP3'e çevirme: node kaynak/muzik_mp3.js [klasör]
"""
import sys
import wave
from functools import lru_cache
from pathlib import Path

import numpy as np
from scipy.signal import butter, fftconvolve, lfilter, sosfilt

SR = 44100
STEPS = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}


def midi(name):
    """'C#4' -> 61, 'Bb3' -> 58"""
    shift = name.count("#") - name[1:].count("b")
    return 12 * (int(name[-1]) + 1) + STEPS[name[0]] + shift


def hertz(note):
    return 440.0 * 2 ** ((note - 69) / 12)


def times(seconds):
    return np.arange(int(seconds * SR)) / SR


def band(kind, cut, order=2):
    return butter(order, cut, kind, fs=SR, output="sos")


def envelope(length, attack, release, hold=1.0, decay=0.0, sustain=1.0):
    """length nota süresi, release onun üstüne eklenen sönme."""
    t = times(length + release)
    rise = np.clip(t / max(attack, 1e-4), 0, 1)
    rise = rise * rise * (3 - 2 * rise)
    fall = sustain + (1 - sustain) * np.exp(-np.maximum(0, t - attack) / decay) if decay else 1.0
    end = np.clip(1 - (t - length) / release, 0, 1)
    return hold * rise * fall * end * end


def saw(frequency):
    """Kenarı yumuşatılmış testere dişi (polyBLEP); frequency örnek örnek hertz."""
    step = frequency / SR
    phase = np.cumsum(step) % 1.0
    out = 2 * phase - 1
    low = phase < step
    x = phase[low] / step[low]
    out[low] -= 2 * x - x * x - 1
    high = phase > 1 - step
    x = (phase[high] - 1) / step[high]
    out[high] -= x * x + 2 * x + 1
    return out


# ---------------------------------------------------------------- enstrümanlar

@lru_cache(maxsize=None)
def pluck(note, length, bright, seed=0):
    """Telli çalgı (Karplus-Strong): ut, arp ve kopuz."""
    rng = np.random.default_rng(note * 31 + seed)
    f = hertz(note)
    count = int((length + 1.2) * SR)
    period = SR / f - 0.5
    whole = int(period)
    part = period - whole
    noise = rng.uniform(-1, 1, whole)
    noise = lfilter([bright], [1, -(1 - bright)], noise)
    # Telin çekildiği yer: köprüye yakınlık bazı doğuşkanları yok eder.
    noise = noise - 0.8 * np.roll(noise, whole // 5)
    drive = np.zeros(count)
    drive[:whole] = noise / (np.abs(noise).max() + 1e-9)
    keep = 0.5 ** (1 / (f * (0.55 + 90 / f)))
    taps = np.convolve([1 - part, part], [0.5, 0.5]) * keep
    feedback = np.zeros(whole + 3)
    feedback[0] = 1
    feedback[whole:whole + 3] -= taps
    out = lfilter([1], feedback, drive)
    t = np.arange(count) / SR
    return out * np.clip((length + 1.2 - t) / 1.0, 0, 1)


def lute(note, length, seed=0):
    body = pluck(note, max(length, 0.5), 0.55, seed)
    return 1.05 * body + 0.8 * sosfilt(band("bandpass", [170, 420]), body)


def harp(note, length, seed=0):
    return 0.95 * pluck(note, max(length, 1.6), 0.28, seed)


def vibrato(t, rate, depth, delay, phase):
    return 2 ** (depth / 1200 * np.clip((t - delay) / 0.5, 0, 1) * np.sin(2 * np.pi * rate * t + phase))


def strings(note, length, seed=0, attack=0.16, dark=1.0):
    """Beş kişilik yaylı grubu: hafif akortsuz, ayrı ayrı titreyen testere dişleri."""
    rng = np.random.default_rng(note * 7 + seed)
    shape = envelope(length, min(attack, length * 0.5), 0.38)
    t = np.arange(len(shape)) / SR
    f = hertz(note)
    out = np.zeros((2, len(shape)))
    for k in range(5):
        tune = 2 ** (rng.normal(0, 6) / 1200)
        voice = saw(f * tune * vibrato(t, rng.uniform(4.6, 5.8), rng.uniform(6, 12), 0.2, rng.uniform(0, 6)))
        pan = (k - 2) / 5
        out[0] += voice * (0.5 - pan)
        out[1] += voice * (0.5 + pan)
    top = min(6500, 900 + f * 4.2) * dark
    out = sosfilt(band("lowpass", top), out, axis=1)
    out = sosfilt(band("highpass", min(180, f * 0.8), 1), out, axis=1)
    return 0.3 * out * shape


def spiccato(note, length, seed=0):
    """Kısa, sert yay: savaş parçasının koşan altlığı."""
    tone = strings(note, 0.09, seed, attack=0.012, dark=0.8)
    return 1.5 * tone * np.exp(-np.arange(tone.shape[1]) / SR / 0.13)


def horn(note, length, seed=0, power=0.6):
    """Korno: nefes güçlendikçe parlayan ses."""
    rng = np.random.default_rng(note * 13 + seed)
    shape = envelope(length, min(0.09, length * 0.4), 0.22, decay=0.5, sustain=0.82)
    t = np.arange(len(shape)) / SR
    f = hertz(note)
    out = np.zeros(len(shape))
    for _ in range(2):
        glide = 2 ** (-35 / 1200 * np.exp(-t / 0.035))
        out += saw(f * glide * 2 ** (rng.normal(0, 4) / 1200) * vibrato(t, 4.9, 7, 0.45, rng.uniform(0, 6)))
    soft = sosfilt(band("lowpass", min(3800, 500 + f * 1.3)), out)
    loud = sosfilt(band("lowpass", min(6500, 900 + f * 4.5)), out)
    return 0.34 * shape * (soft * (1 - power * shape) + loud * power * shape)


def ney(note, length, seed=0):
    """Ney: az doğuşkan, nefes sesi ve geç başlayan geniş titreşim."""
    rng = np.random.default_rng(note * 17 + seed)
    shape = envelope(length, min(0.11, length * 0.4), 0.2)
    t = np.arange(len(shape)) / SR
    f = hertz(note) * vibrato(t, 5.1, 20, 0.35, rng.uniform(0, 6)) * 2 ** (-60 / 1200 * np.exp(-t / 0.05))
    phase = 2 * np.pi * np.cumsum(f) / SR
    tone = np.sin(phase) + 0.34 * np.sin(2 * phase + 0.4) + 0.2 * np.sin(3 * phase) + 0.05 * np.sin(4 * phase)
    centre = hertz(note)
    breath = sosfilt(band("bandpass", [centre * 0.9, min(9000, centre * 3.2)]), rng.normal(0, 1, len(t)))
    puff = 1 + 2.2 * np.exp(-t / 0.05)
    return 0.42 * shape * (tone * (1 + 0.1 * np.sin(2 * np.pi * 5.1 * t)) + 0.09 * breath * puff)


def choir(note, length, seed=0):
    """'Aa' diyen koro: testere dişi, insan sesinin formantlarından geçer."""
    rng = np.random.default_rng(note * 23 + seed)
    shape = envelope(length, min(0.45, length * 0.4), 0.7)
    t = np.arange(len(shape)) / SR
    out = np.zeros((2, len(shape)))
    for k in range(6):
        tune = 2 ** (rng.normal(0, 9) / 1200)
        voice = saw(hertz(note) * tune * vibrato(t, rng.uniform(4.4, 6), rng.uniform(12, 22), 0.25, rng.uniform(0, 6)))
        pan = rng.uniform(-0.4, 0.4)
        out[0] += voice * (0.5 - pan)
        out[1] += voice * (0.5 + pan)
    mix = np.zeros_like(out)
    for centre, width, gain in [(640, 130, 1.0), (1060, 170, 0.62), (2500, 320, 0.2), (3300, 420, 0.1)]:
        mix += gain * sosfilt(band("bandpass", [centre - width, centre + width]), out, axis=1)
    mix += 0.22 * sosfilt(band("lowpass", 420), out, axis=1)
    return 0.4 * mix * shape


def bass(note, length, seed=0):
    """Viyolonsel ve kontrbas birlikte."""
    low = strings(note, length, seed, attack=0.1, dark=0.55)
    shape = envelope(length, 0.06, 0.38)
    deep = np.sin(2 * np.pi * hertz(note) * np.arange(len(shape)) / SR)
    return low * 1.1 + 0.3 * deep * shape


def bell(note, length, seed=0):
    t = times(length + 2.5)
    f = hertz(note)
    parts = [(0.5, 0.5, 2.2), (1, 1, 1.6), (1.19, 0.45, 1.1), (1.5, 0.35, 0.9), (2, 0.5, 0.8), (2.74, 0.25, 0.5), (4.1, 0.12, 0.25)]
    return 0.3 * sum(g * np.sin(2 * np.pi * f * r * t) * np.exp(-t / d) for r, g, d in parts) * np.clip(t / 0.003, 0, 1)


@lru_cache(maxsize=None)
def drum(kind, seed=0):
    rng = np.random.default_rng(seed + 5)
    if kind == "taiko":
        t = times(1.4)
        sweep = 52 + 46 * np.exp(-t / 0.045)
        skin = np.sin(2 * np.pi * np.cumsum(sweep) / SR) * np.exp(-t / 0.2)
        slap = sosfilt(band("bandpass", [140, 1700]), rng.normal(0, 1, len(t))) * np.exp(-t / 0.032)
        return np.tanh(1.4 * skin + 1.3 * slap) * 0.85
    if kind == "dum":
        t = times(0.7)
        sweep = 82 + 40 * np.exp(-t / 0.03)
        skin = np.sin(2 * np.pi * np.cumsum(sweep) / SR) * np.exp(-t / 0.17)
        return 0.85 * skin + 0.35 * sosfilt(band("bandpass", [180, 900]), rng.normal(0, 1, len(t))) * np.exp(-t / 0.02)
    if kind == "tek":
        t = times(0.3)
        ring = sum(np.sin(2 * np.pi * f * t) * g for f, g in [(410, 0.5), (655, 0.35), (930, 0.2)]) * np.exp(-t / 0.05)
        return 0.5 * ring + 0.6 * sosfilt(band("bandpass", [1500, 6000]), rng.normal(0, 1, len(t))) * np.exp(-t / 0.018)
    if kind == "zil":
        t = times(0.16)
        return 0.4 * sosfilt(band("highpass", 6500), rng.normal(0, 1, len(t))) * np.exp(-t / 0.03) * np.clip(t / 0.012, 0, 1)
    if kind == "dalga":
        t = times(3.6)
        swell = np.where(t < 2.4, (t / 2.4) ** 2.6, np.exp(-(t - 2.4) / 0.42))
        return 0.42 * sosfilt(band("bandpass", [2600, 12000]), rng.normal(0, 1, len(t))) * swell
    raise ValueError(kind)


# ---------------------------------------------------------------- masa

class Song:
    """Notaları vuruş cinsinden alır, kanallara yerleştirir, sonunda karıştırır."""

    def __init__(self, bpm, beats, tail=5.0, seed=1):
        self.beat = 60 / bpm
        self.size = int((beats * self.beat + tail) * SR)
        self.dry = np.zeros((2, self.size))
        self.send = np.zeros((2, self.size))
        self.rng = np.random.default_rng(seed)
        self.count = 0

    def put(self, sound, at, gain=1.0, pan=0.0, wet=0.3, human=0.008):
        """at vuruş; human saniye cinsinden insan kusuru."""
        start = int(max(0, at * self.beat + self.rng.normal(0, human)) * SR)
        if start >= self.size:
            return
        if sound.ndim == 1:
            angle = (pan + 1) * np.pi / 4
            sound = np.stack([sound * np.cos(angle), sound * np.sin(angle)]) * 1.2
        else:
            sound = sound * np.array([[1 - max(0, pan)], [1 + min(0, pan)]])
        sound = sound[:, :self.size - start] * gain * self.rng.uniform(0.92, 1.05)
        self.dry[:, start:start + sound.shape[1]] += sound
        self.send[:, start:start + sound.shape[1]] += sound * wet

    def play(self, voice, at, notes, gain, pan=0.0, wet=0.3, shift=0, legato=1.0, **extra):
        """notes: 'D4:1 A4:2 -:1' gibi. Bittiği vuruşu döndürür."""
        for item in notes.split():
            name, length = item.split(":")
            length = float(length)
            if name != "-":
                self.count += 1
                self.put(voice(midi(name) + shift, length * self.beat * legato, self.count, **extra), at, gain, pan, wet)
            at += length
        return at

    def chord(self, voice, at, names, length, gain, wet=0.35, pan=0.0, **extra):
        for name in names.split():
            self.count += 1
            self.put(voice(midi(name), length * self.beat, self.count, **extra), at, gain, pan, wet)

    def beat_line(self, at, pattern, step, gain, wet=0.25):
        """'D' davul, 'd' hafif davul, 'T' tek, 't' hafif tek, 'O' taiko, 'o' hafif taiko, 'z' zil, '.' boş."""
        table = {"D": ("dum", 1), "d": ("dum", 0.5), "T": ("tek", 0.9), "t": ("tek", 0.4), "O": ("taiko", 1), "o": ("taiko", 0.5), "z": ("zil", 0.7)}
        for i, mark in enumerate(pattern):
            if mark in table:
                kind, power = table[mark]
                self.put(drum(kind, i % 3), at + i * step, gain * power, {"tek": 0.25, "zil": -0.35}.get(kind, 0), wet, 0.004)

    def finish(self, room=2.4, wet=1.0, level=-17.0):
        t = times(room * 1.4)
        rng = np.random.default_rng(99)
        reply = rng.normal(0, 1, (2, len(t)))
        dull = sosfilt(band("lowpass", 1800), reply, axis=1)
        reply = 0.45 * reply * np.exp(-t / (room * 0.09)) + dull * np.exp(-t / (room * 0.19))
        reply = sosfilt(band("highpass", 160), reply, axis=1)
        reply = np.concatenate([np.zeros((2, int(0.022 * SR))), reply], axis=1)
        reply /= np.sqrt((reply ** 2).sum(axis=1, keepdims=True))
        space = np.stack([fftconvolve(self.send[i], reply[i])[:self.size] for i in range(2)])
        mix = sosfilt(band("highpass", 32), self.dry + wet * space, axis=1)
        # Yüksek yerleri yavaşça bastıran basit sıkıştırıcı, sonra yumuşak tavan.
        power = lfilter([1 - 0.9998], [1, -0.9998], (mix ** 2).mean(axis=0))
        loud = np.sqrt(power + 1e-12)
        middle = np.sqrt((mix ** 2).mean())
        mix = mix / np.maximum(1, loud / (1.3 * middle)) ** 0.45
        mix *= 10 ** (level / 20) / np.sqrt((mix ** 2).mean())
        mix = np.where(np.abs(mix) > 0.6, np.sign(mix) * (0.6 + 0.35 * np.tanh((np.abs(mix) - 0.6) / 0.35)), mix)
        fade = np.clip((self.size - np.arange(self.size)) / (2.0 * SR), 0, 1)
        return mix * fade


CHORDS = {
    "Dm": "D3 A3 D4 F4", "Bb": "Bb2 F3 D4 F4", "F": "F3 A3 C4 F4", "C": "C3 G3 C4 E4", "Gm": "G2 G3 Bb3 D4", "A": "A2 E3 A3 C#4", "Am": "A2 E3 A3 C4",
    "G": "G2 G3 B3 D4", "D": "D3 A3 D4 F#4", "Em": "E3 G3 B3 E4", "E": "E3 G#3 B3 E4", "Eb": "Eb3 G3 Bb3 Eb4",
}


def root(name, octave):
    return ("Bb" if name == "Bb" else "Eb" if name == "Eb" else name[0]) + str(octave)


# ---------------------------------------------------------------- 1. Üç Sancak (ana menü)

def three_banners():
    """Re minör, 84 vuruş. Tek ut başlar, her dönüşte bir sancak daha katılır."""
    s = Song(84, 52 * 4, seed=11)
    tune = "D4:1 A4:2 G4:.5 F4:.5 F4:1.5 G4:.5 D4:2 A4:1 C5:2 Bb4:.5 A4:.5 G4:3 E4:1 Bb4:1.5 A4:.5 G4:1 Bb4:1 A4:2 F4:1 D4:1 "
    half = tune + "E4:1.5 F4:.5 G4:1 E4:1 A4:4"
    full = tune + "G4:1 F4:1 E4:1 C#4:1 D4:4"
    bridge = "C5:1.5 D5:.5 C5:1 A4:1 G4:1 C5:1 E5:2 F5:1.5 E5:.5 D5:1 A4:1 D5:3 C5:1 C5:1.5 D5:.5 F5:1 C5:1 Bb4:1 D5:1 G5:2 F5:1 E5:1 C#5:1 E5:1 D5:4"
    first = ["Dm", "Bb", "F", "C", "Gm", "Dm", "A", "A"]
    second = first[:6] + ["A", "Dm"]
    third = ["F", "C", "Dm", "Bb", "F", "Gm", "A", "Dm"]

    def arpeggio(bar, chords, gain):
        for i, name in enumerate(chords):
            a, b, c, d = CHORDS[name].split()
            s.play(lute, (bar + i) * 4, f"{a}:.5 {b}:.5 {c}:.5 {d}:.5 {c}:.5 {b}:.5 {c}:.5 {b}:.5", gain, -0.35, 0.25)

    def ground(bar, chords, gain, pads=0.0, voices=0.0):
        for i, name in enumerate(chords):
            at = (bar + i) * 4
            s.play(bass, at, f"{root(name, 2)}:4", gain, 0.1, 0.2, legato=0.98)
            if pads:
                s.chord(strings, at, CHORDS[name], 4, pads)
            if voices:
                s.chord(choir, at, CHORDS[name], 4, voices, 0.55)

    s.play(bass, 0, "D2:16", 0.35)
    arpeggio(0, ["Dm", "Dm", "Bb", "A"], 0.5)
    for bar in range(2, 4):
        s.beat_line(bar * 4, "D...d.t.", 0.5, 0.3)

    arpeggio(4, first, 0.42)
    s.play(ney, 16, half, 0.36, 0.15, 0.5, legato=0.96)
    ground(4, first, 0.3)
    for bar in range(4, 12):
        s.beat_line(bar * 4, "D..td.t.", 0.5, 0.32)

    arpeggio(12, second, 0.36)
    s.play(horn, 48, full, 0.46, -0.15, 0.4, legato=0.95, power=0.45)
    ground(12, second, 0.36, pads=0.2)
    for bar in range(12, 20):
        s.beat_line(bar * 4, "D.ttd.tt", 0.5, 0.4)
    s.put(drum("dalga"), 80 - 2.4 / s.beat, 0.4, wet=0.4)

    s.play(strings, 80, bridge, 0.5, 0.1, 0.4, legato=0.97, attack=0.09)
    s.play(ney, 80, bridge, 0.16, -0.2, 0.5, legato=0.96)
    ground(20, third, 0.42, pads=0.18, voices=0.16)
    arpeggio(20, third, 0.26)
    for bar in range(20, 28):
        s.beat_line(bar * 4, "O.ttd.tT", 0.5, 0.42)

    s.play(lute, 112, "D4:1 F4:.5 E4:.5 D4:1 A3:1 Bb3:1 D4:.5 C4:.5 Bb3:1 F3:1 G3:1 Bb3:.5 A3:.5 G3:1 D4:1 C#4:1 E4:1 A3:2", 0.72, 0.1, 0.35)
    ground(28, ["Dm", "Bb", "Gm", "A"], 0.24, pads=0.1)
    s.put(drum("dalga"), 128 - 2.4 / s.beat, 0.62, wet=0.4)

    s.play(horn, 128, full, 0.5, -0.2, 0.4, legato=0.95, power=0.75)
    s.play(strings, 128, full, 0.42, 0.2, 0.4, shift=12, legato=0.98, attack=0.08)
    ground(32, second, 0.48, pads=0.22, voices=0.2)
    arpeggio(32, second, 0.26)
    for bar in range(32, 40):
        s.beat_line(bar * 4, "O.tTo.tT", 0.5, 0.55)
        s.beat_line(bar * 4, "z.z.z.z.", 0.5, 0.2)

    s.play(horn, 160, bridge, 0.5, -0.2, 0.4, shift=-12, legato=0.95, power=0.8)
    s.play(strings, 160, bridge, 0.5, 0.15, 0.4, legato=0.98, attack=0.08)
    s.play(choir, 160, bridge, 0.24, 0.0, 0.6)
    ground(40, third, 0.5, pads=0.2, voices=0.16)
    for bar in range(40, 48):
        s.beat_line(bar * 4, "O.tTo.OT" if bar % 4 == 3 else "O.tTo.tT", 0.5, 0.6)
        s.beat_line(bar * 4, "zzz.zzz.", 0.5, 0.2)

    arpeggio(48, ["Dm", "Bb", "A"], 0.44)
    s.play(ney, 192, "D4:1 A4:2 G4:.5 F4:.5 F4:1.5 G4:.5 D4:2 E4:2 C#4:2 D4:4", 0.32, 0.15, 0.55)
    ground(48, ["Dm", "Bb", "A", "Dm"], 0.3, pads=0.1)
    s.chord(lute, 204, "D3 A3 D4 F4 A4", 4, 0.4)
    return s.finish(level=-18)


# ---------------------------------------------------------------- 2. Yol Türküsü (gündüz)

def road_song():
    """La doryen, altı sekizlik. Yürüyüş havası: ney, kopuz ve hafif davul."""
    s = Song(222, 72 * 6, seed=22)
    verse = ("A4:2 C5:1 B4:2 A4:1 E5:3 D5:2 C5:1 B4:2 C5:1 D5:2 B4:1 G4:3 B4:3 "
             "A4:2 B4:1 C5:2 D5:1 D5:2 E5:1 F#5:2 D5:1 E5:2 D5:1 B4:2 G4:1 A4:6")
    chorus = ("E5:3 G5:3 D5:2 E5:1 D5:2 B4:1 C5:2 B4:1 A4:2 C5:1 B4:3 E4:3 "
              "A4:2 C5:1 F5:3 E5:2 D5:1 C5:2 E5:1 D5:2 C5:1 B4:2 G4:1 A4:6")
    calm = "E4:6 G4:3 B4:3 A4:6 C5:3 A4:3 B4:4 C5:2 D5:3 B4:3 C5:3 B4:3 A4:6"
    v_chords = ["Am", "Am", "G", "G", "Am", "D", "G", "Am"]
    c_chords = ["C", "G", "Am", "Em", "F", "C", "G", "Am"]
    q_chords = ["Am", "Em", "F", "F", "G", "G", "Am", "Am"]

    def strum(bar, chords, gain):
        for i, name in enumerate(chords):
            a, b, c, d = CHORDS[name].split()
            s.play(lute, (bar + i) * 6, f"{a}:1 {c}:1 {d}:1 {b}:1 {c}:1 {d}:1", gain, -0.3, 0.2)

    def low(bar, chords, gain):
        for i, name in enumerate(chords):
            s.play(bass, (bar + i) * 6, f"{root(name, 2)}:3 {root(name, 2)}:3", gain, 0.05, 0.15, legato=0.8)

    def pads(bar, chords, gain, voice=strings):
        for i, name in enumerate(chords):
            s.chord(voice, (bar + i) * 6, CHORDS[name], 6, gain)

    def drums(bar, bars, pattern, gain):
        for i in range(bars):
            s.beat_line((bar + i) * 6, pattern, 1, gain)

    strum(0, ["Am"] * 4, 0.5)
    drums(2, 2, "D.tD.t", 0.26)
    strum(4, v_chords, 0.42)
    s.play(ney, 24, verse, 0.34, 0.15, 0.4, legato=0.95)
    low(4, v_chords, 0.26)
    drums(4, 8, "D.tDtt", 0.32)
    strum(12, v_chords, 0.38)
    s.play(strings, 72, verse, 0.42, 0.15, 0.35, legato=0.95, attack=0.05)
    s.play(lute, 72, verse, 0.34, -0.1, 0.3)
    low(12, v_chords, 0.32)
    drums(12, 8, "D.tDtT", 0.38)
    strum(20, c_chords, 0.36)
    s.play(ney, 120, chorus, 0.34, 0.2, 0.4, legato=0.95)
    s.play(strings, 120, chorus, 0.3, -0.1, 0.4, shift=-12, legato=0.97, attack=0.06)
    low(20, c_chords, 0.36)
    pads(20, c_chords, 0.13)
    drums(20, 8, "DztDzT", 0.42)

    for i, name in enumerate(q_chords):
        a, b, c, d = CHORDS[name].split()
        s.play(harp, (28 + i) * 6, f"{a}:1 {b}:1 {c}:1 {d}:1 {c}:1 {b}:1", 0.5, 0.25, 0.45)
    s.play(horn, 168, calm, 0.36, -0.2, 0.5, legato=0.98, power=0.25)
    pads(28, q_chords, 0.16)
    low(28, q_chords, 0.2)

    strum(36, v_chords, 0.4)
    s.play(lute, 216, verse, 0.62, 0.15, 0.3)
    low(36, v_chords, 0.28)
    drums(36, 8, "D.tDtt", 0.32)
    s.put(drum("dalga"), 264 - 2.4 / s.beat, 0.45, wet=0.4)
    for bar, tune, chords in [(44, verse, v_chords), (52, chorus, c_chords)]:
        strum(bar, chords, 0.34)
        s.play(ney, bar * 6, tune, 0.32, 0.25, 0.4, legato=0.95)
        s.play(horn, bar * 6, tune, 0.34, -0.25, 0.4, shift=-12, legato=0.93, power=0.5)
        s.play(strings, bar * 6, tune, 0.34, 0.05, 0.35, legato=0.96, attack=0.05)
        low(bar, chords, 0.4)
        pads(bar, chords, 0.14)
        drums(bar, 8, "DztDTT", 0.46)
        drums(bar, 8, "o.....", 0.4)
    strum(60, v_chords, 0.4)
    s.play(ney, 360, verse, 0.3, 0.15, 0.5, legato=0.95)
    low(60, v_chords, 0.24)
    drums(60, 6, "D.tD.t", 0.26)
    strum(68, ["Am", "G", "Am"], 0.36)
    s.chord(harp, 426, "A2 E3 A3 C4 E4 A4", 6, 0.36)
    return s.finish(room=1.9, level=-19)


# ---------------------------------------------------------------- 3. Ay Nöbeti (gece ve mağara)

def moon_watch():
    """Mi hicaz, ağır. Karanlıkta nöbet: arp, koro ve yalnız bir ney."""
    s = Song(60, 32 * 4, tail=6, seed=33)
    tune = ("B4:3 C5:.5 B4:.5 A4:2 C5:1 B4:.5 A4:.5 F4:2 A4:1.5 G#4:.5 G#4:1 F4:1 E4:2 "
            "E5:2 D5:1 C5:1 C5:1.5 B4:.5 A4:2 D5:1 C5:1 B4:1 A4:1 B4:1 G#4:1 E4:2")
    chords = ["E", "F", "Dm", "E", "Am", "F", "Dm", "E"]

    def web(bar, names, gain):
        for i, name in enumerate(names):
            a, b, c, d = CHORDS[name].split()
            s.play(harp, (bar + i) * 4, f"{a}:.5 {b}:.5 {c}:.5 {d}:.5 {b}:.5 {c}:.5 {d}:.5 {c}:.5", gain, 0.3, 0.5)

    def fog(bar, names, voice, gain, wet=0.6):
        for i, name in enumerate(names):
            s.chord(voice, (bar + i) * 4, CHORDS[name], 4.2, gain, wet)

    def low(bar, names, gain):
        for i, name in enumerate(names):
            s.play(bass, (bar + i) * 4, f"{root(name, 2)}:4", gain, 0, 0.3)

    s.play(bass, 0, "E2:16", 0.4, 0, 0.4)
    fog(0, ["E", "E", "F", "E"], choir, 0.16)
    for bar in (0, 2):
        s.play(bell, bar * 4, "E4:4", 0.22, -0.4, 0.7)
    web(2, ["F", "E"], 0.34)
    web(4, chords, 0.36)
    s.play(ney, 16, tune, 0.4, -0.1, 0.65, legato=0.97)
    low(4, chords, 0.3)
    fog(4, chords, strings, 0.09)
    for bar in range(4, 12):
        s.beat_line(bar * 4, "d.....t.", 0.5, 0.3, 0.5)
    web(12, chords, 0.3)
    s.play(strings, 48, tune, 0.56, 0.15, 0.5, shift=-12, legato=0.99, attack=0.14, dark=0.8)
    low(12, chords, 0.34)
    fog(12, chords, choir, 0.13)
    for bar in range(12, 20):
        s.beat_line(bar * 4, "D..t..t.", 0.5, 0.34, 0.5)
    for bar in (12, 16):
        s.play(bell, bar * 4, "B3:4", 0.2, -0.4, 0.7)
    web(20, chords, 0.34)
    s.play(ney, 80, tune, 0.36, -0.15, 0.65, legato=0.97)
    s.play(choir, 80, tune, 0.26, 0.1, 0.7)
    low(20, chords, 0.42)
    fog(20, chords, strings, 0.14)
    for bar in range(20, 28):
        s.beat_line(bar * 4, "O..td.t.", 0.5, 0.4, 0.5)
    web(28, ["E", "F", "E"], 0.3)
    s.play(ney, 112, "B4:3 C5:.5 B4:.5 A4:2 G#4:1 F4:1 E4:6", 0.32, -0.1, 0.7)
    fog(28, ["E", "F", "E", "E"], choir, 0.13)
    s.play(bass, 112, "E2:4 F2:4 E2:8", 0.32, 0, 0.4)
    s.play(bell, 124, "E4:4", 0.22, -0.4, 0.7)
    return s.finish(room=3.6, level=-20)


# ---------------------------------------------------------------- 4. Demir Saat (savaş)

def iron_hour():
    """Re hicaz, yedi sekizlik (2+2+3). Koşan yaylılar, taiko ve korno."""
    s = Song(306, 88 * 7, seed=44)
    tune = ("D4:4 F4:3 A4:7 A4:2 G4:2 F4:3 E4:2 F4:2 D4:3 Eb4:4 G4:3 Bb4:7 A4:2 Bb4:2 A4:3 F4:4 D4:3 "
            "G4:4 Bb4:3 D5:7 C5:2 Bb4:2 G4:3 Bb4:4 G4:3 A4:2 C#5:2 E5:3 G5:2 F5:2 E5:3 D5:7 D5:4 D4:3")
    slow = "A4:7 F4:7 D4:7 F4:7 G4:7 Bb4:7 A4:14 D5:7 Bb4:7 G4:7 Bb4:7 A4:7 C#5:7 D5:14"
    chords = ["Dm", "Dm", "Eb", "Dm", "Gm", "Eb", "A", "Dm"]
    slow_chords = ["Dm", "Dm", "Gm", "A", "Gm", "Eb", "A", "Dm"]

    def engine(bar, names, gain):
        for i, name in enumerate(names):
            r = root(name, 2)
            up = root(name, 3)
            fifth = {"Dm": "A2", "Eb": "Bb2", "Gm": "D3", "A": "E3"}[name]
            for k in range(2):
                line = f"{r}:1 {r}:1 {up}:1 {r}:1 {r}:1 {fifth}:1 {up}:1"
                s.play(spiccato, (bar + i * 2 + k) * 7, line, gain, -0.15, 0.2)
                s.play(spiccato, (bar + i * 2 + k) * 7, line, gain * 0.55, 0.3, 0.2, shift=12)

    def low(bar, names, gain):
        for i, name in enumerate(names):
            s.play(bass, (bar + i * 2) * 7, f"{root(name, 2)}:14", gain, 0, 0.2, legato=0.96)

    def wall(bar, names, voice, gain):
        for i, name in enumerate(names):
            s.chord(voice, (bar + i * 2) * 7, CHORDS[name], 14, gain, 0.45)

    def drums(bar, bars, gain, full=True):
        for i in range(bars):
            last = i % 4 == 3
            s.beat_line((bar + i) * 7, "O.o.OoO" if last else "O.o.O.o", 1, gain * 0.62)
            if full:
                s.beat_line((bar + i) * 7, "D.T.DtT" if last else "D.t.Dtt", 1, gain * 0.75)

    drums(0, 8, 0.62, False)
    s.play(bass, 0, "D2:28 D2:28", 0.4)
    s.put(drum("dalga"), 56 - 2.4 / s.beat, 0.6, wet=0.4)
    engine(8, ["Dm", "Dm", "Eb", "Dm"], 0.5)
    drums(8, 8, 0.6)
    engine(16, chords, 0.44)
    s.play(horn, 112, tune, 0.56, -0.2, 0.35, legato=0.92, power=0.85)
    low(16, chords, 0.36)
    drums(16, 16, 0.62)
    engine(32, slow_chords, 0.36)
    s.play(choir, 224, slow, 0.4, 0, 0.6)
    s.play(strings, 224, slow, 0.34, 0.2, 0.4, attack=0.12)
    wall(32, slow_chords, choir, 0.12)
    low(32, slow_chords, 0.4)
    drums(32, 16, 0.5)
    s.put(drum("dalga"), 336 - 2.4 / s.beat, 0.7, wet=0.4)
    engine(48, chords, 0.42)
    s.play(horn, 336, tune, 0.56, -0.25, 0.35, legato=0.92, power=0.95)
    s.play(strings, 336, tune, 0.5, 0.2, 0.35, shift=12, legato=0.95, attack=0.03)
    wall(48, chords, strings, 0.12)
    low(48, chords, 0.44)
    drums(48, 16, 0.7)
    drums(64, 8, 0.74)
    s.beat_line(448, "TtTtTTt" * 8, 1, 0.3)
    s.play(bass, 448, "D2:28 Eb2:14 D2:14", 0.42)
    s.put(drum("dalga"), 504 - 2.4 / s.beat, 0.75, wet=0.4)
    engine(72, chords, 0.42)
    s.play(horn, 504, tune, 0.6, -0.25, 0.35, legato=0.92, power=1.0)
    s.play(strings, 504, tune, 0.5, 0.2, 0.35, shift=12, legato=0.95, attack=0.03)
    s.play(choir, 504, tune, 0.26, 0, 0.5)
    wall(72, chords, choir, 0.13)
    low(72, chords, 0.46)
    drums(72, 16, 0.76)
    s.put(drum("taiko"), 616, 1.0, wet=0.6)
    s.chord(horn, 616, "D3 A3 D4", 5, 0.4, 0.5, power=0.9)
    return s.finish(room=2.0, level=-17.5)


# ---------------------------------------------------------------- 5 ve 6. Zafer, yenilgi

def victory():
    """Ana ezginin re majör hali."""
    s = Song(96, 20, tail=4, seed=55)
    tune = "D4:.5 D4:.5 D4:1 A4:2 G4:.5 F#4:.5 A4:3 B4:1 A4:.5 G4:.5 F#4:1 E4:1 F#4:1 E4:1 D4:6"
    s.play(horn, 0, tune, 0.55, -0.2, 0.4, legato=0.93, power=0.9)
    s.play(strings, 0, tune, 0.45, 0.2, 0.4, shift=12, legato=0.96, attack=0.04)
    for at, name, length in [(0, "D", 4), (4, "D", 4), (8, "G", 2), (10, "A", 2), (12, "A", 2), (14, "D", 6)]:
        s.chord(strings, at, CHORDS[name] if name != "A" else "A2 E3 A3 C#4", length, 0.2)
        s.chord(choir, at, CHORDS[name], length, 0.17, 0.5)
        s.play(bass, at, f"{root(name, 2)}:{length}", 0.45)
    s.beat_line(0, "OooOo.o.OooOo.o.O.o.O.o.OoOoO", 0.5, 0.6)
    s.put(drum("dalga"), 14 - 2.4 / s.beat, 0.7, wet=0.4)
    s.chord(bell, 14, "D4 A4", 5, 0.3, 0.5)
    return s.finish(level=-17)


def defeat():
    """Ana ezginin sönmüş hali: viyolonsel ve uzak bir ney."""
    s = Song(58, 16, tail=5, seed=66)
    s.play(strings, 0, "D4:1 A4:2 G4:.5 F4:.5 F4:1.5 E4:.5 D4:2 Bb3:2 A3:1 C#4:1 D4:4", 0.6, 0.1, 0.5, shift=-12, legato=0.99, attack=0.14, dark=0.8)
    s.play(ney, 8, "-:1 F4:1 E4:1 C#4:1 D4:4", 0.24, -0.2, 0.7)
    for at, name, length in [(0, "Dm", 4), (4, "Bb", 4), (8, "Gm", 2), (10, "A", 2), (12, "Dm", 4)]:
        s.chord(choir, at, CHORDS[name], length, 0.12, 0.6)
        s.play(bass, at, f"{root(name, 2)}:{length}", 0.35, 0, 0.3)
    for at in (0, 4, 8, 12):
        s.put(drum("taiko"), at, 0.34, wet=0.6)
    return s.finish(room=3.4, level=-20)


SONGS = {"uc-sancak": three_banners, "yol-turkusu": road_song, "ay-nobeti": moon_watch, "demir-saat": iron_hour, "zafer": victory, "yenilgi": defeat}


def write(path, sound):
    data = (np.clip(sound.T, -1, 1) * 32767).astype("<i2")
    with wave.open(str(path), "wb") as file:
        file.setnchannels(2)
        file.setsampwidth(2)
        file.setframerate(SR)
        file.writeframes(data.tobytes())


if __name__ == "__main__":
    folder = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).parent.parent / "muzik"
    wanted = sys.argv[2:] or list(SONGS)
    folder.mkdir(parents=True, exist_ok=True)
    for name in wanted:
        sound = SONGS[name]()
        write(folder / f"{name}.wav", sound)
        print(f"{name}: {sound.shape[1] / SR:.0f} sn, tepe {np.abs(sound).max():.2f}", flush=True)
