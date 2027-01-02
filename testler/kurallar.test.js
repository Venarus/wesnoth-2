// Kural motorunun denetimi: npm test
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./yukle.js");

const { Engine: E, Nizam, Campaigns, Hero, Conquest, Daily, Dungeon } = load(["data.js", "engine.js", "saha.js", "nizam.js", "ai.js", "campaign.js", "campaign2.js", "kahraman.js", "zindan.js", "fetih.js", "gunluk.js"]);
const game = (extra = {}) => E.newGame({
  map: { id: "taskopru" }, seed: 5, relics: false, weather: false,
  sides: [{ faction: "human", controller: "human" }, { faction: "elf", controller: "remote" }], ...extra,
});
const refused = (state, action, reason) => {
  const before = JSON.stringify(state);
  assert.match(E.problem(state, action), reason);
  assert.throws(() => E.apply(state, action), reason);
  assert.equal(JSON.stringify(state), before, "reddedilen hamle durumu değiştirmemeli");
};
/** Önderleri yan yana getirir. */
function duel() {
  const s = game();
  const [me, foe] = [E.leaderOf(s, 0), E.leaderOf(s, 1)];
  foe.hex = E.near(me.hex)[0];
  return { s, me, foe };
}

test("uzaktan ve ikinci kez saldırı reddedilir", () => {
  const far = game();
  refused(far, { type: "attack", id: E.leaderOf(far, 0).id, hex: E.leaderOf(far, 0).hex, target: E.leaderOf(far, 1).id, weapon: 0 }, /bitişik değil/);
  const { s, me, foe } = duel();
  foe.hp = foe.maxHp = 400;
  me.hp = me.maxHp = 400;
  const action = { type: "attack", id: me.id, hex: me.hex, target: foe.id, weapon: 0 };
  assert.equal(E.problem(s, action), "");
  E.apply(s, action);
  refused(s, action, /bu tur saldırdı/);
});

test("olmayan silah ve dost hedef reddedilir", () => {
  const { s, me } = duel();
  const foe = E.leaderOf(s, 1);
  for (const weapon of [9, -1, 0.5, "0", null, undefined]) refused(s, { type: "attack", id: me.id, hex: me.hex, target: foe.id, weapon }, /silah yok/);
  refused(s, { type: "attack", id: me.id, hex: me.hex, target: me.id, weapon: 0 }, /düşman değil/);
});

test("rakibin birimi oynatılamaz", () => {
  const s = game();
  const foe = E.leaderOf(s, 1);
  foe.moves = foe.mp;
  refused(s, { type: "move", id: foe.id, hex: E.near(foe.hex)[0] }, /senin değil/);
});

test("yalnız ordunun askerleri, yalnız kaleye ve parayla toplanır", () => {
  const s = game();
  s.sides[0].gold = 1000;
  const [hex] = E.castleHexes(s, 0);
  for (const unit of ["elderdragon", "grunt", "constructor", "__proto__", undefined]) refused(s, { type: "recruit", unit, hex }, /orduna katılamaz/);
  refused(s, { type: "recruit", unit: "spearman", hex: E.leaderOf(s, 1).hex }, /boş yer yok/);
  refused(s, { type: "recruit", veteran: 0, hex }, /gazi yok/);
  s.sides[0].gold = 3;
  refused(s, { type: "recruit", unit: "spearman", hex }, /Altın yetmiyor/);
});

test("bozuk hamleler reddedilir", () => {
  const s = game();
  for (const action of [null, 5, "end", {}, { type: "hile" }]) assert.notEqual(E.problem(s, action), "");
  for (const hex of [-1, 1e9, "5", null, undefined, NaN]) assert.notEqual(E.problem(s, { type: "move", id: E.leaderOf(s, 0).id, hex }), "");
});

