// Ayrıntılı istatistikler: toplanan, öldürülen ve kaybedilen birimler, hasar, şans ve tur tur gelişim.
(function () {
  "use strict";

  const E = window.Engine;
  const CHARTS = [["Ordunun değeri", 1], ["Altın", 0], ["Köyler", 2]];
  let chart = 0;

  /** Beklenen hasara göre şans: + ise zarlar güldü. */
  function luck(stats) {
    if (!stats.strikes || stats.expected < 1) return "–";
    const share = Math.round((stats.damage / stats.expected - 1) * 100);
    return `<span class="${share > 0 ? "arti" : share < 0 ? "eksi" : ""}">${share > 0 ? "+" : share < 0 ? "−" : ""}%${Math.abs(share)}</span>`;
  }

  function portraits(book, side) {
    const rows = Object.entries(book).sort((a, b) => b[1] - a[1]);
    if (!rows.length) return '<span class="bos">yok</span>';
    return rows.map(([type, count]) => `<span class="yuzcuk" title="${E.TYPES[type].name}"><img src="${window.View.portrait(type, side)}" alt=""><b>${count}</b></span>`).join("");
  }

  function drawChart(canvas, state) {
    const g = canvas.getContext("2d");
    const { width: w, height: h } = canvas;
    const slot = CHARTS[chart][1];
    const now = state.sides.map((side, i) => [side.gold, state.units.reduce((sum, u) => sum + (u.side === i ? E.TYPES[u.type].cost : 0), 0), Object.values(state.villages).filter((owner) => owner === i).length]);
    const rows = [...(state.history || []), now];
    const top = Math.max(1, ...rows.flat().map((row) => row[slot]));
    g.clearRect(0, 0, w, h);
    g.font = "12px serif";
    g.fillStyle = "rgba(233,220,190,.55)";
    g.strokeStyle = "rgba(233,220,190,.14)";
    for (let i = 0; i <= 4; i++) {
      const y = 10 + (h - 34) * i / 4;
      g.beginPath();
      g.moveTo(36, y);
      g.lineTo(w - 8, y);
      g.stroke();
      g.fillText(String(Math.round(top * (1 - i / 4))), 4, y + 4);
    }
    const step = (w - 48) / Math.max(1, rows.length - 1);
    const every = Math.ceil(rows.length / 12);
    rows.forEach((_, i) => { if (i % every === 0) g.fillText(String(i + 1), 34 + i * step, h - 6); });
    state.sides.forEach((side, i) => {
      g.strokeStyle = side.color;
      g.lineWidth = 2.5;
      g.beginPath();
      rows.forEach((row, n) => g.lineTo(38 + n * step, 10 + (h - 34) * (1 - (row[i]?.[slot] || 0) / top)));
      g.stroke();
    });
  }

  function open(back) {
    const G = window.Game;
    const { state } = G;
    if (!state) return;
    const hidden = (i) => (state.fog || state.shroud) && state.winner === null && !G.replay && E.hostile(state, i, G.viewer());
    G.openWindow(`
      <h2>İstatistikler</h2>
      <table class="siralama"><tr><th>Ordu</th><th>Öldürdü</th><th>Kaybetti</th><th>Verdiği hasar</th><th>Aldığı hasar</th><th title="Verdiği hasarın beklenenden farkı">Şans</th></tr>
      ${state.sides.map((side, i) => {
        const s = E.statsOf(state, i);
        return `<tr><td><i style="background:${side.color}"></i>${G.sideOf(i).name}</td>${hidden(i) ? '<td colspan="5">?</td>' : `<td>${s.kills}</td><td>${s.losses}</td><td>${s.damage}</td><td>${s.taken}</td><td>${luck(s)}</td>`}</tr>`;
      }).join("")}</table>
      <div class="secim" style="margin-top:14px">${CHARTS.map(([label], i) => `<button data-cizelge="${i}" class="${chart === i ? "secili" : ""}">${label}</button>`).join("")}</div>
      <canvas id="i-cizelge" width="720" height="210"></canvas>
      ${state.sides.map((side, i) => {
        if (hidden(i)) return "";
        const s = E.statsOf(state, i);
        return `<fieldset class="sayim"><legend style="color:${side.color}">${G.sideOf(i).name}</legend><div><em>Topladı</em>${portraits(s.recruits, i)}</div><div><em>Öldürdü</em>${portraits(s.killed, i)}</div><div><em>Kaybetti</em>${portraits(s.lost, i)}</div></fieldset>`;
      }).join("")}
      <div class="eylemler"><button class="ana" id="i-geri">Tamam</button></div>`, true);
    const canvas = document.getElementById("i-cizelge");
    // Sis varken rakibin gelişimi çizelgede de görünmez.
    const shown = state.sides.some((_, i) => hidden(i)) ? { ...state, sides: state.sides.map((side, i) => (hidden(i) ? { ...side, color: "transparent" } : side)) } : state;
    drawChart(canvas, shown);
    G.on("[data-cizelge]", (b) => {
      chart = Number(b.dataset.cizelge);
      open(back);
    });
    G.on("#i-geri", back);
    G.setEscape(back);
  }

  window.Stats = { window: open };
})();
