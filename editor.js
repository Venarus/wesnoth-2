// Harita editoru: boya, dene, kaydet, kod olarak paylas.
(function () {
  "use strict";

  const E = window.Engine;
  const $ = (id) => document.getElementById(id);
  const ORDER = "grfhmwdsavckbuyl";
  const TONES = { g: "#7ba34c", r: "#b5925f", b: "#8a5a33", f: "#3c6a34", h: "#a58f56", m: "#8d877e", w: "#4d8a9c", d: "#1f4a63", s: "#55683a", a: "#d8c48a", v: "#e9dcb2", c: "#77716a", k: "#e2b13c", u: "#6d655f", y: "#7a6490", l: "#e2571b" };
  const SIGNS = { f: "♣", h: "∩", m: "▲", v: "⌂", c: "▦", k: "♛", s: "≈", b: "=", y: "♠", d: "≋", l: "♨" };
  let map = null;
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
    if (keeps.length > 2) list.push("İkiden çok iç kale var; en soldaki ve en sağdaki kullanılacak.");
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
        g.font = `${scale * 0.9}px "Segoe UI Emoji", serif`;
        g.fillText("🎁", x, y);
      }
    }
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
    const valid = Number.isInteger(m.w) && Number.isInteger(m.h) && m.w % 2 === 1 && m.w >= 11 && m.w <= 41 && m.h >= 9 && m.h <= 29
      && typeof m.c === "string" && m.c.length === m.w * m.h && [...m.c].every((t) => ORDER.includes(t)) && E.THEMES[m.t] && Array.isArray(m.s);
    if (!valid) throw new Error("Harita kodu bozuk ya da eksik kopyalanmış.");
    return { id: "ozel", name: String(m.n).replace(/[<>&"]/g, "").slice(0, 40) || "Harita", theme: m.t, w: m.w, h: m.h, cells: m.c, chests: m.s.filter((h) => Number.isInteger(h) && h >= 0 && h < m.w * m.h) };
  }

  function render() {
    const saved = Game.read(Game.MAPS_KEY, []);
    $("editor").innerHTML = `
      <div class="ed-sol levha">
        <h2>Harita Editörü</h2>
        <label>Ad <input id="ed-ad" maxlength="40" value="${map.name}"></label>
        <label>Tema <select id="ed-tema">${Object.entries(E.THEMES).map(([k, t]) => `<option value="${k}" ${k === map.theme ? "selected" : ""}>${t.name}</option>`).join("")}</select></label>
        <div class="ed-palet">${[...ORDER].map((t) => `<button data-boya="${t}" class="${brush === t ? "secili" : ""}"><i style="background:${TONES[t]}">${SIGNS[t] || ""}</i>${E.TERRAIN[t].name}</button>`).join("")}<button data-boya="sandik" class="${brush === "sandik" ? "secili" : ""}"><i>🎁</i>Sandık</button></div>
        <div class="secim">${[1, 2, 3].map((n) => `<button data-uc="${n}" class="${size === n ? "secili" : ""}">Fırça ${n}</button>`).join("")}</div>
        <label class="kutucuk"><input type="checkbox" id="ed-ayna" ${mirrored ? "checked" : ""}>İki tarafı eşit tut</label>
        <p id="ed-durum"></p>
      </div>
      <div class="ed-orta"><canvas id="ed-tuval"></canvas></div>
      <div class="ed-sag levha">
        <button class="ana" id="ed-oyna">Oyna</button><button id="ed-kaydet">Kaydet</button><button id="ed-geri">Geri Al</button>
        <button id="ed-kod">Paylaşım Kodu</button><button id="ed-al">Kod ile Al</button>
        <legend>Yeni</legend>
        <div class="secim">${[[21, 13, "Küçük"], [25, 17, "Orta"], [31, 21, "Büyük"], [37, 25, "Dev"]].map(([w, h, n]) => `<button data-yeni="${w}|${h}">${n}</button>`).join("")}</div>
        <button id="ed-uret">Rastgele Üret</button>
        <legend>Haritalarım</legend>
        <div class="ed-liste">${saved.map((m, i) => `<div><button data-ac="${i}">${m.name}</button><button data-at="${i}" title="Sil">✕</button></div>`).join("") || '<span class="bos">Henüz yok</span>'}</div>
        <button id="ed-cik">Ana Menü</button>
      </div>`;
    sizeUp();
    scale = layout();
    draw();
    bind();
  }

  function remember() {
    history.push(JSON.stringify(map));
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
      list.splice(Number(b.dataset.at), 1);
      Game.write(Game.MAPS_KEY, list);
      render();
    });
    click("#ed-geri", () => { if (history.length) { map = JSON.parse(history.pop()); render(); } });
    click("#ed-kaydet", () => { store(); render(); });
    click("#ed-cik", close);
    click("#ed-oyna", () => {
      const at = store();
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
    click("#ed-kod", () => {
      Game.openWindow(`<h2>Paylaşım kodu</h2><p>Bu metnin tamamını arkadaşına gönder. O da editörde "Kod ile Al" desin.</p><textarea id="ed-metin" readonly rows="6">${encode(map)}</textarea><div class="eylemler"><button id="ed-kopya">Kopyala</button><button class="ana" id="ed-kapat">Kapat</button></div>`);
      Game.on("#ed-kopya", (b) => { $("ed-metin").select(); navigator.clipboard?.writeText($("ed-metin").value); document.execCommand("copy"); b.textContent = "Kopyalandı"; });
      Game.on("#ed-kapat", Game.closeWindow);
      Game.setEscape(Game.closeWindow);
    });
    click("#ed-al", () => {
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
    $("ed-ad").addEventListener("input", (e) => { map.name = e.target.value.replace(/[<>&"]/g, "") || "Harita"; });
    $("ed-tema").addEventListener("change", (e) => { map.theme = e.target.value; });
    $("ed-ayna").addEventListener("change", (e) => { mirrored = e.target.checked; });
    const canvas = $("ed-tuval");
    let last = null;
    const paint = (event) => {
      const h = hexAt(event);
      if (h === null || h === last) return;
      last = h;
      setCell(h, brush);
      draw();
    };
    canvas.addEventListener("pointerdown", (event) => {
      remember();
      painting = true;
      last = null;
      canvas.setPointerCapture(event.pointerId);
      paint(event);
    });
    canvas.addEventListener("pointermove", (event) => { if (painting && brush !== "sandik" && brush !== "k") paint(event); });
    canvas.addEventListener("pointerup", () => { painting = false; });
  }

  function close() {
    $("editor").hidden = true;
    if (Game.state) E.loadMap(Game.state.map);
  }

  window.MapEditor = {
    open() {
      if (!map) {
        map = blank(25, 17);
        E.loadMap({ id: "uretim", theme: "yaz", w: 25, h: 17, seed: 2024, water: 0.3, forest: 0.4, rock: 0.35 });
        map = { ...map, cells: E.MAP.map((t) => (t === "." ? "g" : t)).join(""), chests: [...E.chestSpots] };
      }
      $("editor").hidden = false;
      render();
    },
    encode, decode, get map() { return map; },
  };
})();
