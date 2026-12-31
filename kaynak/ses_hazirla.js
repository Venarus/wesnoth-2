// Ses kayıtlarını oyuna hazırlar: seçilen CC0 kayıtlarını okur, tek kanala indirir, başındaki ve sonundaki
// sessizliği keser, kuvvetini eşitler ve küçük mp3 olarak ses/ klasörüne yazar.
//   npx electron kaynak/ses_hazirla.js olc <kayıt klasörü> <çıktı.json>
//   npx electron kaynak/ses_hazirla.js yap <kayıt klasörü> kaynak/sesler.json
"use strict";
const { app, BrowserWindow, ipcMain } = require("electron");
const path = require("node:path");

/** Sayfanın içinde çalışır; tarayıcının ses çözücüsünü ve node'un dosya erişimini birlikte kullanır. */
async function work(job, folder, target, root) {
  const fs = require("node:fs");
  const path = require("node:path");
  const RATE = 44100;
  const desk = new OfflineAudioContext(1, RATE, RATE);

  async function read(file) {
    const bytes = fs.readFileSync(path.join(folder, file));
    const decoded = await desk.decodeAudioData(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
    const mono = new Float32Array(decoded.length);
    for (let channel = 0; channel < decoded.numberOfChannels; channel++) {
      const part = decoded.getChannelData(channel);
      for (let i = 0; i < part.length; i++) mono[i] += part[i] / decoded.numberOfChannels;
    }
    return mono;
  }
  /** 10 ms'lik dilimlerin kuvveti. */
  function loudness(samples) {
    const step = RATE / 100;
    const list = [];
    for (let at = 0; at < samples.length; at += step) {
      let sum = 0;
      const end = Math.min(samples.length, at + step);
      for (let i = at; i < end; i++) sum += samples[i] * samples[i];
      list.push(Math.sqrt(sum / (end - at)));
    }
    return list;
  }
  /** Sesin tizliği: işaret değiştirme sıklığından kaba frekans. */
  function pitchOf(samples) {
    let crossings = 0;
    for (let i = 1; i < samples.length; i++) if (samples[i] * samples[i - 1] < 0) crossings++;
    return Math.round(crossings * RATE / samples.length / 2);
  }
  /** Sessizliği kesip parçalara ayırır; bir dosyada art arda birkaç kayıt olabilir. */
  function pieces(samples, gap = 0.12, floor = 0.035) {
    const level = loudness(samples);
    const top = Math.max(...level);
    const found = [];
    let open = -1;
    let quiet = 0;
    level.forEach((value, i) => {
      if (value > top * floor) {
        if (open < 0) open = i;
        quiet = 0;
      } else if (open >= 0 && ++quiet > gap * 100) {
        found.push([open, i - quiet + 1]);
        open = -1;
        quiet = 0;
      }
    });
    if (open >= 0) found.push([open, level.length]);
    return found.map(([a, b]) => [Math.max(0, a - 1) * RATE / 100, Math.min(samples.length, (b + 1) * RATE / 100)]);
  }

  if (job === "olc") {
    const report = {};
    for (const file of JSON.parse(fs.readFileSync(target, "utf8"))) {
      try {
        const samples = await read(file);
        const level = loudness(samples);
        const top = Math.max(...level);
        report[file] = {
          seconds: +(samples.length / RATE).toFixed(2), rms: +top.toFixed(3), hz: pitchOf(samples),
          parts: pieces(samples).map(([a, b]) => [+(a / RATE).toFixed(2), +(b / RATE).toFixed(2)]).slice(0, 12), onset: +(level.findIndex((value) => value > top * 0.5) / 100).toFixed(2),
        };
      } catch (error) {
        report[file] = { error: String(error) };
      }
    }
    fs.writeFileSync(target, JSON.stringify(report));
    return Object.keys(report).length;
  }

  const lame = new Function(`${fs.readFileSync(path.join(root, "node_modules/@breezystack/lamejs/dist/lamejs.iife.js"), "utf8")}; return lamejs;`)();
  const out = path.join(root, "ses");
  fs.mkdirSync(out, { recursive: true });
  for (const old of fs.readdirSync(out)) if (old.endsWith(".mp3")) fs.unlinkSync(path.join(out, old));
  const plan = JSON.parse(fs.readFileSync(target, "utf8"));
  const counts = {};
  let bytesTotal = 0;
  for (const [name, entry] of Object.entries(plan.sesler)) {
    let version = 0;
    for (const item of entry) {
      const { file, mix, part, from, to, longest = plan.enUzun, loop } = typeof item === "string" ? { file: item } : item;
      let samples;
      if (mix) {
        // Üst üste binen iki kayıt: örneğin çeliğin sesi ile gövdeye inen darbe. İkisi de ilk anından başlar.
        const layers = [];
        for (const [layer, share] of mix) {
          const whole = await read(layer);
          const [a] = pieces(whole)[0];
          layers.push([whole.slice(a), share / Math.max(...loudness(whole))]);
        }
        samples = new Float32Array(Math.max(...layers.map(([layer]) => layer.length)));
        for (const [layer, share] of layers) for (let i = 0; i < layer.length; i++) samples[i] += layer[i] * share * 0.2;
      } else samples = await read(file);
      if (loop) samples = samples.slice((from || 0) * RATE, Math.min(samples.length, ((from || 0) + longest) * RATE));
      else {
        const [a, b] = from !== undefined ? [from * RATE, to * RATE] : part !== undefined ? pieces(samples)[part] : [pieces(samples)[0][0], pieces(samples).at(-1)[1]];
        samples = samples.slice(a, Math.min(b, a + longest * RATE));
        const fade = Math.min(samples.length, Math.round(0.06 * RATE));
        for (let i = 0; i < fade; i++) samples[samples.length - 1 - i] *= i / fade;
      }
      // Kuvvet: en yüksek 50 ms'nin ortalaması aynı düzeye gelir, tepe taşmaz.
      const level = loudness(samples).sort((x, y) => y - x);
      const strong = level.slice(0, 5).reduce((sum, value) => sum + value, 0) / Math.min(5, level.length);
      let peak = 0;
      for (const value of samples) peak = Math.max(peak, Math.abs(value));
      const gain = Math.min((loop ? 0.12 : 0.24) / strong, 0.92 / peak);
      const whole = new Int16Array(samples.length);
      for (let i = 0; i < samples.length; i++) whole[i] = Math.max(-1, Math.min(1, samples[i] * gain)) * 32767;
      const encoder = new lame.Mp3Encoder(1, RATE, loop ? 64 : 72);
      const chunks = [];
      for (let at = 0; at < whole.length; at += 1152) chunks.push(Buffer.from(encoder.encodeBuffer(whole.subarray(at, at + 1152))));
      chunks.push(Buffer.from(encoder.flush()));
      const mp3 = Buffer.concat(chunks);
      fs.writeFileSync(path.join(out, `${name}-${version}.mp3`), mp3);
      bytesTotal += mp3.length;
      version++;
    }
    counts[name] = version;
  }
  fs.writeFileSync(path.join(root, "sesler.js"), `// Hazır ses kayıtları: ad ve çeşit sayısı. kaynak/ses_hazirla.js yazar.\nwindow.RECORDINGS = ${JSON.stringify(counts)};\n`);
  return { sounds: Object.keys(counts).length, files: Object.values(counts).reduce((sum, n) => sum + n, 0), kb: Math.round(bytesTotal / 1024) };
}

app.whenReady().then(async () => {
  const [job, folder, target] = process.argv.slice(-3);
  const root = path.join(__dirname, "..");
  const win = new BrowserWindow({ show: false, webPreferences: { nodeIntegration: true, contextIsolation: false, sandbox: false } });
  await win.loadURL("data:text/html,<meta charset=utf-8>");
  try {
    const code = `(${work.toString()})(${[job, path.resolve(folder), path.resolve(target), root].map((value) => JSON.stringify(value)).join(",")})`;
    console.log("SONUÇ", JSON.stringify(await win.webContents.executeJavaScript(code)));
  } catch (error) {
    console.error("HATA", error);
    process.exitCode = 1;
  }
  app.exit(process.exitCode || 0);
});