test("bilgisayar pusudaki birimi bilmez, ama ona çarpabilir", () => {
  let tried = 0;
  for (let seed = 1; seed <= 25; seed++) {
    const s = E.newGame({ map: { id: "sariorman" }, seed, relics: false, weather: false, powers: false,
      sides: [{ faction: "elf", controller: "human", gold: 0 }, { faction: "orc", controller: "ai", gold: -500 }] });
    const spots = E.HEXES.filter((h) => E.MAP[h] === "f" && E.near(h).length === 6 && E.distance(h, E.leaderOf(s, 1).hex) > 6);
    const spot = spots[seed * 7 % spots.length];
    const from = E.HEXES.find((h) => E.distance(h, spot) === 3 && "gfr".includes(E.MAP[h]) && !E.unitAt(s, h));
    if (from === undefined) continue;
    const hidden = E.createUnit(s, "elfranger", 0, spot);
    hidden.hp = 8;
    E.createUnit(s, "grunt", 1, from);
    E.apply(s, { type: "end" });
    if (!E.isHidden(s, hidden)) continue;
    tried += 1;
    const action = E.aiAction(s);
    assert.notEqual(action.target, hidden.id, `tohum ${seed}`);
  }
  assert.ok(tried > 10);
  const s = E.newGame({ map: { id: "sariorman" }, seed: 3, relics: false, weather: false, sides: [{ faction: "orc", controller: "ai" }, { faction: "elf", controller: "human" }] });
  const spot = E.HEXES.find((h) => E.MAP[h] === "f" && E.near(h).every((n) => "gfr".includes(E.MAP[n]) && !E.unitAt(s, n)) && E.near(h).length === 6);
  const hidden = E.createUnit(s, "elfranger", 1, spot);
  const start = E.HEXES.find((h) => E.distance(h, spot) === 2 && "gfr".includes(E.MAP[h]) && !E.unitAt(s, h));
  const orc = E.createUnit(s, "grunt", 0, start);
  orc.moves = 5;
  assert.ok(E.isHidden(s, hidden));
  const [event] = E.apply(s, { type: "move", id: orc.id, hex: spot });
  assert.ok(event.ambushed);
  assert.notEqual(orc.hex, spot);
  assert.equal(orc.moves, 0);
});

test("bilgisayarın her hamlesi kurala uyar, iki yanda da aynı sonucu verir", () => {
  const factions = Object.keys(E.FACTIONS);
  factions.forEach((faction, i) => {
    const s = E.newGame({ map: { id: Object.keys(E.MAPS)[i] }, seed: 40 + i, fog: i % 2 === 0, sides: [{ faction, controller: "ai" }, { faction: factions[(i + 3) % 8], controller: "ai" }] });
    const copy = JSON.parse(JSON.stringify(s));
    for (let step = 0; step < 500 && s.winner === null; step++) {
      const action = E.aiAction(s);
      copy.seed = s.seed;
      copy.aiDone = s.aiDone.slice();
      assert.equal(E.problem(s, action), "", JSON.stringify(action));
      for (const side of [s, copy]) for (const event of E.apply(side, action)) if (event.type === "advance") E.advance(side, event.id);
      assert.equal(JSON.stringify(copy), JSON.stringify(s));
    }
  });
});

