// Köprüler: hazır parça değildir, her köprü geçtiği suya göre hesaplanır. Yolun geldiği iki kıyı bulunur, köprü hex'leri
// yumuşak bir eğriyle birbirine bağlanır; ayaklar, kemerler, tahtalar ve korkuluk bu eğri boyunca örülür.
(function () {
  "use strict";

  const E = window.Engine;
  const S3 = Math.sqrt(3);
  const WATER = -0.12;
  const HALF = 0.37;
  const STEP = 0.05;
  const hexX = (h) => 1.5 * E.col(h);
  const hexZ = (h) => S3 * (E.row(h) + 0.5 * (E.col(h) & 1));
  const mix = (a, b, t) => a + (b - a) * t;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = (t) => {
    const k = clamp(t, 0, 1);
    return k * k * (3 - 2 * k);
  };
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const STYLES = {
    yaz: { stone: ["#8f8778", "#9c9484", "#7e776a", "#a59c8b", "#867d6c"], moss: "#69743f" },
    magara: { stone: ["#6f6a68", "#7b7572", "#625d5b", "#847d78"], moss: "#4f6156" },
    lav: { stone: ["#4b4340", "#5a504b", "#3f3835", "#635751"], moss: "#7a3a22" },
    col: { stone: ["#c0a06c", "#b18f5c", "#cdb07e", "#a98754"], moss: "#a07c48" },
    guz: { wood: ["#7c5736", "#6c4b2f", "#8b6543", "#5f4329", "#74583c"] },
    kis: { wood: ["#6f5540", "#7d624b", "#604a38", "#8a7058"], snow: true },
  };
  /** Aynı köprü her açılışta aynı çıksın diye rastgelelik köprünün yerinden doğar. */
  function dice(seed) {
    let s = (seed * 7919 + 17) % 2147483646 + 1;
    return () => {
      s = (s * 16807) % 2147483647;
      return s / 2147483647;
    };
  }

  // ---------------------------------------------------------------- hangi hex'ler tek köprüdür, nereden nereye gider

  const landing = (h) => ({ r: 6, k: 5, c: 5, v: 5, q: 5 }[E.BASE[h]] ?? ("wdlmti".includes(E.BASE[h]) ? 0 : 1));
  /** Köprü kümesini bir ana yola ve ondan ayrılan kısa kollara böler. Yol: { hexes, from, to } (from, to: karadaki hex ya da null). */
  function plan(cluster) {
    const inside = new Set(cluster);
    const ends = cluster.flatMap((h) => E.near(h).filter((n) => !inside.has(n) && landing(n)).map((n) => ({ h, n, worth: landing(n) })));
    const walk = (a, b) => {
      const from = new Map([[a, null]]);
      const queue = [a];
      for (const at of queue) {
        if (at === b) break;
        for (const next of E.near(at)) if (inside.has(next) && !from.has(next)) {
          from.set(next, at);
          queue.push(next);
        }
      }
      const path = [];
      for (let at = b; at !== null && at !== undefined; at = from.get(at)) path.unshift(at);
      return path;
    };
    let best = null;
    for (const a of ends) for (const b of ends) {
      if (a.n >= b.n) continue;
      const away = Math.hypot(hexX(a.n) - hexX(b.n), hexZ(a.n) - hexZ(b.n));
      if (away < 1.8 && cluster.length > 1) continue;
      const score = (a.worth + b.worth) * 1.5 + away * 1.2;
      if (!best || score > best.score) best = { score, a, b };
    }
    const routes = [];
    if (best) routes.push({ hexes: walk(best.a.h, best.b.h), from: best.a.n, to: best.b.n });
    else routes.push({ hexes: [cluster[0]], from: ends[0]?.n ?? null, to: null });
    // Yolun dışında kalan hex'ler en yakın yola bağlanan kısa kollardır.
    const done = new Set(routes[0].hexes);
    let left = cluster.filter((h) => !done.has(h));
    while (left.length) {
      const h = left.find((x) => E.near(x).some((n) => done.has(n)));
      if (h === undefined) break;
      const root = E.near(h).find((n) => done.has(n));
      const shore = E.near(h).filter((n) => !inside.has(n) && landing(n)).sort((a, b) => landing(b) - landing(a) || E.distance(b, root) - E.distance(a, root))[0] ?? null;
      routes.push({ hexes: [h], root, from: null, to: shore });
      done.add(h);
      left = left.filter((x) => x !== h);
    }
    return routes;
  }

  /** Yolun üstünden geçen yumuşak eğri: konum, yön, uzunluk ve tahta yüksekliği. */
  function curve(route, heightAt, stone) {
    const centre = (h) => [hexX(h), hexZ(h)];
    const shoreOf = (h, land) => {
      const [a, b] = [centre(h), centre(land)];
      return [mix(a[0], b[0], 0.66), mix(a[1], b[1], 0.66)];
    };
    const core = route.hexes.map(centre);
    const points = [];
    if (route.root !== undefined) points.push(centre(route.root));
    else if (route.from !== null) points.push(shoreOf(route.hexes[0], route.from));
    points.push(...core);
    if (route.to !== null) points.push(shoreOf(route.hexes[route.hexes.length - 1], route.to));
    // Altıgenlerin zikzağı yumuşar; birim yine tahtanın üstünde durabilsin diye merkezden az uzaklaşılır.
    const soft = points.map((p, i) => {
      if (i === 0 || i === points.length - 1) return p;
      const [dx, dz] = [0, 1].map((k) => ((points[i - 1][k] + points[i + 1][k]) / 2 - p[k]) * 0.55);
      const far = Math.hypot(dx, dz) || 1;
      const reach = Math.min(far, 0.24);
      return [p[0] + dx / far * reach, p[1] + dz / far * reach];
    });
    const at = (i) => soft[clamp(i, 0, soft.length - 1)];
    const raw = [];
    for (let i = 0; i < soft.length - 1; i++) {
      const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      for (let k = 0; k < 24; k++) {
        const t = k / 24;
        raw.push([0, 1].map((a) => 0.5 * (2 * p1[a] + (p2[a] - p0[a]) * t + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t * t + (3 * p1[a] - p0[a] - 3 * p2[a] + p3[a]) * t ** 3)));
      }
    }
    raw.push(soft[soft.length - 1]);
    const lengths = [0];
    for (let i = 1; i < raw.length; i++) lengths.push(lengths[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]));
    const total = lengths[lengths.length - 1];
    const rise = stone ? Math.min(0.17, 0.045 * total) : Math.min(0.08, 0.02 * total);
    const ground = (p) => Math.max(heightAt(p[0], p[1]), WATER + 0.07) + 0.02;
    const [low, high] = [route.root !== undefined ? 0.17 + rise * 0.6 : ground(raw[0]), route.to === null ? 0.17 : ground(raw[raw.length - 1])];
    let hint = 1;
    const sample = (s) => {
      const d = clamp(s, 0, total);
      while (hint < lengths.length - 1 && lengths[hint] < d) hint++;
      while (hint > 1 && lengths[hint - 1] > d) hint--;
      const t = (d - lengths[hint - 1]) / (lengths[hint] - lengths[hint - 1] || 1);
      const [a, b] = [raw[hint - 1], raw[hint]];
      const wide = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const plateau = 0.17 + rise * Math.sin(Math.PI * d / total);
      const y = mix(mix(low, plateau, ease(d / 0.62)), high, ease((d - total + 0.62) / 0.62));
      return { x: mix(a[0], b[0], t), z: mix(a[1], b[1], t), tx: (b[0] - a[0]) / wide, tz: (b[1] - a[1]) / wide, y, s: d };
    };
    return { sample, total };
  }

  // ---------------------------------------------------------------- örgü

  /** Parçaları hex hex toplar: yıkılan hex'in parçası tek başına saklanabilir. */
  function weaver(hexes) {
    const parts = new Map(hexes.map((h) => [h, { at: [hexX(h), hexZ(h)], position: [], normal: [], tone: [], fx: [], index: [] }]));
    const nearest = (x, z) => {
      let best = null;
      let away = Infinity;
      for (const part of parts.values()) {
        const d = (part.at[0] - x) ** 2 + (part.at[1] - z) ** 2;
        if (d < away) [away, best] = [d, part];
      }
      return best;
    };
    /** Dörtgen: köşeler dışarıdan bakınca saatin tersine. */
    function quad(a, b, c, d, paint) {
      const part = paint.part;
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const size = Math.hypot(...n) || 1;
      const start = part.position.length / 3;
      for (const p of [a, b, c, d]) {
        part.position.push(p[0] - part.at[0], p[1], p[2] - part.at[1]);
        part.normal.push(n[0] / size, n[1] / size, n[2] / size);
        // Aşağıda kalan yer gölgeli ve ıslaktır.
        const deep = clamp((p[1] + 0.34) / 0.5, 0.42, 1);
        part.tone.push(paint.tone[0] * deep, paint.tone[1] * deep, paint.tone[2] * deep, (paint.kind ?? 9) / 255);
        part.fx.push(paint.metal || 0, paint.rough ?? 0.9, paint.glow || 0, 0);
      }
      part.index.push(start, start + 1, start + 2, start, start + 2, start + 3);
    }
    /** Kutu: merkez, üç eksen (yarım uzunluklarıyla). */
    function box(c, x, y, z, paint) {
      const p = (i, j, k) => [0, 1, 2].map((a) => c[a] + x[a] * i + y[a] * j + z[a] * k);
      quad(p(-1, 1, 1), p(1, 1, 1), p(1, 1, -1), p(-1, 1, -1), paint);
      quad(p(-1, -1, 1), p(1, -1, 1), p(1, 1, 1), p(-1, 1, 1), paint);
      quad(p(1, -1, -1), p(-1, -1, -1), p(-1, 1, -1), p(1, 1, -1), paint);
      quad(p(1, -1, 1), p(1, -1, -1), p(1, 1, -1), p(1, 1, 1), paint);
      quad(p(-1, -1, -1), p(-1, -1, 1), p(-1, 1, 1), p(-1, 1, -1), paint);
    }
    /** İki nokta arasında çubuk. */
    function pole(a, b, r, paint, sides = 6, thin = 1) {
      const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const size = Math.hypot(...d) || 1;
      const w = d.map((v) => v / size);
      const ref = Math.abs(w[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
      let u = [w[1] * ref[2] - w[2] * ref[1], w[2] * ref[0] - w[0] * ref[2], w[0] * ref[1] - w[1] * ref[0]];
      const k = Math.hypot(...u);
      u = u.map((v) => v / k);
      const v = [w[1] * u[2] - w[2] * u[1], w[2] * u[0] - w[0] * u[2], w[0] * u[1] - w[1] * u[0]];
      const ring = (p, i, rr) => {
        const g = i / sides * Math.PI * 2;
        return [0, 1, 2].map((m) => p[m] + (u[m] * Math.cos(g) + v[m] * Math.sin(g)) * rr);
      };
      for (let i = 0; i < sides; i++) quad(ring(a, i, r), ring(a, i + 1, r), ring(b, i + 1, r * thin), ring(b, i, r * thin), paint);
    }
    /** Sivri başlık: dört yüzlü piramit. */
    function cap(c, r, high, x, z, paint) {
      const corner = (i, j) => [c[0] + x[0] * i * r + z[0] * j * r, c[1], c[2] + x[1] * i * r + z[1] * j * r];
      const top = [c[0], c[1] + high, c[2]];
      for (const [i, j, k, l] of [[-1, 1, 1, 1], [1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1]]) quad(corner(i, j), corner(k, l), top, top, paint);
    }
    return { parts, nearest, quad, box, pole, cap };
  }

  // ---------------------------------------------------------------- taş köprü

  function stoneBridge(w, line, style, rand, branch) {
    const { sample, total } = line;
    const tones = style.stone.map(rgb);
    const moss = rgb(style.moss);
    const tone = (key, wet = 0) => {
      const a = tones[Math.floor(rand() * tones.length)];
      const shade = 0.9 + rand() * 0.18;
      const green = rand() < wet ? 0.35 + rand() * 0.4 : 0;
      return a.map((v, i) => clamp(mix(v, moss[i], green) * shade, 0, 1));
    };
    // Kemer düzeni: kıyı ayaklarının arasında, suyun genişliğine göre bir ya da daha çok göz.
    const foot = Math.min(0.5, total * 0.22);
    const water = total - foot * 2;
    const spans = branch ? 1 : Math.max(1, Math.round(water / 1.02));
    const each = water / spans;
    const pier = 0.085;
    const spring = WATER - 0.07;
    const under = (s, y) => {
      const t = s - foot;
      if (t <= 0 || t >= water) return -0.62;
      const inSpan = t % each;
      const edge = Math.min(inSpan, each - inSpan);
      if (edge < pier) return -0.62;
      const k = (inSpan - pier) / (each - pier * 2) * 2 - 1;
      return spring + (y - 0.105 - spring) * Math.sqrt(Math.max(0, 1 - k * k));
    };
    const place = (s, side, y) => {
      const p = sample(s);
      return [p.x - p.tz * side, y, p.z + p.tx * side];
    };
    const count = Math.ceil(total / STEP);
    for (let i = 0; i < count; i++) {
      const [s0, s1] = [i / count * total, (i + 1) / count * total];
      const [p0, p1] = [sample(s0), sample(s1)];
      const [b0, b1] = [under(s0 + 1e-4, p0.y), under(s1 - 1e-4, p1.y)];
      const part = w.nearest((p0.x + p1.x) / 2, (p0.z + p1.z) / 2);
      // Yan duvarlar: sıra sıra taş, her sıra şaşırtmalı.
      const floor = Math.min(b0, b1);
      const top = Math.max(p0.y, p1.y);
      for (const side of [-1, 1]) {
        for (let row = 0; top - row * 0.078 > floor; row++) {
          const [hi0, hi1] = [p0.y - row * 0.078, p1.y - row * 0.078];
          const [lo0, lo1] = [Math.max(b0, hi0 - 0.078), Math.max(b1, hi1 - 0.078)];
          if (hi0 <= lo0 && hi1 <= lo1) continue;
          const block = Math.floor(s0 / 0.17 + row * 0.5) * 31 + row * 7 + side * 3;
          const pick = dice(Math.abs(block) + 5);
          const base = tones[Math.floor(pick() * tones.length)];
          const damp = row > 1 && pick() < 0.35 ? 0.45 : 0;
          const shade = 0.86 + pick() * 0.24;
          const paint = { part, tone: base.map((v, k) => clamp(mix(v, moss[k], damp) * shade, 0, 1)) };
          const f = side * HALF;
          const [a, b, c, d] = [place(s0, f, Math.max(lo0, Math.min(lo0, hi0))), place(s1, f, Math.min(lo1, Math.max(hi1, lo1))), place(s1, f, Math.max(hi1, lo1)), place(s0, f, Math.max(hi0, lo0))];
          if (side > 0) w.quad(a, b, c, d, paint);
          else w.quad(b, a, d, c, paint);
        }
      }
      // Kemerin altı
      if (b0 > -0.6 && b1 > -0.6) w.quad(place(s0, -HALF, b0), place(s1, -HALF, b1), place(s1, HALF, b1), place(s0, HALF, b0), { part, tone: tones[0].map((v) => v * 0.55) });
      // Harç: taşların altındaki koyu yüzey
      w.quad(place(s0, HALF, p0.y), place(s1, HALF, p1.y), place(s1, -HALF, p1.y), place(s0, -HALF, p0.y), { part, tone: tones[2].map((v) => v * 0.52) });
    }
    // Ayakların arasındaki görünen yüzler ve suyu yaran sivri burunlar
    for (let i = 0; i <= spans; i++) {
      const s = foot + i * each;
      const p = sample(s);
      const part = w.nearest(p.x, p.z);
      const paint = () => ({ part, tone: tone("ayak", 0.5) });
      for (const edge of [-pier, pier]) {
        const at = s + edge;
        if (at < foot - 0.01 || at > total - foot + 0.01) continue;
        const [a, b, c, d] = [place(at, -HALF, -0.62), place(at, HALF, -0.62), place(at, HALF, spring + 0.02), place(at, -HALF, spring + 0.02)];
        if (edge > 0) w.quad(a, b, c, d, paint());
        else w.quad(b, a, d, c, paint());
      }
      if (i === 0 || i === spans) continue;
      for (const side of [-1, 1]) {
        const high = p.y - 0.10;
        const nose = (y) => place(s, side * (HALF + 0.17), y);
        const [l, r] = [(y) => place(s - pier * 1.15, side * HALF, y), (y) => place(s + pier * 1.15, side * HALF, y)];
        for (let k = 0; k < 7; k++) {
          const [y0, y1] = [mix(-0.62, high, k / 7), mix(-0.62, high, (k + 1) / 7)];
          if (side > 0) {
            w.quad(l(y0), nose(y0), nose(y1), l(y1), paint());
            w.quad(nose(y0), r(y0), r(y1), nose(y1), paint());
          } else {
            w.quad(nose(y0), l(y0), l(y1), nose(y1), paint());
            w.quad(r(y0), nose(y0), nose(y1), r(y1), paint());
          }
        }
        const tip = place(s, side * (HALF + 0.01), high + 0.09);
        if (side > 0) {
          w.quad(l(high), nose(high), tip, tip, paint());
          w.quad(nose(high), r(high), tip, tip, paint());
        } else {
          w.quad(nose(high), l(high), tip, tip, paint());
          w.quad(r(high), nose(high), tip, tip, paint());
        }
      }
    }
    // Kemer taşları: her gözün ağzını çeviren halka
    for (let i = 0; i < spans; i++) {
      const [a0, a1] = [foot + i * each + pier, foot + (i + 1) * each - pier];
      const stones = Math.max(7, Math.round((a1 - a0) / 0.085) | 1);
      for (let k = 0; k < stones; k++) {
        const angle = (t) => Math.PI * (1 - t);
        const spot = (t, out) => {
          const c = Math.cos(angle(t));
          const s = mix(a0, a1, (c + 1) / 2);
          const y = sample(s).y;
          const crown = y - 0.105 - spring;
          return [s + c * out, spring + Math.sin(angle(t)) * (crown + out)];
        };
        const [t0, t1] = [(k + 0.06) / stones, (k + 0.94) / stones];
        const [i0, i1, o0, o1] = [spot(t0, -0.004), spot(t1, -0.004), spot(t0, 0.062), spot(t1, 0.062)];
        const paint = { part: null, tone: tone("kemer", 0.12).map((v) => clamp(v * 1.12, 0, 1)) };
        const middle = sample((i0[0] + i1[0]) / 2);
        paint.part = w.nearest(middle.x, middle.z);
        for (const side of [-1, 1]) {
          const f = side * (HALF + 0.016);
          const q = [i0, i1, o1, o0].map(([s, y]) => place(s, f, y));
          if (side > 0) w.quad(q[0], q[1], q[2], q[3], paint);
          else w.quad(q[1], q[0], q[3], q[2], paint);
        }
      }
    }
    // Döşeme: enine sıralı, aralıklı taşlar
    const rows = Math.floor(total / 0.105);
    for (let i = 0; i < rows; i++) {
      const [s0, s1] = [(i + 0.05) / rows * total, (i + 0.95) / rows * total];
      const [p0, p1] = [sample(s0), sample(s1)];
      const part = w.nearest((p0.x + p1.x) / 2, (p0.z + p1.z) / 2);
      const cells = 5;
      const shift = (i % 2) * 0.5;
      const wide = HALF - 0.055;
      for (let k = 0; k < cells + (i % 2); k++) {
        const x0 = clamp(-1 + (k - shift + 0.04) * 2 / cells, -1, 1) * wide;
        const x1 = clamp(-1 + (k + 1 - shift - 0.04) * 2 / cells, -1, 1) * wide;
        if (x1 - x0 < 0.02) continue;
        const lift = 0.006 + rand() * 0.012;
        w.quad(place(s0, x1, p0.y + lift), place(s1, x1, p1.y + lift), place(s1, x0, p1.y + lift), place(s0, x0, p0.y + lift), { part, tone: tone("döşeme", Math.abs(x0 + x1) > wide * 1.2 ? 0.3 : 0.06) });
      }
    }
    // Korkuluk: alçak duvar, üstünde kapak taşları; ayakların ve uçların üstünde babalar
    const wall = 0.115;
    const blocks = Math.max(3, Math.round(total / 0.19));
    const from = branch ? 0.42 : 0.10;
    for (let i = 0; i < blocks; i++) {
      const [s0, s1] = [mix(from, total - 0.10, (i + 0.03) / blocks), mix(from, total - 0.10, (i + 0.97) / blocks)];
      const [a, b] = [sample(s0), sample(s1)];
      const part = w.nearest((a.x + b.x) / 2, (a.z + b.z) / 2);
      const [dx, dz] = [(b.x - a.x) / 2, (b.z - a.z) / 2];
      const slope = (b.y - a.y) / 2;
      for (const side of [-1, 1]) {
        const f = side * (HALF - 0.032);
        const middle = place((s0 + s1) / 2, f, (a.y + b.y) / 2);
        const across = [-(a.tz + b.tz) / 2, 0, (a.tx + b.tx) / 2];
        w.box([middle[0], middle[1] + wall / 2 - 0.01, middle[2]], [dx, slope, dz], [0, wall / 2, 0], across.map((v) => v * 0.026), { part, tone: tone("korkuluk", 0.15) });
        w.box([middle[0], middle[1] + wall + 0.012, middle[2]], [dx * 1.03, slope, dz * 1.03], [0, 0.018, 0], across.map((v) => v * 0.040), { part, tone: tone("kapak", 0.1).map((v) => clamp(v * 1.08, 0, 1)) });
      }
    }
    const posts = branch ? [total - 0.10] : [0.10, ...Array.from({ length: spans - 1 }, (_, i) => foot + (i + 1) * each), total - 0.10];
    posts.forEach((s, i) => {
      const p = sample(s);
      const part = w.nearest(p.x, p.z);
      const big = !branch && (i === 0 || i === posts.length - 1);
      const r = big ? 0.062 : 0.050;
      const high = big ? 0.25 : 0.19;
      for (const side of [-1, 1]) {
        const c = place(s, side * (HALF - 0.022), p.y);
        const paint = () => ({ part, tone: tone("baba", 0.12) });
        w.box([c[0], c[1] + high / 2 - 0.05, c[2]], [p.tx * r, 0, p.tz * r], [0, high / 2 + 0.05, 0], [-p.tz * r, 0, p.tx * r], paint());
        w.box([c[0], c[1] + high + 0.012, c[2]], [p.tx * r * 1.25, 0, p.tz * r * 1.25], [0, 0.014, 0], [-p.tz * r * 1.25, 0, p.tx * r * 1.25], paint());
        w.cap([c[0], c[1] + high + 0.026, c[2]], r * 1.1, 0.06, [p.tx, p.tz], [-p.tz, p.tx], paint());
      }
    });
  }

  // ---------------------------------------------------------------- ahşap köprü

  function woodBridge(w, line, style, rand, branch) {
    const { sample, total } = line;
    const tones = style.wood.map(rgb);
    const tone = (bright = 1) => {
      const a = tones[Math.floor(rand() * tones.length)];
      const shade = (0.84 + rand() * 0.3) * bright;
      return a.map((v) => clamp(v * shade, 0, 1));
    };
    const place = (s, side, y) => {
      const p = sample(s);
      return [p.x - p.tz * side, y, p.z + p.tx * side];
    };
    const wood = (part, bright) => ({ part, tone: tone(bright), kind: 8, rough: 0.85 });
    const snow = rgb("#d3e2ee");
    // Taşıyıcı kirişler
    const beams = Math.ceil(total / 0.16);
    for (let i = 0; i < beams; i++) {
      const [s0, s1] = [i / beams * total, (i + 1) / beams * total];
      const [a, b] = [sample(s0), sample(s1)];
      const part = w.nearest((a.x + b.x) / 2, (a.z + b.z) / 2);
      for (const side of [-0.25, 0.25]) {
        const c = place((s0 + s1) / 2, side, (a.y + b.y) / 2 - 0.075);
        w.box(c, [(b.x - a.x) / 2 * 1.02, (b.y - a.y) / 2, (b.z - a.z) / 2 * 1.02], [0, 0.036, 0], [-a.tz * 0.030, 0, a.tx * 0.030], wood(part, 0.72));
      }
    }
    // Tahtalar: her biri biraz başka boyda, biraz eğri; arada bir eskisi değiştirilmiş
    const planks = Math.floor(total / 0.102);
    for (let i = 0; i < planks; i++) {
      const s = (i + 0.5) / planks * total;
      const p = sample(s);
      const part = w.nearest(p.x, p.z);
      const half = total / planks / 2 - 0.007;
      const turn = (rand() - 0.5) * 0.07;
      const [tx, tz] = [p.tx * Math.cos(turn) - p.tz * Math.sin(turn), p.tx * Math.sin(turn) + p.tz * Math.cos(turn)];
      const long = HALF - 0.012 + rand() * 0.035;
      const slide = (rand() - 0.5) * 0.03;
      const ahead = sample(s + 0.05).y - sample(s - 0.05).y;
      const paint = wood(part, rand() < 0.1 ? 1.25 : 1);
      // Karlı köprüde bazı tahtaların üstü bembeyazdır; yarım karışım pembeye çalardı.
      if (style.snow && rand() < 0.38) paint.tone = snow.map((v) => v * (0.86 + rand() * 0.12));
      w.box([p.x - p.tz * slide, p.y - 0.016 + rand() * 0.006, p.z + p.tx * slide], [tx * half, ahead / 0.1 * half, tz * half], [0, 0.017, 0], [-tz * long, (rand() - 0.5) * 0.008, tx * long], paint);
    }
    // Kazıklar, enine kirişler, çapraz destekler ve korkuluk
    const gap = total / Math.max(2, Math.round(total / 0.62));
    const spots = [];
    for (let s = branch ? gap : 0.07; s < total + 0.01; s += (total - 0.14) / Math.max(2, Math.round((total - 0.14) / 0.62))) spots.push(Math.min(s, total - 0.07));
    const rail = 0.27;
    const heads = spots.map((s, i) => {
      const p = sample(s);
      const part = w.nearest(p.x, p.z);
      const end = i === 0 || i === spots.length - 1;
      const pair = [-1, 1].map((side) => {
        const lean = (rand() - 0.5) * 0.03;
        const foot = place(s + lean, side * (HALF + 0.035), -0.62);
        const head = place(s, side * (HALF + 0.018), p.y + rail + (end ? 0.10 : 0.035) + rand() * 0.02);
        w.pole(foot, head, end ? 0.036 : 0.029, wood(part, 0.8), 7, 0.86);
        const top = { part, tone: tone(1.1), kind: 8, rough: 0.85 };
        w.cap([head[0], head[1] - 0.004, head[2]], end ? 0.036 : 0.028, 0.035, [p.tx, p.tz], [-p.tz, p.tx], top);
        return { s, side, y: p.y, head };
      });
      const low = p.y - 0.12;
      w.box([p.x, low, p.z], [p.tx * 0.028, 0, p.tz * 0.028], [0, 0.03, 0], [-p.tz * (HALF + 0.09), 0, p.tx * (HALF + 0.09)], wood(part, 0.75));
      if (!end && low - WATER > 0.02) {
        w.pole(place(s + 0.02, -HALF, low), place(s + 0.02, HALF, WATER - 0.22), 0.015, wood(part, 0.7), 5);
        w.pole(place(s - 0.02, HALF, low), place(s - 0.02, -HALF, WATER - 0.22), 0.015, wood(part, 0.7), 5);
      }
      return pair;
    });
    const rope = rgb("#a08a5e");
    for (let i = 0; i + 1 < heads.length; i++) for (const k of [0, 1]) {
      const [a, b] = [heads[i][k], heads[i + 1][k]];
      const steps = 5;
      for (let j = 0; j < steps; j++) {
        const spot = (t, high, sag) => {
          const s = mix(a.s, b.s, t);
          const p = sample(s);
          return place(s, a.side * (HALF + 0.02), p.y + high - sag * Math.sin(Math.PI * t));
        };
        const [t0, t1] = [j / steps, (j + 1) / steps];
        const middle = spot((t0 + t1) / 2, 0, 0);
        const part = w.nearest(middle[0], middle[2]);
        w.pole(spot(t0, rail, 0.004), spot(t1, rail, 0.004), 0.017, { ...wood(part, 0.95), tone: tones[(i + k) % tones.length].map((v) => v * 0.95) }, 5);
        w.pole(spot(t0, 0.15, 0.030), spot(t1, 0.15, 0.030), 0.0085, { part, tone: rope, kind: 1, rough: 0.95 }, 4);
      }
    }
    // Köprübaşında fener: gece yanar
    if (!branch) for (const [pair, k] of [[heads[0], 1], [heads[heads.length - 1], 0]]) {
      const { head } = pair[k];
      const p = sample(pair[k].s);
      const part = w.nearest(head[0], head[2]);
      const out = [head[0] - p.tz * (k ? 0.075 : -0.075), head[1] - 0.05, head[2] + p.tx * (k ? 0.075 : -0.075)];
      w.pole([head[0], head[1] - 0.006, head[2]], [out[0], head[1] - 0.006, out[2]], 0.009, { part, tone: rgb("#2f2a26"), metal: 0.6, rough: 0.5, kind: 0 }, 4);
      w.box(out, [p.tx * 0.022, 0, p.tz * 0.022], [0, 0.032, 0], [-p.tz * 0.022, 0, p.tx * 0.022], { part, tone: rgb("#ffcf70"), rough: 0, glow: 0.35, kind: 0 });
      w.cap([out[0], out[1] + 0.032, out[2]], 0.030, 0.026, [p.tx, p.tz], [-p.tz, p.tx], { part, tone: rgb("#2f2a26"), metal: 0.6, rough: 0.5, kind: 0 });
    }
  }

  // ---------------------------------------------------------------- kuruluş

  const decks = new Map();
  /** Haritadaki bütün köprüleri kurar. add(hex, geometri): her köprü hex'i için bir kez çağrılır. */
  function build(theme, heightAt, add) {
    decks.clear();
    const style = STYLES[theme] || STYLES.yaz;
    const seen = new Set();
    for (const start of E.HEXES) {
      if (E.BASE[start] !== "b" || seen.has(start)) continue;
      const cluster = [start];
      seen.add(start);
      for (const h of cluster) for (const n of E.near(h)) if (E.BASE[n] === "b" && !seen.has(n)) {
        seen.add(n);
        cluster.push(n);
      }
      const w = weaver(cluster);
      const rand = dice(start + 3);
      for (const route of plan(cluster)) {
        const line = curve(route, heightAt, Boolean(style.stone));
        (style.stone ? stoneBridge : woodBridge)(w, line, style, rand, route.root !== undefined);
        for (const h of route.hexes) {
          let best = null;
          for (let s = 0; s <= line.total; s += 0.05) {
            const p = line.sample(s);
            const away = Math.hypot(p.x - hexX(h), p.z - hexZ(h));
            if (!best || away < best.away) best = { away, y: p.y };
          }
          decks.set(h, best.y);
        }
      }
      for (const [h, part] of w.parts) {
        if (!part.index.length) continue;
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(part.position), 3));
        geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(part.normal), 3));
        geometry.setAttribute("tone", new THREE.BufferAttribute(new Float32Array(part.tone), 4));
        geometry.setAttribute("fx", new THREE.BufferAttribute(new Float32Array(part.fx), 4));
        geometry.setIndex(part.index);
        geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 2.4);
        add(h, geometry);
      }
    }
  }

  window.Bridges = { build, plan, deck: (h) => decks.get(h) ?? 0.17 };
})();
