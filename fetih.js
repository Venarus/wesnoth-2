// Fetih: bölgelere ayrılmış bir diyar, on ordu. Her zafer bir bölge kazandırır; ordun, altının ve kahramanın savaştan savaşa taşınır.
(function () {
  "use strict";

  const E = window.Engine;
  const Icon = window.Icon;
  const KEY = "wesnoth2-fetih";
  const [W, H] = [1600, 1000];
  const dice = (seed) => {
    let s = seed | 0;
    return () => {
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), s | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  // [ad, x, y, iklim, sahibi, başkent mi, su, orman, kaya]
  const REGIONS = {
    akliman: ["Akliman", 420, 545, "yaz", "human", 0, 0.34, 0.3, 0.2], aldershan: ["Aldershan", 610, 690, "yaz", "human", 1, 0.2, 0.28, 0.24], taskopru: ["Taşköprü", 745, 545, "yaz", "human", 0, 0.4, 0.26, 0.22],
    yesilyaprak: ["Yeşilyaprak", 565, 375, "yaz", "elf", 1, 0.2, 0.55, 0.2], sogutlu: ["Söğütlü Koru", 430, 215, "yaz", "elf", 0, 0.3, 0.5, 0.18], gumusdere: ["Gümüşdere", 690, 215, "guz", "elf", 0, 0.36, 0.42, 0.24],
    demirdag: ["Demirdağ", 885, 150, "magara", "dwarf", 1, 0.16, 0.24, 0.5], kirikzirve: ["Kırık Zirve", 1075, 105, "kis", "dwarf", 0, 0.14, 0.26, 0.55], korocagi: ["Kör Ocağı", 905, 325, "magara", "dwarf", 0, 0.2, 0.28, 0.42],
    kizilbozkir: ["Kızıl Bozkır", 1190, 850, "guz", "orc", 1, 0.14, 0.24, 0.3], orkdis: ["Orkdiş", 1220, 690, "guz", "orc", 0, 0.16, 0.26, 0.42], kurtini: ["Kurtini", 1015, 865, "guz", "orc", 0, 0.2, 0.4, 0.28],
    oluler: ["Ölüler Ormanı", 1035, 610, "guz", "undead", 1, 0.22, 0.52, 0.22], bataklik: ["Sisli Bataklık", 920, 480, "yaz", "undead", 0, 0.5, 0.34, 0.14], mezartasi: ["Mezartaşı", 1135, 470, "guz", "undead", 0, 0.18, 0.32, 0.32],
    ateskanat: ["Ateşkanat", 1440, 560, "lav", "drake", 1, 0.2, 0.16, 0.5], kulvadisi: ["Kül Vadisi", 1405, 740, "lav", "drake", 0, 0.24, 0.16, 0.4], korgecidi: ["Kor Geçidi", 1300, 545, "lav", "drake", 0, 0.28, 0.16, 0.44],
    derinler: ["Derinler", 430, 850, "yaz", "naga", 1, 0.6, 0.24, 0.12], mercan: ["Mercan Kıyısı", 340, 705, "yaz", "naga", 0, 0.52, 0.28, 0.14], sazlik: ["Sazlık", 610, 870, "yaz", "naga", 0, 0.55, 0.3, 0.1],
    kumruzgar: ["Kumrüzgâr", 830, 835, "col", "desert", 1, 0.12, 0.16, 0.34], vaha: ["Vaha", 770, 700, "col", "desert", 0, 0.32, 0.24, 0.22], kizilvadi: ["Kızıl Vadi", 905, 705, "col", "desert", 0, 0.12, 0.14, 0.48],
    ayazhisar: ["Ayazhisar", 1330, 140, "kis", "frost", 1, 0.24, 0.32, 0.4], buzgecidi: ["Buz Geçidi", 1180, 290, "kis", "frost", 0, 0.36, 0.26, 0.42], karovasi: ["Kar Ovası", 1405, 330, "kis", "frost", 0, 0.2, 0.36, 0.26],
    gunesadasi: ["Doğan Güneş", 128, 478, "yaz", "japan", 1, 0.4, 0.3, 0.3], kirazkoyu: ["Kiraz Koyu", 150, 262, "yaz", "japan", 0, 0.46, 0.4, 0.18], sisadasi: ["Sis Adası", 132, 712, "guz", "japan", 0, 0.5, 0.34, 0.26],
  };
  const IDS = Object.keys(REGIONS);
  /** Batı okyanusundaki adalar: [bölge, yarı en, yarı boy]. */
  const ISLES = [["gunesadasi", 84, 116], ["kirazkoyu", 72, 82], ["sisadasi", 74, 88]];
  /** Denizin iki yakasını birbirine komşu yapan yollar. */
  const LANES = [["kirazkoyu", "sogutlu"], ["kirazkoyu", "gunesadasi"], ["gunesadasi", "akliman"], ["gunesadasi", "sisadasi"], ["sisadasi", "mercan"]];
  const at = (id) => {
    const [name, x, y, theme, owner, capital, water, forest, rock] = REGIONS[id];
    return { name, x, y, theme, owner, capital: Boolean(capital), water, forest, rock };
  };
  const GOALS = { kisa: ["Kısa", 9], orta: ["Orta", 15], tam: ["Bütün diyar", IDS.length] };
  /** Her savaşa hazineden bağımsız gelen altın: kaybeden de yeniden toparlanabilsin. */
  const HOME_GOLD = 95;
  const MARKET = 150;
  const toneOf = (faction) => E.FACTIONS[faction].color;

  // ---------------------------------------------------------------- diyarın biçimi: hangi nokta hangi bölgede

  const GRID = { w: 640, h: 400, cells: null, near: null };
  const wave = (x, y, k) => Math.sin(x * 0.021 * k + y * 0.013 * k + k) * 0.5 + Math.sin(y * 0.029 * k - x * 0.009 * k + k * 2.3) * 0.5;
  const coast = (y) => 262 + 46 * Math.sin(y * 0.0072 + 0.6) + 20 * Math.sin(y * 0.021 + 2) + 8 * Math.sin(y * 0.061);
  function shape() {
    if (GRID.cells) return GRID;
    GRID.cells = new Int8Array(GRID.w * GRID.h).fill(-1);
    const spots = IDS.map(at);
    const step = W / GRID.w;
    for (let j = 0; j < GRID.h; j++) {
      for (let i = 0; i < GRID.w; i++) {
        const [x, y] = [(i + 0.5) * step, (j + 0.5) * step];
        const edge = 58 + 9 * Math.sin(x * 0.012 + y * 0.02) + 5 * Math.sin(x * 0.041);
        const isle = ISLES.find(([id, rx, ry]) => {
          const [, cx, cy] = REGIONS[id];
          const a = Math.atan2(y - cy, x - cx);
          const shore = 1 + 0.10 * Math.sin(a * 3 + cx) + 0.07 * Math.sin(a * 5 + cy) + 0.04 * Math.sin(a * 9 + 2);
          return Math.hypot((x - cx) / rx, (y - cy) / ry) < shore;
        });
        if (isle) {
          GRID.cells[j * GRID.w + i] = IDS.indexOf(isle[0]);
          continue;
        }
        if (x < coast(y) || y < edge || y > H - edge || x > W - edge - 8) continue;
        const [wx, wy] = [x + 30 * wave(x, y, 1) + 11 * wave(x, y, 2.7), y + 30 * wave(y, x, 1.1) + 11 * wave(y, x, 2.5)];
        let best = -1;
        let away = Infinity;
        spots.forEach((s, n) => {
          if (n >= IDS.length - ISLES.length) return;
          const d = (s.x - wx) ** 2 + (s.y - wy) ** 2;
          if (d < away) [away, best] = [d, n];
        });
        GRID.cells[j * GRID.w + i] = best;
      }
    }
    // Ortak sınırı yeterince uzun olanlar komşudur.
    const touch = {};
    for (let j = 1; j < GRID.h; j++) {
      for (let i = 1; i < GRID.w; i++) {
        const a = GRID.cells[j * GRID.w + i];
        for (const b of [GRID.cells[j * GRID.w + i - 1], GRID.cells[(j - 1) * GRID.w + i]]) if (a >= 0 && b >= 0 && a !== b) touch[`${Math.min(a, b)}|${Math.max(a, b)}`] = (touch[`${Math.min(a, b)}|${Math.max(a, b)}`] || 0) + 1;
      }
    }
    GRID.near = Object.fromEntries(IDS.map((id) => [id, []]));
    for (const [pair, length] of Object.entries(touch)) {
      if (length < 9) continue;
      const [a, b] = pair.split("|").map((n) => IDS[Number(n)]);
      GRID.near[a].push(b);
      GRID.near[b].push(a);
    }
    for (const [a, b] of LANES) {
      GRID.near[a].push(b);
      GRID.near[b].push(a);
    }
    return GRID;
  }
  const neighbours = (id) => shape().near[id];

  // ---------------------------------------------------------------- diyarın kuralları

  /** Bölgeye kurulan yapılar. Yapı bölgede kalır: bölgeyi alan yapıyı da alır. */
  const BUILDINGS = {
    pazar: { name: "Pazar", cost: 60, icon: "altin", note: "Her mevsim +9 altın" },
    kisla: { name: "Kışla", cost: 90, icon: "asker", note: "İki mevsimde bir sancağına bir asker katılır" },
    talim: { name: "Talimgâh", cost: 80, icon: "kilic", note: "Topladığın askerler %20 tecrübeyle gelir" },
    tapinak: { name: "Tapınak", cost: 90, icon: "yildiz", note: "Savaşa 2 fazla büyü gücüyle girersin; dört mevsimde bir kitabına bir büyü yazılır" },
    hisar: { name: "Hisar", cost: 110, icon: "kale", note: "Baskında surların ardında savaşırsın, 9 tur dayanman yeter" },
    liman: { name: "Liman", cost: 70, icon: "kapi", note: "Her mevsim +4 altın; kıyıdaki bütün bölgelere denizden çıkarsın", coast: true },
  };
  const ROOMS = 2;
  const SEASONS = [
    ["İlkbahar", "Kervan pazarı dörtte bir ucuz."], ["Yaz", "Elçiler daha kolay söz geçirir."], ["Güz", "Hasat: gelir dörtte bir fazla."], ["Kış", "Gelir dörtte bir az, baskın olmaz, sular donar."],
  ];
  /** Mevsim olayları: [ad, anlatı, [[seçenek, açıklama, etki]]]. */
  const EVENTS = {
    kervan: ["Kervan", "Uzaktan gelen bir kervan topraklarında konaklamak istiyor.", [["Vergi al", "+35 altın", { gold: 35 }], ["Ağırla", "15 altın gider, komşularla aran düzelir", { gold: -15, mood: 1 }]]],
    parali: ["Paralı Askerler", "İşsiz kalmış bir bölük kılıcını satıyor.", [["Tut", "45 altın, kıdemli bir asker katılır", { gold: -45, veteran: 2 }], ["Gönder", "Bir şey olmaz", {}]]],
    buyucu: ["Kaçak Büyücü", "Peşinde alacaklıları olan yaşlı bir büyücü kapında.", [["Borcunu öde", "25 altın, kitabına bir büyü yazar", { gold: -25, spell: true }], ["Alacaklılara ver", "+20 altın", { gold: 20 }]]],
    turnuva: ["Turnuva", "Komşu bir bey turnuva düzenliyor, senden de bir asker çağırdı.", [["En iyi gazini yolla", "Şansın yarı yarıya: tecrübe kazanır ya da dönmez", { dice: [{ train: true }, { lose: true }] }], ["Armağan gönder", "Komşularla aran düzelir", { mood: 1 }]]],
    salgin: ["Salgın", "Ordugâhta ateşli bir hastalık dolaşıyor.", [["Hekim çağır", "30 altın", { gold: -30 }], ["Geçmesini bekle", "Bir asker kaybedersin", { lose: true }]]],
    mezar: ["Eski Mezar", "Çiftçiler tarlada mühürlü bir mezar buldu.", [["Aç", "Şansın yarı yarıya: bir eşya ya da bir asker kaybı", { dice: [{ item: 0.6 }, { lose: true }] }], ["Mühürlü kalsın", "Köylüler minnettar: +15 altın", { gold: 15 }]]],
    hasat: ["Bereketli Hasat", "Ambarlar doldu taştı.", [["Sat", "+40 altın", { gold: 40 }], ["Orduya dağıt", "Sancağına bir asker katılır", { veteran: 1 }]]],
    demirci: ["Demirci Loncası", "Lonca ustaları dükkân açacak yer arıyor.", [["Destekle", "40 altın, ustalar sana bir eşya yapar", { gold: -40, item: 0.45 }], ["Yer yok", "Bir şey olmaz", {}]]],
    soylu: ["Sürgün Soylu", "Tahtından edilmiş bir bey sığınmak istiyor. Arayanı çok.", [["Sakla", "+60 altın, komşularla aran bozulur", { gold: 60, mood: -1 }], ["Geri çevir", "Komşularla aran düzelir", { mood: 1 }]]],
    eskiya: ["Eşkıya", "Ormana yerleşen eşkıya yolları kesiyor.", [["Avla", "10 altın gider, gazilerin tecrübe kazanır", { gold: -10, train: true }], ["Haraç öde", "25 altın", { gold: -25 }]]],
    kahin: ["Kâhin", "Kör bir kadın kahramanının elini tutmak istiyor.", [["Elini uzat", "20 altın, bir yetenek puanı", { gold: -20, points: 1 }], ["Yürü geç", "Bir şey olmaz", {}]]],
  };
  /** Oyuncuya ait alanlar. İki kişilik diyarda sırası gelen üsttedir, öteki c.mate içinde bekler. */
  const MINE = ["faction", "name", "hero", "leader", "army", "allies", "gold", "raid", "lastRaid", "pacts", "mood", "envoy", "event", "reward"];
  const cut = (from) => Object.fromEntries(MINE.map((key) => [key, from[key]]));
  function swap(c) {
    const waiting = cut(c);
    for (const key of MINE) c[key] = c.mate[key];
    c.mate = waiting;
    c.turn = 1 - c.turn;
  }
  /** who numaralı oyuncunun gözünden diyar (0: kuran, 1: arkadaşı). Sırası gelmeyen için kopyadır, değiştirilmez. */
  const lens = (c, who = 0) => (!c.mate || c.turn === who ? c : { ...c, ...c.mate, mate: cut(c), turn: who });
  const friendly = (c, faction) => faction === c.faction || (c.mate && c.kind === "dost" && faction === c.mate.faction);

  const owned = (c, faction = c.faction) => IDS.filter((id) => c.owner[id] === faction);
  const built = (c, id) => c.build?.[id] || [];
  const count = (c, what, faction = c.faction) => owned(c, faction).filter((id) => built(c, id).includes(what)).length;
  const seasonOf = (c) => (c.season - 1) % 4;
  const worth = (c, id) => (at(id).capital ? 28 : 13) + (built(c, id).includes("pazar") ? 9 : 0) + (built(c, id).includes("liman") ? 4 : 0);
  const income = (c, faction = c.faction) => Math.round(owned(c, faction).reduce((sum, id) => sum + worth(c, id), 0) * [1, 1, 1.25, 0.75][seasonOf(c)]);
  const marketPrice = (c) => (seasonOf(c) === 0 ? Math.round(MARKET * 0.75) : MARKET);
  const coastal = (id) => {
    const { cells, w, h } = shape();
    if (!GRID.coast) {
      GRID.coast = new Set();
      for (let j = 0; j < h; j++) for (let i = 1; i < w; i++) if (cells[j * w + i] >= 0 && cells[j * w + i - 1] < 0 && i * W / w < coast(j * H / h) + 12) GRID.coast.add(IDS[cells[j * w + i]]);
    }
    return GRID.coast.has(id);
  };
  const byLand = (c, id) => neighbours(id).some((n) => friendly(c, c.owner[n]));
  const reachable = (c, id) => !friendly(c, c.owner[id]) && owned(c).length > 0 && (byLand(c, id) || (coastal(id) && count(c, "liman") > 0));
  const say = (c, text) => { c.log = [`${SEASONS[seasonOf(c)][0]}, ${Math.ceil(c.season / 4)}. yıl: ${text}`, ...c.log].slice(0, 16); };
  const nameOf = (faction) => E.FACTIONS[faction].people;
  const pactOf = (c, faction) => (c.pacts?.[faction]?.until > c.season ? c.pacts[faction] : null);
  const rollOf = (c) => {
    c.rolls = (c.rolls || 0) + 1;
    return dice(c.seed + c.season * 101 + c.rolls * 7919);
  };

  const player = ({ faction, name }) => ({
    faction, name, hero: window.Hero.fresh(1), leader: { type: E.FACTIONS[faction].leader, xp: 0, relic: null }, army: [], allies: [], gold: 90, raid: null, lastRaid: 0, pacts: {}, mood: {}, envoy: 0, event: null, reward: null,
  });
  /** mate: { faction, name }, kind: "dost" ya da "rakip". */
  function create({ faction, difficulty, goal, name, seed, mate = null, kind = "dost" }) {
    const c = { v: 1, difficulty, goal, seed, season: 1, owner: {}, power: {}, build: {}, log: [], battle: null, over: null, ...player({ faction, name }), ...(mate ? { mate: player(mate), kind, turn: 0 } : {}) };
    for (const id of IDS) {
      c.owner[id] = at(id).owner;
      c.power[id] = at(id).capital ? 4 : 1 + (id.length % 2);
    }
    say(c, `${E.FACTIONS[faction].name} sancağını açtı.`);
    if (mate) say(c, `${E.FACTIONS[mate.faction].name} ${kind === "dost" ? "yanında yer aldı" : "karşısına çıktı"}.`);
    return c;
  }
  /** Eski kayıtlarda bulunmayan alanlar tamamlanır. */
  function mend(c) {
    if (!c || c.v !== 1 || !E.FACTIONS[c.faction]) return null;
    for (const who of [c, c.mate].filter(Boolean)) {
      who.hero = window.Hero.mend(who.hero);
      for (const [key, value] of Object.entries({ allies: [], pacts: {}, mood: {}, envoy: 0, event: null, reward: null, raid: null, lastRaid: 0 })) if (who[key] === undefined) who[key] = value;
    }
    c.build = c.build || {};
    // Sonradan eklenen bölgeler eski diyarlarda da yerini alır.
    for (const id of IDS) if (!c.owner[id]) [c.owner[id], c.power[id]] = [at(id).owner, at(id).capital ? 4 : 2];
    return c;
  }

  const players = (c) => [c, c.mate].filter(Boolean);
  /** Mevsim döner: hazine dolar, yapılar iş görür, düşmanlar hamle yapar, olaylar çıkar. */
  function turnSeason(c) {
    c.season += 1;
    const roll = dice(c.seed + c.season * 101);
    const winter = seasonOf(c) === 3;
    const humans = players(c);
    const names = humans.map((p) => p.faction);
    for (const p of humans) {
      p.gold += income(c, p.faction);
      if (c.season % 2 === 0) for (let k = 0; k < count(c, "kisla", p.faction); k++) enrol(p, 1, roll);
      if (c.season % 4 === 0 && count(c, "tapinak", p.faction)) window.Hero.study(p.hero, null, roll);
      for (const [faction, pact] of Object.entries(p.pacts)) if (pact.until <= c.season) {
        delete p.pacts[faction];
        say(c, `${nameOf(faction)} ile ${pact.kind === "ittifak" ? "ittifak" : "barış"} sona erdi.`);
      }
    }
    for (const id of IDS) if (!names.includes(c.owner[id]) && roll() < 0.3) c.power[id] = Math.min(at(id).capital ? 8 : 6, c.power[id] + 1);
    for (const faction of Object.keys(E.FACTIONS)) {
      if (names.includes(faction)) continue;
      const lands = owned(c, faction);
      if (!lands.length || roll() > (lands.length > 6 ? 0.3 : 0.55)) continue;
      const raidable = (id) => {
        const victim = humans.find((p) => p.faction === c.owner[id]);
        const eager = { kolay: 0.3, normal: 0.5, zor: 0.75 }[c.difficulty] * (seasonOf(c) === 1 ? 1.2 : 1) * ((victim.mood[faction] || 0) < -1 ? 1.4 : 1);
        return !winter && !victim.raid && c.season >= 3 && c.season - (victim.lastRaid || 0) >= 4 && !pactOf({ ...c, pacts: victim.pacts }, faction) && roll() < eager;
      };
      const moves = lands.flatMap((from) => neighbours(from).filter((to) => c.owner[to] !== faction).map((to) => ({ from, to, worth: c.power[from] - c.power[to] + roll() * 2.5 }))).sort((a, b) => b.worth - a.worth);
      const move = moves.find((m) => !names.includes(c.owner[m.to]) || raidable(m.to));
      if (!move) continue;
      if (names.includes(c.owner[move.to])) {
        const victim = humans.find((p) => p.faction === c.owner[move.to]);
        victim.raid = { region: move.to, foe: faction, power: c.power[move.from], from: move.from };
        victim.lastRaid = c.season;
        say(c, `${nameOf(faction)} ${at(move.to).name} üstüne yürüyor!`);
      } else if (c.power[move.from] + roll() * 3 > c.power[move.to] + roll() * 3 + 0.5) {
        say(c, `${nameOf(faction)}, ${at(move.to).name} bölgesini ${nameOf(c.owner[move.to])} elinden aldı.`);
        c.owner[move.to] = faction;
        c.power[move.to] = Math.max(1, Math.round(c.power[move.from] * 0.6));
      } else c.power[move.from] = Math.max(1, c.power[move.from] - 1);
    }
    for (const p of humans) {
      const seen = c.told || (c.told = []);
      const pool = Object.keys(EVENTS).filter((id) => !seen.slice(-5).includes(id));
      if (p.event || p.raid || !owned(c, p.faction).length || roll() > 0.5) continue;
      p.event = pool[Math.floor(roll() * pool.length)];
      seen.push(p.event);
    }
    settle(c);
  }
  function settle(c) {
    const goal = GOALS[c.goal][1];
    if (!c.mate) {
      if (owned(c).length >= goal) c.over = "zafer";
      else if (!owned(c).length) c.over = "yenilgi";
      return;
    }
    const [a, b] = [owned(c).length, owned(c, c.mate.faction).length];
    if (c.kind === "dost") {
      if (a + b >= Math.min(IDS.length, Math.round(goal * 1.5))) c.over = "zafer";
      else if (!(a + b)) c.over = "yenilgi";
    } else if (a >= goal || !b) [c.over, c.winner] = ["zafer", c.faction];
    else if (b >= goal || !a) [c.over, c.winner] = ["zafer", c.mate.faction];
  }
  /** Oyuncunun hamlesi bitti: sıra arkadaşa, ikisi de oynadıysa mevsim döner. */
  function passTurn(c) {
    settle(c);
    if (c.over) return;
    if (!c.mate) {
      turnSeason(c);
      return;
    }
    const second = c.turn === 1;
    swap(c);
    if (second) turnSeason(c);
    if (!c.over && !owned(c).length) passTurn(c);
  }

  /** Sancağa yeni asker: seviyesi rank olan, ordunun kendi birliklerinden biri. */
  function enrol(p, rank, roll) {
    if (p.army.length >= 14) return null;
    const book = Object.keys(E.FACTIONS[p.faction].recruits).filter((type) => E.TYPES[type].level > 0);
    let type = book[Math.floor(roll() * book.length)];
    if (rank > 1) type = E.TYPES[type].adv[0] || type;
    p.army.push(E.freshVeteran(p.faction, type, Math.floor(roll() * 2e9)));
    return type;
  }
  const near = (c, p) => [...new Set(owned(c, p.faction).flatMap(neighbours).map((id) => c.owner[id]))].filter((f) => !players(c).some((q) => q.faction === f));
  /** Olay seçeneğinin etkisi. Dönen: ne olduğunu anlatan yazı. */
  function befall(c, p, effect, roll) {
    if (effect.dice) return befall(c, p, effect.dice[roll() < 0.5 ? 0 : 1], roll);
    const told = [];
    if (effect.gold) {
      p.gold = Math.max(0, p.gold + effect.gold);
      told.push(`${effect.gold > 0 ? "+" : "−"}${Math.abs(effect.gold)} altın.`);
    }
    if (effect.points) p.hero.points += effect.points;
    if (effect.points) told.push("Bir yetenek puanı kazandın.");
    if (effect.spell) {
      const id = window.Hero.study(p.hero, null, roll);
      told.push(id ? `Kitabına ${E.SPELLS[id].name} yazıldı.` : "Bütün büyüleri zaten biliyorsun.");
    }
    if (effect.item) {
      const id = window.Hero.loot(p.hero, effect.item, roll)[0];
      if (id) p.gold += window.Hero.take(p.hero, id);
      told.push(id ? `${window.Hero.ITEMS[id].name} artık senin.` : "İşe yarar bir şey çıkmadı.");
    }
    if (effect.veteran) {
      const type = enrol(p, effect.veteran, roll);
      told.push(type ? `${E.TYPES[type].name} sancağına katıldı.` : "Sancağında yer kalmamış.");
    }
    if (effect.lose) {
      const gone = p.army.length ? p.army.splice(Math.floor(roll() * p.army.length), 1)[0] : null;
      told.push(gone ? `${gone.name || E.TYPES[gone.type].name} artık aramızda değil.` : "Kaybedecek askerin yoktu.");
    }
    if (effect.train) {
      for (const unit of p.army) unit.xp = Math.min(unit.xpMax - 1, unit.xp + 10);
      told.push(p.army.length ? "Gazilerin 10 tecrübe kazandı." : "Gazin yok, kimse bir şey öğrenmedi.");
    }
    if (effect.mood) {
      for (const f of near(c, p)) p.mood[f] = Math.max(-3, Math.min(3, (p.mood[f] || 0) + effect.mood));
      told.push(effect.mood > 0 ? "Komşularla aran düzeldi." : "Komşularla aran bozuldu.");
    }
    return told.join(" ") || "Hayat devam ediyor.";
  }

  // ---------------------------------------------------------------- elçiler

  const bounded = (x) => Math.max(0.05, Math.min(0.95, x));
  /** Elçinin işi: ne tutar, ne kadar olası. */
  function errand(c, faction, what) {
    const [mine, theirs, mood] = [owned(c).length, owned(c, faction).length, c.mood[faction] || 0];
    const ease = (seasonOf(c) === 1 ? 0.12 : 0) + { kolay: 0.1, normal: 0, zor: -0.1 }[c.difficulty];
    if (what === "armagan") return { cost: 30, chance: 1 };
    if (what === "baris") return { cost: 25 + 5 * theirs, chance: bounded(0.42 + mood * 0.13 + (mine - theirs) * 0.04 + ease) };
    if (what === "ittifak") return { cost: 70, chance: bounded(0.25 + mood * 0.17 + (mine - theirs) * 0.03 + ease) };
    return { cost: 0, chance: bounded(0.1 + (mine - theirs) * 0.08 - mood * 0.05 + ease) };
  }
  function envoy(c, faction, what, roll) {
    const { cost, chance } = errand(c, faction, what);
    const shift = (n) => { c.mood[faction] = Math.max(-3, Math.min(3, (c.mood[faction] || 0) + n)); };
    if (what === "boz") {
      delete c.pacts[faction];
      shift(-2);
      for (const f of Object.keys(E.FACTIONS)) if (f !== faction && f !== c.faction) c.mood[f] = Math.max(-3, (c.mood[f] || 0) - 1);
      return `${nameOf(faction)} ile antlaşmayı bozdun. Bunu herkes duydu.`;
    }
    c.gold -= cost;
    c.envoy = c.season;
    if (what === "armagan") {
      shift(1);
      return `${nameOf(faction)} armağanını kabul etti.`;
    }
    const yes = roll() < chance;
    if (what === "harac") {
      shift(-1);
      if (!yes) return `${nameOf(faction)} haraç isteğine güldü.`;
      const sum = 25 + 6 * owned(c, faction).length;
      c.gold += sum;
      return `${nameOf(faction)} ${sum} altın haraç ödedi.`;
    }
    if (!yes) return `${nameOf(faction)} teklifini geri çevirdi.`;
    c.pacts[faction] = { kind: what, until: c.season + (what === "ittifak" ? 7 : 6) };
    shift(1);
    return what === "ittifak" ? `${nameOf(faction)} ile ittifak kuruldu: sınırlarındaki savaşlarda yanındalar.` : `${nameOf(faction)} ile altı mevsimlik barış yapıldı.`;
  }
  /** Bu bölgedeki savaşa yetişecek müttefik ordu. */
  const helper = (c, id, foe) => Object.keys(c.pacts || {}).find((f) => f !== foe && pactOf(c, f)?.kind === "ittifak" && neighbours(id).some((n) => c.owner[n] === f)) || null;

  // ---------------------------------------------------------------- savaş

  const CAMP = 3;
  /** Bölge savaşının başlangıç durumu. */
  function battle(c, id, kind, foe, power, stake) {
    const land = at(id);
    const roll = dice(c.seed + c.season * 977 + IDS.indexOf(id) * 31);
    const hard = { kolay: 0.78, normal: 1, zor: 1.25 }[c.difficulty];
    const book = Object.keys(E.FACTIONS[c.faction].recruits);
    const defending = kind === "savunma";
    const mate = c.mate;
    const beside = mate && c.kind === "dost";
    const against = mate && c.kind === "rakip" && foe === mate.faction;
    const ally = beside ? null : helper(c, id, foe);
    const walls = defending && built(c, id).includes("hisar") ? [0] : !defending && (land.capital || built(c, id).includes("hisar")) ? [1] : [];
    const crew = (p, n) => p.army.slice(0, n).map(({ id: _, side: __, hex: ___, ...unit }) => ({ ...unit, hp: unit.maxHp }));
    const outfit = window.Hero.outfit(c.hero);
    const perks = { ...(outfit.perks || {}) };
    if (count(c, "talim")) perks.drill = (perks.drill || 0) + 20 * Math.min(2, count(c, "talim"));
    if (count(c, "tapinak")) perks.mana = (perks.mana || 0) + 2 * Math.min(2, count(c, "tapinak"));
    const chief = (p) => ({ leader: p.leader.type, leaderName: p.name, ...window.Hero.outfit(p.hero) });
    const sides = [
      { faction: c.faction, controller: "human", gold: HOME_GOLD + stake, leader: c.leader.type, leaderName: c.name, ...outfit, ...(Object.keys(perks).length ? { perks } : {}), ...(c.allies.length ? { recruits: [...book, ...c.allies.filter((type) => !book.includes(type))] } : {}) },
      against
        ? { faction: foe, controller: "ai", gold: HOME_GOLD + 12 * power, ...chief(mate), host: crew(mate, CAMP) }
        : { faction: foe, controller: "ai", gold: Math.round((defending ? 58 + 12 * power : 58 + 14 * power) * hard * (beside ? 1.6 : 1)) },
    ];
    if (beside) sides.push({ faction: mate.faction, controller: "ai", gold: HOME_GOLD - 20, ...chief(mate), host: crew(mate, CAMP), team: 0, keep: "camp" });
    else if (ally) sides.push({ faction: ally, controller: "ai", gold: 55, team: 0, keep: "camp" });
    if (sides.length > 2) Object.assign(sides[0], { team: 0, color: toneOf(c.faction) });
    if (sides.length > 2) Object.assign(sides[1], { team: 1, color: toneOf(foe) });
    if (sides.length > 2) sides[2].color = toneOf(sides[2].faction);
    const bySea = !defending && (!byLand(c, id) || LANES.some(([a, b]) => (a === id && c.owner[b] === c.faction) || (b === id && c.owner[a] === c.faction)));
    const state = E.newGame({
      map: { id: "fetih", name: land.name, theme: land.theme, w: land.capital ? 33 : 29, h: land.capital ? 23 : 21, seed: c.seed + IDS.indexOf(id) * 7 + 1, water: land.water + (bySea ? 0.2 : 0), forest: land.forest, rock: land.rock, ...(walls.length ? { walls } : {}), ...(sides.length > 2 ? { camp: [0] } : {}) },
      seed: Math.floor(roll() * 2e9) + 1, difficulty: c.difficulty, veterans: c.army.map((unit) => ({ ...unit })),
      goal: defending ? { type: "survive", turns: walls.length ? 9 : 12 } : { type: "leader", limit: walls.length ? 38 : 32 },
      sides,
    });
    const leader = E.leaderOf(state, 0);
    Object.assign(leader, { xp: c.leader.xp, relic: c.leader.relic });
    E.refreshStats(leader);
    Object.assign(leader, { hp: leader.maxHp, moves: leader.mp });
    // Kaleyi bekleyenler: gücü iki katına her çıkışta bir asker, başkentte bir kıdemli.
    const pool = Object.keys(E.FACTIONS[foe].recruits);
    const guards = Array.from({ length: Math.floor(power / 2) }, () => pool[Math.floor(roll() * pool.length)]);
    if (land.capital && !defending) guards.push(E.TYPES[pool[0]].adv[0] || pool[0]);
    for (const type of guards) E.spawn(state, type, 1, E.leaderOf(state, 1).hex, { loyal: true });
    if (seasonOf(c) === 3 && ["yaz", "guz", "kis"].includes(land.theme)) state.weather = "snow";
    state.conquest = { region: id, kind, season: c.season, ...(mate ? { shared: true, turn: c.turn, mate: beside ? 2 : against ? 1 : -1, foe: beside ? -1 : 1 } : {}) };
    state.aim = defending ? `${land.name}: ${state.goal.turns} tur dayan ya da düşman önderini devir` : `${land.name}: düşman önderini ${state.goal.limit} tur içinde devir${walls.length ? ". Kapıyı kır ya da mancınık topla" : ""}`;
    return state;
  }

  const muster = (list) => list.sort((a, b) => b.level - a.level || b.xp - a.xp).slice(0, 14).map((unit) => ({ ...unit }));
  /** Savaşın sonucunu diyara işler. Dönen: kazanılanlar. */
  function apply(c, state, won) {
    const { region, kind } = c.battle;
    const land = at(region);
    const foe = c.battle.foe;
    c.army = muster([...state.units.filter((u) => u.side === 0 && !u.leader && u.level > 0 && !["transport", "warship", "catapult"].includes(u.type)), ...state.veterans]);
    const leader = E.leaderOf(state, 0);
    if (leader) c.leader = { type: leader.type, xp: leader.xp, relic: leader.relic };
    window.Hero.keepSpells(c.hero, state.sides[0]);
    const theirs = state.conquest?.mate ?? -1;
    if (c.mate && theirs > 0) {
      const chief = E.leaderOf(state, theirs);
      if (chief) c.mate.leader = { type: chief.type, xp: chief.xp, relic: chief.relic };
      c.mate.army = muster([...state.units.filter((u) => u.side === theirs && !u.leader && u.level > 0 && !["transport", "warship", "catapult"].includes(u.type)), ...c.mate.army.slice(CAMP)]);
      window.Hero.keepSpells(c.mate.hero, state.sides[theirs]);
      if (won === (c.kind === "dost")) {
        c.mate.hero.points += 1;
        c.mate.gold += 20;
        c.mate.reward = { luck: Math.min(1, c.battle.power / 9) };
      }
    }
    const back = Math.min(Math.max(0, state.sides[0].gold), c.battle.stake);
    c.gold += back;
    const gain = { back, loot: 0, points: 0, allies: [] };
    if (won) {
      gain.loot = 28 + 8 * c.battle.power + (land.capital ? 40 : 0);
      gain.points = land.capital && kind !== "savunma" ? 2 : 1;
      c.gold += gain.loot;
      c.hero.points += gain.points;
      c.reward = { luck: Math.min(1, c.battle.power / 7 + (land.capital ? 0.35 : 0)) };
      if (kind === "savunma") {
        say(c, `${land.name} savunuldu, ${nameOf(foe)} geri çekildi.`);
        if (c.battle.from) c.power[c.battle.from] = Math.max(1, c.power[c.battle.from] - 2);
      } else {
        say(c, `${land.name} artık ${nameOf(c.faction)} toprağı.`);
        c.owner[region] = c.faction;
        c.power[region] = 2;
        if (land.capital) {
          // Başkenti düşen ordunun iki birliği senin sancağına katılır.
          gain.allies = Object.keys(E.FACTIONS[foe].recruits).filter((type) => !c.allies.includes(type) && !E.FACTIONS[c.faction].recruits[type]).slice(0, 2);
          c.allies.push(...gain.allies);
        }
      }
    } else if (kind === "savunma") {
      say(c, `${land.name} düştü.`);
      c.owner[region] = foe;
      c.power[region] = 2;
      // Yağma: alınan bölgede bir yapı yıkılır.
      if (built(c, region).length) c.build[region].pop();
    } else {
      say(c, `${land.name} saldırısı püskürtüldü.`);
      c.power[region] = Math.max(1, c.power[region] - 1);
    }
    c.battle = null;
    c.raid = null;
    passTurn(c);
    return gain;
  }

  /**
   * Haritadaki her iş buradan geçer: tek kişilikte doğrudan, iki kişilikte oda sahibinin bilgisayarında.
   * Dönen: ekranda gösterilecek yazı ya da null (iş geçersiz).
   */
  function act(c, who, op) {
    const p = !c.mate || c.turn === who ? c : c.mate;
    if (c.over && op.op !== "kahraman") return null;
    if (op.op === "kahraman") {
      p.hero = window.Hero.mend(op.hero);
      return "";
    }
    if (op.op === "ganimet") {
      if (!p.reward) return null;
      p.reward = null;
      if (op.id && window.Hero.ITEMS[op.id]) p.gold += window.Hero.take(p.hero, op.id);
      return "";
    }
    if (op.op === "olay") {
      const choice = EVENTS[p.event]?.[2][op.choice];
      if (!choice || p.gold + Math.min(0, choice[2].gold || 0) < 0) return null;
      const [title] = EVENTS[p.event];
      p.event = null;
      const told = befall(c, p, choice[2], rollOf(c));
      say(c, `${title}. ${told}`);
      return told;
    }
    // Buradan sonrası yalnız sırası gelenin işidir.
    if (p !== c) return null;
    if (op.op === "cekil" && c.battle) {
      apply(c, { units: [], veterans: c.army, sides: [{ gold: 0 }] }, false);
      return "";
    }
    if (c.battle) return null;
    const stake = Math.max(0, Math.min(250, c.gold, Math.round(op.stake) || 0));
    if (op.op === "savun" && c.raid) {
      c.battle = { region: c.raid.region, kind: "savunma", foe: c.raid.foe, power: c.raid.power, from: c.raid.from, stake };
      c.gold -= stake;
      return "savas";
    }
    if (op.op === "ver" && c.raid) {
      say(c, `${at(c.raid.region).name} savaşmadan bırakıldı.`);
      c.owner[c.raid.region] = c.raid.foe;
      c.power[c.raid.region] = 2;
      c.raid = null;
      settle(c);
      return "";
    }
    if (c.raid) return null;
    if (op.op === "saldir" && REGIONS[op.region] && reachable(c, op.region)) {
      const foe = c.owner[op.region];
      if (pactOf(c, foe)) return null;
      c.battle = { region: op.region, kind: "saldiri", foe, power: c.power[op.region], stake };
      c.gold -= stake;
      return "savas";
    }
    if (op.op === "bekle") {
      say(c, `${nameOf(c.faction)} dinlendi, hazine doldu.`);
      passTurn(c);
      return "";
    }
    if (op.op === "yap") {
      const plan = BUILDINGS[op.what];
      if (!plan || c.owner[op.region] !== c.faction || c.gold < plan.cost || built(c, op.region).includes(op.what) || built(c, op.region).length >= ROOMS + (at(op.region).capital ? 1 : 0) || (plan.coast && !coastal(op.region))) return null;
      c.gold -= plan.cost;
      c.build[op.region] = [...built(c, op.region), op.what];
      say(c, `${at(op.region).name}: ${plan.name} kuruldu.`);
      return `${plan.name} kuruldu.`;
    }
    if (op.op === "elci") {
      if (!E.FACTIONS[op.faction] || players(c).some((q) => q.faction === op.faction) || !owned(c, op.faction).length) return null;
      const pact = pactOf(c, op.faction);
      if (op.what === "boz" ? !pact : c.envoy === c.season || c.gold < errand(c, op.faction, op.what).cost || !["armagan", "baris", "ittifak", "harac"].includes(op.what)) return null;
      const told = envoy(c, op.faction, op.what, rollOf(c));
      say(c, told);
      return told;
    }
    if (op.op === "pazar") {
      if (c.gold < marketPrice(c) || !window.Hero.ITEMS[op.id]) return null;
      c.gold -= marketPrice(c);
      window.Hero.take(c.hero, op.id);
      return `${window.Hero.ITEMS[op.id].name} artık senin.`;
    }
    return null;
  }

  window.Conquest = { ready: true, HOME_GOLD, REGIONS, GOALS, BUILDINGS, EVENTS, SEASONS, create, mend, battle, apply, act, lens, turnSeason, income, reachable, neighbours, owned, at, errand, pactOf, helper, coastal, seasonOf };
  if (typeof document === "undefined") return;

  // ---------------------------------------------------------------- harita çizimi

  const read = () => mend(window.Game.read(KEY, null));
  const save = (c) => window.Game.write(KEY, c);
  const rgb = (tone) => {
    const n = parseInt(tone.slice(1), 16);
    return [n >> 16, (n >> 8) & 255, n & 255];
  };
  let doodles = null;
  function decorate(g) {
    // Dağ, ağaç, kum ve alevler: hep aynı yerde durur, bir kez hesaplanır.
    if (!doodles) {
      doodles = [];
      const { cells, w } = shape();
      const roll = dice(77);
      IDS.forEach((id, n) => {
        const land = at(id);
        for (let k = 0; k < 240 && doodles.filter((d) => d.n === n).length < 20; k++) {
          const [x, y] = [land.x + (roll() - 0.5) * 260, land.y + (roll() - 0.5) * 230];
          if (Math.abs(x - land.x) < 74 && y > land.y - 44 && y < land.y + 56) continue;
          const inside = [[0, 0], [16, 0], [-16, 0], [0, 9], [0, -22]].every(([dx, dy]) => cells[Math.floor((y + dy) / (W / w)) * w + Math.floor((x + dx) / (W / w))] === n);
          if (!inside || doodles.some((d) => Math.hypot(d.x - x, (d.y - y) * 1.4) < 24)) continue;
          doodles.push({ n, x, y, s: 0.8 + roll() * 0.5, kind: roll() < 0.35 + land.rock * 0.7 ? "dag" : "agac", theme: land.theme });
        }
      });
      doodles.sort((a, b) => a.y - b.y);
    }
    const LEAF = { yaz: ["#4d6b2c", "#6f8d3f"], guz: ["#a35a22", "#c98336"], kis: ["#5d7668", "#dfe8ea"], col: ["#b08a4a", "#d8b878"], magara: ["#5a5262", "#7d7488"], lav: ["#7a2a14", "#e2622a"] };
    const ROCK = { yaz: ["#a08258", "#6d5333"], guz: ["#9b7850", "#664a2c"], kis: ["#c9d2d6", "#7d8a92"], col: ["#c08c50", "#8a5c2e"], magara: ["#77706e", "#474145"], lav: ["#6a4a3e", "#38241e"] };
    for (const d of doodles) {
      g.save();
      g.translate(d.x, d.y);
      g.scale(d.s, d.s);
      g.lineWidth = 1.5;
      g.strokeStyle = "rgba(58,32,12,.85)";
      const poly = (points, fill) => {
        g.beginPath();
        points.forEach(([x, y]) => g.lineTo(x, y));
        g.closePath();
        g.fillStyle = fill;
        g.fill();
        g.stroke();
      };
      if (d.kind === "dag") {
        const [light, dark] = ROCK[d.theme];
        poly([[-15, 8], [-2, -19], [15, 8]], light);
        poly([[-2, -19], [15, 8], [3, 8], [2, -6]], dark);
        if (d.theme === "kis") poly([[-2, -19], [5, -8], [0, -10], [-4, -7], [-7, -9]], "#f4f8f8");
        if (d.theme === "lav") {
          g.fillStyle = "#ff7a30";
          g.beginPath();
          g.arc(-1, -19, 3.4, 0, 7);
          g.fill();
        }
      } else if (d.theme === "col") {
        g.beginPath();
        g.moveTo(-15, 5);
        g.quadraticCurveTo(-4, -8, 3, -2);
        g.quadraticCurveTo(9, 3, 16, 5);
        g.stroke();
      } else {
        const [dark, light] = LEAF[d.theme];
        if (d.theme === "kis") poly([[-8, 5], [0, -17], [8, 5]], dark);
        else {
          g.fillStyle = dark;
          g.beginPath();
          g.arc(0, -5, 8, 0, 7);
          g.fill();
          g.stroke();
        }
        g.fillStyle = light;
        g.beginPath();
        g.arc(-2.5, -8, 3, 0, 7);
        g.fill();
      }
      g.restore();
    }
  }

  function draw(canvas, c, chosen) {
    const { cells, w, h } = shape();
    const g = canvas.getContext("2d");
    const paper = g.createRadialGradient(W * 0.55, H * 0.45, 100, W * 0.5, H * 0.5, 1000);
    paper.addColorStop(0, "#e2c891");
    paper.addColorStop(0.7, "#cba869");
    paper.addColorStop(1, "#8d6433");
    g.fillStyle = paper;
    g.fillRect(0, 0, W, H);
    const roll = dice(5);
    for (let i = 0; i < 150; i++) {
      const [x, y, r] = [roll() * W, roll() * H, 20 + roll() * 110];
      const stain = g.createRadialGradient(x, y, 0, x, y, r);
      stain.addColorStop(0, roll() > 0.5 ? "rgba(110,70,28,.10)" : "rgba(255,238,196,.12)");
      stain.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = stain;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // Bölgelerin rengi ve sınırları ayrı bir tabakada hesaplanır, sonra büyütülür.
    const layer = document.createElement("canvas");
    [layer.width, layer.height] = [w, h];
    const l = layer.getContext("2d");
    const image = l.createImageData(w, h);
    const tones = IDS.map((id) => rgb(toneOf(c.owner[id])));
    const cell = (i, j) => (i < 0 || j < 0 || i >= w || j >= h ? -1 : cells[j * w + i]);
    const picked = IDS.indexOf(chosen);
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        const n = cells[j * w + i];
        const k = (j * w + i) * 4;
        const put = (r, gr, b, a) => { image.data.set([r, gr, b, a], k); };
        let border = 0;
        let shore = false;
        for (const [dx, dy, far] of [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [2, 0, 2], [-2, 0, 2], [0, 2, 2], [0, -2, 2]]) {
          const m = cell(i + dx, j + dy);
          if (m === n) continue;
          if (m < 0 || n < 0) shore = shore || far === 1;
          else if (c.owner[IDS[m]] !== c.owner[IDS[n]]) border = Math.max(border, 3 - far);
          else if (far === 1) border = Math.max(border, 0.5);
        }
        if (shore) put(58, 32, 12, 235);
        else if (n < 0) {
          const [x, y] = [i * W / w, j * W / w];
          if (x < coast(y)) put(86, 120, 116, 132 + 22 * Math.sin((coast(y) - x) * 0.22));
        } else if (border >= 1) put(52, 26, 8, border >= 2 ? 230 : 150);
        else if (border > 0) put(74, 44, 18, 120);
        else put(...tones[n], n === picked ? 165 : 92);
      }
    }
    l.putImageData(image, 0, 0);
    g.imageSmoothingEnabled = true;
    g.drawImage(layer, 0, 0, W, H);
    decorate(g);
    // Deniz yolları
    g.setLineDash([3, 11]);
    g.lineCap = "round";
    g.lineWidth = 4;
    g.strokeStyle = "rgba(48, 34, 18, .6)";
    for (const [a, b] of LANES) {
      const [p, q] = [at(a), at(b)];
      g.beginPath();
      g.moveTo(p.x, p.y);
      g.quadraticCurveTo((p.x + q.x) / 2, (p.y + q.y) / 2 - 26, q.x, q.y);
      g.stroke();
    }
    g.setLineDash([]);
    for (const id of IDS) {
      const land = at(id);
      const mine = friendly(c, c.owner[id]);
      const open = reachable(c, id);
      if (open || c.raid?.region === id) {
        g.beginPath();
        g.arc(land.x, land.y - 8, 39, 0, 7);
        g.lineWidth = 4;
        g.strokeStyle = c.raid?.region === id ? "#c22b16" : "rgba(255,240,190,.95)";
        g.setLineDash([9, 7]);
        g.stroke();
        g.setLineDash([]);
      }
      Icon.drawShield(g, c.owner[id], toneOf(c.owner[id]), land.x, land.y - 8, land.capital ? 66 : 48);
      g.textAlign = "center";
      g.lineJoin = "round";
      g.font = `600 ${land.capital ? 30 : 25}px Grenze, Georgia, serif`;
      g.lineWidth = 5;
      g.strokeStyle = "rgba(238,214,164,.9)";
      const below = land.y + (land.capital ? 47 : 37);
      const label = window.Language.translate(land.name);
      g.strokeText(label, land.x, below);
      g.fillStyle = "#2c1706";
      g.fillText(label, land.x, below);
      // Bölgedeki yapılar adın altında, küçük tahta levhalarda.
      const works = built(c, id);
      works.forEach((what, k) => {
        const [x, y] = [land.x + (k - (works.length - 1) / 2) * 27, below + (mine ? 18 : 32)];
        g.fillStyle = "#e9d3a0";
        g.strokeStyle = "#4a2f16";
        g.lineWidth = 1.6;
        g.beginPath();
        g.arc(x, y, 11.5, 0, 7);
        g.fill();
        g.stroke();
        g.save();
        g.translate(x - 8, y - 8);
        g.scale(16 / 24, 16 / 24);
        g.fillStyle = "#4a2f16";
        g.fill(new Path2D(Icon.path(BUILDINGS[what].icon)), "evenodd");
        g.restore();
      });
      // Bölgenin gücü: küçük kılıç baklaları.
      if (!mine) for (let k = 0; k < c.power[id]; k++) {
        g.save();
        g.translate(land.x + (k - (c.power[id] - 1) / 2) * 12, below + 13);
        g.rotate(Math.PI / 4);
        g.fillStyle = "#7c1d10";
        g.fillRect(-3.8, -3.8, 7.6, 7.6);
        g.strokeStyle = "#f0d69a";
        g.lineWidth = 1.2;
        g.strokeRect(-3.8, -3.8, 7.6, 7.6);
        g.restore();
      }
    }
  }

  // ---------------------------------------------------------------- ekran

  let box = null;
  let chosen = null;
  let current = null;
  let tab = "bolge";
  let message = "";
  /** Şu an sorulan pencere: aynı soru, diyar yenilendikçe üst üste açılmaz. */
  let asked = "";
  /** İki kişilik diyar: { who, send(op), publish(c), fight(state), leave() } ya da null. */
  let shared = null;
  const who = () => (shared ? shared.who : current?.turn || 0);
  function page() {
    if (!box) {
      box = document.createElement("div");
      box.id = "fetih";
      box.hidden = true;
      document.getElementById("perde").before(box);
    }
    return box;
  }
  const G = () => window.Game;
  const hide = () => { page().hidden = true; };
  const click = (selector, handler) => page().querySelectorAll(selector).forEach((b) => b.addEventListener("click", () => {
    window.Sound.play("click");
    handler(b);
  }));
  const store = (c) => (shared ? shared.publish(c) : save(c));

  /** Bir işi yaptırır: konukta oda sahibine sorulur, ötekilerde burada olur. */
  function run(op) {
    asked = "";
    if (shared?.who === 1) {
      shared.send(op);
      return;
    }
    obey(who(), op);
  }
  function obey(player_, op) {
    const told = act(current, player_, op);
    if (told === null) return;
    if (player_ === who()) message = told === "savas" ? "" : told;
    store(current);
    if (told === "savas") enter(current);
    else show(current);
  }

  function open() {
    shared = null;
    const c = read();
    if (!c) {
      newWindow();
      return;
    }
    show(c);
  }

  function newWindow(pick = { faction: "human", difficulty: "normal", goal: "kisa" }) {
    const { openWindow, on, closeWindow, setEscape } = G();
    const choice = (key, list) => `<div class="secim">${list.map(([v, label]) => `<button data-sec="${key}|${v}" class="${pick[key] === v ? "secili" : ""}">${label}</button>`).join("")}</div>`;
    const info = E.FACTIONS[pick.faction];
    openWindow(`<h2>Fetih</h2><p>Diyarı bölge bölge al. Her savaşta kazandığın altın, sağ kalan askerlerin ve kahramanının öğrendikleri bir sonrakine taşınır.</p>
      <fieldset><legend>Ordun</legend><div class="ordu-secim">${Object.keys(E.FACTIONS).map((f) => `<button data-sec="faction|${f}" class="${pick.faction === f ? "secili" : ""}">${Icon.crest(f, toneOf(f))}${nameOf(f)}</button>`).join("")}</div>
      <p class="aciklama"><b>${info.name}.</b> ${info.note}</p></fieldset>
      <div class="iki"><fieldset><legend>Zorluk</legend>${choice("difficulty", [["kolay", "Kolay"], ["normal", "Normal"], ["zor", "Zor"]])}</fieldset>
      <fieldset><legend>Hedef</legend>${choice("goal", Object.entries(GOALS).map(([k, [label, n]]) => [k, `${label} (${n} bölge)`]))}</fieldset></div>
      <div class="eylemler"><button id="f-geri">Geri</button><button id="f-ortak">Arkadaşınla Fethet</button><button class="ana" id="f-basla">Sefere Çık</button></div>`, true);
    on("[data-sec]", (b) => {
      const [key, value] = b.dataset.sec.split("|");
      newWindow({ ...pick, [key]: value });
    });
    on("#f-geri", closeWindow);
    on("#f-ortak", () => window.Room.entrance("", "", { mode: "fetih", difficulty: pick.difficulty, goal: pick.goal }));
    on("#f-basla", () => {
      const c = create({ ...pick, name: info.leaderName, seed: 1 + Math.floor(Math.random() * 1e6) });
      save(c);
      closeWindow();
      show(c);
    });
    setEscape(closeWindow);
  }

  const face = (u, tone) => `<span class="yuzcuk" title="${u.name}, ${E.TYPES[u.type].name}, tecrübe ${u.xp}/${u.xpMax}"><img src="${window.View.portrait(u.type, tone)}" alt=""><b>${u.level}</b></span>`;
  function show(c) {
    current = c;
    const root = page();
    root.hidden = false;
    const v = lens(c, who());
    const mine = !c.mate || c.turn === who();
    if (!chosen || !REGIONS[chosen]) chosen = owned(v)[0] || IDS[0];
    if (v.raid && mine) [chosen, tab] = [v.raid.region, "bolge"];
    const goal = GOALS[c.goal][1];
    const [season, seasonNote] = SEASONS[seasonOf(c)];
    const lands = owned(v).length;
    const reach_ = c.mate && c.kind === "dost" ? `${lands + owned(c, v.mate.faction).length}/${Math.min(IDS.length, Math.round(goal * 1.5))}` : `${lands}/${goal}`;
    root.innerHTML = `<div class="fetih-harita"><canvas width="${W}" height="${H}"></canvas></div>
      <aside class="levha fetih-yan">
        <div class="fetih-bas">${Icon.crest(v.faction, toneOf(v.faction))}<div><h3>${E.FACTIONS[v.faction].name}</h3><small title="${seasonNote}">${season}, ${Math.ceil(c.season / 4)}. yıl</small></div></div>
        <div class="fetih-sayi"><span title="Hazine"><b>${v.gold}</b>altın<small>(+${income(v)})</small></span><span title="${c.mate && c.kind === "dost" ? "İkinizin bölgeleri" : "Bölgeler"}"><b>${reach_}</b>bölge</span><span title="Gaziler"><b>${v.army.length}</b>gazi</span></div>
        ${c.mate ? `<p class="fetih-sira ${mine ? "sende" : ""}">${Icon.crest(v.mate.faction, toneOf(v.mate.faction))}<span>${mine ? "Sıra sende." : `Sıra ${v.mate.name} adlı oyuncuda.`} ${v.mate.name} ${c.kind === "dost" ? "dostun" : "rakibin"}, ${owned(c, v.mate.faction).length} bölgesi var.</span></p>` : ""}
        ${message ? `<p class="fetih-soz">${message}</p>` : ""}
        <div class="sekmeler">${[["bolge", "Bölge"], ["ordu", "Ordu"], ["elci", "Elçiler"], ["haber", "Haberler"]].map(([key, label]) => `<button data-sekme="${key}" class="${tab === key ? "secili" : ""}">${label}</button>`).join("")}</div>
        <div id="fetih-sayfa"></div>
        <div class="fetih-alt"><button id="f-bekle" ${!mine || c.battle || v.raid || v.event || c.over ? "disabled" : ""} title="${seasonNote}">Mevsimi Geçir</button>${shared ? '<button id="f-cik">Odadan Çık</button>' : '<button id="f-birak">Yeni Sefer</button><button id="f-menu">Ana Menü</button>'}</div>
      </aside>`;
    const canvas = root.querySelector("canvas");
    draw(canvas, v, chosen);
    drawTab(v, mine);
    canvas.addEventListener("click", (event) => {
      const area = canvas.getBoundingClientRect();
      const [i, j] = [Math.floor((event.clientX - area.left) / area.width * GRID.w), Math.floor((event.clientY - area.top) / area.height * GRID.h)];
      const n = GRID.cells[j * GRID.w + i];
      if (n === undefined || n < 0 || (mine && (v.raid || c.battle))) return;
      [chosen, tab, message] = [IDS[n], "bolge", ""];
      window.Sound.play("page");
      show(current);
    });
    click("[data-sekme]", (b) => {
      [tab, message] = [b.dataset.sekme, ""];
      show(current);
    });
    click("#f-bekle", () => run({ op: "bekle" }));
    click("#f-birak", () => G().confirmWindow("Yeni sefer", "Bu fetih, bölgelerin ve kahramanınla birlikte silinir. Geri alınamaz.", "Sil ve Yeni Sefer", () => {
      localStorage.removeItem(KEY);
      hide();
      G().closeWindow();
      newWindow();
    }, G().closeWindow));
    click("#f-menu", () => {
      hide();
      G().mainMenu();
    });
    click("#f-cik", () => {
      const back = shared;
      shared = null;
      hide();
      back.leave();
    });
    if (c.over) ending(c);
    else if (v.reward) askReward(v);
    else if (v.event) askEvent(v);
  }

  async function askReward(v) {
    if (asked === "ganimet") return;
    asked = "ganimet";
    const id = await window.Hero.reward(v.hero, { luck: v.reward.luck });
    run({ op: "ganimet", id });
  }
  function askEvent(v) {
    if (asked === v.event) return;
    asked = v.event;
    const { openWindow, on, setEscape, closeWindow } = G();
    const [title, text, choices] = EVENTS[v.event];
    openWindow(`<h2>${title}</h2><p>${text}</p>${choices.map(([label, note, effect], i) => `<button class="bolum karar" data-olay="${i}" ${v.gold + Math.min(0, effect.gold || 0) < 0 ? "disabled" : ""}><span><b>${label}</b>${note}</span></button>`).join("")}`);
    on("[data-olay]", (b) => {
      closeWindow();
      run({ op: "olay", choice: Number(b.dataset.olay) });
    });
    setEscape(null);
  }

  function drawTab(v, mine) {
    const area = document.getElementById("fetih-sayfa");
    if (tab === "ordu") {
      area.innerHTML = `<h3 class="ara">Kahramanın</h3><button id="f-kahraman" class="fetih-kahraman"><img src="${window.View.portrait(v.leader.type, toneOf(v.faction))}" alt=""><span><b>${v.name}</b><small>${E.TYPES[v.leader.type].name}</small>${v.hero.points ? `<em>${v.hero.points} yetenek puanı</em>` : ""}</span></button>
        <button id="f-pazar" class="fetih-pazar" ${mine && v.gold >= marketPrice(v) && !v.over && !v.battle ? "" : "disabled"} title="Üç eşyadan birini seçersin">${Icon.svg("sandik")}<span>Kervan Pazarı</span><small>${marketPrice(v)} altın</small></button>
        <h3 class="ara">Gazilerin</h3><div class="fetih-ordu">${v.army.map((u) => face(u, toneOf(v.faction))).join("") || '<p class="aciklama">Henüz yok. Savaştan sağ çıkanlar burada toplanır; sonraki savaşta kaleden çağırırsın.</p>'}</div>
        ${v.allies.length ? `<h3 class="ara">Sancağına katılan birlikler</h3><p class="aciklama">${v.allies.map((type) => E.TYPES[type].name).join(", ")}</p>` : ""}`;
      click("#f-kahraman", () => {
        asked = "kahraman";
        window.Hero.open(v.hero, { type: v.leader.type, name: v.name, tone: toneOf(v.faction) }, () => {}, () => {
          G().closeWindow();
          run({ op: "kahraman", hero: v.hero });
        });
      });
      click("#f-pazar", async () => {
        const id = await window.Hero.reward(v.hero, { luck: 0.55, title: "Kervan Pazarı", text: `Tüccar üç parça çıkardı. Biri senin, ${marketPrice(v)} altına.` });
        if (id) run({ op: "pazar", id });
        else G().note("Tüccarın sende olmayan bir şeyi kalmamış.");
      });
    } else if (tab === "elci") drawEnvoys(area, v, mine);
    else if (tab === "haber") area.innerHTML = `<div class="fetih-haber">${v.log.map((line) => `<p>${line}</p>`).join("")}</div>`;
    else {
      area.innerHTML = '<div id="fetih-bolge"></div>';
      drawRegion(v, mine);
    }
  }

  const MOODS = ["Düşman", "Kırgın", "Soğuk", "Tarafsız", "Ilımlı", "Dostça", "Yakın dost"];
  function drawEnvoys(area, v, mine) {
    const others = Object.keys(E.FACTIONS).filter((f) => !players(v).some((p) => p.faction === f) && owned(v, f).length);
    const sent = v.envoy === v.season;
    area.innerHTML = `<p class="aciklama">${sent ? "Elçin bu mevsim yola çıktı. Gelecek mevsim yenisini yollarsın." : "Her mevsim bir elçi yollayabilirsin."}</p>${others.map((f) => {
      const pact = pactOf(v, f);
      const button = (what, label) => {
        const { cost, chance } = errand(v, f, what);
        return `<button data-elci="${f}|${what}" ${mine && !sent && v.gold >= cost && !v.battle && !v.raid ? "" : "disabled"} title="${cost ? `${cost} altın` : ""}${chance < 1 ? `${cost ? ", " : ""}olasılık %${Math.round(chance * 100)}` : ""}">${label}<small>${[cost ? `${cost} altın` : "", chance < 1 ? `%${Math.round(chance * 100)}` : ""].filter(Boolean).join(" · ")}</small></button>`;
      };
      return `<div class="elci">${Icon.crest(f, toneOf(f))}<div><b>${nameOf(f)}</b><small>${owned(v, f).length} bölge · ${pact ? `<span class="arti">${pact.kind === "ittifak" ? "ittifak" : "barış"}, ${pact.until - v.season} mevsim</span>` : MOODS[(v.mood[f] || 0) + 3]}</small></div>
        <div class="elci-is">${button("armagan", "Armağan")}${pact ? (pact.kind === "baris" ? button("ittifak", "İttifak") : "") + `<button data-elci="${f}|boz" ${mine && !v.battle ? "" : "disabled"}>Boz</button>` : `${button("baris", "Barış")}${button("ittifak", "İttifak")}${button("harac", "Haraç")}`}</div></div>`;
    }).join("")}`;
    click("[data-elci]", (b) => {
      const [faction, what] = b.dataset.elci.split("|");
      if (what !== "boz") run({ op: "elci", faction, what });
      else G().confirmWindow("Antlaşmayı boz", `${nameOf(faction)} ile yaptığın antlaşma biter; öteki ordular da sana daha az güvenir.`, "Boz", () => {
        G().closeWindow();
        run({ op: "elci", faction, what });
      }, G().closeWindow);
    });
  }

  function drawRegion(v, mine) {
    const area = document.getElementById("fetih-bolge");
    const land = at(chosen);
    const owner = v.owner[chosen];
    const works = built(v, chosen);
    const head = `<div class="bolge-ad">${Icon.crest(owner, toneOf(owner))}<div><b>${land.name}</b><small>${land.capital ? "Başkent · " : ""}${E.THEMES[land.theme].name} · ${nameOf(owner)}</small></div></div>`;
    const list = works.length ? `<p class="yapilar">${works.map((what) => `<span title="${BUILDINGS[what].note}">${Icon.svg(BUILDINGS[what].icon)}${BUILDINGS[what].name}</span>`).join("")}</p>` : "";
    if (v.battle) {
      area.innerHTML = `${head}<p>${shared && !mine ? "Arkadaşının savaşı sürüyor." : "Bu bölgede yarım kalan bir savaşın var."}</p>${mine || !shared ? `<div class="secim"><button id="f-cekil">Geri Çekil</button><button class="ana" id="f-don" ${shared?.who === 1 ? "disabled" : ""}>Savaşa Dön</button></div>` : ""}`;
      click("#f-don", () => {
        const saved = shared ? null : G().read("wesnoth2-kayit-2", null);
        if (saved?.conquest?.season === v.season && saved.conquest.region === v.battle.region) {
          hide();
          G().resumeGame(saved);
        } else enter(current);
      });
      click("#f-cekil", () => G().confirmWindow("Geri çekil", "Bu savaşı kaybetmiş sayılırsın; ayırdığın altın gider, gazilerin döner.", "Geri Çekil", () => {
        if (!shared) localStorage.removeItem("wesnoth2-kayit-2");
        G().closeWindow();
        run({ op: "cekil" });
      }, G().closeWindow));
      return;
    }
    const off = mine ? "" : "disabled";
    if (v.raid && mine) {
      const walls = works.includes("hisar");
      area.innerHTML = `${head}${list}<p class="eksi"><b>Baskın!</b> ${nameOf(v.raid.foe)} bu bölgeye yürüyor. ${walls ? "Hisarın var: 9" : "12"} tur dayanırsan bölge sende kalır.</p>${stakeRow(v)}<div class="secim"><button id="f-ver">Bölgeyi Bırak</button><button class="ana" id="f-savas">Savun</button></div>`;
      wireStake();
      click("#f-ver", () => run({ op: "ver" }));
      click("#f-savas", () => run({ op: "savun", stake: stake() }));
      return;
    }
    if (owner === v.faction) {
      const room = ROOMS + (land.capital ? 1 : 0) - works.length;
      const plans = Object.entries(BUILDINGS).filter(([key, plan]) => !works.includes(key) && (!plan.coast || coastal(chosen)));
      area.innerHTML = `${head}${list}<p>Her mevsim ${worth(v, chosen)} altın verir.${room > 0 ? ` ${room} yapı yeri boş.` : " Yapı yeri kalmadı."}</p>
        ${room > 0 ? plans.map(([key, plan]) => `<button class="yapi" data-yap="${key}" ${mine && v.gold >= plan.cost ? "" : "disabled"}>${Icon.svg(plan.icon)}<span><b>${plan.name}</b><small>${plan.note}</small></span><em>${plan.cost}</em></button>`).join("") : ""}`;
      click("[data-yap]", (b) => run({ op: "yap", region: chosen, what: b.dataset.yap }));
    } else if (friendly(v, owner)) area.innerHTML = `${head}${list}<p>Bu bölge dostunun.</p>`;
    else if (!reachable(v, chosen)) area.innerHTML = `${head}${list}<p class="aciklama">Buraya ulaşmak için önce komşusu olan bir bölgeyi almalısın${coastal(chosen) ? "; kıyıda olduğu için bir limanın varsa denizden de çıkabilirsin" : ""}.</p>`;
    else if (pactOf(v, owner)) area.innerHTML = `${head}${list}<p>${nameOf(owner)} ile antlaşman var, ${pactOf(v, owner).until - v.season} mevsim sürecek.</p><p class="aciklama">Saldırmak için önce Elçiler sayfasında antlaşmayı bozmalısın.</p>`;
    else {
      const friend = v.mate && v.kind === "dost" ? null : helper(v, chosen, owner);
      const walls = land.capital || works.includes("hisar");
      area.innerHTML = `${head}${list}<p>Savunması <b>${["", "çok zayıf", "zayıf", "orta", "güçlü", "çok güçlü", "çetin", "çetin", "aşılmaz"][v.power[chosen]]}</b>.${walls ? " Surlarla çevrili: kapıyı kırman ya da mancınık getirmen gerekir." : ""}${land.capital ? " Başkenti alırsan bu ordunun iki birliği sana katılır." : ""}${!byLand(v, chosen) ? " Denizden çıkarma yapacaksın." : ""}</p>
        ${friend ? `<p class="arti">${nameOf(friend)} yanında savaşacak.</p>` : ""}${v.mate ? `<p class="aciklama">${v.kind === "dost" ? `${v.mate.name} de ordusuyla yanında savaşacak.` : owner === v.mate.faction ? `${v.mate.name} bölgesini kendisi savunacak.` : `Savunan orduyu ${v.mate.name} yönetecek.`}</p>` : ""}
        ${stakeRow(v)}<button class="ana" id="f-savas" style="width:100%" ${off}>Saldır</button>`;
      wireStake();
      click("#f-savas", () => run({ op: "saldir", region: chosen, stake: stake() }));
    }
  }
  const stake = () => Number(document.getElementById("f-pay")?.value || 0);
  const stakeRow = (c) => `<label class="kaydirac"><span>Sefer altını</span><input type="range" id="f-pay" min="0" max="${Math.min(250, c.gold)}" step="5" value="${Math.min(100, c.gold)}"><b id="f-pay-yazi">${Math.min(100, c.gold)}</b></label><p class="aciklama">Savaşa ${HOME_GOLD} altın artı bu kadarıyla girersin. Harcamadığın geri döner.</p>`;
  function wireStake() {
    const bar = document.getElementById("f-pay");
    bar.addEventListener("input", () => { document.getElementById("f-pay-yazi").textContent = bar.value; });
  }
  async function enter(c) {
    const { region, kind, foe, power, stake: gold } = c.battle;
    const state = battle(c, region, kind, foe, power, gold);
    hide();
    if (shared) {
      shared.fight(state, c);
      return;
    }
    await G().enterGame(state);
    await G().begin();
  }

  /** Savaş ekranından gelir: sonuç, ganimet, sonra harita. Dönen false ise bu savaş artık bu fetihe ait değildir. */
  async function finish(state, won) {
    if (state.conquest.shared) return finishShared(state);
    const c = read();
    if (!c?.battle || c.battle.region !== state.conquest.region || c.season !== state.conquest.season) return false;
    current = c;
    const land = at(c.battle.region);
    const { kind } = c.battle;
    const gain = apply(c, state, won);
    save(c);
    await report(state, 0, won, kind, land, `${won ? `<span>Ganimet</span><b>${gain.loot} altın</b><b></b><span>Yetenek puanı</span><b>+${gain.points}</b><b></b>` : ""}<span>Geri dönen altın</span><b>${gain.back}</b><b></b><span>Gazilerin</span><b>${c.army.length}</b><b></b>`,
      gain.allies.length ? `<p>Sancağına katılanlar: <b>${gain.allies.map((type) => E.TYPES[type].name).join(", ")}</b>. Artık kalende toplayabilirsin.</p>` : "");
    G().closeWindow();
    G().leave();
    chosen = c.owner[state.conquest.region] === c.faction ? state.conquest.region : null;
    [message, tab, asked] = ["", "bolge", ""];
    show(c);
    return true;
  }
  const report = (state, side, won, kind, land, rows, more = "") => new Promise((resolve) => {
    const { openWindow, on, setEscape } = G();
    openWindow(`<h2>${won ? (kind === "savunma" ? `${land.name} savunuldu` : `${land.name} senin`) : kind === "savunma" ? `${land.name} düştü` : "Saldırı püskürtüldü"}</h2>
      <div class="sayilar"><span>Öldürdüğün</span><b>${E.statsOf(state, side).kills}</b><b></b><span>Kaybettiğin</span><b>${E.statsOf(state, side).losses}</b><b></b>${rows}</div>${more}
      <div class="eylemler"><button class="ana" id="f-tamam">Haritaya Dön</button></div>`);
    on("#f-tamam", resolve);
    setEscape(resolve);
  });
  /** İki kişilik savaş: sonucu oda sahibi işler, konuk yeni diyarı ondan alır. */
  async function finishShared(state) {
    if (!shared || !current) return false;
    const land = at(state.conquest.region);
    const attacker = !E.hostile(state, 0, state.winner);
    const mine = Math.max(0, state.sides.findIndex((side) => side.controller === "human"));
    if (shared.who === 0 && current.battle) {
      apply(current, state, attacker);
      shared.publish(current);
    }
    const heading = state.conquest.kind === "savunma" ? (attacker ? `${land.name} savunuldu` : `${land.name} düştü`) : attacker ? `${land.name} alındı` : `${land.name} dayandı`;
    await new Promise((resolve) => {
      const { openWindow, on, setEscape } = G();
      openWindow(`<h2>${heading}</h2><div class="sayilar"><span>Öldürdüğün</span><b>${E.statsOf(state, mine).kills}</b><b></b><span>Kaybettiğin</span><b>${E.statsOf(state, mine).losses}</b><b></b></div><div class="eylemler"><button class="ana" id="f-tamam">Haritaya Dön</button></div>`);
      on("#f-tamam", resolve);
      setEscape(resolve);
    });
    G().closeWindow();
    if (!shared) return true;
    G().leave();
    [message, tab, asked] = ["", "bolge", ""];
    show(current);
    return true;
  }

  function ending(c) {
    if (asked === "son") return;
    asked = "son";
    const { openWindow, on, setEscape, closeWindow } = G();
    const v = lens(c, who());
    const won = c.over === "zafer" && (!c.winner || c.winner === v.faction);
    window.Music.sting(won ? "zafer" : "yenilgi");
    openWindow(`<h2>${won ? "Diyar senin!" : c.winner ? "Diyar rakibinin" : "Sancağın düştü"}</h2><p>${won ? `${v.name}, ${c.season}. mevsimde ${owned(v).length} bölgeyi tek sancak altında topladı.` : c.winner ? `${v.mate.name}, ${c.season}. mevsimde diyarı ele geçirdi.` : `${c.season}. mevsimde son bölgeni de kaybettin.`}</p>
      <div class="eylemler"><button id="f-bak">Haritaya Bak</button>${shared ? "" : '<button class="ana" id="f-yeni">Yeni Sefer</button>'}</div>`);
    on("#f-bak", closeWindow);
    on("#f-yeni", () => {
      localStorage.removeItem(KEY);
      hide();
      closeWindow();
      newWindow();
    });
    setEscape(closeWindow);
  }

  Object.defineProperties(window.Conquest, Object.getOwnPropertyDescriptors({
    open, finish, hide,
    /** Odadan gelir: diyarı iki kişilik açar. */
    join(link, c) {
      shared = link;
      [message, tab, asked, chosen] = ["", "bolge", "", null];
      G().closeWindow();
      document.getElementById("anamenu").hidden = false;
      show(mend(c));
    },
    /** Konukta: oda sahibinin yolladığı yeni diyar. Savaş sürüyorsa bitince gösterilir. */
    receive(c, link) {
      const fresh = mend(c);
      if (!fresh) return;
      if (!shared) {
        this.join(link, fresh);
        return;
      }
      const before = current && lens(current, shared.who).log[0];
      current = fresh;
      if (G().playing) return;
      message = fresh.log[0] !== before ? fresh.log[0] : "";
      asked = "";
      show(fresh);
    },
    /** Oda sahibinde: konuğun işi. */
    hear(op) { if (shared?.who === 0 && current && op && typeof op === "object") obey(1, op); },
    end() { shared = null; },
    get shared() { return shared; }, get realm() { return current; },
  }));
})();