test("senaryolardaki birimler ve sonraki bölümler var", () => {
  for (const campaign of Campaigns) for (const [key, s] of Object.entries(campaign.scenarios)) {
    const armies = [s.enemy, ...(s.extra || [])];
    for (const type of [s.image, ...(s.gifts || []), ...Object.values(s.giftsIf || {}).flat(), ...armies.flatMap((a) => [...(a.garrison || []), ...(a.recruits || []), ...(a.leader ? [a.leader] : [])]), ...(s.waves || []).flatMap((w) => w.units)]) assert.ok(E.TYPES[type], `${key}: ${type}`);
    for (const line of [...s.intro, ...s.outro, ...Object.values(s.events).flat(), ...Object.values(s.endings || {}).flat()]) {
      assert.ok(E.TYPES[line.type], `${key}: ${line.type}`);
      assert.ok(line.side <= armies.length, `${key}: konuşanın ordusu yok`);
    }
    // Harita kurulur, kaleler birbirinden ayrıdır ve ordular önderleriyle yerine oturur.
    const state = E.newGame({ map: s.map, seed: 3, goal: { ...s.goal }, campaign: { id: campaign.id, at: key }, script: (s.waves || []).map((w) => ({ ...w })),
      sides: [{ faction: campaign.faction, controller: "human", team: 0 }, ...armies.map((a) => ({ faction: a.faction, leader: a.leader, controller: "ai", team: a.friend ? 0 : 1, at: a.at, ...(a.keep !== undefined ? { keep: a.keep } : {}) }))] });
    const spots = state.units.map((u) => u.hex);
    assert.ok(spots.every((h) => h !== undefined && E.MAP[h] !== undefined), `${key}: önderin yeri yok`);
    assert.equal(new Set(spots).size, spots.length, `${key}: iki önder aynı yerde`);
    if (state.goal.zone) assert.ok(state.goal.zone.length >= 3, `${key}: hedef bölgesi`);
    for (const next of typeof s.next === "object" ? s.next.options.map((o) => o.next) : [s.next]) if (next) assert.ok(campaign.scenarios[next], `${key} -> ${next}`);
  }
});

test("sürü, taşa çevirme ve çözülme", () => {
  const { s, me, foe } = duel();
  const bat = E.createUnit(s, "bat", 0, E.near(foe.hex).find((h) => !E.unitAt(s, h) && !"dm".includes(E.MAP[h])));
  bat.hp = Math.round(bat.maxHp / 3);
  const [option] = E.attackOptions(s, bat, bat.hex, foe);
  assert.equal(option.sim.a.num, 1);
  const spot = E.near(foe.hex).find((h) => !E.unitAt(s, h) && !"dml".includes(E.MAP[h]));
  const stone = E.createUnit(s, "basilisk", 0, spot);
  Object.assign(stone, { moves: 5, attacksLeft: 1, hp: 500, maxHp: 500 });
  const victim = E.createUnit(s, "elffighter", 1, E.near(stone.hex).find((h) => !E.unitAt(s, h) && !"dml".includes(E.MAP[h])));
  victim.hp = victim.maxHp = 200;
  let event = null;
  for (let i = 0; i < 40 && !event?.petrified; i++) {
    stone.attacksLeft = 1;
    [event] = E.apply(s, { type: "attack", id: stone.id, hex: stone.hex, target: victim.id, weapon: 1 });
  }
  assert.ok(event.petrified);
  assert.equal(s.statues.length, 1);
  assert.equal(E.unitById(s, victim.id), undefined);
  assert.ok(!E.reach(s, me, 9).has(victim.hex), "heykelin içinden geçilmez");
  s.units = s.units.filter((u) => u !== stone);
  E.createUnit(s, "elfdruid", 1, E.near(victim.hex).find((h) => !E.unitAt(s, h) && !"dml".includes(E.MAP[h])));
  const [turn] = E.apply(s, { type: "end" });
  assert.deepEqual([...turn.freed], [victim.id]);
  assert.equal(s.statues.length, 0);
});

test("ışınlanma yalnız kendi köyleri arasında", () => {
  const s = game();
  const villages = Object.keys(s.villages).map(Number);
  const far = villages.reduce((a, b) => (E.distance(villages[0], b) > E.distance(villages[0], a) ? b : a));
  const mage = E.createUnit(s, "silvermage", 0, villages[0]);
  mage.moves = mage.mp;
  assert.ok(!E.reach(s, mage).has(far));
  s.villages[villages[0]] = s.villages[far] = 0;
  assert.ok(E.reach(s, mage).get(far)?.stop);
  E.apply(s, { type: "move", id: mage.id, hex: far });
  assert.equal(mage.hex, far);
});

