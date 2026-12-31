// Kendi ordun: önderini, altı birliğini, rengini, armasını ve adını oyuncu seçer. Tek savaşta ve odada kullanılır.
(function () {
  "use strict";
  const E = window.Engine;
  const Icon = window.Icon;
  const KEY = "wesnoth2-ordu";
  const TONES = ["#2f6fe0", "#d0312d", "#2fa35a", "#e08a22", "#8a5cd0", "#14b3bf", "#c23b8f", "#e6dcc0", "#8cc6ea", "#e3c22b", "#6b7a8f", "#3a3d46"];
  const CRESTS = ["human", "orc", "elf", "undead", "dwarf", "drake", "naga", "desert", "frost", "japan", "canavar", "star"];
  const WANTED = 6;

  const clean = (text, length) => String(text ?? "").replace(/[<>&"'`\\]/g, "").replace(/\s+/g, " ").trim().slice(0, length);
  /** Aynı ordu her bilgisayarda aynı adı alsın diye anahtar içerikten hesaplanır. */
  function keyOf(def) {
    let hash = 7;
    for (const c of JSON.stringify([def.name, def.leaderName, def.color, def.crest, def.kin, def.recruits])) hash = (Math.imul(hash, 31) + c.charCodeAt(0)) | 0;
    return `ozel${(hash >>> 0).toString(36)}`;
  }
  function read() {
    try {
      const def = JSON.parse(localStorage.getItem(KEY));
      return def && E.enlist(keyOf(def), def) ? def : null;
    } catch {
      return null;
    }
  }
  /** Kurulu ordu varsa { key, def }, yoksa null. */
  function mine() {
    const def = read();
    return def ? { key: keyOf(def), def } : null;
  }
  const every = () => [...new Set(Object.values(E.FACTIONS).flatMap((f) => Object.keys(f.recruits)))].filter((type) => E.TYPES[type].level <= 1);

  function open(back) {
    const G = window.Game;
    const def = read() || { name: "", leaderName: "", color: TONES[9], crest: "star", kin: "human", recruits: [] };
    let shown = "human";
    let look = null;
    const people = Object.keys(E.FACTIONS);
    const draw = () => {
      const base = E.FACTIONS[def.kin];
      const pool = shown === "hepsi" ? every() : Object.keys(E.FACTIONS[shown].recruits);
      const face = (type, chosen, attributes) => `<button class="askersec ${chosen ? "secili" : ""}" ${attributes}><img src="${window.View.portrait(type, def.color)}" alt="">${E.TYPES[type].name}<br><small>${E.TYPES[type].cost} altın</small></button>`;
      const full = def.recruits.length >= WANTED;
      G.openWindow(`<h2>Kendi Ordun</h2>
        <div class="ordum">
          <div>
            <label class="satir-alan">Adı <input id="o-ad" maxlength="22" value="${clean(def.name, 22)}" placeholder="Sancağının adı" autocomplete="off"></label>
            <label class="satir-alan">Önderi <input id="o-onder" maxlength="16" value="${clean(def.leaderName, 16)}" placeholder="${base.leaderName}" autocomplete="off"></label>
            <legend>Önder ve güç</legend><div class="ordu-secim">${people.map((f) => `<button data-soy="${f}" class="${def.kin === f ? "secili" : ""}">${E.FACTIONS[f].people}</button>`).join("")}</div>
            <p class="aciklama"><b>${E.TYPES[base.leader].name}.</b> <b>${base.power.name}:</b> ${base.power.note}</p>
            <legend>Renk</legend><div class="renkler">${TONES.map((tone) => `<button data-renk="${tone}" class="${def.color === tone ? "secili" : ""}" style="background:${tone}" aria-label="${tone}"></button>`).join("")}</div>
            <legend>Arma</legend><div class="armalar">${CRESTS.map((crest) => `<button data-arma="${crest}" class="${def.crest === crest ? "secili" : ""}">${Icon.crest(crest, def.color)}</button>`).join("")}</div>
          </div>
          <div>
            <legend>Birlikler (${def.recruits.length}/${WANTED})</legend>
            <div class="askerler secilenler">${def.recruits.map((type) => face(type, false, `data-birak="${type}" title="Çıkar"`)).join("") || '<p class="bos">Aşağıdan en az üç, en çok altı birlik seç.</p>'}</div>
            <div class="sekmeler">${[...people, "hepsi"].map((f) => `<button data-halk="${f}" class="${shown === f ? "secili" : ""}">${f === "hepsi" ? "Hepsi" : E.FACTIONS[f].people}</button>`).join("")}</div>
            <div class="askerler havuz">${pool.map((type) => face(type, def.recruits.includes(type), `data-al="${type}" ${full && !def.recruits.includes(type) ? "disabled" : ""}`)).join("")}</div>
            <p class="aciklama">${look ? `<b>${E.TYPES[look].name}:</b> ${E.TYPES[look].hp} can, ${E.TYPES[look].mp} hareket. ${E.TYPES[look].attacks.map((a) => `${a.name} ${a.dmg}×${a.num}`).join(", ")}.` : "Kendi ordunun bilgisayar desteği yoktur; dengesi senin seçimindir."}</p>
          </div>
        </div>
        <div class="eylemler">${read() ? '<button id="o-sil">Orduyu Sil</button>' : ""}<button id="o-geri">Vazgeç</button><button class="ana" id="o-kaydet" ${def.recruits.length >= 3 ? "" : "disabled"}>Kaydet</button></div>`, true);
      const keep = () => {
        def.name = clean(document.getElementById("o-ad").value, 22);
        def.leaderName = clean(document.getElementById("o-onder").value, 16);
      };
      const pick = (selector, change) => G.on(selector, (button) => {
        keep();
        change(button.dataset);
        const at = document.querySelector("#pencere .havuz")?.scrollTop;
        draw();
        if (at) document.querySelector("#pencere .havuz").scrollTop = at;
      });
      pick("[data-soy]", ({ soy }) => { def.kin = soy; });
      pick("[data-renk]", ({ renk }) => { def.color = renk; });
      pick("[data-arma]", ({ arma }) => { def.crest = arma; });
      pick("[data-halk]", ({ halk }) => { shown = halk; });
      pick("[data-al]", ({ al }) => {
        look = al;
        def.recruits = def.recruits.includes(al) ? def.recruits.filter((t) => t !== al) : [...def.recruits, al];
      });
      pick("[data-birak]", ({ birak }) => { def.recruits = def.recruits.filter((t) => t !== birak); });
      G.on("#o-sil", () => {
        localStorage.removeItem(KEY);
        back();
      });
      G.on("#o-geri", back);
      G.on("#o-kaydet", () => {
        keep();
        if (!def.name) def.name = `${def.leaderName || base.leaderName} Sancağı`;
        localStorage.setItem(KEY, JSON.stringify(def));
        read();
        back();
      });
      G.setEscape(back);
    };
    draw();
  }

  window.MyArmy = { open, mine, keyOf, read };
})();
