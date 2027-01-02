// Sahada olup bitenler: yangın, buz, kuşatma, büyüler, gemiler, dev canavarlar ve hızlı savaşların hedefleri.
// Kural motorunun (engine.js) uzantısıdır: ekrandan bağımsızdır, yalnız durumu değiştirir ve olay döndürür.
(function () {
  "use strict";
  const E = window.Engine;
  const { TYPES, SPELLS, THEMES, near, distance, hostile, hasAbility, unitAt, unitById, statueAt, random, roundDamage, resistance } = E;

  const ACTIONS = ["wreck", "bombard", "cast", "board", "unload", "ship"];
  const MANA_MAX = 10;
  const enterable = (unit, h, letter = E.MAP[h]) => E.MOVETYPE[TYPES[unit.type].move].move[E.TERRAIN[letter].as][0] < 99;
  const free = (state, h) => !unitAt(state, h) && !statueAt(state, h);
  /** Ateş hasarı: canı 1'in altına indirmez. */
  function scorch(unit, base, type = "fire") {
    const dealt = Math.min(unit.hp - 1, roundDamage(base, 1 - resistance(unit, type) / 100));
    unit.hp -= dealt;
    return dealt;
  }
  /** Öldürebilen saha hasarı: gülle, büyü, fırtına. */
  function hurt(state, unit, amount, by) {
    const dealt = Math.min(unit.hp, amount);
    unit.hp -= dealt;
    unit.asleep = false;
    if (by >= 0 && hostile(state, by, unit.side)) {
      E.statsOf(state, by).damage += dealt;
      E.statsOf(state, unit.side).taken += dealt;
    }
    return { dealt, events: unit.hp > 0 ? wounded(state, unit) : E.fell(state, unit, by) };
  }

  // ---------------------------------------------------------------- savaşın kuruluşu

  /** Yeni savaşta hedefe ve düzene özgü hazırlık. */
  function prepare(state, options) {
    const goal = state.goal;
    const middle = E.pointHex([0.5, 0.5]);
    const walkable = E.HEXES.filter((h) => !"wdlmktqo".includes(E.MAP[h]));
    const centre = walkable.sort((a, b) => distance(a, middle) - distance(b, middle) || a - b)[0];
    if (goal.type === "hill") Object.assign(goal, { at: goal.at ?? centre, need: goal.need || 5, points: {} });
    if (goal.type === "flag") {
      // Bayrak kalenin gerisindeki direktedir: kaleyi almadan da çalınabilir.
      const posts = state.sides.map((_, i) => {
        const keep = E.homeKeep(state, i);
        return walkable.filter((h) => distance(h, keep) === 3 && E.MAP[h] !== "v").sort((a, b) => distance(b, middle) - distance(a, middle) || a - b)[0] ?? keep;
      });
      Object.assign(goal, { need: goal.need || 1, points: {}, posts, flags: state.sides.map(() => null) });
    }
    if (goal.type === "last") Object.assign(goal, { at: goal.at ?? centre, radius: Math.max(...E.HEXES.map((h) => distance(h, goal.at ?? centre))) });
    options.sides.forEach((side, index) => {
      for (const entry of side.host || []) {
        const { type, ...kept } = typeof entry === "string" ? { type: entry } : entry;
        const unit = E.spawn(state, type, index, kept.at === undefined ? E.homeKeep(state, index) : Array.isArray(kept.at) ? E.pointHex(kept.at) : kept.at, { loyal: true, name: kept.name || "" });
        if (!unit) continue;
        // Zindan ve av askerleri önceki savaştaki hâlleriyle gelir.
        for (const key of ["xp", "amla", "relic", "gift", "gear", "traits", "boss", "keepId"]) if (kept[key] !== undefined) unit[key] = kept[key];
        E.refreshStats(unit);
        unit.hp = Math.max(1, Math.min(unit.maxHp, kept.hp ?? unit.maxHp));
        if (index === 0) Object.assign(unit, { moves: unit.mp, attacksLeft: 1, resting: true });
      }
      if (side.boss) {
        const leader = E.leaderOf(state, index);
        leader.boss = { kind: side.boss, phase: 0 };
        if (side.life) leader.hp = leader.maxHp = side.life;
      }
    });
  }

  // ---------------------------------------------------------------- yangın

  const damp = (state) => ["rain", "snow"].includes(state.weather);
  const flammable = (state, h) => "fb".includes(E.MAP[h]) && !state.fires?.[h];
  function ignite(state, hexes, by) {
    const lit = hexes.filter((h) => flammable(state, h) && !damp(state));
    if (!lit.length) return [];
    state.fires = state.fires || {};
    for (const h of lit) state.fires[h] = { left: E.MAP[h] === "b" ? 1 : 2, by };
    return [{ type: "fire", lit }];
  }
  /** Savaşta isabet eden ateş, hedefin durduğu ormanı ya da köprüyü tutuşturabilir. */
  function sparks(state, event, attacker, defender) {
    const hexes = new Set();
    for (const strike of event.strikes) if (strike.hit && strike.weapon.type === "fire") hexes.add(strike.on === defender.id ? defender.hex : attacker.hex);
    const lit = [...hexes].filter((h) => flammable(state, h) && !damp(state) && random(state) < (E.MAP[h] === "b" ? 0.2 : 0.35) * (state.weather === "mist" ? 0.5 : 1));
    return ignite(state, lit, attacker.side);
  }
  /** Köprü yanınca ya da yıkılınca üstündeki suya düşer; yüzemeyen kıyıya çıkar. */
  function collapse(state, h, letter) {
    const unit = unitAt(state, h);
    E.setLand(state, h, letter);
    if (!unit) return [];
    const events = [];
    const dealt = Math.min(unit.hp - 1, 10);
    unit.hp -= dealt;
    if (!enterable(unit, h)) {
      const spot = E.HEXES.filter((n) => free(state, n) && enterable(unit, n)).sort((a, b) => distance(a, h) - distance(b, h) || a - b)[0];
      if (spot !== undefined) unit.hex = spot;
    }
    events.push({ type: "burn", hits: { [unit.id]: dealt }, moved: { [unit.id]: unit.hex }, fallen: true });
    return events;
  }
  /** Yeni gün: yangın yayılır, sönen yer kül olur; yağmur hepsini söndürür. */
  function spread(state) {
    if (!state.fires || !Object.keys(state.fires).length) return [];
    const events = [];
    const burning = Object.keys(state.fires).map(Number).sort((a, b) => a - b);
    if (damp(state)) {
      state.fires = {};
      return [{ type: "fire", lit: [], out: burning }];
    }
    const chance = (E.theme === "col" ? 0.32 : 0.24) * (state.weather === "mist" ? 0.5 : 1);
    const next = new Set();
    for (const h of burning) for (const n of near(h)) if (E.MAP[n] === "f" && flammable(state, n) && random(state) < chance) next.add(n);
    const out = [];
    for (const h of burning) {
      const fire = state.fires[h];
      if ((fire.left -= 1) > 0) continue;
      delete state.fires[h];
      out.push(h);
      if (E.MAP[h] === "b") events.push(...collapse(state, h, "w"));
      else E.setLand(state, h, "e");
    }
    for (const h of next) if (!state.fires[h]) state.fires[h] = { left: 2, by: -1 };
    return [{ type: "fire", lit: [...next], out }, ...events];
  }

  // ---------------------------------------------------------------- buz

  /** Tipide su donar, hava açılınca çözülür. Üstünde birim olan yer değişmez. */
  function frost(state) {
    const changed = [];
    if (state.weather === "snow") {
      for (const h of E.HEXES) {
        if (!"wd".includes(E.MAP[h]) || unitAt(state, h)) continue;
        const shore = near(h).some((n) => !"wd".includes(E.MAP[n]));
        if (random(state) < (E.MAP[h] === "w" ? 0.45 : shore ? 0.25 : 0)) changed.push(h);
      }
      for (const h of changed) E.setLand(state, h, "i");
      return changed.length ? [{ type: "land", changed, text: "Sular donuyor." }] : [];
    }
    const ice = Object.keys(state.land || {}).map(Number).filter((h) => E.MAP[h] === "i" && E.BASE[h] !== "i" && !state.timed?.[h]);
    for (const h of ice) {
      const unit = unitAt(state, h);
      if (unit && !enterable(unit, h, E.BASE[h])) continue;
      if (random(state) < 0.4) {
        E.setLand(state, h, "wd".includes(E.BASE[h]) ? E.BASE[h] : "w");
        changed.push(h);
      }
    }
    return changed.length ? [{ type: "land", changed, text: "Buzlar çözülüyor." }] : [];
  }

  /** Büyü ve önder gücüyle donan su: üç tur dayanır. */
  function freeze(state, at, span) {
    state.timed = state.timed || {};
    for (const h of E.HEXES) {
      if (distance(h, at) > span || !"wd".includes(E.MAP[h]) || unitAt(state, h)) continue;
      state.timed[h] = { until: state.turn + 3, back: E.MAP[h] };
      E.setLand(state, h, "i");
    }
  }

  /** Süreli yerler (büyülü duvar, büyülü buz) eski hâline döner. */
  function expire(state) {
    const events = [];
    const changed = [];
    for (const [key, { until, back }] of Object.entries(state.timed || {})) {
      const h = Number(key);
      const unit = unitAt(state, h);
      if (state.turn < until || (unit && !enterable(unit, h, back))) continue;
      delete state.timed[key];
      E.setLand(state, h, back);
      changed.push(h);
    }
    if (changed.length) events.push({ type: "land", changed, text: "" });
    for (const [key, until] of Object.entries(state.mists || {})) if (until <= state.turn) {
      delete state.mists[key];
      if (!changed.length) changed.push(Number(key));
    }
    return events.length || !changed.length ? events : [{ type: "land", changed: [], text: "" }];
  }

  // ---------------------------------------------------------------- kuşatma

  const STRENGTH = { q: 60, t: 90, b: 34, o: 40 };
  const RUIN = { q: "n", t: "n", b: "w", o: "g" };
  const strengthOf = (state, h) => (STRENGTH[E.MAP[h]] ? Math.max(0, STRENGTH[E.MAP[h]] - (state.works?.[h] || 0)) : 0);
  const TOOTH = { impact: 1, fire: 0.9, blade: 0.65, pierce: 0.45, cold: 0.4, arcane: 0.6 };
  /** Birimin bir vuruşta yapıya vereceği hasar; vuramayacağı yapıya 0. */
  function wreckPower(unit, letter) {
    if (!STRENGTH[letter] || (letter === "t" && !hasAbility(unit, "siege"))) return 0;
    const best = Math.max(...unit.attacks.filter((a) => a.range === "melee" || a.type === "fire").map((a) => a.dmg * a.num * TOOTH[a.type]), 0);
    return Math.round(best * (hasAbility(unit, "siege") ? 2.5 : 1) * 0.7);
  }
  function batter(state, h, amount) {
    const before = strengthOf(state, h);
    const dealt = Math.min(before, amount);
    const broke = dealt >= before;
    const letter = E.MAP[h];
    const events = [];
    if (broke) {
      if (state.works) delete state.works[h];
      const back = state.timed?.[h]?.back;
      if (back) delete state.timed[h];
      if (letter === "b") events.push(...collapse(state, h, "w"));
      else E.setLand(state, h, letter === "o" ? back || "g" : RUIN[letter]);
    } else (state.works = state.works || {})[h] = (state.works[h] || 0) + dealt;
    return { dealt, broke, left: before - dealt, letter, events };
  }
  /** Yapı, bu tarafın yıkmak isteyeceği bir yapı mı? */
  const target = (state, side, h) => {
    const letter = E.MAP[h];
    if (!STRENGTH[letter]) return false;
    if ("bo".includes(letter)) return true;
    const owner = E.fortSide(state, h);
    return owner < 0 || hostile(state, owner, side);
  };

  // ---------------------------------------------------------------- büyü

  /** Büyü öğrenir; biliyorsa gücü artar. */
  function learn(side, spell) {
    if (!SPELLS[spell]) return;
    side.spells = side.spells || [];
    side.mana = side.mana ?? 4 + (side.perks?.mana || 0);
    if (side.spells.includes(spell)) side.mana = Math.min(MANA_MAX, side.mana + 3);
    else side.spells.push(spell);
  }
  /** Duvarın örüleceği üç hex: önderle hedefin arasını kesen sıra. */
  function wallHexes(state, from, at) {
    const open = (h) => h !== undefined && free(state, h) && !"kvtqolwd".includes(E.MAP[h]);
    if (!open(at)) return [];
    const sides = near(at).filter(open).sort((a, b) => Math.abs(distance(a, from) - distance(at, from)) - Math.abs(distance(b, from) - distance(at, from)) || a - b);
    const first = sides[0];
    const second = sides.find((h) => h !== first && distance(h, first) === 2) ?? sides[1];
    return [at, first, second].filter((h) => h !== undefined);
  }
  /** Büyü şu an yapılabilir mi? Sorun yoksa boş yazı döner. */
  function castProblem(state, spell, at) {
    const side = state.sides[state.side];
    const book = SPELLS[spell];
    const leader = E.leaderOf(state, state.side);
    if (!book || !side.spells?.includes(spell)) return "Bu büyüyü bilmiyorsun.";
    if (!leader) return "Büyüyü önder yapar.";
    if (side.cast === state.turn) return "Önder bu tur büyü yaptı.";
    if (leader.asleep) return "Önder uyuyor.";
    if (side.mana < book.cost) return `Büyü gücü yetmiyor (${book.cost} gerekir).`;
    if (at === undefined) return "";
    if (!Number.isInteger(at) || !E.HEXES.includes(at)) return "Geçersiz hedef.";
    if (distance(at, leader.hex) > book.range + (side.perks?.reach || 0)) return "Orası çok uzak.";
    const unit = unitAt(state, at);
    if (book.target === "enemy") {
      if (!unit || !hostile(state, unit.side, state.side) || !E.isVisible(state, unit, state.side, E.fogFor(state) ? E.sight(state, state.side) : null)) return "Orada düşman yok.";
      if (spell === "uyku" && (unit.leader || unit.boss || unit.level > 3)) return "Önderler ve devler uyutulamaz.";
    }
    if (book.target === "ally") {
      if (!unit || hostile(state, unit.side, state.side)) return "Orada dostun yok.";
      if (spell === "gecit" && (unit.leader || !near(leader.hex).some((h) => free(state, h) && enterable(unit, h)))) return "Önderin yanında ona uygun boş yer yok.";
    }
    if (spell === "duvar" && !wallHexes(state, leader.hex, at).length) return "Duvar boş ve düz bir yere örülür.";
    return "";
  }
  function cast(state, spell, at) {
    const side = state.sides[state.side];
    const leader = E.leaderOf(state, state.side);
    side.mana -= SPELLS[spell].cost;
    side.cast = state.turn;
    const event = { type: "cast", spell, side: state.side, leader: leader.id, at, damage: {}, healed: {}, slowed: [] };
    const after = [];
    const strike = (unit, amount) => {
      const { dealt, events } = hurt(state, unit, amount, state.side);
      event.damage[unit.id] = dealt;
      after.push(...events);
    };
    const unit = unitAt(state, at);
    const foes = (hexes) => hexes.map((h) => unitAt(state, h)).filter((u) => u && hostile(state, u.side, state.side));
    if (spell === "yildirim") {
      const second = foes(near(at)).sort((a, b) => a.hp - b.hp || a.id - b.id)[0];
      strike(unit, 14);
      if (second && state.winner === null) {
        event.chain = second.hex;
        strike(second, 7);
      }
    } else if (spell === "ates") {
      for (const foe of foes([at, ...near(at)])) if (state.winner === null) strike(foe, roundDamage(9, 1 - resistance(foe, "fire") / 100));
      after.push(...ignite(state, [at, ...near(at)], state.side));
    } else if (spell === "sis") {
      state.mists = state.mists || {};
      for (const h of [at, ...near(at)]) state.mists[h] = state.turn + 2;
    } else if (spell === "duvar") {
      state.timed = state.timed || {};
      for (const h of wallHexes(state, leader.hex, at)) {
        state.timed[h] = { until: state.turn + 2, back: E.MAP[h] };
        E.setLand(state, h, "o");
      }
    } else if (spell === "uyku") unit.asleep = true;
    else if (spell === "ayaz") {
      freeze(state, at, 2);
      for (const foe of foes([at, ...near(at)])) {
        foe.slowed = true;
        event.slowed.push(foe.id);
      }
    } else if (spell === "sifa") {
      for (const [friend, amount] of [[unit, 14], ...near(at).map((h) => [unitAt(state, h), 6])]) {
        if (!friend || hostile(state, friend.side, state.side)) continue;
        const gain = Math.min(friend.maxHp - friend.hp, amount);
        friend.hp += gain;
        friend.poisoned = false;
        event.healed[friend.id] = gain;
      }
    } else if (spell === "gecit") {
      const spot = near(leader.hex).filter((h) => free(state, h) && enterable(unit, h)).sort((a, b) => E.defense(unit, b) - E.defense(unit, a) || a - b)[0];
      event.from = unit.hex;
      event.who = unit.id;
      unit.hex = spot;
    } else if (spell === "kudret") {
      unit.fury = true;
      if (unit.attacksLeft > 0) unit.moves += 2;
    }
    return [event, ...after];
  }

  // ---------------------------------------------------------------- gemiler

  const HOLD = 3;
  /** Kendi kıyı köyünün önündeki su: gemi burada kurulur. */
  function harbours(state, side) {
    if (!E.sea) return [];
    const list = new Set();
    for (const [key, owner] of Object.entries(state.villages)) {
      if (owner !== side) continue;
      for (const n of near(Number(key))) if ("wd".includes(E.MAP[n]) && free(state, n) && near(n).filter((m) => "wd".includes(E.MAP[m])).length >= 3) list.add(n);
    }
    return [...list].sort((a, b) => a - b);
  }
  const VESSELS = ["transport", "warship"];

  // ---------------------------------------------------------------- eylemler

  function problem(state, action) {
    const side = state.sides[state.side];
    if (action.type === "cast") return castProblem(state, action.spell, action.at ?? -1);
    if (action.type === "ship") {
      if (!VESSELS.includes(action.unit)) return "Böyle bir gemi yok.";
      if (side.gold < E.costOf(state, state.side, action.unit)) return "Altın yetmiyor.";
      return harbours(state, state.side).includes(action.hex) ? "" : "Gemi, kıyıdaki köyünün önünde kurulur.";
    }
    const unit = unitById(state, action.id);
    if (!unit || unit.side !== state.side) return "Bu birim senin değil.";
    if (unit.asleep) return "Bu birim uyuyor.";
    const reachable = (hex) => hex === unit.hex || Boolean(E.reach(state, unit, unit.moves, state.side, E.fogFor(state)).get(hex)?.stop);
    if (action.type === "wreck") {
      if (unit.attacksLeft < 1) return "Bu birim bu tur saldırdı.";
      if (!Number.isInteger(action.at) || !target(state, state.side, action.at)) return "Orada yıkılacak bir şey yok.";
      if (distance(action.hex, action.at) !== 1) return "Yapı bitişik değil.";
      if (!wreckPower(unit, E.MAP[action.at])) return "Suru yalnız kuşatma birimleri yıkar.";
      if (unitAt(state, action.at) && "tq".includes(E.MAP[action.at])) return "Üstünde birim var, önce onu indir.";
      return reachable(action.hex) ? "" : "Oraya gidilemez.";
    }
    if (action.type === "bombard") {
      if (!hasAbility(unit, "bombard")) return "Bu birim gülle atamaz.";
      if (unit.attacksLeft < 1) return "Bu birim bu tur saldırdı.";
      if (unit.moves < unit.mp) return "Mancınık yürüdüğü tur atış yapamaz.";
      if (!Number.isInteger(action.at) || !E.HEXES.includes(action.at)) return "Geçersiz hedef.";
      const away = distance(unit.hex, action.at);
      if (away < 2 || away > 4) return "Gülle 2 ile 4 hex arasına düşer.";
      const foe = unitAt(state, action.at);
      if (foe && hostile(state, foe.side, state.side) && E.isVisible(state, foe, state.side, E.fogFor(state) ? E.sight(state, state.side) : null)) return "";
      return !foe && target(state, state.side, action.at) ? "" : "Orada hedef yok.";
    }
    if (action.type === "board") {
      const ship = unitById(state, action.ship);
      if (!ship || ship.side !== state.side || !hasAbility(ship, "carrier")) return "Orada binilecek gemin yok.";
      if (unit.leader || hasAbility(unit, "carrier") || TYPES[unit.type].race === "engine" && unit.type !== "catapult") return "Bu birim gemiye binmez.";
      if ((ship.cargo || []).length >= HOLD) return "Gemi dolu.";
      if (distance(action.hex, ship.hex) !== 1) return "Gemi bitişik değil.";
      return reachable(action.hex) ? "" : "Oraya gidilemez.";
    }
    // unload
    const who = (unit.cargo || []).find((u) => u.id === action.who);
    if (!who) return "Bu asker gemide değil.";
    if (!Number.isInteger(action.at) || distance(unit.hex, action.at) !== 1 || !E.HEXES.includes(action.at)) return "Asker geminin yanına iner.";
    return free(state, action.at) && enterable(who, action.at) && !E.barred(state, who, unit.hex, action.at) ? "" : "Asker oraya inemez.";
  }

  function perform(state, action) {
    if (action.type === "cast") return cast(state, action.spell, action.at);
    if (action.type === "ship") {
      state.sides[state.side].gold -= E.costOf(state, state.side, action.unit);
      E.tally(E.statsOf(state, state.side).recruits, action.unit);
      const ship = E.createUnit(state, action.unit, state.side, action.hex);
      return [{ type: "recruit", id: ship.id }];
    }
    const unit = unitById(state, action.id);
    if (action.type === "unload") {
      const who = unit.cargo.find((u) => u.id === action.who);
      unit.cargo = unit.cargo.filter((u) => u !== who);
      Object.assign(who, { hex: action.at, moves: 0, attacksLeft: 1, resting: false });
      state.units.push(who);
      const events = [{ type: "unload", id: who.id, ship: unit.id }];
      if (E.MAP[action.at] === "v" && state.villages[action.at] !== unit.side) state.villages[action.at] = unit.side;
      return events;
    }
    const events = [];
    if (action.hex !== undefined && action.hex !== unit.hex) {
      const moved = E.moveUnit(state, unit, action.hex, state.side, E.fogFor(state));
      events.push(...moved);
      if (moved[0]?.ambushed) return events;
    }
    if (action.type === "board") {
      const ship = unitById(state, action.ship);
      state.units = state.units.filter((u) => u !== unit);
      (ship.cargo = ship.cargo || []).push(unit);
      events.push({ type: "board", id: unit.id, ship: ship.id });
      return events;
    }
    unit.moves = 0;
    unit.attacksLeft = 0;
    unit.resting = false;
    if (action.type === "wreck") {
      const { dealt, broke, left, letter, events: more } = batter(state, action.at, wreckPower(unit, E.MAP[action.at]));
      events.push({ type: "wreck", id: unit.id, at: action.at, dealt, broke, left, letter }, ...more);
      return events;
    }
    // bombard
    const foe = unitAt(state, action.at);
    const event = { type: "bombard", id: unit.id, from: unit.hex, at: action.at, hit: true, dealt: 0 };
    events.push(event);
    if (foe) {
      event.target = foe.id;
      event.hit = random(state) * 100 < Math.max(35, 100 - E.defense(foe, foe.hex));
      if (event.hit) {
        const result = hurt(state, foe, roundDamage(17, 1 - resistance(foe, "impact") / 100), state.side);
        event.dealt = result.dealt;
        unit.xp += foe.hp > 0 ? foe.level : foe.level === 0 ? 4 : 8 * foe.level;
        events.push(...result.events);
        if (unit.xp >= unit.xpMax) events.push({ type: "advance", id: unit.id, options: [] });
      }
    } else {
      const { dealt, broke, left, letter, events: more } = batter(state, action.at, 30);
      Object.assign(event, { dealt, broke, left, letter });
      events.push(...more);
    }
    return events;
  }

  // ---------------------------------------------------------------- dev canavarlar

  // Canı bu oranların altına inince yeni bir evreye geçer.
  const PHASES = [0.75, 0.5, 0.25];
  const BOSSES = {
    ejder: { type: "elderdragon", brood: "drakeglider", phases: ["Ateş püskürtmeye başladı!", "Havalandı: yakından zor vurulur!", "Yavrularını çağırıyor!"] },
    golem: { type: "lavagolem", brood: "scorpion", phases: ["Yeri sarsıyor: yanındakiler yavaşlar!", "Kabuğu sertleşti!", "Kızgın taşlar canlanıyor!"] },
    sahmeran: { type: "basilisk", brood: "saurian", phases: ["Zehir saçıyor!", "Karanlığa karışıyor: yakından zor vurulur!", "Yavruları yumurtadan çıkıyor!"] },
    kemik: { type: "bonedragon", brood: "skeleton", phases: ["Mezar soğuğu yayılıyor: yanındakilerin canını emer!", "Kemik kanatları açıldı: yakından zor vurulur!", "Ölüleri ayağa kaldırıyor!"] },
    yilan: { type: "seaserpent", brood: "crab", phases: ["Dalgalar kabarıyor: yanındakiler yavaşlar!", "Pulları kenetlendi!", "Derinlerden yardım geliyor!"] },
  };
  /** Yaralanan canavar evre atlar. */
  function wounded(state, ...units) {
    const events = [];
    for (const unit of units) {
      if (!unit?.boss || unit.hp <= 0) continue;
      while (unit.boss.phase < 3 && unit.hp <= unit.maxHp * PHASES[unit.boss.phase]) {
        unit.boss.phase += 1;
        if (unit.boss.phase === 2) {
          if (["golem", "yilan"].includes(unit.boss.kind)) unit.ward = true;
          else unit.aloft = true;
        }
        events.push({ type: "phase", id: unit.id, phase: unit.boss.phase, text: BOSSES[unit.boss.kind].phases[unit.boss.phase - 1] });
      }
    }
    return events;
  }
  /** Canavarın tur başındaki işi: nefes, sarsıntı, zehir ve yavrular. */
  function rampage(state) {
    const events = [];
    // Zindandaki çete on tur bekler, sonra aramaya çıkar: kapının önünde sonsuza dek dinlenilmez.
    if (state.dungeon && state.sides[state.side].passive && state.turn - state.firstTurn >= 10) state.sides[state.side].passive = false;
    for (const beast of state.units.filter((u) => u.boss && u.side === state.side)) {
      const { kind, phase } = beast.boss;
      // Uyuyan dev yaralanınca ya da sekiz tur sonra uyanır.
      if (state.sides[beast.side].passive && (beast.hp < beast.maxHp || state.turn - state.firstTurn >= 8)) state.sides[beast.side].passive = false;
      if (["golem", "yilan"].includes(kind) && phase >= 2) beast.ward = true;
      if (phase >= 1) {
        const span = kind === "ejder" ? 3 : 2;
        const prey = state.units.filter((u) => hostile(state, u.side, beast.side) && distance(u.hex, beast.hex) <= span);
        if (prey.length) {
          const event = { type: "roar", id: beast.id, kind, damage: {} };
          for (const unit of prey) {
            if (kind === "ejder") event.damage[unit.id] = scorch(unit, 7);
            else if (kind === "golem") {
              event.damage[unit.id] = scorch(unit, 5, "impact");
              unit.slowed = true;
            } else if (kind === "yilan") {
              event.damage[unit.id] = scorch(unit, 4, "cold");
              unit.slowed = true;
            } else if (kind === "kemik") {
              event.damage[unit.id] = scorch(unit, 4, "cold");
              beast.hp = Math.min(beast.maxHp, beast.hp + 2);
            } else if (!E.hasTrait(unit, "undead")) {
              event.damage[unit.id] = scorch(unit, 3, "arcane");
              unit.poisoned = true;
            }
          }
          events.push(event);
          if (kind === "ejder") events.push(...ignite(state, E.HEXES.filter((h) => distance(h, beast.hex) <= 2).filter(() => random(state) < 0.4), beast.side));
        }
      }
      if (phase >= 3 && (state.turn - state.firstTurn) % 2 === 0 && state.units.filter((u) => u.side === beast.side).length < 7) {
        const ids = [0, 1].map(() => E.spawn(state, BOSSES[kind].brood, beast.side, beast.hex, { loyal: true })?.id).filter((id) => id !== undefined);
        if (ids.length) events.push({ type: "arrive", side: beast.side, ids, text: "" });
      }
    }
    return events;
  }

  // ---------------------------------------------------------------- hızlı savaşlar

  /** Son Kalan: fırtına her gün bir halka daralır, dışında kalan yaralanır. */
  function storm(state) {
    const goal = state.goal;
    const day = state.turn - state.firstTurn;
    goal.radius = Math.max(2, goal.radius - (day > 2 && (goal.radius > 8 || day % 2) ? 1 : 0));
    const hits = {};
    const events = [];
    for (const unit of state.units.slice()) {
      if (distance(unit.hex, goal.at) <= goal.radius) continue;
      const result = hurt(state, unit, 4 + Math.floor(day / 2), -1);
      hits[unit.id] = result.dealt;
      events.push(...result.events);
    }
    return [{ type: "storm", radius: goal.radius, hits }, ...events];
  }
  /** Tepe, bayrak ve son kalan hedefleri. */
  function score(state) {
    const goal = state.goal;
    if (goal.type === "hill") {
      const best = state.sides.findIndex((side, i) => !side.out && (goal.points[E.teamOf(state, i)] || 0) >= goal.need);
      return best >= 0 ? [E.declare(state, best, "hill")] : [];
    }
    if (goal.type === "flag") {
      const events = [];
      goal.flags = goal.flags.map((holder, side) => {
        if (holder === null) return null;
        const carrier = unitById(state, holder);
        if (carrier) return holder;
        events.push({ type: "flag", side, home: true });
        return null;
      });
      state.sides.forEach((other, side) => {
        if (other.out || goal.flags[side] !== null) return;
        const thief = unitAt(state, goal.posts[side]);
        if (!thief || !hostile(state, thief.side, side) || thief.flag !== undefined) return;
        goal.flags[side] = thief.id;
        thief.flag = side;
        thief.moves = 0;
        events.push({ type: "flag", side, id: thief.id });
      });
      for (const unit of state.units) {
        if (unit.flag === undefined || unit.hex !== goal.posts[unit.side]) continue;
        const team = E.teamOf(state, unit.side);
        goal.points[team] = (goal.points[team] || 0) + 1;
        goal.flags[unit.flag] = null;
        delete unit.flag;
        events.push({ type: "score", side: unit.side, points: goal.points[team], need: goal.need });
        if (goal.points[team] >= goal.need) return events.concat(E.declare(state, unit.side, "flag"));
      }
      return events;
    }
    // Son Kalan: birimi biten taraf düşer.
    const events = [];
    state.sides.forEach((side, i) => {
      if (side.out || state.winner !== null || state.units.some((u) => u.side === i)) return;
      const by = state.units.find((u) => hostile(state, u.side, i))?.side ?? null;
      events.push(...E.eliminate(state, i, by));
      if (state.winner === null && state.sides.filter((s) => !s.out).length === 1) events.push(E.declare(state, state.sides.findIndex((s) => !s.out), "last"));
    });
    return events;
  }

  const LONGEST = 24;
  /** Süre dolunca önde olan: önce puan, eşitse ordunun değeri. */
  function leading(state) {
    const worth = (i) => (state.goal.points[E.teamOf(state, i)] || 0) * 1000 + state.units.reduce((sum, u) => sum + (E.teamOf(state, u.side) === E.teamOf(state, i) ? TYPES[u.type].cost * u.hp / u.maxHp : 0), 0);
    return state.sides.map((_, i) => i).filter((i) => !state.sides[i].out).sort((a, b) => worth(b) - worth(a) || a - b)[0];
  }
  /** Bayrak Kapmaca'da düşen önder, sırası gelince kalesinde yarı canla ayağa kalkar. */
  function revive(state) {
    const fallen = (state.fallen || []).find((entry) => entry.side === state.side);
    if (!fallen) return [];
    const keep = E.homeKeep(state, state.side);
    const spot = [keep, ...near(keep)].find((h) => free(state, h) && enterable(fallen.unit, h));
    if (spot === undefined) return [];
    state.fallen = state.fallen.filter((entry) => entry !== fallen);
    Object.assign(fallen.unit, { hex: spot, hp: Math.ceil(fallen.unit.maxHp / 2), poisoned: false, slowed: false, asleep: false, moves: fallen.unit.mp, attacksLeft: 1, resting: true });
    delete fallen.unit.flag;
    state.units.push(fallen.unit);
    return [{ type: "arrive", side: state.side, ids: [fallen.unit.id], text: `${fallen.unit.name} kalesinde yeniden ayağa kalktı.` }];
  }

  // ---------------------------------------------------------------- tur başı

  function turn(state, newDay) {
    const events = [];
    if (newDay) {
      events.push(...expire(state), ...spread(state));
      if (state.weatherOn) events.push(...frost(state));
      if (state.goal.type === "last") events.push(...storm(state));
      if (state.goal.type === "hill") {
        const holder = unitAt(state, state.goal.at);
        if (holder) {
          const team = E.teamOf(state, holder.side);
          state.goal.points[team] = (state.goal.points[team] || 0) + 1;
          events.push({ type: "score", side: holder.side, points: state.goal.points[team], need: state.goal.need });
        }
      }
      if (state.winner === null) events.push(...(["hill", "last"].includes(state.goal.type) ? score(state) : []));
      if (state.winner === null && ["hill", "flag"].includes(state.goal.type) && state.turn - state.firstTurn >= LONGEST) events.push(E.declare(state, leading(state), "points"));
    }
    if (state.winner !== null) return events;
    events.push(...revive(state));
    const side = state.sides[state.side];
    if (side.spells) side.mana = Math.min(MANA_MAX, (side.mana ?? 4) + 1 + (side.perks?.flow || 0));
    const hits = {};
    for (const unit of state.units) if (unit.side === state.side && state.fires?.[unit.hex]) hits[unit.id] = scorch(unit, 8);
    if (Object.keys(hits).length) events.push({ type: "burn", hits });
    return events.concat(rampage(state));
  }

  window.Field = { ACTIONS, BOSSES, VESSELS, HOLD, MANA_MAX, prepare, sparks, ignite, freeze, wounded, turn, score, learn, castProblem, wallHexes, wreckPower, strengthOf, STRENGTH, harbours, wreckable: target, problem, perform };
})();
