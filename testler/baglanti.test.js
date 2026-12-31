// Oda bağlantısının güvenliği: npm test
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const { load } = require("./yukle.js");

const tab = (secret) => load(["net.js"], secret ? { "wesnoth2-kimlik": secret } : {}).Net;
const settle = () => new Promise((resolve) => setTimeout(resolve, 60));

test("SHA-256 doğru hesaplanır", () => {
  const Net = tab();
  for (const text of ["", "abc", "wesnoth2:ABC", "şğüöçı", "a".repeat(55), "a".repeat(56), "b".repeat(64), "c".repeat(500)]) {
    assert.equal(Net.sha256(text), createHash("sha256").update(text).digest("hex"));
  }
});

test("herkesin gördüğü kimlik gizli anahtarı ele vermez ve yenilemede değişmez", () => {
  const window = load(["net.js"]);
  const secret = window.session.get("wesnoth2-kimlik");
  assert.match(secret, /^[A-Z0-9]{32}$/);
  assert.ok(!window.Net.me.includes(secret) && !secret.includes(window.Net.me));
  assert.equal(tab(secret).me, window.Net.me);
});

test("başkasının açık kimliğiyle onun yerine girilemez", async () => {
  const [host, guest] = [tab(), tab()];
  const heard = [];
  host.onMessage = (from, message) => heard.push([from, message]);
  const code = await host.open();
  await guest.join(code, { name: "Gerçek" });
  await settle();
  assert.equal(heard[0][0], guest.me);
  assert.equal(heard[0][1].token, undefined, "gizli anahtar üst katmana verilmez");
  const thief = tab(guest.me);
  await thief.join(code, { name: "Hırsız" });
  await settle();
  assert.notEqual(heard[1][0], guest.me);
  assert.ok(guest.active, "gerçek oyuncu odada kalır");
  host.close();
});

test("gelen yazılar HTML taşıyamaz, uzun mesaj okunmaz", async () => {
  const [host, guest] = [tab(), tab()];
  const [atHost, atGuest] = [[], []];
  host.onMessage = (_, message) => atHost.push(message);
  guest.onMessage = (_, message) => atGuest.push(message);
  await guest.join(await host.open(), { name: "<img src=x onerror=alert(1)>" });
  await settle();
  assert.ok(!/[<>"'&`]/.test(atHost[0].name));
  host.broadcast({ type: "lobby", room: { code: '<img src=x onerror="hile()">', seats: [{ name: "<b>" }], "<i>": 1 } });
  guest.send({ type: "chat", text: "x".repeat(9000) });
  await settle();
  assert.ok(!/[<>`]/.test(JSON.stringify(atGuest[0])));
  assert.equal(atHost.length, 1);
  host.close();
});

test("çöken oda sahibi aynı anahtarla kodunu geri alır, süren oda dışarıya yalnız kodu gösterir", async () => {
  const host = tab();
  const code = await host.open();
  const { key } = host;
  assert.match(key, /^[A-Z0-9]{24}$/);
  host.close();
  await new Promise((resolve) => setTimeout(resolve, 500));
  const again = tab();
  assert.equal(await again.open(code, key), code);
  assert.equal(again.key, key);
  const guest = tab();
  await guest.join(code, { name: "Konuk" });
  assert.ok(guest.active && guest.key === "");
  again.close();
});
