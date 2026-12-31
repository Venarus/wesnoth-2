// Ana menunun parsomen haritasi ve armasi. Hepsi kodla cizilir, hazir gorsel kullanilmaz.
(function () {
  "use strict";

  function dice(seed) {
    let s = seed;
    return () => {
      s = (s * 16807) % 2147483647;
      return s / 2147483647;
    };
  }

  function drawParchment(canvas) {
    const w = canvas.width = 1600;
    const h = canvas.height = 1000;
    const g = canvas.getContext("2d");
    const rand = dice(4711);
    const between = (a, b) => a + (b - a) * rand();

    // Ahşap masa
    const plank = h / 6;
    for (let i = 0; i < 6; i++) {
      const tone = between(26, 40);
      g.fillStyle = `rgb(${tone * 2.1}, ${tone * 1.25}, ${tone * 0.72})`;
      g.fillRect(0, i * plank, w, plank);
      for (let k = 0; k < 60; k++) {
        const y = i * plank + between(3, plank - 3);
        g.strokeStyle = `rgba(${rand() > 0.5 ? "10,5,2" : "150,95,55"}, ${between(0.05, 0.2)})`;
        g.lineWidth = between(0.5, 2.2);
        g.beginPath();
        g.moveTo(0, y);
        for (let x = 0; x <= w; x += 80) g.lineTo(x, y + Math.sin(x * 0.006 + k) * between(0, 5));
        g.stroke();
      }
      g.fillStyle = "rgba(0,0,0,.6)";
      g.fillRect(0, (i + 1) * plank - 3, w, 4);
    }

    // Parşömen: kenarı yırtık çokgen
    const edge = [];
    const jag = (x, y) => edge.push([x + between(-5, 5), y + between(-5, 5)]);
    for (let x = 60; x < 1540; x += 18) jag(x, 46 + Math.sin(x * 0.01) * 7);
    for (let y = 50; y < 950; y += 18) jag(1540 + Math.sin(y * 0.012) * 8, y);
    for (let x = 1540; x > 60; x -= 18) jag(x, 952 + Math.sin(x * 0.008) * 8);
    for (let y = 950; y > 50; y -= 18) jag(58 + Math.sin(y * 0.014) * 7, y);
    const outline = new Path2D();
    edge.forEach(([x, y], i) => (i ? outline.lineTo(x, y) : outline.moveTo(x, y)));
    outline.closePath();
    g.save();
    g.shadowColor = "rgba(0,0,0,.85)";
    g.shadowBlur = 36;
    g.shadowOffsetY = 14;
    g.fillStyle = "#c9a669";
    g.fill(outline);
    g.restore();
    g.save();
    g.clip(outline);
    const paper = g.createRadialGradient(800, 480, 120, 800, 500, 980);
    paper.addColorStop(0, "#dcc08a");
    paper.addColorStop(0.65, "#c8a467");
    paper.addColorStop(1, "#8d6433");
    g.fillStyle = paper;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      const [x, y, r] = [between(50, 1550), between(40, 960), between(14, 120)];
      const stain = g.createRadialGradient(x, y, 0, x, y, r);
      const dark = rand() > 0.45;
      stain.addColorStop(0, dark ? "rgba(110,70,28,.09)" : "rgba(255,236,190,.11)");
      stain.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = stain;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }

    // Deniz ve kıyı
    const coast = [];
    for (let y = 40; y <= 960; y += 12) {
      coast.push([350 + Math.sin(y * 0.0065) * 90 + Math.sin(y * 0.021 + 1) * 34 + Math.sin(y * 0.05) * 13 + between(-5, 5), y]);
    }
    const sea = new Path2D();
    sea.moveTo(0, 0);
    coast.forEach(([x, y]) => sea.lineTo(x, y));
    sea.lineTo(0, h);
    sea.closePath();
    g.fillStyle = "rgba(96,128,122,.55)";
    g.fill(sea);
    g.save();
    g.clip(sea);
    g.strokeStyle = "rgba(48,58,50,.35)";
    g.lineWidth = 1;
    for (let i = 0; i < 32; i++) {
      const a = i * Math.PI / 16;
      g.beginPath();
      g.moveTo(205, 560);
      g.lineTo(205 + Math.cos(a) * 1400, 560 + Math.sin(a) * 1400);
      g.stroke();
    }
    for (let ring = 1; ring < 5; ring++) {
      g.strokeStyle = `rgba(40,60,58,${0.42 - ring * 0.08})`;
      g.beginPath();
      coast.forEach(([x, y], i) => (i ? g.lineTo(x - ring * 9, y) : g.moveTo(x - ring * 9, y)));
      g.stroke();
    }
    g.restore();
    const ink = "#4a2f16";
    g.strokeStyle = ink;
    g.lineWidth = 3;
    g.beginPath();
    coast.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.stroke();

    // Nehirler
    const river = (points, width) => {
      const path = () => {
        g.beginPath();
        g.moveTo(...points[0]);
        for (let i = 1; i < points.length - 1; i++) {
          g.quadraticCurveTo(...points[i], (points[i][0] + points[i + 1][0]) / 2, (points[i][1] + points[i + 1][1]) / 2);
        }
        g.lineTo(...points[points.length - 1]);
      };
      g.lineCap = "round";
      g.lineJoin = "round";
      path();
      g.strokeStyle = ink;
      g.lineWidth = width + 4;
      g.stroke();
      path();
      g.strokeStyle = "#8fb0a8";
      g.lineWidth = width;
      g.stroke();
    };
    river([[372, 470], [450, 500], [520, 452], [610, 500], [700, 440], [800, 462], [880, 520], [980, 480], [1080, 520], [1150, 440], [1230, 420], [1330, 350], [1420, 360], [1545, 300]], 13);
    river([[880, 505], [900, 590], [850, 660], [890, 740], [840, 830], [870, 955]], 8);
    river([[1160, 440], [1190, 330], [1140, 240], [1190, 150], [1170, 60]], 8);

    const mountain = (x, y, s) => {
      g.fillStyle = "rgba(146,106,60,.6)";
      g.beginPath();
      g.moveTo(x - s, y);
      g.lineTo(x - s * 0.1, y - s * 1.25);
      g.lineTo(x + s, y);
      g.fill();
      g.fillStyle = "rgba(74,46,20,.45)";
      g.beginPath();
      g.moveTo(x - s * 0.1, y - s * 1.25);
      g.lineTo(x + s, y);
      g.lineTo(x + s * 0.15, y);
      g.lineTo(x + s * 0.2, y - s * 0.55);
      g.fill();
      g.strokeStyle = ink;
      g.lineWidth = 1.8;
      g.beginPath();
      g.moveTo(x - s, y);
      g.lineTo(x - s * 0.45, y - s * 0.62);
      g.lineTo(x - s * 0.1, y - s * 1.25);
      g.lineTo(x + s * 0.4, y - s * 0.68);
      g.lineTo(x + s, y);
      g.stroke();
    };
    const range = (cx, cy, rx, ry, count, min, max) => {
      const list = Array.from({ length: count }, () => {
        const a = rand() * 6.28;
        const d = Math.sqrt(rand());
        return [cx + Math.cos(a) * d * rx, cy + Math.sin(a) * d * ry, between(min, max)];
      }).sort((a, b) => a[1] - b[1]);
      list.forEach((m) => mountain(...m));
    };
    range(760, 230, 250, 90, 46, 14, 34);
    range(1370, 610, 110, 130, 30, 16, 36);
    range(1330, 180, 120, 60, 18, 13, 26);

    const tree = (x, y, s, tone) => {
      g.fillStyle = `rgb(${tone * 0.62}, ${tone}, ${tone * 0.42})`;
      g.strokeStyle = "rgba(24,30,12,.8)";
      g.lineWidth = 1;
      g.beginPath();
      g.arc(x, y - s * 0.5, s * 0.6, 0, 7);
      g.fill();
      g.stroke();
      g.fillStyle = "rgba(190,200,110,.28)";
      g.beginPath();
      g.arc(x - s * 0.18, y - s * 0.68, s * 0.24, 0, 7);
      g.fill();
    };
    const forest = (cx, cy, rx, ry, count) => {
      Array.from({ length: count }, () => {
        const a = rand() * 6.28;
        const d = Math.sqrt(rand());
        return [cx + Math.cos(a) * d * rx, cy + Math.sin(a) * d * ry, between(9, 16), between(62, 96)];
      }).sort((a, b) => a[1] - b[1]).forEach((t) => tree(...t));
    };
    forest(590, 385, 115, 50, 150);
    forest(1010, 640, 95, 62, 130);
    forest(1450, 440, 60, 74, 80);
    forest(560, 640, 70, 44, 70);
    g.strokeStyle = "rgba(52,84,74,.7)";
    g.lineWidth = 2;
    for (let i = 0; i < 80; i++) {
      const [x, y] = [between(930, 1110), between(320, 400)];
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + between(12, 26), y);
      g.stroke();
    }

    const town = (x, y, s = 1) => {
      g.fillStyle = "#7c2f1a";
      g.strokeStyle = "#2b1508";
      g.lineWidth = 1.6;
      for (const [dx, tw, th] of [[-15, 9, 21], [-5, 12, 14], [7, 9, 25]]) {
        g.fillRect(x + dx * s, y - th * s, tw * s, th * s);
        g.strokeRect(x + dx * s, y - th * s, tw * s, th * s);
        g.beginPath();
        g.moveTo(x + (dx - 1.5) * s, y - th * s);
        g.lineTo(x + (dx + tw / 2) * s, y - (th + 9) * s);
        g.lineTo(x + (dx + tw + 1.5) * s, y - th * s);
        g.fill();
        g.stroke();
      }
    };
    const label = (text, x, y, size, turn = 0, spacing = 0) => {
      g.save();
      g.translate(x, y);
      g.rotate(turn);
      g.font = `italic ${size}px "Palatino Linotype", Palatino, Georgia, serif`;
      g.textAlign = "center";
      if ("letterSpacing" in g) g.letterSpacing = `${spacing}px`;
      g.lineWidth = 4;
      g.strokeStyle = "rgba(222,194,140,.75)";
      g.strokeText(text, 0, 0);
      g.fillStyle = "#2f1b0b";
      g.fillText(text, 0, 0);
      g.restore();
    };
    town(800, 452);
    town(470, 545, 0.9);
    town(700, 800, 1.35);
    town(1215, 760);
    town(1060, 240, 0.8);
    // Senaryonun izlediği yol
    g.strokeStyle = "#8d1f12";
    g.lineWidth = 3.5;
    g.setLineDash([11, 9]);
    g.beginPath();
    g.moveTo(700, 780);
    g.quadraticCurveTo(720, 600, 800, 470);
    g.quadraticCurveTo(960, 560, 1010, 640);
    g.quadraticCurveTo(1200, 700, 1370, 590);
    g.stroke();
    g.setLineDash([]);
    [[800, 482, "1"], [1010, 650, "2"], [1370, 600, "3"]].forEach(([x, y, n]) => {
      g.fillStyle = "#8d1f12";
      g.beginPath();
      g.arc(x, y, 14, 0, 7);
      g.fill();
      g.strokeStyle = "#f0d69a";
      g.lineWidth = 2;
      g.stroke();
      g.fillStyle = "#ffeec4";
      g.font = "bold 17px Georgia, serif";
      g.textAlign = "center";
      g.fillText(n, x, y + 6);
    });
    label("BÜYÜK OKYANUS", 175, 275, 23, 1.36, 5);
    label("Yeşilyaprak Ormanı", 590, 350, 25);
    label("Demirdağ", 760, 362, 28, 0, 4);
    label("Taşköprü", 868, 432, 23);
    label("Akliman", 470, 572, 20);
    label("Aldershan", 778, 800, 25);
    label("Ölüler Ormanı", 1010, 735, 24);
    label("Ateşkanat Zirvesi", 1370, 755, 25);
    label("Sisli Bataklık", 1020, 300, 21);
    label("Ulu Irmak", 1080, 498, 20, 0.02, 3);
    label("Kızıl Bozkır", 1190, 850, 26, -0.05, 4);
    label("Orkdiş", 1240, 788, 20);

    // Pusula
    g.save();
    g.translate(205, 560);
    for (const [r, lw] of [[78, 5], [66, 2], [30, 2]]) {
      g.strokeStyle = "#6b4517";
      g.lineWidth = lw;
      g.beginPath();
      g.arc(0, 0, r, 0, 7);
      g.stroke();
    }
    for (let i = 0; i < 16; i++) {
      const long = i % 4 === 0 ? 92 : i % 2 === 0 ? 62 : 38;
      for (const side of [-1, 1]) {
        g.fillStyle = side < 0 ? "#d9b264" : "#5d3a12";
        g.beginPath();
        g.moveTo(0, -long);
        g.lineTo(side * 9, -14);
        g.lineTo(0, 0);
        g.fill();
      }
      g.rotate(Math.PI / 8);
    }
    g.restore();

    // Süslü çerçeve ve katlama izleri
    g.strokeStyle = "rgba(60,34,12,.75)";
    for (const [inset, lw] of [[78, 3], [98, 1.5]]) {
      g.lineWidth = lw;
      g.strokeRect(inset, inset - 12, w - inset * 2, h - inset * 2 + 24);
    }
    g.lineWidth = 1.3;
    const knot = (x, y) => {
      g.beginPath();
      g.moveTo(x - 7, y);
      g.lineTo(x, y - 7);
      g.lineTo(x + 7, y);
      g.lineTo(x, y + 7);
      g.closePath();
      g.stroke();
    };
    for (let x = 100; x < w - 90; x += 20) {
      knot(x, 76);
      knot(x, h - 76);
    }
    for (let y = 98; y < h - 90; y += 20) {
      knot(88, y);
      knot(w - 88, y);
    }
    for (const x of [540, 1070]) {
      const fold = g.createLinearGradient(x - 16, 0, x + 16, 0);
      fold.addColorStop(0, "rgba(60,30,8,0)");
      fold.addColorStop(0.48, "rgba(60,30,8,.2)");
      fold.addColorStop(0.52, "rgba(255,240,205,.24)");
      fold.addColorStop(1, "rgba(255,240,205,0)");
      g.fillStyle = fold;
      g.fillRect(x - 16, 0, 32, h);
    }
    g.restore();
    g.strokeStyle = "rgba(48,24,6,.8)";
    g.lineWidth = 3;
    g.stroke(outline);
    const vignette = g.createRadialGradient(w / 2, h / 2, 420, w / 2, h / 2, 1050);
    vignette.addColorStop(0, "rgba(0,0,0,0)");
    vignette.addColorStop(1, "rgba(0,0,0,.6)");
    g.fillStyle = vignette;
    g.fillRect(0, 0, w, h);
  }

  // Çapraz kılıçların önünde armalı kalkan; düz renk, elle çizilmiş çizgi.
  const sword = (flip) => `<g transform="translate(152 66) scale(${flip} 1) rotate(42)">
    <path d="M-5.500-78L0-90L5.500-78V44H-5.500Z" fill="#aab6c6"/><path d="M0-90L5.500-78V44H0Z" fill="#7f8da1"/>
    <path d="M-21 44H21V51H-21Z" fill="#c1913f"/><path d="M-4 51H4V73H-4Z" fill="#5c3a1d"/><circle cy="78" r="6.500" fill="#c1913f"/></g>`;
  const logo = () => `<svg viewBox="0 0 304 176" role="img" aria-label="Wesnoth 2">${sword(1)}${sword(-1)}
    <g transform="translate(97 6) scale(1.1)"><path d="M50 2C62 9 78 12 94 11C97 52 86 82 50 98C14 82 3 52 6 11C22 12 38 9 50 2Z" fill="#c1913f"/>
      <path d="M50 10C62 16 75 18.500 87 18.500C88 52 79 76 50 90C21 76 12 52 13 18.500C25 18.500 38 16 50 10Z" fill="#1d4377"/>
      <path transform="translate(23 17) scale(.54)" fill="#f1e2b8" fill-rule="evenodd" d="${window.Icon.CRESTS.human}"/></g>
    <text x="152" y="160" text-anchor="middle" font-family="Grenze, Palatino, Georgia, serif" font-weight="500" font-size="62" fill="#f4f1e6" stroke="#0c1228" stroke-width="9" stroke-linejoin="round" paint-order="stroke">Wesnoth 2</text></svg>`;

  const TIPS = [
    ["Düşman nadir bir araziden senden çok yararlanıyorsa, orayı sen tut. Kullanmasan bile onu mahrum bırakırsın.", "Taktik Defteri"],
    ["Ork ordusuna karşı gündüz ilerle, gece surlara çekil. Aynı ork gece %66 daha sert vurur.", "Teğmen Aldric"],
    ["Bir köyü tutan tek yaralı asker, açıkta ölen iki sağlam askerden iyidir.", "Taktik Defteri"],
    ["İskelete kılıç sallama. Topuzun yoksa ateş yak, ateşin yoksa kaç.", "Büyücü Merek"],
    ["Elfin gizli silahı yayı değil, arkasındaki ağaçtır.", "Yüzbaşı Ilyandir"],
    ["Askerlerini yan yana diz. Aralarından bir düşman geçebiliyorsa arkanda bir düşman var demektir.", "Taktik Defteri"],
    ["Cüceye 'geri çekil' denmez. 'Daha yüksek tepeye taşın' denir.", "Thrain"],
    ["Parlayan sandıklarda yadigâr saklıdır. Onu en çok işine yarayacak askere aldır.", "Hazine avcısı Doran"],
    ["Önder gücünü ilk fırsatta değil, doğru anda kullan. Yenilenmesi turlar sürer.", "Taktik Defteri"],
    ["Kervanın önünde değil, yanında yürü. Düşman önce en yakınına saldırır.", "Teğmen Aldric"],
    ["Kadim bir canavarı tek kılıçla değil, altı yönden aynı anda yık.", "Thrain"],
    ["Yağmurda ejder ateşi zayıflar. Bazen en iyi komutan havadır.", "Kertenkele Kâhini"],
  ];

  const stage = { turn: 0, fight: 0, busy: false };
  window.Menu = {
    TIPS, scene: null,
    /** Gökyüzü şeridi: günün altı dilimi ve yer altı. day: dilimin sırası, mağarada -1. */
    sky(day) {
      const [top, low, x, y, disc, hill] = [
        ["#41558f", "#f0a878", 172, 38, "#ffd9a0", "#2c2c3a"], ["#4d90d0", "#bfe0f0", 196, 18, "#fff4c4", "#2f5233"], ["#3f86cc", "#a5d3ee", 232, 15, "#fff8d8", "#2f5a34"],
        ["#50407a", "#ea7f48", 262, 38, "#ffb45e", "#2b2433"], ["#0b1434", "#2c3c74", 206, 17, "#e9eefc", "#080d1e"], ["#070d25", "#1a2857", 246, 22, "#dfe6fa", "#050a18"],
      ][day] || ["#17131d", "#33293c", 0, 0, "", "#0b090f"];
      const stars = day < 4 ? "" : [[150, 12], [172, 30], [188, 8], [226, 34], [268, 10], [282, 28], [130, 26], [110, 9]].map(([a, b]) => `<circle cx="${a}" cy="${b}" r="1" fill="#cfd9f5"/>`).join("");
      const body = !disc ? '<path d="M176 52L186 26L194 52ZM202 52L208 34L215 52ZM246 0L253 24L260 0ZM270 0L275 15L280 0Z" fill="#54456a"/>' : `${day < 4 ? `<circle cx="${x}" cy="${y}" r="17" fill="${disc}" opacity=".28"/>` : ""}<circle cx="${x}" cy="${y}" r="9.500" fill="${disc}"/>${day < 4 ? "" : `<circle cx="${x + 4}" cy="${y - 3}" r="8" fill="${top}"/>`}`;
      return `<svg viewBox="0 0 290 52" preserveAspectRatio="xMaxYMid slice" aria-hidden="true"><defs><linearGradient id="gok" x2="0" y2="1"><stop stop-color="${top}"/><stop offset="1" stop-color="${low}"/></linearGradient></defs>
        <path d="M0 0H290V52H0Z" fill="url(#gok)"/>${stars}${body}<path d="M0 44C40 36 70 41 104 45C140 49 168 40 204 42C238 44 262 38 290 41V52H0Z" fill="${hill}"/></svg>`;
    },
    /** Menünün arkasına gerçek bir savaş alanı kurar. Düşük grafikte parşömen harita kalır. */
    async enliven() {
      const [E, V] = [window.Engine, window.View];
      const menu = document.getElementById("anamenu");
      const turn = ++stage.turn;
      await new Promise((done) => setTimeout(done, 700));
      if (turn !== stage.turn || menu.hidden || document.hidden || V.info().level === "dusuk") return;
      const factions = Object.keys(E.FACTIONS);
      const a = factions[Math.floor(Math.random() * factions.length)];
      const b = factions.filter((f) => f !== a)[Math.floor(Math.random() * (factions.length - 1))];
      const maps = Object.keys(E.MAPS);
      const state = E.newGame({ map: { id: maps[Math.floor(Math.random() * maps.length)] }, relics: false, firstTurn: 1 + Math.floor(Math.random() * 5), sides: [{ faction: a, controller: "ai" }, { faction: b, controller: "ai" }] });
      // Haritanın ortasına yakın, düz ve geniş bir yer: iki sıra karşı karşıya.
      const middle = E.id(Math.floor(E.W / 2), Math.floor(E.H / 2));
      const room = (h) => E.HEXES.filter((n) => E.distance(n, h) <= 3 && "gfhrauyv".includes(E.MAP[n])).length;
      const centre = E.HEXES.filter((h) => E.distance(h, middle) <= 7).sort((x, y) => room(y) - room(x))[0];
      const line = (side, step) => {
        const pool = Object.keys(E.FACTIONS[side ? b : a].recruits);
        const spots = E.HEXES.filter((h) => E.distance(h, centre) <= 4 && Math.abs(E.col(h) - E.col(centre) - step) <= 1 && !E.unitAt(state, h)).sort((x, y) => E.distance(x, centre) - E.distance(y, centre)).slice(0, 7);
        spots.forEach((h, i) => {
          const base = pool[(i * 3 + side) % pool.length];
          const type = i % 3 === 0 ? E.TYPES[base].adv[0] || base : base;
          if (E.MOVETYPE[E.TYPES[type].move].move[E.TERRAIN[E.MAP[h]].as][0] < 99) E.createUnit(state, type, side, h);
        });
      };
      line(0, -1);
      line(1, 2);
      stage.fight = 0;
      window.Menu.scene = state;
      V.buildWorld(state);
      V.setOverlay([]);
      V.stage = true;
      Object.assign(V.cam, { wantYaw: 0.25, yaw: 0.25, wantPitch: 0.42, pitch: 0.42, wantDist: 9.5, dist: 9.5 });
      V.focus(centre, true);
      V.paused = false;
      window.dispatchEvent(new Event("resize"));
      menu.classList.add("canli");
    },
    /** Menü kapanınca sahne dağılır. */
    rest() {
      stage.turn += 1;
      window.Menu.scene = null;
      window.View.stage = false;
      document.getElementById("anamenu").classList.remove("canli");
      window.dispatchEvent(new Event("resize"));
    },
    drift(dt) {
      const [E, V] = [window.Engine, window.View];
      const state = window.Menu.scene;
      if (!state) return;
      V.cam.wantYaw += dt * 0.035;
      stage.fight += dt;
      if (stage.fight < 3.2 || stage.busy) return;
      stage.fight = 0;
      const pairs = state.units.filter((u) => u.side === 0 && !u.leader).flatMap((u) => state.units.filter((f) => f.side === 1 && !f.leader && E.distance(u.hex, f.hex) <= 3).map((f) => [u, f]));
      if (!pairs.length) return;
      const [u, f] = pairs[Math.floor(Math.random() * pairs.length)].sort(() => Math.random() - 0.5);
      const near = E.distance(u.hex, f.hex) === 1;
      const weapon = u.attacks.find((w) => (w.range === "melee") === near) || (near ? u.attacks[0] : null);
      if (!weapon) return;
      stage.busy = true;
      const strikes = Array.from({ length: Math.min(3, weapon.num) }, () => ({ by: u.id, on: f.id, hit: Math.random() < 0.55, dmg: 6, hp: f.hp, myHp: u.hp, weapon }));
      V.playAttack({ attacker: u.id, defender: f.id, strikes, dead: null }).catch(() => {}).finally(() => { stage.busy = false; });
    },
    draw() {
      drawParchment(document.getElementById("parsomen"));
      document.getElementById("logo").innerHTML = logo();
    },
  };
})();
