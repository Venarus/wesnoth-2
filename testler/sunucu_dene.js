// Çalışan bir sunucuyu dışarıdan sınar: node testler/sunucu_dene.js oyun.alanadin.com
// Oyunun kendi ağ koduyla bir oda açar, konuk olarak girer ve yalnız o sunucunun aktarmasından mesajlaşır.
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const host = process.argv[2] || "localhost";
if (host.startsWith("localhost")) process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0"; // Kendi imzaladığı sertifika

async function files() {
  const get = (name) => fetch(`https://${host}/${name}`, { headers: { "accept-encoding": "gzip" } });
  const page = await get("");
  assert.equal(page.status, 200);
  const scripts = [...(await page.text()).matchAll(/<script src="([^"]+)"/g)].map((match) => match[1]);
  assert.ok(scripts.length > 30, "sayfadaki betikler okunamadı");
  for (const name of scripts) assert.equal((await get(name)).status, 200, name);
  assert.equal((await get("models-1.js")).headers.get("content-encoding"), "gzip");
  assert.match(await (await get("ayar.js")).text(), /relay: "\/mqtt"/);
  assert.match((await get("ses/blade-0.mp3")).headers.get("content-type"), /audio/);
  for (const name of ["package.json", "Dockerfile", "ayar.js.map"]) assert.equal((await get(name)).status, 404, `${name} dışarı açık`);
  return scripts.length;
}

/** Bir oyuncu: ağ dosyaları kendi sahte penceresinde, genel sunucular kapalı. */
function player() {
  const window = { SERVERS: { relay: "/mqtt" }, addEventListener() {} };
  const store = new Map();
  const context = vm.createContext({
    window, console, crypto, TextEncoder, TextDecoder, WebSocket, Blob, Response, CompressionStream, DecompressionStream, btoa, atob, URL,
    setTimeout, clearTimeout, setInterval, clearInterval, location: { protocol: "https:", host },
    sessionStorage: { getItem: (key) => store.get(key) ?? null, setItem: (key, value) => store.set(key, value) },
  });
  for (const name of ["net.js", "aktarma.js"]) {
    const code = fs.readFileSync(path.join(__dirname, "..", name), "utf8").replace(/const PUBLIC = \[[^\]]*\]/, "const PUBLIC = []");
    vm.runInContext(code, context, { filename: name });
  }
  assert.equal(window.Relay.brokers().join(), `wss://${host}/mqtt`);
  return window.Relay;
}

async function room() {
  const code = "TEST" + Math.floor(Math.random() * 10);
  const owner = player();
  const heard = new Promise((resolve) => {
    owner.host(code, (link) => link.on("data", (body) => {
      link.send(`yanıt:${body.length}`);
      resolve(body);
    }));
  });
  const link = await player().join(code);
  const answer = new Promise((resolve) => link.on("data", resolve));
  const big = Array.from({ length: 40000 }, (_, i) => (i * 7919 % 100003).toString(36)).join(" ");
  link.send(big);
  assert.equal(await heard, big);
  assert.equal(await answer, `yanıt:${big.length}`);
  return big.length;
}

setTimeout(() => {
  console.error("Süre doldu.");
  process.exit(1);
}, 60000).unref();
(async () => {
  console.log(`Dosyalar tamam: ${await files()} betik.`);
  console.log(`Aktarma tamam: ${await room()} karakterlik mesaj gitti, yanıt geldi.`);
  process.exit(0);
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
