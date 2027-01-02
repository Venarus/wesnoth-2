// Adim adim egitim: her adim bir sey ister, yapilinca sonrakine gecer.
(function () {
  "use strict";

  const E = window.Engine;
  const V = window.View;
  const box = () => document.getElementById("egitim");
  let step = 0;
  let camera = null;
  let powerAt = 0;
  let timer = null;

  const mine = (s) => s.units.filter((u) => u.side === 0);
  const STEPS = [
    { title: "Kamera", text: "Haritayı sürükle ya da <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> ile kaydır. Tekerlekle yaklaş, sağ tuşla sürükleyip döndür.",
      done: () => Math.abs(V.cam.wantX - camera.x) + Math.abs(V.cam.wantZ - camera.z) > 2 || Math.abs(V.cam.wantDist - camera.dist) > 2 },
    { title: "Önderin", text: "Taçlı birim senin önderin. O ölürse savaş biter. Üstüne tıkla.", start: () => V.focus(E.leaderOf(Game.state, 0).hex), done: (s) => Game.selected === E.leaderOf(s, 0)?.id },
    { title: "Asker topla", text: "Önderin iç kalede. <kbd>R</kbd> tuşuna bas ya da alttaki <b>Asker</b> düğmesine tıkla. En az üç asker al: mızrakçı düşmanı durdurur, okçu uzaktan vurur.", done: (s) => mine(s).length >= 4 },
    { title: "Turu bitir", text: "Yeni askerler bu tur yürüyemez. <b>Turu Bitir</b> düğmesine ya da <kbd>Boşluk</kbd> tuşuna bas.", done: (s) => s.turn >= 2 && s.side === 0 && !Game.busy },
    { title: "Köy al", text: "Köyler altın verir ve yaralıları iyileştirir. Bir askerine tıkla, aydınlanan hex'lerden köye en yakın olana yürü. Bir köyü ele geçir.", done: (s) => E.economy(s, 0).villages >= 1 },
    { title: "Tehlikeyi gör", text: "Yakında bir ork belirdi! <kbd>T</kbd> tuşuna bas: turuncu yerler, düşmanın gelecek tur vurabileceği hex'lerdir.",
      start: () => {
        const s = Game.state;
        const hero = mine(s).filter((u) => !u.leader)[0] || E.leaderOf(s, 0);
        const spot = E.HEXES.filter((h) => !E.unitAt(s, h) && "gr".includes(E.MAP[h])).sort((a, b) => Math.abs(E.distance(a, hero.hex) - 3) - Math.abs(E.distance(b, hero.hex) - 3))[0];
        const orc = E.createUnit(s, "grunt", 1, spot);
        orc.hp = 22;
        V.resync();
        V.focus(spot);
        Game.refresh();
      },
      done: () => Game.threatOn },
    { title: "Saldır", text: "Askerini seç, kırmızı çerçeveli düşmana tıkla. Pencere sana isabet şansını ve olası sonuçları gösterir. Yetişemiyorsan yaklaş ve turu bitir.", done: (s) => s.stats[0].damage > 0 },
    { title: "Arazi ve saat", text: "Vurulma şansın durduğun yere bağlı: ovada %60, ormanda %50, kalede %40. İnsanlar gündüz, orklar gece %25 fazla vurur. Üstteki gün çizelgesine bak.", button: "Anladım" },
    { title: "Savunmaya geç", text: "Bir askerini seç, <kbd>H</kbd> tuşuna ya da alttaki <b>Savun</b> düğmesine bas. Saldırmaktan vazgeçer, sıradaki turuna kadar %20 az hasar alır. Atlıların hücumu da ona iki kat vurmaz.", done: (s) => mine(s).some((u) => u.brace) },
    { title: "Önder gücü", text: "<kbd>P</kbd> tuşu önderinin özel gücünü kullanır. Seninki <b>Sancak Çağrısı</b>: yakındaki askerler bu tur %25 fazla vurur. Dene! Henüz dolmadıysa bir tur bekle.",
      start: () => { powerAt = Game.state.sides[0].powerReady; }, done: (s) => s.sides[0].powerReady !== powerAt },
    { title: "Artık komutansın", text: "Bundan sonrası senin. Nehrin karşısındaki ork reisini öldürürsen eğitim biter. İstediğin zaman menüden çıkabilirsin.", button: "Savaşa Devam" },
  ];

  const Tutorial = {
    active: false,

    async start() {
      Tutorial.stop();
      await Game.enterGame(E.newGame({
        map: { id: "egitim", name: "Eğitim Alanı", theme: "yaz", w: 25, h: 17, seed: 14, forest: 0.2, rock: 0.16, keep: [0.16, 0.5], villages: [[0.26, 0.36], [0.28, 0.7]], design: [
          ["nehir", 1.4, [[0.54, -0.05], [0.48, 0.24], [0.5, 0.5]], { deep: 0.3 }], ["orman", 2.0, [[0.3, 0.14], [0.36, 0.2]]], ["tepe", 1.6, [[0.34, 0.8]]], ["yol", 0, ["kale", "orta"]]] }, difficulty: "kolay", omens: false, weather: false, relics: false,
        sides: [{ faction: "human", controller: "human", gold: 110 }, { faction: "orc", controller: "ai", gold: 24 }],
      }));
      Tutorial.active = true;
      step = 0;
      begin();
      timer = setInterval(() => Tutorial.tick(), 250);
    },

    tick() {
      if (!Tutorial.active || !Game.playing) return;
      if (STEPS[step]?.done?.(Game.state)) advance();
    },

    stop() {
      Tutorial.active = false;
      clearInterval(timer);
      box().hidden = true;
    },

    finish(won) {
      Tutorial.stop();
      Game.openWindow(`<h2>${won ? "Eğitim tamam, komutan!" : "Önderin düştü"}</h2><p>${won ? "Taşköprü senaryosu seni bekliyor. Aynı köprü, bu sefer gerçek düşmanlarla." : "Olur öyle. Önderini öne sürmemeyi böyle öğreniriz."}</p>
        <div class="eylemler"><button id="e-menu">Ana Menü</button><button class="ana" id="e-git">${won ? "Senaryoya Başla" : "Yeniden Dene"}</button></div>`);
      Game.on("#e-menu", Game.leave);
      Game.on("#e-git", () => (won ? Game.startScenario("sancak", "kopru") : Tutorial.start()));
    },
  };

  function begin() {
    const now = STEPS[step];
    camera = { x: V.cam.wantX, z: V.cam.wantZ, dist: V.cam.wantDist };
    now.start?.();
    box().hidden = false;
    box().innerHTML = `<small>${step + 1}/${STEPS.length}</small><h3>${now.title}</h3><p>${now.text}</p>${now.button ? `<button class="ana">${now.button}</button>` : ""}`;
    box().querySelector("button")?.addEventListener("click", advance);
  }

  function advance() {
    window.Sound.play("capture");
    step += 1;
    if (step < STEPS.length) begin();
    else box().hidden = true;
  }

  window.Tutorial = Tutorial;
})();
