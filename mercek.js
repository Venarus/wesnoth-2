// Mercek: sahne önce geniş aralıklı (HDR) bir resme çizilir; sonra temas gölgesi, ışıma, alan derinliği ve renk düzeni eklenir.
// Düşük grafikte devre dışıdır, sahne doğrudan ekrana çizilir.
(function () {
  "use strict";

  const LEVELS = 5;
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  const stage = new THREE.Scene();
  stage.add(quad);
  const eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const VERTEX = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";

  let main = null;
  let shade = null;
  let soft = null;
  const down = [];
  const up = [];
  let size = [0, 0];
  let on = true;
  let rich = true;

  const pass = (uniforms, fragmentShader) => new THREE.ShaderMaterial({ uniforms, vertexShader: VERTEX, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false });
  const tex = () => ({ value: null });
  const pair = () => ({ value: new THREE.Vector2() });

  const DEPTH = `uniform sampler2D uDepth; uniform vec2 uRange;
    float away(vec2 uv){ float z = texture2D(uDepth, uv).r * 2.0 - 1.0; return 2.0 * uRange.x * uRange.y / (uRange.y + uRange.x - z * (uRange.y - uRange.x)); }`;

  // Temas gölgesi: her noktanın çevresinde sarmal örnekler; yakındaki yüksek yüzeyler ışığı keser.
  const occlude = pass({ uDepth: tex(), uRange: pair(), uSize: pair(), uLens: pair(), uReach: { value: 0.55 } }, `
    varying vec2 vUv; uniform vec2 uSize; uniform vec2 uLens; uniform float uReach; ${DEPTH}
    vec3 spot(vec2 uv){ float d = away(uv); return vec3((uv * 2.0 - 1.0) * uLens * d, -d); }
    void main(){
      vec3 p = spot(vUv);
      if (-p.z > uRange.y * 0.9) { gl_FragColor = vec4(1.0); return; }
      vec2 px = 1.0 / uSize;
      vec3 r = spot(vUv + vec2(px.x, 0.0)) - p, l = p - spot(vUv - vec2(px.x, 0.0));
      vec3 u = spot(vUv + vec2(0.0, px.y)) - p, d = p - spot(vUv - vec2(0.0, px.y));
      vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(d.z) ? u : d));
      float spin = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831;
      float radius = uReach / (-p.z * uLens.y * 2.0);
      float dark = 0.0;
      for (int i = 0; i < 11; i++) {
        float t = (float(i) + 0.5) / 11.0;
        float a = spin + t * 6.2831 * 3.0;
        vec2 o = vec2(cos(a), sin(a) ) * radius * t; o.x *= uLens.y / uLens.x;
        vec3 v = spot(vUv + o) - p;
        float far = dot(v, v);
        dark += max(0.0, dot(v, n) - 0.012 * -p.z * 0.12) / (far + 0.018) * step(far, uReach * uReach) * 0.30;
      }
      gl_FragColor = vec4(vec3(clamp(1.0 - dark / 11.0 * 2.7, 0.0, 1.0)), 1.0);
    }`);
  const smooth = pass({ uMap: tex(), uDepth: tex(), uRange: pair(), uStep: pair() }, `
    varying vec2 vUv; uniform sampler2D uMap; uniform vec2 uStep; ${DEPTH}
    void main(){ float here = away(vUv), sum = 0.0, weight = 0.0;
      for (int i = -3; i <= 3; i++) { vec2 uv = vUv + uStep * float(i); float w = exp(-float(i * i) * 0.14) * exp(-abs(away(uv) - here) * 7.0); sum += texture2D(uMap, uv).r * w; weight += w; }
      gl_FragColor = vec4(vec3(sum / max(weight, 1e-4)), 1.0); }`);

  // Işıma: parlak yerler basamak basamak küçültülür, sonra yumuşayarak geri toplanır.
  const shrink = pass({ uMap: tex(), uPx: pair(), uFirst: { value: 0 } }, `
    varying vec2 vUv; uniform sampler2D uMap; uniform vec2 uPx; uniform float uFirst;
    vec3 s(vec2 o){ vec3 c = min(max(texture2D(uMap, vUv + o * uPx).rgb, vec3(0.0)), vec3(24.0)); if (uFirst > 0.5) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(0.85, 1.9, l) / (1.0 + l * 0.12); } return c; }
    void main(){ vec3 c = s(vec2(0.0)) * 0.125;
      c += (s(vec2(-1,-1)) + s(vec2(1,-1)) + s(vec2(-1,1)) + s(vec2(1,1))) * 0.125;
      c += (s(vec2(-2,0)) + s(vec2(2,0)) + s(vec2(0,-2)) + s(vec2(0,2))) * 0.0625;
      c += (s(vec2(-2,-2)) + s(vec2(2,-2)) + s(vec2(-2,2)) + s(vec2(2,2))) * 0.03125;
      gl_FragColor = vec4(c, 1.0); }`);
  const grow = pass({ uMap: tex(), uLast: tex(), uPx: pair(), uShare: { value: 0.7 } }, `
    varying vec2 vUv; uniform sampler2D uMap; uniform sampler2D uLast; uniform vec2 uPx; uniform float uShare;
    void main(){ vec3 c = texture2D(uLast, vUv).rgb * 4.0;
      c += (texture2D(uLast, vUv + uPx * vec2(1,0)).rgb + texture2D(uLast, vUv - uPx * vec2(1,0)).rgb + texture2D(uLast, vUv + uPx * vec2(0,1)).rgb + texture2D(uLast, vUv - uPx * vec2(0,1)).rgb) * 2.0;
      c += texture2D(uLast, vUv + uPx).rgb + texture2D(uLast, vUv - uPx).rgb + texture2D(uLast, vUv + uPx * vec2(1,-1)).rgb + texture2D(uLast, vUv + uPx * vec2(-1,1)).rgb;
      gl_FragColor = vec4(texture2D(uMap, vUv).rgb + c / 16.0 * uShare, 1.0); }`);

  const finish = pass({
    uMap: tex(), uShade: tex(), uGlow: tex(), uDepth: tex(), uRange: pair(), uPx: pair(), uBloom: { value: 0.5 }, uFocus: { value: new THREE.Vector3(0, 1, 0) }, uExposure: { value: 1 },
    uLift: { value: new THREE.Color(0, 0, 0) }, uGain: { value: new THREE.Color(1, 1, 1) }, uVivid: { value: 1.1 }, uRim: { value: 0.3 }, uPulse: { value: new THREE.Vector4(0, 0, 0, 0) },
  }, `
    varying vec2 vUv; uniform sampler2D uMap; uniform sampler2D uShade; uniform sampler2D uGlow; uniform vec2 uPx; uniform float uBloom; uniform vec3 uFocus; uniform float uExposure; uniform vec3 uLift; uniform vec3 uGain; uniform float uVivid; uniform float uRim; uniform vec4 uPulse; ${DEPTH}
    vec3 film(vec3 c){ c *= 0.62; vec3 a = c * (c * 2.51 + 0.03), b = c * (c * 2.43 + 0.59) + 0.14; return clamp(a / b, 0.0, 1.0); }
    void main(){
      vec3 c = max(texture2D(uMap, vUv).rgb, vec3(0.0));
      float d = away(vUv);
      if (uFocus.z > 0.001) {
        // Alan derinliği: odağın önü ve arkası yumuşar.
        float blur = clamp((abs(d - uFocus.x) - uFocus.y) / (uFocus.y * 2.5), 0.0, 1.0) * uFocus.z;
        if (blur > 0.02) { vec3 sum = c; float total = 1.0;
          for (int i = 1; i <= 18; i++) { float a = float(i) * 2.39996; vec2 o = vec2(cos(a), sin(a)) * sqrt(float(i) / 18.0) * blur * 8.0; vec2 uv = vUv + o * uPx;
            float w = away(uv) < uFocus.x - uFocus.y ? blur : clamp((abs(away(uv) - uFocus.x) - uFocus.y * 0.7) / uFocus.y, 0.0, 1.0); sum += min(texture2D(uMap, uv).rgb, vec3(6.0)) * w; total += w; }
          c = sum / total; }
      }
      float ao = texture2D(uShade, vUv).r;
      float bright = dot(c, vec3(0.3, 0.5, 0.2));
      c *= mix(mix(vec3(0.16, 0.13, 0.20), vec3(1.0), ao), vec3(1.0), smoothstep(1.2, 3.0, bright));
      c += texture2D(uGlow, vUv).rgb * uBloom;
      c = film(c * uExposure);
      c = pow(c, vec3(1.0 / 2.2));
      // Renk düzeni: saate göre gölge ve ışık tonu, biraz doygunluk, kenarlarda hafif kararma.
      float l = dot(c, vec3(0.299, 0.587, 0.114));
      c = mix(vec3(l), c, uVivid);
      c = c * uGain + uLift * (1.0 - l) * (1.0 - l);
      c = mix(c, c * c * (3.0 - 2.0 * c), 0.28);
      vec2 q = vUv - 0.5; c *= 1.0 - uRim * smoothstep(0.22, 0.85, dot(q, q) * 1.9);
      c += uPulse.rgb * uPulse.a * smoothstep(0.08, 0.5, dot(q, q));
      c += (fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(0.0671, 0.00584)))) - 0.5) / 255.0;
      gl_FragColor = vec4(c, 1.0);
    }`);

  const canvasOf = (w, h, more = {}) => {
    const target = new THREE.WebGLRenderTarget(Math.max(1, Math.round(w)), Math.max(1, Math.round(h)), { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, ...more });
    target.texture.generateMipmaps = false;
    return target;
  };
  function forget() {
    for (const target of [main, shade, soft, ...down, ...up]) {
      target?.depthTexture?.dispose();
      target?.dispose();
    }
    main = shade = soft = null;
    down.length = up.length = 0;
    size = [0, 0];
  }
  function fit(renderer) {
    const spot = renderer.getDrawingBufferSize(new THREE.Vector2());
    const [w, h] = [spot.x, spot.y];
    if (size[0] === w && size[1] === h) return;
    forget();
    size = [w, h];
    main = canvasOf(w, h, { depthBuffer: true, samples: rich ? 4 : 2, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) });
    shade = canvasOf(w / 2, h / 2, { type: THREE.UnsignedByteType });
    soft = canvasOf(w / 2, h / 2, { type: THREE.UnsignedByteType });
    for (let i = 0; i < LEVELS; i++) {
      const s = 2 ** (i + 1);
      down.push(canvasOf(w / s, h / s));
      if (i < LEVELS - 1) up.push(canvasOf(w / s, h / s));
    }
  }
  function draw(renderer, material, target) {
    quad.material = material;
    renderer.setRenderTarget(target);
    renderer.render(stage, eye);
  }

  const Lens = window.Lens = {
    get on() { return on; },
    /** level: 0 kapalı, 1 hafif (temas gölgesi yok), 2 tam. */
    set(renderer, level) {
      on = level > 0;
      rich = level > 1;
      forget();
      renderer.toneMapping = on ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping;
    },
    look: { bloom: 0.55, focus: [0, 1, 0], exposure: 1.22, lift: [0, 0, 0], gain: [1, 1, 1], vivid: 1.1, rim: 0.3, pulse: [0, 0, 0, 0] },
    /** Sahneyi ekrana getirir; hud sahnesi (can çubukları) en üste, renk düzeninden etkilenmeden çizilir. */
    render(renderer, scene, camera, hud) {
      if (!on) {
        renderer.setRenderTarget(null);
        renderer.render(scene, camera);
      } else {
        fit(renderer);
        const { look } = Lens;
        renderer.setRenderTarget(main);
        renderer.clear();
        renderer.render(scene, camera);
        const shadows = renderer.shadowMap.needsUpdate;
        renderer.shadowMap.needsUpdate = false;
        const range = [camera.near, camera.far];
        const lens = [Math.tan(camera.fov * Math.PI / 360) * camera.aspect, Math.tan(camera.fov * Math.PI / 360)];
        // Kaydırılmış görüş alanı (kenar paneli) ışın yönünü çok az değiştirir; temas gölgesi için önemsizdir.
        if (rich) {
          const o = occlude.uniforms;
          o.uDepth.value = main.depthTexture;
          o.uRange.value.set(...range);
          o.uSize.value.set(shade.width, shade.height);
          o.uLens.value.set(...lens);
          draw(renderer, occlude, shade);
          const s = smooth.uniforms;
          s.uDepth.value = main.depthTexture;
          s.uRange.value.set(...range);
          s.uMap.value = shade.texture;
          s.uStep.value.set(1 / shade.width, 0);
          draw(renderer, smooth, soft);
          s.uMap.value = soft.texture;
          s.uStep.value.set(0, 1 / shade.height);
          draw(renderer, smooth, shade);
        }
        let from = main;
        down.forEach((target, i) => {
          shrink.uniforms.uMap.value = from.texture;
          shrink.uniforms.uPx.value.set(1 / from.width, 1 / from.height);
          shrink.uniforms.uFirst.value = i === 0 ? 1 : 0;
          draw(renderer, shrink, target);
          from = target;
        });
        for (let i = LEVELS - 2; i >= 0; i--) {
          grow.uniforms.uMap.value = down[i].texture;
          grow.uniforms.uLast.value = from.texture;
          grow.uniforms.uPx.value.set(1 / from.width, 1 / from.height);
          grow.uniforms.uShare.value = 0.85;
          draw(renderer, grow, up[i]);
          from = up[i];
        }
        const f = finish.uniforms;
        f.uMap.value = main.texture;
        f.uShade.value = rich ? shade.texture : white();
        f.uGlow.value = up[0].texture;
        f.uDepth.value = main.depthTexture;
        f.uRange.value.set(...range);
        f.uPx.value.set(1 / size[0], 1 / size[1]);
        f.uBloom.value = look.bloom;
        f.uFocus.value.set(...look.focus);
        f.uExposure.value = look.exposure;
        f.uLift.value.setRGB(...look.lift);
        f.uGain.value.setRGB(...look.gain);
        f.uVivid.value = look.vivid;
        f.uRim.value = look.rim;
        f.uPulse.value.set(...look.pulse);
        draw(renderer, finish, null);
        renderer.shadowMap.needsUpdate = shadows;
      }
      if (hud) {
        const kept = renderer.autoClear;
        const auto = renderer.shadowMap.needsUpdate;
        renderer.autoClear = false;
        renderer.shadowMap.needsUpdate = false;
        renderer.render(hud, camera);
        renderer.shadowMap.needsUpdate = auto;
        renderer.autoClear = kept;
      }
    },
  };
  let blank = null;
  function white() {
    if (!blank) {
      blank = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
      blank.needsUpdate = true;
    }
    return blank;
  }
})();
