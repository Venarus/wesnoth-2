// Aktarma: iki internet hattı birbirine doğrudan ulaşamayınca mesajlar herkese açık iki MQTT sunucusundan geçer.
// Sunucular içeriği göremez: her bağlantı kendi anahtarını kurar (ECDH) ve her mesaj şifreli gider (AES-GCM).
// Bağlantı nesnesi PeerJS'inkiyle aynı biçimde kullanılır: open, send(yazı), close(), on(olay, işlev).
(function () {
  "use strict";

  // İki ayrı kurum: biri kapanır ya da yavaşlarsa öteki yeter.
  const PUBLIC = ["wss://broker.hivemq.com:8884/mqtt", "wss://broker.emqx.io:8084/mqtt"];
  const OWN_KEY = "wesnoth2-sunucu";
  /** Kendi sunucunun adı: Ayarlar'da yazılan ya da oyunun açıldığı Docker sunucusu (ayar.js). Yoksa boş. */
  function own() {
    const kept = typeof localStorage === "undefined" ? "" : localStorage.getItem(OWN_KEY) || "";
    if (kept) return kept;
    return window.SERVERS?.relay && location.protocol === "https:" ? location.host : "";
  }
  /** Yazılanı sunucu adına indirger: "https://oyun.site/#oda=AB" -> "oyun.site". Uygun değilse boş. */
  const nameOf = (value) => /^(?:https?:\/\/|wss?:\/\/)?((?:[a-z0-9-]+\.)+[a-z0-9-]{2,}(?::\d{2,5})?)(?:[/#?].*)?$/i.exec(String(value).trim())?.[1].toLowerCase() || "";
  // Kendi sunucun varsa önce o; genel sunucular yine açık kalır ki ayarı yapmamış arkadaşın da odanı bulsun.
  const brokers = () => [...(own() ? [`wss://${own()}/mqtt`] : []), ...PUBLIC];
  const PIECE = 9000;
  const RESEND = 2600;
  const GIVE_UP = 14;
  const text = new TextEncoder();
  const plain = new TextDecoder();
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const token = () => Array.from(crypto.getRandomValues(new Uint8Array(9)), (n) => n.toString(36).padStart(2, "0")).join("").slice(0, 16);

  function toBase64(bytes) {
    let binary = "";
    for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
    return btoa(binary);
  }
  const fromBase64 = (code) => Uint8Array.from(atob(code), (c) => c.charCodeAt(0));

  // ---------------------------------------------------------------- MQTT 3.1.1'in oyuna yeten kısmı

  function packet(head, ...parts) {
    const size = parts.reduce((sum, part) => sum + part.length, 0);
    const bytes = [head];
    let left = size;
    do {
      bytes.push((left % 128) | (left > 127 ? 128 : 0));
      left = Math.floor(left / 128);
    } while (left);
    const out = new Uint8Array(bytes.length + size);
    out.set(bytes);
    let at = bytes.length;
    for (const part of parts) {
      out.set(part, at);
      at += part.length;
    }
    return out;
  }
  const word = (value) => {
    const body = text.encode(value);
    return new Uint8Array([body.length >> 8, body.length & 255, ...body]);
  };

  /** Bir sunucuya açık hat. Koparsa kendisi yeniden bağlanır ve dinlediği konuları yeniler. */
  function makeLine(url, topics, hear) {
    let socket = null;
    let rest = new Uint8Array(0);
    let beat = 0;
    let tries = 0;
    let serial = 1;
    const line = { ready: false, dead: false };
    const send = (bytes) => { if (socket?.readyState === 1) socket.send(bytes); };
    line.subscribe = (topic) => {
      if (line.ready) send(packet(0x82, new Uint8Array([(++serial >> 8) & 255, serial & 255]), word(topic), new Uint8Array([0])));
    };
    line.unsubscribe = (topic) => {
      if (line.ready) send(packet(0xa2, new Uint8Array([(++serial >> 8) & 255, serial & 255]), word(topic)));
    };
    line.publish = (topic, message) => {
      if (line.ready) send(packet(0x30, word(topic), text.encode(message)));
      return line.ready;
    };
    line.close = () => {
      line.dead = true;
      line.ready = false;
      clearInterval(beat);
      send(new Uint8Array([0xe0, 0]));
      socket?.close();
    };
    function take(bytes) {
      const all = new Uint8Array(rest.length + bytes.length);
      all.set(rest);
      all.set(bytes, rest.length);
      let at = 0;
      while (at + 2 <= all.length) {
        let size = 0;
        let step = 1;
        let next = at + 1;
        let byte;
        do {
          if (next >= all.length) {
            rest = all.slice(at);
            return;
          }
          byte = all[next++];
          size += (byte & 127) * step;
          step *= 128;
        } while (byte & 128);
        if (next + size > all.length) break;
        const kind = all[at] >> 4;
        const body = all.subarray(next, next + size);
        if (kind === 2) {
          if (body[1] !== 0) socket.close();
          else {
            line.ready = true;
            tries = 0;
            for (const topic of topics.keys()) line.subscribe(topic);
          }
        } else if (kind === 3) {
          const length = (body[0] << 8) | body[1];
          hear(plain.decode(body.subarray(2, 2 + length)), plain.decode(body.subarray(2 + length + ((all[at] & 6) ? 2 : 0))), line);
        }
        at = next + size;
      }
      rest = all.slice(at);
    }
    function open() {
      if (line.dead) return;
      rest = new Uint8Array(0);
      try {
        socket = new WebSocket(url, "mqtt");
      } catch {
        setTimeout(open, 5000);
        return;
      }
      const mine = socket;
      mine.binaryType = "arraybuffer";
      mine.onopen = () => mine.send(packet(0x10, word("MQTT"), new Uint8Array([4, 2, 0, 60]), word(`w2${token()}`)));
      mine.onmessage = ({ data }) => take(new Uint8Array(data));
      mine.onerror = () => {};
      mine.onclose = () => {
        line.ready = false;
        clearInterval(beat);
        if (!line.dead) setTimeout(open, Math.min(8000, 700 * 2 ** tries++));
      };
      clearInterval(beat);
      beat = setInterval(() => send(new Uint8Array([0xc0, 0])), 25000);
    }
    open();
    return line;
  }

  // ---------------------------------------------------------------- ortak hatlar

  /** Dinlenen konular: konu -> işlev. Hatlar ilk kullananla açılır, son bırakanla kapanır. */
  const topics = new Map();
  let lines = [];
  let resting = 0;
  function wake() {
    clearTimeout(resting);
    if (!lines.length) lines = brokers().map((url) => makeLine(url, topics, (topic, message, line) => topics.get(topic)?.(message, line)));
  }
  function rest() {
    clearTimeout(resting);
    resting = setTimeout(() => {
      if (topics.size) return;
      lines.forEach((line) => line.close());
      lines = [];
    }, 4000);
  }
  function listen(topic, handler) {
    wake();
    topics.set(topic, (message, line) => {
      let parsed;
      try {
        parsed = JSON.parse(message);
      } catch {
        return;
      }
      if (parsed && typeof parsed === "object") handler(parsed, line);
    });
    lines.forEach((line) => line.subscribe(topic));
    return () => {
      topics.delete(topic);
      lines.forEach((line) => line.unsubscribe(topic));
      rest();
    };
  }
  /** Mesajı yollar: only verilirse yalnız o hattan, yoksa açık olan bütün hatlardan. */
  function say(topic, message, only = null) {
    const body = JSON.stringify(message);
    if (only?.ready) {
      only.publish(topic, body);
      return;
    }
    for (const line of lines) line.publish(topic, body);
  }
  async function ready(ms = 9000) {
    wake();
    const end = Date.now() + ms;
    while (Date.now() < end) {
      if (lines.some((line) => line.ready)) return true;
      await wait(80);
    }
    throw new Error("Aktarma sunucularına ulaşılamadı.");
  }

  // ---------------------------------------------------------------- şifreli bağlantı

  const keyPair = () => crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, false, ["deriveKey"]);
  const publicOf = async (pair) => toBase64(new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey)));
  async function secretOf(pair, theirs) {
    const key = await crypto.subtle.importKey("raw", fromBase64(theirs), { name: "ECDH", namedCurve: "P-256" }, false, []);
    return crypto.subtle.deriveKey({ name: "ECDH", public: key }, pair.privateKey, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  }
  const through = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());

  /**
   * Sıralı ve kayıpsız mesajlaşma: her mesaj numaralıdır, parçalara bölünür, karşı taraf alana kadar yeniden yollanır.
   * frame(içerik): karşı tarafa giden zarfı konusuna yollar.
   */
  function makeLink(key, frame, gone) {
    const handlers = { data: [], close: [], error: [] };
    const waiting = new Map();
    const arriving = new Map();
    const finished = new Map();
    let sent = 0;
    let delivered = 0;
    let best = null;
    let writing = Promise.resolve();
    let reading = Promise.resolve();
    const emit = (name, value) => handlers[name].forEach((handler) => handler(value));
    const link = {
      open: true, relayed: true,
      on(name, handler) { (handlers[name] = handlers[name] || []).push(handler); },
      send(body) {
        if (!link.open) return;
        const n = ++sent;
        writing = writing.then(async () => {
          const iv = crypto.getRandomValues(new Uint8Array(12));
          const small = await through(text.encode(body), new CompressionStream("gzip"));
          const hidden = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, small));
          const whole = new Uint8Array(12 + hidden.length);
          whole.set(iv);
          whole.set(hidden, 12);
          const code = toBase64(whole);
          const pieces = Array.from({ length: Math.ceil(code.length / PIECE) }, (_, i) => ({ k: "d", n, i, m: Math.ceil(code.length / PIECE), b: code.slice(i * PIECE, (i + 1) * PIECE) }));
          waiting.set(n, { pieces, at: Date.now(), tries: 0 });
          for (const piece of pieces) frame(piece, best);
        }).catch((error) => console.warn("Mesaj yollanamadı", error));
      },
      close(quiet = false) {
        if (!link.open) return;
        // Son mesajın (veda, oda kapandı) yola çıkmasına yetecek kadar beklenir.
        writing.then(() => {
          if (!quiet) frame({ k: "x" }, null);
          link.open = false;
          clearInterval(timer);
          gone();
          emit("close");
        });
      },
      /** Karşı taraftan gelen zarf. */
      take(message, line) {
        if (message.k === "x") {
          link.close(true);
          return;
        }
        if (message.k === "a") {
          best = line;
          for (const n of waiting.keys()) if (n <= message.n) waiting.delete(n);
          return;
        }
        if (message.k !== "d" || !Number.isInteger(message.n) || message.m > 400) return;
        if (message.n <= delivered) {
          frame({ k: "a", n: delivered }, line);
          return;
        }
        if (finished.has(message.n)) return;
        const parts = arriving.get(message.n) || new Array(message.m).fill(null);
        parts[message.i] = message.b;
        arriving.set(message.n, parts);
        if (parts.some((part) => part === null)) return;
        arriving.delete(message.n);
        finished.set(message.n, null);
        reading = reading.then(async () => {
          const whole = fromBase64(parts.join(""));
          const small = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: whole.subarray(0, 12) }, key, whole.subarray(12)));
          finished.set(message.n, plain.decode(await through(small, new DecompressionStream("gzip"))));
          while (finished.get(delivered + 1)) {
            const body = finished.get(++delivered);
            finished.delete(delivered);
            emit("data", body);
          }
          frame({ k: "a", n: delivered }, line);
        }).catch(() => finished.delete(message.n));
      },
    };
    const timer = setInterval(() => {
      for (const entry of waiting.values()) {
        if (Date.now() - entry.at < RESEND * Math.min(3, entry.tries + 1)) continue;
        entry.at = Date.now();
        entry.tries += 1;
        if (entry.tries > GIVE_UP) {
          link.close();
          return;
        }
        for (const piece of entry.pieces) frame(piece, null);
      }
    }, 900);
    return link;
  }

  const homeOf = (code) => `wesnoth2/${window.Net.sha256(`oda:${code}`).slice(0, 24)}`;

  window.Relay = {
    brokers, own, ready, listen, say, token,
    /** Kendi sunucunu yazar; boş yazı genel sunuculara döner. Dönen: kaydedilen ad ya da yazı geçersizse null. */
    choose(value) {
      const name = nameOf(value);
      if (String(value).trim() && !name) return null;
      if (name) localStorage.setItem(OWN_KEY, name);
      else localStorage.removeItem(OWN_KEY);
      lines.forEach((line) => line.close());
      lines = [];
      if (topics.size) wake();
      return name;
    },
    /** Oda sahibi: bu kodla gelenleri bekler. Sunucular geç açılsa da kapı dinlenir. Dönen: { ready, stop }. */
    host(code, arrive) {
      const home = homeOf(code);
      const guests = new Map();
      const stop = listen(`${home}/h`, async (message, line) => {
        const { g } = message;
        if (typeof g !== "string" || !/^[a-z0-9]{8,20}$/.test(g)) return;
        const guest = guests.get(g);
        if (message.k !== "hi") {
          guest?.link?.take(message, line);
          return;
        }
        if (guest) {
          // Yanıt yolda kaybolmuş olabilir.
          if (guest.reply) say(`${home}/${g}`, guest.reply);
          return;
        }
        if (guests.size > 40) return;
        const fresh = {};
        guests.set(g, fresh);
        try {
          const pair = await keyPair();
          const key = await secretOf(pair, message.pub);
          fresh.link = makeLink(key, (body, only) => say(`${home}/${g}`, body, only), () => guests.delete(g));
          fresh.reply = { k: "ok", pub: await publicOf(pair) };
          arrive(fresh.link);
          say(`${home}/${g}`, fresh.reply);
        } catch {
          guests.delete(g);
        }
      });
      return {
        ready: ready(6000).then(() => true, () => false),
        stop() {
          for (const { link } of guests.values()) link?.close();
          setTimeout(stop, 600);
        },
      };
    },
    /** Konuk: odanın kapısını çalar. Dönen: açık bağlantı. Yanıt gelmezse hata verir. */
    async join(code, ms = 14000) {
      const home = homeOf(code);
      const g = token();
      const pair = await keyPair();
      const hello = { k: "hi", g, pub: await publicOf(pair) };
      let link = null;
      let answer = null;
      const answered = new Promise((resolve) => { answer = resolve; });
      const stop = listen(`${home}/${g}`, async (message, line) => {
        if (message.k === "ok" && !link) answer(message.pub);
        else link?.take(message, line);
      });
      try {
        await ready(12000);
        const end = Date.now() + ms;
        let theirs = null;
        while (!theirs && Date.now() < end) {
          say(`${home}/h`, hello);
          theirs = await Promise.race([answered, wait(1300)]);
        }
        if (!theirs) throw Object.assign(new Error("Bu kodda açık oda yok."), { empty: true });
        const key = await secretOf(pair, theirs);
        link = makeLink(key, (body, only) => say(`${home}/h`, { ...body, g }, only), stop);
        return link;
      } catch (error) {
        stop();
        throw error;
      }
    },
  };
})();
