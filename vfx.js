// Efektler. Parçacıklar tek çizimde, hareketleri ekran kartında hesaplanır. Renkler doğrusal ve 1'den parlak olabilir;
// mercek.js parlak yerleri ışıldatır. Hangi birimin hangi efekti taşıdığı ruh.js'tedir.
(function () {
  "use strict";

  const MAX = 4200;
  const STREAKS = 900;
  const systems = {};
  let scene = null;
  let now = 0;
  let light = null;
  let lightLife = 0;
  let lightPower = 0;
  const color = new THREE.Color();
  const live = new Set();
  const lit = { value: new THREE.Color(0.8, 0.8, 0.8) };
  const OUT = "\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n";
  const NOISE = `
    float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
    float h3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
      return mix(mix(mix(h3(i), h3(i+vec3(1,0,0)), f.x), mix(h3(i+vec3(0,1,0)), h3(i+vec3(1,1,0)), f.x), f.y), mix(mix(h3(i+vec3(0,0,1)), h3(i+vec3(1,0,1)), f.x), mix(h3(i+vec3(0,1,1)), h3(i+vec3(1,1,1)), f.x), f.y), f.z); }`;
  const linear = (tone) => new THREE.Color(tone).convertSRGBToLinear();
  /** Işıyan renk: doğrusal ve güçlendirilmiş. */
  const hot = (tone, gain = 2.4) => linear(tone).multiplyScalar(window.Lens?.on === false ? gain * 0.6 : gain);

  // ---------------------------------------------------------------- parçacıklar

  // Uçuşan küçük şeyler tek resimde durur; sıra numarası şeklini seçer.
  const SHAPES = { leaf: 0, petal: 1, feather: 2, bone: 3, snow: 4, rune: 5, star: 6, drop: 7, skull: 8, scale: 9, splinter: 10, cross: 11, sand: 12, bat: 13, sun: 14, moon: 15 };
  function atlas() {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 512;
    const g = canvas.getContext("2d");
    const cell = (i, paint) => {
      g.save();
      g.translate((i % 4) * 128 + 64, Math.floor(i / 4) * 128 + 64);
      g.fillStyle = g.strokeStyle = "#fff";
      g.lineCap = g.lineJoin = "round";
      paint();
      g.restore();
    };
    const shape = (path, more) => { g.beginPath(); path(); g.fill(); more?.(); };
    const vein = (a, b, w = 4, alpha = 0.45) => { g.strokeStyle = `rgba(0,0,0,${alpha})`; g.lineWidth = w; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); };
    cell(0, () => shape(() => { g.moveTo(0, -50); g.bezierCurveTo(38, -24, 34, 26, 0, 52); g.bezierCurveTo(-34, 26, -38, -24, 0, -50); }, () => { vein([0, -40], [0, 50]); for (const y of [-16, 4, 24]) { vein([0, y], [18, y - 12], 3); vein([0, y], [-18, y - 12], 3); } }));
    cell(1, () => shape(() => { g.moveTo(0, 46); g.bezierCurveTo(-46, 16, -36, -44, -8, -44); g.lineTo(0, -32); g.lineTo(8, -44); g.bezierCurveTo(36, -44, 46, 16, 0, 46); }, () => vein([0, 40], [0, -10], 5, 0.18)));
    cell(2, () => shape(() => { g.moveTo(-4, 54); g.bezierCurveTo(-30, 10, -22, -40, 6, -54); g.bezierCurveTo(28, -30, 22, 20, 0, 54); }, () => { vein([-2, 56], [5, -44], 4); for (let y = -30; y < 36; y += 11) { vein([1, y], [16, y - 10], 2); vein([1, y], [-16, y - 8], 2); } }));
    cell(3, () => { g.lineWidth = 16; g.beginPath(); g.moveTo(-26, 26); g.lineTo(26, -26); g.stroke(); for (const [x, y] of [[-34, 20], [-20, 34], [34, -20], [20, -34]]) shape(() => g.arc(x, y, 12, 0, 7)); });
    cell(4, () => { g.lineWidth = 7; for (let i = 0; i < 6; i++) { g.rotate(Math.PI / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -52); g.moveTo(0, -30); g.lineTo(14, -44); g.moveTo(0, -30); g.lineTo(-14, -44); g.stroke(); } });
    cell(5, () => { g.lineWidth = 9; g.beginPath(); g.moveTo(-14, 46); g.lineTo(-14, -46); g.lineTo(22, -18); g.lineTo(-14, 6); g.lineTo(24, 42); g.stroke(); });
    cell(6, () => shape(() => { for (let i = 0; i < 8; i++) { const r = i % 2 ? 11 : 54; g.lineTo(Math.cos(i * Math.PI / 4) * r, Math.sin(i * Math.PI / 4) * r); } }));
    cell(7, () => shape(() => { g.moveTo(0, -50); g.bezierCurveTo(14, -14, 34, 6, 30, 26); g.arc(0, 24, 30, 0, Math.PI); g.bezierCurveTo(-34, 6, -14, -14, 0, -50); }));
    cell(8, () => { shape(() => g.arc(0, -10, 38, 0, 7)); g.fillRect(-20, 16, 40, 26); g.globalCompositeOperation = "destination-out"; shape(() => g.arc(-15, -6, 11, 0, 7)); shape(() => g.arc(15, -6, 11, 0, 7)); for (const x of [-9, 3]) g.fillRect(x, 28, 5, 16); });
    cell(9, () => shape(() => { g.moveTo(0, 50); g.bezierCurveTo(44, 16, 40, -40, 0, -46); g.bezierCurveTo(-40, -40, -44, 16, 0, 50); }, () => { g.strokeStyle = "rgba(0,0,0,.35)"; g.lineWidth = 7; g.stroke(); }));
    cell(10, () => shape(() => { g.moveTo(-9, 54); g.lineTo(-13, -10); g.lineTo(0, -56); g.lineTo(8, -16); g.lineTo(12, 48); }));
    cell(11, () => { const glow = g.createRadialGradient(0, 0, 0, 0, 0, 56); glow.addColorStop(0, "#fff"); glow.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = glow; g.fillRect(-56, -5, 112, 10); g.fillRect(-5, -56, 10, 112); });
    cell(12, () => { for (let i = 0; i < 26; i++) { const a = i * 2.4; const r = 9 * Math.sqrt(i); shape(() => g.arc(Math.cos(a) * r, Math.sin(a) * r, 5, 0, 7)); } });
    cell(13, () => shape(() => { g.moveTo(0, 20); g.quadraticCurveTo(-18, 2, -56, 12); g.quadraticCurveTo(-40, -28, -10, -16); g.lineTo(-6, -30); g.lineTo(0, -20); g.lineTo(6, -30); g.lineTo(10, -16); g.quadraticCurveTo(40, -28, 56, 12); g.quadraticCurveTo(18, 2, 0, 20); }));
    cell(14, () => { shape(() => g.arc(0, 0, 22, 0, 7)); g.lineWidth = 8; for (let i = 0; i < 8; i++) { g.rotate(Math.PI / 4); g.beginPath(); g.moveTo(0, -33); g.lineTo(0, -52); g.stroke(); } });
    cell(15, () => shape(() => { g.arc(0, 0, 46, 0.6, 5.7); g.arc(20, 0, 34, 5.2, 1.1, true); }));
    const texture = new THREE.CanvasTexture(canvas);
    texture.generateMipmaps = true;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    return texture;
  }

  const KINDS = {
    glow: {
      additive: true, order: 8,
      body: `float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float core = pow(1.0 - r, 2.4);
        float fade = smoothstep(0.0, 0.06, vAge) * (1.0 - vAge * vAge); vec3 tone = mix(vTone.rgb, vec3(1.0), core * 0.45 * (1.0 - vAge));
        gl_FragColor = vec4(tone * vTone.a * (1.0 + core), core * fade);`,
    },
    smoke: {
      additive: false, order: 7,
      body: `vec2 q = gl_PointCoord - 0.5; float a = vSeed * 6.28 + vAge * 0.8; q = mat2(cos(a), -sin(a), sin(a), cos(a)) * q; float r = length(q) * 2.0;
        float puff = smoothstep(1.0, 0.2, r + 0.6 * (n2(q * 5.0 + vSeed * 20.0) * 0.65 + n2(q * 11.0 - vSeed * 9.0) * 0.35 - 0.4)); if (puff < 0.01) discard;
        float top = 0.72 + 0.5 * clamp(0.5 - q.y * 1.6, 0.0, 1.0);
        gl_FragColor = vec4(vTone.rgb * uLight * top * (0.7 + 0.6 * n2(q * 7.0 + 9.0)), puff * vTone.a * smoothstep(0.0, 0.12, vAge) * (1.0 - vAge));`,
    },
    bits: {
      additive: false, order: 7, map: true,
      // Büyüklüğün tam kısmı şekli, kesirli kısmı ışıma payını taşır.
      body: `float a = vSeed * 6.28 + vAge * (vSeed - 0.5) * 16.0; vec2 q = gl_PointCoord - 0.5; q = mat2(cos(a), -sin(a), sin(a), cos(a)) * q; q.x /= 0.35 + 0.65 * abs(cos(vAge * 9.0 + vSeed * 20.0)); if (max(abs(q.x), abs(q.y)) > 0.48) discard;
        float k = floor(vShape.x + 0.5); vec2 uv = (vec2(mod(k, 4.0), floor(k / 4.0)) + q + 0.5) / 4.0; vec4 t = texture2D(uMap, vec2(uv.x, 1.0 - uv.y)); float alpha = t.a * smoothstep(0.0, 0.05, vAge) * (1.0 - smoothstep(0.7, 1.0, vAge)); if (alpha < 0.03) discard;
        gl_FragColor = vec4(vTone.rgb * t.rgb * mix(uLight * 1.15, vec3(2.6), vShape.y) * vTone.a, alpha);`,
    },
  };
  let shapes = null;
  function makeSystem({ additive, order, body, map }) {
    const geometry = new THREE.BufferGeometry();
    const make = (name, size) => {
      const attribute = new THREE.BufferAttribute(new Float32Array(MAX * size), size);
      attribute.setUsage(THREE.DynamicDrawUsage);
      geometry.setAttribute(name, attribute);
      return attribute;
    };
    const attributes = { position: make("position", 3), aVelocity: make("aVelocity", 4), aLife: make("aLife", 4), aTone: make("aTone", 4), ...(map ? { aShape: make("aShape", 2) } : {}) };
    attributes.aLife.array.fill(-99);
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { uTime: { value: 0 }, uScale: { value: 600 }, uLight: lit, uMap: { value: map ? shapes : null } },
      vertexShader: `attribute vec4 aVelocity; attribute vec4 aLife; attribute vec4 aTone; uniform float uTime; uniform float uScale;
        varying vec4 vTone; varying float vAge; varying float vSeed; ${map ? "attribute vec2 aShape; varying vec2 vShape;" : ""}
        void main(){ float age = uTime - aLife.x; float t = age / aLife.y; vAge = t; vTone = aTone; vSeed = fract(aLife.x * 7.31 + position.x * 3.7 + position.z * 5.1); ${map ? "vShape = aShape;" : ""}
          if (t < 0.0 || t > 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; return; }
          float drag = (1.0 - exp(-age * 2.2)) / 2.2;
          vec3 p = position + aVelocity.xyz * drag + vec3(0.0, aVelocity.w * age * age * 0.5, 0.0);
          p.xz += ${map ? "0.16" : "0.05"} * sin(vec2(age * ${map ? "3.1" : "7.0"} + vSeed * 30.0, age * ${map ? "2.6" : "6.0"} + vSeed * 50.0)) * t;
          vec4 view = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = mix(aLife.z, aLife.w, t) * uScale / -view.z; gl_Position = projectionMatrix * view; }`,
      fragmentShader: `varying vec4 vTone; varying float vAge; varying float vSeed; uniform vec3 uLight; uniform sampler2D uMap; ${map ? "varying vec2 vShape;" : ""} ${NOISE}
        void main(){ ${body} ${OUT} }`,
    });
    const points = new THREE.Points(geometry, material);
    points.frustumCulled = false;
    points.renderOrder = order;
    scene.add(points);
    return { mesh: points, attributes, next: 0, low: MAX, high: -1, size: MAX };
  }

  /** Kıvılcım ve damla: hızına doğru uzayan ince çizgiler. */
  function makeStreaks() {
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3));
    geometry.setIndex([0, 1, 2, 0, 2, 3]);
    geometry.instanceCount = STREAKS;
    const make = (name, size) => {
      const attribute = new THREE.InstancedBufferAttribute(new Float32Array(STREAKS * size), size);
      attribute.setUsage(THREE.DynamicDrawUsage);
      geometry.setAttribute(name, attribute);
      return attribute;
    };
    const attributes = { aFrom: make("aFrom", 3), aVelocity: make("aVelocity", 4), aLife: make("aLife", 4), aTone: make("aTone", 4) };
    attributes.aLife.array.fill(-99);
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { uTime: { value: 0 }, uScale: { value: 600 }, uLight: lit },
      vertexShader: `attribute vec3 aFrom; attribute vec4 aVelocity; attribute vec4 aLife; attribute vec4 aTone; uniform float uTime; varying vec4 vTone; varying vec2 vP; varying float vAge;
        vec3 spot(float age){ float drag = (1.0 - exp(-age * 1.6)) / 1.6; return aFrom + aVelocity.xyz * drag + vec3(0.0, aVelocity.w * age * age * 0.5, 0.0); }
        void main(){ float age = uTime - aLife.x; float t = age / aLife.y; vTone = aTone; vP = position.xy; vAge = t;
          if (t < 0.0 || t > 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
          vec4 a = modelViewMatrix * vec4(spot(age), 1.0), b = modelViewMatrix * vec4(spot(max(0.0, age - aLife.w)), 1.0);
          vec2 d = a.xy - b.xy; d = length(d) < 1e-4 ? vec2(0.0, 1.0) : normalize(d);
          vec4 p = mix(b, a, position.y); p.xy += vec2(-d.y, d.x) * position.x * aLife.z * (0.25 + 0.75 * position.y); gl_Position = projectionMatrix * p; }`,
      fragmentShader: `varying vec4 vTone; varying vec2 vP; varying float vAge; uniform vec3 uLight;
        void main(){ float edge = 1.0 - vP.x * vP.x; float k = edge * vP.y * (1.0 - vAge * vAge); vec3 c = mix(vTone.rgb, vec3(1.0), pow(vP.y, 6.0) * 0.5 * step(0.0, vTone.a));
          bool wet = vTone.a < 0.0; gl_FragColor = vec4(c * (wet ? uLight.r : vTone.a), 1.0); ${OUT} gl_FragColor = wet ? vec4(gl_FragColor.rgb * k, k) : vec4(gl_FragColor.rgb * k, 0.0); }`,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = 8;
    scene.add(mesh);
    return { mesh, attributes, next: 0, low: STREAKS, high: -1, size: STREAKS };
  }
  function claim(system) {
    const i = system.next;
    system.next = (i + 1) % system.size;
    system.low = Math.min(system.low, i);
    system.high = Math.max(system.high, i);
    return i;
  }
  const many = (count) => Math.floor(window.VFX.budget >= 1 ? count : count * window.VFX.budget + Math.random());
  const any = () => {
    const a = Math.random() * 6.283;
    const z = Math.random() * 2 - 1;
    const flat = Math.sqrt(1 - z * z);
    return [Math.cos(a) * flat, z, Math.sin(a) * flat];
  };

  /** Bir avuç parçacık bırakır. at: konum; push: ortak hız; spread: dağılma; size: [ilk, son]; shape: uçuşan parça (leaf, petal, bone…). */
  function emit({ at, count = 8, push = null, spread = 1, radius = 0.05, life = 0.6, size = [0.12, 0.02], tone = 0xffaa55, gain = 1, lift = 0, smoke = false, shape = null, shine = 0 }) {
    const system = systems[shape ? "bits" : smoke ? "smoke" : "glow"];
    const { position, aVelocity, aLife, aTone, aShape } = system.attributes;
    color.set(tone).convertSRGBToLinear();
    const force = smoke || shape ? gain : gain * (window.Lens?.on === false ? 0.9 : 1.7);
    for (let k = many(count); k > 0; k--) {
      const i = claim(system);
      const d = any();
      const speed = spread * (0.35 + 0.65 * Math.random());
      position.setXYZ(i, at.x + d[0] * radius * Math.random(), at.y + d[1] * radius * Math.random(), at.z + d[2] * radius * Math.random());
      aVelocity.setXYZW(i, d[0] * speed + (push ? push.x : 0), d[1] * speed + (push ? push.y : 0), d[2] * speed + (push ? push.z : 0), lift);
      aLife.setXYZW(i, now, life * (0.6 + 0.8 * Math.random()), size[0] * (0.7 + 0.6 * Math.random()), size[1]);
      const tint = shape ? 0.8 + 0.4 * Math.random() : 1;
      aTone.setXYZW(i, color.r * tint, color.g * tint, color.b * tint, force);
      aShape?.setXY(i, SHAPES[shape], shine);
    }
  }
  /** Çizgi halinde saçılan kıvılcım ya da (wet) damla. */
  function streak({ at, count = 10, push = null, spread = 2, life = 0.4, width = 0.012, length = 0.05, tone = 0xffd59a, gain = 3, lift = -6, wet = false }) {
    const system = systems.streak;
    const { aFrom, aVelocity, aLife, aTone } = system.attributes;
    color.set(tone).convertSRGBToLinear();
    for (let k = many(count); k > 0; k--) {
      const i = claim(system);
      const d = any();
      const speed = spread * (0.3 + 0.9 * Math.random());
      aFrom.setXYZ(i, at.x, at.y, at.z);
      aVelocity.setXYZW(i, d[0] * speed + (push ? push.x : 0), Math.abs(d[1]) * speed * 0.8 + (push ? push.y : 0), d[2] * speed + (push ? push.z : 0), lift);
      aLife.setXYZW(i, now, life * (0.5 + Math.random()), width * (0.6 + 0.8 * Math.random()), length);
      aTone.setXYZW(i, color.r, color.g, color.b, wet ? -1 : gain);
    }
  }
  const sparks = (at, toward, count = 14, tone = 0xffc878) => streak({ at, count, push: toward ? toward.clone().multiplyScalar(-0.6) : null, spread: 3.4, life: 0.42, tone, gain: 6 });

  function flash(at, tone, power = 2.4, life = 0.35) {
    if (lightLife > 0.12 && lightPower > power * 1.6) return;
    light.position.copy(at);
    light.color.set(tone).convertSRGBToLinear();
    lightPower = power * (window.Lens?.on === false ? 1 : 1.25);
    lightLife = life;
    light.userData.life = life;
  }

  // ---------------------------------------------------------------- kısa ömürlü ağlar

  /** step(k, mesh): 0..1. */
  function brief(mesh, seconds, step) {
    mesh.renderOrder = 8;
    mesh.frustumCulled = false;
    scene.add(mesh);
    const entry = { mesh, age: 0, seconds, step };
    step(0, mesh);
    live.add(entry);
    return mesh;
  }
  // Her gölgelendiriciden bir malzeme elde tutulur: program bellekte kalır, aynı efekt her doğduğunda yeniden derlenmez.
  const held = new Map();
  function release(material) {
    if (!material) return;
    const key = `${material.type}|${material.side}|${material.blending}|${Boolean(material.map)}|${material.fragmentShader || ""}`;
    if (!held.has(key)) held.set(key, material);
    else if (held.get(key) !== material) material.dispose();
  }
  const keep = new Set();
  const lasting = (geometry) => {
    keep.add(geometry);
    return geometry;
  };
  const glowMaterial = (tone, opacity = 1, gain = 2.2) => new THREE.MeshBasicMaterial({ color: hot(tone, gain), transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const shader = (uniforms, vertexShader, fragmentShader, more = {}) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms, vertexShader, fragmentShader, ...more });
  const PLAIN = "varying vec2 vUv; varying vec3 vP; void main(){ vUv = uv; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }";

  // Kavisli çelik izi: uçta ince ve parlak, arkada sönüp parçalanan, ortası hafif kabarık şerit.
  const ARC = lasting((() => {
    const [n, m] = [44, 6];
    const at = [];
    const uv = [];
    const index = [];
    for (let i = 0; i <= n; i++) {
      for (let j = 0; j <= m; j++) {
        const a = i / n * Math.PI * 1.02;
        const r = 0.56 + 0.44 * j / m;
        at.push(Math.cos(a) * r, Math.sin(a) * r * 0.96, 0.16 * Math.sin(a) * (1 - r));
        uv.push(i / n, j / m);
      }
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      const k = i * (m + 1) + j;
      index.push(k, k + 1, k + m + 2, k, k + m + 2, k + m + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    return g;
  })());
  /** edge: [kenar rengi, iz rengi, uçuşan parça, parça rengi] */
  function slash(at, facing, edge = 0xffffff, size = 0.85, tilt = 0.5, flip = false, strong = false) {
    const [rim, tail, bit, bitTone] = Array.isArray(edge) ? edge : [edge, edge];
    const uniforms = { uK: { value: 0 }, uRim: { value: hot(rim, strong ? 2.6 : 2.0) }, uTail: { value: hot(tail, strong ? 1.5 : 1.15) }, uSeed: { value: Math.random() * 40 } };
    const material = shader(uniforms, PLAIN, `uniform float uK; uniform vec3 uRim; uniform vec3 uTail; uniform float uSeed; varying vec2 vUv; ${NOISE}
      void main(){ float head = uK * 1.75; float a = vUv.x; float tail = smoothstep(head - 0.85, head, a) * step(a, head); float r = vUv.y;
        float rip = n2(vec2(a * 9.0 - uK * 3.0, r * 14.0 + uSeed)) * 0.6 + n2(vec2(a * 26.0, r * 5.0 - uSeed)) * 0.4;
        float body = tail * pow(r, 1.6) * smoothstep(0.15, 0.55, rip + tail * 0.5 - uK * 0.35);
        float rim = pow(r, 9.0) * smoothstep(1.0, 0.985, r) * tail; float tip = exp(-pow((a - head) * 16.0, 2.0)) * pow(r, 3.0);
        float fade = 1.0 - smoothstep(0.62, 1.0, uK);
        gl_FragColor = vec4(uTail * body + uRim * (rim + tip * 0.8), fade); ${OUT} }`);
    const mesh = new THREE.Mesh(ARC, material);
    mesh.position.copy(at);
    mesh.rotation.set(-Math.PI / 2 + tilt, facing + Math.PI, -0.1, "YXZ");
    const scale = size * (strong ? 1.18 : 1);
    mesh.scale.set(flip ? -scale : scale, scale, scale);
    brief(mesh, strong ? 0.3 : 0.24, (k) => { uniforms.uK.value = k; });
    if (bit) emit({ at, count: strong ? 9 : 4, radius: 0.5 * size, spread: 0.9, life: 1.0, size: [0.11, 0.07], tone: bitTone ?? tail, lift: -0.7, shape: bit, shine: 0.1 });
  }

  /** Mızrak ve ok ucunun hava izi: ileri fırlayan iğne. */
  const NEEDLE = lasting(new THREE.ConeGeometry(0.07, 1, 10, 1, true).rotateX(Math.PI / 2));
  function needle(at, toward, tone, size = 1) {
    const uniforms = { uK: { value: 0 }, uTone: { value: hot(tone, 1.7) } };
    const mesh = new THREE.Mesh(NEEDLE, shader(uniforms, PLAIN, `uniform float uK; uniform vec3 uTone; varying vec3 vP; void main(){ float z = vP.z + 0.5; gl_FragColor = vec4(uTone * (0.3 + z), smoothstep(0.0, 0.9, z) * (1.0 - uK) * (1.0 - uK)); ${OUT} }`));
    mesh.position.copy(at);
    mesh.lookAt(at.clone().add(toward));
    brief(mesh, 0.18, (k) => {
      uniforms.uK.value = k;
      mesh.scale.set(size * (1 - k * 0.6), size * (1 - k * 0.6), size * (0.6 + k * 0.8));
    });
  }

  function ring(at, tone, size = 1.2, seconds = 0.45, flat = true) {
    const uniforms = { uK: { value: 0 }, uTone: { value: hot(tone, 2.6) } };
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), shader(uniforms, PLAIN, `uniform float uK; uniform vec3 uTone; varying vec2 vUv; ${NOISE}
      void main(){ vec2 q = vUv * 2.0 - 1.0; float r = length(q); float a = atan(q.y, q.x); float w = mix(0.20, 0.05, uK); float front = mix(0.25, 0.94, sqrt(uK));
        float band = smoothstep(front - w, front, r) * smoothstep(front + 0.03, front, r); float torn = 0.65 + 0.6 * n2(vec2(a * 5.0, uK * 4.0));
        gl_FragColor = vec4(uTone * torn, band * pow(1.0 - uK, 1.3)); ${OUT} }`));
    if (flat) mesh.rotation.x = -Math.PI / 2;
    mesh.position.copy(at);
    mesh.scale.setScalar(size * 1.06);
    brief(mesh, seconds, (k) => { uniforms.uK.value = k; });
  }

  /** Yerde bir süre kalan iz: yanık, ayaz, çatlak, kan, ışık. */
  const DECALS = { scorch: [0x0d0806, 0xff5a12], frost: [0xcfeaff, 0x000000], crack: [0x1b140d, 0x000000], blood: [0x3a0605, 0x000000], holy: [0xffe9a8, 0xffe08a], dark: [0x120818, 0x7a2dff], sap: [0x20380e, 0x3c7a1a] };
  function decal(at, kind, size = 0.75, seconds = 5) {
    if (window.VFX.budget < 0.5) return;
    const [tone, heat] = DECALS[kind];
    const uniforms = { uK: { value: 0 }, uTone: { value: linear(tone) }, uHeat: { value: hot(heat, 3) }, uSeed: { value: Math.random() * 90 }, uLight: lit };
    const body = { crack: "float ridge = abs(n2(q * 4.0 + uSeed) - 0.5) * 2.0; float ink = smoothstep(0.16, 0.02, ridge * (0.5 + r)) * smoothstep(1.0, 0.5, r);", frost: "float s = abs(sin(a * 3.0 + n2(q * 3.0 + uSeed) * 1.4)); float ink = smoothstep(1.0, 0.1, r + 0.55 * s + 0.35 * n2(q * 9.0 + uSeed) - 0.25) * 0.7;", blood: "float ink = smoothstep(0.62, 0.42, r * 0.9 + 0.75 * n2(q * 3.2 + uSeed) - 0.18);" }[kind] || "float ink = smoothstep(1.0, 0.25, r + 0.55 * n2(q * 4.0 + uSeed)) * 0.85;";
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), shader(uniforms, PLAIN, `uniform float uK; uniform vec3 uTone; uniform vec3 uHeat; uniform vec3 uLight; uniform float uSeed; varying vec2 vUv; ${NOISE}
      void main(){ vec2 q = vUv * 2.0 - 1.0; float r = length(q); float a = atan(q.y, q.x); ${body}
        ink *= smoothstep(1.0, 0.85, r) * (1.0 - smoothstep(0.65, 1.0, uK)); if (ink < 0.01) discard;
        float glow = exp(-uK * 9.0) * smoothstep(0.35, 0.75, n2(q * 9.0 - uSeed)) * smoothstep(0.9, 0.2, r);
        gl_FragColor = vec4(uTone * uLight + uHeat * glow, ink * 0.85); ${OUT} }`, { blending: THREE.NormalBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    mesh.position.copy(at).setY(at.y + 0.07);
    mesh.rotation.y = Math.random() * 6;
    mesh.scale.set(size, 1, size);
    brief(mesh, seconds, (k) => { uniforms.uK.value = k; });
    mesh.renderOrder = 2;
  }

  /** Yere inen ağır darbe: yayılan halka, çatlak, sıçrayan toprak ve toz. */
  function quake(foot, size = 1) {
    const at = foot.clone().setY(foot.y + 0.07);
    ring(at, 0xd8b88a, 1.5 * size, 0.4);
    decal(foot, "crack", 0.85 * size, 4);
    emit({ at, count: Math.round(13 * size), radius: 0.25, spread: 1.7 * size, push: new THREE.Vector3(0, 1.6, 0), life: 0.7, size: [0.08, 0.05], tone: 0x6a5238, lift: -6, shape: "splinter" });
    emit({ at, count: Math.round(14 * size), radius: 0.3, spread: 1.2 * size, life: 1.0, size: [0.28, 0.8], tone: 0x9a8a70, gain: 0.45, lift: 0.25, smoke: true });
  }

  /** Patlama: kabaran, içi kaynayan, dışından soğuyan küre. */
  const BALL = lasting(new THREE.IcosahedronGeometry(1, 5));
  function blast(at, tones = [0xffe08a, 0xff6a1a, 0x3a0d04], size = 0.7, seconds = 0.5) {
    const uniforms = { uK: { value: 0 }, uA: { value: hot(tones[0], 2.3) }, uB: { value: hot(tones[1], 1.9) }, uC: { value: linear(tones[2]) }, uSeed: { value: Math.random() * 30 } };
    const mesh = new THREE.Mesh(BALL, shader(uniforms, `uniform float uK; uniform float uSeed; varying float vN; varying vec3 vV; varying vec3 vNor; ${NOISE}
      void main(){ float n = n3(position * 2.1 + uSeed + uK * 1.6) * 0.6 + n3(position * 5.0 - uK * 3.0 + uSeed) * 0.4; vN = n; vec3 p = position * (0.55 + 0.75 * n) * (0.25 + 0.95 * sqrt(uK)); p.y += uK * uK * 0.5;
        vec4 v = modelViewMatrix * vec4(p, 1.0); vV = -v.xyz; vNor = normalMatrix * normal; gl_Position = projectionMatrix * v; }`, `uniform float uK; uniform vec3 uA; uniform vec3 uB; uniform vec3 uC; varying float vN; varying vec3 vV; varying vec3 vNor;
      void main(){ float cool = uK * 1.35 + (0.5 - vN) * 0.9; if (vN < uK * 1.05 - 0.28) discard; float face = abs(dot(normalize(vNor), normalize(vV)));
        vec3 c = mix(uA, uB, smoothstep(-0.12, 0.28, cool)); c = mix(c, uC, smoothstep(0.38, 0.85, cool)); gl_FragColor = vec4(c, smoothstep(0.0, 0.35, face) * (1.0 - smoothstep(0.75, 1.0, uK))); ${OUT} }`, { side: THREE.FrontSide, blending: THREE.NormalBlending }));
    mesh.position.copy(at);
    mesh.scale.setScalar(size);
    brief(mesh, seconds, (k) => { uniforms.uK.value = k; });
  }

  function beam(at, tone, seconds = 0.7, width = 0.4) {
    // Kenarları ve tepesi eriyen ışık sütunu; içinde yükselen ışık çizgileri.
    const uniforms = { uK: { value: 0 }, uTone: { value: hot(tone, 2.6) } };
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(width, width * 1.25, 4, 32, 1, true), shader(uniforms, "varying vec3 vN; varying vec3 vV; varying vec2 vUv; void main(){ vUv = uv; vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -p.xyz; gl_Position = projectionMatrix * p; }",
      `uniform float uK; uniform vec3 uTone; varying vec3 vN; varying vec3 vV; varying vec2 vUv; ${NOISE} void main(){ float facing = abs(dot(normalize(vN), normalize(vV))); float soft = pow(facing, 2.6); float rise = smoothstep(1.0, 0.15, vUv.y);
        float streak = 0.55 + 0.8 * n2(vec2(vUv.x * 46.0, vUv.y * 3.0 - uK * 7.0)); gl_FragColor = vec4(uTone * streak, soft * rise * sin(3.1416 * uK)); ${OUT} }`));
    mesh.position.copy(at).setY(at.y + 1.95);
    brief(mesh, seconds, (k) => {
      uniforms.uK.value = k;
      mesh.scale.set(1 - 0.35 * k, 1, 1 - 0.35 * k);
    });
  }

  // Büyü mühürleri: her büyünün kendi dairesi yere çizilir, döner ve dağılır.
  const SIGILS = {
    fireball: ["flame", 3], holy: ["sun", 12], frost: ["snow", 6], shadow: ["eye", 5], vine: ["leaf", 8], foxfire: ["petal", 5], web: ["web", 8], gaze: ["eye", 3], star: ["star", 7], rune: ["rune", 8],
  };
  const sigils = new Map();
  function sigilTexture(kind) {
    const name = SIGILS[kind] ? kind : "rune";
    if (sigils.has(name)) return sigils.get(name);
    const [motif, count] = SIGILS[name];
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 512;
    const g = canvas.getContext("2d");
    g.translate(256, 256);
    g.strokeStyle = g.fillStyle = "#fff";
    const circle = (r, w) => { g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); };
    circle(246, 5);
    circle(214, 2.5);
    circle(128, 3);
    // Dış halkada yazı gibi çentikler
    for (let i = 0; i < 48; i++) {
      g.save();
      g.rotate(i * Math.PI / 24);
      g.lineWidth = 3;
      g.beginPath();
      const s = (i * 7919) % 5;
      g.moveTo(-5, -222); g.lineTo(-5 + s, -240); g.lineTo(5, -224 - s * 2); if (s > 2) g.lineTo(-3, -230);
      g.stroke();
      g.restore();
    }
    g.lineWidth = 3.5;
    const points = Array.from({ length: count }, (_, i) => [Math.sin(i * Math.PI * 2 / count) * 212, -Math.cos(i * Math.PI * 2 / count) * 212]);
    const skip = count > 4 ? (count % 2 ? Math.floor(count / 2) : count / 2 - 1) : 1;
    g.beginPath();
    points.forEach((p, i) => { g.moveTo(...p); g.lineTo(...points[(i + skip) % count]); });
    g.stroke();
    points.forEach(([x, y], i) => {
      g.save();
      g.translate(x * 0.79, y * 0.79);
      g.rotate(i * Math.PI * 2 / count);
      g.globalCompositeOperation = "destination-out";
      g.beginPath(); g.arc(0, 0, 25, 0, 7); g.fill();
      g.globalCompositeOperation = "source-over";
      g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 25, 0, 7); g.stroke();
      const k = { flame: 7, sun: 14, snow: 4, leaf: 0, petal: 1, star: 6, rune: 5, eye: 15, web: 4 }[motif];
      g.drawImage(shapes.image, (k % 4) * 128, Math.floor(k / 4) * 128, 128, 128, -18, -18, 36, 36);
      g.restore();
    });
    g.lineWidth = 3;
    for (let i = 0; i < count * 2; i++) { g.save(); g.rotate(i * Math.PI / count); g.beginPath(); g.moveTo(0, -60); g.lineTo(0, i % 2 ? -92 : -124); g.stroke(); g.restore(); }
    circle(58, 3);
    const k = { flame: 7, sun: 14, snow: 4, leaf: 0, petal: 1, star: 6, rune: 5, eye: 15, web: 11 }[motif];
    g.drawImage(shapes.image, (k % 4) * 128, Math.floor(k / 4) * 128, 128, 128, -46, -46, 92, 92);
    const texture = new THREE.CanvasTexture(canvas);
    texture.anisotropy = 4;
    sigils.set(name, texture);
    return texture;
  }
  function sigil(foot, tone, kind = "rune", size = 1, seconds = 0.85) {
    const uniforms = { uK: { value: 0 }, uMap: { value: sigilTexture(kind) }, uTone: { value: hot(tone, 3.2) } };
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), shader(uniforms, PLAIN, `uniform float uK; uniform sampler2D uMap; uniform vec3 uTone; varying vec2 vUv; ${NOISE}
      void main(){ vec2 q = vUv * 2.0 - 1.0; float r = length(q); float ink = texture2D(uMap, vUv).a; float draw = smoothstep(uK * 4.5, uK * 4.5 - 0.25, r); float gone = smoothstep(uK * 2.2 - 1.35, uK * 2.2 - 1.15, n2(q * 7.0) * 0.5 + r * 0.5);
        float haze = exp(-r * r * 3.0) * 0.16; gl_FragColor = vec4(uTone * (1.0 + 2.0 * exp(-pow((r - uK * 4.5) * 7.0, 2.0))), (ink + haze) * draw * gone * (1.0 - smoothstep(0.8, 1.0, uK))); ${OUT} }`, { polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 }));
    mesh.position.copy(foot).setY(foot.y + 0.08);
    mesh.scale.setScalar(0.82 * size);
    brief(mesh, seconds, (k) => {
      uniforms.uK.value = k;
      mesh.rotation.y = k * 1.3;
    });
  }

  const SHARD = lasting(new THREE.ConeGeometry(0.05, 0.42, 5).translate(0, 0.21, 0));
  function spikes(at, tone, count = 9, size = 1, seconds = 0.8) {
    const group = new THREE.Group();
    const material = new THREE.MeshPhongMaterial({ color: linear(tone), emissive: linear(tone).multiplyScalar(0.35), specular: 0xffffff, shininess: 120, flatShading: true, transparent: true, opacity: 0.9 });
    for (let i = 0; i < count; i++) {
      const a = i * 2.4;
      const spike = new THREE.Mesh(SHARD, material);
      const r = 0.08 + 0.035 * i;
      spike.position.set(Math.cos(a) * r * size, 0, Math.sin(a) * r * size);
      spike.rotation.set(Math.sin(a) * (0.35 + r), 0, -Math.cos(a) * (0.35 + r));
      spike.scale.setScalar(size * (1.25 - 0.05 * i + 0.4 * Math.random()));
      group.add(spike);
    }
    group.position.copy(at);
    brief(group, seconds, (k) => {
      group.scale.y = Math.min(1, k * 8) * (1 + 0.15 * Math.max(0, 1 - Math.abs(k - 0.14) * 20));
      material.opacity = 0.9 * (1 - k * k);
    });
  }

  function vines(at, seconds = 1.0) {
    const group = new THREE.Group();
    const material = new THREE.MeshLambertMaterial({ color: linear(0x4f8a2c), emissive: linear(0x1c4a10), transparent: true });
    for (let i = 0; i < 5; i++) {
      const points = [];
      for (let j = 0; j <= 14; j++) {
        const t = j / 14;
        const a = i * 1.257 + t * 6.5;
        points.push(new THREE.Vector3(Math.cos(a) * (0.46 - 0.22 * t), t * 1.05, Math.sin(a) * (0.46 - 0.22 * t)));
      }
      const curve = new THREE.CatmullRomCurve3(points);
      group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 30, 0.026, 5), material));
      for (let j = 1; j < 6; j++) {
        const thorn = new THREE.Mesh(SHARD, material);
        thorn.position.copy(curve.getPoint(j / 6));
        thorn.rotation.set(Math.random() * 3, Math.random() * 3, 1.4);
        thorn.scale.setScalar(0.34);
        group.add(thorn);
      }
    }
    group.position.copy(at);
    emit({ at: at.clone().setY(at.y + 0.4), count: 10, radius: 0.4, spread: 0.9, life: 1.2, size: [0.13, 0.08], tone: 0x7fc043, lift: -0.8, shape: "leaf" });
    brief(group, seconds, (k) => {
      group.scale.set(1, Math.min(1, k * 5), 1);
      group.children.forEach((mesh) => { if (mesh.geometry !== SHARD) mesh.geometry.setDrawRange(0, Math.floor(Math.min(1, k * 4) * mesh.geometry.index.count)); });
      material.opacity = 1 - Math.max(0, k - 0.7) / 0.3;
    });
  }

  /** Yere serilen örümcek ağı: hedefi ayağından yakalar. */
  function webbing(at, seconds = 1.4) {
    const group = new THREE.Group();
    const strand = new THREE.LineBasicMaterial({ color: hot(0xf2f8fc, 1.6), transparent: true });
    const line = (points) => group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), strand));
    const rise = (r, a) => 0.05 + Math.max(0, 0.5 - r) * 0.9 * (0.6 + 0.4 * Math.sin(a * 3));
    for (let k = 0; k < 12; k++) {
      const a = k * Math.PI / 6;
      line(Array.from({ length: 7 }, (_, j) => new THREE.Vector3(Math.cos(a) * j * 0.13, rise(j * 0.13, a), Math.sin(a) * j * 0.13)));
    }
    for (const r of [0.2, 0.36, 0.52, 0.68]) line(Array.from({ length: 25 }, (_, k) => new THREE.Vector3(Math.cos(k * Math.PI / 12) * r * (k % 2 ? 0.94 : 1), rise(r, k * Math.PI / 12), Math.sin(k * Math.PI / 12) * r * (k % 2 ? 0.94 : 1))));
    group.position.copy(at);
    brief(group, seconds, (k) => {
      group.scale.setScalar(0.3 + 0.7 * Math.min(1, k * 7));
      strand.opacity = 1 - Math.max(0, k - 0.65) / 0.35;
    });
  }

  /** Çatallanan yıldırım: ana kol, yan dallar ve ikinci bir çakış. */
  function lightning(from, to, tone = 0xbcd4ff) {
    const bolt = (a, b, width, rough, branches) => {
      const points = [];
      const count = 14;
      for (let i = 0; i <= count; i++) {
        const p = a.clone().lerp(b, i / count);
        if (i % count) p.add(new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(rough));
        points.push(p);
      }
      const curve = new THREE.CatmullRomCurve3(points, false, "catmullrom", 0.05);
      const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 42, width, 4), glowMaterial(tone, 1, 9));
      brief(mesh, 0.26, (k) => { mesh.material.opacity = k < 0.3 ? 1 : k < 0.42 ? 0.25 : (1 - k) * 1.5; });
      for (let i = 0; i < branches; i++) {
        const at = points[2 + Math.floor(Math.random() * 9)];
        bolt(at, at.clone().add(b.clone().sub(a).multiplyScalar(0.28)).add(new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.7, Math.random() - 0.5)), width * 0.5, rough * 0.6, 0);
      }
    };
    bolt(from, to, 0.016, from.distanceTo(to) * 0.085, 2);
  }

  // ---------------------------------------------------------------- saldırı türleri

  const TONES = {
    fireball: 0xff7a22, firearrow: 0xff7a22, breath: 0xff6a18, holy: 0xffefb0, frost: 0x7fd0ff, shadow: 0x9a4dff, vine: 0x7fe04a, gun: 0xffd890,
    gaze: 0xb4d44a, boulder: 0xb8ab94, net: 0xc9b083, arrow: 0xe8dcc0, spear: 0xe8dcc0, knife: 0xdfe8f2, shuriken: 0x9fe86a, foxfire: 0x7fd4ff, web: 0xe8f2fa, star: 0xc9b6ff, water: 0x5fc8e8,
  };
  const TYPE_TONES = { blade: 0xf4f8ff, pierce: 0xfff0cf, impact: 0xffd59a, fire: 0xff7a22, cold: 0x8fd6ff, arcane: 0xe7b6ff };
  const toneOf = (weapon) => TONES[weapon.anim] || TYPE_TONES[weapon.type];
  /** Silahın hava izi: önce birimin kendi rengi, büyülü silahta silahın rengi. */
  function edgeOf(weapon, view) {
    const soul = window.Soul?.of(view.type);
    if (["fire", "cold", "arcane"].includes(weapon.type)) return [0xffffff, TYPE_TONES[weapon.type], soul?.bit, soul?.bitTone];
    return soul ? [soul.edge, soul.tail, soul.bit, soul.bitTone] : [0xf2f7ff, TYPE_TONES[weapon.type]];
  }

  /** Havada giden şeyin izi; her karede çağrılır. */
  function trail(kind, at) {
    const puff = (tone, gain = 0.35) => emit({ at, count: 1, spread: 0.2, life: 0.8, size: [0.2, 0.5], tone, gain, lift: 0.7, smoke: true });
    if (kind === "fireball" || kind === "breath") {
      emit({ at, count: 3, spread: 0.35, life: 0.45, size: [0.34, 0.04], tone: 0xff6a1a, gain: 1.1, lift: 0.8 });
      streak({ at, count: 1, spread: 1.0, life: 0.5, tone: 0xffb040, gain: 5, lift: -2 });
      puff(0x2a2320);
    } else if (kind === "firearrow") {
      emit({ at, count: 2, spread: 0.15, life: 0.35, size: [0.2, 0.02], tone: 0xff7a22, lift: 0.6 });
    } else if (kind === "frost") {
      emit({ at, count: 3, spread: 0.3, life: 0.6, size: [0.22, 0.02], tone: 0x8fd6ff, lift: -0.8 });
      if (Math.random() < 0.5) emit({ at, count: 1, spread: 0.3, life: 0.9, size: [0.12, 0.06], tone: 0xe2f5ff, lift: -1, shape: "snow", shine: 0.6 });
      puff(0xc8e6f8, 0.2);
    } else if (kind === "shadow") {
      emit({ at, count: 3, spread: 0.45, life: 0.6, size: [0.3, 0.03], tone: 0x8a3dff, gain: 1.0 });
      emit({ at, count: 2, spread: 0.2, life: 0.8, size: [0.26, 0.55], tone: 0x160a26, gain: 0.6, smoke: true });
    } else if (kind === "holy") {
      emit({ at, count: 4, spread: 0.3, life: 0.6, size: [0.24, 0.01], tone: 0xffe9a0, lift: 0.4 });
      if (Math.random() < 0.4) emit({ at, count: 1, spread: 0.4, life: 0.7, size: [0.13, 0.02], tone: 0xfff2c0, lift: 0.3, shape: "star", shine: 1 });
    } else if (kind === "foxfire") {
      emit({ at, count: 3, spread: 0.3, life: 0.5, size: [0.30, 0.03], tone: 0x4fb8ff, gain: 1.1, lift: 0.9 });
      emit({ at, count: 1, spread: 0.15, life: 0.6, size: [0.12, 0.01], tone: 0xe8fbff, gain: 1.2, lift: 0.7 });
    } else if (kind === "web") {
      emit({ at, count: 3, spread: 0.35, life: 0.8, size: [0.07, 0.02], tone: 0xe8f2fa, gain: 0.9, lift: -0.6 });
    } else if (kind === "shuriken") {
      emit({ at, count: 1, spread: 0.08, life: 0.4, size: [0.10, 0.02], tone: 0x86e04a, gain: 0.7, lift: -0.2 });
    } else if (kind === "gaze") {
      emit({ at, count: 3, spread: 0.3, life: 0.6, size: [0.22, 0.02], tone: 0xc8e06a, lift: 0.2 });
    } else if (kind === "boulder") {
      emit({ at, count: 1, spread: 0.15, life: 0.6, size: [0.12, 0.3], tone: 0x9a9082, gain: 0.3, smoke: true });
    } else if (kind === "vine") {
      emit({ at, count: 2, spread: 0.4, life: 0.6, size: [0.14, 0.03], tone: 0x86e04a, lift: -1.2 });
      emit({ at, count: 1, spread: 0.5, life: 0.9, size: [0.12, 0.08], tone: 0x7fc043, lift: -1.0, shape: "leaf" });
    } else if (kind === "star") {
      emit({ at, count: 2, spread: 0.3, life: 0.6, size: [0.2, 0.02], tone: 0xb49cff, gain: 1.2 });
      emit({ at, count: 1, spread: 0.3, life: 0.8, size: [0.14, 0.02], tone: 0xe9e0ff, shape: "star", shine: 1 });
    } else if (kind === "water") {
      emit({ at, count: 3, spread: 0.4, life: 0.5, size: [0.2, 0.05], tone: 0x4fb4d8, gain: 0.8, lift: -3 });
      emit({ at, count: 1, spread: 0.6, life: 0.6, size: [0.07, 0.04], tone: 0xbfeaf6, lift: -5, shape: "drop", shine: 0.3 });
    } else if (kind === "arrow" || kind === "spear") {
      emit({ at, count: 1, spread: 0.02, life: 0.18, size: [0.05, 0.01], tone: 0xe8dcc0, gain: 0.5 });
    }
  }

  // Vurulandan ne saçılır: et kan, kemik kırık, ağaç yonga, pul pul döker.
  const SHED = {
    undead: ["bone", 0xe6dcc0], wose: ["splinter", 0x9a6a3c], drake: ["scale", 0xc8502a], naga: ["scale", 0x6fa05a], saurian: ["scale", 0x5f9a62], gryphon: ["feather", 0xe4d4b0], bat: ["bat", 0x4a2a34], elf: ["leaf", 0x8fc850],
    japan: ["petal", 0xffb8cc], frost: ["snow", 0xdff2ff], yeti: ["snow", 0xf2f8ff], wolf: ["snow", 0xf2f8ff], nomad: ["sand", 0xe6c88c], wagon: ["splinter", 0x8a5c34], engine: ["splinter", 0x8a5c34], monster: ["scale", 0x8a3a20], kami: ["petal", 0xffd8f0], yokai: ["petal", 0xd83a50], beast: ["scale", 0x7a4630], ogre: ["drop", 0x6a1410], spirit: ["star", 0xffe9b0],
  };
  const BLOODLESS = new Set(["undead", "wose", "wagon", "engine", "spirit"]);

  /** İsabet anı. at: gövde ortası, foot: ayak. who: { race: vurulanın ırkı, key, style }. */
  function impact(weapon, at, foot, toward, strong, who = {}) {
    const tone = toneOf(weapon);
    const kind = weapon.anim;
    const back = toward.clone().multiplyScalar(1.1);
    const floor = foot.clone().setY(foot.y + 0.08);
    const power = strong ? 1.35 : 1;
    if (kind === "holy" || kind === "star") {
      const pale = kind === "star" ? 0xd9ccff : 0xfff0b8;
      beam(foot, pale, 0.6, 0.3 * power);
      ring(floor, pale, 1.3 * power);
      decal(foot, "holy", 0.6, 1.6);
      emit({ at, count: 18, spread: 1.7, life: 0.8, size: [0.2, 0.01], tone: kind === "star" ? 0xb49cff : 0xffe9a0, lift: 0.6 });
      emit({ at, count: 9, spread: 1.3, life: 1.0, size: [0.2, 0.02], tone: pale, lift: 0.5, shape: "star", shine: 1 });
    } else if (kind === "frost") {
      spikes(foot, 0x8fd0f6, strong ? 15 : 10, power);
      decal(foot, "frost", 0.8 * power, 5);
      emit({ at, count: 16, spread: 1.6, life: 0.8, size: [0.16, 0.02], tone: 0xbfe9ff, lift: -2.2 });
      emit({ at, count: 9, spread: 1.5, life: 1.2, size: [0.16, 0.1], tone: 0xe2f5ff, lift: -1.1, shape: "snow", shine: 0.5 });
      emit({ at: foot, count: 7, spread: 0.8, life: 1.1, size: [0.4, 1.0], tone: 0xd5ecfa, gain: 0.3, smoke: true });
    } else if (kind === "water") {
      ring(floor, 0x8fe0f2, 1.5 * power);
      streak({ at, count: 26, push: back, spread: 2.6, life: 0.6, width: 0.016, length: 0.06, tone: 0x9fdcec, lift: -7, wet: true });
      emit({ at, count: 12, spread: 1.6, life: 0.7, size: [0.11, 0.06], tone: 0xbfeaf6, lift: -5, shape: "drop", shine: 0.3 });
      emit({ at: foot, count: 8, spread: 0.9, life: 0.8, size: [0.4, 0.9], tone: 0xd6eef4, gain: 0.35, smoke: true });
    } else if (kind === "shadow") {
      blast(at, [0xd9b0ff, 0x6a1fd0, 0x0a0410], 0.55 * power, 0.45);
      ring(at, 0x9a4dff, 0.9 * power, 0.4, false);
      decal(foot, "dark", 0.7, 4);
      emit({ at, count: 14, spread: 1.4, life: 0.7, size: [0.3, 0.02], tone: 0x8a3dff });
      emit({ at, count: 12, spread: 0.8, life: 1.2, size: [0.4, 1.0], tone: 0x12081e, gain: 0.65, lift: 0.5, smoke: true });
      emit({ at, count: 3, spread: 0.7, life: 1.3, size: [0.2, 0.28], tone: 0xb48cff, lift: 0.9, shape: "skull", shine: 0.8 });
    } else if (kind === "vine") {
      vines(foot);
      decal(foot, "sap", 0.6, 4);
      emit({ at, count: 10, spread: 1.4, life: 0.7, size: [0.14, 0.02], tone: 0x9be85a, lift: -1.5 });
    } else if (kind === "foxfire") {
      blast(at, [0xf0fbff, 0x2f8fff, 0x0a1838], 0.55 * power, 0.5);
      ring(floor, 0x7fd4ff, 1.2);
      for (let i = 0; i < 5; i++) {
        const a = i * 1.257;
        emit({ at: foot.clone().add(new THREE.Vector3(Math.cos(a) * 0.5, 0.15, Math.sin(a) * 0.5)), count: 4, radius: 0.06, spread: 0.15, life: 0.8, size: [0.3, 0.04], tone: 0x5fc0ff, lift: 1.5 });
      }
    } else if (kind === "web") {
      webbing(foot);
      emit({ at, count: 16, spread: 1.2, life: 0.9, size: [0.07, 0.02], tone: 0xf2f8fc, gain: 0.9, lift: -0.8 });
    } else if (kind === "gaze") {
      ring(at, 0xb4d44a, 0.9, 0.4, false);
      sigil(foot, 0xb4d44a, "gaze", 1.1, 0.6);
      emit({ at, count: 20, spread: 1.2, life: 0.8, size: [0.24, 0.02], tone: 0xc8e06a });
    } else if (weapon.type === "fire") {
      blast(at, undefined, 0.6 * power, 0.55);
      ring(floor, 0xff9a40, 1.3 * power, 0.35);
      decal(foot, "scorch", 0.75 * power, 7);
      emit({ at, count: 12, push: back, spread: 1.9, life: 0.6, size: [0.42, 0.03], tone: 0xff6a1a, lift: 1.3 });
      emit({ at, count: 9, spread: 0.9, life: 1.4, size: [0.4, 1.1], tone: 0x241c18, gain: 0.5, lift: 0.9, smoke: true });
      streak({ at, count: strong ? 22 : 13, spread: 3.2, life: 0.8, tone: 0xffb050, gain: 6, lift: -5 });
    } else if (weapon.type === "impact") {
      ring(floor, 0xffe0b0, strong ? 1.5 : 0.9, 0.35);
      ring(at, 0xffe8c8, strong ? 0.8 : 0.5, 0.2, false);
      emit({ at: foot, count: strong ? 16 : 8, spread: 1.4, life: 0.8, size: [0.3, 0.7], tone: 0x9a8a70, gain: 0.5, lift: 0.4, smoke: true });
      sparks(at, null, strong ? 16 : 8, 0xffd59a);
    } else {
      // Kesik ve saplama: hedefin üstünden geçen ince parlak çizgi.
      const across = weapon.type === "pierce" ? toward.clone() : new THREE.Vector3(-toward.z, 0.5 - Math.random(), toward.x);
      needle(at.clone().addScaledVector(across, -0.35), across, tone, strong ? 1.5 : 1);
      if (weapon.type === "pierce") needle(at.clone().addScaledVector(toward, 0.1), toward, tone, strong ? 1.2 : 0.8);
      sparks(at, toward, strong ? 14 : 7);
    }
    const [bit, bitTone] = SHED[who.race] || [];
    if (bit) emit({ at, count: strong ? 9 : 4, push: back, spread: 1.5, life: 1.1, size: [0.1, 0.07], tone: bitTone, lift: -4, shape: bit, shine: 0.05 });
    if (who.race && !BLOODLESS.has(who.race) && ["blade", "pierce"].includes(weapon.type) && weapon.range !== "magic") {
      streak({ at, count: strong ? 16 : 7, push: back, spread: 1.6, life: 0.55, width: 0.014, length: 0.05, tone: who.race === "yokai" ? 0x2a5a1c : 0x7a0c0a, lift: -7, wet: true });
      if (strong) decal(foot.clone().addScaledVector(toward, 0.25), "blood", 0.42, 9);
    }
    flash(at, tone, weapon.range === "ranged" && TONES[kind] !== undefined ? 2.8 : 1.5);
  }

  /** Nefes: birime göre alev, kıvılcım fırtınası ya da magma. */
  function breath(from, to, aim, view, weapon, k) {
    const soul = window.Soul?.of(view.type);
    const [a, b] = soul?.breath || [0xffc04a, 0xff5a12];
    const big = view.giant ? 1.6 : 1;
    emit({ at: from, count: view.giant ? 9 : 6, push: aim.clone().multiplyScalar(3.0 + Math.random() * 0.8), spread: 0.55, life: 0.55, size: [0.12, 0.62 * big], tone: Math.random() < 0.35 ? a : b, gain: 0.9, lift: 0.7 });
    streak({ at: from, count: 2, push: aim.clone().multiplyScalar(3.6), spread: 0.9, life: 0.5, tone: a, gain: 6, lift: -1 });
    if (Math.random() < 0.6) emit({ at: from.clone().lerp(to, 0.6), count: 1, push: aim, spread: 0.4, life: 1.1, size: [0.3, 0.9], tone: 0x2a211c, gain: 0.4, lift: 0.8, smoke: true });
    flash(from.clone().lerp(to, k), b, 2.6, 0.2);
  }

  function muzzle(at, toward) {
    blast(at, [0xfff2c0, 0xffa030, 0x2a1408], 0.26, 0.16);
    streak({ at, count: 20, push: toward.clone().multiplyScalar(5), spread: 1.6, life: 0.3, tone: 0xffcf7a, gain: 7, lift: -2 });
    emit({ at, count: 14, push: toward.clone().multiplyScalar(1.6), spread: 0.7, life: 1.5, size: [0.22, 0.9], tone: 0xb8b2a8, gain: 0.5, lift: 0.25, smoke: true });
    flash(at, 0xffd890, 4, 0.2);
  }

  function drain(from, to) {
    for (let i = 0; i < 12; i++) {
      const at = from.clone().lerp(to, Math.random() * 0.3);
      emit({ at, count: 1, push: to.clone().sub(from).multiplyScalar(2.1), spread: 0.35, life: 0.6, size: [0.14, 0.04], tone: 0xff3048, gain: 1.3 });
    }
  }

  function heal(at) {
    emit({ at, count: 12, spread: 0.35, radius: 0.35, life: 1.1, size: [0.11, 0.02], tone: 0x86ff74, gain: 1.2, lift: 1.3 });
    emit({ at, count: 5, spread: 0.25, radius: 0.35, life: 1.2, size: [0.16, 0.08], tone: 0xb8ffa0, lift: 1.1, shape: "cross", shine: 1 });
  }
  const poison = (at) => {
    emit({ at, count: 8, spread: 0.4, radius: 0.25, life: 1.2, size: [0.25, 0.6], tone: 0x4f8a1c, gain: 0.45, lift: 0.4, smoke: true });
    emit({ at, count: 2, spread: 0.3, life: 1.2, size: [0.16, 0.2], tone: 0x9be04a, lift: 0.8, shape: "skull", shine: 0.6 });
  };

  // ---------------------------------------------------------------- sahneye çıkış

  /** Birimin gelişi: her ırk kendi yoluyla belirir. */
  function arrive(foot, kind, tone) {
    const up = foot.clone().setY(foot.y + 0.3);
    const floor = foot.clone().setY(foot.y + 0.08);
    const scenes = {
      light() { beam(foot, 0xfff0c0, 0.7, 0.36); emit({ at: up, count: 10, radius: 0.4, spread: 0.6, life: 1.0, size: [0.16, 0.02], tone: 0xfff2c0, lift: 1.1, shape: "star", shine: 1 }); },
      banner() { beam(foot, tone, 0.6, 0.34); ring(floor, 0xffe6a0, 1.1); emit({ at: up, count: 16, radius: 0.35, spread: 0.7, life: 0.9, size: [0.1, 0.01], tone: 0xffe6a0, gain: 1.4, lift: 1.2 }); },
      war() { quake(foot, 0.8); streak({ at: up, count: 16, spread: 2.6, life: 0.6, tone: 0xff7a2a, gain: 5 }); },
      leaf() { sigil(foot, 0x8fe05a, "vine", 1, 0.8); emit({ at: up, count: 22, radius: 0.5, spread: 1.0, life: 1.4, size: [0.15, 0.09], tone: 0x8fc850, lift: 0.3, shape: "leaf" }); },
      bone() { sigil(foot, 0x9a5cff, "shadow", 1, 0.9); decal(foot, "dark", 0.7, 4); emit({ at: floor, count: 14, radius: 0.35, spread: 0.9, push: new THREE.Vector3(0, 1.6, 0), life: 0.9, size: [0.12, 0.09], tone: 0xe0d6b8, lift: -3, shape: "bone" }); emit({ at: foot, count: 10, radius: 0.3, spread: 0.5, life: 1.2, size: [0.3, 0.8], tone: 0x2a2030, gain: 0.5, lift: 0.6, smoke: true }); },
      stone() { quake(foot, 1.0); emit({ at: up, count: 12, radius: 0.4, spread: 0.8, life: 0.9, size: [0.18, 0.05], tone: 0xffc86a, lift: 0.9, shape: "rune", shine: 1 }); },
      flame() { blast(up, undefined, 0.6, 0.5); decal(foot, "scorch", 0.7, 6); streak({ at: up, count: 18, spread: 2.6, life: 0.8, tone: 0xffb050, gain: 6, lift: -3 }); },
      water() { ring(floor, 0x8fe0f2, 1.5); emit({ at: up, count: 16, radius: 0.3, spread: 1.3, push: new THREE.Vector3(0, 1.8, 0), life: 0.8, size: [0.11, 0.06], tone: 0xbfeaf6, lift: -5, shape: "drop", shine: 0.3 }); emit({ at: foot, count: 8, spread: 0.9, life: 0.9, size: [0.4, 1.0], tone: 0xd6eef4, gain: 0.35, smoke: true }); },
      sand() { for (let i = 0; i < 16; i++) { const a = i * 0.9; emit({ at: foot.clone().add(new THREE.Vector3(Math.cos(a) * 0.45, i * 0.07, Math.sin(a) * 0.45)), count: 2, push: new THREE.Vector3(-Math.sin(a) * 1.5, 0.7, Math.cos(a) * 1.5), spread: 0.2, life: 0.9, size: [0.2, 0.6], tone: 0xdcbc82, gain: 0.5, smoke: true }); } },
      frost() { spikes(foot, 0xbfe6ff, 12, 0.9, 0.7); decal(foot, "frost", 0.8, 5); emit({ at: up, count: 14, radius: 0.5, spread: 0.7, life: 1.5, size: [0.15, 0.1], tone: 0xf0f9ff, lift: -0.4, shape: "snow", shine: 0.5 }); },
      petal() { ring(floor, 0xffc0d4, 1.2); emit({ at: up, count: 26, radius: 0.5, spread: 1.1, life: 1.6, size: [0.13, 0.09], tone: 0xffb8cc, lift: 0.1, shape: "petal", shine: 0.15 }); },
      smoke() { emit({ at: up, count: 24, radius: 0.35, spread: 1.0, life: 0.9, size: [0.4, 1.0], tone: 0x3a3a44, gain: 0.8, lift: 0.3, smoke: true }); streak({ at: up, count: 6, spread: 2, life: 0.3, tone: 0xcfe0ff, gain: 4 }); },
      wing() { emit({ at: up.clone().setY(up.y + 0.5), count: 18, radius: 0.5, spread: 1.2, life: 1.6, size: [0.16, 0.1], tone: 0xe8dcc0, lift: -0.4, shape: "feather" }); ring(floor, 0xfff0d0, 1.4); },
      gear() { emit({ at: foot, count: 16, radius: 0.5, spread: 0.9, life: 1.1, size: [0.3, 0.9], tone: 0xb0a48e, gain: 0.5, lift: 0.4, smoke: true }); streak({ at: up, count: 10, spread: 2, life: 0.5, tone: 0xffc878, gain: 5 }); },
      fox() { sigil(foot, 0x9fd4ff, "foxfire", 1.1, 0.9); for (let i = 0; i < 6; i++) emit({ at: foot.clone().add(new THREE.Vector3(Math.cos(i) * 0.5, 0.2, Math.sin(i) * 0.5)), count: 5, radius: 0.05, spread: 0.15, life: 0.9, size: [0.28, 0.03], tone: 0x6fc4ff, lift: 1.4 }); },
    };
    (scenes[kind] || scenes.banner)();
    flash(up, tone, 2, 0.4);
  }

  /** Seviye atlama: yükselen halkalar, dönen ışık kanatları ve birimin kendi parçaları. */
  function ascend(foot, tone, bit, bitTone) {
    beam(foot, 0x9a7f45, 1.0, 0.42);
    sigil(foot, tone, "star", 1.3, 1.2);
    flash(foot.clone().setY(foot.y + 1), 0xffe9a0, 2.4, 0.8);
    for (let i = 0; i < 3; i++) setTimeout(() => ring(foot.clone().setY(foot.y + 0.1 + i * 0.4), 0xffe9a0, 1.4 - i * 0.2), i * 110);
    emit({ at: foot.clone().setY(foot.y + 0.9), count: 22, radius: 0.3, spread: 1.9, life: 1.3, size: [0.17, 0.08], tone: bitTone ?? 0xfff0c0, lift: -0.9, shape: bit || "star", shine: bit ? 0.35 : 1 });
  }

  // ---------------------------------------------------------------- döngü

  function init(target) {
    scene = target;
    shapes = shapes || atlas();
    systems.smoke = makeSystem(KINDS.smoke);
    systems.bits = makeSystem(KINDS.bits);
    systems.glow = makeSystem(KINDS.glow);
    systems.streak = makeStreaks();
    light = new THREE.PointLight(0xffffff, 0, 6, 1.6);
    scene.add(light);
  }

  /** Oyunda ilk kullanıldıklarında takılma olmasın: bütün efektler bir kez görünmeden çizilir. */
  function warm() {
    const far = new THREE.Vector3(0, -40, 0);
    const way = new THREE.Vector3(1, 0, 0);
    slash(far, 0, 0xffffff);
    needle(far, way, 0xffffff);
    ring(far, 0xffffff);
    for (const kind of Object.keys(DECALS)) decal(far, kind);
    blast(far);
    beam(far, 0xffffff);
    for (const kind of Object.keys(SIGILS)) sigil(far, 0xffffff, kind);
    spikes(far, 0xffffff);
    vines(far);
    webbing(far);
    lightning(far, far.clone().add(way));
    for (const shape of Object.keys(SHAPES)) emit({ at: far, count: 1, shape });
    emit({ at: far, count: 1, smoke: true });
  }

  function update(dt, time, pixels) {
    now = time;
    for (const system of Object.values(systems)) {
      system.mesh.material.uniforms.uTime.value = time;
      system.mesh.material.uniforms.uScale.value = pixels;
      if (system.high < 0) continue;
      for (const attribute of Object.values(system.attributes)) {
        attribute.updateRange.offset = system.low * attribute.itemSize;
        attribute.updateRange.count = (system.high - system.low + 1) * attribute.itemSize;
        attribute.needsUpdate = true;
      }
      system.low = system.size;
      system.high = -1;
    }
    lightLife = Math.max(0, lightLife - dt);
    light.intensity = lightLife > 0 ? lightPower * (lightLife / light.userData.life) : 0;
    for (const entry of [...live]) {
      entry.age += dt;
      const k = Math.min(1, entry.age / entry.seconds);
      entry.step(k, entry.mesh);
      if (k < 1) continue;
      live.delete(entry);
      scene.remove(entry.mesh);
      entry.mesh.traverse((object) => {
        if (object.geometry && !keep.has(object.geometry)) object.geometry.dispose();
release(object.material);
      });
    }
  }

  window.VFX = {
    budget: 1, init, warm, update, emit, streak, sparks, flash, slash, needle, ring, decal, quake, blast, beam, sigil, spikes, vines, lightning, trail, impact, breath, muzzle, drain, heal, poison, arrive, ascend, toneOf, edgeOf, linear, hot,
    /** Ortam ışığı: duman ve uçuşan parçalar geceleyin karanlıkta parlamasın. */
    light(tone) { lit.value.copy(tone); },
  };
})();
