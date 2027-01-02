// Gök olaylarının görünüşü: ışığın rengi, havada süzülenler ve kayan yıldızlar. Kuralı nizam.js'tedir.
(function () {
  "use strict";

  // sun, sky: ışığın çekildiği renk ve payı; power, fill, night: çarpanlar; grade: merceğin renk düzeni.
  const LOOKS = {
    kanli: {
      sun: [0xff5a40, 0.72], sky: [0x8a3040, 0.5], power: 1.15, fill: 1.1, night: 1,
      grade: { lift: [0.05, 0.0, 0.016], gain: [1.16, 0.88, 0.86], vivid: 1.06, bloom: 0.62 },
      drift: { count: 260, speed: [0.25, 0.42, 0.1], tone: 0xff4a36, size: 34, gain: 1.7, sway: 0.5 },
    },
    yildiz: {
      sun: [0xbcd4ff, 0.5], sky: [0x6f95ff, 0.4], power: 1.15, fill: 1.2, night: 1,
      grade: { lift: [0.008, 0.016, 0.075], gain: [0.94, 1.0, 1.16], vivid: 1.12, bloom: 0.74 },
      drift: { count: 200, speed: [0.1, -0.28, 0.05], tone: 0xbcd8ff, size: 30, gain: 2.1, sway: 0.25, twinkle: true },
      streaks: 54,
    },
    tutulma: {
      sun: [0xff8a4a, 0.7], sky: [0x4a3a66, 0.72], power: 0.36, fill: 0.72, night: 0.62,
      grade: { lift: [0.022, 0.008, 0.05], gain: [1.02, 0.93, 1.0], vivid: 0.92, bloom: 0.6 },
      drift: { count: 220, speed: [0.35, 0.16, 0.2], tone: 0xffa25a, size: 26, gain: 1.2, sway: 0.8 },
    },
    safak: {
      sun: [0xffc060, 0.7], sky: [0xffdfae, 0.4], power: 1.32, fill: 1.12, night: 0.4,
      grade: { lift: [0.028, 0.014, 0.0], gain: [1.12, 1.03, 0.88], vivid: 1.12, bloom: 0.6 },
      drift: { count: 300, speed: [0.18, 0.3, 0.06], tone: 0xffd27a, size: 34, gain: 2.0, sway: 0.5, twinkle: true },
    },
    hasat: {
      sun: [0xffdc9a, 0.35], sky: [0xfff0cc, 0.2], power: 1.08, fill: 1.06, night: 1,
      grade: { lift: [0.016, 0.01, 0.0], gain: [1.08, 1.02, 0.9], vivid: 1.13, bloom: 0.34 },
      drift: { count: 170, speed: [0.9, -0.42, 0.35], tone: 0xe0a53a, size: 46, gain: 0.95, sway: 1.1, leaf: true },
    },
  };

  let scene = null;
  let now = null;
  let strength = 0;
  let layers = [];
  const tint = new THREE.Color();

  const BOX = "vec3(28.0, 9.0, 22.0)";
  function makeDrift(look) {
    const { count, speed, tone, size, gain, sway, twinkle, leaf } = look;
    const seeds = new Float32Array(count * 3).map(() => Math.random());
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(seeds, 3));
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: leaf ? THREE.NormalBlending : THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uCentre: { value: new THREE.Vector3() }, uSpeed: { value: new THREE.Vector3(...speed) }, uTone: { value: new THREE.Color(tone).multiplyScalar(gain) }, uSize: { value: size }, uForce: { value: 0 } },
      vertexShader: `uniform float uTime; uniform vec3 uCentre; uniform vec3 uSpeed; uniform float uSize; varying float vGlow; varying float vTurn;
        void main(){ vec3 box = ${BOX}; float own = fract(position.x * 7.31 + position.z * 3.7);
          vec3 p = position * box + uSpeed * uTime * (0.6 + 0.8 * own);
          p.x += ${sway.toFixed(2)} * sin(uTime * (0.5 + own) + position.z * 40.0); p.z += ${(sway * 0.7).toFixed(2)} * cos(uTime * (0.4 + own * 0.7) + position.x * 37.0);
          float high = mod(position.y * 9.0 + uSpeed.y * uTime * (0.6 + 0.8 * own), 9.0);
          p = mod(p - uCentre, box) + uCentre - vec3(14.0, 0.0, 11.0); p.y = high + 0.1;
          vGlow = smoothstep(0.0, 1.2, high) * smoothstep(9.0, 6.0, high) * ${twinkle ? "(0.35 + 0.65 * pow(abs(sin(uTime * (1.0 + own * 2.0) + own * 40.0)), 3.0))" : "1.0"};
          vTurn = uTime * (1.0 + own * 3.0) + own * 6.28;
          vec4 view = modelViewMatrix * vec4(p, 1.0); gl_PointSize = uSize * (0.5 + own) * 1.4 / -view.z * 3.0; gl_Position = projectionMatrix * view; }`,
      fragmentShader: `uniform vec3 uTone; uniform float uForce; varying float vGlow; varying float vTurn;
        void main(){ vec2 q = gl_PointCoord - 0.5;
          ${leaf ? `float c = cos(vTurn), s = sin(vTurn); q = mat2(c, -s, s, c) * q; q.y *= 1.6 + 1.2 * abs(sin(vTurn * 1.7));
          float body = smoothstep(0.42, 0.36, length(vec2(q.x, q.y + q.x * q.x * 0.9))); if (body < 0.05) discard;
          gl_FragColor = vec4(uTone * (0.7 + 0.5 * abs(sin(vTurn * 1.7))), body * vGlow * uForce * 0.9);`
    : `float d = length(q); float body = exp(-d * d * 42.0) + 0.35 * exp(-d * d * 9.0) * step(d, 0.5);
          gl_FragColor = vec4(uTone, body * vGlow * uForce);`} }`,
    });
    const points = new THREE.Points(geometry, material);
    points.frustumCulled = false;
    points.renderOrder = 7;
    return points;
  }

  /** Kayan yıldızlar: her çizgi ara sıra yanar, gökten eğik iner. */
  function makeStreaks(count) {
    const seeds = new Float32Array(count * 6);
    const tips = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) {
      const point = [Math.random(), Math.random(), Math.random()];
      seeds.set([...point, ...point], i * 6);
      tips[i * 2 + 1] = 1;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(seeds, 3));
    geometry.setAttribute("tip", new THREE.BufferAttribute(tips, 1));
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uCentre: { value: new THREE.Vector3() }, uForce: { value: 0 } },
      vertexShader: `attribute float tip; uniform float uTime; uniform vec3 uCentre; varying float vGlow;
        void main(){ float own = fract(position.x * 9.7 + position.z * 5.3); float age = fract(uTime * (0.10 + 0.09 * own) + position.y); float flight = age / 0.16;
          vec3 from = uCentre + vec3((position.x - 0.5) * 30.0 + 4.0, 11.0, (position.z - 0.5) * 24.0);
          vec3 dir = vec3(-0.52, -0.84, 0.16); vec3 p = from + dir * (flight * 15.0 - tip * (1.6 + own * 1.8));
          vGlow = (flight < 1.0 ? sin(3.1416 * flight) : 0.0) * (1.0 - tip);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
      fragmentShader: "uniform float uForce; varying float vGlow; void main(){ gl_FragColor = vec4(vec3(1.5, 2.0, 3.2), vGlow * uForce); }",
    });
    const lines = new THREE.LineSegments(geometry, material);
    lines.frustumCulled = false;
    lines.renderOrder = 7;
    return lines;
  }

  const Sky = {
    LOOKS,
    id: null,
    get grade() { return now ? now.grade : null; },
    init(target) { scene = target; },
    /** Bütün gök olaylarının parçacıkları bir arada: yükleme sırasında bir kez çizilip ısıtılır. */
    sample() {
      const group = new THREE.Group();
      for (const look of Object.values(LOOKS)) group.add(makeDrift(look.drift));
      group.add(makeStreaks(4));
      return group;
    },
    /** Gökte bir olay başlar ya da biter; geçiş yumuşaktır. */
    set(id, instant = false) {
      if (id === Sky.id) return;
      Sky.id = id;
      for (const layer of layers) {
        scene.remove(layer);
        layer.geometry.dispose();
        layer.material.dispose();
      }
      layers = [];
      now = id ? LOOKS[id] : null;
      strength = instant ? 1 : 0;
      if (!now) return;
      layers.push(makeDrift(now.drift));
      if (now.streaks) layers.push(makeStreaks(now.streaks));
      scene.add(...layers);
    },
    /** Saatin ışığını olayın ışığına çeker. */
    tint(light) {
      if (!now || strength <= 0) return;
      light.sun.lerp(tint.set(now.sun[0]), now.sun[1] * strength);
      light.sky.lerp(tint.set(now.sky[0]), now.sky[1] * strength);
      light.power *= 1 + (now.power - 1) * strength;
      light.fill *= 1 + (now.fill - 1) * strength;
      light.night = Sky.id === "tutulma" ? Math.max(light.night, now.night * strength) : light.night * (1 + (now.night - 1) * strength);
    },
    update(dt, time, cam) {
      if (!now) return;
      strength = Math.min(1, strength + dt / 2.4);
      for (const layer of layers) {
        layer.material.uniforms.uTime.value = time;
        layer.material.uniforms.uCentre.value.set(cam.x, 0, cam.z);
        layer.material.uniforms.uForce.value = strength;
        layer.visible = cam.pitch > 0.25;
      }
    },
  };
  window.Sky = Sky;
})();
