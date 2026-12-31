// Arazi: Blender'da çizilen dokuların harmanlandığı zemin, su, lav, bitki örtüsü, yapılar ve haritanın dışında süren kırlar.
(function () {
  "use strict";

  const E = window.Engine;
  const F = window.Figures;
  const S3 = Math.sqrt(3);
  const WATER = -0.12;
  /** Oynanan alan: küçük harita ve kamera buna bakar. */
  const REGION = { x0: -3.6, z0: -3.6, x1: 30, z1: 25 };
  /** Çizilen alan: haritanın çevresindeki kırlar dahil. */
  const AREA = { x0: 0, z0: 0, x1: 1, z1: 1 };
  const RIM = 11; // haritanın dışına taşan hex sayısı
  const field = { map: [], w: 0, h: 0 };

  const HEIGHT = { l: -0.34, u: 0.06, y: 0.08, d: -0.72, w: -0.36, b: -0.36, s: -0.1, a: 0.0, g: 0.08, r: 0.08, v: 0.08, f: 0.12, h: 0.42, m: 0.82, c: 0.2, k: 0.34, t: 0.86, q: 0.14, n: 0.3, i: -0.36, e: 0.12, o: 0.1 };
  const ROUGH = { l: 0.05, u: 0.07, y: 0.05, d: 0.03, w: 0.05, b: 0.04, s: 0.08, a: 0.05, g: 0.06, r: 0.03, v: 0.02, f: 0.08, h: 0.2, m: 0.4, c: 0, k: 0, t: 0, q: 0, n: 0.1, i: 0.05, e: 0.08, o: 0.05 };

  let state = null;
  let world = null;
  let hooks = {};
  let groundCanvas = null;
  const bitmaps = {};
  const lodMeshes = [];
  const grassMeshes = [];
  const embers = [];
  // Zemin karoları ve hex'lere düşen parçalar: savaşta yanan ve yıkılan yerler bunlardan değişir (izler.js).
  const tiles = [];
  const pieces = new Map();

  // ---------------------------------------------------------------- yardımcılar

  function hash(x, y) {
    let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function noise(x, y) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const top = hash(ix, iy) * (1 - ux) + hash(ix + 1, iy) * ux;
    const bottom = hash(ix, iy + 1) * (1 - ux) + hash(ix + 1, iy + 1) * ux;
    return top * (1 - uy) + bottom * uy;
  }
  const fbm = (x, y) => noise(x, y) * 0.6 + noise(x * 2.3 + 7, y * 2.3 + 3) * 0.28 + noise(x * 5.1, y * 5.1 + 9) * 0.12;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smooth = (a, b, v) => {
    const t = clamp((v - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
  function seeded(seed) {
    let s = seed | 0;
    return () => {
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), s | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const color = (hex) => new THREE.Color().setStyle(hex).convertSRGBToLinear();

  const cellX = (c) => 1.5 * c;
  const cellZ = (c, r) => S3 * (r + 0.5 * (c & 1));
  const hexX = (h) => cellX(E.col(h));
  const hexZ = (h) => cellZ(E.col(h), E.row(h));

  function cellAt(x, z) {
    const guess = Math.round(x / 1.5);
    let best = null;
    let bestDistance = Infinity;
    for (let c = guess - 1; c <= guess + 1; c++) {
      const r = Math.round(z / S3 - 0.5 * (c & 1));
      const dx = x - cellX(c);
      const dz = z - cellZ(c, r);
      const d = dx * dx + dz * dz;
      if (d < bestDistance) {
        bestDistance = d;
        best = [c, r];
      }
    }
    return best;
  }

  const inside = (c, r) => c >= 0 && c < field.w && r >= 0 && r < field.h - (c & 1);
  /** Haritanın dışındaki kırlar: kenardaki arazi sürer, uzaklaştıkça orman ve dağa döner. */
  function wild(c, r) {
    const cc = clamp(c, 0, field.w - 1);
    const rr = clamp(r, 0, field.h - 1 - (cc & 1));
    const edge = field.map[rr * field.w + cc];
    const plain = E.theme === "magara" ? "u" : "g";
    const away = Math.max(Math.abs(c - cc), Math.abs(r - rr));
    if ("wdl".includes(edge)) return edge;
    const wood = noise(c * 0.31 + 50, r * 0.37 + 20);
    const stone = noise(c * 0.23 + 9, r * 0.27 + 70);
    if (away >= 2 && stone > 0.68 - away * 0.012) return "m";
    if (away >= 2 && stone > 0.6) return "h";
    if (away >= 2 && wood > 0.5) return E.theme === "magara" ? "y" : "f";
    return "vckrbtqn".includes(edge) ? plain : edge;
  }
  let extended = [];
  let extendedW = 0;
  let extendedH = 0;
  function extendMap() {
    extendedW = field.w + 2 * RIM + 4;
    extendedH = field.h + 2 * RIM + 4;
    extended = new Array(extendedW * extendedH);
    for (let c = 0; c < extendedW; c++) {
      for (let r = 0; r < extendedH; r++) {
        const [mc, mr] = [c - RIM - 2, r - RIM - 2];
        extended[r * extendedW + c] = inside(mc, mr) ? field.map[mr * field.w + mc] : wild(mc, mr);
      }
    }
  }
  const terrainOf = (c, r) => extended[clamp(r + RIM + 2, 0, extendedH - 1) * extendedW + clamp(c + RIM + 2, 0, extendedW - 1)];

  const STEPS = [
    [[0, 0], [0, -1], [1, -1], [1, 0], [0, 1], [-1, 0], [-1, -1]],
    [[0, 0], [0, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]],
  ];
  const blendTypes = new Array(7);
  const blendWeights = new Float64Array(7);
  /** Noktanın çevresindeki 7 hex'in ağırlıkları; düz arazi yüksekliğini döndürür. */
  function blend(x, z) {
    const [c, r] = cellAt(x, z);
    const steps = STEPS[c & 1];
    let total = 0;
    let height = 0;
    for (let i = 0; i < 7; i++) {
      const cc = c + steps[i][0];
      const rr = r + steps[i][1];
      const d = Math.hypot(x - cellX(cc), z - cellZ(cc, rr));
      const w = d >= 1.45 ? 0 : Math.pow(1 - d / 1.45, 2.2);
      const t = terrainOf(cc, rr);
      blendTypes[i] = t;
      blendWeights[i] = w;
      total += w;
      height += w * HEIGHT[t];
    }
    for (let i = 0; i < 7; i++) blendWeights[i] /= total;
    return height / total;
  }

  function heightAt(x, z) {
    const base = blend(x, z);
    let rough = 0;
    for (let i = 0; i < 7; i++) rough += blendWeights[i] * ROUGH[blendTypes[i]];
    const [c, r] = cellAt(x, z);
    const d = Math.hypot(x - cellX(c), z - cellZ(c, r));
    return base + rough * (fbm(x * 1.6 + 40, z * 1.6 + 40) * 2 - 0.85) * smooth(0.2, 0.75, d);
  }

  /** Haritanın bu noktası hangi ordunun toprağı: en yakın kalenin. */
  function sideAt(x, z) {
    let best = 0;
    let nearest = Infinity;
    state.sides.forEach((_, side) => {
      const keep = E.homeKeep(state, side);
      if (keep === undefined) return;
      const away = (hexX(keep) - x) ** 2 + (hexZ(keep) - z) ** 2;
      if (away < nearest) {
        nearest = away;
        best = side;
      }
    });
    return best;
  }
  const factionAt = (x, z) => E.FACTIONS[state.sides[sideAt(x, z)].faction];
  /** Bitişik kale hex'leri tek yapıdır: hepsi iç kalenin sahibine göre taş ya da ahşap olur. */
  const yards = new Map();
  function measureYards() {
    yards.clear();
    for (const start of E.HEXES.filter((h) => E.MAP[h] === "k").concat(E.HEXES.filter((h) => E.MAP[h] === "c"))) {
      if (yards.has(start)) continue;
      const side = sideAt(hexX(start), hexZ(start));
      const queue = [start];
      yards.set(start, side);
      for (let i = 0; i < queue.length; i++) {
        for (const n of E.near(queue[i])) {
          if (yards.has(n) || !"ck".includes(E.MAP[n])) continue;
          yards.set(n, side);
          queue.push(n);
        }
      }
    }
  }

  // ---------------------------------------------------------------- zemin

  // Katman sırası: ova, orman, dağ, tepe, kum, toprak yol, taş avlu, tahta avlu, bataklık, lav kabuğu, dere yatağı, mağara
  const SLOT = { g: 0, r: 0, v: 0, f: 1, m: 2, h: 3, a: 4, c: 6, k: 6, s: 8, l: 9, w: 10, d: 10, b: 10, u: 11, y: 11, t: 6, q: 6, n: 6, i: 10, e: 1, o: 0 };
  const [ROAD, WOODEN, SAND, BED] = [5, 7, 4, 10];
  const BASE = [["cim"], ["orman"], ["kaya"], ["cakil"], ["kum", 0.8, 0.76, 0.68], ["toprak"], ["kaldirim", 0.9, 0.88, 0.84], ["tahta"], ["camur"], ["kabuk"], ["dere"], ["magara"]];
  const LAYERS = {
    yaz: { 0: ["cim", 1.12, 1.1, 1.05], 8: ["camur", 1.5, 1.5, 1.35] },
    guz: { 0: ["cim_guz", 1.05, 1.02, 0.95], 1: ["orman_guz"], 8: ["camur", 1.5, 1.4, 1.2], 3: ["cakil", 1.12, 1.02, 0.86] },
    kis: { 0: ["kar", 0.74, 0.77, 0.82], 1: ["kar", 0.62, 0.67, 0.73], 2: ["kaya_kara", 1.5, 1.6, 1.72], 3: ["kar", 0.68, 0.72, 0.77], 4: ["kar", 0.66, 0.71, 0.78], 5: ["toprak", 0.86, 0.86, 0.9], 6: ["kaldirim", 1.02, 1.05, 1.1], 8: ["camur", 1.6, 1.8, 2], 10: ["dere", 0.85, 0.95, 1.08] },
    col: { 0: ["bozkir", 1.06, 1.04, 1], 1: ["cim_guz", 0.92, 1.02, 0.8], 2: ["kaya_kizil"], 3: ["bozkir", 0.98, 0.86, 0.76], 5: ["toprak", 1.02, 0.94, 0.84], 6: ["kaldirim", 1.18, 1.08, 0.9], 10: ["dere", 1.05, 0.98, 0.86] },
    magara: { 0: ["magara", 1.02, 1.04, 0.96], 1: ["orman", 0.86, 1, 0.95], 2: ["kaya_kara", 1.1, 1.08, 1.12], 3: ["kaya_kara", 1.3, 1.25, 1.2], 4: ["kum", 0.62, 0.6, 0.58], 5: ["toprak", 0.72, 0.7, 0.68] },
    lav: { 0: ["kul"], 1: ["kul", 0.84, 0.82, 0.76], 2: ["kaya_kara"], 3: ["kul", 1.12, 0.98, 0.9], 4: ["kul", 1.3, 1.24, 1.16], 5: ["toprak", 0.66, 0.6, 0.56], 6: ["kaldirim", 0.76, 0.7, 0.68], 10: ["kaya_kara"] },
  };
  const layersOf = (theme) => BASE.map((layer, i) => LAYERS[theme][i] || layer);

  async function init() {
    await Promise.all(Object.entries(window.GROUND_TEXTURES).map(async ([name, source]) => {
      const picture = new Image();
      picture.src = source;
      await picture.decode();
      const canvas = document.createElement("canvas");
      canvas.width = 1024;
      canvas.height = 512;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      context.drawImage(picture, 0, 0);
      const { data } = context.getImageData(0, 0, 1024, 512);
      const pixels = new Uint8Array(512 * 512 * 4);
      const mean = [0, 0, 0];
      for (let y = 0; y < 512; y++) {
        for (let x = 0; x < 512; x++) {
          const from = (y * 1024 + x) * 4;
          const to = (y * 512 + x) * 4;
          for (let k = 0; k < 3; k++) {
            pixels[to + k] = data[from + k];
            mean[k] += data[from + k];
          }
          pixels[to + 3] = data[from + 512 * 4];
        }
      }
      bitmaps[name] = { pixels, mean: mean.map((sum) => sum / (512 * 512)) };
    }));
    window.GROUND_TEXTURES = null;
  }

  function layerTexture(layers) {
    const size = 512 * 512 * 4;
    const data = new Uint8Array(size * layers.length);
    layers.forEach(([name], i) => data.set(bitmaps[name].pixels, i * size));
    const texture = new THREE.DataArrayTexture(data, 512, 512, layers.length);
    texture.format = THREE.RGBAFormat;
    texture.encoding = THREE.sRGBEncoding;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.magFilter = THREE.LinearFilter;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    texture.anisotropy = 4;
    texture.needsUpdate = true;
    return texture;
  }

  function roadSegments() {
    const segments = [];
    const isRoad = (h) => "rb".includes(E.MAP[h]);
    for (const h of E.HEXES) {
      if (!isRoad(h)) continue;
      for (const n of E.near(h)) {
        if (isRoad(n) ? n > h : "cv".includes(E.MAP[n])) segments.push([hexX(h), hexZ(h), hexX(n), hexZ(n)]);
      }
    }
    return segments;
  }
  function segmentDistance(x, z, [ax, az, bx, bz]) {
    const dx = bx - ax;
    const dz = bz - az;
    const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
    return Math.hypot(x - ax - dx * t, z - az - dz * t);
  }

  // Yükseklik ızgarası: zemin ağı, su haritası ve doku ağırlıkları aynı ölçümleri kullanır.
  const CELL = 0.25;
  const grid = { w: 0, h: 0, y: new Float32Array(0) };
  function measure() {
    grid.w = Math.ceil((AREA.x1 - AREA.x0) / CELL) + 1;
    grid.h = Math.ceil((AREA.z1 - AREA.z0) / CELL) + 1;
    grid.y = new Float32Array(grid.w * grid.h);
    for (let j = 0; j < grid.h; j++) for (let i = 0; i < grid.w; i++) grid.y[j * grid.w + i] = heightAt(AREA.x0 + i * CELL, AREA.z0 + j * CELL);
  }
  const gridAt = (i, j) => grid.y[clamp(j, 0, grid.h - 1) * grid.w + clamp(i, 0, grid.w - 1)];
  function quickHeight(x, z) {
    const u = (x - AREA.x0) / CELL;
    const v = (z - AREA.z0) / CELL;
    const i = Math.floor(u);
    const j = Math.floor(v);
    return (gridAt(i, j) * (1 - u + i) + gridAt(i + 1, j) * (u - i)) * (1 - v + j) + (gridAt(i, j + 1) * (1 - u + i) + gridAt(i + 1, j + 1) * (u - i)) * (v - j);
  }

  /** Her noktada hangi dokudan ne kadar var: üç RGBA resmi, on iki katman. */
  function weightMaps(theme) {
    const [spanX, spanZ] = [AREA.x1 - AREA.x0, AREA.z1 - AREA.z0];
    const scale = Math.min(8, Math.sqrt(520000 / (spanX * spanZ)));
    const width = Math.round(spanX * scale);
    const depth = Math.round(spanZ * scale);
    const maps = [0, 1, 2].map(() => new Uint8Array(width * depth * 4));
    const roads = roadSegments();
    const wooden = state.sides.map((side) => E.FACTIONS[side.faction].castle === "wood");
    const shoreSlot = theme === "magara" || theme === "lav" ? BED : SAND;
    const slots = new Float64Array(12);
    for (let j = 0; j < depth; j++) {
      const z = AREA.z0 + (j + 0.5) / scale;
      const nearRoads = roads.filter((s) => Math.min(s[1], s[3]) - 0.8 < z && Math.max(s[1], s[3]) + 0.8 > z);
      for (let i = 0; i < width; i++) {
        const x = AREA.x0 + (i + 0.5) / scale;
        const height = blend(x, z);
        const [c, r] = cellAt(x, z);
        const own = blendTypes[0];
        const fine = noise(x * 6.3, z * 6.3);
        slots.fill(0);
        let total = 0;
        const owner = inside(c, r) ? yards.get(E.id(c, r)) : undefined;
        const yard = owner === undefined ? undefined : wooden[owner] ? WOODEN : SLOT.c;
        for (let k = 0; k < 7; k++) {
          if (blendWeights[k] === 0) continue;
          const t = blendTypes[k];
          const jitter = 0.5 + noise(x * 2.7 + t.charCodeAt(0) * 3, z * 2.7);
          let w = Math.pow(blendWeights[k] * jitter, 3);
          // Kale avlusu duvarın dışına taşmaz, dışarısı da içeri girmez.
          if ("ck".includes(t)) w = yard === undefined ? 0 : w;
          else if (yard !== undefined) w *= 0.02;
          slots["ck".includes(t) ? yard ?? 6 : SLOT[t]] += w;
          total += w;
        }
        for (let k = 0; k < 12; k++) slots[k] /= total || 1;
        const cover = (slot, share) => {
          for (let k = 0; k < 12; k++) slots[k] *= 1 - share;
          slots[slot] += share;
        };
        const steep = Math.hypot(quickHeight(x + 0.2, z) - quickHeight(x - 0.2, z), quickHeight(x, z + 0.2) - quickHeight(x, z - 0.2)) / 0.4;
        if (own === "m" || own === "h") {
          const rock = smooth(0.55, 1.0, steep + (fine - 0.5) * 0.4);
          if (theme === "kis") cover(rock > 0.4 ? 2 : 0, own === "m" ? 0.9 : 0.5);
          else cover(2, rock * 0.75);
        }
        if (own === "v") {
          const d = Math.hypot(x - cellX(c), z - cellZ(c, r)) + (fine - 0.5) * 0.45;
          cover(ROAD, (1 - smooth(0.4, 0.78, d)) * 0.85);
        }
        let road = Infinity;
        for (const segment of nearRoads) road = Math.min(road, segmentDistance(x, z, segment));
        if (road < 0.7 && yard === undefined) cover(ROAD, 1 - smooth(0.2, 0.42, road + (fine - 0.5) * 0.22));
        if (own !== "s" && own !== "l") {
          cover(shoreSlot, smooth(-0.26, -0.13, height) * (1 - smooth(-0.07, 0.03, height)) * 0.9);
          cover(BED, smooth(-0.14, -0.3, height));
        }
        const at = (j * width + i) * 4;
        for (let k = 0; k < 12; k++) maps[k >> 2][at + (k & 3)] = clamp(Math.round(slots[k] * 255), 0, 255);
      }
    }
    const textures = maps.map((data) => {
      const texture = new THREE.DataTexture(data, width, depth);
      texture.magFilter = texture.minFilter = THREE.LinearFilter;
      texture.needsUpdate = true;
      return texture;
    });
    return { maps, textures, width, depth, scale };
  }

  const TREE_TONES = { yaz: "#3f6b2a", guz: "#b4602a", kis: "#8fa6ae", col: "#6f8a3c", magara: "#5a5478", lav: "#3a3230" };
  const ROCK_TONES = { yaz: "#8d867a", guz: "#8d8272", kis: "#c9d4de", col: "#a4684a", magara: "#3a363c", lav: "#2c2628" };
  /** Küçük haritanın resmi: dokuların ortalama rengi, üstünde ağaç ve dağ lekeleri. */
  function paintMinimap(layers, weights) {
    const scale = 8;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round((REGION.x1 - REGION.x0) * scale);
    canvas.height = Math.round((REGION.z1 - REGION.z0) * scale);
    const context = canvas.getContext("2d");
    const image = context.createImageData(canvas.width, canvas.height);
    const tones = layers.map(([name, r = 1, g = 1, b = 1]) => bitmaps[name].mean.map((v, k) => v * [r, g, b][k] * 1.25));
    for (let j = 0; j < canvas.height; j++) {
      for (let i = 0; i < canvas.width; i++) {
        const x = REGION.x0 + (i + 0.5) / scale;
        const z = REGION.z0 + (j + 0.5) / scale;
        const u = clamp(Math.floor((x - AREA.x0) * weights.scale), 0, weights.width - 1);
        const v = clamp(Math.floor((z - AREA.z0) * weights.scale), 0, weights.depth - 1);
        const from = (v * weights.width + u) * 4;
        const at = (j * canvas.width + i) * 4;
        const light = 1 + clamp((quickHeight(x - 0.3, z - 0.3) - quickHeight(x + 0.3, z + 0.3)) * -0.9, -0.35, 0.35);
        for (let k = 0; k < 12; k++) {
          const w = weights.maps[k >> 2][from + (k & 3)] / 255;
          if (w > 0) for (let q = 0; q < 3; q++) image.data[at + q] += w * tones[k][q] * light;
        }
        image.data[at + 3] = 255;
      }
    }
    context.putImageData(image, 0, 0);
    for (const h of E.HEXES) {
      const t = E.MAP[h];
      if (!"fmy".includes(t)) continue;
      const rand = seeded(h * 31 + 5);
      for (let i = 0; i < 7; i++) {
        const a = i * 0.9 + rand();
        const d = i ? 0.35 + rand() * 0.4 : 0;
        const x = (hexX(h) + Math.cos(a) * d - REGION.x0) * scale;
        const y = (hexZ(h) + Math.sin(a) * d - REGION.z0) * scale;
        context.fillStyle = "rgba(0,0,0,.28)";
        context.beginPath();
        context.arc(x + 1.2, y + 1.4, 2.7, 0, 7);
        context.fill();
        context.fillStyle = t === "m" ? ROCK_TONES[E.theme] : TREE_TONES[E.theme];
        context.beginPath();
        if (t === "m") {
          context.moveTo(x - 3.2, y + 2.6);
          context.lineTo(x, y - 3.8);
          context.lineTo(x + 3.2, y + 2.6);
        } else context.arc(x, y, 2.4, 0, 7);
        context.fill();
      }
    }
    return canvas;
  }

  function buildGround(theme) {
    const layers = layersOf(theme);
    const weights = weightMaps(theme);
    groundCanvas = paintMinimap(layers, weights);
    const material = new THREE.MeshLambertMaterial();
    const uniforms = {
      uLayers: { value: layerTexture(layers) },
      uTints: { value: layers.map(([, r = 1, g = 1, b = 1]) => new THREE.Vector3(r, g, b)) },
      uW0: { value: weights.textures[0] }, uW1: { value: weights.textures[1] }, uW2: { value: weights.textures[2] },
      uArea: { value: new THREE.Vector4(AREA.x0, AREA.z0, 1 / (AREA.x1 - AREA.x0), 1 / (AREA.z1 - AREA.z0)) },
    };
    material.userData.dispose = () => {
      uniforms.uLayers.value.dispose();
      weights.textures.forEach((texture) => texture.dispose());
    };
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms, F.shared);
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vWorld;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvWorld = position;");
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>
          uniform highp sampler2DArray uLayers; uniform vec3 uTints[12]; uniform sampler2D uW0, uW1, uW2; uniform vec4 uArea; varying vec3 vWorld;
          float groundRelief = 0.5;
          ${F.VEIL}`)
        .replace("#include <map_fragment>", `
          vec2 p = vWorld.xz;
          // Ağırlıkların sınırı gürültüyle kırılır: çimle toprak cetvelle ayrılmaz.
          vec2 warp = vec2(vn2(p * 3.1), vn2(p * 3.1 + 17.0)) - 0.5;
          vec2 at = (p + warp * 0.30 - uArea.xy) * uArea.zw;
          vec4 w[3]; w[0] = texture2D(uW0, at); w[1] = texture2D(uW1, at); w[2] = texture2D(uW2, at);
          vec2 uv = p * 0.40;
          // Aynı doku döndürülüp büyütülerek karışır; tekrar eden karolar göze çarpmaz.
          vec2 uv2 = mat2(0.809, 0.588, -0.588, 0.809) * p * 0.235 + 0.37;
          vec2 dx = dFdx(uv), dy = dFdy(uv), dx2 = dFdx(uv2), dy2 = dFdy(uv2);
          float broad = vn2(p * 0.42 + 5.0);
          float swap = smoothstep(0.35, 0.65, broad * 0.7 + vn2(p * 1.7) * 0.3);
          vec3 tone = vec3(0.0); float relief = 0.0; float sum = 0.0;
          for (int i = 0; i < 12; i++) {
            float share = w[i >> 2][i & 3];
            if (share < 0.02) continue;
            bool built = i == 6 || i == 7;
            vec4 a = textureGrad(uLayers, vec3(uv, float(i)), dx, dy);
            if (!built && swap > 0.01) a = mix(a, textureGrad(uLayers, vec3(uv2, float(i)), dx2, dy2), swap);
            // Yüksekte kalan taş ve ot, alçaktaki toprağın üstünde görünür.
            float k = pow(share * (0.25 + a.a), 3.0);
            tone += a.rgb * uTints[i] * k; relief += a.a * k; sum += k;
          }
          tone /= max(sum, 1e-6); relief /= max(sum, 1e-6);
          groundRelief = relief;
          tone *= 0.80 + 0.42 * vn2(p * 0.21 + 31.0);
          tone = mix(tone, tone * vec3(1.10, 1.02, 0.80), (vn2(p * 0.55 + 60.0) - 0.35) * 0.55 * w[0].x);
          // Su kenarı ıslak ve koyu durur.
          tone *= mix(0.60, 1.0, smoothstep(${(WATER - 0.02).toFixed(2)}, ${(WATER + 0.09).toFixed(2)}, vWorld.y));
          diffuseColor.rgb *= tone * 1.18;`)
        .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
          {
            vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
            vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
            float det = dot(sx, r1) * faceDirection;
            vec3 grad = sign(det) * (dFdx(groundRelief) * r1 + dFdy(groundRelief) * r2) * 0.055;
            normal = normalize(abs(det) * normal - grad);
          }`)
        .replace("#include <output_fragment>", "outgoingLight = veiled(outgoingLight, vWorld.xz);\n#include <output_fragment>");
    };
    // Ekranda olmayan parçalar çizilmesin diye zemin karolara bölünür; komşu karolar aynı köşeleri paylaşır.
    const tile = 32;
    const normal = new THREE.Vector3();
    for (let cx = 0; cx < grid.w - 1; cx += tile) {
      for (let cz = 0; cz < grid.h - 1; cz += tile) {
        const nx = Math.min(tile, grid.w - 1 - cx);
        const nz = Math.min(tile, grid.h - 1 - cz);
        const position = [];
        const normals = [];
        const index = [];
        for (let j = 0; j <= nz; j++) {
          for (let i = 0; i <= nx; i++) {
            const [gi, gj] = [cx + i, cz + j];
            position.push(AREA.x0 + gi * CELL, gridAt(gi, gj), AREA.z0 + gj * CELL);
            normal.set(gridAt(gi - 1, gj) - gridAt(gi + 1, gj), 2 * CELL, gridAt(gi, gj - 1) - gridAt(gi, gj + 1)).normalize();
            normals.push(normal.x, normal.y, normal.z);
            if (i < nx && j < nz) {
              const at = j * (nx + 1) + i;
              index.push(at, at + nx + 1, at + 1, at + 1, at + nx + 1, at + nx + 2);
            }
          }
        }
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
        geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
        geometry.setIndex(index);
        const mesh = new THREE.Mesh(geometry, material);
        mesh.receiveShadow = true;
        mesh.renderOrder = 0.5;
        tiles.push({ mesh, cx, cz, nx, nz });
        world.add(mesh);
      }
    }
    // Ufka kadar uzanan sis: kırların bittiği yer görünmez.
    const apron = new THREE.Mesh(new THREE.PlaneGeometry(500, 500).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      uniforms: { uFogTone: F.shared.uFogTone },
      vertexShader: "void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: "uniform vec3 uFogTone; void main(){ gl_FragColor = vec4(uFogTone, 1.0);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}",
    }));
    apron.position.set((AREA.x0 + AREA.x1) / 2, -1.4, (AREA.z0 + AREA.z1) / 2);
    world.add(apron);
  }

  /** Savaşta yıkılan sur: hex'in yüksekliği değişir, zemin ağının yalnız o parçası yenilenir. */
  function reshape(h, letter) {
    const [c, r] = [E.col(h), E.row(h)];
    extended[(r + RIM + 2) * extendedW + c + RIM + 2] = letter;
    const [x, z] = [hexX(h), hexZ(h)];
    const [i0, i1] = [Math.max(0, Math.floor((x - 2.4 - AREA.x0) / CELL)), Math.min(grid.w - 1, Math.ceil((x + 2.4 - AREA.x0) / CELL))];
    const [j0, j1] = [Math.max(0, Math.floor((z - 2.4 - AREA.z0) / CELL)), Math.min(grid.h - 1, Math.ceil((z + 2.4 - AREA.z0) / CELL))];
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) grid.y[j * grid.w + i] = heightAt(AREA.x0 + i * CELL, AREA.z0 + j * CELL);
    const normal = new THREE.Vector3();
    for (const { mesh, cx, cz, nx, nz } of tiles) {
      if (cx > i1 + 1 || cx + nx < i0 - 1 || cz > j1 + 1 || cz + nz < j0 - 1) continue;
      const { position, normal: normals } = mesh.geometry.attributes;
      for (let j = Math.max(0, j0 - 1 - cz); j <= Math.min(nz, j1 + 1 - cz); j++) {
        for (let i = Math.max(0, i0 - 1 - cx); i <= Math.min(nx, i1 + 1 - cx); i++) {
          const [gi, gj, at] = [cx + i, cz + j, j * (nx + 1) + i];
          position.setY(at, gridAt(gi, gj));
          normal.set(gridAt(gi - 1, gj) - gridAt(gi + 1, gj), 2 * CELL, gridAt(gi, gj - 1) - gridAt(gi, gj + 1)).normalize();
          normals.setXYZ(at, normal.x, normal.y, normal.z);
        }
      }
      position.needsUpdate = true;
      normals.needsUpdate = true;
    }
  }

  // ---------------------------------------------------------------- su ve lav

  function buildWater() {
    const scale = 6;
    const [sizeX, sizeZ] = [AREA.x1 - AREA.x0, AREA.z1 - AREA.z0];
    const width = Math.round(sizeX * scale);
    const depth = Math.round(sizeZ * scale);
    const data = new Uint8Array(width * depth * 4);
    const molten = E.MAP.includes("l");
    for (let j = 0; j < depth; j++) {
      for (let i = 0; i < width; i++) {
        const x = AREA.x0 + (i + 0.5) / scale;
        const z = AREA.z0 + (j + 0.5) / scale;
        const at = (j * width + i) * 4;
        data[at] = clamp((quickHeight(x, z) + 0.8) * 255, 0, 255);
        let heat = 0;
        if (molten) {
          blend(x, z);
          // Volkanda köprülerin altından da lav akar.
          for (let k = 0; k < 7; k++) if (blendTypes[k] === "l" || (blendTypes[k] === "b" && E.theme === "lav")) heat += blendWeights[k];
        }
        data[at + 2] = 255 * heat;
        data[at + 3] = 255;
      }
    }
    const texture = new THREE.DataTexture(data, width, depth);
    texture.magFilter = texture.minFilter = THREE.LinearFilter;
    texture.needsUpdate = true;
    const geometry = new THREE.PlaneGeometry(sizeX, sizeZ);
    geometry.rotateX(-Math.PI / 2);
    geometry.translate(AREA.x0 + sizeX / 2, WATER, AREA.z0 + sizeZ / 2);
    const NOISE = `
      float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }`;
    const place = `(vWorld.xz - vec2(${AREA.x0.toFixed(2)}, ${AREA.z0.toFixed(2)})) / vec2(${sizeX.toFixed(2)}, ${sizeZ.toFixed(2)})`;
    const vertexShader = "varying vec3 vWorld; void main(){ vWorld = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }";
    const water = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { ...F.shared, uMap: { value: texture }, uTint: { value: new THREE.Color(1, 1, 1) }, uEye: { value: new THREE.Vector3() }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uSky: { value: new THREE.Color(0.5, 0.6, 0.8) } },
      vertexShader,
      fragmentShader: `
        uniform float uTime; uniform sampler2D uMap; uniform vec3 uTint; uniform vec3 uEye; uniform vec3 uSun; uniform vec3 uSky; varying vec3 vWorld;
        ${NOISE} ${F.VEIL.replace("uniform float uTime;", "")}
        float wave(vec2 p){ return vn(p * 1.5 + vec2(uTime * 0.30, uTime * 0.17)) + 0.6 * vn(p * 3.7 - vec2(uTime * 0.27, -uTime * 0.36)) + 0.3 * vn(p * 9.0 + vec2(uTime * 0.5, -uTime * 0.4)); }
        void main(){
          vec4 info = texture2D(uMap, ${place});
          float depth = ${WATER.toFixed(2)} - (info.r - 0.8);
          if (depth < -0.01 || info.b > 0.42) discard;
          vec2 p = vWorld.xz;
          float w = wave(p);
          vec3 normal = normalize(vec3((wave(p + vec2(0.06, 0.0)) - w) * 1.5, 1.0, (wave(p + vec2(0.0, 0.06)) - w) * 1.5));
          vec3 view = normalize(uEye - vWorld);
          float glint = pow(max(dot(normal, normalize(view + normalize(uSun))), 0.0), 420.0);
          float rim = 0.05 + 0.95 * pow(1.0 - max(dot(view, normal), 0.0), 4.0);
          vec3 tone = mix(vec3(0.10, 0.34, 0.34), vec3(0.012, 0.075, 0.15), smoothstep(0.02, 0.5, depth));
          tone += vec3(0.03, 0.07, 0.07) * (w - 0.95);
          tone = mix(tone, uSky * 0.9, clamp(rim, 0.0, 0.75));
          // Kıyıya vuran köpük: ince, kopuk, gidip gelen çizgiler.
          float lap = depth + 0.022 * sin(uTime * 1.1 + w * 5.0);
          float foam = smoothstep(0.075, 0.015, lap) * smoothstep(0.42, 0.72, vn(p * 7.0 + uTime * 0.15) * 0.6 + vn(p * 17.0 - uTime * 0.2) * 0.4 + 0.12);
          foam = max(foam, 0.55 * smoothstep(0.012, 0.0, abs(lap - 0.11)) * smoothstep(0.5, 0.7, vn(p * 5.0 - uTime * 0.1)));
          tone = mix(tone, vec3(0.80, 0.88, 0.90), foam * 0.8);
          tone = tone * uTint + glint * uTint * 0.9;
          float alpha = max(mix(0.34, 0.94, smoothstep(0.0, 0.40, depth)), foam * 0.85) * smoothstep(-0.01, 0.02, depth);
          gl_FragColor = vec4(veiled(tone, p), alpha);
          #include <tonemapping_fragment>
          #include <encodings_fragment>
        }`,
    }));
    water.renderOrder = 1;
    world.add(water);
    let lava = null;
    if (molten) {
      lava = new THREE.Mesh(geometry.clone(), new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, uniforms: { ...F.shared, uMap: { value: texture } }, vertexShader,
        fragmentShader: `uniform float uTime; uniform sampler2D uMap; varying vec3 vWorld; ${NOISE} ${F.VEIL.replace("uniform float uTime;", "")}
          void main(){
            vec4 info = texture2D(uMap, ${place}); float depth = ${WATER.toFixed(2)} - (info.r - 0.8); if (depth < 0.0 || info.b < 0.3) discard;
            vec2 p = vWorld.xz + vec2(uTime * 0.05, uTime * 0.03); float a = vn(p * 1.6 + 1.5 * vn(p * 0.9 - uTime * 0.06)); float b = vn(p * 5.0 + a * 2.0 - uTime * 0.12);
            // İnce kızgın damarlar arasında soğumuş kabuk adaları.
            float flow = a * 0.62 + b * 0.38; float vein = 1.0 - smoothstep(0.0, 0.09, abs(flow - 0.43)); float crust = smoothstep(0.38, 0.54, flow);
            vec3 hot = mix(vec3(0.62, 0.075, 0.008), vec3(1.0, 0.24, 0.015), smoothstep(0.44, 0.12, flow));
            vec3 tone = mix(hot, vec3(0.075, 0.03, 0.026), crust * 0.9) + vec3(1.2, 0.34, 0.03) * vein * vein * 0.8; tone *= 0.86 + 0.14 * sin(uTime * 1.6 + a * 9.0);
            gl_FragColor = vec4(veiled(tone, vWorld.xz), smoothstep(0.0, 0.06, depth) * smoothstep(0.3, 0.45, info.b));
            #include <tonemapping_fragment>
            #include <encodings_fragment>
          }`,
      }));
      lava.renderOrder = 1;
      world.add(lava);
    }
    return { water, lava };
  }

  // ---------------------------------------------------------------- savaş sisi ve kenar

  const veil = { texture: null, data: null, base: null, hexes: null, w: 0, h: 0 };
  const VEIL_SCALE = 3;
  /** Işık örtüsü: R parlaklık (sis altındaki yer koyu), G görünürlük (keşfedilmemiş yer ve ufuk puslu). */
  function buildVeil() {
    veil.w = Math.round((AREA.x1 - AREA.x0) * VEIL_SCALE);
    veil.h = Math.round((AREA.z1 - AREA.z0) * VEIL_SCALE);
    veil.data = new Uint8Array(veil.w * veil.h * 4).fill(255);
    veil.base = new Uint8Array(veil.w * veil.h * 2);
    veil.hexes = new Int32Array(veil.w * veil.h).fill(-1);
    const right = 1.5 * (field.w - 1) + 0.9;
    const bottom = S3 * (field.h - 0.5) + 0.1;
    for (let j = 0; j < veil.h; j++) {
      for (let i = 0; i < veil.w; i++) {
        const x = AREA.x0 + (i + 0.5) / VEIL_SCALE;
        const z = AREA.z0 + (j + 0.5) / VEIL_SCALE;
        const at = j * veil.w + i;
        const [c, r] = cellAt(x, z);
        const outside = Math.hypot(Math.max(0, -0.9 - x, x - right), Math.max(0, -0.9 - z, z - bottom));
        const rim = Math.min(x - AREA.x0, AREA.x1 - x, z - AREA.z0, AREA.z1 - z);
        veil.base[at * 2] = 255 * (inside(c, r) ? 1 : 0.62 - 0.12 * smooth(0, 8, outside));
        veil.base[at * 2 + 1] = 255 * smooth(0.5, 8, rim + 2.5 * (noise(x * 0.4, z * 0.4) - 0.5));
        if (inside(c, r)) veil.hexes[at] = E.id(c, r);
      }
    }
    veil.texture?.dispose();
    veil.texture = new THREE.DataTexture(veil.data, veil.w, veil.h);
    veil.texture.magFilter = veil.texture.minFilter = THREE.LinearFilter;
    F.shared.uVeil.value = veil.texture;
    F.shared.uVeilBox.value.set(AREA.x0, AREA.z0, 1 / (AREA.x1 - AREA.x0), 1 / (AREA.z1 - AREA.z0));
    veil.key = "";
    showSight(null, null);
  }
  /** seen: o an görülen hex'ler (sis yoksa null); known: keşfedilmiş mi (örtü yoksa null). */
  function showSight(seen, known) {
    const key = `${seen ? [...seen].reduce((sum, h) => (Math.imul(sum, 31) + h) | 0, seen.size) : "-"}|${known ? E.HEXES.reduce((sum, h) => (Math.imul(sum, 31) + (known(h) ? h + 1 : 0)) | 0, 7) : "-"}`;
    if (key === veil.key) return;
    veil.key = key;
    for (let at = 0; at < veil.hexes.length; at++) {
      const h = veil.hexes[at];
      const hiddenHex = h >= 0 && known && !known(h);
      veil.data[at * 4] = veil.base[at * 2] * (h >= 0 && seen && !seen.has(h) ? 0.46 : 1);
      veil.data[at * 4 + 1] = hiddenHex ? 0 : veil.base[at * 2 + 1] * (h < 0 && known ? 0.25 : 1);
    }
    veil.texture.needsUpdate = true;
  }

  // ---------------------------------------------------------------- bitki örtüsü ve yapılar

  const TREES = {
    yaz: { broad: ["oak1", "oak2", "oak1", "birch"], needle: ["pine1", "pine2", "pine1"] }, guz: { broad: ["autumn1", "autumn2", "autumn3", "autumn1"], needle: ["autumn2", "pine2", "autumn3", "pine1"] },
    kis: { broad: ["kar_pine2", "kar_deadtree", "kar_pine1"], needle: ["kar_pine1", "kar_pine2"] }, col: { broad: ["palm", "palm", "cactus"], needle: ["palm", "cactus", "tuft_dry"] },
    lav: { broad: ["ashtree"], needle: ["ashtree", "deadtree"] }, magara: { broad: ["mushroom"], needle: ["mushroom", "deadtree"] },
  };
  const CRAGS = { yaz: ["crag1", "crag2", "crag3"], guz: ["crag1", "crag2", "crag3"], kis: ["kar_crag1", "kar_crag2", "kar_crag1"], col: ["redcrag", "redcrag2", "redcrag"], lav: ["blackcrag"], magara: ["cavecrag", "stalagmite", "cavecrag"] };
  const BOULDERS = { yaz: ["boulder1", "boulder2"], guz: ["boulder1", "boulder2"], kis: ["kar_boulder1", "boulder2"], col: ["redboulder"], lav: ["blackboulder"], magara: ["boulder2", "blackboulder"] };
  const LONE = { yaz: ["oak1", "birch"], guz: ["autumn1", "autumn3"], kis: ["kar_deadtree", "kar_pine2"], col: ["cactus"], lav: ["ashtree", "deadtree"], magara: ["stalagmite"] };
  const HILL = { yaz: ["pine2", "oak2"], guz: ["autumn2", "deadtree"], kis: ["kar_pine2", "kar_deadtree"], col: ["cactus"], lav: ["lavavent", "ashtree"], magara: ["stalagmite", "mushroom"] };
  const FLORA = { yaz: ["flower1", "flower2", "tuft2", "tuft"], guz: ["tuft_dry", "tuft_dry", "flower2"], kis: ["tuft_dry"], col: ["tuft_dry"], lav: [], magara: [] };
  const LEAFY = /oak|birch|autumn|pine|palm|reeds|tuft|flower/;
  const LOW = /tuft|flower|lily|^field$/;

  const isCastle = (h) => h >= 0 && "ck".includes(E.MAP[h]);
  // Düz tepeli hex'te köşe i, 60*i derece; kenar d ise kuzeyden saat yönünde.
  const cornerOffset = (i) => [Math.cos(i * Math.PI / 3), Math.sin(i * Math.PI / 3)];

  function buildDecor() {
    const placements = {};
    const matrix = new THREE.Matrix4();
    const rotation = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const put = (name, x, y, z, turn = 0, size = 1, tint = null) => {
      rotation.setFromAxisAngle(up, turn);
      const scale = typeof size === "number" ? new THREE.Vector3(size, size, size) : new THREE.Vector3(...size);
      matrix.compose(new THREE.Vector3(x, y, z), rotation, scale);
      (placements[name] = placements[name] || []).push({ matrix: matrix.clone(), x, z, tint, hex: spot, name });
    };
    const theme = E.theme;
    const corners = new Set();
    let spot = -1;
    const fields = new Set();

    for (let r = -RIM; r <= E.H + RIM - 1; r++) {
      for (let c = -RIM; c <= E.W + RIM - 1; c++) {
        const inMap = E.inside(c, r);
        spot = inMap ? E.id(c, r) : -1;
        const t = terrainOf(c, r);
        const cx = cellX(c);
        const cz = cellZ(c, r);
        const rand = seeded(c * 7919 + r * 104729 + 17);
        const any = (list) => list[Math.floor(rand() * list.length)];
        // Kameraya bakan (güney) yandaki parçalar alçak durur, hex'teki birimi örtmez.
        const scatter = (names, count, inner, outer, low = 0.8, high = 1.2, front = 1, sink = 0.02) => {
          const start = rand() * Math.PI * 2;
          for (let i = 0; i < count; i++) {
            const a = start + (i + rand() * 0.7) * Math.PI * 2 / count;
            const d = inner + (outer - inner) * rand();
            const x = cx + Math.cos(a) * d;
            const z = cz + Math.sin(a) * d;
            const share = inMap && Math.sin(a) > 0.3 ? front : 1;
            put(Array.isArray(names) ? any(names) : names, x, heightAt(x, z) - sink, z, rand() * 6.28, (low + (high - low) * rand()) * share);
          }
        };
        if (t === "f") {
          const kinds = TREES[theme][noise(c * 0.35, r * 0.35 + 3) + (E.H / 2 - r) * 0.02 > 0.5 ? "needle" : "broad"];
          if (inMap) scatter(kinds, theme === "col" ? 5 : 8, 0.5, 0.9, 0.6, 0.98, 0.72);
          else scatter(kinds, theme === "col" ? 3 : 5, 0.15, 0.85, 0.75, 1.15);
          if (inMap && theme !== "magara" && rand() < 0.4) scatter(BOULDERS[theme], 1, 0.35, 0.6, 0.5, 0.9);
        } else if (t === "m") {
          if (inMap) {
            scatter(CRAGS[theme], 4, 0.62, 0.86, 0.5, 0.86, 0.62, 0.12);
            scatter(BOULDERS[theme], 4, 0.35, 0.8, 0.8, 1.4);
          } else scatter(CRAGS[theme], 2, 0.1, 0.6, 1.0, 1.7, 1, 0.15);
          // Bitişik dağlar tek sıradağ gibi birleşir.
          for (const [dc, dr] of STEPS[c & 1].slice(1, 4)) {
            if (terrainOf(c + dc, r + dr) !== "m" || rand() < 0.35) continue;
            const x = (cx + cellX(c + dc)) / 2;
            const z = (cz + cellZ(c + dc, r + dr)) / 2;
            put(CRAGS[theme][Math.floor(rand() * CRAGS[theme].length)], x, heightAt(x, z) - 0.15, z, rand() * 6.28, 0.7 + rand() * 0.35);
          }
        } else if (t === "u") {
          scatter("boulder2", Math.floor(rand() * 2.4), 0.4, 0.85, 0.7, 1.2);
          if (rand() < 0.22) scatter("stalagmite", 1, 0.6, 0.8, 0.45, 0.8);
          if (rand() < 0.12) {
            scatter("crystal", 1, 0.55, 0.75, 0.7, 1.1);
            hooks.glow(cx, heightAt(cx, cz) + 0.3, cz, 0x4fc8ff, 1.7, 0.4);
          }
        } else if (t === "y") {
          scatter("mushroom", 5, 0.5, 0.84, 0.55, 1.05, 0.75);
          if (rand() < 0.4) hooks.glow(cx, heightAt(cx, cz) + 0.35, cz, 0x7f9cff, 1.6, 0.28);
        } else if (t === "l") {
          if (rand() < 0.35) scatter("blackboulder", 1, 0.3, 0.7, 0.8, 1.6);
          if (rand() < 0.3) embers.push(new THREE.Vector3(cx, WATER + 0.05, cz));
          if (inMap && rand() < 0.5) hooks.glow(cx, WATER + 0.25, cz, 0xff5410, 2.8, 0.26);
        } else if (t === "h") {
          scatter(BOULDERS[theme], 3, 0.5, 0.85, 0.8, 1.5);
          if (rand() < 0.45) scatter(HILL[theme], 1 + Math.floor(rand() * 2), 0.6, 0.82, 0.55, 0.8, 0.7);
        } else if (t === "s") {
          scatter("reeds", 7, 0.45, 0.9, 0.8, 1.35, 0.85);
          for (let i = 0; i < 5; i++) {
            const a = rand() * 6.28;
            const d = 0.3 + rand() * 0.5;
            const x = cx + Math.cos(a) * d;
            const z = cz + Math.sin(a) * d;
            if (heightAt(x, z) < WATER - 0.01) put("lily", x, WATER + 0.005, z, rand() * 6.28, 0.8 + rand() * 0.5);
          }
        } else if (t === "a") {
          if (rand() < 0.3) scatter(BOULDERS[theme], 1, 0.5, 0.8, 0.6, 1);
          if (rand() < 0.2 && !["kis", "lav", "magara"].includes(theme)) scatter(theme === "col" ? ["cactus", "palm"] : ["palm"], 1, 0.55, 0.8, 0.7, 0.95);
          if (theme === "col" && inMap && rand() < 0.012) put("dragonbones", cx, heightAt(cx, cz) - 0.03, cz, rand() * 6.28, 0.9);
        } else if (t === "d" && inMap && theme !== "lav" && theme !== "magara" && rand() < 0.035) {
          put("boat", cx + 0.2, WATER - 0.03, cz - 0.3, rand() * 6.28, 0.62);
        } else if (t === "g") {
          if (FLORA[theme].length && rand() < 0.7) scatter(FLORA[theme], 1 + Math.floor(rand() * 3), 0.25, 0.85);
          if (rand() < 0.14) scatter(BOULDERS[theme], 1, 0.55, 0.85, 0.7, 1.2);
          if (rand() < 0.10) scatter(LONE[theme], 1, 0.66, 0.84, 0.62, 0.85, 0.75);
          if (inMap && rand() < 0.045 && E.near(E.id(c, r)).every((n) => !isCastle(n))) {
            const sights = { yaz: ["ruin", "stones", "shrine", "camp"], guz: ["ruin", "stones", "camp"], kis: ["stones", "ruin", "camp"], col: ["ruin", "dragonbones"], lav: ["dragonbones", "ruin"], magara: ["ruin", "mine"] }[theme];
            put(any(sights), cx, heightAt(cx, cz - 0.5) - 0.02, cz - 0.52, (rand() - 0.5) * 0.9, 0.62);
          }
        }
        if (!inMap) continue;
        const h = E.id(c, r);
        if (t === "v") {
          put(factionAt(cx, cz).village, cx, heightAt(cx, cz) - 0.01, cz - 0.26, (rand() - 0.5) * 0.5, 1.22);
          hooks.villageGlow(cx, heightAt(cx, cz) + 0.3, cz - 0.1);
          // Köyün çevresinde tarla ve değirmen.
          if ((theme === "yaz" || theme === "guz") && factionAt(cx, cz).village !== "village_orc") {
            const open = E.near(h).filter((n) => E.MAP[n] === "g" && !fields.has(n));
            for (const n of open.slice(0, rand() < 0.6 ? 1 : 0)) {
              fields.add(n);
              put("field", hexX(n), heightAt(hexX(n), hexZ(n)) - 0.02, hexZ(n), Math.floor(rand() * 3) * Math.PI / 3, 0.8);
            }
            if (open.length > 1 && rand() < 0.4) {
              const n = open[open.length - 1];
              fields.add(n);
              put("windmill", hexX(n), heightAt(hexX(n), hexZ(n) - 0.5) - 0.02, hexZ(n) - 0.52, (rand() - 0.5) * 1.2, 0.8);
            }
          }
        }
        if (t === "r" && rand() < 0.05 && E.near(h).filter((n) => E.MAP[n] === "r").length > 2) put("signpost", cx + 0.55, heightAt(cx + 0.55, cz - 0.4), cz - 0.4, 0.4, 0.9);
        if (isCastle(h)) buildCastleEdge(h, put, corners);
        if (t === "t" || t === "q") buildRampart(h, t, put, corners);
      }
    }

    // Aynı bölgedeki aynı modeller tek çizimde; bölge ekranda değilse hiç çizilmez.
    const tone = new THREE.Color();
    for (const [name, list] of Object.entries(placements)) {
      const source = F.geometry(name);
      const regions = new Map();
      for (const placement of list) {
        const key = `${Math.floor(placement.x / 9)}|${Math.floor(placement.z / 9)}`;
        if (!regions.has(key)) regions.set(key, []);
        regions.get(key).push(placement);
      }
      for (const group of regions.values()) {
        const geometry = share(source);
        const box = new THREE.Box3();
        group.forEach((p) => box.expandByPoint(new THREE.Vector3(p.x, 0.4, p.z)));
        geometry.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
        geometry.boundingSphere.radius += 1.8;
        const mesh = new THREE.InstancedMesh(geometry, LEAFY.test(name) ? materials.leafy : materials.plain, group.length);
        // three.js bunu kapalı başlatır; açılmazsa bütün haritanın ağaçları her karede çizilir.
        mesh.frustumCulled = true;
        group.forEach((placement, i) => {
          if (placement.hex >= 0) {
            if (!pieces.has(placement.hex)) pieces.set(placement.hex, []);
            pieces.get(placement.hex).push({ mesh, index: i, matrix: placement.matrix, name });
          }
          mesh.setMatrixAt(i, placement.matrix);
          mesh.setColorAt(i, placement.tint ? tone.copy(placement.tint) : tone.setScalar(LEAFY.test(name) ? 0.84 + 0.3 * hash(placement.x * 91, placement.z * 57) : 1));
        });
        mesh.castShadow = !LOW.test(name);
        mesh.receiveShadow = true;
        mesh.userData.shared = true;
        world.add(mesh);
        if (F.index[name].lods.length > 1) {
          mesh.userData.lods = { name, sphere: geometry.boundingSphere, cache: { 0: geometry } };
          lodMeshes.push(mesh);
        }
      }
    }
  }

  /** Köprüler hazır model değildir: kopru.js her birini kendi yerine göre örer. */
  function buildBridges() {
    window.Bridges.build(E.theme, heightAt, (h, geometry) => {
      const mesh = new THREE.Mesh(geometry, materials.plain);
      mesh.position.set(hexX(h), 0, hexZ(h));
      mesh.castShadow = mesh.receiveShadow = true;
      if (!pieces.has(h)) pieces.set(h, []);
      pieces.get(h).push({ mesh, whole: true, name: "bridge" });
      world.add(mesh);
    });
  }

  /** Kaleyi saran sur: dış kenarda duvar, köşelerde kule; kapıda iki kuleli geçit. */
  function buildRampart(h, t, put, corners) {
    const keep = E.KEEPS[E.FORTS.get(h) ?? 0];
    const [cx, cz] = [hexX(h), hexZ(h)];
    if (t === "q") {
      put("gatehouse", cx, 0.08, cz, Math.atan2(cx - hexX(keep), cz - hexZ(keep)), 1);
      return;
    }
    E.NEIGHBORS[h].forEach((n, d) => {
      if (n >= 0 && (E.distance(n, keep) <= E.distance(h, keep))) return;
      const angle = -Math.PI / 2 + d * Math.PI / 3;
      put("rampart", cx + Math.cos(angle) * S3 / 2, 0.02, cz + Math.sin(angle) * S3 / 2, -(angle + Math.PI / 2), 1);
      for (const turn of [-1, 1]) {
        const [x, z] = [cx + Math.cos(angle + turn * Math.PI / 6), cz + Math.sin(angle + turn * Math.PI / 6)];
        const key = `s${Math.round(x * 8)}|${Math.round(z * 8)}`;
        if (corners.has(key)) continue;
        corners.add(key);
        if (hash(Math.round(x * 8), Math.round(z * 8)) < 0.45) put("rampart_tower", x, 0.02, z, d, 1);
      }
    });
  }

  function share(source) {
    const geometry = new THREE.BufferGeometry();
    for (const [attribute, value] of Object.entries(source.attributes)) geometry.setAttribute(attribute, value);
    geometry.setIndex(source.index);
    return geometry;
  }
  function shapeOf(info, lod) {
    if (!info.cache[lod]) {
      info.cache[lod] = share(F.geometry(info.name, lod));
      info.cache[lod].boundingSphere = info.sphere;
    }
    return info.cache[lod];
  }

  function buildCastleEdge(h, put, corners) {
    const style = E.FACTIONS[state.sides[yards.get(h)].faction];
    const wood = style.castle === "wood";
    const tint = style.tint ? color(style.tint) : null;
    const cx = hexX(h);
    const cz = hexZ(h);
    E.NEIGHBORS[h].forEach((n, d) => {
      if (isCastle(n)) return;
      const angle = -Math.PI / 2 + d * Math.PI / 3;
      const gate = n >= 0 && "rb".includes(E.MAP[n]);
      if (!gate) put(wood ? "wall_wood" : "wall_stone", cx + Math.cos(angle) * S3 / 2, 0.06, cz + Math.sin(angle) * S3 / 2, -(angle + Math.PI / 2), [1, 1.2, 1.15], tint);
    });
    for (let i = 0; i < 6; i++) {
      const [ox, oz] = cornerOffset(i);
      const x = cx + ox;
      const z = cz + oz;
      const key = `${Math.round(x * 10)}|${Math.round(z * 10)}`;
      const touching = [0, 1, 2].map((k) => cellAt(cx + ox * 1.2 + Math.cos(k * 2.094 + i * 1.047) * 0.3, cz + oz * 1.2 + Math.sin(k * 2.094 + i * 1.047) * 0.3));
      const castles = new Set([h]);
      touching.forEach(([c, r]) => { if (E.inside(c, r) && isCastle(E.id(c, r))) castles.add(E.id(c, r)); });
      if (castles.size === 2 && !corners.has(key)) {
        corners.add(key);
        put(wood ? "tower_wood" : "tower_stone", x, 0.06, z, i, wood ? [1.15, 1.05, 1.15] : [1.15, 1.35, 1.15], tint);
      }
    }
    if (E.MAP[h] === "k") {
      const side = yards.get(h);
      // İç kalenin köşesinde yüksek kule, tepesinde ve yanında sancak.
      const [tx, tz, tall] = [cx - 0.52, cz - 0.86, wood ? 1.05 * 1.55 : 1.42 * 1.3];
      const foot = heightAt(tx, tz) - 0.02;
      put(wood ? "tower_wood" : "keep_tower", tx, foot, tz, 0.3, wood ? [1.6, 1.55, 1.6] : [1.35, 1.3, 1.35], tint);
      hooks.flag(tx, foot + tall, tz, side, 0.8);
      hooks.flag(cx + 0.5, heightAt(cx + 0.5, cz - 0.66), cz - 0.66, side, 1.2);
    }
  }

  // ---------------------------------------------------------------- ot

  const GRASS = {
    yaz: { count: 30, tones: ["#6f9a3a", "#5d8a30", "#88ab4a", "#4f7a2a"], size: 1 }, guz: { count: 26, tones: ["#a8933f", "#8f8038", "#b8a050", "#8c6a30"], size: 1 },
    kis: { count: 5, tones: ["#a8a284", "#8f8c74"], size: 0.9 }, col: { count: 7, tones: ["#b3a058", "#998a48", "#c2ae6a"], size: 0.95 }, lav: { count: 3, tones: ["#6e5a44", "#5a4a3c"], size: 0.8 }, magara: { count: 4, tones: ["#4f6f5a", "#5f7f74"], size: 0.7 },
  };
  function grassClump() {
    const position = [];
    const tip = [];
    const index = [];
    const rand = seeded(77);
    for (let b = 0; b < 7; b++) {
      const a = rand() * 6.283;
      const d = 0.075 * Math.sqrt(rand());
      const [ox, oz] = [Math.cos(a) * d, Math.sin(a) * d];
      const turn = rand() * 6.283;
      const [sx, sz] = [Math.cos(turn) * 0.0085, Math.sin(turn) * 0.0085];
      const tall = 0.085 + rand() * 0.085;
      const lean = 0.02 + rand() * 0.06;
      const [lx, lz] = [Math.cos(a) * lean, Math.sin(a) * lean];
      const at = position.length / 3;
      position.push(ox - sx, -0.01, oz - sz, ox + sx, -0.01, oz + sz, ox + lx * 0.35 - sx * 0.75, tall * 0.58, oz + lz * 0.35 - sz * 0.75, ox + lx * 0.35 + sx * 0.75, tall * 0.58, oz + lz * 0.35 + sz * 0.75, ox + lx, tall, oz + lz);
      tip.push(0, 0, 0.58, 0.58, 1);
      index.push(at, at + 1, at + 3, at, at + 3, at + 2, at + 2, at + 3, at + 4);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
    geometry.setAttribute("normal", new THREE.Float32BufferAttribute(position.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    geometry.setAttribute("tip", new THREE.Float32BufferAttribute(tip, 1));
    geometry.setIndex(index);
    return geometry;
  }
  function grassMaterial() {
    const material = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, F.shared);
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nattribute float tip; uniform float uTime; varying float vTip; varying vec2 vFlat;")
        .replace("#include <begin_vertex>", `#include <begin_vertex>
          vTip = tip; vec3 root = instanceMatrix[3].xyz;
          float gust = sin(uTime * 1.5 + root.x * 0.55 + root.z * 0.35) * 0.6 + sin(uTime * 3.3 + root.x * 1.9 - root.z) * 0.4;
          transformed.x += tip * tip * (0.016 + 0.030 * gust); transformed.z += tip * tip * 0.012 * sin(uTime * 2.1 + root.x * 2.3);
          vFlat = root.xz;`);
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>\nvarying float vTip; varying vec2 vFlat; ${F.VEIL}`)
        .replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb *= mix(0.42, 1.18, vTip);")
        .replace("#include <normal_fragment_begin>", "float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 geometryNormal = normal;")
        .replace("#include <output_fragment>", "outgoingLight = veiled(outgoingLight, vFlat);\n#include <output_fragment>");
    };
    return material;
  }
  function buildGrass() {
    const kind = GRASS[E.theme];
    const clump = grassClump();
    const material = grassMaterial();
    const regions = new Map();
    const tones = kind.tones.map(color);
    const share = { g: 1, h: 0.55, f: 0.6, v: 0.3, s: 0.7, a: 0.05, r: 0.55, u: 0.5, y: 0.8, m: 0.12 };
    const reachOut = 4;
    for (let r = -reachOut; r < E.H + reachOut; r++) {
      for (let c = -reachOut; c < E.W + reachOut; c++) {
        const t = terrainOf(c, r);
        if (!share[t]) continue;
        const rand = seeded(c * 6151 + r * 3079 + 5);
        const count = Math.round(kind.count * share[t] * (E.inside(c, r) ? 1 : 0.5));
        for (let i = 0; i < count; i++) {
          const x = cellX(c) + (rand() - 0.5) * 1.9;
          const z = cellZ(c, r) + (rand() - 0.5) * 1.75;
          const y = quickHeight(x, z);
          // Otlar öbek öbek; yolda, kıyıda ve taşın üstünde bitmez.
          if (y < WATER + 0.07 || noise(x * 0.9 + 3, z * 0.9) < 0.32) continue;
          if (t === "r" && Math.hypot(x - cellX(c), z - cellZ(c, r)) < 0.62) continue;
          if (t === "v" && Math.hypot(x - cellX(c), z - cellZ(c, r)) < 0.7) continue;
          const [hc, hr] = cellAt(x, z);
          if ("ckb".includes(terrainOf(hc, hr))) continue;
          const key = `${Math.floor(x / 10)}|${Math.floor(z / 10)}`;
          if (!regions.has(key)) regions.set(key, []);
          regions.get(key).push([x, y, z, rand() * 6.283, kind.size * (0.75 + rand() * 0.75) * (0.7 + 0.7 * noise(x * 0.5, z * 0.5 + 8)), tones[Math.floor(rand() * tones.length)], 0.82 + rand() * 0.4]);
        }
      }
    }
    const matrix = new THREE.Matrix4();
    const spin = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const tone = new THREE.Color();
    for (const list of regions.values()) {
      const geometry = clump.clone();
      const box = new THREE.Box3();
      list.forEach(([x, y, z]) => box.expandByPoint(new THREE.Vector3(x, y, z)));
      geometry.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
      geometry.boundingSphere.radius += 0.3;
      const mesh = new THREE.InstancedMesh(geometry, material, list.length);
      mesh.frustumCulled = true;
      mesh.receiveShadow = true;
      // Sıra karıştırılır ki uzaktan bakınca yalnız bir kısmı çizilebilsin.
      const order = seeded(list.length);
      const spots_ = [];
      list.map((item) => [order(), item]).sort((a, b) => a[0] - b[0]).forEach(([, [x, y, z, turn, size, base, light]], i) => {
        mesh.setMatrixAt(i, matrix.compose(new THREE.Vector3(x, y, z), spin.setFromAxisAngle(up, turn), new THREE.Vector3(size, size * 1.05, size)));
        mesh.setColorAt(i, tone.copy(base).multiplyScalar(light));
        spots_.push([x, z]);
      });
      mesh.userData.spots = spots_;
      mesh.userData.full = list.length;
      grassMeshes.push(mesh);
      world.add(mesh);
    }
  }
  /** Uzaklaştıkça ot seyrelir. */
  let grassShare = 1;
  let grassAway = 15;
  function setGrass(share) {
    grassShare = share;
    thinGrass(grassAway);
  }
  function thinGrass(distance) {
    grassAway = distance;
    const portion = clamp((27 - distance) / 13, 0.22, 1) * grassShare;
    for (const mesh of grassMeshes) {
      mesh.count = Math.ceil(mesh.userData.full * portion);
      mesh.visible = mesh.count > 0;
    }
  }

  // ---------------------------------------------------------------- kuruluş

  const materials = { plain: null, leafy: null };

  /** Haritayı kurar. group: sahneye eklenmiş boş küme; hooks: bayrak ve ışıma için view.js'in işlevleri. */
  function build(newState, group, callbacks) {
    state = newState;
    world = group;
    hooks = callbacks;
    Object.assign(field, { map: E.MAP, w: E.W, h: E.H });
    REGION.x1 = 1.5 * (E.W - 1) + 3.6;
    REGION.z1 = S3 * (E.H - 0.5) + 2.2;
    Object.assign(AREA, { x0: -1.5 * RIM - 0.5, z0: -S3 * (RIM - 1), x1: 1.5 * (E.W - 1 + RIM) + 0.5, z1: S3 * (E.H - 1 + RIM - 1) + 0.8 });
    lodMeshes.length = 0;
    grassMeshes.length = 0;
    embers.length = 0;
    tiles.length = 0;
    pieces.clear();
    materials.plain = materials.plain || F.sceneryMaterial();
    materials.leafy = materials.leafy || F.sceneryMaterial(true);
    F.shared.uCloud.value = E.theme === "magara" ? 0 : 0.3;
    extendMap();
    measureYards();
    measure();
    buildGround(E.theme);
    const { water, lava } = buildWater();
    buildVeil();
    buildDecor();
    buildBridges();
    buildGrass();
    return { water, lava };
  }

  window.World = {
    WATER, REGION, AREA, init, build, showSight, thinGrass, setGrass, shapeOf, lodMeshes, grassMeshes, embers, materials, pieces, reshape,
    hash, noise, fbm, clamp, smooth, seeded, color, cellX, cellZ, hexX, hexZ, cellAt, terrainOf, heightAt, sideAt, factionAt, cornerOffset,
    groundCanvas: () => groundCanvas,
  };
})();
