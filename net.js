// Internetten oyun: herkes oda sahibine baglanir, oda sahibi mesajlari dagitir. Once WebRTC ile dogrudan hat denenir
// (bulusma icin PeerJS'in ucretsiz tanistirma sunucusu); iki hat birbirine ulasamazsa sifreli aktarma kullanilir (aktarma.js).
(function () {
  "use strict";

  const PREFIX = "wesnoth2-tr-";
  const LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const TOKEN_KEY = "wesnoth2-kimlik";
  /** Bu kadar süre ses çıkmazsa karşı taraf kopmuş sayılır. Uzak şehirler arasındaki kısa takılmalar kopma değildir. */
  const SILENCE = 24000;
  /** Oyuncudan gelen tek mesajın en çok uzunluğu; oda sahibinin yolladığı savaş durumu bundan büyük olabilir. */
  const LONGEST = 4000;
  let peer = null;
  let up = null;
  let beat = 0;
  let heard = 0;
  /** Her açılış ve kapanışta artar: geç kalan bağlantı denemeleri kendini bundan anlar. */
  let turn = 0;
  let shutRelay = null;
  /** Oda sahibinde: kimlik -> {connection, heard}. */
  const links = new Map();
  const queues = { action: [], choice: [] };
  const waiting = { action: [], choice: [] };

  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  // ---------------------------------------------------------------- hat: iki bilgisayar birbirini nasıl bulur

  // Dış adresimizi söyleyen sunucular. İki ayrı kurum: biri kapanırsa öteki yeter.
  const FINDERS = ["stun:stun.l.google.com:19302", "stun:stun.cloudflare.com:3478"];
  /** key: odanın sahiplik anahtarı. Aynı anahtarla gelen, tanıştırma sunucusunda hâlâ dolu görünen kodunu hemen geri alır. */
  const makePeer = (id, key) => new window.Peer(id || undefined, { config: { iceServers: FINDERS.map((urls) => ({ urls })) }, ...(key ? { token: key } : {}) });

  /** Bir hattın dışarıdan görünen kapılarını toplar. */
  async function gather(config, ms = 7000) {
    const line = new RTCPeerConnection(config);
    const found = [];
    try {
      const done = new Promise((resolve) => {
        line.onicecandidate = ({ candidate }) => {
          if (!candidate) resolve();
          else if (candidate.type === "srflx" || candidate.type === "relay") found.push({ type: candidate.type, port: candidate.port, address: candidate.address || "" });
        };
        setTimeout(resolve, ms);
      });
      line.createDataChannel("deneme");
      await line.setLocalDescription(await line.createOffer());
      await done;
    } finally {
      line.close();
    }
    return found;
  }
  /**
   * Bağlantı testi. broker: tanıştırma sunucusu; relay: aktarma sunucuları; line: "uygun" (dış kapı hep aynı), "zor" (her hedefe başka kapı),
   * "kapali" (dışarı UDP çıkmıyor), "belirsiz" (tek sunucu yanıt verdi).
   */
  async function test() {
    const broker = connect().then((fresh) => {
      fresh.destroy();
      return true;
    }, () => false);
    const relay = window.Relay.ready().then(() => true, () => false);
    const alone = Promise.all(FINDERS.map((urls) => gather({ iceServers: [{ urls }] })));
    const together = gather({ iceServers: FINDERS.map((urls) => ({ urls })) });
    const answered = (await alone).filter((list) => list.length).length;
    // Aynı kapıdan iki sunucuya bakılınca dış kapı değişmiyorsa karşı taraf bizi orada bulur.
    const ports = new Set((await together).filter((c) => !c.address.includes(":")).map((c) => c.port));
    const line = answered === 0 ? "kapali" : answered < FINDERS.length ? "belirsiz" : ports.size > 1 ? "zor" : "uygun";
    return { broker: await broker, relay: await relay, line };
  }

  /** SHA-256. Tarayıcının kendi özeti yalnız https'te çalışır, oda ise ev ağında http ile de açılır. */
  function sha256(text) {
    const bytes = [...new TextEncoder().encode(text)];
    const length = bytes.length * 8;
    bytes.push(0x80);
    while (bytes.length % 64 !== 56) bytes.push(0);
    for (let shift = 56; shift >= 0; shift -= 8) bytes.push(Math.floor(length / 2 ** shift) & 255);
    const primes = [];
    for (let n = 2; primes.length < 64; n++) if (primes.every((p) => n % p)) primes.push(n);
    const fraction = (x) => ((x - Math.floor(x)) * 4294967296) | 0;
    const k = primes.map((p) => fraction(Math.cbrt(p)));
    const h = primes.slice(0, 8).map((p) => fraction(Math.sqrt(p)));
    const turn = (x, n) => (x >>> n) | (x << (32 - n));
    for (let at = 0; at < bytes.length; at += 64) {
      const w = Array.from({ length: 16 }, (_, i) => (bytes[at + i * 4] << 24) | (bytes[at + i * 4 + 1] << 16) | (bytes[at + i * 4 + 2] << 8) | bytes[at + i * 4 + 3]);
      for (let i = 16; i < 64; i++) {
        const a = turn(w[i - 15], 7) ^ turn(w[i - 15], 18) ^ (w[i - 15] >>> 3);
        const b = turn(w[i - 2], 17) ^ turn(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + a + w[i - 7] + b) | 0;
      }
      const s = h.slice();
      for (let i = 0; i < 64; i++) {
        const one = (s[7] + (turn(s[4], 6) ^ turn(s[4], 11) ^ turn(s[4], 25)) + ((s[4] & s[5]) ^ (~s[4] & s[6])) + k[i] + w[i]) | 0;
        const two = ((turn(s[0], 2) ^ turn(s[0], 13) ^ turn(s[0], 22)) + ((s[0] & s[1]) ^ (s[0] & s[2]) ^ (s[1] & s[2]))) | 0;
        s.unshift((one + two) | 0);
        s[4] = (s[4] + one) | 0;
        s.pop();
      }
      for (let i = 0; i < 8; i++) h[i] = (h[i] + s[i]) | 0;
    }
    return h.map((x) => (x >>> 0).toString(16).padStart(8, "0")).join("");
  }

  /** Sekmeye özgü gizli anahtar: sayfa yenilenince aynı kalır. Yalnız oda sahibine gider, kimseye dağıtılmaz. */
  function secretKey() {
    let token = sessionStorage.getItem(TOKEN_KEY);
    if (!/^[A-Z0-9]{32}$/.test(token || "")) {
      token = Array.from(crypto.getRandomValues(new Uint8Array(32)), (n) => LETTERS[n % LETTERS.length]).join("");
      sessionStorage.setItem(TOKEN_KEY, token);
    }
    return token;
  }
  const SECRET = secretKey();
  /** Odada herkesin gördüğü kimlik: anahtarın özeti. Bundan anahtara dönülemez, yani başkasının yerine girilemez. */
  const publicOf = (secret) => sha256(`wesnoth2:${secret}`).slice(0, 20).toUpperCase();

  /** Dışarıdan gelen hiçbir yazı HTML taşıyamaz; oda kodu, ad, renk, birim adı, hepsi buradan süzülür. */
  function scrub(value) {
    if (typeof value === "string") return value.replace(/[<>&"'`]/g, "");
    if (Array.isArray(value)) return value.map(scrub);
    if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, item]) => [scrub(key), scrub(item)]));
    return value;
  }

  const Net = {
    VERSION: 10, active: false, host: false, code: "", key: "", me: publicOf(SECRET), publicOf, scrub, sha256, makePeer, test,
    /** Oyuncuda bağlantının yolu: "dogrudan" ya da "aktarma". */
    way: "",
    /** (kimlik, mesaj) => void. Oyuncuda kimlik her zaman "host". */
    onMessage: null,
    /** Oda sahibinde biri koptu: (kimlik) => void. */
    onLeave: null,
    /** Oyuncuda oda sahibiyle bağlantı koptu. */
    onClose: null,

    /** Oda kurar. wanted verilirse aynı kodla yeniden açar (sayfa yenilendiğinde). */
    async open(wanted = "", key = "") {
      Net.close();
      const mine = turn;
      const own = /^[A-Z0-9]{24}$/.test(key) ? key : Array.from(crypto.getRandomValues(new Uint8Array(24)), (n) => LETTERS[n % LETTERS.length]).join("");
      const code = wanted || Array.from({ length: 5 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join("");
      // İki kapı birden açılır: doğrudan gelenler için tanıştırma sunucusu, gelemeyenler için aktarma.
      const door = window.Relay?.host(code, accept);
      const relayed = await door?.ready;
      const meet = async () => {
        for (let attempt = 0; ; attempt++) {
          try {
            const fresh = await connect(PREFIX + code, own);
            if (mine !== turn) {
              fresh.destroy();
              return;
            }
            peer = fresh;
            peer.on("connection", accept);
            // Tanıştırma sunucusu koparsa oyun sürer; yeni gelenler için yeniden bağlanır.
            peer.on("disconnected", () => setTimeout(() => { if (peer && !peer.destroyed && peer.disconnected) peer.reconnect(); }, 3000));
            return;
          } catch (error) {
            // Eski bağlantı sunucuda birkaç saniye daha asılı kalabilir.
            if (mine !== turn || !wanted || attempt >= 24) throw error;
            await wait(2500);
          }
        }
      };
      if (relayed) await Promise.race([meet().catch(() => {}), wait(5000)]);
      else {
        await meet().catch((error) => {
          door?.stop();
          throw error;
        });
      }
      if (mine !== turn) {
        door?.stop();
        throw new Error("Oda kapatıldı.");
      }
      shutRelay = door?.stop;
      Object.assign(Net, { active: true, host: true, code, key: own });
      beat = setInterval(() => {
        for (const [token, link] of [...links]) {
          if (Date.now() - link.heard > SILENCE) drop(token, link.connection);
          else post(link.connection, { type: "ping" });
        }
      }, 5000);
      return code;
    },

    /** Odaya girer. İki yol aynı anda denenir; doğrudan hat birkaç saniyede açılmazsa aktarmadan bağlanılır. */
    async join(code, hello) {
      Net.close();
      const mine = turn;
      const clean = code.trim().toUpperCase();
      const straight = direct(clean);
      const relayed = window.Relay ? window.Relay.join(clean) : Promise.reject(new Error("Aktarma yok."));
      const [first, second] = [straight.then((link) => ({ link }), (error) => ({ error })), relayed.then((link) => ({ link }), (error) => ({ error }))];
      const begun = Date.now();
      let result = await Promise.race([first, second.then((r) => (r.error ? new Promise(() => {}) : Promise.race([first, wait(Math.max(0, 4000 - (Date.now() - begun))).then(() => r)]))), Promise.all([first, second]).then(([a, b]) => (a.link ? a : b))]);
      // Tanıştırma sunucusu odayı hiç bilmiyorsa aktarmadan yanıt için az beklenir.
      if (result.error) result = await (result.error.missing ? Promise.race([second, wait(5000).then(() => ({ error: { empty: true } }))]) : second);
      if (result.error) {
        const direct_ = await first;
        if (direct_.link) result = direct_;
        else throw new Error(direct_.error.missing || result.error.empty ? "Bu kodda açık oda yok. Kodu kontrol et; oda sahibinin oyunu açık olmalı." : "Odaya ulaşılamadı. İnternet bağlantını kontrol et.");
      }
      // Kullanılmayan yol kapanır.
      for (const other of [first, second]) other.then((r) => { if (r.link && r.link !== result.link) r.link.close(); });
      if (mine !== turn) {
        result.link.close();
        throw new Error("Vazgeçildi.");
      }
      const connection = result.link;
      up = connection;
      peer = connection.owner || null;
      heard = Date.now();
      Object.assign(Net, { active: true, host: false, code: clean, way: connection.relayed ? "aktarma" : "dogrudan" });
      connection.on("data", (raw) => {
        const message = parse(raw);
        if (!message || up !== connection) return;
        heard = Date.now();
        if (message.type === "ping") post(connection, { type: "pong" });
        else Net.onMessage?.("host", message);
      });
      connection.on("close", () => lost(connection));
      post(connection, { type: "hello", token: SECRET, version: Net.VERSION, ...hello });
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
      const gone = [up, ...[...links.values()].map((link) => link.connection)].filter((connection) => connection?.relayed);
      turn += 1;
      clearInterval(beat);
      if (up) post(up, { type: "bye" });
      up = null;
      peer = null;
      links.clear();
      gone.forEach((connection) => connection.close());
      shutRelay?.();
      shutRelay = null;
      Object.assign(Net, { active: false, host: false, code: "", key: "", way: "" });
      Net.flush();
      // Son mesajın (veda, oda kapandı) yola çıkmasına yetecek kadar beklenir.
      if (old) setTimeout(() => old.destroy(), 400);
    },
  };

  // Sekmesini kapatan haber verir; ötekiler sessizlik süresini beklemez.
  window.addEventListener("pagehide", () => { if (up) post(up, { type: "bye" }); });

  function parse(raw, longest = Infinity) {
    if (typeof raw !== "string" || raw.length > longest) return null;
    try {
      const message = JSON.parse(raw);
      return message && typeof message.type === "string" ? scrub(message) : null;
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

  /** Oda sahibine gelen bağlantı; doğrudan ya da aktarmalı olması fark etmez. */
  function accept(connection) {
    let token = "";
    connection.on("data", (raw) => {
      const message = parse(raw, LONGEST);
      if (!message) return;
      if (!token) {
        if (message.type !== "hello") return;
        // Eski sürümün anahtarı kısadır; oda sahibi ona sürümün farklı olduğunu söyleyebilsin diye kabul edilir.
        if (!/^[A-Z0-9]{8,64}$/.test(message.token || "")) return;
        token = publicOf(message.token);
        delete message.token;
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
  }

  /** Oda sahibine doğrudan hat. Açılamazsa hata verir; missing: tanıştırma sunucusunda böyle bir oda yok. */
  async function direct(code) {
    const fresh = await connect();
    try {
      return await new Promise((resolve, reject) => {
        const connection = fresh.connect(PREFIX + code, { reliable: true });
        connection.owner = fresh;
        const timer = setTimeout(() => reject(new Error("Hat açılamadı.")), 15000);
        const fail = (error) => {
          clearTimeout(timer);
          reject(error);
        };
        connection.on("iceStateChanged", (state) => { if (state === "failed") fail(new Error("Hat açılamadı.")); });
        connection.on("open", () => {
          clearTimeout(timer);
          resolve(connection);
        });
        fresh.on("error", (error) => fail(Object.assign(new Error(error.type), { missing: error.type === "peer-unavailable" })));
      });
    } catch (error) {
      fresh.destroy();
      throw error;
    }
  }

  function connect(id, key) {
    return new Promise((resolve, reject) => {
      if (!window.Peer) {
        reject(new Error("Bağlantı kitaplığı yüklenemedi."));
        return;
      }
      const fresh = makePeer(id, key);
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
