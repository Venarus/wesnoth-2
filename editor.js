// Editor: harita boya; ustune birim, hedef, konusma ve takviye koyup senaryo kur; dene, kaydet, kod olarak paylas.
(function () {
  "use strict";

  const E = window.Engine;
  const $ = (id) => document.getElementById(id);
  const ORDER = "grfhmwdsavckbuyl";
  const TONES = { g: "#7ba34c", r: "#b5925f", b: "#8a5a33", f: "#3c6a34", h: "#a58f56", m: "#8d877e", w: "#4d8a9c", d: "#1f4a63", s: "#55683a", a: "#d8c48a", v: "#e9dcb2", c: "#77716a", k: "#e2b13c", u: "#6d655f", y: "#7a6490", l: "#e2571b" };
  const SIGNS = { f: "♣", h: "∩", m: "▲", v: "⌂", c: "▦", k: "♛", s: "≈", b: "=", y: "♠", d: "≋", l: "♨" };
  const SCENARIOS_KEY = "wesnoth2-senaryolarim";
  const [LARGEST_W, LARGEST_H] = [61, 41];
  const SIDE_TONES = ["#3f84ff", "#ff4a40", "#3ccf70", "#ffa63a", "#b07cff", "#2fd6e2"];
  let map = null;
  /** Üstüne kurulan senaryo; null iken yalnız harita düzenlenir. */
  let story = null;
  let placing = { tool: "birim", side: 0, type: "spearman", race: "human" };
  let brush = "f";
  let size = 1;
  let mirrored = true;
  let history = [];
  let painting = false;

  const blank = (w, h, fill = "g") => ({ id: "ozel", name: "Yeni Harita", theme: "yaz", w, h, cells: fill.repeat(w * h), chests: [] });

  function sizeUp() {
    E.loadMap({ ...map, theme: map.theme });
  }

  function setCell(h, t) {
    const cells = [...map.cells];
    const put = (at) => {
      if (at < 0) return;
      if (t === "sandik") {
        map.chests = map.chests.includes(at) ? map.chests.filter((c) => c !== at) : [...map.chests, at];
        return;
      }
      cells[at] = t;
      if (!"gfhsaruy".includes(t)) map.chests = map.chests.filter((c) => c !== at);
      if (t === "k") E.near(at).forEach((n) => { if (cells[n] !== "k") cells[n] = "c"; });
    };
    const spots = new Set([h]);
    for (let i = 1; i < size && t !== "k" && t !== "sandik"; i++) [...spots].forEach((s) => E.near(s).forEach((n) => spots.add(n)));
    for (const s of spots) {
      put(s);
      if (mirrored && E.mirror(s) !== s) put(E.mirror(s));
    }
    map.cells = cells.join("");
  }

  /** Oynanabilir mi? Sorunları Türkçe listeler. */
  function problems() {
    const keeps = E.HEXES.filter((h) => map.cells[h] === "k").sort((a, b) => E.col(a) - E.col(b));
    if (keeps.length < 2) return ["İki tarafa da birer iç kale (♛) koy."];
    const list = [];
    if (story && keeps.length < story.sides.length) return [`İki tarafa yetmez: ${story.sides.length} ordu için ${story.sides.length} iç kale (♛) gerekir.`];
    if (!story && keeps.length > 2) list.push("En soldaki ve en sağdaki iç kale iki ordunundur; ötekiler ileri karakol olur.");
    if (story && ["escort", "escape"].includes(story.goal.type) && story.goal.at === undefined) return ["İki tarafa da görünecek bir varış yeri seç (Hedef Yeri aracı)."];
    const seen = new Set([keeps[0]]);
    const queue = [keeps[0]];
    while (queue.length) for (const n of E.near(queue.shift())) if (!seen.has(n) && !"dl".includes(map.cells[n])) { seen.add(n); queue.push(n); }
    if (!seen.has(keeps[keeps.length - 1])) list.push("Kaleler arasında yürünecek yol yok. Köprü ya da sığ su ekle.");
    if (E.HEXES.filter((h) => map.cells[h] === "v").length < 2) list.push("En az iki köy iyi olur, yoksa kimsenin altını olmaz.");
    return list;
  }
  const playable = () => !problems().some((p) => p.startsWith("İki tarafa") || p.startsWith("Kaleler"));

  function layout() {
    const canvas = $("ed-tuval");
    const box = canvas.parentElement.getBoundingClientRect();
    const scale = Math.min((box.width - 20) / (1.5 * map.w + 0.5), (box.height - 20) / ((map.h + 0.5) * 1.732));
    canvas.width = Math.round((1.5 * map.w + 0.5) * scale);
    canvas.height = Math.round((map.h + 0.5) * 1.732 * scale);
    return scale;
  }
  let scale = 10;
  const centre = (h) => [(1.5 * E.col(h) + 1) * scale, (E.row(h) + 0.5 + 0.5 * (E.col(h) & 1)) * 1.732 * scale];

  function draw() {
    const g = $("ed-tuval").getContext("2d");
    g.clearRect(0, 0, g.canvas.width, g.canvas.height);
    g.textAlign = "center";
    g.textBaseline = "middle";
    for (const h of E.HEXES) {
      const [x, y] = centre(h);
      const t = map.cells[h];
      g.beginPath();
      for (let i = 0; i < 6; i++) g.lineTo(x + Math.cos(i * Math.PI / 3) * scale * 0.98, y + Math.sin(i * Math.PI / 3) * scale * 0.98);
      g.closePath();
      g.fillStyle = TONES[t];
      g.fill();
      g.strokeStyle = "rgba(0,0,0,.28)";
      g.stroke();
      if (SIGNS[t]) {
        g.fillStyle = "rgba(15,10,4,.62)";
        g.font = `${scale * 0.95}px "Segoe UI Symbol", serif`;
        g.fillText(SIGNS[t], x, y);
      }
      if (map.chests.includes(h)) {
        g.save();
        g.translate(x - scale * 0.5, y - scale * 0.5);
        g.scale(scale / 24, scale / 24);
        g.fillStyle = "#8a2416";
        g.fill(new Path2D(window.Icon.path("sandik")), "evenodd");
        g.restore();
      }
    }
    if (story) drawStory(g);
    const list = problems();
    $("ed-durum").innerHTML = list.length ? list.map((p) => `<span class="eksi">${p}</span>`).join("<br>") : '<span class="arti">Harita oynanmaya hazır.</span>';
    $("ed-oyna").disabled = !playable();
    $("ed-kaydet").disabled = !playable();
  }

  function hexAt(event) {
    const box = $("ed-tuval").getBoundingClientRect();
    const px = (event.clientX - box.left) * $("ed-tuval").width / box.width;
    const py = (event.clientY - box.top) * $("ed-tuval").height / box.height;
    let best = null;
    let distance = scale * scale;
    for (const h of E.HEXES) {
      const [x, y] = centre(h);
      const d = (x - px) ** 2 + (y - py) ** 2;
      if (d < distance) {
        distance = d;
        best = h;
      }
    }
    return best;
  }

  const encode = (m) => `WES2:${btoa(unescape(encodeURIComponent(JSON.stringify({ n: m.name, t: m.theme, w: m.w, h: m.h, c: m.cells, s: m.chests }))))}`;
  function decode(code) {
    const text = code.trim();
    if (!text.startsWith("WES2:")) throw new Error("Bu bir harita kodu değil.");
    const m = JSON.parse(decodeURIComponent(escape(atob(text.slice(5)))));
    return checkMap({ name: m.n, theme: m.t, w: m.w, h: m.h, cells: m.c, chests: m.s });
  }
  function checkMap(m) {
    const valid = m && Number.isInteger(m.w) && Number.isInteger(m.h) && m.w % 2 === 1 && m.w >= 11 && m.w <= LARGEST_W && m.h >= 9 && m.h <= LARGEST_H
      && typeof m.cells === "string" && m.cells.length === m.w * m.h && [...m.cells].every((t) => ORDER.includes(t)) && Object.hasOwn(E.THEMES, m.theme) && Array.isArray(m.chests);
    if (!valid) throw new Error("Harita kodu bozuk ya da eksik kopyalanmış.");
    return { id: "ozel", name: safe(m.name, 40) || "Harita", theme: m.theme, w: m.w, h: m.h, cells: m.cells, chests: m.chests.filter((h) => Number.isInteger(h) && h >= 0 && h < m.w * m.h) };
  }
  let shelved = null;
  function openStory(def) {
    const { map: ground, ...rest } = JSON.parse(JSON.stringify(def));
    history = [];
    map = ground;
    story = rest;
    placing.side = 0;
    render();
  }

  // ---------------------------------------------------------------- senaryo

  const freshStory = () => ({
    v: 1, name: "Yeni Senaryo", note: "", first: 1, fog: false, shroud: false,
    sides: [{ faction: "human", control: "human", team: 0, gold: 100, income: 0, passive: false }, { faction: "orc", control: "ai", team: 1, gold: 120, income: 0, passive: false }],
    units: [], goal: { type: "leader" }, talks: [], waves: [],
  });
  const GOALS = { leader: "Düşman önderlerini öldür", survive: "Belirli tur dayan", siege: "Düşman iç kalesini al", escort: "Kervanı hedefe ulaştır", escape: "Önderi hedefe ulaştır" };
  const keepsNow = () => {
    const list = E.HEXES.filter((h) => map.cells[h] === "k").sort((a, b) => E.col(a) - E.col(b));
    return list.length > 2 ? [list[0], list[list.length - 1], ...list.slice(1, -1)] : list;
  };
  const safe = (text, length) => String(text ?? "").replace(/[<>&"'`]/g, "").slice(0, length);

  function drawStory(g) {
    const mark = (h, tone, text, wide = 0.62) => {
      const [x, y] = centre(h);
      g.beginPath();
      g.arc(x, y, scale * wide, 0, 7);
      g.fillStyle = tone;
      g.fill();
      g.lineWidth = 1.5;
      g.strokeStyle = "#fff6d8";
      g.stroke();
      g.fillStyle = "#120c06";
      g.font = `bold ${scale * 0.72}px serif`;
      g.fillText(text, x, y);
    };
    keepsNow().slice(0, story.sides.length).forEach((h, i) => mark(h, SIDE_TONES[i], `${i + 1}`, 0.78));
    for (const [type, side, hex] of story.units) mark(hex, SIDE_TONES[side], E.TYPES[type].name[0]);
    story.waves.forEach((wave) => { if (wave.hex !== undefined) mark(wave.hex, "#ffffff", "↯"); });
    if (story.goal.at !== undefined) mark(story.goal.at, "#ffd24a", "★", 0.8);
  }

  function setPiece(h) {
    const at = story.units.findIndex((unit) => unit[2] === h);
    if (placing.tool === "hedef") story.goal.at = h;
    else if (placing.tool === "takviye") {
      const wave = story.waves[story.waves.length - 1];
      if (wave) wave.hex = h;
    } else if (placing.tool === "sil") {
      if (at >= 0) story.units.splice(at, 1);
    } else if (at >= 0 && story.units[at][0] === placing.type && story.units[at][1] === placing.side) story.units.splice(at, 1);
    else if (E.MOVETYPE[E.TYPES[placing.type].move].move[E.TERRAIN[map.cells[h]].as][0] < 99 && !keepsNow().slice(0, story.sides.length).includes(h)) {
      if (at >= 0) story.units.splice(at, 1);
      if (story.units.length < 120) story.units.push([placing.type, placing.side, h]);
    }
  }

  /** Senaryoyu oyunun anlayacağı hâle getirir ve başlatır. */
  async function playStory(def) {
    const chapter = {
      title: def.name, note: def.note, goalText: def.goalText || GOALS[def.goal.type],
      intro: def.talks.filter((t) => t.when === "giris").map(line), outro: def.talks.filter((t) => t.when === "son").map(line),
      events: Object.fromEntries([...new Set(def.talks.filter((t) => Number.isInteger(t.when)).map((t) => t.when))].map((turn) => [turn + def.first - 1, def.talks.filter((t) => t.when === turn).map(line)])),
    };
    const state = E.newGame({
      map: { ...def.map, id: "ozel" }, difficulty: Game.setup.difficulty, firstTurn: def.first, fog: def.fog, shroud: def.shroud, goal: { ...def.goal },
      campaign: { id: "ozel", at: "ozel", custom: true, scenario: chapter },
      script: def.waves.map((wave) => ({ turn: wave.turn, side: wave.side, hex: wave.hex, units: Array(wave.count).fill(wave.type) })),
      sides: def.sides.map((side) => ({ faction: side.faction, controller: side.control, team: side.team, gold: side.gold, income: side.income, passive: side.passive, ...(side.leader ? { leader: side.leader } : {}), ...(side.name ? { leaderName: side.name } : {}) })),
    });
    for (const [type, side, hex] of def.units) {
      const unit = E.spawn(state, type, side, hex, { loyal: true });
      if (unit && side === 0) Object.assign(unit, { moves: unit.mp, attacksLeft: 1, resting: true });
    }
    lastStory = def;
    close();
    await Game.enterGame(state);
    await Game.dialogue(chapter.intro);
    await Game.begin();
  }
  let lastStory = null;
  const line = ({ type, side, name, text }) => ({ type, side, name, text });

  /** Dışarıdan gelen senaryonun her alanı denetlenir. */
  function checkStory(raw) {
    const bad = () => { throw new Error("Senaryo kodu bozuk ya da eksik kopyalanmış."); };
    const whole = (value, low, high) => (Number.isInteger(value) && value >= low && value <= high ? value : bad());
    if (!raw || typeof raw !== "object" || !Array.isArray(raw.sides) || raw.sides.length < 2 || raw.sides.length > 6) bad();
    const cells = checkMap(raw.map);
    const hex = (h) => whole(h, 0, cells.w * cells.h - 1);
    const kind = (type) => (Object.hasOwn(E.TYPES, type) ? type : bad());
    const side = (i) => whole(i, 0, raw.sides.length - 1);
    const list = (value, longest) => (Array.isArray(value) && value.length <= longest ? value : bad());
    const goal = { type: Object.hasOwn(GOALS, raw.goal?.type) ? raw.goal.type : bad() };
    if (raw.goal.at !== undefined) goal.at = hex(raw.goal.at);
    if (raw.goal.limit) goal.limit = whole(raw.goal.limit, 1, 99);
    if (goal.type === "survive") goal.turns = whole(raw.goal.turns, 1, 99);
    return {
      v: 1, map: cells, name: safe(raw.name, 50) || "Senaryo", note: safe(raw.note, 300), first: whole(raw.first ?? 1, 1, 6), fog: Boolean(raw.fog), shroud: Boolean(raw.shroud), goal,
      sides: raw.sides.map((s, i) => ({
        faction: Object.hasOwn(E.FACTIONS, s.faction) ? s.faction : bad(), control: i === 0 ? "human" : s.control === "human" ? "human" : "ai", team: whole(s.team, 0, 5), gold: whole(s.gold, 0, 2000),
        income: whole(s.income ?? 0, -50, 100), passive: Boolean(s.passive), ...(s.leader ? { leader: kind(s.leader) } : {}), ...(s.name ? { name: safe(s.name, 24) } : {}),
      })),
      units: list(raw.units, 120).map(([type, owner, at]) => [kind(type), side(owner), hex(at)]),
      talks: list(raw.talks, 80).map((t) => ({ when: t.when === "giris" || t.when === "son" ? t.when : whole(t.when, 1, 99), type: kind(t.type), side: side(t.side), name: safe(t.name, 30), text: safe(t.text, 400) })),
      waves: list(raw.waves, 40).map((w) => ({ turn: whole(w.turn, 1, 99), side: side(w.side), type: kind(w.type), count: whole(w.count, 1, 12), ...(w.hex !== undefined ? { hex: hex(w.hex) } : {}) })),
    };
  }
  const encodeStory = async (def) => `WES2S:${await window.Tape.squeeze(JSON.stringify(def))}`;
  async function decodeStory(code) {
    const text = String(code).trim();
    if (!text.startsWith("WES2S:")) throw new Error("Bu bir senaryo kodu değil.");
    let raw;
    try {
      raw = JSON.parse(await window.Tape.expand(text.slice(6)));
    } catch {
      throw new Error("Senaryo kodu bozuk ya da eksik kopyalanmış.");
    }
    return checkStory(raw);
  }
  const bundle = () => checkStory({ ...story, map: { ...map } });
  function storeStory() {
    const def = bundle();
    const list = Game.read(SCENARIOS_KEY, []);
    const at = list.findIndex((s) => s.name === def.name);
    if (at >= 0) list[at] = def;
    else list.push(def);
    Game.write(SCENARIOS_KEY, list);
    return def;
  }

  const pickType = (id, value) => `<select data-alan="${id}">${Object.entries(E.TYPES).sort((a, b) => a[1].name.localeCompare(b[1].name, "tr")).map(([k, t]) => `<option value="${k}" ${k === value ? "selected" : ""}>${t.name}</option>`).join("")}</select>`;
  const pick = (id, list, value) => `<select data-alan="${id}">${list.map(([k, label]) => `<option value="${k}" ${String(k) === String(value) ? "selected" : ""}>${label}</option>`).join("")}</select>`;
  const field = (id, value, width, extra = "") => `<input data-alan="${id}" value="${safe(value, 400)}" style="width:${width}" ${extra}>`;
  /** Pencere içindeki her alan, adındaki yola (ör. sides.1.gold) yazılır. */
  function bindFields(redraw) {
    document.querySelectorAll("#pencere [data-alan]").forEach((element) => element.addEventListener("change", () => {
      const path = element.dataset.alan.split(".");
      const last = path.pop();
      const target = path.reduce((at, key) => at[key], story);
      let value = element.type === "checkbox" ? element.checked : element.type === "number" ? Math.round(Number(element.value) || 0) : element.value;
      if (["side", "team"].includes(last)) value = Number(value);
      if (last === "when" && /^\d+$/.test(value)) value = Number(value);
      if (last === "leader" && !value) delete target.leader;
      else target[last] = value;
      if (last === "type" && path[0] === "goal" && value === "survive") story.goal.turns = story.goal.turns || 10;
      if (element.tagName === "SELECT" || element.type === "checkbox") redraw();
    }));
  }
  const done = () => {
    Game.closeWindow();
    render();
  };

  function sidesWindow() {
    const sideRow = (s, i) => `<tr><td><i style="background:${SIDE_TONES[i]}"></i>${i + 1}</td><td>${pick(`sides.${i}.faction`, Object.entries(E.FACTIONS).map(([k, f]) => [k, f.people]), s.faction)}</td>
      <td>${i === 0 ? "Oyuncu" : pick(`sides.${i}.control`, [["ai", "Bilgisayar"], ["human", "Aynı ekranda"]], s.control)}</td><td>${pick(`sides.${i}.team`, [0, 1, 2, 3, 4, 5].map((t) => [t, "ABCDEF"[t]]), s.team)}</td>
      <td>${field(`sides.${i}.name`, s.name || "", "110px", 'placeholder="Önderin adı"')}</td><td>${field(`sides.${i}.gold`, s.gold, "64px", 'type="number" min="0" max="2000"')}</td><td>${field(`sides.${i}.income`, s.income, "58px", 'type="number" min="-50" max="100"')}</td>
      <td><input type="checkbox" data-alan="sides.${i}.passive" ${s.passive ? "checked" : ""} title="Düşman yaklaşana kadar yerinden ayrılmaz"></td><td>${i > 1 ? `<button data-taraf-sil="${i}">${window.Icon.svg("carpi")}</button>` : ""}</td></tr>`;
    Game.openWindow(`<h2>Senaryo Ayarları</h2>
      <label class="satir-alan">Ad ${field("name", story.name, "240px", 'maxlength="50"')}</label><label class="satir-alan">Açıklama ${field("note", story.note, "70%", 'maxlength="300"')}</label>
      <table class="siralama ed-tablo"><tr><th></th><th>Ordu</th><th>Yöneten</th><th>Takım</th><th>Önder</th><th>Altın</th><th>Ek gelir</th><th>Bekçi</th><th></th></tr>${story.sides.map(sideRow).join("")}</table>
      ${story.sides.length < 6 ? '<button id="s-taraf">+ Ordu Ekle</button>' : ""}
      <fieldset><legend>Görev</legend><div class="secim">${pick("goal.type", Object.entries(GOALS), story.goal.type)}
        ${story.goal.type === "survive" ? `<label>Dayanılacak tur ${field("goal.turns", story.goal.turns || 10, "60px", 'type="number" min="1" max="99"')}</label>` : `<label>Tur sınırı (0: yok) ${field("goal.limit", story.goal.limit || 0, "60px", 'type="number" min="0" max="99"')}</label>`}
        <label>Başlangıç saati ${pick("first", E.TOD.map((t, i) => [i + 1, t.name]), story.first)}</label></div>
        <label class="kutucuk"><input type="checkbox" data-alan="fog" ${story.fog ? "checked" : ""}>Savaş sisi</label><label class="kutucuk"><input type="checkbox" data-alan="shroud" ${story.shroud ? "checked" : ""}>Kara örtü</label></fieldset>
      <div class="eylemler"><button class="ana" id="s-tamam">Tamam</button></div>`, true);
    bindFields(sidesWindow);
    Game.on("#s-taraf", () => {
      story.sides.push({ faction: "undead", control: "ai", team: 1, gold: 100, income: 0, passive: false });
      sidesWindow();
    });
    Game.on("[data-taraf-sil]", (b) => {
      const gone = Number(b.dataset.tarafSil);
      story.sides.splice(gone, 1);
      story.units = story.units.filter((u) => u[1] !== gone).map(([t, s, h]) => [t, s > gone ? s - 1 : s, h]);
      for (const key of ["talks", "waves"]) story[key] = story[key].filter((x) => x.side !== gone).map((x) => ({ ...x, side: x.side > gone ? x.side - 1 : x.side }));
      sidesWindow();
    });
    Game.on("#s-tamam", done);
    Game.setEscape(done);
  }
  const sideList = () => story.sides.map((s, i) => [i, `${i + 1}. ${E.FACTIONS[s.faction].people}`]);

  function talksWindow() {
    const when = [["giris", "Başta"], ["son", "Zaferden sonra"], ...Array.from({ length: 30 }, (_, i) => [i + 1, `${i + 1}. tur`])];
    Game.openWindow(`<h2>Konuşmalar</h2><p>Satırlar sırayla gösterilir.</p>
      <div class="ed-satirlar">${story.talks.map((t, i) => `<div>${pick(`talks.${i}.when`, when, t.when)}${pick(`talks.${i}.side`, sideList(), t.side)}${pickType(`talks.${i}.type`, t.type)}${field(`talks.${i}.name`, t.name, "120px", 'placeholder="Konuşan"')}${field(`talks.${i}.text`, t.text, "100%", 'placeholder="Ne diyor?" maxlength="400"')}<button data-satir-sil="${i}">${window.Icon.svg("carpi")}</button></div>`).join("") || '<span class="bos">Henüz konuşma yok.</span>'}</div>
      <button id="s-satir">+ Satır Ekle</button><div class="eylemler"><button class="ana" id="s-tamam">Tamam</button></div>`, true);
    bindFields(talksWindow);
    Game.on("#s-satir", () => {
      const before = story.talks[story.talks.length - 1];
      story.talks.push({ when: before?.when ?? "giris", side: 0, type: E.FACTIONS[story.sides[0].faction].leader, name: E.FACTIONS[story.sides[0].faction].leaderName, text: "" });
      talksWindow();
    });
    Game.on("[data-satir-sil]", (b) => {
      story.talks.splice(Number(b.dataset.satirSil), 1);
      talksWindow();
    });
    Game.on("#s-tamam", done);
    Game.setEscape(done);
  }

  function wavesWindow() {
    Game.openWindow(`<h2>Takviyeler</h2><p>Belirtilen turda, o ordunun sırası gelince birimler sahaya iner. Yer seçmezsen önderin yanında belirirler.</p>
      <div class="ed-satirlar">${story.waves.map((w, i) => `<div><label>Tur ${field(`waves.${i}.turn`, w.turn, "56px", 'type="number" min="1" max="99"')}</label>${pick(`waves.${i}.side`, sideList(), w.side)}${field(`waves.${i}.count`, w.count, "52px", 'type="number" min="1" max="12"')}${pickType(`waves.${i}.type`, w.type)}<button data-yer="${i}">${w.hex === undefined ? "Yer Seç" : "Yeri Değiştir"}</button><button data-satir-sil="${i}">${window.Icon.svg("carpi")}</button></div>`).join("") || '<span class="bos">Henüz takviye yok.</span>'}</div>
      <button id="s-satir">+ Takviye Ekle</button><div class="eylemler"><button class="ana" id="s-tamam">Tamam</button></div>`, true);
    bindFields(wavesWindow);
    Game.on("#s-satir", () => {
      story.waves.push({ turn: 5, side: 1, type: "grunt", count: 2 });
      wavesWindow();
    });
    Game.on("[data-satir-sil]", (b) => {
      story.waves.splice(Number(b.dataset.satirSil), 1);
      wavesWindow();
    });
    Game.on("[data-yer]", (b) => {
      // Yer seçme aracı hep listenin sonundaki takviyeye bakar.
      story.waves.push(...story.waves.splice(Number(b.dataset.yer), 1));
      placing.tool = "takviye";
      done();
    });
    Game.on("#s-tamam", done);
    Game.setEscape(done);
  }

  function storyPanel() {
    const { side, race, type, tool } = placing;
    const kinds = Object.entries(E.TYPES).filter(([, t]) => t.race === race).sort((a, b) => a[1].level - b[1].level || a[1].name.localeCompare(b[1].name, "tr"));
    return `<div class="secim">${[["birim", "Birim Koy"], ["sil", "Birim Sil"], ["hedef", "Hedef Yeri"], ...(story.waves.length ? [["takviye", "Takviye Yeri"]] : [])].map(([k, label]) => `<button data-arac="${k}" class="${tool === k ? "secili" : ""}">${label}</button>`).join("")}</div>
      <div class="secim">${story.sides.map((s, i) => `<button data-taraf="${i}" class="${side === i ? "secili" : ""}" style="border-color:${SIDE_TONES[i]}">${i + 1}. ${E.FACTIONS[s.faction].people}</button>`).join("")}</div>
      <label>Irk <select id="ed-irk">${Object.entries(E.RACES).map(([k, r]) => `<option value="${k}" ${k === race ? "selected" : ""}>${r.name}</option>`).join("")}</select></label>
      <div class="ed-birimler">${kinds.map(([k, t]) => `<button data-birim="${k}" class="${type === k ? "secili" : ""}"><img src="${window.View.portrait(k, SIDE_TONES[side])}" alt="">${t.name}<small>${t.level}. seviye</small></button>`).join("")}</div>`;
  }

  function render() {
    const saved = Game.read(Game.MAPS_KEY, []);
    const savedStories = Game.read(SCENARIOS_KEY, []);
    $("editor").innerHTML = `
      <div class="ed-sol levha">
        <h2>Editör</h2>
        <div class="sekmeler"><button data-kip="harita" class="${story ? "" : "secili"}">Harita</button><button data-kip="senaryo" class="${story ? "secili" : ""}">Senaryo</button></div>
        ${story ? storyPanel() : `<label>Ad <input id="ed-ad" maxlength="40" value="${map.name}"></label>
        <label>Tema <select id="ed-tema">${Object.entries(E.THEMES).map(([k, t]) => `<option value="${k}" ${k === map.theme ? "selected" : ""}>${t.name}</option>`).join("")}</select></label>
        <div class="ed-palet">${[...ORDER].map((t) => `<button data-boya="${t}" class="${brush === t ? "secili" : ""}"><i style="background:${TONES[t]}">${SIGNS[t] || ""}</i>${E.TERRAIN[t].name}</button>`).join("")}<button data-boya="sandik" class="${brush === "sandik" ? "secili" : ""}"><i>${window.Icon.svg("sandik")}</i>Sandık</button></div>
        <div class="secim">${[1, 2, 3].map((n) => `<button data-uc="${n}" class="${size === n ? "secili" : ""}">Fırça ${n}</button>`).join("")}</div>
        <label class="kutucuk"><input type="checkbox" id="ed-ayna" ${mirrored ? "checked" : ""}>İki tarafı eşit tut</label>`}
        <p id="ed-durum"></p>
      </div>
      <div class="ed-orta"><canvas id="ed-tuval"></canvas></div>
      <div class="ed-sag levha">
        <button class="ana" id="ed-oyna">Oyna</button><button id="ed-kaydet">Kaydet</button><button id="ed-geri">Geri Al</button>
        ${story ? '<legend>Senaryo</legend><button id="ed-taraflar">Ordular ve Görev</button><button id="ed-konusma">Konuşmalar</button><button id="ed-takviye">Takviyeler</button>' : ""}
        <button id="ed-kod">Paylaşım Kodu</button><button id="ed-al">Kod ile Al</button>
        ${story ? "" : `<legend>Yeni</legend>
        <div class="secim">${[[25, 17, "Küçük"], [33, 23, "Orta"], [41, 27, "Büyük"], [51, 33, "Dev"]].map(([w, h, n]) => `<button data-yeni="${w}|${h}">${n}</button>`).join("")}</div>
        <button id="ed-uret">Rastgele Üret</button>
        <label>Hazır harita <select id="ed-hazir"><option value="">Seç…</option>${Object.entries(E.MAPS).map(([k, m]) => `<option value="${k}">${m.name}</option>`).join("")}</select></label>`}
        ${story ? `<legend>Senaryolarım</legend><div class="ed-liste">${savedStories.map((s, i) => `<div><button data-senaryo-ac="${i}">${s.name}</button><button data-senaryo-at="${i}" title="Sil">${window.Icon.svg("carpi")}</button></div>`).join("") || '<span class="bos">Henüz yok</span>'}</div>` : ""}
        <legend>Haritalarım</legend>
        <div class="ed-liste">${saved.map((m, i) => `<div><button data-ac="${i}">${m.name}</button><button data-at="${i}" title="Sil">${window.Icon.svg("carpi")}</button></div>`).join("") || '<span class="bos">Henüz yok</span>'}</div>
        <button id="ed-cik">Ana Menü</button>
      </div>`;
    sizeUp();
    scale = layout();
    draw();
    bind();
  }

  function remember() {
    history.push(JSON.stringify([map, story]));
    if (history.length > 60) history.shift();
  }

  function store() {
    const list = Game.read(Game.MAPS_KEY, []);
    const at = list.findIndex((m) => m.name === map.name);
    if (at >= 0) list[at] = map;
    else list.push(map);
    Game.write(Game.MAPS_KEY, list);
    return at >= 0 ? at : list.length - 1;
  }

  function bind() {
    const click = (selector, handler) => $("editor").querySelectorAll(selector).forEach((b) => b.addEventListener("click", () => {
      window.Sound.play("click");
      handler(b);
    }));
    click("[data-kip]", (b) => {
      if ((b.dataset.kip === "senaryo") === Boolean(story)) return;
      if (story) shelved = story;
      story = b.dataset.kip === "senaryo" ? shelved || freshStory() : null;
      history = [];
      render();
    });
    if (story) {
      click("[data-arac]", (b) => { placing.tool = b.dataset.arac; render(); });
      click("[data-taraf]", (b) => { placing.side = Number(b.dataset.taraf); placing.tool = "birim"; render(); });
      click("[data-birim]", (b) => { placing.type = b.dataset.birim; placing.tool = "birim"; render(); });
      click("#ed-taraflar", sidesWindow);
      click("#ed-konusma", talksWindow);
      click("#ed-takviye", wavesWindow);
      click("[data-senaryo-ac]", (b) => openStory(Game.read(SCENARIOS_KEY, [])[Number(b.dataset.senaryoAc)]));
      click("[data-senaryo-at]", (b) => {
        const list = Game.read(SCENARIOS_KEY, []);
        const at = Number(b.dataset.senaryoAt);
        Game.confirmWindow("Senaryoyu sil", `"${list[at].name}" silinir. Geri alınamaz.`, "Sil", () => {
          list.splice(at, 1);
          Game.write(SCENARIOS_KEY, list);
          done();
        }, Game.closeWindow);
      });
      $("ed-irk").addEventListener("change", (e) => {
        placing.race = e.target.value;
        placing.type = Object.keys(E.TYPES).find((k) => E.TYPES[k].race === placing.race);
        render();
      });
    }
    $("ed-hazir")?.addEventListener("change", (e) => {
      if (!e.target.value) return;
      remember();
      E.loadMap({ id: e.target.value });
      map = { ...map, name: `${E.MAPS[e.target.value].name} 2`, theme: E.theme, w: E.W, h: E.H, cells: E.MAP.map((t) => (t === "." ? "g" : t)).join(""), chests: [...E.chestSpots] };
      render();
    });
    click("[data-boya]", (b) => { brush = b.dataset.boya; render(); });
    click("[data-uc]", (b) => { size = Number(b.dataset.uc); render(); });
    click("[data-yeni]", (b) => {
      remember();
      const [w, h] = b.dataset.yeni.split("|").map(Number);
      map = blank(w, h, map.theme === "magara" ? "u" : "g");
      render();
    });
    click("[data-ac]", (b) => { remember(); map = JSON.parse(JSON.stringify(Game.read(Game.MAPS_KEY, [])[Number(b.dataset.ac)])); render(); });
    click("[data-at]", (b) => {
      const list = Game.read(Game.MAPS_KEY, []);
      const at = Number(b.dataset.at);
      Game.confirmWindow("Haritayı sil", `"${list[at].name}" silinir. Geri alınamaz.`, "Sil", () => {
        list.splice(at, 1);
        Game.write(Game.MAPS_KEY, list);
        Game.closeWindow();
        render();
      }, Game.closeWindow);
    });
    click("#ed-geri", () => {
      if (!history.length) return;
      const [oldMap, oldStory] = JSON.parse(history.pop());
      map = oldMap;
      if (story) story = oldStory;
      render();
    });
    click("#ed-kaydet", () => {
      if (story) storeStory();
      else store();
      render();
    });
    click("#ed-cik", close);
    click("#ed-oyna", () => {
      if (story) {
        playStory(storeStory());
        return;
      }
      const at = store();
      while (Game.setup.armies.length > 2) Game.setup.armies.pop();
      Game.setup.map = `ozel:${at}`;
      close();
      Game.setupWindow();
    });
    click("#ed-uret", () => {
      remember();
      const roll = () => Math.random();
      E.loadMap({ id: "uretim", theme: map.theme, w: map.w, h: map.h, seed: Math.floor(roll() * 99999), water: 0.15 + roll() * 0.4, forest: 0.25 + roll() * 0.3, rock: 0.25 + roll() * 0.35 });
      map = { ...map, cells: E.MAP.map((t) => (t === "." ? "g" : t)).join(""), chests: [...E.chestSpots] };
      render();
    });
    click("#ed-kod", async () => {
      if (story) {
        window.Tape.share("Senaryo kodu", "Bu metnin tamamını gönder. Arkadaşın editörde ya da Topluluk penceresinde açabilir.", await encodeStory(bundle()), Game.closeWindow);
        return;
      }
      Game.openWindow(`<h2>Paylaşım kodu</h2><p>Bu metnin tamamını arkadaşına gönder. O da editörde "Kod ile Al" desin.</p><textarea id="ed-metin" readonly rows="6">${encode(map)}</textarea><div class="eylemler"><button id="ed-kopya">Kopyala</button><button class="ana" id="ed-kapat">Kapat</button></div>`);
      Game.on("#ed-kopya", (b) => { $("ed-metin").select(); navigator.clipboard?.writeText($("ed-metin").value); document.execCommand("copy"); b.textContent = "Kopyalandı"; });
      Game.on("#ed-kapat", Game.closeWindow);
      Game.setEscape(Game.closeWindow);
    });
    click("#ed-al", () => {
      if (story) {
        window.Tape.ask("Senaryo kodunu yapıştır", "WES2S:…", async (code) => {
          const fresh = await decodeStory(code);
          Game.closeWindow();
          openStory(fresh);
        }, Game.closeWindow);
        return;
      }
      Game.openWindow('<h2>Kod ile al</h2><textarea id="ed-metin" rows="6" placeholder="WES2:…"></textarea><p id="ed-hata" class="eksi"></p><div class="eylemler"><button id="ed-kapat">Vazgeç</button><button class="ana" id="ed-yukle">Haritayı Aç</button></div>');
      Game.on("#ed-yukle", () => {
        try {
          const fresh = decode($("ed-metin").value);
          remember();
          map = fresh;
          Game.closeWindow();
          render();
        } catch (error) {
          $("ed-hata").textContent = error.message.startsWith("Bu bir") || error.message.startsWith("Harita") ? error.message : "Kod okunamadı.";
        }
      });
      Game.on("#ed-kapat", Game.closeWindow);
      Game.setEscape(Game.closeWindow);
    });
    $("ed-ad")?.addEventListener("input", (e) => { map.name = e.target.value.replace(/[<>&"]/g, "") || "Harita"; });
    $("ed-tema")?.addEventListener("change", (e) => { map.theme = e.target.value; });
    $("ed-ayna")?.addEventListener("change", (e) => { mirrored = e.target.checked; });
    const canvas = $("ed-tuval");
    let last = null;
    const paint = (event) => {
      const h = hexAt(event);
      if (h === null || h === last) return;
      last = h;
      if (story) setPiece(h);
      else setCell(h, brush);
      draw();
    };
    canvas.addEventListener("pointerdown", (event) => {
      remember();
      painting = true;
      last = null;
      canvas.setPointerCapture(event.pointerId);
      paint(event);
    });
    canvas.addEventListener("pointermove", (event) => { if (painting && !story && brush !== "sandik" && brush !== "k") paint(event); });
    canvas.addEventListener("pointerup", () => { painting = false; });
  }

  function close() {
    $("editor").hidden = true;
    if (Game.state) E.adopt(Game.state);
  }

  window.MapEditor = {
    open() {
      if (!map) {
        map = blank(33, 23);
        E.loadMap({ id: "uretim", theme: "yaz", w: 33, h: 23, seed: 2024, water: 0.3, forest: 0.4, rock: 0.35 });
        map = { ...map, cells: E.MAP.map((t) => (t === "." ? "g" : t)).join(""), chests: [...E.chestSpots] };
      }
      $("editor").hidden = false;
      render();
    },
    encode, decode, encodeStory, decodeStory, playStory, checkStory, get map() { return map; }, get story() { return story; },
    /** Bir senaryoyu düzenlemek üzere açar. */
    edit(def) {
      $("editor").hidden = false;
      openStory(def);
    },
    /** Haritayı düzenlemek üzere açar. */
    editMap(next) {
      story = null;
      map = JSON.parse(JSON.stringify(next));
      $("editor").hidden = false;
      render();
    },
    again: () => playStory(lastStory),
  };
})();
