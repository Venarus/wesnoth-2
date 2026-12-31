// Günün Savaşı: her gün herkese aynı harita, ordu ve kura. Puanlar tekrar bandıyla birlikte paylaşılır;
// her bilgisayar gelen bandı baştan oynatıp puanı kendisi doğrular. Sunucu yoktur: pencereyi açan ilk oyuncu tahtayı tutar.
(function () {
  "use strict";

  const E = window.Engine;
  const KEY = "wesnoth2-gunluk";
  const LIMIT = 30;
  const today = () => Math.floor(Date.now() / 86400000);
  const dice = (seed) => {
    let s = seed | 0;
    return () => {
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), s | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  const TWISTS = [
    { id: "duz", name: "Er meydanı", note: "Sıradan bir savaş: kim iyiyse o kazanır." },
    { id: "zengin", name: "Dolu hazineler", note: "İki ordu da 60 fazla altınla başlar.", gold: 60 },
    { id: "gece", name: "Gece baskını", note: "Savaş ilk nöbette, karanlıkta başlar.", firstTurn: 5 },
    { id: "sis", name: "Göz gözü görmez", note: "Savaş sisi var: yalnız birliklerinin gördüğünü görürsün.", fog: true },
    { id: "kit", name: "Kıt kanaat", note: "İki ordu da 35 az altınla başlar.", gold: -35 },
    { id: "gazi", name: "Eski dostlar", note: "Yanında iki kıdemli askerle başlarsın, ama rakip 45 altın fazla.", guests: true, rival: 45 },
    { id: "safak", name: "Şafak sökerken", note: "Savaş şafakta değil, sabahın tam ışığında başlar.", firstTurn: 2 },
  ];

  /** O günün savaşı. Aynı gün için her yerde aynı sonucu verir. */
  function plan(day) {
    const roll = dice(day * 7919 + 13);
    const pick = (list) => list[Math.floor(roll() * list.length)];
    const factions = Object.keys(E.FACTIONS);
    const faction = factions[(day * 5 + Math.floor(roll() * 3)) % factions.length];
    const rival = pick(factions.filter((f) => f !== faction));
    const twist = pick(TWISTS);
    const names = ["Sınır Taşı", "Kurt Geçidi", "Eski Değirmen", "Sessiz Vadi", "Kırık Köprü", "Ak Çayır", "Yitik Kale", "Üç Meşe", "Kuzgun Tepesi", "Tuzlu Göl", "Yanık Köy", "Gümüş Dere"];
    const map = {
      id: "gunluk", name: pick(names), theme: pick(["yaz", "guz", "kis", "col", "magara", "lav", "yaz", "guz"]), w: 29 + 2 * Math.floor(roll() * 3), h: 21 + 2 * Math.floor(roll() * 2),
      seed: 1 + Math.floor(roll() * 900000), water: 0.15 + roll() * 0.35, forest: 0.25 + roll() * 0.3, rock: 0.25 + roll() * 0.3,
    };
    return { day, faction, rival, twist, map, seed: 1 + Math.floor(roll() * 2e9) };
  }

  /** Savaşın başlangıç durumu. */
  function start(day) {
    const p = plan(day);
    const { twist } = p;
    const state = E.newGame({
      map: p.map, seed: p.seed, difficulty: "normal", firstTurn: twist.firstTurn || 1, fog: Boolean(twist.fog), goal: { type: "leader", limit: LIMIT },
      sides: [{ faction: p.faction, controller: "human", gold: 100 + (twist.gold || 0) }, { faction: p.rival, controller: "ai", gold: 100 + (twist.gold || 0) + (twist.rival || 0) }],
    });
    state.daily = day;
    state.aim = `Günün savaşı: düşman önderini ${LIMIT} tur içinde devir`;
    if (twist.guests) {
      const book = Object.keys(E.FACTIONS[p.faction].recruits);
      for (const type of book.slice(0, 2)) {
        const unit = E.spawn(state, E.TYPES[type].adv[0] || type, 0, E.leaderOf(state, 0).hex, { loyal: true });
        if (unit) Object.assign(unit, { moves: unit.mp, attacksLeft: 1, resting: true });
      }
    }
    return state;
  }

  /** Puan: çabuk ve az kayıpla kazanan yukarıda. Kaybeden de savaştığı kadar puan alır. */
  function score(state) {
    const won = state.winner === 0;
    const turns = state.turn - state.firstTurn + 1;
    const mine = E.statsOf(state, 0);
    const villages = Object.values(state.villages).filter((owner) => owner === 0).length;
    const points = won ? 1000 + Math.max(0, LIMIT - turns) * 30 + mine.kills * 8 + villages * 10 - mine.losses * 15 : Math.min(900, mine.kills * 14 + Math.min(turns, LIMIT) * 6 + villages * 4);
    return { score: Math.max(0, Math.round(points)), turns, won, kills: mine.kills, losses: mine.losses };
  }

  /** Bandı baştan oynatır; bilgisayarın her hamlesi yeniden düşünülüp karşılaştırılır. Uymuyorsa null. */
  function check(day, moves) {
    if (!Array.isArray(moves) || moves.length > 6000) return null;
    const state = start(day);
    for (const move of moves) {
      if (!Array.isArray(move) || state.winner !== null) return null;
      let [action] = move;
      const choices = Array.isArray(move[2]) ? move[2].slice() : [];
      if (state.sides[state.side].controller === "ai") {
        const own = E.aiAction(state);
        if (JSON.stringify(own) !== JSON.stringify(action)) return null;
        action = own;
      }
      if (E.problem(state, action)) return null;
      for (const event of E.apply(state, action)) {
        if (event.type !== "advance") continue;
        const unit = E.unitById(state, event.id);
        // Oyuncu yalnız birden çok yol varken seçer; kalanını kura belirler.
        const chosen = choices.shift();
        const free = unit && state.sides[unit.side].controller === "human" && event.options.length > 1;
        for (const done of E.advance(state, event.id, free ? chosen : undefined)) if (done.to !== chosen) return null;
      }
    }
    return state.winner === null ? null : score(state);
  }

  window.Daily = { LIMIT, today, plan, start, score, check };
  if (typeof document === "undefined") return;

  // ---------------------------------------------------------------- saklanan tablo

  const Icon = window.Icon;
  const read = () => window.Game.read(KEY, {});
  function write(book) {
    // Yalnız son yedi gün durur.
    for (const day of Object.keys(book)) if (Number(day) < today() - 6) delete book[day];
    try {
      window.Game.write(KEY, book);
    } catch {
      for (const page of Object.values(book)) page.rows = page.rows.slice(0, 5);
      try { window.Game.write(KEY, book); } catch { /* yer kalmadıysa tablo bu oturumda durur */ }
    }
  }
  const pageOf = (book, day) => (book[day] = book[day] || { tries: 0, best: null, rows: [] });
  const order = (rows) => rows.sort((a, b) => b.score - a.score || a.turns - b.turns || (a.name < b.name ? -1 : 1));
  const dateOf = (day) => new Date(day * 86400000).toLocaleDateString("tr-TR", { day: "numeric", month: "long", timeZone: "UTC" });

  function put(day, row) {
    const book = read();
    const page = pageOf(book, day);
    const same = page.rows.findIndex((r) => r.who === row.who);
    if (same >= 0 && page.rows[same].score >= row.score) return false;
    if (same >= 0) page.rows.splice(same, 1);
    page.rows.push(row);
    order(page.rows).splice(25);
    write(book);
    return true;
  }

  // Bantları arka planda ayrı bir işçi oynatır; oyun takılmaz.
  let worker = null;
  let serial = 0;
  const jobs = new Map();
  function verify(day, code) {
    if (!worker) {
      worker = new Worker("isci.js");
      worker.addEventListener("message", ({ data }) => {
        jobs.get(data.id)?.(data.result);
        jobs.delete(data.id);
      });
      worker.addEventListener("error", () => {
        for (const done of jobs.values()) done(null);
        jobs.clear();
        worker = null;
      });
    }
    return window.Tape.expand(code).then((text) => new Promise((resolve) => {
      const id = ++serial;
      jobs.set(id, resolve);
      worker.postMessage({ id, day, moves: JSON.parse(text) });
    })).catch(() => null);
  }

  // ---------------------------------------------------------------- ortak tahta

  const BOARD = () => `wesnoth2-tr-gunluk-${window.Net.VERSION}-${today()}`;
  const say = (link, message) => { if (link?.open) link.send(JSON.stringify(message)); };
  const hear = (raw) => {
    if (typeof raw !== "string" || raw.length > 400000) return null;
    try { return JSON.parse(raw); } catch { return null; }
  };
  const head = ({ who, name, score: points, turns, won }) => ({ who, name, score: points, turns, won });
  /** Gelen satır: her alan süzülür, puan bandı oynatılıp doğrulanmadan listeye girmez. */
  async function accept(day, raw, code) {
    const name = window.Net.scrub(String(raw?.name ?? "")).slice(0, 18) || "Adsız";
    const who = String(raw?.who ?? "").slice(0, 24);
    if (!/^[A-Z0-9]{6,24}$/.test(who) || typeof code !== "string" || code.length > 120000) return false;
    const known = pageOf(read(), day).rows.find((r) => r.who === who);
    if (known && known.score >= Number(raw.score)) return false;
    const result = await verify(day, code);
    return Boolean(result) && result.score === Number(raw.score) && put(day, { who, name, ...result, code });
  }

  const net = { peer: null, holder: false, state: "", busy: false };
  const guests = new Set();
  function serve(link) {
    const day = today();
    guests.add(link);
    let budget = 60;
    link.on("data", async (raw) => {
      const message = hear(raw);
      if (!message || --budget < 0) return;
      const rows = pageOf(read(), day).rows;
      if (message.type === "gel") say(link, { type: "liste", rows: rows.map(head) });
      else if (message.type === "bant") {
        const row = rows.find((r) => r.who === message.who);
        if (row) say(link, { type: "bant", ...head(row), code: row.code });
      } else if (message.type === "yeni" && await accept(day, message, message.code)) {
        redraw?.();
        for (const other of guests) if (other !== link) say(other, { type: "liste", rows: pageOf(read(), day).rows.map(head) });
      }
    });
    link.on("close", () => guests.delete(link));
  }
  const openPeer = (id) => new Promise((resolve, reject) => {
    const fresh = window.Net.makePeer(id);
    const stop = setTimeout(() => reject(new Error("yavaş")), 12000);
    fresh.on("open", () => { clearTimeout(stop); resolve(fresh); });
    fresh.on("error", (error) => { clearTimeout(stop); if (!fresh.open) fresh.destroy(); reject(error); });
  });
  /** Tahtaya bağlanır ve satırları karşılıklı tamamlar; tahta boşsa kendisi tutar. */
  async function exchange() {
    if (net.busy) return;
    if (net.holder && net.peer && !net.peer.destroyed) return;
    net.busy = true;
    net.state = "Ortak tabloya bağlanıyor…";
    redraw?.();
    const day = today();
    try {
      const peer = await openPeer();
      const answered = await new Promise((resolve) => {
        const link = peer.connect(BOARD(), { reliable: true });
        const stop = setTimeout(() => resolve(false), 9000);
        peer.on("error", () => { clearTimeout(stop); resolve(false); });
        link.on("open", () => say(link, { type: "gel" }));
        let left = 0;
        let sent = false;
        const finish = () => { if (sent && left <= 0) setTimeout(() => resolve(true), 1200); };
        link.on("data", async (raw) => {
          const message = hear(raw);
          if (message?.type === "liste" && Array.isArray(message.rows)) {
            clearTimeout(stop);
            const mine = pageOf(read(), day).rows;
            const theirs = message.rows.slice(0, 25);
            for (const row of theirs) {
              const own = mine.find((r) => r.who === row.who);
              if (own && own.score >= Number(row.score)) continue;
              left += 1;
              say(link, { type: "bant", who: row.who });
            }
            for (const row of mine) {
              const other = theirs.find((r) => r.who === row.who);
              if (!other || Number(other.score) < row.score) say(link, { type: "yeni", ...head(row), code: row.code });
            }
            sent = true;
            finish();
          } else if (message?.type === "bant") {
            await accept(day, message, message.code);
            left -= 1;
            redraw?.();
            finish();
          }
        });
        setTimeout(() => resolve(sent), 45000);
      });
      peer.destroy();
      if (!answered) {
        net.peer = await openPeer(BOARD());
        net.holder = true;
        net.peer.on("connection", serve);
        net.peer.on("disconnected", () => { net.peer?.destroy(); net.holder = false; });
      }
      net.state = answered ? "Ortak tablo güncel." : "Bugün tahtayı ilk açan sensin; başkaları geldikçe tablo dolar.";
    } catch {
      net.state = "Ortak tabloya ulaşılamadı; internet gelince yeniden dene. Kendi puanın burada durur.";
    }
    net.busy = false;
    redraw?.();
  }

  // ---------------------------------------------------------------- ekran

  let redraw = null;
  const nameNow = () => (window.Room.name || "Oyuncu").slice(0, 18);
  /** Tablodaki kimlik: bu tarayıcıda hep aynı kalır, kim olduğunu söylemez. */
  const me = (() => {
    const ID = "wesnoth2-gunluk-kimlik";
    let id = localStorage.getItem(ID);
    if (!/^[A-Z0-9]{16}$/.test(id || "")) {
      id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[n % 32]).join("");
      localStorage.setItem(ID, id);
    }
    return id;
  })();
  const mapCanvas = '<canvas width="260" height="170"></canvas>';
  const versus = (p) => `<div class="kapisma">${Icon.crest(p.faction, E.FACTIONS[p.faction].color)}${mapCanvas}${Icon.crest(p.rival, E.FACTIONS[p.rival].color)}</div>`;

  /** Ana menüdeki satırın notu. */
  function note() {
    const best = read()[today()]?.best;
    return best ? `bugünkü puanın ${best.score}` : "bugün henüz oynamadın";
  }

  function open(day = today()) {
    const G = window.Game;
    const p = plan(day);
    const draw = () => {
      const page = pageOf(read(), day);
      const live = day === today();
      const rows = page.rows.map((r, i) => `<tr class="${r.who === me ? "ben" : ""}"><td>${i + 1}</td><td>${r.name}</td><td>${r.won ? "zafer" : "yenilgi"}</td><td>${r.turns}</td><td><b>${r.score}</b></td><td><button data-bant="${i}" title="Savaşını izle">${Icon.svg("film")}</button></td></tr>`).join("");
      G.openWindow(`<h2>Günün Savaşı</h2>
        <div class="gunluk"><div class="gunluk-sol"><p><b>${dateOf(day)} · ${p.map.name}</b> (${E.THEMES[p.map.theme].name})</p>${versus(p)}
          <p><b>${E.FACTIONS[p.faction].name}</b> senin emrinde, karşında <b>${E.FACTIONS[p.rival].name}</b>.</p><p><b>${p.twist.name}:</b> ${p.twist.note}</p>
          <p class="aciklama">Bugün herkes aynı haritada, aynı orduyla, aynı kurayla oynar. Çabuk ve az kayıpla kazan. İstediğin kadar deneyebilirsin, en iyi puanın geçer.</p>
          <label class="satir-alan">Tablodaki adın <input id="g-adim" maxlength="18" value="${nameNow() === "Oyuncu" ? "" : nameNow()}" placeholder="Adını yaz" autocomplete="off"></label>
          <p>${page.best ? `En iyi puanın <b>${page.best.score}</b>, ${page.tries} deneme.` : page.tries ? `${page.tries} deneme, bitirdiğin savaş yok.` : ""}</p></div>
        <div><div class="sekmeler">${Array.from({ length: 5 }, (_, i) => today() - i).map((d) => `<button data-gun="${d}" class="${d === day ? "secili" : ""}">${d === today() ? "Bugün" : dateOf(d)}</button>`).join("")}</div>
          <table class="siralama"><tr><th></th><th>Oyuncu</th><th>Sonuç</th><th>Tur</th><th>Puan</th><th></th></tr>${rows || '<tr><td colspan="6" style="text-align:center">Tablo boş. İlk adı sen yaz.</td></tr>'}</table>
          <p class="aciklama">${live ? net.state || "Puanlar, savaşın tekrarı oynatılarak doğrulanır." : "Geçmiş günlerin tablosu bilgisayarında kaldığı kadar durur."}</p></div></div>
        <div class="eylemler">${live ? `<button id="g-yenile" ${net.busy ? "disabled" : ""}>Tabloyu Yenile</button>` : ""}<button id="g-geri">Geri</button><button class="ana" id="g-basla">${live ? "Savaşa Gir" : "O Günü Oyna"}</button></div>`, true);
      G.mapPreview(document.querySelector("#pencere .kapisma canvas"), p.map);
      const close = () => { redraw = null; G.closeWindow(); };
      document.getElementById("g-adim").addEventListener("change", (event) => {
        window.Room.name = event.target.value;
        // Tablodaki satır da yeni adı alır.
        const book = read();
        for (const row of pageOf(book, day).rows) if (row.who === me) row.name = nameNow();
        write(book);
        draw();
      });
      G.on("[data-gun]", (b) => { redraw = null; open(Number(b.dataset.gun)); });
      G.on("[data-bant]", async (b) => {
        const row = page.rows[Number(b.dataset.bant)];
        const moves = JSON.parse(await window.Tape.expand(row.code));
        redraw = null;
        G.watchReplay({ v: 1, id: "gunluk", title: `${row.name}, ${row.score} puan`, line: "", start: JSON.stringify(start(day)), moves });
      });
      G.on("#g-yenile", exchange);
      G.on("#g-geri", close);
      G.on("#g-basla", () => { redraw = null; begin(day); });
      G.setEscape(close);
    };
    redraw = () => { if (redraw && !document.getElementById("perde").hidden) draw(); };
    draw();
    if (day === today() && !net.state) exchange();
  }

  async function begin(day) {
    const G = window.Game;
    const book = read();
    pageOf(book, day).tries += 1;
    write(book);
    await G.enterGame(start(day));
    G.note(`Günün savaşı: ${plan(day).twist.name}. ${plan(day).twist.note}`);
    await G.begin();
  }

  /** Savaş bitti: puan hesaplanır, tablo güncellenir. Dönen yazı sonuç penceresinde görünür. */
  async function finish(state) {
    const day = state.daily;
    const result = score(state);
    const book = read();
    const page = pageOf(book, day);
    const better = !page.best || result.score > page.best.score;
    if (better) page.best = result;
    write(book);
    if (better) {
      const code = await window.Tape.squeeze(JSON.stringify(window.Tape.moves()));
      put(day, { who: me, name: nameNow(), ...result, code });
      if (day === today()) {
        net.state = "";
        if (net.holder) for (const other of guests) say(other, { type: "liste", rows: pageOf(read(), day).rows.map(head) });
      }
    }
    return `Puanın <b>${result.score}</b>. ${better ? "Bu, günün en iyi denemen!" : `En iyin ${page.best.score}.`}`;
  }

  Object.assign(window.Daily, { note, open, begin, finish, exchange, verify });
})();
