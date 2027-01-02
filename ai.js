// Bilgisayarın aklı. Her çağrıda sıradaki taraf için tek bir eylem seçer.
// Bütün kararlar aynı ölçüyle, altın cinsinden tartılır: bir birimin durabileceği her yerin değeri
// (yol, köy, şifa, savunma, düşmanın sıradaki turunda göreceği zarar) ve her saldırının getirisi.
// Hesap yalnız duruma bakar, aynı durumda hep aynı hamleyi bulur; önbellekler yalnız hız içindir.
(function () {
  "use strict";
  const E = window.Engine;
  const { TYPES, FACTIONS, WEATHER, near, distance, hostile, hasAbility, hasTrait } = E;

  // skill: planlama gücü. nerve: ne kadar gözü kara. noise: karar sapması (altın).
  const LEVELS = {
    kolay: { team: 0, care: 0.45, nerve: 0.12, noise: 7, outpost: false },
    normal: { team: 0.6, care: 0.85, nerve: 0, noise: 1.5, outpost: true },
    zor: { team: 0.75, care: 1, nerve: 0, noise: 0, outpost: true },
  };

  // Ölçekler: ligde binlerce savaşla ayarlandı.
  const T = {
    care: 1.7152, drive: 1.6912, push: 3.0173, body: 0.6455, lose: 1.1136, pain: 0.3826, back: 0.4356, crowd: 0.8434, lead: 1.2297, slack: 2.6737, beside: 0.6191,
    first: 0.4319, last: 0.9416, after: 0.4179, trade: 0.3539, book: 0.5159, same: 0.3753, finish: 0.8845, kill: 1.1766, heal: 1.6346, village: 0.8821, life: 172.308,
    calm: 0.1511, start: 0.7852, swing: 0.5601, outpost: 0, split: 1.0436, support: 0.2723, dusk: 0.0155, grit: 2.1392, cover: 0.0462, spots: 3, pack: 4, beam: 6,
    share: 0.0028,
  };

  // Her halkın kendi savaş huyu: ölçekleri bununla çarpılır. night: gece-gündüzün cesaretini ne kadar oynattığı.
  const MOODS = {
    human: { night: 0.08 },
    orc: { start: 1.12, care: 0.88, pain: 0.8, lead: 0.7, slack: 1.2, night: 0.2 },
    elf: { cover: 2.4, slack: 0.9, first: 1.1, night: 0 },
    undead: { care: 0.88, pain: 0.8, push: 1.08, night: 0.16 },
    dwarf: { start: 0.94, slack: 0.7, beside: 1.9, care: 1.08, night: 0 },
    drake: { village: 1.25, lead: 0.6, push: 1.1, night: 0.1 },
    naga: { village: 1.15, cover: 1.8, night: 0.08 },
    desert: { village: 1.2, lead: 0.7, drive: 1.12, night: 0.08 },
    frost: { cover: 1.4, beside: 1.3, start: 0.97, night: 0.08 },
    japan: { start: 1.06, first: 1.1, beside: 1.2, night: 0.12 },
  };
  const minds = new Map();
  function mindOf(state, side) {
    const faction = FACTIONS[state.sides[side].faction].kin || state.sides[side].faction;
    if (!minds.has(faction)) {
      const mind = { ...T, night: 0.06 };
      for (const [key, value] of Object.entries(MOODS[faction] || {})) mind[key] = key === "night" ? value : T[key] * value;
      minds.set(faction, mind);
    }
    return minds.get(faction);
  }
  /** Ordusunun arkasında kalan önder mi? Son Kalan'da herkes savaşır. */
  const lordly = (state, unit) => unit.leader && !unit.rampage && !unit.boss && state.goal.type !== "last";

  // ---------------------------------------------------------------- önbellek

  const store = { key: "", roads: new Map(), reach: new Map() };
  function openStore() {
    if (store.key === E.mapKey && store.reach.size < 4000) return;
    if (store.key !== E.mapKey) store.roads = new Map();
    store.key = E.mapKey;
    store.reach = new Map();
  }
  /** Hedeflere arazi bedeliyle uzaklık; aynı yürüyüş türündeki birimler paylaşır. */
  function roads(unit, goals) {
    const key = `${TYPES[unit.type].move}:${E.FORTS.size ? unit.side : ""}:${goals}`;
    let map = store.roads.get(key);
    if (!map) {
      if (store.roads.size > 900) store.roads.clear();
      store.roads.set(key, map = E.travelMap(unit, goals));
    }
    return map;
  }
  /** Varılabilecek yerler. Yalnız yakındaki birimlere bağlıdır, onlar kıpırdamadıkça saklanır. */
  function range(state, unit, moves, viewer) {
    const span = moves + 1;
    let key = `${unit.id}/${unit.type}/${unit.hex}/${moves}/${unit.slowed ? 1 : 0}/${viewer}/${(state.statues || []).length}`;
    if (hasAbility(unit, "teleport")) key += JSON.stringify(state.villages) + state.units.map((u) => u.hex);
    else for (const u of state.units) if (distance(u.hex, unit.hex) <= span) key += `,${u.hex}.${u.side}.${viewer !== null && E.isHidden(state, u) ? 1 : 0}`;
    let found = store.reach.get(key);
    if (!found) store.reach.set(key, found = E.reach(state, unit, moves, viewer, false));
    return found;
  }

  // ---------------------------------------------------------------- hesap araçları

  /** Standart normal dağılımda z'nin altında kalma olasılığı. */
  function below(z) {
    if (z > 4) return 1;
    if (z < -4) return 0;
    const t = 1 / (1 + 0.2316419 * Math.abs(z));
    const tail = 0.3989423 * Math.exp(-z * z / 2) * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
    return z > 0 ? 1 - tail : tail;
  }
  /** Ortalaması ve saçılması bilinen hasarın bu cana yetme olasılığı. */
  const lethal = (mean, spread, hp) => (mean <= 0 ? 0 : below((mean - hp + 0.5) / Math.sqrt(spread + 1)));

  function moodAt(state, unit, turn) {
    const bonus = window.Nizam.light(state, turn);
    const align = TYPES[unit.type].align;
    const value = align === "lawful" ? bonus : align === "chaotic" ? -bonus : align === "liminal" && bonus === 0 ? 25 : 0;
    return hasTrait(unit, "fearless") || unit.honors?.includes("gece") ? Math.max(0, value) : value;
  }

  /** Bir birimin başka birine tek saldırıda vereceği hasarın ortalaması ve saçılması (en iyi silahla). */
  function blow(state, me, foe, foeHex, mood, attacking = true, range = null) {
    let best = { mean: 0, spread: 0, range: "melee", worth: 0 };
    const cover = 100 - E.defense(foe, foeHex);
    for (const weapon of me.attacks) {
      if (range && weapon.range !== range) continue;
      const specials = weapon.specials;
      let power = Math.max(0.1, 1 + (mood + (me.fury ? 25 : 0) + (WEATHER[state.weather][weapon.type] || 0)) / 100) * (1 - E.resistance(foe, weapon.type) / 100) * (foe.ward ? 0.75 : 1) * (foe.brace ? 0.8 : 1);
      if (attacking && specials.includes("charge") && !foe.brace) power *= 2;
      if (attacking && specials.includes("backstab")) power *= 1.5;
      if (me.slowed) power /= 2;
      let chance = cover;
      if (weapon.range === "ranged" && WEATHER[state.weather].aim) chance = Math.max(10, chance + WEATHER[state.weather].aim);
      if (specials.includes("magical")) chance = 70;
      else if (attacking && specials.includes("marksman")) chance = Math.max(60, chance);
      chance /= 100;
      let num = weapon.num;
      if (specials.includes("swarm")) num = Math.max(1, Math.round(num * me.hp / me.maxHp));
      if (specials.includes("berserk")) num *= 3;
      const dmg = Math.max(1, weapon.dmg * power);
      const mean = num * chance * dmg;
      let worth = mean;
      if (specials.includes("poison") && !foe.poisoned && !hasTrait(foe, "undead")) worth += 5 * (1 - Math.pow(1 - chance, num));
      if (specials.includes("slow")) worth += 3;
      if (specials.includes("petrify")) worth += foe.hp * 0.5 * (1 - Math.pow(1 - chance, num));
      if (worth > best.worth) best = { mean, spread: num * chance * (1 - chance) * dmg * dmg, range: weapon.range, worth };
    }
    return best;
  }

  const worthOf = (unit) => TYPES[unit.type].cost * (1 + 0.5 * unit.xp / Math.max(1, unit.xpMax));

  // ---------------------------------------------------------------- durumu okuma

  /** Haritanın o anki okunuşu: kim nereye yetişir, güçler dengesi, ordunun niyeti. */
  function survey(state) {
    openStore();
    const side = state.side;
    const level = LEVELS[state.difficulty] || LEVELS.normal;
    const mine = state.units.filter((u) => u.side === side);
    const friends = state.units.filter((u) => !hostile(state, u.side, side));
    const foes = state.units.filter((u) => hostile(state, u.side, side) && !E.isHidden(state, u));
    const at = new Map(state.units.map((u) => [u.hex, u]));
    const view = { state, side, level, T: mindOf(state, side), mine, friends, foes, at, leader: mine.find((u) => u.leader), goal: state.goal || { type: "leader" }, value: new Map(), blows: new Map() };
    // Düşmanın sıradaki turunda saat kaç olacak? Benden sonra oynuyorsa aynı tur, önce oynuyorsa ertesi tur.
    const turnOf = (unit) => state.turn + (unit.side > side ? 0 : 1);
    view.gates = [...E.FORTS.keys()].filter((h) => E.MAP[h] === "q" && window.Field.wreckable(state, side, h) && !view.at.has(h));
    view.reach = new Map(mine.map((u) => [u.id, range(state, u, u.moves, side)]));
    view.touch = new Map();
    view.stand = new Set();
    const body = mine.concat(friends.filter((u) => u.side !== side));
    for (const foe of foes) {
      const mood = moodAt(state, foe, turnOf(foe));
      const seen = new Set();
      const free = foe.type === "caravan" ? new Map() : range(state, foe, foe.mp, null);
      for (const [hex, info] of free) {
        if (!info.stop) continue;
        view.stand.add(hex);
        for (const n of near(hex)) seen.add(n);
      }
      // Aynı düşman aynı anda herkese vuramaz: menzilinde ne kadar çok hedef varsa payıma o kadar azı düşer.
      const targets = body.reduce((sum, u) => sum + (seen.has(u.hex) ? 1 : 0), 0);
      const share = view.T.split ? Math.max(0.3, Math.min(1, view.T.split / Math.max(1, targets))) : 1;
      for (const hex of seen) {
        if (!view.touch.has(hex)) view.touch.set(hex, []);
        view.touch.get(hex).push({ foe, mood, share });
      }
    }
    readIntent(view);
    return view;
  }

  /** Savaşın hedefi, güç oranı ve saat: ne kadar yüklenmeli, ne zaman beklemeli? */
  function readIntent(view) {
    const { state, side, foes, friends, goal, level } = view;
    const strength = (list, turn) => list.reduce((sum, u) => sum + (u.type === "caravan" ? 0 : TYPES[u.type].cost * (0.35 + 0.65 * u.hp / u.maxHp) * (1 + moodAt(view.state, u, turn) * view.T.dusk)), 0);
    const ratio = (strength(friends, state.turn) + 12) / (strength(foes, state.turn + 1) + 12);
    const age = state.turn - state.firstTurn;
    // Kendi saatinde yüklenir, ters saatte çekilir.
    const army = friends.filter((u) => u.type !== "caravan");
    const hour = army.reduce((sum, u) => sum + moodAt(state, u, state.turn), 0) / Math.max(1, army.length) / 25;
    let nerve = view.T.start + hour * view.T.night + view.T.swing * Math.log2(ratio) + level.nerve + Math.min(0.35, Math.max(0, age - 9) * 0.025);
    const helping = !hostile(state, side, 0) && side !== 0;
    if (state.campaign !== null || goal.type !== "leader") {
      if (goal.type === "survive") nerve += helping ? -0.2 : 0.15 + 0.5 * age / Math.max(1, goal.turns);
      if (goal.limit) nerve += helping || side === 0 ? 0.25 : -0.15 - 0.25 * age / goal.limit;
      if (goal.type === "siege" && !helping && side !== 0) nerve -= 0.1;
      if (goal.type === "escort" || goal.type === "escape") nerve += 0.15;
    }
    if (["last", "flag"].includes(goal.type)) nerve += 0.35;
    view.nerve = Math.max(0, Math.min(1.25, nerve));
    view.enemyLeader = E.nearestLeader(state, side);
    view.prize = foes.find((u) => u.type === "caravan") || null;
    view.runner = goal.type === "escape" && hostile(state, side, 0) ? foes.find((u) => u.leader && u.side === 0) || null : null;
    // Kaleye sokulan düşman her şeyden önce gelir.
    const base = view.leader ? view.leader.hex : E.homeKeep(state, side);
    view.base = base;
    view.intruders = foes.filter((u) => distance(u.hex, base) <= 6);
    view.cheapest = Math.min(...Object.keys(E.recruitsOf(state, side)).map((type) => TYPES[type].cost));
  }

  /** Birimin gözden çıkarılma bedeli ve öldürülme ödülü. */
  function price(view, unit) {
    if (unit.leader && view.state.goal.type !== "last" && !(unit.rampage && unit.side === view.side)) return view.state.sides.length > 2 ? view.T.life * 0.7 : view.T.life;
    if (unit === view.prize && view.goal.type === "escort") return view.T.life;
    return worthOf(unit);
  }

  const blowOn = (view, foe, unit, hex, mood) => {
    const key = `${foe.id}>${unit.id}@${E.defense(unit, hex)}`;
    let hit = view.blows.get(key);
    if (!hit) {
      hit = blow(view.state, foe, unit, hex, mood);
      const back = blow(view.state, unit, foe, foe.hex, moodAt(view.state, unit, view.state.turn + 1), false, hit.range);
      view.blows.set(key, hit = { ...hit, back: Math.min(1, back.mean / Math.max(1, foe.hp)) * 0.5 * worthOf(foe) });
    }
    return hit;
  };
  const CROWD = [1, 0.85, 0.7, 0.5, 0.35, 0.25];

  /** Birim bu hex'te durursa düşmanın sıradaki turunda ne kaybeder? Yanındaki dostlar saldırı yönlerini kapatır. */
  function peril(view, unit, hex, hp = unit.hp, spared = null) {
    const touching = view.touch.get(hex);
    if (!touching || hp <= 0) return { die: 0, cost: 0 };
    let slots = 0;
    for (const n of near(hex)) {
      const other = view.at.get(n);
      if (other && other !== unit && !hostile(view.state, other.side, unit.side)) continue;
      if (view.stand.has(n) || (other && other !== unit)) slots += 1;
    }
    if (!slots) return { die: 0, cost: 0 };
    const hits = [];
    for (const { foe, mood, share } of touching) {
      if (foe === spared) continue;
      const hit = blowOn(view, foe, unit, hex, mood);
      hits.push(share === 1 ? hit : { mean: hit.mean * share, spread: hit.spread * share, back: hit.back * share, worth: hit.worth * share });
    }
    hits.sort((a, b) => b.worth - a.worth);
    let mean = 0;
    let spread = 0;
    let back = 0;
    for (let i = 0; i < hits.length && i < slots; i++) {
      const share = Math.pow(CROWD[i], view.T.crowd);
      mean += hits[i].mean * share;
      spread += hits[i].spread * share;
      back += hits[i].back * share;
    }
    const die = lethal(mean, spread, hp);
    const lost = Math.min(1, mean / hp) * (1 - die);
    const own = lordly(view.state, unit) ? 45 : worthOf(unit);
    return { die, cost: price(view, unit) * die + own * 0.45 * lost - back * view.T.back };
  }

  // ---------------------------------------------------------------- hedefler

  /** Her birimin bu turki yönü: köy, sığınak, cephe, kesilecek yol ya da savunulacak kale. */
  function assignGoals(view) {
    const { state, side, mine } = view;
    const villages = Object.keys(state.villages).map(Number);
    const open = villages.filter((h) => state.villages[h] < 0 || hostile(state, state.villages[h], side));
    const early = state.turn - state.firstTurn < 6;
    const goals = new Map();
    const bids = [];
    for (const unit of mine) {
      if (unit.moves < 1 || lordly(state, unit) || unit.flag !== undefined) continue;
      const away = roads(unit, [unit.hex]);
      for (const h of open) {
        const cost = away.get(h) ?? 999;
        if (cost > unit.mp * (unit.mp >= 7 ? 3 : early ? 2.4 : 1.6)) continue;
        const holder = view.at.get(h);
        if (holder && hostile(state, holder.side, side)) continue;
        bids.push([cost / unit.mp, unit, h]);
      }
    }
    // En ucuza varan köyü üstlenir; bir köye tek birim gider.
    bids.sort((a, b) => a[0] - b[0] || a[1].id - b[1].id || a[2] - b[2]);
    const taken = new Set();
    for (const [turns, unit, h] of bids) {
      if (goals.has(unit.id) || taken.has(h)) continue;
      goals.set(unit.id, { at: [h], drive: turns <= 1 ? 1 : 0.9 });
      taken.add(h);
    }
    const front = [(view.prize || view.runner || view.enemyLeader).hex];
    const zone = state.goal.zone;
    const spot = view.goal.type === "hill" ? [view.goal.at] : null;
    const thief = view.goal.type === "flag" ? view.foes.find((u) => u.flag !== undefined) : null;
    const flags = view.goal.type === "flag" ? state.sides.map((other, i) => [i, E.homeKeep(state, i)]).filter(([i]) => !state.sides[i].out && hostile(state, i, side) && state.goal.flags[i] === null).map(([i]) => state.goal.posts[i]) : [];
    for (const unit of mine) {
      if (goals.has(unit.id)) continue;
      let at = front;
      if (unit.flag !== undefined) {
        goals.set(unit.id, { at: [state.goal.posts[side]], drive: 2.5 });
        continue;
      }
      if (spot) at = spot;
      else if (thief && distance(unit.hex, thief.hex) <= 14) at = [thief.hex];
      else if (flags.length && unit.id % 3) at = flags;
      else if (view.intruders.length && unit !== view.leader && distance(unit.hex, view.base) <= 9) {
        at = view.intruders.map((u) => u.hex);
      } else if ((view.prize || view.runner) && zone) {
        // Yolu kesmek kovalamaktan iyidir: çıkışa daha yakın olan orayı tutar.
        const quarry = (view.prize || view.runner).hex;
        const gap = distance(quarry, zone[0]);
        if (distance(unit.hex, quarry) > unit.mp && distance(unit.hex, zone[0]) <= gap) at = [zone[0]];
      } else if (state.goal.type === "siege" && !hostile(state, side, 0)) {
        at = [E.homeKeep(state, 1)];
      } else if (state.goal.type === "escort" && !hostile(state, side, 0)) {
        const wagon = state.units.find((u) => u.type === "caravan" && u.side === 0);
        const hunters = wagon ? view.foes.filter((u) => distance(u.hex, wagon.hex) <= 7).map((u) => u.hex) : [];
        at = hunters.length ? hunters : wagon ? [wagon.hex] : front;
      }
      // Gemi karaya çıkamaz: cepheye en yakın suya gider.
      if (TYPES[unit.type].move === "ship") at = E.HEXES.filter((h) => "wd".includes(E.MAP[h])).sort((a, b) => distance(a, at[0]) - distance(b, at[0]) || a - b).slice(0, 3);
      goals.set(unit.id, { at, drive: 0 });
    }
    view.goals = goals;
    view.keep = chooseKeep(view);
    // Ordunun cepheye uzaklığının ortası: kimse bundan çok öne tek başına çıkmasın.
    const marching = mine.filter((u) => !lordly(state, u) && goals.get(u.id)?.drive === 0);
    const gaps = marching.map((u) => distance(u.hex, front[0])).sort((a, b) => a - b);
    view.front = front[0];
    view.middle = gaps.length ? gaps[Math.floor(gaps.length / 2)] : null;
  }

  /** Önder hangi iç kalede dursun? Yol güvenliyse cepheye yakın ileri kale, değilse yuva. */
  function chooseKeep(view) {
    const { state, side, leader, level } = view;
    const home = E.homeKeep(state, side);
    if (!leader || leader.rampage || !level.outpost || !view.T.outpost || state.sides[side].passive || state.goal.type === "siege" || view.intruders.length) return home;
    const homes = new Set(state.sides.map((s, i) => (s.out || i === side ? -1 : E.homeKeep(state, i))));
    const target = view.enemyLeader.hex;
    let best = home;
    for (const h of E.HEXES) {
      if (E.MAP[h] !== "k" || homes.has(h) || h === best) continue;
      const gain = distance(best, target) - distance(h, target);
      if (gain < 4 || distance(h, target) < 9) continue;
      const near = (list, span) => list.filter((u) => u !== leader && distance(u.hex, h) <= span).length;
      const enemies = near(view.foes, 7);
      if (enemies > 0 && near(view.mine, 5) < enemies * 1.5 + 1) continue;
      if (view.nerve < 0.45 || state.turn - state.firstTurn < 3) continue;
      const road = roads(leader, [h]).get(leader.hex) ?? 999;
      if (road / leader.mp > 4) continue;
      best = h;
    }
    return best;
  }

  /** Bir hex'te durmanın değeri (altın). */
  function standing(view, unit, hex, hp = unit.hp, spared = null) {
    const { state, side, level } = view;
    const terrain = E.MAP[hex];
    const risk = peril(view, unit, hex, hp, spared);
    const lord = lordly(state, unit);
    const care = unit.rampage ? 0.1 : level.care * view.T.care * (lord ? 1 : 1.15 - view.T.calm * view.nerve);
    let danger = risk.cost * care;
    if (view.T.support && danger > 0 && !lord) {
      // Yakında dost varsa vuran düşman da karşılığını görür: risk paylaşılır.
      let around = 0;
      for (const friend of view.friends) if (friend !== unit && distance(friend.hex, hex) <= 3) around += 1;
      danger *= 1 - view.T.support * Math.min(1, around / (1 + view.touch.get(hex).length));
    }
    let value = -danger + E.defense(unit, hex) * view.T.cover;
    // Köy ve sandık
    if (terrain === "v" && !(unit.rampage && unit.moves > 0)) {
      const owner = state.villages[hex];
      if (owner !== side && (owner < 0 || hostile(state, owner, side))) value += (owner < 0 ? 10 : 14) * view.T.village;
    }
    if (state.chests[hex]) value += 10;
    // Yanan yerde durulmaz; fırtınanın dışında kalınmaz.
    if (state.fires?.[hex]) value -= E.resistance(unit, "fire") >= 50 ? 5 : 14;
    if (state.goal.type === "last" && distance(hex, state.goal.at) >= state.goal.radius) value -= 9 + 5 * (distance(hex, state.goal.at) - state.goal.radius);
    if (state.goal.type === "hill" && hex === state.goal.at && !lord) value += 16;
    if (state.goal.type === "flag" && !lord) {
      // Rakibin direğine basan bayrağı kapar; taşıyan geri kaçar.
      const post = state.goal.posts.indexOf(hex);
      if (post >= 0 && unit.flag === undefined && hostile(state, post, side) && state.goal.flags[post] === null) value += 40;
      if (post === side && unit.flag !== undefined) value += 120;
      if (unit.flag !== undefined) value += danger * 0.6;
    }
    if (hasAbility(unit, "bombard")) {
      const prey = view.foes.some((u) => distance(u.hex, hex) >= 2 && distance(u.hex, hex) <= 4) || view.gates.some((h) => distance(h, hex) >= 2 && distance(h, hex) <= 4);
      if (prey) value += hex === unit.hex ? 9 : 6;
    }
    // Şifa
    const missing = unit.maxHp - hp;
    if (missing > 0 || unit.poisoned) {
      let heal = hex === unit.hex && unit.resting ? 2 : 0;
      if (terrain === "v" || hasAbility(unit, "regenerates")) heal += 8;
      else {
        let helped = 0;
        for (const n of near(hex)) {
          const friend = view.at.get(n);
          if (friend && friend !== unit && !hostile(state, friend.side, side)) helped = Math.max(helped, hasAbility(friend, "heals8") ? 8 : hasAbility(friend, "heals4") ? 4 : 0);
        }
        heal += helped;
      }
      const sick = unit.poisoned && heal >= 4 ? 8 : 0;
      value += Math.min(missing + sick, heal + sick) / unit.maxHp * worthOf(unit) * (lord ? 1.6 : 1) * (hp < unit.maxHp * 0.5 ? 1.5 : 0.9) * view.T.heal;
    }
    if (lord) {
      // Önder kalesine döner; altın varken orada olması gerekir.
      const turns = Math.ceil((roads(unit, [view.keep]).get(hex) ?? 99) / unit.mp);
      const rich = state.sides[side].gold >= view.cheapest;
      return value - turns * (rich ? 9 : 5) - (state.goal.type === "siege" && hex !== view.keep && side === 1 ? 60 : 0);
    }
    const plan = view.goals.get(unit.id);
    if (plan) {
      const away = roads(unit, plan.at).get(hex) ?? 60;
      const hurt = hp < unit.maxHp * 0.45 ? 0.25 : 1;
      value -= away / unit.mp * (plan.drive ? 8 * plan.drive : view.T.drive + view.T.push * Math.min(1, view.nerve)) * hurt;
      // Hat: ordudan kopup öne tek başına çıkma, omuz omuza dur.
      if (!plan.drive && !unit.rampage) {
        const lead = view.middle === null ? 0 : view.middle - distance(hex, view.front) - view.T.slack;
        if (lead > 0) value -= lead * view.T.lead * (1.2 - Math.min(1, view.nerve)) * level.team;
        if (view.touch.has(hex)) {
          let beside = 0;
          for (const n of near(hex)) {
            const friend = view.at.get(n);
            if (friend && friend !== unit && friend.side === side) beside += 1;
          }
          value += Math.min(2, beside) * view.T.beside * level.team;
        }
      }
    }
    if ((terrain === "c" || terrain === "k") && view.leader && state.sides[side].gold >= view.cheapest && distance(hex, view.leader.hex) <= 3) value -= 2.5;
    // Şifacı ve menzilliler ön safta durmaz; yaralının yanında durur.
    if (hasAbility(unit, "heals4") || hasAbility(unit, "heals8")) {
      for (const n of near(hex)) {
        const friend = view.at.get(n);
        if (friend && friend !== unit && !hostile(state, friend.side, side) && friend.hp < friend.maxHp) value += 1.6;
      }
    }
    return value;
  }

  /** Birimin bu tur saldırmadan durabileceği en iyi yer. */
  function bestStand(view, unit) {
    const { state } = view;
    let best = { hex: unit.hex, value: standing(view, unit, unit.hex) };
    const lord = lordly(state, unit);
    const here = best.value;
    if (unit.moves > 0) {
      for (const [hex, info] of view.reach.get(unit.id)) {
        if (!info.stop || hex === unit.hex) continue;
        if (lord && distance(hex, view.keep) > 4 && distance(hex, view.keep) >= distance(unit.hex, view.keep)) continue;
        const value = standing(view, unit, hex);
        if (value > best.value + 1e-9) best = { hex, value };
      }
    }
    return { ...best, here };
  }

  // ---------------------------------------------------------------- saldırı

  /** Bir birimin bu hedefe her konumdan, her silahla vuruşunun hesabı: kazanç, kayıp ve sonrasındaki açıkta kalma. */
  function strikesOn(view, foe, stands) {
    const { state } = view;
    const list = [];
    for (const unit of view.mine) {
      if (unit.attacksLeft < 1 || unit.flag !== undefined || !stands.has(unit.id)) continue;
      if (distance(foe.hex, unit.hex) > unit.moves + 1 && !hasAbility(unit, "teleport")) continue;
      const reached = view.reach.get(unit.id);
      const lord = lordly(state, unit);
      const spots = near(foe.hex).filter((h) => reached.get(h)?.stop && (!lord || distance(h, view.keep) <= 3));
      if (!spots.length) continue;
      const base = stands.get(unit.id).value;
      const ranked = spots.map((h) => [standing(view, unit, h, unit.hp, foe), h]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).slice(0, view.T.spots);
      for (const [, hex] of ranked) {
        let best = null;
        for (const { index, weapon, sim } of E.attackOptions(state, unit, hex, foe)) {
          const specials = weapon.specials;
          const pain = (unit.hp - sim.aHp) / unit.maxHp;
          const loss = ((lord ? view.T.life : worthOf(unit)) * sim.aDie + worthOf(unit) * view.T.pain * pain) * view.T.lose;
          let extra = 0;
          if (specials.includes("petrify")) extra += 4;
          if (specials.includes("poison") && !foe.poisoned && !hasTrait(foe, "undead")) extra += 4;
          if (specials.includes("slow") && !foe.slowed) extra += 3;
          const kill = foe.level === 0 ? 4 : 8 * foe.level;
          if (unit.xp + foe.level >= unit.xpMax) extra += worthOf(unit) * 0.6 * (1 - sim.aDie);
          else if (unit.xp + kill >= unit.xpMax) extra += worthOf(unit) * 0.6 * sim.dDie;
          const left = Math.max(1, Math.round(sim.aHp / Math.max(0.05, 1 - sim.aDie)));
          if (lord && (sim.aDie > 0.03 || peril(view, unit, hex, left, sim.dDie > 0.5 ? foe : null).die > 0.12)) continue;
          // Düşmanın can dağılımından ortalama ve saçılma: birlikte saldırıda toplanır.
          let mean = 0;
          let square = 0;
          for (const [hp, p] of sim.dDist) {
            mean += (foe.hp - hp) * p;
            square += (foe.hp - hp) ** 2 * p;
          }
          const stay = (standing(view, unit, hex, left, null) * (1 - sim.aDie) - base) * view.T.after;
          const gone = (standing(view, unit, hex, left, foe) * (1 - sim.aDie) - base) * view.T.after;
          const strike = { unit, hex, index, loss, extra, mean, spread: Math.max(0, square - mean * mean), die: sim.dDie, stay, gone };
          // Aynı konumda en iyi silah: hasarı canına, kaybı altınına göre.
          strike.rank = worthOf(foe) * (sim.dDie + view.T.body * mean / foe.maxHp) - loss + extra;
          if (!best || strike.rank > best.rank) best = strike;
        }
        if (best) list.push(best);
      }
    }
    return list.sort((a, b) => b.rank + b.stay - a.rank - a.stay || a.unit.id - b.unit.id);
  }

  /** Bir hedefe birlikte saldırının değeri; vuruşlar sırayla gelir, düşman ölürse kalanlar vurmaz. */
  function assault(view, foe, team) {
    const prize = price(view, foe) * view.T.kill * (view.intruders.includes(foe) ? 1.2 : 1);
    const body = foe.type === "caravan" && foe === view.prize ? 40 : worthOf(foe) * (foe.leader ? 1.3 : 1);
    let mean = 0;
    let spread = 0;
    let alive = 1;
    let value = 0;
    for (const strike of team) {
      value += alive * (strike.extra - strike.loss);
      mean += strike.mean;
      spread += strike.spread;
      const dead = team.length === 1 ? strike.die : Math.max(strike.die, lethal(mean, spread, foe.hp));
      alive = Math.min(alive, 1 - dead);
    }
    const dead = 1 - alive;
    // Birlikte yapılan işe tam güvenilmez: sonraki vuruşlar şartlar değişince vazgeçebilir.
    const trust = team.length === 1 ? 1 : view.level.team;
    value += prize * (team[0].die + (dead - team[0].die) * trust);
    value += body * view.T.body * alive * Math.min(1, mean / foe.maxHp);
    for (const strike of team) value += strike.stay * alive + strike.gone * dead;
    return { value, dead };
  }

  function chooseAttack(view, stands) {
    const { state, level } = view;
    let best = null;
    for (const foe of view.foes) {
      const list = strikesOn(view, foe, stands);
      if (!list.length) continue;
      let beam = list.map((strike) => ({ team: [strike], ...assault(view, foe, [strike]) }));
      const seen = beam.slice();
      const most = level.team > 0 ? view.T.pack : 1;
      for (let size = 2; size <= most && beam.length; size++) {
        beam.sort((a, b) => b.value - a.value);
        const next = [];
        for (const plan of beam.slice(0, view.T.beam)) {
          if (plan.dead > 0.93) continue;
          for (const strike of list) {
            if (plan.team.some((other) => other.unit === strike.unit || other.hex === strike.hex)) continue;
            const team = [...plan.team, strike].sort((a, b) => (a.loss - a.extra) / Math.max(1, a.mean) - (b.loss - b.extra) / Math.max(1, b.mean) || a.unit.id - b.unit.id);
            const plan2 = { team, ...assault(view, foe, team) };
            if (plan2.value > plan.value) next.push(plan2);
          }
        }
        seen.push(...next);
        beam = next;
      }
      for (const plan of seen) {
        // Kalabalık planlar yalnız toplam kazancı büyük olduğu için öne geçmesin.
        let score = plan.value / Math.pow(plan.team.length, view.T.share);
        if (level.noise) score += (E.random(state) - 0.5) * 2 * level.noise;
        const first = plan.team[0];
        if (!best || score > best.score) best = { score, size: plan.team.length, action: { type: "attack", id: first.unit.id, hex: first.hex, target: foe.id, weapon: first.index } };
      }
    }
    return best;
  }

  // ---------------------------------------------------------------- asker toplama

  let ground = { key: "", mix: null };
  /** Haritanın yürünen yerlerinde birimin ortalama savunması. */
  function averageCover(type) {
    if (ground.key !== E.mapKey) {
      ground = { key: E.mapKey, mix: {}, cover: {} };
      for (const h of E.HEXES) {
        const group = E.TERRAIN[E.MAP[h]].as;
        ground.mix[group] = (ground.mix[group] || 0) + (group === "village" || group === "castle" ? 4 : 1);
      }
    }
    if (ground.cover[type] === undefined) {
      let sum = 0;
      let weight = 0;
      for (const [group, count] of Object.entries(ground.mix)) {
        const [cost, cover] = E.MOVETYPE[TYPES[type].move].move[group];
        if (cost >= 99) continue;
        const share = count / cost;
        sum += (cover + 8) * share;
        weight += share;
      }
      ground.cover[type] = weight ? sum / weight : 40;
    }
    return ground.cover[type];
  }
  const resistOf = (type, damage) => TYPES[type].resist?.[damage] ?? E.MOVETYPE[TYPES[type].move].resist[damage];
  /** Bir türün başka bir türe tek saldırıda beklenen hasarı. */
  function typeBlow(from, to) {
    return Math.max(...TYPES[from].attacks.map((a) => {
      const chance = a.specials.includes("magical") ? 70 : Math.max(a.specials.includes("marksman") ? 60 : 0, 100 - averageCover(to));
      return a.dmg * a.num * (a.specials.includes("charge") ? 1.5 : 1) * (a.specials.includes("berserk") ? 1.6 : 1) * chance / 100 * (1 - resistOf(to, a.type) / 100) + (a.specials.includes("poison") ? 4 : 0) + (a.specials.includes("slow") ? 2 : 0);
    }));
  }

  function chooseRecruit(view) {
    const { state, side, mine } = view;
    const purse = state.sides[side];
    const spots = E.castleHexes(state, side);
    if (!spots.length) return null;
    const { income } = E.economy(state, side);
    if (income < 0 && mine.length > 12) return null;
    const engines = mine.filter((u) => hasAbility(u, "bombard")).length;
    const options = Object.entries(E.recruitsOf(state, side)).filter(([type]) => TYPES[type].cost <= purse.gold);
    if (!options.length) return null;
    const wet = E.HEXES.filter((h) => "wds".includes(E.MAP[h])).length / E.HEXES.length;
    // Karşıdaki ordu: sahadakiler ve toplayabilecekleri.
    const rivals = [];
    for (const foe of view.foes) if (foe.type !== "caravan") rivals.push([foe.type, foe.leader ? 0.6 : 1]);
    state.sides.forEach((other, i) => {
      if (other.out || !hostile(state, i, side)) return;
      const book = Object.entries(E.recruitsOf(state, i));
      const total = book.reduce((sum, [, weight]) => sum + weight, 0);
      for (const [type, weight] of book) rivals.push([type, 3 * weight / total]);
    });
    const open = Object.values(state.villages).filter((owner) => owner < 0).length;
    const early = state.turn - state.firstTurn < 4;
    const healers = mine.filter((u) => hasAbility(u, "heals4") || hasAbility(u, "heals8")).length;
    const scouts = mine.filter((u) => u.mp >= 7).length;
    const choices = options.map(([type, weight]) => {
      const book = TYPES[type];
      let trade = 0;
      let total = 0;
      for (const [foe, count] of rivals) {
        const dealt = typeBlow(type, foe) / TYPES[foe].hp * TYPES[foe].cost;
        const taken = typeBlow(foe, type) / book.hp * book.cost;
        trade += (dealt - taken) * count;
        total += count;
      }
      const same = mine.filter((u) => u.type === type).length;
      let pull = Math.pow(weight, view.T.book) * Math.exp(view.T.trade * trade / Math.max(1, total)) / (1 + same * view.T.same);
      if (book.move === "swimmer") pull *= Math.min(2, wet * 5);
      if (type === "catapult") return [type, view.gates.length && engines < 2 && mine.length > 4 ? 2 : 0];
      if (book.mp >= 7 && early && open > 6 && scouts < 2) pull *= 2;
      if (book.abilities.some((a) => a.startsWith("heals"))) pull *= healers * 6 < mine.length - 3 ? 1.8 : 0.6;
      return [type, pull];
    });
    const total = choices.reduce((sum, [, pull]) => sum + pull, 0);
    let roll = E.random(state) * total;
    const chosen = choices.find(([, pull]) => (roll -= pull) <= 0) || choices[0];
    const target = view.intruders.length ? view.intruders[0].hex : view.enemyLeader.hex;
    spots.sort((a, b) => distance(a, target) - distance(b, target) || a - b);
    return { type: "recruit", unit: chosen[0], hex: spots[0] };
  }

  /** Denizli haritada kıyı köyünden savaş gemisi. */
  function chooseShip(view) {
    const { state, side, mine } = view;
    if (!E.sea || state.turn - state.firstTurn < 3 || state.sides[side].gold < TYPES.warship.cost + 6 || mine.length < 6) return null;
    if (mine.filter((u) => TYPES[u.type].move === "ship").length >= 2) return null;
    const [spot] = window.Field.harbours(state, side).sort((a, b) => distance(a, view.enemyLeader.hex) - distance(b, view.enemyLeader.hex) || a - b);
    return spot === undefined ? null : { type: "ship", unit: "warship", hex: spot };
  }

  // ---------------------------------------------------------------- önder gücü

  function choosePower(view) {
    const { state, leader } = view;
    if (!state.powers || !leader || leader.rampage) return null;
    const { power, ready, targets } = E.powerInfo(state);
    if (!ready) return null;
    const pressed = view.foes.filter((u) => distance(u.hex, leader.hex) <= 6).length;
    const canStrike = () => targets.filter((u) => u.attacksLeft > 0 && view.foes.some((f) => distance(f.hex, u.hex) <= u.moves + 1)).length;
    const useful = {
      banner: () => canStrike() >= 2,
      bushido: () => canStrike() >= 2 || targets.length >= 3 && pressed >= 2,
      warcry: () => targets.filter((u) => u.moves > 0).length >= 4 || canStrike() >= 2,
      stoneskin: () => targets.length >= 2 && pressed >= 2,
      roots: () => targets.length >= 2,
      inferno: () => targets.length >= 2,
      blizzard: () => targets.length >= 2,
      raise: () => targets.length === 2,
      mirage: () => targets.length >= 3 && pressed >= 1,
      tide: () => targets.filter((u) => u.poisoned || u.maxHp - u.hp >= 8).length >= 2,
    }[power.id];
    return useful && useful() ? { type: "power" } : null;
  }

  // ---------------------------------------------------------------- büyü, gülle, kapı

  /** Önderin büyüsü: en çok işe yarayanı, değerse. */
  function chooseSpell(view) {
    const { state, side, leader, mine, foes } = view;
    const book = state.sides[side];
    if (!book.spells?.length || !leader || book.cast === state.turn) return null;
    let best = null;
    const offer = (spell, at, value) => {
      if (value > (best?.value ?? 4.5) && !window.Field.castProblem(state, spell, at)) best = { value, action: { type: "cast", spell, at } };
    };
    for (const spell of book.spells) {
      const { cost, range } = E.SPELLS[spell];
      if (book.mana < cost) continue;
      const near_ = foes.filter((u) => distance(u.hex, leader.hex) <= range && u.type !== "caravan");
      if (spell === "yildirim") for (const foe of near_) offer(spell, foe.hex, foe.hp <= 14 ? price(view, foe) * 0.9 : 14 / foe.maxHp * worthOf(foe));
      if (spell === "ates") for (const foe of near_) offer(spell, foe.hex, foes.filter((u) => distance(u.hex, foe.hex) <= 1).reduce((sum, u) => sum + Math.min(1, 9 / u.hp) * worthOf(u) * (1 - E.resistance(u, "fire") / 100), 0) - mine.filter((u) => distance(u.hex, foe.hex) <= 1 && E.MAP[u.hex] === "f").length * 4);
      if (spell === "uyku") for (const foe of near_) if (!foe.asleep) offer(spell, foe.hex, mine.some((u) => distance(u.hex, foe.hex) <= foe.mp) ? worthOf(foe) * 0.4 : 0);
      if (spell === "ayaz") for (const foe of near_) offer(spell, foe.hex, foes.filter((u) => distance(u.hex, foe.hex) <= 1 && !u.slowed).length * 3.2);
      if (spell === "sifa") for (const u of mine) if (distance(u.hex, leader.hex) <= range) offer(spell, u.hex, Math.min(14, u.maxHp - u.hp) / u.maxHp * worthOf(u) * (u.leader ? 1.5 : 1) + (u.poisoned ? 3 : 0));
      if (spell === "kudret") for (const u of mine) if (u !== leader && u.attacksLeft > 0 && foes.some((f) => distance(f.hex, u.hex) <= u.moves + 1)) offer(spell, u.hex, worthOf(u) * 0.24);
    }
    return best?.action || null;
  }
  /** Mancınık atışı: canlı hedef önce gelir, yoksa kapı. */
  function chooseShot(view) {
    const { state, mine, foes, gates } = view;
    let best = null;
    for (const unit of mine) {
      if (!hasAbility(unit, "bombard") || unit.attacksLeft < 1 || unit.moves < unit.mp || unit.asleep) continue;
      const fits = (h) => distance(h, unit.hex) >= 2 && distance(h, unit.hex) <= 4;
      for (const foe of foes) if (fits(foe.hex)) {
        const value = Math.max(35, 100 - E.defense(foe, foe.hex)) / 100 * (foe.hp <= 17 ? price(view, foe) : 17 / foe.maxHp * worthOf(foe));
        if (!best || value > best.value) best = { value, action: { type: "bombard", id: unit.id, at: foe.hex } };
      }
      for (const h of gates) if (fits(h) && (!best || best.value < 5)) best = { value: 5, action: { type: "bombard", id: unit.id, at: h } };
    }
    return best?.action || null;
  }
  /** Yolu kapayan kapıya yüklenmek. */
  function chooseWreck(view) {
    const { state, mine, gates } = view;
    if (!gates.length || state.sides[view.side].passive) return null;
    let best = null;
    for (const unit of mine) {
      if (unit.attacksLeft < 1 || lordly(state, unit) || unit.asleep) continue;
      for (const h of gates) {
        const power = window.Field.wreckPower(unit, "q");
        if (!power || distance(h, unit.hex) > unit.moves + 1) continue;
        for (const spot of near(h)) {
          if (!view.reach.get(unit.id).get(spot)?.stop) continue;
          const value = power - peril(view, unit, spot).cost * 0.5;
          if (value > 0 && (!best || value > best.value)) best = { value, action: { type: "wreck", id: unit.id, hex: spot, at: h } };
        }
      }
    }
    return best?.action || null;
  }

  // ---------------------------------------------------------------- karar

  function action(state) {
    const view = survey(state);
    if (!view.enemyLeader) return { type: "end" };
    const first = window.Nizam.chooseHonor(state) || chooseRecruit(view) || chooseShip(view) || choosePower(view) || window.Nizam.chooseBuild(view);
    if (first) return first;
    assignGoals(view);
    const shot = chooseSpell(view) || chooseShot(view);
    if (shot) return shot;
    const guard = state.sides[state.side].passive;
    // Bekçi ordu, düşman yaklaşana kadar yerinden kıpırdamaz.
    const asleep = (unit) => guard && !view.foes.some((u) => distance(u.hex, unit.hex) <= 7);
    const stands = new Map();
    for (const unit of view.mine) {
      if (unit.moves > 0 || unit.attacksLeft > 0) stands.set(unit.id, asleep(unit) ? { hex: unit.hex, value: standing(view, unit, unit.hex), here: 0, asleep: true } : bestStand(view, unit));
    }
    const attack = chooseAttack(view, stands);
    const grit = view.T.grit * (view.nerve - 0.5);
    if (attack && attack.score > view.T.first - grit) return attack.action;
    // Köy almak ve tehlikeden çekilmek; kalan saldırılardan önce gelir.
    let urgent = null;
    for (const unit of view.mine) {
      const stand = stands.get(unit.id);
      if (!stand || stand.asleep || stand.hex === unit.hex || unit.moves < 1) continue;
      const owner = state.villages[stand.hex];
      const grab = state.chests[stand.hex] || unit.flag !== undefined || state.goal.posts?.includes(stand.hex) || (owner !== undefined && owner !== state.side && (owner < 0 || hostile(state, owner, state.side)));
      const gain = stand.value - stand.here;
      if (grab && (!urgent || gain > urgent.gain)) urgent = { gain, action: { type: "move", id: unit.id, hex: stand.hex } };
    }
    if (urgent) return urgent.action;
    if (attack && attack.score > view.T.last - grit) return attack.action;
    const wreck = chooseWreck(view);
    if (wreck) return wreck;
    // Yürüyüş: cepheye yakın olan önce yerini alır, arkadakiler ona göre dizilir.
    const order = view.mine.filter((u) => u.moves > 0 && !state.aiDone.includes(u.id) && !stands.get(u.id)?.asleep)
      .sort((a, b) => distance(a.hex, view.front) - distance(b.hex, view.front) || a.id - b.id);
    for (const unit of order) {
      state.aiDone.push(unit.id);
      const stand = stands.get(unit.id);
      if (stand && stand.hex !== unit.hex) return { type: "move", id: unit.id, hex: stand.hex };
    }
    return window.Nizam.chooseBrace(view) || { type: "end" };
  }

  window.AI = { action, LEVELS, T, MOODS, survey };
})();
