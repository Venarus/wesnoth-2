// kaynak/muzik.py'nin yazdığı WAV dosyalarını MP3'e çevirir: node kaynak/muzik_mp3.js <wav klasörü> [mp3 klasörü]
"use strict";
const fs = require("node:fs");
const path = require("node:path");

const [from, to = path.join(__dirname, "..", "muzik")] = process.argv.slice(2);
if (!from) throw new Error("WAV klasörünü yaz: node kaynak/muzik_mp3.js <klasör>");

(async () => {
  const { Mp3Encoder } = await import("@breezystack/lamejs");
  fs.mkdirSync(to, { recursive: true });
  for (const name of fs.readdirSync(from).filter((n) => n.endsWith(".wav"))) {
    const file = fs.readFileSync(path.join(from, name));
    const samples = new Int16Array(file.buffer.slice(file.byteOffset + 44, file.byteOffset + file.length));
    const left = samples.filter((_, i) => i % 2 === 0);
    const right = samples.filter((_, i) => i % 2 === 1);
    const encoder = new Mp3Encoder(2, 44100, 128);
    const parts = [];
    for (let at = 0; at < left.length; at += 1152) parts.push(Buffer.from(encoder.encodeBuffer(left.subarray(at, at + 1152), right.subarray(at, at + 1152))));
    parts.push(Buffer.from(encoder.flush()));
    const out = path.join(to, name.replace(/\.wav$/, ".mp3"));
    fs.writeFileSync(out, Buffer.concat(parts));
    console.log(path.basename(out), Math.round(fs.statSync(out).size / 1024), "KB");
  }
})();
