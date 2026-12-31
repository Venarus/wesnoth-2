// Topluluk içeriği: depodaki topluluk/ klasöründen gelen harita ve senaryolar, bir de kendi kaydettiklerin.
(function () {
  "use strict";

  /** Yayındaki en yeni liste; ulaşılamazsa oyunla gelen (topluluk/icerik.js) kullanılır. */
  const REMOTE = "https://raw.githubusercontent.com/Venarus/wesnoth-2/main/topluluk/liste.json";
  const SCENARIOS_KEY = "wesnoth2-senaryolarim";
  let items = window.COMMUNITY || [];
  let asked = false;
  let note = "";

  const tidy = (list) => (Array.isArray(list) ? window.Net.scrub(list).slice(0, 300) : []).filter((item) => ["harita", "senaryo"].includes(item?.kind) && typeof item.code === "string" && item.name)
    .map((item) => ({ kind: item.kind, name: String(item.name).slice(0, 50), author: String(item.author || "Adsız").slice(0, 30), note: String(item.note || "").slice(0, 200), code: item.code }));

  async function refresh() {
    asked = true;
    try {
      const answer = await fetch(REMOTE, { cache: "no-cache" });
      if (!answer.ok) throw new Error(String(answer.status));
      const fresh = tidy(await answer.json());
      const known = new Set(items.map((item) => item.code));
      const added = fresh.filter((item) => !known.has(item.code));
      items = items.concat(added);
      note = added.length ? `${added.length} yeni içerik geldi.` : "Liste güncel.";
    } catch {
      note = "İnternetteki listeye ulaşılamadı; oyunla gelenler gösteriliyor.";
    }
    if (document.getElementById("t-liste")) open();
  }

  async function use(item) {
    const G = window.Game;
    try {
      if (item.kind === "senaryo") {
        const def = await window.MapEditor.decodeStory(item.code);
        G.closeWindow();
        await window.MapEditor.playStory(def);
        return;
      }
      const map = window.MapEditor.decode(item.code);
      const list = G.read(G.MAPS_KEY, []);
      let at = list.findIndex((m) => m.name === map.name);
      if (at < 0) at = list.push(map) - 1;
      else list[at] = map;
      G.write(G.MAPS_KEY, list);
      while (G.setup.armies.length > 2) G.setup.armies.pop();
      G.setup.map = `ozel:${at}`;
      G.setupWindow();
    } catch (error) {
      G.note(error.message);
    }
  }

  function open() {
    const G = window.Game;
    const mine = G.read(SCENARIOS_KEY, []);
    G.openWindow(`<h2>Topluluk</h2><p>Oyuncuların yaptığı harita ve senaryolar. ${note}</p>
      <div id="t-liste">${items.map((item, i) => `<div class="kayit duz"><span><b>${item.name}</b>${item.note}<small>${item.kind === "senaryo" ? "Senaryo" : "Harita"} · ${item.author}</small></span><span class="secim"><button class="ana" data-ac="${i}">Oyna</button><button data-duzenle="${i}">Editörde Aç</button></span></div>`).join("")}</div>
      ${mine.length ? `<legend>Senaryolarım</legend>${mine.map((def, i) => `<div class="kayit duz"><span><b>${def.name}</b>${def.note}</span><span class="secim"><button class="ana" data-benim="${i}">Oyna</button></span></div>`).join("")}` : ""}
      <p class="aciklama">Kendi içeriğini eklemek için editörde "Paylaşım Kodu" al ve GitHub sayfasındaki topluluk klasörüne gönder.</p>
      <div class="eylemler"><button id="t-kod">Kod ile Aç</button><button id="t-geri">Geri</button></div>`);
    G.on("[data-ac]", (b) => use(items[Number(b.dataset.ac)]));
    G.on("[data-duzenle]", async (b) => {
      const item = items[Number(b.dataset.duzenle)];
      try {
        const content = item.kind === "senaryo" ? await window.MapEditor.decodeStory(item.code) : window.MapEditor.decode(item.code);
        G.closeWindow();
        if (item.kind === "senaryo") window.MapEditor.edit(content);
        else window.MapEditor.editMap(content);
      } catch (error) {
        G.note(error.message);
      }
    });
    G.on("[data-benim]", (b) => {
      G.closeWindow();
      window.MapEditor.playStory(mine[Number(b.dataset.benim)]);
    });
    G.on("#t-kod", () => window.Tape.ask("Harita ya da senaryo kodunu yapıştır", "WES2:… ya da WES2S:…", async (code) => {
      const text = code.trim();
      const kind = text.startsWith("WES2S:") ? "senaryo" : "harita";
      // Kod bozuksa hata, pencere kapanmadan gösterilir.
      if (kind === "senaryo") await window.MapEditor.decodeStory(text);
      else window.MapEditor.decode(text);
      await use({ kind, code: text });
    }, open));
    G.on("#t-geri", G.closeWindow);
    G.setEscape(G.closeWindow);
    if (!asked) refresh();
  }

  window.Community = { open, tidy, replayScenario: () => window.MapEditor.again() };
})();