test("gece yürüyen ve köye karışan görünmez, leşle beslenen büyür, sadık bakım istemez", () => {
  const s = game({ firstTurn: 5 });
  const open = E.HEXES.find((h) => E.MAP[h] === "g" && E.near(h).every((n) => !E.unitAt(s, n)));
  const gaunt = E.createUnit(s, "nightgaunt", 1, open);
  assert.ok(E.isHidden(s, gaunt));
  s.turn = 2;
  assert.ok(!E.isHidden(s, gaunt));
  const blade = E.createUnit(s, "shadowblade", 1, Number(Object.keys(s.villages)[3]));
  assert.ok(E.isHidden(s, blade));
  const before = E.economy(s, 0).upkeep;
  E.spawn(s, "swordsman", 0, E.leaderOf(s, 0).hex, { loyal: true });
  assert.equal(E.economy(s, 0).upkeep, before);
  E.spawn(s, "swordsman", 0, E.leaderOf(s, 0).hex);
  assert.equal(E.economy(s, 0).upkeep, before + 2);
  const ghast = E.spawn(s, "ghast", 0, E.leaderOf(s, 0).hex);
  const prey = E.spawn(s, "spearman", 1, ghast.hex);
  prey.hex = E.near(ghast.hex).find((h) => !E.unitAt(s, h) || E.unitAt(s, h) === prey);
  prey.hp = 1;
  Object.assign(ghast, { attacksLeft: 1, hp: 60 });
  const top = ghast.maxHp;
  for (let i = 0; i < 10 && E.unitById(s, prey.id); i++) {
    ghast.attacksLeft = 1;
    E.apply(s, { type: "attack", id: ghast.id, hex: ghast.hex, target: prey.id, weapon: 0 });
  }
  assert.equal(ghast.maxHp, top + 1);
});

test("kara örtü gezdikçe açılır ve bilinmeyen yere hamle yapılamaz", () => {
  const s = game({ shroud: true });
  const known = () => E.HEXES.filter((h) => E.isKnown(s, 0, h)).length;
  const first = known();
  assert.ok(first > 10 && first < E.HEXES.length / 2);
  const rider = E.spawn(s, "cavalry", 0, E.leaderOf(s, 0).hex);
  rider.moves = rider.mp;
  const far = E.HEXES.find((h) => !E.isKnown(s, 0, h));
  assert.notEqual(E.problem(s, { type: "move", id: rider.id, hex: far }), "");
  const [goal] = [...E.reach(s, rider, rider.moves, 0)].filter(([, info]) => info.stop).sort((a, b) => E.distance(b[0], rider.hex) - E.distance(a[0], rider.hex))[0];
  E.apply(s, { type: "move", id: rider.id, hex: goal });
  assert.ok(known() > first);
});

test("tur sınırı, takviye ve müttefikli senaryonun bitişi", () => {
  const sides = [{ faction: "human", controller: "human", team: 0 }, { faction: "orc", controller: "ai", team: 1 }, { faction: "elf", controller: "ai", team: 0 }];
  const map = E.crowdMap({ players: 3, seed: 8 });
  const s = E.newGame({ map, seed: 2, campaign: { id: "x", at: "y" }, sides, goal: { type: "leader", limit: 3 }, script: [{ turn: 2, side: 0, units: ["grunt", "troll"] }] });
  const seen = [];
  while (s.winner === null) seen.push(...E.apply(s, { type: "end" }));
  assert.equal(seen.filter((e) => e.type === "arrive").length, 1);
  assert.ok(s.units.find((u) => u.type === "troll").traits.includes("loyal"));
  assert.equal(s.winReason, "time");
  assert.equal(s.winner, 1);
  const t = E.newGame({ map, seed: 2, campaign: { id: "x", at: "y" }, sides });
  const [orc, elf] = [E.leaderOf(t, 1), E.leaderOf(t, 2)];
  orc.hp = 1;
  elf.hex = E.near(orc.hex)[0];
  t.side = 2;
  for (let i = 0; i < 12 && t.winner === null; i++) {
    elf.attacksLeft = 1;
    E.apply(t, { type: "attack", id: elf.id, hex: elf.hex, target: orc.id, weapon: 0 });
  }
  assert.equal(t.winner, 0, "müttefik bitirse de zafer oyuncunundur");
});

