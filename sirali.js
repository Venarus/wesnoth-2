// Sırayla oynama: iki kişi aynı anda açık olmak zorunda değildir. Turunu bitiren bir kod alır, arkadaşına yollar.
// Kodda durumun kendisi değil, o tur yapılan hamleler vardır; karşı taraf onları kendi savaşında oynatıp doğrular.
(function () {
  "use strict";

  const E = window.Engine;
  const KEY = "wesnoth2-mektup";
  const MARK = "WES2M:";
  const VERSION = 1;
  const $ = (name) => document.getElementById(name);
  const G = () => window.Game;
  const list = () => G().read(KEY, []);
  const write = (all) => G().write(KEY, all);
  const find = (id) => list().find((m) => m.id === id);
  function keep(match) {
    match.when = Date.now();
    write([match, ...list().filter((m) => m.id !== match.id)].slice(0, 20));
  }

  const pack = async (packet) => MARK + await window.Tape.squeeze(JSON.stringify({ v: VERSION, ...packet }));
  async function unpack(code) {
    const text = String(code).replace(/\s+/g, "");
    if (!text.startsWith(MARK)) throw new Error("Bu bir savaş kodu değil.");
    let packet;
    try {
      packet = window.Net.scrub(JSON.parse(await window.Tape.expand(text.slice(MARK.length))));
    } catch {
      throw new Error("Kod eksik ya da bozuk. Baştan sona kopyaladığından emin ol.");
    }
    if (packet.v !== VERSION) throw new Error("Kod başka bir sürümden. İkinizde de aynı sürüm olmalı.");
    return packet;
  }

  // ---------------------------------------------------------------- savaş

  const person = (p) => ({ name: String(p?.name || "Oyuncu").slice(0, 18), faction: String(p?.faction || "human"), ...(p?.army && typeof p.army === "object" ? { army: p.army } : {}) });
  /** Davet ile katılanın bilgisinden savaşın ilk hâli. İki tarafta da birebir aynı çıkar. Katılan önce oynar. */
  function build(setup, guest) {
    const pair = [person(guest), person(setup.host)];
    const armies = {};
    for (const p of pair) {
      if (p.army && E.enlist(p.faction, p.army)) armies[p.faction] = p.army;
      if (!E.FACTIONS[p.faction]) throw new Error("Bilinmeyen ordu.");
    }
    const state = E.newGame({
      map: setup.map, seed: setup.seed, ...(Object.keys(armies).length ? { armies } : {}),
      sides: pair.map((p) => ({ faction: p.faction, controller: "remote", gold: 100, name: p.name, leaderName: p.name })),
    });
    state.letter = setup.id;
    return state;
  }
  const sum = (state) => state.units.reduce((n, u) => (Math.imul(n, 31) + u.id * 7 + u.hex * 131 + u.hp * 17 + u.xp + u.side) | 0, (state.seed + state.side * 9973 + state.turn + state.sides.reduce((n, s) => Math.imul(n, 31) + s.gold, 0)) | 0);
  /** Gelen hamleleri kuralına bakarak uygular. Dönen: turdan sonraki durum. */
  function replayed(before, moves, side) {
    const state = JSON.parse(before);
    E.adopt(state);
    for (const [action, , choices] of moves) {
      if (state.side !== side || state.winner !== null) throw new Error("Kod kurala uymuyor.");
      const fault = E.problem(state, action);
      if (fault) throw new Error(`Kod kurala uymuyor: ${fault}`);
      const queue = [...(choices || [])];
      for (const event of E.apply(state, action)) if (event.type === "advance") E.advance(state, event.id, queue.shift());
    }
    if (state.winner === null && state.side === side) throw new Error("Kod kurala uymuyor: tur bitmemiş.");
    return state;
  }
  const seat = (state, me) => {
    state.sides.forEach((side, i) => { side.controller = i === me ? "human" : "remote"; });
    return state;
  };

  // ---------------------------------------------------------------- pencereler

  const setup = { faction: "human", map: "taskopru" };
  const armyRow = () => {
    const own = window.MyArmy.mine();
    const factions = Object.keys(E.FACTIONS).concat(own ? [own.key] : []);
    if (!factions.includes(setup.faction)) setup.faction = "human";
    return `<fieldset><legend>Ordun</legend><div class="ordu-secim">${factions.map((f) => `<button data-sec="faction|${f}" class="${setup.faction === f ? "secili" : ""}">${window.Icon.crest(f, E.FACTIONS[f].color)}${E.FACTIONS[f].people}</button>`).join("")}</div></fieldset>`;
  };
  const me = () => {
    const own = window.MyArmy.mine();
    return { name: window.Room.name || "Oyuncu", faction: setup.faction, ...(own?.key === setup.faction ? { army: own.def } : {}) };
  };
  const nameRow = () => `<label class="satir-alan">Adın <input id="m-ad" maxlength="18" value="${window.Room.name}" placeholder="Komutan" autocomplete="off"></label>`;
  const keepName = () => { if ($("m-ad")) window.Room.name = $("m-ad").value.trim() || "Komutan"; };
  function wire(draw) {
    G().on("[data-sec]", (b) => {
      keepName();
      const [key, value] = b.dataset.sec.split("|");
      setup[key] = value;
      draw();
    });
  }

  function open() {
    const { openWindow, on, setEscape, closeWindow } = G();
    const all = list();
    const line = (m) => {
      const status = m.over ? (m.over === "zafer" ? "Kazandın" : "Kaybettin") : m.invite ? "Davetin yanıtını bekliyor" : m.turn === m.me ? '<span class="arti">Sıra sende</span>' : "Kodunu bekliyorsun";
      return `<div class="kayit duz"><span><b>${m.title}</b>${status}<small>${new Date(m.when).toLocaleString("tr-TR")}${m.n ? `, ${m.n}. kod` : ""}</small></span><span class="secim">${m.invite ? "" : `<button class="${m.turn === m.me && !m.over ? "ana" : ""}" data-ac="${m.id}">${m.turn === m.me && !m.over ? "Oyna" : "Bak"}</button>`}${m.code ? `<button data-kod="${m.id}">Kodum</button>` : ""}<button data-sil="${m.id}">Sil</button></span></div>`;
    };
    openWindow(`<h2>Sırayla Oyna</h2><p>İkinizin aynı anda açık olması gerekmez. Turunu bitirince çıkan kodu arkadaşına yolla; onun kodunu buraya yapıştırınca hamlelerini izler, kendi turunu oynarsın.</p>
      ${all.map(line).join("") || '<p class="bos">Süren bir savaşın yok.</p>'}
      <div class="eylemler"><button id="m-geri">Geri</button><button id="m-yeni">Yeni Savaş</button><button class="ana" id="m-al">Kod Yapıştır</button></div>`);
    on("[data-ac]", (b) => play(find(b.dataset.ac)));
    on("[data-kod]", (b) => {
      const match = find(b.dataset.kod);
      window.Tape.share(match.title, match.invite ? "Bu daveti arkadaşına yolla." : "Son turunun kodu. Arkadaşına yolla.", match.code, open);
    });
    on("[data-sil]", (b) => G().confirmWindow("Savaşı sil", "Bu savaş bu bilgisayardan silinir, arkadaşının koduyla sürdürülemez.", "Sil", () => {
      write(list().filter((m) => m.id !== b.dataset.sil));
      open();
    }, open));
    on("#m-yeni", createWindow);
    on("#m-al", () => window.Tape.ask("Kodu yapıştır", `${MARK}…`, receive, open));
    on("#m-geri", closeWindow);
    setEscape(closeWindow);
  }

  function createWindow() {
    const { openWindow, on, setEscape, mapPreview } = G();
    const maps = Object.keys(E.MAPS);
    openWindow(`<h2>Yeni Savaş</h2><p>Orduyu ve haritayı seç, daveti arkadaşına yolla. İlk turu o oynar.</p>${nameRow()}${armyRow()}
      <legend>Harita</legend><div class="haritalar">${maps.map((m) => `<button class="harita-sec ${setup.map === m ? "secili" : ""}" data-sec="map|${m}"><canvas width="150" height="100"></canvas>${E.MAPS[m].name}</button>`).join("")}</div>
      <div class="eylemler"><button id="m-geri">Geri</button><button class="ana" id="m-kur">Daveti Hazırla</button></div>`, true);
    document.querySelectorAll("#pencere .harita-sec").forEach((b, i) => mapPreview(b.querySelector("canvas"), { id: maps[i] }));
    wire(createWindow);
    on("#m-geri", open);
    setEscape(open);
    on("#m-kur", async () => {
      keepName();
      const id = Math.random().toString(36).slice(2, 10);
      const plan = { id, map: { id: setup.map }, seed: 1 + Math.floor(Math.random() * 2e9), host: me() };
      const code = await pack({ k: "davet", ...plan });
      keep({ id, invite: true, setup: plan, n: 0, me: 1, turn: 0, title: `${E.MAPS[setup.map].name}, yeni davet`, code });
      window.Tape.share("Davetin hazır", "Bu metnin tamamını arkadaşına yolla. O \"Birlikte Oyna\" içindeki \"Sırayla Oyna\" penceresine yapıştırsın.", code, open);
    });
  }

  function joinWindow(plan) {
    const { openWindow, on, setEscape } = G();
    const host = person(plan.host);
    if (host.army) E.enlist(host.faction, host.army);
    openWindow(`<h2>${host.name} seni savaşa çağırıyor</h2><p>${E.MAPS[plan.map?.id]?.name || "Harita"} haritasında ${E.FACTIONS[host.faction]?.people || "bir ordu"} ile bekliyor. İlk tur senin.</p>${nameRow()}${armyRow()}
      <div class="eylemler"><button id="m-geri">Vazgeç</button><button class="ana" id="m-gir">Savaşa Gir</button></div>`, true);
    wire(() => joinWindow(plan));
    on("#m-geri", open);
    setEscape(open);
    on("#m-gir", () => {
      keepName();
      const guest = me();
      const state = build(plan, guest);
      const match = { id: plan.id, n: 0, me: 0, turn: 0, title: titleOf(state, 0), start: JSON.stringify(state), guest, code: "" };
      keep(match);
      play(match);
    });
  }
  const titleOf = (state, side) => `${E.MAPS[state.map.id]?.name || "Savaş"}, ${state.sides[1 - side].name}`;

  /** Yapıştırılan kod: davet ya da arkadaşın turu. */
  async function receive(code) {
    const packet = await unpack(code);
    const match = find(String(packet.id));
    if (packet.k === "davet") {
      if (match) throw new Error(match.invite ? "Bu senin davetin. Arkadaşına yolla, yanıtını buraya yapıştır." : "Bu davete zaten katıldın.");
      if (!E.MAPS[packet.map?.id] || !Number.isInteger(packet.seed)) throw new Error("Davet kodu bozuk.");
      joinWindow({ id: String(packet.id).slice(0, 12), map: { id: packet.map.id }, seed: packet.seed, host: packet.host });
      return;
    }
    if (packet.k !== "tur" || !Array.isArray(packet.moves)) throw new Error("Kod bozuk.");
    if (!match) throw new Error("Bu kodun savaşı bu bilgisayarda yok.");
    if (match.over) throw new Error("Bu savaş bitti.");
    if (packet.n <= match.n) throw new Error("Bu kodu zaten kullandın ya da bu senin kodun.");
    if (packet.n > match.n + 1) throw new Error(`Arada eksik kod var: önce ${match.n + 1}. kodu yapıştır.`);
    if (!match.invite && match.turn === match.me) throw new Error("Sıra sende, arkadaşının kodu gerekmiyor.");
    const before = match.invite ? JSON.stringify(build(match.setup, packet.guest)) : match.start;
    const after = replayed(before, packet.moves, 1 - match.me);
    if (sum(after) !== packet.sum) throw new Error("Savaşlarınız birbirini tutmuyor. İkinizde de oyunun aynı sürümü olmalı.");
    const next = {
      id: match.id, n: packet.n, me: match.me, turn: match.me, title: titleOf(after, match.me), start: JSON.stringify(after), code: "", seen: { start: before, moves: packet.moves },
      over: after.winner === null ? null : after.winner === match.me ? "zafer" : "yenilgi",
    };
    keep(next);
    play(next, true);
  }

  /** Savaşı açar. watch: önce arkadaşın hamleleri izlenir. */
  async function play(match, watch = false) {
    const game = G();
    game.closeWindow();
    if (watch && match.seen) {
      const seen = seat(JSON.parse(match.seen.start), match.me);
      if (!await game.watchMoves({ title: match.title, start: JSON.stringify(seen), moves: match.seen.moves, letter: true })) return;
    }
    if (match.draft && match.turn === match.me && !match.over) {
      const state = JSON.parse(match.draft.state);
      await game.enterGame(state);
      window.Tape.resume(match.draft.tape);
      await game.begin();
      return;
    }
    await game.enterGame(seat(JSON.parse(match.start), match.me));
    if (match.over) {
      game.note(match.over === "zafer" ? "Savaşı kazandın." : "Savaşı kaybettin.");
      endWindow(match);
    } else if (match.turn === match.me) await game.begin();
    else game.note("Sıra arkadaşında. Kodunu gelince yapıştır.");
  }

  /** Tur sürerken her hamleden sonra: oyun kapansa da turun yarısı kaybolmaz. */
  function draft(state) {
    const match = find(state.letter);
    if (!match || match.turn !== match.me) return;
    match.draft = { state: JSON.stringify(state), tape: window.Tape.tape };
    keep(match);
  }
  /** Tur bitti ya da savaş kazanıldı: hamlelerin kodu hazırlanır. */
  async function seal(state) {
    const match = find(state.letter);
    if (!match || match.turn !== match.me) return;
    match.n += 1;
    match.code = await pack({ k: "tur", id: match.id, n: match.n, moves: window.Tape.moves(), sum: sum(state), ...(match.n === 1 ? { guest: match.guest } : {}) });
    Object.assign(match, { turn: 1 - match.me, start: JSON.stringify(state), draft: null, seen: null, over: state.winner === null ? null : state.winner === match.me ? "zafer" : "yenilgi" });
    keep(match);
    const back = () => {
      G().leave();
      open();
    };
    if (match.over) endWindow(match);
    else window.Tape.share("Turun bitti", `${match.n}. kod hazır. Tamamını kopyalayıp arkadaşına yolla. Onun kodu gelince "Sırayla Oyna" penceresine yapıştır.`, match.code, back);
  }
  function endWindow(match) {
    const { openWindow, on, setEscape } = G();
    const back = () => {
      G().leave();
      open();
    };
    openWindow(`<h2>${match.over === "zafer" ? "Zafer!" : "Yenildin"}</h2><p>${match.title}. ${match.code ? "Son kodu arkadaşına yolla ki sonucu o da görsün." : ""}</p>
      <div class="eylemler">${match.code ? '<button id="m-kod">Kodu Göster</button>' : ""}<button class="ana" id="m-tamam">Tamam</button></div>`);
    on("#m-kod", () => window.Tape.share(match.title, "Son turunun kodu. Arkadaşına yolla.", match.code, () => endWindow(match)));
    on("#m-tamam", back);
    setEscape(back);
  }

  window.Letters = { window: open, receive, seal, draft, build, replayed, pack, unpack, sum, list };
})();
