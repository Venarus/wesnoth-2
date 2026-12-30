// Internetten oyun: herkes oda sahibine WebRTC ile dogrudan baglanir, oda sahibi mesajlari dagitir.
// Bulusma icin PeerJS'in ucretsiz tanistirma sunucusu kullanilir; hamleler onun uzerinden gecmez.
(function () {
  "use strict";

  const PREFIX = "wesnoth2-tr-";
  const LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const TOKEN_KEY = "wesnoth2-kimlik";
  const SILENCE = 16000;
  let peer = null;
  let up = null;
  let beat = 0;
  let heard = 0;
  /** Oda sahibinde: kimlik -> {connection, heard}. */
  const links = new Map();
  const queues = { action: [], choice: [] };
  const waiting = { action: [], choice: [] };

  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  /** Sekmeye özgü kimlik: sayfa yenilenince aynı kalır, böylece oyuncu ordusunu geri alır. */
  function identity() {
    let token = sessionStorage.getItem(TOKEN_KEY);
    if (!token) {
      token = Array.from({ length: 16 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join("");
      sessionStorage.setItem(TOKEN_KEY, token);
    }
    return token;
  }

  const Net = {
    VERSION: 4, active: false, host: false, code: "", me: identity(),
    /** (kimlik, mesaj) => void. Oyuncuda kimlik her zaman "host". */
    onMessage: null,
    /** Oda sahibinde biri koptu: (kimlik) => void. */
    onLeave: null,
    /** Oyuncuda oda sahibiyle bağlantı koptu. */
    onClose: null,

    /** Oda kurar. wanted verilirse aynı kodla yeniden açar (sayfa yenilendiğinde). */
    async open(wanted = "") {
      Net.close();
      const code = wanted || Array.from({ length: 5 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join("");
      for (let attempt = 0; ; attempt++) {
        try {
          peer = await connect(PREFIX + code);
          break;
        } catch (error) {
          // Eski bağlantı sunucuda birkaç saniye daha asılı kalabilir.
          if (!wanted || attempt >= 8) throw error;
          await wait(2500);
        }
      }
      Object.assign(Net, { active: true, host: true, code });
      peer.on("connection", (connection) => {
        let token = "";
        connection.on("data", (raw) => {
          const message = parse(raw);
          if (!message) return;
          if (!token) {
            if (message.type !== "hello" || !/^[A-Z0-9]{8,24}$/.test(message.token || "")) return;
            token = message.token;
            links.get(token)?.connection.close();
            links.set(token, { connection, heard: Date.now() });
          }
          const link = links.get(token);
          if (link?.connection !== connection) return;
          link.heard = Date.now();
          if (message.type === "bye") drop(token, connection);
          else if (message.type !== "pong") Net.onMessage?.(token, message);
        });
        connection.on("close", () => drop(token, connection));
        connection.on("error", () => drop(token, connection));
      });
      // Tanıştırma sunucusu koparsa oyun sürer; yeni gelenler için yeniden bağlanır.
      peer.on("disconnected", () => setTimeout(() => { if (peer && !peer.destroyed && peer.disconnected) peer.reconnect(); }, 3000));
      beat = setInterval(() => {
        for (const [token, link] of [...links]) {
          if (Date.now() - link.heard > SILENCE) drop(token, link.connection);
          else post(link.connection, { type: "ping" });
        }
      }, 5000);
      return code;
    },

    async join(code, hello) {
      Net.close();
      const clean = code.trim().toUpperCase();
      peer = await connect();
      await new Promise((resolve, reject) => {
        const connection = peer.connect(PREFIX + clean, { reliable: true });
        const fail = (text) => {
          clearTimeout(timer);
          reject(new Error(text));
        };
        const timer = setTimeout(() => fail("Odaya ulaşılamadı. Kodu ve internet bağlantısını kontrol et."), 15000);
        connection.on("open", () => {
          clearTimeout(timer);
          up = connection;
          heard = Date.now();
          Object.assign(Net, { active: true, host: false, code: clean });
          post(connection, { type: "hello", token: Net.me, version: Net.VERSION, ...hello });
          resolve();
        });
        connection.on("data", (raw) => {
          const message = parse(raw);
          if (!message || up !== connection) return;
          heard = Date.now();
          if (message.type === "ping") post(connection, { type: "pong" });
          else Net.onMessage?.("host", message);
        });
        connection.on("close", () => lost(connection));
        peer.on("error", (error) => fail(error.type === "peer-unavailable" ? "Bu kodda açık oda yok." : `Bağlantı hatası: ${error.type}`));
      });
      beat = setInterval(() => { if (up && Date.now() - heard > SILENCE) lost(up); }, 3000);
    },

    /** Oyuncudan oda sahibine. */
    send(message) {
      if (up) post(up, message);
    },
    /** Oda sahibinden tek kişiye. */
    sendTo(token, message) {
      const link = links.get(token);
      if (link) post(link.connection, message);
    },
    /** Oda sahibinden herkese; except hamleyi yapan kişidir, o zaten oynadı. */
    broadcast(message, except = "") {
      const text = JSON.stringify(message);
      for (const [token, link] of links) if (token !== except && link.connection.open) link.connection.send(text);
    },
    kick(token) {
      const link = links.get(token);
      if (!link) return;
      post(link.connection, { type: "kicked" });
      setTimeout(() => link.connection.close(), 400);
      links.delete(token);
    },

    /** Sıradaki hamleyi (ya da seviye seçimini) bekler; kuyruk boşaltılırsa null döner. */
    next(kind) {
      if (queues[kind].length) return Promise.resolve(queues[kind].shift());
      return new Promise((resolve) => waiting[kind].push(resolve));
    },
    push(kind, message) {
      const resolve = waiting[kind].shift();
      if (resolve) resolve(message);
      else queues[kind].push(message);
    },
    isWaiting: (kind) => waiting[kind].length > 0,
    flush() {
      for (const kind of ["action", "choice"]) {
        queues[kind].length = 0;
        waiting[kind].splice(0).forEach((resolve) => resolve(null));
      }
    },

    close() {
      const old = peer;
      clearInterval(beat);
      if (up) post(up, { type: "bye" });
      up = null;
      peer = null;
      links.clear();
      Object.assign(Net, { active: false, host: false, code: "" });
      Net.flush();
      // Son mesajın (veda, oda kapandı) yola çıkmasına yetecek kadar beklenir.
      if (old) setTimeout(() => old.destroy(), 400);
    },
  };

  // Sekmesini kapatan haber verir; ötekiler sessizlik süresini beklemez.
  window.addEventListener("pagehide", () => { if (up) post(up, { type: "bye" }); });

  function parse(raw) {
    try {
      const message = JSON.parse(raw);
      return message && typeof message.type === "string" ? message : null;
    } catch {
      return null;
    }
  }
  function post(connection, message) {
    if (connection.open) connection.send(JSON.stringify(message));
  }

  function drop(token, connection) {
    if (!token || links.get(token)?.connection !== connection) return;
    links.delete(token);
    connection.close();
    Net.onLeave?.(token);
  }
  function lost(connection) {
    if (up !== connection) return;
    Net.close();
    Net.onClose?.();
  }

  function connect(id) {
    return new Promise((resolve, reject) => {
      if (!window.Peer) {
        reject(new Error("Bağlantı kitaplığı yüklenemedi."));
        return;
      }
      const fresh = id ? new window.Peer(id) : new window.Peer();
      const timer = setTimeout(() => {
        fresh.destroy();
        reject(new Error("Tanıştırma sunucusuna ulaşılamadı. İnternetini kontrol et."));
      }, 15000);
      fresh.on("open", () => {
        clearTimeout(timer);
        resolve(fresh);
      });
      fresh.on("error", (error) => {
        clearTimeout(timer);
        reject(new Error(`Bağlantı kurulamadı (${error.type}).`));
      });
    });
  }

  window.Net = Net;
})();