test("bütün hazır haritalarda ordular birbirine yürüyebilir, iki yan eşittir", () => {
  for (const id of Object.keys(E.MAPS)) {
    const s = E.newGame({ map: { id }, seed: 1, relics: false, sides: [{ faction: "human", controller: "ai" }, { faction: "human", controller: "ai" }] });
    assert.ok(E.W >= 37 && E.H >= 25, id);
    const way = E.route(s, { ...E.createUnit(s, "spearman", 0, E.near(E.KEEPS[0]).find((h) => !E.unitAt(s, h))), moves: 5 }, E.near(E.KEEPS[1])[0]);
    assert.ok(way && way.turns > 3, `${id}: yol yok`);
    // Kuşatma haritasında yalnız bir yanın suru vardır, orada eşitlik aranmaz.
    if (E.MAPS[id].walls?.length === 1) continue;
    for (const h of E.HEXES) assert.equal(E.MAP[h], E.MAP[E.mirror(h)], `${id}: ${h}`);
  }
});

test("tekrar bandı: aynı hamleler ve kuralar birebir aynı savaşı verir", () => {
  const s = E.newGame({ map: { id: "goller" }, seed: 77, fog: true, sides: [{ faction: "undead", controller: "ai" }, { faction: "desert", controller: "ai" }] });
  const start = JSON.stringify(s);
  const moves = [];
  for (let i = 0; i < 600 && s.winner === null; i++) {
    const action = E.aiAction(s);
    const move = [action, s.seed, []];
    for (const event of E.apply(s, action)) if (event.type === "advance") for (const done of E.advance(s, event.id)) move[2].push(done.to);
    moves.push(JSON.parse(JSON.stringify(move)));
  }
  const copy = JSON.parse(start);
  for (const [action, seed, choices] of moves) {
    copy.seed = seed;
    for (const event of E.apply(copy, action)) if (event.type === "advance") E.advance(copy, event.id, choices.shift());
  }
  for (const state of [s, copy]) {
    delete state.aiDone;
    delete state.seed;
  }
  assert.equal(JSON.stringify(copy), JSON.stringify(s));
});

test("kahramanın yetenekleri ve kuşamı önderine ve ordusuna işler", () => {
  const hero = Hero.fresh(20);
  for (const skill of Object.values(Hero.SKILLS)) while (Hero.canLearn(hero, skill)) {
    hero.skills[skill.id] = (hero.skills[skill.id] || 0) + 1;
    hero.points -= 1;
  }
  assert.ok(hero.points >= 0);
  for (const id of ["simsek", "yolcu", "muhur"]) Hero.take(hero, id);
  assert.equal(Hero.take(hero, "simsek"), 60, "aynı eşya altına döner");
  const plain = game();
  const s = game({ sides: [{ faction: "human", controller: "human", ...Hero.outfit(hero) }, { faction: "elf", controller: "remote" }] });
  const [me, base] = [E.leaderOf(s, 0), E.leaderOf(plain, 0)];
  assert.ok(me.attacks[0].dmg >= base.attacks[0].dmg + 3 && me.maxHp >= base.maxHp && me.mp > base.mp);
  assert.equal(E.costOf(s, 0, "spearman") < E.costOf(plain, 0, "spearman"), true);
  assert.ok(E.economy(s, 0).income > E.economy(plain, 0).income);
  assert.deepEqual(JSON.parse(JSON.stringify(Hero.outfit(Hero.fresh()))), {}, "boş kahraman hiçbir şey katmaz");
});

