// Oyuncu ile oyun arasindaki katman: menuler, secim, pencereler, tur akisi, senaryo, kayit.
(function () {
  "use strict";

  const E = window.Engine;
  const V = window.View;
  const Net = window.Net;
  const Icon = window.Icon;
  const $ = (name) => document.getElementById(name);
  const SAVE_KEY = "wesnoth2-kayit-2";
  /** Haritalar 2.0'da değişti; daha eski kayıtlar açılamaz. */
  const SAVE_VERSION = 3;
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
  const write = (key, value) => {
    localStorage.setItem(key, JSON.stringify(value));
    window.Masaustu?.flush();
  };
  /** Kalıcı ayarlar: ses, müzik, hız, kamera. */
  const options = { closeUp: "key", speed: 1, sound: true, effects: 0.7, ambience: 0.7, music: 0.6, graphics: "auto", language: (navigator.language || "tr").startsWith("tr") ? "tr" : "en", keys: {}, ...read(OPTIONS_KEY, {}) };
  // Değiştirilebilir kısayollar: işlem -> [görünen ad, varsayılan tuş]
  const KEYS = {
    next: ["Sıradaki birim", "n"], recruit: ["Asker topla", "r"], power: ["Önder gücü", "p"], undo: ["Geri al", "u"], brace: ["Savunmaya geç", "h"], end: ["Turu bitir", " "], leader: ["Öndere git", "l"], threat: ["Tehdit görünümü", "t"],
    plan: ["Planlama modu", "b"], stats: ["İstatistikler", "i"], grid: ["Izgara", "g"], chat: ["Sohbet", "enter"], turnLeft: ["Kamerayı sola döndür", "q"], turnRight: ["Kamerayı sağa döndür", "e"],
  };
  const keyOf = (action) => options.keys[action] || KEYS[action][1];
  const keyName = (key) => ({ " ": "Boşluk", enter: "Enter", tab: "Tab", arrowup: "↑", arrowdown: "↓", arrowleft: "←", arrowright: "→" }[key] || key.toLocaleUpperCase("tr"));
  const kbd = (action) => `<kbd>${keyName(keyOf(action))}</kbd>`;
  function applyOptions() {
    V.closeUp = options.closeUp;
    V.speed = [1, 2, 4].includes(options.speed) ? options.speed : 1;
    window.Sound.volume = options.effects;
    window.Sound.ambience = options.ambience;
    window.Sound.muted = !options.sound;
    if (V.graphics !== options.graphics) V.graphics = options.graphics;
    window.Music.volume = options.music;
    window.Music.muted = !options.sound;
    $("d-ses").innerHTML = Icon.svg(options.sound ? "ses" : "sessiz");
    $("d-hiz").textContent = `×${V.speed}`;
  }
  function setOption(key, value) {
    options[key] = value;
    applyOptions();
    try {
      write(OPTIONS_KEY, options);
    } catch (error) {
      console.warn("Ayar yazılamadı", error);
    }
  }
  /** PC uygulamasında dolu, tarayıcıda boş: tam ekran ve çıkış oradan gelir. */
  const App = window.Masaustu || null;
  function toggleFullscreen() {
    if (App) App.fullscreen();
    else if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.();
  }
  const campaignOf = (id) => window.Campaigns.find((c) => c.id === id);
  /** Oynanan bölümün tanımı; senaryo dışında null. */
  const scenarioNow = () => (!state.campaign ? null : state.campaign.custom ? state.campaign.scenario : campaignOf(state.campaign.id).scenarios[state.campaign.at]);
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
  /** İzlenen savaş tekrarı ya da null: {tape, at, paused, choices}. */
  let replay = null;
  /** Planlama modu ya da null: {real, steps}. Açıkken state, gerçek savaşın kopyasıdır. */
  let plan = null;
  const setup = {
    armies: [{ faction: "human", control: "human", team: 1 }, { faction: "orc", control: "ai", team: 2 }], map: "taskopru", size: "orta", difficulty: "normal",
    room: "normal", theme: "yaz", fog: false, shroud: false, weather: true, relics: true, powers: true, anyTime: false, seed: 1 + Math.floor(Math.random() * 9000),
  };

  const percent = (p) => `%${Math.round(p * 100)}`;
  const signed = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "0");
  const typeOf = (unit) => E.TYPES[unit.type];
  const turnNumber = () => state.turn - state.firstTurn + 1;
  const sideOf = (index) => {
    const { faction, color, name } = state.sides[index];
    return { ...E.FACTIONS[faction], color, name: name || E.FACTIONS[faction].name };
  };
  const isHumanTurn = () => playing && !replay && state.winner === null && state.sides[state.side].controller === "human" && !state.sides[state.side].out;
  /** Ordusu kalmamış ya da hiç olmamış biri: savaşı dışarıdan izler, her yeri görür. */
  const watching = () => Boolean(replay) || (Net.active || state.sides.length > 2) && !state.sides.some((s) => s.controller === "human" && !s.out);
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
    seen = watching() ? null : E.sight(state, viewer());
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
  /** Geri dönüşü olmayan işlerden önce sorar; vazgeçilirse önceki pencereye döner. */
  function confirmWindow(title, text, label, yes, back) {
    openWindow(`<h2>${title}</h2><p>${text}</p><div class="eylemler"><button id="q-hayir">Vazgeç</button><button class="ana" id="q-evet">${label}</button></div>`);
    on("#q-hayir", back);
    on("#q-evet", yes);
    onEscape = back;
    $("q-hayir").focus();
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
    $("ogut-yazi").textContent = text;
    $("ogut-kim").textContent = `— ${author}`;
  }

  function mainMenu() {
    closeWindow();
    V.paused = true;
    $("anamenu").hidden = false;
    for (const name of ["ust", "yan", "solust", "diyalog", "plan", "tekrar"]) $(name).hidden = true;
    window.Conquest.hide();
    window.Dungeon.hide();
    window.Music.mood("menu");
    const saved = read(SAVE_KEY);
    const chapters = window.Campaigns.reduce((sum, c) => sum + Object.keys(c.scenarios).length, 0);
    const main = [
      ...(saved?.version === SAVE_VERSION ? [["Devam Et", "yarım kalan savaşına dön", () => resumeGame(saved), true]] : []),
      ["Senaryolar", `${window.Campaigns.length} hikâye, ${chapters} bölüm`, () => campaignWindow()],
      ["Fetih", "bölge bölge bütün diyar", () => window.Conquest.open()],
      ["Zindan Seferi", "kahramanın, beş askerin, sekiz kat", () => window.Dungeon.open()],
      null,
      ["Tek Savaş", "2–8 ordu, istediğin harita", setupWindow],
      ["Hızlı Savaş", "küçük haritada on dakika: tepe, bayrak, son kalan", () => window.Modes.quick()],
      ["Canavar Avı", "bir deve karşı", () => window.Modes.hunt()],
      ["Birlikte Oyna", "arkadaşlarınla aynı savaşta", () => window.Room.entrance()],
      ["Günün Savaşı", window.Daily.note(), () => window.Daily.open()],
      null,
      ["Eğitim", "on dakikada öğren", () => window.Tutorial.start()],
    ];
    const rest = [
      ["Kendi Ordun", () => window.MyArmy.open(closeWindow)], ["Kayıtlar", () => slotsWindow()], ["Tekrarlar", () => window.Tape.window()], ["Editör", () => window.MapEditor.open()], ["Topluluk", () => window.Community.open()],
      ["Başarımlar", () => window.Awards.window()], ["Ansiklopedi", () => encyclopedia()], ["Nasıl Oynanır", () => helpWindow()], ["Ayarlar", () => settingsWindow()],
      ...(App ? [["Oyundan Çık", () => App.quit()]] : []),
    ];
    $("menu-dugmeleri").innerHTML = main.map((item) => (item ? `<button class="${item[3] ? "ana" : ""}" title="${item[1]}">${item[0]}</button>` : "<hr>")).join("");
    $("menu-alt").innerHTML = rest.map(([label]) => `<button>${label}</button>`).join("");
    const wire = (box, handlers) => $(box).querySelectorAll("button").forEach((button, i) => button.addEventListener("click", () => {
      window.Sound.start();
      window.Sound.play("click");
      handlers[i]();
    }));
    wire("menu-dugmeleri", main.filter(Boolean).map((item) => item[2]));
    wire("menu-alt", rest.map((item) => item[1]));
    showTip(0);
    window.Menu.enliven();
  }

  function settingsWindow(back = closeWindow) {
    const choice = (key, list) => `<div class="secim">${list.map(([v, label]) => `<button data-secenek="${key}" data-deger="${v}" class="${String(options[key]) === String(v) ? "secili" : ""}">${label}</button>`).join("")}</div>`;
    const slider = (key, label) => `<label class="kaydirac"><span>${label}</span><input type="range" min="0" max="100" value="${Math.round(options[key] * 100)}" data-duzey="${key}"><b>${percent(options[key])}</b></label>`;
    openWindow(`<h2>Ayarlar</h2>
      <fieldset><legend>Ses</legend>${choice("sound", [[true, "Açık"], [false, "Kapalı"]])}${slider("music", "Müzik")}${slider("effects", "Efektler")}${slider("ambience", "Çevre sesi")}</fieldset>
      <fieldset><legend>Grafik</legend>${choice("graphics", [["auto", "Otomatik"], ["dusuk", "Düşük"], ["orta", "Orta"], ["yuksek", "Yüksek"]])}<p class="aciklama" style="min-height:0">${{ auto: "Bilgisayarına göre seçer; kare hızı düşerse kendisi hafifletir.", dusuk: "Gölge ve ot yok. Zayıf bilgisayar ve eski telefonlar için.", orta: "Sade gölge, seyrek ot.", yuksek: "Tam gölge, sık ot, en keskin görüntü." }[options.graphics]}</p></fieldset>
      <fieldset><legend>Canlandırma hızı</legend>${choice("speed", [[1, "×1"], [2, "×2"], [4, "×4"]])}</fieldset>
      <fieldset><legend>Yakın plan vuruş kamerası</legend>${choice("closeUp", [["off", "Kapalı"], ["key", "Önemli anlarda"], ["always", "Her vuruşta"]])}</fieldset>
      <fieldset><legend>Dil / Language</legend>${choice("language", window.Language.list())}</fieldset>
      <fieldset><legend>Kendi oda sunucun</legend><input id="y-sunucu" maxlength="120" spellcheck="false" autocomplete="off" placeholder="oyun.alanadin.com" value="${window.Relay.own()}"><p class="aciklama" id="y-sunucu-not" style="min-height:0">Boşsa ücretsiz genel sunucular kullanılır. Oyunu kendi sunucuna kurduysan adresini yaz.</p></fieldset>
      <div class="eylemler">${App || document.fullscreenEnabled ? '<button id="y-ekran">Tam Ekran</button>' : ""}<button id="y-tus">Kısayollar</button><button class="ana" id="y-geri">Tamam</button></div>`);
    on("#y-tus", () => keysWindow(() => settingsWindow(back)));
    on("[data-secenek]", (button) => {
      const { secenek, deger } = button.dataset;
      setOption(secenek, secenek === "sound" ? deger === "true" : secenek === "speed" ? Number(deger) : deger);
      if (secenek === "language") window.Language.use(deger);
      settingsWindow(back);
    });
    $("pencere").querySelectorAll("[data-duzey]").forEach((bar) => {
      bar.addEventListener("input", () => {
        setOption(bar.dataset.duzey, Number(bar.value) / 100);
        bar.nextElementSibling.textContent = percent(options[bar.dataset.duzey]);
      });
      bar.addEventListener("change", () => { if (bar.dataset.duzey === "effects") window.Sound.play("blade"); });
    });
    $("y-sunucu").addEventListener("change", () => {
      const saved = window.Relay.choose($("y-sunucu").value);
      $("y-sunucu-not").textContent = saved === null ? "Bu bir sunucu adresi değil. Örnek: oyun.alanadin.com" : saved ? "Kaydedildi. Odalar önce bu sunucudan geçer." : "Genel sunucular kullanılacak.";
      if (saved !== null) $("y-sunucu").value = window.Relay.own();
    });
    on("#y-ekran", toggleFullscreen);
    on("#y-geri", back);
    onEscape = back;
  }

  /** Kısayolları değiştirme penceresi: satıra tıkla, yeni tuşa bas. */
  function keysWindow(back) {
    let waiting = null;
    const draw = () => {
      openWindow(`<h2>Kısayollar</h2><p>Değiştirmek istediğine tıkla, sonra yeni tuşa bas.</p>
        <div class="tuslar">${Object.entries(KEYS).map(([action, [label]]) => `<button data-tus="${action}" class="${waiting === action ? "secili" : ""}"><span>${label}</span><kbd>${waiting === action ? "…" : keyName(keyOf(action))}</kbd></button>`).join("")}</div>
        <div class="eylemler"><button id="t-ilk">Varsayılana Dön</button><button class="ana" id="t-tamam">Tamam</button></div>`);
      on("[data-tus]", (button) => {
        waiting = button.dataset.tus;
        draw();
      });
      on("#t-ilk", () => {
        setOption("keys", {});
        waiting = null;
        draw();
      });
      on("#t-tamam", finish);
      onEscape = finish;
    };
    const listen = (event) => {
      if (!waiting) return;
      event.preventDefault();
      event.stopPropagation();
      const key = event.key.toLocaleLowerCase("en");
      if (["shift", "control", "alt", "meta", "w", "a", "s", "d"].includes(key) || key.startsWith("f1")) return;
      if (key !== "escape") {
        const keys = { ...options.keys, [waiting]: key };
        // Aynı tuş başka işlemdeyse o işlem eski tuşu alır.
        const other = Object.keys(KEYS).find((action) => action !== waiting && keyOf(action) === key);
        if (other) keys[other] = keyOf(waiting);
        setOption("keys", keys);
        labelKeys();
      }
      waiting = null;
      draw();
    };
    const finish = () => {
      window.removeEventListener("keydown", listen, true);
      back();
    };
    window.addEventListener("keydown", listen, true);
    draw();
  }
  function labelKeys() {
    if (state) drawButtons();
  }

  function pauseWindow() {
    const owner = Net.host ? "Oda sahibisin: çıkarsan oda kapanır." : "Çıkarsan ordunu bilgisayar yönetir; aynı kodla dönüp geri alabilirsin.";
    openWindow(`<h2>Menü</h2><p>${Net.active ? `Oda kodu <b>${Net.code}</b>. ${owner}` : "Oyun her hamlede kendiliğinden kaydedilir."}</p>
      <div class="eylemler"><button id="p-ana">Ana Menü</button><button id="p-ayar">Ayarlar</button><button id="p-sayi">İstatistikler</button>${Net.active ? (watching() ? "" : '<button id="p-birak">Ordumu Bilgisayara Bırak</button>') : '<button id="p-kayit">Kaydet / Yükle</button>'}<button class="ana" id="p-don">Oyuna Dön</button></div>`);
    on("#p-ayar", () => settingsWindow(pauseWindow));
    on("#p-sayi", () => window.Stats.window(pauseWindow));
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

  const MAP_TONES = { t: "#a59d8e", q: "#7a4a2a", n: "#8f8678", i: "#c4e2f0", e: "#2e2824", o: "#6e675c", u: "#6d655f", y: "#6b5a7c", l: "#e2571b", g: "#6f9a45", r: "#b5925f", b: "#8a5a33", f: "#3c6a34", h: "#a58f56", m: "#8d877e", w: "#4d8a9c", d: "#1f4a63", s: "#55683a", a: "#d8c48a", v: "#f1e6c4", c: "#5e5a55", k: "#e2b13c" };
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
    const home = !playing && window.Menu.scene ? window.Menu.scene : state;
    if (home) E.adopt(home);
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
      name: "Rastgele", theme: ["yaz", "guz", "kis", "col", "magara", "lav"][Math.floor(roll(1) * 6)], ...{ kucuk: { w: 25, h: 17 }, orta: { w: 33, h: 23 }, buyuk: { w: 41, h: 27 }, dev: { w: 51, h: 33 } }[setup.size],
      seed, water: 0.15 + roll(4) * 0.4, forest: 0.25 + roll(5) * 0.3, rock: 0.25 + roll(6) * 0.35,
    };
  }

  const TEAM_LETTERS = "ABCDEFGH";
  const crowded = () => setup.armies.length > 2;
  /** Tek Savaş: 2-8 ordu, istenirse takımlar hâlinde. */
  function setupWindow() {
    const own = window.MyArmy.mine();
    const factions = Object.keys(E.FACTIONS).concat(own ? [own.key] : []);
    for (const army of setup.armies) if (!factions.includes(army.faction)) army.faction = "human";
    const colors = E.sideColors(setup.armies.map((army) => army.faction));
    const choice = (group, list) => `<div class="secim">${list.map(([value, label]) =>
      `<button data-grup="${group}" data-deger="${value}" class="${String(setup[group]) === value ? "secili" : ""}">${label}</button>`).join("")}</div>`;
    const check = (key, label, note) => `<label class="kutucuk" title="${note}"><input type="checkbox" data-kutu="${key}" ${setup[key] ? "checked" : ""}>${label}</label>`;
    const row = (army, i) => `<div class="ordu-satir" style="--renk:${colors[i]}">
      <img src="${V.portrait(E.FACTIONS[army.faction].leader, colors[i])}" alt="">
      <div class="ordu-secim">${factions.map((f) => `<button data-ordu="${i}|${f}" class="${army.faction === f ? "secili" : ""}">${Icon.crest(f, E.FACTIONS[f].color)}${E.FACTIONS[f].people}</button>`).join("")}</div>
      <button class="ordu-kim" data-kim="${i}" title="Orduyu kim yönetsin?">${army.control === "human" ? (setup.armies.findIndex((a) => a.control === "human") === i ? "Sen" : "Arkadaş") : "Bilgisayar"}</button>
      <button class="ordu-takim t${army.team}" data-takim="${i}" title="Takımını değiştir">Takım ${TEAM_LETTERS[army.team - 1]}</button>
      ${setup.armies.length > 2 ? `<button class="ordu-sil" data-cikar="${i}" title="Orduyu çıkar">${Icon.svg("carpi")}</button>` : ""}</div>`;
    const mine = E.FACTIONS[setup.armies[0].faction];
    const maps = [...Object.keys(E.MAPS), "rastgele", ...read(MAPS_KEY, []).map((_, i) => `ozel:${i}`)];
    if (!maps.includes(setup.map)) setup.map = "taskopru";
    const chosen = setup.map === "rastgele" ? "Her seferinde başka bir harita. Tekrar tıklarsan yenisi üretilir." : setup.map.startsWith("ozel:") ? "Senin haritan." : E.MAPS[setup.map].note;
    const teams = new Set(setup.armies.map((army) => army.team));
    openWindow(`
      <h2>Tek Savaş</h2>
      <div class="ordu-listesi">${setup.armies.map(row).join("")}</div>
      <div class="secim">${setup.armies.length < 8 ? '<button id="k-ekle">+ Ordu Ekle</button>' : ""}<button id="k-ordum">${own ? "Kendi Ordunu Düzenle" : "Kendi Ordunu Kur"}</button>${crowded() ? '<button id="k-tek">Herkes Tek</button><button id="k-iki">İki Takım</button>' : ""}</div>
      <p class="aciklama"><b>${mine.name}.</b> ${mine.note} <b>${mine.power.name}:</b> ${mine.power.note}</p>
      ${crowded() ? `<div class="iki"><fieldset><legend>Arazi</legend>${choice("theme", Object.entries(E.THEMES).map(([k, t]) => [k, t.name]))}</fieldset><fieldset><legend>Genişlik</legend>${choice("room", [["dar", "Dar"], ["normal", "Normal"], ["genis", "Geniş"]])}</fieldset></div>
        <div class="kalabalik-harita"><canvas width="330" height="210"></canvas><button id="k-zar">Başka Harita</button></div>`
      : `<legend>Harita</legend>
        <div class="haritalar">${maps.map((m) => `<button class="harita-sec ${setup.map === m ? "secili" : ""}" data-harita="${m}"><canvas width="150" height="100"></canvas>${mapName(m)}</button>`).join("")}</div>
        <p class="aciklama">${chosen}</p>
        ${setup.map === "rastgele" ? `<fieldset><legend>Rastgele haritanın boyu</legend>${choice("size", [["kucuk", "Küçük"], ["orta", "Orta"], ["buyuk", "Büyük"], ["dev", "Dev"]])}</fieldset>` : ""}`}
      <fieldset><legend>Zorluk</legend>${choice("difficulty", [["kolay", "Kolay"], ["normal", "Normal"], ["zor", "Zor"]])}</fieldset>
      <div>${check("powers", "Önder güçleri", "Her önderin birkaç turda bir kullandığı özel güç")}${check("weather", "Hava durumu", "Yağmur, sis, tipi ve kum fırtınası")}${check("relics", "Yadigârlar", "Haritadaki sandıklarda kalıcı eşyalar")}${check("anyTime", "Rastgele saat", "Savaş günün rastgele bir saatinde başlar")}${check("fog", "Savaş sisi", "Yalnız birliklerinin gördüğü yerleri görürsün. Bilgisayar sisten etkilenmez.")}${check("shroud", "Kara örtü", "Harita başta kapalıdır, gezdikçe açılır. Bilgisayar etkilenmez.")}</div>
      <div class="eylemler"><button id="k-geri">Geri</button><button class="ana" id="k-basla" ${teams.size < 2 ? "disabled" : ""}>${teams.size < 2 ? "En az iki takım gerekir" : "Savaşa Başla"}</button></div>`, true);
    $("pencere").querySelectorAll("[data-harita]").forEach((button) => mapPreview(button.querySelector("canvas"), mapConfig(button.dataset.harita)));
    if (crowded()) {
      setup.crowd = E.crowdMap({ players: setup.armies.length, seed: setup.seed, theme: setup.theme, room: setup.room });
      mapPreview($("pencere").querySelector(".kalabalik-harita canvas"), setup.crowd, seatKeeps().map((i) => colors[i]));
    }
    on("[data-ordu]", (button) => {
      const [i, faction] = button.dataset.ordu.split("|");
      setup.armies[Number(i)].faction = faction;
      setupWindow();
    });
    on("[data-kim]", (button) => {
      const army = setup.armies[Number(button.dataset.kim)];
      army.control = army.control === "human" ? "ai" : "human";
      setupWindow();
    });
    on("[data-takim]", (button) => {
      const army = setup.armies[Number(button.dataset.takim)];
      army.team = army.team % Math.max(2, setup.armies.length) + 1;
      setupWindow();
    });
    on("[data-cikar]", (button) => {
      setup.armies.splice(Number(button.dataset.cikar), 1);
      setup.armies.forEach((army) => { army.team = Math.min(army.team, setup.armies.length); });
      if (new Set(setup.armies.map((army) => army.team)).size < 2) setup.armies.forEach((army, i) => { army.team = i + 1; });
      setupWindow();
    });
    on("#k-ekle", () => {
      const free = factions.filter((f) => !setup.armies.some((army) => army.faction === f));
      setup.armies.push({ faction: free[0] || factions[setup.armies.length % factions.length], control: "ai", team: setup.armies.length + 1 });
      setupWindow();
    });
    on("#k-ordum", () => window.MyArmy.open(() => {
      const fresh = window.MyArmy.mine();
      setup.armies.forEach((army, i) => { if (fresh && (i === 0 || army.faction.startsWith("ozel"))) army.faction = fresh.key; });
      setupWindow();
    }));
    on("#k-tek", () => {
      setup.armies.forEach((army, i) => { army.team = i + 1; });
      setupWindow();
    });
    on("#k-iki", () => {
      setup.armies.forEach((army, i) => { army.team = 1 + (i % 2); });
      setupWindow();
    });
    on("#k-zar", () => {
      setup.seed += 1;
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
  /** Kalabalık haritada kaleler sırayla dizilidir: aynı takımın orduları yan yana düşsün. */
  const seatKeeps = () => setup.armies.map((_, i) => i).sort((a, b) => setup.armies[a].team - setup.armies[b].team || a - b);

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
      <div class="bolumler">${Object.entries(campaign.scenarios).map(([key, s]) => `<button class="bolum" data-bolum="${key}" ${open(key) ? "" : "disabled"}><img src="${V.portrait(s.image, 1)}" alt=""><span><b>${s.title}</b>${open(key) ? s.note : "Yolun buraya düşerse açılır."}</span><span>${Icon.svg(progress.at === key ? "oynat" : progress.done.includes(key) ? "tik" : "kilit")}</span></button>`).join("")}</div>
      <fieldset><legend>Zorluk</legend><div class="secim">${[["kolay", "Kolay"], ["normal", "Normal"], ["zor", "Zor"]].map(([v, label]) => `<button data-zorluk="${v}" class="${setup.difficulty === v ? "secili" : ""}">${label}</button>`).join("")}</div></fieldset>
      <div class="eylemler"><button id="c-kahraman">${Icon.svg("yildiz")} Kahraman${progress.hero?.points ? ` (${progress.hero.points})` : ""}</button><button id="c-sil">Baştan Başlat</button><button id="c-geri">Geri</button>${finished ? "" : `<button class="ana" id="c-basla">${progress.done.length ? "Devam Et" : "Başla"}</button>`}</div>`);
    on("[data-senaryo]", (button) => campaignWindow(button.dataset.senaryo));
    on("[data-zorluk]", (button) => {
      setup.difficulty = button.dataset.zorluk;
      campaignWindow(id);
    });
    on("[data-bolum]", (button) => startScenario(id, button.dataset.bolum));
    on("#c-basla", () => startScenario(id, progress.at));
    on("#c-kahraman", () => {
      const hero = window.Hero.mend(progress.hero);
      const type = progress.leader?.type || campaign.leader || E.FACTIONS[campaign.faction].leader;
      window.Hero.open(hero, { type, name: campaign.leaderName || E.FACTIONS[campaign.faction].leaderName, tone: E.FACTIONS[campaign.faction].color }, () => saveProgress(id, { ...progressOf(id), hero }), () => campaignWindow(id));
    });
    on("#c-sil", () => confirmWindow("Baştan başla", `"${campaign.name}" senaryosundaki bölümlerin, gazilerin ve altının silinir. Geri alınamaz.`, "Sil ve Başa Dön", () => {
      saveProgress(id, { at: campaign.start, done: [], flags: [], veterans: [], gold: 0 });
      campaignWindow(id);
    }, () => campaignWindow(id)));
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
        <div><b>Asker toplama</b>Önderin iç kaledeyken ${kbd("recruit")} veya boş kale hex'ine tıkla. Yeni asker ertesi tur hareket eder.</div>
        <div><b>Köyler</b>Her köy turda 2 altın verir, içindeki birimi 8 iyileştirir ve zehri atar.</div>
        <div><b>Arazi</b>İsabet şansını hedefin durduğu yer belirler. Ovada piyade %60, ormanda %50, kalede %40 vurulur. Suda savaşma.</div>
        <div><b>Gece ve gündüz</b>Düzenli birimler gündüz, kaotikler gece %25 fazla vurur; ters saatte %25 az.</div>
        <div><b>Kontrol alanı</b>Düşmanın bitişiğine girince durursun. Yan yana dizilip arkanı koru.</div>
        <div><b>Tecrübe</b>Savaşmak ve özellikle öldürmek tecrübe kazandırır. Dolunca birim seviye atlar ve tamamen iyileşir.</div>
        <div><b>Uzak hedef</b>Birimi seçip ulaşamadığı bir yere tıklarsan yola çıkar, sonraki turlarda kendi yürür. Yakında düşman görünce durur.</div>
        <div><b>Planlama</b>${kbd("plan")} ile hamlelerini önce deneyip sırala, sonra hepsini birden uygula.</div>
        <div><b>Sadık askerler</b>Senaryolarda sana katılanlar sadıktır: bakım gideri istemezler.</div>
        <div><b>Savunma</b>${kbd("brace")} ile birimin saldırmak yerine siper alır: sıradaki turuna kadar %20 az hasar yer, hücum ona iki kat vurmaz.</div>
        <div><b>Gök olayları</b>Kimi gün gökte bir işaret belirir. Ne zaman geleceği üstteki gün çizelgesinde yazar: Kanlı Ay'da gece iki kat tehlikelidir, Altın Şafak herkesi iyileştirir.</div>
        <div><b>Yiğitlik nişanı</b>İki, beş ve dokuz düşman deviren asker nişan kazanır. Künyesinden iki nişandan birini seçersin, savaştan savaşa taşır.</div>
        <div><b>Köy yapıları</b>Köyünde duran askerine sağ tıkla: değirmen altın, okçu kulesi ok, şifahane can verir. Köyü alan yapısını da alır.</div>
        <div><b>Önder gücü</b>${kbd("power")} ile kullanılır, her ordununki farklıdır, birkaç turda bir yenilenir.</div>
        <div><b>Yadigârlar</b>Parlayan sandığa giren birim kalıcı bir eşya bulur. Her birim bir eşya taşır, fazlası altın olur.</div>
        <div><b>Kahraman</b>Senaryolarda ve Fetih'te her zafer önderine bir yetenek puanı ve bir parça ganimet getirir. Puanları ağaca dağıt, eşyaları kuşan.</div>
        <div><b>Fetih</b>Diyar haritasında komşu bölgelere saldır. Sağ kalan askerlerin, altının ve kahramanın sonraki savaşa taşınır; düşmanlar da sana baskın yapabilir.</div>
        <div><b>Günün Savaşı</b>Her gün herkese aynı harita, ordu ve kura. Çabuk ve az kayıpla kazan, en iyi puanın tabloya girer.</div>
        <div><b>Hava</b>Yağmur ateşi, sis ve fırtına uzak saldırıyı zayıflatır. Üst çubukta yazar. Mağarada hep gece sayılır.</div>
        <div><b>Kamera</b>Sürükle veya <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> kaydırır, tekerlek yakınlaştırır, <kbd>Q</kbd><kbd>E</kbd> veya sağ tuşla sürükleme döndürür.</div>
        <div><b>Tehdit görünümü</b>${kbd("threat")} düşmanların gelecek tur vurabileceği yerleri boyar. Koyulaştıkça daha çok düşman yetişir.</div>
        <div><b>Görevler</b>Senaryolarda bazen kervan korur, bazen kaçar, bazen kale kuşatırsın. Hedef üst çubukta yazar; varış yeri altın ışıkla parlar.</div>
        <div><b>Kısayollar</b>${["next", "undo", "leader", "stats", "grid", "end"].map((a) => `${kbd(a)} ${lower(KEYS[a][0])}`).join(" · ")} · <kbd>Esc</kbd> bırak. Ayarlar'dan değiştirebilirsin.</div>
      </div>
      <div class="eylemler"><button class="ana" id="y-tamam">Tamam</button></div>`);
    on("#y-tamam", closeWindow);
    onEscape = closeWindow;
  }

  const MONSTERS = { people: "Diğerleri", name: "Canavarlar ve Makineler", note: "Yabanın devleri hiçbir sancağa bağlı değildir. Mancınık surlu, gemiler denizli haritalarda her orduda kurulur.", leader: "basilisk", recruits: { ogre: 1, spider: 1, lavagolem: 1, seaserpent: 1, elderdragon: 1, bonedragon: 1, caravan: 1, catapult: 1, transport: 1, warship: 1 }, power: null };
  function encyclopedia(faction = "human", chosen = null) {
    const armies = { ...E.FACTIONS, canavar: MONSTERS };
    const info = armies[faction];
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
      <div class="sekmeler">${Object.entries(armies).map(([f, i]) => `<button data-sekme="${f}" class="${f === faction ? "secili" : ""}">${i.people}</button>`).join("")}</div>
      <p class="aciklama"><b>${info.name}.</b> ${info.note}${info.power ? ` <b>${info.power.name}</b> (her ${info.power.cooldown} turda bir): ${info.power.note}` : ""}</p>
      <div class="ansik">
        <div class="askerler">${family.map((t) => `<button class="askersec ${t === type ? "secili" : ""}" data-tur="${t}"><img src="${V.portrait(t, 0)}" alt="">${E.TYPES[t].name}<br><small>${E.TYPES[t].level}. seviye</small></button>`).join("")}</div>
        <div class="ayrinti">${typeSummary(type)}
          <div class="satir"><b>Irk: ${race.name}.</b> ${race.note}</div>
          ${E.TYPES[type].adv.length ? `<div class="satir"><b>Seviye atlayınca:</b> ${E.TYPES[type].adv.map((t) => E.TYPES[t].name).join(" / ")}</div>` : ""}
          <div class="satir"><em>Direnç</em> ${resistText({ type, traits: [] }) || "yok"}</div>
          <table class="araziler"><tr><th>${table.name}</th><th>bedel</th><th>savunma</th></tr>
          ${E.GROUPS.filter((group) => group !== "block").map((group) => {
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
    const card = (unit, at, right) => `<div class="taraf2 ${right ? "sag" : ""}" style="--renk:${sideOf(unit.side).color}"><img src="${V.portrait(unit.type, unit.side, true)}" alt=""><div><b>${typeOf(unit).name}</b><span>${unit.name}${unit.brace ? ", savunmada" : ""}</span><div class="cubuk" style="--r:${unit.hp > unit.maxHp * 0.6 ? "#5fb84a" : unit.hp > unit.maxHp * 0.33 ? "#dda630" : "#dd4a34"}"><div style="width:${unit.hp / unit.maxHp * 100}%"></div></div><small>${unit.hp}/${unit.maxHp} can<br>${E.TERRAIN[E.MAP[at]].name}, savunma %${E.defense(unit, at)}</small></div></div>`;

    return new Promise((resolve) => {
      const draw = () => {
        openWindow(`
          <h2>Saldırı</h2>
          <div class="duello">${card(attacker, hex)}${card(defender, defender.hex, true)}</div>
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
    if (!canAct() || plan) return;
    const spots = E.castleHexes(state, state.side);
    const harbours = window.Field.harbours(state, state.side);
    const leader = E.leaderOf(state, state.side);
    if (!spots.length && !harbours.length) {
      note(!leader ? "Önderin kalesine dönmeden asker toplanamaz." : E.MAP[leader.hex] === "k" ? "Kalede boş yer yok." : "Asker toplamak için önderin iç kalede olmalı.");
      return;
    }
    const side = state.sides[state.side];
    const kinds = spots.length ? Object.keys(E.recruitsOf(state, state.side)) : [];
    const ships = harbours.length ? window.Field.VESSELS.map((type) => `~${type}`) : [];
    if (!kinds.length && !ships.length) {
      note("Bu savaşta asker toplanmaz.");
      return;
    }
    const veterans = state.side === 0 && spots.length ? state.veterans : [];
    const price = (key) => (key.startsWith("#") ? E.recallCost(state, state.side) : E.costOf(state, state.side, key.replace("~", "")));
    let chosen = [...kinds, ...ships].find((k) => price(k) <= side.gold) || kinds[0] || ships[0];
    const enemy = E.nearestLeader(state, state.side) || leader;
    const closest = (list) => list.slice().sort((a, b) => E.distance(a, enemy.hex) - E.distance(b, enemy.hex))[0];
    const nearest = closest(spots);
    const hex = spots.includes(wantedHex) ? wantedHex : nearest;
    const card = (key, type, title, line) => `<button class="askersec ${key === chosen ? "secili" : ""}" data-tur="${key}" ${price(key) > side.gold ? "disabled" : ""}>
      <img src="${V.portrait(type, state.side)}" alt="">${title}<br><small>${line}</small></button>`;
    const draw = () => {
      const veteran = chosen.startsWith("#") ? veterans[Number(chosen.slice(1))] : null;
      openWindow(`
        <h2>Asker Topla</h2>
        <p>Hazinede ${side.gold} altın var, kalede ${spots.length} boş yer.</p>
        ${kinds.length ? `<div class="askerler">${kinds.map((k) => card(k, k, E.TYPES[k].name, `${price(k)} altın`)).join("")}</div>` : ""}
        ${ships.length ? `<p style="margin-top:12px">Kıyıdaki köyünde kurabileceğin gemiler:</p><div class="askerler">${ships.map((k) => card(k, k.slice(1), E.TYPES[k.slice(1)].name, `${price(k)} altın`)).join("")}</div>` : ""}
        ${veterans.length ? `<p style="margin-top:12px">Önceki savaştan gazilerin:</p><div class="askerler">${veterans.map((v, i) => card(`#${i}`, v.type, v.name, `${E.TYPES[v.type].name}, ${price(`#${i}`)} altın`)).join("")}</div>` : ""}
        <div class="ayrinti">${veteran ? `<b>${veteran.name}</b>, tecrübe ${veteran.xp}/${veteran.xpMax}<br>${typeSummary(veteran.type)}` : typeSummary(chosen.replace("~", ""))}</div>
        <div class="eylemler"><button id="a-kapat">Kapat</button><button class="ana" id="a-topla" ${price(chosen) > side.gold ? "disabled" : ""}>Topla</button></div>`, kinds.length > 5);
      on("[data-tur]", (button) => {
        chosen = button.dataset.tur;
        draw();
      });
      on("#a-kapat", closeWindow);
      on("#a-topla", async () => {
        closeWindow();
        undoStack = [];
        if (chosen.startsWith("~")) {
          await perform({ type: "ship", unit: chosen.slice(1), hex: harbours.includes(wantedHex) ? wantedHex : closest(harbours) });
          return;
        }
        if (!veteran) lastRecruit = chosen;
        await perform(veteran ? { type: "recruit", hex, veteran: Number(chosen.slice(1)) } : { type: "recruit", unit: chosen, hex });
        if (canAct() && E.castleHexes(state, state.side).length && kinds.some((k) => price(k) <= side.gold)) recruitWindow();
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

  let cheered = -1;
  /** Zafer ya da yenilgi ezgisi; sonuç penceresine geri dönülünce yeniden çalmaz. */
  function cheer(won) {
    if (cheered === session) return;
    cheered = session;
    window.Music.sting(won ? "zafer" : "yenilgi");
  }

  /** Savaşın havası: canavar ya da önderin dibinde düşman varsa savaş, yoksa saate göre. */
  function mood() {
    if (state.units.some((u) => u.leader && u.rampage)) return "savas";
    const leader = E.leaderOf(state, viewer());
    const close = leader ? state.units.filter((u) => E.hostile(state, u.side, leader.side) && canSee(u) && E.distance(u.hex, leader.hex) <= 4).length : 0;
    if (close >= 2) return "savas";
    return E.todAt(state.turn).bonus < 0 ? "gece" : "gunduz";
  }

  /** Kalabalık savaşın sonu: sıralama tablosu. */
  function crowdEnd() {
    const team = E.teamOf(state, state.winner);
    const won = state.sides.some((side, i) => side.controller === "human" && E.teamOf(state, i) === team);
    const took = state.sides.some((side) => side.controller === "human");
    cheer(won || !took);
    const heroes = state.sides.map((_, i) => i).filter((i) => E.teamOf(state, i) === team).map((i) => sideOf(i).name);
    const order = state.sides.map((_, i) => i).sort((a, b) => (E.teamOf(state, b) === team) - (E.teamOf(state, a) === team) || (state.sides[a].place || 0) - (state.sides[b].place || 0));
    openWindow(`
      <h2>${won ? "Zafer!" : took ? "Yenildin" : "Savaş bitti"}</h2>
      <p>${state.mode?.kind === "av" ? `${window.Modes.BEASTS[state.mode.beast].name} ${turnNumber()}. turda ${won || !took ? "devrildi" : "bütün orduları dağıttı"}.` : `<b>${heroes.join(", ")}</b> ${turnNumber()}. turda savaşı kazandı.`}</p>
      <table class="siralama"><tr><th></th><th>Oyuncu</th><th>Ordu</th><th>Öldürdü</th><th>Kaybetti</th><th>Hasar</th></tr>
      ${order.map((i, n) => `<tr class="${state.sides[i].controller === "human" && !replay ? "ben" : ""}"><td>${n + 1}</td><td><i style="background:${state.sides[i].color}"></i>${sideOf(i).name}</td><td>${sideOf(i).people}</td><td>${state.stats[i].kills}</td><td>${state.stats[i].losses}</td><td>${state.stats[i].damage}</td></tr>`).join("")}</table>
      <div class="eylemler"><button id="b-bak">Haritaya Bak</button><button id="b-sayi">İstatistikler</button><button id="b-tekrar">Tekrarı İzle</button><button id="b-menu">Ana Menü</button>${Net.active ? '<button class="ana" id="b-oda">Odaya Dön</button>' : ""}</div>`);
    on("#b-bak", closeWindow);
    on("#b-sayi", () => window.Stats.window(crowdEnd));
    on("#b-tekrar", () => window.Tape.watchLast());
    on("#b-menu", () => {
      window.Room.leave();
      playing = false;
      mainMenu();
    });
    on("#b-oda", () => window.Room.back());
    onEscape = closeWindow;
  }

  function endWindow() {
    if (Net.active || state.campaign?.shared || (state.sides.length > 2 && !state.campaign)) {
      crowdEnd();
      return;
    }
    const humans = state.sides.filter((side) => side.controller === "human").length;
    const winner = sideOf(state.winner);
    const won = state.sides[state.winner].controller === "human" && (state.winner === 0 || !state.campaign);
    cheer(won);
    const [a, b] = [E.statsOf(state, 0), E.statsOf(state, 1)];
    const scenario = scenarioNow();
    const more = scenario && !state.campaign.custom && won && progressOf(state.campaign.id).at !== null;
    const reasons = {
      survive: "Sonuna kadar dayandın.", escort: "Kervan yerine ulaştı.", escape: "Karanlıktan sağ çıktın.", siege: "İç kale artık senin.", caravan: "Kervan yok edildi.", time: "Süre doldu, hedefe yetişemedin.", last: "Meydanda senden başka sancak kalmadı.",
      hill: `Tepede ${state.goal.need} puan toplandı.`, flag: "Bayrak kaleye getirildi.", points: "Süre doldu, puanı çok olan kazandı.",
      leader: state.mode?.kind === "av" ? `${window.Modes.BEASTS[state.mode.beast].name} ${turnNumber()}. turda ${won ? "devrildi" : "ordunu dağıttı"}.` : `${turnNumber()}. turda ${won ? sideOf(state.winner === 0 ? 1 : 0).name : sideOf(0).name} önderini kaybetti.`,
    };
    openWindow(`
      <h2>${humans === 2 ? `${winner.name} kazandı` : won ? (scenario && !more ? "Senaryo tamam!" : "Zafer!") : "Yenildin"}</h2>
      ${state.verdict ? `<p>${state.verdict}</p>` : ""}<p>${reasons[state.winReason] || ""}${more ? ` ${progressOf(state.campaign.id).veterans.length} gazin sonraki bölümde seninle.` : ""}${won && state.bonus ? ` Erken bitirdiğin için <b>+${state.bonus} altın</b>.` : ""}</p>
      <div class="sayilar"><span></span><b>${sideOf(0).people}</b><b>${sideOf(1).people}</b>
        <span>Öldürdüğü birim</span><b>${a.kills}</b><b>${b.kills}</b>
        <span>Verdiği hasar</span><b>${a.damage}</b><b>${b.damage}</b></div>
      <div class="eylemler"><button id="b-bak">Haritaya Bak</button><button id="b-sayi">İstatistikler</button><button id="b-tekrar">Tekrarı İzle</button><button id="b-menu">Ana Menü</button>
        ${state.daily !== undefined ? '<button class="ana" id="b-tablo">Puan Tablosu</button>' : ""}${scenario ? `<button class="ana" id="b-sonra">${more ? "Sonraki Bölüm" : won ? "Senaryolar" : "Yeniden Dene"}</button>` : ""}</div>`);
    on("#b-bak", closeWindow);
    on("#b-sayi", () => window.Stats.window(endWindow));
    on("#b-tekrar", () => window.Tape.watchLast());
    on("#b-menu", () => {
      playing = false;
      mainMenu();
    });
    on("#b-tablo", () => {
      const { daily } = state;
      playing = false;
      mainMenu();
      window.Daily.open(daily);
    });
    on("#b-sonra", () => {
      const { id, at } = state.campaign;
      if (more) startScenario(id, progressOf(id).at);
      else if (won) {
        playing = false;
        mainMenu();
        if (!state.campaign.custom) campaignWindow(id);
      } else startScenario(id, at);
    });
    onEscape = closeWindow;
  }

  // ---------------------------------------------------------------- savaş ekranı

  function note(text) {
    const line = document.createElement("div");
    line.textContent = text;
    $("gunluk").appendChild(line);
    while ($("gunluk").children.length > 6) $("gunluk").firstChild.remove();
    setTimeout(() => line.remove(), 9000);
  }

  function banner(title, subtitle = "", side = null) {
    const element = $("afis");
    element.innerHTML = `${side === null ? "" : Icon.crest(state.sides[side].faction, state.sides[side].color)}${title}<small>${subtitle}</small>`;
    element.classList.remove("acik");
    void element.offsetWidth;
    element.classList.add("acik");
  }

  /** Gün çizelgesi: altı nöbet altıgen altıgen dizilir, şimdiki büyüktür; gök olayı geleceği saatin üstünde durur. */
  const WATCH = [["#6a5a8f", "#f4ad78"], ["#5b9fd8", "#cfe6f2"], ["#4f97d6", "#ffe7a8"], ["#5d4580", "#ee8449"], ["#16214a", "#3b4f92"], ["#0d1536", "#25356f"]];
  const hexPath = (x, y, r) => `M${[0, 1, 2, 3, 4, 5].map((i) => `${(x + r * Math.cos(i * Math.PI / 3)).toFixed(1)} ${(y + r * Math.sin(i * Math.PI / 3)).toFixed(1)}`).join("L")}Z`;
  function dayDial() {
    const now = E.TOD.indexOf(E.todAt(state.turn));
    if (now < 0) return "";
    const omens = [state.omen, state.nextOmen].filter((omen) => omen && omen.to >= state.turn);
    const first = state.turn - now;
    let marks = "";
    const cells = E.TOD.map((tod, i) => {
      const x = 26 + i * 49.6;
      const on = i === now;
      const r = on ? 23 : 14;
      const [top, low] = WATCH[i];
      const omen = omens.find((o) => first + i >= o.from && first + i <= o.to);
      if (omen) marks += `<path d="M${x} ${25 - r - 9}l5 5-5 5-5-5z" fill="${window.Nizam.OMENS[omen.id].color}" stroke="#13161d" stroke-width="1.5"/>`;
      const night = i > 3;
      const disc = night ? `<circle cx="${x}" cy="25" r="${r * 0.42}" fill="#e6ecff"/><circle cx="${x + r * 0.2}" cy="${25 - r * 0.14}" r="${r * 0.36}" fill="${top}"/>`
        : `<circle cx="${x}" cy="${i === 0 || i === 3 ? 25 + r * 0.22 : 25}" r="${r * 0.4}" fill="${i === 3 ? "#ffcf7d" : "#fff6cf"}"/>`;
      return `<g opacity="${on ? 1 : i < now ? 0.42 : 0.86}"><title>${tod.name}</title><path d="${hexPath(x, 25, r)}" fill="url(#nobet${i})" stroke="${omen ? window.Nizam.OMENS[omen.id].color : on ? "#f0cd84" : "#8a6d3f"}" stroke-width="${on ? 2.4 : 1.3}"/>${disc}</g>`;
    });
    return `<svg class="cizelge" viewBox="0 0 300 50" aria-hidden="true"><defs>${WATCH.map(([top, low], i) => `<linearGradient id="nobet${i}" x2="0" y2="1"><stop stop-color="${top}"/><stop offset="1" stop-color="${low}"/></linearGradient>`).join("")}</defs><path d="M26 25H274" stroke="#8a6d3f" stroke-width="1.3"/>${cells.join("")}${marks}</svg>`;
  }

  /** Rengin parlaklığı, 0..1: üstündeki yazı koyu mu açık mı olsun. */
  const shineOf = (tone) => [0.3, 0.59, 0.11].reduce((sum, weight, i) => sum + weight * parseInt(tone.slice(1 + i * 2, 3 + i * 2), 16) / 255, 0);

  function drawTop() {
    const side = viewer();
    const eco = E.economy(state, side);
    const turn = sideOf(state.side);
    document.documentElement.style.setProperty("--taraf", sideOf(side).color);
    document.documentElement.style.setProperty("--taraf-yazi", shineOf(sideOf(side).color) > 0.68 ? "#1d150b" : "#ffffff");
    $("u-ordu").style.setProperty("--renk", turn.color);
    $("u-ordu").innerHTML = `${Icon.crest(state.sides[state.side].faction, turn.color)}<b>${turn.name}</b>`;
    $("u-ordu").title = `Sıra: ${turn.name}`;
    $("u-altin").textContent = state.sides[side].gold;
    $("u-gelir").textContent = `(${signed(eco.income)})`;
    $("u-koy").textContent = `${eco.villages}/${Object.keys(state.villages).length}`;
    $("u-birlik").textContent = state.units.filter((u) => u.side === side).length;
    $("u-bakim").textContent = `bakım ${eco.upkeep}`;
    const sky = E.WEATHER[state.weather];
    $("u-hava").hidden = !state.weatherOn || E.theme === "magara";
    $("u-hava").innerHTML = `${Icon.svg(state.weather)}<b>${sky.name}</b>${sky.note ? `<span>${sky.note}</span>` : ""}`;
    $("u-hava").title = `${sky.name}${sky.note ? `: ${sky.note}` : ""}`;
    const scenario = scenarioNow();
    const span = state.goal.type === "survive" ? state.goal.turns : state.goal.limit;
    const leftTurns = span ? `${Math.max(0, span - (state.turn - state.firstTurn))} tur kaldı` : "";
    const tally = () => [...new Set(state.sides.map((_, i) => E.teamOf(state, i)))].map((team) => `${sideOf(state.sides.findIndex((_, i) => E.teamOf(state, i) === team)).people} ${state.goal.points?.[team] || 0}`).join(", ");
    const goal = scenario?.goalText || state.aim || { hill: `Tepeyi tut: gün başında tepede duran puan alır, ${state.goal.need} puan kazandırır. ${state.goal.type === "hill" ? tally() : ""}`, flag: "Rakibin direğindeki bayrağı kap, kendi direğine getir.", last: `Son kalan kazanır. Fırtına ${state.goal.radius} hex'e indi, dışında kalma.` }[state.goal.type] || "";
    $("u-hedef").hidden = !goal;
    $("u-hedef").innerHTML = goal ? `${Icon.svg("bayrak")}<span>${goal}${leftTurns ? `<small>${leftTurns}</small>` : ""}</span>` : "";
    const now = E.todAt(state.turn);
    const light = window.Nizam.light(state);
    const effect = light === 0 ? '<i class="arti">alacakaranlıkçı +%25</i>'
      : `<i class="${light > 0 ? "arti" : "eksi"}">düzenli ${light > 0 ? "+" : "−"}%${Math.abs(light)}</i>, <i class="${light > 0 ? "eksi" : "arti"}">kaotik ${light > 0 ? "−" : "+"}%${Math.abs(light)}</i>`;
    const omen = state.omen && state.omen.to >= state.turn ? state.omen : state.nextOmen;
    const sign = omen ? window.Nizam.OMENS[omen.id] : null;
    const away = omen ? omen.from - state.turn : 0;
    $("saat").innerHTML = `${dayDial()}<div class="gun"><b>${turnNumber()}. tur, ${now.name}</b><span>${effect}</span></div>${sign ? `<div class="alamet" style="--r:${sign.color}" title="${sign.note}">${Icon.svg(sign.icon)}${sign.name}<small>${away > 0 ? `${away} tur sonra` : "şimdi"}</small></div>` : ""}`;
  }

  function resistText(unit) {
    return E.DAMAGE_TYPES.map((d) => {
      const value = E.resistance(unit, d);
      return value ? `${E.DAMAGE[d]} <span class="${value > 0 ? "arti" : "eksi"}">${signed(value)}%</span>` : "";
    }).filter(Boolean).join(", ");
  }

  /** İmlecin altındaki arazi: künyenin altında tek satır. */
  function drawGround() {
    const box = $("arazi");
    box.classList.toggle("bosluk", hover === null);
    if (hover === null) return;
    const terrain = E.MAP[hover];
    const statue = visibleUnitAt(hover) ? null : E.statueAt(state, hover);
    if (!watching() && !E.isKnown(state, viewer(), hover)) {
      box.textContent = "Keşfedilmemiş";
      return;
    }
    if (statue) {
      box.textContent = `Heykel: ${statue.name} (${typeOf(statue).name}). Yanına şifacı (+8) gelirse çözülür.`;
      return;
    }
    const strength = window.Field.strengthOf(state, hover);
    const owner = state.villages[hover];
    const built = window.Nizam.buildAt(state, hover);
    const chest = state.chests[hover];
    const marks = [
      chest ? (chest === "yildiz" ? "yıldız tozu" : "yadigâr sandığı") : "", owner === undefined ? "" : owner < 0 ? "sahipsiz" : sideOf(owner).name, built ? window.Nizam.BUILDS[built].name : "",
      state.fires?.[hover] ? '<span class="eksi">yanıyor</span>' : "", state.mists?.[hover] > state.turn ? "sis perdesi" : "", strength && terrain !== "b" ? `dayanıklılık ${strength}/${window.Field.STRENGTH[terrain]}` : "",
    ].filter(Boolean);
    const walker = selected !== null ? E.unitById(state, selected) : null;
    const cost = walker ? E.moveCost(walker, hover) : null;
    box.innerHTML = `<b>${E.TERRAIN[terrain].name}</b>${marks.length ? `, ${marks.join(", ")}` : ""}${walker ? `. ${cost >= 99 ? "Girilmez" : `Bedel <i>${cost}</i>, savunma <i>%${E.defense(walker, hover)}</i>`}` : ""}`;
  }

  function drawUnitPanel() {
    const hovered = hover !== null ? visibleUnitAt(hover) : null;
    const unit = hovered || (selected !== null ? E.unitById(state, selected) : null);
    drawGround();
    if (!unit) {
      $("birim").innerHTML = "";
      placeLog();
      return;
    }
    const type = typeOf(unit);
    const tod = E.todModifier(state, unit);
    const ratio = unit.hp / unit.maxHp;
    const tone = ratio > 0.6 ? "#5fb84a" : ratio > 0.33 ? "#dda630" : "#dd4a34";
    const badge = (text, kind = "") => `<span class="rozet ${kind}">${text}</span>`;
    const status = [
      unit.leader ? badge("önder") : "", unit.goal !== undefined ? badge("yolda") : "", tod ? badge(`saat ${signed(tod)}%`, tod > 0 ? "arti" : "eksi") : "", unit.brace ? badge("savunmada", "arti") : "", unit.poisoned ? badge("zehirli", "eksi") : "", unit.slowed ? badge("yavaşlamış", "eksi") : "",
      unit.fury ? badge("coşkulu", "arti") : "", unit.ward ? badge("taş deri", "arti") : "", unit.vow ? badge("yeminli", "arti") : "", unit.asleep ? badge("uyuyor", "eksi") : "", unit.aloft ? badge("havada", "arti") : "", unit.flag !== undefined ? badge("bayrak taşıyor", "arti") : "",
      state.fires?.[unit.hex] ? badge("ateşin içinde", "eksi") : "", unit.boss ? badge(`${unit.boss.phase}. evre`, "eksi") : "",
    ].join("");
    const resist = resistText(unit);
    const relic = unit.relic ? E.RELICS[unit.relic] : null;
    const abilities = E.abilitiesOf(unit);
    const gear = window.Hero.gearOf(unit);
    const { HONORS, titleOf } = window.Nizam;
    const row = (name, value) => (value ? `<div class="satir"><em>${name}</em> ${value}</div>` : "");
    const hints = (keys, book, label, hint) => keys.map((key) => `<span class="etiket" title="${hint(book[key])}">${label(book[key])}</span>`).join(", ");
    const pending = unit.due && unit.side === state.side && canAct();
    $("birim").innerHTML = `
      <div class="bust" style="--renk:${sideOf(unit.side).color}"><img src="${V.portrait(unit.type, unit.side, true)}" alt=""></div>
      <div class="kunye"><i class="kademe" title="Seviye">${unit.level}</i><h3>${unit.name}</h3>${titleOf(unit) ? `<span class="unvan" title="${unit.kills} düşman devirdi">${titleOf(unit)}</span>` : ""}</div>
      <div class="soy"><b>${type.name}</b>, ${lower(E.ALIGN[type.align].name)}</div>
      <div class="durumlar">${status}</div>
      <div class="olcu"><span>Can</span><div class="cubuk" style="--r:${tone}"><div style="width:${ratio * 100}%"></div></div><b>${unit.hp}/${unit.maxHp}</b></div>
      <div class="olcu ince" title="Tecrübe"><span>Tecrübe</span><div class="cubuk" style="--r:#b48cf0"><div style="width:${Math.min(100, unit.xp / unit.xpMax * 100)}%"></div></div><b>${unit.xp}/${unit.xpMax}</b></div>
      <div class="nitelik"><span><em>Hareket</em> <b>${unit.moves}/${unit.mp}</b></span><span title="${E.TERRAIN[E.MAP[unit.hex]].name}"><em>Savunma</em> <b>%${E.defense(unit, unit.hex)}</b></span>${unit.kills ? `<span><em>Devirdiği</em> <b>${unit.kills}</b></span>` : ""}</div>
      <div class="silahlar">${unit.attacks.map((a) => `<div class="silah">${Icon.svg(a.range === "melee" ? "kilic" : "yay")}<b>${a.dmg}×${a.num}</b><span>${a.name}</span><small>${E.DAMAGE[a.type]}${a.specials.length ? ", " : ""}${hints(a.specials, E.SPECIALS, (s) => lower(s[0]), (s) => s[1])}</small></div>`).join("")}</div>
      ${row("Nişan", hints(unit.honors || [], HONORS, (h) => h.name, (h) => h.note))}
      ${row("Yetenek", hints(abilities, E.ABILITIES, (a) => a[0], (a) => a[1]))}
      ${row("Huy", hints(unit.traits, E.TRAITS, (t) => t.name, (t) => t.note))}
      ${row("Yadigâr", relic ? `${relic.name}: ${relic.note}` : "")}
      ${row("Kuşam", gear)}
      ${row("Direnç", resist)}
      ${E.hasAbility(unit, "carrier") ? row("Ambar", `${(unit.cargo || []).map((u) => u.name).join(", ") || "boş"} (${(unit.cargo || []).length}/${window.Field.HOLD})`) : ""}
      ${pending ? `<div class="nisan"><p>${unit.kills} düşman devirdi. Bir nişan seç:</p>${unit.due.map((id) => `<button data-nisan="${id}"><b>${HONORS[id].name}</b><small>${HONORS[id].note}</small></button>`).join("")}</div>` : ""}`;
    if (pending) {
      on("[data-nisan]", (button) => act({ type: "honor", id: unit.id, pick: button.dataset.nisan }));
    }
    placeLog();
  }
  /** Günlük satırları künyenin boyuna göre yukarı çıkar. */
  function placeLog() {
    document.documentElement.style.setProperty("--kart", `${$("kart").offsetHeight}px`);
  }

  const adjacentEnemy = (unit) => E.near(unit.hex).some((h) => {
    const other = visibleUnitAt(h);
    return other && E.hostile(state, other.side, unit.side);
  });
  function idleUnits() {
    return state.units.filter((u) => u.side === state.side && !onWatch.has(u.id) && !u.brace && ((u.moves > 0 && u.resting) || (u.attacksLeft > 0 && adjacentEnemy(u))));
  }
  const canBrace = (unit) => Boolean(unit) && unit.side === state.side && unit.attacksLeft > 0 && !unit.brace && !unit.asleep;
  /** Seçili birim kalkanını kaldırır, sıradaki bekleyen seçilir. */
  async function braceUnit() {
    const unit = selected !== null ? E.unitById(state, selected) : null;
    if (!canAct() || !canBrace(unit)) return;
    await act({ type: "brace", id: unit.id });
    if (canAct() && idleUnits().length) nextUnit();
  }

  /** Petekteki düğmeler: simge, kısa ad, ipucunda uzun ad, açıklama ve tuş. */
  const deck = {};
  function putButton(name, { icon, label, title, hint = "", key = "", count = "", off = false, hidden = false, lit = false }) {
    const button = $(name);
    button.hidden = hidden;
    button.disabled = off;
    button.classList.toggle("secili", lit);
    button.innerHTML = `${Icon.svg(icon)}<span>${label}</span>${count === "" ? "" : `<em>${count}</em>`}`;
    button.setAttribute("aria-label", title);
    deck[name] = `<b>${title}</b>${key ? kbd(key) : ""}${hint ? `<br>${hint}` : ""}`;
    if ($("dugme-ad").dataset.kim === name) $("dugme-ad").innerHTML = deck[name];
  }
  function bindDeck() {
    $("dugmeler").insertAdjacentHTML("beforeend", '<div id="dugme-ad"></div>');
    const tip = $("dugme-ad");
    for (const button of document.querySelectorAll("#dugmeler .alti")) {
      button.addEventListener("pointerenter", () => {
        if (!button.disabled) window.Sound.play("hover", { gain: 0.6, echo: 0 });
        tip.dataset.kim = button.id;
        tip.innerHTML = deck[button.id] || "";
        tip.classList.add("acik");
      });
      button.addEventListener("pointerleave", () => tip.classList.remove("acik"));
    }
  }

  function drawButtons() {
    if (!state) return;
    const active = canAct();
    const waiting = isHumanTurn() ? idleUnits().length : 0;
    const { power, wait, ready } = E.powerInfo(state, viewer());
    const book = state.sides[viewer()];
    const unit = selected !== null ? E.unitById(state, selected) : null;
    putButton("d-guc", { icon: "guc", label: "Güç", title: power.name, hint: power.note, key: "power", count: wait > 0 ? wait : "", off: !active || !ready, hidden: !state.powers });
    putButton("d-buyu", { icon: "kitap", label: "Büyü", title: "Büyü Kitabı", hint: `${book.mana ?? 0} büyü gücün var.`, count: book.mana ?? 0, off: !active || Boolean(plan), hidden: !book.spells?.length });
    // Zindanda ve Son Kalan'da asker toplanmaz.
    putButton("d-asker", { icon: "asker", label: "Asker", title: "Asker topla", key: "recruit", off: !active, hidden: book.recruits?.length === 0 && !state.veterans.length });
    putButton("d-savun", { icon: "kalkan", label: "Savun", title: "Savunmaya geç", hint: "Seçili birim bu tur saldırmaz; sıradaki turuna kadar %20 az hasar alır, hücum ona iki kat vurmaz.", key: "brace", off: !active || !canBrace(unit) });
    putButton("d-sonraki", { icon: "sonraki", label: "Sıradaki", title: "Sıradaki birim", key: "next", count: waiting || "", off: !active || !waiting });
    // Odada hamle herkese gitmiştir, geri alınamaz.
    putButton("d-geri", { icon: "geri", label: "Geri al", title: "Son hamleyi geri al", key: "undo", off: !active || !(plan ? plan.steps.length : undoStack.length), hidden: Net.active && !plan });
    putButton("d-plan", { icon: "plan", label: plan ? "Bırak" : "Planla", title: plan ? "Planı bırak" : "Planlama modu", hint: "Hamleleri önce kâğıt üstünde dene, sonra birden uygula.", key: "plan", off: !plan && !active, lit: Boolean(plan) });
    putButton("d-tehdit", { icon: "goz", label: "Tehdit", title: "Tehdit görünümü", hint: "Düşmanın sıradaki turda vurabileceği yerler.", key: "threat", lit: threatOn });
    const shown = [...document.querySelectorAll("#dugmeler .alti")].filter((button) => !button.hidden);
    shown.forEach((button, i) => {
      button.style.setProperty("--i", i);
      button.style.setProperty("--a", i % 2);
    });
    $("dugmeler").style.setProperty("--kac", shown.length);
    $("d-bitir").disabled = !active;
    $("d-bitir").title = keyName(keyOf("end"));
    $("d-bitir").innerHTML = `${Icon.svg(isHumanTurn() ? "tik" : "tur")}<span>${isHumanTurn() ? "Turu Bitir" : "Bekle"}</span>${active && waiting ? `<small>${waiting} bekliyor</small>` : !isHumanTurn() && !watching() && state.winner === null ? "<small>Boşluk: hızlı</small>" : ""}`;
    $("plan").hidden = !plan;
    if (plan) $("plan-yazi").textContent = plan.steps.length ? `${plan.steps.length} hamle sırada` : "Birimlerini oynat, hamleler sıraya girer.";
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
      for (const h of E.HEXES) {
        if (!"wdbl".includes(E.MAP[h])) continue;
        b.fillStyle = E.MAP[h] === "b" ? "#a8845a" : E.MAP[h] === "l" ? "#e2571b" : E.MAP[h] === "d" ? "rgba(24,66,98,.85)" : "rgba(52,112,140,.8)";
        b.beginPath();
        for (let i = 0; i < 6; i++) b.lineTo((V.hexX(h) - x0 + Math.cos(i * Math.PI / 3)) * sx, (V.hexZ(h) - z0 + Math.sin(i * Math.PI / 3)) * sz);
        b.fill();
      }
    }
    g.drawImage(minimapBase, 0, 0);
    if (seen) {
      g.fillStyle = "rgba(0,0,0,.5)";
      const side = viewer();
      for (const h of E.HEXES) {
        if (seen.has(h)) continue;
        g.fillStyle = E.isKnown(state, side, h) ? "rgba(0,0,0,.5)" : "#0d0a08";
        g.fillRect((V.hexX(h) - x0 - 0.8) * sx, (V.hexZ(h) - z0 - 0.87) * sz, 1.55 * sx, 1.74 * sz);
      }
    }
    g.fillStyle = `rgba(255,208,80,${0.55 + 0.35 * Math.sin(performance.now() / 260)})`;
    for (const h of state.goal.zone || []) {
      g.beginPath();
      g.arc((V.hexX(h) - x0) * sx, (V.hexZ(h) - z0) * sz, 1.05 * sx, 0, 7);
      g.fill();
    }
    for (const [h, owner] of Object.entries(state.villages)) {
      if (seen && !E.isKnown(state, viewer(), Number(h))) continue;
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
    if (state.winner === null) window.Music.mood(mood());
  }

  // ---------------------------------------------------------------- seçim

  function drawOverlay() {
    const entries = new Map();
    if (threatOn) {
      for (const [h, count] of enemyThreat()) entries.set(h, { color: count > 2 ? "#d8140a" : count > 1 ? "#f04a0c" : "#f88a18", fill: Math.min(0.55, 0.24 + count * 0.09), border: 0.22 });
    }
    const unit = selected !== null ? E.unitById(state, selected) : null;
    if (unit && reached) {
      const own = unit.side === state.side && isHumanTurn();
      for (const h of E.HEXES) {
        const spot = reached.get(h);
        const open = spot && (spot.stop || h === unit.hex);
        if (seen && !E.isKnown(state, viewer(), h)) continue;
        if (own) {
          if (!open) entries.set(h, { color: "#04060c", fill: 0.36 });
          else if (h !== unit.hex) entries.set(h, { color: "#fff2bf", fill: 0.04, border: 0.3 });
        } else if (open) {
          entries.set(h, { color: "#ff6a4a", fill: 0.16, border: 0.35 });
        }
      }
      for (const enemyId of targets.keys()) entries.set(E.unitById(state, enemyId).hex, { color: "#ff3b22", fill: 0.22, border: 1 });
      entries.set(unit.hex, { color: "#ffe28a", fill: 0.08, border: 0.9 });
      if (own && unit.goal !== undefined) entries.set(unit.goal, { color: "#8fd0ff", fill: 0.3, border: 1 });
      for (const [h, work] of works) if (!entries.has(h) || entries.get(h).border !== 1) entries.set(h, { color: work.type === "board" ? "#8fd0ff" : "#ff9a2a", fill: 0.22, border: 1 });
    }
    if (aim) for (const h of aim.valid) entries.set(h, { color: aim.tone, fill: 0.2, border: 0.9 });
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

  // Seçili birimin savaş dışında yapabilecekleri: hex -> eylem (kapıya vurmak, gülle atmak, gemiye binmek).
  let works = new Map();
  // Hedef bekleyen iş (büyü ya da gemiden indirme): { valid, run, tone }.
  let aim = null;
  function takeAim(valid, run, tone, text) {
    select(null);
    if (!valid.size) {
      note("Uygun hedef yok.");
      return;
    }
    aim = { valid, run, tone };
    note(`${text} Vazgeçmek için Esc.`);
    drawOverlay();
  }
  function findWorks(unit) {
    works = new Map();
    const shooter = E.hasAbility(unit, "bombard") && unit.moves === unit.mp && unit.attacksLeft > 0;
    const fits = (h) => E.distance(h, unit.hex) >= 2 && E.distance(h, unit.hex) <= 4;
    if (shooter) for (const enemy of state.units) if (E.hostile(state, enemy.side, unit.side) && canSee(enemy) && fits(enemy.hex)) works.set(enemy.hex, { type: "bombard", id: unit.id, at: enemy.hex });
    const spotFor = (h) => (E.distance(h, unit.hex) === 1 ? unit.hex : E.near(h).filter((n) => reached.get(n)?.stop).sort((a, b) => E.defense(unit, b) - E.defense(unit, a) || reached.get(b).left - reached.get(a).left)[0]);
    if (unit.attacksLeft > 0) for (const h of E.HEXES) {
      if (!window.Field.STRENGTH[E.MAP[h]] || works.has(h) || visibleUnitAt(h) || !window.Field.wreckable(state, unit.side, h)) continue;
      if (E.MAP[h] === "b" && !E.hasAbility(unit, "siege")) continue;
      if (shooter && fits(h) && E.MAP[h] !== "b") works.set(h, { type: "bombard", id: unit.id, at: h });
      else if (window.Field.wreckPower(unit, E.MAP[h])) {
        const spot = spotFor(h);
        if (spot !== undefined) works.set(h, { type: "wreck", id: unit.id, hex: spot, at: h });
      }
    }
    for (const ship of state.units) {
      if (ship.side !== unit.side || ship.id === unit.id || !E.hasAbility(ship, "carrier")) continue;
      const spot = spotFor(ship.hex);
      const action = { type: "board", id: unit.id, hex: spot, ship: ship.id };
      if (spot !== undefined && !E.problem(state, action)) works.set(ship.hex, action);
    }
  }

  function select(unitId) {
    selected = unitId;
    approach = null;
    aim = null;
    works = new Map();
    targets = new Map();
    reached = null;
    V.setPath(null);
    $("ipucu").hidden = true;
    const unit = unitId !== null ? E.unitById(state, unitId) : null;
    if (unit) {
      if (!busy) window.Sound.gear(typeOf(unit));
      const own = unit.side === state.side && isHumanTurn();
      reached = E.reach(state, unit, own ? unit.moves : unit.mp, own ? viewer() : null);
      if (own && unit.attacksLeft > 0) {
        for (const enemy of state.units) {
          if (!E.hostile(state, enemy.side, unit.side) || !canSee(enemy)) continue;
          const spots = E.near(enemy.hex).filter((h) => reached.get(h)?.stop);
          if (spots.length) targets.set(enemy.id, spots);
        }
      }
      if (own && !plan) findWorks(unit);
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
    if (aim) {
      document.body.style.cursor = aim.valid.has(hex) ? "crosshair" : "not-allowed";
      return;
    }
    if (unit && works.has(hex) && !(other && targets.has(other.id))) {
      const work = works.get(hex);
      document.body.style.cursor = work.type === "board" ? "pointer" : "crosshair";
      if (work.hex !== undefined && work.hex !== unit.hex) V.setPath(E.pathTo(reached, work.hex));
      const strength = window.Field.strengthOf(state, hex);
      tipBox.textContent = work.type === "board" ? "gemiye bin" : work.type === "wreck" ? `yık: ${window.Field.wreckPower(unit, E.MAP[hex])}/${strength}` : other ? `gülle: %${Math.max(35, 100 - E.defense(other, hex))}` : `gülle: 30/${strength}`;
      tipBox.style.color = "#ffd08a";
      const at = V.screenOf(hex, 0.6);
      tipBox.style.left = `${at.x}px`;
      tipBox.style.top = `${at.y}px`;
      tipBox.hidden = false;
      return;
    }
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
    } else {
      // Bu tur yetişilmeyen yer: yol ve kaç tur süreceği.
      const way = E.route(state, unit, hex, viewer());
      if (!way) return;
      V.setPath(way.path);
      document.body.style.cursor = "pointer";
      tipBox.textContent = `${way.turns} tur`;
      tipBox.style.color = "#a8d8ff";
      const at = V.screenOf(hex, 0.3);
      tipBox.style.left = `${at.x}px`;
      tipBox.style.top = `${at.y}px`;
      tipBox.hidden = false;
    }
  }

  async function onClick(hex) {
    if (!playing || busy || windowOpen()) return;
    if (hex === null) {
      select(null);
      return;
    }
    if (aim) {
      const { valid, run } = aim;
      select(null);
      if (valid.has(hex)) await run(hex);
      return;
    }
    const unit = selected !== null ? E.unitById(state, selected) : null;
    const other = visibleUnitAt(hex);
    const mine = unit && unit.side === state.side && isHumanTurn();
    if (mine && works.has(hex) && !(other && targets.has(other.id))) {
      const action = works.get(hex);
      undoStack = [];
      select(null);
      await act(action);
      return;
    }
    if (mine && other && targets.has(other.id)) {
      const from = attackSpot(unit, other);
      const weapon = await attackWindow(unit, from, other);
      if (weapon === null) return;
      undoStack = [];
      select(null);
      await act({ type: "attack", id: unit.id, hex: from, target: other.id, weapon });
      return;
    }
    if (mine && !other && !reached.get(hex)?.stop && E.route(state, unit, hex, viewer())) {
      window.Sound.play("click");
      select(null);
      if (!plan) unit.goal = hex;
      const step = E.stepToward(state, unit, hex, viewer());
      if (step !== null && step !== unit.hex) await act({ type: "move", id: unit.id, hex: step });
      if (!plan) {
        undoStack = [];
        note(`${unit.name} yola çıktı; sonraki turlarda kendi yürüyecek.`);
      }
      refresh();
      return;
    }
    if (mine && !other && reached.get(hex)?.stop) {
      const before = JSON.stringify(state);
      const tapeLength = window.Tape.length;
      delete unit.goal;
      const known = state.units.filter((u) => u.side !== state.side && canSee(u)).length;
      const id = unit.id;
      select(null);
      const events = await perform({ type: "move", id, hex });
      const revealed = state.units.filter((u) => u.side !== state.side && canSee(u)).length > known;
      // Yeni bir şey öğrenildiyse hamle geri alınamaz.
      if (plan) undoStack = [];
      else if (Net.active || revealed || events.some((e) => e.type === "chest" || e.ambushed)) undoStack = [];
      else undoStack.push([before, tapeLength]);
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

  // ---------------------------------------------------------------- sağ tık menüsü

  // Nöbete bırakılan birim bu tur "sıradaki" sayılmaz; yalnız bu ekranda tutulur.
  let onWatch = new Set();
  let lastRecruit = null;

  function renameWindow(unit) {
    openWindow(`<h2>Adını değiştir</h2><input id="a-ad" maxlength="18" autocomplete="off" style="width:100%"><div class="eylemler"><button id="a-vazgec">Vazgeç</button><button class="ana" id="a-tamam">Tamam</button></div>`);
    $("a-ad").value = unit.name;
    const finish = () => {
      const name = $("a-ad").value.replace(/[<>"'&`]/g, "").trim();
      if (name) unit.name = name;
      closeWindow();
      save();
      refresh();
    };
    on("#a-vazgec", closeWindow);
    on("#a-tamam", finish);
    $("a-ad").addEventListener("keydown", (event) => { if (event.key === "Enter") finish(); });
    $("a-ad").focus();
    $("a-ad").select();
    onEscape = closeWindow;
  }

  /** Tıklanan yere göre satırları toplar: önce o yere özel olanlar, sonra her zaman işe yarayanlar. */
  function contextMenu(hex, x, y) {
    if (!playing || windowOpen()) return;
    const active = canAct();
    const unit = hex === null ? null : visibleUnitAt(hex);
    const walker = selected !== null ? E.unitById(state, selected) : null;
    const mover = active && walker && walker.side === state.side ? walker : null;
    const known = hex !== null && (watching() || E.isKnown(state, viewer(), hex));
    const key = (action) => keyName(keyOf(action));
    const rows = [];
    if (mover && unit && targets.has(unit.id)) rows.push({ label: "Saldır…", run: () => onClick(hex) });
    if (mover && !unit && known && hex !== null) {
      if (reached.get(hex)?.stop) rows.push({ label: "Buraya Git", run: () => onClick(hex) });
      else {
        const way = E.route(state, mover, hex, viewer());
        if (way) rows.push({ label: `Buraya Yola Çık (${way.turns} tur)`, run: () => onClick(hex) });
      }
    }
    if (unit) {
      const own = unit.side === state.side && active;
      if (unit.id !== selected) rows.push({ label: own ? "Seç" : "Nereye Yetişir?", run: () => select(unit.id) });
      if (own && unit.goal !== undefined) rows.push({ label: "Yolculuğu Bırak", run: () => { delete unit.goal; refresh(); } });
      if (own && !plan && canBrace(unit)) rows.push({ label: "Savunmaya Geç", key: key("brace"), run: () => act({ type: "brace", id: unit.id }) });
      if (own && !plan && unit.due) for (const id of unit.due) rows.push({ label: `Nişan: ${window.Nizam.HONORS[id].name} (${window.Nizam.HONORS[id].note})`, run: () => act({ type: "honor", id: unit.id, pick: id }) });
      if (own && !plan && state.villages[unit.hex] === state.side && !window.Nizam.buildAt(state, unit.hex)) rows.push({ label: "Köye Yapı Kur…", run: () => buildWindow(unit.hex) });
      if (own && !unit.leader && (unit.moves > 0 || unit.attacksLeft > 0)) {
        rows.push(onWatch.has(unit.id) ? { label: "Nöbetten Al", run: () => { onWatch.delete(unit.id); refresh(); } } : { label: "Bu Tur Nöbette Kalsın", run: () => { onWatch.add(unit.id); select(null); } });
      }
      rows.push({ label: "Birimin Sayfası", run: () => encyclopedia(Object.keys(E.FACTIONS).find((f) => [E.FACTIONS[f].leader, ...Object.keys(E.FACTIONS[f].recruits)].some((t) => familyOf(t).includes(unit.type))) || "canavar", unit.type) });
      if (own && !Net.active) rows.push({ label: "Adını Değiştir", run: () => renameWindow(unit) });
    }
    if (active && !plan && !unit && known && hex !== null && E.castleHexes(state, state.side).includes(hex)) {
      const again = lastRecruit && Object.keys(E.recruitsOf(state, state.side)).includes(lastRecruit) ? lastRecruit : null;
      const price = again ? E.costOf(state, state.side, again) : 0;
      if (again) rows.push({ label: `${E.TYPES[again].name} Topla (${price} altın)`, off: state.sides[state.side].gold < price ? "Altın yetmiyor." : false, run: () => { undoStack = []; act({ type: "recruit", unit: again, hex }); } });
      rows.push({ label: "Buraya Asker Topla…", run: () => recruitWindow(hex) });
    }
    if (mover && works.has(hex) && !(unit && targets.has(unit.id))) rows.unshift({ label: { board: "Gemiye Bin", wreck: "Vurup Yık", bombard: "Gülle At" }[works.get(hex).type], run: () => onClick(hex) });
    if (unit && unit.side === state.side && active) for (const who of unit.cargo || []) rows.push({ label: `${who.name} karaya insin`, run: () => unloadFrom(unit, who) });
    if (active && !plan && !unit && hex !== null && window.Field.harbours(state, state.side).includes(hex)) {
      for (const kind of window.Field.VESSELS) rows.push({ label: `${E.TYPES[kind].name} Kur (${E.costOf(state, state.side, kind)} altın)`, off: state.sides[state.side].gold < E.costOf(state, state.side, kind) ? "Altın yetmiyor." : false, run: () => { undoStack = []; act({ type: "ship", unit: kind, hex }); } });
    }
    if (Net.active && hex !== null && !watching()) rows.push({ label: "Burayı Göster", run: () => window.Room.point(hex) });
    rows.push(null);
    const power = E.powerInfo(state, viewer());
    if (state.powers && !watching()) rows.push({ label: `Önder Gücü: ${power.power.name}`, key: key("power"), off: !active || !power.ready || Boolean(plan), run: usePower });
    if (state.sides[viewer()].spells?.length) rows.push({ label: "Büyü Kitabı…", off: !active || Boolean(plan), run: spellWindow });
    rows.push({ label: "Asker Topla", key: key("recruit"), off: !active || Boolean(plan), run: () => recruitWindow() });
    rows.push({ label: "Sıradaki Birim", key: key("next"), off: !active || !idleUnits().length, run: nextUnit });
    if (!Net.active || plan) rows.push({ label: "Geri Al", key: key("undo"), off: !active || !(plan ? plan.steps.length : undoStack.length), run: undo });
    rows.push(null);
    rows.push({ label: threatOn ? "Tehdidi Gizle" : "Tehdidi Göster", key: key("threat"), run: toggleThreat });
    if (!replay) rows.push({ label: plan ? "Planı Bırak" : "Planla", key: key("plan"), off: !active && !plan, run: togglePlan });
    rows.push({ label: "Önderime Git", key: key("leader"), run: () => V.focus((E.leaderOf(state, viewer()) || state.units[0]).hex) });
    rows.push({ label: "İstatistikler", key: key("stats"), run: () => window.Stats.window(closeWindow) });
    rows.push(null);
    if (!replay) rows.push({ label: "Turu Bitir", key: key("end"), off: !active || Boolean(plan), run: endTurn });
    const terrain = hex === null || !known ? null : E.TERRAIN[E.MAP[hex]].name;
    window.ContextMenu.open(x, y, unit ? unit.name : terrain || "Savaş Alanı", unit ? `${typeOf(unit).name}, ${unit.hp}/${unit.maxHp} can` : terrain && mover ? `${mover.name} için savunma %${E.defense(mover, hex)}` : "", rows);
  }
  /** Köye kurulacak yapıyı seçtirir. */
  function buildWindow(hex) {
    const { BUILDS } = window.Nizam;
    const { gold } = state.sides[state.side];
    openWindow(`<h2>Köye Yapı Kur</h2><p>Kasanda <b>${gold}</b> altın var. Her köye tek yapı kurulur; köyü alan yapısını da alır.</p>
      <div class="koy-yapilari">${Object.entries(BUILDS).map(([id, plan]) => `<button data-yapi="${id}" ${gold < plan.cost ? "disabled" : ""}>${Icon.svg(plan.icon)}<b>${plan.name}</b><span>${plan.note}</span><em>${plan.cost} altın</em></button>`).join("")}</div>
      <div class="eylemler"><button id="y-vazgec">Vazgeç</button></div>`);
    on("[data-yapi]", (button) => {
      closeWindow();
      undoStack = [];
      act({ type: "build", hex, what: button.dataset.yapi });
    });
    on("#y-vazgec", closeWindow);
    onEscape = closeWindow;
  }
  /** Büyü kitabı: seçilen büyü hedefini bekler. */
  function spellWindow() {
    if (!canAct() || plan) return;
    const side = state.sides[state.side];
    if (!side.spells?.length) return;
    select(null);
    const cast = side.cast === state.turn;
    openWindow(`<h2>Büyü Kitabı</h2><p>Büyü gücün <b>${side.mana}</b>. Her tur 1 artar, en çok ${window.Field.MANA_MAX} olur. ${cast ? '<span class="eksi">Önder bu tur büyü yaptı.</span>' : "Önder tur başına bir büyü yapar."}</p>
      <div class="buyuler">${side.spells.map((id) => {
        const spell = E.SPELLS[id];
        return `<button class="esya" data-buyu="${id}" ${E.problem(state, { type: "cast", spell: id, at: E.leaderOf(state, state.side)?.hex }) && (cast || side.mana < spell.cost) ? "disabled" : ""}>${Icon.svg(spell.icon)}<span><b>${spell.name}</b><small>${spell.cost} güç, ${spell.range} hex</small><em>${spell.note}</em></span></button>`;
      }).join("")}</div>
      <div class="eylemler"><button class="ana" id="b-kapat">Kapat</button></div>`);
    on("#b-kapat", closeWindow);
    on("[data-buyu]", (button) => {
      closeWindow();
      const spell = button.dataset.buyu;
      const valid = new Set(E.HEXES.filter((h) => !E.problem(state, { type: "cast", spell, at: h })));
      takeAim(valid, (at) => {
        undoStack = [];
        return act({ type: "cast", spell, at });
      }, { enemy: "#ff6a4a", ally: "#8fe07a", hex: "#b9a4ff" }[E.SPELLS[spell].target], `${E.SPELLS[spell].name} için hedef seç.`);
    });
    onEscape = closeWindow;
  }
  function unloadFrom(ship, who) {
    const valid = new Set(E.near(ship.hex).filter((at) => !E.problem(state, { type: "unload", id: ship.id, who: who.id, at })));
    takeAim(valid, (at) => {
      undoStack = [];
      return act({ type: "unload", id: ship.id, who: who.id, at });
    }, "#8fd0ff", `${who.name} nereye insin?`);
  }

  /** Bir türün kendisi ve seviye atlayınca olabildikleri. */
  function familyOf(type, list = []) {
    if (!list.includes(type)) {
      list.push(type);
      E.TYPES[type].adv.forEach((next) => familyOf(next, list));
    }
    return list;
  }

  // ---------------------------------------------------------------- tur akışı

  /** origin: hamleyi yapan uzaktaki oyuncu; ona geri yollanmaz. */
  async function perform(action, origin = "") {
    const running = session;
    let events = [];
    // Kurala uymayan hamle ne oynanır ne de ötekilere yollanır.
    const fault = E.problem(state, action);
    if (fault) {
      note(fault);
      return Object.assign([], { failed: true });
    }
    if (plan) return planStep(action);
    window.Tape.add(action, state.seed);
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
      thinkAhead(events);
      for (const event of events) {
        await show(event);
        if (running !== session) return events;
        window.Awards.see(event);
      }
      syncView();
    } catch (error) {
      console.error(error);
      note(error.message);
      events = Object.assign([], { failed: true });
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

  // ---------------------------------------------------------------- planlama

  /** Savaşın bir kopyasında hamleleri dener; "Uygula" denince gerçek savaşta sırayla oynanır. */
  function togglePlan() {
    if (plan) {
      leavePlan();
      return;
    }
    if (!canAct()) return;
    select(null);
    const copy = JSON.parse(JSON.stringify(state));
    // Planda görünmeyen düşman ve sandıkların içi ele verilmez.
    const shown = new Set(state.units.filter(canSee).map((u) => u.id));
    copy.units = copy.units.filter((u) => shown.has(u.id));
    plan = { real: state, steps: [], base: JSON.stringify(copy) };
    undoStack = [];
    state = copy;
    syncView();
    refresh();
  }
  function leavePlan() {
    if (!plan) return;
    state = plan.real;
    plan = null;
    V.setPlan([]);
    select(null);
    syncView();
    refresh();
  }
  function planStep(action, quiet = false) {
    if (action.type !== "move" && action.type !== "attack") {
      note("Önce planı uygula ya da bırak.");
      return Object.assign([], { failed: true });
    }
    const unit = E.unitById(state, action.id);
    const from = unit.hex;
    const path = from === action.hex ? [from] : E.pathTo(E.reach(state, unit, unit.moves, state.side), action.hex);
    if (from !== action.hex) {
      delete state.chests[action.hex];
      E.apply(state, { type: "move", id: unit.id, hex: action.hex });
    }
    if (action.type === "attack") unit.moves = unit.attacksLeft = 0;
    plan.steps.push({ action, path, target: action.type === "attack" ? E.unitById(state, action.target).hex : null });
    if (!quiet) {
      V.setPlan(plan.steps);
      syncView();
      refresh();
    }
    return [];
  }
  function undoPlan() {
    const steps = plan.steps.slice(0, -1);
    state = JSON.parse(plan.base);
    plan.steps = [];
    for (const { action } of steps) planStep(action, true);
    V.setPlan(plan.steps);
    select(null);
    syncView();
    refresh();
  }
  async function runPlan() {
    const steps = plan?.steps || [];
    leavePlan();
    const stuck = new Set();
    for (const { action } of steps) {
      if (!canAct()) return;
      if (stuck.has(action.id) || !E.unitById(state, action.id)) continue;
      const events = await act(action);
      if (events.failed || events.some((e) => e.ambushed)) {
        stuck.add(action.id);
        if (events.some((e) => e.ambushed)) break;
      }
    }
  }

  /** Uzak hedefi olan birimler tur başında yola devam eder; yakında düşman görünce durur. */
  async function continueJourneys() {
    const running = session;
    for (const unit of state.units.filter((u) => u.side === state.side && u.goal !== undefined)) {
      if (running !== session || !isHumanTurn()) return;
      const foe = state.units.some((u) => E.hostile(state, u.side, unit.side) && canSee(u) && E.distance(u.hex, unit.hex) <= unit.mp);
      const step = foe || unit.hex === unit.goal ? null : E.stepToward(state, unit, unit.goal, viewer());
      if (foe) note(`${unit.name} düşman gördü, durdu.`);
      if (step === null || step === unit.hex) {
        delete unit.goal;
        continue;
      }
      if (!V.isOnScreen(unit.hex)) V.focus(unit.hex);
      const events = await act({ type: "move", id: unit.id, hex: step });
      if (unit.hex === unit.goal || events.failed || events.some((e) => e.ambushed || e.captured)) delete unit.goal;
    }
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
        await V.playMove(event, foreign ? seen : null, foreign && !seen && !event.ambushed);
        if (event.ambushed) {
          if (!foreign) {
            window.Sound.play("thud");
            banner("Pusu!", "Yolda gizli düşman var");
          } else if (actor && canSee(actor)) {
            window.Sound.play("thud");
            note(`${actor.name} pusuya düştü.`);
          }
        }
        if (event.captured && actor && canSee(actor)) note(`${actor.name} köyü ${event.previous >= 0 ? "yakıp " : ""}ele geçirdi.`);
        if (!foreign && seen) syncView();
        break;
      }
      case "chest":
        if (!actor || !canSee(actor)) break;
        window.Sound.play("levelup");
        if (event.relic.startsWith("buyu:")) {
          const spell = E.SPELLS[event.relic.slice(5)];
          V.floatText(event.id, spell.name, "level");
          note(`${actor.name} bir büyü yaprağı buldu: ${spell.name} (${spell.note})`);
        } else if (event.relic === "yildiz") {
          V.floatText(event.id, "+10 altın, +6 tecrübe", "level");
          note(`${actor.name} yıldız tozu topladı: 10 altın ve 6 tecrübe.`);
        } else if (event.relic === "gold") {
          V.floatText(event.id, "+30 altın", "level");
          note(`${actor.name} sandıkta 30 altın buldu.`);
        } else {
          const relic = E.RELICS[event.relic];
          V.floatText(event.id, relic.name, "level");
          note(`${actor.name} bir yadigâr buldu: ${relic.name} (${relic.note}).`);
        }
        await V.wait(300);
        break;
      case "recruit":
        syncView();
        if (!canSee(actor)) break;
        await V.playRecruit(event);
        note(`${actor.name} ${event.veteran ? "yeniden saflarda" : "orduya katıldı"} (${typeOf(actor).name}).`);
        break;
      case "wreck":
        if (!V.isOnScreen(event.at)) V.focus(event.at);
        await V.playWreck(event);
        note(event.broke ? `${{ q: "Kapı kırıldı!", t: "Sur yıkıldı!", b: "Köprü çöktü!", o: "Taş duvar dağıldı." }[event.letter]}` : `${{ q: "Kapı", t: "Sur", b: "Köprü", o: "Taş duvar" }[event.letter]} ${event.left} dayanıklılıkta.`);
        break;
      case "bombard":
        if (!V.isOnScreen(event.at)) V.focus(event.at);
        await V.playBombard(event);
        if (event.broke) note({ q: "Kapı kırıldı!", t: "Sur yıkıldı!", b: "Köprü çöktü!", o: "Taş duvar dağıldı." }[event.letter]);
        break;
      case "cast":
        if (!V.isOnScreen(event.at)) V.focus(event.at);
        banner(E.SPELLS[event.spell].name, sideOf(event.side).name);
        await V.playCast(event);
        break;
      case "fire":
        V.resync();
        if (event.lit.length && event.lit.some((h) => V.isOnScreen(h))) window.Sound.play("fire");
        if (event.lit.length) note(event.lit.some((h) => E.MAP[h] === "b") ? "Köprü tutuştu!" : event.out ? "Yangın yayılıyor." : "Orman tutuştu!");
        else if (event.out?.length) note("Yangın söndü.");
        break;
      case "land":
        V.resync();
        if (event.text && event.changed.length) note(event.text);
        break;
      case "burn":
        await V.playHurt(event.hits, event.moved || {});
        if (event.fallen) syncView();
        break;
      case "storm":
        if (Object.keys(event.hits).length) await V.playHurt(event.hits, {}, [0.4, 0.5, 1]);
        note("Fırtına daralıyor.");
        break;
      case "fall":
        await V.playFall(event.unit.id);
        note(`${event.unit.name} öldü (${E.TYPES[event.unit.type].name}).`);
        syncView();
        break;
      case "phase":
        window.Sound.play("roar");
        banner(actor ? typeOf(actor).name : "", event.text);
        syncView();
        await V.wait(900);
        break;
      case "roar":
        if (actor && !V.isOnScreen(actor.hex)) V.focus(actor.hex);
        await V.playRoar(event);
        break;
      case "board":
        window.Sound.play("splash");
        syncView();
        note("Asker gemiye bindi.");
        break;
      case "unload":
        syncView();
        window.Sound.play("step");
        note(`${actor?.name || "Asker"} karaya çıktı.`);
        break;
      case "score":
        window.Sound.play("levelup");
        banner(state.goal.type === "hill" ? "Tepe tutuldu" : "Bayrak kapıldı!", `${sideOf(event.side).name}: ${event.points}/${event.need}`);
        await V.wait(700);
        break;
      case "flag":
        syncView();
        note(event.home ? `${sideOf(event.side).name} bayrağı yerine döndü.` : `${actor?.name} ${sideOf(event.side).name} bayrağını kaptı!`);
        if (!event.home) window.Sound.play("capture");
        break;
      case "attack":
        await V.playAttack(event);
        if (event.dead !== null) note(`${event.loser.name} ${event.petrified ? "taşa döndü" : "öldü"} (${E.TYPES[event.loser.type].name}).`);
        if (event.fed) V.floatText(event.fed, "+1 en çok can", "heal", 250);
        break;
      case "brace":
        V.playBrace(event);
        break;
      case "honor": {
        const honor = window.Nizam.HONORS[event.honor];
        await V.playHonor(event, honor);
        if (actor && canSee(actor)) note(`${actor.name} artık ${event.title}: ${honor.name} (${honor.note}).`);
        break;
      }
      case "due":
        if (actor?.side === viewer() && state.sides[actor.side].controller === "human") {
          V.floatText(event.id, "Yiğitlik nişanı!", "level", 300);
          note(`${actor.name} ${actor.kills} düşman devirdi, nişan bekliyor.`);
        }
        break;
      case "blood":
        V.playBlood(event);
        break;
      case "volley":
        await V.playVolley(event);
        break;
      case "build":
        await V.playBuild(event);
        if (V.isOnScreen(event.hex)) note(`${sideOf(event.side).name}: köye ${lower(window.Nizam.BUILDS[event.what].name)} kuruldu.`);
        break;
      case "foretell": {
        const omen = window.Nizam.OMENS[event.omen];
        window.Sound.play("omen", { gain: 0.5 });
        note(`Gökte bir işaret: ${event.from - state.turn < 1 ? "bu tur" : `${event.from - state.turn} tur sonra`} ${omen.name}. ${omen.note}`);
        break;
      }
      case "omen": {
        const omen = window.Nizam.OMENS[event.omen];
        V.setOmen(event.omen);
        window.Sound.play(`omen-${event.omen}`);
        banner(omen.name, omen.note);
        await V.wait(1100);
        break;
      }
      case "stars":
        await V.playStars(event);
        break;
      case "arrive":
        syncView();
        for (const unitId of event.ids) {
          const fresh = E.unitById(state, unitId);
          if (fresh && canSee(fresh)) {
            if (!V.isOnScreen(fresh.hex)) V.focus(fresh.hex);
            await V.playRecruit({ id: unitId });
          }
        }
        if (event.text) note(event.text);
        else if (event.ids.some((unitId) => canSee(E.unitById(state, unitId)))) note(`${sideOf(event.side).name} takviye aldı.`);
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
        if (replay) choice = replay.choices.shift();
        else if (event.options.length > 1 && controller === "human") {
          choice = await advanceWindow(actor, event.options);
          if (running !== session) return;
          if (Net.host) Net.broadcast({ type: "choice", id: event.id, choice });
          else if (Net.active) Net.send({ type: "choice", id: event.id, choice });
        } else if (event.options.length > 1 && controller === "remote" && !bot && Net.active) {
          window.Room.expect(owner, event.id);
          let message = await Net.next("choice");
          while (message && (message.id !== event.id || (Net.host && message.from !== owner))) message = await Net.next("choice");
          window.Room.expect(null);
          if (running !== session) return;
          choice = message?.choice;
          if (Net.host) Net.broadcast({ type: "choice", id: event.id, choice }, owner);
        }
        for (const result of E.advance(state, event.id, choice)) {
          window.Tape.choose(result.to);
          window.Awards.see(result);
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
        await V.wait(900);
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
        if (!window.Nizam.omenAt(state)) V.setOmen(null);
        if (event.newDay) V.coolFires();
        if (!replay && (state.fog || state.shroud) && state.sides[event.side].controller === "human" && state.sides.filter((s) => s.controller === "human").length > 1) await handOver(event.side);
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
        if (event.freed) note("Şifacının yanındaki heykel yeniden ete kemiğe büründü.");
        await V.wait(260);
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
    if (plan) {
      note("Önce planı uygula ya da bırak.");
      return;
    }
    select(null);
    undoStack = [];
    await perform({ type: "end" });
    if (state.letter && state.winner === null) {
      await window.Letters.seal(state);
      return;
    }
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

  // Bilgisayar arka planda düşünür; düşünürken ekran akmaya devam eder.
  let thinker = null;
  let question = 0;
  function think() {
    const direct = () => {
      const copy = JSON.parse(JSON.stringify(state));
      const action = E.aiAction(copy);
      return { action, aiDone: copy.aiDone, seed: copy.seed };
    };
    if (thinker === false) return Promise.resolve(direct());
    try {
      thinker = thinker || new Worker("isci.js");
    } catch {
      thinker = false;
      return Promise.resolve(direct());
    }
    const id = ++question;
    return new Promise((resolve) => {
      const done = (result) => {
        clearTimeout(timer);
        thinker?.removeEventListener?.("message", hear);
        thinker?.removeEventListener?.("error", fail);
        resolve(result || direct());
      };
      const hear = ({ data }) => { if (data.id === id) done(data.result); };
      const fail = () => {
        thinker?.terminate?.();
        thinker = false;
        done(null);
      };
      const timer = setTimeout(fail, 20000);
      thinker.addEventListener("message", hear);
      thinker.addEventListener("error", fail);
      thinker.postMessage({ id, state });
    });
  }

  /** Bilgisayar, önceki hamle oynanırken sıradakini düşünür; ekran onu beklemez. */
  let ahead = null;
  const stamp = () => `${digest()}|${state.side}|${state.turn}|${state.seed}|${JSON.stringify(state.aiDone || "")}`;
  function thinkAhead(events) {
    ahead = null;
    const next = state.sides[state.side];
    if (replay || plan || state.winner !== null || next.controller !== "ai" || next.out || (Net.active && !Net.host)) return;
    if (events.some((event) => event.type === "advance")) return;
    ahead = { stamp: stamp(), answer: think() };
  }
  function nextThought() {
    const ready = ahead?.stamp === stamp() ? ahead.answer : null;
    ahead = null;
    return ready || think();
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
        if (message.before !== digest() || E.problem(state, message.action)) {
          // Ekranlar ayrıştıysa ya da hamle kurala uymuyorsa oda sahibinin durumu geçerlidir.
          if (!asked) note("Savaş eşitleniyor…");
          if (Net.host) window.Room.resync(message.from);
          else if (!asked) Net.send({ type: "ask" });
          asked = !Net.host;
          continue;
        }
        action = message.action;
        origin = message.from || "";
      } else if (Net.active) {
        // Bilgisayarı yalnız oda sahibi düşünür; ötekilerin kura durumu bozulmasın diye yalnız hamlesi alınır.
        const thought = await nextThought();
        if (running !== session) return;
        if (state.sides[state.side] !== side) continue;
        ({ action } = thought);
        state.aiDone = thought.aiDone;
      } else {
        const thought = await nextThought();
        if (running !== session) return;
        ({ action } = thought);
        state.aiDone = thought.aiDone;
        state.seed = thought.seed;
      }
      const actor = action.id !== undefined ? E.unitById(state, action.id) : null;
      const at = action.type === "attack" || (actor && canSee(actor)) ? action.hex ?? actor.hex : undefined;
      V.skip = !worthWatching(action, actor);
      if (at !== undefined && !V.instant && !V.isOnScreen(at)) {
        V.focus(at);
        await V.wait(150);
      }
      const quick = V.instant;
      let done;
      try {
        done = await perform(action, origin);
      } finally {
        V.skip = false;
      }
      // Bilgisayarın hamlesi beklenmedik biçimde tutmazsa aynı hamleyi sonsuza dek denemesin.
      if (done.failed && side.controller === "ai" && running === session && action.type !== "end") await perform({ type: "end" });
      if (quick) await breathe();
      else if (at !== undefined && action.type === "attack") await V.wait(60);
    }
    if (running === session && state.winner !== null) await finishGame();
  }

  async function startHumanTurn() {
    if (!isHumanTurn()) return;
    onWatch.clear();
    const leader = E.leaderOf(state, state.side);
    if (Net.active) window.Sound.play("levelup");
    const home = leader || state.units.find((u) => u.side === state.side);
    if (home && !state.units.some((u) => u.side === state.side && V.isOnScreen(u.hex))) V.focus(home.hex);
    refresh();
    const lines = scenarioNow()?.events?.[state.turn];
    if (lines && !(state.told || []).includes(state.turn)) {
      state.told = [...(state.told || []), state.turn];
      await dialogue(lines);
    }
    await continueJourneys();
    refresh();
  }

  async function finishGame() {
    if (!Net.active && !state.letter) localStorage.removeItem(SAVE_KEY);
    window.Room.finished();
    busy = false;
    select(null);
    const won = state.sides.some((side, i) => side.controller === "human" && !E.hostile(state, i, state.winner));
    if (!window.Tutorial.active) window.Tape.keep(battleTitle(), won);
    window.Awards.finish(won);
    V.celebrate(state.sides.map((_, i) => i).filter((i) => !E.hostile(state, i, state.winner)));
    if (window.Tutorial.active) {
      window.Tutorial.finish(won);
      return;
    }
    if (state.letter) {
      await window.Letters.seal(state);
      return;
    }
    if (state.conquest && await window.Conquest.finish(state, won)) return;
    if (state.dungeon && await window.Dungeon.finish(state, won)) return;
    if (state.daily !== undefined) state.verdict = await window.Daily.finish(state);
    if (state.campaign?.shared) {
      if (won) await dialogue(scenarioNow().outro || []);
      if (won && Net.active) await window.Room.storyWon(state, choiceWindow);
      endWindow();
      return;
    }
    if (state.campaign && won) {
      const { id, at } = state.campaign;
      const scenario = scenarioNow();
      await dialogue(scenario.outro || []);
      if (state.campaign.custom) {
        endWindow();
        return;
      }
      // Tur sınırlı görevi erken bitirenin kalan turları altına döner.
      if (state.goal.limit) {
        const spare = Math.max(0, state.goal.limit - (state.turn - state.firstTurn));
        state.bonus = Math.round(spare * (4 + E.economy(state, 0).villages));
      }
      const progress = progressOf(id);
      for (const [flag, lines] of Object.entries(scenario.endings || {})) if (progress.flags.includes(flag)) await dialogue(lines);
      // Eski bölümü yeniden oynamak, sıradaki bölüme taşınan orduyu ve altını değiştirmez.
      if (progress.at === at) {
        const army = [...state.units, ...(state.escaped || [])].filter((u) => u.side === 0);
        const leader = army.find((u) => u.leader);
        const kept = army.filter((u) => !u.leader && u.level > 0 && u.type !== "caravan");
        progress.veterans = [...kept, ...state.veterans].sort((x, y) => y.level - x.level || y.xp - x.xp).slice(0, 14);
        progress.leader = { type: leader.type, xp: leader.xp, relic: leader.relic };
        progress.gold = Math.round(Math.max(0, state.sides[0].gold) * 0.4) + (state.bonus || 0);
        if (!progress.done.includes(at)) progress.done.push(at);
        // Her bölüm kahramana bir yetenek puanı ve bir parça ganimet getirir.
        progress.hero = window.Hero.mend(progress.hero);
        window.Hero.keepSpells(progress.hero, state.sides[0]);
        progress.hero.points += 1;
        const found = await window.Hero.reward(progress.hero, { luck: Math.min(0.9, progress.done.length * 0.09) });
        if (found) progress.gold += window.Hero.take(progress.hero, found);
        let next = scenario.next ?? null;
        if (next && typeof next === "object") {
          const option = await choiceWindow(next);
          progress.flags.push(option.flag);
          progress.gold += option.gold || 0;
          next = option.next;
        }
        progress.at = next;
        saveProgress(id, progress);
      }
    }
    endWindow();
  }

  const battleTitle = () => scenarioNow()?.title || (state.mode && state.mode.kind !== "savas" ? window.Modes.MODES[state.mode.kind].name : "") || state.map.name || E.MAPS[state.map.id]?.name || "Savaş";

  function save() {
    // Odadaki savaşı oda sahibi saklar; tek kişilik kaydın üstüne yazılmaz.
    if (Net.active || replay) return;
    if (state.letter) {
      window.Letters.draft(state);
      return;
    }
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(state));
      window.Tape.save();
    } catch (error) {
      console.warn("Kayıt yazılamadı", error);
    }
  }

  function undo() {
    if (plan) {
      if (plan.steps.length) undoPlan();
      return;
    }
    if (Net.active || !canAct() || !undoStack.length) return;
    const [before, tapeLength] = undoStack.pop();
    state = JSON.parse(before);
    window.Tape.cut(tapeLength);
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
    if (!canAct() || plan || !E.powerInfo(state).ready) return;
    undoStack = [];
    select(null);
    V.focus(E.leaderOf(state, state.side).hex);
    await perform({ type: "power" });
  }

  async function enterGame(newState, tape = null) {
    await loading("Harita çiziliyor…");
    session += 1;
    replay = tape ? { tape, at: 0, paused: false, choices: [] } : null;
    plan = null;
    V.setPlan([]);
    state = newState;
    if (!replay) window.Tape.start(state);
    $("tekrar").hidden = !replay;
    $("dugmeler").hidden = Boolean(replay);
    playing = true;
    busy = false;
    undoStack = [];
    selected = null;
    reached = null;
    hover = null;
    targets = new Map();
    E.adopt(state);
    window.Sound.start();
    closeWindow();
    $("anamenu").hidden = true;
    window.Conquest.hide();
    window.Dungeon.hide();
    $("diyalog").hidden = true;
    for (const name of ["ust", "yan", "solust"]) $(name).hidden = false;
    $("gunluk").innerHTML = "";
    window.Menu.rest();
    V.paused = false;
    // Kenar çubuğu artık görünüyor: sahnenin merkezi onun genişliğine göre kurulur.
    window.dispatchEvent(new Event("resize"));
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
    banner(sideOf(state.side).name, `${turnNumber()}. tur · ${E.todAt(state.turn).name}`, state.side);
    await runComputer();
    await startHumanTurn();
  }

  async function startSkirmish() {
    const rivalGold = { kolay: 75, normal: 100, zor: 140 }[setup.difficulty];
    const keeps = seatKeeps();
    const colors = E.sideColors(setup.armies.map((army) => army.faction));
    const teams = new Set(setup.armies.map((army) => army.team));
    const paired = teams.size < setup.armies.length;
    const own = window.MyArmy.mine();
    // Sırada takımlar değişerek oynar: iki dost art arda gelmez.
    const order = setup.armies.map((_, i) => i);
    if (crowded()) {
      const queues = [...teams].map((team) => order.filter((i) => setup.armies[i].team === team));
      order.length = 0;
      for (let k = 0; order.length < setup.armies.length; k++) for (const queue of queues) if (queue[k] !== undefined) order.push(queue[k]);
    }
    await enterGame(E.newGame({
      map: crowded() ? setup.crowd : mapConfig(setup.map), difficulty: setup.difficulty, fog: setup.fog, shroud: setup.shroud, weather: setup.weather, relics: setup.relics, powers: setup.powers,
      firstTurn: setup.anyTime ? 1 + Math.floor(Math.random() * 6) : 1, ...(own && setup.armies.some((army) => army.faction === own.key) ? { armies: { [own.key]: own.def } } : {}),
      sides: order.map((i) => {
        const { faction, control, team } = setup.armies[i];
        return {
          faction, controller: control, gold: control === "ai" ? rivalGold : 100, ...(crowded() ? { keep: keeps.indexOf(i), color: colors[i] } : {}),
          ...(paired ? { team: [...teams].indexOf(team) } : {}),
          // Kalabalıkta aynı ordudan iki tane olabilir; adları karışmasın.
          ...(setup.armies.filter((army) => army.faction === faction).length > 1 && crowded() ? { name: `${E.FACTIONS[faction].people} ${i + 1}` } : {}),
        };
      }),
    }));
    await begin();
  }

  // ---------------------------------------------------------------- savaş tekrarı

  /** Kaydedilmiş savaşı baştan oynatır. tape: replay.js'in sakladığı bant. */
  async function watchReplay(tape) {
    const fresh = JSON.parse(tape.start);
    window.Room.leave();
    window.Tutorial.stop();
    await enterGame(fresh, tape);
    const running = session;
    banner("Savaş tekrarı", tape.title || "");
    window.Tape.drawBar(replay);
    while (running === session && replay) {
      if (replay.paused || replay.at >= tape.moves.length) {
        await new Promise((resolve) => setTimeout(resolve, 90));
        if (running !== session || !replay) return;
        if (replay.want !== undefined) seekReplay(replay.want);
        continue;
      }
      await playTape(true);
      if (running !== session || !replay) return;
      if (replay.want !== undefined) seekReplay(replay.want);
      window.Tape.drawBar(replay);
    }
  }
  /** Arkadaşın yolladığı turu izletir; bitince ya da geçilince döner. Dönen false ise oyuncu başka yere gitti. */
  async function watchMoves(tape) {
    await enterGame(JSON.parse(tape.start), tape);
    const running = session;
    window.Tape.drawBar(replay);
    while (running === session && replay && !replay.skip && (replay.at < tape.moves.length || replay.want !== undefined)) {
      if (replay.want !== undefined) seekReplay(replay.want);
      else if (replay.paused) await new Promise((resolve) => setTimeout(resolve, 90));
      else await playTape(true);
      if (replay) window.Tape.drawBar(replay);
    }
    if (running !== session) return false;
    replay = null;
    return true;
  }
  /** Banttaki sıradaki hamleyi oynar. */
  async function playTape(live) {
    const running = session;
    const [action, seed, choices] = replay.tape.moves[replay.at];
    replay.at += 1;
    replay.choices = [...(choices || [])];
    state.seed = seed;
    const actor = action.id !== undefined ? E.unitById(state, action.id) : null;
    const spot = action.hex ?? actor?.hex;
    if (spot !== undefined && !V.isOnScreen(spot)) {
      V.focus(spot);
      await V.wait(240);
    }
    busy = true;
    for (const event of E.apply(state, action)) {
      await show(event);
      if (running !== session || !replay) return;
      if (replay.want !== undefined) break;
    }
    busy = false;
    if (live && replay.want === undefined) {
      syncView();
      refresh();
      await V.wait(action.type === "end" ? 60 : 140);
    }
  }
  /** Tekrarda istenen hamleye atlar: baştan, canlandırmadan oynatır. */
  function seekReplay(target) {
    delete replay.want;
    state = JSON.parse(replay.tape.start);
    E.adopt(state);
    replay.at = 0;
    while (replay.at < Math.min(target, replay.tape.moves.length)) {
      const [action, seed, choices] = replay.tape.moves[replay.at];
      replay.at += 1;
      state.seed = seed;
      const queue = [...(choices || [])];
      for (const event of E.apply(state, action)) if (event.type === "advance") E.advance(state, event.id, queue.shift());
    }
    busy = false;
    V.setWeather(state.weather);
    V.setTod(E.TOD.indexOf(E.todAt(state.turn)), true);
    select(null);
    syncView();
    refresh();
    window.Tape.drawBar(replay);
  }
  function leaveReplay() {
    session += 1;
    replay = null;
    playing = false;
    $("tekrar").hidden = true;
    $("dugmeler").hidden = false;
    mainMenu();
    window.Tape.window();
  }

  // ---------------------------------------------------------------- odadaki savaş

  /** Herkesin savaşı aynı mı: hamlelerle birlikte giden kısa özet. */
  const digest = () => state.units.reduce((sum, u) => (Math.imul(sum, 31) + u.id * 7 + u.hex * 131 + u.hp * 17 + u.xp + u.side) | 0, (state.seed + state.side * 9973 + state.turn + state.sides.reduce((sum, s) => Math.imul(sum, 31) + s.gold, 0)) | 0);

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
      window.Tape.start(state);
      busy = false;
      undoStack = [];
      E.adopt(state);
      closeWindow();
      select(null);
      V.buildWorld(state);
      syncView();
      refresh();
    } else {
      await enterGame(remote);
      // Ortak senaryoda açılış konuşmasını herkes kendi ekranında okur.
      if (state.campaign?.shared && state.turn === state.firstTurn && state.side === 0) await dialogue(scenarioNow().intro);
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
      const store = () => {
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
      };
      const old = slots[Number(button.dataset.yaz)];
      if (old) confirmWindow("Üstüne yaz", `"${old.title}" (${old.when}) kaydının yerine bu savaş yazılır.`, "Üstüne Yaz", store, () => slotsWindow(back));
      else store();
    });
    on("[data-sil]", (button) => {
      const old = slots[Number(button.dataset.sil)];
      confirmWindow("Kaydı sil", `"${old.title}" (${old.when}) silinir. Geri alınamaz.`, "Sil", () => {
        slots[Number(button.dataset.sil)] = null;
        write(SLOTS_KEY, slots);
        slotsWindow(back);
      }, () => slotsWindow(back));
    });
    on("[data-yukle]", (button) => {
      const kept = slots[Number(button.dataset.yukle)].state;
      if (kept.version === SAVE_VERSION) resumeGame(kept);
      else confirmWindow("Eski kayıt", "Bu kayıt oyunun önceki sürümünden. Haritalar yenilendiği için açılamıyor.", "Tamam", () => slotsWindow(back), () => slotsWindow(back));
    });
    on("#s-geri", back);
    onEscape = back;
  }

  async function startScenario(id, at) {
    if (id === "ozel") {
      await window.Community.replayScenario();
      return;
    }
    const fresh = scenarioState(id, at, progressOf(id), setup.difficulty);
    await enterGame(fresh);
    await dialogue(campaignOf(id).scenarios[at].intro);
    await begin();
  }

  /** Bölümün başlangıç durumu. mate: ortak senaryoda yanımızda savaşan arkadaş { faction, name, armies, leader, veterans }. */
  function scenarioState(id, at, progress, difficulty, mate = null) {
    const campaign = campaignOf(id);
    const scenario = campaign.scenarios[at];
    // Karşıda iki oyuncu varsa düşman daha kalabalık gelir.
    const factor = { kolay: 0.75, normal: 1, zor: 1.35 }[difficulty] * (mate ? 1.45 : 1);
    const { enemy } = scenario;
    // İlk iki taraf oyuncu ve baş düşman; extra: yanımızda ya da karşımızda savaşan öteki ordular.
    const extra = scenario.extra || [];
    const crowd = extra.length || mate;
    const computer = (army, team) => ({
      faction: army.faction, controller: "ai", gold: Math.round((army.gold ?? 0) * (team === 0 ? 1 : factor)), leaderName: army.leaderName, name: army.name, leader: army.leader, rampage: army.rampage,
      income: army.income, passive: army.passive, at: army.at, recruits: army.recruits, ...(crowd ? { team } : {}), ...(army.keep !== undefined ? { keep: army.keep } : {}), ...(army.color ? { color: army.color } : {}),
    });
    const fresh = E.newGame({
      map: mate ? { ...scenario.map, camp: [0] } : scenario.map, difficulty, firstTurn: scenario.firstTurn, goal: { ...scenario.goal }, campaign: { id, at, ...(mate ? { shared: true } : {}) }, ...(mate?.armies ? { armies: mate.armies } : {}), veterans: progress.veterans.map((v) => ({ ...v })),
      fog: scenario.fog, shroud: scenario.shroud, script: (scenario.waves || []).map((wave) => ({ ...wave })),
      sides: [
        { faction: campaign.faction, controller: "human", gold: scenario.gold[0] + (progress.gold || 0), leader: progress.leader?.type || campaign.leader, leaderName: campaign.leaderName, ...window.Hero.outfit(window.Hero.mend(progress.hero)), ...(crowd ? { team: 0 } : {}) },
        computer({ ...enemy, gold: scenario.gold[1] }, 1), ...extra.map((army) => computer(army, army.friend ? 0 : 1)),
        ...(mate ? [{ faction: mate.faction, controller: "ai", gold: Math.round(scenario.gold[0] * 0.7), leader: mate.leader?.type, leaderName: mate.name, team: 0, keep: "camp", host: (mate.veterans || []).map(({ id: _, side: __, hex: ___, ...unit }) => ({ ...unit, hp: unit.maxHp })) }] : []),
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
    placeUnits(fresh, 0, allies, true);
    placeUnits(fresh, 1, enemy.garrison || [], true);
    extra.forEach((army, i) => placeUnits(fresh, i + 2, army.garrison || [], true));
    if (enemy.rampage) {
      // Dev canavarın canı zorluğa göre değişir; altını yoktur, asker toplamaz.
      const boss = E.leaderOf(fresh, 1);
      boss.maxHp = Math.round(boss.maxHp * { kolay: 0.85, normal: 1.25, zor: 1.6 }[difficulty] * (mate ? 1.5 : 1));
      boss.hp = boss.maxHp;
      fresh.sides[1].gold = -60;
    }
    if (mate) {
      const friend = E.leaderOf(fresh, fresh.sides.length - 1);
      if (mate.leader) Object.assign(friend, { xp: mate.leader.xp, relic: mate.leader.relic });
      E.refreshStats(friend);
      friend.hp = friend.maxHp;
    }
    return fresh;
  }

  /** Birimleri önderin çevresine, girebilecekleri en yakın boş hex'lere koyar. Senaryoda gelenler sadıktır. */
  function placeUnits(target, side, types, loyal = false) {
    const home = E.leaderOf(target, side).hex;
    for (const type of types) {
      const unit = E.spawn(target, type, side, home, { loyal });
      if (unit && side === target.side) Object.assign(unit, { moves: unit.mp, attacksLeft: 1, resting: true });
    }
  }

  async function resumeGame(saved) {
    const tape = window.Tape.saved(saved);
    // Eski sürüm odadaki savaşı da buraya yazabiliyordu: uzaktaki orduları bilgisayar devralır, yoksa sıra onlarda takılır.
    for (const side of saved.sides) {
      if (side.controller !== "remote") continue;
      side.controller = "ai";
      side.bot = false;
      delete side.owner;
    }
    await enterGame(saved);
    if (tape) window.Tape.resume(tape);
    await begin();
  }

  // ---------------------------------------------------------------- girdiler

  function bindInput() {
    const canvas = $("sahne");
    const keys = new Set();
    let press = null;
    let pointer = null;
    const turnBy = (angle) => { V.cam.wantYaw += angle; };
    const zoomBy = (factor) => { V.cam.wantDist = Math.max(6, Math.min(27, V.cam.wantDist * factor)); };
    const slide = (dx, dy) => {
      const scale = V.cam.dist * 0.00115;
      const sin = Math.sin(V.cam.yaw);
      const cos = Math.cos(V.cam.yaw);
      V.cam.wantX -= (dx * cos + dy * sin * 1.25) * scale;
      V.cam.wantZ -= (-dx * sin + dy * cos * 1.25) * scale;
    };

    // İki parmak: aralık yakınlaştırır, burma döndürür, birlikte sürükleme kaydırır.
    const fingers = new Map();
    let grip = null;
    let held = 0;
    const gripNow = () => {
      const [a, b] = [...fingers.values()];
      return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, wide: Math.max(20, Math.hypot(b.x - a.x, b.y - a.y)), angle: Math.atan2(b.y - a.y, b.x - a.x) };
    };
    const release = (event) => {
      clearTimeout(held);
      fingers.delete(event.pointerId);
      if (fingers.size < 2) grip = null;
    };

    canvas.addEventListener("pointerdown", (event) => {
      if (event.pointerType === "touch") {
        fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
        canvas.setPointerCapture(event.pointerId);
        clearTimeout(held);
        if (fingers.size >= 2) {
          press = null;
          grip = gripNow();
          return;
        }
        // Dokunmatikte basılı tutmak sağ tıktır.
        held = setTimeout(() => {
          if (!press || press.moved || fingers.size !== 1) return;
          press = null;
          const hex = V.pick(event.clientX, event.clientY);
          onHover(hex);
          contextMenu(hex, event.clientX, event.clientY);
        }, 550);
      }
      press = { x: event.clientX, y: event.clientY, button: event.button, moved: false };
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener("pointermove", (event) => {
      if (fingers.has(event.pointerId)) fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (grip && fingers.size >= 2) {
        const now = gripNow();
        const twist = Math.atan2(Math.sin(now.angle - grip.angle), Math.cos(now.angle - grip.angle));
        zoomBy(grip.wide / now.wide);
        turnBy(twist);
        slide(now.x - grip.x, now.y - grip.y);
        grip = now;
        return;
      }
      if (event.pointerType !== "touch") pointer = { x: event.clientX, y: event.clientY };
      if (!press) return;
      const dx = event.clientX - press.x;
      const dy = event.clientY - press.y;
      if (!press.moved && Math.hypot(dx, dy) < 6) return;
      press.moved = true;
      if (press.button === 2) {
        turnBy(-dx * 0.006);
      } else slide(dx, dy);
      press.x = event.clientX;
      press.y = event.clientY;
    });
    canvas.addEventListener("pointerup", (event) => {
      release(event);
      const was = press;
      press = null;
      if (!was || was.moved || !playing) return;
      if (was.button === 2) {
        const hex = V.pick(event.clientX, event.clientY);
        onHover(hex);
        contextMenu(hex, event.clientX, event.clientY);
      }
      else if (was.button === 0) {
        const hex = V.pick(event.clientX, event.clientY);
        onHover(hex);
        onClick(hex);
      }
    });
    canvas.addEventListener("pointercancel", (event) => {
      release(event);
      press = null;
    });
    canvas.addEventListener("pointerleave", () => { pointer = null; });
    document.addEventListener("contextmenu", (event) => { if (!event.target.closest?.("input, textarea, #oda-bag, .kod")) event.preventDefault(); });
    canvas.addEventListener("wheel", (event) => {
      event.preventDefault();
      zoomBy(Math.exp(event.deltaY * 0.0011));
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
      if (App && event.key === "F11") {
        event.preventDefault();
        toggleFullscreen();
        return;
      }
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
        else if (playing && (selected !== null || aim)) select(null);
        else if (playing) pauseWindow();
        return;
      }
      if (windowOpen() || !playing || event.ctrlKey || event.metaKey || event.altKey) return;
      const key = event.key.toLocaleLowerCase("en");
      keys.add(key);
      if (event.repeat) return;
      if (replay && key === " ") {
        event.preventDefault();
        replay.paused = !replay.paused;
        window.Tape.drawBar(replay);
        return;
      }
      const action = Object.keys(KEYS).find((name) => keyOf(name) === key);
      const work = {
        next: nextUnit, undo, brace: braceUnit, recruit: () => recruitWindow(), power: usePower, threat: toggleThreat, plan: togglePlan, end: endTurn, chat: () => window.Room.chatLine(),
        stats: () => window.Stats.window(closeWindow), leader: () => V.focus((E.leaderOf(state, viewer()) || state.units[0]).hex),
        grid: () => {
          V.showGrid = !V.showGrid;
          V.grid.visible = V.showGrid;
        },
      }[action];
      if (!work) return;
      event.preventDefault();
      work();
    });
    window.addEventListener("keyup", (event) => keys.delete(event.key.toLocaleLowerCase("en")));
    window.addEventListener("blur", () => keys.clear());
    /** Sıra başkasındayken biraz daha hızlı; Boşluk basılıyken dört kat. */
    const hurry = () => {
      const waiting = playing && !replay && !isHumanTurn();
      V.rush = waiting ? (keys.has(" ") ? 4 : 1.5) : 1;
    };

    let minimapClock = 0;
    V.onFrame = (dt) => {
      hurry();
      const pan = V.cam.dist * dt * 0.9;
      const x = (keys.has("d") || keys.has("arrowright") ? 1 : 0) - (keys.has("a") || keys.has("arrowleft") ? 1 : 0);
      const z = (keys.has("s") || keys.has("arrowdown") ? 1 : 0) - (keys.has("w") || keys.has("arrowup") ? 1 : 0);
      V.cam.wantX += (x * Math.cos(V.cam.yaw) + z * Math.sin(V.cam.yaw)) * pan;
      V.cam.wantZ += (-x * Math.sin(V.cam.yaw) + z * Math.cos(V.cam.yaw)) * pan;
      if (keys.has(keyOf("turnLeft"))) V.cam.wantYaw -= dt * 1.6;
      if (keys.has(keyOf("turnRight"))) V.cam.wantYaw += dt * 1.6;
      if (pointer && !press && playing && !windowOpen() && !window.ContextMenu.shown) onHover(V.pick(pointer.x, pointer.y));
      minimapClock += dt;
      window.Menu.drift(dt);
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
    bindDeck();
    bind("d-savun", braceUnit);
    bind("d-geri", undo);
    bind("d-guc", usePower);
    bind("d-buyu", spellWindow);
    bind("d-tehdit", toggleThreat);
    bind("d-plan", togglePlan);
    bind("plan-uygula", runPlan);
    bind("plan-geri", undo);
    bind("plan-birak", leavePlan);
    bind("d-sonraki", nextUnit);
    bind("d-bitir", endTurn);
    bind("d-yardim", whenClear(helpWindow));
    bind("d-ansiklopedi", whenClear(() => encyclopedia(state.sides[viewer()].faction)));
    bind("d-menu", whenClear(pauseWindow));
    bind("ogut-geri", () => showTip(-1));
    bind("ogut-ileri", () => showTip(1));
    bind("d-ses", () => setOption("sound", !options.sound));
    bind("d-hiz", () => setOption("speed", V.speed >= 4 ? 1 : V.speed * 2));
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
      document.querySelectorAll("[data-ikon]").forEach((element) => element.insertAdjacentHTML("afterbegin", Icon.svg(element.dataset.ikon)));
      await loading("Ordular toplanıyor…");
      state = E.newGame({ map: { id: "taskopru" }, seed: 7, sides: [{ faction: "human", controller: "ai" }, { faction: "orc", controller: "ai" }] });
      await V.init($("sahne"));
      V.adopt(state);
      window.Menu.draw();
      guardPicture();
      applyOptions();
      if (options.language !== "tr") window.Language.use(options.language);
      bindInput();
      labelKeys();
      busy = false;
      tip = Math.floor(Math.random() * window.Menu.TIPS.length);
      $("surum").textContent = App?.version ? `Sürüm ${App.version}` : "";
      mainMenu();
      loaded();
      const back = sessionStorage.getItem(RETURN_KEY) && localStorage.getItem(SAVE_KEY);
      sessionStorage.removeItem(RETURN_KEY);
      if (back && read(SAVE_KEY)?.version === SAVE_VERSION) await resumeGame(read(SAVE_KEY));
      else await window.Room.resume();
    } catch (error) {
      console.error(error);
      $("yukleme").innerHTML = `<h1>Açılamadı</h1><p>${error.message}</p><p>Tarayıcında WebGL açık olmalı (Chrome, Edge veya Firefox güncel sürüm).</p>`;
    }
  }

  window.Game = {
    get replay() { return replay; }, watchReplay, watchMoves, leaveReplay, dialogue, campaignOf, progressOf, battleTitle, sideOf, startScenario, scenarioState, options, setOption, turnNumber, viewer: () => viewer(),
    get state() { return state; }, get busy() { return busy; }, get playing() { return playing; },
    openWindow, closeWindow, on, enterGame, begin, placeUnits, mapPreview, togglePlan, runPlan, note, read, write, MAPS_KEY, setEscape(handler) { onEscape = handler; }, get threatOn() { return threatOn; }, get selected() { return selected; },
    leave() {
      Net.flush();
      session += 1;
      playing = false;
      mainMenu();
    },
    takeState, reseat, goLocal, timeUp, digest, canSee, slotsWindow, setup, startSkirmish, setupWindow, campaignWindow, encyclopedia, endTurn, select, onClick, refresh, mainMenu, perform, act, confirmWindow, settingsWindow, resumeGame,
  };
  boot();
})();
