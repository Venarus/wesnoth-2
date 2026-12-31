// Savaşın araziye bıraktığı izler: yanan orman, kül, donan su, yıkılan köprü, kapı ve sur, büyüyle yükselen duvar.
(function () {
  "use strict";
  const [E, F, World] = [window.Engine, window.Figures, window.World];
  const { hexX, hexZ, heightAt, WATER, seeded } = World;
  let world = null;
  /** hex -> { letter, group }: şu an ekranda duran değişiklikler. */
  const dressed = new Map();
  let burning = [];
  let clock = 0;

  // ---------------------------------------------------------------- malzemeler

  /** Sis örtüsünü bilen saydam malzeme. */
  function veiled(material) {
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, F.shared);
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec2 vFlat;")
        .replace("#include <project_vertex>", "vFlat = (modelMatrix * vec4(transformed, 1.0)).xz;\n#include <project_vertex>");
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>\nvarying vec2 vFlat; ${F.VEIL}`)
        .replace("#include <output_fragment>", "outgoingLight = veiled(outgoingLight, vFlat);\n#include <output_fragment>");
    };
    return material;
  }
  let iceLook = null;
  let ashLook = null;
  let mistLook = null;
  let emberLook = null;
  function looks() {
    if (iceLook) return;
    const paint = (size, draw) => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = size;
      draw(canvas.getContext("2d"), size);
      const texture = new THREE.CanvasTexture(canvas);
      texture.encoding = THREE.sRGBEncoding;
      texture.anisotropy = 4;
      return texture;
    };
    const rand = seeded(812);
    const ice = paint(512, (g, s) => {
      g.fillStyle = "#b9d6e4";
      g.fillRect(0, 0, s, s);
      for (let i = 0; i < 60; i++) {
        const [x, y, r] = [rand() * s, rand() * s, 20 + rand() * 90];
        const patch = g.createRadialGradient(x, y, 0, x, y, r);
        patch.addColorStop(0, rand() < 0.5 ? "rgba(236,247,252,.5)" : "rgba(110,160,186,.34)");
        patch.addColorStop(1, "rgba(180,214,230,0)");
        g.fillStyle = patch;
        g.fillRect(x - r, y - r, r * 2, r * 2);
      }
      // Çatlaklar: uzun ana çizgiler ve yan kolları.
      const crack = (x, y, a, length, width) => {
        g.lineWidth = width;
        g.strokeStyle = `rgba(245,252,255,${0.35 + rand() * 0.4})`;
        g.beginPath();
        g.moveTo(x, y);
        for (let t = 0; t < length; t += 14) {
          a += (rand() - 0.5) * 0.5;
          x += Math.cos(a) * 14;
          y += Math.sin(a) * 14;
          g.lineTo(x, y);
          if (width > 1 && rand() < 0.2) {
            g.stroke();
            crack(x, y, a + (rand() < 0.5 ? -1 : 1) * (0.5 + rand() * 0.6), length * 0.35, width * 0.55);
            g.lineWidth = width;
            g.beginPath();
            g.moveTo(x, y);
          }
        }
        g.stroke();
      };
      for (let i = 0; i < 11; i++) crack(rand() * s, rand() * s, rand() * 6.28, 180 + rand() * 260, 2.2);
    });
    ice.wrapS = ice.wrapT = THREE.RepeatWrapping;
    iceLook = veiled(new THREE.MeshPhongMaterial({ map: ice, specular: 0x9fc4d8, shininess: 70, transparent: true, opacity: 0.94 }));
    const ash = paint(256, (g, s) => {
      const image = g.createImageData(s, s);
      for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
        const d = Math.hypot(x / s - 0.5, y / s - 0.5) * 2;
        const n = World.fbm(x * 0.045, y * 0.045);
        const at = (y * s + x) * 4;
        const shade = 14 + 26 * World.noise(x * 0.31, y * 0.31);
        image.data.set([shade * 1.08, shade, shade * 0.94, 255 * World.smooth(1.02, 0.62, d + (n - 0.5) * 0.7) * 0.9], at);
      }
      g.putImageData(image, 0, 0);
    });
    ashLook = veiled(new THREE.MeshLambertMaterial({ map: ash, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    const haze = paint(128, (g, s) => {
      const soft = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      soft.addColorStop(0, "rgba(226,234,242,.62)");
      soft.addColorStop(0.55, "rgba(214,224,234,.34)");
      soft.addColorStop(1, "rgba(206,218,230,0)");
      g.fillStyle = soft;
      g.fillRect(0, 0, s, s);
    });
    const warm = paint(128, (g, s) => {
      const soft = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      soft.addColorStop(0, "rgb(255,150,50)");
      soft.addColorStop(0.4, "rgb(130,48,10)");
      soft.addColorStop(1, "rgb(0,0,0)");
      g.fillStyle = soft;
      g.fillRect(0, 0, s, s);
    });
    emberLook = new THREE.SpriteMaterial({ map: warm, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.45 });
    mistLook = new THREE.SpriteMaterial({ map: haze, transparent: true, depthWrite: false, opacity: 0.85 });
  }

  // ---------------------------------------------------------------- parçalar

  /** Hex'teki ağaç, köprü ya da duvar parçalarını saklar; geri getirir. */
  function hide(h, names, hidden = true) {
    const none = new THREE.Matrix4().makeScale(0, 0, 0);
    for (const { mesh, index, matrix, name, whole } of World.pieces.get(h) || []) {
      if (!names.test(name)) continue;
      if (whole) {
        mesh.visible = !hidden;
        continue;
      }
      mesh.setMatrixAt(index, hidden ? none : matrix);
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
  const TREES = /oak|birch|autumn|pine|palm|cactus|tree|mushroom|tuft|flower/;
  const BRIDGES = /bridge/;
  const WORKS = /rampart|gatehouse/;
  function model(name, tint = null, geometry = F.geometry(name)) {
    const mesh = new THREE.InstancedMesh(shareOf(geometry), World.materials.plain, 1);
    mesh.setMatrixAt(0, new THREE.Matrix4());
    if (tint) mesh.setColorAt(0, new THREE.Color(...tint));
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.userData.shared = true;
    return mesh;
  }
  function shareOf(source) {
    const geometry = new THREE.BufferGeometry();
    for (const [name, value] of Object.entries(source.attributes)) geometry.setAttribute(name, value);
    geometry.setIndex(source.index);
    geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.5, 0), 2);
    return geometry;
  }
  /** Zemine oturan leke. */
  function patch(h, size, material, lift) {
    const geometry = new THREE.PlaneGeometry(size, size, 10, 10).rotateX(-Math.PI / 2);
    const { position } = geometry.attributes;
    for (let i = 0; i < position.count; i++) position.setY(i, Math.max(WATER + 0.01, heightAt(hexX(h) + position.getX(i), hexZ(h) + position.getZ(i))) + lift);
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(hexX(h), 0, hexZ(h));
    mesh.receiveShadow = true;
    mesh.renderOrder = 0.7;
    mesh.userData.shared = true;
    return mesh;
  }
  function grass(h, dark) {
    const tone = new THREE.Color();
    for (const mesh of World.grassMeshes) {
      const { spots } = mesh.userData;
      if (!spots) continue;
      const kept = mesh.userData.tones = mesh.userData.tones || mesh.instanceColor.array.slice();
      let touched = false;
      spots.forEach(([x, z], i) => {
        if (Math.abs(x - hexX(h)) > 1 || Math.abs(z - hexZ(h)) > 0.95 || World.cellAt(x, z).join() !== `${E.col(h)},${E.row(h)}`) return;
        touched = true;
        if (dark) mesh.setColorAt(i, tone.setRGB(0.03, 0.026, 0.022));
        else mesh.setColorAt(i, tone.setRGB(kept[i * 3], kept[i * 3 + 1], kept[i * 3 + 2]));
      });
      if (touched) mesh.instanceColor.needsUpdate = true;
    }
  }

  // ---------------------------------------------------------------- giydir, soy

  const HEX = new THREE.CylinderGeometry(1.03, 1.0, 0.07, 6).rotateY(Math.PI / 6);
  function dress(h, letter) {
    looks();
    const base = E.BASE[h];
    const [x, z] = [hexX(h), hexZ(h)];
    const rand = seeded(h * 97 + 13);
    const group = new THREE.Group();
    if (letter === "i") {
      const slab = new THREE.Mesh(iceSlab(h), iceLook);
      slab.position.set(x, WATER + 0.0, z);
      slab.receiveShadow = true;
      slab.userData.shared = true;
      slab.renderOrder = 1.5;
      group.add(slab);
      hide(h, /boat|lily|reeds/);
    } else if (letter === "e") {
      hide(h, TREES);
      grass(h, true);
      group.add(patch(h, 2.5, ashLook, 0.02));
      for (let i = 0; i < 5; i++) {
        const stump = model(i % 2 ? "deadtree" : "ashtree", [0.1, 0.09, 0.085]);
        const [a, d] = [i * 1.256 + rand() * 0.6, 0.45 + rand() * 0.38];
        const [px, pz] = [x + Math.cos(a) * d, z + Math.sin(a) * d];
        stump.position.set(px, heightAt(px, pz) - 0.03, pz);
        stump.rotation.y = rand() * 6.28;
        stump.scale.setScalar((0.42 + rand() * 0.3) * (Math.sin(a) > 0.3 ? 0.7 : 1));
        group.add(stump);
      }
    } else if (base === "b" && "wd".includes(letter)) {
      const old = (World.pieces.get(h) || []).find((piece) => BRIDGES.test(piece.name));
      hide(h, BRIDGES);
      if (old) {
        // Çöken göz suya yan yatar.
        const wreck = model("", [0.5, 0.46, 0.42], old.mesh.geometry);
        wreck.position.set(x, -0.30, z);
        wreck.rotation.set(0.16 + rand() * 0.14, (rand() - 0.5) * 0.5, (rand() < 0.5 ? -1 : 1) * (0.24 + rand() * 0.16));
        group.add(wreck);
      }
    } else if (letter === "n") {
      const old = (World.pieces.get(h) || []).find((piece) => WORKS.test(piece.name));
      hide(h, WORKS);
      World.reshape(h, "n");
      const ruin = model(base === "q" ? "gate_broken" : "rubble");
      if (base === "q" && old) ruin.applyMatrix4(old.matrix);
      ruin.position.set(x, heightAt(x, z) - 0.02, z);
      group.add(ruin);
    } else if (letter === "o") {
      hide(h, TREES);
      for (let i = 0; i < 4; i++) {
        const rock = model("barrier");
        const a = i * 1.57 + rand();
        rock.position.set(x + Math.cos(a) * 0.45 * (i ? 1 : 0), heightAt(x, z) - 0.12, z + Math.sin(a) * 0.45 * (i ? 1 : 0));
        rock.rotation.y = rand() * 6.28;
        rock.scale.setScalar(i ? 0.72 + rand() * 0.3 : 1.2);
        group.add(rock);
      }
    }
    group.userData.hex = h;
    world.add(group);
    dressed.set(h, { letter, group });
  }
  /** Buz plakası: komşu plakalarla dikişsiz görünsün diye doku dünya konumuna göre dağılır. */
  function iceSlab(h) {
    const geometry = HEX.clone();
    const { position, uv } = geometry.attributes;
    for (let i = 0; i < position.count; i++) uv.setXY(i, (hexX(h) + position.getX(i)) * 0.21, (hexZ(h) + position.getZ(i)) * 0.21);
    return geometry;
  }
  function undress(h) {
    const kept = dressed.get(h);
    if (!kept) return;
    world.remove(kept.group);
    kept.group.traverse((object) => { if (object.isInstancedMesh) object.dispose(); });
    dressed.delete(h);
    const { letter } = kept;
    if (letter === "e" || letter === "o") hide(h, TREES, false);
    if (letter === "e") grass(h, false);
    if (letter === "i") hide(h, /boat|lily|reeds/, false);
    if (E.BASE[h] === "b") hide(h, BRIDGES, false);
    if (letter === "n") {
      hide(h, WORKS, false);
      World.reshape(h, E.BASE[h]);
    }
  }

  // ---------------------------------------------------------------- eşitleme

  const mists = new Map();
  const glows = new Map();
  function attach(group) {
    world = group;
    dressed.clear();
    mists.clear();
    glows.clear();
    burning = [];
  }
  /** Ekrandaki izleri savaşın durumuna uydurur. */
  function sync(state) {
    if (!world) return;
    const land = state.land || {};
    for (const [h, { letter }] of [...dressed]) if (land[h] !== letter) undress(h);
    for (const [key, letter] of Object.entries(land)) if (!dressed.has(Number(key))) dress(Number(key), letter);
    burning = Object.keys(state.fires || {}).map(Number);
    for (const [h, sprite] of [...glows]) if (!burning.includes(h)) {
      world.remove(sprite);
      glows.delete(h);
    }
    for (const h of burning) {
      if (glows.has(h)) continue;
      looks();
      const sprite = new THREE.Sprite(emberLook);
      sprite.position.set(hexX(h), Math.max(WATER, heightAt(hexX(h), hexZ(h))) + 0.6, hexZ(h));
      sprite.scale.setScalar(3.4);
      world.add(sprite);
      glows.set(h, sprite);
    }
    const cover = state.mists || {};
    for (const [h, sprites] of [...mists]) if (!(cover[h] > state.turn)) {
      sprites.forEach((sprite) => world.remove(sprite));
      mists.delete(h);
    }
    for (const key of Object.keys(cover)) {
      const h = Number(key);
      if (mists.has(h) || cover[key] <= state.turn) continue;
      looks();
      mists.set(h, [0, 1, 2].map((i) => {
        const sprite = new THREE.Sprite(mistLook);
        const a = i * 2.1 + h;
        sprite.position.set(hexX(h) + Math.cos(a) * 0.4, Math.max(WATER, heightAt(hexX(h), hexZ(h))) + 0.45 + 0.2 * (i % 2), hexZ(h) + Math.sin(a) * 0.4);
        sprite.scale.set(2.3, 1.5, 1);
        sprite.userData.drift = a;
        sprite.renderOrder = 5;
        world.add(sprite);
        return sprite;
      }));
    }
  }
  function update(dt, time, onScreen) {
    if (emberLook) emberLook.opacity = 0.42 + 0.1 * Math.sin(time * 9) + 0.06 * Math.sin(time * 23);
    for (const [h, sprites] of mists) for (const sprite of sprites) sprite.position.x = hexX(h) + Math.cos(sprite.userData.drift) * 0.4 + 0.16 * Math.sin(time * 0.5 + sprite.userData.drift);
    clock -= dt;
    if (clock > 0 || !burning.length) return;
    clock = 0.075;
    const FX = window.VFX;
    const near = burning.filter(onScreen);
    const share = Math.min(1, 7 / Math.max(1, near.length));
    for (const h of near) {
      const foot = Math.max(WATER, heightAt(hexX(h), hexZ(h)));
      for (let i = 0; i < 4; i++) {
        if (Math.random() > share) continue;
        const [a, d] = [Math.random() * 6.28, 0.2 + Math.random() * 0.6];
        const at = new THREE.Vector3(hexX(h) + Math.cos(a) * d, foot + 0.15 + Math.random() * 0.55, hexZ(h) + Math.sin(a) * d);
        FX.emit({ at, count: 3, radius: 0.16, spread: 0.2, life: 0.85, size: [0.98, 0.1], tone: Math.random() < 0.4 ? 0xffb040 : 0xff5a14, gain: 1, lift: 1.6 });
        if (Math.random() < 0.1) FX.emit({ at, count: 1, spread: 0.6, life: 1.7, size: [0.05, 0.02], tone: 0xffb060, gain: 1.8, lift: 1.3 });
      }
      if (Math.random() < 0.4 * share) FX.emit({ at: new THREE.Vector3(hexX(h), foot + 0.9, hexZ(h)), count: 1, radius: 0.5, spread: 0.25, life: 3.0, size: [0.7, 2.4], tone: 0x1d1917, gain: 0.55, lift: 0.6, smoke: true });
    }
  }

  window.Scars = { attach, sync, update, get burning() { return burning; } };
})();
