// Yeni çağın kuralları: gök olayları, savunma duruşu, yiğitlik nişanları ve köy yapıları.
// Kural motorunun (engine.js) uzantısıdır: ekrandan bağımsızdır, yalnız durumu değiştirir ve olay döndürür.
(function () {
  "use strict";
  const E = window.Engine;
  const { TYPES, near, distance, hostile, unitAt, unitById, statueAt, random, roundDamage, resistance } = E;

  const ACTIONS = ["brace", "honor", "build"];

  // ---------------------------------------------------------------- gök olayları

  // Günün ilk ışığında belli olur, geleceği saat çizelgede görünür. slot: günün kaçıncı turlarında sürer (0 şafak .. 5 ikinci nöbet; 6 ertesi şafak).
  const OMENS = {
    kanli: { name: "Kanlı Ay", icon: "ay", slot: [4, 5], weight: 1, color: "#d8433a", note: "Gece gücü %40'a çıkar; düşman deviren 6 can kazanır." },
    yildiz: { name: "Yıldız Yağmuru", icon: "yildiz", slot: [4, 5], weight: 1, color: "#9fc4ff", note: "Büyülü ve gizemli silahlar %25 güçlenir; sahaya altın ve tecrübe veren yıldız tozu düşer." },
    tutulma: { name: "Güneş Tutulması", icon: "gunes", slot: [2, 2], weight: 0.9, color: "#e08a3a", note: "Öğle vakti gün kararır: saat kimseye güç vermez, alacakaranlık birlikleri güçlenir." },
    safak: { name: "Altın Şafak", icon: "gunes", slot: [6, 6], weight: 0.9, color: "#ffd27a", note: "Şafak gündüz kadar güçlüdür ve herkes güne 6 can iyileşerek başlar." },
    hasat: { name: "Hasat Günü", icon: "altin", slot: [1, 3], weight: 0.8, color: "#d9b65a", note: "Köyler gün boyu birer altın fazla verir." },
  };
  const CHANCE = 0.6;

  const omenAt = (state, turn = state.turn) => (state.omen && turn >= state.omen.from && turn <= state.omen.to ? state.omen.id : null);

  /** O turun ışığı: saatin gücü, gök olayı varsa onunla birlikte. */
  function light(state, turn = state.turn) {
    const bonus = E.todAt(turn).bonus;
    const omen = state.omen ? omenAt(state, turn) : null;
    if (omen === "kanli" && bonus < 0) return -40;
    if (omen === "tutulma") return 0;
    if (omen === "safak") return 25;
    return bonus;
  }

  /** Gün ağarırken göğe bakılır: bu gün bir şey olacak mı? */
  function foretell(state) {
    if (!state.omensOn || (state.turn - 1) % 6 !== 0 || state.omen?.to > state.turn) return null;
    if (random(state) >= CHANCE) return null;
    const choices = Object.entries(OMENS).filter(([id]) => id !== state.omen?.id);
    let roll = random(state) * choices.reduce((sum, [, omen]) => sum + omen.weight, 0);
    const [id, omen] = choices.find(([, o]) => (roll -= o.weight) <= 0) || choices[0];
    const next = { id, from: state.turn + omen.slot[0], to: state.turn + omen.slot[1] };
    // Süren Altın Şafak bozulmaz; yenisi o bitince başlar.
    if (omenAt(state)) state.nextOmen = next;
    else state.omen = next;
    return next;
  }

  /** Yıldız tozu düşer: boş, yürünebilir iki yere. */
  function starfall(state) {
    const open = E.HEXES.filter((h) => !"dlmwtqok".includes(E.MAP[h]) && !unitAt(state, h) && !statueAt(state, h) && !state.chests[h]);
    const hexes = [];
    for (let i = 0; i < 2 && open.length; i++) {
      const [hex] = open.splice(Math.floor(random(state) * open.length), 1);
      state.chests[hex] = "yildiz";
      hexes.push(hex);
    }
    return hexes;
  }

  // ---------------------------------------------------------------- yiğitlik nişanları

  // Düşman deviren asker nişan kazanır; sahibi iki nişandan birini seçer.
  const STEPS = [2, 5, 9];
  const TITLES = ["", "Yiğit", "Alp", "Destan"];
  const HONORS = {
    keskin: { name: "Keskin Çelik", icon: "kilic", note: "+1 yakın dövüş hasarı", fits: (unit) => unit.attacks.some((a) => a.range === "melee") },
    sahin: { name: "Şahin Göz", icon: "yay", note: "+1 uzak dövüş hasarı", fits: (unit) => unit.attacks.some((a) => a.range === "ranged") },
    kaya: { name: "Kaya Gibi", icon: "kalp", note: "+6 can" },
    yel: { name: "Yel Ayak", icon: "cizme", note: "+1 hareket" },
    zirh: { name: "Çelik Deri", icon: "kalkan", note: "aldığı hasar %10 azalır" },
    kana: { name: "Kana Susamış", icon: "damla", note: "düşman devirince 6 can kazanır" },
    diri: { name: "Diri", icon: "yaprak", note: "her tur 3 can yeniler" },
    gece: { name: "Gözü Kara", icon: "ay", note: "ters saatte zayıflamaz", fits: (unit) => ["lawful", "chaotic"].includes(TYPES[unit.type].align) && !E.hasTrait(unit, "fearless") },
  };
  const has = (unit, honor) => Boolean(unit.honors?.includes(honor));
  const rank = (unit) => Math.min(3, unit.honors?.length || 0);
  const titleOf = (unit) => TITLES[rank(unit)];

  /** Nişanların birim sayılarına etkisi (engine.js, refreshStats); can payını döndürür. */
  function adorn(unit) {
    if (has(unit, "yel")) unit.mp += 1;
    for (const attack of unit.attacks) if (has(unit, attack.range === "melee" ? "keskin" : "sahin")) attack.dmg += 1;
    return has(unit, "kaya") ? 6 : 0;
  }

  /** Bir düşman daha devrildi. Eşiği aşan birim nişan bekler. */
  function slain(state, winner) {
    winner.kills = (winner.kills || 0) + 1;
    const events = [];
    const gain = (has(winner, "kana") ? 6 : 0) + (omenAt(state) === "kanli" ? 6 : 0);
    if (gain && winner.hp < winner.maxHp) {
      const healed = Math.min(gain, winner.maxHp - winner.hp);
      winner.hp += healed;
      events.push({ type: "blood", id: winner.id, amount: healed });
    }
    const owed = STEPS.filter((need) => winner.kills >= need).length - (winner.honors?.length || 0);
    if (owed > 0 && !winner.due) {
      const pool = Object.keys(HONORS).filter((id) => !has(winner, id) && (!HONORS[id].fits || HONORS[id].fits(winner)));
      const [first] = pool.splice(Math.floor(random(state) * pool.length), 1);
      const second = pool[Math.floor(random(state) * pool.length)];
      winner.due = [first, second];
      events.push({ type: "due", id: winner.id, options: winner.due.slice() });
    }
    return events;
  }

  // ---------------------------------------------------------------- köy yapıları

  const BUILDS = {
    degirmen: { name: "Değirmen", icon: "altin", cost: 18, prop: "windmill", note: "Köy her tur 2 altın fazla verir." },
    kule: { name: "Okçu Kulesi", icon: "yay", cost: 16, prop: "watchtower", note: "Turunun başında 2 hex içindeki en zayıf düşmana 6 delici hasar verir (öldürmez)." },
    sifahane: { name: "Şifahane", icon: "kalp", cost: 14, prop: "shrine", note: "İçindeki 14, bitişiğindeki dostlar 6 can iyileşir; zehri temizler." },
  };
  const buildAt = (state, hex) => state.builds?.[hex] || null;
  const ownBuilds = (state, side, kind) => Object.keys(state.builds || {}).map(Number).filter((h) => state.builds[h] === kind && state.villages[h] === side);
  /** Köylerden gelen ek altın. */
  const bounty = (state, side) => ownBuilds(state, side, "degirmen").length * 2
    + (omenAt(state) === "hasat" ? Object.values(state.villages).filter((owner) => owner === side).length : 0);
  /** Birimin durduğu yerdeki şifahane payı. */
  function ward(state, unit) {
    if (!state.builds) return 0;
    const friendly = (h) => state.builds[h] === "sifahane" && state.villages[h] >= 0 && !hostile(state, state.villages[h], unit.side);
    if (friendly(unit.hex)) return 14;
    return near(unit.hex).some(friendly) ? 6 : 0;
  }

  function volley(state) {
    const shots = [];
    for (const from of ownBuilds(state, state.side, "kule").sort((a, b) => a - b)) {
      const foe = state.units.filter((u) => hostile(state, u.side, state.side) && u.hp > 1 && distance(u.hex, from) <= 2 && !E.isHidden(state, u))
        .sort((a, b) => a.hp - b.hp || a.id - b.id)[0];
      if (!foe) continue;
      const dealt = Math.min(foe.hp - 1, roundDamage(6, 1 - resistance(foe, "pierce") / 100));
      foe.hp -= dealt;
      E.statsOf(state, state.side).damage += dealt;
      E.statsOf(state, foe.side).taken += dealt;
      shots.push({ from, id: foe.id, dealt });
    }
    return shots.length ? [{ type: "volley", side: state.side, shots }] : [];
  }

  // ---------------------------------------------------------------- hamleler

  function problem(state, action) {
    if (action.type === "build") {
      const plan = Object.hasOwn(BUILDS, action.what) ? BUILDS[action.what] : null;
      if (!plan) return "Böyle bir yapı yok.";
      if (!Number.isInteger(action.hex) || state.villages[action.hex] !== state.side) return "Yapı yalnız kendi köyüne kurulur.";
      if (buildAt(state, action.hex)) return "Bu köyde zaten bir yapı var.";
      if (unitAt(state, action.hex)?.side !== state.side) return "Köyde bir askerin durmalı.";
      return state.sides[state.side].gold >= plan.cost ? "" : "Altın yetmiyor.";
    }
    // Bilgisayar bekleyenlerin hepsini tek hamlede savunmaya geçirir.
    if (action.type === "brace" && action.ids !== undefined) {
      if (!Array.isArray(action.ids) || !action.ids.length || new Set(action.ids).size !== action.ids.length) return "Geçersiz hamle.";
      return action.ids.map((id) => problem(state, { type: "brace", id })).find(Boolean) || "";
    }
    const unit = unitById(state, action.id);
    if (!unit || unit.side !== state.side) return "Bu birim senin değil.";
    if (action.type === "honor") return unit.due && unit.due.includes(action.pick) ? "" : "Böyle bir nişan yok.";
    if (unit.asleep) return "Bu birim uyuyor.";
    if (unit.brace) return "Birim zaten savunmada.";
    return unit.attacksLeft > 0 ? "" : "Saldıran birim savunmaya geçemez.";
  }

  function perform(state, action) {
    if (action.type === "build") {
      const { cost } = BUILDS[action.what];
      state.sides[state.side].gold -= cost;
      (state.builds = state.builds || {})[action.hex] = action.what;
      return [{ type: "build", side: state.side, hex: action.hex, what: action.what, cost }];
    }
    if (action.type === "brace") {
      return (action.ids || [action.id]).map((id) => {
        Object.assign(unitById(state, id), { brace: true, moves: 0, attacksLeft: 0 });
        return { type: "brace", id };
      });
    }
    const unit = unitById(state, action.id);
    const missing = unit.maxHp - unit.hp;
    const before = unit.mp;
    unit.honors = [...(unit.honors || []), action.pick];
    delete unit.due;
    E.refreshStats(unit);
    unit.hp = Math.max(1, unit.maxHp - missing);
    if (unit.attacksLeft > 0) unit.moves += Math.max(0, unit.mp - before);
    return [{ type: "honor", id: unit.id, honor: action.pick, title: titleOf(unit) }];
  }

  /** Sırası gelen tarafın turu başlarken: gün ağarırken göğe bakılır, kuleler atar. */
  function turn(state, newDay) {
    const events = [];
    if (newDay) {
      if (state.nextOmen && state.omen.to < state.turn) {
        state.omen = state.nextOmen;
        delete state.nextOmen;
      }
      const coming = foretell(state);
      if (coming) events.push({ type: "foretell", omen: coming.id, from: coming.from, to: coming.to });
      const omen = omenAt(state);
      if (omen && state.omen.from === state.turn) events.push({ type: "omen", omen });
      if (omen === "yildiz") events.push({ type: "stars", hexes: starfall(state) });
    }
    return events.concat(volley(state));
  }

  // ---------------------------------------------------------------- bilgisayarın seçimleri

  /** Bekleyen nişanı, birimin işine göre seçer. */
  function chooseHonor(state) {
    const unit = state.units.find((u) => u.side === state.side && u.due);
    if (!unit) return null;
    const reach = (range) => Math.max(0, ...unit.attacks.filter((a) => a.range === range).map((a) => a.dmg * a.num));
    const [hand, bow] = [reach("melee"), reach("ranged")];
    const value = { keskin: hand >= bow ? 6 : 3, sahin: bow > hand ? 6 : 2, zirh: 5, kaya: unit.maxHp < 45 ? 5.5 : 4, kana: 3.5, diri: 4.5, yel: unit.mp >= 7 ? 2 : 3, gece: 4 };
    return { type: "honor", id: unit.id, pick: unit.due[value[unit.due[1]] > value[unit.due[0]] ? 1 : 0] };
  }

  /** Artan altınla köy yapısı: cephede kule ya da şifahane, geride değirmen. */
  function chooseBuild(view) {
    const { state, side, leader, foes, mine } = view;
    const gold = state.sides[side].gold;
    const busy = leader && E.MAP[leader.hex] === "k" && E.castleHexes(state, side).length > 0;
    const owned = Object.keys(state.builds || {}).filter((h) => state.villages[h] === side).length;
    if (gold < (busy ? 44 : 20) || state.goal.type === "last" || owned >= 5) return null;
    let best = null;
    for (const { hex } of mine) {
      if (state.villages[hex] !== side || buildAt(state, hex)) continue;
      const close = foes.filter((u) => distance(u.hex, hex) <= 3).length;
      const hurt = mine.filter((u) => distance(u.hex, hex) <= 3 && u.hp < u.maxHp * 0.7).length;
      const calm = Math.min(99, ...foes.map((u) => distance(u.hex, hex)));
      for (const [what, value] of [["kule", close * 3 - 1], ["sifahane", hurt * 2.4 - 1], ["degirmen", calm > 6 && state.turn - state.firstTurn < 14 ? 4 : 0]]) {
        if (value > (best?.value ?? 2) && gold >= BUILDS[what].cost) best = { value, action: { type: "build", hex, what } };
      }
    }
    return best?.action || null;
  }

  /** Saldıramayan ama düşmanın eline yetişeceği birim kalkanını kaldırır. */
  function chooseBrace(view) {
    const ids = view.mine.filter((u) => u.attacksLeft > 0 && !u.brace && !u.asleep && !u.rampage && view.touch.get(u.hex)?.length).map((u) => u.id);
    return ids.length ? { type: "brace", ids } : null;
  }

  window.Nizam = {
    ACTIONS, OMENS, HONORS, BUILDS, STEPS, omenAt, light, foretell, has, rank, titleOf, adorn, slain, buildAt, bounty, ward, problem, perform, turn, chooseHonor, chooseBuild, chooseBrace,
  };
})();