test("fetih: her bölgeye ulaşılır, zafer bölge kazandırır, yenilgi bitirmez", () => {
  const seen = new Set(["akliman"]);
  const queue = ["akliman"];
  while (queue.length) for (const next of Conquest.neighbours(queue.shift())) if (!seen.has(next)) {
    seen.add(next);
    queue.push(next);
  }
  assert.equal(seen.size, Object.keys(Conquest.REGIONS).length);
  for (const won of [true, false]) {
    const c = Conquest.create({ faction: "human", difficulty: "normal", goal: "kisa", name: "Aldric", seed: 7 });
    const region = Object.keys(Conquest.REGIONS).find((id) => Conquest.reachable(c, id));
    const before = Conquest.owned(c).length;
    c.battle = { region, kind: "saldiri", foe: c.owner[region], power: c.power[region], stake: 40 };
    c.gold -= 40;
    const s = Conquest.battle(c, region, "saldiri", c.battle.foe, c.battle.power, 40);
    assert.equal(s.sides[0].gold, Conquest.HOME_GOLD + 40);
    const foot = E.spawn(s, "spearman", 0, E.leaderOf(s, 0).hex);
    foot.xp = 11;
    Conquest.apply(c, s, won);
    assert.equal(c.battle, null);
    assert.equal(c.owner[region] === "human", won);
    assert.ok(Conquest.owned(c).length >= before - 1);
    assert.equal(c.army[0].xp, 11, "sağ kalan asker tecrübesiyle taşınır");
    assert.equal(c.season, 2);
  }
});

test("günün savaşı herkeste aynıdır; puan bandı oynatılarak doğrulanır, oynanmış bant reddedilir", () => {
  const day = 20805;
  assert.equal(JSON.stringify(Daily.start(day)), JSON.stringify(Daily.start(day)));
  assert.notEqual(JSON.stringify(Daily.plan(day)), JSON.stringify(Daily.plan(day + 1)));
  const s = Daily.start(day);
  const moves = [];
  for (let i = 0; i < 4000 && s.winner === null; i++) {
    const human = s.sides[s.side].controller === "human";
    const before = s.seed;
    const action = E.aiAction(s);
    if (human) s.seed = before;
    const move = [action, s.seed, []];
    for (const event of E.apply(s, action)) if (event.type === "advance") {
      const free = s.sides[E.unitById(s, event.id).side].controller === "human" && event.options.length > 1;
      for (const done of E.advance(s, event.id, free ? event.options[0] : undefined)) move[2].push(done.to);
    }
    moves.push(JSON.parse(JSON.stringify(move)));
  }
  assert.deepEqual(JSON.parse(JSON.stringify(Daily.check(day, moves))), JSON.parse(JSON.stringify(Daily.score(s))));
  const forged = moves.slice();
  forged.splice(Math.floor(moves.length / 2), 1);
  assert.equal(Daily.check(day, forged), null);
  assert.equal(Daily.check(day + 1, moves), null);
});

test("Japonlar gündüz, ninja gece güçlenir; Bushido yemini bir tur sürer", () => {
  for (const type of ["samurai", "yumi", "yaririder", "kitsune", "jorogumo", "daimyo"]) assert.equal(E.TYPES[type].align, "lawful", type);
  assert.equal(E.TYPES.ninja.align, "chaotic");
  assert.equal(E.TYPES.ninja.attacks[0].num, 1);
  assert.ok(E.TYPES.ninja.attacks[1].specials.includes("poison"));
  assert.ok(E.TYPES.jorogumo.attacks[1].specials.includes("slow"));
  const s = game({ sides: [{ faction: "japan", controller: "human" }, { faction: "orc", controller: "remote" }] });
  const me = E.leaderOf(s, 0);
  s.sides[0].charge = s.sides[0].powerAt = 0;
  me.vow = true;
  E.apply(s, { type: "end" });
  E.apply(s, { type: "end" });
  assert.ok(!me.vow);
});

test("köprü yalnız iki ayrı kıyıyı bağlar", () => {
  for (const id of Object.keys(E.MAPS)) {
    E.loadMap({ id });
    for (const h of E.HEXES.filter((x) => E.MAP[x] === "b")) {
      const ring = E.near(h).filter((n) => !"wdl".includes(E.MAP[n]));
      assert.ok(ring.length >= 1, `${id}: ${h} hiçbir yere bağlanmayan köprü`);
    }
  }
});

