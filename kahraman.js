// Kahraman: önderin yetenek ağacı ve kuşandığı eşyalar. Senaryolarda ve Fetih'te gelişir.
// Kahraman düz veridir: { skills: {yetenek: basamak}, gear: {silah, zirh, tilsim}, bag: [eşya], points }.
// Savaşa iki parça hâlinde girer: gift (önderin gövdesine) ve perks (ordusuna). Kuralları engine.js uygular.
(function () {
  "use strict";

  const Icon = window.Icon;
  // Her yolun son iki yeteneği, o yola yeterince puan verilince açılır (need).
  const PATHS = [
    { id: "cenk", name: "Cenk", icon: "kilic", note: "Kendi kılıcınla kazan.", skills: [
      { id: "celik", name: "Keskin Çelik", icon: "kilic", max: 3, note: "Basamak başına +1 yakın hasar", gift: { melee: 1 } },
      { id: "nisan", name: "Nişan Talimi", icon: "yay", max: 3, note: "Basamak başına +1 uzak hasar", gift: { ranged: 1 } },
      { id: "hamle", name: "Önce Vuran", icon: "guc", max: 1, need: 3, note: "Yakın silahına İlk Vuruş: savunurken bile ilk darbe senin", gift: { specials: { melee: ["firststrike"] } } },
      { id: "sahin", name: "Şahin Gözü", icon: "goz", max: 1, need: 4, note: "Uzak silahına Nişancı: saldırırken en az %60 isabet", gift: { specials: { ranged: ["marksman"] } } },
      { id: "kan", name: "Kana Susamış", icon: "kalp", max: 1, need: 6, note: "Yakın silahına Can Emme: verdiğin hasarın yarısı can olur", gift: { specials: { melee: ["drain"] } } },
    ] },
    { id: "sancak", name: "Sancak", icon: "bayrak", note: "Ordunla kazan.", skills: [
      { id: "kese", name: "Dolu Kese", icon: "altin", max: 3, note: "Basamak başına tur geliri +2", perks: { income: 2 } },
      { id: "talim", name: "Talimli Erler", icon: "asker", max: 3, note: "Topladığın asker basamak başına %15 tecrübeyle gelir", perks: { drill: 15 } },
      { id: "pazarlik", name: "Pazarlık", icon: "sandik", max: 2, need: 3, note: "Basamak başına her asker 1 altın ucuz", perks: { discount: 1 } },
      { id: "sancaktar", name: "Hazır Sancak", icon: "bayrak", max: 1, need: 4, note: "Önder gücün 1 tur erken yenilenir", perks: { cooldown: 1 } },
      { id: "dostlar", name: "Eski Dostlar", icon: "insanlar", max: 1, need: 6, note: "Gazileri çağırmak 6 altın ucuz", perks: { recall: 6 } },
    ] },
    { id: "siper", name: "Siper", icon: "kalkan", note: "Yıkılma ki ordun da yıkılmasın.", skills: [
      { id: "bunye", name: "Sağlam Bünye", icon: "kalp", max: 3, note: "Basamak başına +5 can", gift: { hp: 5 } },
      { id: "kabuk", name: "Çelik Kabuk", icon: "kalkan", max: 3, note: "Basamak başına bütün dirençler +%4", gift: { resist: 4 } },
      { id: "yuruyus", name: "Uzun Yürüyüş", icon: "cizme", max: 1, need: 3, note: "+1 hareket", gift: { mp: 1 } },
      { id: "sifa", name: "Şifalı Eller", icon: "yildiz", max: 1, need: 4, note: "Yanındaki dostları tur başında 4 iyileştirir", gift: { abilities: ["heals4"] } },
      { id: "direnis", name: "Sönmeyen Ateş", icon: "ash", max: 1, need: 6, note: "Yenilenme: her tur 8 can yeniler, zehri atar", gift: { abilities: ["regenerates"] } },
    ] },
    { id: "efsun", name: "Efsun", icon: "ay", note: "Büyü kitabınla kazan.", skills: [
      { id: "kaynak", name: "Gür Kaynak", icon: "yildiz", max: 3, note: "Basamak başına savaşa 1 fazla büyü gücüyle girersin", perks: { mana: 1 } },
      { id: "erim", name: "Uzak Erim", icon: "goz", max: 2, note: "Basamak başına büyülerin 1 hex uzağa yetişir", perks: { reach: 1 } },
      { id: "soluk", name: "Uzun Soluk", icon: "mist", max: 1, need: 3, note: "Büyü gücün her tur 1 yerine 2 artar", perks: { flow: 1 } },
      { id: "yaprak", name: "Unutulmuş Yaprak", icon: "kitap", max: 1, need: 4, note: "Öğrenince kitabına bilmediğin bir büyü yazılır", spell: true },
    ] },
  ];
  const SKILLS = Object.fromEntries(PATHS.flatMap((path) => path.skills.map((skill) => [skill.id, { ...skill, path: path.id }])));

  const SLOTS = { silah: ["Silah", "kilic"], zirh: ["Zırh", "kalkan"], tilsim: ["Tılsım", "yildiz"] };
  const RARITY = ["", "Sıradan", "Nadir", "Efsane"];
  const ITEMS = {
    bileyli: { slot: "silah", rank: 1, name: "Bileyli Çelik", note: "+1 yakın hasar", gift: { melee: 1 } },
    avciyayi: { slot: "silah", rank: 1, name: "Avcı Kirişi", note: "+2 uzak hasar", gift: { ranged: 2 } },
    sipahi: { slot: "silah", rank: 1, name: "Sipahi Topuzu", note: "+1 yakın hasar, +3 can", gift: { melee: 1, hp: 3 } },
    agu: { slot: "silah", rank: 2, name: "Ağulu Uç", note: "Yakın vuruşların zehirler", gift: { specials: { melee: ["poison"] } } },
    kis: { slot: "silah", rank: 2, name: "Kış Dişi", note: "Yakın vuruşların yavaşlatır", gift: { specials: { melee: ["slow"] } } },
    canavar: { slot: "silah", rank: 2, name: "Canavar Kemiği", note: "+2 yakın hasar", gift: { melee: 2 } },
    simsek: { slot: "silah", rank: 3, name: "Şimşek Yontusu", note: "+3 yakın, +2 uzak hasar", gift: { melee: 3, ranged: 2 } },
    yildizoku: { slot: "silah", rank: 3, name: "Yıldız Oku", note: "+2 uzak hasar, uzak silahın büyülü: %70 isabet", gift: { ranged: 2, specials: { ranged: ["magical"] } } },
    deri: { slot: "zirh", rank: 1, name: "Kösele Göğüslük", note: "+5 can", gift: { hp: 5 } },
    zincir: { slot: "zirh", rank: 1, name: "Zincir Gömlek", note: "bütün dirençler +%6", gift: { resist: 6 } },
    yolcu: { slot: "zirh", rank: 2, name: "Yolcu Pelerini", note: "+1 hareket", gift: { mp: 1 } },
    levha: { slot: "zirh", rank: 2, name: "Levha Zırh", note: "bütün dirençler +%14, −1 hareket", gift: { resist: 14, mp: -1 } },
    golge: { slot: "zirh", rank: 3, name: "Gölge Pelerin", note: "Sıyrılma: düşman kontrol alanına takılmazsın", gift: { abilities: ["skirmisher"], hp: 3 } },
    ejderpulu: { slot: "zirh", rank: 3, name: "Kadim Pul", note: "bütün dirençler +%10, +8 can", gift: { resist: 10, hp: 8 } },
    para: { slot: "tilsim", rank: 1, name: "Uğurlu Sikke", note: "tur geliri +2", perks: { income: 2 } },
    muska: { slot: "tilsim", rank: 1, name: "Ana Muskası", note: "her tur 3 can yeniler", gift: { regen: 3 } },
    boru: { slot: "tilsim", rank: 2, name: "Savaş Borusu", note: "önder gücün 1 tur erken yenilenir", perks: { cooldown: 1 } },
    flama: { slot: "tilsim", rank: 2, name: "Talim Flaması", note: "topladığın asker %25 tecrübeyle gelir", perks: { drill: 25 } },
    kitabe: { slot: "tilsim", rank: 2, name: "Bilge Kitabesi", note: "önderin %25 daha az tecrübe ister", gift: { wise: 25 } },
    muhur: { slot: "tilsim", rank: 3, name: "Hükümdar Mührü", note: "tur geliri +3, her asker 1 altın ucuz", perks: { income: 3, discount: 1 } },
    fener: { slot: "tilsim", rank: 3, name: "Şafak Feneri", note: "Aydınlatma: yanında gece alacakaranlık, alacakaranlık gündüz", gift: { abilities: ["illuminates"], regen: 2 } },
  };

  const fresh = (points = 0) => ({ skills: {}, gear: {}, bag: [], spells: [], leaf: false, points });
  /** Eksik ya da bozuk alanları onarır; eski kayıtlarda kahraman hiç yoktur. */
  function mend(hero) {
    const base = { ...fresh(), ...(hero && typeof hero === "object" ? hero : {}) };
    return { skills: { ...base.skills }, gear: { ...base.gear }, bag: (Array.isArray(base.bag) ? base.bag : []).filter((id) => ITEMS[id]), spells: (Array.isArray(base.spells) ? base.spells : []).filter((id) => window.Engine.SPELLS[id]), leaf: Boolean(base.leaf || base.skills?.yaprak), points: Math.max(0, Math.round(base.points) || 0) };
  }
  const spentOn = (hero, path) => PATHS.find((p) => p.id === path).skills.reduce((sum, skill) => sum + (hero.skills[skill.id] || 0), 0);
  const canLearn = (hero, skill) => hero.points > 0 && (hero.skills[skill.id] || 0) < skill.max && spentOn(hero, SKILLS[skill.id].path) >= (skill.need || 0);

  function pour(target, source, times = 1) {
    for (const [key, value] of Object.entries(source || {})) {
      if (typeof value === "number") target[key] = (target[key] || 0) + value * times;
      else if (Array.isArray(value)) target[key] = [...new Set([...(target[key] || []), ...value])];
      else target[key] = pour({ ...(target[key] || {}) }, value, times);
    }
    return target;
  }
  /** Kahramanın savaşa giren hâli. Boşsa hiçbir şey eklenmez. */
  function outfit(hero) {
    const gift = {};
    const perks = {};
    for (const [id, rank] of Object.entries(hero.skills)) {
      if (!SKILLS[id] || !rank) continue;
      pour(gift, SKILLS[id].gift, rank);
      pour(perks, SKILLS[id].perks, rank);
    }
    const gear = Object.values(hero.gear).filter((id) => ITEMS[id]);
    for (const id of gear) {
      pour(gift, ITEMS[id].gift);
      pour(perks, ITEMS[id].perks);
    }
    return { ...(Object.keys(gift).length ? { gift } : {}), ...(Object.keys(perks).length ? { perks } : {}), ...(gear.length ? { gear } : {}), ...(hero.spells?.length ? { spells: hero.spells.slice() } : {}) };
  }
  /** Kitaba yeni büyü yazar; hepsini biliyorsa null. */
  function study(hero, id = null, roll = Math.random) {
    const unknown = Object.keys(window.Engine.SPELLS).filter((key) => !hero.spells.includes(key));
    const chosen = id && unknown.includes(id) ? id : unknown[Math.floor(roll() * unknown.length)];
    if (!chosen) return null;
    hero.spells.push(chosen);
    return chosen;
  }
  /** Savaşta bulunan büyü yaprakları kitaba geçer. Dönen: yeni öğrenilenler. */
  function keepSpells(hero, side) {
    const fresh_ = (side.spells || []).filter((id) => window.Engine.SPELLS[id] && !hero.spells.includes(id));
    hero.spells.push(...fresh_);
    return fresh_;
  }
  /** Eşya çantaya girer; aynısı zaten varsa altına döner. Dönen sayı kazanılan altındır. */
  function take(hero, id) {
    if (hero.bag.includes(id)) return ITEMS[id].rank * 20;
    hero.bag.push(id);
    // Boş yuvaya kendiliğinden kuşanılır.
    if (!hero.gear[ITEMS[id].slot]) hero.gear[ITEMS[id].slot] = id;
    return 0;
  }
  /** Ganimet: üç farklı eşya. luck büyüdükçe nadir olanlar çoğalır. roll: 0..1 arası sayı veren işlev. */
  function loot(hero, luck = 0, roll = Math.random) {
    const pool = Object.keys(ITEMS).filter((id) => !hero.bag.includes(id));
    const out = [];
    while (out.length < 3 && pool.length) {
      const weights = pool.map((id) => [1, 0.45 + luck * 0.5, 0.08 + luck * 0.35][ITEMS[id].rank - 1]);
      let at = roll() * weights.reduce((sum, w) => sum + w, 0);
      const i = Math.max(0, weights.findIndex((w) => (at -= w) <= 0));
      out.push(pool.splice(i, 1)[0]);
    }
    return out;
  }

  const card = (id, attributes = "", chosen = false) => {
    const item = ITEMS[id];
    return `<button class="esya r${item.rank} ${chosen ? "secili" : ""}" ${attributes}>${Icon.svg(SLOTS[item.slot][1])}<span><b>${item.name}</b><small>${RARITY[item.rank]} ${SLOTS[item.slot][0].toLocaleLowerCase("tr")}</small><em>${item.note}</em></span></button>`;
  };

  // ---------------------------------------------------------------- pencereler

  /** Yetenek ağacı ve kuşam. who: {type, name, tone}; save her değişiklikte çağrılır. */
  function open(hero, who, save, back) {
    const G = window.Game;
    const draw = () => {
      const { gift = {}, perks = {} } = outfit(hero);
      const total = [
        gift.melee ? `+${gift.melee} yakın hasar` : "", gift.ranged ? `+${gift.ranged} uzak hasar` : "", gift.hp ? `${gift.hp > 0 ? "+" : "−"}${Math.abs(gift.hp)} can` : "", gift.mp ? `${gift.mp > 0 ? "+" : "−"}${Math.abs(gift.mp)} hareket` : "",
        gift.resist ? `dirençler +%${gift.resist}` : "", gift.regen ? `her tur ${gift.regen} can` : "", perks.income ? `tur geliri +${perks.income}` : "", perks.discount ? `askerler ${perks.discount} altın ucuz` : "", perks.drill ? `yeni askere %${perks.drill} tecrübe` : "", perks.mana ? `+${perks.mana} büyü gücü` : "", perks.reach ? `büyü menzili +${perks.reach}` : "",
      ].filter(Boolean);
      const node = (skill) => {
        const rank = hero.skills[skill.id] || 0;
        const open_ = canLearn(hero, skill);
        const locked = spentOn(hero, SKILLS[skill.id].path) < (skill.need || 0);
        return `<button class="huner ${rank ? "var" : ""} ${rank === skill.max ? "tam" : ""}" data-huner="${skill.id}" ${open_ ? "" : "disabled"} title="${skill.note}">${Icon.svg(locked ? "kilit" : skill.icon)}<span><b>${skill.name}</b><small>${locked ? `Bu yola ${skill.need} puan verince açılır` : skill.note}</small></span><i>${Array.from({ length: skill.max }, (_, i) => `<u class="${i < rank ? "var" : ""}"></u>`).join("")}</i></button>`;
      };
      G.openWindow(`<h2>${who.name}</h2>
        <div class="kahraman">
          <div class="kahraman-yan"><div class="kunye" style="--renk:${who.tone}"><img src="${window.View.portrait(who.type, who.tone)}" alt=""><div><h3>${window.Engine.TYPES[who.type].name}</h3></div></div>
            <h3 class="ara">Kuşam</h3>${Object.entries(SLOTS).map(([slot, [label, icon]]) => (hero.gear[slot] ? card(hero.gear[slot], `data-cikar="${slot}" title="Çıkar"`, true) : `<div class="esya bos">${Icon.svg(icon)}<span><b>${label}</b><small>boş yuva</small></span></div>`)).join("")}
            <p class="aciklama">${total.length ? `<b>Toplam:</b> ${total.join(", ")}` : "Henüz bir şey öğrenmedin. Savaş kazandıkça puan ve eşya gelir."}</p></div>
          <div class="kahraman-orta"><p class="puan ${hero.points ? "var" : ""}">${Icon.svg("yildiz")}<span>${hero.points ? `<b>${hero.points}</b> yetenek puanın var, dağıt.` : "Dağıtılacak puanın yok. Her zafer bir puan getirir."}</span></p>
            <div class="yollar">${PATHS.map((path) => `<div><h3>${Icon.svg(path.icon)}${path.name}</h3><small>${path.note}</small>${path.skills.map(node).join("")}</div>`).join("")}</div>
            <h3 class="ara">Büyü Kitabı</h3>${hero.spells.length ? `<div class="canta">${hero.spells.map((id) => `<div class="esya">${Icon.svg(window.Engine.SPELLS[id].icon)}<span><b>${window.Engine.SPELLS[id].name}</b><em>${window.Engine.SPELLS[id].note}</em></span></div>`).join("")}</div>` : '<p class="aciklama">Kitabın boş. Savaşlardaki sandıklarda ve zindanda büyü yaprakları saklıdır.</p>'}
            <h3 class="ara">Çanta</h3><div class="canta">${hero.bag.filter((id) => hero.gear[ITEMS[id].slot] !== id).map((id) => card(id, `data-kusan="${id}" title="Kuşan"`)).join("") || '<p class="aciklama">Çantan boş.</p>'}</div></div>
        </div>
        <div class="eylemler"><button id="h-sifir" ${Object.keys(hero.skills).length ? "" : "disabled"}>Yetenekleri Sıfırla</button><button class="ana" id="h-tamam">Tamam</button></div>`, true);
      G.on("[data-huner]", (button) => {
        const skill = SKILLS[button.dataset.huner];
        if (!canLearn(hero, skill)) return;
        hero.skills[skill.id] = (hero.skills[skill.id] || 0) + 1;
        hero.points -= 1;
        if (skill.spell && !hero.leaf) {
          study(hero);
          hero.leaf = true; // Yetenekler sıfırlanıp yeniden öğrenilince ikinci büyü gelmez.
        }
        window.Sound.play("levelup", { gain: 0.6 });
        save();
        draw();
      });
      G.on("[data-cikar]", (button) => {
        delete hero.gear[button.dataset.cikar];
        save();
        draw();
      });
      G.on("[data-kusan]", (button) => {
        const id = button.dataset.kusan;
        hero.gear[ITEMS[id].slot] = id;
        window.Sound.play("parry", { gain: 0.35 });
        save();
        draw();
      });
      G.on("#h-sifir", () => {
        hero.points += Object.values(hero.skills).reduce((sum, rank) => sum + rank, 0);
        hero.skills = {};
        save();
        draw();
      });
      G.on("#h-tamam", back);
      G.setEscape(back);
    };
    draw();
  }

  /** Zafer ganimeti: üç eşyadan biri seçilir. Dönen: seçilen eşyanın kimliği ya da null. */
  function reward(hero, { luck = 0, title = "Ganimet", text = "Savaş alanından bir parça senin. Birini seç." } = {}) {
    const G = window.Game;
    const list = loot(hero, luck);
    if (!list.length) return Promise.resolve(null);
    G.openWindow(`<h2>${title}</h2><p style="text-align:center">${text}</p><div class="ganimet">${list.map((id) => card(id, `data-al="${id}"`)).join("")}</div>`);
    G.setEscape(null);
    return new Promise((resolve) => G.on("[data-al]", (button) => {
      G.closeWindow();
      window.Sound.play("coin");
      resolve(button.dataset.al);
    }));
  }

  window.Hero = {
    PATHS, SKILLS, ITEMS, SLOTS, fresh, mend, canLearn, outfit, take, loot, study, keepSpells, card, open, reward,
    /** Yan panelde görünen kuşam yazısı. */
    gearOf: (unit) => (unit.gear || []).filter((id) => ITEMS[id]).map((id) => `<span class="etiket" title="${ITEMS[id].note}">${ITEMS[id].name}</span>`).join(", "),
  };
})();
