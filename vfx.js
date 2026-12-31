// Efektler. Parcaciklar tek cizimde, hareketleri ekran kartinda hesaplanir.
(function () {
  "use strict";

  const MAX = 3600;
  const systems = {};
  let scene = null;
  let now = 0;
  let light = null;
  let lightLife = 0;
  let lightPower = 0;
  const color = new THREE.Color();
  const live = new Set();

  function makeSystem(additive) {
    const geometry = new THREE.BufferGeometry();
    const make = (name, size) => {
      const attribute = new THREE.BufferAttribute(new Float32Array(MAX * size), size);
      attribute.setUsage(THREE.DynamicDrawUsage);
      geometry.setAttribute(name, attribute);
      return attribute;
    };
    const attributes = { position: make("position", 3), aVelocity: make("aVelocity", 4), aLife: make("aLife", 4), aTone: make("aTone", 4) };
    attributes.aLife.array.fill(-99);
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { uTime: { value: 0 }, uScale: { value: 600 } },
      vertexShader: `attribute vec4 aVelocity; attribute vec4 aLife; attribute vec4 aTone; uniform float uTime; uniform float uScale;
        varying vec4 vTone; varying float vAge; varying float vSeed;
        void main(){ float age = uTime - aLife.x; float t = age / aLife.y; vAge = t; vTone = aTone; vSeed = fract(aLife.x * 7.31 + position.x * 3.7);
          if (t < 0.0 || t > 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; return; }
          float drag = (1.0 - exp(-age * 2.2)) / 2.2;
          vec3 p = position + aVelocity.xyz * drag + vec3(0.0, aVelocity.w * age * age * 0.5, 0.0);
          p.xz += 0.05 * sin(vec2(age * 7.0 + vSeed * 30.0, age * 6.0 + vSeed * 50.0)) * t;
          vec4 view = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = mix(aLife.z, aLife.w, t) * uScale / -view.z; gl_Position = projectionMatrix * view; }`,
      fragmentShader: additive
        ? `varying vec4 vTone; varying float vAge; varying float vSeed;
          void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float core = pow(1.0 - r, 2.2);
            float fade = smoothstep(0.0, 0.08, vAge) * (1.0 - vAge * vAge); vec3 tone = mix(vTone.rgb, vec3(1.0), core * 0.55 * (1.0 - vAge));
            gl_FragColor = vec4(tone * vTone.a, core * fade); }`
        : `varying vec4 vTone; varying float vAge; varying float vSeed;
          float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
          void main(){ vec2 q = gl_PointCoord - 0.5; float a = vSeed * 6.28 + vAge * 0.8; q = mat2(cos(a), -sin(a), sin(a), cos(a)) * q; float r = length(q) * 2.0;
            float puff = smoothstep(1.0, 0.25, r + 0.55 * (n(q * 5.0 + vSeed * 20.0) - 0.4)); if (puff < 0.01) discard;
            gl_FragColor = vec4(vTone.rgb * (0.75 + 0.5 * n(q * 7.0 + 9.0)), puff * vTone.a * smoothstep(0.0, 0.12, vAge) * (1.0 - vAge)); }`,
    });
    const points = new THREE.Points(geometry, material);
    points.frustumCulled = false;
    points.renderOrder = additive ? 8 : 7;
    scene.add(points);
    return { points, attributes, next: 0, low: MAX, high: -1 };
  }

  /** Bir avuç parçacık bırakır. at: konum; push: ortak hız; spread: dağılma; size: [ilk, son]. */
  function emit({ at, count = 8, push = null, spread = 1, radius = 0.05, life = 0.6, size = [0.12, 0.02], tone = 0xffaa55, gain = 1, lift = 0, smoke = false }) {
    const system = systems[smoke ? "smoke" : "glow"];
    const { position, aVelocity, aLife, aTone } = system.attributes;
    color.set(tone);
    const total = window.VFX.budget >= 1 ? count : count * window.VFX.budget + Math.random();
    for (let k = 0; k < Math.floor(total); k++) {
      const i = system.next;
      system.next = (i + 1) % MAX;
      system.low = Math.min(system.low, i);
      system.high = Math.max(system.high, i);
      const a = Math.random() * 6.283;
      const z = Math.random() * 2 - 1;
      const flat = Math.sqrt(1 - z * z);
      const speed = spread * (0.35 + 0.65 * Math.random());
      const d = [Math.cos(a) * flat, z, Math.sin(a) * flat];
      position.setXYZ(i, at.x + d[0] * radius * Math.random(), at.y + d[1] * radius * Math.random(), at.z + d[2] * radius * Math.random());
      aVelocity.setXYZW(i, d[0] * speed + (push ? push.x : 0), d[1] * speed + (push ? push.y : 0), d[2] * speed + (push ? push.z : 0), lift);
      aLife.setXYZW(i, now, life * (0.6 + 0.8 * Math.random()), size[0] * (0.7 + 0.6 * Math.random()), size[1]);
      aTone.setXYZW(i, color.r, color.g, color.b, gain);
    }
  }

  function flash(at, tone, power = 2.4, life = 0.35) {
    light.position.copy(at);
    light.color.set(tone);
    lightPower = power;
    lightLife = life;
    light.userData.life = life;
  }

  /** Kısa ömürlü bir ağ: step(k, mesh) 0..1. */
  function brief(mesh, seconds, step) {
    mesh.renderOrder = 8;
    mesh.frustumCulled = false;
    scene.add(mesh);
    const entry = { mesh, age: 0, seconds, step };
    step(0, mesh);
    live.add(entry);
  }

  const glowMaterial = (tone, opacity = 1) => new THREE.MeshBasicMaterial({ color: tone, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });

  const ARC = new THREE.RingGeometry(0.45, 1, 40, 1, 0, Math.PI * 0.95);
  function slash(at, facing, tone = 0xffffff, size = 0.85, tilt = 0.5, flip = false) {
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      uniforms: { uK: { value: 0 }, uTone: { value: new THREE.Color(tone) } },
      vertexShader: "varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: "uniform float uK; uniform vec3 uTone; varying vec2 vP; void main(){ float a = atan(vP.y, vP.x) / 2.98; float r = (length(vP) - 0.45) / 0.55; float head = uK * 1.7; float tail = smoothstep(head - 0.75, head, a) * step(a, head); float rim = pow(clamp(r, 0.0, 1.0), 2.5) * smoothstep(1.0, 0.93, r); gl_FragColor = vec4(mix(uTone, vec3(1.0), rim), tail * rim * (1.0 - smoothstep(0.75, 1.0, uK)) * 1.25); }",
    });
    const mesh = new THREE.Mesh(ARC, material);
    mesh.position.copy(at);
    mesh.rotation.set(-Math.PI / 2 + tilt, facing + Math.PI, -0.1, "YXZ");
    mesh.scale.set(flip ? -size : size, size, size);
    brief(mesh, 0.26, (k) => { material.uniforms.uK.value = k; });
  }

  function ring(at, tone, size = 1.2, seconds = 0.45, flat = true) {
    const mesh = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 48), glowMaterial(tone));
    if (flat) mesh.rotation.x = -Math.PI / 2;
    mesh.position.copy(at);
    brief(mesh, seconds, (k) => {
      mesh.scale.setScalar(0.15 + size * Math.sqrt(k));
      mesh.material.opacity = 0.9 * (1 - k) ** 1.5;
    });
  }

  /** Yere inen ağır darbe: yayılan halka, sıçrayan toprak ve toz. */
  function quake(foot, size = 1) {
    const at = foot.clone().setY(foot.y + 0.07);
    ring(at, 0xd8b88a, 1.5 * size, 0.4);
    emit({ at, count: Math.round(16 * size), radius: 0.25, spread: 1.7 * size, push: new THREE.Vector3(0, 1.6, 0), life: 0.6, size: [0.09, 0.05], tone: 0x5a4630, gain: 0.9, lift: -6, smoke: true });
    emit({ at, count: Math.round(14 * size), radius: 0.3, spread: 1.2 * size, life: 1.0, size: [0.28, 0.8], tone: 0x8a7a62, gain: 0.4, lift: 0.25, smoke: true });
  }

  function beam(at, tone, seconds = 0.7, width = 0.4) {
    // Kenarları ve tepesi eriyen ışık sütunu; içinde yükselen ışık çizgileri.
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      uniforms: { uK: { value: 0 }, uTone: { value: new THREE.Color(tone) } },
      vertexShader: "varying vec3 vN; varying vec3 vV; varying vec2 vUv; void main(){ vUv = uv; vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -p.xyz; gl_Position = projectionMatrix * p; }",
      fragmentShader: "uniform float uK; uniform vec3 uTone; varying vec3 vN; varying vec3 vV; varying vec2 vUv; void main(){ float facing = abs(dot(normalize(vN), normalize(vV))); float soft = pow(facing, 2.6); float rise = smoothstep(1.0, 0.15, vUv.y); float streak = 0.86 + 0.14 * sin(vUv.x * 44.0 + 3.0 * sin(vUv.y * 6.0 - uK * 9.0)); gl_FragColor = vec4(uTone, soft * rise * streak * sin(3.1416 * uK) * 1.15); }",
    });
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(width, width * 1.25, 4, 32, 1, true), material);
    mesh.position.copy(at).setY(at.y + 1.95);
    brief(mesh, seconds, (k) => {
      material.uniforms.uK.value = k;
      mesh.scale.set(1 - 0.35 * k, 1, 1 - 0.35 * k);
    });
  }

  const SHARD = new THREE.ConeGeometry(0.05, 0.42, 5).translate(0, 0.21, 0);
  function spikes(at, tone, count = 9, size = 1, seconds = 0.8) {
    const group = new THREE.Group();
    const material = new THREE.MeshPhongMaterial({ color: tone, emissive: new THREE.Color(tone).multiplyScalar(0.22), specular: 0xffffff, shininess: 110, flatShading: true, transparent: true, opacity: 0.9 });
    for (let i = 0; i < count; i++) {
      const a = i * 2.4;
      const spike = new THREE.Mesh(SHARD, material);
      spike.position.set(Math.cos(a) * 0.12 * size, 0, Math.sin(a) * 0.12 * size);
      spike.rotation.set(Math.sin(a) * 0.55, 0, -Math.cos(a) * 0.55);
      spike.scale.setScalar(size * (0.7 + 0.6 * Math.random()));
      group.add(spike);
    }
    group.position.copy(at);
    brief(group, seconds, (k) => {
      group.scale.y = Math.min(1, k * 7);
      material.opacity = 0.85 * (1 - k * k);
    });
  }

  function vines(at, seconds = 1.0) {
    const group = new THREE.Group();
    const material = new THREE.MeshLambertMaterial({ color: 0x3f7a26, emissive: 0x1c4a10, transparent: true });
    for (let i = 0; i < 4; i++) {
      const points = [];
      for (let j = 0; j <= 14; j++) {
        const t = j / 14;
        const a = i * 1.57 + t * 6.5;
        points.push(new THREE.Vector3(Math.cos(a) * (0.42 - 0.2 * t), t * 0.95, Math.sin(a) * (0.42 - 0.2 * t)));
      }
      group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 30, 0.026, 5), material));
    }
    group.position.copy(at);
    brief(group, seconds, (k) => {
      group.scale.set(1, Math.min(1, k * 4), 1);
      group.children.forEach((mesh) => mesh.geometry.setDrawRange(0, Math.floor(Math.min(1, k * 3.5) * mesh.geometry.index.count)));
      material.opacity = 1 - Math.max(0, k - 0.7) / 0.3;
    });
  }

  /** Yere serilen örümcek ağı: hedefi ayağından yakalar. */
  function webbing(at, seconds = 1.4) {
    const group = new THREE.Group();
    const strand = new THREE.LineBasicMaterial({ color: 0xf2f8fc, transparent: true });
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

  function lightning(from, to, tone) {
    const points = [];
    for (let i = 0; i <= 12; i++) {
      const p = from.clone().lerp(to, i / 12);
      if (i % 12) p.add(new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(0.2));
      points.push(p);
    }
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 36, 0.02, 4), glowMaterial(tone));
    brief(mesh, 0.22, (k) => { mesh.material.opacity = 1 - k; });
  }

  // ---------------------------------------------------------------- saldırı türleri

  const TONES = {
    fireball: 0xff7a22, firearrow: 0xff7a22, breath: 0xff6a18, holy: 0xffefb0, frost: 0x7fd0ff, shadow: 0x9a4dff, vine: 0x7fe04a, gun: 0xffd890,
    gaze: 0xb4d44a, boulder: 0xb8ab94, net: 0xc9b083, arrow: 0xe8dcc0, spear: 0xe8dcc0, knife: 0xdfe8f2, shuriken: 0x9fe86a, foxfire: 0x7fd4ff, web: 0xe8f2fa,
  };
  const TYPE_TONES = { blade: 0xf4f8ff, pierce: 0xfff0cf, impact: 0xffd59a, fire: 0xff7a22, cold: 0x8fd6ff, arcane: 0xe7b6ff };
  const toneOf = (weapon) => TONES[weapon.anim] || TYPE_TONES[weapon.type];

  /** Havada giden şeyin izi; her karede çağrılır. */
  function trail(kind, at) {
    if (kind === "fireball" || kind === "breath") {
      emit({ at, count: 3, spread: 0.35, life: 0.45, size: [0.34, 0.04], tone: 0xff6a1a, gain: 0.9, lift: 0.8 });
      emit({ at, count: 1, spread: 0.2, life: 0.8, size: [0.2, 0.5], tone: 0x2a2320, gain: 0.35, lift: 0.7, smoke: true });
    } else if (kind === "firearrow") {
      emit({ at, count: 2, spread: 0.15, life: 0.35, size: [0.2, 0.02], tone: 0xff7a22, lift: 0.6 });
    } else if (kind === "frost") {
      emit({ at, count: 3, spread: 0.3, life: 0.6, size: [0.22, 0.02], tone: 0x8fd6ff, lift: -0.8 });
      emit({ at, count: 1, spread: 0.12, life: 0.7, size: [0.2, 0.45], tone: 0xc8e6f8, gain: 0.22, smoke: true });
    } else if (kind === "shadow") {
      emit({ at, count: 3, spread: 0.45, life: 0.6, size: [0.3, 0.03], tone: 0x8a3dff, gain: 0.8 });
      emit({ at, count: 2, spread: 0.2, life: 0.8, size: [0.26, 0.55], tone: 0x160a26, gain: 0.6, smoke: true });
    } else if (kind === "holy") {
      emit({ at, count: 4, spread: 0.3, life: 0.6, size: [0.24, 0.01], tone: 0xffe9a0, lift: 0.4 });
    } else if (kind === "foxfire") {
      emit({ at, count: 3, spread: 0.3, life: 0.5, size: [0.30, 0.03], tone: 0x4fb8ff, gain: 1.0, lift: 0.9 });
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
      emit({ at, count: 3, spread: 0.4, life: 0.6, size: [0.14, 0.03], tone: 0x86e04a, lift: -1.2 });
    }
  }

  /** İsabet anı. at: gövde ortası, foot: ayak. */
  function impact(weapon, at, foot, toward, strong) {
    const tone = toneOf(weapon);
    const kind = weapon.anim;
    const back = toward.clone().multiplyScalar(1.1);
    if (kind === "holy") {
      beam(foot, 0xfff0b8, 0.7, 0.3);
      ring(foot.clone().setY(foot.y + 0.08), 0xfff0b8, 1.3);
      emit({ at, count: 26, spread: 1.7, life: 0.8, size: [0.2, 0.01], tone: 0xffe9a0, lift: 0.6 });
    } else if (kind === "frost") {
      spikes(foot, 0x6fc3f2, strong ? 14 : 9);
      emit({ at, count: 22, spread: 1.6, life: 0.8, size: [0.16, 0.02], tone: 0xbfe9ff, lift: -2.2 });
      emit({ at: foot, count: 8, spread: 0.8, life: 1.1, size: [0.4, 1.0], tone: 0xd5ecfa, gain: 0.3, smoke: true });
    } else if (kind === "shadow") {
      ring(at, 0x9a4dff, 0.9, 0.4, false);
      emit({ at, count: 24, spread: 1.4, life: 0.7, size: [0.3, 0.02], tone: 0x8a3dff });
      emit({ at, count: 10, spread: 0.7, life: 1.0, size: [0.4, 0.9], tone: 0x12081f, gain: 0.65, smoke: true });
    } else if (kind === "vine") {
      vines(foot);
      emit({ at: foot, count: 16, spread: 1.0, life: 0.8, size: [0.13, 0.04], tone: 0x86e04a, lift: -1.5 });
    } else if (kind === "foxfire") {
      ring(foot.clone().setY(foot.y + 0.1), 0x7fd4ff, 1.1);
      emit({ at, count: strong ? 36 : 22, push: back, spread: 1.7, life: 0.7, size: [0.36, 0.02], tone: 0x4fb8ff, lift: 1.4 });
      emit({ at, count: 12, spread: 2.2, life: 0.9, size: [0.06, 0.01], tone: 0xe8fbff, gain: 1.6, lift: 0.4 });
    } else if (kind === "web") {
      webbing(foot);
      emit({ at, count: 18, spread: 1.5, life: 0.9, size: [0.08, 0.02], tone: 0xe8f2fa, gain: 1.1, lift: -1.4 });
    } else if (weapon.type === "fire") {
      ring(foot.clone().setY(foot.y + 0.1), 0xff8a30, 1.1);
      emit({ at, count: strong ? 40 : 24, push: back, spread: 1.9, life: 0.6, size: [0.42, 0.03], tone: 0xff6a1a, lift: 1.3 });
      emit({ at, count: 10, spread: 0.9, life: 1.3, size: [0.4, 1.0], tone: 0x241c18, gain: 0.5, lift: 0.9, smoke: true });
      emit({ at, count: 12, spread: 2.6, life: 0.9, size: [0.05, 0.02], tone: 0xffc070, gain: 1.6, lift: -4 });
    } else if (weapon.type === "impact") {
      ring(foot.clone().setY(foot.y + 0.06), 0xffe0b0, strong ? 1.5 : 0.9, 0.35);
      emit({ at: foot, count: strong ? 18 : 9, spread: 1.4, life: 0.8, size: [0.3, 0.7], tone: 0x8a7a62, gain: 0.5, lift: 0.4, smoke: true });
      emit({ at, count: 12, push: back, spread: 2.1, life: 0.35, size: [0.09, 0.01], tone: 0xffd59a, gain: 1.4 });
    } else {
      emit({ at, count: strong ? 24 : 14, push: back, spread: 2.4, life: 0.32, size: [0.08, 0.01], tone, gain: 1.7, lift: -5 });
      emit({ at, count: strong ? 12 : 6, push: back, spread: 1.1, life: 0.5, size: [0.1, 0.05], tone: 0x5a0c0a, gain: 0.85, lift: -5.5, smoke: true });
    }
    flash(at, tone, weapon.range === "ranged" && TONES[kind] !== undefined ? 2.8 : 1.5);
  }

  function muzzle(at, toward) {
    emit({ at, count: 18, push: toward.clone().multiplyScalar(3.5), spread: 1.0, life: 0.18, size: [0.3, 0.02], tone: 0xffcf7a, gain: 1.7 });
    emit({ at, count: 14, push: toward.clone().multiplyScalar(1.6), spread: 0.7, life: 1.5, size: [0.22, 0.9], tone: 0xb8b2a8, gain: 0.5, lift: 0.25, smoke: true });
    flash(at, 0xffd890, 4, 0.2);
  }

  function drain(from, to) {
    for (let i = 0; i < 12; i++) {
      const at = from.clone().lerp(to, Math.random() * 0.3);
      emit({ at, count: 1, push: to.clone().sub(from).multiplyScalar(2.1), spread: 0.35, life: 0.6, size: [0.14, 0.04], tone: 0xff3048, gain: 1.3 });
    }
  }

  const heal = (at) => emit({ at, count: 16, spread: 0.35, radius: 0.35, life: 1.1, size: [0.11, 0.02], tone: 0x86ff74, gain: 1.2, lift: 1.3 });
  const poison = (at) => emit({ at, count: 8, spread: 0.4, radius: 0.25, life: 1.2, size: [0.25, 0.6], tone: 0x4f8a1c, gain: 0.45, lift: 0.4, smoke: true });

  function init(target) {
    scene = target;
    systems.smoke = makeSystem(false);
    systems.glow = makeSystem(true);
    light = new THREE.PointLight(0xffffff, 0, 5.5, 1.6);
    scene.add(light);
  }

  function update(dt, time, pixels) {
    now = time;
    for (const system of Object.values(systems)) {
      system.points.material.uniforms.uTime.value = time;
      system.points.material.uniforms.uScale.value = pixels;
      if (system.high < 0) continue;
      for (const attribute of Object.values(system.attributes)) {
        attribute.updateRange.offset = system.low * attribute.itemSize;
        attribute.updateRange.count = (system.high - system.low + 1) * attribute.itemSize;
        attribute.needsUpdate = true;
      }
      system.low = MAX;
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
        if (object.geometry && object.geometry !== ARC && object.geometry !== SHARD) object.geometry.dispose();
        object.material?.dispose();
      });
    }
  }

  window.VFX = { budget: 1, init, update, emit, flash, slash, ring, quake, beam, spikes, vines, lightning, trail, impact, muzzle, drain, heal, poison, toneOf };
})();
