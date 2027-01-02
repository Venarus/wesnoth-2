// Oda: kimler var, kim hangi orduyu yonetiyor, ayarlar, sohbet; savas surerken katilma, kopma ve geri donme.
// Oda sahibinin listesi gecerlidir; oyuncular istek yollar, oda sahibi uygular ve herkese dagitir.
(function () {
  "use strict";

  const E = window.Engine;
  const V = window.View;
  const Net = window.Net;
  const $ = (name) => document.getElementById(name);
  const NAME_KEY = "wesnoth2-ad";
  const HOST_KEY = "wesnoth2-odam";
  /** Oda sahibi uygulamasını yeniden açana kadar yaklaşık iki dakika beklenir. */
  const RETRIES = 30;
  const FACTIONS = Object.keys(E.FACTIONS);
  const TEAMS = [[0, "Tek başına"], [1, "Takım A"], [2, "Takım B"], [3, "Takım C"], [4, "Takım D"]];
  const TIMERS = [[0, "Sınırsız"], [60, "1 dakika"], [120, "2 dakika"], [180, "3 dakika"], [300, "5 dakika"]];
  const ROOMS = [["dar", "Dar"], ["normal", "Normal"], ["genis", "Geniş"]];
  const BOT_NAMES = ["Demir Yumruk", "Gece Kuzgunu", "Kızıl Tilki", "Buz Nefes", "Kum Yılanı", "Taş Dede", "Fırtına Ana", "Kara Pençe", "Sarı Sancak", "Sessiz Bıçak", "Kor Göz", "Uzun Gölge", "Çelik Kanat", "Dikenli Yol", "Ay Hırsızı", "Son Mızrak"];

  /** Başkasından gelen yazı ekrana HTML olarak girmesin. */
  const clean = (text, length = 18) => String(text ?? "").replace(/[<>&"'`\\\u0000-\u001f]/g, "").replace(/\s+/g, " ").trim().slice(0, length);
  const pickOne = (list) => list[Math.floor(Math.random() * list.length)];

  let room = null;
  let chat = [];
  let invite = "";
  let watcher = 0;
  let turnStart = 0;
  let awaited = null;
  let retry = 0;
  /** Menüden "arkadaşlarınla" denince oda bu ayarlarla kurulur. */
  let wish = null;
  const pending = new Set();

  const seatOf = (id) => room?.seats.find((s) => s.id === id);
  const mySeat = () => seatOf(Net.me);
  const armies = () => room.seats.filter((s) => !s.watch);
  const myName = () => localStorage.getItem(NAME_KEY) || "";

  // ---------------------------------------------------------------- giriş penceresi

  const KINDS = [["savas", "Meydan Savaşı"], ["tepe", "Tepeyi Tut"], ["bayrak", "Bayrak Kapmaca"], ["son", "Son Kalan"], ["av", "Canavar Avı"], ["senaryo", "Ortak Senaryo"], ["fetih", "Ortak Fetih"]];
  /** Yalnız iki kişiyle oynananlar. */
  const forTwo = (mode) => mode === "senaryo" || mode === "fetih";

  function entrance(message = "", code = "", preset = null) {
    wish = preset;
    const suggested = myName() || `Komutan ${10 + Math.floor(Math.random() * 90)}`;
    Game.openWindow(`
      <h2>${preset ? KINDS.find(([key]) => key === preset.mode)[1] : "Birlikte Oyna"}</h2>
      ${message ? `<p class="eksi">${clean(message, 200)}</p>` : ""}
      <label class="oda-ad">Adın <input id="g-ad" maxlength="18" value="${clean(suggested)}" autocomplete="off"></label>
      <div class="oda-kapi">
        <button id="g-kur" class="oda-kart ana"><b>Oda Kur</b><span>Kaç kişi olursanız olun. Harita kalabalığa göre büyür, eksik yerlere bilgisayar koyabilirsin.</span></button>
        <div class="oda-kart"><b>Odaya Katıl</b><span>Oda sahibinin verdiği 5 harfli kod.</span>
          <div class="secim"><input id="g-kod" maxlength="5" placeholder="KOD" value="${clean(code, 5)}" autocomplete="off"><button id="g-katil">Katıl</button></div></div>
      </div>
      ${keptRoom() ? `<button id="g-donus" class="oda-kart donus"><b>Yarım kalan odanı aç</b><span>Kod aynı kalır: <b>${keptRoom().room.code}</b>. Arkadaşların aynı adla girince ordularını geri alır.</span></button>` : ""}
      <fieldset class="acik-odalar"><legend>Açık odalar</legend><div id="g-liste"><span class="bos">Aranıyor…</span></div><button id="g-yenile">Yenile</button></fieldset>
      <div class="eylemler"><button id="g-mektup">Sırayla Oyna (Kodla)</button><button id="g-test">Bağlantı Testi</button><button id="g-geri">Geri</button></div>`);
    const showRooms = async () => {
      const box = $("g-liste");
      box.innerHTML = '<span class="bos">Aranıyor…</span>';
      let list = [];
      let fault = "";
      try {
        list = await window.Lobby.list();
      } catch {
        fault = "Listeye ulaşılamadı. İnternet bağlantını kontrol et.";
      }
      if (!box.isConnected) return;
      box.innerHTML = list.map((r) => `<button data-gir="${r.code}"><b>${clean(r.host)}</b><span>${clean(r.map, 40)}</span><small>${r.players} oyuncu, ${r.armies} ordu${r.started ? " · savaş sürüyor, izleyebilirsin" : ""}</small></button>`).join("")
        || `<span class="bos">${fault || "Şu an açık oda yok. Bir oda kurup \"Herkese açık\" kutusunu işaretle."}</span>`;
      box.querySelectorAll("[data-gir]").forEach((b) => b.addEventListener("click", () => {
        keepName();
        enter(b.dataset.gir);
      }));
    };
    const keepName = () => {
      const name = clean($("g-ad").value) || suggested;
      localStorage.setItem(NAME_KEY, name);
      return name;
    };
    const go = () => {
      const wanted = $("g-kod").value.trim();
      if (wanted.length < 5) {
        $("g-kod").focus();
        return;
      }
      keepName();
      enter(wanted);
    };
    Game.on("#g-kur", () => {
      keepName();
      host();
    });
    Game.on("#g-katil", go);
    Game.on("#g-test", () => lineWindow(() => entrance("", code, preset)));
    Game.on("#g-mektup", () => window.Letters.window());
    Game.on("#g-donus", () => {
      keepName();
      reopen(keptRoom());
    });
    Game.on("#g-yenile", showRooms);
    showRooms();
    $("g-kod").addEventListener("keydown", (event) => { if (event.key === "Enter") go(); });
    Game.on("#g-geri", Game.closeWindow);
    Game.setEscape(Game.closeWindow);
    (code ? $("g-ad") : $("g-kod")).focus();
  }

  /** Bağlantı testi: hangi yolların açık olduğunu gösterir. Biri bile açıksa oynanır. */
  function lineWindow(back) {
    const LINE = {
      uygun: [true, "Doğrudan bağlantı", "Hattın uygun. Arkadaşınınki de uygunsa arada kimse olmadan bağlanırsınız."],
      zor: [null, "Doğrudan bağlantı", "İnternetin her bağlantıya başka bir dış kapı veriyor (mobil internette ve ortak adresli hatlarda olur). Sorun değil: oyun aktarmadan bağlanır."],
      belirsiz: [null, "Doğrudan bağlantı", "Tam ölçülemedi. Olmazsa oyun aktarmadan bağlanır."],
      kapali: [null, "Doğrudan bağlantı", "Bu ağ doğrudan bağlantıya izin vermiyor (okul, iş yeri, bazı VPN'ler). Oyun aktarmadan bağlanır."],
    };
    const draw = (result) => {
      const row = (ok, title, text) => `<div class="hat ${ok === null ? "" : ok ? "iyi" : "kotu"}">${window.Icon.svg(ok === null ? "tur" : ok ? "tik" : "carpi")}<span><b>${title}</b>${text}</span></div>`;
      const fine = result && (result.relay || (result.broker && result.line === "uygun"));
      Game.openWindow(`<h2>Bağlantı Testi</h2>
        ${result ? `<p class="${fine ? "arti" : "eksi"}">${fine ? "Arkadaşınla oynayabilirsin." : "Oyunun sunucularına ulaşılamıyor. İnternetini, güvenlik duvarını ya da VPN'i kontrol et."}</p>`
          + row(...LINE[result.line]) + row(result.relay, "Aktarma", result.relay ? "Hazır. Doğrudan hat açılmazsa mesajlar şifreli olarak buradan geçer." : "Ulaşılamıyor.")
          + row(result.broker, "Tanıştırma sunucusu", result.broker ? "Hazır." : "Ulaşılamıyor.")
        : `<div class="oda-bekle"></div><p>Hattın ölçülüyor…</p>`}
        <div class="eylemler"><button id="t-yine" ${result ? "" : "disabled"}>Yeniden Ölç</button><button class="ana" id="t-geri">Geri</button></div>`);
      Game.on("#t-yine", () => lineWindow(back));
      Game.on("#t-geri", back);
      Game.setEscape(back);
    };
    draw(null);
    const waiting = () => $("t-yine")?.disabled;
    Net.test().then((result) => { if (waiting()) draw(result); }, () => { if (waiting()) draw({ broker: false, line: "belirsiz", relay: false }); });
  }

  function waitWindow(text) {
    Game.openWindow(`<h2>${text}</h2><div class="oda-bekle"></div><div class="eylemler"><button id="w-iptal">Vazgeç</button></div>`);
    Game.on("#w-iptal", () => {
      retry = 0;
      leave();
      entrance();
    });
    Game.setEscape(null);
  }

  // ---------------------------------------------------------------- oda sahibi

  const freshSeat = (id, name, extra = {}) => ({ id, name, faction: pickOne(FACTIONS), team: 0, ready: false, watch: false, online: true, ...extra });

  async function host() {
    waitWindow("Oda kuruluyor…");
    try {
      const code = await Net.open();
      room = {
        code, started: false, seats: [freshSeat(Net.me, myName(), { host: true, ready: true })],
        set: { mode: "savas", beast: "ejder", story: "sancak", kind: "dost", goal: "kisa", resume: true, map: "kalabalik", theme: "yaz", size: "normal", seed: 1 + Math.floor(Math.random() * 9000), timer: 0, difficulty: "normal", open: false, fog: false, shroud: false, weather: true, relics: true, powers: true, ...(wish || {}) },
      };
      wish = null;
      chat = [];
      open();
    } catch (error) {
      Net.close();
      entrance(error.message);
    }
  }

  /** Oda sahibinde her değişiklikten sonra: herkese dağıt, ekranı yenile. */
  function publish() {
    if (!Net.host) return;
    if (room.set.mode === "senaryo") {
      const story = storyOf(room.set.story);
      Object.assign(room.set, { chapter: story.at ?? Game.campaignOf(room.set.story).start, done: story.done.length });
    }
    room.set.kept = room.set.mode === "fetih" && keptRealm() ? `${window.Conquest.owned(keptRealm()).length + window.Conquest.owned(keptRealm(), keptRealm().mate.faction).length} bölge, ${keptRealm().season}. mevsim` : "";
    Net.broadcast({ type: "lobby", room });
    remember();
    render();
    advertise();
  }
  /** "Herkese açık" işaretliyse oda ilan tahtasında görünür. */
  function advertise() {
    window.Lobby.announce(Net.host && room?.set.open ? { code: room.code, host: room.seats.find((s) => s.host)?.name, map: roomMap().name, players: room.seats.filter((s) => !s.bot && s.online).length, armies: armies().length, started: room.started } : null);
  }

  function remember() {
    if (!Net.host || !room) return;
    try {
      // Uygulama kapansa da oda geri açılabilsin; sekme işareti yalnız sayfa yenilenince kendiliğinden dönmek içindir.
      localStorage.setItem(HOST_KEY, JSON.stringify({ at: Date.now(), key: Net.key, room, state: room.started && Game.state?.winner === null ? Game.state : null }));
      sessionStorage.setItem(HOST_KEY, room.code);
      window.Masaustu?.flush();
    } catch {
      forget();
    }
  }
  function forget() {
    localStorage.removeItem(HOST_KEY);
    sessionStorage.removeItem(HOST_KEY);
  }
  /** Oyun kapanınca yarım kalan oda: savaşı süren ve bir günden eski olmayan. */
  function keptRoom() {
    try {
      const kept = JSON.parse(localStorage.getItem(HOST_KEY));
      return kept?.room?.code && kept.state?.sides && Date.now() - kept.at < 86400000 ? kept : null;
    } catch {
      return null;
    }
  }

  const uniqueName = (name, id) => {
    let result = name;
    for (let n = 2; room.seats.some((s) => s.name === result && s.id !== id); n++) result = `${name.slice(0, 15)} ${n}`;
    return result;
  };

  function welcome(token, message) {
    if (message.version !== Net.VERSION) {
      Net.sendTo(token, { type: "refuse", text: "Oyun sürümünüz oda sahibininkinden farklı. İkinizde de aynı sürüm olmalı: uygulamada en yeni dosyayı açın, tarayıcıda sayfayı yenileyin." });
      return;
    }
    const name = clean(message.name) || "Adsız";
    // Kopan biri aynı kimlikle ya da aynı adla dönerse yerini geri alır.
    let seat = seatOf(token) || room.seats.find((s) => !s.bot && !s.online && s.name === name);
    if (seat) {
      const before = seat.id;
      Object.assign(seat, { id: token, online: true });
      say(null, `${seat.name} geri döndü.`);
      if (room.started) giveSides(before, token);
    } else {
      seat = freshSeat(token, uniqueName(name, token), { watch: room.started });
      room.seats.push(seat);
      say(null, room.started ? `${seat.name} izlemeye geldi.` : `${seat.name} odaya girdi.`);
    }
    window.Sound.play("capture");
    Net.sendTo(token, { type: "chatlog", chat: chat.slice(-30) });
    publish();
    if (room.started) snapshot(token);
    else if (room.realm && mate()?.id === token) Net.sendTo(token, { type: "realm", c: window.Conquest.realm });
  }

  /** Bir ordunun sahibini değiştirir ve herkese duyurur. */
  function seatSide(side, change) {
    Object.assign(Game.state.sides[side], change);
    Net.broadcast({ type: "side", side, change });
    Game.reseat();
  }
  function giveSides(before, token) {
    Game.state.sides.forEach((side, i) => { if (side.owner === before && !side.out) seatSide(i, { owner: token, bot: false }); });
  }

  Net.onLeave = (token) => {
    const seat = seatOf(token);
    if (!room || !seat) return;
    if (!room.started) {
      room.seats = room.seats.filter((s) => s !== seat);
      say(null, `${seat.name} odadan çıktı.`);
      publish();
      return;
    }
    seat.online = false;
    let left = false;
    Game.state.sides.forEach((side, i) => {
      if (side.owner !== token || side.out || side.bot) return;
      left = true;
      seatSide(i, { bot: true });
    });
    say(null, left ? `${seat.name} koptu, ordusunu şimdilik bilgisayar yönetiyor.` : `${seat.name} ayrıldı.`);
    if (awaited?.owner === token) Net.push("choice", { from: token, id: awaited.id, choice: null });
    Net.push("action", { wake: true });
    publish();
  };

  /** Durumun tamamını bir oyuncuya yollar; hamle ortasındaysa bitmesini bekler. */
  function snapshot(token) {
    pending.add(token);
    if (!Game.busy) settled();
  }
  function settled() {
    if (!Net.host) return;
    for (const token of pending) Net.sendTo(token, { type: "start", state: Game.state });
    pending.clear();
    remember();
  }

  /** Sırası gelip oynamayan oyuncunun turunu bitirir. */
  function skip() {
    const side = Game.state.sides[Game.state.side];
    if (!Net.host || side.controller !== "remote" || side.bot) return;
    if (awaited) Net.push("choice", { from: awaited.owner, id: awaited.id, choice: null });
    Net.push("action", { from: side.owner, action: { type: "end" }, before: Game.digest(), forced: true });
    pending.add(side.owner);
    say(null, `${side.name} için sıra geçildi.`);
  }

  function hostHears(token, message) {
    if (message.type === "hello") {
      welcome(token, message);
      return;
    }
    const seat = seatOf(token);
    if (!seat) return;
    if (message.type === "chat") say(seat.name, clean(message.text, 160));
    else if (message.type === "point") pointed(seat.name, Number(message.hex), token);
    else if (message.type === "me") changeSeat(seat, message.change || {});
    else if (message.type === "action") Net.push("action", { from: token, action: message.action, before: message.before });
    else if (message.type === "choice") Net.push("choice", { from: token, id: message.id, choice: message.choice });
    else if (message.type === "ask") snapshot(token);
    else if (message.type === "yield") yieldSides(token);
    else if (message.type === "claim") claim(token, Number(message.side));
    else if (message.type === "realm" && room.realm && mate()?.id === token) window.Conquest.hear(message.op);
  }

  function changeSeat(seat, change) {
    if (room.started) return;
    if (FACTIONS.includes(change.faction)) {
      seat.faction = change.faction;
      delete seat.army;
    }
    // Kendi ordusuyla gelen: tanım burada süzülür, geçersizse eski ordusu kalır.
    if (change.army && typeof change.army === "object") {
      const key = window.MyArmy.keyOf(change.army);
      if (E.enlist(key, change.army)) Object.assign(seat, { faction: key, army: change.army });
    }
    if (TEAMS.some(([t]) => t === change.team)) seat.team = change.team;
    if (typeof change.watch === "boolean") seat.watch = change.watch;
    if (typeof change.ready === "boolean") seat.ready = change.ready;
    if (change.name) seat.name = uniqueName(clean(change.name) || seat.name, seat.id);
    publish();
  }

  function yieldSides(token) {
    Game.state.sides.forEach((side, i) => { if (side.owner === token && !side.out) seatSide(i, { bot: true, owner: "" }); });
    say(null, `${seatOf(token)?.name} ordusunu bilgisayara bıraktı.`);
    Net.push("action", { wake: true });
  }

  function claim(token, index) {
    const side = Game.state?.sides[index];
    if (!room.started || !side || side.out || !side.bot || Game.state.sides.some((s) => s.owner === token && !s.bot && !s.out)) return;
    const seat = seatOf(token);
    say(null, `${seat.name}, ${side.name} ordusunu devraldı.`);
    seatSide(index, { owner: token, bot: false, name: seat.name });
    if (token === Net.me) {
      Net.push("action", { wake: true });
      Game.refresh();
    } else snapshot(token);
  }

  // ---------------------------------------------------------------- oyuncu

  async function enter(code) {
    waitWindow("Odaya bağlanılıyor…");
    chat = [];
    room = null;
    try {
      await Net.join(code, { name: myName() });
      retry = 0;
      setHash(Net.code);
      keepTime();
    } catch (error) {
      Net.close();
      if (retry > 0) return;
      setHash("");
      entrance(error.message, code);
    }
  }

  function guestHears(message) {
    if (message.type === "lobby") {
      const first = !room;
      room = message.room;
      room.code = Net.code;
      room.seats.forEach((seat) => {
        seat.name = clean(seat.name);
        if (seat.army) E.enlist(seat.faction, seat.army);
        if (!E.FACTIONS[seat.faction]) seat.faction = "human";
      });
      if (first && !room.started) open();
      else render();
    } else if (message.type === "start") {
      message.state.sides.forEach((side) => { side.name = clean(side.name); });
      message.state.units.forEach((unit) => { unit.name = clean(unit.name, 30); });
      hide();
      turnStart = performance.now();
      Game.takeState(message.state);
    } else if (message.type === "realm" && message.c) {
      hide();
      window.Conquest.receive(message.c, { who: 1, send: (op) => Net.send({ type: "realm", op }), leave: quit });
    } else if (message.type === "action") Net.push("action", message);
    else if (message.type === "choice") Net.push("choice", message);
    else if (message.type === "side" && Game.state?.sides[message.side]) {
      if (message.change.name) message.change.name = clean(message.change.name);
      Object.assign(Game.state.sides[message.side], message.change);
      Game.reseat();
    } else if (message.type === "chat") hear(message.from ? clean(message.from) : null, clean(message.text, 200));
    else if (message.type === "chatlog") {
      chat = message.chat.map(({ from, text }) => ({ from: from ? clean(from) : null, text: clean(text, 200) }));
      drawChat();
    } else if (message.type === "point") pointed(clean(message.from), Number(message.hex));
    else if (message.type === "closed") gone(Game.playing && Game.state.winner === null);
    else if (message.type === "refuse" || message.type === "kicked") {
      const text = message.type === "kicked" ? "Oda sahibi seni odadan çıkardı." : clean(message.text, 120);
      leave();
      Game.leave();
      entrance(text);
    }
  }

  Net.onMessage = (from, message) => {
    if (Net.host) hostHears(from, message);
    else guestHears(message);
  };

  /** Oda sahibi yok oldu. Sayfasını yenilemiş olabilir: bir süre aynı odayı ararız. */
  Net.onClose = async () => {
    const code = room?.code;
    if (!code) return;
    const inBattle = Game.playing && Game.state.winner === null;
    retry = 1;
    waitWindow("Oda sahibiyle bağlantı koptu, yeniden bağlanılıyor…");
    for (; retry > 0 && retry <= RETRIES; retry++) {
      await enter(code);
      if (Net.active) return;
      if (retry === 0) return;
      waitWindow(`Oda sahibiyle bağlantı koptu, yeniden bağlanılıyor… (${retry}/${RETRIES})`);
      await new Promise((resolve) => setTimeout(resolve, 3000));
    }
    if (retry === 0) return;
    gone(inBattle);
  };

  function gone(inBattle) {
    retry = 0;
    // Ortak Fetih'in savaşı diyara bağlıdır, tek başına sürdürülmez.
    if (window.Conquest.shared) inBattle = false;
    leave(true);
    if (!inBattle) {
      Game.leave();
      entrance("Oda kapandı.");
      return;
    }
    Game.openWindow('<h2>Oda kapandı</h2><p>Oda sahibi ayrıldı. İstersen savaşı kendi başına, bilgisayara karşı sürdürebilirsin.</p><div class="eylemler"><button id="x-menu">Ana Menü</button><button class="ana" id="x-devam">Bilgisayarla Devam</button></div>');
    Game.on("#x-menu", Game.leave);
    Game.on("#x-devam", () => Game.goLocal());
  }

  // ---------------------------------------------------------------- sohbet

  function say(from, text) {
    if (!text) return;
    if (Net.host) Net.broadcast({ type: "chat", from, text });
    hear(from, text);
  }
  function hear(from, text) {
    chat.push({ from, text });
    if (chat.length > 80) chat.shift();
    drawChat();
    if ($("oda").hidden) Game.note(from ? `${from}: ${text}` : text);
    else if (from) window.Sound.play("click");
  }
  function talk(text) {
    const words = clean(text, 160);
    if (!words) return;
    if (Net.host) say(mySeat()?.name || myName(), words);
    else Net.send({ type: "chat", text: words });
  }
  /** Haritada bir yeri herkese gösterir: birkaç saniye yanıp sönen halka. */
  function point(hex) {
    const name = mySeat()?.name || myName();
    if (Net.host) pointed(name, hex);
    else {
      Net.send({ type: "point", hex });
      window.View.beacon(hex);
    }
  }
  function pointed(name, hex, from = "") {
    if (!Game.playing || !Game.state || !window.Engine.HEXES.includes(hex)) return;
    if (Net.host) Net.broadcast({ type: "point", hex, from: name }, from);
    window.View.beacon(hex);
    window.Sound.play("levelup");
    if (from || !Net.host) Game.note(`${name} bir yeri gösteriyor.`);
    if (!window.View.isOnScreen(hex) && (from || !Net.host)) window.View.focus(hex);
  }
  function drawChat() {
    const list = $("oda-yazilar");
    if (!list) return;
    list.innerHTML = chat.map(({ from, text }) => (from ? `<p><b>${from}:</b> ${text}</p>` : `<p class="olay">${text}</p>`)).join("");
    list.scrollTop = list.scrollHeight;
  }

  /** Savaş sırasında Enter ile açılan yazı satırı. */
  function chatLine() {
    if (!Net.active) return;
    const line = $("sohbet");
    line.hidden = false;
    line.value = "";
    line.focus();
  }

  // ---------------------------------------------------------------- oda ekranı

  function open() {
    Game.closeWindow();
    $("oda").hidden = false;
    $("oda").innerHTML = `
      <header class="oda-ust levha">
        <div><small>Oda kodu</small><b id="oda-kod" title="Kopyalamak için tıkla">${room.code}</b></div>
        <div class="oda-davet"><small id="oda-davet-yazi">Davet</small><div><code id="oda-bag"></code><button id="oda-kopya">Kopyala</button></div></div>
        <div class="bosluk"></div>
        <div class="oda-sayi" id="oda-sayi"></div>
        <button id="oda-cik">Odadan Çık</button>
      </header>
      <section class="oda-orta">
        <div id="oda-koltuklar"></div>
        <div id="oda-ben" class="levha"></div>
      </section>
      <aside class="oda-sag">
        <div class="levha oda-ayar"><canvas id="oda-harita" width="380" height="220"></canvas><p id="oda-harita-ad"></p><div id="oda-secenek"></div></div>
        <div class="levha oda-sohbet"><div id="oda-yazilar"></div><form id="oda-form"><input id="oda-mesaj" maxlength="160" placeholder="Bir şey yaz…" autocomplete="off"><button>Gönder</button></form></div>
        <button id="oda-basla" class="ana"></button>
        <p id="oda-uyari"></p>
      </aside>`;
    $("oda-form").addEventListener("submit", (event) => {
      event.preventDefault();
      talk($("oda-mesaj").value);
      $("oda-mesaj").value = "";
    });
    const copy = (button, text) => {
      copyText(text);
      const old = button.textContent;
      button.textContent = "Kopyalandı";
      setTimeout(() => { button.textContent = old; }, 1300);
    };
    $("oda-kopya").addEventListener("click", () => copy($("oda-kopya"), invite || room.code));
    $("oda-kod").addEventListener("click", () => copy($("oda-kod"), room.code));
    $("oda-cik").addEventListener("click", () => {
      leave();
      Game.leave();
    });
    $("oda-basla").addEventListener("click", () => {
      window.Sound.play("click");
      if (Net.host) start();
      else change({ ready: !mySeat()?.ready });
    });
    setHash(room.code);
    findInvite();
    drawChat();
    render();
    keepTime();
  }

  function keepTime() {
    clearInterval(watcher);
    watcher = setInterval(tick, 500);
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text);
      return;
    }
    const area = document.createElement("textarea");
    area.value = text;
    document.body.appendChild(area);
    area.select();
    document.execCommand("copy");
    area.remove();
  }

  /** Arkadaşların açacağı adres. localhost yalnız bu bilgisayarda çalışır, o yüzden gerçek adres sunucudan sorulur. */
  async function findInvite() {
    invite = "";
    let base = "";
    if (location.protocol.startsWith("http")) {
      base = location.origin + location.pathname;
      if (["localhost", "127.0.0.1", "[::1]"].includes(location.hostname)) {
        try {
          base = (await (await fetch("adres.json", { cache: "no-store" })).json()).adres || "";
        } catch {
          base = "";
        }
      }
    } else if (window.Relay?.own()) base = `https://${window.Relay.own()}/`; // Kendi sunucunda oyunun web sürümü de vardır.
    if (!$("oda-bag") || !room) return;
    // Sunucu adresini birkaç saniye geç öğrenebilir; öğrenene kadar arada bir sorarız.
    if (!base && location.protocol.startsWith("http") && !$("oda").hidden) setTimeout(() => { if (room && !invite) findInvite(); }, 2500);
    invite = base ? `${base}#oda=${room.code}` : "";
    $("oda-davet-yazi").textContent = invite ? "Davet bağlantısı (açan doğrudan odaya girer)" : "Davet: arkadaşların oyunu açıp bu kodu girsin";
    $("oda-bag").textContent = invite || room.code;
  }

  function setHash(code) {
    try {
      history.replaceState(null, "", code ? `#oda=${code}` : location.pathname + location.search);
    } catch {
      // Dosyadan açılan sayfada tarayıcı adresi değiştirtmeyebilir; oda kodu yine çalışır.
    }
  }
  const hide = () => { $("oda").hidden = true; };

  function change(patch) {
    if (Net.host) changeSeat(mySeat(), patch);
    else Net.send({ type: "me", change: patch });
  }

  const mate = () => room?.seats.find((s) => !s.host && !s.bot && !s.watch);
  /** Ortak senaryonun ilerlemesi oda sahibinde durur. */
  const TOGETHER_KEY = "wesnoth2-ortak";
  const REALM_KEY = "wesnoth2-ortak-fetih";
  const storyOf = (id) => ({ at: Game.campaignOf(id).start, done: [], flags: [], veterans: [], gold: 0, mate: {}, ...(Game.read(TOGETHER_KEY, {})[id] || {}) });
  const keptRealm = () => {
    const c = window.Conquest.mend(Game.read(REALM_KEY, null));
    return c?.mate && !c.over ? c : null;
  };
  /** Kalabalık haritada takım arkadaşları yan yana düşsün diye kaleler takım sırasına göre dağıtılır. */
  function byTeam(list) {
    return list.slice().sort((a, b) => (a.team || 99) - (b.team || 99));
  }
  let mapCache = { key: "" };
  function roomMap() {
    const count = Math.max(2, armies().length);
    const { map, theme, size, seed, mode = "savas" } = room.set;
    if (mode === "senaryo") {
      // Konuk, oda sahibinin ilerlemesini bilmez: bölüm oda ayarında gelir.
      const story = Game.campaignOf(room.set.story);
      const chapter = story.scenarios[room.set.chapter] || story.scenarios[story.start];
      return { config: chapter.map, name: `${story.name}: ${chapter.title}` };
    }
    if (mode === "fetih") return { config: { id: "taskopru" }, name: "Ortak Fetih" };
    if (mode !== "savas") {
      const players = armies().length || 1;
      const area = mode === "av" ? { players: players + 1, theme: window.Modes.BEASTS[room.set.beast].theme, room: players > 1 ? "normal" : "dar", seed } : { players: count, theme, room: count === 2 ? "hizli" : "dar", seed };
      const key = JSON.stringify(area);
      if (mapCache.key !== key) mapCache = { key, config: E.crowdMap(area) };
      return { config: mapCache.config, name: KINDS.find(([k]) => k === mode)[1] };
    }
    if (map !== "kalabalik" && count === 2) return { config: { id: map }, name: E.MAPS[map].name };
    const key = [count, theme, size, seed].join();
    if (mapCache.key !== key) mapCache = { key, config: E.crowdMap({ players: count, theme, room: size, seed }) };
    return { config: mapCache.config, name: mapCache.config.name };
  }

  function render() {
    if ($("oda").hidden || !room) return;
    const mine = mySeat();
    const list = armies();
    const colors = E.sideColors(room.seats.map((s) => s.faction));
    const colorOf = (seat) => colors[room.seats.indexOf(seat)];
    const people = room.seats.filter((s) => !s.bot).length;
    const own = window.MyArmy.mine();
    const { mode = "savas" } = room.set;
    $("oda-sayi").innerHTML = `<b>${people}</b> kişi · <b>${list.length}</b> ordu${Net.way === "aktarma" ? '<small title="İki internet hattı birbirine doğrudan ulaşamadığı için mesajlar şifreli olarak aktarma sunucusundan geçiyor.">aktarmalı bağlantı</small>' : ""}`;

    // Az kişiyken her oyuncu boydan sancak olur, kalabalıkta küçük karta iner.
    $("oda-koltuklar").classList.toggle("genis", room.seats.length <= 4);
    $("oda-koltuklar").innerHTML = room.seats.map((seat) => {
      const faction = E.FACTIONS[seat.faction];
      const tools = Net.host && !seat.host
        ? `<div class="koltuk-arac">${seat.bot ? `<button data-ordu-degis="${seat.id}" title="Ordusunu değiştir">${window.Icon.svg("human")}</button><button data-takim-degis="${seat.id}" title="Takımını değiştir">${window.Icon.svg("bayrak")}</button>` : ""}<button data-at="${seat.id}" title="${seat.bot ? "Kaldır" : "Odadan çıkar"}">${window.Icon.svg("carpi")}</button></div>` : "";
      return `<div class="koltuk ${seat === mine ? "ben" : ""} ${seat.watch ? "izler" : ""}" style="--renk:${colorOf(seat)}">
        <img src="${V.portrait(faction.leader, colorOf(seat), true)}" alt="">
        <div class="koltuk-yazi"><b>${seat.name}</b><span>${seat.watch ? "İzleyici" : mode === "senaryo" && seat.host ? E.FACTIONS[Game.campaignOf(room.set.story).faction].people : faction.people}</span>
          <div class="koltuk-alt">${seat.watch ? "" : `<i class="takim t${seat.team}">${TEAMS[seat.team][1]}</i>`}${seat.bot ? '<i class="durum">Bilgisayar</i>' : seat.host ? '<i class="durum hazir">Oda sahibi</i>' : `<i class="durum ${seat.ready ? "hazir" : ""}">${seat.ready ? "Hazır" : "Bekleniyor"}</i>`}</div></div>${tools}</div>`;
    }).join("") + (Net.host && !forTwo(mode) ? '<button class="koltuk ekle" id="oda-bot"><span>+</span>Bilgisayar Ekle</button>' : "");

    if (mine) {
      $("oda-ben").innerHTML = `<div class="oda-ordular">${FACTIONS.map((f) => `<button data-ordum="${f}" class="${mine.faction === f ? "secili" : ""}" ${mine.watch ? "disabled" : ""}><img src="${V.portrait(E.FACTIONS[f].leader, colorOf(mine))}" alt="">${E.FACTIONS[f].people}</button>`).join("")}<button data-kendim class="${mine.army ? "secili" : ""}" ${mine.watch || mode === "fetih" ? "disabled" : ""}>${own ? `<img src="${V.portrait(E.FACTIONS[own.key].leader, colorOf(mine))}" alt="">${E.FACTIONS[own.key].name}` : `${window.Icon.svg("kalem")}Kendi Ordun`}</button></div>
        <div class="oda-alt"><div class="secim">${TEAMS.map(([t, label]) => `<button data-takimim="${t}" class="${mine.team === t ? "secili" : ""}" ${mine.watch ? "disabled" : ""}>${label}</button>`).join("")}</div>
        <button data-izle class="${mine.watch ? "secili" : ""}">${mine.watch ? "Savaşa Katıl" : "Yalnız İzle"}</button></div>
        <p class="aciklama"><b>${E.FACTIONS[mine.faction].name}.</b> ${E.FACTIONS[mine.faction].note} <b>${E.FACTIONS[mine.faction].power.name}:</b> ${E.FACTIONS[mine.faction].power.note}</p>`;
    }

    const { config, name } = roomMap();
    Game.mapPreview($("oda-harita"), config, byTeam(list).map(colorOf));
    $("oda-harita-ad").textContent = `${name} · ${config.w || E.MAPS[config.id].w}×${config.h || E.MAPS[config.id].h}`;
    const set = room.set;
    const off = Net.host ? "" : "disabled";
    const select = (key, options) => `<select data-ayar="${key}" ${off}>${options.map(([v, label, no]) => `<option value="${v}" ${String(set[key]) === String(v) ? "selected" : ""} ${no ? "disabled" : ""}>${label}</option>`).join("")}</select>`;
    const quick = ["tepe", "bayrak", "son"].includes(mode);
    const crowd = quick || (mode === "savas" && (set.map === "kalabalik" || list.length !== 2));
    const check = (key, label) => `<label class="kutucuk"><input type="checkbox" data-ayar="${key}" ${set[key] ? "checked" : ""} ${off}>${label}</label>`;
    const note = {
      senaryo: () => `${Game.campaignOf(set.story).note} Oda sahibi senaryonun ordusunu, arkadaşı seçtiği orduyu yönetir. İkinizin gazileri de bölümden bölüme taşınır.`,
      fetih: () => "Aynı diyarda ikiniz birden. Sırayla hamle yaparsınız, savaşları birlikte oynarsınız. Dostken yan yana, rakipken karşı karşıya.",
      av: () => window.Modes.BEASTS[set.beast].note,
    }[mode] || (() => window.Modes.MODES[mode].note);
    $("oda-secenek").innerHTML = `
      <label>Oyun ${select("mode", KINDS)}</label>
      ${mode === "av" ? `<label>Canavar ${select("beast", Object.entries(window.Modes.BEASTS).map(([k, b]) => [k, b.name]))}</label>` : ""}
      ${mode === "senaryo" ? `<label>Hikâye ${select("story", window.Campaigns.map((s) => [s.id, `${s.name}${s.id === set.story && set.done ? ` (${set.done} bölüm bitti)` : ""}`]))}</label>` : ""}
      ${mode === "fetih" ? `${set.kept ? `<label>Sefer ${select("resume", [["true", `Kaldığın yerden: ${set.kept}`], ["false", "Yeni sefer"]])}</label>` : ""}<label>İlişki ${select("kind", [["dost", "Dost: birlikte fethet"], ["rakip", "Rakip: önce davranan kazanır"]])}</label><label>Hedef ${select("goal", Object.entries(window.Conquest.GOALS).map(([k, [label, n]]) => [k, `${label} (${n} bölge)`]))}</label>` : ""}
      <p class="aciklama">${note()}</p>
      ${mode === "savas" ? `<label>Harita ${select("map", [["kalabalik", "Kişi sayısına göre üret"], ...Object.entries(E.MAPS).map(([k, m]) => [k, `${m.name} (2 ordu)`, list.length !== 2])])}</label>` : ""}
      ${crowd ? `<label>Arazi ${select("theme", Object.entries(E.THEMES).map(([k, t]) => [k, t.name]))}</label><label>Genişlik ${select("size", ROOMS)}</label>` : ""}
      <label>Tur süresi ${select("timer", TIMERS)}</label>
      <label>Bilgisayarlar ${select("difficulty", [["kolay", "Kolay"], ["normal", "Normal"], ["zor", "Zor"]])}</label>
      <div class="oda-kutular">${check("open", "Herkese açık")}${forTwo(mode) ? "" : `${check("fog", "Savaş sisi")}${check("shroud", "Kara örtü")}${check("weather", "Hava")}${check("relics", "Yadigârlar")}${check("powers", "Önder güçleri")}`}</div>
      ${Net.host && !forTwo(mode) && mode !== "av" ? `<div class="secim">${crowd ? '<button id="oda-zar">Başka Harita</button>' : ""}<button id="oda-tek">Herkes Tek</button><button id="oda-iki">İki Takım</button></div>` : ""}`;

    const teams = new Set(list.map((s) => (s.team ? `t${s.team}` : s.id)));
    const slow = room.seats.filter((s) => !s.bot && !s.host && !s.watch && !s.ready);
    const button = $("oda-basla");
    const pair = list.length === 2 && !list.some((s) => s.bot);
    const twins = mode === "fetih" && pair && list[0].faction === list[1].faction && !(set.kept && String(set.resume) === "true");
    const enough = mode === "av" ? list.length >= 1 : forTwo(mode) ? pair && !twins : list.length >= 2 && teams.size >= 2;
    if (Net.host) {
      button.textContent = slow.length ? "Beklemeden Başlat" : "Savaşı Başlat";
      button.disabled = !enough;
      $("oda-uyari").textContent = forTwo(mode) && !pair ? "Bu oyun iki kişiyle oynanır: arkadaşını bekle, bilgisayar varsa çıkar." : twins ? "İkiniz ayrı ordu seçmelisiniz." : mode === "av" ? (slow.length ? `Hazır olmayan: ${slow.map((s) => s.name).join(", ")}` : "Herkes hazır.") : list.length < 2 ? "En az iki ordu gerekir: arkadaşını bekle ya da bilgisayar ekle." : teams.size < 2 ? "Herkes aynı takımda. En az iki taraf olmalı." : slow.length ? `Hazır olmayan: ${slow.map((s) => s.name).join(", ")}` : "Herkes hazır.";
    } else {
      button.textContent = mine?.watch ? "İzliyorsun" : mine?.ready ? "Hazırım (vazgeç)" : "Hazırım";
      button.disabled = Boolean(mine?.watch);
      $("oda-uyari").textContent = room.started ? "Savaş sürüyor." : "Savaşı oda sahibi başlatır.";
    }
    bindRoom();
  }

  function bindRoom() {
    const click = (selector, handler) => $("oda").querySelectorAll(selector).forEach((b) => b.addEventListener("click", () => {
      window.Sound.play("click");
      handler(b);
    }));
    click("[data-ordum]", (b) => change({ faction: b.dataset.ordum }));
    click("[data-kendim]", () => {
      const own = window.MyArmy.mine();
      if (own) change({ army: own.def });
      else window.MyArmy.open(() => {
        Game.closeWindow();
        const fresh = window.MyArmy.mine();
        if (fresh) change({ army: fresh.def });
      });
    });
    click("[data-takimim]", (b) => change({ team: Number(b.dataset.takimim) }));
    click("[data-izle]", () => change({ watch: !mySeat().watch, ready: Boolean(mySeat().host) }));
    if (!Net.host) return;
    click("#oda-bot", () => {
      const free = BOT_NAMES.filter((n) => !room.seats.some((s) => s.name === n));
      room.seats.push(freshSeat(`BOT${Date.now()}${Math.floor(Math.random() * 1000)}`, free.length ? pickOne(free) : `Bilgisayar ${room.seats.length}`, { bot: true, ready: true }));
      publish();
    });
    click("[data-at]", (b) => {
      const seat = seatOf(b.dataset.at);
      room.seats = room.seats.filter((s) => s !== seat);
      if (!seat.bot) {
        Net.kick(seat.id);
        say(null, `${seat.name} odadan çıkarıldı.`);
      }
      publish();
    });
    click("[data-ordu-degis]", (b) => {
      const seat = seatOf(b.dataset.orduDegis);
      seat.faction = FACTIONS[(FACTIONS.indexOf(seat.faction) + 1) % FACTIONS.length];
      publish();
    });
    click("[data-takim-degis]", (b) => {
      const seat = seatOf(b.dataset.takimDegis);
      seat.team = (seat.team + 1) % TEAMS.length;
      publish();
    });
    click("#oda-zar", () => {
      room.set.seed = 1 + Math.floor(Math.random() * 90000);
      publish();
    });
    click("#oda-tek", () => {
      room.seats.forEach((s) => { s.team = 0; });
      publish();
    });
    click("#oda-iki", () => {
      armies().forEach((s, i) => { s.team = 1 + (i % 2); });
      publish();
    });
    $("oda").querySelectorAll("[data-ayar]").forEach((field) => field.addEventListener("change", () => {
      const key = field.dataset.ayar;
      room.set[key] = field.type === "checkbox" ? field.checked : key === "timer" ? Number(field.value) : field.value;
      publish();
    }));
  }

  // ---------------------------------------------------------------- savaş

  /** Oda sahibinden çıkıp ana menüye döner. */
  function quit() {
    leave();
    Game.leave();
  }
  /** Savaşı herkese başlatır. Bilgisayarın yönettiği taraflar oda sahibinde düşünülür. */
  function launch(state) {
    state.timer = room.set.timer;
    for (const side of state.sides) {
      // Bilgisayar ordularının desteği, oda düzeninde de aynı kalsın.
      if (side.controller === "ai" && !side.owner) side.extra = (side.extra || 0) + (E.FACTIONS[side.faction].aiIncome || 0) + (state.difficulty === "zor" ? 4 : 0);
      side.controller = "remote";
      if (!side.owner) side.bot = true;
    }
    room.started = true;
    publish();
    Net.broadcast({ type: "start", state });
    hide();
    turnStart = performance.now();
    Game.takeState(state);
  }
  function startStory() {
    const { story, chapter, difficulty } = room.set;
    const friend = mate();
    const progress = storyOf(story);
    const state = Game.scenarioState(story, chapter, progress, difficulty, { faction: friend.faction, name: friend.name, armies: friend.army ? { [friend.faction]: friend.army } : null, ...progress.mate });
    state.sides[0].owner = Net.me;
    state.sides[0].name = mySeat().name;
    Object.assign(state.sides[state.sides.length - 1], { owner: friend.id, name: friend.name });
    launch(state);
  }
  /** Ortak senaryo kazanıldı: iki ordunun gazileri, altın ve sıradaki bölüm saklanır. */
  async function storyWon(state, choose) {
    if (!Net.host || !room) return;
    const { id, at } = state.campaign;
    const progress = storyOf(id);
    if (progress.at !== at) return;
    const other = state.sides.length - 1;
    const muster = (side, more = []) => [...[...state.units, ...(state.escaped || [])].filter((u) => u.side === side && !u.leader && u.level > 0 && !["caravan", "catapult", "transport", "warship"].includes(u.type)), ...more].sort((x, y) => y.level - x.level || y.xp - x.xp);
    const chief = (side) => {
      const leader = [...state.units, ...(state.escaped || [])].find((u) => u.side === side && u.leader);
      return leader ? { type: leader.type, xp: leader.xp, relic: leader.relic } : undefined;
    };
    progress.veterans = muster(0, state.veterans).slice(0, 14);
    progress.leader = chief(0) || progress.leader;
    progress.mate = { veterans: muster(other).slice(0, 4), leader: chief(other) || progress.mate.leader };
    progress.gold = Math.round(Math.max(0, state.sides[0].gold) * 0.4);
    if (!progress.done.includes(at)) progress.done.push(at);
    let next = Game.campaignOf(id).scenarios[at].next ?? null;
    if (next && typeof next === "object") {
      const option = await choose(next);
      progress.flags.push(option.flag);
      progress.gold += option.gold || 0;
      next = option.next;
    }
    // Hikâye bitince baştan oynanabilsin.
    const all = Game.read(TOGETHER_KEY, {});
    if (next) all[id] = { ...progress, at: next };
    else delete all[id];
    Game.write(TOGETHER_KEY, all);
    publish();
  }
  function startRealm() {
    const friend = mate();
    const kept = String(room.set.resume) === "true" ? keptRealm() : null;
    const c = kept || window.Conquest.create({ faction: mySeat().faction, name: mySeat().name, mate: { faction: friend.faction, name: friend.name }, kind: room.set.kind, difficulty: room.set.difficulty, goal: room.set.goal, seed: 1 + Math.floor(Math.random() * 1e6) });
    // Sırası gelen üstte durur: adlar kimin sırasıysa ona göre yazılır.
    const [mine, theirs] = c.turn === 0 ? [c, c.mate] : [c.mate, c];
    [mine.name, theirs.name] = [mySeat().name, friend.name];
    room.realm = true;
    room.set.resume = "true";
    const link = {
      who: 0, send() {}, leave: quit,
      publish(realm) {
        Game.write(REALM_KEY, realm);
        const other = mate();
        if (other) Net.sendTo(other.id, { type: "realm", c: realm });
      },
      fight(state, realm) {
        const other = mate();
        const ids = [Net.me, other?.id || ""];
        const seat = (index, who) => Object.assign(state.sides[index], { owner: ids[who], name: (who === 0 ? mySeat() : other)?.name || E.FACTIONS[state.sides[index].faction].people });
        seat(0, realm.turn);
        const partner = state.conquest.mate > 0 ? state.conquest.mate : state.conquest.foe;
        if (partner > 0) seat(partner, 1 - realm.turn);
        launch(state);
      },
    };
    link.publish(c);
    hide();
    window.Conquest.join(link, c);
  }

  function start() {
    const { mode = "savas" } = room.set;
    if (mode === "senaryo") {
      startStory();
      return;
    }
    if (mode === "fetih") {
      startRealm();
      return;
    }
    const list = armies();
    const { config } = roomMap();
    const colors = E.sideColors(room.seats.map((s) => s.faction));
    const keepOf = new Map(byTeam(list).map((seat, i) => [seat, i]));
    // Sıra kurayla belirlenir; takımlar varsa sırayla oynar ki bir takım üst üste gelmesin.
    const groups = new Map();
    for (const seat of list.slice().sort(() => Math.random() - 0.5)) {
      const key = seat.team || seat.id;
      groups.set(key, [...(groups.get(key) || []), seat]);
    }
    const order = [];
    for (let i = 0; order.length < list.length; i++) for (const group of groups.values()) if (group[i]) order.push(group[i]);
    const teamKeys = [...groups.keys()];
    const set = room.set;
const options = {
      difficulty: set.difficulty, fog: set.fog, shroud: set.shroud, weather: set.weather, relics: set.relics, powers: set.powers,
      sides: order.map((seat) => ({
        faction: seat.faction, controller: "remote", gold: 100, name: seat.name, leaderName: seat.name, owner: seat.bot ? "" : seat.id, bot: Boolean(seat.bot),
        team: teamKeys.indexOf(seat.team || seat.id), keep: keepOf.get(seat), color: colors[room.seats.indexOf(seat)],
        income: seat.bot ? (E.FACTIONS[seat.faction].aiIncome || 0) + (set.difficulty === "zor" ? 4 : 0) : 0,
      })),
    };
    const own = list.filter((seat) => seat.army);
    if (own.length) options.armies = Object.fromEntries(own.map((seat) => [seat.faction, seat.army]));
    if (mode === "savas") launch(E.newGame({ ...options, map: config }));
    else launch(E.newGame(window.Modes.shape({ ...options, mode, beast: set.beast, theme: set.theme, seed: set.seed, map: config })));
  }

  /** Savaş bitti: oda açık kalır, isteyen yeni savaş için geri döner. */
  function finished() {
    if (!Net.host || !room) return;
    room.started = false;
    room.seats = room.seats.filter((s) => s.bot || s.online);
    room.seats.forEach((s) => { if (!s.bot && !s.host) s.ready = false; });
    room.set.seed = 1 + Math.floor(Math.random() * 90000);
    publish();
  }

  function back() {
    Game.leave(true);
    open();
  }

  function leave(keepCode = false) {
    clearInterval(watcher);
    window.Conquest.end();
    window.Conquest.hide();
    window.Lobby.announce(null);
    if (Net.host) {
      Net.broadcast({ type: "closed" });
      forget();
    }
    Net.close();
    room = null;
    pending.clear();
    awaited = null;
    if (!keepCode) setHash("");
    hide();
    $("oyuncular").hidden = true;
    $("sohbet").hidden = true;
  }

  function tick() {
    const state = Game.state;
    if (!Net.active || !Game.playing || !state || state.winner !== null) return;
    const side = state.sides[state.side];
    const left = state.timer ? Math.ceil(state.timer - (performance.now() - turnStart) / 1000) : null;
    const clock = $("oyuncular").querySelector("[data-sure]");
    if (clock && left !== null) {
      clock.textContent = left > 0 ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` : "süre bitti";
      clock.classList.toggle("eksi", left <= 15);
    }
    if (left === null || left > 0) return;
    if (side.controller === "human") Game.timeUp();
    else if (Net.host && !side.bot && left < -20) {
      turnStart = performance.now();
      skip();
    }
  }

  /** Savaş ekranının solundaki oyuncu listesi. */
  function panel() {
    const box = $("oyuncular");
    const state = Game.state;
    const show = Game.playing && state && (state.sides.length > 2 || Net.active);
    box.hidden = !show;
    if (!show) return;
    const spectating = Net.active && !state.sides.some((s) => s.controller === "human" && !s.out);
    const ally = state.sides.findIndex((s) => s.controller === "human");
    const teams = new Set(state.sides.map((_, i) => E.teamOf(state, i)));
    const paired = teams.size < state.sides.length;
    const rows = state.sides.map((side, i) => {
      const open_ = !(state.fog || state.shroud) || spectating || (ally >= 0 && !E.hostile(state, i, ally));
      const villages = Object.values(state.villages).filter((owner) => owner === i).length;
      const units = state.units.filter((u) => u.side === i).length;
      const turn = i === state.side && state.winner === null;
      const tools = side.out || state.winner !== null ? "" : side.bot && spectating ? `<button data-devral="${i}" title="Bu orduyu sen yönet">Devral</button>`
        : Net.host && turn && side.controller === "remote" && !side.bot ? '<button data-gec title="Oynamıyorsa sırasını geç">Geç</button>' : "";
      return `<div class="oyuncu ${turn ? "sirada" : ""} ${side.out ? "dustu" : ""}" style="--renk:${side.color}" data-git="${i}">
        ${paired ? `<i class="takim t${(E.teamOf(state, i) % 4) + 1}">${"ABCDEFGHJK"[E.teamOf(state, i)] || E.teamOf(state, i) + 1}</i>` : ""}<b>${side.name || E.FACTIONS[side.faction].people}</b>${side.bot ? window.Icon.svg("disli") : ""}
        ${turn && state.timer ? '<em data-sure></em>' : ""}<span>${side.out ? "düştü" : open_ ? `${window.Icon.svg("koy")} ${villages} ${window.Icon.svg("birlik")} ${units}` : "?"}</span>${tools}</div>`;
    }).join("");
    if (box.dataset.son === rows) return;
    box.dataset.son = rows;
    box.innerHTML = rows + (Net.active ? '<div class="oyuncu-alt"><kbd>Enter</kbd> sohbet</div>' : "");
    box.querySelectorAll("[data-git]").forEach((row) => row.addEventListener("click", () => {
      const leader = E.leaderOf(state, Number(row.dataset.git));
      if (leader && Game.canSee(leader)) V.focus(leader.hex);
    }));
    box.querySelectorAll("[data-gec]").forEach((b) => b.addEventListener("click", skip));
    box.querySelectorAll("[data-devral]").forEach((b) => b.addEventListener("click", (event) => {
      event.stopPropagation();
      if (Net.host) claim(Net.me, Number(b.dataset.devral));
      else Net.send({ type: "claim", side: Number(b.dataset.devral) });
    }));
    tick();
  }

  // ---------------------------------------------------------------- açılışta

  /** Davet bağlantısıyla gelindiyse ya da sayfa yenilendiyse odaya döndürür. */
  async function resume() {
    const code = /^#oda=([A-Za-z0-9]{5})$/.exec(location.hash)?.[1]?.toUpperCase();
    if (!code) return;
    // Bu sekme odanın sahibiyse aynı kodla yeniden açar; aynı bilgisayardaki başka bir sekme ise konuktur.
    if (sessionStorage.getItem(HOST_KEY) === code) {
      let kept = null;
      try {
        kept = JSON.parse(localStorage.getItem(HOST_KEY));
      } catch {
        kept = null;
      }
      if (kept?.room?.code === code) {
        await reopen(kept);
        return;
      }
    }
    if (myName()) enter(code);
    else entrance("", code);
  }
  /** Odayı aynı kodla ve kaldığı yerden açar. */
  async function reopen(kept) {
    waitWindow("Odan yeniden açılıyor…");
    try {
      await Net.open(kept.room.code, kept.key);
      room = kept.room;
      room.started = Boolean(kept.state);
      // Uygulama kapanıp açıldıysa kimliğimiz değişmiştir: koltuğumuz ve ordularımız yeni kimliğe geçer.
      const seat = room.seats.find((s) => s.host);
      const before = seat.id;
      Object.assign(seat, { id: Net.me, online: true });
      kept.state?.sides.forEach((side) => { if (side.owner === before) side.owner = Net.me; });
      room.seats.forEach((s) => { if (!s.bot && !s.host) s.online = false; });
      chat = [];
      open();
      if (!kept.state) {
        room.seats = room.seats.filter((s) => s.bot || s.host);
        publish();
        return;
      }
      kept.state.sides.forEach((side) => { if (side.owner && side.owner !== Net.me && !side.out) side.bot = true; });
      hide();
      turnStart = performance.now();
      Game.takeState(kept.state);
    } catch (error) {
      Net.close();
      setHash("");
      entrance(`Oda yeniden açılamadı: ${error.message}`);
    }
  }
  window.addEventListener("hashchange", () => { if (!Net.active) resume(); });

  window.Room = {
    entrance, panel, talk, point, chatLine, settled, finished, back, leave, resume, skip, storyWon,
    get info() { return room; }, get seated() { return Boolean(room); }, get name() { return myName(); }, set name(value) { localStorage.setItem(NAME_KEY, String(value).replace(/[<>&"'`]/g, "").trim().slice(0, 18)); },
    turnBegan() { turnStart = performance.now(); },
    expect(owner, id) { awaited = owner ? { owner, id } : null; },
    resync: snapshot,
    yield() {
      if (Net.host) yieldSides(Net.me);
      else Net.send({ type: "yield" });
    },
  };
})();
