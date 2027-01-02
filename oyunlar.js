// Oyun biçimleri: meydan savaşı dışında hızlı savaşlar (tepe, bayrak, son kalan) ve canavar avı.
// shape() savaşın ayarını verir; tek kişilik pencereler ve oda aynı ayarı kullanır.
(function () {
  "use strict";
  const E = window.Engine;
  const MODES = {
    savas: { name: "Meydan Savaşı", note: "Düşman önderini deviren kazanır." },
    tepe: { name: "Tepeyi Tut", note: "Ortadaki tepede gün başlatan puan alır. Beş puanı toplayan kazanır." },
    bayrak: { name: "Bayrak Kapmaca", note: "Rakibin direğindeki bayrağı kap, kendi direğine getir. Düşen önder kalesinde yeniden kalkar." },
    son: { name: "Son Kalan", note: "Herkes aynı sayıda askerle başlar, yeni asker yoktur. Fırtına daralır, son ayakta kalan kazanır." },
    av: { name: "Canavar Avı", note: "Bütün ordular bir devin karşısında. Canı azaldıkça davranışı değişir." },
  };
  const BEASTS = {
    ejder: { name: "Kadim Ejderha", theme: "yaz", faction: "drake", color: "#8c2a1c", life: 190, share: 0.55, note: "Ateş püskürtür, ormanı yakar, sonra havalanır ve yavrularını çağırır." },
    golem: { name: "Lav Golemi", theme: "lav", faction: "dwarf", color: "#c9581c", life: 185, share: 0.75, note: "Yeri sarsıp yavaşlatır, kabuğu sertleşir, kızgın taşları canlandırır." },
    sahmeran: { name: "Şahmeran Basilisk", theme: "magara", faction: "naga", color: "#6f8a2c", life: 100, share: 0.4, note: "Bakışı taşa çevirir, zehir saçar, karanlığa karışır." },
    kemik: { name: "Kemik Ejderha", theme: "kis", faction: "undead", color: "#5f8f86", life: 170, share: 0.6, note: "Mezar soğuğuyla can emer, kemik kanatlarıyla havalanır, ölüleri ayağa kaldırır." },
    yilan: { name: "Deniz Yılanı", theme: "yaz", faction: "naga", color: "#2f8f96", life: 165, share: 0.6, note: "Dalgalarıyla yavaşlatır, pullarını kenetler, derinlerden yengeçlerini çağırır." },
  };
  const dice = (seed) => {
    let s = (seed % 2147483646) + 1;
    return () => {
      s = (s * 16807) % 2147483647;
      return s / 2147483647;
    };
  };
  /** Son Kalan için hazır birlik: ordunun sevdiği askerlerden yedi kişi, ikisi kıdemli. */
  function band(faction, roll) {
    const book = Object.entries(E.FACTIONS[faction].recruits).filter(([type]) => E.MOVETYPE[E.TYPES[type].move].move.flat[0] < 3 && E.TYPES[type].level > 0).sort((a, b) => b[1] - a[1]).map(([type]) => type);
    const list = [book[0], book[0], book[1 % book.length], book[2 % book.length], book[Math.floor(roll() * book.length)]];
    for (const type of [book[0], book[1 % book.length]]) list.push(E.TYPES[type].adv[Math.floor(roll() * E.TYPES[type].adv.length)] || type);
    return list;
  }

  /**
   * mode ve taraflar (engine.js newGame'in sides girdisi) için savaş ayarı. Dönen: newGame'e verilecek nesne.
   * Av dışında harita verilmezse küçük bir savaş alanı üretilir.
   */
  function shape({ mode, sides, seed = 1, theme = "yaz", beast = "ejder", difficulty = "normal", map = null, ...rest }) {
    const roll = dice(seed * 7919 + 13);
    const options = { difficulty, ...rest, mode: { kind: mode }, sides: sides.map((side) => ({ ...side })) };
    if (mode === "tepe") options.goal = { type: "hill" };
    if (mode === "bayrak") options.goal = { type: "flag" };
    if (mode === "son") {
      options.goal = { type: "last" };
      for (const side of options.sides) Object.assign(side, { gold: 0, recruits: [], host: band(side.faction, roll) });
    }
    if (mode === "av") {
      const book = BEASTS[beast];
      const hunters = options.sides.length;
      options.mode.beast = beast;
      options.sides.forEach((side) => { side.team = 0; });
      options.sides.push({
        faction: book.faction, controller: "ai", team: 1, gold: 0, recruits: [], name: book.name, leader: E.TYPES[window.Field.BOSSES[beast].type] ? window.Field.BOSSES[beast].type : "elderdragon", leaderName: book.name, color: book.color,
        rampage: true, passive: true, boss: beast, life: Math.round(book.life * (1 + book.share * (hunters - 1)) * { kolay: 0.8, normal: 1, zor: 1.3 }[difficulty]), income: -40,
      });
      options.map = map || E.crowdMap({ players: hunters + 1, theme: book.theme, room: hunters > 1 ? "normal" : "dar", seed });
      // Dev, ortadaki değil en uzaktaki kalede bekler.
      options.sides.forEach((side, i) => { side.keep = i; });
      return options;
    }
    options.map = map || E.crowdMap({ players: options.sides.length, theme, room: options.sides.length === 2 ? "hizli" : "dar", seed });
    return options;
  }

  // ---------------------------------------------------------------- pencereler

  const pick = { mode: "tepe", faction: "human", rivals: 1, theme: "yaz", difficulty: "normal", beast: "ejder" };
  const armyButtons = () => {
    const own = window.MyArmy.mine();
    const list = Object.keys(E.FACTIONS).map((f) => [f, E.FACTIONS[f].people]);
    if (own) list.push([own.key, own.def.name]);
    else if (pick.faction.startsWith("ozel")) pick.faction = "human";
    return `<div class="ordu-secim">${list.map(([f, label]) => `<button data-sec="faction|${f}" class="${pick.faction === f ? "secili" : ""}">${window.Icon.crest(f, E.FACTIONS[f].color)}${label}</button>`).join("")}</div>`;
  };
  const choice = (key, list) => `<div class="secim">${list.map(([v, label]) => `<button data-sec="${key}|${v}" class="${String(pick[key]) === String(v) ? "secili" : ""}">${label}</button>`).join("")}</div>`;
  const LEVELS = [["kolay", "Kolay"], ["normal", "Normal"], ["zor", "Zor"]];
  function wire(draw) {
    const G = window.Game;
    G.on("[data-sec]", (button) => {
      const [key, value] = button.dataset.sec.split("|");
      pick[key] = key === "rivals" ? Number(value) : value;
      draw();
    });
    G.on("#h-geri", G.closeWindow);
    G.setEscape(G.closeWindow);
  }
  const armyBook = () => {
    const own = window.MyArmy.mine();
    return own && own.key === pick.faction ? { armies: { [own.key]: own.def } } : {};
  };
  async function play(options) {
    const G = window.Game;
    await G.enterGame(E.newGame(options));
    await G.begin();
  }

  function quick() {
    const G = window.Game;
    G.openWindow(`<h2>Hızlı Savaş</h2><p>Küçük haritada on dakikalık savaşlar.</p>
      <div class="oyunlar">${["tepe", "bayrak", "son"].map((mode) => `<button data-sec="mode|${mode}" class="${pick.mode === mode ? "secili" : ""}"><b>${MODES[mode].name}</b>${MODES[mode].note}</button>`).join("")}</div>
      <fieldset><legend>Ordun</legend>${armyButtons()}</fieldset>
      <div class="iki"><fieldset><legend>Rakip</legend>${choice("rivals", [[1, "1"], [2, "2"], [3, "3"]])}</fieldset><fieldset><legend>Zorluk</legend>${choice("difficulty", LEVELS)}</fieldset></div>
      <fieldset><legend>Arazi</legend>${choice("theme", Object.entries(E.THEMES).map(([k, t]) => [k, t.name]))}</fieldset>
      <div class="eylemler"><button id="h-geri">Geri</button><button class="ana" id="h-basla">Savaşa Başla</button></div>`, true);
    if (pick.mode === "savas" || pick.mode === "av") pick.mode = "tepe";
    wire(quick);
    G.on("#h-basla", () => {
      const pool = Object.keys(E.FACTIONS).filter((f) => f !== pick.faction).sort(() => Math.random() - 0.5);
      const gold = { kolay: 80, normal: 100, zor: 135 }[pick.difficulty];
      const sides = [{ faction: pick.faction, controller: "human", gold: 100 }, ...pool.slice(0, pick.rivals).map((faction) => ({ faction, controller: "ai", gold }))];
      play(shape({ mode: pick.mode, sides, theme: pick.theme, difficulty: pick.difficulty, seed: 1 + Math.floor(Math.random() * 90000), ...armyBook() }));
    });
  }

  function hunt() {
    const G = window.Game;
    const boss = window.Field.BOSSES[pick.beast];
    G.openWindow(`<h2>Canavar Avı</h2><p>Tek başına ya da arkadaşlarınla bir deve karşı. Canı dörtte bir azaldıkça davranışı değişir.</p>
      <div class="oyunlar">${Object.entries(BEASTS).map(([key, b]) => `<button data-sec="beast|${key}" class="${pick.beast === key ? "secili" : ""}"><img src="${window.View.portrait(window.Field.BOSSES[key].type, b.color)}" alt=""><b>${b.name}</b>${b.note}</button>`).join("")}</div>
      <p><b>Evreleri:</b> ${boss.phases.map((text, i) => `%${[75, 50, 25][i]} canda "${text}"`).join(", ")}</p>
      <fieldset><legend>Ordun</legend>${armyButtons()}</fieldset>
      <fieldset><legend>Zorluk</legend>${choice("difficulty", LEVELS)}</fieldset>
      <div class="eylemler"><button id="h-geri">Geri</button><button id="h-oda">Arkadaşlarınla Avlan</button><button class="ana" id="h-basla">Ava Çık</button></div>`, true);
    wire(hunt);
    G.on("#h-oda", () => window.Room.entrance("", "", { mode: "av", beast: pick.beast, difficulty: pick.difficulty }));
    G.on("#h-basla", () => {
      play(shape({ mode: "av", beast: pick.beast, sides: [{ faction: pick.faction, controller: "human", gold: 150 }], difficulty: pick.difficulty, seed: 1 + Math.floor(Math.random() * 90000), ...armyBook() }));
    });
  }

  window.Modes = { MODES, BEASTS, shape, band, quick, hunt };
})();