test("zindan: her kattan aşağı yol vardır, savaşlar kurulur, ölen geri gelmez", () => {
  for (let seed = 1; seed <= 12; seed++) {
    const crew = Object.keys(E.FACTIONS.japan.recruits).slice(0, 5);
    const c = Dungeon.create({ faction: "japan", difficulty: "normal", crew, seed });
    assert.equal(c.floors.length, Dungeon.FLOORS);
    c.floors.slice(0, -1).forEach((floor, depth) => floor.forEach((room) => {
      assert.ok(room.to.length > 0 && room.to.every((i) => c.floors[depth + 1][i]), `${seed}: ${depth}. kat çıkmaz`);
    }));
    c.depth = seed % Dungeon.FLOORS;
    c.at = c.floors[c.depth].findIndex((room) => ["savas", "cetin", "dip"].includes(room.kind));
    const s = Dungeon.battle(c);
    assert.ok(E.leaderOf(s, 0) && s.units.some((u) => u.side === 1));
    const doomed = s.units.find((u) => u.side === 0 && !u.leader);
    const before = c.band.length;
    s.units = s.units.filter((u) => u !== doomed);
    Dungeon.apply(c, s, true);
    assert.equal(c.band.length, before - 1);
  }
});

test("Unutulmuş Yaprak yetenekler sıfırlanınca ikinci bir büyü vermez", () => {
  assert.equal(Hero.mend({ skills: { yaprak: 1 } }).leaf, true);
  assert.equal(Hero.mend({ skills: {}, leaf: true }).leaf, true);
  assert.equal(Hero.mend({}).leaf, false);
});

test("savunma duruşu hasarı azaltır, hücumu keser, kendi turunda kalkar", () => {
  const { s, me, foe } = duel();
  const before = E.attackOptions(s, me, me.hex, foe)[0].sim.a.dmg;
  refused(s, { type: "brace", id: foe.id }, /senin değil/);
  E.apply(s, { type: "end" });
  assert.equal(E.problem(s, { type: "brace", ids: [foe.id, foe.id] }), "Geçersiz hamle.");
  E.apply(s, { type: "brace", ids: [foe.id] });
  assert.deepEqual([foe.brace, foe.moves, foe.attacksLeft], [true, 0, 0]);
  refused(s, { type: "brace", id: foe.id }, /zaten savunmada/);
  E.apply(s, { type: "end" });
  s.turn = s.firstTurn;
  assert.ok(E.attackOptions(s, me, me.hex, foe)[0].sim.a.dmg < before);
  const rider = E.spawn(s, "horseman", 0, me.hex);
  const [lance] = rider.attacks;
  const hit = () => E.attackOptions(s, rider, rider.hex, foe).find((o) => o.weapon === lance).sim.a.notes.includes("hücum ×2");
  assert.equal(hit(), false);
  foe.brace = false;
  assert.equal(hit(), true);
  foe.brace = true;
  E.apply(s, { type: "end" });
  assert.equal(foe.brace, false);
});

test("iki düşman deviren nişan seçer; sunulmayan nişan verilmez", () => {
  const { s, me } = duel();
  Nizam.slain(s, me);
  assert.equal(me.due, undefined);
  const [event] = Nizam.slain(s, me);
  assert.equal(event.type, "due");
  assert.equal(new Set(me.due).size, 2);
  const other = Object.keys(Nizam.HONORS).find((id) => !me.due.includes(id));
  refused(s, { type: "honor", id: me.id, pick: other }, /nişan yok/);
  me.due = ["kaya", "yel"];
  const [life, moves] = [me.maxHp, me.mp];
  E.apply(s, { type: "honor", id: me.id, pick: "kaya" });
  assert.equal(me.maxHp, life + 6);
  assert.equal(me.due, undefined);
  me.due = ["yel", "diri"];
  E.apply(s, { type: "honor", id: me.id, pick: "yel" });
  assert.equal(me.mp, moves + 1);
  assert.equal(Nizam.titleOf(me), "Alp");
});

