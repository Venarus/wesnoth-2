// Karakter ve doga modelleri: ikili paketten geometri, yumusak iskelet, gercekci yuzey.
(function () {
  "use strict";

  const index = window.MODEL_INDEX;
  let packed = null;
  let environment = null;
  const cache = new Map();
  const shared = {
    uNight: { value: 0 }, uTime: { value: 0 },
    // Savaş sisi, ufuk pusu ve bulut gölgesi (world.js doldurur).
    uVeil: { value: null }, uVeilBox: { value: new THREE.Vector4(0, 0, 1, 1) }, uFogTone: { value: new THREE.Color(0.1, 0.12, 0.15) }, uCloud: { value: 0 },
  };
  const VEIL = `
    uniform sampler2D uVeil; uniform vec4 uVeilBox; uniform vec3 uFogTone; uniform float uCloud; uniform float uTime;
    float hs2(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    float vn2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
      return mix(mix(hs2(i), hs2(i+vec2(1,0)), f.x), mix(hs2(i+vec2(0,1)), hs2(i+vec2(1,1)), f.x), f.y); }
    vec3 veiled(vec3 c, vec2 xz){
      vec2 v = texture2D(uVeil, (xz - uVeilBox.xy) * uVeilBox.zw).rg;
      float cloud = smoothstep(0.50, 0.76, vn2(xz * 0.075 + vec2(uTime * 0.021, uTime * 0.012)) * 0.65 + vn2(xz * 0.19 - uTime * 0.014) * 0.35);
      return mix(uFogTone, c * v.r * (1.0 - uCloud * cloud), v.g);
    }`;

  /** Sıkışık model paketini açar. */
  async function unpack() {
    if (packed) return;
    const chunks = window.MODEL_DATA.map((text) => {
      const binary = atob(text);
      const part = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) part[i] = binary.charCodeAt(i);
      return part;
    });
    window.MODEL_DATA = null;
    const stream = new Blob(chunks).stream().pipeThrough(new DecompressionStream("gzip"));
    packed = new Uint8Array(await new Response(stream).arrayBuffer());
  }

  function geometry(key, lod = 0) {
    const id = `${key}|${lod}`;
    if (cache.has(id)) return cache.get(id);
    const entry = index[key];
    const bytes = entry.raw || packed;
    const [offset, verts, tris, span] = entry.lods[Math.min(lod, entry.lods.length - 1)];
    let at = offset;
    // Paket, nitelik nitelik ve bir önceki köşeyle farkı olarak yazılmıştır (kaynak/karakter_motoru.py, encode).
    const scale = span * entry.scale / 8191;
    const position = new Float32Array(verts * 3);
    for (let axis = 0; axis < 3; axis++) {
      let value = 0;
      for (let i = 0; i < verts; i++) {
        const code = bytes[at + i] | (bytes[at + verts + i] << 8);
        value += (code >>> 1) ^ -(code & 1);
        position[i * 3 + axis] = value * scale;
      }
      at += verts * 2;
    }
    const plane = (target, slot, factor, signed) => {
      let value = 0;
      for (let i = 0; i < verts; i++) {
        value = (value + bytes[at + i]) & 255;
        target[i * 4 + slot] = (signed && value > 127 ? value - 256 : value) * factor;
      }
      at += verts;
    };
    const normal = new Int8Array(verts * 4);
    const tone = new Uint8Array(verts * 4);
    const fx = new Uint8Array(verts * 4);
    for (let i = 0; i < 3; i++) plane(normal, i, 2, true);
    for (let i = 0; i < 3; i++) plane(tone, i, 2, false);
    plane(tone, 3, 1, false);
    for (let i = 0; i < 4; i++) plane(fx, i, 4, false);
    const bones = new Uint8Array(verts * 4);
    const weights = new Uint8Array(verts * 4);
    for (const [target, factor] of [[bones, 1], [weights, 4]]) {
      for (let slot = 0; slot < 4; slot++) {
        for (let i = 0; i < verts; i++) target[i * 4 + slot] = bytes[at + i] * factor;
        at += verts;
      }
    }
    for (let i = 0; i < verts; i++) weights[i * 4] = 255 - weights[i * 4 + 1] - weights[i * 4 + 2] - weights[i * 4 + 3];
    const corners = tris * 3;
    const order = verts > 65535 ? new Uint32Array(corners) : new Uint16Array(corners);
    for (let i = 0, peak = 0; i < corners; i++) {
      const back = bytes[at + i] | (bytes[at + corners + i] << 8);
      order[i] = peak - back;
      if (back === 0) peak += 1;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(position, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(normal, 4, true));
    g.setAttribute("tone", new THREE.BufferAttribute(tone, 4, true));
    g.setAttribute("fx", new THREE.BufferAttribute(fx, 4, true));
    if (entry.joints.length) {
      g.setAttribute("skinIndex", new THREE.BufferAttribute(bones, 4));
      g.setAttribute("skinWeight", new THREE.BufferAttribute(weights, 4, true));
    }
    g.setIndex(new THREE.BufferAttribute(order, 1));
    g.computeBoundingSphere = () => {};
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.8, 0), key === "elderdragon" ? 4 : 2.2);
    cache.set(id, g);
    return g;
  }

  const NOISE = `
    float hs(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    float ns(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
      return mix(mix(mix(hs(i), hs(i+vec3(1,0,0)), f.x), mix(hs(i+vec3(0,1,0)), hs(i+vec3(1,1,0)), f.x), f.y),
                 mix(mix(hs(i+vec3(0,0,1)), hs(i+vec3(1,0,1)), f.x), mix(hs(i+vec3(0,1,1)), hs(i+vec3(1,1,1)), f.x), f.y), f.z); }`;

  // vBind: baglama durusundaki konum (y yukari). Desenler karakterle birlikte hareket eder.
  const SURFACE = `
    // Kumas kirisiklari: capraz akan, keskin sirtli genis dalgalar.
    float folds(vec3 p){
      float bend = ns(p * vec3(7.0, 3.0, 7.0)) * 2.2;
      float a = abs(ns(vec3(p.x * 24.0 + p.y * 9.0 + bend, p.y * 5.0, p.z * 24.0)) * 2.0 - 1.0);
      float b = abs(ns(vec3(p.x * 13.0 - p.y * 12.0, p.y * 8.0 + bend, p.z * 13.0 + 4.0)) * 2.0 - 1.0);
      return 1.0 - 0.62 * a - 0.38 * b;
    }
    // Saray kumasi: birbirini izleyen sivri yaprak madalyonlari.
    float damask(vec2 q){
      vec2 c = q * vec2(19.0, 15.0); c.x += 0.5 * mod(floor(c.y), 2.0); c = fract(c) - 0.5;
      float petal = abs(c.x) * 1.5 + c.y * c.y * 1.6;
      float ringed = smoothstep(0.05, 0.02, abs(petal - 0.30)) + smoothstep(0.17, 0.13, petal + 0.10 * sin(c.y * 24.0));
      return clamp(ringed, 0.0, 1.0);
    }
    float surfaceHeight(vec3 p, int id){
      vec2 q = vec2(p.x + p.z, p.y);
      if (id == 1) { vec2 w = q * 430.0; return 0.5 + 0.05 * (sin(w.x) * sin(w.y)) + 0.30 * (ns(p * 45.0) - 0.5) + 0.7 * (folds(p) - 0.5); }
      if (id == 2) { vec3 c = p * 120.0; return 0.35 + 0.35 * ns(c) + 0.2 * ns(p * 300.0) + 0.3 * (ns(p * vec3(14.0, 22.0, 14.0)) - 0.5); }
      if (id == 3) { vec2 r = q * vec2(62.0, 78.0); r.x += 0.5 * mod(floor(r.y), 2.0); r = fract(r) - 0.5; return smoothstep(0.20, 0.02, abs(length(r) - 0.33)); }
      if (id == 4 || id == 15) return 0.5 + 0.3 * (ns(p * vec3(420.0, 30.0, 420.0)) - 0.5) + 0.55 * (ns(p * 26.0) - 0.5) - 0.5 * smoothstep(0.80, 0.86, ns(p * vec3(60.0, 9.0, 60.0)));
      if (id == 5) return ns(p * 190.0);
      if (id == 6) return ns(p * vec3(330.0, 36.0, 330.0)) * 0.75 + ns(p * vec3(120.0, 16.0, 120.0)) * 0.25;
      if (id == 7) { vec2 r = q * vec2(34.0, 44.0); r.x += 0.5 * mod(floor(r.y), 2.0); vec2 f = fract(r) - vec2(0.5, 0.1); return 1.0 - clamp(length(f * vec2(1.0, 0.72)) * 1.55, 0.0, 1.0); }
      if (id == 8) return ns(p * vec3(75.0, 11.0, 75.0)) * 0.7 + ns(p * vec3(190.0, 26.0, 190.0)) * 0.3;
      if (id == 9) return ns(p * 38.0) * 0.6 + ns(p * 110.0) * 0.4;
      if (id == 10) return ns(p * 52.0) * 0.6 + ns(p * 130.0) * 0.4;
      // 11: dikey dikisli kapitone; 12: percinli deri; 13: islemeli kumas; 14: ust uste binen pul zirh.
      if (id == 11) { float s = abs(fract(q.x * 21.0) - 0.5) * 2.0; float b = abs(fract(q.y * 7.0 + 0.25) - 0.5) * 2.0; return 0.15 + 0.75 * sqrt(max(0.0, 1.0 - s * s)) * (0.75 + 0.25 * smoothstep(0.02, 0.12, 1.0 - b)) + 0.12 * (ns(p * 90.0) - 0.5); }
      if (id == 12) { vec2 r = q * vec2(26.0, 26.0); r.x += 0.5 * mod(floor(r.y), 2.0); r = fract(r) - 0.5; return 0.38 + 0.22 * ns(p * 120.0) + 0.7 * smoothstep(0.17, 0.10, length(r)); }
      if (id == 13) return 0.5 + 0.3 * (ns(p * 60.0) - 0.5) + 0.65 * (folds(p) - 0.5) + 0.03 * damask(q);
      if (id == 14) { vec2 r = q * vec2(38.0, 48.0); r.x += 0.5 * mod(floor(r.y), 2.0); vec2 f = fract(r) - vec2(0.5, 0.0); float d = length(f * vec2(1.05, 0.78)); return clamp(1.15 - d * 1.5, 0.0, 1.0) * smoothstep(0.02, 0.16, fract(r.y) + 0.25 * abs(f.x)); }
      return 0.5;
    }`;

  function wire(material, hero, sway = false) {
    const own = { uTeam: { value: new THREE.Color(1, 1, 1) }, uDissolve: { value: 0 }, uCold: { value: 0 }, uStone: { value: 0 } };
    material.userData.own = own;
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, own, shared);
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nattribute vec4 tone; attribute vec4 fx; varying vec4 vFx; varying vec3 vTone; flat varying int vKind; varying vec3 vBind;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvTone = tone.rgb; vFx = fx; vKind = int(tone.a * 255.0 + 0.5); vBind = position;");
      if (!hero) {
        shader.vertexShader = shader.vertexShader
          .replace("#include <common>", "#include <common>\nvarying vec2 vFlat; uniform float uTime;")
          .replace("#include <project_vertex>", `
            #ifdef USE_INSTANCING
              mat4 place = modelMatrix * instanceMatrix;
            #else
              mat4 place = modelMatrix;
            #endif
            ${sway ? `{ float lift = pow(max(position.y, 0.0), 1.35); vec2 root = place[3].xz;
              transformed.x += lift * (0.012 * sin(uTime * 1.25 + root.x * 0.55 + root.y * 0.35) + 0.006 * sin(uTime * 3.1 + root.x * 2.0 + position.z * 5.0));
              transformed.z += lift * 0.008 * sin(uTime * 1.6 + root.y * 0.8 + position.x * 4.0); }` : ""}
            vFlat = (place * vec4(transformed, 1.0)).xz;
            #include <project_vertex>`);
      }
      let f = shader.fragmentShader
        .replace("#include <common>", `#include <common>
          uniform vec3 uTeam; uniform float uDissolve; uniform float uCold; uniform float uStone; uniform float uNight; ${hero ? "uniform float uTime;" : `varying vec2 vFlat; ${VEIL}`}
          varying vec4 vFx; varying vec3 vTone; flat varying int vKind; varying vec3 vBind; ${NOISE} ${SURFACE}`)
        .replace("#include <map_fragment>", `
          vec3 base = pow(vTone, vec3(2.2));
          base = mix(base, base * uTeam, vFx.a);
          ${hero ? `// Buyuk olcekli renk oynamalari: solma, kir ve etekteki camur.
          float stain = ns(vBind * 5.0 + 3.0) * 0.6 + ns(vBind * 14.0) * 0.4;
          float metalPart = step(0.4, vFx.r);
          base *= mix(0.80 + 0.40 * stain, 0.72 + 0.56 * stain, metalPart);
          float grime = smoothstep(0.42, 0.0, vBind.y) * smoothstep(0.35, 0.8, stain + 0.25) * step(vFx.b, 0.05);
          base = mix(base, vec3(0.085, 0.062, 0.042), grime * 0.42);
          if (vKind == 13) base *= 0.94 + 0.34 * damask(vec2(vBind.x + vBind.z, vBind.y)) * clamp(1.9 - length(fwidth(vBind)) * 90.0, 0.0, 1.0);
          if (vKind == 15) { vec2 e = vec2(vBind.x + vBind.z, vBind.y); float line = smoothstep(0.10, 0.04, abs(sin(e.x * 46.0 + 1.6 * sin(e.y * 58.0)) * cos(e.y * 40.0 + 1.2 * sin(e.x * 50.0)))); base *= 1.0 - 0.17 * line * clamp(1.8 - length(fwidth(vBind)) * 110.0, 0.0, 1.0); }` : ""}
          float relief = surfaceHeight(${hero ? "vBind" : "vBind * 0.6"}, vKind);
          float near = ${hero ? "clamp(1.7 - length(fwidth(vBind)) * 130.0, 0.0, 1.0)" : "1.0"};
          float grain = vKind == 3 ? 0.95 : vKind == 7 || vKind == 14 ? 0.85 : vKind == 6 || vKind == 8 || vKind == 10 ? 0.7 : vKind == 11 ? 0.75 : vKind == 12 ? 0.8 : vKind == 9 ? 0.5 : vKind == 1 || vKind == 13 ? 0.62 : vKind == 2 ? 0.5 : 0.24;
          base *= 1.0 + (relief - 0.55) * grain * mix(vKind == 1 || vKind == 13 || vKind == 11 ? 0.8 : 0.4, 1.0, near);
          if (uStone > 0.0) base = mix(base, vec3(dot(base, vec3(0.3, 0.5, 0.2)) * 0.55 + 0.10) * (0.72 + 0.5 * ns(vBind * 16.0)) * vec3(1.0, 0.97, 0.91), uStone);
          float ash = uDissolve > 0.0 ? ns(vBind * 11.0) * 0.7 + ns(vBind * 34.0) * 0.3 : 1.0;
          if (ash < uDissolve) discard;
          diffuseColor.rgb *= base;`)
        .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
          bool lamp = vFx.g < 0.02 && vFx.b > 0.05;
          totalEmissiveRadiance += base * (lamp ? 0.3 + uNight * 2.2 : vFx.b * (2.6 + 0.5 * sin(uTime * 3.0 + vBind.y * 9.0)));
          float edge = pow(1.0 - clamp(normal.z, 0.0, 1.0), 3.0);
          totalEmissiveRadiance += (diffuseColor.rgb + 0.03) * edge * mix(vec3(0.5, 0.55, 0.62), vec3(0.24, 0.34, 0.68), uNight) * ${hero ? "0.9" : "0.35"};
          totalEmissiveRadiance += vec3(0.1, 0.32, 0.75) * uCold * (0.25 + edge);
          if (uDissolve > 0.0) totalEmissiveRadiance += vec3(3.4, 1.1, 0.25) * smoothstep(uDissolve + 0.09, uDissolve, ash);`);
      // Çok dar parıltılar tek pikselde patlamasın: yansıyan ışık sınırlanır, ışıyan yerler serbesttir.
      f = f.replace("#include <output_fragment>", `${hero ? `// Ak kumaş ve ten güneşte patlamaz: madensiz yüzeyin parlak ucu yumuşak sıkışır.
        vec3 lit = max(outgoingLight - totalEmissiveRadiance, vec3(0.0)); float peak = max(lit.r, max(lit.g, lit.b));
        if (peak > 0.62) lit *= mix((0.62 + (1.0 - exp(-(peak - 0.62) / 0.4)) * 0.3) / peak, 1.0, clamp(vFx.r * 1.6, 0.0, 1.0));
        outgoingLight = lit + totalEmissiveRadiance;` : ""} outgoingLight = min(max(outgoingLight, vec3(0.0)), vec3(2.2) + totalEmissiveRadiance * 2.0); ${hero ? "" : "outgoingLight = veiled(outgoingLight, vFlat);"}\n#include <output_fragment>`);
      if (hero) {
        f = f.replace("#include <roughnessmap_fragment>", "float roughnessFactor = clamp(vFx.g + (0.5 - relief) * 0.3 + (vFx.r > 0.4 ? (0.5 - stain) * 0.42 : 0.0), 0.08, 1.0); roughnessFactor = mix(roughnessFactor, 0.95, uStone);")
          .replace("#include <metalnessmap_fragment>", "float metalnessFactor = (vKind == 12 ? mix(vFx.r, 0.85, smoothstep(0.75, 0.95, relief)) : vFx.r) * (1.0 - uStone);")
          .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
            if (near > 0.02) {
              vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition);
              float power = (vKind == 3 ? 0.0045 : vKind == 7 || vKind == 14 ? 0.0055 : vKind == 8 ? 0.006 : vKind == 4 || vKind == 15 ? 0.0009 : vKind == 5 ? 0.0006 : vKind == 11 ? 0.007 : vKind == 12 ? 0.003 : vKind == 1 || vKind == 13 ? 0.0085 : 0.0024) * near;
              vec3 r1 = cross(dy, normal), r2 = cross(normal, dx);
              float det = dot(dx, r1) * faceDirection;
              vec3 grad = sign(det) * (dFdx(relief) * r1 + dFdy(relief) * r2) * power;
              normal = normalize(abs(det) * normal - grad);
            }`);
      }
      shader.fragmentShader = f;
    };
    material.customProgramCacheKey = () => (hero ? "kahraman" : sway ? "yaprak" : "doga");
    return material;
  }

  const heroMaterial = (team) => {
    const material = wire(new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1, envMap: environment, envMapIntensity: 0.9 }), true);
    // Taraf rengi boyanmış kumaş gibi durur: biraz soluk, biraz koyu.
    if (team) {
      const grey = team.r * 0.3 + team.g * 0.5 + team.b * 0.2;
      // Çok açık sancak renkleri (çölün kumu, buzun mavisi) kumaşta koyulaşır ki kıvrımlar görünsün.
      const calm = grey > 0.38 ? (0.38 + (grey - 0.38) * 0.4) / grey : 1;
      material.userData.own.uTeam.value.setRGB(...[team.r, team.g, team.b].map((x) => (x * 0.86 + grey * 0.14) * 0.92 * calm));
    }
    return material;
  };
  const sceneryMaterial = (sway = false) => wire(new THREE.MeshLambertMaterial(), false, sway);

  /** Birimi kurar: tek SkinnedMesh. parts: ad -> kemik; her kemigin durusu bone.rest'te. */
  function build(key, material, lod = 0) {
    const { joints } = index[key];
    const scale = index[key].scale;
    const parts = {};
    const bones = joints.map(([name, , , quaternion]) => {
      const bone = new THREE.Bone();
      bone.rest = new THREE.Quaternion(...quaternion);
      bone.quaternion.copy(bone.rest);
      parts[name] = bone;
      return bone;
    });
    const inverses = joints.map(([, parent, at], i) => {
      const from = parent >= 0 ? joints[parent][2] : [0, 0, 0];
      bones[i].position.set((at[0] - from[0]) * scale, (at[1] - from[1]) * scale, (at[2] - from[2]) * scale);
      bones[i].home = bones[i].position.clone();
      if (parent >= 0) bones[parent].add(bones[i]);
      return new THREE.Matrix4().makeTranslation(-at[0] * scale, -at[1] * scale, -at[2] * scale);
    });
    const mesh = new THREE.SkinnedMesh(geometry(key, lod), material);
    mesh.add(bones[0]);
    mesh.bind(new THREE.Skeleton(bones, inverses), new THREE.Matrix4());
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return { mesh, parts };
  }

  const turn = new THREE.Quaternion();
  const angles = new THREE.Euler();
  /** Kemigi duruşuna göre, ebeveyninin eksenlerinde dondurur. */
  function pose(bone, x = 0, y = 0, z = 0) {
    if (!bone) return;
    turn.setFromEuler(angles.set(x, y, z));
    bone.quaternion.copy(bone.rest).premultiply(turn);
  }

  /** Madenlerin yansıttığı çevre: gökyüzü, ufuk, toprak, pencere gibi parlak yamalar. */
  function makeEnvironment(renderer) {
    const dome = new THREE.Scene();
    dome.add(new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `varying vec3 vP; ${NOISE}
        void main(){
          vec3 ground = mix(vec3(0.055, 0.045, 0.034), vec3(0.16, 0.13, 0.095), smoothstep(-1.0, -0.05, vP.y));
          vec3 sky = mix(vec3(0.62, 0.60, 0.55), vec3(0.24, 0.34, 0.52), smoothstep(0.0, 0.75, vP.y));
          float hills = 0.06 + 0.10 * ns(vec3(vP.xz * 3.0, 1.0)) + 0.05 * ns(vec3(vP.xz * 9.0, 4.0));
          vec3 c = vP.y < 0.0 ? ground : vP.y < hills ? vec3(0.05, 0.06, 0.045) : sky;
          c += vec3(0.32, 0.30, 0.27) * smoothstep(0.52, 0.78, ns(vP * vec3(3.5, 7.0, 3.5) + 9.0)) * smoothstep(0.1, 0.35, vP.y);
          c += vec3(5.2, 4.5, 3.4) * smoothstep(0.90, 0.985, dot(vP, normalize(vec3(0.4, 0.8, 0.45))));
          c += vec3(0.9, 1.05, 1.5) * smoothstep(0.88, 0.97, dot(vP, normalize(vec3(-0.8, 0.32, -0.4))));
          c += vec3(0.55, 0.45, 0.32) * smoothstep(0.90, 0.97, dot(vP, normalize(vec3(0.75, 0.15, -0.6))));
          gl_FragColor = vec4(c, 1.0);
        }`,
    })));
    const generator = new THREE.PMREMGenerator(renderer);
    const texture = generator.fromScene(dome, 0.02).texture;
    generator.dispose();
    return texture;
  }

  window.Figures = {
    makeEnvironment, VEIL,
    index, shared, unpack, geometry, heroMaterial, sceneryMaterial, build, pose,
    setEnvironment(texture) { environment = texture; },
    /** Geliştirme: bir modeli paketlemeden dener (kaynak/atolye.py çıktısı). */
    patch(key, entry, raw) {
      index[key] = { ...entry, raw: Uint8Array.from(atob(raw), (c) => c.charCodeAt(0)) };
      for (const id of [...cache.keys()]) if (id.startsWith(`${key}|`)) cache.delete(id);
    },
  };
})();
