// Oyuncu ile oyun arasindaki katman: menuler, secim, pencereler, tur akisi, senaryo, kayit.
(function () {
  "use strict";

  const E = window.Engine;
  const V = window.View;
  const Net = window.Net;
  const $ = (name) => document.getElementById(name);
  const SAVE_KEY = "wesnoth2-kayit-2";
  const PROGRESS_KEY = "wesnoth2-senaryolar";
  const SLOTS_KEY = "wesnoth2-kayit-yerleri";
  const MAPS_KEY = "wesnoth2-haritalar";
  const OPTIONS_KEY = "wesnoth2-ayarlar";
  const read = (key, fallback) => {
    try {
      return JSON.parse(localStorage.getItem(key)) ?? fallback;
    } catch {
      return fallback;
    }
  };
  const write = (key, value) => localStorage.setItem(key, JSON.stringify(value));
  const campaignOf = (id) => window.Campaigns.find((c) => c.id === id);
  /** Oynanan bölümün tanımı; senaryo dışında null. */
  const scenarioNow = () => (state.campaign ? campaignOf(state.campaign.id).scenarios[state.campaign.at] : null);
  let threatOn = false;
  const lower = (text) => text.toLocaleLowerCase("tr");

  let state = null;
  let selected = null;
  let reached = null;
  let targets = new Map();
  let seen = null;
  let hover = null;
  let approach = null;
  let busy = true;
  let playing = false;
  let undoStack = [];
  let session = 0;
  const setup = {
    factions: ["human", "orc"], map: "taskopru", size: "orta", side: 0, rival: "ai", difficulty: "normal",
    fog: false, weather: true, relics: true, powers: true, anyTime: false, seed: 1 + Math.floor(Math.random() * 9000),
  };

  const percent = (p) => `%${Math.round(p * 100)}`;
  const signed = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "0");
  const typeOf = (unit) => E.TYPES[unit.type];
  const turnNumber = () => state.turn - state.firstTurn + 1;
  const sideOf = (index) => {
    const { faction, color, name } = state.sides[index];
    return { ...E.FACTIONS[faction], color, name: name || E.FACTIONS[faction].name };
  };
  const isHumanTurn = () => playing && state.winner === null && state.sides[state.side].controller === "human" && !state.sides[state.side].out;
  /** Ordusu kalmamış ya da hiç olmamış biri: savaşı dışarıdan izler, her yeri görür. */
  const watching = () => (Net.active || state.sides.length > 2) && !state.sides.some((s) => s.controller === "human" && !s.out);
  const canAct = () => isHumanTurn() && !busy && $("diyalog").hidden;
  /** Ekrana kimin gözünden bakılıyor: sırası gelen insan, yoksa tek insan oyuncu. */
  const viewer = () => {
    if (watching() || (state.sides[state.side].controller === "human" && !state.sides[state.side].out)) return state.side;
    return Math.max(0, state.sides.findIndex((s) => s.controller === "human" && !s.out));
  };
  const canSee = (unit) => E.isVisible(state, unit, watching() ? null : viewer(), seen);
  const visibleUnitAt = (hex) => {
    const unit = E.unitAt(state, hex);
    return unit && canSee(unit) ? unit : null;
  };

  function syncView() {
    seen = state.fog && !watching() ? E.vision(state, viewer()) : null;
    V.sync(state, watching() ? null : viewer(), seen);
  }

  // ---------------------------------------------------------------- pencere altyapısı

  let onEscape = null;
  const windowOpen = () => !$("perde").hidden || !$("anamenu").hidden || !$("diyalog").hidden || !$("oda").hidden;

  function openWindow(html, wide = false) {
    $("pencere").innerHTML = html;
    $("pencere").className = `levha${wide ? " genis" : ""}`;
    $("perde").hidden = false;
    $("ipucu").hidden = true;
  }
  function closeWindow() {
    $("perde").hidden = true;
    onEscape = null;
  }
  function on(selector, handler) {
    $("pencere").querySelectorAll(selector).forEach((element) => {
      element.addEventListener("click", () => {
        window.Sound.play("click");
        handler(element);
      });
    });
  }
  const loading = (text) => {
    $("yukleme-yazi").textContent = text;
    $("yukleme").style.display = "grid";
    return new Promise((resolve) => setTimeout(resolve, 60));
  };
  const loaded = () => { $("yukleme").style.display = "none"; };

  // ---------------------------------------------------------------- ana menü

  let tip = 0;
  function showTip(step) {
    tip = (tip + step + window.Menu.TIPS.length) % window.Menu.TIPS.length;
    const [text, author] = window.Menu.TIPS[tip];
    $("ogut-yazi").innerHTML = `${text}<i>— ${author}</i>`;
  }

  function mainMenu() {
    closeWindow();
    V.paused = true;
    $("anamenu").hidden = false;
    const items = [
      ...(localStorage.getItem(SAVE_KEY) ? [["Devam Et", () => resumeGame(read(SAVE_KEY))]] : []),
      ["Eğitim", () => window.Tutorial.start()],
      ["Senaryolar", () => campaignWindow()],
      ["Tek Savaş", setupWindow],
      ["Birlikte Oyna", () => window.Room.entrance()],
      ["Kayıtlar", () => slotsWindow()],
      ["Harita Editörü", () => window.MapEditor.open()],
      ["Ansiklopedi", () => encyclopedia()],
      ["Nasıl Oynanır", () => helpWindow()],
    ];
    $("menu-dugmeleri").innerHTML = items.map(([label], i) => `<button data-i="${i}">${label}</button>`).join("");
    $("menu-dugmeleri").querySelectorAll("button").forEach((button) => button.addEventListener("click", () => {
      window.Sound.start();
      window.Sound.play("click");
      items[Number(button.dataset.i)][1]();
    }));
    showTip(0);
  }

  function pauseWindow() {
    const owner = Net.host ? "Oda sahibisin: çıkarsan oda kapanır." : "Çıkarsan ordunu bilgisayar yönetir; aynı kodla dönüp geri alabilirsin.";
    openWindow(`<h2>Menü</h2><p>${Net.active ? `Oda kodu <b>${Net.code}</b>. ${owner}` : "Oyun her hamlede kendiliğinden kaydedilir."}</p>
      <fieldset><legend>Yakın plan vuruş kamerası</legend><div class="secim">${[["off", "Kapalı"], ["key", "Önemli anlarda"], ["always", "Her vuruşta"]].map(([v, label]) => `<button data-kamera="${v}" class="${V.closeUp === v ? "secili" : ""}">${label}</button>`).join("")}</div></fieldset>
      <div class="eylemler"><button id="p-ana">Ana Menü</button>${Net.active ? (watching() ? "" : '<button id="p-birak">Ordumu Bilgisayara Bırak</button>') : '<button id="p-kayit">Kaydet / Yükle</button>'}<button class="ana" id="p-don">Oyuna Dön</button></div>`);
    on("[data-kamera]", (button) => {
      V.closeUp = button.dataset.kamera;
      write(OPTIONS_KEY, { closeUp: V.closeUp });
      pauseWindow();
    });
    on("#p-kayit", () => slotsWindow(pauseWindow));
    on("#p-don", closeWindow);
    on("#p-birak", () => {
      closeWindow();
      select(null);
      window.Room.yield();
    });
    on("#p-ana", () => {
      window.Room.leave();
      window.Tutorial.stop();
      session += 1;
      playing = false;
      mainMenu();
    });
    onEscape = closeWindow;
  }

  const MAP_TONES = { u: "#6d655f", y: "#6b5a7c", l: "#e2571b", g: "#6f9a45", r: "#b5925f", b: "#8a5a33", f: "#3c6a34", h: "#a58f56", m: "#8d877e", w: "#4d8a9c", d: "#1f4a63", s: "#55683a", a: "#d8c48a", v: "#f1e6c4", c: "#5e5a55", k: "#e2b13c" };
  const THEME_TONES = { kis: { g: "#dfe7ef", f: "#7d9a97", h: "#b9c3cf", s: "#9db3b8", a: "#c9d6e2" }, col: { g: "#c2a964", f: "#87904a", h: "#c08a58", m: "#a86f50" }, guz: { g: "#a99448", f: "#a5702f" }, magara: { g: "#5f5d50", m: "#38343a", h: "#58504e", a: "#7b6b58" }, lav: { g: "#574c47", m: "#332d2f", h: "#5e463c", f: "#4d4238", a: "#6b5c52" } };

  function mapPreview(canvas, config, colors = null) {
    E.loadMap(config);
    const tones = { ...MAP_TONES, ...THEME_TONES[E.theme] };
    const scale = canvas.width / (1.5 * E.W + 0.5);
    canvas.height = Math.round((E.H + 0.5) * 1.732 * scale);
    const g = canvas.getContext("2d");
    for (const h of E.HEXES) {
      g.fillStyle = tones[E.MAP[h]];
      const x = (1.5 * E.col(h) + 1) * scale;
      const y = (E.row(h) + 0.5 + 0.5 * (E.col(h) & 1)) * 1.732 * scale;
      g.fillRect(x - 0.86 * scale, y - 0.87 * scale, 1.72 * scale, 1.76 * scale);
    }
    // Odada her kale, oraya düşecek oyuncunun renginde görünür.
    (colors || []).forEach((tone, i) => {
      const keep = E.KEEPS[i];
      if (keep === undefined) return;
      g.beginPath();
      g.arc((1.5 * E.col(keep) + 1) * scale, (E.row(keep) + 0.5 + 0.5 * (E.col(keep) & 1)) * 1.732 * scale, Math.max(5, scale * 1.15), 0, 7);
      g.fillStyle = tone;
      g.fill();
      g.lineWidth = 2;
      g.strokeStyle = "#fff6d8";
      g.stroke();
    });
    if (state) E.loadMap(state.map);
  }

  function mapConfig(key) {
    if (key === "rastgele") return { id: "rastgele", ...randomMap(setup.seed) };
    if (key.startsWith("ozel:")) return read(MAPS_KEY, [])[Number(key.slice(5))] || { id: "taskopru" };
    return { id: key };
  }
  const mapName = (key) => (key === "rastgele" ? "Rastgele" : key.startsWith("ozel:") ? mapConfig(key).name : E.MAPS[key].name);
  function randomMap(seed) {
    const roll = (n) => { const x = Math.sin(seed * 12.9898 + n * 78.233) * 43758.5453; return x - Math.floor(x); };
    return {
      name: "Rastgele", theme: ["yaz", "guz", "kis", "col", "magara", "lav"][Math.floor(roll(1) * 6)], ...{ kucuk: { w: 21, h: 13 }, orta: { w: 25, h: 17 }, buyuk: { w: 31, h: 21 }, dev: { w: 37, h: 25 } }[setup.size],
      seed, water: 0.15 + roll(4) * 0.4, forest: 0.25 + roll(5) * 0.3, rock: 0.25 + roll(6) * 0.35,
    };
  }

  function setupWindow() {
    const factions = Object.keys(E.FACTIONS);
    const armies = (side) => `<div class="ordular">${factions.map((f) => `<button class="ordu ${setup.factions[side] === f ? "secili" : ""}" data-ordu="${side}|${f}">
      <img src="${V.portrait(E.FACTIONS[f].leader, 0)}" alt="">${E.FACTIONS[f].people}</button>`).join("")}</div>`;
    const about = (f) => `<b>${E.FACTIONS[f].name}.</b> ${E.FACTIONS[f].note} <b>${E.FACTIONS[f].power.name}:</b> ${E.FACTIONS[f].power.note}`;
    const choice = (group, options) => `<div class="secim">${options.map(([value, label]) =>
      `<button data-grup="${group}" data-deger="${value}" class="${String(setup[group]) === value ? "secili" : ""}">${label}</button>`).join("")}</div>`;
    const check = (key, label, note) => `<label class="kutucuk" title="${note}"><input type="checkbox" data-kutu="${key}" ${setup[key] ? "checked" : ""}>${label}</label>`;
    const maps = [...Object.keys(E.MAPS), "rastgele", ...read(MAPS_KEY, []).map((_, i) => `ozel:${i}`)];
    if (!maps.includes(setup.map)) setup.map = "taskopru";
    const chosen = setup.map === "rastgele" ? "Her seferinde başka bir harita. Tekrar tıklarsan yenisi üretilir." : setup.map.startsWith("ozel:") ? "Senin haritan." : E.MAPS[setup.map].note;
    openWindow(`
      <h2>Tek Savaş</h2>
      <div class="iki">
        <div><legend>Senin ordun</legend>${armies(0)}<p class="aciklama">${about(setup.factions[0])}</p></div>
        <div><legend>Rakip ordu</legend>${armies(1)}<p class="aciklama">${about(setup.factions[1])}</p></div>
      </div>
      <legend>Harita</legend>
      <div class="haritalar">${maps.map((m) => `<button class="harita-sec ${setup.map === m ? "secili" : ""}" data-harita="${m}"><canvas width="150" height="100"></canvas>${mapName(m)}</button>`).join("")}</div>
      <p class="aciklama">${chosen}</p>
      ${setup.map === "rastgele" ? `<fieldset><legend>Rastgele haritanın boyu</legend>${choice("size", [["kucuk", "Küçük"], ["orta", "Orta"], ["buyuk", "Büyük"], ["dev", "Dev"]])}</fieldset>` : ""}
      <div class="iki">
        <fieldset><legend>Rakip</legend>${choice("rival", [["ai", "Bilgisayar"], ["human", "Aynı ekranda arkadaş"]])}</fieldset>
        <fieldset><legend>Zorluk</legend>${choice("difficulty", [["kolay", "Kolay"], ["normal", "Normal"], ["zor", "Zor"]])}</fieldset>
      </div>
      <div>${check("powers", "Önder güçleri", "Her önderin birkaç turda bir kullandığı özel güç")}${check("weather", "Hava durumu", "Yağmur, sis, tipi ve kum fırtınası")}${check("relics", "Yadigârlar", "Haritadaki sandıklarda kalıcı eşyalar")}${check("anyTime", "Rastgele saat", "Savaş günün rastgele bir saatinde başlar")}${check("fog", "Savaş sisi", "Yalnız birliklerinin gördüğü yerleri görürsün. Bilgisayar sisten etkilenmez.")}</div>
      <div class="eylemler"><button id="k-geri">Geri</button><button class="ana" id="k-basla">Savaşa Başla</button></div>`, true);
    $("pencere").querySelectorAll("[data-harita]").forEach((button) => mapPreview(button.querySelector("canvas"), mapConfig(button.dataset.harita)));
    on("[data-ordu]", (button) => {
      const [side, faction] = button.dataset.ordu.split("|");
      setup.factions[Number(side)] = faction;
      setupWindow();
    });
    on("[data-harita]", (button) => {
      if (button.dataset.harita === "rastgele" && setup.map === "rastgele") setup.seed += 1;
      setup.map = button.dataset.harita;
      setupWindow();
    });
    on("[data-grup]", (button) => {
      setup[button.dataset.grup] = button.dataset.deger;
      setupWindow();
    });
    $("pencere").querySelectorAll("[data-kutu]").forEach((box) => box.addEventListener("change", () => { setup[box.dataset.kutu] = box.checked; }));
    on("#k-geri", closeWindow);
    on("#k-basla", startSkirmish);
    onEscape = closeWindow;
  }

  const progressOf = (id) => read(PROGRESS_KEY, {})[id] || { at: campaignOf(id).start, done: [], flags: [], veterans: [], gold: 0 };
  function saveProgress(id, progress) {
    write(PROGRESS_KEY, { ...read(PROGRESS_KEY, {}), [id]: progress });
  }

  function campaignWindow(id = "sancak") {
    const campaign = campaignOf(id);
    const progress = progressOf(id);
    const finished = progress.at === null;
    const open = (key) => progress.done.includes(key) || progress.at === key;
    openWindow(`
      <h2>Senaryolar</h2>
      <div class="sekmeler">${window.Campaigns.map((c) => `<button data-senaryo="${c.id}" class="${c.id === id ? "secili" : ""}">${c.name}</button>`).join("")}</div>
      <p>${campaign.note}</p>
      <div class="bolumler">${Object.entries(campaign.scenarios).map(([key, s]) => `<button class="bolum" data-bolum="${key}" ${open(key) ? "" : "disabled"}><img src="${V.portrait(s.image, 1)}" alt=""><span><b>${s.title}</b>${open(key) ? s.note : "Yolun buraya düşerse açılır."}</span><span>${progress.at === key ? "▶" : progress.done.includes(key) ? "✔" : "🔒"}</span></button>`).join("")}</div>
      <fieldset><legend>Zorluk</legend><div class="secim">${[["kolay", "Kolay"], ["normal", "Normal"], ["zor", "Zor"]].map(([v, label]) => `<button data-zorluk="${v}" class="${setup.difficulty === v ? "secili" : ""}">${label}</button>`).join("")}</div></fieldset>
      <div class="eylemler"><button id="c-sil">Baştan Başlat</button><button id="c-geri">Geri</button>${finished ? "" : `<button class="ana" id="c-basla">${progress.done.length ? "Devam Et" : "Başla"}</button>`}</div>`);
    on("[data-senaryo]", (button) => campaignWindow(button.dataset.senaryo));
    on("[data-zorluk]", (button) => {
      setup.difficulty = button.dataset.zorluk;
      campaignWindow(id);
    });
    on("[data-bolum]", (button) => startScenario(id, button.dataset.bolum));
    on("#c-basla", () => startScenario(id, progress.at));
    on("#c-sil", () => {
      saveProgress(id, { at: campaign.start, done: [], flags: [], veterans: [], gold: 0 });
      campaignWindow(id);
    });
    on("#c-geri", closeWindow);
    onEscape = closeWindow;
  }

  /** Bölüm sonundaki yol ayrımı. */
  function choiceWindow(choice) {
    openWindow(`<h2>Karar senin</h2><p>${choice.text}</p>${choice.options.map((o, i) => `<button class="bolum karar" data-yol="${i}"><span><b>${o.label}</b>${o.note}</span></button>`).join("")}`);
    onEscape = null;
    return new Promise((resolve) => on("[data-yol]", (button) => {
      closeWindow();
      resolve(choice.options[Number(button.dataset.yol)]);
    }));
  }

  function helpWindow() {
    openWindow(`
      <h2>Nasıl oynanır</h2>
      <div class="yardim">
        <div><b>Amaç</b>Düşman önderini öldür. Kendi önderin ölürse kaybedersin.</div>
        <div><b>Hareket ve saldırı</b>Birimine tıkla, aydınlık hex'e tıkla. Kırmızı çerçeveli düşmana tıklarsan yanına gidip saldırırsın.</div>
        <div><b>Asker toplama</b>Önderin iç kaledeyken <kbd>R</kbd> veya boş kale hex'ine tıkla. Yeni asker ertesi tur hareket eder.</div>
        <div><b>Köyler</b>Her köy turda 2 altın verir, içindeki birimi 8 iyileştirir ve zehri atar.</div>
        <div><b>Arazi</b>İsabet şansını hedefin durduğu yer belirler. Ovada piyade %60, ormanda %50, kalede %40 vurulur. Suda savaşma.</div>
        <div><b>Gece ve gündüz</b>Düzenli birimler gündüz, kaotikler gece %25 fazla vurur; ters saatte %25 az.</div>
        <div><b>Kontrol alanı</b>Düşmanın bitişiğine girince durursun. Yan yana dizilip arkanı koru.</div>
        <div><b>Tecrübe</b>Savaşmak ve özellikle öldürmek tecrübe kazandırır. Dolunca birim seviye atlar ve tamamen iyileşir.</div>
        <div><b>Önder gücü</b><kbd>P</kbd> ile kullanılır, her ordununki farklıdır, birkaç turda bir yenilenir.</div>
        <div><b>Yadigârlar</b>Parlayan sandığa giren birim kalıcı bir eşya bulur. Her birim bir eşya taşır, fazlası altın olur.</div>
        <div><b>Hava</b>Yağmur ateşi, sis ve fırtına uzak saldırıyı zayıflatır. Üst çubukta yazar. Mağarada hep gece sayılır.</div>
        <div><b>Kamera</b>Sürükle veya <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> kaydırır, tekerlek yakınlaştırır, <kbd>Q</kbd><kbd>E</kbd> veya sağ tuşla sürükleme döndürür.</div>
        <div><b>Tehdit görünümü</b><kbd>T</kbd> düşmanların gelecek tur vurabileceği yerleri boyar. Koyulaştıkça daha çok düşman yetişir.</div>
        <div><b>Görevler</b>Senaryolarda bazen kervan korur, bazen kaçar, bazen kale kuşatırsın. Hedef üst çubukta yazar; varış yeri altın ışıkla parlar.</div>
        <div><b>Kısayollar</b><kbd>N</kbd> sıradaki birim · <kbd>U</kbd> geri al · <kbd>L</kbd> önder · <kbd>G</kbd> ızgara · <kbd>Boşluk</kbd> turu bitir · <kbd>Esc</kbd> bırak</div>
      </div>
      <div class="eylemler"><button class="ana" id="y-tamam">Tamam</button></div>`);
    on("#y-tamam", closeWindow);
    onEscape = closeWindow;
  }

  function encyclopedia(faction = "human", chosen = null) {
    const info = E.FACTIONS[faction];
    const family = [];
    const add = (type) => {
      if (family.includes(type)) return;
      family.push(type);
      E.TYPES[type].adv.forEach(add);
    };
    [info.leader, ...Object.keys(info.recruits)].forEach(add);
    const type = chosen || info.leader;
    const race = E.RACES[E.TYPES[type].race];
    const table = E.MOVETYPE[E.TYPES[type].move];
    openWindow(`
      <h2>Birim Ansiklopedisi</h2>
      <div class="sekmeler">${Object.entries(E.FACTIONS).map(([f, i]) => `<button data-sekme="${f}" class="${f === faction ? "secili" : ""}">${i.people}</button>`).join("")}</div>
      <p class="aciklama"><b>${info.name}.</b> ${info.note} <b>${info.power.name}</b> (her ${info.power.cooldown} turda bir): ${info.power.note}</p>
      <div class="ansik">
        <div class="askerler">${family.map((t) => `<button class="askersec ${t === type ? "secili" : ""}" data-tur="${t}"><img src="${V.portrait(t, 0)}" alt="">${E.TYPES[t].name}<br><small>${E.TYPES[t].level}. seviye</small></button>`).join("")}</div>
        <div class="ayrinti">${typeSummary(type)}
          <div class="satir"><b>Irk: ${race.name}.</b> ${race.note}</div>
          ${E.TYPES[type].adv.length ? `<div class="satir"><b>Seviye atlayınca:</b> ${E.TYPES[type].adv.map((t) => E.TYPES[t].name).join(" / ")}</div>` : ""}
          <div class="satir"><em>Direnç</em> ${resistText({ type, traits: [] }) || "yok"}</div>
          <table class="araziler"><tr><th>${table.name}</th><th>bedel</th><th>savunma</th></tr>
          ${E.GROUPS.map((group) => {
            const [move, guard] = table.move[group];
            const name = Object.values(E.TERRAIN).find((t) => t.as === group).name;
            return `<tr><td>${name}</td><td>${move >= 99 ? "–" : move}</td><td>${move >= 99 ? "–" : `%${guard}`}</td></tr>`;
          }).join("")}</table></div>
      </div>
      <div class="eylemler"><button class="ana" id="e-kapat">Kapat</button></div>`, true);
    const list = $("pencere").querySelector(".askerler");
    on("[data-sekme]", (button) => encyclopedia(button.dataset.sekme));
    on("[data-tur]", (button) => {
      const scroll = list.scrollTop;
      encyclopedia(faction, button.dataset.tur);
      $("pencere").querySelector(".askerler").scrollTop = scroll;
    });
    on("#e-kapat", closeWindow);
    onEscape = closeWindow;
  }

  // ---------------------------------------------------------------- diyalog

  async function dialogue(lines) {
    const running = session;
    for (const line of lines) {
      if (running !== session) return;
      $("diyalog-resim").src = V.portrait(line.type, line.side, true);
      $("diyalog-ad").textContent = line.name;
      $("diyalog-yazi").textContent = line.text;
      $("diyalog").hidden = false;
      await new Promise((resolve) => { nextLine = resolve; });
      window.Sound.play("click");
    }
    $("diyalog").hidden = true;
    nextLine = null;
    drawButtons();
  }
  let nextLine = null;

  // ---------------------------------------------------------------- savaş pencereleri

  function weaponText(weapon) {
    const specials = weapon.specials.map((s) => E.SPECIALS[s][0]).join(", ");
    return `${E.DAMAGE[weapon.type]}${specials ? `, ${lower(specials)}` : ""}`;
  }

  function attackWindow(attacker, hex, defender) {
    const options = E.attackOptions(state, attacker, hex, defender);
    const worth = ({ sim }) => sim.dDie * 30 + (defender.hp - sim.dHp) - (attacker.hp - sim.aHp) * 0.7 - sim.aDie * 30;
    let chosen = options.reduce((best, option) => (worth(option) > worth(best) ? option : best));
    const spread = (distribution) => {
      const all = [...distribution].filter(([, p]) => p > 0.004).sort((a, b) => b[1] - a[1]);
      return all.slice(0, 7).sort((a, b) => b[0] - a[0])
        .map(([hp, p]) => `<div class="dagilim ${hp === 0 ? "olum" : ""}"><span>${hp === 0 ? "ölür" : hp}</span><i style="width:${Math.max(2, p * 100)}%"></i><span>${percent(p)}</span></div>`).join("");
    };
    const notes = (info) => (info.notes.length ? `<small>${info.notes.join(" · ")}</small>` : "");
    const card = (unit, at, right) => `<div class="taraf2 ${right ? "sag" : ""}"><img class="portre" src="${V.portrait(unit.type, unit.side)}" alt=""><div><b>${typeOf(unit).name}</b><br>${unit.hp}/${unit.maxHp} can<br><small>${E.TERRAIN[E.MAP[at]].name}, savunma %${E.defense(unit, at)}</small></div></div>`;

    return new Promise((resolve) => {
      const draw = () => {
        openWindow(`
          <h2>Saldırı</h2>
          <div class="duello">${card(attacker, hex)}<div>⚔️</div>${card(defender, defender.hex, true)}</div>
          ${options.map((option) => {
            const { weapon, reply, sim, index } = option;
            return `<button class="silahsec ${option === chosen ? "secili" : ""}" data-silah="${index}">
              <span>${weapon.name}<br><strong>${sim.a.dmg}×${sim.a.num}</strong> · %${sim.a.chance}<small>${weaponText(weapon)}</small>${notes(sim.a)}</span>
              <span class="orta">${weapon.range === "melee" ? "yakın" : "uzak"}</span>
              <span class="sag">${reply ? `${reply.name}<br><strong>${sim.d.dmg}×${sim.d.num}</strong> · %${sim.d.chance}<small>${weaponText(reply)}</small>${notes(sim.d)}` : "karşılık veremez"}</span>
            </button>`;
          }).join("")}
          <div class="sonuc">
            <div><b>Senin olası canın</b>${spread(chosen.sim.aDist)}</div>
            <div><b>Düşmanın olası canı</b>${spread(chosen.sim.dDist)}</div>
          </div>
          <div class="eylemler"><button id="s-vazgec">Vazgeç</button><button class="ana" id="s-saldir">Saldır</button></div>`);
        on("[data-silah]", (button) => {
          chosen = options[Number(button.dataset.silah)];
          draw();
        });
        const finish = (value) => {
          closeWindow();
          resolve(value);
        };
        on("#s-vazgec", () => finish(null));
        on("#s-saldir", () => finish(chosen.index));
        onEscape = () => finish(null);
        $("s-saldir").focus();
      };
      draw();
    });
  }

  function typeSummary(typeId) {
    const type = E.TYPES[typeId];
    const align = E.ALIGN[type.align];
    return `<b>${type.name}</b> · ${type.hp} can · ${type.mp} hareket · ${lower(align.name)} (${align.note})
      ${type.attacks.map((a) => `<div class="silah"><b>${a.dmg}×${a.num}</b> ${a.name} <small>(${a.range === "melee" ? "yakın" : "uzak"}, ${weaponText(a)})</small></div>`).join("")}
      ${type.abilities.map((a) => `<div class="satir"><b>${E.ABILITIES[a][0]}:</b> ${E.ABILITIES[a][1]}</div>`).join("")}
      ${[...new Set(type.attacks.flatMap((a) => a.specials))].map((s) => `<div class="satir"><b>${E.SPECIALS[s][0]}:</b> ${E.SPECIALS[s][1]}</div>`).join("")}`;
  }

  function recruitWindow(wantedHex = null) {
    if (!canAct()) return;
    const spots = E.castleHexes(state, state.side);
    if (!spots.length) {
      note(E.MAP[E.leaderOf(state, state.side).hex] === "k" ? "Kalede boş yer yok." : "Asker toplamak için önderin iç kalede olmalı.");
      return;
    }
    const side = state.sides[state.side];
    const kinds = Object.keys(sideOf(state.side).recruits);
    const veterans = state.side === 0 ? state.veterans : [];
    const price = (key) => (key.startsWith("#") ? E.RECALL_COST : E.TYPES[key].cost);
    let chosen = kinds.find((k) => price(k) <= side.gold) || kinds[0];
    const enemy = E.nearestLeader(state, state.side);
    const nearest = spots.slice().sort((a, b) => E.distance(a, enemy.hex) - E.distance(b, enemy.hex))[0];
    const hex = spots.includes(wantedHex) ? wantedHex : nearest;
    const card = (key, type, title, line) => `<button class="askersec ${key === chosen ? "secili" : ""}" data-tur="${key}" ${price(key) > side.gold ? "disabled" : ""}>
      <img src="${V.portrait(type, state.side)}" alt="">${title}<br><small>${line}</small></button>`;
    const draw = () => {
      const veteran = chosen.startsWith("#") ? veterans[Number(chosen.slice(1))] : null;
      openWindow(`
        <h2>Asker Topla</h2>
        <p>Hazinede ${side.gold} altın var, kalede ${spots.length} boş yer.</p>
        <div class="askerler">${kinds.map((k) => card(k, k, E.TYPES[k].name, `${price(k)} altın`)).join("")}</div>
        ${veterans.length ? `<p style="margin-top:12px">Önceki savaştan gazilerin:</p><div class="askerler">${veterans.map((v, i) => card(`#${i}`, v.type, v.name, `${E.TYPES[v.type].name}, ${E.RECALL_COST} altın`)).join("")}</div>` : ""}
        <div class="ayrinti">${veteran ? `<b>${veteran.name}</b>, tecrübe ${veteran.xp}/${veteran.xpMax}<br>${typeSummary(veteran.type)}` : typeSummary(chosen)}</div>
        <div class="eylemler"><button id="a-kapat">Kapat</button><button class="ana" id="a-topla" ${price(chosen) > side.gold ? "disabled" : ""}>Topla</button></div>`, kinds.length > 5);
      on("[data-tur]", (button) => {
        chosen = button.dataset.tur;
        draw();
      });
      on("#a-kapat", closeWindow);
      on("#a-topla", async () => {
        closeWindow();
        undoStack = [];
        await perform(veteran ? { type: "recruit", hex, veteran: Number(chosen.slice(1)) } : { type: "recruit", unit: chosen, hex });
        if (canAct() && E.castleHexes(state, state.side).length && kinds.some((k) => E.TYPES[k].cost <= side.gold)) recruitWindow();
      });
      onEscape = closeWindow;
    };
    draw();
  }

  function advanceWindow(unit, options) {
    openWindow(`
      <h2>${unit.name} seviye atlıyor</h2>
      <p>Hangi yoldan ilerlesin?</p>
      <div class="askerler">${options.map((k) => `<button class="askersec" data-tur="${k}"><img src="${V.portrait(k, unit.side)}" alt="">${E.TYPES[k].name}</button>`).join("")}</div>
      <div class="ayrinti">${options.map((k) => `<div style="margin-bottom:10px">${typeSummary(k)}</div>`).join("")}</div>`);
    onEscape = null;
    return new Promise((resolve) => {
      on("[data-tur]", (button) => {
        closeWindow();
        resolve(button.dataset.tur);
      });
    });
  }

  /** Kalabalık savaşın sonu: sıralama tablosu. */
  function crowdEnd() {
    const team = E.teamOf(state, state.winner);
    const won = state.sides.some((side, i) => side.controller === "human" && E.teamOf(state, i) === team);
    const took = state.sides.some((side) => side.controller === "human");
    const heroes = state.sides.map((_, i) => i).filter((i) => E.teamOf(state, i) === team).map((i) => sideOf(i).name);
    const order = state.sides.map((_, i) => i).sort((a, b) => (E.teamOf(state, b) === team) - (E.teamOf(state, a) === team) || (state.sides[a].place || 0) - (state.sides[b].place || 0));
    window.Sound.play(won || !took ? "win" : "lose");
    openWindow(`
      <h2>${won ? "Zafer!" : took ? "Yenildin" : "Savaş bitti"}</h2>
      <p><b>${heroes.join(", ")}</b> ${turnNumber()}. turda savaşı kazandı.</p>
      <table class="siralama"><tr><th></th><th>Oyuncu</th><th>Ordu</th><th>Öldürdü</th><th>Kaybetti</th><th>Hasar</th></tr>
      ${order.map((i, n) => `<tr class="${state.sides[i].controller === "human" ? "ben" : ""}"><td>${n + 1}</td><td><i style="background:${state.sides[i].color}"></i>${sideOf(i).name}</td><td>${sideOf(i).people}</td><td>${state.stats[i].kills}</td><td>${state.stats[i].losses}</td><td>${state.stats[i].damage}</td></tr>`).join("")}</table>
      <div class="eylemler"><button id="b-bak">Haritaya Bak</button><button id="b-menu">Ana Menü</button>${Net.active ? '<button class="ana" id="b-oda">Odaya Dön</button>' : ""}</div>`);
    on("#b-bak", closeWindow);
    on("#b-menu", () => {
      window.Room.leave();
      playing = false;
      mainMenu();
    });
    on("#b-oda", () => window.Room.back());
    onEscape = closeWindow;
  }

  function endWindow() {
    if (Net.active || state.sides.length > 2) {
      crowdEnd();
      return;
    }
    const humans = state.sides.filter((side) => side.controller === "human").length;
    const winner = sideOf(state.winner);
    const won = state.sides[state.winner].controller === "human";
    window.Sound.play(won ? "win" : "lose");
    const [a, b] = state.stats;
    const scenario = scenarioNow();
    const more = scenario && won && progressOf(state.campaign.id).at !== null;
    const reasons = {
      survive: "Sonuna kadar dayandın.", escort: "Kervan yerine ulaştı.", escape: "Karanlıktan sağ çıktın.", siege: "İç kale artık senin.", caravan: "Kervan yok edildi.",
      leader: `${turnNumber()}. turda ${sideOf(1 - state.winner).name} önderini kaybetti.`,
    };
    openWindow(`
      <h2>${humans === 2 ? `${winner.name} kazandı` : won ? (scenario && !more ? "Senaryo tamam!" : "Zafer!") : "Yenildin"}</h2>
      <p>${reasons[state.winReason] || ""}${more ? ` ${progressOf(state.campaign.id).veterans.length} gazin sonraki bölümde seninle.` : ""}</p>
      <div class="sayilar"><span></span><b>${sideOf(0).people}</b><b>${sideOf(1).people}</b>
        <span>Öldürdüğü birim</span><b>${a.kills}</b><b>${b.kills}</b>
        <span>Verdiği hasar</span><b>${a.damage}</b><b>${b.damage}</b></div>
      <div class="eylemler"><button id="b-bak">Haritaya Bak</button><button id="b-menu">Ana Menü</button>
        ${scenario ? `<button class="ana" id="b-sonra">${more ? "Sonraki Bölüm" : won ? "Senaryolar" : "Yeniden Dene"}</button>` : ""}</div>`);
    on("#b-bak", closeWindow);
    on("#b-menu", () => {
      playing = false;
      mainMenu();
    });
    on("#b-sonra", () => {
      const { id, at } = state.campaign;
      if (more) startScenario(id, progressOf(id).at);
      else if (won) {
        playing = false;
        mainMenu();
        campaignWindow(id);
      } else startScenario(id, at);
    });
    onEscape = closeWindow;
  }

  // ---------------------------------------------------------------- yan panel

  function note(text) {
    const line = document.createElement("div");
    line.textContent = text;
    $("gunluk").appendChild(line);
    while ($("gunluk").children.length > 6) $("gunluk").firstChild.remove();
    setTimeout(() => line.remove(), 9000);
  }

  function banner(title, subtitle = "") {
    const element = $("afis");
    element.innerHTML = `${title}<small>${subtitle}</small>`;
    element.classList.remove("acik");
    void element.offsetWidth;
    element.classList.add("acik");
  }

  const SKY = [
    ["#5b5480,#f0a56b", "14px", "#ffd08a"], ["#5e9fe0,#bfe0f5", "7px", "#fff4c2"], ["#4f8fd6,#d9e6cf", "4px", "#fff0a8"],
    ["#3d2c5e,#e0673c", "14px", "#ff9a5c"], ["#0d1433,#2a3a70", "7px", "#dfe8ff"], ["#070b20,#1c2752", "4px", "#c3d2ff"],
  ];

  function drawTop() {
    const side = viewer();
    const eco = E.economy(state, side);
    $("u-tur").textContent = `${turnNumber()}. tur`;
    $("u-tur").parentElement.style.setProperty("--renk", sideOf(state.side).color);
    $("u-tur").parentElement.title = `Sıra: ${sideOf(state.side).name}`;
    $("u-altin").textContent = state.sides[side].gold;
    $("u-gelir").textContent = `(${signed(eco.income)}/tur)`;
    $("u-koy").textContent = `${eco.villages}/${Object.keys(state.villages).length}`;
    $("u-birlik").textContent = state.units.filter((u) => u.side === side).length;
    $("u-bakim").textContent = `(bakım ${eco.upkeep})`;
    const sky = E.WEATHER[state.weather];
    $("u-hava").innerHTML = state.weatherOn && E.theme !== "magara" ? `<i>${sky.icon}</i><b>${sky.name}</b><span>${sky.note}</span>` : "";
    const scenario = scenarioNow();
    const leftTurns = state.goal.type === "survive" ? ` (${Math.max(0, state.goal.turns - (state.turn - state.firstTurn))} tur kaldı)` : "";
    $("d-tehdit").classList.toggle("secili", threatOn);
    $("u-hedef").textContent = scenario ? `Hedef: ${scenario.goalText}${leftTurns}` : "";

    const now = E.todAt(state.turn);
    const bonus = now.bonus;
    const sky6 = E.TOD.includes(now) ? SKY.map(([tones, y, glow], i) =>
      `<div class="an ${E.TOD[i] === now ? "simdi" : ""}" title="${E.TOD[i].name}" style="background:linear-gradient(${tones});--y:${y};--g:${glow}"></div>`).join("")
      : '<div class="an simdi" style="grid-column:1/-1;background:linear-gradient(#17131c,#3a3142);--y:8px;--g:#8f7bd0"></div>';
    $("saat").innerHTML = sky6
      + `<p><b>${now.name}</b> · ${bonus === 0 ? "herkes eşit" : bonus > 0 ? "düzenli +%25, kaotik −%25" : "kaotik +%25, düzenli −%25"}</p>`;
  }

  function resistText(unit) {
    return E.DAMAGE_TYPES.map((d) => {
      const value = E.resistance(unit, d);
      return value ? `${E.DAMAGE[d]} <span class="${value > 0 ? "arti" : "eksi"}">${signed(value)}%</span>` : "";
    }).filter(Boolean).join(" · ");
  }

  function drawUnitPanel() {
    const hovered = hover !== null ? visibleUnitAt(hover) : null;
    const unit = hovered || (selected !== null ? E.unitById(state, selected) : null);
    const terrain = hover !== null ? E.MAP[hover] : null;
    if (terrain) {
      const owner = state.villages[hover];
      const extra = state.chests[hover] ? " · yadigâr sandığı" : owner === undefined ? "" : owner < 0 ? " · sahipsiz" : ` · ${sideOf(owner).name}`;
      const walker = selected !== null ? E.unitById(state, selected) : null;
      const cost = walker ? E.moveCost(walker, hover) : null;
      $("arazi").textContent = `${E.TERRAIN[terrain].name}${extra}${walker ? ` · bedel ${cost >= 99 ? "girilmez" : cost}, savunma %${E.defense(walker, hover)}` : ""}`;
    } else {
      $("arazi").textContent = "\u00a0";
    }
    if (!unit) {
      $("birim").innerHTML = `<p class="bos">${isHumanTurn() ? "Birimlerinden birine tıkla ya da imleci bir birimin üstüne getir." : state.sides.length > 2 || Net.active ? `${sideOf(state.side).name} oynuyor…` : "Rakip oynuyor…"}</p>`;
      return;
    }
    const type = typeOf(unit);
    const tod = E.todModifier(state, unit);
    const ratio = unit.hp / unit.maxHp;
    const tone = ratio > 0.6 ? "#4fae48" : ratio > 0.33 ? "#d6a92a" : "#cf3e2c";
    const status = [
      unit.leader ? "önder" : "", unit.poisoned ? '<span class="eksi">zehirli</span>' : "", unit.slowed ? '<span class="eksi">yavaşlamış</span>' : "",
      unit.fury ? '<span class="arti">coşkulu</span>' : "", unit.ward ? '<span class="arti">taş deri</span>' : "",
    ].filter(Boolean).join(", ");
    const resist = resistText(unit);
    const relic = unit.relic ? E.RELICS[unit.relic] : null;
    $("birim").innerHTML = `
      <div class="kart"><img src="${V.portrait(unit.type, unit.side)}" alt="">
        <div style="flex:1"><h3>${unit.name}</h3><small>${type.name}, ${unit.level}. seviye</small>
          <small>${E.RACES[type.race].name}, ${lower(E.ALIGN[type.align].name)}${tod ? ` <span class="${tod > 0 ? "arti" : "eksi"}">${signed(tod)}%</span>` : ""}</small>
          ${status ? `<small>${status}</small>` : ""}
          <div class="cubuk" style="--r:${tone}"><div style="width:${ratio * 100}%"></div><span>Can ${unit.hp}/${unit.maxHp}</span></div>
          <div class="cubuk" style="--r:#3f84d8"><div style="width:${Math.min(100, unit.xp / unit.xpMax * 100)}%"></div><span>Tecrübe ${unit.xp}/${unit.xpMax}</span></div>
        </div></div>
      <div class="satir"><em>Hareket</em> ${unit.moves}/${unit.mp} · <em>Savunma</em> %${E.defense(unit, unit.hex)} (${lower(E.TERRAIN[E.MAP[unit.hex]].name)})</div>
      ${unit.attacks.map((a) => `<div class="silah"><b>${a.dmg}×${a.num}</b> ${a.name} <small>${a.range === "melee" ? "yakın" : "uzak"}, ${E.DAMAGE[a.type]}</small>
        ${a.specials.map((s) => `<span class="etiket" title="${E.SPECIALS[s][1]}">${E.SPECIALS[s][0]}</span>`).join(" ")}</div>`).join("")}
      ${relic ? `<div class="satir"><em>Yadigâr</em> ${relic.icon} ${relic.name}: ${relic.note}</div>` : ""}
      ${type.abilities.length ? `<div class="satir"><em>Yetenek</em> ${type.abilities.map((a) => `<span class="etiket" title="${E.ABILITIES[a][1]}">${E.ABILITIES[a][0]}</span>`).join(", ")}</div>` : ""}
      ${unit.traits.length ? `<div class="satir"><em>Huy</em> ${unit.traits.map((t) => `<span class="etiket" title="${E.TRAITS[t].note}">${E.TRAITS[t].name}</span>`).join(", ")}</div>` : ""}
      ${resist ? `<div class="satir"><em>Direnç</em> ${resist}</div>` : ""}`;
  }

  const adjacentEnemy = (unit) => E.near(unit.hex).some((h) => {
    const other = visibleUnitAt(h);
    return other && E.hostile(state, other.side, unit.side);
  });
  function idleUnits() {
    return state.units.filter((u) => u.side === state.side && ((u.moves > 0 && u.resting) || (u.attacksLeft > 0 && adjacentEnemy(u))));
  }

  function drawButtons() {
    if (!state) return;
    const active = canAct();
    const waiting = isHumanTurn() ? idleUnits().length : 0;
    $("d-asker").disabled = !active;
    $("d-geri").disabled = !active || !undoStack.length;
    $("d-sonraki").disabled = !active || !waiting;
    $("d-bitir").disabled = !active;
    $("d-bitir").textContent = active && waiting ? `Turu Bitir (${waiting})` : "Turu Bitir";
    const { power, wait, ready } = E.powerInfo(state, viewer());
    $("d-guc").hidden = !state.powers;
    $("d-guc").disabled = !active || !ready;
    $("d-guc").textContent = wait > 0 ? `${power.name} (${wait} tur)` : `✦ ${power.name}`;
    $("d-guc").title = `${power.note} (P)`;
  }

  let minimapBase = null;
  let minimapGround = null;
  function drawMinimap() {
    const canvas = $("harita");
    const g = canvas.getContext("2d");
    const { x0, z0, x1, z1 } = V.REGION;
    const sx = canvas.width / (x1 - x0);
    const sz = canvas.height / (z1 - z0);
    if (minimapGround !== V.groundCanvas()) {
      minimapGround = V.groundCanvas();
      minimapBase = document.createElement("canvas");
      minimapBase.width = canvas.width;
      minimapBase.height = canvas.height;
      const b = minimapBase.getContext("2d");
      b.drawImage(V.groundCanvas(), 0, 0, canvas.width, canvas.height);
      b.fillStyle = "rgba(40,95,125,.78)";
      for (const h of E.HEXES) {
        if (!"wdb".includes(E.MAP[h])) continue;
        b.beginPath();
        for (let i = 0; i < 6; i++) b.lineTo((V.hexX(h) - x0 + Math.cos(i * Math.PI / 3)) * sx, (V.hexZ(h) - z0 + Math.sin(i * Math.PI / 3)) * sz);
        b.fill();
      }
    }
    g.drawImage(minimapBase, 0, 0);
    if (seen) {
      g.fillStyle = "rgba(0,0,0,.5)";
      for (const h of E.HEXES) if (!seen.has(h)) g.fillRect((V.hexX(h) - x0 - 0.8) * sx, (V.hexZ(h) - z0 - 0.87) * sz, 1.55 * sx, 1.74 * sz);
    }
    g.fillStyle = `rgba(255,208,80,${0.55 + 0.35 * Math.sin(performance.now() / 260)})`;
    for (const h of state.goal.zone || []) {
      g.beginPath();
      g.arc((V.hexX(h) - x0) * sx, (V.hexZ(h) - z0) * sz, 1.05 * sx, 0, 7);
      g.fill();
    }
    for (const [h, owner] of Object.entries(state.villages)) {
      const x = (V.hexX(Number(h)) - x0) * sx;
      const z = (V.hexZ(Number(h)) - z0) * sz;
      g.fillStyle = "#14100a";
      g.fillRect(x - 4, z - 4, 8, 8);
      g.fillStyle = owner < 0 ? "#f4ecd2" : sideOf(owner).color;
      g.fillRect(x - 3, z - 3, 6, 6);
    }
    for (const unit of state.units) {
      if (!canSee(unit)) continue;
      g.beginPath();
      g.arc((V.hexX(unit.hex) - x0) * sx, (V.hexZ(unit.hex) - z0) * sz, unit.leader ? 5.5 : 4, 0, 7);
      g.fillStyle = sideOf(unit.side).color;
      g.fill();
      g.lineWidth = unit.leader ? 2 : 1;
      g.strokeStyle = unit.leader ? "#ffe28a" : "#ffffff";
      g.stroke();
    }
    const half = V.cam.dist * 0.36;
    g.strokeStyle = "rgba(255,240,200,.85)";
    g.lineWidth = 1.2;
    g.strokeRect((V.cam.x - half * 1.5 - x0) * sx, (V.cam.z - half - z0) * sz, half * 3 * sx, half * 2 * sz);
  }

  function refresh() {
    if (!state || !playing) return;
    drawTop();
    drawUnitPanel();
    drawButtons();
    drawMinimap();
    drawOverlay();
    window.Room.panel();
  }

  // ---------------------------------------------------------------- seçim

  function drawOverlay() {
    const entries = new Map();
    if (seen) for (const h of E.HEXES) if (!seen.has(h)) entries.set(h, { color: "#05080f", fill: 0.5 });
    if (threatOn) {
      for (const [h, count] of enemyThreat()) entries.set(h, { color: count > 2 ? "#d8140a" : count > 1 ? "#f04a0c" : "#f88a18", fill: Math.min(0.55, 0.24 + count * 0.09), border: 0.22 });
    }
    const unit = selected !== null ? E.unitById(state, selected) : null;
    if (unit && reached) {
      const own = unit.side === state.side && isHumanTurn();
      for (const h of E.HEXES) {
        const spot = reached.get(h);
        const open = spot && (spot.stop || h === unit.hex);
        if (own) {
          if (!open) entries.set(h, { color: "#04060c", fill: seen && !seen.has(h) ? 0.62 : 0.4 });
          else if (h !== unit.hex) entries.set(h, { color: "#fff2bf", fill: 0.04, border: 0.3 });
        } else if (open) {
          entries.set(h, { color: "#ff6a4a", fill: 0.16, border: 0.35 });
        }
      }
      for (const enemyId of targets.keys()) entries.set(E.unitById(state, enemyId).hex, { color: "#ff3b22", fill: 0.22, border: 1 });
      entries.set(unit.hex, { color: "#ffe28a", fill: 0.08, border: 0.9 });
    }
    V.setOverlay(entries);
  }

  /** Görünen düşmanların gelecek tur vurabileceği hex'ler ve kaç düşmanın yetişeceği. */
  function enemyThreat() {
    const count = new Map();
    for (const enemy of state.units) {
      if (!E.hostile(state, enemy.side, viewer()) || !canSee(enemy)) continue;
      const touched = new Set();
      for (const [hex, info] of E.reach(state, { ...enemy, moves: enemy.mp }, enemy.mp)) if (info.stop || hex === enemy.hex) E.near(hex).forEach((n) => touched.add(n));
      for (const h of touched) count.set(h, (count.get(h) || 0) + 1);
    }
    return count;
  }
  function toggleThreat() {
    if (!playing) return;
    threatOn = !threatOn;
    refresh();
  }

  function select(unitId) {
    selected = unitId;
    approach = null;
    targets = new Map();
    reached = null;
    V.setPath(null);
    $("ipucu").hidden = true;
    const unit = unitId !== null ? E.unitById(state, unitId) : null;
    if (unit) {
      const own = unit.side === state.side && isHumanTurn();
      reached = E.reach(state, unit, own ? unit.moves : unit.mp, own ? viewer() : null);
      if (own && unit.attacksLeft > 0) {
        for (const enemy of state.units) {
          if (!E.hostile(state, enemy.side, unit.side) || !canSee(enemy)) continue;
          const spots = E.near(enemy.hex).filter((h) => reached.get(h)?.stop);
          if (spots.length) targets.set(enemy.id, spots);
        }
      }
    }
    refresh();
  }

  function attackSpot(unit, enemy) {
    const spots = targets.get(enemy.id);
    if (approach !== null && spots.includes(approach)) return approach;
    if (spots.includes(unit.hex)) return unit.hex;
    const worth = (h) => E.defense(unit, h) + (E.MAP[h] === "v" ? 15 : 0) + reached.get(h).left;
    return spots.slice().sort((a, b) => worth(b) - worth(a))[0];
  }

  function onHover(hex) {
    if (hex === hover) return;
    hover = hex;
    V.setHover(hex);
    drawUnitPanel();
    const tipBox = $("ipucu");
    tipBox.hidden = true;
    V.setPath(null);
    document.body.style.cursor = "";
    if (hex === null || !canAct()) return;
    const unit = selected !== null ? E.unitById(state, selected) : null;
    const other = visibleUnitAt(hex);
    if (!unit || unit.side !== state.side) {
      if (other) document.body.style.cursor = "pointer";
      return;
    }
    if (other && targets.has(other.id)) {
      const from = attackSpot(unit, other);
      if (from !== unit.hex) V.setPath(E.pathTo(reached, from));
      document.body.style.cursor = "crosshair";
      return;
    }
    const spot = reached.get(hex);
    if (spot && spot.stop && hex !== unit.hex) {
      approach = hex;
      V.setPath(E.pathTo(reached, hex));
      document.body.style.cursor = "pointer";
      const value = E.defense(unit, hex);
      tipBox.textContent = `%${value}`;
      tipBox.style.color = value >= 60 ? "#8dea78" : value >= 40 ? "#f3dc7a" : "#ff8a70";
      const at = V.screenOf(hex, 0.3);
      tipBox.style.left = `${at.x}px`;
      tipBox.style.top = `${at.y}px`;
      tipBox.hidden = false;
    } else if (other) {
      document.body.style.cursor = "pointer";
    }
  }

  async function onClick(hex) {
    if (!playing || busy || windowOpen()) return;
    if (hex === null) {
      select(null);
      return;
    }
    const unit = selected !== null ? E.unitById(state, selected) : null;
    const other = visibleUnitAt(hex);
    const mine = unit && unit.side === state.side && isHumanTurn();
    if (mine && other && targets.has(other.id)) {
      const from = attackSpot(unit, other);
      const weapon = await attackWindow(unit, from, other);
      if (weapon === null) return;
      undoStack = [];
      select(null);
      await act({ type: "attack", id: unit.id, hex: from, target: other.id, weapon });
      return;
    }
    if (mine && !other && reached.get(hex)?.stop) {
      const before = JSON.stringify(state);
      const known = state.units.filter((u) => u.side !== state.side && canSee(u)).length;
      const id = unit.id;
      select(null);
      const events = await perform({ type: "move", id, hex });
      const revealed = state.units.filter((u) => u.side !== state.side && canSee(u)).length > known;
      // Yeni bir şey öğrenildiyse hamle geri alınamaz.
      if (revealed || events.some((e) => e.type === "chest" || e.ambushed)) undoStack = [];
      else undoStack.push(before);
      drawButtons();
      if (canAct()) {
        const moved = E.unitById(state, id);
        if (moved && (moved.moves > 0 || (moved.attacksLeft > 0 && adjacentEnemy(moved)))) select(id);
      }
      return;
    }
    if (other) {
      window.Sound.play("click");
      select(other.id === selected ? null : other.id);
      return;
    }
    if (isHumanTurn() && "ck".includes(E.MAP[hex]) && E.castleHexes(state, state.side).includes(hex)) {
      select(null);
      recruitWindow(hex);
      return;
    }
    select(null);
  }

  // ---------------------------------------------------------------- tur akışı

  /** origin: hamleyi yapan uzaktaki oyuncu; ona geri yollanmaz. */
  async function perform(action, origin = "") {
    const running = session;
    let events = [];
    if (Net.active) {
      const packet = { type: "action", action, before: digest() };
      if (Net.host) Net.broadcast(packet, origin);
      else if (state.sides[state.side].controller === "human") Net.send(packet);
    }
    busy = true;
    drawButtons();
    V.setPath(null);
    $("ipucu").hidden = true;
    try {
      events = E.apply(state, action);
      for (const event of events) {
        await show(event);
        if (running !== session) return events;
      }
      syncView();
    } catch (error) {
      console.error(error);
      note(error.message);
    } finally {
      if (running === session) busy = false;
    }
    if (running !== session) return events;
    if (state.winner === null && !Net.active) save();
    refresh();
    window.Room.settled();
    window.Tutorial.tick();
    return events;
  }

  /** Oyuncunun hamlesi: savaşı bitirdiyse sonuç ekranını da açar. */
  async function act(action) {
    const events = await perform(action);
    if (state.winner !== null) await finishGame();
    else if (!isHumanTurn()) {
      // Kendi saldırısında önderini kaybetti ya da ordusunu bıraktı: sıra ötekilere geçer.
      await runComputer();
      await startHumanTurn();
    }
    return events;
  }

  async function show(event) {
    const running = session;
    const actor = event.id !== undefined ? E.unitById(state, event.id) : null;
    switch (event.type) {
      case "move": {
        const foreign = event.side !== viewer();
        await V.playMove(event, foreign ? seen : null);
        if (event.ambushed) {
          window.Sound.play("thud");
          banner("Pusu!", "Yolda gizli düşman var");
        }
        if (event.captured && actor && canSee(actor)) note(`${actor.name} köyü ${event.previous >= 0 ? "yakıp " : ""}ele geçirdi.`);
        if (!foreign && state.fog) syncView();
        break;
      }
      case "chest":
        if (!actor || !canSee(actor)) break;
        window.Sound.play("levelup");
        if (event.relic === "gold") {
          V.floatText(event.id, "+30 altın", "level");
          note(`${actor.name} sandıkta 30 altın buldu.`);
        } else {
          const relic = E.RELICS[event.relic];
          V.floatText(event.id, `${relic.icon} ${relic.name}`, "level");
          note(`${actor.name} bir yadigâr buldu: ${relic.name} (${relic.note}).`);
        }
        await V.wait(500);
        break;
      case "recruit":
        syncView();
        if (!canSee(actor)) break;
        await V.playRecruit(event);
        note(`${actor.name} ${event.veteran ? "yeniden saflarda" : "orduya katıldı"} (${typeOf(actor).name}).`);
        break;
      case "attack":
        await V.playAttack(event);
        if (event.dead !== null) note(`${event.loser.name} öldü (${E.TYPES[event.loser.type].name}).`);
        break;
      case "raise":
        syncView();
        await V.playRaise(event.ids);
        note("Ölen, yürüyen ceset olarak ayağa kalktı.");
        break;
      case "escape":
        note(`${event.name} çıkışa ulaştı.`);
        syncView();
        break;
      case "power":
        syncView();
        banner(E.FACTIONS[state.sides[event.side].faction].power.name, sideOf(event.side).name);
        await V.playPower(event);
        if (event.raised.length) await V.playRaise(event.raised);
        break;
      case "advance": {
        if (!actor) break;
        const { controller, bot, owner } = state.sides[actor.side];
        let choice;
        if (event.options.length > 1 && controller === "human") {
          choice = await advanceWindow(actor, event.options);
          if (running !== session) return;
          if (Net.host) Net.broadcast({ type: "choice", id: event.id, choice });
          else if (Net.active) Net.send({ type: "choice", id: event.id, choice });
        } else if (event.options.length > 1 && controller === "remote" && !bot) {
          window.Room.expect(owner, event.id);
          let message = await Net.next("choice");
          while (message && (message.id !== event.id || (Net.host && message.from !== owner))) message = await Net.next("choice");
          window.Room.expect(null);
          if (running !== session) return;
          choice = message?.choice;
          if (Net.host) Net.broadcast({ type: "choice", id: event.id, choice }, owner);
        }
        for (const result of E.advance(state, event.id, choice)) {
          await V.playLevelUp(result);
          note(result.from === result.to ? `${actor.name} güçlendi: +3 can.` : `${actor.name} artık ${typeOf(actor).name}.`);
        }
        break;
      }
      case "out": {
        const fallen = sideOf(event.side);
        const mine = state.sides[event.side].controller === "human";
        syncView();
        window.Sound.play(mine ? "lose" : "win");
        banner(`${fallen.name} düştü`, event.by === null ? "" : `${sideOf(event.by).name} devirdi`);
        note(`${fallen.name} savaştan düştü, köyleri sahipsiz kaldı.`);
        refresh();
        await V.wait(1300);
        if (mine && state.winner === null) note("Önderin düştü. Savaşı izlemeye devam edebilirsin.");
        break;
      }
      case "turn":
        window.Room.turnBegan();
        if (event.weather) {
          V.setWeather(event.weather);
          note(`Hava değişti: ${E.WEATHER[event.weather].name}${E.WEATHER[event.weather].note ? ` (${E.WEATHER[event.weather].note})` : ""}.`);
        }
        V.setTod(E.TOD.indexOf(E.todAt(event.turn)));
        if (event.newDay) V.coolFires();
        if (state.fog && state.sides.every((s) => s.controller === "human")) await handOver(event.side);
        syncView();
        refresh();
        window.Sound.play("turn");
        banner(sideOf(event.side).name, `${turnNumber()}. tur · ${E.todAt(event.turn).name}`);
        for (const heal of event.heals) {
          if (!canSee(E.unitById(state, heal.id))) continue;
          if (heal.amount > 0) {
            V.floatText(heal.id, `+${heal.amount}`, "heal", 200);
            V.heal(heal.id);
          }
          else if (heal.amount < 0) V.floatText(heal.id, `−${-heal.amount} zehir`, "poison", 200);
          else V.floatText(heal.id, "zehir geçti", "heal", 200);
        }
        await V.wait(900);
        break;
      default:
    }
  }

  function handOver(side) {
    openWindow(`<h2>Sıra ${sideOf(side).name} tarafında</h2><p>Ekranı arkadaşına ver, sonra başla.</p><div class="eylemler"><button class="ana" id="o-tamam">Hazırım</button></div>`);
    $("perde").style.background = "#0a0705";
    return new Promise((resolve) => on("#o-tamam", () => {
      $("perde").style.background = "";
      closeWindow();
      resolve();
    }));
  }

  async function endTurn() {
    if (!canAct()) return;
    select(null);
    undoStack = [];
    await perform({ type: "end" });
    await runComputer();
    await startHumanTurn();
  }

  /** Canlandırmasız giderken tarayıcıya nefes aldırır; gizli sekmede zamanlayıcı gibi yavaşlamaz. */
  const breathe = () => new Promise((resolve) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => {
      port1.close();
      resolve();
    };
    port2.postMessage(0);
  });

  /** Kalabalıkta herkesin her hamlesini izlemek dakikalar sürer: yalnız birliklerimin yakınındakiler canlandırılır. */
  function worthWatching(action, actor) {
    if (state.sides.length <= 3) return true;
    if (action.type === "end") return false;
    // Oda sahibi düşmüşse ve oynayan başkaları varsa kendi izlemesiyle onları bekletmez.
    if (watching()) return action.type === "attack" && !(Net.host && state.sides.some((s) => s.controller === "remote" && !s.bot && !s.out));
    const spots = [action.hex, actor?.hex].filter((h) => h !== undefined);
    return state.units.some((u) => !E.hostile(state, u.side, viewer()) && spots.some((h) => E.distance(u.hex, h) <= 8));
  }

  async function runComputer() {
    const running = session;
    let asked = false;
    while (running === session && state.winner === null && !isHumanTurn()) {
      const side = state.sides[state.side];
      let action;
      let origin = "";
      if (side.out && side.controller === "human") {
        await perform({ type: "end" });
        continue;
      }
      if (side.controller === "remote") {
        drawUnitPanel();
        const message = await Net.next("action");
        if (!message || running !== session) return;
        // Sırası olmayanın ya da yeri bilgisayara geçenin geç kalmış hamlesi sayılmaz.
        if (message.wake || (Net.host && (message.from !== side.owner || side.bot))) continue;
        if (message.before !== digest()) {
          // Ekranlar ayrıştıysa oda sahibinin durumu geçerlidir.
          if (!asked) note("Savaş eşitleniyor…");
          if (Net.host) window.Room.resync(message.from);
          else if (!asked) Net.send({ type: "ask" });
          asked = !Net.host;
          continue;
        }
        action = message.action;
        origin = message.from || "";
      } else if (Net.active) {
        // Bilgisayarı yalnız oda sahibi düşünür; kura durumu bozulmasın diye kopya üstünde.
        const copy = JSON.parse(JSON.stringify(state));
        action = E.aiAction(copy);
        state.aiDone = copy.aiDone;
      } else {
        action = E.aiAction(state);
      }
      const actor = action.id !== undefined ? E.unitById(state, action.id) : null;
      const at = action.type === "attack" || (actor && canSee(actor)) ? action.hex ?? actor.hex : undefined;
      V.skip = !worthWatching(action, actor);
      if (at !== undefined && !V.instant && !V.isOnScreen(at)) {
        V.focus(at);
        await V.wait(260);
      }
      const quick = V.instant;
      try {
        await perform(action, origin);
      } finally {
        V.skip = false;
      }
      if (quick) await breathe();
      else if (at !== undefined) await V.wait(action.type === "attack" ? 160 : 40);
    }
    if (running === session && state.winner !== null) await finishGame();
  }

  async function startHumanTurn() {
    if (!isHumanTurn()) return;
    const leader = E.leaderOf(state, state.side);
    if (Net.active) window.Sound.play("levelup");
    if (!state.units.some((u) => u.side === state.side && V.isOnScreen(u.hex))) V.focus(leader.hex);
    refresh();
    const lines = scenarioNow()?.events[state.turn];
    if (lines && !(state.told || []).includes(state.turn)) {
      state.told = [...(state.told || []), state.turn];
      await dialogue(lines);
    }
  }

  async function finishGame() {
    if (!Net.active) localStorage.removeItem(SAVE_KEY);
    window.Room.finished();
    busy = false;
    select(null);
    const won = state.sides[state.winner].controller === "human";
    if (window.Tutorial.active) {
      window.Tutorial.finish(won);
      return;
    }
    if (state.campaign && won) {
      const { id, at } = state.campaign;
      const scenario = scenarioNow();
      await dialogue(scenario.outro);
      const progress = progressOf(id);
      for (const [flag, lines] of Object.entries(scenario.endings || {})) if (progress.flags.includes(flag)) await dialogue(lines);
      const army = [...state.units, ...(state.escaped || [])].filter((u) => u.side === 0);
      const leader = army.find((u) => u.leader);
      const kept = army.filter((u) => !u.leader && u.level > 0 && u.type !== "caravan");
      const replay = progress.at !== at;
      progress.veterans = [...kept, ...state.veterans].sort((x, y) => y.level - x.level || y.xp - x.xp).slice(0, 14);
      progress.leader = { type: leader.type, xp: leader.xp, relic: leader.relic };
      progress.gold = Math.round(Math.max(0, state.sides[0].gold) * 0.4);
      if (!progress.done.includes(at)) progress.done.push(at);
      if (!replay) {
        let next = scenario.next ?? null;
        if (next && typeof next === "object") {
          const option = await choiceWindow(next);
          progress.flags.push(option.flag);
          progress.gold += option.gold || 0;
          next = option.next;
        }
        progress.at = next;
      }
      saveProgress(id, progress);
    }
    endWindow();
  }

  function save() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    } catch (error) {
      console.warn("Kayıt yazılamadı", error);
    }
  }

  function undo() {
    if (!canAct() || !undoStack.length) return;
    state = JSON.parse(undoStack.pop());
    select(null);
    syncView();
    save();
    refresh();
  }

  function nextUnit() {
    if (!canAct()) return;
    const list = idleUnits();
    if (!list.length) return;
    const unit = list[(list.findIndex((u) => u.id === selected) + 1) % list.length];
    select(unit.id);
    V.focus(unit.hex);
  }

  async function usePower() {
    if (!canAct() || !E.powerInfo(state).ready) return;
    undoStack = [];
    select(null);
    V.focus(E.leaderOf(state, state.side).hex);
    await perform({ type: "power" });
  }

  async function enterGame(newState) {
    await loading("Harita çiziliyor…");
    session += 1;
    state = newState;
    playing = true;
    busy = false;
    undoStack = [];
    selected = null;
    reached = null;
    hover = null;
    targets = new Map();
    E.loadMap(state.map);
    window.Sound.start();
    closeWindow();
    $("anamenu").hidden = true;
    $("diyalog").hidden = true;
    $("ust").hidden = false;
    $("yan").hidden = false;
    $("gunluk").innerHTML = "";
    V.paused = false;
    V.buildWorld(state);
    syncView();
    V.cam.wantDist = 13;
    V.cam.wantPitch = 0.93;
    threatOn = false;
    V.cam.wantYaw = 0;
    V.focus((E.leaderOf(state, viewer()) || state.units[0]).hex, true);
    refresh();
    loaded();
  }

  async function begin() {
    banner(sideOf(state.side).name, `${turnNumber()}. tur · ${E.todAt(state.turn).name}`);
    await runComputer();
    await startHumanTurn();
  }

  async function startSkirmish() {
    const rivalGold = { kolay: 75, normal: 100, zor: 140 }[setup.difficulty];
    await enterGame(E.newGame({
      map: mapConfig(setup.map), difficulty: setup.difficulty, fog: setup.fog, weather: setup.weather, relics: setup.relics, powers: setup.powers,
      firstTurn: setup.anyTime ? 1 + Math.floor(Math.random() * 6) : 1,
      sides: [
        { faction: setup.factions[0], controller: "human", gold: 100 },
        { faction: setup.factions[1], controller: setup.rival, gold: setup.rival === "ai" ? rivalGold : 100 },
      ],
    }));
    await begin();
  }

  // ---------------------------------------------------------------- odadaki savaş

  /** Herkesin savaşı aynı mı: hamlelerle birlikte giden kısa özet. */
  const digest = () => state.units.reduce((sum, u) => (Math.imul(sum, 31) + u.id * 7 + u.hex * 131 + u.hp * 17 + u.xp + u.side) | 0, (state.seed + state.side * 9973 + state.turn) | 0);

  /** Kim hangi orduyu yönetiyor: kendi ordum, uzaktaki oyuncu ya da oda sahibinin bilgisayarı. */
  function reseat() {
    if (!state) return;
    const mine = isHumanTurn();
    state.sides.forEach((side) => { side.controller = side.owner === Net.me && !side.bot ? "human" : side.bot && Net.host ? "ai" : "remote"; });
    if (playing) syncView();
    refresh();
    if (mine && !isHumanTurn() && !busy) runComputer().then(startHumanTurn);
  }

  /** Oda sahibinden gelen durumu alır: savaş başlangıcı, sonradan katılma ya da eşitleme. */
  async function takeState(remote) {
    Net.flush();
    const same = playing && state && JSON.stringify(state.map) === JSON.stringify(remote.map);
    remote.sides.forEach((side) => { side.controller = side.owner === Net.me && !side.bot ? "human" : side.bot && Net.host ? "ai" : "remote"; });
    if (same) {
      session += 1;
      state = remote;
      busy = false;
      undoStack = [];
      E.loadMap(state.map);
      closeWindow();
      select(null);
      V.buildWorld(state);
      syncView();
      refresh();
    } else {
      await enterGame(remote);
      banner(sideOf(state.side).name, `${turnNumber()}. tur · ${E.todAt(state.turn).name}`);
    }
    const running = session;
    await runComputer();
    if (running === session) await startHumanTurn();
  }

  /** Oda kapandı: uzaktaki orduları bilgisayar devralır, savaş yalnız bu ekranda sürer. */
  async function goLocal() {
    state.sides.forEach((side) => {
      side.controller = side.owner === Net.me && !side.bot ? "human" : "ai";
      if (side.controller === "human") delete side.owner;
    });
    session += 1;
    busy = false;
    closeWindow();
    syncView();
    refresh();
    await runComputer();
    await startHumanTurn();
  }

  /** Tur süresi doldu. Açık seçim varsa ilkini alır, sonra turu bitirir. */
  function timeUp() {
    if (!isHumanTurn()) return;
    const option = busy && $("pencere").querySelector(".askersec[data-tur]");
    if (option && !$("perde").hidden) option.click();
    if (busy) return;
    closeWindow();
    note("Süren doldu, turun bitti.");
    endTurn();
  }

  // ---------------------------------------------------------------- kayıt yerleri

  function slotsWindow(back = closeWindow) {
    const slots = read(SLOTS_KEY, []);
    const inGame = playing && state && state.winner === null;
    const card = (slot, i) => (slot
      ? `<span><b>${slot.title}</b>${slot.line}<small>${slot.when}</small></span><span class="secim"><button data-yukle="${i}">Yükle</button>${inGame ? `<button data-yaz="${i}">Üstüne Yaz</button>` : ""}<button data-sil="${i}">Sil</button></span>`
      : `<span class="bos">Boş yer</span>${inGame ? `<span class="secim"><button data-yaz="${i}">Buraya Kaydet</button></span>` : "<span></span>"}`);
    openWindow(`<h2>Kayıtlar</h2>${Array.from({ length: 8 }, (_, i) => `<div class="kayit">${i + 1}. ${card(slots[i], i)}</div>`).join("")}<div class="eylemler"><button id="s-geri">Geri</button></div>`);
    on("[data-yaz]", (button) => {
      const scenario = scenarioNow();
      const human = Math.max(0, state.sides.findIndex((s) => s.controller === "human"));
      slots[Number(button.dataset.yaz)] = {
        title: scenario ? scenario.title : state.map.name || E.MAPS[state.map.id]?.name || "Savaş",
        line: `${sideOf(human).people} · ${turnNumber()}. tur · ${state.units.filter((u) => u.side === human).length} birim`,
        when: new Date().toLocaleString("tr-TR"), state: JSON.parse(JSON.stringify(state)),
      };
      try {
        write(SLOTS_KEY, slots);
      } catch {
        note("Kayıt yeri doldu; eski bir kaydı sil.");
      }
      slotsWindow(back);
    });
    on("[data-sil]", (button) => {
      slots[Number(button.dataset.sil)] = null;
      write(SLOTS_KEY, slots);
      slotsWindow(back);
    });
    on("[data-yukle]", (button) => resumeGame(slots[Number(button.dataset.yukle)].state));
    on("#s-geri", back);
    onEscape = back;
  }

  async function startScenario(id, at) {
    const campaign = campaignOf(id);
    const scenario = campaign.scenarios[at];
    const progress = progressOf(id);
    const factor = { kolay: 0.75, normal: 1, zor: 1.35 }[setup.difficulty];
    const { enemy } = scenario;
    const fresh = E.newGame({
      map: scenario.map, difficulty: setup.difficulty, firstTurn: scenario.firstTurn, goal: { ...scenario.goal }, campaign: { id, at }, veterans: progress.veterans.map((v) => ({ ...v })),
      sides: [
        { faction: campaign.faction, controller: "human", gold: scenario.gold[0] + (progress.gold || 0), leader: progress.leader?.type },
        { faction: enemy.faction, controller: "ai", gold: Math.round(scenario.gold[1] * factor), leaderName: enemy.leaderName, leader: enemy.leader, rampage: enemy.rampage, income: enemy.income },
      ],
    });
    const leader = E.leaderOf(fresh, 0);
    if (progress.leader) {
      leader.xp = progress.leader.xp;
      leader.relic = progress.leader.relic;
      E.refreshStats(leader);
      leader.hp = leader.maxHp;
      leader.moves = leader.mp;
    }
    const allies = [...(scenario.gifts || []), ...progress.flags.flatMap((flag) => scenario.giftsIf?.[flag] || [])];
    placeUnits(fresh, 0, allies);
    placeUnits(fresh, 1, enemy.garrison || []);
    if (enemy.rampage) {
      // Dev canavarın canı zorluğa göre değişir; altını yoktur, asker toplamaz.
      const boss = E.leaderOf(fresh, 1);
      boss.maxHp = Math.round(boss.maxHp * { kolay: 0.85, normal: 1.25, zor: 1.6 }[setup.difficulty]);
      boss.hp = boss.maxHp;
      fresh.sides[1].gold = -60;
    }
    await enterGame(fresh);
    await dialogue(scenario.intro);
    await begin();
  }

  /** Birimleri önderin çevresine, girebilecekleri en yakın boş hex'lere koyar. */
  function placeUnits(target, side, types) {
    const home = E.leaderOf(target, side).hex;
    for (const type of types) {
      const spot = E.HEXES.filter((h) => !E.unitAt(target, h) && E.MOVETYPE[E.TYPES[type].move].move[E.TERRAIN[E.MAP[h]].as][0] < 99)
        .sort((a, b) => E.distance(a, home) - E.distance(b, home))[0];
      const unit = E.createUnit(target, type, side, spot);
      if (side === 0) Object.assign(unit, { moves: unit.mp, attacksLeft: 1, resting: true });
    }
  }

  async function resumeGame(saved) {
    await enterGame(saved);
    await begin();
  }

  // ---------------------------------------------------------------- girdiler

  function bindInput() {
    const canvas = $("sahne");
    const keys = new Set();
    let press = null;
    let pointer = null;

    canvas.addEventListener("pointerdown", (event) => {
      press = { x: event.clientX, y: event.clientY, button: event.button, moved: false };
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener("pointermove", (event) => {
      pointer = { x: event.clientX, y: event.clientY };
      if (!press) return;
      const dx = event.clientX - press.x;
      const dy = event.clientY - press.y;
      if (!press.moved && Math.hypot(dx, dy) < 6) return;
      press.moved = true;
      if (press.button === 2) {
        V.cam.wantYaw -= dx * 0.006;
      } else {
        const scale = V.cam.dist * 0.00115;
        const sin = Math.sin(V.cam.yaw);
        const cos = Math.cos(V.cam.yaw);
        V.cam.wantX -= (dx * cos + dy * sin * 1.25) * scale;
        V.cam.wantZ -= (-dx * sin + dy * cos * 1.25) * scale;
      }
      press.x = event.clientX;
      press.y = event.clientY;
    });
    canvas.addEventListener("pointerup", (event) => {
      const was = press;
      press = null;
      if (!was || was.moved || !playing) return;
      if (was.button === 2) select(null);
      else if (was.button === 0) {
        const hex = V.pick(event.clientX, event.clientY);
        onHover(hex);
        onClick(hex);
      }
    });
    canvas.addEventListener("pointerleave", () => { pointer = null; });
    canvas.addEventListener("contextmenu", (event) => event.preventDefault());
    canvas.addEventListener("wheel", (event) => {
      event.preventDefault();
      V.cam.wantDist = Math.max(6, Math.min(27, V.cam.wantDist * Math.exp(event.deltaY * 0.0011)));
    }, { passive: false });
    $("diyalog").addEventListener("click", () => nextLine?.());

    $("sohbet").addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== "Escape") return;
      if (event.key === "Enter") window.Room.talk($("sohbet").value);
      event.stopPropagation();
      $("sohbet").hidden = true;
      $("sohbet").blur();
    });
    window.addEventListener("keydown", (event) => {
      if (event.target.closest?.("input, textarea, select")) return;
      if (!$("diyalog").hidden) {
        if ([" ", "Enter", "Escape"].includes(event.key) && !event.repeat) {
          event.preventDefault();
          nextLine?.();
        }
        return;
      }
      if (event.key === "Escape") {
        if (!$("perde").hidden) onEscape?.();
        else if (playing && selected !== null) select(null);
        else if (playing) pauseWindow();
        return;
      }
      if (windowOpen() || !playing || event.ctrlKey || event.metaKey || event.altKey) return;
      const key = event.key.toLocaleLowerCase("en");
      keys.add(key);
      if (event.repeat) return;
      if (key === "n") nextUnit();
      else if (key === "u") undo();
      else if (key === "r") recruitWindow();
      else if (key === "p") usePower();
      else if (key === "t") toggleThreat();
      else if (key === "g") {
        V.showGrid = !V.showGrid;
        V.grid.visible = V.showGrid;
      } else if (key === "l") V.focus((E.leaderOf(state, viewer()) || state.units[0]).hex);
      else if (key === "enter") {
        event.preventDefault();
        window.Room.chatLine();
      } else if (key === " ") {
        event.preventDefault();
        endTurn();
      }
    });
    window.addEventListener("keyup", (event) => keys.delete(event.key.toLocaleLowerCase("en")));
    window.addEventListener("blur", () => keys.clear());

    let minimapClock = 0;
    V.onFrame = (dt) => {
      const pan = V.cam.dist * dt * 0.9;
      const x = (keys.has("d") || keys.has("arrowright") ? 1 : 0) - (keys.has("a") || keys.has("arrowleft") ? 1 : 0);
      const z = (keys.has("s") || keys.has("arrowdown") ? 1 : 0) - (keys.has("w") || keys.has("arrowup") ? 1 : 0);
      V.cam.wantX += (x * Math.cos(V.cam.yaw) + z * Math.sin(V.cam.yaw)) * pan;
      V.cam.wantZ += (-x * Math.sin(V.cam.yaw) + z * Math.cos(V.cam.yaw)) * pan;
      if (keys.has("q")) V.cam.wantYaw -= dt * 1.6;
      if (keys.has("e")) V.cam.wantYaw += dt * 1.6;
      if (pointer && !press && playing && !windowOpen()) onHover(V.pick(pointer.x, pointer.y));
      minimapClock += dt;
      if (playing && minimapClock > 0.2) {
        minimapClock = 0;
        drawMinimap();
      }
    };

    const jump = (event) => {
      const box = $("harita").getBoundingClientRect();
      const { x0, z0, x1, z1 } = V.REGION;
      V.cam.wantX = x0 + (event.clientX - box.left) / box.width * (x1 - x0);
      V.cam.wantZ = z0 + (event.clientY - box.top) / box.height * (z1 - z0);
    };
    $("harita").addEventListener("pointerdown", jump);
    $("harita").addEventListener("pointermove", (event) => { if (event.buttons & 1) jump(event); });

    const bind = (name, handler) => $(name).addEventListener("click", (event) => {
      event.currentTarget.blur();
      window.Sound.play("click");
      handler();
    });
    const whenClear = (handler) => () => { if (!windowOpen()) handler(); };
    bind("d-asker", () => recruitWindow());
    bind("d-geri", undo);
    bind("d-guc", usePower);
    bind("d-tehdit", toggleThreat);
    bind("d-sonraki", nextUnit);
    bind("d-bitir", endTurn);
    bind("d-yardim", whenClear(helpWindow));
    bind("d-ansiklopedi", whenClear(() => encyclopedia(state.sides[viewer()].faction)));
    bind("d-menu", whenClear(pauseWindow));
    bind("d-ses", () => { $("d-ses").textContent = window.Sound.toggle() ? "🔇" : "🔊"; });
    bind("d-hiz", () => {
      V.speed = V.speed >= 4 ? 1 : V.speed * 2;
      $("d-hiz").textContent = `×${V.speed}`;
    });
    bind("ogut-geri", () => showTip(-1));
    bind("ogut-ileri", () => showTip(1));
  }

  const RETURN_KEY = "wesnoth2-don";
  /** Bellek dolunca ekran kartı görüntüyü bırakabilir. Önce kendiliğinden toparlar, olmazsa yenileme düğmesi çıkar. */
  function guardPicture() {
    let timer = 0;
    V.onLost = () => {
      $("yukleme-yazi").textContent = "Ekran kartı görüntüyü bıraktı, yeniden kuruluyor…";
      $("yukleme").style.display = "grid";
      clearTimeout(timer);
      timer = setTimeout(() => {
        $("yukleme-yazi").innerHTML = `Görüntü geri gelmedi. Bilgisayarın belleği dolmuş olabilir; açık başka programları kapatıp yenile.<br>${Net.active ? "Yenilersen aynı odaya geri dönersin." : playing ? "Savaşın kayıtlı, kaldığın yerden sürer." : ""}<br><br><button class="ana" id="y-yenile">Yenile</button>`;
        $("y-yenile").addEventListener("click", () => {
          if (playing && !Net.active) sessionStorage.setItem(RETURN_KEY, "1");
          location.reload();
        });
      }, 6000);
    };
    V.onRevive = () => {
      clearTimeout(timer);
      window.Menu.draw();
      if (playing) {
        syncView();
        refresh();
      }
      loaded();
    };
  }

  async function boot() {
    try {
      await loading("Ordular toplanıyor…");
      state = E.newGame({ map: { id: "taskopru" }, seed: 7, sides: [{ faction: "human", controller: "ai" }, { faction: "orc", controller: "ai" }] });
      await V.init($("sahne"));
      V.adopt(state);
      window.Menu.draw();
      guardPicture();
      V.closeUp = read(OPTIONS_KEY, { closeUp: "key" }).closeUp;
      bindInput();
      busy = false;
      tip = Math.floor(Math.random() * window.Menu.TIPS.length);
      mainMenu();
      loaded();
      const back = sessionStorage.getItem(RETURN_KEY) && localStorage.getItem(SAVE_KEY);
      sessionStorage.removeItem(RETURN_KEY);
      if (back) await resumeGame(read(SAVE_KEY));
      else await window.Room.resume();
    } catch (error) {
      console.error(error);
      $("yukleme").innerHTML = `<h1>Açılamadı</h1><p>${error.message}</p><p>Tarayıcında WebGL açık olmalı (Chrome, Edge veya Firefox güncel sürüm).</p>`;
    }
  }

  window.Game = {
    get state() { return state; }, get busy() { return busy; }, get playing() { return playing; },
    openWindow, closeWindow, on, enterGame, begin, placeUnits, mapPreview, note, read, write, MAPS_KEY, setEscape(handler) { onEscape = handler; }, get threatOn() { return threatOn; }, get selected() { return selected; },
    leave() {
      Net.flush();
      session += 1;
      playing = false;
      mainMenu();
    },
    takeState, reseat, goLocal, timeUp, digest, canSee, slotsWindow, setup, startSkirmish, startScenario, setupWindow, campaignWindow, encyclopedia, endTurn, select, onClick, refresh, mainMenu, perform, act,
  };
  boot();
})();
