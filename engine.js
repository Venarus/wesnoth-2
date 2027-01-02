// Oyun kurallari. Bilgisayarin akli ai.js'tedir. Ekrandan bagimsizdir: durum (state) duz JSON'dur,
// her eylem durumu degistirir ve arayuzun canlandiracagi olaylari dondurur.
(function () {
  "use strict";

  const D = window.Data;
  const { TOD, TERRAIN, MOVETYPE, TYPES, FACTIONS, RACES, RELICS, SPELLS, WEATHER, THEMES, MAPS, DAMAGE } = D;

  // ---------------------------------------------------------------- harita

  let W = 0;
  let H = 0;
  let MAP = [];
  let HEXES = [];
  let NEIGHBORS = [];
  let KEEPS = [];
  /** Haritanın kendi kaleleri; sonrakiler dost ordular için açılan iç kalelerdir. */
  let homes = 0;
  let mapKey = "";
  // Haritanın savaş başındaki hâli; MAP savaş sürerken değişir (yangın, buz, yıkım).
  let BASE = [];
  let baseKey = "";
  // Surlar ve kapılar: hex -> hangi kalenin (tarafın). Yıkılınca buradan düşer.
  let FORTS = new Map();
  let live = null;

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

  /**
   * Kurgulu harita: nehir, sıradağ, orman, göl ve yollar elle verilir, 180 derece dönmüş eşi kendiliğinden eklenir.
   * Konumlar 0..1 arasıdır (sol üst 0,0); kalınlık ve yarıçaplar hex cinsindendir.
   */
  function designedMap(config) {
    const { design, seed, theme, keep } = config;
    const cave = theme === "magara";
    const plain = config.base || (cave ? "u" : "g");
    const floor = cave ? "u" : "g";
    const cells = new Array(W * H).fill(".");
    const place = (h) => [col(h), (row(h) + 0.5 * (col(h) & 1)) * 1.1547];
    const real = ([x, y]) => [x * (W - 1), y * (H - 1) * 1.1547];
    const even = (h, scale, layer) => {
      const at = (i) => valueNoise(col(i) * 1.5 / scale, (row(i) + 0.5 * (col(i) & 1)) * 1.732 / scale, seed * 13 + layer);
      return (at(h) + at(mirror(h))) / 2;
    };
    const toLine = ([x, y], points) => {
      let best = Infinity;
      for (let i = 0; i < points.length; i++) {
        const [ax, ay] = points[i];
        const [bx, by] = points[Math.min(i + 1, points.length - 1)];
        const length = (bx - ax) ** 2 + (by - ay) ** 2;
        const t = length ? Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / length)) : 0;
        best = Math.min(best, Math.hypot(x - ax - (bx - ax) * t, y - ay - (by - ay) * t));
      }
      return best;
    };
    /** Şeklin (ve dönmüş eşinin) bu hex'e uzaklığı; kıyılar gürültüyle kıvrılır. */
    const away = (h, points, wobble, layer) => {
      const line = points.map(real);
      return Math.min(toLine(place(h), line), toLine(place(mirror(h)), line)) + (even(h, 2.6, layer) - 0.5) * wobble;
    };
    for (const h of HEXES) {
      const wood = even(h, 3.4, 4);
      const stone = even(h, 3.0, 3);
      let t = plain;
      if (plain !== "m") {
        if (theme === "col" && even(h, 5, 5) > 0.44) t = "a";
        if (wood > 0.70 - (config.forest ?? 0.3) * 0.34) t = cave ? "y" : "f";
        if (stone > 0.74 - (config.rock ?? 0.3) * 0.22) t = "h";
      }
      cells[h] = t;
    }
    const kinds = { orman: cave ? "y" : "f", tepe: "h", kum: "a", bataklik: "s", ova: floor };
    design.forEach(([kind, size, points, extra = {}], order) => {
      if (kind === "yol") return;
      for (const h of HEXES) {
        const d = away(h, points, extra.wobble ?? (kind === "nehir" ? 3 : kind === "dag" ? 2.4 : 1.8), 20 + order);
        if (d > size) continue;
        if (kind === "nehir" || kind === "gol") cells[h] = theme === "lav" ? "l" : cells[h] === "d" || d < size * (extra.deep ?? 0.45) ? "d" : "w";
        else if (kind === "dag") cells[h] = d < size * 0.62 ? "m" : cells[h] === "m" ? "m" : "h";
        else if (kind === "gecit") cells[h] = "mdl".includes(cells[h]) ? (extra.as || floor) : cells[h] === "w" ? "w" : cells[h];
        else if (kind === "sig") cells[h] = "dw".includes(cells[h]) ? "w" : cells[h];
        else cells[h] = kinds[kind];
      }
    });

    const put = (h, t) => {
      cells[h] = t;
      cells[mirror(h)] = t;
    };
    const nearestHex = (point) => {
      const [x, y] = real(point);
      return HEXES.reduce((best, h) => {
        const [a, b] = place(h);
        const [c, d] = place(best);
        return Math.hypot(a - x, b - y) < Math.hypot(c - x, d - y) ? h : best;
      }, HEXES[0]);
    };
    const home = nearestHex(keep);
    const ring = near(home);
    const outer = [...new Set(ring.flatMap(near))].filter((h) => h !== home && !ring.includes(h));
    outer.forEach((h) => { if ("wdmsly".includes(cells[h])) put(h, floor); });
    ring.forEach((h) => put(h, "c"));
    outer.filter((_, i) => i % 3 === 0).forEach((h) => put(h, "c"));
    put(home, "k");
    // İleri kaleler: önderin cepheye taşınabileceği küçük karakollar.
    const outposts = (config.outposts || []).map(nearestHex);
    for (const h of outposts) {
      near(h).forEach((n, i) => put(n, i % 2 ? "c" : "wdml".includes(cells[n]) ? floor : cells[n]));
      put(h, "k");
    }

    // Yollar: verilen durakları en kolay araziden bağlar, suyun üstünde köprü olur.
    const price = { g: 1, a: 1.2, f: 1.9, h: 1.9, s: 2.4, w: 2.6, d: 3.6, m: 4.5, c: 1, k: 1, u: 1, y: 1.7, l: 3.4, r: 0.55, b: 0.55, v: 1 };
    const road = (from, to) => {
      const best = new Map([[from, 0]]);
      const prev = new Map();
      const queue = [[0, from]];
      while (queue.length) {
        const [cost, at] = queue.shift();
        if (at === to) break;
        if (cost > best.get(at)) continue;
        for (const next of near(at)) {
          const total = cost + price[cells[next]] + hash(next, 3, seed) * 0.5;
          if (total >= (best.get(next) ?? Infinity)) continue;
          best.set(next, total);
          prev.set(next, at);
          let low = 0;
          let high = queue.length;
          while (low < high) {
            const mid = (low + high) >> 1;
            if (queue[mid][0] < total) low = mid + 1;
            else high = mid;
          }
          queue.splice(low, 0, [total, next]);
        }
      }
      for (let at = to; at !== undefined; at = prev.get(at)) if (!"ckb".includes(cells[at])) put(at, "wdl".includes(cells[at]) ? "b" : "r");
    };
    const centre = id((W - 1) / 2, Math.floor((H - 1 - (((W - 1) / 2) & 1)) / 2));
    for (const [kind, , points] of design) {
      if (kind !== "yol") continue;
      const stops = points.map((p) => (p === "kale" ? home : p === "rakip" ? mirror(home) : p === "orta" ? centre : nearestHex(p)));
      for (let i = 1; i < stops.length; i++) road(stops[i - 1], stops[i]);
    }

    const walkable = new Set([home]);
    const flood = [home];
    while (flood.length) {
      for (const next of near(flood.pop())) {
        if (walkable.has(next) || "dlm".includes(cells[next])) continue;
        walkable.add(next);
        flood.push(next);
      }
    }
    // Köyler: önce verilen yerler, sonra yollara yakın boşluklar; iki yanda eşit.
    const middle = (W - 1) / 2;
    const villages = [];
    const village = (h) => {
      villages.push(h, mirror(h));
      put(h, "v");
    };
    for (const point of config.villages || []) {
      const wanted = nearestHex(point);
      const spot = [wanted, ...near(wanted)].find((h) => walkable.has(h) && !"ckbvr".includes(cells[h]) && h !== mirror(h));
      if (spot !== undefined && villages.every((v) => distance(v, spot) >= 2)) village(spot);
    }
    const rand = sequence(seed + 9000);
    const spots = HEXES.filter((h) => col(h) < middle && walkable.has(h) && !"ckwdbrlvm".includes(cells[h]) && distance(h, home) > 1 && row(h) > 0 && col(h) > 0)
      .map((h) => [rand() + (near(h).some((n) => "rb".includes(cells[n])) ? 0 : 0.45), h]).sort((a, b) => a[0] - b[0]).map(([, h]) => h);
    const wantedCount = Math.round(HEXES.length / 40);
    for (const gap of [4, 3]) {
      for (const h of spots) {
        if (villages.length / 2 >= wantedCount / 2) break;
        if (cells[h] !== "v" && distance(h, mirror(h)) >= gap && villages.every((v) => distance(v, h) >= gap)) village(h);
      }
    }
    const chests = [];
    for (const h of spots) {
      if (chests.length >= 3) break;
      if (!"vr".includes(cells[h]) && distance(h, home) >= 7 && chests.every((c) => distance(c, h) >= 6)) chests.push(h);
    }
    return { cells, chests, keeps: [home, mirror(home), ...outposts.flatMap((h) => (mirror(h) === h ? [h] : [h, mirror(h)]))] };
  }

  /** Tohumdan kurgu: nehir, göl, sıradağ, orman ve yolların yerini kurayla belirler. */
  function randomDesign({ seed, theme, water = 0.3, forest = 0.4, rock = 0.3 }) {
    const rand = sequence(seed + 4242);
    const between = (a, b) => a + (b - a) * rand();
    const round = (p) => p.map((v) => Math.round(v * 100) / 100);
    const design = [];
    const cave = theme === "magara";
    const keep = round([between(0.1, 0.14), between(0.3, 0.7)]);
    const spread = Math.max(0.8, Math.min(1.5, W / 36));
    const ranges = 1 + Math.round(rock * 5 * rand());
    if (cave) {
      design.push(["ova", 3.2, [keep]], ["ova", 3 * spread, [[0.5, 0.5]]]);
      for (let i = 0; i < 4; i++) design.push(["ova", between(2, 3) * spread, [round([between(0.2, 0.5), between(0.1, 0.9)])]]);
    } else {
      for (let i = 0; i < ranges; i++) {
        const at = [between(0.02, 0.44), between(0.02, 0.98)];
        design.push(["dag", between(1.6, 2.4) * spread, [round(at), round([at[0] + between(-0.04, 0.14), at[1] + between(-0.16, 0.16)])]]);
      }
      const woods = 2 + Math.round(forest * 6 * rand());
      for (let i = 0; i < woods; i++) {
        const at = [between(0.06, 0.46), between(0.05, 0.95)];
        design.push(["orman", between(1.8, 3) * spread, [round(at), round([at[0] + between(0, 0.08), at[1] + between(-0.1, 0.1)])], { wobble: 2.4 }]);
      }
      if (rand() < 0.6) design.push(["tepe", between(1.6, 2.4) * spread, [round([between(0.24, 0.46), between(0.2, 0.8)])]]);
      if (rand() < 0.45 && theme !== "col") design.push(["bataklik", between(1.4, 2.2) * spread, [round([between(0.2, 0.46), between(0.1, 0.9)])]]);
    }
    const style = rand();
    const deep = between(0.2, 0.5);
    if (style < 0.35 + water * 0.4) {
      // Ortadan geçen büyük nehir
      design.push(["nehir", between(1.2, 2.1) * spread, [round([between(0.4, 0.6), -0.05]), round([between(0.42, 0.56), 0.24]), [0.5, 0.5]], { deep }]);
    } else if (style < 0.75) {
      const x = between(0.28, 0.4);
      design.push(["nehir", between(1, 1.5) * spread, [round([x, -0.05]), round([x + between(-0.05, 0.06), 0.35]), round([x + between(-0.05, 0.06), 0.7]), round([x + between(-0.04, 0.08), 1.05])], { deep }]);
    } else design.push(["gol", between(2.2, 3.4) * spread, [[0.5, 0.5]], { deep: 0.55 }]);
    if (rand() < water + 0.2) design.push(["gol", between(1.6, 2.6) * spread, [round([between(0.18, 0.4), between(0.1, 0.9)])], { deep: 0.5 }]);
    const upper = round([between(0.28, 0.4), between(0.12, 0.26)]);
    const lower = round([between(0.26, 0.42), between(0.74, 0.88)]);
    design.push(["yol", 0, ["kale", round([between(0.26, 0.34), between(0.42, 0.58)]), "orta"]], ["yol", 0, ["kale", upper, round([between(0.48, 0.56), between(0.14, 0.26)])]], ["yol", 0, ["kale", lower]]);
    if (cave) design.push(["ova", 1.4, [keep, upper, [0.52, 0.18]]], ["ova", 1.4, [keep, [0.3, 0.5], [0.5, 0.5]]], ["ova", 1.3, [keep, lower, [0.5, 0.84]]]);
    return { design, keep, outposts: rand() < 0.7 ? [rand() < 0.5 ? upper : lower] : [], base: cave ? "m" : undefined };
  }

  /**
   * Halka kurgusu (3–8 ordu). Şekiller tek bir dilimde (u: kaleden komşuya, v: ortadan dışa) tarif edilir ve her orduya kopyalanır.
   * Hücreleri boyar, kalelerin yerini döndürür.
   */
  function ringDesign({ players, theme, rand, cells, plain, water, forest, rock, seed }) {
    const cave = theme === "magara";
    const [cx, cy] = [(W - 1) / 2, (H - 1) * 1.1547 / 2 + 0.2];
    const [rx, ry] = [(W - 1) / 2 - 3.3, (H - 1) * 1.1547 / 2 - 3.7];
    // Elipsin çevresinde eşit aralık: komşu kaleler arası yol herkese aynı uzunluktadır.
    const steps = 720;
    const arc = [0];
    const on = (a, v = 1) => [cx + rx * v * Math.cos(a), cy + ry * v * Math.sin(a)];
    for (let i = 1; i <= steps; i++) {
      const [p, q] = [on((i - 1) * 2 * Math.PI / steps), on(i * 2 * Math.PI / steps)];
      arc.push(arc[i - 1] + Math.hypot(p[0] - q[0], p[1] - q[1]));
    }
    const start = players === 4 ? 0.125 : [0, 0.25, 0.5, 0.75][Math.floor(rand() * 4)] / 1;
    const point = (side, u, v) => {
      const share = (((side + u) / players + start) % 1 + 1) % 1 * arc[steps];
      let low = 0;
      let high = steps;
      while (high - low > 1) {
        const mid = (low + high) >> 1;
        if (arc[mid] <= share) low = mid;
        else high = mid;
      }
      return on((low + (share - arc[low]) / Math.max(1e-6, arc[high] - arc[low])) * 2 * Math.PI / steps, v);
    };
    const hex = ([x, y]) => HEXES.reduce((best, h) => (Math.hypot(col(h) - x, (row(h) + 0.5 * (col(h) & 1)) * 1.1547 - y) < Math.hypot(col(best) - x, (row(best) + 0.5 * (col(best) & 1)) * 1.1547 - y) ? h : best), 0);

    // Üç karar haritanın kimliğini verir: ortada ne var, komşuları ne ayırıyor, arka bahçe nasıl.
    const pick_ = (list) => list[Math.floor(rand() * list.length)];
    const wet = theme === "col" ? 0.5 : theme === "lav" ? 0.8 : 1;
    const heart = pick_([...(water * wet > 0.18 ? ["gol", "gol"] : []), "dag", "orman", "meydan"]);
    const wall = pick_([...(water * wet > 0.2 ? ["nehir", "nehir"] : []), "dag", "orman", "tepe"]);
    const size = Math.min(rx, ry);
    const lean = (rand() - 0.5) * 0.16;
    const shapes = [];
    const every = (kind, width, points) => { for (let side = 0; side < players; side++) shapes.push([kind, width, points.map(([u, v]) => point(side, u, v))]); };
    every("orman", 1.0 + forest * 1.6, [[0.2 + lean, 0.72], [0.27 + lean, 0.86]]);
    every("tepe", 0.9 + rock * 1.2, [[-0.22 + lean, 0.68], [-0.16 + lean, 0.6]]);
    if (rand() < 0.7) every(pick_(["orman", "bataklik", "tepe"]), 0.9, [[0.02, 1.32], [0.18, 1.3]]);
    if (heart !== "meydan") every(pick_(["orman", "tepe"]), 0.8, [[lean, 0.44]]);
    // Ayıraç, ortaya varmadan ve kıyıya dayanmadan biter: iki geçit herkese açık kalır.
    if (wall === "nehir") every("nehir", 0.62, [[0.5, heart === "gol" ? 0.1 : 0.34], [0.5 + lean, 0.7], [0.5, 1.6]]);
    else every(wall, wall === "dag" ? 1.0 : 1.35, [[0.5, 0.62], [0.5 + lean, 0.95]]);
    if (heart === "gol") shapes.push(["gol", size * 0.24, [[cx, cy]]]);
    else if (heart === "dag") shapes.push(["tepe", size * 0.3, [[cx, cy]]], ["dag", size * 0.17, [[cx, cy]]]);
    else if (heart === "orman") shapes.push(["orman", size * 0.3, [[cx, cy]]]);
    else shapes.push(["ova", size * 0.34, [[cx, cy]]]);

    const paint = { orman: cave ? "y" : "f", tepe: "h", dag: "m", bataklik: ["col", "lav"].includes(theme) ? "a" : "s", ova: plain };
    const line = ([x, y], points) => {
      if (points.length === 1) return Math.hypot(points[0][0] - x, points[0][1] - y);
      let best = Infinity;
      for (let i = 1; i < points.length; i++) {
        const [[ax, ay], [bx, by]] = [points[i - 1], points[i]];
        const [dx, dy] = [bx - ax, by - ay];
        const k = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / Math.max(1e-6, dx * dx + dy * dy)));
        best = Math.min(best, Math.hypot(ax + dx * k - x, ay + dy * k - y));
      }
      return best;
    };
    const liquid = theme === "lav" ? ["l", "l"] : ["w", "d"];
    for (const h of HEXES) {
      const at = [col(h), (row(h) + 0.5 * (col(h) & 1)) * 1.1547];
      const wobble = (valueNoise(at[0] / 2.1, at[1] / 2.1, seed * 13 + 5) - 0.5) * 1.5;
      let t = ["col", "lav"].includes(theme) && valueNoise(at[0] / 4.2, at[1] / 4.2, seed * 7 + 2) > (theme === "col" ? 0.4 : 0.6) ? "a" : plain;
      // Boş yerler büsbütün çıplak kalmasın: tek tük ağaç ve tepe.
      const grain = hash(col(h), row(h), seed + 31);
      if (grain < forest * 0.16) t = paint.orman;
      else if (grain > 1 - rock * 0.14) t = "h";
      let water_ = false;
      for (const [kind, width, points] of shapes) {
        const away = line(at, points) + (kind === "nehir" ? wobble * 0.3 : wobble);
        if (kind === "nehir" || kind === "gol") {
          if (away < width) {
            t = kind === "gol" && away < width - 1.3 ? liquid[1] : liquid[0];
            water_ = true;
          } else if (away < width + 0.7 && !water_ && t !== "m" && !cave && theme !== "lav") t = grain < 0.45 ? "a" : t;
        } else if (away < width && !water_) t = paint[kind];
      }
      cells[h] = t;
    }
    return { keeps: Array.from({ length: players }, (_, side) => hex(point(side, 0, 1))) };
  }

  /** Kalabalık savaşın haritası: her orduya eşit alan, eşit köy ve ötekilere giden yol. */
  function crowdMap({ players, seed, theme = "yaz", room = "normal", water = 0.26, forest = 0.36, rock = 0.34 }) {
    if (players === 2) {
      const [w, h] = { hizli: [21, 15], dar: [27, 19], normal: [33, 23], genis: [39, 27] }[room] || [33, 23];
      setSize(w, h);
      const config = { seed, theme, water, forest, rock };
      const made = designedMap({ ...config, ...randomDesign(config) });
      mapKey = baseKey = "";
      return { id: "kalabalik", name: "İki Sancak Ovası", theme, w: W, h: H, cells: tidyBridges(made.cells).join(""), chests: [...new Set(made.chests.flatMap((spot) => [spot, mirror(spot)]))], keeps: made.keeps };
    }
    const area = Math.max(380, players * ({ dar: 95, normal: 140, genis: 190 }[room] || 140));
    const w = 2 * Math.round(Math.sqrt(area * 1.45) / 2) + 1;
    setSize(w, Math.max(13, Math.round(area / w)));
    const rand = sequence(seed + 7000);
    const field = (h, scale, layer) => Math.min(1, Math.max(0, (valueNoise(col(h) * 1.5 / scale, (row(h) + 0.5 * (col(h) & 1)) * 1.732 / scale, seed * 13 + layer) - 0.5) * 1.35 + 0.5));
    const cave = theme === "magara";
    const plain = cave ? "u" : "g";
    const cells = new Array(W * H).fill(".");
    // Sekiz orduya kadar harita kurguludur: kaleler bir halkaya dizilir, her orduya aynı arazi aynı yerde düşer.
    const ringed = players <= 8 ? ringDesign({ players, theme, rand, cells, plain, water, forest, rock, seed }) : null;
    if (!ringed) for (const h of HEXES) {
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
    let keeps = ringed ? ringed.keeps : [places[Math.floor(rand() * places.length)]];
    const gapTo = (h, list) => list.reduce((best, k) => Math.min(best, distance(h, k)), 999);
    while (keeps.length < players) keeps.push(places.reduce((a, b) => (gapTo(b, keeps) > gapTo(a, keeps) ? b : a)));
    const owner = (h) => keeps.reduce((best, k, i) => (distance(h, k) < distance(h, keeps[best]) ? i : best), 0);
    for (let turn = 0; turn < 8 && !ringed; turn++) {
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
    mapKey = baseKey = "";
    return { id: "kalabalik", name: `${players} Sancak Ovası`, theme, w: W, h: H, cells: tidyBridges(cells).join(""), chests, keeps };
  }

  /** Yol kıyı boyunca boşuna suya girmişse oraya köprü değil toprak gelir: köprü yalnız iki ayrı kıyıyı bağlar. */
  function tidyBridges(cells) {
    const dry = [];
    for (const h of HEXES) {
      if (cells[h] !== "b") continue;
      const ring = NEIGHBORS[h].map((n) => (n >= 0 && !"wdl".includes(cells[n]) ? cells[n] : ""));
      const shores = ring.filter((t, i) => t && !ring[(i + 5) % 6]).length;
      if (shores <= 1 && ring.filter((t) => t && t !== "b").length >= 2) dry.push(h);
    }
    for (const h of dry) cells[h] = "r";
    return cells;
  }

  function loadMap(config) {
    const key = JSON.stringify(config);
    live = null;
    if (key === baseKey) {
      if (mapKey !== key) {
        MAP = BASE.slice();
        mapKey = key;
        FORTS = findForts();
      }
      return false;
    }
    mapKey = baseKey = key;
    const preset = MAPS[config.id];
    const full = { ...preset, ...config };
    setSize(full.w, full.h);
    let chests;
    let keeps = full.keeps;
    if (full.cells) {
      MAP = [...full.cells];
      chests = full.chests || [];
      KEEPS = [];
    } else {
      const made = designedMap(full.design ? full : { ...full, ...randomDesign(full) });
      MAP = tidyBridges(made.cells);
      chests = made.chests;
      keeps = made.keeps;
    }
    if (!keeps) {
      // Elle çizilmiş haritada ilk iki ordu en soldaki ve en sağdaki iç kalededir, aradakiler sonraki ordularındır.
      const list = HEXES.filter((h) => MAP[h] === "k").sort((a, b) => col(a) - col(b));
      keeps = list.length > 2 ? [list[0], list[list.length - 1], ...list.slice(1, -1)] : list;
    }
    KEEPS = keeps;
    const walls = full.walls || [];
    if (walls.length === 2 && !full.cells) {
      // İki yanın da suru varsa ikincisi birincinin aynasıdır: kapılar ve yollar iki yanda birebir aynı olur.
      fortify(KEEPS[0], KEEPS[1]);
      for (const h of HEXES) if (distance(h, KEEPS[0]) <= 5) MAP[mirror(h)] = MAP[h];
    } else for (const index of walls) fortify(KEEPS[index], KEEPS[1 - index] ?? KEEPS[0]);
    homes = KEEPS.length;
    for (const index of full.camp || []) KEEPS = [...KEEPS, pitch(KEEPS[index])];
    BASE = MAP.slice();
    FORTS = findForts();
    window.Engine.theme = full.theme;
    window.Engine.sea = HEXES.filter((h) => "wd".includes(MAP[h])).length > HEXES.length * 0.2;
    window.Engine.chestSpots = (full.cells ? chests : [...new Set(chests.flatMap((h) => [h, mirror(h)]))]).filter((h) => !"tqck".includes(MAP[h]));
    return true;
  }

  /** Kalenin bitişiğine ikinci bir iç kale açar: dost ordunun önderi de aynı surların içinden asker toplar. */
  function pitch(keep) {
    const ground = (h) => near(h).filter((n) => !"wdlmk".includes(MAP[n])).length;
    const spots = HEXES.filter((h) => distance(h, keep) === 2 && !"kvtq".includes(MAP[h]) && near(h).length === 6);
    const spot = spots.sort((a, b) => ground(b) - ground(a) || a - b)[0] ?? near(keep)[0];
    MAP[spot] = "k";
    for (const n of near(spot)) if (!"kvtq".includes(MAP[n]) && (distance(n, keep) === 1 || !"wdlm".includes(MAP[n]))) MAP[n] = "c";
    return spot;
  }

  /** Kalenin dört hex çevresine sur çeker; düşmana ve arkaya bakan yönlerde birer kapı bırakır. */
  function fortify(keep, enemy) {
    const inside_ = new Set(HEXES.filter((h) => distance(h, keep) < 4));
    // Kalenin içindeki avlu düz yürünür; dağ ve su bırakılmaz.
    for (const h of inside_) if ("mwdsl".includes(MAP[h])) MAP[h] = "g";
    const ring = HEXES.filter((h) => distance(h, keep) === 4);
    for (const h of ring) MAP[h] = "t";
    const facing = ring.slice().sort((a, b) => distance(a, enemy) - distance(b, enemy) || a - b);
    const gates = [facing[0]];
    for (const h of facing.slice().reverse()) if (gates.length < 2 && distance(h, gates[0]) >= 5) gates.push(h);
    for (const h of gates) {
      MAP[h] = "q";
      for (const n of near(h)) if (distance(n, keep) !== 4 && !"ckv".includes(MAP[n])) MAP[n] = "r";
    }
  }
  function findForts() {
    const list = new Map();
    for (const h of HEXES) {
      if (!"tq".includes(MAP[h])) continue;
      list.set(h, KEEPS.slice(0, homes).reduce((best, keep, i) => (distance(h, keep) < distance(h, KEEPS[best]) ? i : best), 0));
    }
    return list;
  }

  /** Duruma ait haritayı kurar: önce haritanın aslı, sonra savaşta değişen yerler. */
  function adopt(state) {
    for (const [key, def] of Object.entries(state.armies || {})) if (!FACTIONS[key]) enlist(key, def);
    loadMap(state.map);
    live = state;
    const changed = Object.keys(state.land || {});
    if (!changed.length) return;
    mapKey = `${baseKey}#${JSON.stringify(state.land)}`;
    MAP = BASE.slice();
    for (const h of changed) MAP[h] = state.land[h];
    FORTS = findForts();
  }
  /** Araziyi savaş içinde değiştirir. */
  function setLand(state, h, letter) {
    state.land = state.land || {};
    if (BASE[h] === letter) delete state.land[h];
    else state.land[h] = letter;
    MAP[h] = letter;
    mapKey = Object.keys(state.land).length ? `${baseKey}#${JSON.stringify(state.land)}` : baseKey;
    FORTS = findForts();
  }
  const fortSide = (state, h) => {
    const keep = FORTS.get(h);
    if (keep === undefined) return -1;
    return state.sides.findIndex((side, i) => (side.keep ?? i) === keep && !side.out);
  };
  /** Kapalı kapı ve sur düşmana geçit vermez: kapı kırılmalı, sura dışarıdan tırmanılamaz. */
  function barred(state, unit, from, to) {
    if (MOVETYPE[TYPES[unit.type].move].flies) return false;
    const owner = fortSide(state, to);
    if (owner < 0 || !hostile(state, owner, unit.side)) return false;
    if (MAP[to] === "q") return true;
    const keep = homeKeep(state, owner);
    return distance(from, keep) > distance(to, keep);
  }

  /** Oyuncunun kurduğu orduyu tanıtır. Uzaktan da gelebilir: yalnız bilinen birimler ve temiz yazı kabul edilir. */
  function enlist(key, def) {
    if (!/^ozel[a-z0-9]{1,12}$/.test(key) || !def || typeof def !== "object") return false;
    const kin = FACTIONS[def.kin] && !FACTIONS[def.kin].kin ? def.kin : null;
    const recruits = [...new Set(Array.isArray(def.recruits) ? def.recruits : [])].filter((type) => Object.hasOwn(TYPES, type) && TYPES[type].level <= 1 && Object.values(FACTIONS).some((f) => Object.hasOwn(f.recruits, type))).slice(0, 6);
    if (!kin || recruits.length < 3) return false;
    const text = (value, length) => String(value ?? "").replace(/[<>&"'`\\]/g, "").trim().slice(0, length);
    const base = FACTIONS[kin];
    // Sayılamaz tanım: hazır orduların listelerine karışmaz, adı bilinince bulunur.
    Object.defineProperty(FACTIONS, key, { configurable: true, enumerable: false, writable: true, value: {
      ...base, name: text(def.name, 22) || "Adsız Sancak", people: text(def.name, 22) || "Adsız Sancak", leaderName: text(def.leaderName, 16) || base.leaderName,
      color: /^#[0-9a-f]{6}$/i.test(def.color) ? def.color : base.color, crest: /^[a-z]{2,9}$/.test(def.crest) ? def.crest : kin, kin, aiIncome: 2,
      note: `Kendi kurduğun ordu. Önderi ve gücü ${base.people} gibidir.`, recruits: Object.fromEntries(recruits.map((type) => [type, TYPES[type].cost > 19 ? 1.2 : 2.2])),
    } });
    return true;
  }

  const near = (h) => NEIGHBORS[h].filter((n) => n >= 0);
  /** 0..1 arası konuma en yakın hex (senaryolar yerleri böyle verir). */
  function pointHex([x, y]) {
    const [px, py] = [x * (W - 1), y * (H - 1)];
    return HEXES.reduce((best, h) => {
      const away = (i) => Math.hypot(col(i) - px, (row(i) + 0.5 * (col(i) & 1) - py) * 1.1547);
      return away(h) < away(best) ? h : best;
    }, HEXES[0]);
  }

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
    // Kahramanın yetenekleri ve kuşandıkları (kahraman.js) birimin üstünde durur.
    const gift = unit.gift || {};
    let hp = type.hp + (unit.amla || 0) * 3 + (relic.hp || 0) + (unit.fed || 0) + (gift.hp || 0);
    unit.mp = type.mp + (relic.mp || 0) + (gift.mp || 0);
    unit.xpMax = Math.round(type.xp * Math.pow(1.2, unit.amla || 0) * (1 - (relic.wise || 0) / 100) * (1 - (gift.wise || 0) / 100));
    unit.attacks = type.attacks.map((attack) => ({
      ...attack, dmg: Math.max(1, attack.dmg + (relic[attack.range] || 0) + (gift[attack.range] || 0)),
      specials: [...new Set([...attack.specials, ...(gift.specials?.[attack.range] || [])])],
    }));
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
    if (unit.honors) hp += window.Nizam.adorn(unit);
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

  /** Savaş dışında yetişen asker: gaziler listesine girecek tam bir birim kaydı. */
  function freshVeteran(faction, typeId, seed) {
    return createUnit({ seed, nextId: 1, units: [], sides: [{ faction }] }, typeId, 0, 0);
  }

  /** Birimi, girebileceği en yakın boş hex'e koyar. */
  function spawn(state, typeId, side, hex, { loyal = false, name = "" } = {}) {
    const costs = MOVETYPE[TYPES[typeId].move].move;
    let spot = null;
    let best = Infinity;
    for (const h of HEXES) {
      const away = distance(h, hex);
      if (away < best && !unitAt(state, h) && !statueAt(state, h) && costs[TERRAIN[MAP[h]].as][0] < 99) {
        best = away;
        spot = h;
      }
    }
    if (spot === null) return null;
    const unit = createUnit(state, typeId, side, spot);
    if (loyal) unit.traits.push("loyal");
    if (name) unit.name = name;
    return unit;
  }

  /** Zamanı gelen takviyeler sahaya iner. */
  function reinforce(state) {
    const events = [];
    for (const wave of state.script) {
      if (wave.done || wave.side !== state.side || wave.turn !== state.turn - state.firstTurn + 1) continue;
      wave.done = true;
      const at = wave.hex ?? homeKeep(state, wave.side);
      const ids = wave.units.map((type) => spawn(state, type, wave.side, at, { loyal: wave.loyal !== false })?.id).filter((unitId) => unitId !== undefined);
      if (ids.length) events.push({ type: "arrive", side: wave.side, ids, text: wave.text || "" });
    }
    return events;
  }

  // İkinci oynayanın telafisi: denemelerde ilk oynayan bunsuz oyunların %60'ını kazanıyordu.
  const SECOND_SIDE_GOLD = 16;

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
  const statueAt = (state, hex) => (state.statues || []).find((s) => s.hex === hex);

  /** Savaş biter. Senaryoda oyuncunun takımı kazandıysa kazanan hep oyuncu sayılır. */
  function declare(state, side, reason) {
    state.winner = state.campaign !== null && !hostile(state, side, 0) ? 0 : side;
    state.winReason = reason;
    return { type: "win", side: state.winner };
  }

  const freshStats = () => ({ kills: 0, losses: 0, damage: 0, taken: 0, expected: 0, strikes: 0, hits: 0, recruits: {}, killed: {}, lost: {} });
  /** Bir tarafın istatistiği; eski kayıtlarda bulunmayan alanlar da tamamlanır. */
  function statsOf(state, side) {
    state.stats[side] = { ...freshStats(), ...state.stats[side] };
    return state.stats[side];
  }
  const tally = (book, type) => { book[type] = (book[type] || 0) + 1; };
  const aliveSides = (state) => state.sides.map((_, i) => i).filter((i) => !state.sides[i].out);

  function newGame(options) {
    for (const [key, def] of Object.entries(options.armies || {})) enlist(key, def);
    loadMap(options.map);
    const crowd = options.sides.length > 2;
    const colors = crowd ? sideColors(options.sides.map((side) => side.faction)) : [];
    const state = {
      version: 3, map: options.map, turn: options.firstTurn || 1, firstTurn: options.firstTurn || 1, side: 0,
      seed: options.seed || (Date.now() & 0x7fffffff), nextId: 1, units: [], villages: {}, chests: {},
      winner: null, winReason: "", difficulty: options.difficulty || "normal", aiDone: [],
      fog: Boolean(options.fog), shroud: Boolean(options.shroud), known: {}, statues: [], powers: options.powers !== false, weatherOn: options.weather !== false, weather: "clear",
      goal: options.goal || { type: "leader" }, script: options.script || [], history: [], campaign: options.campaign ?? null, veterans: options.veterans || [],
      stats: options.sides.map(freshStats),
      sides: options.sides.map((side, i) => ({
        faction: side.faction, controller: side.controller, gold: (side.gold ?? 100) + (crowd ? Math.round(SECOND_SIDE_GOLD * i / (options.sides.length - 1)) : i === 1 ? SECOND_SIDE_GOLD : 0), powerReady: (options.firstTurn || 1) + 1,
        ...(side.name ? { name: side.name } : {}), ...(side.owner ? { owner: side.owner } : {}), ...(side.bot ? { bot: true } : {}), ...(side.team !== undefined ? { team: side.team } : {}), ...(side.keep !== undefined ? { keep: side.keep === "camp" ? KEEPS.length - 1 : side.keep } : {}),
        extra: side.income || 0, ...(side.perks ? { perks: side.perks } : {}), ...(side.recruits ? { recruits: side.recruits } : {}), ...(side.passive ? { passive: true } : {}), ...(side.spells?.length ? { spells: side.spells.slice(), mana: side.mana ?? 4 + (side.perks?.mana || 0) } : {}),
        color: side.color ? side.color : crowd ? colors[i] : i === 1 && side.faction === options.sides[0].faction ? "#d14fb0" : FACTIONS[side.faction].color,
      })),
    };
    if (options.armies) state.armies = options.armies;
    if (options.omens !== false && !THEMES[window.Engine.theme]?.dark) state.omensOn = true;
    if (options.mode) state.mode = options.mode;
    for (const h of HEXES) if (MAP[h] === "v") state.villages[h] = -1;
    if (options.relics !== false) {
      const pool = Object.keys(RELICS);
      const spells = Object.keys(SPELLS);
      for (const h of window.Engine.chestSpots) {
        const roll = random(state);
        state.chests[h] = roll < 0.22 ? "gold" : roll < 0.42 && options.spells !== false ? `buyu:${pick(state, spells)}` : pick(state, pool);
      }
    }
    state.sides.forEach((side, index) => {
      const leader = createUnit(state, options.sides[index].leader || FACTIONS[side.faction].leader, index, homeKeep(state, index), true);
      if (options.sides[index].leaderName) leader.name = options.sides[index].leaderName;
      if (options.sides[index].rampage) leader.rampage = true;
      if (options.sides[index].gift) {
        leader.gift = options.sides[index].gift;
        if (options.sides[index].gear) leader.gear = options.sides[index].gear;
        refreshStats(leader);
        leader.hp = leader.maxHp;
      }
      const at = options.sides[index].at;
      if (at !== undefined) leader.hex = Array.isArray(at) ? pointHex(at) : at;
      if (index === 0) {
        leader.moves = leader.mp;
        leader.attacksLeft = 1;
        leader.resting = true;
      }
    });
    for (const wave of state.script) if (wave.at) wave.hex = pointHex(wave.at);
    if (Array.isArray(state.goal.at)) state.goal.at = pointHex(state.goal.at);
    window.Field.prepare(state, options);
    if (["escort", "escape"].includes(state.goal.type)) state.goal.zone = state.goal.at !== undefined ? zoneAround(state.goal.at) : exitZone(state.goal.corner, state.goal.reach);
    state.sides.forEach((side, index) => explore(state, index));
    return state;
  }

  const zoneAround = (hex) => [hex, ...near(hex).filter((h) => !"dl".includes(MAP[h]))];

  /** Kaçış ya da varış bölgesi: karşı yarının köşesine yakın, yürünebilir bir öbek. */
  function exitZone(corner = "top", reach = 1) {
    const wanted = [Math.round((W - 3) * reach), corner === "top" ? 1 : H - 3];
    const open = HEXES.filter((h) => Math.abs(col(h) - wanted[0]) <= 2 && !"dlmckw".includes(MAP[h]));
    const best = open.sort((a, b) => Math.hypot(col(a) - wanted[0], row(a) - wanted[1]) - Math.hypot(col(b) - wanted[0], row(b) - wanted[1]))[0];
    return zoneAround(best);
  }

  /** Görev bitti mi? Bittiyse durumu işaretler ve "win" olayını döndürür. */
  function checkGoal(state) {
    if (state.winner !== null) return [];
    if (["hill", "flag", "last"].includes(state.goal.type)) return window.Field.score(state);
    const { type, zone, need } = state.goal;
    const end = (side, reason) => [declare(state, side, reason)];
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
      const holder = unitAt(state, homeKeep(state, 1));
      if (holder && !hostile(state, holder.side, 0)) return end(0, "siege");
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
  const hasAbility = (unit, ability) => TYPES[unit.type].abilities.includes(ability) || Boolean(unit.gift?.abilities?.includes(ability));
  const abilitiesOf = (unit) => [...new Set([...TYPES[unit.type].abilities, ...(unit.gift?.abilities || [])])];
  const hasTrait = (unit, trait) => unit.traits.includes(trait);

  function resistance(unit, damageType) {
    const type = TYPES[unit.type];
    const base = type.resist && type.resist[damageType] !== undefined ? type.resist[damageType] : MOVETYPE[type.move].resist[damageType];
    return unit.gift?.resist ? Math.max(base, Math.min(60, base + unit.gift.resist)) : base;
  }

  // ---------------------------------------------------------------- görünürlük

  /** Pusudaki birim: uygun arazide (ya da karanlıkta) ve yanında düşman yok. */
  function isHidden(state, unit) {
    if (!TYPES[unit.type].stealth) return false;
    const terrain = TERRAIN[MAP[unit.hex]].as;
    const covered = (["forest", "fungus"].includes(terrain) && hasAbility(unit, "ambush")) || (terrain === "deep" && hasAbility(unit, "submerge"))
      || (terrain === "village" && hasAbility(unit, "concealment")) || (window.Nizam.light(state) < 0 && hasAbility(unit, "nightstalk"));
    return covered && !near(unit.hex).some((h) => {
      const other = unitAt(state, h);
      return other && hostile(state, other.side, unit.side);
    });
  }

  /** Tek birimin gördükleri: bir turda gidebileceği yer ve bir ötesi. */
  function look(unit, seen) {
    const left = new Map([[unit.hex, unit.mp + 1]]);
    const queue = [unit.hex];
    for (let i = 0; i < queue.length; i++) {
      const at = queue[i];
      for (const next of near(at)) {
        const rest = left.get(at) - terrainStat(unit, next)[0];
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
    return seen;
  }

  /** Tarafın (ve dostlarının) o an gördüğü hex'ler. */
  function vision(state, side) {
    const seen = new Set();
    for (const unit of state.units) if (!hostile(state, unit.side, side)) look(unit, seen);
    return seen;
  }

  /** Kara örtüde takımın bugüne dek keşfettiği yerler büyür; yalnız insanın yönettiği taraflar için tutulur. */
  function explore(state, side, unit = null) {
    if (!state.shroud || isComputer(state, side)) return;
    const team = teamOf(state, side);
    const seen = unit ? look(unit, new Set()) : vision(state, side);
    const bits = state.known[team] ? [...state.known[team]] : new Array(W * H).fill("0");
    seen.forEach((h) => { bits[h] = "1"; });
    state.known[team] = bits.join("");
  }

  const isKnown = (state, side, hex) => !state.shroud || side === null || side === undefined || !state.known[teamOf(state, side)] || state.known[teamOf(state, side)][hex] === "1";

  /** Bakan tarafın düşman görebildiği hex'ler; sis ve örtü kapalıysa null. */
  function sight(state, side) {
    if (state.fog) return vision(state, side);
    return state.shroud ? new Set(HEXES.filter((h) => isKnown(state, side, h))) : null;
  }

  function isVisible(state, unit, viewer, seen) {
    if (viewer === null || viewer === undefined || !hostile(state, unit.side, viewer)) return true;
    if (isHidden(state, unit)) return false;
    return !seen || seen.has(unit.hex);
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
   * fog kapalıysa yalnız pusudakiler gizlidir; bilgisayar sisten etkilenmez ama pusuyu göremez.
   */
  function reach(state, unit, moves = unit.moves, viewer = null, fog = state.fog || state.shroud) {
    const seen = viewer !== null && fog ? sight(state, viewer) : null;
    const occupied = new Map(state.units.filter((u) => isVisible(state, u, viewer, seen)).map((u) => [u.hex, u]));
    const stones = new Set((state.statues || []).map((s) => s.hex));
    const dark = viewer !== null && fog && state.shroud;
    const skirmisher = hasAbility(unit, "skirmisher");
    // Işınlanan birim kendi köyünden boş bir başka köyüne atlar.
    const gates = hasAbility(unit, "teleport") ? Object.keys(state.villages).map(Number).filter((h) => state.villages[h] === unit.side && !occupied.has(h)) : [];
    const result = new Map([[unit.hex, { left: moves, prev: -1, stop: true }]]);
    const buckets = [];
    const push = (hex, left) => (buckets[left] = buckets[left] || []).push(hex);
    push(unit.hex, moves);
    for (let left = moves; left > 0; left--) {
      for (const hex of buckets[left] || []) {
        if (result.get(hex).left !== left) continue;
        const jumps = gates.length && MAP[hex] === "v" && state.villages[hex] === unit.side ? near(hex).concat(gates) : near(hex);
        for (const next of jumps) {
          if (stones.has(next) || (dark && !isKnown(state, viewer, next)) || (FORTS.size && FORTS.has(next) && barred(state, unit, hex, next))) continue;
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

  /** Birkaç turluk hedefe doğru bu tur varılacak en iyi yer; ilerleme yoksa null. */
  function stepToward(state, unit, goal, viewer = unit.side) {
    const reached = reach(state, unit, unit.moves, viewer);
    if (reached.get(goal)?.stop) return goal;
    const travel = travelMap(unit, [goal], (h) => isKnown(state, viewer, h));
    const cost = (h) => travel.get(h) ?? 9999;
    let best = unit.hex;
    for (const [hex, info] of reached) {
      if (info.stop && (cost(hex) < cost(best) || (cost(hex) === cost(best) && hex !== unit.hex && defense(unit, hex) > defense(unit, best)))) best = hex;
    }
    return cost(best) < cost(unit.hex) ? best : null;
  }

  /** Uzak hedefe gidiş: yol ve kaç turda varılacağı. Görünen düşmanlar ve heykeller dolanılır. */
  function route(state, unit, goal, viewer = unit.side) {
    const seen = sight(state, viewer);
    const closed = new Set((state.statues || []).map((s) => s.hex));
    for (const other of state.units) if (hostile(state, other.side, unit.side) && isVisible(state, other, viewer, seen)) closed.add(other.hex);
    const travel = travelMap(unit, [goal], (h) => isKnown(state, viewer, h) && !closed.has(h));
    if (closed.has(goal) || !travel.has(unit.hex)) return null;
    const path = [unit.hex];
    let turns = 0;
    let left = unit.moves;
    for (let at = unit.hex; at !== goal && path.length < 400;) {
      const next = near(at).filter((h) => travel.has(h) && travel.get(h) < travel.get(at)).sort((a, b) => travel.get(a) + terrainStat(unit, a)[0] - travel.get(b) - terrainStat(unit, b)[0])[0];
      if (next === undefined) return null;
      const cost = terrainStat(unit, next)[0];
      if (cost > unit.mp) return null;
      if (cost > left) {
        turns += 1;
        left = unit.mp;
      }
      left -= cost;
      path.push(next);
      at = next;
    }
    return { path, turns: turns + 1 };
  }

  function moveUnit(state, unit, hex, viewer = null, fog = state.fog || state.shroud) {
    if (hex === unit.hex) return [];
    const reached = reach(state, unit, unit.moves, viewer, fog);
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
      if (found !== "yildiz") unit.moves = 0;
      if (found === "yildiz") {
        state.sides[unit.side].gold += 10;
        unit.xp = Math.min(unit.xpMax - 1, unit.xp + 6);
        events.push({ type: "chest", id: unit.id, hex: end, relic: found });
      } else if (found.startsWith("buyu:")) {
        window.Field.learn(state.sides[unit.side], found.slice(5));
        events.push({ type: "chest", id: unit.id, hex: end, relic: found });
      } else if (found === "gold" || unit.relic) {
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
    let bonus = window.Nizam.light(state);
    const lit = [hex, ...near(hex)].some((h) => {
      const other = h === hex ? unit : unitAt(state, h);
      return other && hasAbility(other, "illuminates");
    });
    if (lit) bonus = Math.min(25, bonus + 25);
    const align = TYPES[unit.type].align;
    const value = align === "lawful" ? bonus : align === "chaotic" ? -bonus : align === "liminal" && bonus === 0 ? 25 : 0;
    return hasTrait(unit, "fearless") || unit.honors?.includes("gece") ? Math.max(0, value) : value;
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
    const fury = (me.fury ? 25 : 0) + (me.vow ? 15 : 0);
    const sky = WEATHER[state.weather][weapon.type] || 0;
    let resist = resistance(foe, weapon.type);
    if (attacking && resist > 0 && hasAbility(foe, "steadfast")) resist = Math.max(resist, Math.min(50, resist * 2));
    const ward = (foe.ward ? 25 : 0) + (foe.relic ? RELICS[foe.relic].ward || 0 : 0) + (foe.brace ? 20 : 0) + (foe.honors?.includes("zirh") ? 10 : 0);
    // Yıldız yağarken büyü güçlenir.
    const stars = (weapon.type === "arcane" || weapon.specials.includes("magical")) && window.Nizam.omenAt(state) === "yildiz" ? 25 : 0;
    if (tod) notes.push(`saat ${sign(tod)}`);
    if (lead) notes.push(`önderlik ${sign(lead)}`);
    if (fury) notes.push(`sancak ${sign(fury)}`);
    if (sky) notes.push(`${WEATHER[state.weather].name.toLocaleLowerCase("tr")} ${sign(sky)}`);
    if (stars) notes.push(`yıldız yağmuru ${sign(stars)}`);
    if (resist) notes.push(`${DAMAGE[weapon.type]} ${resist > 0 ? "direnci" : "zaafı"} ${sign(-resist)}`);
    if (ward) notes.push(`koruma ${sign(-ward)}`);
    let multiplier = Math.max(0.1, 1 + (tod + lead + fury + sky + stars) / 100) * (1 - resist / 100) * (1 - ward / 100);
    // Savunmaya geçmiş birime hücum işlemez; çarpan atlı yine de tam karşılık yer.
    if (weapon.specials.includes("charge") && attacking && !foe.brace || (!attacking && foeWeapon && foeWeapon.specials.includes("charge"))) {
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
    if (weapon.range === "ranged" && state.mists?.[foeHex] > state.turn) {
      chance = Math.max(10, chance - 30);
      notes.push("sis perdesi −30");
    }
    if (foe.asleep) chance = Math.max(80, chance);
    if (foe.aloft && weapon.range === "melee") {
      chance = Math.max(10, chance - 20);
      notes.push("havada −20");
    }
    const slowDmg = roundDamage(weapon.dmg, multiplier / 2);
    if (me.slowed) notes.push("yavaşlamış ÷2");
    let num = weapon.num;
    if (weapon.specials.includes("swarm") && me.hp < me.maxHp) {
      num = Math.max(1, Math.round(weapon.num * me.hp / me.maxHp));
      if (num < weapon.num) notes.push(`sürü ×${num}`);
    }
    return { dmg: me.slowed ? slowDmg : roundDamage(weapon.dmg, multiplier), slowDmg, chance, num, notes };
  }

  function strikeOrder(a, d, aWeapon, dWeapon, aVow = false, dVow = false) {
    const defenderFirst = dWeapon && (dVow || dWeapon.specials.includes("firststrike")) && !aVow && !aWeapon.specials.includes("firststrike");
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
  const canPetrify = (weapon) => Boolean(weapon) && weapon.specials.includes("petrify");

  // Aynı sayılarla yapılan çarpışmanın sonucu da aynıdır; bilgisayar düşünürken binlerce kez sorar.
  const fights = new Map();
  /** Olasılıkları tam hesaplar: olası can sonuçları, ölme ihtimalleri, beklenen can. */
  function simulate(state, attacker, hex, aWeapon, defender, dWeapon) {
    const a = strikeInfo(state, attacker, hex, aWeapon, defender, defender.hex, dWeapon, true);
    const d = strikeInfo(state, defender, defender.hex, dWeapon, attacker, hex, aWeapon, false);
    const drains = { a: canDrain(aWeapon, defender), d: canDrain(dWeapon, attacker) };
    const slows = { a: canSlow(aWeapon), d: canSlow(dWeapon) };
    const stones = { a: canPetrify(aWeapon), d: canPetrify(dWeapon) };
    const order = strikeOrder(a, d, aWeapon, dWeapon, attacker.vow, defender.vow);
    const key = [attacker.hp, attacker.maxHp, defender.hp, defender.maxHp, a.dmg, a.slowDmg, a.chance, d.dmg, d.slowDmg, d.chance,
      drains.a, drains.d, slows.a, slows.d, stones.a, stones.d, order.length, order.slice(0, 60).join("")].join();
    const known = fights.get(key);
    if (known) return { ...known, a, d };
    const encode = (hpA, hpD, slowA, slowD) => ((hpA * 512 + hpD) * 2 + slowA) * 2 + slowD;
    let outcomes = new Map([[encode(attacker.hp, defender.hp, 0, 0), 1]]);
    for (const striker of order) {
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
        // Taşa dönen birim savaş dışıdır: hesapta ölmüş sayılır.
        theirs = stones[striker] ? 0 : theirs - dealt;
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
    if (fights.size > 6000) fights.clear();
    fights.set(key, result);
    return result;
  }

  function defenderWeapon(state, attacker, hex, aWeapon, defender) {
    if (defender.asleep) return null;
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
    for (const striker of strikeOrder(a, d, aWeapon, dWeapon, attacker.vow, defender.vow)) {
      const [me, foe, info, weapon] = striker === "a" ? [attacker, defender, a, aWeapon] : [defender, attacker, d, dWeapon];
      const hit = random(state) * 100 < info.chance;
      const dealt = hit ? Math.min(foe.hp, freshSlow[striker] ? info.slowDmg : info.dmg) : 0;
      const strike = { by: me.id, on: foe.id, hit, dmg: dealt, weapon };
      const [mine, theirs] = [statsOf(state, me.side), statsOf(state, foe.side)];
      mine.expected += Math.min(foe.hp, info.dmg) * info.chance / 100;
      mine.strikes += 1;
      mine.hits += hit ? 1 : 0;
      mine.damage += dealt;
      theirs.taken += dealt;
      foe.hp -= dealt;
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
      if (hit && foe.hp > 0 && canPetrify(weapon)) {
        strike.petrified = true;
        event.dead = foe.id;
        event.petrified = true;
        event.killer = weapon;
        break;
      }
      if (foe.hp <= 0) {
        event.dead = foe.id;
        event.killer = weapon;
        break;
      }
    }
    defender.asleep = false;
    const events = [event, ...window.Field.sparks(state, event, attacker, defender)];
    if (event.dead !== null) {
      const [winner, loser] = event.dead === defender.id ? [attacker, defender] : [defender, attacker];
      state.units = state.units.filter((u) => u.id !== loser.id);
      const [won, lost] = [statsOf(state, winner.side), statsOf(state, loser.side)];
      won.kills += 1;
      lost.losses += 1;
      tally(won.killed, loser.type);
      tally(lost.lost, loser.type);
      if (event.petrified && !loser.leader) (state.statues = state.statues || []).push(loser);
      winner.xp += loser.level === 0 ? 4 : 8 * loser.level;
      if (!event.petrified && hasAbility(winner, "feeding") && !hasTrait(loser, "undead")) {
        winner.fed = (winner.fed || 0) + 1;
        winner.maxHp += 1;
        winner.hp += 1;
        event.fed = winner.id;
      }
      event.loser = { side: loser.side, name: loser.name, type: loser.type, hex: loser.hex, leader: loser.leader };
      if (!event.petrified && event.killer.specials.includes("plague") && !hasTrait(loser, "undead") && MAP[loser.hex] !== "v" && MOVETYPE.gruefoot.move[TERRAIN[MAP[loser.hex]].as][0] < 99 && !loser.leader) {
        const raised = createUnit(state, "corpse", winner.side, loser.hex);
        raised.name = loser.name;
        events.push({ type: "raise", ids: [raised.id] });
      }
      // Senaryoda oyuncunun önderi düşerse müttefikleri sürse de savaş kaybedilir.
      events.push(...window.Nizam.slain(state, winner), ...bereave(state, loser, winner.side));
    } else {
      events.push(...window.Field.wounded(state, defender, attacker));

      attacker.xp += defender.level;
      defender.xp += attacker.level;
    }
    for (const unit of [attacker, defender]) {
      if (unit.hp > 0 && unit.xp >= unit.xpMax) events.push({ type: "advance", id: unit.id, options: TYPES[unit.type].adv.slice() });
    }
    return events;
  }

  /** Düşen birim önderse ordusu dağılır ya da savaş biter. */
  function bereave(state, loser, by) {
    if (!loser.leader || state.goal.type === "last") return [];
    if (state.goal.type === "flag") {
      (state.fallen = state.fallen || []).push({ side: loser.side, unit: loser });
      return [];
    }
    if (state.sides.length > 2 && !(state.campaign !== null && loser.side === 0)) return eliminate(state, loser.side, by);
    return [declare(state, by, "leader")];
  }
  /** Saldırı dışı ölüm: yanan, gülle ya da büyü yiyen birim. */
  function fell(state, unit, by) {
    state.units = state.units.filter((u) => u.id !== unit.id);
    const lost = statsOf(state, unit.side);
    lost.losses += 1;
    tally(lost.lost, unit.type);
    if (by !== unit.side && by >= 0) {
      statsOf(state, by).kills += 1;
      tally(statsOf(state, by).killed, unit.type);
    }
    const winner = by >= 0 && hostile(state, by, unit.side) ? by : state.sides.findIndex((side, i) => !side.out && hostile(state, i, unit.side));
    return [{ type: "fall", unit: { id: unit.id, side: unit.side, name: unit.name, type: unit.type, hex: unit.hex, leader: unit.leader } }, ...bereave(state, unit, winner)];
  }

  /** Kalabalık savaşta önderi düşen ordu dağılır, köyleri sahipsiz kalır. Tek takım kalınca savaş biter. */
  function eliminate(state, side, by = null) {
    state.sides[side].out = true;
    state.sides[side].place = aliveSides(state).length + 1;
    state.units = state.units.filter((u) => u.side !== side);
    for (const h of Object.keys(state.villages)) if (state.villages[h] === side) state.villages[h] = -1;
    const events = [{ type: "out", side, by }];
    const left = aliveSides(state);
    if (new Set(left.map((i) => teamOf(state, i))).size === 1) events.push(declare(state, left.includes(by) ? by : left[0], "last"));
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
      if (["banner", "warcry", "stoneskin", "bushido"].includes(power.id)) targets = within(3, true).concat(leader);
      else if (power.id === "roots") targets = within(4, false);
      else if (power.id === "inferno" || power.id === "blizzard") targets = within(3, false);
      else if (power.id === "tide" || power.id === "mirage") targets = within(3, true).concat(leader);
      else if (power.id === "raise") targets = near(leader.hex).filter((h) => !unitAt(state, h) && !statueAt(state, h) && MOVETYPE.gruefoot.move[TERRAIN[MAP[h]].as][0] < 99).slice(0, 2);
    }
    return { power, wait, targets, ready: state.powers && wait === 0 && targets.length > 0 };
  }

  function usePower(state) {
    const { power, ready, targets } = powerInfo(state);
    if (!ready) throw new Error("Güç şu an kullanılamaz");
    const leader = leaderOf(state, state.side);
    state.sides[state.side].powerReady = state.turn + Math.max(2, power.cooldown - (state.sides[state.side].perks?.cooldown || 0));
    const event = { type: "power", power: power.id, side: state.side, leader: leader.id, targets: [], raised: [] };
    for (const target of targets) {
      if (power.id === "raise") {
        const unit = createUnit(state, "corpse", state.side, target);
        event.raised.push(unit.id);
        continue;
      }
      event.targets.push(target.id);
      if (power.id === "banner") target.fury = true;
      else if (power.id === "bushido") target.vow = true;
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
      } else if (power.id === "blizzard") {
        const dealt = Math.min(target.hp - 1, roundDamage(5, 1 - resistance(target, "cold") / 100));
        target.hp -= dealt;
        target.slowed = true;
        (event.damage = event.damage || {})[target.id] = dealt;
      }
    }
    if (power.id === "blizzard") window.Field.freeze(state, leader.hex, 3);
    if (power.id === "inferno") return [event, ...window.Field.ignite(state, event.targets.map((unitId) => unitById(state, unitId).hex).filter(() => random(state) < 0.5), state.side)];
    return [event];
  }

  // ---------------------------------------------------------------- ekonomi ve tur

  function economy(state, side) {
    const villages = Object.values(state.villages).filter((owner) => owner === side).length;
    const upkeep = state.units.filter((u) => u.side === side && !u.leader && !hasTrait(u, "loyal")).reduce((sum, u) => sum + u.level, 0);
    // Bilgisayarın beceremediği orduya küçük destek; oyuncunun geliri değişmez.
    const help = FACTIONS[state.sides[side].faction].aiIncome || 0;
    const bonus = (state.sides[side].controller === "ai" && !state.sides[side].bot ? help + (state.difficulty === "zor" ? 4 : 0) : 0) + (state.sides[side].extra || 0) + (state.sides[side].perks?.income || 0);
    return { villages, upkeep, income: 2 + bonus + window.Nizam.bounty(state, side) + villages * 2 - Math.max(0, upkeep - villages) };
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
    return [...seen].filter((h) => !unitAt(state, h) && !statueAt(state, h));
  }

  const RECALL_COST = 18;
  /** Bir askerin bu orduya maliyeti; kahramanın pazarlık yeteneği düşürür. */
  const costOf = (state, side, typeId) => Math.max(8, TYPES[typeId].cost - (state.sides[side].perks?.discount || 0));
  const recallCost = (state, side) => Math.max(8, RECALL_COST - (state.sides[side].perks?.recall || 0));

  function recruit(state, typeId, hex, veteran) {
    const side = state.sides[state.side];
    const cost = veteran === undefined ? costOf(state, state.side, typeId) : recallCost(state, state.side);
    if (side.gold < cost) throw new Error("Altın yetmiyor");
    if (!castleHexes(state, state.side).includes(hex)) throw new Error("Kalede boş yer yok");
    side.gold -= cost;
    tally(statsOf(state, state.side).recruits, veteran === undefined ? typeId : state.veterans[veteran].type);
    if (veteran === undefined) {
      const unit = createUnit(state, typeId, state.side, hex);
      if (side.perks?.drill) unit.xp = Math.min(unit.xpMax - 1, Math.round(unit.xpMax * side.perks.drill / 100));
      return [{ type: "recruit", id: unit.id }];
    }
    const unit = { ...state.veterans.splice(veteran, 1)[0] };
    Object.assign(unit, { id: state.nextId++, side: state.side, hex, leader: false, moves: 0, attacksLeft: 0, poisoned: false, slowed: false, fury: false, ward: false, brace: false });
    refreshStats(unit);
    unit.hp = unit.maxHp;
    state.units.push(unit);
    return [{ type: "recruit", id: unit.id, veteran: true }];
  }

  function endTurn(state) {
    for (const unit of state.units.filter((u) => u.side === state.side)) {
      unit.slowed = false;
      unit.fury = false;
      unit.asleep = false;
    }
    const last = state.side;
    do state.side = (state.side + 1) % state.sides.length; while (state.sides[state.side].out && state.side !== last);
    const newDay = state.side <= last;
    if (newDay) {
      (state.history = state.history || []).push(state.sides.map((side, i) => [side.gold, state.units.reduce((sum, u) => sum + (u.side === i ? TYPES[u.type].cost : 0), 0), Object.values(state.villages).filter((owner) => owner === i).length]));
      state.turn += 1;
    }
    state.aiDone = [];
    const arrivals = state.script?.length ? reinforce(state) : [];
    const event = { type: "turn", side: state.side, turn: state.turn, newDay, heals: [], income: 0 };
    const mine = state.units.filter((u) => u.side === state.side);
    if (newDay && state.weatherOn && (state.turn - 1) % 2 === 0) {
      const next = pick(state, THEMES[window.Engine.theme].weathers);
      event.weather = next !== state.weather ? next : undefined;
      state.weather = next;
    }
    for (const unit of mine) unit.ward = unit.vow = unit.brace = false;
    // Yanında şifacı (+8) bulunan heykel çözülür.
    const freed = (state.statues || []).filter((s) => s.side === state.side && near(s.hex).some((h) => {
      const friend = unitAt(state, h);
      return friend && !hostile(state, friend.side, s.side) && hasAbility(friend, "heals8");
    }));
    if (freed.length) {
      state.statues = state.statues.filter((s) => !freed.includes(s));
      state.units.push(...freed);
      mine.push(...freed);
      event.freed = freed.map((s) => s.id);
    }
    if (state.turn > state.firstTurn) {
      event.income = economy(state, state.side).income;
      state.sides[state.side].gold += event.income;
      for (const unit of mine) {
        const healed = healUnit(state, unit);
        if (healed) event.heals.push({ id: unit.id, amount: healed.amount, cured: healed.cured });
      }
    }
    for (const unit of mine) {
      unit.moves = unit.asleep ? 0 : unit.flag !== undefined ? Math.min(5, unit.mp) : unit.mp;
      unit.attacksLeft = unit.asleep ? 0 : 1;
      unit.resting = true;
    }
    const events = [event, ...arrivals, ...window.Field.turn(state, newDay)];
    if (state.winner === null) events.push(...window.Nizam.turn(state, newDay));
    if (state.winner !== null) return events;
    if (state.goal.type === "survive" && newDay && state.turn - state.firstTurn >= state.goal.turns) {
      events.push(declare(state, 0, "survive"));
    } else if (state.goal.limit && newDay && state.turn - state.firstTurn >= state.goal.limit) {
      // Tur sınırı doldu: görevi olan taraf kaybeder.
      events.push(declare(state, state.sides.findIndex((_, i) => hostile(state, i, 0) && !state.sides[i].out), "time"));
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
    // Şifahane köyden çok iyileştirir, bitişiğine de yetişir.
    const care = window.Nizam.ward(state, unit);
    if (care) {
      heal = Math.max(heal, care);
      cure = true;
    }
    const relic = (unit.relic ? RELICS[unit.relic].regen || 0 : 0) + (unit.gift?.regen || 0) + (unit.honors?.includes("diri") ? 3 : 0) + (window.Nizam.omenAt(state) === "safak" ? 6 : 0);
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

  const isComputer = (state, side) => state.sides[side].controller === "ai" || Boolean(state.sides[side].bot);
  /** Sırası gelen tarafın sisi: bilgisayar sisten etkilenmez. */
  const fogFor = (state) => (state.fog || state.shroud) && !isComputer(state, state.side);
  const recruitsOf = (state, side) => {
    const book = FACTIONS[state.sides[side].faction].recruits;
    const allowed = state.sides[side].recruits;
    const list = allowed ? Object.fromEntries(allowed.map((type) => [type, book[type] || 1.5])) : book;
    // Surlu haritada herkes mancınık kurabilir.
    return FORTS.size && state.goal.type !== "last" ? { ...list, catapult: 1 } : list;
  };

  /**
   * Eylem kurallara uyuyor mu? Uyuyorsa boş yazı, uymuyorsa nedeni döner.
   * Uzaktaki oyuncudan gelen hamle de buradan geçer; o yüzden hiçbir alana güvenilmez.
   */
  function problem(state, action) {
    if (!action || typeof action !== "object") return "Geçersiz hamle.";
    if (state.winner !== null) return "Savaş bitti.";
    if (action.type === "end") return "";
    adopt(state);
    const side = state.sides[state.side];
    if (side.out) return "Bu ordu savaştan düştü.";
    if (action.type === "power") return powerInfo(state).ready ? "" : "Güç şu an kullanılamaz.";
    if (window.Field.ACTIONS.includes(action.type)) return window.Field.problem(state, action);
    if (window.Nizam.ACTIONS.includes(action.type)) return window.Nizam.problem(state, action);
    if (action.type === "recruit") {
      const veteran = action.veteran !== undefined;
      if (veteran && (state.side !== 0 || !Number.isInteger(action.veteran) || !state.veterans[action.veteran])) return "Böyle bir gazi yok.";
      if (!veteran && !Object.keys(recruitsOf(state, state.side)).includes(action.unit)) return "Bu birim orduna katılamaz.";
      if (side.gold < (veteran ? recallCost(state, state.side) : costOf(state, state.side, action.unit))) return "Altın yetmiyor.";
      return castleHexes(state, state.side).includes(action.hex) ? "" : "Kalede boş yer yok.";
    }
    if (action.type !== "move" && action.type !== "attack") return "Bilinmeyen hamle.";
    const unit = unitById(state, action.id);
    if (!unit || unit.side !== state.side) return "Bu birim senin değil.";
    const fog = fogFor(state);
    if (action.hex !== unit.hex && !reach(state, unit, unit.moves, state.side, fog).get(action.hex)?.stop) return "Oraya gidilemez.";
    if (action.type === "move") return action.hex === unit.hex ? "Birim zaten orada." : "";
    const target = unitById(state, action.target);
    if (!target || !hostile(state, target.side, unit.side)) return "Hedef düşman değil.";
    if (!isVisible(state, target, state.side, fog ? sight(state, state.side) : null)) return "Hedef görünmüyor.";
    if (unit.attacksLeft < 1) return unit.asleep ? "Bu birim uyuyor." : "Bu birim bu tur saldırdı.";
    if (distance(action.hex, target.hex) !== 1) return "Hedef bitişik değil.";
    return Number.isInteger(action.weapon) && unit.attacks[action.weapon] ? "" : "Böyle bir silah yok.";
  }

  function apply(state, action) {
    const fault = problem(state, action);
    if (fault) throw new Error(fault);
    const side = state.side;
    adopt(state);
    const events = perform(state, action);
    if (state.shroud) {
      const unit = action.id !== undefined ? unitById(state, action.id) : null;
      if (action.type === "end") explore(state, state.side);
      else if (unit) explore(state, side, unit);
      else explore(state, side);
    }
    return events;
  }

  function perform(state, action) {
    const unit = action.id !== undefined ? unitById(state, action.id) : null;
    const viewer = state.side;
    const fog = fogFor(state);
    switch (action.type) {
      case "move":
        return moveUnit(state, unit, action.hex, viewer, fog).concat(checkGoal(state));
      case "attack": {
        const moved = moveUnit(state, unit, action.hex, viewer, fog);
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
        if (window.Field.ACTIONS.includes(action.type)) return window.Field.perform(state, action).concat(checkGoal(state));
        if (window.Nizam.ACTIONS.includes(action.type)) return window.Nizam.perform(state, action);
        throw new Error(`Bilinmeyen eylem: ${action.type}`);
    }
  }

  // ---------------------------------------------------------------- yol ve hedef araçları

  /** Hedef hex'lere arazi bedeliyle uzaklık (birimler yok sayılır). */
  function travelMap(unit, goals, known = () => true) {
    const cost = new Map(goals.map((g) => [g, 0]));
    const buckets = [goals.slice()];
    for (let d = 0; d < buckets.length; d++) {
      for (const hex of buckets[d] || []) {
        if (cost.get(hex) !== d) continue;
        const step = terrainStat(unit, hex)[0];
        if (step >= 99 && d > 0) continue;
        for (const next of near(hex)) {
          if (terrainStat(unit, next)[0] >= 99 || !known(next)) continue;
          // Hedeften geriye yürünür: birim next'ten hex'e geçer. Kapalı kapı kırılacağı kadar uzak sayılır.
          let extra = 0;
          if (FORTS.size && live && FORTS.has(hex) && barred(live, unit, next, hex)) {
            if (MAP[hex] !== "q") continue;
            extra = 7;
          }
          const total = d + (step >= 99 ? 1 : step) + extra;
          if (total < (cost.get(next) ?? Infinity)) {
            cost.set(next, total);
            (buckets[total] = buckets[total] || []).push(next);
          }
        }
      }
    }
    return cost;
  }

  /** En yakın düşman önderi; iki orduluda zaten tek olan. */
  function nearestLeader(state, side) {
    const from = leaderOf(state, side)?.hex ?? homeKeep(state, side);
    const closest = (list) => list.sort((a, b) => distance(a.hex, from) - distance(b.hex, from) || a.side - b.side || a.id - b.id)[0];
    return closest(state.units.filter((u) => u.leader && hostile(state, u.side, side))) || closest(state.units.filter((u) => hostile(state, u.side, side)));
  }

  window.Engine = {
    ...D, RECALL_COST, costOf, recallCost, abilitiesOf, theme: "yaz", sea: false, chestSpots: [],
    get MAP() { return MAP; }, get W() { return W; }, get H() { return H; }, get HEXES() { return HEXES; },
    get NEIGHBORS() { return NEIGHBORS; }, get KEEPS() { return KEEPS; }, get mapKey() { return mapKey; },
    get baseKey() { return baseKey; }, get BASE() { return BASE; }, get FORTS() { return FORTS; },
    adopt, enlist, setLand, fortSide, barred, fell, eliminate, declare, roundDamage, tally, zoneAround, isComputer, fogFor, moveUnit,
    loadMap, crowdMap, sideColors, hostile, teamOf, homeKeep, aliveSides, nearestLeader, col, row, id, inside, near, mirror, distance,
    newGame, unitById, unitAt, leaderOf, todAt, todModifier, moveCost, defense, resistance, hasAbility, hasTrait,
    createUnit, freshVeteran, spawn, route, pointHex, refreshStats, checkGoal, setSize, isHidden, vision, isVisible, reach, pathTo, stepToward, sight, explore, isKnown, statueAt, statsOf, recruitsOf, attackOptions, economy, castleHexes, powerInfo, problem, apply, advance, random, travelMap,
    /** Bilgisayarın hamlesi: ai.js'teki akıl seçer. */
    aiAction: (state) => {
      adopt(state);
      return window.AI.action(state);
    },
  };
})();
