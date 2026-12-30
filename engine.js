// Oyun kurallari ve yapay zeka. Ekrandan bagimsizdir: durum (state) duz JSON'dur,
// her eylem durumu degistirir ve arayuzun canlandiracagi olaylari dondurur.
(function () {
  "use strict";

  const D = window.Data;
  const { TOD, TERRAIN, MOVETYPE, TYPES, FACTIONS, RACES, RELICS, WEATHER, THEMES, MAPS, DAMAGE } = D;

  // ---------------------------------------------------------------- harita

  let W = 0;
  let H = 0;
  let MAP = [];
  let HEXES = [];
  let NEIGHBORS = [];
  let KEEPS = [];
  let mapKey = "";

  const id = (c, r) => r * W + c;
  const col = (h) => h % W;
  const row = (h) => Math.floor(h / W);
  const inside = (c, r) => c >= 0 && c < W && r >= 0 && r < H - (c & 1);
  const mirror = (h) => id(W - 1 - col(h), H - 1 - (col(h) & 1) - row(h));

  const STEP_EVEN = [[0, -1], [1, -1], [1, 0], [0, 1], [-1, 0], [-1, -1]];
  const STEP_ODD = [[0, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]];

  function hash(x, y, seed) {
    let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1442695041);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  function valueNoise(x, y, seed) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const sx = (x - ix) * (x - ix) * (3 - 2 * (x - ix));
    const sy = (y - iy) * (y - iy) * (3 - 2 * (y - iy));
    const top = hash(ix, iy, seed) * (1 - sx) + hash(ix + 1, iy, seed) * sx;
    const low = hash(ix, iy + 1, seed) * (1 - sx) + hash(ix + 1, iy + 1, seed) * sx;
    return top * (1 - sy) + low * sy;
  }

  function sequence(seed) {
    let n = 0;
    return () => hash(n++, 91, seed);
  }

  function setSize(w, h) {
    W = w;
    H = h;
    const all = Array.from({ length: W * H }, (_, i) => i);
    HEXES = all.filter((i) => inside(col(i), row(i)));
    NEIGHBORS = all.map((i) => ((col(i) & 1) ? STEP_ODD : STEP_EVEN).map(([dc, dr]) => {
      const c = col(i) + dc;
      const r = row(i) + dr;
      return inside(c, r) ? id(c, r) : -1;
    }));
  }

  function drawnMap(config) {
    const cells = new Array(W * H).fill(".");
    const middle = (W - 1) / 2;
    for (const h of HEXES) {
      if (col(h) < middle) {
        cells[h] = config.half[row(h)][col(h)];
        cells[mirror(h)] = cells[h];
      } else if (col(h) === middle && row(h) < config.middle.length) {
        cells[h] = config.middle[row(h)];
        cells[mirror(h)] = cells[h];
      }
    }
    return cells;
  }

  /** Tohumdan, 180 derece simetrik ve kaleleri birbirine yolla bağlı bir harita üretir. */
  function generatedMap(config) {
    const { seed, water, forest, rock, theme } = config;
    const rand = sequence(seed + 5000);
    const cells = new Array(W * H).fill(".");
    const field = (h, scale, layer) => {
      const at = (i) => valueNoise(col(i) * 1.5 / scale, (row(i) + 0.5 * (col(i) & 1)) * 1.732 / scale, seed * 13 + layer);
      return Math.min(1, Math.max(0, ((at(h) + at(mirror(h))) / 2 - 0.5) * 1.75 + 0.5));
    };
    for (const h of HEXES) {
      const river = Math.abs(field(h, 8, 1) - 0.5);
      const lake = field(h, 4.6, 2);
      const stone = field(h, 3.6, 3);
      const wood = field(h, 3.2, 4);
      const width = 0.02 + water * 0.07;
      const cave = theme === "magara";
      let t = theme === "col" && field(h, 5, 5) > 0.42 ? "a" : cave ? "u" : theme === "lav" && field(h, 5, 5) > 0.6 ? "a" : "g";
      if (wood > 1 - forest * 0.86) t = cave ? "y" : "f";
      if (stone > 1 - rock * 0.8) t = "h";
      if (stone > 1 - rock * 0.52) t = "m";
      if (river < width || lake < water * 0.42) t = river < width * 0.3 || lake < water * 0.26 ? "d" : "w";
      else if ((river < width * 1.6 || lake < water * 0.5) && t !== "m") t = wood > 0.56 && !["col", "lav", "magara"].includes(theme) ? "s" : wood > 0.38 && !cave ? "a" : t;
      if (theme === "lav" && (t === "w" || t === "d")) t = "l";
      cells[h] = t;
    }

    const put = (h, t) => {
      cells[h] = t;
      cells[mirror(h)] = t;
    };
    const keep = id(3 + (rand() > 0.5 ? 1 : 0), Math.floor(H / 2) - 1 + Math.floor(rand() * 3) - 1);
    const ring = near(keep);
    const outer = new Set(ring.flatMap(near).filter((h) => h !== keep && !ring.includes(h)));
    outer.forEach((h) => { if ("wdmsl".includes(cells[h])) put(h, theme === "magara" ? "u" : "g"); });
    ring.forEach((h) => put(h, "c"));
    // Büyük haritada kale de büyür.
    if (W >= 31) [...outer].filter((h, i) => i % 3 === 0 && col(h) > 1).forEach((h) => put(h, "c"));
    put(keep, "k");

    // Kaleden merkeze en kolay yol; aynası öteki kaleye gider.
    const middle = (W - 1) / 2;
    const centre = id(middle, Math.floor((H - 1 - (middle & 1)) / 2));
    const price = { g: 1, a: 1.1, f: 2.4, h: 2.2, s: 2.6, w: 2.8, d: 4.5, m: 6, c: 1, k: 1, u: 1, y: 2, l: 5 };
    const best = new Map([[keep, 0]]);
    const from = new Map();
    const queue = [keep];
    while (queue.length) {
      queue.sort((x, y) => best.get(x) - best.get(y));
      const at = queue.shift();
      if (at === centre) break;
      for (const next of near(at)) {
        const total = best.get(at) + price[cells[next]] + hash(next, 3, seed) * 0.8;
        if (total < (best.get(next) ?? Infinity)) {
          best.set(next, total);
          from.set(next, at);
          if (!queue.includes(next)) queue.push(next);
        }
      }
    }
    for (let at = centre; at !== undefined && at !== keep; at = from.get(at)) {
      if (!"ckv".includes(cells[at])) put(at, "wdl".includes(cells[at]) ? "b" : "r");
    }

    // Piyadenin kaleden ulaşabildiği yerler: köy ve sandıklar yalnız buralara konur.
    const walkable = new Set([keep]);
    const flood = [keep];
    while (flood.length) {
      for (const next of near(flood.shift())) {
        if (!walkable.has(next) && !"dl".includes(cells[next])) {
          walkable.add(next);
          flood.push(next);
        }
      }
    }
    const spots = HEXES.filter((h) => col(h) < middle && walkable.has(h) && !"ckwdbrl".includes(cells[h]) && distance(h, keep) > 1)
      .map((h) => [rand(), h]).sort((x, y) => x[0] - y[0]).map(([, h]) => h);
    const villages = [];
    const wanted = Math.round(HEXES.length / 44);
    for (const gap of [4, 3]) {
      for (const h of spots) {
        if (villages.length >= wanted) break;
        if (villages.every((v) => distance(v, h) >= gap && distance(mirror(v), h) >= gap)) {
          villages.push(h);
          put(h, "v");
        }
      }
    }
    const chests = [];
    for (const h of spots) {
      if (chests.length >= 2) break;
      if (cells[h] !== "v" && cells[h] !== "m" && distance(h, keep) >= 6 && chests.every((c) => distance(c, h) >= 5)) chests.push(h);
    }
    return { cells, chests };
  }

  /** Kalabalık savaşın haritası: her orduya eşit alan, eşit köy ve ötekilere giden yol. */
  function crowdMap({ players, seed, theme = "yaz", room = "normal", water = 0.26, forest = 0.36, rock = 0.34 }) {
    const area = Math.max(380, players * ({ dar: 95, normal: 140, genis: 190 }[room] || 140));
    const w = 2 * Math.round(Math.sqrt(area * 1.45) / 2) + 1;
    setSize(w, Math.max(13, Math.round(area / w)));
    const rand = sequence(seed + 7000);
    const field = (h, scale, layer) => Math.min(1, Math.max(0, (valueNoise(col(h) * 1.5 / scale, (row(h) + 0.5 * (col(h) & 1)) * 1.732 / scale, seed * 13 + layer) - 0.5) * 1.35 + 0.5));
    const cave = theme === "magara";
    const plain = cave ? "u" : "g";
    const cells = new Array(W * H).fill(".");
    for (const h of HEXES) {
      const river = Math.abs(field(h, 8, 1) - 0.5);
      const lake = field(h, 4.6, 2);
      const stone = field(h, 3.6, 3);
      const wood = field(h, 3.2, 4);
      const width = 0.015 + water * 0.05;
      let t = ["col", "lav"].includes(theme) && field(h, 5, 5) > (theme === "col" ? 0.42 : 0.6) ? "a" : plain;
      if (wood > 1 - forest * 0.86) t = cave ? "y" : "f";
      if (stone > 1 - rock * 0.8) t = "h";
      if (stone > 1 - rock * 0.52) t = "m";
      if (river < width || lake < water * 0.42) t = river < width * 0.3 || lake < water * 0.24 ? "d" : "w";
      else if ((river < width * 1.6 || lake < water * 0.5) && t !== "m" && !cave) t = wood > 0.56 && !["col", "lav"].includes(theme) ? "s" : wood > 0.38 ? "a" : t;
      if (theme === "lav" && (t === "w" || t === "d")) t = "l";
      cells[h] = t;
    }

    // Kaleler: en uzak noktalardan başlar, sonra herkesin payı eşitlenene kadar kayar.
    const fits = (h) => col(h) >= 3 && col(h) < W - 3 && row(h) >= 3 && row(h) < H - 3 - (col(h) & 1);
    const places = HEXES.filter(fits);
    let keeps = [places[Math.floor(rand() * places.length)]];
    const gapTo = (h, list) => list.reduce((best, k) => Math.min(best, distance(h, k)), 999);
    while (keeps.length < players) keeps.push(places.reduce((a, b) => (gapTo(b, keeps) > gapTo(a, keeps) ? b : a)));
    const owner = (h) => keeps.reduce((best, k, i) => (distance(h, k) < distance(h, keeps[best]) ? i : best), 0);
    for (let turn = 0; turn < 8; turn++) {
      const sums = keeps.map(() => [0, 0, 0]);
      for (const h of HEXES) {
        const s = sums[owner(h)];
        s[0] += col(h);
        s[1] += row(h);
        s[2] += 1;
      }
      const taken = [];
      keeps = sums.map(([c, r, n], i) => {
        const wanted = n ? id(Math.round(c / n), Math.round(r / n)) : keeps[i];
        const open = places.filter((h) => gapTo(h, taken) >= 5);
        const spot = (open.length ? open : places).reduce((a, b) => (distance(b, wanted) < distance(a, wanted) ? b : a));
        taken.push(spot);
        return spot;
      });
    }
    // Komşu kaleler art arda gelsin ki takımlar yan yana düşsün.
    const turnOf = (h) => Math.atan2(row(h) - H / 2, col(h) - W / 2);
    keeps.sort((a, b) => turnOf(a) - turnOf(b));

    for (const keep of keeps) {
      const ring = near(keep);
      const outer = [...new Set(ring.flatMap(near))].filter((h) => h !== keep && !ring.includes(h));
      outer.forEach((h) => { if ("wdmsl".includes(cells[h])) cells[h] = plain; });
      ring.forEach((h) => { cells[h] = "c"; });
      outer.filter((_, i) => i % 5 === 2).forEach((h) => { cells[h] = "c"; });
    }
    keeps.forEach((h) => { cells[h] = "k"; });

    // Yollar: her kale en yakın iki kaleye bağlanır; ada kalmasın diye bağlı olmayan öbekler de birleştirilir.
    const price = { g: 1, a: 1.1, f: 2.4, h: 2.2, s: 2.6, w: 2.8, d: 4.5, m: 6, c: 1, k: 1, u: 1, y: 2, l: 5, r: 0.5, b: 0.5 };
    const group = keeps.map((_, i) => i);
    const road = (from, to) => {
      const best = new Map([[from, 0]]);
      const prev = new Map();
      const heap = [[0, from]];
      while (heap.length) {
        const [cost, at] = heap.shift();
        if (at === to) break;
        if (cost > best.get(at)) continue;
        for (const next of near(at)) {
          const total = cost + price[cells[next]] + hash(next, 3, seed) * 0.8;
          if (total >= (best.get(next) ?? Infinity)) continue;
          best.set(next, total);
          prev.set(next, at);
          let low = 0;
          let high = heap.length;
          while (low < high) {
            const mid = (low + high) >> 1;
            if (heap[mid][0] < total) low = mid + 1;
            else high = mid;
          }
          heap.splice(low, 0, [total, next]);
        }
      }
      for (let at = prev.get(to); at !== undefined && at !== from; at = prev.get(at)) if (!"ckb".includes(cells[at])) cells[at] = "wdl".includes(cells[at]) ? "b" : "r";
      const [a, b] = [group[keeps.indexOf(from)], group[keeps.indexOf(to)]];
      group.forEach((g, i) => { if (g === b) group[i] = a; });
    };
    const links = keeps.flatMap((a, i) => keeps.map((b, j) => [distance(a, b), i, j]).filter(([, x, y]) => x < y)).sort((x, y) => x[0] - y[0] || x[1] - y[1]);
    const degree = keeps.map(() => 0);
    for (const [, i, j] of links) {
      if (group[i] === group[j] && (degree[i] >= 2 || degree[j] >= 2)) continue;
      degree[i] += 1;
      degree[j] += 1;
      road(keeps[i], keeps[j]);
    }

    const walkable = new Set([keeps[0]]);
    const flood = [keeps[0]];
    while (flood.length) {
      for (const next of near(flood.pop())) {
        if (walkable.has(next) || "dl".includes(cells[next])) continue;
        walkable.add(next);
        flood.push(next);
      }
    }
    const spots = HEXES.filter((h) => walkable.has(h) && !"ckwdbrl".includes(cells[h]) && gapTo(h, keeps) > 1)
      .map((h) => [rand(), h, owner(h)]).sort((x, y) => x[0] - y[0]);
    const share = Math.max(4, Math.round(HEXES.length / players / 24));
    const villages = [];
    for (const gap of [4, 3, 2]) {
      const count = keeps.map((_, i) => villages.filter(([, side]) => side === i).length);
      for (const [, h, side] of spots) {
        if (count[side] >= share || cells[h] === "v" || villages.some(([v]) => distance(v, h) < gap)) continue;
        villages.push([h, side]);
        cells[h] = "v";
        count[side] += 1;
      }
    }
    const chests = [];
    for (let side = 0; side < players; side++) {
      const spot = spots.find(([, h, near_]) => near_ === side && !"vm".includes(cells[h]) && gapTo(h, keeps) >= 4 && chests.every((c) => distance(c, h) >= 4));
      if (spot) chests.push(spot[1]);
    }
    mapKey = "";
    return { id: "kalabalik", name: `${players} Sancak Ovası`, theme, w: W, h: H, cells: cells.join(""), chests, keeps };
  }

  function loadMap(config) {
    const key = JSON.stringify(config);
    if (key === mapKey) return false;
    mapKey = key;
    const preset = MAPS[config.id];
    const full = { ...preset, ...config };
    setSize(full.w, full.h);
    let chests;
    if (full.cells) {
      MAP = [...full.cells];
      chests = full.chests || [];
      KEEPS = [];
    } else if (full.half) {
      MAP = drawnMap(full);
      chests = full.chests.map(([c, r]) => id(c, r));
    } else {
      const made = generatedMap(full);
      MAP = made.cells;
      chests = made.chests;
    }
    KEEPS = full.keeps || HEXES.filter((h) => MAP[h] === "k").sort((a, b) => col(a) - col(b));
    window.Engine.theme = full.theme;
    window.Engine.chestSpots = full.cells ? chests : [...new Set(chests.flatMap((h) => [h, mirror(h)]))];
    return true;
  }

  const near = (h) => NEIGHBORS[h].filter((n) => n >= 0);

  function distance(a, b) {
    const qa = col(a);
    const qb = col(b);
    const ra = row(a) - (qa - (qa & 1)) / 2;
    const rb = row(b) - (qb - (qb & 1)) / 2;
    return (Math.abs(qa - qb) + Math.abs(ra - rb) + Math.abs(qa + ra - qb - rb)) / 2;
  }

  // ---------------------------------------------------------------- durum

  function random(state) {
    state.seed = (state.seed + 0x6d2b79f5) | 0;
    let t = state.seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const pick = (state, list) => list[Math.floor(random(state) * list.length)];

  function refreshStats(unit) {
    const type = TYPES[unit.type];
    const relic = RELICS[unit.relic] || {};
    let hp = type.hp + (unit.amla || 0) * 3 + (relic.hp || 0);
    unit.mp = type.mp + (relic.mp || 0);
    unit.xpMax = Math.round(type.xp * Math.pow(1.2, unit.amla || 0) * (1 - (relic.wise || 0) / 100));
    unit.attacks = type.attacks.map((attack) => ({ ...attack, dmg: Math.max(1, attack.dmg + (relic[attack.range] || 0)) }));
    unit.level = type.level;
    for (const trait of unit.traits) {
      if (trait === "strong") {
        hp += 1;
        unit.attacks.filter((a) => a.range === "melee").forEach((a) => { a.dmg += 1; });
      } else if (trait === "dextrous") {
        unit.attacks.filter((a) => a.range === "ranged").forEach((a) => { a.dmg += 1; });
      } else if (trait === "quick") {
        unit.mp += 1;
        hp -= Math.round(type.hp * 0.05);
      } else if (trait === "resilient") {
        hp += 4 + type.level;
      } else if (trait === "healthy") {
        hp += 1 + type.level;
      } else if (trait === "intelligent") {
        unit.xpMax = Math.round(unit.xpMax * 0.8);
      }
    }
    unit.maxHp = hp;
  }

  function createUnit(state, typeId, side, hex, leader = false) {
    const race = RACES[TYPES[typeId].race];
    const traits = [...(race.fixed || [])];
    if (!leader) {
      const target = traits.length + race.count;
      while (traits.length < target) {
        const trait = pick(state, race.pool);
        if (!traits.includes(trait)) traits.push(trait);
      }
    }
    const unit = {
      id: state.nextId++, type: typeId, side, hex, leader, traits, relic: null, name: "",
      xp: 0, amla: 0, poisoned: false, slowed: false, fury: false, ward: false, resting: false, moves: 0, attacksLeft: 0,
    };
    const faction = FACTIONS[state.sides[side].faction];
    unit.name = leader ? faction.leaderName : pick(state, faction.names);
    refreshStats(unit);
    unit.hp = unit.maxHp;
    state.units.push(unit);
    return unit;
  }

  // İkinci oynayanın telafisi: denemelerde ilk oynayan bunsuz oyunların %60'ını kazanıyordu.
  const SECOND_SIDE_GOLD = 12;

  // Kalabalık savaşta her ordunun kendi rengi olur; ordusunun rengi boştaysa onu alır.
  const PALETTE = ["#d0312d", "#2f6fe0", "#2fa35a", "#e08a22", "#8a5cd0", "#14b3bf", "#c23b8f", "#e6dcc0", "#e3c22b", "#7a4a26", "#9fd13a", "#6b7a8f", "#ff8f8f", "#1f3f8f", "#0f5f3a", "#f2a0d8"];
  function sideColors(factions) {
    const used = new Set();
    return factions.map((faction, i) => {
      let tone = FACTIONS[faction].color;
      if (used.has(tone)) tone = PALETTE.find((c) => !used.has(c));
      if (!tone) {
        const part = (n) => Math.round(255 * (0.58 + 0.3 * Math.cos(i * 2.4 + n * 2.094))).toString(16).padStart(2, "0");
        tone = `#${part(0)}${part(1)}${part(2)}`;
      }
      used.add(tone);
      return tone;
    });
  }
  const teamOf = (state, side) => state.sides[side].team ?? side;
  const hostile = (state, a, b) => a !== b && teamOf(state, a) !== teamOf(state, b);
  const homeKeep = (state, side) => KEEPS[state.sides[side].keep ?? side];
  const aliveSides = (state) => state.sides.map((_, i) => i).filter((i) => !state.sides[i].out);

  function newGame(options) {
    loadMap(options.map);
    const crowd = options.sides.length > 2;
    const colors = crowd ? sideColors(options.sides.map((side) => side.faction)) : [];
    const state = {
      version: 2, map: options.map, turn: options.firstTurn || 1, firstTurn: options.firstTurn || 1, side: 0,
      seed: options.seed || (Date.now() & 0x7fffffff), nextId: 1, units: [], villages: {}, chests: {},
      winner: null, winReason: "", difficulty: options.difficulty || "normal", aiDone: [],
      fog: Boolean(options.fog), powers: options.powers !== false, weatherOn: options.weather !== false, weather: "clear",
      goal: options.goal || { type: "leader" }, campaign: options.campaign ?? null, veterans: options.veterans || [],
      stats: options.sides.map(() => ({ kills: 0, losses: 0, damage: 0 })),
      sides: options.sides.map((side, i) => ({
        faction: side.faction, controller: side.controller, gold: (side.gold ?? 100) + (crowd ? Math.round(SECOND_SIDE_GOLD * i / (options.sides.length - 1)) : i === 1 ? SECOND_SIDE_GOLD : 0), powerReady: (options.firstTurn || 1) + 1,
        ...(side.name ? { name: side.name } : {}), ...(side.owner ? { owner: side.owner } : {}), ...(side.bot ? { bot: true } : {}), ...(side.team !== undefined ? { team: side.team } : {}), ...(side.keep !== undefined ? { keep: side.keep } : {}),
        extra: side.income || 0,
        color: side.color ? side.color : crowd ? colors[i] : i === 1 && side.faction === options.sides[0].faction ? "#d14fb0" : FACTIONS[side.faction].color,
      })),
    };
    for (const h of HEXES) if (MAP[h] === "v") state.villages[h] = -1;
    if (options.relics !== false) {
      const pool = Object.keys(RELICS);
      for (const h of window.Engine.chestSpots) state.chests[h] = random(state) < 0.25 ? "gold" : pick(state, pool);
    }
    state.sides.forEach((side, index) => {
      const leader = createUnit(state, options.sides[index].leader || FACTIONS[side.faction].leader, index, homeKeep(state, index), true);
      if (options.sides[index].leaderName) leader.name = options.sides[index].leaderName;
      if (options.sides[index].rampage) leader.rampage = true;
      if (options.sides[index].at) leader.hex = options.sides[index].at;
      if (index === 0) {
        leader.moves = leader.mp;
        leader.attacksLeft = 1;
        leader.resting = true;
      }
    });
    if (["escort", "escape"].includes(state.goal.type)) state.goal.zone = exitZone(state.goal.corner, state.goal.reach);
    return state;
  }

  /** Kaçış ya da varış bölgesi: karşı yarının köşesine yakın, yürünebilir bir öbek. */
  function exitZone(corner = "top", reach = 1) {
    const wanted = [Math.round((W - 3) * reach), corner === "top" ? 1 : H - 3];
    const open = HEXES.filter((h) => Math.abs(col(h) - wanted[0]) <= 2 && !"dlmckw".includes(MAP[h]));
    const best = open.sort((a, b) => Math.hypot(col(a) - wanted[0], row(a) - wanted[1]) - Math.hypot(col(b) - wanted[0], row(b) - wanted[1]))[0];
    return [best, ...near(best).filter((h) => !"dl".includes(MAP[h]))];
  }

  /** Görev bitti mi? Bittiyse durumu işaretler ve "win" olayını döndürür. */
  function checkGoal(state) {
    if (state.winner !== null) return [];
    const { type, zone, need } = state.goal;
    const end = (side, reason) => {
      state.winner = side;
      state.winReason = reason;
      return [{ type: "win", side }];
    };
    if (type === "escort") {
      const wagon = state.units.find((u) => u.type === "caravan" && u.side === 0);
      if (!wagon) return end(1, "caravan");
      if (zone.includes(wagon.hex)) return end(0, "escort");
    } else if (type === "escape") {
      const events = [];
      for (const unit of state.units.filter((u) => u.side === 0 && zone.includes(u.hex))) {
        state.escaped = [...(state.escaped || []), unit];
        state.units = state.units.filter((u) => u !== unit);
        events.push({ type: "escape", id: unit.id, name: unit.name });
        if (unit.leader) return events.concat(end(0, "escape"));
      }
      return events;
    } else if (type === "siege") {
      const holder = unitAt(state, KEEPS[1]);
      if (holder && holder.side === 0) return end(0, "siege");
    }
    return [];
  }

  const unitById = (state, unitId) => state.units.find((u) => u.id === unitId);
  const unitAt = (state, hex) => state.units.find((u) => u.hex === hex);
  const leaderOf = (state, side) => state.units.find((u) => u.leader && u.side === side);
  const CAVE_LIGHT = { id: "magara", name: "Yer Altı", bonus: -25 };
  const todAt = (turn) => (THEMES[window.Engine.theme]?.dark ? CAVE_LIGHT : TOD[(turn - 1) % TOD.length]);

  function terrainStat(unit, hex) {
    return MOVETYPE[TYPES[unit.type].move].move[TERRAIN[MAP[hex]].as];
  }
  const moveCost = (unit, hex) => {
    const cost = terrainStat(unit, hex)[0];
    return unit.slowed && cost < 99 ? cost * 2 : cost;
  };
  const defense = (unit, hex) => terrainStat(unit, hex)[1];
  const hasAbility = (unit, ability) => TYPES[unit.type].abilities.includes(ability);
  const hasTrait = (unit, trait) => unit.traits.includes(trait);

  function resistance(unit, damageType) {
    const type = TYPES[unit.type];
    if (type.resist && type.resist[damageType] !== undefined) return type.resist[damageType];
    return MOVETYPE[type.move].resist[damageType];
  }

  // ---------------------------------------------------------------- görünürlük

  /** Pusudaki birim: uygun arazide ve yanında düşman yok. */
  function isHidden(state, unit) {
    const terrain = TERRAIN[MAP[unit.hex]].as;
    const covered = (["forest", "fungus"].includes(terrain) && hasAbility(unit, "ambush")) || (terrain === "deep" && hasAbility(unit, "submerge"));
    return covered && !near(unit.hex).some((h) => {
      const other = unitAt(state, h);
      return other && hostile(state, other.side, unit.side);
    });
  }

  /** Tarafın gördüğü hex'ler: her birimin bir turda gidebileceği yer ve bir ötesi. */
  function vision(state, side) {
    const seen = new Set();
    for (const unit of state.units) {
      if (hostile(state, unit.side, side)) continue;
      const left = new Map([[unit.hex, unit.mp + 1]]);
      const queue = [unit.hex];
      while (queue.length) {
        const at = queue.shift();
        for (const next of near(at)) {
          const rest = left.get(at) - Math.min(terrainStat(unit, next)[0], 99);
          if (rest >= 0 && rest > (left.get(next) ?? -1)) {
            left.set(next, rest);
            queue.push(next);
          }
        }
      }
      for (const h of left.keys()) {
        seen.add(h);
        near(h).forEach((n) => seen.add(n));
      }
    }
    return seen;
  }

  function isVisible(state, unit, viewer, seen) {
    if (viewer === null || viewer === undefined || !hostile(state, unit.side, viewer)) return true;
    if (isHidden(state, unit)) return false;
    return !state.fog || !seen || seen.has(unit.hex);
  }

  // ---------------------------------------------------------------- hareket

  function inZoneOfControl(state, occupied, hex, side) {
    return near(hex).some((n) => {
      const enemy = occupied.get(n);
      return enemy && enemy.level > 0 && hostile(state, enemy.side, side);
    });
  }

  /**
   * Birimin varabileceği hex'ler: Map hex -> {left, prev, stop}.
   * viewer verilirse o tarafın görmediği düşmanlar hesaba katılmaz (sürpriz bozulmasın).
   */
  function reach(state, unit, moves = unit.moves, viewer = null) {
    const seen = viewer !== null && state.fog ? vision(state, viewer) : null;
    const occupied = new Map(state.units.filter((u) => isVisible(state, u, viewer, seen)).map((u) => [u.hex, u]));
    const skirmisher = hasAbility(unit, "skirmisher");
    const result = new Map([[unit.hex, { left: moves, prev: -1, stop: true }]]);
    const buckets = [];
    const push = (hex, left) => (buckets[left] = buckets[left] || []).push(hex);
    push(unit.hex, moves);
    for (let left = moves; left > 0; left--) {
      for (const hex of buckets[left] || []) {
        if (result.get(hex).left !== left) continue;
        for (const next of near(hex)) {
          const cost = moveCost(unit, next);
          if (cost > left) continue;
          const other = occupied.get(next);
          if (other && hostile(state, other.side, unit.side)) continue;
          const remaining = !skirmisher && inZoneOfControl(state, occupied, next, unit.side) ? 0 : left - cost;
          const known = result.get(next);
          if (known && known.left >= remaining) continue;
          result.set(next, { left: remaining, prev: hex, stop: !other || other === unit });
          push(next, remaining);
        }
      }
    }
    return result;
  }

  function pathTo(reached, hex) {
    const path = [];
    for (let at = hex; at !== -1; at = reached.get(at).prev) path.unshift(at);
    return path;
  }

  function moveUnit(state, unit, hex, viewer = null) {
    if (hex === unit.hex) return [];
    const reached = reach(state, unit, unit.moves, viewer);
    const target = reached.get(hex);
    if (!target || !target.stop) throw new Error("Oraya gidilemez");
    let path = pathTo(reached, hex);
    let left = target.left;
    let ambushed = false;
    if (viewer !== null) {
      // Görünmeyen düşmana çarparsa yolculuk orada biter.
      const occupied = new Map(state.units.map((u) => [u.hex, u]));
      const skirmisher = hasAbility(unit, "skirmisher");
      for (let i = 1; i < path.length; i++) {
        const blocker = occupied.get(path[i]);
        const blocked = blocker && hostile(state, blocker.side, unit.side);
        const caught = !blocked && !skirmisher && i < path.length - 1 && !blocker && inZoneOfControl(state, occupied, path[i], unit.side);
        if (blocked || caught) {
          let last = blocked ? i - 1 : i;
          while (last > 0 && occupied.has(path[last])) last -= 1;
          path = path.slice(0, last + 1);
          left = 0;
          ambushed = true;
          break;
        }
      }
    }
    const end = path[path.length - 1];
    unit.hex = end;
    unit.moves = left;
    unit.resting = false;
    const event = { type: "move", id: unit.id, side: unit.side, path, captured: false, ambushed };
    const events = [event];
    if (MAP[end] === "v" && state.villages[end] !== unit.side && (state.villages[end] < 0 || hostile(state, state.villages[end], unit.side))) {
      event.previous = state.villages[end];
      state.villages[end] = unit.side;
      unit.moves = 0;
      event.captured = true;
    }
    if (state.chests[end]) {
      const found = state.chests[end];
      delete state.chests[end];
      unit.moves = 0;
      if (found === "gold" || unit.relic) {
        state.sides[unit.side].gold += 30;
        events.push({ type: "chest", id: unit.id, hex: end, relic: "gold" });
      } else {
        const missing = unit.maxHp - unit.hp;
        unit.relic = found;
        refreshStats(unit);
        unit.hp = Math.max(1, unit.maxHp - missing);
        events.push({ type: "chest", id: unit.id, hex: end, relic: found });
      }
    }
    return events;
  }

  // ---------------------------------------------------------------- savaş

  function roundDamage(base, multiplier) {
    const raw = base * multiplier;
    const rounded = multiplier >= 1 ? Math.ceil(raw - 0.5 - 1e-9) : Math.floor(raw + 0.5 + 1e-9);
    return Math.max(1, rounded);
  }

  function todModifier(state, unit, hex = unit.hex) {
    let bonus = todAt(state.turn).bonus;
    const lit = [hex, ...near(hex)].some((h) => {
      const other = h === hex ? unit : unitAt(state, h);
      return other && hasAbility(other, "illuminates");
    });
    if (lit) bonus = Math.min(25, bonus + 25);
    const align = TYPES[unit.type].align;
    const value = align === "lawful" ? bonus : align === "chaotic" ? -bonus : 0;
    return hasTrait(unit, "fearless") ? Math.max(0, value) : value;
  }

  function leadershipBonus(state, unit, hex) {
    let best = 0;
    for (const other of state.units) {
      if (other.side !== unit.side || other.id === unit.id || !hasAbility(other, "leadership")) continue;
      if (distance(other.hex, hex) === 1) best = Math.max(best, 25 * (other.level - unit.level));
    }
    return best;
  }

  const sign = (value) => `${value > 0 ? "+" : "−"}%${Math.abs(value)}`;

  /** Bir tarafın tek darbesinin hasarı, isabeti ve bunları oluşturan etkenler. */
  function strikeInfo(state, me, myHex, weapon, foe, foeHex, foeWeapon, attacking) {
    if (!weapon) return { dmg: 0, slowDmg: 0, chance: 0, num: 0, notes: [] };
    const notes = [];
    const tod = todModifier(state, me, myHex);
    const lead = leadershipBonus(state, me, myHex);
    const fury = me.fury ? 25 : 0;
    const sky = WEATHER[state.weather][weapon.type] || 0;
    let resist = resistance(foe, weapon.type);
    if (attacking && resist > 0 && hasAbility(foe, "steadfast")) resist = Math.max(resist, Math.min(50, resist * 2));
    const ward = (foe.ward ? 25 : 0) + (foe.relic ? RELICS[foe.relic].ward || 0 : 0);
    if (tod) notes.push(`saat ${sign(tod)}`);
    if (lead) notes.push(`önderlik ${sign(lead)}`);
    if (fury) notes.push(`sancak ${sign(fury)}`);
    if (sky) notes.push(`${WEATHER[state.weather].name.toLocaleLowerCase("tr")} ${sign(sky)}`);
    if (resist) notes.push(`${DAMAGE[weapon.type]} ${resist > 0 ? "direnci" : "zaafı"} ${sign(-resist)}`);
    if (ward) notes.push(`koruma ${sign(-ward)}`);
    let multiplier = Math.max(0.1, 1 + (tod + lead + fury + sky) / 100) * (1 - resist / 100) * (1 - ward / 100);
    if (weapon.specials.includes("charge") && attacking || (!attacking && foeWeapon && foeWeapon.specials.includes("charge"))) {
      multiplier *= 2;
      notes.push("hücum ×2");
    }
    if (attacking && weapon.specials.includes("backstab")) {
      const behind = NEIGHBORS[foeHex][(NEIGHBORS[foeHex].indexOf(myHex) + 3) % 6];
      const helper = behind >= 0 && state.units.find((u) => u.hex === behind && u.id !== me.id);
      if (helper && hostile(state, helper.side, foe.side)) {
        multiplier *= 2;
        notes.push("arkadan ×2");
      }
    }
    let chance = 100 - defense(foe, foeHex);
    if (weapon.range === "ranged" && WEATHER[state.weather].aim) {
      chance = Math.max(10, chance + WEATHER[state.weather].aim);
      if (!weapon.specials.includes("magical")) notes.push(`görüş −${-WEATHER[state.weather].aim}`);
    }
    if (weapon.specials.includes("magical")) chance = 70;
    else if (attacking && weapon.specials.includes("marksman")) chance = Math.max(60, chance);
    const slowDmg = roundDamage(weapon.dmg, multiplier / 2);
    if (me.slowed) notes.push("yavaşlamış ÷2");
    return { dmg: me.slowed ? slowDmg : roundDamage(weapon.dmg, multiplier), slowDmg, chance, num: weapon.num, notes };
  }

  function strikeOrder(a, d, aWeapon, dWeapon) {
    const defenderFirst = dWeapon && dWeapon.specials.includes("firststrike") && !aWeapon.specials.includes("firststrike");
    const round = [];
    for (let i = 0; i < Math.max(a.num, d.num); i++) {
      const pair = [];
      if (i < a.num) pair.push("a");
      if (i < d.num) pair.push("d");
      if (defenderFirst) pair.reverse();
      round.push(...pair);
    }
    const berserk = [aWeapon, dWeapon].some((w) => w && w.specials.includes("berserk"));
    return berserk ? Array.from({ length: 30 }, () => round).flat() : round;
  }

  const canDrain = (weapon, foe) => Boolean(weapon) && weapon.specials.includes("drain") && !hasTrait(foe, "undead");
  const canSlow = (weapon) => Boolean(weapon) && weapon.specials.includes("slow");

  /** Olasılıkları tam hesaplar: olası can sonuçları, ölme ihtimalleri, beklenen can. */
  function simulate(state, attacker, hex, aWeapon, defender, dWeapon) {
    const a = strikeInfo(state, attacker, hex, aWeapon, defender, defender.hex, dWeapon, true);
    const d = strikeInfo(state, defender, defender.hex, dWeapon, attacker, hex, aWeapon, false);
    const drains = { a: canDrain(aWeapon, defender), d: canDrain(dWeapon, attacker) };
    const slows = { a: canSlow(aWeapon), d: canSlow(dWeapon) };
    const encode = (hpA, hpD, slowA, slowD) => ((hpA * 512 + hpD) * 2 + slowA) * 2 + slowD;
    let outcomes = new Map([[encode(attacker.hp, defender.hp, 0, 0), 1]]);
    for (const striker of strikeOrder(a, d, aWeapon, dWeapon)) {
      const next = new Map();
      const add = (key, p) => next.set(key, (next.get(key) || 0) + p);
      const info = striker === "a" ? a : d;
      const hit = info.chance / 100;
      let active = false;
      for (const [key, p] of outcomes) {
        const slowD = key & 1;
        const slowA = (key >> 1) & 1;
        const hpD = (key >> 2) % 512;
        const hpA = Math.floor((key >> 2) / 512);
        if (hpA === 0 || hpD === 0 || p < 1e-7) {
          add(key, p);
          continue;
        }
        active = true;
        const mySlow = striker === "a" ? slowA : slowD;
        const power = mySlow ? info.slowDmg : info.dmg;
        let [mine, theirs] = striker === "a" ? [hpA, hpD] : [hpD, hpA];
        const dealt = Math.min(theirs, power);
        theirs -= dealt;
        if (drains[striker]) mine = Math.min((striker === "a" ? attacker : defender).maxHp, mine + Math.floor(dealt / 2));
        const nextSlowA = slowA | (striker === "d" && slows.d ? 1 : 0);
        const nextSlowD = slowD | (striker === "a" && slows.a ? 1 : 0);
        add(striker === "a" ? encode(mine, theirs, nextSlowA, nextSlowD) : encode(theirs, mine, nextSlowA, nextSlowD), p * hit);
        add(key, p * (1 - hit));
      }
      outcomes = next;
      if (!active) break;
    }
    const result = { a, d, aDie: 0, dDie: 0, aHp: 0, dHp: 0, aDist: new Map(), dDist: new Map() };
    for (const [key, p] of outcomes) {
      const hpD = (key >> 2) % 512;
      const hpA = Math.floor((key >> 2) / 512);
      if (hpA === 0) result.aDie += p;
      if (hpD === 0) result.dDie += p;
      result.aHp += hpA * p;
      result.dHp += hpD * p;
      result.aDist.set(hpA, (result.aDist.get(hpA) || 0) + p);
      result.dDist.set(hpD, (result.dDist.get(hpD) || 0) + p);
    }
    return result;
  }

  function defenderWeapon(state, attacker, hex, aWeapon, defender) {
    const choices = defender.attacks.filter((weapon) => weapon.range === aWeapon.range);
    if (choices.length < 2) return choices[0] || null;
    let best = null;
    let bestScore = -Infinity;
    for (const weapon of choices) {
      const sim = simulate(state, attacker, hex, aWeapon, defender, weapon);
      const score = (attacker.hp - sim.aHp) + sim.aDie * 20 - (defender.hp - sim.dHp) * 0.5;
      if (score > bestScore) {
        bestScore = score;
        best = weapon;
      }
    }
    return best;
  }

  function attackOptions(state, attacker, hex, defender) {
    return attacker.attacks.map((weapon, index) => {
      const reply = defenderWeapon(state, attacker, hex, weapon, defender);
      return { index, weapon, reply, sim: simulate(state, attacker, hex, weapon, defender, reply) };
    });
  }

  function attack(state, attacker, defender, weaponIndex) {
    const aWeapon = attacker.attacks[weaponIndex];
    const dWeapon = defenderWeapon(state, attacker, attacker.hex, aWeapon, defender);
    const a = strikeInfo(state, attacker, attacker.hex, aWeapon, defender, defender.hex, dWeapon, true);
    const d = strikeInfo(state, defender, defender.hex, dWeapon, attacker, attacker.hex, aWeapon, false);
    const event = { type: "attack", attacker: attacker.id, defender: defender.id, side: attacker.side, strikes: [], dead: null };
    const freshSlow = { a: false, d: false };
    attacker.moves = 0;
    attacker.attacksLeft = 0;
    attacker.resting = false;
    defender.resting = false;
    for (const striker of strikeOrder(a, d, aWeapon, dWeapon)) {
      const [me, foe, info, weapon] = striker === "a" ? [attacker, defender, a, aWeapon] : [defender, attacker, d, dWeapon];
      const hit = random(state) * 100 < info.chance;
      const dealt = hit ? Math.min(foe.hp, freshSlow[striker] ? info.slowDmg : info.dmg) : 0;
      const strike = { by: me.id, on: foe.id, hit, dmg: dealt, weapon };
      foe.hp -= dealt;
      state.stats[me.side].damage += dealt;
      if (hit && canDrain(weapon, foe)) {
        const gain = Math.min(me.maxHp - me.hp, Math.floor(dealt / 2));
        me.hp += gain;
        strike.drained = gain;
      }
      if (hit && foe.hp > 0) {
        if (weapon.specials.includes("poison") && !foe.poisoned && !hasTrait(foe, "undead")) {
          foe.poisoned = true;
          strike.poisoned = true;
        }
        if (weapon.specials.includes("slow") && !foe.slowed) {
          foe.slowed = true;
          freshSlow[striker === "a" ? "d" : "a"] = true;
          strike.slowed = true;
        }
      }
      strike.hp = foe.hp;
      strike.myHp = me.hp;
      event.strikes.push(strike);
      if (foe.hp <= 0) {
        event.dead = foe.id;
        event.killer = weapon;
        break;
      }
    }
    const events = [event];
    if (event.dead !== null) {
      const [winner, loser] = event.dead === defender.id ? [attacker, defender] : [defender, attacker];
      state.units = state.units.filter((u) => u.id !== loser.id);
      state.stats[winner.side].kills += 1;
      state.stats[loser.side].losses += 1;
      winner.xp += loser.level === 0 ? 4 : 8 * loser.level;
      event.loser = { side: loser.side, name: loser.name, type: loser.type, hex: loser.hex, leader: loser.leader };
      if (event.killer.specials.includes("plague") && !hasTrait(loser, "undead") && MAP[loser.hex] !== "v" && MOVETYPE.gruefoot.move[TERRAIN[MAP[loser.hex]].as][0] < 99 && !loser.leader) {
        const raised = createUnit(state, "corpse", winner.side, loser.hex);
        raised.name = loser.name;
        events.push({ type: "raise", ids: [raised.id] });
      }
      if (loser.leader && state.sides.length > 2) events.push(...eliminate(state, loser.side, winner.side));
      else if (loser.leader) {
        state.winner = winner.side;
        state.winReason = "leader";
        events.push({ type: "win", side: winner.side });
      }
    } else {
      attacker.xp += defender.level;
      defender.xp += attacker.level;
    }
    for (const unit of [attacker, defender]) {
      if (unit.hp > 0 && unit.xp >= unit.xpMax) events.push({ type: "advance", id: unit.id, options: TYPES[unit.type].adv.slice() });
    }
    return events;
  }

  /** Kalabalık savaşta önderi düşen ordu dağılır, köyleri sahipsiz kalır. Tek takım kalınca savaş biter. */
  function eliminate(state, side, by = null) {
    state.sides[side].out = true;
    state.sides[side].place = aliveSides(state).length + 1;
    state.units = state.units.filter((u) => u.side !== side);
    for (const h of Object.keys(state.villages)) if (state.villages[h] === side) state.villages[h] = -1;
    const events = [{ type: "out", side, by }];
    const left = aliveSides(state);
    if (new Set(left.map((i) => teamOf(state, i))).size === 1) {
      state.winner = left.includes(by) ? by : left[0];
      state.winReason = "last";
      events.push({ type: "win", side: state.winner });
    }
    return events;
  }

  /** Seviye atlat. choice verilmezse rastgele seçilir. */
  function advance(state, unitId, choice) {
    const unit = unitById(state, unitId);
    if (!unit || unit.xp < unit.xpMax) return [];
    const options = TYPES[unit.type].adv;
    const from = unit.type;
    unit.xp -= unit.xpMax;
    if (options.length) unit.type = options.includes(choice) ? choice : pick(state, options);
    else unit.amla += 1;
    for (const trait of RACES[TYPES[unit.type].race].fixed || []) if (!unit.traits.includes(trait)) unit.traits.push(trait);
    refreshStats(unit);
    unit.hp = unit.maxHp;
    unit.poisoned = false;
    unit.slowed = false;
    return [{ type: "levelup", id: unit.id, from, to: unit.type }];
  }

  // ---------------------------------------------------------------- önder güçleri

  function powerInfo(state, side = state.side) {
    const leader = leaderOf(state, side);
    const power = FACTIONS[state.sides[side].faction].power;
    const wait = Math.max(0, state.sides[side].powerReady - state.turn);
    const within = (range, friendly) => state.units.filter((u) => u.id !== leader?.id && (friendly ? u.side === side : hostile(state, u.side, side)) && leader && distance(u.hex, leader.hex) <= range);
    let targets = [];
    if (leader) {
      if (power.id === "banner" || power.id === "warcry" || power.id === "stoneskin") targets = within(3, true).concat(leader);
      else if (power.id === "roots") targets = within(4, false);
      else if (power.id === "inferno") targets = within(3, false);
      else if (power.id === "tide" || power.id === "mirage") targets = within(3, true).concat(leader);
      else if (power.id === "raise") targets = near(leader.hex).filter((h) => !unitAt(state, h) && MOVETYPE.gruefoot.move[TERRAIN[MAP[h]].as][0] < 99).slice(0, 2);
    }
    return { power, wait, targets, ready: state.powers && wait === 0 && targets.length > 0 };
  }

  function usePower(state) {
    const { power, ready, targets } = powerInfo(state);
    if (!ready) throw new Error("Güç şu an kullanılamaz");
    const leader = leaderOf(state, state.side);
    state.sides[state.side].powerReady = state.turn + power.cooldown;
    const event = { type: "power", power: power.id, side: state.side, leader: leader.id, targets: [], raised: [] };
    for (const target of targets) {
      if (power.id === "raise") {
        const unit = createUnit(state, "corpse", state.side, target);
        event.raised.push(unit.id);
        continue;
      }
      event.targets.push(target.id);
      if (power.id === "banner") target.fury = true;
      else if (power.id === "stoneskin") target.ward = true;
      else if (power.id === "mirage") {
        target.ward = true;
        if (target.attacksLeft > 0) target.moves += 1;
      } else if (power.id === "tide") {
        const before = target.hp;
        target.hp = Math.min(target.maxHp, target.hp + 8);
        target.poisoned = false;
        (event.healed = event.healed || {})[target.id] = target.hp - before;
      }
      else if (power.id === "roots") target.slowed = true;
      else if (power.id === "warcry") {
        if (target.attacksLeft > 0) target.moves += 2;
      } else if (power.id === "inferno") {
        const dealt = Math.min(target.hp - 1, roundDamage(8, 1 - resistance(target, "fire") / 100));
        target.hp -= dealt;
        (event.damage = event.damage || {})[target.id] = dealt;
      }
    }
    return [event];
  }

  // ---------------------------------------------------------------- ekonomi ve tur

  function economy(state, side) {
    const villages = Object.values(state.villages).filter((owner) => owner === side).length;
    const upkeep = state.units.filter((u) => u.side === side && !u.leader).reduce((sum, u) => sum + u.level, 0);
    // Bilgisayarın beceremediği orduya küçük destek; oyuncunun geliri değişmez.
    const help = FACTIONS[state.sides[side].faction].aiIncome || 0;
    const bonus = (state.sides[side].controller === "ai" && !state.sides[side].bot ? help + (state.difficulty === "zor" ? 4 : 0) : 0) + (state.sides[side].extra || 0);
    return { villages, upkeep, income: 2 + bonus + villages * 2 - Math.max(0, upkeep - villages) };
  }

  function castleHexes(state, side) {
    const leader = leaderOf(state, side);
    if (!leader || MAP[leader.hex] !== "k") return [];
    const seen = new Set([leader.hex]);
    const queue = [leader.hex];
    while (queue.length) {
      for (const next of near(queue.shift())) {
        if (!seen.has(next) && (MAP[next] === "c" || MAP[next] === "k")) {
          seen.add(next);
          queue.push(next);
        }
      }
    }
    return [...seen].filter((h) => !unitAt(state, h));
  }

  const RECALL_COST = 18;

  function recruit(state, typeId, hex, veteran) {
    const side = state.sides[state.side];
    const cost = veteran === undefined ? TYPES[typeId].cost : RECALL_COST;
    if (side.gold < cost) throw new Error("Altın yetmiyor");
    if (!castleHexes(state, state.side).includes(hex)) throw new Error("Kalede boş yer yok");
    side.gold -= cost;
    if (veteran === undefined) {
      const unit = createUnit(state, typeId, state.side, hex);
      return [{ type: "recruit", id: unit.id }];
    }
    const unit = { ...state.veterans.splice(veteran, 1)[0] };
    Object.assign(unit, { id: state.nextId++, side: state.side, hex, leader: false, moves: 0, attacksLeft: 0, poisoned: false, slowed: false, fury: false, ward: false });
    refreshStats(unit);
    unit.hp = unit.maxHp;
    state.units.push(unit);
    return [{ type: "recruit", id: unit.id, veteran: true }];
  }

  function endTurn(state) {
    for (const unit of state.units.filter((u) => u.side === state.side)) {
      unit.slowed = false;
      unit.fury = false;
    }
    const last = state.side;
    do state.side = (state.side + 1) % state.sides.length; while (state.sides[state.side].out && state.side !== last);
    const newDay = state.side <= last;
    if (newDay) state.turn += 1;
    state.aiDone = [];
    const event = { type: "turn", side: state.side, turn: state.turn, newDay, heals: [], income: 0 };
    const mine = state.units.filter((u) => u.side === state.side);
    if (newDay && state.weatherOn && (state.turn - 1) % 2 === 0) {
      const next = pick(state, THEMES[window.Engine.theme].weathers);
      event.weather = next !== state.weather ? next : undefined;
      state.weather = next;
    }
    for (const unit of mine) unit.ward = false;
    if (state.turn > state.firstTurn) {
      event.income = economy(state, state.side).income;
      state.sides[state.side].gold += event.income;
      for (const unit of mine) {
        const healed = healUnit(state, unit);
        if (healed) event.heals.push({ id: unit.id, amount: healed.amount, cured: healed.cured });
      }
    }
    for (const unit of mine) {
      unit.moves = unit.mp;
      unit.attacksLeft = 1;
      unit.resting = true;
    }
    const events = [event];
    if (state.goal.type === "survive" && newDay && state.turn - state.firstTurn >= state.goal.turns) {
      state.winner = 0;
      state.winReason = "survive";
      events.push({ type: "win", side: 0 });
    }
    return events;
  }

  function healUnit(state, unit) {
    let heal = 0;
    let cure = false;
    let holds = false;
    if (MAP[unit.hex] === "v" || hasAbility(unit, "regenerates")) {
      heal = 8;
      cure = true;
    }
    for (const n of near(unit.hex)) {
      const friend = unitAt(state, n);
      if (!friend || hostile(state, friend.side, unit.side)) continue;
      if (hasAbility(friend, "heals8")) {
        heal = Math.max(heal, 8);
        cure = true;
      } else if (hasAbility(friend, "heals4")) {
        heal = Math.max(heal, 4);
        holds = true;
      }
    }
    const relic = unit.relic ? RELICS[unit.relic].regen || 0 : 0;
    const before = unit.hp;
    let cured = false;
    if (unit.poisoned && cure) {
      unit.poisoned = false;
      cured = true;
    } else if (unit.poisoned) {
      if (!holds) unit.hp = Math.max(1, unit.hp - 8);
    } else {
      unit.hp = Math.min(unit.maxHp, unit.hp + heal + relic);
    }
    if (!unit.poisoned && (unit.resting || hasTrait(unit, "healthy"))) unit.hp = Math.min(unit.maxHp, unit.hp + 2);
    const amount = unit.hp - before;
    return amount || cured ? { amount, cured } : null;
  }

  function apply(state, action) {
    const unit = action.id !== undefined ? unitById(state, action.id) : null;
    const viewer = state.sides[state.side].controller !== "ai" && !state.sides[state.side].bot ? state.side : null;
    switch (action.type) {
      case "move":
        return moveUnit(state, unit, action.hex, viewer).concat(checkGoal(state));
      case "attack": {
        const moved = moveUnit(state, unit, action.hex, viewer);
        if (moved.length && moved[0].ambushed) return moved;
        return moved.concat(attack(state, unit, unitById(state, action.target), action.weapon), checkGoal(state));
      }
      case "recruit":
        return recruit(state, action.unit, action.hex, action.veteran);
      case "power":
        return usePower(state);
      case "end":
        return endTurn(state).concat(checkGoal(state));
      default:
        throw new Error(`Bilinmeyen eylem: ${action.type}`);
    }
  }

  // ---------------------------------------------------------------- yapay zeka

  const unitValue = (unit) => TYPES[unit.type].cost * (1 + 0.5 * unit.xp / unit.xpMax) * (unit.leader ? 2.5 : 1);

  /** Hedef hex'lere arazi bedeliyle uzaklık (birimler yok sayılır). */
  function travelMap(unit, goals) {
    const cost = new Map(goals.map((g) => [g, 0]));
    const buckets = [goals.slice()];
    for (let d = 0; d < buckets.length; d++) {
      for (const hex of buckets[d] || []) {
        if (cost.get(hex) !== d) continue;
        const step = terrainStat(unit, hex)[0];
        if (step >= 99 && d > 0) continue;
        for (const next of near(hex)) {
          if (terrainStat(unit, next)[0] >= 99) continue;
          const total = d + (step >= 99 ? 1 : step);
          if (total < (cost.get(next) ?? Infinity)) {
            cost.set(next, total);
            (buckets[total] = buckets[total] || []).push(next);
          }
        }
      }
    }
    return cost;
  }

  function threatMap(state, side) {
    const threat = new Map();
    for (const enemy of state.units) {
      if (!hostile(state, enemy.side, side)) continue;
      const power = Math.max(...enemy.attacks.map((a) => a.dmg * a.num)) * (1 + todModifier(state, enemy) / 100) * 0.55;
      const touched = new Set();
      for (const [hex, info] of reach(state, enemy, enemy.mp)) {
        if (info.stop) near(hex).forEach((n) => touched.add(n));
      }
      for (const hex of touched) threat.set(hex, (threat.get(hex) || 0) + power);
    }
    return threat;
  }

  function aiPower(state) {
    if (!state.powers) return null;
    const { power, ready, targets } = powerInfo(state);
    if (!ready || leaderOf(state, state.side).rampage) return null;
    const leader = leaderOf(state, state.side);
    const enemies = state.units.filter((u) => hostile(state, u.side, state.side));
    const pressed = enemies.filter((u) => distance(u.hex, leader.hex) <= 6).length;
    const useful = {
      banner: targets.length >= 3 && pressed >= 1, warcry: targets.length >= 4, stoneskin: targets.length >= 2 && pressed >= 2,
      roots: targets.length >= 2, inferno: targets.length >= 2, raise: targets.length === 2, mirage: targets.length >= 3 && pressed >= 1,
      tide: targets.filter((u) => u.poisoned || u.maxHp - u.hp >= 8).length >= 2,
    }[power.id];
    return useful ? { type: "power" } : null;
  }

  /** En yakın düşman önderi; iki orduluda zaten tek olan. */
  function nearestLeader(state, side) {
    const from = leaderOf(state, side)?.hex ?? homeKeep(state, side);
    return state.units.filter((u) => u.leader && hostile(state, u.side, side)).sort((a, b) => distance(a.hex, from) - distance(b.hex, from) || a.side - b.side)[0];
  }

  function aiRecruit(state) {
    const side = state.sides[state.side];
    const spots = castleHexes(state, state.side);
    if (!spots.length) return null;
    const enemy = nearestLeader(state, state.side);
    const mine = state.units.filter((u) => u.side === state.side);
    if (economy(state, state.side).income < 0 && mine.length > 12) return null;
    const wet = HEXES.filter((h) => "wds".includes(MAP[h])).length / HEXES.length;
    const foes = state.units.filter((u) => hostile(state, u.side, state.side));
    const options = Object.entries(FACTIONS[side.faction].recruits)
      .filter(([type]) => TYPES[type].cost <= side.gold)
      .map(([type, weight]) => {
        const same = mine.filter((u) => u.type === type).length;
        // Rakibin zaafına uygun silahı olan birim öne geçer.
        const best = Math.max(...TYPES[type].attacks.map((a) => a.dmg * a.num * foes.reduce((sum, f) => sum + 1 - resistance(f, a.type) / 100, 0) / Math.max(1, foes.length)));
        const water = TYPES[type].move === "swimmer" ? wet * 6 : 1;
        return [type, weight * water * Math.max(0.3, best / 18) / (1 + same * 0.6)];
      });
    if (!options.length) return null;
    let roll = random(state) * options.reduce((sum, [, weight]) => sum + weight, 0);
    const chosen = options.find(([, weight]) => (roll -= weight) <= 0) || options[0];
    spots.sort((a, b) => distance(a, enemy.hex) - distance(b, enemy.hex));
    return { type: "recruit", unit: chosen[0], hex: spots[0] };
  }

  function aiAttacks(state, mine, threat) {
    const aggression = { kolay: 0.2, normal: 0.4, zor: 0.5 }[state.difficulty] ?? 0.4;
    let best = null;
    for (const unit of mine) {
      if (unit.attacksLeft < 1) continue;
      const reached = reach(state, unit);
      for (const enemy of state.units) {
        if (distance(enemy.hex, unit.hex) > unit.moves + 1 || !hostile(state, enemy.side, unit.side)) continue;
        const guard = unit.leader && !unit.rampage;
        const spots = near(enemy.hex).filter((h) => reached.get(h)?.stop && (!guard || "kc".includes(MAP[h])));
        // En iyi iki konum yeter; hepsini denemek turu uzatır.
        spots.sort((x, y) => defense(unit, y) - defense(unit, x) + ((MAP[y] === "v") - (MAP[x] === "v")) * 12);
        for (const hex of spots.slice(0, 2)) {
          for (const { index, weapon, sim } of attackOptions(state, unit, hex, enemy)) {
            const gain = unitValue(enemy) * (sim.dDie + 0.6 * (enemy.hp - sim.dHp) / enemy.maxHp);
            const loss = unitValue(unit) * (sim.aDie + 0.5 * (unit.hp - sim.aHp) / unit.maxHp);
            const danger = Math.max(0, (threat.get(hex) || 0) - sim.aHp) / unit.maxHp;
            let score = gain - loss * (1 - aggression) + (defense(unit, hex) - 40) / 100 * 8;
            score -= danger * unitValue(unit) * (unit.rampage ? 0.02 : unit.leader ? 1.2 : 0.18);
            if (enemy.type === "caravan") score += 14;
            if (MAP[hex] === "v") score += state.villages[hex] === unit.side ? 2 : 6;
            if (weapon.specials.includes("poison") && !enemy.poisoned && !hasTrait(enemy, "undead")) score += 3;
            if (weapon.specials.includes("slow") && !enemy.slowed) score += 3;
            if (state.difficulty === "kolay") score += (random(state) - 0.5) * 8;
            if (guard && sim.aDie > 0.04) continue;
            if (!best || score > best.score) best = { score, action: { type: "attack", id: unit.id, hex, target: enemy.id, weapon: index } };
          }
        }
      }
    }
    return best;
  }

  function aiVillage(state, mine, threat) {
    let best = null;
    for (const unit of mine) {
      if (unit.moves < 1) continue;
      const wounded = (unit.hp < unit.maxHp * 0.55 || unit.poisoned) && !hasAbility(unit, "regenerates");
      for (const [hex, info] of reach(state, unit)) {
        if (!info.stop || hex === unit.hex) continue;
        const chest = Boolean(state.chests[hex]);
        if (MAP[hex] !== "v" && !chest) continue;
        const owner = state.villages[hex];
        if (!chest && owner >= 0 && !hostile(state, owner, unit.side) && (owner !== unit.side || !wounded)) continue;
        if (unit.rampage || (unit.leader && distance(hex, unit.hex) > 3)) continue;
        let score = chest ? 8 : owner === unit.side ? 4 : owner === -1 ? 9 : 12;
        if (wounded) score += 5;
        score -= Math.max(0, (threat.get(hex) || 0) - unit.hp) * (unit.leader ? 0.8 : 0.12);
        score -= unitValue(unit) * 0.03 + (unit.leader ? 2 : 0);
        if (score > 0 && (!best || score > best.score)) best = { score, action: { type: "move", id: unit.id, hex } };
      }
    }
    return best;
  }

  function closest(reached, score) {
    let best = null;
    let bestScore = -Infinity;
    for (const [hex, info] of reached) {
      if (!info.stop) continue;
      const value = score(hex);
      if (value > bestScore) {
        bestScore = value;
        best = hex;
      }
    }
    return best;
  }

  function aiAdvance(state, mine, threat) {
    const side = state.side;
    const prize = state.units.find((u) => u.type === "caravan" && u.side !== side);
    const enemyLeader = prize || nearestLeader(state, side);
    const open = Object.keys(state.villages).map(Number).filter((h) => state.villages[h] < 0 || hostile(state, state.villages[h], side));
    const claimed = new Set();
    for (const unit of mine) {
      if (state.aiDone.includes(unit.id) || unit.moves < 1) continue;
      state.aiDone.push(unit.id);
      const reached = reach(state, unit);
      if (unit.leader && !unit.rampage) {
        if (MAP[unit.hex] === "k") continue;
        const home = travelMap(unit, [homeKeep(state, side)]);
        const hex = closest(reached, (h) => -(home.get(h) ?? 999));
        if (hex !== unit.hex) return { type: "move", id: unit.id, hex };
        continue;
      }
      const wounded = unit.hp < unit.maxHp * 0.4 || unit.poisoned;
      let goals = [enemyLeader.hex];
      if (wounded) {
        const refuge = Object.keys(state.villages).map(Number).filter((h) => state.villages[h] === side && !unitAt(state, h));
        if (refuge.length) goals = refuge;
      } else {
        const travel = travelMap(unit, [unit.hex]);
        const cost = (h) => travel.get(h) ?? 999;
        const free = open.filter((h) => !claimed.has(h) && !unitAt(state, h)).sort((a, b) => cost(a) - cost(b));
        if (free.length && cost(free[0]) <= unit.mp * (unit.mp >= 7 || state.turn - state.firstTurn < 5 ? 2.2 : 1.5)) {
          goals = [free[0]];
          claimed.add(free[0]);
        }
      }
      const travel = travelMap(unit, goals);
      const mood = todModifier(state, unit) / 25;
      const caution = wounded ? 9 : mood > 0 ? 1.5 : mood < 0 ? 5 : 3;
      const hex = closest(reached, (h) => {
        const friends = near(h).filter((n) => {
          const other = unitAt(state, n);
          return other && other.side === side && other.id !== unit.id;
        }).length;
        const danger = (threat.get(h) || 0) / unit.hp - 0.55 - friends * 0.3;
        return -(travel.get(h) ?? 999) + defense(unit, h) / 100 * 3 - Math.max(0, danger) * caution - ("ck".includes(MAP[h]) ? 1.5 : 0);
      });
      if (hex !== unit.hex) return { type: "move", id: unit.id, hex };
    }
    return null;
  }

  /** Sıradaki taraf için tek bir eylem seçer; yapacak iş kalmayınca "end". */
  function aiAction(state) {
    const mine = state.units.filter((u) => u.side === state.side);
    const first = aiRecruit(state) || aiPower(state);
    if (first) return first;
    const threat = threatMap(state, state.side);
    const attackPlan = aiAttacks(state, mine, threat);
    if (attackPlan && attackPlan.score > 7) return attackPlan.action;
    const villagePlan = aiVillage(state, mine, threat);
    if (villagePlan) return villagePlan.action;
    if (attackPlan && attackPlan.score > 0) return attackPlan.action;
    return aiAdvance(state, mine, threat) || { type: "end" };
  }

  window.Engine = {
    ...D, RECALL_COST, theme: "yaz", chestSpots: [],
    get MAP() { return MAP; }, get W() { return W; }, get H() { return H; }, get HEXES() { return HEXES; },
    get NEIGHBORS() { return NEIGHBORS; }, get KEEPS() { return KEEPS; }, get mapKey() { return mapKey; },
    loadMap, crowdMap, sideColors, hostile, teamOf, homeKeep, aliveSides, nearestLeader, col, row, id, inside, near, mirror, distance,
    newGame, unitById, unitAt, leaderOf, todAt, todModifier, moveCost, defense, resistance, hasAbility, hasTrait,
    createUnit, refreshStats, checkGoal, setSize, isHidden, vision, isVisible, reach, pathTo, attackOptions, economy, castleHexes, powerInfo, apply, advance, aiAction,
  };
})();
