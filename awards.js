// Başarımlar: savaş olaylarını izler, kazanılanı saklar ve ekranda gösterir.
(function () {
  "use strict";

  const E = window.Engine;
  const KEY = "wesnoth2-basarimlar";
  /** want: kaç kez olması gerektiği (sayaçlı başarımlar). */
  const LIST = {
    ilkkan: ["kilic", "İlk Kan", "Bir düşman birimi yok et."],
    zafer: ["bayrak", "Sancak Dikildi", "Bir savaşı kazan."],
    zorzafer: ["kalkan", "Demirden Sınav", "Zor seviyede bir savaşı kazan."],
    hizli: ["guc", "Yıldırım Harekâtı", "10 tur dolmadan kazan."],
    kayipsiz: ["kalp", "Tek Mezar Bile Yok", "Hiç birim kaybetmeden kazan."],
    kalabalik: ["insanlar", "Meydan Savaşı", "Dört ya da daha çok ordunun olduğu bir savaşı kazan."],
    herordu: ["human", "Sekiz Sancak", "Sekiz ayrı orduyla birer savaş kazan.", 8],
    yuzdusman: ["kurukafa", "Yüz Düşman", "Toplam 100 düşman birimi yok et.", 100],
    binhasar: ["orc", "On Bin Yara", "Toplam 10.000 hasar ver.", 10000],
    onder: ["tac", "Taç Avcısı", "10 düşman önderini devir.", 10],
    gece: ["ay", "Gece Baskını", "Gece vakti bir önderi devir."],
    usta: ["star", "Usta Asker", "Bir birimi 3. seviyeye çıkar."],
    ordu3: ["birlik", "Gaziler Bölüğü", "Sahada aynı anda üç tane 3. seviye birimin olsun."],
    yadigar: ["sandik", "Define Kokusu", "10 yadigâr bul.", 10],
    koyler: ["koy", "Toprak Ağası", "Aynı anda 15 köyün olsun."],
    tas: ["goz", "Göz Göze", "Bir birimin taşa döndüğünü gör."],
    pusu: ["elf", "Ağaçların Arasından", "Düşman senin pusuna düşsün."],
    kilpayi: ["kalp", "Kıl Payı", "1 canı kalan bir birimin düşmanını öldürsün."],
    koca: ["canavar", "Dev Avcısı", "Dev bir canavarı yok et."],
    guc: ["gunes", "Önderin Sözü", "Önder güçlerini 25 kez kullan.", 25],
    sancaksonu: ["kitap", "Üç Sancak", "\"Üç Sancak\" senaryosunu bitir."],
    tacsonu: ["undead", "Kara Taç", "\"Kara Taç\" senaryosunu bitir."],
    orksonu: ["orc", "Sürünün Anası", "Ork senaryosunu bitir."],
    cucesonu: ["dwarf", "Dağın Çocukları", "Cüce senaryosunu bitir."],
    zindan: ["kapi", "Dipten Dönen", "Zindan Seferi'nde en dipteki devi yen."],
    av: ["canavar", "Üç Post", "Canavar Avı'nda üç ayrı dev avla.", 3],
    besdev: ["canavar", "Beş Post", "Canavar Avı'nda beş devin her birini avla.", 5],
    tepe: ["harita", "Tepenin Sahibi", "Tepeyi Tut savaşını kazan."],
    bayrak: ["bayrak", "Eli Çabuk", "Bayrak Kapmaca'yı kazan."],
    son: ["birlik", "Son Kalan", "Son Kalan savaşını kazan."],
    buyucu: ["kitap", "Kitap Kurdu", "Savaşlarda 20 büyü yap.", 20],
    gedik: ["kale", "Gedik", "Bir suru ya da kapıyı yık."],
    kaptan: ["sandik", "Kaptan", "Bir gemi kur."],
    destan: ["kupa", "Destan Olan", "Bir askerin üç yiğitlik nişanı taşısın."],
    mimar: ["koy", "Taş Üstüne Taş", "Köylerine 15 yapı kur.", 15],
    gokbilge: ["yildiz", "Gök Bilgesi", "Beş gök olayının hepsini yaşa.", 5],
    kanliay: ["ay", "Kanlı Ayın Altında", "Kanlı Ay sürerken beş düşman devir.", 5],
  };
  const ENDINGS = { sancak: "sancaksonu", tac: "tacsonu", kulsuru: "orksonu", daginalti: "cucesonu" };

  const load = () => window.Game.read(KEY, { got: {}, count: {}, won: [] });
  function earn(id, book) {
    if (book.got[id]) return;
    book.got[id] = Date.now();
    const [icon, name, note] = LIST[id];
    const card = document.createElement("div");
    card.className = "odul levha";
    card.innerHTML = `<i>${window.Icon.svg(icon)}</i><div><small>Başarım</small><b>${name}</b><span>${note}</span></div>`;
    waiting.push(card);
    if (!showing) showNext();
  }
  // Kartlar sol altta tek tek belirir; savaş sonu penceresinin üstüne yığılmaz.
  const waiting = [];
  let showing = false;
  function showNext() {
    const card = waiting.shift();
    showing = Boolean(card);
    if (!card) return;
    document.getElementById("odul").appendChild(card);
    window.Sound.play("levelup");
    setTimeout(() => {
      card.remove();
      showNext();
    }, waiting.length ? 2600 : 4800);
  }
  function count(id, amount, book) {
    book.count[id] = (book.count[id] || 0) + amount;
    if (book.count[id] >= LIST[id][3]) earn(id, book);
  }

  /** Oynayan insan değilse, tekrar izleniyorsa ya da eğitimdeyse hiçbir şey sayılmaz. */
  const off = () => window.Game.replay || window.Tutorial?.active || !window.Game.state.sides.some((side) => side.controller === "human");

  function see(event) {
    if (off()) return;
    const { state } = window.Game;
    const mine = (side) => state.sides[side]?.controller === "human";
    const book = load();
    if (event.type === "attack") {
      const hurt = event.strikes.filter((s) => s.by === (mine(event.side) ? event.attacker : event.defender)).reduce((sum, s) => sum + s.dmg, 0);
      const involved = mine(event.side) || state.units.some((u) => u.id === event.defender && mine(u.side)) || (event.loser && mine(event.loser.side));
      if (involved && hurt) count("binhasar", hurt, book);
      const winnerId = event.dead === event.defender ? event.attacker : event.defender;
      const winner = event.dead !== null ? E.unitById(state, winnerId) : null;
      if (winner && mine(winner.side) && !mine(event.loser.side)) {
        earn("ilkkan", book);
        count("yuzdusman", 1, book);
        if (winner.hp === 1) earn("kilpayi", book);
        if (window.Nizam.omenAt(state) === "kanli") count("kanliay", 1, book);
        if (event.loser.leader) {
          count("onder", 1, book);
          if (E.todAt(state.turn).bonus < 0) earn("gece", book);
        }
        if (E.TYPES[event.loser.type].race === "monster") earn("koca", book);
      }
      if (event.petrified && involved) earn("tas", book);
    } else if (event.type === "levelup") {
      const unit = E.unitById(state, event.id);
      if (unit && mine(unit.side)) {
        if (unit.level >= 3) earn("usta", book);
        if (state.units.filter((u) => mine(u.side) && u.level >= 3 && !u.leader).length >= 3) earn("ordu3", book);
      }
    } else if (event.type === "chest" && !["gold", "yildiz"].includes(event.relic)) {
      const unit = E.unitById(state, event.id);
      if (unit && mine(unit.side)) count("yadigar", 1, book);
    } else if (event.type === "power" && mine(event.side)) count("guc", 1, book);
    else if (event.type === "cast" && mine(event.side)) count("buyucu", 1, book);
    else if (event.type === "build" && mine(event.side)) count("mimar", 1, book);
    else if (event.type === "honor") {
      const unit = E.unitById(state, event.id);
      if (unit && mine(unit.side) && unit.honors.length >= 3) earn("destan", book);
    } else if (event.type === "omen") {
      book.sky = [...new Set([...(book.sky || []), event.omen])];
      book.count.gokbilge = book.sky.length;
      if (book.sky.length >= LIST.gokbilge[3]) earn("gokbilge", book);
    }
    else if (event.type === "wreck" && event.broke && "qt".includes(event.letter)) {
      const unit = E.unitById(state, event.id);
      if (unit && mine(unit.side)) earn("gedik", book);
    } else if (event.type === "recruit") {
      const unit = E.unitById(state, event.id);
      if (unit && mine(unit.side) && ["transport", "warship"].includes(unit.type)) earn("kaptan", book);
    } else if (event.type === "move") {
      if (event.ambushed && !mine(event.side)) earn("pusu", book);
      if (event.captured && mine(event.side) && Object.values(state.villages).filter((owner) => owner === event.side).length >= 15) earn("koyler", book);
    }
    window.Game.write(KEY, book);
  }

  function finish(won) {
    if (off() || !won) return;
    const { state } = window.Game;
    const book = load();
    const me = state.sides.findIndex((side) => side.controller === "human");
    earn("zafer", book);
    if (state.difficulty === "zor") earn("zorzafer", book);
    if (window.Game.turnNumber() < 10) earn("hizli", book);
    if (!E.statsOf(state, me).losses) earn("kayipsiz", book);
    if (state.sides.length >= 4) earn("kalabalik", book);
    if (Object.keys(E.FACTIONS).includes(state.sides[me].faction) && !book.won.includes(state.sides[me].faction)) book.won.push(state.sides[me].faction);
    if (state.mode?.kind === "av") {
      book.hunted = [...new Set([...(book.hunted || []), state.mode.beast])];
      book.count.av = book.hunted.length;
      book.count.besdev = book.hunted.length;
      if (book.hunted.length >= 3) earn("av", book);
      if (book.hunted.length >= 5) earn("besdev", book);
    } else if (LIST[state.mode?.kind]) earn(state.mode.kind, book);
    if (state.dungeon && state.sides[1].boss) earn("zindan", book);
    book.count.herordu = book.won.length;
    if (book.won.length >= 8) earn("herordu", book);
    if (state.campaign && !state.campaign.custom && !window.Game.campaignOf(state.campaign.id).scenarios[state.campaign.at].next) earn(ENDINGS[state.campaign.id], book);
    window.Game.write(KEY, book);
  }

  function open() {
    const G = window.Game;
    const book = load();
    const done = Object.keys(LIST).filter((id) => book.got[id]).length;
    G.openWindow(`<h2>Başarımlar</h2><p>${done}/${Object.keys(LIST).length} kazanıldı.</p>
      <div class="basarimlar">${Object.entries(LIST).map(([id, [icon, name, note, want]]) => `<div class="${book.got[id] ? "var" : ""}"><i>${window.Icon.svg(icon)}</i><div><b>${name}</b><span>${note}</span>${want && !book.got[id] ? `<div class="cubuk" style="--r:#8a2416"><div style="width:${Math.min(100, (book.count[id] || 0) / want * 100)}%"></div><span>${Math.min(want, book.count[id] || 0)}/${want}</span></div>` : ""}</div></div>`).join("")}</div>
      <div class="eylemler"><button class="ana" id="o-geri">Tamam</button></div>`, true);
    G.on("#o-geri", G.closeWindow);
    G.setEscape(G.closeWindow);
  }

  window.Awards = { see, finish, window: open, LIST };
})();
