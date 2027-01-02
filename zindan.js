// Zindan Seferi: kahramanın ve beş askerinle sekiz kat aşağı. Her katta yol seçilir, ölen geri gelmez, dipte bir dev bekler.
// Sefer düz veridir ve kendi yerinde saklanır; savaşlar olağan savaş ekranında oynanır, sonucu buraya döner.
(function () {
  "use strict";

  const E = window.Engine;
  const KEY = "wesnoth2-zindan";
  const BEST_KEY = "wesnoth2-zindan-rekor";
  const FLOORS = 8;
  const PURSE = 90;
  const CREW = 5;
  const MOST = 8;
  const dice = (seed) => {
    let s = (Math.abs(seed | 0) % 2147483646) + 1;
    return () => {
      s = (s * 16807) % 2147483647;
      return s / 2147483647;
    };
  };
  const pick = (list, roll) => list[Math.floor(roll() * list.length)];

  const ROOMS = {
    savas: { name: "Karşılaşma", icon: "kilic", note: "Yolu bir çete kesmiş. Reisi düşünce kalanlar dağılır." },
    cetin: { name: "Çetin Karşılaşma", icon: "kurukafa", note: "Kalabalık ve kıdemli bir çete. Ganimeti de ona göre: bir eşya ve bir büyü yaprağı." },
    hazine: { name: "Hazine Odası", icon: "sandik", note: "Kapısı kırık bir oda. İçeride bir sandık duruyor." },
    tuzak: { name: "Karanlık Geçit", icon: "goz", note: "Işık yok, ses yok. Buradan geçmenin bir bedeli olabilir." },
    tuccar: { name: "Tüccar", icon: "altin", note: "Buraya kadar inmiş bir tüccar. Eşya, ilaç ve yoldaş satar." },
    pinar: { name: "Yeraltı Pınarı", icon: "kalp", note: "Suyu ışıldayan bir pınar. Yaralar burada kapanır." },
    esir: { name: "Esir Hücresi", icon: "kilit", note: "Parmaklıkların ardında birileri var." },
    sunak: { name: "Eski Sunak", icon: "kitap", note: "Taşa kazınmış büyüler hâlâ okunuyor." },
    dip: { name: "Dip", icon: "canavar", note: "" },
  };
  const BOSS = { ejder: ["Kadim Ejderha", 115, "lav"], golem: ["Lav Golemi", 115, "lav"], sahmeran: ["Şahmeran Basilisk", 76, "magara"], kemik: ["Kemik Ejderha", 108, "kis"] };
  const GANGS = { orc: "Ork çetesi", undead: "Uyanmış ölüler", dwarf: "Yolunu yitirmiş cüceler", human: "Haydutlar", naga: "Yeraltı nagaları", drake: "Kovulmuş ejderler", frost: "Buz kaçakları", desert: "Mezar soyguncuları", elf: "Sürgün elfler", japan: "Efendisiz samuraylar" };
  /** Tuzak odaları: [başlık, anlatı, seçenekler]. Etki: can (herkesin canından yüzde), kahraman, altin, puan, buyu, savas. */
  const TRAPS = [
    ["Çöken tavan", "Tavan çatırdıyor. Geçidin öteki ucu uzak değil.", [["Koşarak geçin", "Herkes canının beşte birini yitirir", { can: 20 }], ["Direklerle destekle", "20 altınlık kereste gider", { altin: -20 }]]],
    ["Zehirli sis", "Yerde yeşil bir sis yatıyor, meşaleler sönüyor.", [["Nefesinizi tutup geçin", "Üç asker canının yarısını yitirir", { ucAsker: 50 }], ["Kahraman önden gitsin", "Kahraman canının üçte birini yitirir", { kahraman: 34 }]]],
    ["İp köprü", "Uçurumun üstünde çürük bir köprü. Karşı yanda bir şey parlıyor.", [["Hızla geçin", "Şansın yarı yarıya: 40 altın ya da herkesin canının üçte biri", { zar: [{ altin: 40 }, { can: 34 }] }], ["Dolanın", "Yol uzar, herkes canının onda birini yitirir", { can: 10 }]]],
    ["Uyuyan nöbetçiler", "Bir çete ateş başında sızmış. Keseleri yanlarında.", [["Keseleri al", "Şansın yarı yarıya: 45 altın ya da hepsi uyanır", { zar: [{ altin: 45 }, { savas: true }] }], ["Ses çıkarmadan geç", "Bir şey olmaz", {}]]],
    ["Kan mührü", "Kapıdaki mühür kan istiyor. Altındaki yazı büyü vaat ediyor.", [["Kahraman elini bassın", "Kahraman canının yarısını yitirir, kitabına bir büyü yazılır", { kahraman: 50, buyu: true }], ["Kapıyı kırın", "Herkes canının onda birini yitirir", { can: 10 }]]],
  ];
  /** Dilsiz kapı: doğru yanıt bir yetenek puanı getirir. İlk seçenek doğrudur, ekranda karıştırılır. */
  const RIDDLES = [
    ["Ne kadar çok alırsan o kadar büyür.", ["Çukur", "Dağ", "Nehir"]], ["Ben yürürsem yürür, ışık sönerse ölür.", ["Gölge", "Yankı", "Rüzgâr"]], ["Ağırlığı yoktur ama bütün zindanı doldurur.", ["Karanlık", "Su", "Taş"]],
    ["Sesini geri verir, kendini hiç göstermez.", ["Yankı", "Baykuş", "Hayalet"]], ["Beslersen büyür, su verirsen ölür.", ["Ateş", "Mantar", "Kurt"]], ["Dişi var ısırmaz, kapıya girer çıkmazsa açılmaz.", ["Anahtar", "Tarak", "Testere"]],
  ];

  // ---------------------------------------------------------------- zindanın kurulması

  function dig(seed) {
    const roll = dice(seed + 5);
    const counts = Array.from({ length: FLOORS }, (_, i) => (i === FLOORS - 1 ? 1 : i === 0 ? 3 : 2 + Math.floor(roll() * 2.6)));
    // Katların dağılımı: ilk kat savaş; tüccar ve pınar aşağıda en az birer kez çıkar.
    const floors = counts.map((n, i) => Array.from({ length: n }, (_, k) => {
      if (i === FLOORS - 1) return { kind: "dip" };
      if (i === 0) return { kind: "savas" };
      const r = roll();
      const kind = r < 0.36 ? "savas" : r < 0.5 ? (i > 1 ? "cetin" : "savas") : r < 0.61 ? "hazine" : r < 0.73 ? "tuzak" : r < 0.81 ? "tuccar" : r < 0.88 ? "pinar" : r < 0.95 ? "esir" : "sunak";
      return { kind, k };
    }));
    // Her kat bir savaş içerir; 4. ve 7. katlarda soluklanacak bir oda olur.
    for (let i = 1; i < FLOORS - 1; i++) if (!floors[i].some((room) => ["savas", "cetin"].includes(room.kind))) floors[i][Math.floor(roll() * floors[i].length)].kind = "savas";
    for (const [i, kinds] of [[3, ["tuccar", "esir"]], [6, ["pinar", "tuccar"]]]) {
      if (floors[i].some((room) => kinds.includes(room.kind))) continue;
      const free = floors[i].filter((room) => !["savas", "cetin"].includes(room.kind));
      if (free.length) free[0].kind = kinds[0];
      else floors[i].push({ kind: kinds[0] });
    }
    floors.forEach((floor, i) => floor.forEach((room, k) => {
      Object.assign(room, { x: (k + 1) / (floor.length + 1) + (roll() - 0.5) * 0.09, y: (roll() - 0.5) * 0.25, seed: 1 + Math.floor(roll() * 1e6), to: [] });
      if (i === FLOORS - 1) room.x = 0.5;
    }));
    // Tüneller birbirini kesmez: her oda, sıradaki katta kendine en yakın yere ve komşusuna iner.
    for (let i = 0; i < FLOORS - 1; i++) {
      const [upper, lower] = [floors[i], floors[i + 1]];
      upper.forEach((room, k) => {
        const from = Math.floor(k * lower.length / upper.length);
        const to = Math.max(from, Math.ceil((k + 1) * lower.length / upper.length) - 1);
        for (let n = from; n <= to; n++) room.to.push(n);
        if (room.to.length === 1 && lower.length > 1 && roll() < 0.45) {
          const extra = from + (from + 1 < lower.length && (k === upper.length - 1 ? from + 1 < lower.length : true) ? 1 : -1);
          const crosses = extra > from ? upper[k + 1] !== undefined && Math.floor((k + 1) * lower.length / upper.length) < extra : k > 0;
          if (lower[extra] && !crosses) room.to.push(extra);
        }
      });
    }
    return floors;
  }

  function create({ faction, difficulty, crew, seed, armies = null }) {
    const def = E.FACTIONS[faction];
    return {
      v: 1, seed, faction, difficulty, armies, name: def.leaderName, floors: dig(seed), depth: -1, at: null, gold: 30, kills: 0, boss: Object.keys(BOSS)[seed % Object.keys(BOSS).length],
      hero: window.Hero.fresh(1), leader: { type: def.leader, xp: 0 }, band: crew.map((type) => ({ type })), fallen: [], room: null, battle: false, over: null,
      log: [`${def.name} zindanın kapısını araladı.`],
    };
  }
  const open_ = (c) => (c.at === null ? c.floors[0].map((_, i) => i) : c.floors[c.depth].find((_, i) => i === c.at).to);
  const roomNow = (c) => c.floors[c.depth]?.[c.at];
  const say = (c, text) => { c.log = [`${c.depth + 1}. kat: ${text}`, ...c.log].slice(0, 12); };

  /** Birimin zindan kaydı: savaştan savaşa taşınanlar. */
  const record = (unit) => ({ type: unit.type, name: unit.name, xp: unit.xp, amla: unit.amla, traits: unit.traits, relic: unit.relic, hp: unit.hp, maxHp: unit.maxHp });
  const full = (unit) => unit.maxHp || E.TYPES[unit.type].hp;
  function mendAll(c, share) {
    for (const unit of [c.leader, ...c.band]) if (unit.hp !== undefined) unit.hp = Math.min(full(unit), Math.round(unit.hp + full(unit) * share));
  }
  const bleed = (unit, percent) => { unit.hp = Math.max(1, Math.round((unit.hp ?? full(unit)) - full(unit) * percent / 100)); };

  /** Odadaki çete: kat derinleştikçe kalabalıklaşır ve kıdemlenir. */
  function gang(c, room, depth) {
    const roll = dice(room.seed + 17);
    const faction = pick(Object.keys(GANGS).filter((f) => f !== c.faction), roll);
    const pool = Object.keys(E.FACTIONS[faction].recruits).filter((type) => E.MOVETYPE[E.TYPES[type].move].move.flat[0] < 3 && E.TYPES[type].level > 0);
    const veteran = (type) => pick(E.TYPES[type].adv.length ? E.TYPES[type].adv : [type], roll);
    const hard = { kolay: 0.76, normal: 1, zor: 1.22 }[c.difficulty];
    let purse = (34 + depth * 13) * hard * (room.kind === "cetin" ? 1.4 : 1);
    const list = [];
    while (purse > 6 && list.length < 10) {
      let type = pick(pool, roll);
      if (roll() < (depth - 1) * 0.12) type = veteran(type);
      if (depth > 4 && roll() < 0.18) type = veteran(type);
      purse -= E.TYPES[type].cost * (E.TYPES[type].level > 1 ? 1.15 : 1);
      list.push(type);
    }
    // Derinlerde çetenin önünde zincirli bir canavar yürür.
    if (depth > 1 && list.length > 2 && roll() < (room.kind === "cetin" ? 0.6 : 0.3)) list.splice(0, 2, depth > 4 && roll() < 0.4 ? "ogrechief" : pick(["ogre", "spider"], roll));
    const chief = depth < 2 ? pick(pool, roll) : depth < 5 ? veteran(pick(pool, roll)) : veteran(veteran(pick(pool, roll)));
    return { faction, chief, list };
  }

  /** Odanın savaşı. */
  function battle(c) {
    const room = roomNow(c);
    const roll = dice(room.seed + 91);
    const last = room.kind === "dip";
    const [bossName, bossLife, bossTheme] = BOSS[c.boss];
    const foe = last ? null : gang(c, room, c.depth);
    const hard = { kolay: 0.8, normal: 1, zor: 1.25 }[c.difficulty];
    const state = E.newGame({
      map: { id: "zindan", name: last ? "Zindanın Dibi" : `Zindan, ${c.depth + 1}. kat`, theme: last ? bossTheme : "magara", w: last ? 23 : 19 + Math.min(4, c.depth), h: last ? 17 : 15, seed: room.seed, water: 0.12 + roll() * 0.25, forest: 0.2 + roll() * 0.2, rock: 0.35 + roll() * 0.25 },
      seed: room.seed * 31 + 7, difficulty: c.difficulty, shroud: !last, fog: !last, weather: false, goal: { type: "leader" }, ...(c.armies ? { armies: c.armies } : {}),
      sides: [
        { faction: c.faction, controller: "human", gold: 0, recruits: [], income: 0, leader: c.leader.type, leaderName: c.name, ...window.Hero.outfit(c.hero), host: c.band.map((unit) => ({ ...unit })) },
        last
          ? { faction: { ejder: "drake", golem: "dwarf", sahmeran: "naga", kemik: "undead" }[c.boss], controller: "ai", gold: 0, recruits: [], income: -40, name: bossName, leader: window.Field.BOSSES[c.boss].type, leaderName: bossName, color: { ejder: "#8c2a1c", golem: "#c9581c", sahmeran: "#6f8a2c", kemik: "#5f8f86" }[c.boss], rampage: true, passive: true, boss: c.boss, life: Math.round(bossLife * hard) }
          : { faction: foe.faction, controller: "ai", gold: 0, recruits: [], income: -40, name: GANGS[foe.faction], leader: foe.chief, passive: true, host: foe.list },
      ],
    });
    const leader = E.leaderOf(state, 0);
    Object.assign(leader, { xp: c.leader.xp || 0, amla: c.leader.amla || 0, relic: c.leader.relic || null });
    E.refreshStats(leader);
    Object.assign(leader, { hp: Math.min(leader.maxHp, c.leader.hp ?? leader.maxHp), moves: leader.mp });
    state.dungeon = { seed: c.seed, depth: c.depth, at: c.at };
    state.aim = last ? `${bossName} zindanın dibinde uyuyor. Devir.` : `${GANGS[foe.faction]} reisini devir`;
    return state;
  }

  /** Savaşın sonucunu sefere işler. Dönen: kazanılanlar. */
  function apply(c, state, won) {
    const room = roomNow(c);
    const alive = state.units.filter((u) => u.side === 0 && !u.leader);
    c.kills += E.statsOf(state, 0).kills;
    const names = new Set(alive.map((u) => u.name));
    c.fallen.push(...c.band.filter((unit) => unit.name && !names.has(unit.name)).map((unit) => `${unit.name}, ${E.TYPES[unit.type].name}`));
    c.battle = false;
    window.Hero.keepSpells(c.hero, state.sides[0]);
    if (!won) {
      c.over = "yenilgi";
      say(c, `${c.name} düştü. Sefer bitti.`);
      return { gold: 0 };
    }
    c.leader = record(E.leaderOf(state, 0));
    c.band = alive.map(record);
    if (room.kind === "dip") {
      c.over = "zafer";
      say(c, `${BOSS[c.boss][0]} devrildi!`);
      return { gold: 0 };
    }
    const gold = 14 + c.depth * 4 + (room.kind === "cetin" ? 14 : 0);
    c.gold += gold;
    c.hero.points += 1;
    mendAll(c, 0.4);
    say(c, "Yol açıldı.");
    return { gold, elite: room.kind === "cetin" };
  }

  /** Tuzak seçeneğinin etkisi. Dönen: olanları anlatan yazı ya da savaş çıkarsa null. */
  function suffer(c, effect, roll) {
    if (effect.zar) return suffer(c, effect.zar[roll() < 0.5 ? 0 : 1], roll);
    if (effect.savas) return null;
    const told = [];
    if (effect.can) {
      for (const unit of [c.leader, ...c.band]) bleed(unit, effect.can);
      told.push(`Herkes canının %${effect.can} kadarını yitirdi.`);
    }
    if (effect.ucAsker) {
      const hurt = c.band.slice().sort(() => roll() - 0.5).slice(0, 3);
      for (const unit of hurt) bleed(unit, effect.ucAsker);
      told.push(`${hurt.map((unit) => unit.name || E.TYPES[unit.type].name).join(", ")} yaralandı.`);
    }
    if (effect.kahraman) {
      bleed(c.leader, effect.kahraman);
      told.push(`${c.name} yaralandı.`);
    }
    if (effect.altin) {
      c.gold = Math.max(0, c.gold + effect.altin);
      told.push(effect.altin > 0 ? `${effect.altin} altın buldun.` : `${-effect.altin} altın harcadın.`);
    }
    if (effect.buyu) {
      const id = window.Hero.study(c.hero, null, roll);
      told.push(id ? `Kitabına ${E.SPELLS[id].name} yazıldı.` : "Bütün büyüleri zaten biliyorsun.");
    }
    return told.join(" ") || "Kimse fark etmedi, yolunuza devam ettiniz.";
  }

  const offers = (c, room, count, roll = dice(room.seed + 3)) => {
    const pool = [...new Set([...Object.keys(E.FACTIONS[c.faction].recruits), ...Object.values(E.FACTIONS).flatMap((f) => Object.keys(f.recruits))])].filter((type) => E.TYPES[type].level === 1 && E.MOVETYPE[E.TYPES[type].move].move.flat[0] < 3);
    const list = [];
    while (list.length < count) {
      let type = pick(pool, roll);
      if (c.depth >= 4) type = pick(E.TYPES[type].adv, roll) || type;
      if (!list.includes(type)) list.push(type);
    }
    return list;
  };

  window.Dungeon = { FLOORS, PURSE, CREW, MOST, ROOMS, TRAPS, RIDDLES, create, dig, battle, apply, suffer, offers, open_, roomNow, mendAll, gang };
  if (typeof document === "undefined") return;

  // ---------------------------------------------------------------- ekran

  const Icon = window.Icon;
  const G = () => window.Game;
  const read = () => {
    const c = G().read(KEY, null);
    if (!c || c.v !== 1) return null;
    for (const [key, def] of Object.entries(c.armies || {})) E.enlist(key, def);
    if (!E.FACTIONS[c.faction]) return null;
    c.hero = window.Hero.mend(c.hero);
    return c;
  };
  const save = (c) => G().write(KEY, c);
  const toneOf = (c) => E.FACTIONS[c.faction].color;
  let box = null;
  let chosen = null;
  function page() {
    if (!box) {
      box = document.createElement("div");
      box.id = "zindan";
      box.hidden = true;
      document.getElementById("perde").before(box);
    }
    return box;
  }
  const hide = () => { page().hidden = true; };
  const click = (selector, handler) => page().querySelectorAll(selector).forEach((b) => b.addEventListener("click", () => {
    window.Sound.play("click");
    handler(b);
  }));

  function open() {
    const c = read();
    if (c) show(c);
    else newWindow();
  }

  const setup = { faction: "human", difficulty: "normal", crew: [] };
  function newWindow() {
    const { openWindow, on, closeWindow, setEscape } = G();
    const own = window.MyArmy.mine();
    const factions = Object.keys(E.FACTIONS).concat(own ? [own.key] : []);
    if (!E.FACTIONS[setup.faction]) setup.faction = "human";
    const def = E.FACTIONS[setup.faction];
    const book = Object.keys(def.recruits).filter((type) => E.TYPES[type].level > 0);
    setup.crew = setup.crew.filter((type) => book.includes(type));
    const spent = setup.crew.reduce((sum, type) => sum + E.TYPES[type].cost, 0);
    const left = PURSE - spent;
    const best = G().read(BEST_KEY, null);
    const face = (type, attributes) => `<button class="askersec" ${attributes}><img src="${window.View.portrait(type, def.color)}" alt="">${E.TYPES[type].name}<br><small>${E.TYPES[type].cost} altın</small></button>`;
    openWindow(`<h2>Zindan Seferi</h2><p>Kahramanın ve beş askerinle sekiz kat aşağı. Her katta yolunu seçersin; ölen geri gelmez, en dipte bir dev bekler.${best ? ` En iyi seferin: <b>${best.won ? `dibe ${best.won} kez indin` : `${best.depth}. kat`}</b>.` : ""}</p>
      <fieldset><legend>Ordun</legend><div class="ordu-secim">${factions.map((f) => `<button data-sec="faction|${f}" class="${setup.faction === f ? "secili" : ""}">${Icon.crest(E.FACTIONS[f].crest || f, E.FACTIONS[f].color)}${E.FACTIONS[f].people}</button>`).join("")}</div></fieldset>
      <fieldset><legend>Askerlerin (${setup.crew.length}/${CREW}, kalan ${left} altın)</legend>
        <div class="askerler secilenler">${setup.crew.map((type, i) => face(type, `data-birak="${i}" title="Çıkar"`)).join("") || '<p class="bos">Aşağıdan beş asker seç.</p>'}</div>
        <div class="askerler havuz">${book.map((type) => face(type, `data-al="${type}" ${setup.crew.length < CREW && E.TYPES[type].cost <= left ? "" : "disabled"}`)).join("")}</div></fieldset>
      <fieldset><legend>Zorluk</legend><div class="secim">${[["kolay", "Kolay"], ["normal", "Normal"], ["zor", "Zor"]].map(([v, label]) => `<button data-sec="difficulty|${v}" class="${setup.difficulty === v ? "secili" : ""}">${label}</button>`).join("")}</div></fieldset>
      <div class="eylemler"><button id="z-geri">Geri</button><button id="z-rast">Rastgele Seç</button><button class="ana" id="z-basla" ${setup.crew.length === CREW ? "" : "disabled"}>Aşağı İn</button></div>`, true);
    on("[data-sec]", (b) => {
      const [key, value] = b.dataset.sec.split("|");
      if (key === "faction" && value !== setup.faction) setup.crew = [];
      setup[key] = value;
      newWindow();
    });
    on("[data-al]", (b) => {
      setup.crew.push(b.dataset.al);
      newWindow();
    });
    on("[data-birak]", (b) => {
      setup.crew.splice(Number(b.dataset.birak), 1);
      newWindow();
    });
    on("#z-rast", () => {
      do setup.crew = Array.from({ length: CREW }, () => pick(book, Math.random)); while (setup.crew.reduce((sum, type) => sum + E.TYPES[type].cost, 0) > PURSE);
      newWindow();
    });
    on("#z-geri", closeWindow);
    on("#z-basla", () => {
      const c = create({ faction: setup.faction, difficulty: setup.difficulty, crew: setup.crew, seed: 1 + Math.floor(Math.random() * 1e6), armies: own?.key === setup.faction ? { [own.key]: own.def } : null });
      save(c);
      closeWindow();
      show(c);
    });
    setEscape(closeWindow);
  }

  const [W, H] = [1160, 1000];
  const spot = (c, i, k) => [130 + c.floors[i][k].x * (W - 260), 78 + (i + c.floors[i][k].y * 0.6) * ((H - 170) / (FLOORS - 1))];
  /** Zindanın kesiti: kaya katmanları, oyulmuş odalar ve aralarındaki tüneller. */
  function paint(canvas, c) {
    const g = canvas.getContext("2d");
    const roll = dice(c.seed);
    const wash = g.createLinearGradient(0, 0, 0, H);
    wash.addColorStop(0, "#39424f");
    wash.addColorStop(0.45, "#2b2f3d");
    wash.addColorStop(0.8, "#2a2029");
    wash.addColorStop(1, "#3c1a16");
    g.fillStyle = wash;
    g.fillRect(0, 0, W, H);
    // Kaya katmanları
    for (let n = 0; n < 26; n++) {
      const y = roll() * H;
      const height = 8 + roll() * 34;
      const [a, b] = [roll() * 6, 0.003 + roll() * 0.005];
      g.beginPath();
      for (let x = 0; x <= W; x += 20) g.lineTo(x, y + Math.sin(x * b + a) * 22 + Math.sin(x * 0.02 + a * 3) * 5);
      for (let x = W; x >= 0; x -= 20) g.lineTo(x, y + height + Math.sin(x * b + a + 0.4) * 22 + Math.sin(x * 0.023 + a) * 6);
      g.fillStyle = roll() < 0.5 ? "rgba(0,0,0,.16)" : "rgba(196,206,224,.05)";
      g.fill();
    }
    for (let n = 0; n < 900; n++) {
      g.fillStyle = roll() < 0.6 ? "rgba(0,0,0,.2)" : "rgba(210,220,235,.09)";
      g.beginPath();
      g.ellipse(roll() * W, roll() * H, 1 + roll() * 6, 1 + roll() * 3, roll() * 3, 0, 7);
      g.fill();
    }
    const tunnels = [];
    c.floors.forEach((floor, i) => floor.forEach((room, k) => {
      for (const n of room.to) tunnels.push([spot(c, i, k), spot(c, i + 1, n), dice(room.seed + n), c.depth === i && c.at === k, c.trail?.[i] === k && c.trail?.[i + 1] === n]);
    }));
    const [entryX, entryY] = [W / 2, -30];
    c.floors[0].forEach((_, k) => tunnels.push([[entryX, entryY], spot(c, 0, k), dice(k + 3), c.at === null, c.trail?.[0] === k]));
    const trace = ([[x1, y1], [x2, y2], bend]) => {
      const shift = (bend() - 0.5) * 60;
      g.beginPath();
      g.moveTo(x1, y1);
      g.bezierCurveTo(x1 + shift, y1 + (y2 - y1) * 0.45, x2 + shift, y1 + (y2 - y1) * 0.55, x2, y2);
    };
    const copy = tunnels.map((t) => [...t]);
    const seeds = c.floors.flatMap((floor, i) => floor.flatMap((room) => room.to.map((n) => room.seed + n))).concat(c.floors[0].map((_, k) => k + 3));
    const again = () => copy.forEach((t, i) => { t[2] = dice(seeds[i]); });
    const stroke = (width, tone, only) => {
      again();
      g.lineCap = "round";
      for (const tunnel of copy) {
        if (only && !only(tunnel)) continue;
        trace(tunnel);
        g.lineWidth = width;
        g.strokeStyle = tone;
        g.stroke();
      }
    };
    const caves = (grow, tone) => {
      c.floors.forEach((floor, i) => floor.forEach((room, k) => {
        const [x, y] = spot(c, i, k);
        const r = (room.kind === "dip" ? 78 : 42) + grow;
        const bump = dice(room.seed);
        g.beginPath();
        for (let a = 0; a < 18; a++) {
          const s = r * (0.94 + bump() * 0.14);
          g.lineTo(x + Math.cos(a / 18 * 6.283) * s * 1.22, y + Math.sin(a / 18 * 6.283) * s);
        }
        g.closePath();
        g.fillStyle = tone;
        g.fill();
      }));
    };
    stroke(30, "rgba(0,0,0,.45)");
    caves(9, "rgba(0,0,0,.45)");
    stroke(22, "#6d6a70");
    caves(4, "#6d6a70");
    stroke(17, "#0c0f19");
    caves(0, "#0c0f19");
    // Yürüdüğün yol ve önündeki yollar
    g.setLineDash([2, 13]);
    stroke(5, "#e0b85c", (t) => t[4]);
    stroke(5, "rgba(147,197,253,.95)", (t) => t[3]);
    g.setLineDash([]);
    const [bx, by] = spot(c, FLOORS - 1, 0);
    const glow = g.createRadialGradient(bx, by + 20, 6, bx, by + 20, 96);
    glow.addColorStop(0, "rgba(255,120,50,.6)");
    glow.addColorStop(1, "rgba(255,80,20,0)");
    g.fillStyle = glow;
    g.fillRect(bx - 120, by - 100, 240, 220);
  }

  function show(c) {
    const root = page();
    root.hidden = false;
    document.getElementById("anamenu").hidden = false;
    const ways = c.over || c.room || c.battle ? [] : open_(c);
    const target = Math.min(FLOORS - 1, c.at === null ? 0 : c.room || c.battle ? c.depth : c.depth + 1);
    if (!ways.includes(chosen)) chosen = null;
    const bar = (unit) => {
      const [hp, max] = [unit.hp ?? full(unit), full(unit)];
      return `<div class="cubuk" style="--r:${hp > max * 0.5 ? "#5fae4a" : hp > max * 0.25 ? "#d9a53a" : "#cf4a36"}"><div style="width:${Math.round(100 * hp / max)}%"></div><span>${hp}/${max}</span></div>`;
    };
    const row = (unit) => `<div class="asker-satir"><img src="${window.View.portrait(unit.type, toneOf(c))}" alt=""><div><b>${unit.name || E.TYPES[unit.type].name}</b> <small>${unit.name ? `${E.TYPES[unit.type].name}, ` : ""}${E.TYPES[unit.type].level}. seviye</small>${bar(unit)}</div></div>`;
    root.innerHTML = `<div class="zindan-harita"><div class="zindan-tablo"><canvas width="${W}" height="${H}"></canvas>
      ${c.floors.map((floor, i) => floor.map((room, k) => {
        const [x, y] = spot(c, i, k);
        const here = c.depth === i && c.at === k;
        const open__ = ways.includes(k) && i === target;
        const been = c.trail?.[i] === k;
        return `<button class="zindan-dugum ${room.kind} ${open__ ? "acik" : ""} ${here ? "burada" : ""} ${been && !here ? "gecti" : ""} ${open__ && chosen === k ? "secili" : ""}" style="left:${(x / W * 100).toFixed(2)}%;top:${(y / H * 100).toFixed(2)}%" ${open__ ? `data-oda="${k}"` : "disabled"} title="${ROOMS[room.kind].name}">${here ? Icon.crest(E.FACTIONS[c.faction].crest || c.faction, toneOf(c)) : Icon.svg(ROOMS[room.kind].icon)}</button>`;
      }).join("")).join("")}</div></div>
      <aside class="levha zindan-yan">
        <div class="fetih-bas">${Icon.crest(E.FACTIONS[c.faction].crest || c.faction, toneOf(c))}<div><h3>Zindan Seferi</h3><small>${c.at === null ? "Girişte" : `${c.depth + 1}. kat / ${FLOORS}`}</small></div></div>
        <div class="fetih-sayi"><span><b>${c.gold}</b>altın</span><span><b>${c.band.length}</b>asker</span><span><b>${c.kills}</b>av</span></div>
        <div id="zindan-oda"></div>
        <h3 class="ara">Kahramanın</h3><button id="z-kahraman" class="fetih-kahraman"><img src="${window.View.portrait(c.leader.type, toneOf(c))}" alt=""><span><b>${c.name}</b><small>${E.TYPES[c.leader.type].name}</small>${c.hero.points ? `<em>${c.hero.points} yetenek puanı</em>` : ""}</span></button>${bar(c.leader)}
        <h3 class="ara">Askerlerin</h3>${c.band.map(row).join("") || '<p class="aciklama">Kimse kalmadı. Yalnızsın.</p>'}
        ${c.fallen.length ? `<h3 class="ara">Düşenler</h3><p class="aciklama">${c.fallen.join(" · ")}</p>` : ""}
        <h3 class="ara">Günlük</h3><div class="fetih-haber">${c.log.map((line) => `<p>${line}</p>`).join("")}</div>
        <div class="fetih-alt"><button id="z-birak">Seferi Bitir</button><button id="z-menu">Ana Menü</button></div>
      </aside>`;
    paint(root.querySelector("canvas"), c);
    drawRoom(c);
    click("[data-oda]", (b) => {
      chosen = Number(b.dataset.oda);
      show(c);
    });
    click("#z-kahraman", () => window.Hero.open(c.hero, { type: c.leader.type, name: c.name, tone: toneOf(c) }, () => save(c), () => {
      G().closeWindow();
      show(c);
    }));
    click("#z-birak", () => G().confirmWindow("Seferi bitir", "Bu sefer askerlerin ve bulduklarınla birlikte silinir.", "Bitir", () => {
      record_(c);
      localStorage.removeItem(KEY);
      hide();
      G().closeWindow();
      G().mainMenu();
    }, G().closeWindow));
    click("#z-menu", () => {
      hide();
      G().mainMenu();
    });
    if (c.over) ending(c);
  }

  function drawRoom(c) {
    const area = document.getElementById("zindan-oda");
    if (c.battle) {
      area.innerHTML = "<p>Yarım kalan bir savaşın var.</p><button class=\"ana\" id=\"z-don\" style=\"width:100%\">Savaşa Dön</button>";
      click("#z-don", () => {
        const saved = G().read("wesnoth2-kayit-2", null);
        hide();
        if (saved?.dungeon?.seed === c.seed && saved.dungeon.depth === c.depth) G().resumeGame(saved);
        else fight(c);
      });
      return;
    }
    if (c.room) {
      visit(c);
      return;
    }
    if (chosen === null) {
      area.innerHTML = `<p>${c.at === null ? "Üç ağız aşağı iniyor." : "Yolun önünde."} Işıklı odalardan birini seç.</p><p class="aciklama">Kazandığın her savaştan sonra herkes canının beşte ikisini toplar.</p>`;
      return;
    }
    const depth = c.at === null ? 0 : c.depth + 1;
    const room = c.floors[depth][chosen];
    const { name, note, icon } = ROOMS[room.kind];
    area.innerHTML = `<div class="bolge-ad">${Icon.svg(icon)}<div><b>${name}</b><small>${depth + 1}. kat</small></div></div><p>${room.kind === "dip" ? `${BOSS[c.boss][0]} burada uyuyor. Uyandıran geri dönemez.` : note}</p><button class="ana" id="z-gir" style="width:100%">${["savas", "cetin", "dip"].includes(room.kind) ? "Savaş" : "Gir"}</button>`;
    click("#z-gir", () => step(c, chosen));
  }

  /** Seçilen odaya iner. */
  function step(c, k) {
    c.depth = c.at === null ? 0 : c.depth + 1;
    c.at = k;
    c.trail = [...(c.trail || []), k];
    chosen = null;
    const room = roomNow(c);
    if (["savas", "cetin", "dip"].includes(room.kind)) {
      fight(c);
      return;
    }
    c.room = room.kind;
    save(c);
    show(c);
  }
  async function fight(c) {
    c.room = null;
    c.battle = true;
    save(c);
    hide();
    await G().enterGame(battle(c));
    await G().begin();
  }
  function leaveRoom(c, text = "") {
    if (text) say(c, text);
    c.room = null;
    save(c);
    show(c);
  }

  /** Savaşsız odalar yan panelde çözülür. */
  function visit(c) {
    const area = document.getElementById("zindan-oda");
    const room = roomNow(c);
    const roll = dice(room.seed + 55);
    const head = `<div class="bolge-ad">${Icon.svg(ROOMS[c.room].icon)}<div><b>${ROOMS[c.room].name}</b><small>${c.depth + 1}. kat</small></div></div>`;
    const options = (list) => list.map(([label, note, off], i) => `<button class="zindan-secenek" data-is="${i}" ${off ? "disabled" : ""}><b>${label}</b><small>${note}</small></button>`).join("");
    const face = (type, price) => `<img src="${window.View.portrait(type, toneOf(c))}" alt="">${E.TYPES[type].name}<br><small>${price}</small>`;
    if (c.room === "hazine") {
      const gold = 12 + c.depth * 4 + Math.floor(roll() * 10);
      area.innerHTML = `${head}<p>Sandıkta ${gold} altın ve kullanılabilir üç parça var. Yalnız birini taşıyabilirsin.</p><button class="ana" id="z-ac" style="width:100%">Sandığı Aç</button>`;
      click("#z-ac", async () => {
        const id = await window.Hero.reward(c.hero, { luck: Math.min(1, 0.2 + c.depth * 0.12), title: "Hazine", text: "Birini seç, gerisi burada kalacak." });
        c.gold += gold + (id ? window.Hero.take(c.hero, id) : 0);
        leaveRoom(c, `${gold} altın bulundu.`);
      });
    } else if (c.room === "pinar") {
      area.innerHTML = `${head}${options([["Sudan için", "Herkesin canı tümden dolar"], ["Kahraman suya girsin", "Bir yetenek puanı, herkes canının üçte birini toplar"]])}`;
      click("[data-is]", (b) => {
        window.Sound.play("heal");
        if (b.dataset.is === "0") mendAll(c, 1);
        else {
          mendAll(c, 0.33);
          c.hero.points += 1;
        }
        leaveRoom(c, "Pınarda dinlendiniz.");
      });
    } else if (c.room === "sunak") {
      const known = c.hero.spells.length >= Object.keys(E.SPELLS).length;
      area.innerHTML = `${head}${options([["Yazıyı oku", "Kitabına bir büyü yazılır, kahraman canının dörtte birini yitirir", known], ["Adak bırak", "25 altın, bir yetenek puanı", c.gold < 25], ["Dokunma", "Yola devam"]])}`;
      click("[data-is]", (b) => {
        if (b.dataset.is === "0") {
          const id = window.Hero.study(c.hero);
          bleed(c.leader, 25);
          leaveRoom(c, `${E.SPELLS[id].name} kitaba yazıldı.`);
        } else if (b.dataset.is === "1") {
          c.gold -= 25;
          c.hero.points += 1;
          leaveRoom(c, "Adak kabul edildi.");
        } else leaveRoom(c);
      });
    } else if (c.room === "esir") {
      const list = offers(c, room, 3);
      area.innerHTML = `${head}<p>Kapıyı açtın. Biri seninle gelmek istiyor, ötekiler yukarı kaçacak.</p><div class="askerler">${list.map((type) => `<button class="askersec" data-al="${type}" ${c.band.length >= MOST ? "disabled" : ""}>${face(type, `${E.TYPES[type].level}. seviye`)}</button>`).join("")}</div>${c.band.length >= MOST ? '<button id="z-gec" style="width:100%">Hepsini Serbest Bırak</button>' : ""}`;
      click("[data-al]", (b) => {
        c.band.push({ type: b.dataset.al });
        leaveRoom(c, `${E.TYPES[b.dataset.al].name} sana katıldı.`);
      });
      click("#z-gec", () => leaveRoom(c, "Esirler kurtuldu."));
    } else if (c.room === "tuccar") {
      room.stock = room.stock || { items: window.Hero.loot(c.hero, 0.3 + c.depth * 0.08, roll), crew: offers(c, room, 2), sold: [] };
      const price = { 1: 28, 2: 48, 3: 75 };
      const wage = (type) => Math.round(E.TYPES[type].cost * 1.3);
      const sold = (id) => room.stock.sold.includes(id);
      const { ITEMS, SLOTS } = window.Hero;
      area.innerHTML = `${head}<button class="zindan-secenek" id="z-ilac" ${c.gold >= 18 ? "" : "disabled"}><b>Şifalı yağ, 18 altın</b><small>Herkes canının yarısını toplar</small></button>
        ${room.stock.items.map((id) => `<button class="esya r${ITEMS[id].rank}" data-esya="${id}" ${!sold(id) && c.gold >= price[ITEMS[id].rank] ? "" : "disabled"}>${Icon.svg(SLOTS[ITEMS[id].slot][1])}<span><b>${ITEMS[id].name}</b><small>${sold(id) ? "Satıldı" : `${price[ITEMS[id].rank]} altın`}</small><em>${ITEMS[id].note}</em></span></button>`).join("")}
        <div class="askerler">${room.stock.crew.map((type) => `<button class="askersec" data-tut="${type}" ${!sold(type) && c.band.length < MOST && c.gold >= wage(type) ? "" : "disabled"}>${face(type, sold(type) ? "Katıldı" : `${wage(type)} altın`)}</button>`).join("")}</div>
        <button class="ana" id="z-gec" style="width:100%">Yola Devam</button>`;
      const again = () => {
        window.Sound.play("coin");
        save(c);
        show(c);
      };
      click("#z-ilac", () => {
        c.gold -= 18;
        mendAll(c, 0.5);
        again();
      });
      click("[data-esya]", (b) => {
        const id = b.dataset.esya;
        c.gold -= price[ITEMS[id].rank];
        window.Hero.take(c.hero, id);
        room.stock.sold.push(id);
        again();
      });
      click("[data-tut]", (b) => {
        const type = b.dataset.tut;
        c.gold -= wage(type);
        c.band.push({ type });
        room.stock.sold.push(type);
        again();
      });
      click("#z-gec", () => leaveRoom(c));
    } else if (c.room === "tuzak") {
      if (roll() < 0.3) {
        const [question, answers] = pick(RIDDLES, roll);
        const mixed = answers.map((text, i) => ({ text, right: i === 0, at: roll() })).sort((a, b) => a.at - b.at);
        area.innerHTML = `${head}<p><b>Dilsiz kapı.</b> Taş yüz gözünü açıyor: "${question}"</p>${options(mixed.map(({ text }) => [text, ""]))}`;
        click("[data-is]", (b) => {
          const right = mixed[Number(b.dataset.is)].right;
          if (right) c.hero.points += 1;
          else for (const unit of [c.leader, ...c.band]) bleed(unit, 20);
          result(c, right ? "Kapı açıldı. Bir yetenek puanı kazandın." : "Kapı alev püskürdü. Herkes canının beşte birini yitirdi.");
        });
        return;
      }
      const [title, text, list] = pick(TRAPS, roll);
      area.innerHTML = `${head}<p><b>${title}.</b> ${text}</p>${options(list.map(([label, note, effect]) => [label, note, effect.altin < 0 && c.gold < -effect.altin]))}`;
      click("[data-is]", (b) => {
        const told = suffer(c, list[Number(b.dataset.is)][2], Math.random);
        if (told === null) {
          room.kind = "savas";
          fight(c);
        } else result(c, told);
      });
    }
  }
  function result(c, text) {
    say(c, text);
    c.room = null;
    save(c);
    show(c);
    const area = document.getElementById("zindan-oda");
    area.innerHTML = `<p>${text}</p><p class="aciklama">Işıklı odalardan birini seç.</p>`;
  }

  /** Savaş ekranından gelir. Dönen false ise savaş bu sefere ait değildir. */
  async function finish(state, won) {
    const c = read();
    if (!c?.battle || c.seed !== state.dungeon.seed || c.depth !== state.dungeon.depth) return false;
    const gain = apply(c, state, won);
    save(c);
    if (won && !c.over) {
      const { openWindow, on, setEscape } = G();
      await new Promise((resolve) => {
        openWindow(`<h2>Yol açıldı</h2><div class="sayilar"><span>Bulunan altın</span><b>${gain.gold}</b><b></b><span>Yetenek puanı</span><b>+1</b><b></b><span>Kalan asker</span><b>${c.band.length}</b><b></b></div><div class="eylemler"><button class="ana" id="z-tamam">${gain.elite ? "Ganimeti Seç" : "Haritaya Dön"}</button></div>`);
        on("#z-tamam", resolve);
        setEscape(resolve);
      });
      if (gain.elite) {
        const id = await window.Hero.reward(c.hero, { luck: Math.min(1, 0.3 + c.depth * 0.12) });
        if (id) c.gold += window.Hero.take(c.hero, id);
        const spell = window.Hero.study(c.hero);
        if (spell) say(c, `Bir büyü yaprağı bulundu: ${E.SPELLS[spell].name}.`);
      }
      save(c);
    }
    G().closeWindow();
    G().leave();
    chosen = null;
    show(c);
    return true;
  }

  function record_(c) {
    const best = G().read(BEST_KEY, null) || { depth: 0, won: 0 };
    if (c.counted) return best;
    c.counted = true;
    best.depth = Math.max(best.depth, c.depth + 1);
    if (c.over === "zafer") best.won += 1;
    G().write(BEST_KEY, best);
    return best;
  }
  function ending(c) {
    const { openWindow, on, setEscape, closeWindow } = G();
    const won = c.over === "zafer";
    record_(c);
    save(c);
    window.Music.sting(won ? "zafer" : "yenilgi");
    openWindow(`<h2>${won ? "Zindanın dibine indin" : "Sefer bitti"}</h2><p>${won ? `${c.name}, ${BOSS[c.boss][0]} karşısında ayakta kaldı.` : `${c.name} ${c.depth + 1}. katta düştü.`}</p>
      <div class="sayilar"><span>İnilen kat</span><b>${c.depth + 1}</b><b></b><span>Öldürülen</span><b>${c.kills}</b><b></b><span>Yitirilen asker</span><b>${c.fallen.length}</b><b></b><span>Öğrenilen büyü</span><b>${c.hero.spells.length}</b><b></b></div>
      <div class="eylemler"><button id="z-bak">Haritaya Bak</button><button class="ana" id="z-yeni">Yeni Sefer</button></div>`);
    on("#z-bak", closeWindow);
    on("#z-yeni", () => {
      localStorage.removeItem(KEY);
      hide();
      closeWindow();
      newWindow();
    });
    setEscape(closeWindow);
  }

  Object.assign(window.Dungeon, { open, finish, hide, show, read });
})();
