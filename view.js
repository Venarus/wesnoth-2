// 3D sahne: arazi, su, isik, birimler ve canlandirmalar (three.js r147).
(function () {
  "use strict";

  const E = window.Engine;
  const F = window.Figures;
  const FX = window.VFX;
  const S3 = Math.sqrt(3);
  const WATER = -0.12;
  const REGION = { x0: -3.6, z0: -3.6, x1: 30, z1: 25 };
  const field = { map: [], w: 0, h: 0 };
  const shared = F.shared;
  let world = null;

  const HEIGHT = { l: -0.34, u: 0.06, y: 0.08, d: -0.72, w: -0.36, b: -0.36, s: -0.1, a: 0.0, g: 0.08, r: 0.08, v: 0.08, f: 0.12, h: 0.42, m: 0.82, c: 0.2, k: 0.34 };
  const ROUGH = { l: 0.05, u: 0.07, y: 0.05, d: 0.03, w: 0.05, b: 0.04, s: 0.08, a: 0.03, g: 0.05, r: 0.02, v: 0.02, f: 0.07, h: 0.17, m: 0.4, c: 0, k: 0 };

  const LIGHT = [
    { sun: "#ffc79a", power: 0.95, dir: [10, 6, 4], sky: "#b7b6dd", ground: "#5a4a48", fill: 0.62, night: 0.25, water: 0.75 },
    { sun: "#fff1d6", power: 1.04, dir: [7, 12, 6], sky: "#cfe2ff", ground: "#6d6b48", fill: 0.55, night: 0, water: 1 },
    { sun: "#ffe4b0", power: 1.04, dir: [-6, 12, 7], sky: "#cbdcf5", ground: "#75694a", fill: 0.53, night: 0, water: 1 },
    { sun: "#ff8d55", power: 0.95, dir: [-11, 5.5, 4], sky: "#9a84b8", ground: "#573d42", fill: 0.56, night: 0.45, water: 0.66 },
    { sun: "#8eb0ff", power: 0.56, dir: [-5, 11, 7], sky: "#5a75bd", ground: "#232c4e", fill: 0.82, night: 1, water: 0.4 },
    { sun: "#86a6ff", power: 0.5, dir: [6, 11, 6], sky: "#526cb2", ground: "#1f2746", fill: 0.78, night: 1, water: 0.36 },
    { sun: "#a9b8d8", power: 0.42, dir: [3, 12, 5], sky: "#5f6d94", ground: "#2e2a38", fill: 0.72, night: 0.9, water: 0.5 },
  ];

  let renderer, scene, camera, sun, hemisphere, clock;
  let staticMaterial, water, lava, overlay, hoverRing, pathGroup, glowTexture, sky;
  let state = null;
  const units = new Map();
  const flags = new Map();
  const tweens = new Set();
  const particles = [];
  const villageGlows = [];
  const waving = [];
  const cam = { x: 8, z: 12, dist: 17, yaw: 0, wantX: 8, wantZ: 12, wantDist: 17, wantYaw: 0, pitch: 0.93, wantPitch: 0.93 };
  let lightNow = null;
  let lightFrom = null;
  let lightTo = LIGHT[0];
  let lightBlend = 1;
  let time = 0;
  let groundCanvas = null;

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

  function terrainOf(c, r) {
    if (c >= 0 && c < field.w && r >= 0 && r < field.h - (c & 1)) return field.map[r * field.w + c];
    const cc = clamp(c, 0, field.w - 1);
    const t = field.map[clamp(r, 0, field.h - 1 - (cc & 1)) * field.w + cc];
    return "vckrb".includes(t) ? (E.theme === "magara" ? "u" : "g") : t;
  }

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

  function standY(h) {
    return E.MAP[h] === "b" ? 0.16 : heightAt(hexX(h), hexZ(h));
  }

  const flies = (typeId) => E.MOVETYPE[E.TYPES[typeId].move].flies;

  /** Birimin o noktada ayağının (ya da kanadının) altındaki yükseklik. */
  function groundFor(typeId, x, z, onBridge) {
    if (flies(typeId)) return Math.max(heightAt(x, z), WATER) + (E.TYPES[typeId].race === "undead" ? 0.05 : 0.3);
    if (onBridge) return 0.16;
    return Math.max(heightAt(x, z), WATER - (E.TYPES[typeId].move === "swimmer" ? 0.22 : 0.5));
  }

  function standPoint(h, typeId) {
    const shift = E.MAP[h] === "v" ? 0.24 : 0;
    return new THREE.Vector3(hexX(h), groundFor(typeId, hexX(h), hexZ(h), E.MAP[h] === "b"), hexZ(h) + shift);
  }

  const color = (hex) => new THREE.Color().setStyle(hex).convertSRGBToLinear();

  // ---------------------------------------------------------------- modeller

  let skyDome = null;
  const banners = new Map();
  /** Taraf rengindeki bayrak kumaşı için malzeme. */
  function bannerMaterial(tone) {
    if (!banners.has(tone)) {
      const material = F.sceneryMaterial();
      material.userData.own.uTeam.value.copy(color(tone));
      banners.set(tone, material);
    }
    return banners.get(tone);
  }
  const solid = (name, lod = 0) => F.geometry(name, lod);
  /** Ağaç ve taşlar için ayrıntı düzeyi kameranın uzaklığına bağlıdır. */
  const sceneryLod = () => (cam.dist < 8.5 ? 0 : cam.dist < 15.5 ? 1 : 2);
  let shownLod = -1;

  // ---------------------------------------------------------------- arazi

  const GROUND = {
    g: [[104, 146, 60], [136, 172, 78]], r: [[104, 146, 60], [136, 172, 78]], f: [[66, 98, 46], [88, 118, 54]],
    h: [[140, 146, 76], [164, 138, 88]], m: [[128, 120, 110], [156, 148, 138]], w: [[150, 142, 98], [116, 126, 88]],
    b: [[150, 142, 98], [116, 126, 88]], d: [[62, 88, 88], [50, 74, 80]], s: [[88, 100, 52], [70, 84, 50]],
    a: [[224, 204, 144], [208, 184, 122]], u: [[104, 96, 90], [82, 76, 74]], y: [[92, 80, 98], [74, 88, 80]], l: [[52, 34, 28], [36, 26, 24]], v: [[112, 146, 66], [140, 164, 80]], c: [[150, 146, 136], [134, 129, 120]], k: [[166, 160, 148], [148, 142, 132]],
  };
  const GROUND_THEMES = {
    yaz: GROUND,
    guz: { ...GROUND, g: [[150, 136, 62], [176, 146, 74]], r: [[150, 136, 62], [176, 146, 74]], f: [[128, 92, 44], [156, 108, 50]], h: [[158, 132, 74], [170, 122, 78]], v: [[150, 134, 68], [166, 142, 76]], s: [[104, 98, 52], [82, 80, 48]] },
    kis: { ...GROUND, g: [[214, 224, 236], [236, 242, 248]], r: [[214, 224, 236], [236, 242, 248]], f: [[186, 200, 212], [206, 218, 228]], h: [[204, 212, 222], [172, 178, 188]], m: [[138, 144, 156], [212, 220, 232]], s: [[146, 164, 168], [118, 138, 146]], a: [[204, 216, 228], [186, 202, 216]], v: [[208, 218, 230], [226, 234, 242]], w: [[150, 170, 184], [120, 144, 162]] },
    magara: { ...GROUND, g: [[96, 92, 80], [82, 84, 74]], r: [[104, 96, 90], [82, 76, 74]], f: [[70, 78, 62], [58, 66, 54]], h: [[92, 82, 78], [74, 66, 66]], m: [[66, 60, 62], [50, 46, 50]], v: [[110, 98, 84], [92, 84, 74]], a: [[128, 112, 90], [106, 94, 78]], s: [[70, 82, 66], [54, 66, 58]] },
    lav: { ...GROUND, g: [[86, 74, 68], [70, 60, 56]], r: [[86, 74, 68], [70, 60, 56]], f: [[74, 64, 52], [58, 50, 44]], h: [[96, 70, 58], [74, 54, 48]], m: [[58, 50, 50], [44, 38, 40]], a: [[104, 90, 80], [84, 74, 68]], v: [[100, 84, 72], [84, 70, 62]], s: [[72, 66, 52], [56, 52, 44]] },
    col: { ...GROUND, g: [[192, 170, 98], [172, 156, 84]], r: [[192, 170, 98], [172, 156, 84]], f: [[146, 146, 76], [126, 130, 66]], h: [[200, 146, 92], [176, 118, 74]], m: [[166, 112, 80], [196, 146, 108]], a: [[232, 206, 146], [218, 186, 122]], v: [[190, 164, 102], [204, 178, 116]], s: [[126, 130, 70], [104, 112, 62]] },
  };
  const WOOD_FLOOR = [[142, 114, 80], [122, 96, 66]];
  /** Haritanın bu noktası hangi ordunun toprağı: iki orduluda yarı yarıya, kalabalıkta en yakın kale. */
  function sideAt(x, z) {
    if (state.sides.length <= 2) return x < 0.75 * (field.w - 1) ? 0 : 1;
    let best = 0;
    let nearest = Infinity;
    state.sides.forEach((_, side) => {
      const keep = E.homeKeep(state, side);
      const away = (hexX(keep) - x) ** 2 + (hexZ(keep) - z) ** 2;
      if (away < nearest) {
        nearest = away;
        best = side;
      }
    });
    return best;
  }
  const factionAt = (x, z) => E.FACTIONS[state.sides[sideAt(x, z)].faction];

  function roadSegments() {
    const segments = [];
    const isRoad = (h) => "rb".includes(E.MAP[h]);
    for (const h of E.HEXES) {
      if (!isRoad(h)) continue;
      for (const n of E.near(h)) {
        if (isRoad(n) ? n > h : "cv".includes(E.MAP[n])) {
          segments.push([hexX(h), hexZ(h), hexX(n), hexZ(n)]);
        }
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

  function edgeFade(x, z) {
    const right = 1.5 * (E.W - 1) + 0.8;
    const bottom = S3 * (E.H - 1) + 0.6;
    const outside = Math.hypot(Math.max(0, -0.8 - x, x - right), Math.max(0, -0.6 - z, z - bottom));
    return 1 - smooth(0.1, 2.3, outside);
  }

  function paintGround() {
    const area = (REGION.x1 - REGION.x0) * (REGION.z1 - REGION.z0);
    const scale = Math.min(32, Math.sqrt(2.1e6 / area));
    const width = Math.round((REGION.x1 - REGION.x0) * scale);
    const depth = Math.round((REGION.z1 - REGION.z0) * scale);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = depth;
    const context = canvas.getContext("2d");
    const image = context.createImageData(width, depth);
    const roads = roadSegments();
    const palette = GROUND_THEMES[E.theme];
    const wooden = state.sides.map((side) => E.FACTIONS[side.faction].castle === "wood");
    const winter = E.theme === "kis";
    const gloomy = E.theme === "magara" || E.theme === "lav";
    const soilTone = winter ? [150, 136, 122] : gloomy ? [128, 112, 98] : [178, 146, 98];
    const sandTone = winter ? [188, 206, 218] : gloomy ? [58, 46, 42] : [206, 188, 134];
    const rgb = [0, 0, 0];
    for (let j = 0; j < depth; j++) {
      const z = REGION.z0 + (j + 0.5) / scale;
      const nearRoads = roads.filter((s) => Math.min(s[1], s[3]) - 0.8 < z && Math.max(s[1], s[3]) + 0.8 > z);
      for (let i = 0; i < width; i++) {
        const x = REGION.x0 + (i + 0.5) / scale;
        const height = blend(x, z);
        const broad = noise(x * 0.7 + 11, z * 0.7 + 5);
        const fine = noise(x * 7, z * 7);
        const grain = hash(i, j);
        rgb[0] = rgb[1] = rgb[2] = 0;
        let total = 0;
        for (let k = 0; k < 7; k++) {
          if (blendWeights[k] === 0) continue;
          const t = blendTypes[k];
          const jitter = 0.55 + 0.9 * noise(x * 3.1 + t.charCodeAt(0) * 3, z * 3.1);
          const w = Math.pow(blendWeights[k] * jitter, 3);
          const pair = (t === "c" || t === "k") && wooden[sideAt(x, z)] ? WOOD_FLOOR : palette[t];
          const mix = broad * 0.65 + fine * 0.35;
          for (let q = 0; q < 3; q++) rgb[q] += w * (pair[0][q] + (pair[1][q] - pair[0][q]) * mix);
          total += w;
        }
        for (let q = 0; q < 3; q++) rgb[q] /= total;

        const own = blendTypes[0];
        if ((own === "c" || own === "k") && !wooden[sideAt(x, z)]) {
          const rowIndex = Math.floor(z * 5);
          const u = x * 3.2 + (rowIndex & 1) * 0.5;
          const joint = Math.min(u - Math.floor(u), (z * 5 - rowIndex) * 0.8);
          const shade = joint < 0.1 ? 0.68 : 0.88 + 0.24 * hash(Math.floor(u), rowIndex);
          for (let q = 0; q < 3; q++) rgb[q] *= shade;
        }
        if (own === "v") {
          const [c, r] = cellAt(x, z);
          const d = Math.hypot(x - cellX(c), z - cellZ(c, r)) + (fine - 0.5) * 0.35;
          const dirt = 1 - smooth(0.45, 0.78, d);
          const soil = [156, 128, 86];
          for (let q = 0; q < 3; q++) rgb[q] += (soil[q] - rgb[q]) * dirt * 0.85;
        }
        let road = Infinity;
        for (const segment of nearRoads) road = Math.min(road, segmentDistance(x, z, segment));
        if (road < 0.6) {
          const cover = 1 - smooth(0.2, 0.38, road + (fine - 0.5) * 0.16);
          const rut = 1 - 0.16 * smooth(0.05, 0, Math.abs(road - 0.13));
          const soil = soilTone;
          for (let q = 0; q < 3; q++) rgb[q] += (soil[q] * rut - rgb[q]) * cover * 0.92;
        }
        const shore = smooth(-0.24, -0.13, height) * (1 - smooth(-0.06, 0.03, height));
        if (shore > 0 && own !== "s") {
          const sand = sandTone;
          for (let q = 0; q < 3; q++) rgb[q] += (sand[q] - rgb[q]) * shore * 0.8;
        }
        // Lavın kıyısı kızarır.
        let heat = 0;
        for (let k = 0; k < 7; k++) if (blendTypes[k] === "l") heat += blendWeights[k];
        if (heat > 0.02) {
          const glow = smooth(0.06, 0.5, heat + (fine - 0.5) * 0.2);
          rgb[0] += (210 - rgb[0]) * glow * 0.75;
          rgb[1] += (72 - rgb[1]) * glow * 0.75;
          rgb[2] += (20 - rgb[2]) * glow * 0.75;
        }
        const light = (0.93 + 0.14 * grain) * (0.9 + 0.2 * fine) * edgeFade(x, z);
        const at = (j * width + i) * 4;
        image.data[at] = rgb[0] * light;
        image.data[at + 1] = rgb[1] * light;
        image.data[at + 2] = rgb[2] * light;
        image.data[at + 3] = 255;
      }
    }
    context.putImageData(image, 0, 0);
    return canvas;
  }

  /** Yakından bakınca zemini dokulu gösteren, tekrar eden küçük gürültü dokusu. */
  function makeDetailTexture() {
    const size = 256;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const context = canvas.getContext("2d");
    const image = context.createImageData(size, size);
    const tiled = (x, y, cells) => {
      const wrap = (v) => ((v % cells) + cells) % cells;
      const u = x / size * cells;
      const v = y / size * cells;
      const ix = Math.floor(u);
      const iy = Math.floor(v);
      const fx = smooth(0, 1, u - ix);
      const fy = smooth(0, 1, v - iy);
      const at = (i, j) => hash(wrap(i) + cells * 31, wrap(j) + 77);
      return (at(ix, iy) * (1 - fx) + at(ix + 1, iy) * fx) * (1 - fy) + (at(ix, iy + 1) * (1 - fx) + at(ix + 1, iy + 1) * fx) * fy;
    };
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const value = 0.45 * tiled(x, y, 40) + 0.35 * tiled(x, y, 90) + 0.2 * hash(x, y);
        const at = (y * size + x) * 4;
        image.data[at] = image.data[at + 1] = image.data[at + 2] = value * 255;
        image.data[at + 3] = 255;
      }
    }
    context.putImageData(image, 0, 0);
    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    return texture;
  }

  function buildGround() {
    groundCanvas = paintGround();
    const texture = new THREE.CanvasTexture(groundCanvas);
    texture.encoding = THREE.sRGBEncoding;
    texture.anisotropy = 2;
    const sizeX = REGION.x1 - REGION.x0;
    const sizeZ = REGION.z1 - REGION.z0;
    const material = new THREE.MeshLambertMaterial({ map: texture });
    const detail = makeDetailTexture();
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uDetail = { value: detail };
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform sampler2D uDetail;")
        .replace("#include <map_fragment>", `#include <map_fragment>
          diffuseColor.rgb *= 0.72 + 0.56 * texture2D(uDetail, vUv * vec2(${(sizeX / 3.2).toFixed(2)}, ${(sizeZ / 3.2).toFixed(2)})).r;`);
    };
    // Görünmeyen parçalar çizilmesin diye zemin 6x5 karoya bölünür.
    const columns = 6;
    const lines = 5;
    const steps = [Math.round(sizeX / columns / 0.2), Math.round(sizeZ / lines / 0.2)];
    for (let cx = 0; cx < columns; cx++) {
      for (let cz = 0; cz < lines; cz++) {
        const position = [];
        const normal = [];
        const uv = [];
        const index = [];
        for (let j = 0; j <= steps[1]; j++) {
          for (let i = 0; i <= steps[0]; i++) {
            const u = (cx + i / steps[0]) / columns;
            const v = (cz + j / steps[1]) / lines;
            const x = REGION.x0 + u * sizeX;
            const z = REGION.z0 + v * sizeZ;
            position.push(x, heightAt(x, z), z);
            const slope = new THREE.Vector3(heightAt(x - 0.08, z) - heightAt(x + 0.08, z), 0.16, heightAt(x, z - 0.08) - heightAt(x, z + 0.08)).normalize();
            normal.push(slope.x, slope.y, slope.z);
            uv.push(u, 1 - v);
            if (i < steps[0] && j < steps[1]) {
              const at = j * (steps[0] + 1) + i;
              index.push(at, at + steps[0] + 1, at + 1, at + 1, at + steps[0] + 1, at + steps[0] + 2);
            }
          }
        }
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
        geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
        geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
        geometry.setIndex(index);
        const mesh = new THREE.Mesh(geometry, material);
        mesh.receiveShadow = true;
        mesh.renderOrder = 0.5;
        world.add(mesh);
      }
    }
  }

  function buildWater() {
    const scale = 10;
    const width = Math.round((REGION.x1 - REGION.x0) * scale);
    const depth = Math.round((REGION.z1 - REGION.z0) * scale);
    const data = new Uint8Array(width * depth * 4);
    for (let j = 0; j < depth; j++) {
      for (let i = 0; i < width; i++) {
        const x = REGION.x0 + (i + 0.5) / scale;
        const z = REGION.z0 + (j + 0.5) / scale;
        const at = (j * width + i) * 4;
        const ground = heightAt(x, z);
        blend(x, z);
        data[at] = clamp((ground + 0.8) * 255, 0, 255);
        data[at + 1] = 255 * edgeFade(x, z);
        let molten = 0;
        for (let k = 0; k < 7; k++) if (blendTypes[k] === "l") molten += blendWeights[k];
        data[at + 2] = 255 * molten;
        data[at + 3] = 255;
      }
    }
    const texture = new THREE.DataTexture(data, width, depth);
    texture.magFilter = texture.minFilter = THREE.LinearFilter;
    texture.needsUpdate = true;
    const sizeX = REGION.x1 - REGION.x0;
    const sizeZ = REGION.z1 - REGION.z0;
    const geometry = new THREE.PlaneGeometry(sizeX, sizeZ);
    geometry.rotateX(-Math.PI / 2);
    geometry.translate(REGION.x0 + sizeX / 2, WATER, REGION.z0 + sizeZ / 2);
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uTime: { value: 0 }, uMap: { value: texture }, uTint: { value: new THREE.Color(1, 1, 1) }, uEye: { value: new THREE.Vector3() }, uSun: { value: new THREE.Vector3(0, 1, 0) } },
      vertexShader: "varying vec3 vWorld; void main(){ vWorld = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `
        uniform float uTime; uniform sampler2D uMap; uniform vec3 uTint; uniform vec3 uEye; uniform vec3 uSun; varying vec3 vWorld;
        float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
          return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
        float wave(vec2 p){ return vn(p * 2.2 + vec2(uTime * 0.35, uTime * 0.2)) + 0.6 * vn(p * 5.0 - vec2(uTime * 0.3, -uTime * 0.45)); }
        void main(){
          vec2 uv = (vWorld.xz - vec2(${REGION.x0.toFixed(2)}, ${REGION.z0.toFixed(2)})) / vec2(${sizeX.toFixed(2)}, ${sizeZ.toFixed(2)});
          vec4 info = texture2D(uMap, uv);
          float depth = ${WATER.toFixed(2)} - (info.r - 0.8);
          if (depth < -0.01 || info.b > 0.42) discard;
          vec2 p = vWorld.xz;
          float w = wave(p);
          vec3 normal = normalize(vec3((wave(p + vec2(0.05, 0.0)) - w) * 1.6, 1.0, (wave(p + vec2(0.0, 0.05)) - w) * 1.6));
          vec3 view = normalize(uEye - vWorld);
          float glint = pow(max(dot(normal, normalize(view + normalize(uSun))), 0.0), 90.0);
          float rim = pow(1.0 - max(dot(view, normal), 0.0), 3.0);
          vec3 tone = mix(vec3(0.12, 0.42, 0.46), vec3(0.015, 0.09, 0.2), smoothstep(0.02, 0.5, depth));
          tone += vec3(0.05, 0.09, 0.1) * (w - 0.8) + rim * vec3(0.18, 0.26, 0.32);
          float foam = smoothstep(0.085, 0.02, depth + 0.035 * sin(uTime * 1.3 + w * 6.0)) * smoothstep(0.3, 0.75, vn(p * 9.0 + uTime * 0.2) + 0.25);
          tone = mix(tone, vec3(0.85, 0.93, 0.95), foam * 0.75);
          tone = tone * uTint + glint * uTint * 0.9;
          float alpha = max(mix(0.5, 0.93, smoothstep(0.0, 0.42, depth)), foam * 0.8) * smoothstep(-0.01, 0.02, depth);
          gl_FragColor = vec4(tone * info.g, alpha);
          #include <tonemapping_fragment>
          #include <encodings_fragment>
        }`,
    });
    water = new THREE.Mesh(geometry, material);
    water.renderOrder = 1;
    world.add(water);
    lava = null;
    if (E.MAP.includes("l")) {
      lava = new THREE.Mesh(geometry.clone(), new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, uniforms: { uTime: { value: 0 }, uMap: { value: texture } },
        vertexShader: "varying vec3 vWorld; void main(){ vWorld = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
        fragmentShader: `uniform float uTime; uniform sampler2D uMap; varying vec3 vWorld;
          float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
          float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
          void main(){ vec2 uv = (vWorld.xz - vec2(${REGION.x0.toFixed(2)}, ${REGION.z0.toFixed(2)})) / vec2(${sizeX.toFixed(2)}, ${sizeZ.toFixed(2)});
            vec4 info = texture2D(uMap, uv); float depth = ${WATER.toFixed(2)} - (info.r - 0.8); if (depth < 0.0 || info.b < 0.3) discard;
            vec2 p = vWorld.xz + vec2(uTime * 0.05, uTime * 0.03); float a = vn(p * 1.6 + 1.5 * vn(p * 0.9 - uTime * 0.06)); float b = vn(p * 5.0 + a * 2.0 - uTime * 0.12);
            // Ince kizgin damarlar arasinda sogumus kabuk adalari.
            float flow = a * 0.62 + b * 0.38; float vein = 1.0 - smoothstep(0.0, 0.09, abs(flow - 0.43)); float crust = smoothstep(0.38, 0.54, flow);
            vec3 hot = mix(vec3(0.62, 0.075, 0.008), vec3(1.0, 0.24, 0.015), smoothstep(0.44, 0.12, flow));
            vec3 tone = mix(hot, vec3(0.075, 0.03, 0.026), crust * 0.9) + vec3(1.2, 0.34, 0.03) * vein * vein * 0.8; tone *= 0.86 + 0.14 * sin(uTime * 1.6 + a * 9.0);
            gl_FragColor = vec4(tone * info.g, smoothstep(0.0, 0.06, depth) * smoothstep(0.3, 0.45, info.b));
            #include <tonemapping_fragment>
            #include <encodings_fragment>
          }`,
      }));
      lava.renderOrder = 1;
      world.add(lava);
    }
  }

  function buildDecor() {
    const placements = {};
    const matrix = new THREE.Matrix4();
    const rotation = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const put = (name, x, y, z, turn = 0, size = 1, tint = null) => {
      rotation.setFromAxisAngle(up, turn);
      matrix.compose(new THREE.Vector3(x, y, z), rotation, new THREE.Vector3(size, size, size));
      (placements[name] = placements[name] || []).push({ matrix: matrix.clone(), fade: edgeFade(x, z), x, z, tint });
    };
    const isCastle = (h) => h >= 0 && "ck".includes(E.MAP[h]);
    const theme = E.theme;
    const barren = theme === "lav" || theme === "magara";
    const tufts = barren ? ["boulder2"] : theme === "kis" || theme === "col" ? ["tuft", "boulder2"] : ["tuft", "tuft", "flower1", "flower2"];

    for (let r = -2; r <= E.H + 1; r++) {
      for (let c = -2; c <= E.W + 1; c++) {
        const inMap = E.inside(c, r);
        const t = terrainOf(c, r);
        const cx = cellX(c);
        const cz = cellZ(c, r);
        const rand = seeded(c * 7919 + r * 104729 + 17);
        const scatter = (name, count, inner, outer, sizeMin = 0.8, sizeMax = 1.2) => {
          const start = rand() * Math.PI * 2;
          for (let i = 0; i < count; i++) {
            const a = start + (i + rand() * 0.7) * Math.PI * 2 / count;
            const d = inner + (outer - inner) * rand();
            const x = cx + Math.cos(a) * d;
            const z = cz + Math.sin(a) * d;
            const chosen = Array.isArray(name) ? name[Math.floor(rand() * name.length)] : name;
            put(chosen, x, heightAt(x, z) - 0.02, z, rand() * 6.28, sizeMin + (sizeMax - sizeMin) * rand());
          }
        };
        if (t === "f") {
          const conifer = noise(c * 0.35, r * 0.35 + 3) + (E.H / 2 - r) * 0.03 > 0.5;
          const kinds = { yaz: conifer ? ["pine1", "pine2", "pine1"] : ["oak1", "oak1", "oak2", "pine2"], guz: ["oak2", "oak2", "oak1", "deadtree", "pine2"], kis: ["kar_pine1", "kar_pine2", "kar_deadtree", "kar_pine1"], col: ["palm", "palm", "cactus"], lav: ["deadtree", "deadtree", "boulder1"], magara: ["mushroom", "deadtree"] }[theme];
          scatter(kinds, theme === "col" ? 5 : 7, 0.52, 0.86, 0.62, 0.95);
        } else if (t === "m") {
          const crags = { kis: ["kar_crag1", "kar_crag2"], col: ["redcrag"], lav: ["redcrag", "stalagmite"], magara: ["stalagmite", "stalagmite", "crag2"] }[theme] || ["crag1", "crag2"];
          scatter(crags, 5, 0.55, 0.82, 0.75, 1.15);
          scatter(theme === "kis" ? "kar_boulder1" : ["boulder1", "boulder2"], 3, 0.4, 0.8);
        } else if (t === "u") {
          scatter("boulder2", Math.floor(rand() * 2.4), 0.4, 0.85, 0.7, 1.2);
          if (rand() < 0.2) scatter("stalagmite", 1, 0.6, 0.8, 0.45, 0.75);
          if (rand() < 0.1) {
            scatter("crystal", 1, 0.55, 0.75, 0.7, 1.0);
            addGlow(cx, heightAt(cx, cz) + 0.3, cz, 0x4fc8ff, 1.7, 0.4);
          }
        } else if (t === "y") {
          scatter("mushroom", 5, 0.5, 0.84, 0.55, 1.0);
          if (rand() < 0.4) addGlow(cx, heightAt(cx, cz) + 0.35, cz, 0x7f9cff, 1.6, 0.28);
        } else if (t === "l") {
          if (rand() < 0.35) scatter("boulder1", 1, 0.3, 0.7, 0.6, 1);
          if (rand() < 0.3) embers.push(new THREE.Vector3(cx, WATER + 0.05, cz));
          if (inMap && rand() < 0.5) addGlow(cx, WATER + 0.25, cz, 0xff5410, 2.8, 0.26);
        } else if (t === "h") {
          scatter(["boulder1", "boulder2"], 2, 0.5, 0.8, 0.7, 1.2);
          if (!barren) scatter("tuft", 4, 0.3, 0.8);
          if (rand() < 0.4) scatter({ yaz: ["pine2", "oak1"], guz: ["oak2", "deadtree"], kis: ["kar_pine2", "kar_deadtree"], col: ["cactus"], lav: ["lavavent", "deadtree"], magara: ["stalagmite", "mushroom"] }[theme], 1, 0.6, 0.78, 0.6, 0.8);
        } else if (t === "g" || t === "r") {
          if (t === "g") scatter(tufts, (barren ? -1 : theme === "kis" ? 0 : 2) + Math.floor(rand() * 3), 0.2, 0.85, barren ? 0.5 : 0.8, barren ? 0.9 : 1.2);
          if (t === "g" && rand() < 0.12) scatter("boulder2", 1, 0.5, 0.75);
          if (t === "g" && inMap && rand() < 0.02) scatter(rand() < 0.5 ? "ruin" : "stones", 1, 0.05, 0.1, 0.9, 1);
          if (t === "g" && rand() < 0.08) scatter({ yaz: "oak1", guz: "oak2", kis: "kar_deadtree", col: "cactus", lav: "deadtree", magara: "stalagmite" }[theme], 1, 0.6, 0.75, 0.7, 0.85);
        } else if (t === "s") {
          scatter("reeds", 5, 0.45, 0.85, 0.8, 1.2);
          for (let i = 0; i < 4; i++) {
            const a = rand() * 6.28;
            const d = 0.3 + rand() * 0.5;
            const x = cx + Math.cos(a) * d;
            const z = cz + Math.sin(a) * d;
            if (heightAt(x, z) < WATER - 0.01) put("lily", x, WATER + 0.005, z, rand() * 6.28, 0.8 + rand() * 0.5);
          }
        } else if (t === "a") {
          if (rand() < 0.3) scatter("boulder2", 1, 0.5, 0.8, 0.6, 1);
          if (rand() < 0.16 && !["kis", "lav", "magara"].includes(theme)) scatter(theme === "col" ? "cactus" : "palm", 1, 0.5, 0.75, 0.7, 0.9);
        }
        if (!inMap) continue;
        const h = E.id(c, r);
        if (t === "v") {
          put(factionAt(cx, cz).village, cx, heightAt(cx, cz) - 0.01, cz - 0.12, 0, 0.98);
          addVillageGlow(cx, heightAt(cx, cz) + 0.3, cz - 0.1);
        }
        if (t === "b") put("bridge", cx, 0.02, cz, bridgeAngle(h), 1);
        if (isCastle(h)) buildCastleEdge(h, put, isCastle);
      }
    }

    // Aynı bölgedeki aynı modeller tek çizimde; bölge ekranda değilse hiç çizilmez.
    const tone = new THREE.Color();
    for (const [name, list] of Object.entries(placements)) {
      const source = solid(name);
      const regions = new Map();
      for (const placement of list) {
        const key = `${Math.floor(placement.x / 9)}|${Math.floor(placement.z / 9)}`;
        if (!regions.has(key)) regions.set(key, []);
        regions.get(key).push(placement);
      }
      for (const group of regions.values()) {
        const geometry = new THREE.BufferGeometry();
        for (const [attribute, value] of Object.entries(source.attributes)) geometry.setAttribute(attribute, value);
        geometry.setIndex(source.index);
        const box = new THREE.Box3();
        group.forEach((p) => box.expandByPoint(new THREE.Vector3(p.x, 0.4, p.z)));
        geometry.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
        geometry.boundingSphere.radius += 1.6;
        const mesh = new THREE.InstancedMesh(geometry, staticMaterial, group.length);
        // three.js bunu kapalı başlatır; açılmazsa bütün haritanın ağaçları her karede çizilir.
        mesh.frustumCulled = true;
        group.forEach((placement, i) => {
          mesh.setMatrixAt(i, placement.matrix);
          mesh.setColorAt(i, tone.copy(placement.tint || WHITE).multiplyScalar(placement.fade));
        });
        mesh.castShadow = !/tuft|flower|lily/.test(name);
        mesh.receiveShadow = true;
        mesh.userData.lods = F.index[name].lods.length > 1 ? { name, sphere: geometry.boundingSphere, cache: { 0: geometry } } : null;
        world.add(mesh);
      }
    }
    shownLod = -1;
  }

  function sceneryShape(info, lod) {
    if (!info.cache[lod]) {
      const source = solid(info.name, lod);
      const geometry = new THREE.BufferGeometry();
      for (const [attribute, value] of Object.entries(source.attributes)) geometry.setAttribute(attribute, value);
      geometry.setIndex(source.index);
      geometry.boundingSphere = info.sphere;
      info.cache[lod] = geometry;
    }
    return info.cache[lod];
  }
  /** Yakındaki ağaç ve kayalar ayrıntılı, ekranın uzak kenarındakiler sade çizilir. */
  function refreshSceneryLod() {
    const lod = sceneryLod();
    const spot = `${lod}|${Math.round(cam.x / 2)}|${Math.round(cam.z / 2)}|${Math.round(cam.dist)}`;
    if (spot === shownLod) return;
    shownLod = spot;
    for (const mesh of world.children) {
      const info = mesh.userData.lods;
      if (!info) continue;
      const away = camera.position.distanceTo(info.sphere.center) - info.sphere.radius;
      mesh.geometry = sceneryShape(info, Math.min(2, lod + (away > cam.dist * 0.95 ? 1 : 0)));
    }
  }
  /** Gölgeler en sade modellerle çizilir: göz farkı görmez, ekran kartının işi yarıya iner. */
  function cheapShadows() {
    const draw = renderer.shadowMap.render;
    renderer.shadowMap.render = (...args) => {
      if (!renderer.shadowMap.needsUpdate) return;
      const kept = [];
      const swap = (mesh, geometry) => {
        if (mesh.geometry === geometry) return;
        kept.push([mesh, mesh.geometry]);
        mesh.geometry = geometry;
      };
      for (const mesh of world.children) if (mesh.userData.lods) swap(mesh, sceneryShape(mesh.userData.lods, 2));
      if (cam.dist > 7) for (const view of units.values()) swap(view.model, F.geometry(view.key, 1));
      draw.apply(renderer.shadowMap, args);
      for (const [mesh, geometry] of kept) mesh.geometry = geometry;
    };
  }
  const embers = [];
  const WHITE = new THREE.Color(1, 1, 1);

  /** Köprü, yolun geldiği iki komşu arasındaki doğrultuya döner. */
  function bridgeAngle(h) {
    const ends = E.near(h).filter((n) => "rbckv".includes(E.MAP[n]));
    let best = null;
    let longest = 0;
    for (const a of ends) {
      for (const b of ends) {
        const length = Math.hypot(hexX(a) - hexX(b), hexZ(a) - hexZ(b)) - ("b".includes(E.MAP[a]) + "b".includes(E.MAP[b])) * 0.4;
        if (length > longest) {
          longest = length;
          best = [a, b];
        }
      }
    }
    if (!best) return 0;
    return -Math.atan2(hexZ(best[1]) - hexZ(best[0]), hexX(best[1]) - hexX(best[0]));
  }

  // Düz tepeli hex'te köşe i, 60*i derece; kenar d ise kuzeyden saat yönünde.
  const cornerOffset = (i) => [Math.cos(i * Math.PI / 3), Math.sin(i * Math.PI / 3)];
  const builtCorners = new Set();

  function buildCastleEdge(h, put, isCastle) {
    const style = factionAt(hexX(h), hexZ(h));
    const orc = style.castle === "wood";
    const tint = style.tint ? color(style.tint) : null;
    const cx = hexX(h);
    const cz = hexZ(h);
    E.NEIGHBORS[h].forEach((n, d) => {
      if (isCastle(n)) return;
      const angle = -Math.PI / 2 + d * Math.PI / 3;
      const ex = cx + Math.cos(angle) * S3 / 2;
      const ez = cz + Math.sin(angle) * S3 / 2;
      const gate = n >= 0 && E.MAP[n] === "r";
      if (!gate) put(orc ? "wall_wood" : "wall_stone", ex, 0.06, ez, -(angle + Math.PI / 2), 1, tint);
    });
    for (let i = 0; i < 6; i++) {
      const [ox, oz] = cornerOffset(i);
      const x = cx + ox;
      const z = cz + oz;
      const key = `${Math.round(x * 10)}|${Math.round(z * 10)}`;
      const touching = [0, 1, 2].map((k) => cellAt(cx + ox * 1.2 + Math.cos(k * 2.094 + i * 1.047) * 0.3, cz + oz * 1.2 + Math.sin(k * 2.094 + i * 1.047) * 0.3));
      const castles = new Set([h]);
      touching.forEach(([c, r]) => {
        if (E.inside(c, r) && isCastle(E.id(c, r))) castles.add(E.id(c, r));
      });
      if (castles.size === 2 && !builtCorners.has(key)) {
        builtCorners.add(key);
        put(orc ? "tower_wood" : "tower_stone", x, 0.1, z, i, 1.05, tint);
      }
    }
    if (E.MAP[h] === "k") {
      const side = sideAt(hexX(h), hexZ(h));
      for (const i of [4, 5]) {
        const [ox, oz] = cornerOffset(i);
        addFlag(cx + ox * 0.78, heightAt(cx + ox * 0.78, cz + oz * 0.78), cz + oz * 0.78, side, 1.15);
      }
    }
  }

  function addFlag(x, y, z, side, size = 0.9) {
    const group = new THREE.Group();
    const pole = new THREE.Mesh(solid("flag"), staticMaterial);
    const cloth = new THREE.Mesh(solid("flag_cloth"), bannerMaterial(state.sides[side].color));
    cloth.position.set(0, 0.88, 0);
    pole.castShadow = true;
    cloth.castShadow = true;
    group.add(pole, cloth);
    group.position.set(x, y, z);
    group.scale.setScalar(size);
    group.userData.wave = { cloth, phase: x * 1.7 + z };
    waving.push(group.userData.wave);
    world.add(group);
    return group;
  }

  /** Kristal, mantar ve lav için sürekli ışıma. */
  function addGlow(x, y, z, tone, size, opacity) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture, color: tone, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity }));
    sprite.position.set(x, y, z);
    sprite.scale.setScalar(size);
    world.add(sprite);
  }

  function addVillageGlow(x, y, z) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTexture, color: 0xffa94d, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0,
    }));
    sprite.position.set(x, y, z);
    sprite.scale.setScalar(2.1);
    world.add(sprite);
    villageGlows.push(sprite);
  }

  // ---------------------------------------------------------------- hex katmanı

  const N = 3;
  const PER_HEX = 6 * N * N * 3;
  let overlayIndex;
  let overlaySource;

  function surface(x, z, h) {
    if (E.MAP[h] === "b") return Math.max(heightAt(x, z), 0.13);
    return Math.max(heightAt(x, z), WATER + 0.01);
  }

  function buildOverlay() {
    const count = E.HEXES.length * PER_HEX;
    const position = new Float32Array(count * 3);
    const edge = new Float32Array(count);
    overlayIndex = new Map();
    let v = 0;
    const lines = [];
    for (const h of E.HEXES) {
      overlayIndex.set(h, v);
      const cx = hexX(h);
      const cz = hexZ(h);
      for (let s = 0; s < 6; s++) {
        const [ax, az] = cornerOffset(s);
        const [bx, bz] = cornerOffset(s + 1);
        const point = (i, j) => {
          const a = i / N;
          const b = j / N;
          const x = cx + (ax * a + bx * b) * 0.985;
          const z = cz + (az * a + bz * b) * 0.985;
          position[v * 3] = x;
          position[v * 3 + 1] = surface(x, z, h) + 0.05;
          position[v * 3 + 2] = z;
          edge[v] = 1 - (a + b);
          v += 1;
        };
        for (let i = 0; i < N; i++) {
          for (let j = 0; j < N - i; j++) {
            point(i, j);
            point(i, j + 1);
            point(i + 1, j);
            if (j < N - i - 1) {
              point(i + 1, j);
              point(i, j + 1);
              point(i + 1, j + 1);
            }
          }
        }
        const steps = 4;
        for (let i = 0; i < steps; i++) {
          for (const t of [i / steps, (i + 1) / steps]) {
            const x = cx + ax + (bx - ax) * t;
            const z = cz + az + (bz - az) * t;
            lines.push(x, surface(x, z, h) + 0.03, z);
          }
        }
      }
    }
    const geometry = new THREE.BufferGeometry();
    overlaySource = { position, edge };
    geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    geometry.setAttribute("edge", new THREE.BufferAttribute(new Float32Array(count), 1));
    geometry.setDrawRange(0, 0);
    geometry.setAttribute("tint", new THREE.BufferAttribute(new Float32Array(count * 4), 4));
    geometry.setAttribute("border", new THREE.BufferAttribute(new Float32Array(count), 1));
    overlay = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      uniforms: { uTime: { value: 0 } },
      vertexShader: "attribute float edge; attribute vec4 tint; attribute float border; varying float vEdge; varying vec4 vTint; varying float vBorder; void main(){ vEdge = edge; vTint = tint; vBorder = border; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: "uniform float uTime; varying float vEdge; varying vec4 vTint; varying float vBorder; void main(){ if (vTint.a + vBorder < 0.004) discard; float line = smoothstep(0.13, 0.05, vEdge) * vBorder; float glow = smoothstep(0.5, 0.0, vEdge) * vBorder * (0.28 + 0.12 * sin(uTime * 3.0)); gl_FragColor = vec4(vTint.rgb, clamp(vTint.a + line * 0.85 + glow, 0.0, 1.0)); }",
    }));
    overlay.frustumCulled = false;
    overlay.renderOrder = 2;
    world.add(overlay);

    const grid = new THREE.LineSegments(
      new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(lines, 3)),
      new THREE.LineBasicMaterial({ color: 0x0b1208, transparent: true, opacity: 0.2, depthWrite: false }));
    grid.renderOrder = 2;
    grid.visible = View.showGrid;
    world.add(grid);
    View.grid = grid;

    hoverRing = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: 0.9, depthWrite: false }));
    hoverRing.renderOrder = 3;
    hoverRing.visible = false;
    world.add(hoverRing);
    pathGroup = new THREE.Group();
    world.add(pathGroup);
  }

  /** entries: Map hex -> {color: "#rrggbb", fill: 0..1, border: 0..1} */
  function setOverlay(entries) {
    const { position, edge, tint, border } = overlay.geometry.attributes;
    const tone = new THREE.Color();
    let v = 0;
    for (const [h, entry] of entries) {
      const start = overlayIndex.get(h);
      if (start === undefined) continue;
      tone.setStyle(entry.color);
      position.array.set(overlaySource.position.subarray(start * 3, (start + PER_HEX) * 3), v * 3);
      edge.array.set(overlaySource.edge.subarray(start, start + PER_HEX), v);
      for (let end = v + PER_HEX; v < end; v++) {
        tint.array[v * 4] = tone.r;
        tint.array[v * 4 + 1] = tone.g;
        tint.array[v * 4 + 2] = tone.b;
        tint.array[v * 4 + 3] = entry.fill || 0;
        border.array[v] = entry.border || 0;
      }
    }
    overlay.geometry.setDrawRange(0, v);
    for (const attribute of [position, edge, tint, border]) {
      attribute.updateRange.count = v * attribute.itemSize;
      attribute.needsUpdate = v > 0;
    }
  }

  function setHover(h) {
    hoverRing.visible = h !== null;
    if (h === null) return;
    const cx = hexX(h);
    const cz = hexZ(h);
    const points = [];
    const steps = 5;
    for (let s = 0; s < 6; s++) {
      const [ax, az] = cornerOffset(s);
      const [bx, bz] = cornerOffset(s + 1);
      for (let i = 0; i < steps; i++) {
        const quad = [];
        for (const t of [i / steps, (i + 1) / steps]) {
          for (const k of [0.93, 0.98]) {
            const x = cx + (ax + (bx - ax) * t) * k;
            const z = cz + (az + (bz - az) * t) * k;
            quad.push([x, surface(x, z, h) + 0.05, z]);
          }
        }
        points.push(...quad[0], ...quad[1], ...quad[2], ...quad[2], ...quad[1], ...quad[3]);
      }
    }
    hoverRing.geometry.dispose();
    hoverRing.geometry = new THREE.BufferGeometry();
    hoverRing.geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
    hoverRing.material.side = THREE.DoubleSide;
  }

  const stepGeometry = new THREE.SphereGeometry(0.075, 10, 8);
  const stepMaterial = new THREE.MeshBasicMaterial({ color: 0xfff3c4 });
  function setPath(path) {
    pathGroup.clear();
    if (!path) return;
    for (let i = 1; i < path.length; i++) {
      for (const t of [0.34, 0.67, 1]) {
        const x = hexX(path[i - 1]) + (hexX(path[i]) - hexX(path[i - 1])) * t;
        const z = hexZ(path[i - 1]) + (hexZ(path[i]) - hexZ(path[i - 1])) * t;
        const dot = new THREE.Mesh(stepGeometry, stepMaterial);
        dot.position.set(x, surface(x, z, path[i]) + 0.07, z);
        dot.scale.set(1, 0.45, 1).multiplyScalar(t === 1 ? 1.7 : 1);
        pathGroup.add(dot);
      }
    }
  }

  // ---------------------------------------------------------------- birimler

  function makeUnitView(unit) {
    const type = E.TYPES[unit.type];
    const material = F.heroMaterial(color(state.sides[unit.side].color));
    const { mesh: body, parts } = F.build(type.model, material, 1);
    if (type.tint) material.userData.own.uTeam.value.copy(color(type.tint));
    const mounted = Boolean(parts.mhead) && Boolean(parts.legL);
    const giant = type.race === "monster";
    body.scale.setScalar(giant ? 1.05 : (mounted ? 1.12 : 1.2) * (1 + Math.max(0, type.level - 1) * 0.07));
    if (parts.elite && type.level < 2) parts.elite.scale.setScalar(0.0001);
    const figure = new THREE.Group();
    figure.add(body);
    const root = new THREE.Group();
    root.add(figure);

    // Wesnoth'taki gibi: yarı saydam taraf renginde zemin ve parlak kenar.
    const team = color(state.sides[unit.side].color);
    const ring = new THREE.Group();
    const disc = (geometry, opacity) => {
      const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: team, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
      mesh.renderOrder = 3;
      ring.add(mesh);
    };
    disc(DISC, 0.32);
    disc(RIM, 0.95);
    if (giant) ring.scale.setScalar(1.7);
    ring.position.y = 0.05;
    root.add(ring);

    const canvas = document.createElement("canvas");
    canvas.width = 96;
    canvas.height = 128;
    const texture = new THREE.CanvasTexture(canvas);
    texture.encoding = THREE.sRGBEncoding;
    texture.generateMipmaps = false;
    texture.minFilter = THREE.LinearFilter;
    const badge = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
    badge.center.set(0.86, 0.02);
    badge.scale.set(0.93, 1.24, 1);
    badge.position.y = 0.1;
    badge.renderOrder = 10;
    root.add(badge);

    scene.add(root);
    // Herkes haritanın ortasına, yani düşmana bakar.
    const homeX = hexX(E.homeKeep(state, unit.side) ?? unit.hex);
    const facing = homeX < 0.75 * (E.W - 1) ? Math.PI / 2 - 0.45 : -Math.PI / 2 + 0.45;
    return {
      id: unit.id, type: unit.type, side: unit.side, root, figure, model: body, key: type.model, giant, own: material.userData.own, parts, material, ring, canvas, texture, badge, mounted,
      flying: flies(unit.type), hover: type.race === "undead" && flies(unit.type),
      home: facing, facing, wantFacing: facing, phase: Math.random() * 6, walking: 0, stride: 0, pose: null, flash: 0, signature: "",
    };
  }
  const DISC = new THREE.CircleGeometry(0.5, 32).rotateX(-Math.PI / 2);
  const RIM = new THREE.RingGeometry(0.46, 0.53, 40).rotateX(-Math.PI / 2);

  function drawBadge(view, unit) {
    view.lastUnit = { ...unit };
    const isTurn = state.side === unit.side;
    view.material.color.setRGB(...(unit.poisoned ? [0.72, 1.05, 0.6] : unit.fury ? [1.2, 1.02, 0.78] : [1, 1, 1]));
    view.own.uCold.value = unit.slowed ? 1 : 0;
    view.poisoned = unit.poisoned;
    const veiled = E.isHidden(state, unit);
    view.material.transparent = veiled;
    view.material.opacity = veiled ? 0.55 : 1;
    const signature = [unit.hp, unit.maxHp, unit.xp, unit.xpMax, unit.moves, unit.attacksLeft, isTurn, unit.poisoned, unit.slowed, unit.relic, unit.leader, unit.level].join();
    if (signature === view.signature) return;
    view.signature = signature;
    const g = view.canvas.getContext("2d");
    g.clearRect(0, 0, 96, 128);
    const ratio = clamp(unit.hp / unit.maxHp, 0, 1);
    const barHeight = clamp(40 + unit.maxHp * 0.55, 54, 92);
    const bottom = 124;
    const bar = (x, width, share, fill) => {
      g.fillStyle = "rgba(8,10,14,0.85)";
      g.fillRect(x - 2, bottom - barHeight - 2, width + 4, barHeight + 4);
      g.fillStyle = fill;
      g.fillRect(x, bottom - barHeight * share, width, barHeight * share);
    };
    bar(12, 10, ratio, ratio > 0.6 ? "#4fd04a" : ratio > 0.33 ? "#f0c533" : "#e8402e");
    const xpShare = clamp(unit.xp / unit.xpMax, 0, 1);
    if (unit.xp > 0) bar(27, 6, xpShare, unit.xpMax - unit.xp <= 8 ? "#ffffff" : "#59a6ff");
    const top = bottom - barHeight - 14;
    g.beginPath();
    g.arc(17, top, 8, 0, 7);
    const spent = unit.moves <= 0 && unit.attacksLeft <= 0;
    g.fillStyle = !isTurn ? "#8b93a1" : spent ? "#e23b2e" : unit.moves >= unit.mp ? "#48d745" : "#f2cb35";
    g.fill();
    g.lineWidth = 2.5;
    g.strokeStyle = "#0a0c10";
    g.stroke();
    if (unit.leader) {
      g.fillStyle = "#ffd34d";
      g.strokeStyle = "#5b3b06";
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(31, top + 8);
      g.lineTo(29, top - 8);
      g.lineTo(36, top - 2);
      g.lineTo(41, top - 11);
      g.lineTo(46, top - 2);
      g.lineTo(53, top - 8);
      g.lineTo(51, top + 8);
      g.closePath();
      g.fill();
      g.stroke();
    } else if (unit.level > 1) {
      g.fillStyle = "#ffd34d";
      for (let i = 0; i < unit.level - 1; i++) {
        g.beginPath();
        g.arc(34 + i * 11, top, 4, 0, 7);
        g.fill();
      }
    }
    if (unit.poisoned) {
      g.fillStyle = "#8be04a";
      g.strokeStyle = "#16300a";
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(44, 84);
      g.quadraticCurveTo(56, 100, 44, 106);
      g.quadraticCurveTo(32, 100, 44, 84);
      g.fill();
      g.stroke();
    }
    const icon = unit.relic ? E.RELICS[unit.relic].icon : "";
    if (icon) {
      g.font = "19px 'Segoe UI Emoji', sans-serif";
      g.fillText(icon, 37, 122);
    }
    view.texture.needsUpdate = true;
  }

  function disposeView(view) {
    scene.remove(view.root);
    view.texture.dispose();
    view.badge.material.dispose();
    view.material.dispose();
    view.model.skeleton.dispose();
    view.ring.children.forEach((mesh) => mesh.material.dispose());
    units.delete(view.id);
  }

  /** Ekrandaki birimleri duruma eşitler. seen: görünen hex'ler (sis yoksa null). */
  let lastSight = [null, null];
  function sync(newState, viewer = null, seen = null) {
    state = newState;
    lastSight = [viewer, seen];
    const alive = new Set(state.units.map((u) => u.id));
    for (const view of [...units.values()]) if (!alive.has(view.id)) disposeView(view);
    for (const unit of state.units) {
      let view = units.get(unit.id);
      if (view && (view.type !== unit.type || view.side !== unit.side)) {
        const { facing, wantFacing } = view;
        disposeView(view);
        view = makeUnitView(unit);
        view.facing = facing;
        view.wantFacing = wantFacing;
        units.set(unit.id, view);
      } else if (!view) {
        view = makeUnitView(unit);
        units.set(unit.id, view);
      }
      view.root.position.copy(standPoint(unit.hex, unit.type));
      view.root.visible = E.isVisible(state, unit, viewer, seen);
      view.ring.position.y = view.flying ? Math.max(heightAt(hexX(unit.hex), hexZ(unit.hex)), WATER) - view.root.position.y + 0.05 : Math.max(0, WATER - view.root.position.y) + 0.05;
      drawBadge(view, unit);
    }
    for (const [h, owner] of Object.entries(state.villages)) setVillageFlag(Number(h), owner);
    for (const [h, group] of [...chests]) {
      if (!state.chests[h]) {
        world.remove(group);
        chests.delete(h);
      }
    }
    for (const h of Object.keys(state.chests).map(Number)) {
      if (chests.has(h)) continue;
      const group = new THREE.Group();
      const box = new THREE.Mesh(solid("chest"), staticMaterial);
      box.castShadow = true;
      const shine = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture, color: 0x7fe6ff, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.45 }));
      shine.position.y = 0.25;
      group.add(box, shine);
      group.position.set(hexX(h), Math.max(heightAt(hexX(h), hexZ(h)), WATER - 0.05), hexZ(h));
      group.rotation.y = 0.5;
      group.scale.setScalar(1.15);
      world.add(group);
      chests.set(h, group);
    }
  }
  const chests = new Map();
  let goalMark = null;
  function markGoal() {
    if (goalMark) world.remove(goalMark);
    goalMark = null;
    const zone = state.goal.zone;
    if (!zone) return;
    goalMark = new THREE.Group();
    for (const h of zone) {
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 2.8, 6, 1, true), new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime: F.shared.uTime },
        vertexShader: "varying float vY; void main(){ vY = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
        fragmentShader: "uniform float uTime; varying float vY; void main(){ gl_FragColor = vec4(1.0, 0.82, 0.35, pow(1.0 - vY, 2.4) * (0.62 + 0.16 * sin(uTime * 3.0))); }",
      }));
      mesh.rotation.y = Math.PI / 6;
      mesh.position.set(hexX(h), Math.max(heightAt(hexX(h), hexZ(h)), WATER) + 1.38, hexZ(h));
      goalMark.add(mesh);
    }
    world.add(goalMark);
  }

  function setVillageFlag(h, owner) {
    const known = flags.get(h);
    if (known && known.owner === owner) return;
    if (known) {
      world.remove(known.group);
      waving.splice(waving.indexOf(known.group.userData.wave), 1);
    }
    flags.delete(h);
    if (owner < 0) return;
    flags.set(h, { owner, group: addFlag(hexX(h) + 0.2, heightAt(hexX(h), hexZ(h)), hexZ(h) - 0.2, owner, 1.05) });
  }

  const pose = F.pose;
  function animateUnit(view, dt) {
    if (!view.root.visible) return;
    // Uzaktaki birimler sade modele geçer.
    const near = View.close || cam.dist < 9.5;
    const wanted = F.geometry(view.key, near ? 0 : 1);
    if (view.model.geometry !== wanted) view.model.geometry = wanted;
    const p = view.parts;
    const t = time * 1.7 + view.phase;
    const turn = Math.atan2(Math.sin(view.wantFacing - view.facing), Math.cos(view.wantFacing - view.facing));
    view.facing += turn * Math.min(1, dt * 10);
    view.figure.rotation.y = view.facing;
    view.stride += (view.walking - view.stride) * Math.min(1, dt * 12);
    const walk = view.stride;
    const step = Math.sin(time * 11);
    const other = Math.cos(time * 11);
    const breathe = Math.sin(t);
    const o = view.pose || NO_POSE;
    const lean = o.lean || 0;
    pose(p.hips, 0, 0, 0);
    if (p.legL && !p.mbody) p.hips.position.y = p.hips.home.y - 0.012 * (1 - walk) * (1 + breathe) * 0.5 + walk * 0.03 * Math.abs(other) - (o.crouch || 0);
    pose(p.chest, 0.018 * breathe + lean + walk * 0.10, (o.twist || 0) + walk * step * 0.10, 0);
    pose(p.head, -0.02 * breathe - lean * 0.6 + (o.nod || 0), 0.16 * Math.sin(t * 0.31) * (1 - walk) - (o.twist || 0) * 0.6, 0);
    pose(p.armR, 0.03 * breathe + (o.armR || 0) + walk * step * 0.32, 0, (o.outR || 0));
    pose(p.armL, -0.03 * breathe + (o.armL || 0) - walk * step * 0.32, 0, (o.outL || 0));
    pose(p.foreR, 0.02 * breathe + (o.foreR || 0));
    pose(p.foreL, (o.foreL || 0) - 0.02 * breathe);
    pose(p.handR, o.handR || 0);
    pose(p.handL, o.handL || 0);
    pose(p.cape, 0.03 + 0.04 * Math.sin(t * 1.3) + walk * (0.42 + 0.1 * other) + (o.lunge || 0) * 0.4, 0, 0.03 * Math.sin(t * 0.9));
    if (p.wingL) {
      const rate = view.key === "bat" ? 13 : 6.5;
      const beat = time * (walk > 0.5 || view.flying === "high" ? rate : rate * 0.45) + view.phase;
      const flap = Math.sin(beat) * (0.22 + walk * 0.4) + (o.wing || 0);
      const tip = Math.sin(beat - 0.9) * (0.16 + walk * 0.3);
      pose(p.wingL, 0, -0.18, flap);
      pose(p.wingR, 0, 0.18, -flap);
      pose(p.wingL2, 0, 0, tip);
      pose(p.wingR2, 0, 0, -tip);
    }
    view.figure.position.y = view.flying ? 0.05 * Math.sin(time * 2.1 + view.phase) : 0;
    if (p.mbody) {
      const gallop = time * (view.key === "caravan" ? 7 : 12.5);
      const swing = (view.flying ? 0.25 : view.key === "scorpion" || view.key === "crab" ? 0.3 : 0.62) * walk;
      const rear = o.rear || 0;
      p.mbody.position.y = p.mbody.home.y + walk * 0.035 * Math.abs(Math.sin(gallop));
      pose(p.mbody, walk * 0.05 * Math.sin(gallop) + rear);
      const leg = (name, offset, lift) => {
        const a = Math.sin(gallop + offset);
        pose(p[name], swing * a + lift);
        pose(p[`${name}2`], swing * 1.3 * Math.max(0, Math.cos(gallop + offset)) + Math.abs(lift) * 0.8);
      };
      leg("mFL", 0, rear * 1.6);
      leg("mFR", 0.7, rear * 1.3);
      leg("mBL", 2.7, -rear);
      leg("mBR", 3.4, -rear);
      pose(p.mneck, 0.03 * breathe + walk * 0.10 * Math.sin(gallop + 1) + (o.bite || 0));
      pose(p.mhead, -0.03 * breathe + (o.bite || 0) * 0.8);
      if (p.wheelF) {
        view.roll = (view.roll || 0) + dt * walk * 5;
        pose(p.wheelF, view.roll);
        pose(p.wheelB, view.roll);
      }
    }
    if (p.legL && !p.mbody) {
      pose(p.legL, walk * step * 0.62 + (o.legL || 0));
      pose(p.legR, -walk * step * 0.62 + (o.legR || 0));
      pose(p.shinL, walk * Math.max(0, other) * 0.95 + (o.shinL || 0));
      pose(p.shinR, walk * Math.max(0, -other) * 0.95 + (o.shinR || 0));
    }
    if (p.tail) {
      const sway = 0.14 * Math.sin(t * 0.8) + walk * 0.22 * Math.sin(time * 7);
      pose(p.tail, 0.05 * breathe + (o.tail || 0), sway + (o.whip || 0));
      pose(p.tail2, 0.06 * Math.sin(t - 0.8) + (o.sting || 0), sway * 1.5 + (o.whip || 0) * 1.4);
    }
    if (view.flash > 0) {
      view.flash = Math.max(0, view.flash - dt * 4);
      const tone = view.flashColor || RED;
      view.material.emissive.setRGB(tone[0] * view.flash * 0.3, tone[1] * view.flash * 0.3, tone[2] * view.flash * 0.3);
    }
    aura(view, dt);
  }
  const NO_POSE = {};
  const RED = [1, 0.1, 0.05];

  /** Kimi birimin çevresinde hep bir şeyler olur: tayf dumanı, golem koru, zehir. */
  const AURAS = {
    ghost: { count: 1, every: 0.13, at: 0.25, radius: 0.3, life: 1.1, size: [0.3, 0.6], tone: 0x5f7ad0, gain: 0.22, lift: 0.3, smoke: true },
    lavagolem: { count: 1, every: 0.09, at: 0.9, radius: 0.55, life: 1.2, size: [0.06, 0.01], tone: 0xff8a2a, gain: 1.8, lift: 0.8 },
    elderdragon: { count: 1, every: 0.16, at: 1.55, radius: 0.35, life: 1.3, size: [0.16, 0.5], tone: 0x2c211c, gain: 0.35, lift: 0.6, smoke: true },
    firedancer: { count: 1, every: 0.12, at: 0.85, radius: 0.35, life: 0.7, size: [0.07, 0.01], tone: 0xff8a2a, gain: 1.5, lift: 1.4 },
    necromancer: { count: 1, every: 0.16, at: 0.95, radius: 0.35, life: 1.0, size: [0.07, 0.01], tone: 0x7dff4a, gain: 1.2, lift: 0.7 },
    adept: { count: 1, every: 0.22, at: 0.9, radius: 0.3, life: 0.9, size: [0.06, 0.01], tone: 0x7dff4a, gain: 1.1, lift: 0.7 },
    mage: { count: 1, every: 0.24, at: 1.25, radius: 0.12, life: 0.8, size: [0.07, 0.01], tone: 0xffb347, gain: 1.2, lift: 0.5 },
    elfshaman: { count: 1, every: 0.22, at: 0.7, radius: 0.4, life: 1.2, size: [0.07, 0.03], tone: 0x9be85a, gain: 0.9, lift: 0.25 },
    nagawitch: { count: 1, every: 0.2, at: 0.9, radius: 0.3, life: 0.9, size: [0.07, 0.01], tone: 0x6fd8ff, gain: 1.1, lift: 0.4 },
  };
  const auraAt = new THREE.Vector3();
  function aura(view, dt) {
    const kind = view.poisoned ? POISONED : AURAS[view.key];
    if (!kind || View.instant || cam.dist > 19) return;
    view.auraClock = (view.auraClock || Math.random() * kind.every) - dt;
    if (view.auraClock > 0) return;
    view.auraClock = kind.every;
    auraAt.copy(view.root.position).setY(view.root.position.y + kind.at);
    FX.emit({ ...kind, at: auraAt, spread: 0.12 });
  }
  const POISONED = { count: 1, every: 0.3, at: 0.6, radius: 0.3, life: 1.1, size: [0.09, 0.03], tone: 0x8be04a, gain: 0.9, lift: 0.5 };

  // ---------------------------------------------------------------- canlandırma

  function tween(ms, step) {
    return new Promise((resolve) => {
      if (View.instant) {
        step(1);
        resolve();
        return;
      }
      tweens.add({ age: 0, ms, step, resolve });
    });
  }
  const wait = (ms) => tween(ms, () => {});
  let instantly = false;
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) return;
    for (const entry of [...tweens]) {
      tweens.delete(entry);
      entry.step(1);
      entry.resolve();
    }
  });

  function faceHex(view, h) {
    const dx = hexX(h) - view.root.position.x;
    const dz = hexZ(h) - view.root.position.z;
    if (Math.hypot(dx, dz) > 0.05) view.wantFacing = Math.atan2(dx, dz);
  }

  async function playMove(event, seen = null) {
    const view = units.get(event.id);
    if (!view) return;
    const visibleAt = (h) => !seen || seen.has(h);
    if (!event.path.some(visibleAt)) return;
    view.walking = 1;
    for (let i = 1; i < event.path.length; i++) {
      const [previous, next] = [event.path[i - 1], event.path[i]];
      const from = view.root.position.clone();
      const to = standPoint(next, view.type);
      view.root.visible = visibleAt(previous) || visibleAt(next);
      if (!view.root.visible) {
        view.root.position.copy(to);
        continue;
      }
      const onBridge = !view.flying && (E.MAP[next] === "b" || E.MAP[previous] === "b");
      faceHex(view, next);
      window.Sound?.play(view.flying ? "wing" : "step");
      if (!view.flying) footprints(view, from, to, next);
      await tween(view.mounted || view.flying ? 150 : 210, (k) => {
        view.root.position.lerpVectors(from, to, k);
        if (!onBridge && k < 1) view.root.position.y = groundFor(view.type, view.root.position.x, view.root.position.z, false);
      });
    }
    view.walking = 0;
    if (event.captured) {
      const h = event.path[event.path.length - 1];
      setVillageFlag(h, state.villages[h]);
      if (event.previous >= 0) ignite(h);
      window.Sound?.play("capture");
    }
    view.wantFacing = view.home;
  }

  // Ayak izleri: kar, kum, çamur ve külde kalır, yavaşça silinir.
  const PRINTS = 700;
  let prints = null;
  let printIndex = 0;
  function buildPrints() {
    const geometry = new THREE.PlaneGeometry(0.075, 0.15).rotateX(-Math.PI / 2);
    const birth = new THREE.InstancedBufferAttribute(new Float32Array(PRINTS).fill(-999), 1);
    birth.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute("birth", birth);
    prints = new THREE.InstancedMesh(geometry, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
      uniforms: { uTime: { value: 0 }, uTone: { value: new THREE.Color(E.theme === "kis" ? 0x5a6e8c : 0x1c120a) } },
      vertexShader: "attribute float birth; uniform float uTime; varying vec2 vP; varying float vAge; void main(){ vP = uv; vAge = uTime - birth; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }",
      fragmentShader: "uniform vec3 uTone; varying vec2 vP; varying float vAge; void main(){ float r = length((vP - 0.5) * vec2(2.2, 2.0)); float a = smoothstep(1.0, 0.55, r) * 0.5 * (1.0 - smoothstep(35.0, 70.0, vAge)) * smoothstep(0.0, 0.15, vAge); if (a < 0.01) discard; gl_FragColor = vec4(uTone, a); }",
    }), PRINTS);
    prints.frustumCulled = false;
    prints.renderOrder = 2;
    world.add(prints);
  }
  function footprints(view, from, to, hex) {
    if (View.instant) return;
    const soft = "sa".includes(E.MAP[hex]) || ["kis", "col", "lav"].includes(E.theme) || "rvu".includes(E.MAP[hex]);
    const wet = "wd".includes(E.MAP[hex]);
    const matrix = new THREE.Matrix4();
    const spin = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(to.x - from.x, to.z - from.z));
    const side = new THREE.Vector3(to.z - from.z, 0, from.x - to.x).normalize();
    const count = view.mounted || view.giant ? 12 : 7;
    for (let i = 0; i < count; i++) {
      const at = from.clone().lerp(to, (i + 0.5) / count).addScaledVector(side, (i % 2 ? 1 : -1) * (view.giant ? 0.34 : 0.085));
      at.y = Math.max(heightAt(at.x, at.z), WATER) + 0.012;
      const delay = (i / count) * 200;
      if (soft && !wet) {
        const k = printIndex;
        printIndex = (printIndex + 1) % PRINTS;
        prints.setMatrixAt(k, matrix.compose(at, spin, new THREE.Vector3().setScalar(view.giant ? 2.6 : 1)));
        prints.geometry.attributes.birth.setX(k, time + delay / 1000);
        prints.instanceMatrix.needsUpdate = true;
        prints.geometry.attributes.birth.needsUpdate = true;
      }
      if (i % 3 === 0 && cam.dist < 18) setTimeout(() => {
        if (wet) FX.emit({ at, count: 6, push: new THREE.Vector3(0, 1.2, 0), spread: 0.6, life: 0.5, size: [0.09, 0.03], tone: 0xcfeaf5, gain: 0.7, lift: -5 });
        else if (soft) FX.emit({ at, count: 1, spread: 0.25, life: 0.8, size: [0.12, 0.4], tone: E.theme === "kis" ? 0xe6eef6 : E.theme === "lav" ? 0x3a3230 : 0xb59a72, gain: 0.35, lift: 0.3, smoke: true });
      }, delay);
    }
  }

  // Düşmandan alınan köy iki tur yanar.
  const fires = new Map();
  function ignite(h, turns = 2) {
    if (!View.instant) window.Sound?.play("fire");
    fires.set(h, { left: turns, at: new THREE.Vector3(hexX(h) - 0.1, heightAt(hexX(h), hexZ(h)) + 0.45, hexZ(h) - 0.5), clock: 0 });
  }
  function coolFires() {
    for (const [h, fire] of [...fires]) if (--fire.left <= 0) fires.delete(h);
  }
  function burnFires(dt) {
    for (const fire of fires.values()) {
      fire.clock -= dt;
      if (fire.clock > 0) continue;
      fire.clock = 0.07;
      // Alevler çatının önünde ve üstünde gezinir; içeride kalan alev görünmez.
      for (const [dx, dy, dz] of [[-0.32, 0.25, 0.22], [0.08, 0.58, 0.05], [0.5, 0.2, 0.2]]) {
        const spot = fire.at.clone().add(new THREE.Vector3(dx, dy, dz));
        FX.emit({ at: spot, count: 2, radius: 0.18, spread: 0.18, life: 0.75, size: [0.5, 0.05], tone: Math.random() < 0.4 ? 0xffb040 : 0xff5a14, gain: 1, lift: 1.7 });
        if (Math.random() < 0.12) FX.emit({ at: spot, count: 1, spread: 0.5, life: 1.5, size: [0.05, 0.02], tone: 0xffb060, gain: 1.8, lift: 1.1 });
      }
      if (Math.random() < 0.35) FX.emit({ at: fire.at.clone().setY(fire.at.y + 0.3), count: 1, radius: 0.2, spread: 0.2, life: 2.6, size: [0.35, 1.5], tone: 0x1d1917, gain: 0.45, lift: 0.55, smoke: true });
    }
    if (embers.length && Math.random() < dt * 14) {
      const at = embers[Math.floor(Math.random() * embers.length)];
      FX.emit({ at, count: 2, radius: 0.6, spread: 0.3, life: 1.8, size: [0.07, 0.01], tone: 0xff8a2a, gain: 1.7, lift: 0.7 });
    }
  }

  const ease = (a, b, k) => a + (b - a) * (k * k * (3 - 2 * k));

  /** Anahtar pozlar arasında geçiş: [[an, {alan: değer}], ...] */
  function poseTrack(view, keys, k) {
    let index = 0;
    while (index < keys.length - 2 && k > keys[index + 1][0]) index += 1;
    const [t0, a] = keys[index];
    const [t1, b] = keys[index + 1];
    const share = clamp((k - t0) / (t1 - t0), 0, 1);
    const blended = {};
    for (const name of new Set([...Object.keys(a), ...Object.keys(b)])) blended[name] = ease(a[name] || 0, b[name] || 0, share);
    view.pose = blended;
    return blended;
  }

  const MOTIONS = {
    slash: [[0, {}], [0.34, { armR: -1.75, foreR: -0.75, outR: -0.35, handR: -0.3, twist: -0.55, lean: -0.12, legR: 0.18 }], [0.5, { armR: 0.05, foreR: 0.35, handR: 1.05, twist: 0.65, lean: 0.3, lunge: 1, legL: -0.45, shinL: 0.35, crouch: 0.05 }], [0.7, { armR: 0.2, foreR: 0.4, handR: 1.1, twist: 0.6, lean: 0.24, lunge: 0.92, legL: -0.4, shinL: 0.3 }], [1, {}]],
    thrust: [[0, {}], [0.32, { armR: 0.85, foreR: -0.6, handR: 1.15, twist: -0.4, lean: 0.04, lunge: -0.12, crouch: 0.05 }], [0.5, { armR: -0.85, foreR: 0.65, handR: 1.55, twist: 0.5, lean: 0.3, lunge: 1, legL: -0.55, shinL: 0.4, legR: 0.35, crouch: 0.07 }], [0.68, { armR: -0.7, foreR: 0.55, handR: 1.5, twist: 0.42, lean: 0.24, lunge: 0.9, legL: -0.45, shinL: 0.35 }], [1, {}]],
    stab: [[0, {}], [0.3, { armR: 0.5, armL: 0.5, foreR: -0.5, foreL: -0.5, lean: 0.12, crouch: 0.08 }], [0.48, { armR: -0.95, armL: -0.7, foreR: 0.7, foreL: 0.5, lean: 0.42, lunge: 1.1, legL: -0.5, shinL: 0.4, crouch: 0.08 }], [0.64, { armR: -0.3, armL: -1.0, foreL: 0.7, lean: 0.35, lunge: 1 }], [1, {}]],
    slam: [[0, {}], [0.36, { armR: -2.5, armL: -2.5, foreR: -0.3, foreL: -0.3, lean: -0.24, nod: -0.2, whip: 0.7 }], [0.5, { armR: -0.35, armL: -0.35, foreR: 0.5, foreL: 0.5, handR: 0.7, lean: 0.5, lunge: 0.95, crouch: 0.09, legL: -0.4, shinL: 0.5, whip: -1.1 }], [0.7, { armR: -0.25, armL: -0.25, foreR: 0.5, foreL: 0.5, handR: 0.7, lean: 0.42, lunge: 0.9, crouch: 0.07 }], [1, {}]],
    claw: [[0, {}], [0.3, { armR: -1.7, foreR: -0.5, outR: -0.5, armL: 0.3, twist: -0.5, wing: 0.55, bite: 0.2 }], [0.5, { armR: -0.2, foreR: 0.5, armL: -1.6, foreL: -0.4, twist: 0.6, lean: 0.32, lunge: 1.05, wing: -0.45, bite: -0.25 }], [0.66, { armL: -0.15, foreL: 0.5, twist: -0.4, lean: 0.3, lunge: 0.95 }], [1, {}]],
    bite: [[0, {}], [0.32, { bite: 0.4, rear: -0.16, nod: 0.3, sting: -0.5, tail: -0.2, armR: -1.2, foreR: -0.5 }], [0.5, { bite: -0.5, rear: 0.1, nod: -0.35, lean: 0.15, lunge: 1.15, sting: 0.95, tail: 0.35, armR: 0.1, foreR: 0.3, handR: 0.9 }], [0.66, { bite: -0.2, lunge: 0.95, sting: 0.8, tail: 0.3 }], [1, {}]],
    bow: [[0, {}], [0.4, { armL: -1.35, foreL: 1.22, armR: -1.15, foreR: -0.55, outR: -0.5, twist: 0.55, lean: -0.05 }], [0.55, { armL: -1.4, foreL: 1.25, armR: -0.7, foreR: -1.0, outR: -0.9, twist: 0.7, lean: -0.08 }], [0.62, { armL: -1.42, foreL: 1.28, armR: -0.5, foreR: -0.5, outR: -1.0, twist: 0.6 }], [0.8, { armL: -1.1, foreL: 0.9, armR: -0.4, twist: 0.4 }], [1, {}]],
    cast: [[0, {}], [0.42, { armR: -1.35, foreR: 0.2, armL: -1.5, foreL: -0.3, lean: -0.2, nod: -0.15, crouch: 0.03 }], [0.55, { armR: -0.85, foreR: 0.55, handR: 0.45, armL: -1.45, foreL: 1.2, lean: 0.26, legL: -0.35, shinL: 0.25 }], [0.78, { armR: -0.8, foreR: 0.5, handR: 0.4, armL: -1.35, foreL: 1.1, lean: 0.18, legL: -0.3, shinL: 0.2 }], [1, {}]],
    toss: [[0, {}], [0.38, { armR: -2.5, foreR: -0.5, twist: -0.55, lean: -0.2, legR: 0.2 }], [0.55, { armR: -1.15, foreR: 1.0, handR: 0.9, twist: 0.6, lean: 0.3, legL: -0.45, shinL: 0.3 }], [0.78, { armR: -0.4, foreR: 0.4, twist: 0.4, lean: 0.18 }], [1, {}]],
    gun: [[0, {}], [0.42, { armR: -0.42, foreR: 0.12, armL: -0.8, foreL: 0.3, twist: 0.2, nod: 0.1, crouch: 0.02 }], [0.55, { armR: -0.42, foreR: 0.12, armL: -0.8, foreL: 0.3, twist: 0.2, nod: 0.1, crouch: 0.02 }], [0.62, { armR: -0.8, foreR: -0.1, armL: -0.9, foreL: 0.1, twist: 0.05, lean: -0.26 }], [1, {}]],
    breath: [[0, {}], [0.42, { lean: -0.34, nod: -0.4, bite: 0.45, wing: 0.6, armR: -0.4, armL: -0.4 }], [0.55, { lean: 0.36, nod: 0.12, bite: -0.3, wing: -0.35 }], [0.8, { lean: 0.32, nod: 0.06, bite: -0.25, wing: -0.2 }], [1, {}]],
    hurt: [[0, {}], [0.25, { lean: -0.38, nod: 0.35, twist: 0.3, armR: -0.4, armL: -0.5, rear: -0.1 }], [1, {}]],
    dodge: [[0, {}], [0.3, { lean: -0.18, twist: -0.5, crouch: 0.08, armL: -0.7 }], [1, {}]],
    dying: [[0, {}], [1, { lean: -0.75, nod: -0.4, armR: -0.8, armL: -0.9, outR: -0.6, outL: 0.6, crouch: 0.26, legL: -0.7, shinL: 1.3, legR: 0.25, shinR: 1.1, wing: 0.6, tail: 0.3, rear: -0.25 }]],
  };
  const PROJECTILE_MOTION = {
    arrow: "bow", firearrow: "bow", spear: "toss", knife: "toss", fireball: "cast", holy: "cast", frost: "cast", shadow: "cast", vine: "cast", gun: "gun", breath: "breath",
  };
  // [ışıma, çekirdek]
  const ORBS = {
    fireball: [0xff7a22, 0xffc050], holy: [0xfff3c0, 0xffffff], frost: [0x66c8ff, 0xd8f4ff], shadow: [0x9a4dff, 0x3a1466], vine: [0x6fe04a, 0x3c7a24],
  };

  function makeProjectile(kind) {
    const group = new THREE.Group();
    const rod = (radius, length, tone, z = 0, tip = radius) => {
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(tip, radius, length, 7).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: color(tone) }));
      mesh.position.z = z;
      group.add(mesh);
    };
    const glow = (tone, size) => {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture, color: tone, blending: THREE.AdditiveBlending, depthWrite: false }));
      sprite.scale.setScalar(size);
      group.add(sprite);
    };
    if (ORBS[kind]) {
      // İçi kaynayan, kenarları eriyen enerji küresi.
      group.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.17, 4), new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        uniforms: { uTime: F.shared.uTime, uTone: { value: new THREE.Color(ORBS[kind][0]) }, uCore: { value: new THREE.Color(ORBS[kind][1]) } },
        vertexShader: "varying vec3 vN; varying vec3 vV; varying vec3 vP; void main(){ vP = position; vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -p.xyz; gl_Position = projectionMatrix * p; }",
        fragmentShader: `uniform float uTime; uniform vec3 uTone; uniform vec3 uCore; varying vec3 vN; varying vec3 vV; varying vec3 vP;
          float h(vec3 p){ p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
          float n(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
            return mix(mix(mix(h(i), h(i+vec3(1,0,0)), f.x), mix(h(i+vec3(0,1,0)), h(i+vec3(1,1,0)), f.x), f.y), mix(mix(h(i+vec3(0,0,1)), h(i+vec3(1,0,1)), f.x), mix(h(i+vec3(0,1,1)), h(i+vec3(1,1,1)), f.x), f.y), f.z); }
          void main(){ float face = abs(dot(normalize(vN), normalize(vV)));
            float boil = n(vP * 22.0 + vec3(0.0, uTime * 5.0, uTime * 3.0)) * 0.65 + n(vP * 47.0 - uTime * 6.0) * 0.35;
            float body = smoothstep(0.05, 0.95, face * (0.45 + boil));
            gl_FragColor = vec4(mix(uTone, uCore, smoothstep(0.45, 0.95, body)), body * smoothstep(0.0, 0.45, face)); }`,
      })));
      glow(ORBS[kind][0], 0.95);
    } else if (kind === "gun") {
      rod(0.02, 0.5, "#ffe9a8", 0, 0.004);
      glow(0xffd27a, 0.5);
    } else if (kind === "knife") {
      rod(0.028, 0.2, "#dfe6ee", 0.06, 0.003);
      rod(0.013, 0.1, "#4a3220", -0.09);
    } else if (kind !== "breath") {
      const long = kind === "spear" ? 1.1 : 0.6;
      rod(kind === "spear" ? 0.012 : 0.008, long, "#7a5230");
      rod(0.022, 0.09, "#dfe6ee", long / 2 + 0.04, 0.002);
      if (kind !== "spear") rod(0.026, 0.09, "#d8cdb0", -long / 2 + 0.05, 0.008);
      if (kind === "firearrow") glow(0xff7a22, 0.8);
    }
    scene.add(group);
    return group;
  }

  function burst(position, tone, count = 9, force = 1.6) {
    if (!View.instant) FX.emit({ at: position, count: count * 2, spread: force, life: 0.6, size: [0.12, 0.01], tone, gain: 1.4, lift: -2.5 });
  }

  const boneAt = (view, name, target = new THREE.Vector3()) => (view.parts[name] ? target.setFromMatrixPosition(view.parts[name].matrixWorld) : target.copy(view.root.position).setY(view.root.position.y + 0.9));
  /** Birimin gövde ortası; dev canavarda daha yukarıda. */
  const chestOf = (view) => view.root.position.clone().add(new THREE.Vector3(0, view.giant ? 1.15 : view.mounted ? 0.95 : 0.78, 0));

  async function playStrike(strike, unitHp, last) {
    const me = units.get(strike.by);
    const foe = units.get(strike.on);
    if (!me || !foe) return;
    const base = me.root.position.clone();
    const foeBase = foe.root.position.clone();
    const toward = foeBase.clone().sub(base).setY(0).normalize();
    me.wantFacing = Math.atan2(toward.x, toward.z);
    foe.wantFacing = me.wantFacing + Math.PI;
    const weapon = strike.weapon;
    const kind = PROJECTILE_MOTION[weapon.anim];
    const strong = strike.hp <= 0 || strike.dmg >= 12;
    const land = () => {
      if (!strike.hit) {
        window.Sound?.play("miss");
        floatText(foe, "ıska", "miss");
        return;
      }
      const at = chestOf(foe);
      foe.flash = 0.8;
      foe.flashColor = [1, 0.12, 0.05];
      FX.impact(weapon, at, foeBase.clone(), toward, strong);
      if (strong) View.shake = Math.min(1, 0.35 + strike.dmg / 40);
      window.Sound?.play(weapon.type === "fire" ? "fire" : weapon.type === "cold" ? "ice" : weapon.range === "ranged" && !glowingKind(weapon) ? "arrowhit" : weapon.type === "blade" || weapon.type === "pierce" ? "blade" : "thud");
      floatText(foe, `−${strike.dmg}`, strong ? "damage big" : "damage");
      if (strike.poisoned) {
        floatText(foe, "zehir", "poison", 260);
        FX.poison(at);
      }
      if (strike.slowed) floatText(foe, "yavaşladı", "slow", 260);
      if (strike.drained) {
        floatText(me, `+${strike.drained}`, "heal", 120);
        FX.drain(at, chestOf(me));
      }
      unitHp(strike);
    };
    const recoil = (k) => {
      const share = Math.min(1, Math.max(0, k));
      poseTrack(foe, strike.hit ? MOTIONS.hurt : MOTIONS.dodge, share);
      const push = strike.hit ? Math.sin(share * Math.PI) * (strong ? 0.2 : 0.11) : 0;
      const side = strike.hit ? 0 : Math.sin(share * Math.PI) * 0.22;
      foe.root.position.set(foeBase.x + toward.x * push - toward.z * side, foeBase.y, foeBase.z + toward.z * push + toward.x * side);
    };

    if (!kind) {
      let landed = false;
      let swung = false;
      const keys = MOTIONS[weapon.anim] || MOTIONS.slash;
      const gap = Math.max(0, Math.hypot(foeBase.x - base.x, foeBase.z - base.z) - (me.giant || foe.giant ? 1.3 : 0.95));
      await tween(last && strike.hp <= 0 ? 820 : 620, (k) => {
        const now = poseTrack(me, keys, k);
        me.root.position.copy(base).addScaledVector(toward, (now.lunge || 0) * gap);
        if (k >= 0.40 && !swung) {
          swung = true;
          window.Sound?.play("swing");
          if (["slash", "claw", "slam", "stab"].includes(weapon.anim)) {
            const from = me.root.position.clone().addScaledVector(toward, 0.35).setY(base.y + (me.giant ? 1.1 : 0.8));
            const tone = weapon.type === "blade" ? 0xe8f2ff : FX.toneOf(weapon);
            FX.slash(from, me.wantFacing, tone, me.giant ? 1.7 : 0.95, weapon.anim === "slam" ? 1.3 : 0.45);
            if (weapon.anim === "claw" || weapon.anim === "stab") FX.slash(from.clone().setY(from.y - 0.18), me.wantFacing, tone, me.giant ? 1.5 : 0.8, -0.35);
          }
        }
        if (k >= 0.49 && !landed) {
          landed = true;
          land();
        }
        if (landed) recoil((k - 0.49) / 0.42);
      });
      me.pose = null;
      foe.pose = null;
      me.root.position.copy(base);
      foe.root.position.copy(foeBase);
      return;
    }

    const keys = MOTIONS[kind];
    const glowing = glowingKind(weapon);
    if (kind === "cast") window.Sound?.play("magic");
    await tween(400, (k) => {
      poseTrack(me, keys, k * 0.55);
      if (glowing && kind === "cast" && Math.random() < 0.7) {
        const hand = boneAt(me, "handL").addScaledVector(toward, 0.12);
        FX.emit({ at: hand, count: 2, spread: -0.5, radius: 0.28, life: 0.3, size: [0.09, 0.02], tone: FX.toneOf(weapon), gain: 1.5 });
      }
    });
    const from = kind === "breath" ? boneAt(me, me.parts.head ? "head" : "mhead").addScaledVector(toward, me.giant ? 0.75 : 0.32) : base.clone().add(new THREE.Vector3(toward.x * 0.42, me.giant ? 1.4 : me.mounted ? 1.1 : 0.92, toward.z * 0.42));
    const side = strike.hit ? 0 : 0.5;
    const to = chestOf(foe).add(new THREE.Vector3(-toward.z * side, 0, toward.x * side));
    if (!strike.hit) to.addScaledVector(toward, 0.6);

    if (kind === "breath") {
      window.Sound?.play("breath");
      const aim = to.clone().sub(from);
      let landed = false;
      await tween(620, (k) => {
        poseTrack(me, keys, 0.55 + k * 0.45);
        if (k < 0.62) {
          FX.emit({ at: from, count: me.giant ? 9 : 5, push: aim.clone().multiplyScalar(3.0 + Math.random() * 0.8), spread: 0.55, life: 0.55, size: [0.12, me.giant ? 0.95 : 0.6], tone: Math.random() < 0.35 ? 0xffc04a : 0xff5a12, gain: 1.0, lift: 0.7 });
          if (Math.random() < 0.6) FX.emit({ at: from.clone().lerp(to, 0.6), count: 1, push: aim, spread: 0.4, life: 1.1, size: [0.3, 0.9], tone: 0x2a211c, gain: 0.4, lift: 0.8, smoke: true });
          FX.flash(from.clone().lerp(to, k), 0xff7a22, 2.6, 0.2);
        }
        if (k > 0.3 && !landed) {
          landed = true;
          land();
        }
        if (landed) recoil((k - 0.3) / 0.6);
      });
    } else {
      window.Sound?.play(kind === "gun" ? "gun" : glowing ? "whoosh" : "bow");
      if (kind === "gun") {
        FX.muzzle(from.clone().addScaledVector(toward, 0.35), toward);
        View.shake = 0.35;
      }
      const shot = makeProjectile(weapon.anim);
      const previous = from.clone();
      const arc = weapon.anim === "spear" ? 0.42 : weapon.anim === "arrow" || weapon.anim === "firearrow" ? 0.28 : 0.12;
      await tween(kind === "gun" ? 80 : glowing ? 300 : 230, (k) => {
        shot.position.lerpVectors(from, to, k);
        shot.position.y += Math.sin(k * Math.PI) * arc;
        if (k > 0) shot.lookAt(shot.position.clone().multiplyScalar(2).sub(previous));
        previous.copy(shot.position);
        if (weapon.anim === "knife") shot.rotateX(k * 25);
        FX.trail(weapon.anim, shot.position);
      });
      scene.remove(shot);
      land();
      await tween(300, (k) => {
        poseTrack(me, keys, 0.55 + k * 0.45);
        recoil(k);
      });
    }
    me.pose = null;
    foe.pose = null;
    foe.root.position.copy(foeBase);
  }
  const glowingKind = (weapon) => Boolean(ORBS[weapon.anim]) || weapon.anim === "breath";

  async function playAttack(event) {
    const views = [units.get(event.attacker), units.get(event.defender)];
    if (views.some((view) => !view)) return;
    const updateHp = (strike) => {
      const view = units.get(strike.on);
      const unit = E.unitById(state, strike.on) || view.lastUnit;
      if (unit) drawBadge(view, { ...unit, hp: strike.hp });
      const striker = units.get(strike.by);
      const mine = E.unitById(state, strike.by) || striker.lastUnit;
      if (strike.drained && mine) drawBadge(striker, { ...mine, hp: strike.myHp });
    };
    const matters = event.dead !== null || views.some((view) => view.lastUnit?.leader || view.giant);
    const cinema = !View.instant && (View.closeUp === "always" || (View.closeUp === "key" && matters));
    if (cinema) await enterCloseUp(views[0], views[1]);
    // Çılgınlık dövüşleri 30 raunt sürebilir; uzadıkça hızlanır.
    for (const [i, strike] of event.strikes.entries()) {
      const last = i === event.strikes.length - 1;
      View.haste = 1 + Math.min(3, Math.max(0, i - 7) * 0.35);
      if (cinema && last && event.dead !== null) View.haste = 0.62;
      await playStrike(strike, updateHp, last);
    }
    View.haste = 1;
    if (event.dead !== null) await playDeath(units.get(event.dead));
    views.forEach((view) => { view.wantFacing = view.home; });
    if (cinema) await leaveCloseUp();
    else await wait(100);
  }

  /** Ölen birim diz çöker ve közlenerek dağılır. */
  async function playDeath(view) {
    window.Sound?.play(view.giant ? "roar" : "death");
    view.badge.visible = false;
    view.ring.visible = false;
    const race = E.TYPES[view.type].race;
    const tone = race === "undead" ? 0x9a6bff : view.key === "wose" || race === "elf" ? 0x9be85a : 0xff7a2a;
    const base = view.root.position.clone();
    if (view.giant) View.shake = 1;
    await tween(view.giant ? 1700 : 950, (k) => {
      poseTrack(view, MOTIONS.dying, Math.min(1, k * 1.7));
      view.root.position.y = base.y - (view.parts.legL && !view.parts.mbody ? 0 : 0.12 * k);
      const burn = Math.max(0, (k - 0.35) / 0.65);
      view.own.uDissolve.value = burn;
      if (burn > 0 && burn < 0.92) {
        const at = base.clone().add(new THREE.Vector3(0, (view.giant ? 1.0 : 0.6) * (0.4 + Math.random()), 0));
        FX.emit({ at, count: view.giant ? 7 : 3, radius: view.giant ? 0.9 : 0.35, spread: 0.35, life: 1.0, size: [0.08, 0.01], tone, gain: 1.8, lift: 1.1 });
        if (Math.random() < 0.3) FX.emit({ at, count: 1, radius: 0.3, spread: 0.2, life: 1.3, size: [0.25, 0.7], tone: 0x1c1714, gain: 0.35, lift: 0.7, smoke: true });
      }
    });
    disposeView(view);
  }

  let before = null;
  async function enterCloseUp(a, b) {
    before = { x: cam.wantX, z: cam.wantZ, dist: cam.wantDist, yaw: cam.wantYaw, pitch: cam.wantPitch };
    const dx = b.root.position.x - a.root.position.x;
    const dz = b.root.position.z - a.root.position.z;
    // Dövüş çizgisine yandan bak; iki yandan kameraya en yakın olanı seç.
    const line = Math.atan2(dx, dz);
    const options = [line + Math.PI / 2 - 0.35, line - Math.PI / 2 + 0.35].map((yaw) => cam.yaw + Math.atan2(Math.sin(yaw - cam.yaw), Math.cos(yaw - cam.yaw)));
    options.sort((x, y) => Math.abs(x - cam.yaw) - Math.abs(y - cam.yaw));
    const giant = a.giant || b.giant;
    View.close = true;
    Object.assign(cam, { wantX: a.root.position.x + dx / 2, wantZ: a.root.position.z + dz / 2, wantDist: giant ? 7.5 : 4.6, wantYaw: options[0], wantPitch: giant ? 0.36 : 0.3 });
    document.body.classList.add("yakin");
    closeCast = new Set([a.id, b.id]);
    await wait(420);
  }
  let closeCast = null;
  /** Yakın planda yalnız dövüşenler ve arkalarındakiler görünür. */
  function clearStage() {
    for (const view of units.values()) {
      const own = !closeCast || closeCast.has(view.id);
      view.badge.material.opacity = closeCast ? 0 : 1;
      const front = !own && camera.position.distanceTo(view.root.position) < cam.dist + 0.75;
      view.figure.visible = !front;
      view.ring.visible = !closeCast && view.root.visible;
    }
  }
  async function leaveCloseUp() {
    await wait(260);
    if (before) Object.assign(cam, { wantX: before.x, wantZ: before.z, wantDist: before.dist, wantYaw: before.yaw, wantPitch: before.pitch });
    before = null;
    View.close = false;
    closeCast = null;
    clearStage();
    document.body.classList.remove("yakin");
    await wait(180);
  }

  async function playRecruit(event) {
    const view = units.get(event.id);
    if (!view) return;
    window.Sound?.play("recruit");
    const foot = view.root.position.clone();
    if (!View.instant) {
      FX.beam(foot, state.sides[view.side].color, 0.7, 0.36);
      FX.ring(foot.clone().setY(foot.y + 0.08), 0xffe6a0, 1.0);
      FX.emit({ at: foot.clone().setY(foot.y + 0.3), count: 22, radius: 0.35, spread: 0.7, life: 0.9, size: [0.1, 0.01], tone: 0xffe6a0, gain: 1.4, lift: 1.2 });
    }
    await tween(420, (k) => { view.own.uDissolve.value = 1 - k; });
    view.own.uDissolve.value = 0;
  }

  async function playLevelUp(event) {
    const old = units.get(event.id);
    if (!old) return;
    window.Sound?.play("levelup");
    const foot = old.root.position.clone();
    if (!View.instant) {
      FX.beam(foot, 0xfff0b8, 1.1, 0.5);
      FX.flash(foot.clone().setY(foot.y + 1), 0xffe9a0, 4, 0.9);
      for (let i = 0; i < 3; i++) setTimeout(() => FX.ring(foot.clone().setY(foot.y + 0.1 + i * 0.35), 0xffe9a0, 1.3), i * 130);
    }
    await tween(420, (k) => { old.root.position.y = foot.y + 0.14 * k; });
    View.resync();
    const fresh = units.get(event.id);
    fresh.flash = 1.4;
    fresh.flashColor = [1, 0.9, 0.6];
    if (!View.instant) FX.emit({ at: chestOf(fresh), count: 40, spread: 2.0, life: 1.0, size: [0.13, 0.01], tone: 0xfff0b8, gain: 1.6, lift: -1.5 });
    floatText(fresh, "Seviye atladı!", "level");
    await wait(520);
  }

  /** Önder gücü: önderden yayılan halka, hedeflerde ışık. */
  const POWER_TONES = { tide: 0x4fc8e8, mirage: 0xffd890, banner: 0xffd36a, warcry: 0xff5a2a, roots: 0x6fe04a, raise: 0xa06bff, stoneskin: 0xd9c39a, inferno: 0xff6a1a };
  async function playPower(event) {
    const leader = units.get(event.leader);
    if (!leader) return;
    window.Sound?.play("power");
    const tone = POWER_TONES[event.power];
    const wave = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: tone, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    wave.position.copy(leader.root.position).setY(leader.root.position.y + 0.5);
    scene.add(wave);
    leader.pose = { armR: -2.4, lean: -0.15 };
    burst(leader.root.position.clone().setY(leader.root.position.y + 1), tone, 24, 2.4);
    await tween(650, (k) => {
      wave.scale.setScalar(0.4 + k * 6);
      wave.material.opacity = 1 - k * k;
    });
    scene.remove(wave);
    leader.pose = null;
    for (const targetId of event.targets) {
      const view = units.get(targetId);
      if (!view || !view.root.visible) continue;
      const foot = view.root.position.clone();
      if (event.power === "roots") FX.vines(foot, 1.3);
      else if (event.power === "inferno") FX.impact({ type: "fire", anim: "fireball", range: "ranged" }, chestOf(view), foot, new THREE.Vector3(0, 0.6, 0), true);
      else if (event.power === "tide") FX.heal(foot.clone().setY(foot.y + 0.3));
      else {
        FX.beam(foot, tone, 0.8, 0.3);
        FX.ring(foot.clone().setY(foot.y + 0.1), tone, 0.8);
      }
      if (event.healed?.[targetId]) floatText(view, `+${event.healed[targetId]}`, "heal");
      const dealt = event.damage?.[targetId];
      if (dealt) {
        view.flash = 0.9;
        view.flashColor = [1, 0.4, 0.05];
        floatText(view, `−${dealt}`, "damage");
      }
    }
    await wait(350);
  }

  async function playRaise(ids) {
    for (const unitId of ids) {
      const view = units.get(unitId);
      if (!view) continue;
      window.Sound?.play("magic");
      const foot = view.root.position.clone();
      FX.ring(foot.clone().setY(foot.y + 0.08), 0xa06bff, 1.0, 0.7);
      FX.emit({ at: foot, count: 26, radius: 0.35, spread: 0.6, life: 1.1, size: [0.16, 0.02], tone: 0x9a5cff, gain: 1.2, lift: 1.1 });
      FX.emit({ at: foot, count: 10, radius: 0.3, spread: 0.5, life: 1.2, size: [0.3, 0.8], tone: 0x2a2030, gain: 0.5, lift: 0.4, smoke: true });
      const top = view.root.position.y;
      await tween(420, (k) => { view.root.position.y = top - 0.9 * (1 - k); });
    }
  }

  // ---------------------------------------------------------------- hava durumu

  let weather = null;
  let weatherShade = 1;
  function setWeather(kind) {
    if (weather) {
      scene.remove(weather);
      weather.geometry.dispose();
      weather.material.dispose();
      weather = null;
    }
    const veil = document.getElementById("hava");
    veil.className = kind === "mist" ? "sis" : kind === "ash" ? "kul" : kind === "sand" ? "kum" : kind === "snow" ? "tipi" : "";
    weatherShade = { ash: 0.78, rain: 0.72, mist: 0.82, snow: 0.86, sand: 0.86 }[kind] || 1;
    if (!["rain", "snow", "sand", "ash"].includes(kind)) return;
    const rain = kind === "rain";
    const count = rain ? 1500 : 1700;
    const seeds = new Float32Array(count * (rain ? 6 : 3));
    const ends = new Float32Array(count * (rain ? 2 : 1));
    for (let i = 0; i < count; i++) {
      const point = [Math.random(), Math.random(), Math.random()];
      seeds.set(rain ? [...point, ...point] : point, i * (rain ? 6 : 3));
      if (rain) ends[i * 2 + 1] = 1;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(seeds, 3));
    geometry.setAttribute("tip", new THREE.BufferAttribute(ends, 1));
    const speed = { rain: [1.2, -15, 0], snow: [2.2, -2.1, 0.6], ash: [0.7, -0.9, 0.4], sand: [11, -0.5, 1.5] }[kind];
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uTime: { value: 0 }, uCentre: { value: new THREE.Vector3() }, uSpeed: { value: new THREE.Vector3(...speed) }, uTone: { value: new THREE.Color({ rain: 0xa9c4dd, ash: 0x4a4340, snow: 0xffffff, sand: 0xe2c48c }[kind]) }, uAlpha: { value: rain ? 0.34 : 0.75 } },
      vertexShader: `attribute float tip; uniform float uTime; uniform vec3 uCentre; uniform vec3 uSpeed;
        void main(){ vec3 box = vec3(26.0, 10.0, 20.0); vec3 p = position * box + uSpeed * uTime * (0.8 + 0.4 * position.x);
          p.x += ${kind === "snow" ? "0.5 * sin(uTime * 1.3 + position.z * 40.0)" : "0.0"};
          p = mod(p - uCentre, box) + uCentre - vec3(13.0, 0.0, 10.0); p.y = mod(position.y * 10.0 + uSpeed.y * uTime * (0.8 + 0.4 * position.x), 10.0);
          p += normalize(uSpeed) * tip * 0.42;
          vec4 view = modelViewMatrix * vec4(p, 1.0); gl_PointSize = ${kind === "snow" ? "62.0" : "40.0"} / -view.z; gl_Position = projectionMatrix * view; }`,
      fragmentShader: `uniform vec3 uTone; uniform float uAlpha; void main(){ ${rain ? "" : "if (length(gl_PointCoord - 0.5) > 0.5) discard;"} gl_FragColor = vec4(uTone, uAlpha); }`,
    });
    weather = rain ? new THREE.LineSegments(geometry, material) : new THREE.Points(geometry, material);
    weather.frustumCulled = false;
    weather.renderOrder = 6;
    scene.add(weather);
  }

  const labelLayer = () => document.getElementById("etiketler");
  function floatText(target, text, kind, delay = 0) {
    if (View.instant) return;
    const view = typeof target === "object" ? target : units.get(target);
    if (!view) return;
    const point = view.root.position.clone().add(new THREE.Vector3(0, 1.35, 0)).project(camera);
    const label = document.createElement("div");
    label.className = `yazi ${kind}`;
    label.textContent = text;
    label.style.left = `${(point.x * 0.5 + 0.5) * renderer.domElement.clientWidth}px`;
    label.style.top = `${(-point.y * 0.5 + 0.5) * renderer.domElement.clientHeight}px`;
    label.style.animationDelay = `${delay}ms`;
    labelLayer().appendChild(label);
    setTimeout(() => label.remove(), 1300 + delay);
  }

  // ---------------------------------------------------------------- kamera, ışık, döngü

  function placeCamera(dt) {
    const k = View.instant ? 1 : 1 - Math.exp(-dt * 9);
    cam.wantX = clamp(cam.wantX, 0, 1.5 * (E.W - 1));
    cam.wantZ = clamp(cam.wantZ, 0, S3 * (E.H - 1));
    cam.x += (cam.wantX - cam.x) * k;
    cam.z += (cam.wantZ - cam.z) * k;
    cam.dist += (cam.wantDist - cam.dist) * k;
    cam.yaw += (cam.wantYaw - cam.yaw) * k;
    cam.pitch += (cam.wantPitch - cam.pitch) * k;
    const flat = Math.cos(cam.pitch) * cam.dist;
    // Yakın planda kamera savaşanların göğüs hizasına bakar ve tepelerin içine girmez.
    const closeness = clamp((0.8 - cam.pitch) / 0.45, 0, 1);
    let ground = closeness * (Math.max(heightAt(cam.x, cam.z), WATER) + 0.62);
    const eyeX = cam.x + Math.sin(cam.yaw) * flat;
    const eyeZ = cam.z + Math.cos(cam.yaw) * flat;
    if (closeness > 0.1) ground += Math.max(0, heightAt(eyeX, eyeZ) + 0.5 - (Math.sin(cam.pitch) * cam.dist + ground));
    camera.position.set(cam.x + Math.sin(cam.yaw) * flat, Math.sin(cam.pitch) * cam.dist + ground, cam.z + Math.cos(cam.yaw) * flat);
    if (View.shake > 0) {
      View.shake = Math.max(0, View.shake - dt * 2.6);
      const force = View.shake * View.shake * 0.12;
      camera.position.x += (Math.random() - 0.5) * force;
      camera.position.y += (Math.random() - 0.5) * force;
    }
    camera.lookAt(cam.x, closeness * (Math.max(heightAt(cam.x, cam.z), WATER) + 0.62), cam.z);
    camera.updateMatrixWorld();
  }

  function mixLight(a, b, k) {
    const mix = (x, y) => x + (y - x) * k;
    return {
      sun: a.sun.clone().lerp(b.sun, k), sky: a.sky.clone().lerp(b.sky, k), ground: a.ground.clone().lerp(b.ground, k),
      power: mix(a.power, b.power), fill: mix(a.fill, b.fill), night: mix(a.night, b.night), water: mix(a.water, b.water),
      dir: a.dir.clone().lerp(b.dir, k),
    };
  }

  function prepareLight(entry) {
    return {
      ...entry, sun: color(entry.sun), sky: color(entry.sky), ground: color(entry.ground),
      dir: new THREE.Vector3(...entry.dir),
    };
  }

  function setTod(index, instant) {
    lightTo = prepared[E.theme === "magara" ? 6 : Math.max(0, index)];
    lightFrom = lightNow || lightTo;
    lightBlend = instant || View.instant ? 1 : 0;
  }
  const prepared = [];

  let shade = 1;
  function updateLight(dt) {
    lightBlend = Math.min(1, lightBlend + dt / 1.6);
    lightNow = mixLight(lightFrom, lightTo, lightBlend);
    sun.color.copy(lightNow.sun);
    sun.intensity = lightNow.power;
    hemisphere.color.copy(lightNow.sky);
    hemisphere.groundColor.copy(lightNow.ground);
    hemisphere.intensity = lightNow.fill;
    const reach = clamp(cam.dist * 0.78, 9, 22);
    if (Math.abs(sun.shadow.camera.right - reach) > 0.5) {
      Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach });
      sun.shadow.camera.updateProjectionMatrix();
    }
    sun.target.position.set(Math.round(cam.x * 2) / 2, 0, Math.round(cam.z * 2) / 2);
    sun.position.copy(sun.target.position).addScaledVector(lightNow.dir.clone().normalize(), 26);
    sun.target.updateMatrixWorld();
    shared.uNight.value = lightNow.night;
    skyDome.material.uniforms.uSky.value.copy(lightNow.sky);
    skyDome.material.uniforms.uSun.value.copy(lightNow.sun);
    shade += (weatherShade - shade) * Math.min(1, dt * 1.5);
    sun.intensity *= shade * shade;
    hemisphere.intensity *= 0.5 + shade * 0.5;
    const flicker = 0.9 + 0.1 * Math.sin(time * 7) * Math.sin(time * 3.1);
    villageGlows.forEach((sprite) => { sprite.material.opacity = lightNow.night * 0.34 * flicker; });
    water.material.uniforms.uTint.value.copy(lightNow.sun).lerp(new THREE.Color(1, 1, 1), 0.45).multiplyScalar(lightNow.water * shade);
    water.material.uniforms.uSun.value.copy(lightNow.dir);
  }

  function frame() {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, clock.getDelta());
    if (View.paused) return;
    time += dt;
    for (const entry of [...tweens]) {
      entry.age += dt * 1000 * View.speed * View.haste;
      const k = Math.min(1, entry.age / entry.ms);
      entry.step(k);
      if (k >= 1) {
        tweens.delete(entry);
        entry.resolve();
      }
    }
    View.onFrame?.(dt);
    placeCamera(dt);
    updateLight(dt);
    if (closeCast) clearStage();
    skyDome.visible = cam.pitch < 0.7;
    skyDome.position.copy(camera.position);
    for (const view of units.values()) animateUnit(view, dt * View.speed);
    for (const { cloth, phase } of waving) cloth.rotation.y = 0.35 * Math.sin(time * 2.4 + phase) - 0.2;
    F.shared.uTime.value = time;
    burnFires(dt);
    refreshSceneryLod();
    FX.update(dt * View.haste, time, renderer.domElement.height * 0.95);
    if (prints) prints.material.uniforms.uTime.value = time;
    if (lava) lava.material.uniforms.uTime.value = time;
    for (let i = particles.length - 1; i >= 0; i--) {
      const particle = particles[i];
      particle.age += dt;
      if (particle.age >= particle.life) {
        scene.remove(particle.sprite);
        particle.sprite.material.dispose();
        particles.splice(i, 1);
        continue;
      }
      particle.velocity.y -= dt * 4;
      particle.sprite.position.addScaledVector(particle.velocity, dt);
      particle.sprite.material.opacity = 1 - particle.age / particle.life;
    }
    water.material.uniforms.uTime.value = time;
    water.material.uniforms.uEye.value.copy(camera.position);
    overlay.material.uniforms.uTime.value = time;
    if (weather) {
      weather.material.uniforms.uTime.value = time;
      weather.material.uniforms.uCentre.value.set(cam.x, 0, cam.z);
    }
    for (const group of chests.values()) group.children[1].material.opacity = 0.35 + 0.2 * Math.sin(time * 2.5);
    // Gölgeler yalnızca bir şey değişirken her karede, boştayken arada bir çizilir.
    const anchor = `${sun.target.position.x}|${sun.target.position.z}|${sun.shadow.camera.right}`;
    if (tweens.size || lightBlend < 1 || anchor !== shadowAnchor || View.frames % 8 === 0) {
      renderer.shadowMap.needsUpdate = true;
      shadowAnchor = anchor;
    }
    renderer.render(scene, camera);
    View.frames += 1;
    adaptQuality(dt);
  }

  // Kare hızı düşerse çizim çözünürlüğünü kısar, rahatlayınca geri açar.
  let quality = 1;
  let slowTime = 0;
  let fastTime = 0;
  let shadowAnchor = "";
  function adaptQuality(dt) {
    if (dt > 0.034) {
      slowTime += dt;
      fastTime = 0;
    } else {
      slowTime = Math.max(0, slowTime - dt);
      fastTime = dt < 0.019 ? fastTime + dt : 0;
    }
    if (slowTime > 0.9 && quality > 0.6) setQuality(quality - 0.1);
    else if (fastTime > 9 && quality < 1) setQuality(quality + 0.1);
  }
  function setQuality(value) {
    quality = clamp(value, 0.6, 1);
    slowTime = 0;
    fastTime = 0;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5) * quality);
  }

  function resize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5) * quality);
    renderer.setSize(width, height);
    camera.aspect = width / height;
    // Kenar çubuğu sağda durduğu için sahnenin merkezi sola kayar.
    const panel = Math.min(290, width * 0.3);
    camera.setViewOffset(width, height, panel / 2, 0, width, height);
    camera.updateProjectionMatrix();
  }

  const raycaster = new THREE.Raycaster();
  function pick(clientX, clientY) {
    const point = new THREE.Vector2(clientX / window.innerWidth * 2 - 1, 1 - clientY / window.innerHeight * 2);
    raycaster.setFromCamera(point, camera);
    const { origin, direction } = raycaster.ray;
    let bestUnit = null;
    let bestDistance = Infinity;
    const bottom = new THREE.Vector3();
    const top = new THREE.Vector3();
    for (const view of units.values()) {
      if (!view.root.visible) continue;
      bottom.copy(view.root.position).setY(view.root.position.y + 0.25);
      top.copy(bottom).setY(bottom.y + (view.mounted ? 0.75 : 0.6));
      const gap = raycaster.ray.distanceSqToSegment(bottom, top);
      const far = origin.distanceTo(bottom);
      if (gap < 0.075 && far < bestDistance) {
        bestDistance = far;
        bestUnit = view.id;
      }
    }
    if (bestUnit !== null) {
      const unit = E.unitById(state, bestUnit);
      if (unit) return unit.hex;
    }
    const start = (1.4 - origin.y) / direction.y;
    const end = (-0.5 - origin.y) / direction.y;
    for (let i = 0; i <= 48; i++) {
      const t = start + (end - start) * i / 48;
      const x = origin.x + direction.x * t;
      const y = origin.y + direction.y * t;
      const z = origin.z + direction.z * t;
      const [c, r] = cellAt(x, z);
      const ground = E.inside(c, r) && E.MAP[E.id(c, r)] === "b" ? 0.14 : Math.max(heightAt(x, z), WATER);
      if (y <= ground || i === 48) return E.inside(c, r) ? E.id(c, r) : null;
    }
    return null;
  }

  function makeGlowTexture() {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 64;
    const context = canvas.getContext("2d");
    const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, "rgba(255,255,255,1)");
    gradient.addColorStop(0.3, "rgba(255,255,255,0.45)");
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    context.fillStyle = gradient;
    context.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(canvas);
  }

  function makeEnvironment() {
    const dome = new THREE.Scene();
    dome.add(new THREE.Mesh(new THREE.SphereGeometry(10, 24, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: "varying vec3 vP; void main(){ vec3 c = mix(vec3(0.13, 0.12, 0.10), vec3(0.42, 0.52, 0.7), smoothstep(-0.15, 0.5, vP.y)); c += vec3(3.4, 3.0, 2.3) * smoothstep(0.86, 0.97, dot(vP, normalize(vec3(0.4, 0.8, 0.45)))); c += vec3(0.5, 0.6, 0.9) * smoothstep(0.9, 0.98, dot(vP, normalize(vec3(-0.8, 0.25, -0.4)))); gl_FragColor = vec4(c, 1.0); }",
    })));
    const generator = new THREE.PMREMGenerator(renderer);
    const texture = generator.fromScene(dome, 0.03).texture;
    generator.dispose();
    return texture;
  }

  // Yan panel ve pencereler için, aynı 3D modelden portre çeker.
  const portraits = new Map();
  function portrait(typeId, side, bust = false) {
    const team = typeof side === "string" ? side : state.sides[side].color;
    const key = `${typeId}|${team}|${bust}`;
    if (portraits.has(key)) return portraits.get(key);
    const size = bust ? 420 : 200;
    const type = E.TYPES[typeId];
    const stage = new THREE.Scene();
    const material = F.heroMaterial(color(type.tint || team));
    const { mesh: model, parts } = F.build(type.model, material, 0);
    if (parts.elite && type.level < 2) parts.elite.scale.setScalar(0.0001);
    if (parts.wingL) {
      F.pose(parts.wingL, 0, -0.55, 0.1);
      F.pose(parts.wingR, 0, 0.55, -0.1);
    }
    model.rotation.y = bust ? 0.35 : 0.5;
    stage.add(model, new THREE.HemisphereLight(0xdfe8ff, 0x6b5a48, 0.55));
    const front = new THREE.DirectionalLight(0xffecd0, 0.72);
    front.position.set(3, 5, 5);
    const rim = new THREE.DirectionalLight(0x88aaff, 0.6);
    rim.position.set(-4, 3, -4);
    stage.add(front, rim);
    stage.updateMatrixWorld(true);
    // Kafanın gerçek yüksekliğine göre kadraj: cüce de ent de ortada durur.
    const giant = type.race === "monster";
    const head = new THREE.Vector3().setFromMatrixPosition((parts.head || parts.mhead).matrixWorld);
    const top = head.y + (giant ? 0.5 : 0.24);
    const wide = { bat: 1.5, gryphon: 1.6, caravan: 1.7, crab: 2.2, scorpion: 1.7, elderdragon: 1.35 }[type.model] || (parts.wingL ? 1.3 : 1);
    const eye = new THREE.PerspectiveCamera(24, 1, 0.1, 20);
    // Yaya birimler belden yukarı görünür; atlılar, kanatlılar ve canavarlar bütün olarak.
    const onFoot = parts.head && !parts.mhead && !parts.wingL && !giant && wide === 1;
    const span = bust ? (giant ? 2.0 : 0.72) : onFoot ? top * 0.72 : (top + 0.22) * wide;
    const middle = bust ? top - (giant ? 0.6 : 0.27) : onFoot ? top * 0.68 : (top + 0.06) / 2;
    eye.position.set(0, middle + 0.12, span / (2 * Math.tan(12 * Math.PI / 180)) + 0.35);
    eye.lookAt(0, middle, 0);
    const target = new THREE.WebGLRenderTarget(size, size, { samples: 4, encoding: THREE.sRGBEncoding });
    const night = shared.uNight.value;
    shared.uNight.value = 0;
    const cold = F.shared.uTime.value;
    renderer.setClearColor(0x000000, 0);
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(stage, eye);
    const pixels = new Uint8Array(size * size * 4);
    renderer.readRenderTargetPixels(target, 0, 0, size, size, pixels);
    renderer.setRenderTarget(null);
    renderer.setClearColor(0x05070b, 1);
    shared.uNight.value = night;
    F.shared.uTime.value = cold;
    target.dispose();
    material.dispose();
    model.skeleton.dispose();
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const context = canvas.getContext("2d");
    const image = context.createImageData(size, size);
    for (let y = 0; y < size; y++) image.data.set(pixels.subarray((size - 1 - y) * size * 4, (size - y) * size * 4), y * size * 4);
    context.putImageData(image, 0, 0);
    const url = canvas.toDataURL();
    if (!renderer.getContext().isContextLost()) portraits.set(key, url);
    return url;
  }

  async function init(canvas) {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    cheapShadows();
    renderer.setClearColor(0x05070b, 1);
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(36, 1, 0.5, 120);
    clock = new THREE.Clock();
    glowTexture = makeGlowTexture();
    F.unpack();
    F.setEnvironment(makeEnvironment());
    staticMaterial = F.sceneryMaterial();
    skyDome = new THREE.Mesh(new THREE.SphereGeometry(60, 24, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, uniforms: { uSky: { value: new THREE.Color() }, uSun: { value: new THREE.Color() }, uNight: F.shared.uNight },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: "uniform vec3 uSky; uniform vec3 uSun; uniform float uNight; varying vec3 vP; void main(){ float h = clamp(vP.y * 2.2, 0.0, 1.0); vec3 low = mix(uSun * 0.75, uSun * 0.10, uNight); vec3 c = mix(low, uSky * mix(0.75, 0.10, uNight), pow(h, 0.6)); c *= smoothstep(-0.06, 0.15, vP.y); gl_FragColor = vec4(c, 1.0);\n#include <encodings_fragment>\n}",
    }));
    skyDome.renderOrder = -5;
    skyDome.frustumCulled = false;
    scene.add(skyDome);
    hemisphere = new THREE.HemisphereLight(0xffffff, 0x444444, 0.6);
    sun = new THREE.DirectionalLight(0xffffff, 1);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.02;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 60;
    scene.add(hemisphere, sun, sun.target);
    LIGHT.forEach((entry) => prepared.push(prepareLight(entry)));
    lightTo = prepared[0];
    lightFrom = lightTo;
    FX.init(scene);
    FX.update(0, 0, 600);
    window.addEventListener("resize", resize);
    canvas.addEventListener("webglcontextlost", () => View.onLost?.());
    // three.js kendi iç durumunu bu olayda yeniler; dünyayı ondan sonra kurarız.
    canvas.addEventListener("webglcontextrestored", () => setTimeout(revive, 0));
    resize();
  }

  /** Ekran kartı bağlamı düşüp geri geldiğinde çizilen her şeyi baştan kurar; savaşın durumu değişmez. */
  function revive() {
    cheapShadows();
    sun.shadow.map?.dispose();
    sun.shadow.map = null;
    F.setEnvironment(makeEnvironment());
    builtKey = "";
    if (world && !View.paused) buildWorld(state);
    View.onRevive?.();
  }

  /** Haritayı ve kaleleri kurar; taraf renkleri için durum gerekir. */
  function clearWorld() {
    if (!world) return;
    for (const view of [...units.values()]) disposeView(view);
    world.traverse((object) => {
      if (object.isInstancedMesh) object.dispose();
      const shares = object.userData.lods || object.material === staticMaterial || [...banners.values()].includes(object.material);
      if (object.geometry && !shares) object.geometry.dispose();
      if (object.material && !shares) {
        object.material.map?.dispose?.();
        object.material.uniforms?.uMap?.value?.dispose();
        object.material.dispose();
      }
    });
    scene.remove(world);
    flags.clear();
    chests.clear();
    builtCorners.clear();
    villageGlows.length = 0;
    waving.length = 0;
    embers.length = 0;
    fires.clear();
    goalMark = null;
  }

  let builtKey = "";
  /** Haritayı ve kaleleri kurar. Aynı harita ve ordularla yeniden çağrılırsa eskisini kullanır. */
  function buildWorld(newState) {
    state = newState;
    const key = E.mapKey + state.sides.map((side) => side.faction + side.color + (side.keep ?? "")).join();
    if (key !== builtKey) {
      clearWorld();
      builtKey = key;
      Object.assign(field, { map: E.MAP, w: E.W, h: E.H });
      REGION.x1 = 1.5 * (E.W - 1) + 3.6;
      REGION.z1 = S3 * (E.H - 0.5) + 2.2;
      world = new THREE.Group();
      scene.add(world);
      buildGround();
      buildWater();
      buildDecor();
      buildOverlay();
      buildPrints();
    } else {
      fires.clear();
      for (const view of [...units.values()]) disposeView(view);
    }
    sync(state);
    markGoal();
    setWeather(state.weather);
    setTod(E.TOD.indexOf(E.todAt(state.turn)), true);
    shadowAnchor = "";
    if (!View.frames && !started) {
      started = true;
      requestAnimationFrame(frame);
    }
  }
  let started = false;

  function focus(h, instant) {
    cam.wantX = hexX(h);
    cam.wantZ = hexZ(h);
    if (instant) {
      cam.x = cam.wantX;
      cam.z = cam.wantZ;
    }
  }

  function isOnScreen(h) {
    const point = new THREE.Vector3(hexX(h), 0, hexZ(h)).project(camera);
    const panel = 1 - 2 * 290 / window.innerWidth;
    return point.x > -0.85 && point.x < panel - 0.1 && Math.abs(point.y) < 0.75;
  }

  const screenOf = (h, lift = 0) => {
    const point = new THREE.Vector3(hexX(h), standY(h) + lift, hexZ(h)).project(camera);
    return { x: (point.x * 0.5 + 0.5) * window.innerWidth, y: (-point.y * 0.5 + 0.5) * window.innerHeight };
  };

  const View = {
    paused: false,
    /** Dünya kurulmadan önce portre çekebilmek için. */
    adopt(newState) { state = newState; },
    resync() { sync(state, ...lastSight); },
    speed: 1, haste: 1, shake: 0, close: false, closeUp: "key", showGrid: true,
    /** Sekme gizliyken kare çizilmez; canlandırma beklenirse savaş durur, o yüzden anında geçilir. */
    get instant() { return instantly || View.skip || document.hidden; },
    /** Kalabalık savaşta uzaktaki tek bir hamleyi canlandırmadan geçmek için. */
    skip: false,
    set instant(value) { instantly = value; }, frames: 0, cam, REGION, onFrame: null, onLost: null, onRevive: null,
    init, buildWorld, sync, setTod, setOverlay, setHover, setPath, focus, isOnScreen, screenOf, pick, portrait,
    playMove, playAttack, playRecruit, playLevelUp, playPower, playRaise, playDeath, setWeather, coolFires, ignite, markGoal, heal: (id) => units.get(id) && FX.heal(chestOf(units.get(id)).setY(units.get(id).root.position.y + 0.3)), floatText, wait, hexX, hexZ,
    groundCanvas: () => groundCanvas,
    info: () => ({ ...renderer.info.render, quality }),
    internals: () => ({ renderer, scene, camera, sun, water, overlay }),
  };
  window.View = View;
})();
