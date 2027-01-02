// 3D sahne: arazi, su, isik, birimler ve canlandirmalar (three.js r147).
(function () {
  "use strict";

  const E = window.Engine;
  const F = window.Figures;
  const FX = window.VFX;
  const World = window.World;
  const Motion = window.Motion;
  const Scars = window.Scars;
  const Soul = window.Soul;
  const Lens = window.Lens;
  const { WATER, REGION, clamp, color, cellAt, hexX, hexZ, heightAt, cornerOffset, embers } = World;
  const S3 = Math.sqrt(3);
  const shared = F.shared;
  let world = null;

  const LIGHT = [
    { sun: "#ffcba0", power: 1.08, dir: [10, 6.4, 4], sky: "#bdbce2", ground: "#67564f", fill: 0.74, night: 0.25, water: 0.75 },
    { sun: "#fff1d6", power: 1.04, dir: [7, 12, 6], sky: "#cfe2ff", ground: "#6d6b48", fill: 0.55, night: 0, water: 1 },
    { sun: "#ffe4b0", power: 1.04, dir: [-6, 12, 7], sky: "#cbdcf5", ground: "#75694a", fill: 0.53, night: 0, water: 1 },
    { sun: "#ffac78", power: 1.14, dir: [-11, 6.2, 4], sky: "#ab98c8", ground: "#6a4c50", fill: 0.76, night: 0.45, water: 0.66 },
    { sun: "#9dbcff", power: 0.78, dir: [-5, 11, 7], sky: "#6c88cf", ground: "#303a5e", fill: 1.02, night: 1, water: 0.4 },
    { sun: "#94b2ff", power: 0.7, dir: [6, 11, 6], sky: "#627dc4", ground: "#2b3456", fill: 0.98, night: 1, water: 0.36 },
    { sun: "#ffd9ac", power: 0.72, dir: [3, 12, 5], sky: "#8d9cc4", ground: "#4a3f4a", fill: 0.92, night: 0.8, water: 0.6 },
  ];

  let renderer, scene, camera, sun, hemisphere, clock;
  let water, lava, overlay, hoverRing, pathGroup, glowTexture, sky;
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

  // ---------------------------------------------------------------- yardımcılar

  /** Köprünün tahtası ya da buzun üstü: orada zemin değil, bu yükseklik geçerlidir. */
  const deckOf = (h) => (E.MAP[h] === "b" ? window.Bridges.deck(h) : E.MAP[h] === "i" ? WATER + 0.03 : null);
  function standY(h) {
    return deckOf(h) ?? heightAt(hexX(h), hexZ(h));
  }

  const flies = (typeId) => E.MOVETYPE[E.TYPES[typeId].move].flies;

  /** Birimin o noktada ayağının (ya da kanadının) altındaki yükseklik. */
  function groundFor(typeId, x, z, deck = null) {
    if (flies(typeId)) return Math.max(heightAt(x, z), WATER) + (E.TYPES[typeId].race === "undead" ? 0.05 : 0.3);
    if (deck !== null) return deck;
    const { move } = E.TYPES[typeId];
    if (move === "ship") return WATER - 0.05;
    return Math.max(heightAt(x, z), WATER - (move === "swimmer" ? 0.22 : 0.5));
  }

  function standPoint(h, typeId) {
    const shift = E.MAP[h] === "v" ? 0.24 : 0;
    return new THREE.Vector3(hexX(h), groundFor(typeId, hexX(h), hexZ(h), deckOf(h)), hexZ(h) + shift);
  }

  // ---------------------------------------------------------------- modeller

  let skyDome = null;
  const banners = new Map();
  const CLOTH = new THREE.PlaneGeometry(0.4, 0.74, 8, 12).translate(0.222, -0.07, 0);
  /** Taraf renginde, ordusunun arması işlenmiş bayrak kumaşı; rüzgârda ekran kartında dalgalanır. */
  function bannerMaterial(tone, faction) {
    const key = `${tone}|${faction}`;
    if (banners.has(key)) return banners.get(key);
    const canvas = document.createElement("canvas");
    [canvas.width, canvas.height] = [192, 352];
    const g = canvas.getContext("2d");
    const cut = () => {
      g.beginPath();
      for (const [x, y] of [[4, 4], [188, 4], [188, 348], [96, 296], [4, 348]]) g.lineTo(x, y);
      g.closePath();
    };
    cut();
    g.fillStyle = tone;
    g.fill();
    g.save();
    g.clip();
    const fall = g.createLinearGradient(0, 0, 192, 0);
    for (const [at, shade] of [[0, "rgba(0,0,0,.28)"], [0.2, "rgba(255,255,255,.10)"], [0.45, "rgba(0,0,0,.10)"], [0.7, "rgba(255,255,255,.12)"], [1, "rgba(0,0,0,.26)"]]) fall.addColorStop(at, shade);
    g.fillStyle = fall;
    g.fillRect(0, 0, 192, 352);
    g.fillStyle = "rgba(0,0,0,.22)";
    g.fillRect(0, 0, 192, 34);
    cut();
    g.lineWidth = 17;
    g.strokeStyle = "#d9b45c";
    g.stroke();
    g.fillStyle = "#d9b45c";
    g.fillRect(0, 30, 192, 5);
    g.restore();
    window.Icon.drawCrest(g, faction, 96, 160, 136, window.Icon.inkOn(tone));
    const texture = new THREE.CanvasTexture(canvas);
    texture.encoding = THREE.sRGBEncoding;
    texture.anisotropy = 4;
    const material = new THREE.MeshLambertMaterial({ map: texture, side: THREE.DoubleSide, alphaTest: 0.5 });
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, F.shared);
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nuniform float uTime; varying vec2 vFlat;")
        .replace("#include <project_vertex>", `
          vec2 post = modelMatrix[3].xz;
          float loose = clamp((0.30 - position.y) * 1.5, 0.0, 1.0);
          transformed.z += loose * (0.035 * sin(uTime * 2.6 + position.y * 9.0 + position.x * 6.0 + post.x) + 0.02 * sin(uTime * 4.3 + position.x * 13.0 + post.y));
          vFlat = (modelMatrix * vec4(transformed, 1.0)).xz;
          #include <project_vertex>`);
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>\nvarying vec2 vFlat; ${F.VEIL}`)
        .replace("#include <output_fragment>", "outgoingLight = veiled(outgoingLight, vFlat);\n#include <output_fragment>");
    };
    banners.set(key, material);
    return material;
  }
  const solid = (name, lod = 0) => F.geometry(name, lod);
  /** Ağaç ve taşlar için ayrıntı düzeyi kameranın uzaklığına bağlıdır. */
  const sceneryLod = () => Math.min(2, (cam.dist < 8.5 * detail.far ? 0 : cam.dist < 15.5 * detail.far ? 1 : 2) + detail.coarse);

  // ---------------------------------------------------------------- grafik ayarı

  // ratio: ekran çözünürlüğünün üst sınırı; floor: kare hızı düşünce inilebilecek en az pay; shadow: gölge haritası (0: yok)
  const LEVELS = {
    dusuk: { ratio: 0.85, floor: 0.6, shadow: 0, grass: 0, coarse: 1, far: 0.8, sparks: 0.4, aura: false, lens: 0 },
    orta: { ratio: 1.15, floor: 0.6, shadow: 1024, grass: 0.45, coarse: 0, far: 0.85, sparks: 0.75, aura: true, lens: 1 },
    yuksek: { ratio: 2, floor: 0.7, shadow: 2048, grass: 1, coarse: 0, far: 1.2, sparks: 1, aura: true, lens: 2 },
  };
  /** Otomatik: telefonda ve zayıf ekran kartında orta, güçlüde yüksek; kare hızı yetmezse kendisi düşürür. */
  function suitable() {
    const gl = renderer.getContext();
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const card = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
    if (/swiftshader|llvmpipe|software|microsoft basic/i.test(card)) return "dusuk";
    const phone = window.matchMedia("(pointer: coarse)").matches;
    if (phone) return (navigator.deviceMemory || 4) < 4 ? "dusuk" : "orta";
    return /intel\(r\) (u?hd|hd) graphics [2-6]\d{2,3}\b/i.test(card) || (navigator.hardwareConcurrency || 8) < 4 ? "orta" : "yuksek";
  }
  let graphics = "auto";
  let detail = LEVELS.yuksek;
  function setGraphics(name) {
    graphics = LEVELS[name] ? name : "auto";
    if (!renderer) return;
    applyDetail(LEVELS[graphics === "auto" ? suitable() : graphics]);
  }
  function applyDetail(next) {
    detail = next;
    sun.castShadow = detail.shadow > 0;
    renderer.shadowMap.enabled = detail.shadow > 0;
    if (detail.shadow && sun.shadow.mapSize.x !== detail.shadow) {
      sun.shadow.mapSize.set(detail.shadow, detail.shadow);
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
    }
    World.setGrass(detail.grass);
    FX.budget = detail.sparks;
    Lens.set(renderer, detail.lens);
    shownLod = -1;
    shadowAnchor = "";
    setQuality(1);
  }
  let shownLod = -1;

  // ---------------------------------------------------------------- ayrıntı düzeyi

  /** Yakındaki ağaç ve kayalar ayrıntılı, ekranın uzak kenarındakiler sade çizilir. */
  function refreshSceneryLod() {
    const lod = sceneryLod();
    const spot = `${lod}|${Math.round(cam.x / 2)}|${Math.round(cam.z / 2)}|${Math.round(cam.dist)}`;
    if (spot === shownLod) return;
    shownLod = spot;
    World.thinGrass(cam.dist);
    for (const mesh of World.lodMeshes) {
      const info = mesh.userData.lods;
      const away = camera.position.distanceTo(info.sphere.center) - info.sphere.radius;
      mesh.geometry = World.shapeOf(info, Math.min(2, lod + (away > cam.dist * 0.95 ? 1 : 0)));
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
      for (const mesh of World.lodMeshes) swap(mesh, World.shapeOf(mesh.userData.lods, 2));
      if (cam.dist > 7) for (const view of units.values()) swap(view.model, F.geometry(view.key, 1));
      draw.apply(renderer.shadowMap, args);
      for (const [mesh, geometry] of kept) mesh.geometry = geometry;
    };
  }
  function addFlag(x, y, z, side, size = 0.9) {
    const group = new THREE.Group();
    const pole = new THREE.Mesh(solid("flag"), World.materials.plain);
    const cloth = new THREE.Mesh(CLOTH, bannerMaterial(state.sides[side].color, state.sides[side].faction));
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
    glows.push([sprite, x, z]);
  }
  /** Sürekli ışımalar: keşfedilmemiş yerdekiler gizlenir. */
  const glows = [];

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
    if (deckOf(h) !== null) return Math.max(heightAt(x, z), deckOf(h) - 0.03);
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

  /** Planlanan hamleler: numaralı altın yollar ve saldırı işaretleri. */
  function setPlan(steps) {
    if (!planGroup) {
      planGroup = new THREE.Group();
      scene.add(planGroup);
    }
    planGroup.children.forEach((child) => child.userData.own && child.material.dispose());
    planGroup.clear();
    steps.forEach(({ path, target }, order) => {
      for (let i = 1; i < path.length; i++) {
        for (const t of [0.25, 0.5, 0.75, 1]) {
          const x = hexX(path[i - 1]) + (hexX(path[i]) - hexX(path[i - 1])) * t;
          const z = hexZ(path[i - 1]) + (hexZ(path[i]) - hexZ(path[i - 1])) * t;
          const dot = new THREE.Mesh(stepGeometry, planMaterial);
          dot.position.set(x, surface(x, z, path[i]) + 0.1, z);
          dot.scale.set(1, 0.4, 1).multiplyScalar(0.8);
          planGroup.add(dot);
        }
      }
      const at = path[path.length - 1];
      if (target !== null) {
        for (let i = 1; i <= 5; i++) {
          const x = hexX(at) + (hexX(target) - hexX(at)) * i / 5;
          const z = hexZ(at) + (hexZ(target) - hexZ(at)) * i / 5;
          const dot = new THREE.Mesh(stepGeometry, planStrike);
          dot.position.set(x, surface(x, z, at) + 0.55, z);
          dot.scale.setScalar(0.7 + i * 0.12);
          planGroup.add(dot);
        }
      }
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 48;
      const g = canvas.getContext("2d");
      g.fillStyle = target === null ? "#e9c46a" : "#e2503a";
      g.beginPath();
      g.arc(24, 24, 20, 0, 7);
      g.fill();
      g.fillStyle = "#1a1008";
      g.font = "bold 26px serif";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(String(order + 1), 24, 26);
      const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(canvas), depthTest: false, transparent: true, toneMapped: false }));
      tag.userData.own = true;
      tag.scale.setScalar(0.42);
      tag.renderOrder = 12;
      tag.position.set(hexX(at) + 0.55, surface(hexX(at), hexZ(at), at) + 0.35, hexZ(at) + 0.45);
      planGroup.add(tag);
    });
  }
  let planGroup = null;
  const planMaterial = new THREE.MeshBasicMaterial({ color: 0xf2c14e });
  const planStrike = new THREE.MeshBasicMaterial({ color: 0xff4a30 });

  // ---------------------------------------------------------------- birimler

  const statues = new Map();
  function makeUnitView(unit) {
    const type = E.TYPES[unit.type];
    const material = F.heroMaterial(color(state.sides[unit.side].color));
    const { mesh: body, parts } = F.build(type.model, material, 1);
    const mounted = Boolean(parts.mhead) && Boolean(parts.legL);
    const giant = type.race === "monster";
    body.scale.setScalar(giant ? 1.05 : (mounted ? 1.12 : 1.2) * (1 + Math.max(0, type.level - 1) * 0.03));
    const figure = new THREE.Group();
    figure.rotation.order = "YXZ";
    figure.add(body);
    const root = new THREE.Group();
    root.add(figure);

    // Kaide: taraf renginde halka. Hamlesi olanın kenarı döner ve parlar, işini bitirenin halkası söner.
    const ring = new THREE.Mesh(BASE, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
      uniforms: { uTime: F.shared.uTime, uTeam: { value: color(state.sides[unit.side].color) }, uReady: { value: 0 }, uMark: { value: 0 }, uShape: { value: unit.leader ? 1 : 0 } },
      vertexShader: "varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform float uTime; uniform vec3 uTeam; uniform float uReady; uniform float uMark; uniform float uShape; varying vec2 vP;
        void main(){ float r = length(vP); float a = atan(vP.y, vP.x); vec3 tone = uTeam / max(0.35, max(uTeam.r, max(uTeam.g, uTeam.b)));
          float rim = smoothstep(0.455, 0.47, r) * smoothstep(0.525, 0.512, r);
          float notch = uShape > 0.5 ? 1.0 : 1.0 - 0.75 * smoothstep(0.93, 0.99, abs(cos(a * 3.0)));
          float floor_ = smoothstep(0.47, 0.30, r) * 0.10 + smoothstep(0.30, 0.47, r) * step(r, 0.47) * 0.30;
          float dash = smoothstep(0.55, 0.575, r) * smoothstep(0.615, 0.59, r) * smoothstep(0.2, 0.35, fract(a * 1.9099 + uTime * 0.16)) * uReady;
          float crown = uShape * smoothstep(0.55, 0.56, r) * smoothstep(0.60, 0.59, r) * (1.0 - uReady) * 0.6;
          float pulse = uReady * (0.75 + 0.25 * sin(uTime * 3.2));
          vec3 c = tone * (floor_ > 0.0 ? 0.75 : 0.0) * floor_ + tone * rim * notch * (1.0 + 0.9 * pulse) + mix(tone, vec3(1.0, 0.86, 0.45), 0.55) * (dash * 1.7 + crown);
          c += vec3(1.0, 0.9, 0.6) * uMark * (rim + 0.25 * smoothstep(0.62, 0.3, r)) * 1.4;
          float alpha = max(max(floor_, rim * notch * 0.95), max(dash * 0.95, crown)); if (r > 0.62 || alpha < 0.01) discard;
          gl_FragColor = vec4(c / max(alpha, 0.2) * 0.82, alpha);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}`,
    }));
    ring.renderOrder = 3;
    if (giant) ring.scale.setScalar(1.7);
    const afloat = type.move === "ship";
    if (afloat) ring.scale.setScalar(1.25);
    ring.position.y = 0.05;
    root.add(ring);

    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 80;
    const texture = new THREE.CanvasTexture(canvas);
    texture.encoding = THREE.sRGBEncoding;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    const badge = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
    badge.center.set(0.5, 0.5);
    hud.add(badge);

    scene.add(root);
    // Herkes haritanın ortasına, yani düşmana bakar.
    const homeX = hexX(E.homeKeep(state, unit.side) ?? unit.hex);
    const facing = homeX < 0.75 * (E.W - 1) ? Math.PI / 2 - 0.45 : -Math.PI / 2 + 0.45;
    return {
      id: unit.id, type: unit.type, soul: Soul.of(unit.type), side: unit.side, root, figure, model: body, key: type.model, family: type.family, giant, afloat, own: material.userData.own, parts, material, ring, canvas, texture, badge, mounted,
      flying: flies(unit.type), hover: type.race === "undead" && flies(unit.type),
      home: facing, facing, wantFacing: facing, voice: 0.88 + (unit.id * 0.6180339 % 1) * 0.26, phase: Math.random() * 6, walking: 0, stride: 0, pose: null, act: null, race: type.race, style: Motion.styleOf(type.attacks[0] || {}, { mounted, family: type.family }), fidgetAt: time + 4 + Math.random() * 14, flash: 0, signature: "",
    };
  }
  const BASE = new THREE.PlaneGeometry(1.3, 1.3).rotateX(-Math.PI / 2);

  function drawBadge(view, unit) {
    view.braced = Boolean(unit.brace);
    view.lastUnit = { ...unit };
    const isTurn = state.side === unit.side;
    view.material.color.setRGB(...(unit.poisoned ? [0.72, 1.05, 0.6] : unit.fury ? [1.2, 1.02, 0.78] : [1, 1, 1]));
    view.own.uCold.value = unit.slowed ? 1 : 0;
    view.poisoned = unit.poisoned;
    const veiled = E.isHidden(state, unit);
    view.material.transparent = veiled;
    view.material.opacity = veiled ? 0.55 : 1;
    const spent = unit.moves <= 0 && unit.attacksLeft <= 0;
    const ready = isTurn && !spent && !unit.asleep;
    view.ring.material.uniforms.uReady.value = ready ? (unit.moves >= unit.mp ? 1 : 0.55) : 0;
    const near = unit.xpMax - unit.xp <= 8;
    const signature = [unit.hp, unit.maxHp, unit.xp, unit.xpMax, isTurn, spent, unit.poisoned, unit.slowed, unit.relic, unit.leader, unit.level, unit.asleep, unit.brace, unit.honors?.length, Boolean(unit.due)].join();
    if (signature === view.signature) return;
    view.signature = signature;
    paintTag(view.canvas.getContext("2d"), unit, state.sides[unit.side].color, isTurn && spent, near);
    view.texture.needsUpdate = true;
  }
  /** Künye: solda seviye mührü, sağında can çubuğu, altında tecrübe çizgisi, en sağda durum simgeleri. */
  function paintTag(g, unit, tone, tired, near) {
    g.clearRect(0, 0, 256, 80);
    const ratio = clamp(unit.hp / unit.maxHp, 0, 1);
    const long = clamp(92 + unit.maxHp * 0.85, 112, 176);
    const [x0, y0, high] = [58, 25, 21];
    const slant = (x, y, w, h, cut = 9) => {
      g.beginPath();
      g.moveTo(x, y); g.lineTo(x + w, y); g.lineTo(x + w - cut, y + h); g.lineTo(x - 2, y + h);
      g.closePath();
    };
    g.globalAlpha = tired ? 0.72 : 1;
    slant(x0 - 14, y0 - 4, long + 22, high + 16, 13);
    g.fillStyle = "rgba(9,11,16,.9)";
    g.fill();
    g.lineWidth = 2;
    g.strokeStyle = unit.leader ? "#e3bd66" : "rgba(214,196,154,.5)";
    g.stroke();
    // Can
    slant(x0, y0, long, high);
    g.save();
    g.clip();
    g.fillStyle = "#2b2420";
    g.fillRect(x0 - 2, y0, long + 4, high);
    const fill = g.createLinearGradient(0, y0, 0, y0 + high);
    for (const [at, c] of ratio > 0.6 ? [[0, "#c6f08a"], [0.45, "#6fc23e"], [1, "#3d8a22"]] : ratio > 0.33 ? [[0, "#ffe79a"], [0.45, "#e9ad2c"], [1, "#a8700f"]] : [[0, "#ffb49a"], [0.45, "#e0442c"], [1, "#8f1c12"]]) fill.addColorStop(at, c);
    g.fillStyle = fill;
    g.fillRect(x0 - 2, y0, (long + 4) * ratio, high);
    g.fillStyle = "rgba(6,8,12,.5)";
    for (let hp = 10; hp < unit.maxHp; hp += 10) g.fillRect(x0 + long * hp / unit.maxHp - 1, y0, hp % 50 ? 2 : 3.5, high);
    g.restore();
    // Tecrübe
    g.fillStyle = "rgba(120,150,190,.25)";
    g.fillRect(x0, y0 + high + 4, long - 12, 4.5);
    g.fillStyle = near ? "#fff3c4" : "#6fb0f5";
    g.fillRect(x0, y0 + high + 4, (long - 12) * clamp(unit.xp / unit.xpMax, 0, 1), 4.5);
    // Seviye mührü: altıgen, önderde taç
    g.beginPath();
    for (let i = 0; i < 6; i++) g.lineTo(34 + Math.cos(i * Math.PI / 3 + Math.PI / 6) * 27, 38 + Math.sin(i * Math.PI / 3 + Math.PI / 6) * 27);
    g.closePath();
    g.fillStyle = tone;
    g.fill();
    const sheen = g.createLinearGradient(0, 12, 0, 64);
    sheen.addColorStop(0, "rgba(255,255,255,.34)");
    sheen.addColorStop(0.5, "rgba(0,0,0,.05)");
    sheen.addColorStop(1, "rgba(0,0,0,.45)");
    g.fillStyle = sheen;
    g.fill();
    g.lineWidth = 4;
    g.strokeStyle = unit.leader ? "#ffd977" : unit.level >= 3 ? "#f0cd7a" : unit.level === 2 ? "#dfe4ea" : "#b08a5c";
    g.stroke();
    const icon = (name, x, y, size, fillTone, edge = "#0a0c10") => {
      g.save();
      g.translate(x - size / 2, y - size / 2);
      g.scale(size / 24, size / 24);
      g.lineJoin = "round";
      g.lineWidth = 5;
      g.strokeStyle = edge;
      const path = new Path2D(window.Icon.path(name));
      g.stroke(path);
      g.fillStyle = fillTone;
      g.fill(path);
      g.restore();
    };
    if (unit.leader) icon("tac", 34, 37, 32, "#ffe08a", "rgba(30,16,4,.9)");
    else {
      g.font = "700 32px Grenze, Georgia, serif";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.lineWidth = 6;
      g.strokeStyle = "rgba(0,0,0,.75)";
      const numeral = ["·", "I", "II", "III", "IV", "V"][unit.level] || String(unit.level);
      g.strokeText(numeral, 34, 39);
      g.fillStyle = "#fff";
      g.fillText(numeral, 34, 39);
    }
    const marks = [unit.brace && ["kalkan", "#cfe2ff"], unit.honors?.length && ["kupa", ["", "#e8c58a", "#dfe8f4", "#ffd44a"][Math.min(3, unit.honors.length)]], unit.due && ["yildiz", "#fff2a8"], unit.relic && ["yildiz", "#f2d489"], unit.poisoned && ["damla", "#8be04a"], unit.slowed && ["kar", "#a8dcff"], unit.asleep && ["ay", "#c9b2ff"]].filter((mark) => mark && window.Icon.path(mark[0]));
    marks.slice(0, 3).forEach(([name, c], k) => icon(name, x0 + long + 4 - k * 23, y0 - 9, 22, c));
    g.globalAlpha = 1;
  }
  /** Künyeler sahnenin üstüne ayrıca çizilir; birimin ayağının önünde durur, uzaklaşınca küçülmesi sınırlanır. */
  const hud = new THREE.Scene();
  const front = new THREE.Vector3();
  function placeTag(view) {
    const { badge } = view;
    badge.visible = view.tagged !== false && view.root.visible && !View.stage && !closeCast;
    if (!badge.visible) return;
    const size = clamp(cam.dist / 14, 0.72, 1.35) * (view.giant ? 1.25 : 1);
    front.set(Math.sin(cam.yaw), 0, Math.cos(cam.yaw)).multiplyScalar((view.giant ? 0.98 : 0.6) + 0.06 * size);
    badge.position.copy(view.root.position).add(front);
    badge.position.y = view.root.position.y + view.ring.position.y + 0.02;
    badge.scale.set(1.12 * size, 0.35 * size, 1);
  }

  function disposeView(view) {
    dying.delete(view);
    scene.remove(view.root);
    view.texture.dispose();
    view.badge.material.dispose();
    view.material.dispose();
    view.model.skeleton.dispose();
    view.ring.material.dispose();
    hud.remove(view.badge);
    if (units.get(view.id) === view) units.delete(view.id);
  }

  /** Ekrandaki birimleri duruma eşitler. seen: görünen hex'ler (sis yoksa null). */
  let lastSight = [null, null];
  function sync(newState, viewer = null, seen = null) {
    state = newState;
    lastSight = [viewer, seen];
    E.adopt(state);
    Scars.sync(state);
    World.showSight(seen, state.shroud && viewer !== null ? (h) => E.isKnown(state, viewer, h) : null);
    syncStatues(viewer);
    for (const [sprite, x, z] of glows) {
      const [c, r] = cellAt(x, z);
      sprite.visible = viewer === null || !E.inside(c, r) || E.isKnown(state, viewer, E.id(c, r));
    }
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
      if (!view.moving) view.root.position.copy(standPoint(unit.hex, unit.type));
      view.seat = null;
      view.root.visible = E.isVisible(state, unit, viewer, seen);
      view.ring.position.y = view.flying ? Math.max(heightAt(hexX(unit.hex), hexZ(unit.hex)), WATER) - view.root.position.y + 0.05 : Math.max(0, WATER - view.root.position.y) + 0.05;
      drawBadge(view, unit);
    }
    for (const [h, owner] of Object.entries(state.villages)) setVillageFlag(Number(h), owner);
    markFlags();
    markStorm();
    for (const [h, group] of [...chests]) {
      if (!state.chests[h]) {
        world.remove(group);
        chests.delete(h);
      }
    }
    syncBuilds(viewer);
    for (const h of Object.keys(state.chests).map(Number)) {
      if (chests.has(h)) continue;
      if (state.chests[h] === "yildiz") {
        const star = starShard(h);
        world.add(star);
        chests.set(h, star);
        continue;
      }
      const group = new THREE.Group();
      const box = new THREE.Mesh(solid("chest"), World.materials.plain);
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
    for (const [h, group] of chests) group.visible = viewer === null || E.isKnown(state, viewer, h);
  }
  /** Taşa dönen birimler: rengi solmuş, kıpırdamayan heykeller. */
  function syncStatues(viewer) {
    const wanted = new Map((state.statues || []).map((s) => [s.id, s]));
    for (const [unitId, view] of [...statues]) {
      if (wanted.has(unitId) && wanted.get(unitId).hex === view.hex) continue;
      scene.remove(view.root);
      hud.remove(view.badge);
      view.material.dispose();
      view.model.skeleton.dispose();
      statues.delete(unitId);
    }
    for (const [unitId, unit] of wanted) {
      if (!statues.has(unitId)) {
        const view = makeUnitView(unit);
        view.tagged = view.badge.visible = view.ring.visible = false;
        view.own.uStone.value = 1;
        view.figure.rotation.y = view.facing;
        view.hex = unit.hex;
        poseTrack(view, Motion.REACT.side, 0.3);
        F.pose(view.parts.armL, -0.7);
        F.pose(view.parts.chest, -0.16, 0.3);
        view.root.position.copy(standPoint(unit.hex, unit.type));
        view.root.position.y = Math.max(heightAt(hexX(unit.hex), hexZ(unit.hex)), WATER - 0.1);
        statues.set(unitId, view);
      }
      statues.get(unitId).root.visible = viewer === null || E.isKnown(state, viewer, unit.hex);
    }
  }
  const chests = new Map();
  /** Gökten düşen yıldız tozu: kendi ışığıyla dönen küçük billur. */
  function starShard(h) {
    const group = new THREE.Group();
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0).scale(0.75, 1.5, 0.75), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 2.2, 3.4) }));
    gem.position.y = 0.42;
    const shine = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture, color: 0x8ab8ff, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.6 }));
    shine.position.y = 0.42;
    shine.scale.setScalar(1.5);
    group.add(gem, shine);
    group.userData.spin = gem;
    group.position.copy(footOf(h));
    return group;
  }
  // Köye kurulan değirmen, kule, şifahane
  const builds = new Map();
  const SPOT = { degirmen: [-0.62, -0.06, 0.8], kule: [-0.66, 0.02, 0.92], sifahane: [-0.6, 0.12, 0.85] };
  function syncBuilds(viewer) {
    for (const [h, built] of [...builds]) {
      if (state.builds?.[h] === built.kind) continue;
      world.remove(built.group);
      builds.delete(h);
    }
    for (const [key, kind] of Object.entries(state.builds || {})) {
      const h = Number(key);
      if (!builds.has(h)) {
        const [dx, dz, size] = SPOT[kind];
        const group = new THREE.Group();
        const mesh = new THREE.Mesh(solid(window.Nizam.BUILDS[kind].prop), World.materials.plain);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.rotation.y = 0.6;
        mesh.scale.setScalar(size);
        group.add(mesh);
        group.position.set(hexX(h) + dx, Math.max(heightAt(hexX(h) + dx, hexZ(h) + dz), WATER) - 0.02, hexZ(h) + dz);
        world.add(group);
        builds.set(h, { kind, group });
      }
      builds.get(h).group.visible = viewer === null || E.isKnown(state, viewer, h);
    }
  }
  let goalMark = null;
  function markGoal() {
    if (goalMark) world.remove(goalMark);
    goalMark = null;
    const zone = state.goal.zone || (state.goal.type === "hill" ? [state.goal.at] : null);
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
    const { soul } = view;
    const t = time * 1.7 * soul.pace + view.phase;
    const turn = Math.atan2(Math.sin(view.wantFacing - view.facing), Math.cos(view.wantFacing - view.facing));
    view.facing += turn * Math.min(1, dt * 10);
    let o = view.pose || gesture(view, dt, near) || (view.braced ? BRACE : soul.stand);
    if (view.fade) {
      view.fade.left -= dt * TEMPO;
      if (view.fade.left <= 0) view.fade = null;
      else o = mixPose(o, view.fade.from, view.fade.left / FADE);
    }
    view.figure.rotation.set(o.pitch || 0, view.facing + (o.spin || 0), o.roll || 0);
    view.stride += (Math.max(view.walking, o.gallop || 0) - view.stride) * Math.min(1, dt * 12);
    const walk = view.stride;
    const step = Math.sin(time * 15);
    const other = Math.cos(time * 15);
    const breathe = Math.sin(t) * (0.85 + 0.2 * soul.pace);
    const lean = o.lean || 0;
    pose(p.hips, 0, 0, 0);
    if (p.hips && !p.mbody) p.hips.position.x = p.hips.home.x + (o.hipX || 0);
    if (p.legL && !p.mbody) p.hips.position.y = p.hips.home.y - 0.012 * (1 - walk) * (1 + breathe) * 0.5 + walk * 0.03 * Math.abs(other) - (o.crouch || 0);
    pose(p.chest, 0.018 * breathe + lean + walk * 0.10, (o.twist || 0) + walk * step * 0.10, 0);
    pose(p.head, -0.02 * breathe - lean * 0.6 + (o.nod || 0), 0.16 * Math.sin(t * 0.31) * (1 - walk) - (o.twist || 0) * 0.6 + (o.gaze || 0), 0);
    pose(p.armR, 0.03 * breathe + (o.armR || 0) + walk * step * 0.32, (o.swingR || 0), (o.outR || 0));
    pose(p.armL, -0.03 * breathe + (o.armL || 0) - walk * step * 0.32, (o.swingL || 0), (o.outL || 0));
    pose(p.foreR, 0.02 * breathe + (o.foreR || 0));
    pose(p.foreL, (o.foreL || 0) - 0.02 * breathe);
    pose(p.handR, o.handR || 0);
    pose(p.handL, o.handL || 0);
    pose(p.cape, 0.03 + 0.04 * Math.sin(t * 1.3) + walk * (0.42 + 0.1 * other) + (o.lunge || 0) * 0.4, 0, 0.03 * Math.sin(t * 0.9));
    if (p.wingL) {
      const rate = view.family === "bat" ? 13 : 6.5;
      const beat = time * (walk > 0.5 || view.flying === "high" ? rate : rate * 0.45) + view.phase;
      const flap = Math.sin(beat) * (0.22 + walk * 0.4) + (o.wing || 0);
      const tip = Math.sin(beat - 0.9) * (0.16 + walk * 0.3);
      pose(p.wingL, 0, -0.18, flap);
      pose(p.wingR, 0, 0.18, -flap);
      pose(p.wingL2, 0, 0, tip);
      pose(p.wingR2, 0, 0, -tip);
    }
    const push = o.push || 0;
    view.figure.position.set(-Math.sin(view.facing) * push, (view.flying && !o.pitch ? 0.05 * Math.sin(time * 2.1 + view.phase) : 0) + (o.hop || 0), -Math.cos(view.facing) * push);
    if (p.mbody) {
      const gallop = time * (view.family === "caravan" ? 7 : 12.5);
      const swing = (view.flying ? 0.25 : ["scorpion", "crab", "jorogumo", "spider"].includes(view.family) ? 0.3 : 0.62) * walk;
      const rear = o.rear || 0;
      const fold = o.fold || 0;
      p.mbody.position.y = p.mbody.home.y + walk * 0.035 * Math.abs(Math.sin(gallop));
      pose(p.mbody, walk * 0.05 * Math.sin(gallop) + rear);
      const leg = (name, offset, lift) => {
        const a = Math.sin(gallop + offset);
        pose(p[name], swing * a + lift - fold * 0.7);
        pose(p[`${name}2`], swing * 1.3 * Math.max(0, Math.cos(gallop + offset)) + Math.abs(lift) * 0.8 + fold * 1.5);
      };
      leg("mFL", 0, rear * 1.6);
      leg("mFR", 0.7, rear * 1.3);
      leg("mBL", 2.7, -rear);
      leg("mBR", 3.4, -rear);
      pose(p.mneck, 0.03 * breathe + walk * 0.10 * Math.sin(gallop + 1) + (o.bite || 0));
      pose(p.mhead, -0.03 * breathe + (o.bite || 0) * 0.8);
    }
    if (p.wheelF) {
      view.roll = (view.roll || 0) + dt * walk * 5;
      pose(p.wheelF, view.roll);
      pose(p.wheelB, view.roll);
    }
    if (view.afloat) {
      view.figure.position.y += 0.025 * Math.sin(time * 1.4 + view.phase) - 0.02;
      view.figure.rotation.z += 0.035 * Math.sin(time * 1.1 + view.phase) + walk * 0.05;
      view.figure.rotation.x += 0.02 * Math.sin(time * 0.9 + view.phase * 2) - walk * 0.04;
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
      view.material.emissive.setRGB(tone[0] * view.flash * 0.16, tone[1] * view.flash * 0.16, tone[2] * view.flash * 0.16);
    }
    aura(view, dt);
  }
  const NO_POSE = {};
  // Savunmada: diz kırık, kalkan kol önde, silah hazır.
  const BRACE = { crouch: 0.1, lean: 0.14, twist: -0.3, armL: -1.05, foreL: -0.55, outL: 0.1, armR: 0.25, foreR: -0.7, handR: 1.1, legL: -0.42, shinL: 0.5, legR: 0.32, shinR: 0.25, nod: -0.08, rear: 0 };
  function mixPose(a, b, k) {
    const out = {};
    for (const name of new Set([...Object.keys(a), ...Object.keys(b)])) out[name] = (a[name] || 0) * (1 - k) + (b[name] || 0) * k;
    return out;
  }
  const RED = [1, 0.1, 0.05];

  /** Savaşmayan birimin kendi hâlindeki hareketi: sevinç, diz çökme ya da ara sıra bir kıpırtı. */
  function gesture(view, dt, near) {
    if (!view.act) {
      if (!near || view.walking || time < view.fidgetAt || View.close) return null;
      view.fidgetAt = time + 7 + Math.random() * 16;
      view.act = { keys: Motion.FIDGETS[Math.floor(Math.random() * Motion.FIDGETS.length)], age: 0, ms: 2600 };
    }
    const act = view.act;
    act.age += dt * 1000;
    if (act.age < 0) return null;
    let k = act.age / act.ms;
    if (k >= 1 && act.hold) k = 1;
    else if (k >= 1 && act.loop) {
      act.age = -Math.random() * 900;
      k = 1;
    } else if (k >= 1) {
      view.act = null;
      return null;
    }
    return Motion.at(act.keys, k);
  }
  /** Birim sevinir; savaşı bekletmez. */
  function rejoice(view, { loop = false, delay = 0 } = {}) {
    view.act = { keys: Motion.cheer(view, view.race, view.style), age: -delay, ms: view.giant ? 1500 : 1150, loop };
  }
  /** Savaş bitti: kazananlar sevinir, ayakta kalan yenikler diz çöker. */
  function celebrate(winners) {
    for (const view of units.values()) {
      if (winners.includes(view.side)) rejoice(view, { loop: true, delay: Math.random() * 1100 });
      else view.act = { keys: Motion.KNEEL, age: -Math.random() * 700, ms: 900, hold: true };
    }
  }

  /** Kimi birimin çevresinde hep bir şeyler olur: tayf dumanı, golem koru, düşen yaprak. Liste ruh.js'tedir. */
  const auraAt = new THREE.Vector3();
  function aura(view, dt) {
    const kind = view.poisoned ? POISONED : view.soul.aura;
    if (!kind || !detail.aura || View.instant || cam.dist > 21) return;
    view.auraClock = (view.auraClock || 0) + dt;
    if (view.auraClock < kind.every * (cam.dist > 13 ? 1.8 : 1)) return;
    view.auraClock = 0;
    auraAt.copy(view.root.position).setY(view.root.position.y + kind.at);
    FX.emit({ ...kind, at: auraAt, spread: 0.12 });
  }
  const POISONED = { count: 1, every: 0.3, at: 0.6, radius: 0.3, life: 1.1, size: [0.09, 0.03], tone: 0x8be04a, gain: 0.9, lift: 0.5 };

  // ---------------------------------------------------------------- canlandırma

  // Oyunun temel temposu; kullanıcının hız ayarı (×1, ×2, ×4) bunun üstüne çarpılır.
  const TEMPO = 1.35;
  /** early: bekleyen iş bu payda serbest kalır, canlandırmanın kalanı arkada sürer. */
  function tween(ms, step, early = 1) {
    return new Promise((resolve) => {
      if (View.instant) {
        step(1);
        resolve();
        return;
      }
      tweens.add({ age: 0, ms, step, resolve, early });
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

  /** loose: yürüyüş sürerken sıradaki hamle başlayabilir (bilgisayarın turu uzamasın diye). */
  async function playMove(event, seen = null, loose = false) {
    const view = units.get(event.id);
    if (!view) return;
    await view.moving;
    const walk = walkPath(view, event, seen);
    view.moving = walk;
    walk.finally(() => { if (view.moving === walk) view.moving = null; });
    await (loose ? Promise.race([walk, wait(150)]) : walk);
  }
  async function walkPath(view, event, seen) {
    const visibleAt = (h) => !seen || seen.has(h);
    if (!event.path.some(visibleAt)) return;
    settle(view);
    view.walking = 1;
    for (let i = 1; i < event.path.length; i++) {
      const [previous, next] = [event.path[i - 1], event.path[i]];
      const from = view.root.position.clone();
      const to = standPoint(next, view.type);
      if (E.distance(previous, next) > 1) {
        await blink(view, from, to, visibleAt(previous), visibleAt(next));
        continue;
      }
      view.root.visible = visibleAt(previous) || visibleAt(next);
      if (!view.root.visible) {
        view.root.position.copy(to);
        continue;
      }
      const onBridge = !view.flying && (deckOf(next) !== null || deckOf(previous) !== null);
      faceHex(view, next);
      if (window.Sound) window.Sound.spot = spotOf(view);
      window.Sound?.play(view.flying ? "wing" : "wsd".includes(E.MAP[next]) ? "splash" : "step", { gain: view.giant ? 1.4 : view.mounted ? 0.9 : 0.7, rate: view.giant ? 0.6 : view.mounted ? 0.85 : 1 });
      if (!view.flying) footprints(view, from, to, next);
      await tween(view.mounted || view.flying ? 105 : 145, (k) => {
        view.root.position.lerpVectors(from, to, k);
        if (!onBridge && k < 1) view.root.position.y = groundFor(view.type, view.root.position.x, view.root.position.z);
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

  /** Işınlanma: ışık sütununda erir, öteki köyde belirir. */
  async function blink(view, from, to, leaves, arrives) {
    const pillar = (at) => {
      if (View.instant) return;
      window.Sound?.play("magic");
      FX.beam(at, 0xbcd4ff, 0.8, 0.4);
      FX.ring(at.clone().setY(at.y + 0.08), 0xbcd4ff, 1.1);
      FX.emit({ at: at.clone().setY(at.y + 0.6), count: 26, radius: 0.35, spread: 0.9, life: 0.8, size: [0.12, 0.01], tone: 0xd8e6ff, gain: 1.5, lift: 0.9 });
    };
    if (leaves) {
      view.root.visible = true;
      pillar(from);
      await tween(320, (k) => { view.own.uDissolve.value = k; });
    }
    view.root.position.copy(to);
    view.root.visible = arrives;
    if (arrives) {
      pillar(to);
      await tween(320, (k) => { view.own.uDissolve.value = 1 - k; });
    }
    view.own.uDissolve.value = 0;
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

  /** Hareketin k anındaki pozunu birime verir. */
  function poseTrack(view, keys, k) {
    view.pose = Motion.at(keys, k);
    return view.pose;
  }

  // [ışıma, çekirdek]
  const ORBS = {
    gaze: [0xb4d44a, 0xf6ffc8], fireball: [0xff7a22, 0xffc050], holy: [0xfff3c0, 0xffffff], frost: [0x66c8ff, 0xd8f4ff], shadow: [0x9a4dff, 0x3a1466], vine: [0x6fe04a, 0x3c7a24], foxfire: [0x3fa8ff, 0xe8fbff],
    water: [0x3fb8e8, 0xe0fbff], star: [0xff8ad0, 0xffe8f8],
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
    } else if (kind === "boulder") {
      group.add(new THREE.Mesh(new THREE.DodecahedronGeometry(0.17, 0), new THREE.MeshLambertMaterial({ color: color("#8a8276"), flatShading: true })));
    } else if (kind === "net") {
      group.add(new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 5, 0, 6.3, 0, 1.5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: color("#b59a6a"), wireframe: true })));
    } else if (kind === "axe") {
      rod(0.016, 0.42, "#6b4626");
      const blade = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.05, 0.02, 5, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), new THREE.MeshBasicMaterial({ color: color("#dfe6ee") }));
      blade.position.set(0, 0.05, 0.15);
      group.add(blade);
    } else if (kind === "web") {
      // Açılarak uçan ağ: halkalar ve kollar
      const strand = new THREE.LineBasicMaterial({ color: 0xf2f8fc, transparent: true, opacity: 0.95 });
      const line = (points) => group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), strand));
      for (let k = 0; k < 8; k++) line([0, 0.1, 0.2, 0.3].map((r) => new THREE.Vector3(Math.cos(k * Math.PI / 4) * r, Math.sin(k * Math.PI / 4) * r, -r * 0.35)));
      for (const r of [0.09, 0.17, 0.26]) line(Array.from({ length: 17 }, (_, k) => new THREE.Vector3(Math.cos(k * Math.PI / 8) * r * (k % 2 ? 0.93 : 1), Math.sin(k * Math.PI / 8) * r * (k % 2 ? 0.93 : 1), -r * 0.35)));
      glow(0xcfe6ff, 0.55);
    } else if (kind === "shuriken") {
      const star = new THREE.Shape(Array.from({ length: 8 }, (_, k) => new THREE.Vector2(Math.cos(k * Math.PI / 4), Math.sin(k * Math.PI / 4)).multiplyScalar(k % 2 ? 0.045 : 0.13)));
      group.add(new THREE.Mesh(new THREE.ExtrudeGeometry(star, { depth: 0.012, bevelEnabled: false }).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: color("#cfd8e2"), side: THREE.DoubleSide })));
      glow(0x7fe04a, 0.28);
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

  /** Birimin ekrandaki yatay yeri, -1 sol .. 1 sağ: sesi oradan gelir. */
  const spotOf = (view) => clamp(view.root.position.clone().project(camera).x, -1, 1);

  /** Kısa donma: ağır vuruşun ağırlığı hissedilsin. */
  let freezeUntil = 0;
  const hitStop = (ms) => { if (!View.instant) freezeUntil = performance.now() + ms / View.speed; };

  /** Birimin duruşunu en son kim yazıyorsa o sahiptir: yeni darbe başlayınca eskisinin kuyruğu susar, duruş yumuşakça geçer. */
  let claims = 0;
  function claim(view) {
    if (view.pose) view.fade = { from: view.pose, left: FADE };
    view.claim = ++claims;
    return view.claim;
  }
  const FADE = 0.1;
  /** Süren canlandırmayı keser, birimi durduğu yere koyar. */
  function settle(view) {
    claim(view);
    view.pose = null;
    if (view.seat) view.root.position.copy(view.seat);
    view.seat = null;
  }

  /** Bir darbe. Değdikten az sonra biter; geri çekilme arkada sürerken sıradaki darbe başlar. */
  async function playStrike(strike, unitHp, last, turn = 0) {
    const me = units.get(strike.by);
    const foe = units.get(strike.on);
    if (!me || !foe) return;
    const base = me.seat.clone();
    const foeBase = foe.seat.clone();
    const [mine, theirs] = [claim(me), claim(foe)];
    const held = () => me.claim === mine;
    const struck = () => foe.claim === theirs;
    const toward = foeBase.clone().sub(base).setY(0).normalize();
    me.wantFacing = Math.atan2(toward.x, toward.z);
    foe.wantFacing = me.wantFacing + Math.PI;
    me.act = foe.act = null;
    const weapon = strike.weapon;
    const fatal = strike.hp <= 0;
    const soul = Soul.of(me.type);
    const common = Motion.strike(weapon, me, soul.order + turn);
    const { style } = common;
    const finale = last && fatal ? Soul.finisher(me.type, weapon, style) : null;
    const motion = finale || Soul.own(common.motion, me.type);
    const strong = fatal || strike.dmg >= 12;
    const reaction = Motion.react(strike, foe, foe.style, strong);
    const sound = window.Sound;
    const land = () => {
      if (!strike.hit) {
        if (reaction === "parry") {
          sound?.parry(foe.style);
          const spark = chestOf(foe).addScaledVector(toward, -0.3);
          spark.y += 0.2;
          FX.sparks(spark, toward, 16);
          FX.flash(spark, 0xffe2a0, 1.6, 0.15);
          floatText(foe, "savuşturdu", "miss");
          return;
        }
        sound?.play("miss");
        floatText(foe, "ıska", "miss");
        return;
      }
      const at = chestOf(foe);
      foe.flash = 0.8;
      foe.flashColor = [1, 0.12, 0.05];
      FX.impact(weapon, at, foeBase.clone(), toward, strong, { race: foe.race, key: me.key, style });
      if (motion.ground) FX.quake(foeBase.clone(), strong ? 1.5 : 1.0);
      if (strong || motion.heavy) {
        View.shake = Math.min(1, (strong ? 0.35 : 0.18) + strike.dmg / 40);
        hitStop(strong ? 62 : 30);
      }
      if (sound) sound.spot = spotOf(foe);
      sound?.hit(weapon, style, foe.race, strong, (E.TYPES[foe.type].resist?.blade ?? E.MOVETYPE[E.TYPES[foe.type].move].resist.blade) >= 20);
      if (!fatal && (strong || Math.random() < 0.4)) sound?.voice(foe.race, "hurt", foe.voice);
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
      if (!struck()) return;
      const share = Math.min(1, Math.max(0, k));
      poseTrack(foe, Motion.REACT[reaction], share);
      const push = strike.hit ? Math.sin(share * Math.PI) * (strong ? 0.24 : 0.11) : reaction === "parry" ? Math.sin(share * Math.PI) * 0.07 : 0;
      const side = reaction === "side" ? Math.sin(share * Math.PI) * 0.22 : 0;
      foe.root.position.set(foeBase.x + toward.x * push - toward.z * side, foeBase.y, foeBase.z + toward.z * push + toward.x * side);
    };
    /** Kuyruk bitti: kimse devralmadıysa ikisi de yerine döner. */
    const rest = () => {
      for (const [view, mineStill, home] of [[me, held(), base], [foe, struck(), foeBase]]) {
        if (!mineStill) continue;
        view.pose = null;
        view.root.position.copy(home);
      }
    };
    if (sound) sound.spot = spotOf(me);
    if (finale) sound?.play("riser", { gain: 0.8 });
    if (turn % 3 === 0 || strong) sound?.voice(me.race, "attack", me.voice);

    if (motion.hit) {
      let landed = false;
      let swung = false;
      const arcs = motion.arcs.slice();
      const gap = Math.max(0, Math.hypot(foeBase.x - base.x, foeBase.z - base.z) - (me.giant || foe.giant ? 1.3 : style === "lance" || style === "spear" || style === "pike" || style === "halberd" ? 1.05 : 0.92));
      if (motion.hooves) sound?.play("hooves");
      if (finale) {
        FX.ring(base.clone().setY(base.y + 0.08), soul.tail, 1.0, 0.35);
        if (motion.sky) FX.sigil(base, soul.tail, "rune", 1.1, 0.7);
      }
      await tween(motion.ms, (k) => {
        if (held()) {
          const now = poseTrack(me, motion.keys, k);
          me.root.position.copy(base).addScaledVector(toward, (now.lunge || 0) * gap);
        }
        if (k >= motion.hit - 0.13 && !swung) {
          swung = true;
          sound?.swing(style, me.giant);
          if (motion.sky) {
            FX.beam(foeBase, soul.tail, 0.55, 0.26);
            FX.flash(chestOf(me).setY(base.y + 1.7), soul.tail, 3, 0.3);
          }
        }
        while (arcs.length && k >= arcs[0][0]) {
          const [, tilt, size, height, flip] = arcs.shift();
          const lift = (me.giant ? 1.4 : 1) * height + (me.mounted ? 0.1 : 0);
          const from = me.root.position.clone().addScaledVector(toward, 0.35).setY(base.y + lift);
          FX.slash(from, me.wantFacing, FX.edgeOf(weapon, me), size * (me.giant ? 1.7 : 1), tilt, flip, strong);
        }
        if (k >= motion.hit && !landed) {
          landed = true;
          land();
        }
        if (landed) recoil((k - motion.hit) / Math.min(0.44, 0.98 - motion.hit));
        if (k >= 1) rest();
      }, Math.min(0.96, motion.hit + (fatal ? 0.1 : 0.26)));
      return;
    }

    const glowing = glowingKind(weapon);
    const spell = Boolean(ORBS[weapon.anim]);
    const { free } = motion;
    if (spell) {
      sound?.cast(weapon.anim, style);
      FX.sigil(base, FX.toneOf(weapon), weapon.anim, (me.giant ? 1.5 : 1) * (motion.grand ? 1.5 : 1));
    } else if (style === "bow") sound?.play("draw");
    await tween(motion.wait, (k) => {
      if (!held()) return;
      const now = poseTrack(me, motion.keys, k * free);
      me.root.position.copy(base).addScaledVector(toward, now.lunge || 0);
      if (spell && Math.random() < 0.7) {
        const hand = boneAt(me, "handL").addScaledVector(toward, 0.12);
        if (style === "raise") hand.copy(boneAt(me, "handR")).setY(hand.y + 0.35);
        FX.emit({ at: hand, count: 2, spread: -0.5, radius: 0.28, life: 0.3, size: [0.09, 0.02], tone: FX.toneOf(weapon), gain: 1.5 });
        if (style === "plant") FX.emit({ at: base, count: 1, radius: 0.5, spread: 0.3, life: 0.6, size: [0.1, 0.02], tone: FX.toneOf(weapon), gain: 1.2, lift: 0.8 });
      }
    });
    const mouth = style === "breath" || style === "gaze" || style === "scream";
    const from = mouth ? boneAt(me, me.parts.head ? "head" : "mhead").addScaledVector(toward, me.giant ? 0.75 : 0.32) : base.clone().add(new THREE.Vector3(toward.x * 0.42, me.giant ? 1.4 : me.mounted ? 1.1 : 0.92, toward.z * 0.42));
    if (style === "boulder" || style === "axethrow" || style === "javelin") from.y += 0.35;
    if (style === "raise") from.copy(boneAt(me, "handR")).setY(from.y + 0.5);
    const side = strike.hit ? 0 : 0.5;
    const to = chestOf(foe).add(new THREE.Vector3(-toward.z * side, 0, toward.x * side));
    if (!strike.hit) to.addScaledVector(toward, 0.6);
    const ease = (k) => {
      if (!held()) return;
      const now = poseTrack(me, motion.keys, free + k * (1 - free));
      me.root.position.copy(base).addScaledVector(toward, now.lunge || 0);
    };

    if (style === "breath") {
      sound?.play("breath");
      const aim = to.clone().sub(from);
      let landed = false;
      await tween(620, (k) => {
        ease(k);
        if (k < 0.62) FX.breath(from, to, aim, me, weapon, k);
        if (k > 0.3 && !landed) {
          landed = true;
          land();
        }
        if (landed) recoil((k - 0.3) / 0.6);
        if (k >= 1) rest();
      }, fatal ? 0.5 : 0.72);
      return;
    }
    if (style === "scream") {
      for (let i = 0; i < 3; i++) setTimeout(() => FX.ring(from.clone().addScaledVector(toward, 0.2 + i * 0.35), 0x9fc8ff, 0.7 + i * 0.25, 0.4, false), i * 70);
    } else if (style === "gun") {
      FX.muzzle(from.clone().addScaledVector(toward, 0.35), toward);
      View.shake = 0.35;
    } else if (style === "plant") FX.quake(base.clone(), 0.8);
    else if (style === "raise") FX.flash(from, FX.toneOf(weapon), 3, 0.3);
    sound?.release(style, weapon.anim);
    if (/şimşek|yıldırım/.test(weapon.name)) {
      // Yıldırım uçmaz: değnekten çatallanıp düşer.
      for (let i = 0; i < 3; i++) FX.lightning(from, to, 0xbcd4ff);
      sound?.play("thunder");
      await tween(90, ease);
    } else {
      const shot = makeProjectile(style === "axethrow" ? "axe" : weapon.anim);
      if (motion.grand && spell) shot.scale.setScalar(1.9);
      // Yaylım: asıl atışın çevresinde eşlik edenler. Gök atışı: hedefin üstüne yağan oklar.
      const escorts = Array.from({ length: motion.volley ? motion.volley - 1 : motion.sky ? 5 : 0 }, () => makeProjectile(weapon.anim));
      const drift = escorts.map(() => new THREE.Vector3(Math.random() - 0.5, motion.sky ? 0 : Math.random() * 0.6 - 0.2, Math.random() - 0.5).multiplyScalar(motion.sky ? 0.9 : 0.5));
      const previous = from.clone();
      const arc = { javelin: 0.42, bow: 0.28, boulder: 0.55, axethrow: 0.3, net: 0.4 }[style] ?? 0.1;
      await tween(style === "gun" ? 60 : style === "boulder" ? 320 : glowing ? 250 : style === "crossbow" ? 130 : 200, (k) => {
        ease(k * 0.35);
        shot.position.lerpVectors(from, to, k);
        shot.position.y += Math.sin(k * Math.PI) * arc;
        if (k > 0) shot.lookAt(shot.position.clone().multiplyScalar(2).sub(previous));
        previous.copy(shot.position);
        if (weapon.anim === "knife") shot.rotateX(k * (style === "axethrow" ? 19 : 25));
        else if (weapon.anim === "boulder") shot.rotateX(k * 7);
        else if (weapon.anim === "shuriken") shot.rotateY(k * 30);
        else if (weapon.anim === "web") {
          shot.scale.setScalar(0.4 + k * 1.1);
          shot.rotateZ(k * 3);
        }
        FX.trail(weapon.anim, shot.position);
        escorts.forEach((mate, i) => {
          const late = Math.max(0, Math.min(1, k * 1.25 - i * 0.05));
          const end = to.clone().add(drift[i]);
          const start = motion.sky ? end.clone().add(new THREE.Vector3(-toward.x * 1.2, 3.4, -toward.z * 1.2)) : from.clone().addScaledVector(drift[i], 0.3);
          mate.position.lerpVectors(start, end, late);
          if (!motion.sky) mate.position.y += Math.sin(late * Math.PI) * arc * (1.2 + i * 0.3);
          mate.lookAt(end.x, end.y - 0.01, end.z);
          mate.visible = late > 0;
        });
      });
      scene.remove(shot, ...escorts);
    }
    land();
    await tween(motion.rest, (k) => {
      ease(0.35 + k * 0.65);
      recoil(k);
      if (k >= 1) rest();
    }, fatal ? 0.16 : 0.42);
  }
  const glowingKind = (weapon) => Boolean(ORBS[weapon.anim]) || weapon.anim === "breath";

  async function playAttack(event) {
    const views = [units.get(event.attacker), units.get(event.defender)];
    if (views.some((view) => !view)) return;
    await Promise.all(views.map((view) => view.moving));
    for (const view of views) {
      settle(view);
      view.seat = view.root.position.clone();
    }
    const updateHp = (strike) => {
      const view = units.get(strike.on);
      const unit = E.unitById(state, strike.on) || view.lastUnit;
      if (unit) drawBadge(view, { ...unit, hp: strike.hp });
      const striker = units.get(strike.by);
      const mine = E.unitById(state, strike.by) || striker.lastUnit;
      if (strike.drained && mine) drawBadge(striker, { ...mine, hp: strike.myHp });
    };
    // Kamera yalnız gerçekten önemli ölümlerde iner: önder, dev ya da üçüncü seviye bir savaşçı.
    const fallen = event.dead !== null ? units.get(event.dead) : null;
    const matters = fallen && (fallen.lastUnit?.leader || fallen.giant || fallen.lastUnit?.level >= 3);
    const cinema = !View.instant && !View.stage && (View.closeUp === "always" || (View.closeUp === "key" && matters));
    if (cinema) await enterCloseUp(views[0], views[1]);
    const turns = {};
    // Çılgınlık dövüşleri 30 raunt sürebilir; uzadıkça hızlanır.
    for (const [i, strike] of event.strikes.entries()) {
      const last = i === event.strikes.length - 1;
      View.haste = 1 + Math.min(0.5, i * 0.08) + Math.min(3, Math.max(0, i - 7) * 0.35);
      if (cinema && last && event.dead !== null) View.haste = 0.6;
      turns[strike.by] = (turns[strike.by] ?? -1) + 1;
      await playStrike(strike, updateHp, last, turns[strike.by]);
    }
    View.haste = 1;
    if (event.petrified) await playPetrify(units.get(event.dead));
    else if (event.dead !== null) {
      const final = event.strikes[event.strikes.length - 1];
      const winner = views.find((view) => view.id !== event.dead);
      if (!View.instant && winner.root.visible && (cinema || Math.random() < 0.5)) setTimeout(() => {
        rejoice(winner);
        window.Sound?.voice(winner.race, "cheer", winner.voice);
      }, cinema ? 420 / View.speed : 120);
      await playDeath(units.get(event.dead), final?.weapon, cinema);
    }
    views.forEach((view) => { view.wantFacing = view.home; });
    if (cinema) await leaveCloseUp();
    else if (event.dead === null) await wait(70);
  }

  /** Taşlaşan birim yukarı doğru grileşir ve donup kalır. */
  async function playPetrify(view) {
    window.Sound?.play("thud");
    view.tagged = view.badge.visible = view.ring.visible = false;
    floatText(view, "taşa döndü", "miss");
    const foot = view.root.position.clone();
    FX.ring(foot.clone().setY(foot.y + 0.08), 0xb4d44a, 1.1);
    await tween(700, (k) => {
      poseTrack(view, Motion.REACT.side, Math.min(0.3, k));
      view.own.uStone.value = k;
      if (Math.random() < 0.4) FX.emit({ at: foot.clone().setY(foot.y + k), count: 1, radius: 0.3, spread: 0.2, life: 0.9, size: [0.2, 0.5], tone: 0x9a948a, gain: 0.35, lift: 0.2, smoke: true });
    });
    await wait(250);
  }

  const SHED = { bone: 0xe6dcc0, soul: 0x9fb8ff, leaf: 0x7fbf4a, wood: 0x8a6238 };
  /** Ölüm: kimin, neyle öldüğüne göre ayrı sahne; sonunda beden küllenip dağılır. */
  async function playDeath(view, weapon = null, cinema = false) {
    const scene_ = fallDown(view, weapon, cinema);
    await (cinema ? scene_ : Promise.race([scene_, wait(230)]));
  }
  /** Ölenler haritadan hemen çıkar ama sahneleri bitene kadar görünür. */
  const dying = new Set();
  async function fallDown(view, weapon, cinema) {
    settle(view);
    units.delete(view.id);
    dying.add(view);
    const last = Motion.death(view, view.race, weapon);
    if (view.giant) window.Sound?.play("roar");
    else window.Sound?.voice(view.race, "death", view.voice);
    view.tagged = view.badge.visible = false;
    view.ring.visible = false;
    view.act = null;
    const { race } = view;
    const tone = last.ice ? 0x9fd8ff : last.glow ? 0xfff0b8 : race === "undead" ? 0x9a6bff : view.family === "wose" || race === "elf" ? 0x9be85a : 0xff7a2a;
    const base = view.root.position.clone();
    const wide = view.giant ? 0.9 : 0.35;
    if (view.giant) View.shake = 1;
    let fallen = false;
    let shed = false;
    const spot = (height) => base.clone().add(new THREE.Vector3((Math.random() - 0.5) * wide * 2, height, (Math.random() - 0.5) * wide * 2));
    await tween(last.ms * (cinema ? 1 : 0.82), (k) => {
      poseTrack(view, last.keys, k);
      const burn = Math.max(0, (k - last.ash) / (1 - last.ash));
      view.own.uDissolve.value = burn;
      if (last.fire && k < 0.85) {
        FX.emit({ at: spot(0.4 + Math.random() * 0.7), count: 2, spread: 0.3, life: 0.5, size: [0.3, 0.04], tone: 0xff6a1a, gain: 1, lift: 1.5 });
        if (Math.random() < 0.4) FX.emit({ at: spot(1), count: 1, spread: 0.2, life: 1.1, size: [0.25, 0.7], tone: 0x1c1714, gain: 0.45, lift: 0.9, smoke: true });
      }
      if (last.ice) {
        view.own.uCold.value = Math.min(1, k * 3.2);
        if (k > last.ash - 0.02 && !shed) {
          shed = true;
          window.Sound?.play("shatter");
          FX.spikes(base, 0x8fd6ff, 12);
          FX.emit({ at: spot(0.6), count: 34, radius: 0.3, spread: 2.4, life: 0.8, size: [0.14, 0.03], tone: 0xcdeeff, gain: 1.3, lift: -5 });
        }
      }
      if (last.glow && Math.random() < 0.6) FX.emit({ at: spot(0.3 + Math.random()), count: 2, spread: 0.2, life: 1.0, size: [0.12, 0.01], tone: 0xfff0b8, gain: 1.5, lift: 1.3 });
      if (last.bits && !shed && k > 0.3) {
        shed = true;
        FX.emit({ at: spot(0.7), count: last.bits === "leaf" ? 34 : 20, radius: 0.35, spread: last.bits === "soul" ? 0.5 : 1.5, life: 1.2, size: [0.09, 0.05], tone: SHED[last.bits], gain: 0.9, lift: last.bits === "soul" ? 1.1 : last.bits === "leaf" ? -1.2 : -5, smoke: last.bits !== "soul" });
      }
      if (!fallen && k >= (last.thud || 0.46) && !last.glow && !last.ice && last.bits !== "soul") {
        fallen = true;
        window.Sound?.play(view.giant || view.mounted || last.thud ? "bodyfall" : "bodydrop");
        FX.emit({ at: base, count: view.giant ? 26 : last.thud ? 14 : 7, radius: wide, spread: 0.9, life: 0.9, size: [0.2, 0.6], tone: 0x8a7a62, gain: 0.4, lift: 0.3, smoke: true });
        if (last.thud) View.shake = Math.max(View.shake, view.giant ? 1 : 0.4);
      }
      if (burn > 0 && burn < 0.92 && !last.ice) {
        const at = spot((view.giant ? 0.7 : 0.25) * (0.3 + Math.random()));
        FX.emit({ at, count: view.giant ? 7 : 3, radius: wide, spread: 0.35, life: 1.0, size: [0.08, 0.01], tone, gain: 1.8, lift: 1.1 });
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
    await wait(360);
  }
  let closeCast = null;
  /** Yakın planda yalnız dövüşenler ve arkalarındakiler görünür. */
  function clearStage() {
    for (const view of units.values()) {
      const own = !closeCast || closeCast.has(view.id);
      const front = !own && camera.position.distanceTo(view.root.position) < cam.dist + 0.75;
      view.figure.visible = !front;
      view.ring.visible = !closeCast && view.root.visible;
    }
  }
  async function leaveCloseUp() {
    await wait(200);
    if (before) Object.assign(cam, { wantX: before.x, wantZ: before.z, wantDist: before.dist, wantYaw: before.yaw, wantPitch: before.pitch });
    before = null;
    View.close = false;
    closeCast = null;
    clearStage();
    document.body.classList.remove("yakin");
    await wait(90);
  }

  async function playRecruit(event) {
    const view = units.get(event.id);
    if (!view) return;
    window.Sound?.play("recruit");
    const foot = view.root.position.clone();
    if (!View.instant) {
      FX.arrive(foot, view.soul.come, state.sides[view.side].color);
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
      FX.ascend(foot, old.soul.tail, old.soul.bit, old.soul.bitTone);
    }
    await tween(420, (k) => { old.root.position.y = foot.y + 0.14 * k; });
    View.resync();
    const fresh = units.get(event.id);
    fresh.flash = 1.4;
    fresh.flashColor = [1, 0.9, 0.6];
    if (!View.instant) FX.emit({ at: chestOf(fresh), count: 40, spread: 2.0, life: 1.0, size: [0.13, 0.01], tone: 0xfff0b8, gain: 1.6, lift: -1.5 });
    floatText(fresh, "Seviye atladı!", "level");
    await wait(330);
  }

  /** Önder gücü: önderden yayılan halka, hedeflerde ışık. */
  const POWER_TONES = { tide: 0x4fc8e8, mirage: 0xffd890, banner: 0xffd36a, warcry: 0xff5a2a, roots: 0x6fe04a, raise: 0xa06bff, stoneskin: 0xd9c39a, inferno: 0xff6a1a, blizzard: 0xbfe6ff, bushido: 0xffa0b8 };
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
      else if (event.power === "blizzard") FX.spikes(foot, 0xcfeeff, 9, 0.8);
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

  // ---------------------------------------------------------------- sahadaki olaylar: yıkım, gülle, büyü, yangın, dev canavar

  const footOf = (h) => new THREE.Vector3(hexX(h), Math.max(standY(h), WATER), hexZ(h));
  const heard = () => !View.instant;
  function hurtView(view, dealt, tone = [1, 0.4, 0.05]) {
    if (!view || !dealt) return;
    view.flash = 0.9;
    view.flashColor = tone;
    floatText(view, `−${dealt}`, "damage");
  }
  function dust(at, count = 16, size = 1) {
    if (!View.instant) FX.emit({ at, count, radius: 0.4 * size, spread: 1.1 * size, life: 1.1, size: [0.25 * size, 0.9 * size], tone: 0x9a8a72, gain: 0.45, lift: 0.4, smoke: true });
  }
  /** Birim kapıya, sura ya da köprüye vurur. */
  async function playWreck(event) {
    const view = units.get(event.id);
    if (view) {
      const toward = footOf(event.at).sub(view.root.position).setY(0).normalize();
      view.wantFacing = Math.atan2(toward.x, toward.z);
      await wait(120);
      const base = view.root.position.clone();
      await tween(230, (k) => {
        view.pose = { armR: -2.2 * Math.sin(Math.PI * Math.min(1, k * 1.2)), lean: 0.3 * k, push: 0.28 * Math.sin(Math.PI * k) };
        view.root.position.copy(base);
      });
      view.pose = null;
    }
    const at = footOf(event.at).add(new THREE.Vector3(0, 0.5, 0));
    if (heard()) window.Sound?.play(event.broke ? "boulderhit" : event.letter === "t" ? "mace" : "timberhit", event.broke ? { rate: 0.7, gain: 1.3 } : {});
    if (event.broke && event.letter !== "o" && heard()) window.Sound?.play("wreck", { gain: 0.7 });
    View.shake = Math.max(View.shake, event.broke ? 1 : 0.35);
    dust(at, event.broke ? 40 : 12, event.broke ? 1.6 : 0.8);
    markText(event.at, event.broke ? "yıkıldı!" : `−${event.dealt}`, event.broke ? "big" : "damage");
    if (event.broke) Scars.sync(state);
    await wait(event.broke ? 520 : 260);
    if (view) view.wantFacing = view.home;
  }
  /** Birimi olmayan bir yerin üstünde yazı. */
  function markText(h, text, kind) {
    floatText({ root: { position: footOf(h) } }, text, kind);
  }
  async function playBombard(event) {
    const view = units.get(event.id);
    const target = event.target !== undefined ? units.get(event.target) : null;
    const start = footOf(event.from).add(new THREE.Vector3(0, 1.05, 0));
    const end = target ? chestOf(target) : footOf(event.at).add(new THREE.Vector3(0, 0.45, 0));
    if (view) {
      view.wantFacing = Math.atan2(end.x - start.x, end.z - start.z);
      await tween(420, (k) => { view.pose = { armR: 0.35 * k }; });
      if (heard()) window.Sound?.play("heavyswing");
      tween(260, (k) => { view.pose = { armR: 0.35 - 2.0 * Math.sin(Math.PI * Math.min(1, k * 0.6 + 0.1)) }; }).then(() => { view.pose = null; });
    }
    if (!event.hit) end.add(new THREE.Vector3((Math.random() - 0.5) * 1.4, -0.4, (Math.random() - 0.5) * 1.4));
    const stone = new THREE.Mesh(new THREE.IcosahedronGeometry(0.13, 1), new THREE.MeshLambertMaterial({ color: 0x6f6a62 }));
    stone.castShadow = true;
    scene.add(stone);
    const high = 1.6 + start.distanceTo(end) * 0.28;
    await tween(View.instant ? 0 : 620, (k) => {
      stone.position.lerpVectors(start, end, k);
      stone.position.y += Math.sin(Math.PI * k) * high;
      stone.rotation.x += 0.2;
    });
    scene.remove(stone);
    stone.geometry.dispose();
    stone.material.dispose();
    if (heard()) window.Sound?.play("boulderhit", event.broke ? { rate: 0.7, gain: 1.3 } : {});
    if (event.broke && event.letter !== "o" && heard()) window.Sound?.play("wreck", { gain: 0.7 });
    View.shake = Math.max(View.shake, event.broke ? 1 : 0.5);
    dust(end, event.broke ? 40 : 18, event.broke ? 1.6 : 1);
    if (target) {
      if (event.hit) hurtView(target, event.dealt, [1, 0.8, 0.5]);
      else floatText(target, "ıska", "miss");
    } else markText(event.at, event.broke ? "yıkıldı!" : `−${event.dealt}`, event.broke ? "big" : "damage");
    if (event.broke) Scars.sync(state);
    await wait(380);
    if (view) view.wantFacing = view.home;
  }
  const SPELL_TONES = { yildirim: 0xbcd8ff, ates: 0xff7a2a, sis: 0xdfe8f2, duvar: 0xc8b48c, uyku: 0xb79cff, ayaz: 0xbfe9ff, sifa: 0xa9f08a, gecit: 0xbcd4ff, kudret: 0xffc65a };
  async function playCast(event) {
    const leader = units.get(event.leader);
    const tone = SPELL_TONES[event.spell];
    const foot = footOf(event.at);
    if (leader && leader.root.visible) {
      leader.wantFacing = Math.atan2(foot.x - leader.root.position.x, foot.z - leader.root.position.z);
      if (heard()) window.Sound?.play("power");
      const hand = leader.root.position.clone().add(new THREE.Vector3(0, 1.3, 0));
      await tween(520, (k) => {
        leader.pose = { armR: -2.5 * Math.min(1, k * 2), armL: -1.5 * Math.min(1, k * 2), lean: -0.12 };
        if (Math.random() < 0.7) FX.emit({ at: hand, count: 2, radius: 0.18, spread: 0.4, life: 0.5, size: [0.12, 0.01], tone, gain: 1.6, lift: 0.8 });
      });
    }
    const target = [...units.values()].find((view) => view.root.visible && E.unitById(state, view.id)?.hex === event.at) || null;
    if (event.spell === "yildirim") {
      const sky = foot.clone().add(new THREE.Vector3(1.2, 7, -1));
      if (heard()) window.Sound?.play("thunder");
      FX.lightning(sky, foot.clone().setY(foot.y + 0.4), tone);
      FX.flash(foot.clone().setY(foot.y + 1), tone, 6, 0.5);
      View.shake = 0.7;
      if (event.chain !== undefined) {
        await wait(160);
        FX.lightning(foot.clone().setY(foot.y + 0.8), footOf(event.chain).setY(foot.y + 0.7), tone);
      }
    } else if (event.spell === "ates") {
      const ball = foot.clone().add(new THREE.Vector3(-2.5, 6, -1.5));
      await tween(420, (k) => FX.emit({ at: ball.clone().lerp(foot, k), count: 5, radius: 0.12, spread: 0.3, life: 0.5, size: [0.6, 0.05], tone, gain: 1.2, lift: 0.4 }));
      if (heard()) window.Sound?.play("fire");
      FX.flash(foot.clone().setY(foot.y + 0.8), tone, 6, 0.6);
      for (const h of [event.at, ...E.near(event.at)]) FX.emit({ at: footOf(h).setY(foot.y + 0.3), count: 14, radius: 0.5, spread: 1.2, life: 0.8, size: [0.5, 0.05], tone, gain: 1.1, lift: 1.5 });
      View.shake = 1;
    } else if (event.spell === "ayaz") {
      if (heard()) window.Sound?.play("ice");
      FX.spikes(foot, tone, 14, 1.3, 1.0);
      FX.ring(foot.clone().setY(foot.y + 0.1), tone, 3.4, 0.8);
    } else if (event.spell === "duvar") {
      View.shake = 0.6;
      if (heard()) window.Sound?.play("bodyfall");
      for (const h of Object.keys(state.timed || {}).map(Number)) if (E.MAP[h] === "o") dust(footOf(h), 14, 1.1);
    } else if (event.spell === "uyku") FX.emit({ at: foot.clone().setY(foot.y + 1.2), count: 26, radius: 0.4, spread: 0.4, life: 1.6, size: [0.12, 0.03], tone, gain: 1.3, lift: 0.2 });
    else if (event.spell === "sis") for (const h of [event.at, ...E.near(event.at)]) FX.emit({ at: footOf(h).setY(foot.y + 0.4), count: 6, radius: 0.6, spread: 0.3, life: 2.2, size: [0.8, 1.8], tone, gain: 0.25, lift: 0.1, smoke: true });
    else {
      if (event.spell === "sifa") for (const id of Object.keys(event.healed)) if (units.get(Number(id))) FX.heal(units.get(Number(id)).root.position.clone().add(new THREE.Vector3(0, 0.3, 0)));
      FX.beam(foot, tone, 0.9, 0.4);
      FX.ring(foot.clone().setY(foot.y + 0.1), tone, 1.2);
    }
    if (event.spell === "gecit" && event.from !== undefined) FX.beam(footOf(event.from), tone, 0.9, 0.4);
    Scars.sync(state);
    for (const [id, dealt] of Object.entries(event.damage)) hurtView(units.get(Number(id)), dealt);
    for (const [id, gain] of Object.entries(event.healed)) if (gain && units.get(Number(id))) floatText(units.get(Number(id)), `+${gain}`, "heal");
    for (const id of event.slowed) if (units.get(id)) floatText(units.get(id), "yavaşladı", "slow", 200);
    if (event.spell === "uyku" && target) floatText(target, "uyudu", "slow");
    if (event.spell === "kudret" && target) floatText(target, "kudret", "level");
    await wait(520);
    if (leader) {
      leader.pose = null;
      leader.wantFacing = leader.home;
    }
  }
  /** Canavarın nefesi, sarsıntısı ya da zehri. */
  async function playRoar(event) {
    const view = units.get(event.id);
    if (!view) return;
    if (heard()) window.Sound?.play("roar");
    const tone = { ejder: 0xff6a1a, golem: 0xc8a070, sahmeran: 0x9be04a, kemik: 0x6fe0c0, yilan: 0x5ac8e8 }[event.kind];
    const mouth = chestOf(view).setY(view.root.position.y + 1.5);
    View.shake = 1;
    await tween(650, (k) => {
      view.pose = { lean: 0.25 * Math.sin(Math.PI * k), bite: 0.4 * Math.sin(Math.PI * k), rear: -0.2 * Math.sin(Math.PI * k) };
      const prey = Object.keys(event.damage).map((id) => units.get(Number(id))).filter(Boolean);
      for (const foe of prey) if (Math.random() < 0.6) {
        const way = chestOf(foe).sub(mouth);
        if (event.kind === "golem") FX.emit({ at: foe.root.position, count: 2, radius: 0.4, spread: 0.5, life: 0.7, size: [0.2, 0.7], tone, gain: 0.5, lift: 0.8, smoke: true });
        else FX.emit({ at: mouth, count: 3, push: way.multiplyScalar(1.7), spread: 0.4, life: 0.6, size: [0.2, 0.8], tone, gain: 1, lift: 0.3 });
      }
    });
    view.pose = null;
    for (const [id, dealt] of Object.entries(event.damage)) hurtView(units.get(Number(id)), dealt);
    await wait(260);
  }
  /** Yangın, fırtına ya da düşüş yarası; moved: suya düşüp kıyıya çıkanlar. */
  async function playHurt(hits, moved = {}, tone = [1, 0.45, 0.1]) {
    let seen = false;
    for (const [id, dealt] of Object.entries(hits)) {
      const view = units.get(Number(id));
      if (!view || !view.root.visible) continue;
      seen = true;
      hurtView(view, dealt, tone);
      if (moved[id] !== undefined) {
        const to = standPoint(moved[id], view.type);
        if (heard()) window.Sound?.play("splash");
        tween(420, (k) => { view.root.position.lerp(to, k); });
      }
    }
    if (seen) await wait(480);
  }
  async function playFall(id) {
    const view = units.get(id);
    if (view && view.root.visible) await playDeath(view, null);
  }
  /** Son Kalan'da fırtınanın sınırı. */
  let stormWall = null;
  let stormReach = 0;
  function markStorm() {
    const wanted = state?.goal?.type === "last" && !View.stage ? state.goal.radius : 0;
    if (wanted === stormReach) return;
    stormReach = wanted;
    if (stormWall) {
      scene.remove(stormWall);
      stormWall.geometry.dispose();
      stormWall.material.dispose();
      stormWall = null;
    }
    if (!wanted) return;
    const reach = (state.goal.radius + 0.55) * 1.62;
    stormWall = new THREE.Mesh(new THREE.CylinderGeometry(reach, reach, 5, 72, 1, true), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: F.shared.uTime },
      vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform float uTime; varying vec2 vUv; float h(vec2 p){ return fract(sin(dot(p, vec2(12.9, 78.2))) * 43758.5); }
        float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
        void main(){ vec2 p = vec2(vUv.x * 60.0 - uTime * 2.2, vUv.y * 5.0); float k = n(p) * 0.6 + n(p * 2.3 + uTime) * 0.4;
          gl_FragColor = vec4(mix(vec3(0.32, 0.36, 0.52), vec3(0.72, 0.76, 0.92), k), pow(1.0 - vUv.y, 1.4) * (0.25 + 0.6 * k)); }`,
    }));
    stormWall.position.set(hexX(state.goal.at), 2.3, hexZ(state.goal.at));
    stormWall.renderOrder = 6;
    scene.add(stormWall);
  }
  /** Bayrak direkleri ve bayrağı taşıyanlar. */
  const posts = [];
  function markFlags() {
    for (const post of posts.splice(0)) {
      waving.splice(waving.indexOf(post.userData.wave), 1);
      post.removeFromParent();
    }
    if (state?.goal?.type !== "flag") return;
    state.goal.posts.forEach((h, side) => {
      if (state.sides[side].out) return;
      const carrier = state.goal.flags[side] === null ? null : units.get(state.goal.flags[side]);
      const flag = carrier ? addFlag(-0.18, 0.5, -0.12, side, 0.85) : addFlag(hexX(h), standY(h), hexZ(h), side, 1.7);
      if (carrier) carrier.root.add(flag);
      posts.push(flag);
    });
  }

  // ---------------------------------------------------------------- yeni çağın olayları (nizam.js)

  /** Kalkan kalkar: önünde kısa bir ışık duvarı. Oyunu bekletmez. */
  function playBrace(event) {
    const view = units.get(event.id);
    if (!view || !view.root.visible) return;
    view.braced = true;
    settle(view);
    if (View.instant) return;
    window.Sound?.play("brace", { gain: 0.7 });
    const foot = view.root.position.clone();
    const facing = new THREE.Vector3(Math.sin(view.facing), 0, Math.cos(view.facing));
    FX.ring(foot.clone().setY(foot.y + 0.08), 0xd8e6ff, 0.75, 0.4);
    FX.streak({ at: foot.clone().setY(foot.y + 0.6).addScaledVector(facing, 0.35), count: 8, push: facing.clone().multiplyScalar(0.6), spread: 1.4, life: 0.3, tone: 0xe8f0ff, gain: 2 });
    floatText(view, "savunmada", "heal");
  }
  async function playHonor(event, honor) {
    const view = units.get(event.id);
    if (!view || !view.root.visible) return;
    const foot = view.root.position.clone();
    if (!View.instant) {
      window.Sound?.play("honor");
      FX.ascend(foot, 0xffd27a, view.soul.bit, view.soul.bitTone);
      FX.sigil(foot, 0xffd27a, "sun", 0.9);
      view.flash = 1;
      view.flashColor = [1, 0.85, 0.5];
      rejoice(view);
    }
    floatText(view, `${event.title}: ${honor.name}`, "level");
    await wait(260);
  }
  function playBlood(event) {
    const view = units.get(event.id);
    if (!view || !view.root.visible) return;
    floatText(view, `+${event.amount}`, "heal", 200);
    if (!View.instant) FX.emit({ at: chestOf(view), count: 18, spread: 0.7, life: 0.8, size: [0.1, 0.01], tone: 0xff3a30, gain: 1.8, lift: 1.4 });
  }
  /** Okçu kuleleri yaylım atar. */
  async function playVolley(event) {
    const seenShots = event.shots.filter((shot) => units.get(shot.id)?.root.visible);
    if (!seenShots.length) return;
    if (!seenShots.some((shot) => isOnScreen(shot.from))) focus(seenShots[0].from);
    await Promise.all(seenShots.map(async (shot, i) => {
      await wait(i * 90);
      const view = units.get(shot.id);
      const start = builds.get(shot.from)?.group.position.clone().add(new THREE.Vector3(0, 1.3, 0)) || footOf(shot.from);
      const end = chestOf(view);
      if (heard()) window.Sound?.play("release-bow", { gain: 0.7 });
      const arrows = [0, 1, 2].map(() => makeProjectile("arrow"));
      const last = start.clone();
      await tween(340, (k) => arrows.forEach((arrow, n) => {
        const own = clamp(k * 1.25 - n * 0.1, 0, 1);
        arrow.position.lerpVectors(start, end, own);
        arrow.position.y += Math.sin(Math.PI * own) * 0.7 + (n - 1) * 0.07;
        arrow.lookAt(last.copy(arrow.position).lerp(end, 0.2).setY(arrow.position.y + (own < 0.5 ? 0.12 : -0.2)));
        arrow.visible = own > 0 && own < 1;
      }));
      arrows.forEach((arrow) => scene.remove(arrow));
      if (heard()) window.Sound?.play("arrowhit", { gain: 0.8 });
      hurtView(view, shot.dealt);
    }));
  }
  /** Yapı topraktan yükselir. */
  async function playBuild(event) {
    sync(state, ...lastSight);
    const built = builds.get(event.hex);
    if (!built?.group.visible) return;
    if (!isOnScreen(event.hex)) focus(event.hex);
    if (heard()) window.Sound?.play("build");
    const at = built.group.position.clone();
    dust(at, 26, 1.1);
    await tween(560, (k) => {
      const rise = 1 - Math.pow(1 - k, 3);
      built.group.scale.set(1 + 0.12 * Math.sin(Math.PI * k), Math.max(0.05, rise * (1 + 0.1 * Math.sin(Math.PI * k))), 1 + 0.12 * Math.sin(Math.PI * k));
    });
    built.group.scale.setScalar(1);
    FX.ring(at.clone().setY(at.y + 0.08), 0xffd890, 0.9);
  }
  /** Yıldızlar gökten iner, düştükleri yerde billur kalır. */
  async function playStars(event) {
    const hexes = event.hexes.filter((h) => lastSight[0] === null || E.isKnown(state, lastSight[0], h));
    await Promise.all(hexes.map(async (h, i) => {
      await wait(i * 180);
      const foot = footOf(h);
      if (!View.instant && isOnScreen(h)) {
        const from = foot.clone().add(new THREE.Vector3(3.2, 7.5, -1.4));
        const core = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture, color: new THREE.Color(2.2, 3, 4.5), blending: THREE.AdditiveBlending, depthWrite: false }));
        scene.add(core);
        await tween(520, (k) => {
          core.position.lerpVectors(from, foot, k * k);
          core.scale.setScalar(0.5 + 0.5 * k);
          FX.emit({ at: core.position, count: 2, spread: 0.25, life: 0.5, size: [0.16, 0.01], tone: 0x9fc4ff, gain: 2 });
        });
        scene.remove(core);
        core.material.dispose();
        window.Sound?.play("star", { gain: 0.8 });
        FX.blast(foot.clone().setY(foot.y + 0.2), [0xffffff, 0x8ab8ff, 0x16204a], 0.5);
        FX.ring(foot.clone().setY(foot.y + 0.08), 0x9fc4ff, 1.1);
        View.shake = Math.max(View.shake, 0.3);
      }
    }));
    sync(state, ...lastSight);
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
  /** Bir yeri gösteren halkalar: odada "Burayı Göster". */
  function beacon(h, tone = 0xffd24a) {
    const at = new THREE.Vector3(hexX(h), standY(h) + 0.06, hexZ(h));
    for (let i = 0; i < 5; i++) {
      setTimeout(() => {
        FX.ring(at.clone(), tone, 1.5, 0.75);
        FX.beam(at.clone(), tone, 0.7, 0.22);
      }, i * 620);
    }
  }

  function floatText(target, text, kind, delay = 0) {
    if (View.stage) return;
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
    // Uzaktan bakarken kamera haritanın ortasına yaklaşır; dışarıdaki kırların sonu görünmez.
    const [spanX, spanZ] = [1.5 * (E.W - 1), S3 * (E.H - 1)];
    const inset = Math.max(0, cam.wantDist - 15) * 0.45;
    cam.wantX = clamp(cam.wantX, Math.min(inset, spanX / 2), Math.max(spanX - inset, spanX / 2));
    cam.wantZ = clamp(cam.wantZ, Math.min(inset * 0.8, spanZ / 2), Math.max(spanZ - inset * 0.5, spanZ / 2));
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
  const fogSun = new THREE.Color();
  function updateLight(dt) {
    lightBlend = Math.min(1, lightBlend + dt / 1.6);
    lightNow = mixLight(lightFrom, lightTo, lightBlend);
    window.Sky.tint(lightNow);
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
    // Ufuk pusunun rengi gökle ve güneşle değişir.
    shared.uFogTone.value.copy(lightNow.sky).multiplyScalar(0.34 * lightNow.fill).add(fogSun.copy(lightNow.sun).multiplyScalar(0.10 * lightNow.power)).multiplyScalar((0.6 + 0.4 * shade) * (E.theme === "magara" || E.theme === "lav" ? 0.35 : 1));
    if (E.theme === "lav") shared.uFogTone.value.r *= 1.7;
    water.material.uniforms.uSky.value.copy(lightNow.sky).multiplyScalar(0.55 * lightNow.fill + 0.25 * lightNow.power);
    const flicker = 0.9 + 0.1 * Math.sin(time * 7) * Math.sin(time * 3.1);
    villageGlows.forEach((sprite) => { sprite.material.opacity = lightNow.night * 0.34 * flicker; });
    water.material.uniforms.uTint.value.copy(lightNow.sun).lerp(new THREE.Color(1, 1, 1), 0.45).multiplyScalar(lightNow.water * shade);
    water.material.uniforms.uSun.value.copy(lightNow.dir);
  }

  // Saatlere göre renk düzeni: gölgelerin ve ışığın tonu, doygunluk. Sıra LIGHT ile aynıdır.
  const GRADES = [
    { lift: [0.03, 0.012, 0.045], gain: [1.05, 0.985, 0.95], vivid: 1.07, bloom: 0.42 }, { lift: [0.0, 0.01, 0.02], gain: [1.03, 1.01, 0.97], vivid: 1.04, bloom: 0.3 }, { lift: [0.012, 0.008, 0.018], gain: [1.045, 1.0, 0.95], vivid: 1.06, bloom: 0.32 },
    { lift: [0.05, 0.01, 0.05], gain: [1.08, 0.96, 0.92], vivid: 1.1, bloom: 0.46 }, { lift: [0.0, 0.016, 0.06], gain: [0.93, 0.99, 1.1], vivid: 1.02, bloom: 0.55 }, { lift: [0.006, 0.01, 0.06], gain: [0.92, 0.97, 1.12], vivid: 1.0, bloom: 0.58 }, { lift: [0.012, 0.012, 0.03], gain: [1.02, 0.99, 1.0], vivid: 1.05, bloom: 0.52 },
  ];
  function focusLens(dt) {
    const { look } = Lens;
    const k = Math.min(1, dt * 1.6);
    const goal = { ...GRADES[Math.max(0, prepared.indexOf(lightTo))], ...(window.Sky.grade || {}) };
    for (const name of ["lift", "gain"]) for (let i = 0; i < 3; i++) look[name][i] += (goal[name][i] - look[name][i]) * k;
    for (const name of ["vivid", "bloom"]) look[name] += (goal[name] - look[name]) * k;
    look.pulse[3] = Math.max(0, look.pulse[3] - dt * 1.9);
    // Yakın planda arka plan yumuşar; savaş haritasına bakarken her yer nettir.
    look.focus[0] = cam.dist;
    look.focus[1] = Math.max(1.1, cam.dist * 0.24);
    const wanted = View.close ? 1 : View.stage ? 0.55 : 0;
    look.focus[2] += (wanted - look.focus[2]) * Math.min(1, dt * 5);
    if (look.focus[2] < 0.01) look.focus[2] = wanted ? 0.011 : 0;
    FX.light(smokeLight.copy(lightNow.sky).multiplyScalar(0.55 * lightNow.fill).add(fogSun.copy(lightNow.sun).multiplyScalar(0.5 * lightNow.power)));
  }
  const smokeLight = new THREE.Color();

  // Kulak kameradadır: bakılan yerin arazisi, saat, hava ve çevredeki kalabalık çevre seslerini belirler.
  let nextListen = 0;
  function listen() {
    const now = performance.now();
    if (now < nextListen || !window.Sound?.ambient) return;
    nextListen = now + 500;
    if (View.paused || !state || View.stage) {
      window.Sound.ambient({ on: false });
      return;
    }
    const counts = {};
    let total = 0;
    for (const h of E.HEXES) {
      const away = Math.hypot(hexX(h) - cam.x, hexZ(h) - cam.z);
      if (away > 7.5) continue;
      const weight = 1 - away / 9;
      const terrain = E.TERRAIN[E.MAP[h]].as;
      counts[terrain] = (counts[terrain] || 0) + weight;
      total += weight;
    }
    const share = (...names) => names.reduce((sum, name) => sum + (counts[name] || 0), 0) / Math.max(1, total);
    const around = state.units.filter((u) => Math.hypot(hexX(u.hex) - cam.x, hexZ(u.hex) - cam.z) < 7);
    const sides = new Set(around.map((u) => E.teamOf(state, u.side)));
    const tod = E.todAt(state.turn);
    window.Sound.ambient({
      on: true, forest: share("forest", "fungus"), water: share("shallow", "deep"), swamp: share("swamp"), lava: share("lava"), sand: share("sand"), open: share("flat", "hills", "mountain"),
      cave: Boolean(E.THEMES[E.theme]?.dark), night: tod.bonus < 0, weather: state.weather, crowd: sides.size > 1 ? Math.min(1, around.length / 14) : 0, close: clamp(1 - (cam.dist - 8) / 16, 0, 1),
    });
  }

  function frame() {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, clock.getDelta());
    listen();
    if (View.paused) return;
    time += dt;
    const pace = performance.now() < freezeUntil ? 0.04 : 1;
    for (const entry of [...tweens]) {
      entry.age += dt * 1000 * TEMPO * View.speed * View.haste * View.rush * pace;
      const k = Math.min(1, entry.age / entry.ms);
      entry.step(k);
      if (k >= entry.early) entry.resolve();
      if (k >= 1) tweens.delete(entry);
    }
    View.onFrame?.(dt);
    placeCamera(dt);
    updateLight(dt);
    if (closeCast) clearStage();
    skyDome.visible = cam.pitch < 0.7;
    skyDome.position.copy(camera.position);
    for (const view of dying) animateUnit(view, dt * View.speed);
    for (const view of units.values()) {
      animateUnit(view, dt * View.speed);
      if (View.stage) view.ring.visible = false;
      placeTag(view);
    }
    for (const { cloth, phase } of waving) cloth.rotation.y = 0.16 * Math.sin(time * 1.3 + phase) - 0.08;
    F.shared.uTime.value = time;
    burnFires(dt);
    Scars.update(dt, time, (h) => isOnScreen(h));
    refreshSceneryLod();
    FX.update(dt * View.haste, time, renderer.domElement.height * 0.95);
    if (prints) prints.material.uniforms.uTime.value = time;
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
    water.material.uniforms.uEye.value.copy(camera.position);
    overlay.material.uniforms.uTime.value = time;
    window.Sky.update(dt, time, cam);
    if (weather) {
      weather.material.uniforms.uTime.value = time;
      weather.material.uniforms.uCentre.value.set(cam.x, 0, cam.z);
    }
    for (const group of chests.values()) {
      group.children[1].material.opacity = 0.35 + 0.2 * Math.sin(time * 2.5);
      if (group.userData.spin) {
        group.userData.spin.rotation.y = time * 1.6;
        group.userData.spin.position.y = 0.42 + 0.05 * Math.sin(time * 2);
      }
    }
    // Gölgeler yalnızca bir şey değişirken her karede, boştayken arada bir çizilir.
    const anchor = `${sun.target.position.x}|${sun.target.position.z}|${sun.shadow.camera.right}`;
    if (detail.shadow && (tweens.size || lightBlend < 1 || anchor !== shadowAnchor || View.frames % 8 === 0)) {
      renderer.shadowMap.needsUpdate = true;
      shadowAnchor = anchor;
    }
    focusLens(dt);
    Lens.render(renderer, scene, camera, View.stage ? null : hud);
    View.frames += 1;
    if (warming && ++warming.frames > 3) {
      scene.remove(warming);
      warming = null;
    }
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
    if (slowTime > 0.9 && quality > detail.floor) setQuality(quality - 0.1);
    else if (slowTime > 6 && graphics === "auto" && detail !== LEVELS.dusuk) applyDetail(detail === LEVELS.yuksek ? LEVELS.orta : LEVELS.dusuk);
    else if (fastTime > 9 && quality < 1) setQuality(quality + 0.1);
  }
  function setQuality(value) {
    quality = clamp(value, detail.floor, 1);
    slowTime = 0;
    fastTime = 0;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, detail.ratio) * quality);
  }

  function resize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, detail.ratio) * quality);
    renderer.setSize(width, height);
    camera.aspect = width / height;
    // Künye ve petek altta durur: sahnenin merkezi biraz yukarı kayar, dik telefonda daha çok.
    const upright = window.matchMedia("(max-width: 640px) and (orientation: portrait)").matches;
    // Ana menünün sayfası solda durur: arkadaki savaş onun sağında kalan yere ortalanır.
    if (View.stage) camera.setViewOffset(width, height, upright ? 0 : -Math.min(document.getElementById("menu-sayfa").offsetWidth, width * 0.6) / 2, 0, width, height);
    else if (upright) camera.setViewOffset(width, height, 0, height * 0.2, width, height);
    else camera.setViewOffset(width, height, 0, Math.min(44, height * 0.045), width, height);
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
      const ground = (E.inside(c, r) ? deckOf(E.id(c, r)) : null) ?? Math.max(heightAt(x, z), WATER);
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

  // Yan panel ve pencereler için, aynı 3D modelden portre çeker.
  const portraits = new Map();
  function portrait(typeId, side, bust = false) {
    const team = typeof side === "string" ? side : state.sides[side].color;
    const key = `${typeId}|${team}|${bust}`;
    if (portraits.has(key)) return portraits.get(key);
    const size = bust ? 420 : 200;
    const type = E.TYPES[typeId];
    const stage = new THREE.Scene();
    const material = F.heroMaterial(color(team));
    const { mesh: model, parts } = F.build(type.model, material, 0);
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
    const wide = { bat: 1.5, gryphon: 1.6, caravan: 1.7, catapult: 1.7, transport: 1.55, warship: 1.55, snowwolf: 1.5, kitsune: 1.45, jorogumo: 1.75, crab: 2.2, scorpion: 1.7, spider: 2.1, mammoth: 1.5, bonedragon: 1.3, seaserpent: 1.2, elderdragon: 1.35, basilisk: 1.5 }[type.family] || (parts.wingL ? 1.3 : 1);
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
    const mapping = renderer.toneMapping;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.setClearColor(0x000000, 0);
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(stage, eye);
    const pixels = new Uint8Array(size * size * 4);
    renderer.readRenderTargetPixels(target, 0, 0, size, size, pixels);
    renderer.setRenderTarget(null);
    renderer.toneMapping = mapping;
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
    await Promise.all([F.unpack(), World.init()]);
    F.setEnvironment(F.makeEnvironment(renderer));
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
    window.Sky.init(scene);
    FX.update(0, 0, 600);
    FX.warm();
    warmUp();
    window.addEventListener("resize", resize);
    canvas.addEventListener("webglcontextlost", () => View.onLost?.());
    // three.js kendi iç durumunu bu olayda yeniler; dünyayı ondan sonra kurarız.
    canvas.addEventListener("webglcontextrestored", () => setTimeout(revive, 0));
    setGraphics(graphics);
    resize();
  }

  /**
   * Savaşta ilk kez görünecek her malzeme yükleme ekranındayken bir kare çizilir: gölgelendirici derlemesi oyunu duraksatmaz.
   * Birim malzemelerinin birer eşi hep elde kalır ki harita değişince program silinip yeniden derlenmesin.
   */
  let warming = null;
  function warmUp() {
    warming = new THREE.Group();
    const first = Object.keys(E.TYPES).find((type) => F.index[E.TYPES[type].model]);
    for (const veiled of [false, true]) {
      const material = F.heroMaterial(color("#888888"));
      material.transparent = veiled;
      const { mesh } = F.build(E.TYPES[first].model, material, 1);
      warming.add(mesh);
    }
    for (const kind of ["arrow", "firearrow", "spear", "knife", "axe", "shuriken", "gun", "boulder", "net", "web", ...Object.keys(ORBS)]) warming.add(makeProjectile(kind));
    warming.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), new THREE.MeshBasicMaterial({ color: 0xffffff })));
    warming.add(new THREE.Mesh(new THREE.RingGeometry(0.5, 1, 8), new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })));
    warming.add(window.Sky.sample());
    warming.traverse((object) => { object.frustumCulled = false; });
    warming.scale.setScalar(0.0005);
    warming.frames = 0;
    scene.add(warming);
  }

  /** Ekran kartı bağlamı düşüp geri geldiğinde çizilen her şeyi baştan kurar; savaşın durumu değişmez. */
  function revive() {
    cheapShadows();
    sun.shadow.map?.dispose();
    sun.shadow.map = null;
    F.setEnvironment(F.makeEnvironment(renderer));
    builtKey = "";
    if (world && !View.paused) buildWorld(state);
    View.onRevive?.();
  }

  /** Haritayı ve kaleleri kurar; taraf renkleri için durum gerekir. */
  function clearWorld() {
    if (!world) return;
    for (const view of [...units.values(), ...dying]) disposeView(view);
    for (const view of statues.values()) {
      scene.remove(view.root);
      hud.remove(view.badge);
      view.material.dispose();
    }
    statues.clear();
    world.traverse((object) => {
      if (object.isInstancedMesh) object.dispose();
      const shares = object.userData.shared || Object.values(World.materials).includes(object.material) || [...banners.values()].includes(object.material) || object.geometry === CLOTH;
      object.material?.userData?.dispose?.();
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
    builds.clear();
    villageGlows.length = 0;
    glows.length = 0;
    waving.length = 0;
    fires.clear();
    goalMark = null;
  }

  let builtKey = "";
  /** Haritayı ve kaleleri kurar. Aynı harita ve ordularla yeniden çağrılırsa eskisini kullanır. */
  function buildWorld(newState) {
    state = newState;
    E.loadMap(state.map);
    const key = E.baseKey + state.sides.map((side) => side.faction + side.color + (side.keep ?? "")).join();
    if (key !== builtKey) {
      clearWorld();
      builtKey = key;
      world = new THREE.Group();
      scene.add(world);
      ({ water, lava } = World.build(state, world, { flag: addFlag, glow: addGlow, villageGlow: addVillageGlow }));
      Scars.attach(world);
      E.adopt(state);
      Scars.sync(state);
      buildOverlay();
      buildPrints();
    } else {
      fires.clear();
      for (const view of [...units.values(), ...dying]) disposeView(view);
    }
    E.adopt(state);
    sync(state);
    markGoal();
    setWeather(state.weather);
    setTod(E.TOD.indexOf(E.todAt(state.turn)), true);
    window.Sky.set(window.Nizam.omenAt(state), true);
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
    /** Ana menünün arkasındaki sahne: rozet, yazı ve ses yok. */
    stage: false,
    /** Dünya kurulmadan önce portre çekebilmek için. */
    adopt(newState) { state = newState; },
    resync() { sync(state, ...lastSight); },
    speed: 1, haste: 1, rush: 1, shake: 0, close: false, closeUp: "key", showGrid: true,
    /** Sekme gizliyken kare çizilmez; canlandırma beklenirse savaş durur, o yüzden anında geçilir. */
    get instant() { return instantly || View.skip || document.hidden; },
    /** Kalabalık savaşta uzaktaki tek bir hamleyi canlandırmadan geçmek için. */
    skip: false,
    set instant(value) { instantly = value; }, frames: 0, cam, REGION, onFrame: null, onLost: null, onRevive: null,
    init, buildWorld, sync, setTod, setOverlay, setHover, setPath, setPlan, focus, isOnScreen, screenOf, pick, portrait,
    playMove, playAttack, playRecruit, playLevelUp, playWreck, playBombard, playCast, playRoar, playHurt, playFall, playPower, playRaise, playDeath, playBrace, playHonor, playBlood, playVolley, playBuild, playStars, setWeather, setOmen: (id) => window.Sky.set(id), celebrate, coolFires, ignite, markGoal, heal: (id) => units.get(id) && FX.heal(chestOf(units.get(id)).setY(units.get(id).root.position.y + 0.3)), floatText, beacon, wait, hexX, hexZ,
    groundCanvas: World.groundCanvas,
    info: () => ({ ...renderer.info.render, quality, level: Object.keys(LEVELS).find((name) => LEVELS[name] === detail) }),
    get graphics() { return graphics; }, set graphics(name) { setGraphics(name); },
    internals: () => ({ renderer, scene, camera, sun, water, overlay }),
  };
  window.View = View;
})();
