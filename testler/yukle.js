// Oyunun tarayıcı dosyalarını Node içinde, sahte bir window ile çalıştırır.
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { webcrypto } = require("node:crypto");

/** Bütün "sekmelerin" bağlandığı sahte tanıştırma sunucusu. */
class Wire {
  constructor() { this.handlers = {}; }
  on(name, handler) { (this.handlers[name] ||= []).push(handler); }
  emit(name, value) { for (const handler of this.handlers[name] || []) handler(value); }
}
class Connection extends Wire {
  open = false;
  send(text) { setImmediate(() => { if (this.other.open) this.other.emit("data", text); }); }
  close() {
    if (!this.open) return;
    this.open = this.other.open = false;
    setImmediate(() => { this.emit("close"); this.other.emit("close"); });
  }
}
const directory = new Map();
class Peer extends Wire {
  constructor(id) {
    super();
    this.id = id;
    if (id) directory.set(id, this);
    setImmediate(() => this.emit("open"));
  }
  connect(id) {
    const [mine, theirs] = [new Connection(), new Connection()];
    mine.other = theirs;
    theirs.other = mine;
    setImmediate(() => {
      const target = directory.get(id);
      if (!target) return this.emit("error", { type: "peer-unavailable" });
      mine.open = theirs.open = true;
      target.emit("connection", theirs);
      mine.emit("open");
    });
    return mine;
  }
  destroy() { directory.delete(this.id); }
}

function load(files, session = {}) {
  const store = new Map(Object.entries(session));
  const window = { Peer, addEventListener() {} };
  const context = vm.createContext({
    window, console, crypto: webcrypto, TextEncoder, setTimeout, clearTimeout, clearInterval,
    setInterval: (...args) => setInterval(...args).unref(),
    sessionStorage: { getItem: (key) => store.get(key) ?? null, setItem: (key, value) => store.set(key, String(value)) },
  });
  for (const name of files) vm.runInContext(fs.readFileSync(path.join(__dirname, "..", name), "utf8"), context, { filename: name });
  window.session = store;
  return window;
}
module.exports = { load };
