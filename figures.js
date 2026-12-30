// Karakter ve doga modelleri: ikili paketten geometri, yumusak iskelet, gercekci yuzey.
(function () {
  "use strict";

  const index = window.MODEL_INDEX;
  let bytes = null;
  let environment = null;
  const cache = new Map();
  const shared = { uNight: { value: 0 }, uTime: { value: 0 } };

  function unpack() {
    const binary = atob(window.MODEL_DATA);
    bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    window.MODEL_DATA = null;
  }

  function geometry(key, lod = 0) {
    const id = `${key}|${lod}`;
    if (cache.has(id)) return cache.get(id);
    const entry = index[key];
    const [offset, verts, tris, span] = entry.lods[Math.min(lod, entry.lods.length - 1)];
    const buffer = bytes.buffer;
    let at = offset;
    const packed = new Int16Array(buffer, at, verts * 4);
    const scale = span * entry.scale / 32767;
    const position = new Float32Array(verts * 3);
    for (let i = 0; i < verts; i++) {
      position[i * 3] = packed[i * 4] * scale;
      position[i * 3 + 1] = packed[i * 4 + 1] * scale;
      position[i * 3 + 2] = packed[i * 4 + 2] * scale;
    }
    at += verts * 8;
    const take = (Type, count) => {
      const array = new Type(buffer, at, count);
      at += array.byteLength;
      return array;
    };
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(position, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(take(Int8Array, verts * 4), 4, true));
    g.setAttribute("tone", new THREE.BufferAttribute(take(Uint8Array, verts * 4), 4, true));
    g.setAttribute("fx", new THREE.BufferAttribute(take(Uint8Array, verts * 4), 4, true));
    const bones = take(Uint8Array, verts * 4);
    const weights = take(Uint8Array, verts * 4);
    if (entry.joints.length) {
      g.setAttribute("skinIndex", new THREE.BufferAttribute(bones, 4));
      g.setAttribute("skinWeight", new THREE.BufferAttribute(weights, 4, true));
    }
    g.setIndex(new THREE.BufferAttribute(take(Uint16Array, tris * 3), 1));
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
    float surfaceHeight(vec3 p, int id){
      vec2 q = vec2(p.x + p.z, p.y);
      if (id == 1) { vec2 w = q * 520.0; return 0.5 + 0.25 * (sin(w.x) * sin(w.y)) + 0.5 * (ns(p * 45.0) - 0.5); }
      if (id == 2) return ns(p * 95.0) * 0.7 + ns(p * 260.0) * 0.3;
      if (id == 3) { vec2 r = q * vec2(62.0, 78.0); r.x += 0.5 * mod(floor(r.y), 2.0); r = fract(r) - 0.5; return smoothstep(0.20, 0.02, abs(length(r) - 0.33)); }
      if (id == 4) return 0.5 + 0.35 * (ns(p * vec3(420.0, 30.0, 420.0)) - 0.5) + 0.5 * (ns(p * 22.0) - 0.5);
      if (id == 5) return ns(p * 190.0);
      if (id == 6) return ns(p * vec3(330.0, 36.0, 330.0)) * 0.75 + ns(p * vec3(120.0, 16.0, 120.0)) * 0.25;
      if (id == 7) { vec2 r = q * vec2(34.0, 44.0); r.x += 0.5 * mod(floor(r.y), 2.0); vec2 f = fract(r) - vec2(0.5, 0.1); return 1.0 - clamp(length(f * vec2(1.0, 0.72)) * 1.55, 0.0, 1.0); }
      if (id == 8) return ns(p * vec3(75.0, 11.0, 75.0)) * 0.7 + ns(p * vec3(190.0, 26.0, 190.0)) * 0.3;
      if (id == 9) return ns(p * 38.0) * 0.6 + ns(p * 110.0) * 0.4;
      if (id == 10) return ns(p * 52.0) * 0.6 + ns(p * 130.0) * 0.4;
      return 0.5;
    }`;

  function wire(material, hero) {
    const own = { uTeam: { value: new THREE.Color(1, 1, 1) }, uDissolve: { value: 0 }, uCold: { value: 0 } };
    material.userData.own = own;
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, own, shared);
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nattribute vec4 tone; attribute vec4 fx; varying vec4 vFx; varying vec3 vTone; flat varying int vKind; varying vec3 vBind;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvTone = tone.rgb; vFx = fx; vKind = int(tone.a * 255.0 + 0.5); vBind = position;");
      let f = shader.fragmentShader
        .replace("#include <common>", `#include <common>
          uniform vec3 uTeam; uniform float uDissolve; uniform float uCold; uniform float uNight; uniform float uTime;
          varying vec4 vFx; varying vec3 vTone; flat varying int vKind; varying vec3 vBind; ${NOISE} ${SURFACE}`)
        .replace("#include <map_fragment>", `
          vec3 base = pow(vTone, vec3(2.2));
          base = mix(base, base * uTeam, vFx.a);
          float relief = surfaceHeight(${hero ? "vBind" : "vBind * 0.6"}, vKind);
          float near = ${hero ? "clamp(1.6 - length(fwidth(vBind)) * 170.0, 0.0, 1.0)" : "1.0"};
          float grain = vKind == 3 ? 0.95 : vKind == 7 ? 0.75 : vKind == 6 || vKind == 8 || vKind == 10 ? 0.7 : vKind == 9 ? 0.5 : 0.22;
          base *= 1.0 + (relief - 0.55) * grain * mix(0.35, 1.0, near);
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
      if (hero) {
        f = f.replace("#include <roughnessmap_fragment>", "float roughnessFactor = clamp(vFx.g + (0.5 - relief) * 0.25, 0.06, 1.0);")
          .replace("#include <metalnessmap_fragment>", "float metalnessFactor = vFx.r;")
          .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
            if (near > 0.02) {
              vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition);
              float power = (vKind == 3 ? 0.0045 : vKind == 7 ? 0.0055 : vKind == 8 ? 0.006 : vKind == 4 ? 0.0007 : vKind == 5 ? 0.0006 : 0.0022) * near;
              vec3 r1 = cross(dy, normal), r2 = cross(normal, dx);
              float det = dot(dx, r1) * faceDirection;
              vec3 grad = sign(det) * (dFdx(relief) * r1 + dFdy(relief) * r2) * power;
              normal = normalize(abs(det) * normal - grad);
            }`);
      }
      shader.fragmentShader = f;
    };
    material.customProgramCacheKey = () => (hero ? "kahraman" : "doga");
    return material;
  }

  const heroMaterial = (team) => {
    const material = wire(new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1, envMap: environment, envMapIntensity: 0.9 }), true);
    if (team) material.userData.own.uTeam.value.copy(team);
    return material;
  };
  const sceneryMaterial = () => wire(new THREE.MeshLambertMaterial(), false);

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

  window.Figures = {
    index, shared, unpack, geometry, heroMaterial, sceneryMaterial, build, pose,
    setEnvironment(texture) { environment = texture; },
  };
})();
