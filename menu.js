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

  const sword = (flip) => `<g transform="translate(310 120) scale(${flip} 1) rotate(38)">
    <path d="M-7 -148 L0 -168 L7 -148 L7 62 L-7 62Z" fill="url(#celik)" stroke="#1a1d22" stroke-width="2.5"/><path d="M0 -150V60" stroke="#6c7480" stroke-width="2"/>
    <path d="M-34 60H34V72H-34Z" fill="url(#altin)" stroke="#3a2506" stroke-width="2"/><path d="M-6 72H6V108H-6Z" fill="#4a2c14" stroke="#1d1006" stroke-width="2"/><circle cy="115" r="10" fill="url(#altin)" stroke="#3a2506" stroke-width="2"/></g>`;

  const LOGO = `<svg viewBox="0 0 620 262" role="img" aria-label="Wesnoth 2">
    <defs>
      <linearGradient id="altin" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0b5"/><stop offset=".45" stop-color="#e0ad42"/><stop offset=".55" stop-color="#a8701c"/><stop offset="1" stop-color="#f0cb70"/></linearGradient>
      <linearGradient id="celik" x1="0" x2="1"><stop offset="0" stop-color="#eef3f8"/><stop offset=".5" stop-color="#aab4c0"/><stop offset="1" stop-color="#717c8a"/></linearGradient>
      <linearGradient id="kalkan" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#31507e"/><stop offset="1" stop-color="#0c1830"/></linearGradient>
      <filter id="golge" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="5" stdDeviation="5" flood-opacity=".75"/></filter>
    </defs>
    <g filter="url(#golge)">${sword(1)}${sword(-1)}
      <path d="M310 14C340 32 376 34 402 28C406 122 384 196 310 240C236 196 214 122 218 28C244 34 280 32 310 14Z" fill="url(#kalkan)" stroke="url(#altin)" stroke-width="9"/>
      <path d="M310 46C330 58 352 60 370 57C370 122 354 172 310 203C266 172 250 122 250 57C268 60 290 58 310 46Z" fill="url(#altin)" stroke="#3a2506" stroke-width="2"/>
      <path d="M310 70L323 108L363 108L331 131L343 170L310 146L277 170L289 131L257 108L297 108Z" fill="#17305a" stroke="#0a1428" stroke-width="2"/></g>
    <g filter="url(#golge)" text-anchor="middle" font-family="Palatino Linotype, Palatino, Georgia, serif" font-weight="700">
      <text x="310" y="163" font-size="92" letter-spacing="5" fill="url(#altin)" stroke="#241404" stroke-width="7" paint-order="stroke">WESNOTH 2</text>
      <text x="310" y="196" font-size="21" letter-spacing="6" fill="#f3dca2" stroke="#241404" stroke-width="5" paint-order="stroke">ÜÇ SANCAK</text></g>
  </svg>`;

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

  window.Menu = {
    TIPS,
    draw() {
      drawParchment(document.getElementById("parsomen"));
      document.getElementById("logo").innerHTML = LOGO;
    },
  };
})();