test("köy yapıları: yalnız kendi köyüne, parayla; değirmen gelir, kule ok, şifahane can verir", () => {
  const s = game();
  const me = E.leaderOf(s, 0);
  const [hex] = Object.keys(s.villages).map(Number);
  const build = (what) => ({ type: "build", hex, what });
  refused(s, build("kule"), /kendi köyüne/);
  s.villages[hex] = 0;
  refused(s, build("kule"), /askerin durmalı/);
  me.hex = hex;
  refused(s, build("constructor"), /yapı yok/);
  const income = E.economy(s, 0).income;
  E.apply(s, build("degirmen"));
  assert.equal(E.economy(s, 0).income, income + 2);
  refused(s, build("kule"), /zaten bir yapı/);
  s.builds[hex] = "sifahane";
  me.hp = 5;
  E.apply(s, { type: "end" });
  const foe = E.leaderOf(s, 1);
  foe.hex = E.near(hex)[0];
  E.apply(s, { type: "end" });
  assert.ok(me.hp >= 19, `şifahane 14 iyileştirmeli, can ${me.hp}`);
  s.builds[hex] = "kule";
  E.apply(s, { type: "end" });
  const hp = foe.hp;
  const shot = E.apply(s, { type: "end" }).find((e) => e.type === "volley");
  assert.equal(shot.shots[0].id, foe.id);
  assert.ok(foe.hp < hp);
});

test("gök olayları: önceden bilinir, ışığı değiştirir, aynı tohumda aynıdır", () => {
  const seen = new Set();
  for (let seed = 1; seed < 40; seed++) {
    const runs = [0, 1].map(() => {
      const s = game({ seed });
      const log = [];
      for (let i = 0; i < 40; i++) for (const e of E.apply(s, { type: "end" })) if (["foretell", "omen", "stars"].includes(e.type)) log.push([s.turn, e]);
      return log;
    });
    assert.deepEqual(runs[0], runs[1]);
    for (const [turn, e] of runs[0]) {
      if (e.type === "foretell") assert.ok(e.from >= turn);
      if (e.type === "omen") seen.add(e.omen);
    }
  }
  assert.deepEqual([...seen].sort(), Object.keys(Nizam.OMENS).sort());
  const s = game();
  s.turn = 5;
  s.omen = { id: "kanli", from: 5, to: 6 };
  assert.equal(Nizam.light(s), -40);
  s.omen = { id: "tutulma", from: 3, to: 3 };
  assert.equal(Nizam.light(s, 3), 0);
  assert.equal(Nizam.light(s, 5), E.todAt(5).bonus);
  const cave = game({ map: { id: "derinyol" } });
  assert.equal(cave.omensOn, undefined);
});

test("her birimin yükseleceği birim, ırkı ve yürüyüşü vardır; üst seviye alttakinden güçlüdür", () => {
  for (const [key, type] of Object.entries(E.TYPES)) {
    assert.ok(E.RACES[type.race], `${key}: ırk`);
    assert.ok(E.MOVETYPE[type.move], `${key}: yürüyüş`);
    for (const special of type.attacks.flatMap((a) => a.specials)) assert.ok(E.SPECIALS[special], `${key}: ${special}`);
    for (const ability of type.abilities) assert.ok(E.ABILITIES[ability], `${key}: ${ability}`);
    for (const next of type.adv) {
      assert.ok(E.TYPES[next], `${key} -> ${next}`);
      assert.equal(E.TYPES[next].level, type.level + 1, `${key} -> ${next}`);
      assert.ok(E.TYPES[next].hp > type.hp || ["deathblade", "shadow", "ghost", "wraith", "elfdruid"].includes(next), `${key} -> ${next} canı`);
    }
  }
  for (const faction of Object.values(E.FACTIONS)) for (const unit of Object.keys(faction.recruits)) assert.ok(E.TYPES[unit], unit);
});
