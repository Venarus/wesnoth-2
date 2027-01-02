// Oyun verileri: arazi, hareket turleri, irklar, birimler, ordular, haritalar, yadigarlar.
// Denge ayari yapmak icin degistirilecek dosya budur.
(function () {
  "use strict";

  const TOD = [
    { id: "safak", name: "Şafak", bonus: 0 },
    { id: "sabah", name: "Sabah", bonus: 25 },
    { id: "ogle", name: "Öğleden Sonra", bonus: 25 },
    { id: "aksam", name: "Alacakaranlık", bonus: 0 },
    { id: "gece1", name: "İlk Nöbet", bonus: -25 },
    { id: "gece2", name: "İkinci Nöbet", bonus: -25 },
  ];

  const ALIGN = {
    lawful: { name: "Düzenli", note: "gündüz +%25, gece −%25" },
    neutral: { name: "Tarafsız", note: "saatten etkilenmez" },
    chaotic: { name: "Kaotik", note: "gece +%25, gündüz −%25" },
    liminal: { name: "Alacakaranlık", note: "şafakta ve alacakaranlıkta +%25" },
  };

  const DAMAGE_TYPES = ["blade", "pierce", "impact", "fire", "cold", "arcane"];
  const DAMAGE = { blade: "kesici", pierce: "delici", impact: "ezici", fire: "ateş", cold: "soğuk", arcane: "gizemli" };

  const GROUPS = ["flat", "forest", "hills", "mountain", "shallow", "deep", "swamp", "sand", "village", "castle", "cave", "fungus", "lava", "ice", "wall", "block"];
  const TERRAIN = {
    g: { name: "Çayır", as: "flat" }, r: { name: "Yol", as: "flat" }, b: { name: "Köprü", as: "flat" },
    f: { name: "Orman", as: "forest" }, h: { name: "Tepe", as: "hills" }, m: { name: "Dağ", as: "mountain" },
    w: { name: "Sığ Su", as: "shallow" }, d: { name: "Derin Su", as: "deep" }, s: { name: "Bataklık", as: "swamp" },
    a: { name: "Kum", as: "sand" }, v: { name: "Köy", as: "village" }, c: { name: "Kale", as: "castle" }, k: { name: "İç Kale", as: "castle" },
    u: { name: "Mağara", as: "cave" }, y: { name: "Mantar Korusu", as: "fungus" }, l: { name: "Lav", as: "lava" },
    // Savaşta değişen ya da kuşatma haritalarında bulunan yerler
    i: { name: "Buz", as: "ice" }, e: { name: "Yanık Orman", as: "flat" }, t: { name: "Sur", as: "wall" }, q: { name: "Kapı", as: "castle" }, n: { name: "Yıkıntı", as: "hills" }, o: { name: "Taş Duvar", as: "block" },
  };

  const NO = 99;
  const movetype = (name, move, defense, resist, flies = false) => ({
    name, flies,
    move: Object.fromEntries(GROUPS.slice(0, 10).map((group, i) => [group, [move[i], defense[i]]])),
    resist: Object.fromEntries(DAMAGE_TYPES.map((type, i) => [type, resist[i]])),
  });
  //                                   ova orm tep dağ sığ drn bat kum köy kale
  const MOVETYPE = {
    smallfoot: movetype("Yaya", [1, 2, 2, 3, 3, NO, 3, 2, 1, 1], [40, 50, 50, 60, 20, 0, 20, 30, 60, 60], [0, 0, 0, 0, 0, 20]),
    armored: movetype("Zırhlı yaya", [1, 2, 3, NO, 4, NO, 4, 2, 1, 1], [30, 40, 40, 40, 10, 0, 10, 30, 40, 50], [50, 40, 10, -10, -10, 20]),
    mounted: movetype("Atlı", [1, 3, 2, NO, 4, NO, 4, 2, 1, 1], [40, 30, 40, 0, 20, 0, 20, 30, 40, 40], [30, -20, 40, 0, 20, 20]),
    orcishfoot: movetype("Ork yaya", [1, 2, 1, 2, 3, NO, 3, 2, 1, 1], [40, 50, 50, 60, 20, 0, 30, 30, 60, 60], [0, 0, 0, 0, 0, 20]),
    elusive: movetype("Kaçak", [1, 2, 2, 3, 2, NO, 2, 2, 1, 1], [60, 70, 70, 70, 40, 0, 40, 40, 70, 70], [-30, -20, -20, 0, 0, 20]),
    largefoot: movetype("İri yaya", [1, 2, 1, 2, 2, NO, 2, 2, 1, 1], [30, 40, 50, 60, 20, 0, 20, 30, 20, 40], [20, 20, 0, 0, 0, -10]),
    wolf: movetype("Kurt", [1, 2, 1, 2, 3, NO, 3, 2, 1, 1], [40, 50, 50, 60, 20, 0, 30, 40, 50, 50], [0, 0, 0, 0, 0, 20]),
    woodland: movetype("Orman yaya", [1, 1, 2, 3, 3, NO, 2, 2, 1, 1], [40, 65, 50, 60, 20, 0, 30, 30, 60, 60], [0, 0, 0, 0, 0, -10]),
    woodrider: movetype("Orman atlısı", [1, 1, 2, NO, 4, NO, 3, 2, 1, 1], [40, 50, 50, 0, 20, 0, 30, 40, 50, 50], [0, -20, 10, 0, 10, -10]),
    treefolk: movetype("Ağaç", [1, 1, 2, 3, 2, NO, 2, 2, 1, 1], [20, 40, 30, 30, 20, 0, 30, 20, 20, 20], [0, 60, 40, -50, 10, -30]),
    swimmer: movetype("Yüzücü", [2, 5, 5, NO, 1, 1, 1, 2, 1, 1], [30, 30, 30, 0, 60, 50, 60, 30, 40, 40], [0, 0, 0, 0, 20, 0]),
    undeadfoot: movetype("Ölümsüz yaya", [1, 2, 2, 3, 2, 4, 2, 2, 1, 1], [40, 50, 50, 60, 20, 10, 30, 30, 60, 60], [40, 60, -20, -20, 60, -100]),
    gruefoot: movetype("Leş yaya", [1, 2, 2, 3, 3, NO, 2, 2, 1, 1], [30, 50, 50, 60, 20, 0, 30, 30, 60, 60], [10, 30, 0, 10, 40, 10]),
    spirit: movetype("Hayalet", [1, 1, 1, 1, 1, 2, 1, 1, 1, 1], [50, 50, 50, 50, 50, 50, 50, 50, 50, 50], [50, 50, 50, 10, 70, -10], true),
    fly: movetype("Uçan", [1, 1, 1, 1, 1, 1, 1, 1, 1, 1], [60, 60, 60, 60, 60, 60, 60, 60, 40, 60], [0, 0, -20, 0, 0, -20], true),
    gryphon: movetype("Büyük uçan", [1, 1, 1, 1, 1, 1, 1, 1, 1, 1], [45, 45, 45, 55, 45, 45, 45, 45, 40, 45], [0, -20, 10, 0, 10, 10], true),
    dwarvish: movetype("Cüce yaya", [1, 1, 1, 2, 3, NO, 3, 1, 1, 1], [30, 30, 60, 70, 20, 0, 20, 30, 50, 60], [20, 20, 20, 10, 10, 10]),
    drakefly: movetype("Ejder uçuşu", [1, 1, 1, 1, 1, 2, 1, 1, 1, 1], [30, 40, 40, 40, 20, 20, 30, 40, 40, 40], [10, -20, 20, 50, -50, -30], true),
    drakefoot: movetype("Ejder yaya", [1, 2, 1, 1, 3, NO, 3, 1, 1, 1], [30, 40, 40, 40, 20, 0, 30, 40, 40, 40], [20, 10, 20, 50, -50, -30]),
    lizard: movetype("Kertenkele", [1, 2, 2, 3, 2, NO, 1, 1, 1, 1], [40, 60, 60, 60, 40, 0, 60, 60, 50, 60], [-10, 20, -10, -20, -20, 20]),
  };

  MOVETYPE.naga = movetype("Naga", [1, 3, 2, 5, 1, 1, 1, 1, 1, 1], [30, 40, 40, 40, 60, 50, 60, 40, 40, 50], [0, 0, 10, 0, 20, 0]);
  MOVETYPE.dunefoot = movetype("Çöl yaya", [1, 2, 2, 3, 3, NO, 3, 1, 1, 1], [40, 40, 50, 60, 20, 0, 20, 50, 60, 60], [0, 0, 0, 10, -10, 20]);
  MOVETYPE.dunerider = movetype("Çöl atlısı", [1, 3, 2, NO, 4, NO, 4, 1, 1, 1], [40, 30, 40, 0, 20, 0, 20, 45, 40, 40], [20, -20, 30, 0, -10, 20]);
  MOVETYPE.shell = movetype("Kabuklu", [1, 2, 1, 2, 1, 3, 1, 1, 1, 1], [40, 40, 50, 50, 50, 30, 50, 50, 40, 40], [30, 30, -20, -10, -10, 10]);
  MOVETYPE.wagon = movetype("Araba", [1, 3, 2, NO, 3, NO, 4, 2, 1, 1], [30, 30, 30, 0, 20, 0, 20, 20, 40, 40], [20, 10, -10, -20, 20, 20]);
  MOVETYPE.colossus = movetype("Dev", [1, 1, 1, 1, 1, 2, 1, 1, 1, 1], [20, 20, 30, 30, 20, 20, 20, 20, 20, 20], [30, 10, 10, 60, -20, -10]);
  //                 mağara, mantar, lav: [bedel, savunma]
  const UNDERGROUND = {
    smallfoot: [[2, 40], [2, 50], [NO, 0]], armored: [[3, 30], [3, 40], [NO, 0]], mounted: [[4, 20], [4, 20], [NO, 0]], orcishfoot: [[1, 40], [2, 50], [NO, 0]],
    elusive: [[2, 60], [2, 70], [NO, 0]], largefoot: [[1, 40], [2, 40], [NO, 0]], wolf: [[1, 40], [3, 40], [NO, 0]], woodland: [[3, 30], [3, 50], [NO, 0]],
    woodrider: [[3, 30], [4, 40], [NO, 0]], treefolk: [[3, 20], [2, 40], [NO, 0]], swimmer: [[4, 30], [5, 30], [NO, 0]], undeadfoot: [[2, 40], [2, 60], [NO, 0]],
    gruefoot: [[2, 40], [2, 60], [NO, 0]], spirit: [[1, 50], [1, 50], [1, 50]], fly: [[1, 60], [1, 60], [1, 60]], gryphon: [[2, 30], [3, 30], [1, 40]],
    dwarvish: [[1, 50], [1, 40], [NO, 0]], drakefly: [[2, 30], [2, 40], [1, 40]], drakefoot: [[1, 30], [2, 40], [1, 40]], lizard: [[1, 60], [1, 60], [NO, 0]],
    naga: [[2, 40], [2, 50], [NO, 0]], dunefoot: [[2, 40], [3, 40], [NO, 0]], dunerider: [[4, 20], [4, 20], [NO, 0]], shell: [[1, 50], [1, 50], [NO, 0]],
    wagon: [[2, 30], [4, 20], [NO, 0]], colossus: [[1, 30], [1, 30], [1, 40]],
  };
  for (const [name, [cave, fungus, lava]] of Object.entries(UNDERGROUND)) Object.assign(MOVETYPE[name].move, { cave, fungus, lava });
  MOVETYPE.frostfoot = movetype("Kar yayası", [1, 2, 1, 2, 3, NO, 3, 2, 1, 1], [40, 50, 55, 60, 20, 0, 30, 30, 60, 60], [0, 0, 0, -20, 50, 10]);
  MOVETYPE.bear = movetype("Ayı", [1, 2, 1, 3, 1, 3, 2, 2, 1, 1], [30, 40, 45, 50, 40, 30, 30, 30, 40, 40], [10, 0, 20, -20, 50, 0]);
  MOVETYPE.yetifoot = movetype("Yeti", [1, 1, 1, 1, 2, NO, 2, 2, 1, 1], [30, 45, 50, 60, 20, 0, 30, 20, 20, 30], [20, 10, 0, -40, 60, -10]);
  MOVETYPE.snowpaw = movetype("Kar kurdu", [1, 1, 1, 2, 2, NO, 2, 2, 1, 1], [50, 60, 55, 60, 30, 0, 40, 40, 50, 50], [0, 0, 0, -10, 40, 0]);
  // Kitsune suyun üstünden seker, hiçbir arazi onu yavaşlatmaz; örümcek kadın ağaca ve kayaya tırmanır.
  MOVETYPE.foxpaw = movetype("Tilki adımı", [1, 1, 1, 2, 1, NO, 1, 1, 1, 1], [50, 60, 60, 60, 50, 0, 50, 50, 60, 60], [-10, -20, -20, 20, 0, 20]);
  MOVETYPE.spiderfoot = movetype("Örümcek ayağı", [1, 1, 1, 2, 3, NO, 2, 1, 1, 1], [40, 60, 50, 60, 20, 0, 40, 40, 50, 60], [10, 0, -20, -20, 10, 20]);
  Object.assign(MOVETYPE.foxpaw.move, { cave: [1, 60], fungus: [1, 60], lava: [2, 40], ice: [1, 50] });
  Object.assign(MOVETYPE.spiderfoot.move, { cave: [1, 60], fungus: [1, 60], lava: [NO, 0], ice: [2, 30] });
  Object.assign(MOVETYPE.frostfoot.move, { cave: [2, 40], fungus: [2, 50], lava: [NO, 0], ice: [1, 50] });
  Object.assign(MOVETYPE.bear.move, { cave: [2, 40], fungus: [3, 40], lava: [NO, 0], ice: [1, 45] });
  Object.assign(MOVETYPE.yetifoot.move, { cave: [1, 45], fungus: [2, 40], lava: [NO, 0], ice: [1, 45] });
  Object.assign(MOVETYPE.snowpaw.move, { cave: [2, 40], fungus: [3, 40], lava: [NO, 0], ice: [1, 50] });
  // Gemi yalnız suda yüzer.
  MOVETYPE.ship = movetype("Gemi", [NO, NO, NO, NO, 1, 1, NO, NO, NO, NO], [0, 0, 0, 0, 40, 40, 0, 0, 0, 0], [20, 40, -10, -40, 0, 30]);
  Object.assign(MOVETYPE.ship.move, { cave: [NO, 0], fungus: [NO, 0], lava: [NO, 0], ice: [NO, 0], wall: [NO, 0] });
  // Buzda ayak kayar, sura atla çıkılmaz. Uçan için ikisi de düz yerdir.
  for (const [name, type] of Object.entries(MOVETYPE)) {
    const keep = type.move.castle[1];
    const climbs = !["mounted", "dunerider", "woodrider", "wagon", "colossus", "wolf", "bear", "snowpaw"].includes(name);
    type.move.ice = type.move.ice || (type.flies ? type.move.flat.slice() : [2, name === "dwarvish" || name === "lizard" ? 30 : 20]);
    type.move.wall = type.move.wall || (type.flies ? type.move.castle.slice() : [climbs ? 2 : NO, climbs ? Math.min(75, keep + 15) : 0]);
    type.move.block = [NO, 0];
  }

  const SPECIALS = {
    firststrike: ["İlk Vuruş", "Savunurken bile ilk darbeyi vurur."],
    magical: ["Büyülü", "Arazi ne olursa olsun %70 isabet."],
    marksman: ["Nişancı", "Saldırırken en az %60 isabet."],
    poison: ["Zehir", "Zehirlenen birim her tur 8 can kaybeder."],
    slow: ["Yavaşlatma", "Vurduğu birimin hasarını yarıya, hareket bedelini iki katına çıkarır."],
    drain: ["Can Emme", "Verdiği hasarın yarısı kadar iyileşir."],
    plague: ["Veba", "Öldürdüğü canlı, yürüyen ceset olarak senin safına kalkar."],
    berserk: ["Çılgınlık", "Biri ölene kadar, en çok 30 raunt dövüşür."],
    backstab: ["Arkadan Vuruş", "Hedefin arkasında dostun varsa hasar iki katı."],
    charge: ["Hücum", "Saldırırken iki tarafın hasarı da iki katı."],
    swarm: ["Sürü", "Canı azaldıkça vuruş sayısı da azalır."],
    petrify: ["Taşa Çevirme", "İsabet eden bakış hedefi heykele çevirir. Heykeli yalnız yanındaki bir şifacı (+8) çözer."],
  };

  const ABILITIES = {
    leadership: ["Önderlik", "Yanındaki düşük seviyeli dostlar seviye farkı başına %25 fazla vurur."],
    regenerates: ["Yenilenme", "Her tur 8 can yeniler, zehri atar."],
    heals4: ["Şifa +4", "Yanındaki dostları tur başında 4 iyileştirir."],
    heals8: ["Şifa +8", "Yanındaki dostları tur başında 8 iyileştirir, zehri temizler."],
    skirmisher: ["Sıyrılma", "Düşman kontrol alanına takılmaz."],
    ambush: ["Pusu", "Ormanda, yanına düşman gelene kadar görünmez."],
    steadfast: ["Sebat", "Savunurken direnci iki katına çıkar (en çok %50)."],
    illuminates: ["Aydınlatma", "Yanı başında gece alacakaranlık, alacakaranlık gündüz sayılır."],
    submerge: ["Dalış", "Derin suda, yanına düşman gelene kadar görünmez."],
    nightstalk: ["Gece Yürüyüşü", "Karanlıkta, yanına düşman gelene kadar görünmez."],
    concealment: ["Kalabalığa Karışma", "Köyde, yanına düşman gelene kadar görünmez."],
    teleport: ["Işınlanma", "Kendi köyündeyken boş bir başka köyüne 1 hareketle geçer."],
    feeding: ["Leş Beslenmesi", "Öldürdüğü her canlı en çok canını kalıcı olarak 1 artırır."],
    siege: ["Kuşatma", "Kapıya, sura ve köprüye iki buçuk kat hasar verir; suru yalnız bu birimler yıkabilir."],
    bombard: ["Mancınık", "Yerinden oynamadıysa 2–4 hex ötedeki birime ya da yapıya gülle atar."],
    carrier: ["Taşıma", "Yanındaki askerlerden üçünü alıp suyun öbür yanına indirir."],
  };

  const TRAITS = {
    strong: { name: "güçlü", note: "+1 yakın hasar, +1 can" },
    quick: { name: "çevik", note: "+1 hareket, −%5 can" },
    resilient: { name: "dayanıklı", note: "+4 can, seviye başına +1" },
    intelligent: { name: "zeki", note: "%20 daha az tecrübe ister" },
    dextrous: { name: "becerikli", note: "+1 uzak hasar" },
    healthy: { name: "sıhhatli", note: "+1 can, her tur 2 can yeniler" },
    undead: { name: "ölümsüz", note: "zehir, veba ve can emme işlemez" },
    fearless: { name: "korkusuz", note: "ters saatte zayıflamaz" },
    loyal: { name: "sadık", note: "bakım gideri istemez" },
  };

  // fixed: ırkın her ferdinde olan huylar; pool: rastgele seçilenler
  const RACES = {
    human: { name: "İnsan", pool: ["strong", "quick", "resilient", "intelligent"], count: 2, note: "Dengeli, gündüz güçlü, her göreve bir askeri var." },
    orc: { name: "Ork", pool: ["strong", "quick", "resilient", "intelligent"], count: 2, note: "Ucuz ve sert vurur, gece çok tehlikelidir." },
    troll: { name: "Trol", pool: ["strong", "quick", "resilient"], fixed: ["fearless"], count: 1, note: "Yaralarını kendi kapatır." },
    elf: { name: "Elf", pool: ["strong", "quick", "resilient", "intelligent", "dextrous"], count: 2, note: "Ormanda %65 savunma ve tam hız; okları ölümcüldür." },
    wose: { name: "Ent", pool: [], fixed: ["healthy"], count: 0, note: "Yürüyen ağaç. Ormanda görünmez, ateşten korkar." },
    mer: { name: "Deniz Halkı", pool: ["strong", "quick", "resilient", "intelligent"], count: 2, note: "Suda hızlı ve zor vurulur, karada zayıftır." },
    undead: { name: "Ölümsüz", pool: [], fixed: ["undead"], count: 0, note: "Zehir işlemez, kılıca ve oka dayanır; ateşe, topuza ve kutsala zayıftır." },
    bat: { name: "Yarasa", pool: ["strong", "quick", "resilient", "intelligent"], count: 2, note: "Hızlı uçar, kan emer." },
    dwarf: { name: "Cüce", pool: ["strong", "quick", "resilient", "intelligent", "healthy"], count: 2, note: "Yavaş ama dayanıklı; tepede ve dağda yenilmesi zor." },
    gryphon: { name: "Grifon", pool: ["strong", "quick", "resilient", "intelligent"], count: 2, note: "Her arazinin üstünden uçar." },
    drake: { name: "Ejder", pool: ["strong", "quick", "resilient", "intelligent"], count: 2, note: "Uçar, ateş püskürtür; soğuğa ve mızrağa zayıftır." },
    naga: { name: "Naga", pool: ["strong", "quick", "resilient", "intelligent"], count: 2, note: "Suda ve bataklıkta kaygan, sarılınca bırakmaz." },
    nomad: { name: "Çöl İnsanı", pool: ["strong", "quick", "resilient", "intelligent", "dextrous"], count: 2, note: "Kumda tam hız ve %50 savunma. Vur-kaç ustası." },
    beast: { name: "Canavar", pool: ["strong", "quick", "resilient"], count: 1, note: "Konuşmaz, pazarlık etmez." },
    monster: { name: "Dev Canavar", pool: [], fixed: ["fearless"], count: 0, note: "Tek başına bir orduya bedel." },
    wagon: { name: "Kervan", pool: [], count: 0, note: "Savaşmaz, yalnız ulaşır." },
    frost: { name: "Buzullu", pool: ["strong", "quick", "resilient", "intelligent", "healthy"], count: 2, note: "Alacakaranlıkta güçlenir, soğuğa aldırmaz, ateşe dayanamaz." },
    japan: { name: "Japon", pool: ["strong", "quick", "resilient", "intelligent"], count: 2, note: "Gündüz güçlenir. Az ama ağır vurur; ilk darbeyi kaçıran geri dönemez." },
    kami: { name: "Tilki Ruhu", pool: ["quick", "resilient", "intelligent"], count: 1, note: "Yaşlandıkça kuyruğu çoğalır; izini süren yolunu yitirir." },
    yokai: { name: "Yokai", pool: ["quick", "resilient", "intelligent"], count: 1, note: "Güzel yüzü ağın ucundaki yemdir." },
    oni: { name: "Oni", pool: ["strong", "quick", "resilient"], fixed: ["fearless"], count: 1, note: "Dağ kapılarının boynuzlu bekçisi. Gündüz güçlenir, geceden de korkmaz." },
    yeti: { name: "Yeti", pool: ["strong", "quick", "resilient"], fixed: ["fearless"], count: 1, note: "Dağların beyaz devi. Dağda ve buzda düz yoldaymış gibi yürür." },
    ogre: { name: "Ogre", pool: ["strong", "quick", "resilient"], fixed: ["fearless"], count: 1, note: "Karnı tok olduğu sürece kimin için dövüştüğünü sormaz." },
    spirit: { name: "Öz Ruhu", pool: [], fixed: ["undead"], count: 0, note: "Eti kanı yok: silah içinden geçer, zehir işlemez. Kendi zıddından korkar." },
    wolf: { name: "Kurt", pool: ["strong", "quick", "resilient"], count: 1, note: "Sürünün en hızlısı; yalnız kalanı bulur." },
    engine: { name: "Savaş Makinesi", pool: [], count: 0, note: "Ağır ve pahalı; yanına düşman sokulursa kendini koruyamaz." },
    saurian: { name: "Kertenkele", pool: ["strong", "quick", "resilient", "intelligent"], count: 2, note: "Çevik ve kaygan; bataklıkta ve ormanda %60 savunma." },
  };

  const melee = (name, type, dmg, num, specials = [], anim = "slash") => ({ name, type, range: "melee", dmg, num, specials, anim });
  const ranged = (name, type, dmg, num, specials = [], anim = "arrow") => ({ name, type, range: "ranged", dmg, num, specials, anim });
  const unit = (name, model, race, level, cost, hp, mp, xp, align, move, attacks, adv = [], extra = {}) =>
    ({ name, model, race, level, cost, hp, mp, xp, align, move, attacks, adv, abilities: [], ...extra });

  const TYPES = {
    // insanlar
    lieutenant: unit("Teğmen", "lieutenant", "human", 2, 35, 42, 6, 80, "lawful", "smallfoot", [melee("kılıç", "blade", 8, 3), ranged("tatar yayı", "pierce", 5, 3)], ["general"], { abilities: ["leadership"] }),
    general: unit("General", "lieutenant", "human", 3, 54, 54, 6, 150, "lawful", "smallfoot", [melee("uzun kılıç", "blade", 9, 4), ranged("tatar yayı", "pierce", 8, 3)], [], { abilities: ["leadership"] }),
    spearman: unit("Mızrakçı", "spearman", "human", 1, 14, 36, 5, 42, "lawful", "smallfoot", [melee("mızrak", "pierce", 7, 3, ["firststrike"], "thrust"), ranged("cirit", "pierce", 6, 1, [], "spear")], ["swordsman", "pikeman", "javelineer"]),
    swordsman: unit("Kılıç Ustası", "spearman", "human", 2, 25, 55, 5, 60, "lawful", "smallfoot", [melee("kılıç", "blade", 8, 4)], [], { resist: { blade: 20, pierce: -20, impact: 20 } }),
    pikeman: unit("Kargıcı", "spearman", "human", 2, 25, 55, 5, 65, "lawful", "smallfoot", [melee("kargı", "pierce", 10, 3, ["firststrike"], "thrust")], [], { resist: { pierce: 40 } }),
    javelineer: unit("Ciritçi", "spearman", "human", 2, 25, 48, 5, 90, "lawful", "smallfoot", [melee("mızrak", "pierce", 8, 3, ["firststrike"], "thrust"), ranged("cirit", "pierce", 11, 2, [], "spear")], [], { resist: { pierce: 40 } }),
    bowman: unit("Okçu", "bowman", "human", 1, 14, 33, 5, 39, "lawful", "smallfoot", [melee("kısa kılıç", "blade", 4, 2), ranged("yay", "pierce", 6, 3)], ["longbowman"]),
    longbowman: unit("Uzun Yaylı Okçu", "bowman", "human", 2, 26, 51, 5, 68, "lawful", "smallfoot", [melee("kılıç", "blade", 8, 2), ranged("uzun yay", "pierce", 10, 3)]),
    mage: unit("Büyücü", "mage", "human", 1, 20, 24, 5, 54, "lawful", "smallfoot", [melee("asa", "impact", 5, 1), ranged("büyülü ok", "fire", 7, 3, ["magical"], "fireball")], ["whitemage", "redmage"]),
    whitemage: unit("Ak Büyücü", "mage", "human", 2, 40, 35, 5, 130, "lawful", "smallfoot", [melee("topuz", "impact", 6, 2), ranged("ışık huzmesi", "arcane", 9, 3, ["magical"], "holy")], [], { abilities: ["heals8", "illuminates"], resist: { arcane: 40 } }),
    redmage: unit("Kızıl Büyücü", "mage", "human", 2, 40, 42, 5, 100, "neutral", "smallfoot", [melee("asa", "impact", 6, 2), ranged("ateş topu", "fire", 8, 4, ["magical"], "fireball")], [], { resist: { fire: 10 } }),
    heavy: unit("Ağır Piyade", "heavy", "human", 1, 19, 38, 4, 40, "lawful", "armored", [melee("gürz", "impact", 11, 2)], ["shocktrooper"]),
    shocktrooper: unit("Zırhlı Muhafız", "heavy", "human", 2, 35, 52, 4, 110, "lawful", "armored", [melee("dikenli gürz", "impact", 18, 2)]),
    cavalry: unit("Süvari", "cavalry", "human", 1, 17, 34, 8, 40, "lawful", "mounted", [melee("kılıç", "blade", 6, 3)], ["dragoon"]),
    dragoon: unit("Ağır Süvari", "cavalry", "human", 2, 34, 49, 9, 95, "lawful", "mounted", [melee("kılıç", "blade", 6, 4), ranged("tatar yayı", "pierce", 12, 1)]),
    horseman: unit("Kargılı Süvari", "horseman", "human", 1, 23, 38, 8, 44, "lawful", "mounted", [melee("süvari kargısı", "pierce", 9, 2, ["charge"], "thrust")], ["knight"], { resist: { blade: 20, impact: 30 } }),
    knight: unit("Şövalye", "horseman", "human", 2, 40, 58, 8, 120, "lawful", "mounted", [melee("kılıç", "blade", 8, 4), melee("süvari kargısı", "pierce", 14, 2, ["charge"], "thrust")], [], { resist: { blade: 20, impact: 30 } }),
    merman: unit("Deniz Muhafızı", "merman", "mer", 1, 14, 36, 6, 36, "lawful", "swimmer", [melee("üç dişli mızrak", "pierce", 6, 3, [], "thrust")], ["mermanwarrior"]),
    mermanwarrior: unit("Deniz Cengâveri", "merman", "mer", 2, 28, 50, 6, 80, "lawful", "swimmer", [melee("üç dişli mızrak", "pierce", 8, 4, [], "thrust")], [], { abilities: ["submerge"] }),

    // orklar
    ruler: unit("Ork Reisi", "ruler", "orc", 2, 35, 48, 5, 80, "chaotic", "orcishfoot", [melee("pala", "blade", 8, 3), ranged("yay", "pierce", 5, 2)], ["sovereign"], { abilities: ["leadership"] }),
    sovereign: unit("Ork Hakanı", "ruler", "orc", 3, 54, 62, 5, 150, "chaotic", "orcishfoot", [melee("koca pala", "blade", 10, 4), ranged("yay", "pierce", 8, 2)], [], { abilities: ["leadership"] }),
    grunt: unit("Ork Savaşçı", "grunt", "orc", 1, 12, 38, 5, 42, "chaotic", "orcishfoot", [melee("pala", "blade", 9, 2)], ["warrior"]),
    warrior: unit("Ork Cengâver", "grunt", "orc", 2, 26, 58, 5, 60, "chaotic", "orcishfoot", [melee("koca pala", "blade", 10, 3)]),
    troll: unit("Trol Yavrusu", "troll", "troll", 1, 13, 42, 4, 36, "chaotic", "largefoot", [melee("yumruk", "impact", 7, 2, [], "slam")], ["bigtroll"], { abilities: ["regenerates"] }),
    bigtroll: unit("Trol", "troll", "troll", 2, 27, 55, 5, 66, "chaotic", "largefoot", [melee("koca yumruk", "impact", 14, 2, [], "slam")], [], { abilities: ["regenerates"] }),
    wolfrider: unit("Kurt Binicisi", "wolfrider", "orc", 1, 17, 32, 8, 30, "chaotic", "wolf", [melee("kurt dişi", "blade", 5, 3, [], "bite")], ["wolfknight"]),
    wolfknight: unit("Kurt Şövalyesi", "wolfrider", "orc", 2, 32, 49, 8, 80, "chaotic", "wolf", [melee("kurt dişi", "blade", 7, 4, [], "bite")]),
    orcarcher: unit("Ork Okçu", "orcarcher", "orc", 1, 14, 32, 5, 30, "chaotic", "orcishfoot", [melee("hançer", "blade", 3, 2), ranged("yay", "pierce", 6, 3), ranged("alevli ok", "fire", 7, 2, [], "firearrow")], ["crossbowman"]),
    crossbowman: unit("Ork Arbaletçi", "orcarcher", "orc", 2, 26, 43, 5, 80, "chaotic", "orcishfoot", [melee("kısa kılıç", "blade", 4, 3), ranged("arbalet", "pierce", 8, 3), ranged("alevli ok", "fire", 10, 2, [], "firearrow")]),
    assassin: unit("Ork Suikastçı", "assassin", "orc", 1, 17, 26, 6, 34, "chaotic", "elusive", [melee("hançer", "blade", 8, 1, [], "stab"), ranged("zehirli bıçak", "blade", 3, 3, ["marksman", "poison"], "knife")], ["slayer"]),
    slayer: unit("Ork Celladı", "assassin", "orc", 2, 33, 36, 6, 80, "chaotic", "elusive", [melee("hançer", "blade", 10, 2, [], "stab"), ranged("zehirli bıçak", "blade", 6, 3, ["marksman", "poison"], "knife")]),

    // elfler
    elfcaptain: unit("Elf Yüzbaşı", "elfcaptain", "elf", 2, 35, 47, 5, 90, "neutral", "woodland", [melee("kılıç", "blade", 7, 4), ranged("yay", "pierce", 5, 4)], ["elfmarshal"], { abilities: ["leadership"] }),
    elfmarshal: unit("Elf Mareşali", "elfcaptain", "elf", 3, 54, 62, 5, 150, "neutral", "woodland", [melee("kılıç", "blade", 10, 4), ranged("yay", "pierce", 8, 4)], [], { abilities: ["leadership"] }),
    elffighter: unit("Elf Savaşçı", "elffighter", "elf", 1, 14, 33, 5, 40, "neutral", "woodland", [melee("kılıç", "blade", 5, 4), ranged("yay", "pierce", 3, 3)], ["elfhero"]),
    elfhero: unit("Elf Kahramanı", "elffighter", "elf", 2, 28, 51, 5, 90, "neutral", "woodland", [melee("kılıç", "blade", 8, 4), ranged("yay", "pierce", 6, 3)]),
    elfarcher: unit("Elf Okçu", "elfarcher", "elf", 1, 17, 29, 6, 44, "neutral", "woodland", [melee("kısa kılıç", "blade", 5, 2), ranged("uzun yay", "pierce", 5, 4)], ["elfranger", "elfmarksman"]),
    elfranger: unit("Elf Korucusu", "elfarcher", "elf", 2, 32, 42, 6, 90, "neutral", "woodland", [melee("kılıç", "blade", 7, 3), ranged("uzun yay", "pierce", 7, 4)], [], { abilities: ["ambush"] }),
    elfmarksman: unit("Elf Keskin Nişancı", "elfarcher", "elf", 2, 32, 37, 6, 80, "neutral", "woodland", [melee("kısa kılıç", "blade", 6, 2), ranged("uzun yay", "pierce", 9, 4, ["marksman"])]),
    elfshaman: unit("Elf Şamanı", "elfshaman", "elf", 1, 15, 26, 5, 26, "neutral", "woodland", [melee("asa", "impact", 3, 2), ranged("sarmaşık", "impact", 3, 2, ["slow"], "vine")], ["elfdruid"], { abilities: ["heals4"] }),
    elfdruid: unit("Elf Druidi", "elfshaman", "elf", 2, 32, 36, 5, 100, "neutral", "woodland", [melee("asa", "impact", 4, 2), ranged("sarmaşık", "impact", 6, 2, ["slow"], "vine"), ranged("dikenler", "pierce", 6, 3, ["magical"], "vine")], [], { abilities: ["heals8"] }),
    elfscout: unit("Elf İzci", "elfscout", "elf", 1, 18, 32, 9, 32, "neutral", "woodrider", [melee("kılıç", "blade", 4, 3), ranged("yay", "pierce", 6, 2)], ["elfrider"]),
    elfrider: unit("Elf Süvarisi", "elfscout", "elf", 2, 31, 46, 10, 75, "neutral", "woodrider", [melee("kılıç", "blade", 9, 3), ranged("yay", "pierce", 7, 2)]),
    wose: unit("Ent", "wose", "wose", 1, 20, 52, 4, 40, "lawful", "treefolk", [melee("ezme", "impact", 13, 2, [], "slam")], ["elderwose"], { abilities: ["ambush", "regenerates"] }),
    elderwose: unit("Ulu Ent", "wose", "wose", 2, 34, 64, 4, 100, "lawful", "treefolk", [melee("ezme", "impact", 19, 2, [], "slam")], [], { abilities: ["ambush", "regenerates"] }),

    // ölümsüzler
    necromancer: unit("Ölüm Çağıran", "necromancer", "human", 2, 35, 48, 5, 90, "chaotic", "smallfoot", [melee("asa", "impact", 4, 3, ["plague"]), ranged("donduran dalga", "cold", 13, 2, ["magical"], "frost"), ranged("gölge dalgası", "arcane", 9, 2, ["magical"], "shadow")], ["lich"]),
    lich: unit("Lich", "necromancer", "undead", 3, 54, 60, 5, 150, "chaotic", "smallfoot", [melee("ölüm eli", "arcane", 8, 4, ["drain"]), ranged("donduran dalga", "cold", 12, 3, ["magical"], "frost"), ranged("gölge dalgası", "arcane", 9, 3, ["magical"], "shadow")], [], { resist: { cold: 60, arcane: -40 } }),
    skeleton: unit("İskelet", "skeleton", "undead", 1, 14, 34, 5, 39, "chaotic", "undeadfoot", [melee("balta", "blade", 7, 3)], ["revenant"], { abilities: ["submerge"] }),
    revenant: unit("Hortlak", "skeleton", "undead", 2, 28, 47, 5, 85, "chaotic", "undeadfoot", [melee("balta", "blade", 8, 4)], [], { abilities: ["submerge"] }),
    skelarcher: unit("İskelet Okçu", "skelarcher", "undead", 1, 14, 31, 5, 35, "chaotic", "undeadfoot", [melee("yumruk", "impact", 3, 2), ranged("yay", "pierce", 6, 3)], ["boneshooter"], { abilities: ["submerge"] }),
    boneshooter: unit("Kemik Avcısı", "skelarcher", "undead", 2, 26, 40, 5, 80, "chaotic", "undeadfoot", [melee("hançer", "blade", 6, 2), ranged("yay", "pierce", 10, 3)], [], { abilities: ["submerge"] }),
    ghoul: unit("Gulyabani", "ghoul", "undead", 1, 15, 34, 5, 35, "chaotic", "gruefoot", [melee("pençe", "blade", 4, 3, ["poison"], "claw")], ["necrophage"]),
    necrophage: unit("Leş Yiyen", "ghoul", "undead", 2, 27, 47, 5, 90, "chaotic", "gruefoot", [melee("pençe", "blade", 7, 3, ["poison"], "claw")]),
    ghost: unit("Hayalet", "ghost", "undead", 1, 20, 18, 7, 30, "chaotic", "spirit", [melee("soğuk el", "arcane", 4, 3, ["drain"], "claw"), ranged("çığlık", "cold", 3, 3, [], "frost")], ["wraith"]),
    wraith: unit("Tayf", "ghost", "undead", 2, 38, 25, 7, 80, "chaotic", "spirit", [melee("soğuk el", "arcane", 6, 4, ["drain"], "claw"), ranged("çığlık", "cold", 4, 3, [], "frost")]),
    bat: unit("Vampir Yarasa", "bat", "bat", 1, 13, 16, 8, 22, "chaotic", "fly", [melee("ısırık", "blade", 4, 3, ["drain", "swarm"], "claw")], ["bloodbat"]),
    bloodbat: unit("Kan Yarasası", "bat", "bat", 2, 23, 27, 9, 70, "chaotic", "fly", [melee("ısırık", "blade", 5, 5, ["drain", "swarm"], "claw")]),
    corpse: unit("Yürüyen Ceset", "corpse", "undead", 0, 8, 18, 4, 24, "chaotic", "gruefoot", [melee("dokunuş", "impact", 6, 2, ["plague"], "claw")], ["soulless"]),
    soulless: unit("Ruhsuz", "corpse", "undead", 1, 13, 28, 4, 35, "chaotic", "gruefoot", [melee("dokunuş", "impact", 7, 3, ["plague"], "claw")]),
    adept: unit("Kara Çırak", "adept", "human", 1, 16, 28, 5, 48, "chaotic", "smallfoot", [ranged("donduran dalga", "cold", 10, 2, ["magical"], "frost"), ranged("gölge dalgası", "arcane", 7, 2, ["magical"], "shadow")], ["darksorcerer"]),
    darksorcerer: unit("Kara Büyücü", "adept", "human", 2, 32, 48, 5, 90, "chaotic", "smallfoot", [melee("asa", "impact", 4, 3), ranged("donduran dalga", "cold", 13, 2, ["magical"], "frost"), ranged("gölge dalgası", "arcane", 9, 2, ["magical"], "shadow")]),

    // cüceler
    dwarflord: unit("Cüce Beyi", "dwarflord", "dwarf", 2, 35, 56, 4, 90, "neutral", "dwarvish", [melee("balta", "blade", 11, 3), melee("çekiç", "impact", 14, 2)], ["dwarfking"], { abilities: ["leadership"] }),
    dwarfking: unit("Cüce Kralı", "dwarflord", "dwarf", 3, 54, 76, 4, 150, "neutral", "dwarvish", [melee("balta", "blade", 14, 3), melee("çekiç", "impact", 18, 2), ranged("fırlatma baltası", "blade", 10, 1, [], "knife")], [], { abilities: ["leadership"] }),
    dwarffighter: unit("Cüce Savaşçı", "dwarffighter", "dwarf", 1, 16, 36, 4, 41, "neutral", "dwarvish", [melee("balta", "blade", 7, 3), melee("çekiç", "impact", 8, 2)], ["steelclad"]),
    steelclad: unit("Çelik Zırhlı", "dwarffighter", "dwarf", 2, 32, 59, 4, 80, "neutral", "dwarvish", [melee("balta", "blade", 11, 3), melee("çekiç", "impact", 14, 2)]),
    thunderer: unit("Cüce Tüfekçi", "thunderer", "dwarf", 1, 17, 34, 4, 40, "neutral", "dwarvish", [melee("hançer", "blade", 6, 1, [], "stab"), ranged("gümbürçubuk", "pierce", 17, 1, [], "gun")], ["thunderguard"]),
    thunderguard: unit("Gümbürtü Ustası", "thunderer", "dwarf", 2, 30, 44, 4, 95, "neutral", "dwarvish", [melee("hançer", "blade", 6, 2, [], "stab"), ranged("gümbürçubuk", "pierce", 28, 1, [], "gun")]),
    guardsman: unit("Cüce Nöbetçi", "guardsman", "dwarf", 1, 19, 42, 4, 47, "neutral", "dwarvish", [melee("mızrak", "pierce", 5, 3, [], "thrust"), ranged("cirit", "pierce", 5, 1, [], "spear")], ["stalwart"], { abilities: ["steadfast"] }),
    stalwart: unit("Sarsılmaz", "guardsman", "dwarf", 2, 32, 54, 4, 85, "neutral", "dwarvish", [melee("mızrak", "pierce", 7, 3, ["firststrike"], "thrust"), ranged("cirit", "pierce", 8, 1, [], "spear")], [], { abilities: ["steadfast"] }),
    ulfserker: unit("Cüce Çılgını", "ulfserker", "dwarf", 1, 19, 34, 5, 42, "neutral", "dwarvish", [melee("çılgın baltalar", "blade", 4, 4, ["berserk"])], ["berserker"]),
    berserker: unit("Kan Delisi", "ulfserker", "dwarf", 2, 33, 48, 5, 110, "neutral", "dwarvish", [melee("çılgın baltalar", "blade", 7, 4, ["berserk"])]),
    gryphon: unit("Grifon Binicisi", "gryphon", "gryphon", 1, 24, 34, 8, 38, "neutral", "gryphon", [melee("pençe", "blade", 7, 3, [], "bite")], ["gryphonmaster"]),
    gryphonmaster: unit("Grifon Ustası", "gryphon", "gryphon", 2, 38, 51, 9, 95, "neutral", "gryphon", [melee("pençe", "blade", 10, 3, [], "bite")]),
    thief: unit("Hırsız", "thief", "human", 1, 13, 24, 6, 28, "chaotic", "elusive", [melee("hançer", "blade", 4, 3, ["backstab"], "stab")], ["rogue"]),
    rogue: unit("Haydut", "thief", "human", 2, 24, 34, 6, 70, "chaotic", "elusive", [melee("hançer", "blade", 6, 3, ["backstab"], "stab"), ranged("bıçak", "blade", 4, 3, [], "knife")], [], { abilities: ["skirmisher"] }),

    // ejderler
    drakeflare: unit("Ejder Sancaktarı", "drakeflare", "drake", 2, 35, 55, 5, 80, "lawful", "drakefly", [melee("savaş kılıcı", "blade", 8, 3), ranged("ateş nefesi", "fire", 5, 4, [], "breath")], ["flameheart"], { abilities: ["leadership"] }),
    flameheart: unit("Alev Yürek", "drakeflare", "drake", 3, 54, 74, 5, 150, "lawful", "drakefly", [melee("savaş kılıcı", "blade", 13, 3), ranged("ateş nefesi", "fire", 6, 5, [], "breath")], [], { abilities: ["leadership"] }),
    drakeburner: unit("Alev Ejderi", "drakeburner", "drake", 1, 21, 42, 5, 43, "lawful", "drakefly", [melee("pençe", "blade", 7, 2, [], "claw"), ranged("ateş nefesi", "fire", 6, 4, [], "breath")], ["firedrake"]),
    firedrake: unit("Yangın Ejderi", "drakeburner", "drake", 2, 35, 63, 5, 90, "lawful", "drakefly", [melee("pençe", "blade", 9, 2, [], "claw"), ranged("ateş nefesi", "fire", 7, 5, [], "breath")]),
    drakefighter: unit("Ejder Savaşçı", "drakefighter", "drake", 1, 17, 39, 6, 42, "lawful", "drakefly", [melee("kılıç", "blade", 7, 3), ranged("ateş nefesi", "fire", 3, 3, [], "breath")], ["drakewarrior"]),
    drakewarrior: unit("Ejder Cengâver", "drakefighter", "drake", 2, 30, 60, 6, 90, "lawful", "drakefly", [melee("kılıç", "blade", 11, 3), ranged("ateş nefesi", "fire", 5, 3, [], "breath")]),
    drakeclasher: unit("Ejder Muhafız", "drakeclasher", "drake", 1, 19, 43, 5, 43, "lawful", "drakefoot", [melee("mızrak", "pierce", 6, 4, ["firststrike"], "thrust"), melee("kılıç", "blade", 5, 4)], ["drakethrasher"]),
    drakethrasher: unit("Ejder Kırıcı", "drakeclasher", "drake", 2, 31, 62, 5, 95, "lawful", "drakefoot", [melee("mızrak", "pierce", 9, 4, ["firststrike"], "thrust"), melee("kılıç", "blade", 8, 4)]),
    drakeglider: unit("Süzülen Ejder", "drakeglider", "drake", 1, 16, 32, 8, 35, "lawful", "drakefly", [melee("çarpma", "impact", 6, 2, [], "claw"), ranged("ateş nefesi", "fire", 3, 3, ["marksman"], "breath")], ["skydrake"]),
    skydrake: unit("Gök Ejderi", "drakeglider", "drake", 2, 30, 45, 9, 80, "lawful", "drakefly", [melee("çarpma", "impact", 9, 2, [], "claw"), ranged("ateş nefesi", "fire", 5, 3, ["marksman"], "breath")]),
    saurian: unit("Kertenkele Akıncı", "saurian", "saurian", 1, 15, 26, 6, 32, "chaotic", "lizard", [melee("mızrak", "pierce", 4, 4, [], "thrust"), ranged("mızrak", "pierce", 4, 2, [], "spear")], ["sauriansoldier"], { abilities: ["skirmisher"] }),
    sauriansoldier: unit("Kertenkele Pusucu", "saurian", "saurian", 2, 30, 36, 6, 75, "chaotic", "lizard", [melee("mızrak", "pierce", 6, 4, [], "thrust"), ranged("mızrak", "pierce", 5, 2, [], "spear")], [], { abilities: ["skirmisher"] }),
    augur: unit("Kertenkele Kâhini", "augur", "saurian", 1, 16, 22, 6, 27, "chaotic", "lizard", [melee("asa", "impact", 5, 2), ranged("lanet", "cold", 5, 3, ["magical"], "frost")], ["soothsayer"], { abilities: ["heals4"] }),
    soothsayer: unit("Kertenkele Bilgesi", "augur", "saurian", 2, 32, 29, 6, 90, "chaotic", "lizard", [melee("asa", "impact", 5, 3), ranged("lanet", "cold", 7, 3, ["magical"], "frost")], [], { abilities: ["heals8"] }),
  };

  Object.assign(TYPES, {
    // 3. seviyeler
    master_at_arms: unit("Kılıç Üstadı", "spearman", "human", 3, 46, 74, 5, 150, "lawful", "smallfoot", [melee("kılıç", "blade", 11, 4), ranged("cirit", "pierce", 8, 1, [], "spear")], [], { resist: { blade: 20, pierce: -20, impact: 20 } }),
    halberdier: unit("Baltalı Muhafız", "spearman", "human", 3, 46, 72, 5, 150, "lawful", "smallfoot", [melee("teber", "pierce", 15, 3, ["firststrike"], "thrust"), melee("teber savurma", "blade", 19, 2)], [], { resist: { pierce: 40 } }),
    masterbowman: unit("Usta Okçu", "bowman", "human", 3, 46, 67, 5, 150, "lawful", "smallfoot", [melee("kılıç", "blade", 8, 3), ranged("büyük yay", "pierce", 14, 3, ["marksman"])]),
    archmage: unit("Başbüyücü", "mage", "human", 3, 59, 56, 5, 200, "neutral", "smallfoot", [melee("asa", "impact", 7, 2), ranged("alev fırtınası", "fire", 12, 4, ["magical"], "fireball")], [], { resist: { fire: 20 } }),
    lightmage: unit("Işık Bilgesi", "mage", "human", 3, 58, 47, 5, 180, "lawful", "smallfoot", [melee("topuz", "impact", 9, 2), ranged("ışık huzmesi", "arcane", 12, 3, ["magical"], "holy")], [], { abilities: ["heals8", "illuminates"], resist: { arcane: 60 } }),
    ironmauler: unit("Demir Tokmak", "heavy", "human", 3, 54, 64, 4, 150, "lawful", "armored", [melee("tokmak", "impact", 25, 2, [], "slam")]),
    grandknight: unit("Yüce Şövalye", "horseman", "human", 3, 58, 78, 7, 150, "lawful", "mounted", [melee("kılıç", "blade", 12, 4), melee("süvari kargısı", "pierce", 17, 2, ["charge"], "thrust")], [], { resist: { blade: 40, impact: 30 } }),
    orcwarlord: unit("Ork Savaş Beyi", "grunt", "orc", 3, 48, 78, 5, 150, "chaotic", "orcishfoot", [melee("koca pala", "blade", 15, 3), ranged("yay", "pierce", 8, 2)]),
    trollwarrior: unit("Trol Savaşçı", "troll", "troll", 3, 45, 70, 5, 150, "chaotic", "largefoot", [melee("kaya yumruk", "impact", 20, 2, [], "slam")], [], { abilities: ["regenerates"] }),
    orcslurbow: unit("Ork Topçusu", "orcarcher", "orc", 3, 45, 56, 5, 150, "chaotic", "orcishfoot", [melee("kısa kılıç", "blade", 8, 2), ranged("ağır arbalet", "pierce", 12, 3), ranged("alevli ok", "fire", 15, 2, [], "firearrow")]),
    elfchampion: unit("Elf Şampiyonu", "elffighter", "elf", 3, 50, 70, 5, 150, "neutral", "woodland", [melee("kılıç", "blade", 9, 5), ranged("yay", "pierce", 9, 3)]),
    elfsharpshooter: unit("Elf Kartalgöz", "elfarcher", "elf", 3, 50, 47, 6, 150, "neutral", "woodland", [melee("kısa kılıç", "blade", 7, 2), ranged("uzun yay", "pierce", 10, 5, ["marksman"])]),
    elfshyde: unit("Elf Perisi", "elfshaman", "elf", 3, 52, 46, 6, 180, "neutral", "woodland", [melee("ışık değneği", "impact", 6, 2, ["magical"]), ranged("sarmaşık", "impact", 6, 3, ["slow"], "vine"), ranged("dikenler", "pierce", 8, 3, ["magical"], "vine")], [], { abilities: ["heals8"] }),
    ancientwose: unit("Kadim Ent", "wose", "wose", 3, 52, 80, 4, 150, "lawful", "treefolk", [melee("ezme", "impact", 25, 2, [], "slam")], [], { abilities: ["ambush", "regenerates"] }),
    draug: unit("Ölüm Muhafızı", "skeleton", "undead", 3, 48, 68, 5, 150, "chaotic", "undeadfoot", [melee("balta", "blade", 11, 4)], [], { abilities: ["submerge"] }),
    banebow: unit("Felaket Yayı", "skelarcher", "undead", 3, 48, 50, 6, 150, "chaotic", "undeadfoot", [melee("hançer", "blade", 7, 2), ranged("yay", "pierce", 14, 3)], [], { abilities: ["submerge"] }),
    spectre: unit("Karabasan", "ghost", "undead", 3, 52, 33, 7, 150, "chaotic", "spirit", [melee("soğuk el", "arcane", 9, 4, ["drain"], "claw"), ranged("çığlık", "cold", 6, 3, [], "frost")]),
    runemaster: unit("Balta Lordu", "dwarffighter", "dwarf", 3, 52, 79, 4, 150, "neutral", "dwarvish", [melee("balta", "blade", 15, 3), melee("çekiç", "impact", 18, 2), ranged("fırlatma baltası", "blade", 10, 1, [], "knife")]),
    dragonguard: unit("Ejder Namlusu", "thunderer", "dwarf", 3, 50, 59, 4, 150, "neutral", "dwarvish", [melee("hançer", "blade", 11, 1, [], "stab"), ranged("ejder namlusu", "pierce", 40, 1, [], "gun")]),
    sentinel: unit("Kale Gibi", "guardsman", "dwarf", 3, 50, 68, 4, 150, "neutral", "dwarvish", [melee("mızrak", "pierce", 9, 3, ["firststrike"], "thrust"), ranged("cirit", "pierce", 11, 1, [], "spear")], [], { abilities: ["steadfast"] }),
    inferno: unit("Cehennem Ejderi", "drakeburner", "drake", 3, 53, 82, 5, 150, "lawful", "drakefly", [melee("pençe", "blade", 14, 2, [], "claw"), ranged("ateş nefesi", "fire", 9, 5, [], "breath")]),
    drakeblade: unit("Ejder Kılıç Ustası", "drakefighter", "drake", 3, 50, 82, 6, 150, "lawful", "drakefly", [melee("kılıç", "blade", 17, 3), ranged("ateş nefesi", "fire", 6, 3, [], "breath")]),
    drakeenforcer: unit("Ejder Kalkanı", "drakeclasher", "drake", 3, 48, 82, 5, 150, "lawful", "drakefoot", [melee("mızrak", "pierce", 12, 4, ["firststrike"], "thrust"), melee("topuz", "impact", 14, 3)]),

    // nagalar
    nagaqueen: unit("Naga Hanımı", "nagaqueen", "naga", 2, 35, 50, 6, 85, "neutral", "naga", [melee("üç dişli mızrak", "pierce", 8, 3, [], "thrust"), ranged("dalga", "cold", 7, 3, ["magical"], "frost")], ["nagaempress"], { abilities: ["leadership"] }),
    nagaempress: unit("Naga İmparatoriçesi", "nagaqueen", "naga", 3, 54, 66, 6, 150, "neutral", "naga", [melee("üç dişli mızrak", "pierce", 11, 4, [], "thrust"), ranged("dalga", "cold", 10, 3, ["magical"], "frost")], [], { abilities: ["leadership"] }),
    nagawarrior: unit("Naga Savaşçı", "nagawarrior", "naga", 1, 15, 36, 6, 38, "chaotic", "naga", [melee("çift pala", "blade", 5, 4)], ["nagablademaster"]),
    nagablademaster: unit("Naga Kılıç Ustası", "nagawarrior", "naga", 2, 29, 51, 6, 90, "chaotic", "naga", [melee("çift pala", "blade", 7, 5)], ["nagamyrmidon"]),
    nagamyrmidon: unit("Naga Baş Muhafızı", "nagawarrior", "naga", 3, 48, 68, 7, 150, "chaotic", "naga", [melee("çift pala", "blade", 10, 5)], []),
    nagahunter: unit("Naga Avcı", "nagahunter", "naga", 1, 16, 32, 6, 36, "neutral", "naga", [melee("kuyruk", "impact", 5, 2, ["slow"], "slam"), ranged("zehirli ok", "pierce", 4, 3, ["poison"])], ["nagadeadeye"]),
    nagadeadeye: unit("Naga Keskin Göz", "nagahunter", "naga", 2, 30, 45, 6, 90, "neutral", "naga", [melee("kuyruk", "impact", 8, 2, ["slow"], "slam"), ranged("zehirli ok", "pierce", 7, 3, ["poison", "marksman"])]),
    nagawitch: unit("Naga Cadısı", "nagawitch", "naga", 1, 18, 27, 5, 42, "chaotic", "naga", [melee("asa", "impact", 4, 2), ranged("buz mızrağı", "cold", 7, 3, ["magical"], "frost")], ["nagaoracle"], { abilities: ["heals4"] }),
    nagaoracle: unit("Naga Kâhinesi", "nagawitch", "naga", 2, 36, 39, 5, 100, "chaotic", "naga", [melee("asa", "impact", 6, 2), ranged("buz mızrağı", "cold", 9, 4, ["magical"], "frost")], [], { abilities: ["heals8"] }),
    crab: unit("Dev Yengeç", "crab", "beast", 1, 17, 40, 4, 38, "neutral", "shell", [melee("kıskaç", "blade", 8, 2, [], "claw")], ["kingcrab"], { abilities: ["steadfast"] }),
    kingcrab: unit("Kral Yengeç", "crab", "beast", 2, 31, 58, 4, 100, "neutral", "shell", [melee("kıskaç", "blade", 13, 2, [], "claw")], [], { abilities: ["steadfast"] }),

    // çöl halkı
    desertlord: unit("Çöl Beyi", "desertlord", "nomad", 2, 35, 47, 6, 85, "lawful", "dunefoot", [melee("pala", "blade", 7, 4), ranged("yay", "pierce", 6, 2)], ["sultan"], { abilities: ["leadership"] }),
    sultan: unit("Kum Hakanı", "desertlord", "nomad", 3, 54, 62, 6, 150, "lawful", "dunefoot", [melee("pala", "blade", 10, 5), ranged("yay", "pierce", 9, 2)], [], { abilities: ["leadership"] }),
    dunesword: unit("Çift Palalı", "dunesword", "nomad", 1, 16, 32, 6, 38, "liminal", "dunefoot", [melee("çift pala", "blade", 4, 5)], ["bladedancer"], { abilities: ["skirmisher"] }),
    bladedancer: unit("Pala Dansçısı", "dunesword", "nomad", 2, 30, 46, 6, 85, "liminal", "dunefoot", [melee("çift pala", "blade", 6, 6)], ["sandstorm"], { abilities: ["skirmisher"] }),
    sandstorm: unit("Kum Fırtınası", "dunesword", "nomad", 3, 48, 60, 7, 150, "liminal", "dunefoot", [melee("çift pala", "blade", 9, 6)], [], { abilities: ["skirmisher"] }),
    dunespear: unit("Çöl Mızrakçısı", "dunespear", "nomad", 1, 14, 36, 5, 40, "lawful", "dunefoot", [melee("mızrak", "pierce", 6, 3, ["firststrike"], "thrust"), ranged("cirit", "pierce", 5, 2, [], "spear")], ["sunguard"]),
    sunguard: unit("Güneş Muhafızı", "dunespear", "nomad", 2, 27, 54, 5, 90, "lawful", "dunefoot", [melee("mızrak", "pierce", 9, 3, ["firststrike"], "thrust"), ranged("cirit", "pierce", 8, 2, [], "spear")]),
    dunearcher: unit("Çöl Okçusu", "dunearcher", "nomad", 1, 16, 30, 6, 40, "liminal", "dunefoot", [melee("hançer", "blade", 4, 2, [], "stab"), ranged("kompozit yay", "pierce", 5, 4)], ["hawkeye"]),
    hawkeye: unit("Atmaca", "dunearcher", "nomad", 2, 30, 43, 6, 90, "liminal", "dunefoot", [melee("hançer", "blade", 6, 2, [], "stab"), ranged("kompozit yay", "pierce", 8, 4, ["marksman"])]),
    firedancer: unit("Ateş Dansçısı", "firedancer", "nomad", 1, 19, 28, 6, 46, "lawful", "dunefoot", [melee("alevli tekme", "fire", 5, 3, [], "slash"), ranged("alev topu", "fire", 6, 3, ["magical"], "fireball")], ["flamecaller"]),
    flamecaller: unit("Alev Çağıran", "firedancer", "nomad", 2, 37, 40, 6, 105, "lawful", "dunefoot", [melee("alevli tekme", "fire", 7, 3), ranged("alev topu", "fire", 8, 4, ["magical"], "fireball")], [], { resist: { fire: 30 } }),
    camelrider: unit("Hecinsüvar", "camelrider", "nomad", 1, 18, 36, 8, 40, "lawful", "dunerider", [melee("pala", "blade", 6, 3), ranged("yay", "pierce", 5, 2)], ["camelknight"]),
    camelknight: unit("Kum Şahini", "camelrider", "nomad", 2, 33, 52, 9, 95, "lawful", "dunerider", [melee("pala", "blade", 9, 3), ranged("yay", "pierce", 7, 2)]),
    scorpion: unit("Dev Akrep", "scorpion", "beast", 1, 18, 38, 6, 40, "chaotic", "shell", [melee("iğne", "pierce", 4, 2, ["poison"], "bite"), melee("kıskaç", "blade", 6, 3, [], "claw")], ["emperorscorpion"]),
    emperorscorpion: unit("İmparator Akrep", "scorpion", "beast", 2, 33, 56, 6, 100, "chaotic", "shell", [melee("iğne", "pierce", 7, 2, ["poison"], "bite"), melee("kıskaç", "blade", 9, 3, [], "claw")]),

    // canavarlar, kervan
    elderdragon: unit("Kadim Ejderha", "elderdragon", "monster", 5, 150, 210, 5, 400, "neutral", "colossus", [melee("çene", "blade", 24, 2, [], "bite"), melee("kuyruk", "impact", 14, 4, ["slow"], "slam"), ranged("cehennem nefesi", "fire", 13, 4, ["marksman"], "breath")], [], { abilities: ["regenerates"] }),
    lavagolem: unit("Lav Golemi", "lavagolem", "monster", 4, 110, 150, 4, 300, "neutral", "colossus", [melee("lav yumruğu", "fire", 20, 2, [], "slam"), melee("ezme", "impact", 14, 3, [], "slam"), ranged("magma kusması", "fire", 11, 3, [], "fireball")], [], { resist: { blade: 40, pierce: 40, impact: -10, fire: 90, cold: -40, arcane: 0 } }),
    caravan: unit("Kervan", "caravan", "wagon", 1, 30, 60, 4, 500, "neutral", "wagon", [melee("kamçı", "impact", 3, 2)], []),
    // savaş makineleri ve gemiler: surlu ve denizli haritalarda her ordu kurabilir
    catapult: unit("Mancınık", "catapult", "engine", 1, 24, 34, 4, 70, "neutral", "wagon", [melee("kol", "impact", 4, 1, [], "slam")], [], { abilities: ["bombard", "siege"] }),
    transport: unit("Nakliye Gemisi", "transport", "engine", 1, 18, 42, 8, 70, "neutral", "ship", [melee("mahmuz", "impact", 6, 2, [], "slam"), ranged("güverte okçuları", "pierce", 4, 3)], [], { abilities: ["carrier"] }),
    warship: unit("Savaş Gemisi", "warship", "engine", 2, 30, 56, 7, 110, "neutral", "ship", [melee("mahmuz", "impact", 11, 2, [], "slam"), ranged("balista", "pierce", 10, 3)], []),
  });

  // Dallanan gelişim yollarının ikinci kolları ve onların ustaları
  Object.assign(TYPES, {
    huntsman: unit("Avcı", "bowman", "human", 2, 27, 44, 5, 70, "neutral", "smallfoot", [melee("av bıçağı", "blade", 6, 3), ranged("av yayı", "pierce", 8, 3)], ["ranger"], { abilities: ["ambush"] }),
    ranger: unit("Yaban Korucusu", "bowman", "human", 3, 47, 59, 6, 150, "neutral", "smallfoot", [melee("kılıç", "blade", 8, 4), ranged("av yayı", "pierce", 10, 4)], [], { abilities: ["ambush", "skirmisher"] }),
    cavalier: unit("Zırhlı Akıncı", "cavalry", "human", 3, 54, 66, 9, 150, "lawful", "mounted", [melee("süvari kılıcı", "blade", 11, 4), ranged("tatar yayı", "pierce", 16, 1)]),
    silvermage: unit("Gümüş Büyücü", "mage", "human", 3, 57, 50, 6, 180, "neutral", "smallfoot", [melee("asa", "impact", 7, 2), ranged("gümüş şimşek", "arcane", 10, 4, ["magical"], "holy")], [], { abilities: ["teleport"], resist: { arcane: 40, fire: 10, cold: 10 } }),
    trollhurler: unit("Kaya Atan Trol", "troll", "troll", 2, 29, 50, 4, 100, "chaotic", "largefoot", [melee("yumruk", "impact", 10, 2, [], "slam"), ranged("kaya", "impact", 17, 1, [], "boulder")], [], { abilities: ["regenerates"] }),
    pillager: unit("Yağmacı Kurt Binicisi", "wolfrider", "orc", 2, 31, 44, 9, 80, "chaotic", "wolf", [melee("kurt dişi", "blade", 6, 3, [], "bite"), melee("meşale", "fire", 8, 3), ranged("ağ", "impact", 5, 2, ["slow"], "net")], ["direrider"]),
    direrider: unit("Karakurt Beyi", "wolfrider", "orc", 3, 50, 65, 9, 150, "chaotic", "wolf", [melee("karakurt dişi", "blade", 9, 5, [], "bite"), ranged("ağ", "impact", 7, 2, ["slow"], "net")]),
    nightblade: unit("Gece Hançeri", "assassin", "orc", 3, 50, 47, 6, 150, "chaotic", "elusive", [melee("hançer", "blade", 11, 3, ["backstab"], "stab"), ranged("zehirli bıçak", "blade", 9, 3, ["marksman", "poison"], "knife")], [], { abilities: ["skirmisher"] }),
    shadowblade: unit("Gölge Bıçağı", "thief", "human", 3, 46, 44, 7, 150, "chaotic", "elusive", [melee("çift hançer", "blade", 9, 4, ["backstab"], "stab"), ranged("bıçak", "blade", 7, 4, [], "knife")], [], { abilities: ["skirmisher", "concealment"] }),
    elfsorceress: unit("Elf Büyücüsü", "elfshaman", "elf", 2, 33, 38, 5, 100, "neutral", "woodland", [melee("asa", "impact", 4, 2), ranged("sarmaşık", "impact", 4, 3, ["slow"], "vine"), ranged("yıldız ateşi", "arcane", 8, 4, ["magical"], "holy")], ["elfenchantress"]),
    elfenchantress: unit("Elf Tılsımcısı", "elfshaman", "elf", 3, 53, 47, 5, 180, "neutral", "woodland", [melee("asa", "impact", 6, 2), ranged("sarmaşık", "impact", 5, 4, ["slow"], "vine"), ranged("yıldız ateşi", "arcane", 10, 5, ["magical"], "holy")], [], { abilities: ["teleport"] }),
    elfoutrider: unit("Elf Akıncısı", "elfscout", "elf", 3, 50, 59, 10, 150, "neutral", "woodrider", [melee("kılıç", "blade", 11, 4), ranged("yay", "pierce", 9, 3)], [], { abilities: ["skirmisher"] }),
    deathblade: unit("Ölüm Kılıcı", "skeleton", "undead", 2, 28, 39, 6, 85, "chaotic", "undeadfoot", [melee("çift balta", "blade", 8, 5)], [], { abilities: ["submerge"] }),
    shadow: unit("Gölge", "ghost", "undead", 2, 38, 24, 7, 90, "chaotic", "spirit", [melee("gölge pençe", "blade", 8, 3, ["backstab"], "claw")], ["nightgaunt"], { abilities: ["nightstalk", "skirmisher"] }),
    nightgaunt: unit("Gece Kâbusu", "ghost", "undead", 3, 52, 35, 8, 150, "chaotic", "spirit", [melee("gölge pençe", "blade", 10, 4, ["backstab"], "claw")], [], { abilities: ["nightstalk", "skirmisher"] }),
    ghast: unit("Leş Devi", "ghoul", "undead", 3, 48, 62, 5, 150, "chaotic", "gruefoot", [melee("çene", "blade", 13, 2, [], "bite"), melee("pençe", "blade", 9, 3, ["poison"], "claw")], [], { abilities: ["feeding"] }),
    gryphonlord: unit("Grifon Beyi", "gryphon", "gryphon", 3, 56, 69, 10, 150, "neutral", "gryphon", [melee("pençe", "blade", 14, 3, [], "bite"), ranged("fırlatma baltası", "blade", 9, 2, [], "knife")]),
    arbiter: unit("Ejder Hakemi", "drakeclasher", "drake", 2, 31, 62, 5, 95, "lawful", "drakefoot", [melee("teber", "blade", 11, 3, ["firststrike"]), melee("teber dürtme", "pierce", 15, 2, ["firststrike"], "thrust")], ["warden"]),
    warden: unit("Ejder Kale Bekçisi", "drakeclasher", "drake", 3, 49, 84, 5, 150, "lawful", "drakefoot", [melee("teber", "blade", 16, 3, ["firststrike"]), melee("teber dürtme", "pierce", 23, 2, ["firststrike"], "thrust")], [], { abilities: ["steadfast"] }),
    hurricane: unit("Kasırga Ejderi", "drakeglider", "drake", 3, 48, 58, 9, 150, "lawful", "drakefly", [melee("çarpma", "impact", 13, 2, [], "claw"), ranged("ateş nefesi", "fire", 6, 5, ["marksman"], "breath")], [], { abilities: ["skirmisher"] }),
    saurianflanker: unit("Kertenkele Gölgesi", "saurian", "saurian", 3, 48, 47, 7, 150, "chaotic", "lizard", [melee("zıpkın", "pierce", 7, 5, ["backstab"], "thrust"), ranged("zıpkın", "pierce", 7, 3, [], "spear")], [], { abilities: ["skirmisher", "ambush"] }),
    oracle: unit("Kertenkele Lanetçisi", "augur", "saurian", 2, 31, 29, 6, 90, "chaotic", "lizard", [melee("asa", "impact", 6, 3), ranged("kara lanet", "cold", 10, 3, ["magical"], "frost")]),
    nagastalker: unit("Naga Zehir Ustası", "nagahunter", "naga", 3, 48, 58, 7, 150, "neutral", "naga", [melee("kuyruk", "impact", 10, 2, ["slow"], "slam"), ranged("zehirli ok", "pierce", 10, 3, ["poison", "marksman"])], [], { abilities: ["ambush", "submerge"] }),
    duneraider: unit("Çöl Akıncısı", "dunespear", "nomad", 2, 28, 47, 6, 90, "liminal", "dunefoot", [melee("kanca pala", "blade", 8, 3), ranged("zıpkın", "pierce", 8, 3, [], "spear")], ["sandreaver"], { abilities: ["skirmisher"] }),
    sandreaver: unit("Kum Biçen", "dunespear", "nomad", 3, 48, 62, 6, 150, "liminal", "dunefoot", [melee("kanca pala", "blade", 12, 4), ranged("zıpkın", "pierce", 11, 3, [], "spear")], [], { abilities: ["skirmisher"] }),
    basilisk: unit("Şahmeran Basilisk", "basilisk", "monster", 3, 75, 72, 5, 180, "liminal", "lizard", [melee("diş", "blade", 13, 2, ["poison"], "bite"), ranged("taşlaştıran bakış", "arcane", 5, 2, ["petrify"], "gaze")], [], { resist: { blade: 20, pierce: 10, impact: 0, fire: -10, cold: -20, arcane: 20 } }),
  });
  // Buz halkı: alacakaranlıkta güçlenir, buzda ve dağda evindedir, ateşten korkar.
  Object.assign(TYPES, {
    frostjarl: unit("Buz Beyi", "frostjarl", "frost", 2, 35, 50, 5, 80, "liminal", "frostfoot", [melee("çift ağızlı balta", "blade", 9, 3), ranged("fırlatma baltası", "blade", 6, 2, [], "knife")], ["frostking"], { abilities: ["leadership"] }),
    frostking: unit("Kış Kralı", "frostjarl", "frost", 3, 54, 68, 5, 150, "liminal", "frostfoot", [melee("kış çekici", "impact", 14, 3, [], "slam"), ranged("buz soluğu", "cold", 7, 3, ["slow"], "frost")], [], { abilities: ["leadership"] }),
    klansman: unit("Klan Savaşçısı", "klansman", "frost", 1, 14, 40, 5, 42, "liminal", "frostfoot", [melee("balta", "blade", 6, 3), ranged("fırlatma baltası", "blade", 5, 1, [], "knife")], ["huskarl"]),
    huskarl: unit("Ayaz Muhafızı", "klansman", "frost", 2, 27, 57, 5, 66, "liminal", "frostfoot", [melee("uzun balta", "blade", 10, 3)], ["winterlord"], { resist: { blade: 15, pierce: 10 } }),
    winterlord: unit("Kış Kahramanı", "klansman", "frost", 3, 48, 77, 5, 150, "liminal", "frostfoot", [melee("çifte balta", "blade", 10, 4), melee("ayaz ağzı", "cold", 9, 3, ["slow"])], [], { resist: { blade: 20, pierce: 15 } }),
    snowhunter: unit("Kar Avcısı", "snowhunter", "frost", 1, 17, 30, 5, 42, "liminal", "frostfoot", [melee("kısa bıçak", "blade", 4, 2), ranged("kemik yay", "pierce", 6, 3)], ["snowstalker"], { abilities: ["ambush"] }),
    snowstalker: unit("Ak İz Sürücü", "snowhunter", "frost", 2, 31, 44, 6, 82, "liminal", "frostfoot", [melee("av bıçağı", "blade", 6, 3), ranged("boynuz yay", "pierce", 9, 3)], ["stormeye"], { abilities: ["ambush"] }),
    stormeye: unit("Fırtına Gözü", "snowhunter", "frost", 3, 49, 56, 6, 150, "liminal", "frostfoot", [melee("buz hançeri", "cold", 7, 3), ranged("fırtına yayı", "pierce", 12, 3), ranged("ayaz oku", "cold", 9, 3, ["slow"])], [], { abilities: ["ambush"] }),
    icewitch: unit("Buz Cadısı", "icewitch", "frost", 1, 17, 26, 5, 34, "neutral", "frostfoot", [melee("asa", "impact", 4, 2), ranged("buz kıymığı", "cold", 4, 3, ["slow"], "frost")], ["frostcaller"], { abilities: ["heals4"] }),
    frostcaller: unit("Ayaz Çağıran", "icewitch", "frost", 2, 33, 38, 5, 80, "neutral", "frostfoot", [melee("asa", "impact", 5, 2), ranged("ayaz mızrağı", "cold", 7, 3, ["slow"], "frost")], ["wintermother"], { abilities: ["heals8"] }),
    wintermother: unit("Kış Ana", "icewitch", "frost", 3, 53, 48, 5, 150, "neutral", "frostfoot", [melee("asa", "impact", 7, 2), ranged("ayaz mızrağı", "cold", 8, 4, ["slow"], "frost"), ranged("kara kış", "cold", 13, 2, ["magical"], "frost")], [], { abilities: ["heals8"] }),
    bearrider: unit("Ayı Binicisi", "bearrider", "frost", 1, 22, 43, 6, 46, "liminal", "bear", [melee("ayı pençesi", "blade", 8, 2, [], "bite"), melee("mızrak", "pierce", 6, 2, ["firststrike"], "thrust")], ["bearknight"]),
    bearknight: unit("Zırhlı Ayı Binicisi", "bearrider", "frost", 2, 38, 62, 6, 100, "liminal", "bear", [melee("ayı pençesi", "blade", 11, 2, [], "bite"), melee("balta", "blade", 8, 3)], ["bearlord"], { resist: { blade: 25, pierce: 20 } }),
    bearlord: unit("Ak Ayı Beyi", "bearrider", "frost", 3, 56, 82, 7, 150, "liminal", "bear", [melee("ayı pençesi", "blade", 14, 2, [], "bite"), melee("glev", "blade", 10, 4)], [], { resist: { blade: 30, pierce: 25 } }),
    youngyeti: unit("Genç Yeti", "yeti", "yeti", 1, 17, 43, 5, 38, "liminal", "yetifoot", [melee("yumruk", "impact", 8, 2, [], "slam")], ["yeti"]),
    yeti: unit("Yeti", "yeti", "yeti", 2, 31, 62, 5, 72, "liminal", "yetifoot", [melee("koca yumruk", "impact", 14, 2, [], "slam"), ranged("kartopu", "cold", 7, 1, ["slow"], "boulder")], ["mountainyeti"]),
    mountainyeti: unit("Dağ Yetisi", "yeti", "yeti", 3, 51, 84, 5, 150, "liminal", "yetifoot", [melee("buz topuzu", "impact", 18, 2, [], "slam"), ranged("buz kayası", "cold", 13, 1, ["slow"], "boulder")]),
    snowwolf: unit("Kar Kurdu", "snowwolf", "wolf", 1, 14, 27, 8, 30, "liminal", "snowpaw", [melee("diş", "blade", 5, 3, [], "bite")], ["whitefang"]),
    whitefang: unit("Ak Diş", "snowwolf", "wolf", 2, 27, 43, 9, 80, "liminal", "snowpaw", [melee("diş", "blade", 7, 4, [], "bite"), melee("ayaz ısırığı", "cold", 7, 3, ["slow"], "bite")]),
  });

  // Japonlar: gündüz savaşır, az ama ağır vururlar. Yalnız ninja geceyi bekler.
  Object.assign(TYPES, {
    daimyo: unit("Daimyo", "daimyo", "japan", 2, 36, 53, 5, 80, "lawful", "smallfoot", [melee("katana", "blade", 11, 3, [], "slash"), ranged("yumi", "pierce", 8, 2)], ["shogun"], { abilities: ["leadership"], resist: { blade: 15, pierce: 10 } }),
    shogun: unit("Şogun", "daimyo", "japan", 3, 56, 69, 5, 150, "lawful", "smallfoot", [melee("nodaçi", "blade", 19, 2, [], "slash"), ranged("yumi", "pierce", 11, 2)], [], { abilities: ["leadership"], resist: { blade: 25, pierce: 20 } }),
    samurai: unit("Samuray", "samurai", "japan", 1, 20, 41, 4, 44, "lawful", "armored", [melee("iki elli katana", "blade", 13, 2, [], "slash")], ["hatamoto"]),
    hatamoto: unit("Hatamoto", "samurai", "japan", 2, 37, 58, 4, 84, "lawful", "armored", [melee("nodaçi", "blade", 19, 2, [], "slash")], ["kensei"]),
    kensei: unit("Kensei", "samurai", "japan", 3, 58, 74, 4, 150, "lawful", "armored", [melee("çift katana", "blade", 15, 4, [], "slash"), melee("tek kesik", "blade", 38, 1, ["firststrike"], "slash")]),
    yumi: unit("Yumi Okçusu", "yumi", "japan", 1, 17, 32, 5, 40, "lawful", "smallfoot", [melee("kısa kılıç", "blade", 5, 2), ranged("yumi", "pierce", 10, 2)], ["yumimaster"]),
    yumimaster: unit("Kyudo Ustası", "yumi", "japan", 2, 32, 45, 5, 84, "lawful", "smallfoot", [melee("kısa kılıç", "blade", 7, 2), ranged("yumi", "pierce", 14, 2, ["marksman"])], ["windarcher"]),
    windarcher: unit("Rüzgâr Okçusu", "yumi", "japan", 3, 51, 57, 6, 150, "lawful", "smallfoot", [melee("kısa kılıç", "blade", 9, 3), ranged("yumi", "pierce", 18, 2, ["marksman"]), ranged("rüzgâr oku", "arcane", 12, 2, ["magical"])]),
    yaririder: unit("Atlı Mızraklı", "yaririder", "japan", 1, 20, 37, 8, 42, "lawful", "mounted", [melee("yari", "pierce", 8, 2, ["firststrike"], "thrust")], ["kibarider"]),
    kibarider: unit("Kiba Süvarisi", "yaririder", "japan", 2, 37, 53, 8, 95, "lawful", "mounted", [melee("yari", "pierce", 11, 2, ["firststrike"], "thrust"), melee("mızrak hücumu", "pierce", 13, 2, ["charge"], "thrust")], ["redrider"], { resist: { blade: 25, impact: 30 } }),
    redrider: unit("Kızıl Zırhlı", "yaririder", "japan", 3, 57, 69, 8, 150, "lawful", "mounted", [melee("yari", "pierce", 13, 3, ["firststrike"], "thrust"), melee("mızrak hücumu", "pierce", 19, 2, ["charge"], "thrust")], [], { resist: { blade: 30, impact: 35, pierce: 0 } }),
    ninja: unit("Ninja", "ninja", "japan", 1, 17, 27, 6, 38, "chaotic", "elusive", [melee("ninjato", "blade", 19, 1, [], "stab"), ranged("zehirli şuriken", "blade", 4, 2, ["poison"], "shuriken")], ["shinobi"]),
    shinobi: unit("Şinobi", "ninja", "japan", 2, 34, 38, 6, 84, "chaotic", "elusive", [melee("ninjato", "blade", 27, 1, [], "stab"), ranged("zehirli şuriken", "blade", 5, 3, ["poison"], "shuriken")], ["shadowninja"], { abilities: ["nightstalk"] }),
    shadowninja: unit("Gölge Ustası", "ninja", "japan", 3, 54, 51, 7, 150, "chaotic", "elusive", [melee("gölge kesiği", "blade", 40, 1, [], "stab"), ranged("zehirli şuriken", "blade", 7, 3, ["poison", "marksman"], "shuriken")], [], { abilities: ["nightstalk", "skirmisher"] }),
    kitsune: unit("Kitsune", "kitsune", "kami", 1, 17, 26, 8, 34, "lawful", "foxpaw", [melee("diş", "blade", 5, 2, [], "bite"), ranged("tilki ateşi", "fire", 4, 3, ["magical"], "foxfire")], ["kitsune5"], { abilities: ["skirmisher"] }),
    kitsune5: unit("Beş Kuyruklu Kitsune", "kitsune", "kami", 2, 32, 37, 9, 84, "lawful", "foxpaw", [melee("diş", "blade", 7, 3, [], "bite"), ranged("tilki ateşi", "fire", 7, 3, ["magical"], "foxfire")], ["kitsune9"], { abilities: ["skirmisher"] }),
    kitsune9: unit("Dokuz Kuyruklu Kitsune", "kitsune", "kami", 3, 54, 50, 10, 150, "lawful", "foxpaw", [melee("diş", "arcane", 8, 3, [], "bite"), ranged("tilki ateşi", "fire", 9, 4, ["magical"], "foxfire")], [], { abilities: ["skirmisher", "illuminates"] }),
    jorogumo: unit("Örümcek Kadın", "jorogumo", "yokai", 1, 18, 32, 5, 38, "lawful", "spiderfoot", [melee("zehirli bacak", "pierce", 5, 2, ["poison"], "bite"), ranged("büyülü ağ", "arcane", 6, 2, ["slow", "magical"], "web")], ["webweaver"]),
    webweaver: unit("Ağ Ören", "jorogumo", "yokai", 2, 35, 45, 5, 84, "lawful", "spiderfoot", [melee("zehirli bacak", "pierce", 7, 3, ["poison"], "bite"), ranged("büyülü ağ", "arcane", 8, 3, ["slow", "magical"], "web")], ["silkqueen"]),
    silkqueen: unit("İpek Kraliçesi", "jorogumo", "yokai", 3, 56, 58, 5, 150, "lawful", "spiderfoot", [melee("zehirli bacak", "pierce", 10, 3, ["poison"], "bite"), ranged("büyülü ağ", "arcane", 10, 3, ["slow", "magical"], "web"), ranged("ipek fırtınası", "arcane", 15, 2, ["magical"], "web")]),
  });

  // Her orduya yeni kollar: eskrimciler, goblinler, kemik süvariler, cüce kâşifler, denizkızları, otacılar, mamutlar, oniler.
  const BONES = { blade: 30, pierce: 40, impact: -20, fire: -20, cold: 50, arcane: -80 };
  Object.assign(TYPES, {
    fencer: unit("Eskrimci", "fencer", "human", 1, 16, 28, 6, 42, "lawful", "elusive", [melee("meç", "blade", 4, 4, [], "stab")], ["duelist"], { abilities: ["skirmisher"] }),
    duelist: unit("Düellocu", "fencer", "human", 2, 32, 44, 7, 90, "lawful", "elusive", [melee("meç", "blade", 5, 5, [], "stab"), ranged("çakmaklı tabanca", "pierce", 12, 1, [], "gun")], ["virtuoso"], { abilities: ["skirmisher"] }),
    virtuoso: unit("Kılıç Virtüözü", "fencer", "human", 3, 54, 60, 7, 150, "lawful", "elusive", [melee("meç", "blade", 8, 5, ["firststrike"], "stab"), ranged("çift tabanca", "pierce", 12, 2, [], "gun")], [], { abilities: ["skirmisher"] }),
    paladin: unit("Paladin", "horseman", "human", 3, 60, 66, 8, 150, "lawful", "mounted", [melee("kutsal kılıç", "arcane", 8, 5), melee("süvari kargısı", "pierce", 14, 2, ["charge"], "thrust")], [], { abilities: ["heals4"], resist: { blade: 30, impact: 30, arcane: 50 } }),

    goblin: unit("Goblin Mızrakçı", "goblin", "orc", 0, 9, 19, 5, 20, "chaotic", "orcishfoot", [melee("sivri kazık", "pierce", 6, 2, ["firststrike"], "thrust")], ["impaler", "rouser"]),
    impaler: unit("Goblin Kazıkçı", "goblin", "orc", 1, 14, 29, 5, 50, "chaotic", "orcishfoot", [melee("uzun kazık", "pierce", 7, 3, ["firststrike"], "thrust"), ranged("kazık fırlatma", "pierce", 6, 1, [], "spear")]),
    rouser: unit("Goblin Kışkırtıcı", "goblin", "orc", 1, 16, 32, 5, 50, "chaotic", "orcishfoot", [melee("sancak mızrağı", "pierce", 6, 3, ["firststrike"], "thrust")], [], { abilities: ["leadership"] }),

    skelrider: unit("İskelet Süvari", "skelrider", "undead", 1, 20, 33, 8, 40, "chaotic", "mounted", [melee("kırık balta", "blade", 6, 3), melee("toynak", "impact", 5, 2, [], "slam")], ["boneknight"], { resist: BONES }),
    boneknight: unit("Kemik Şövalye", "skelrider", "undead", 2, 35, 48, 8, 90, "chaotic", "mounted", [melee("kemik kargı", "pierce", 11, 2, ["charge"], "thrust"), melee("pala", "blade", 7, 4)], ["deathknight"], { resist: BONES }),
    deathknight: unit("Ölüm Şövalyesi", "skelrider", "undead", 3, 56, 68, 8, 150, "chaotic", "mounted", [melee("lanetli kılıç", "blade", 11, 4), melee("kara kargı", "cold", 13, 2, ["charge"], "thrust"), ranged("mezar nefesi", "cold", 9, 2, ["magical"], "frost")], [], { abilities: ["leadership"], resist: BONES }),
    dreadbat: unit("Dehşet Yarasası", "bat", "bat", 3, 41, 42, 9, 150, "chaotic", "fly", [melee("kan dişi", "blade", 7, 6, ["drain", "swarm"], "claw")], [], { abilities: ["nightstalk"] }),

    dwarfscout: unit("Cüce Kâşif", "dwarfscout", "dwarf", 1, 16, 31, 6, 38, "neutral", "dwarvish", [melee("el baltası", "blade", 5, 3), ranged("fırlatma baltası", "blade", 5, 2, [], "knife")], ["pathfinder"]),
    pathfinder: unit("Cüce Yol Açan", "dwarfscout", "dwarf", 2, 30, 46, 6, 85, "neutral", "dwarvish", [melee("el baltası", "blade", 8, 3), ranged("fırlatma baltası", "blade", 7, 2, [], "knife")], ["explorer"], { abilities: ["skirmisher"] }),
    explorer: unit("Derinyol Gezgini", "dwarfscout", "dwarf", 3, 49, 62, 7, 150, "neutral", "dwarvish", [melee("çift balta", "blade", 10, 4), ranged("fırlatma baltası", "blade", 10, 2, ["marksman"], "knife")], [], { abilities: ["skirmisher"] }),

    mermaid: unit("Denizkızı", "mermaid", "mer", 1, 18, 28, 6, 42, "lawful", "swimmer", [melee("mercan asa", "impact", 4, 2), ranged("su küresi", "cold", 6, 3, ["magical"], "water")], ["enchantress"]),
    enchantress: unit("Dalga Büyücüsü", "mermaid", "mer", 2, 34, 39, 6, 95, "lawful", "swimmer", [melee("mercan asa", "impact", 6, 2), ranged("köpüren dalga", "cold", 7, 4, ["magical"], "water")], ["siren"]),
    siren: unit("Siren", "mermaid", "mer", 3, 54, 52, 6, 150, "lawful", "swimmer", [melee("inci asa", "impact", 8, 2), ranged("köpüren dalga", "cold", 9, 4, ["magical"], "water"), ranged("siren şarkısı", "arcane", 7, 3, ["slow", "magical"], "star")], [], { abilities: ["submerge"] }),

    herbalist: unit("Çöl Otacısı", "herbalist", "nomad", 1, 17, 27, 5, 36, "lawful", "dunefoot", [melee("sopa", "impact", 5, 2), ranged("yakıcı iksir", "fire", 5, 2, ["slow"], "fireball")], ["physician"], { abilities: ["heals4"] }),
    physician: unit("Kumların Hekimi", "herbalist", "nomad", 2, 33, 41, 5, 100, "lawful", "dunefoot", [melee("sopa", "impact", 7, 2), ranged("yakıcı iksir", "fire", 8, 3, ["slow"], "fireball")], [], { abilities: ["heals8"] }),

    mammoth: unit("Mamut", "mammoth", "beast", 1, 25, 60, 4, 54, "liminal", "bear", [melee("savurma dişi", "pierce", 9, 2, [], "bite"), melee("ezme", "impact", 7, 2, [], "slam")], ["warmammoth"], { resist: { blade: 15, pierce: -10, impact: 20 } }),
    warmammoth: unit("Savaş Mamutu", "mammoth", "beast", 2, 44, 88, 4, 130, "liminal", "bear", [melee("çelik diş", "pierce", 13, 2, [], "bite"), melee("ezme", "impact", 10, 3, [], "slam"), ranged("sepetteki avcı", "pierce", 7, 2)], [], { abilities: ["siege"], resist: { blade: 25, pierce: 0, impact: 25 } }),

    oni: unit("Oni", "oni", "oni", 1, 19, 45, 5, 42, "lawful", "largefoot", [melee("kanabo", "impact", 9, 2, [], "slam")], ["akaoni"]),
    akaoni: unit("Kızıl Oni", "oni", "oni", 2, 35, 62, 5, 88, "lawful", "largefoot", [melee("demir kanabo", "impact", 15, 2, [], "slam"), ranged("kor nefesi", "fire", 5, 3, [], "breath")], ["oniboss"], { resist: { fire: 25 } }),
    oniboss: unit("Oni Hükümdarı", "oni", "oni", 3, 56, 80, 5, 150, "lawful", "largefoot", [melee("altın kanabo", "impact", 20, 2, [], "slam"), melee("nodaçi", "blade", 12, 3), ranged("kor nefesi", "fire", 8, 3, [], "breath")], [], { resist: { fire: 35 } }),

    // sancaksız canavarlar: kiralık devler, zindan ve av bekçileri
    ogre: unit("Ogre", "ogre", "ogre", 2, 30, 60, 4, 70, "chaotic", "largefoot", [melee("kütük", "impact", 13, 2, [], "slam"), ranged("kaya", "impact", 11, 1, [], "boulder")], ["ogrechief"]),
    ogrechief: unit("Ogre Şefi", "ogre", "ogre", 3, 50, 84, 4, 150, "chaotic", "largefoot", [melee("zincirli gürz", "impact", 19, 2, [], "slam"), ranged("kaya", "impact", 17, 1, [], "boulder")], [], { abilities: ["leadership"] }),
    spider: unit("Dev Örümcek", "spider", "beast", 2, 34, 54, 5, 100, "chaotic", "spiderfoot", [melee("zehirli diş", "pierce", 11, 2, ["poison"], "bite"), ranged("ağ", "blade", 6, 3, ["slow"], "web")]),
    firespirit: unit("Ateş Ruhu", "firespirit", "spirit", 1, 20, 24, 6, 44, "lawful", "spirit", [melee("alev kolu", "fire", 6, 3, [], "claw"), ranged("kıvılcım yağmuru", "fire", 5, 3, ["magical"], "fireball")], [], { abilities: ["illuminates"], resist: { fire: 100, cold: -50, blade: 40, pierce: 40, impact: 20, arcane: -10 } }),
    seaserpent: unit("Deniz Yılanı", "seaserpent", "monster", 4, 90, 124, 7, 280, "neutral", "naga", [melee("çene", "blade", 17, 2, [], "bite"), melee("sarılma", "impact", 9, 4, ["slow"], "slam"), ranged("tuzlu püskürtme", "cold", 9, 3, ["magical"], "water")], [], { abilities: ["submerge"], resist: { cold: 40, fire: 10, pierce: -10, blade: 10 } }),
    bonedragon: unit("Kemik Ejderha", "bonedragon", "monster", 5, 130, 170, 6, 400, "chaotic", "colossus", [melee("kemik çene", "blade", 21, 2, ["drain"], "bite"), melee("kuyruk", "impact", 13, 3, [], "slam"), ranged("ölü nefesi", "cold", 12, 4, ["magical"], "frost")], [], { resist: { blade: 40, pierce: 60, impact: -20, fire: -10, cold: 70, arcane: -50 } }),
  });

  const BRANCHES = {
    bowman: ["longbowman", "huntsman"], dragoon: ["cavalier"], troll: ["bigtroll", "trollhurler"], wolfrider: ["wolfknight", "pillager"], wolfknight: ["direrider"], slayer: ["nightblade"],
    rogue: ["shadowblade"], elffighter: ["elfhero", "elfcaptain"], elfshaman: ["elfdruid", "elfsorceress"], elfrider: ["elfoutrider"], skeleton: ["revenant", "deathblade"],
    ghost: ["wraith", "shadow"], necrophage: ["ghast"], gryphonmaster: ["gryphonlord"], drakeclasher: ["drakethrasher", "arbiter"], skydrake: ["hurricane"], sauriansoldier: ["saurianflanker"],
    augur: ["soothsayer", "oracle"], nagadeadeye: ["nagastalker"], dunespear: ["sunguard", "duneraider"],
  };
  for (const [from, to] of Object.entries(BRANCHES)) TYPES[from].adv = to;
  const ADVANCES = {
    swordsman: "master_at_arms", pikeman: "halberdier", longbowman: "masterbowman", whitemage: "lightmage", shocktrooper: "ironmauler", bloodbat: "dreadbat",
    warrior: "orcwarlord", bigtroll: "trollwarrior", crossbowman: "orcslurbow", elfhero: "elfchampion", elfmarksman: "elfsharpshooter", elfdruid: "elfshyde", elderwose: "ancientwose",
    revenant: "draug", boneshooter: "banebow", wraith: "spectre", darksorcerer: "lich", steelclad: "runemaster", thunderguard: "dragonguard", stalwart: "sentinel",
    firedrake: "inferno", drakewarrior: "drakeblade", drakethrasher: "drakeenforcer", deathblade: "draug",
  };
  for (const [from, to] of Object.entries(ADVANCES)) TYPES[from].adv = [to];
  TYPES.redmage.adv = ["archmage", "silvermage"];
  TYPES.knight.adv = ["grandknight", "paladin"];
  // Her birimin kendi modeli var; family, aynı soydan gelenlerin ortak duruş ve ışımasını seçer.
  for (const [key, type] of Object.entries(TYPES)) {
    type.family = type.model;
    if (window.MODEL_INDEX?.[key]) type.model = key;
  }
  // Saklanabilen birimler: her hamlede bütün orduyu yoklamamak için baştan işaretlenir.
  for (const type of Object.values(TYPES)) type.stealth = type.abilities.some((a) => ["ambush", "submerge", "concealment", "nightstalk"].includes(a));

  // power: önder gücü (orijinal oyunda yok); cooldown tur cinsinden
  // aiIncome: ordu bilgisayardayken tur başına ek altın (denge denemelerinden)
  const FACTIONS = {
    human: {
      name: "Krallık Sancağı", people: "İnsanlar", leader: "lieutenant", aiIncome: 7, color: "#2f6fe0", leaderName: "Aldric", castle: "stone", village: "village_human",
      note: "Her göreve uygun bir askeri olan dengeli ordu. Gündüz saldır, gece surlara çekil.",
      power: { id: "banner", name: "Sancak Çağrısı", cooldown: 4, note: "3 hex içindeki dostların bu tur %25 fazla vurur." },
      recruits: { spearman: 4, bowman: 2, mage: 2.2, heavy: 1.2, cavalry: 1.5, horseman: 0.8, fencer: 1.3, merman: 0.5 },
      names: ["Edren", "Corwin", "Halric", "Bram", "Osric", "Tomlin", "Garet", "Wystan", "Rowan", "Leof", "Merek", "Doran", "Alwin", "Sefton", "Hugo", "Perrin", "Cadoc", "Ivor"],
    },
    orc: {
      name: "Kızıl Pala Sürüsü", people: "Orklar", leader: "ruler", aiIncome: 3, color: "#d0312d", leaderName: "Gorzhak", castle: "wood", village: "village_orc",
      note: "Ucuz, kalabalık ve öfkeli. Gündüzü atlat, geceyi bekle, sonra ez.",
      power: { id: "warcry", name: "Savaş Narası", cooldown: 4, note: "3 hex içindeki dostlar bu tur 2 hareket kazanır." },
      recruits: { grunt: 4.5, troll: 2.2, wolfrider: 1.2, orcarcher: 1.8, assassin: 1.6, goblin: 1.4 },
      names: ["Urgash", "Mogru", "Drazk", "Krull", "Snagga", "Vrok", "Hurgh", "Bolgar", "Zugt", "Rakk", "Gharm", "Skarn", "Thokk", "Narzug", "Grimsh", "Pruk", "Ozgar"],
    },
    elf: {
      name: "Yeşilyaprak Meclisi", people: "Elfler", leader: "elfcaptain", aiIncome: 1, color: "#2fa35a", leaderName: "Ilyandir", castle: "wood", tint: "#a9c78a", village: "village_elf",
      note: "Ormanın efendileri. Ağaçların içinden savaş, entlerini pusuya yatır.",
      power: { id: "roots", name: "Kök Sarması", cooldown: 4, note: "4 hex içindeki düşmanları yavaşlatır." },
      recruits: { elffighter: 3.6, elfarcher: 2.6, elfshaman: 1.4, elfscout: 1, wose: 1.4, mage: 1, merman: 0.4 },
      names: ["Aelar", "Faelyn", "Loriel", "Thalion", "Sylas", "Elowen", "Caelum", "Miriel", "Nithral", "Eryndor", "Vaelis", "Ithilwen", "Orophin", "Saelia", "Taelor"],
    },
    undead: {
      name: "Kara Taç Lejyonu", people: "Ölümsüzler", leader: "necromancer", aiIncome: 8, color: "#8a5cd0", leaderName: "Malakar", castle: "stone", tint: "#8d84a0", village: "village_undead",
      note: "Yorulmaz, korkmaz, zehirlenmez. Öldürdüğün düşman senin safında kalkar.",
      power: { id: "raise", name: "Mezar Çağrısı", cooldown: 5, note: "Önderin çevresinde 2 yürüyen ceset kalkar." },
      recruits: { skeleton: 3.2, skelarcher: 2, ghoul: 1.6, adept: 2.2, ghost: 1, bat: 1, corpse: 1.6, skelrider: 1.2 },
      names: ["Mortis", "Vexar", "Nulgath", "Sorn", "Draugen", "Karth", "Zareth", "Morvain", "Ulric", "Shade", "Grimwald", "Ossian", "Thanis", "Vorr"],
    },
    dwarf: {
      name: "Demirdağ Birliği", people: "Cüceler", leader: "dwarflord", aiIncome: 0, color: "#e08a22", leaderName: "Thrain", castle: "stone", tint: "#c9b48c", village: "village_dwarf",
      note: "Yavaş ama yıkılmaz. Tepeyi tut, düşman sana gelsin, tüfekler konuşsun.",
      power: { id: "stoneskin", name: "Taş Deri", cooldown: 4, note: "3 hex içindeki dostlar bir sonraki turuna kadar %25 az hasar alır." },
      recruits: { dwarffighter: 3.6, thunderer: 2.2, guardsman: 1.2, ulfserker: 1.2, gryphon: 1, dwarfscout: 1.1, thief: 1.4 },
      names: ["Borin", "Durgan", "Hrothi", "Kazrik", "Thovar", "Grundi", "Balrin", "Orsik", "Dvalin", "Rurik", "Torgun", "Brokk", "Gimrin", "Skalf"],
    },
    drake: {
      name: "Ateşkanat Uçuşu", people: "Ejderler", leader: "drakeflare", aiIncome: -3, color: "#14b3bf", leaderName: "Karrag", castle: "wood", tint: "#d49a78", village: "village_drake",
      note: "Dağ, su demez uçar ve yakar. Zor vurulmaz, o yüzden önce vur.",
      power: { id: "inferno", name: "Alev Yağmuru", cooldown: 5, note: "3 hex içindeki tüm düşmanlara 8 ateş hasarı verir (öldürmez)." },
      recruits: { drakeburner: 2.6, drakefighter: 2.6, drakeclasher: 2, drakeglider: 1.2, saurian: 2, augur: 1.6, firespirit: 1.1 },
      names: ["Vraskar", "Ignar", "Sszarik", "Pyrrak", "Rhaxas", "Thyrax", "Kerrak", "Azzur", "Drovak", "Ember", "Skorr", "Xiraz", "Morrakh", "Tzerin"],
    },
  };

  Object.assign(FACTIONS, {
    naga: {
      name: "Derinler Hanedanı", people: "Nagalar", leader: "nagaqueen", aiIncome: 3, color: "#c23b8f", leaderName: "Sshyrra", castle: "stone", tint: "#8fb5a4", village: "village_naga",
      note: "Suyun ve bataklığın sahipleri. Karada savaşma, düşmanı kıyıya çek.",
      power: { id: "tide", name: "Gelgit", cooldown: 4, note: "3 hex içindeki dostları 8 iyileştirir, zehri temizler." },
      recruits: { nagawarrior: 3.4, nagahunter: 2.2, nagawitch: 1.6, mermaid: 1.3, merman: 0.6, crab: 1.8, saurian: 1.2 },
      names: ["Sszara", "Ithiss", "Vashk", "Nysseth", "Zalira", "Hessk", "Ophira", "Sythane", "Kass", "Lissara", "Thessik", "Morwyss", "Issken"],
    },
    desert: {
      name: "Kum Rüzgârı Boyları", people: "Çöl Halkı", leader: "desertlord", aiIncome: -1, color: "#e6dcc0", leaderName: "Tarhan", castle: "stone", tint: "#dcc79c", village: "village_desert",
      note: "Hızlı ve yakalanmaz. Vur, kumların arasında kaybol, yine vur.",
      power: { id: "mirage", name: "Serap", cooldown: 4, note: "3 hex içindeki dostlar bir sonraki turuna kadar %25 az hasar alır ve bu tur 1 hareket kazanır." },
      recruits: { dunespear: 3.2, dunesword: 2.8, dunearcher: 2.2, firedancer: 1.6, herbalist: 1.1, camelrider: 1.6, scorpion: 1.4 },
      names: ["Kasım", "Yusra", "Tarık", "Zehra", "Selman", "Leyla", "Harun", "Nesim", "Rüstem", "Adem", "Melike", "Bahadır", "Sinan", "Emine"],
    },
    frost: {
      name: "Ayaz Klanları", people: "Buz Halkı", leader: "frostjarl", aiIncome: 4, color: "#8cc6ea", leaderName: "Hrimgar", castle: "wood", tint: "#c4d6e0", village: "village_dwarf",
      note: "Şafakta ve alacakaranlıkta vurur. Buzda yürür, dağda saklanır; ateşin yanına yaklaşma.",
      power: { id: "blizzard", name: "Kış Nefesi", cooldown: 5, note: "3 hex içindeki düşmanlara 5 soğuk hasarı verip yavaşlatır, yakındaki suyu dondurur." },
      recruits: { klansman: 3.6, snowhunter: 2.2, icewitch: 1.5, bearrider: 1.4, youngyeti: 1.8, snowwolf: 1.1, mammoth: 0.8 },
      names: ["Eirik", "Sigrun", "Halvard", "Ylva", "Torvald", "Astrid", "Bjarke", "Runa", "Ivar", "Solveig", "Skadi", "Gunnar", "Frode", "Inga"],
    },
    japan: {
      name: "Doğan Güneş Sancağı", people: "Japonlar", leader: "daimyo", aiIncome: 4, color: "#e75a7c", leaderName: "Hayato", castle: "stone", tint: "#e9e2d6", village: "village_japan",
      note: "Gündüz savaşır, az ama ağır vurur. Samuray yavaştır, onu öne al; kitsune haritayı açar, ninja geceyi bekler.",
      power: { id: "bushido", name: "Bushido Yemini", cooldown: 5, note: "3 hex içindeki dostlar bir sonraki turuna kadar ilk darbeyi vurur ve %15 fazla hasar verir." },
      recruits: { samurai: 3, yumi: 2.6, yaririder: 1.6, ninja: 1.8, kitsune: 1, jorogumo: 1.5, oni: 1.3 },
      names: ["Kenji", "Haru", "Takumi", "Daichi", "Akira", "Naoko", "Kaede", "Isamu", "Jiro", "Hideo", "Tomoe", "Shiro", "Ayame", "Ren", "Yuki", "Sora"],
    },
  });

  // Kahramanın büyüleri: önder yapar, tur başına bir büyü. cost: büyü gücü, range: önderden uzaklık.
  const SPELLS = {
    yildirim: { name: "Yıldırım", icon: "guc", cost: 3, range: 5, target: "enemy", note: "Bir düşmana 14 hasar verir, yanındaki bir düşmana 7 hasarla sıçrar." },
    ates: { name: "Ateş Topu", icon: "ash", cost: 4, range: 4, target: "hex", note: "Düştüğü yere ve bitişiğine 9 ateş hasarı verir, ormanı ve köprüyü tutuşturur." },
    sis: { name: "Sis Perdesi", icon: "mist", cost: 2, range: 5, target: "hex", note: "Bir yeri ve bitişiğini iki tur sis kaplar: içindekilere uzaktan isabet 30 düşer." },
    duvar: { name: "Taş Duvar", icon: "kale", cost: 3, range: 4, target: "hex", note: "Yan yana üç boş hex'te iki tur duran, geçilmez bir duvar yükselir." },
    uyku: { name: "Uyku", icon: "ay", cost: 3, range: 4, target: "enemy", note: "Önder olmayan bir düşman sıradaki turunu uyuyarak geçirir, karşılık veremez. Vurulunca uyanır." },
    ayaz: { name: "Ayaz", icon: "snow", cost: 3, range: 4, target: "hex", note: "İki hex çevresindeki suyu dondurur, bitişiğindeki düşmanları yavaşlatır." },
    sifa: { name: "Şifa Işığı", icon: "kalp", cost: 3, range: 4, target: "ally", note: "Bir dostu 14, yanındaki dostları 6 iyileştirir ve zehri temizler." },
    gecit: { name: "Geçit", icon: "kapi", cost: 4, range: 8, target: "ally", note: "Uzaktaki bir dostu önderin yanına getirir." },
    kudret: { name: "Kudret", icon: "gunes", cost: 2, range: 3, target: "ally", note: "Bir dost bu tur %25 fazla vurur ve 2 hareket kazanır." },
  };

  const RELICS = {
    whetstone: { name: "Kan Bileyi", note: "+2 yakın dövüş hasarı", melee: 2 },
    string: { name: "Yıldız Kirişi", note: "+2 uzak dövüş hasarı", ranged: 2 },
    boots: { name: "Rüzgâr Çizmesi", note: "+1 hareket", mp: 1 },
    heart: { name: "Dağ Yüreği", note: "+10 can", hp: 10 },
    amulet: { name: "Ay Muskası", note: "aldığı hasar %15 azalır", ward: 15 },
    leaf: { name: "Yaşam Yaprağı", note: "her tur 4 can yeniler", regen: 4 },
    crown: { name: "Fatih Tacı", note: "+1 yakın, +1 uzak, +5 can", melee: 1, ranged: 1, hp: 5 },
    ember: { name: "Sönmez Kor", note: "+3 yakın hasar, −4 can", melee: 3, hp: -4 },
    feather: { name: "Anka Tüyü", note: "+2 hareket, −3 can", mp: 2, hp: -3 },
    scale: { name: "Ejder Pulu", note: "aldığı hasar %25 azalır, −1 hareket", ward: 25, mp: -1 },
    chalice: { name: "Kan Kadehi", note: "her tur 6 can yeniler, −1 uzak hasar", regen: 6, ranged: -1 },
    eye: { name: "Kâhin Gözü", note: "%30 daha az tecrübe ister", wise: 30 },
  };

  const WEATHER = {
    clear: { name: "Açık hava", note: "" },
    rain: { name: "Yağmur", note: "ateş hasarı −%25", fire: -25 },
    mist: { name: "Sis", note: "uzak saldırı isabeti −10", aim: -10 },
    snow: { name: "Tipi", note: "soğuk hasarı +%25, uzak isabet −10", cold: 25, aim: -10 },
    sand: { name: "Kum Fırtınası", note: "uzak saldırı isabeti −15", aim: -15 },
    ash: { name: "Kül Yağmuru", note: "ateş hasarı +%25, soğuk −%25", fire: 25, cold: -25 },
  };

  const THEMES = {
    yaz: { name: "Yaz", weathers: ["clear", "clear", "rain", "mist"] },
    guz: { name: "Sonbahar", weathers: ["clear", "rain", "mist", "rain"] },
    kis: { name: "Kış", weathers: ["clear", "snow", "snow", "mist"] },
    col: { name: "Çöl", weathers: ["clear", "clear", "sand", "clear"] },
    magara: { name: "Mağara", weathers: ["clear"], dark: true },
    lav: { name: "Volkan", weathers: ["clear", "ash", "ash"] },
  };

  // Kurgulu haritalar: design içindeki her şekil [tür, kalınlık, noktalar]; karşı yarı 180 derece dönmüş eşidir (engine.js, designedMap).
  const MAPS = {
    taskopru: {
      name: "Taşköprü", theme: "yaz", w: 37, h: 25, seed: 21, forest: 0.22, rock: 0.2, keep: [0.13, 0.5], outposts: [[0.38, 0.4]], note: "Nehrin üstünde taş köprüler, kuzeyde ve güneyde sığ geçitler. İlk oyun için en iyisi.",
      design: [
        ["orman", 2.8, [[0.2, 0.16], [0.3, 0.2]]], ["orman", 2.2, [[0.27, 0.82], [0.36, 0.86]]], ["tepe", 1.8, [[0.3, 0.62], [0.35, 0.66]]], ["dag", 2.0, [[0.02, 0.04], [0.1, 0.12]]], ["dag", 1.8, [[0.04, 0.9], [0.12, 0.97]]],
        ["bataklik", 1.6, [[0.42, 0.66]]], ["nehir", 2.1, [[0.56, -0.05], [0.47, 0.2], [0.53, 0.36], [0.5, 0.5]], { deep: 0.4 }], ["sig", 2.6, [[0.49, 0.17]]],
        ["yol", 0, ["kale", [0.3, 0.46], "orta"]], ["yol", 0, ["kale", [0.26, 0.3], [0.4, 0.2], [0.6, 0.19]]], ["yol", 0, [[0.26, 0.3], [0.38, 0.4]]],
      ],
    },
    sariorman: {
      name: "Sarı Orman", theme: "guz", w: 37, h: 25, seed: 412, forest: 0.62, rock: 0.24, keep: [0.13, 0.56], outposts: [[0.5, 0.24]], note: "Sık orman, dar patikalar ve kayıp bir orman kalesi. Elfler ve entler için cennet, süvari için kâbus.",
      design: [
        ["orman", 3.4, [[0.3, 0.3], [0.36, 0.72]], { wobble: 3 }], ["ova", 2.4, [[0.22, 0.5], [0.3, 0.52]]], ["ova", 2.2, [[0.5, 0.25]]], ["gol", 2.4, [[0.5, 0.5]], { deep: 0.5 }], ["nehir", 1.0, [[0.5, 0.5], [0.38, 0.62], [0.33, 0.8], [0.36, 1.05]], { deep: 0 }],
        ["dag", 1.9, [[0.03, 0.1], [0.12, 0.2]]], ["tepe", 1.7, [[0.22, 0.86]]], ["bataklik", 1.5, [[0.42, 0.72]]],
        ["yol", 0, ["kale", [0.27, 0.5], [0.42, 0.38], [0.5, 0.26], [0.68, 0.3], [0.82, 0.38], "rakip"]], ["yol", 0, ["kale", [0.22, 0.78], [0.4, 0.8], [0.5, 0.76]]],
      ],
    },
    buzgecidi: {
      name: "Buz Geçidi", theme: "kis", w: 39, h: 25, seed: 77, forest: 0.3, rock: 0.34, keep: [0.13, 0.42], outposts: [[0.36, 0.72]], note: "Karlı sıradağ haritayı ikiye böler: üç geçit, üç ayrı savaş. Cüceler ve ejderler evinde.",
      design: [
        ["dag", 2.9, [[0.56, -0.05], [0.47, 0.16], [0.53, 0.32], [0.46, 0.42]]], ["dag", 1.8, [[0.2, 0.1], [0.32, 0.18]]], ["orman", 2.6, [[0.27, 0.3], [0.3, 0.42]]], ["orman", 2.2, [[0.18, 0.86], [0.28, 0.9]]],
        ["gol", 2.3, [[0.24, 0.66]], { deep: 0.55 }], ["gecit", 1.9, [[0.36, 0.5], [0.64, 0.5]]], ["gecit", 1.5, [[0.42, 0.13], [0.6, 0.16]], { as: "h" }],
        ["yol", 0, ["kale", [0.3, 0.52], "orta"]], ["yol", 0, ["kale", [0.22, 0.24], [0.4, 0.13], [0.6, 0.15]]], ["yol", 0, [[0.3, 0.52], [0.36, 0.72]]],
      ],
    },
    kizilvadi: {
      name: "Kızıl Vadi", theme: "col", w: 41, h: 25, seed: 90, forest: 0.12, rock: 0.2, keep: [0.11, 0.5], outposts: [[0.4, 0.13]], note: "Kızıl kanyonlar üç uzun vadi açar, ortada vaha. Hızlı birlikler ve hücum için.",
      design: [
        ["dag", 2.1, [[0.24, 0.32], [0.36, 0.29], [0.46, 0.33]]], ["dag", 1.9, [[0.22, 0.7], [0.32, 0.73]]], ["dag", 2.2, [[-0.02, 0.05], [0.12, 0.02]]], ["kum", 3.0, [[0.24, 0.5], [0.36, 0.52]]], ["kum", 2.4, [[0.2, 0.12], [0.3, 0.1]]],
        ["gol", 2.0, [[0.5, 0.5]], { deep: 0.5 }], ["orman", 1.5, [[0.44, 0.56]]], ["tepe", 1.5, [[0.36, 0.88]]],
        ["yol", 0, ["kale", [0.26, 0.5], [0.4, 0.44], [0.5, 0.36], [0.6, 0.42]]], ["yol", 0, ["kale", [0.2, 0.2], [0.4, 0.14], [0.64, 0.12], [0.8, 0.26], "rakip"]],
      ],
    },
    derinyol: {
      name: "Derin Yol", theme: "magara", base: "m", w: 41, h: 27, seed: 31, keep: [0.11, 0.42], outposts: [[0.36, 0.78]], note: "Salonlar, tüneller ve yer altı nehri. Hep loş: cüceler ve troller rahat eder.",
      design: [
        ["ova", 3.4, [[0.11, 0.42]]], ["ova", 2.8, [[0.26, 0.2], [0.32, 0.2]]], ["ova", 3.0, [[0.5, 0.5]]], ["ova", 2.8, [[0.34, 0.76], [0.4, 0.8]]], ["ova", 2.2, [[0.14, 0.84]]], ["ova", 2.4, [[0.5, 0.14]]],
        ["ova", 1.5, [[0.11, 0.42], [0.26, 0.2], [0.5, 0.14], [0.68, 0.24]]], ["ova", 1.6, [[0.11, 0.42], [0.3, 0.48], [0.5, 0.5]]], ["ova", 1.4, [[0.11, 0.42], [0.14, 0.84], [0.36, 0.78], [0.5, 0.86]]], ["ova", 1.3, [[0.32, 0.22], [0.36, 0.5], [0.36, 0.78]]],
        ["orman", 1.8, [[0.3, 0.2]]], ["orman", 1.6, [[0.4, 0.8]]], ["orman", 1.4, [[0.12, 0.84]]], ["tepe", 1.4, [[0.42, 0.44]]], ["nehir", 1.2, [[0.46, -0.05], [0.42, 0.22], [0.46, 0.38], [0.5, 0.5]], { deep: 0.3 }],
        ["yol", 0, ["kale", [0.3, 0.48], "orta"]], ["yol", 0, ["kale", [0.26, 0.2], [0.5, 0.14], [0.68, 0.24]]], ["yol", 0, ["kale", [0.14, 0.84], [0.36, 0.78], [0.5, 0.86]]],
      ],
    },
    korocagi: {
      name: "Kor Ocağı", theme: "lav", w: 41, h: 27, seed: 66, forest: 0.14, rock: 0.26, keep: [0.11, 0.6], outposts: [[0.5, 0.18]], note: "Ortada uyanık bir yanardağ, dört yana lav nehirleri. Uçanlar üstünden geçer, ötekiler köprü arar.",
      design: [
        ["dag", 4.2, [[0.5, 0.5]]], ["gol", 2.0, [[0.5, 0.5]]], ["nehir", 1.0, [[0.5, 0.5], [0.4, 0.36], [0.33, 0.2], [0.34, -0.05]]], ["nehir", 0.9, [[0.5, 0.5], [0.38, 0.62], [0.26, 0.82], [0.24, 1.05]]],
        ["dag", 2.0, [[0.02, 0.1], [0.14, 0.16]]], ["dag", 1.6, [[0.2, 0.4], [0.26, 0.44]]], ["orman", 1.6, [[0.16, 0.84]]], ["kum", 1.8, [[0.44, 0.84]]],
        ["yol", 0, ["kale", [0.3, 0.6], [0.36, 0.76], [0.52, 0.82], [0.7, 0.72], "rakip"]], ["yol", 0, ["kale", [0.18, 0.28], [0.36, 0.2], [0.5, 0.18]]],
      ],
    },
    ovalar: {
      name: "Bin Sancak Ovası", theme: "yaz", w: 47, h: 31, seed: 512, forest: 0.24, rock: 0.16, keep: [0.11, 0.5], outposts: [[0.32, 0.2], [0.5, 0.5]], note: "Dev harita: iki nehir, tarlalar, ortada sahipsiz bir hisar. Uzun ve kalabalık savaşlar için.",
      design: [
        ["nehir", 1.4, [[0.36, -0.05], [0.33, 0.24], [0.38, 0.46], [0.34, 0.7], [0.4, 1.05]], { deep: 0.35 }], ["orman", 3.0, [[0.2, 0.2], [0.26, 0.3]]], ["orman", 2.8, [[0.18, 0.84], [0.28, 0.88]]], ["orman", 2.4, [[0.46, 0.14]]],
        ["tepe", 2.2, [[0.24, 0.6], [0.28, 0.66]]], ["dag", 2.2, [[-0.02, 0.05], [0.08, 0.14]]], ["dag", 1.8, [[0.44, 0.88], [0.5, 0.94]]], ["sig", 2.4, [[0.35, 0.72]]], ["bataklik", 1.8, [[0.42, 0.62]]], ["gol", 1.6, [[0.12, 0.72]]],
        ["yol", 0, ["kale", [0.28, 0.48], "orta"]], ["yol", 0, ["kale", [0.2, 0.32], [0.32, 0.2], [0.5, 0.22], [0.66, 0.3], [0.8, 0.4], "rakip"]], ["yol", 0, ["kale", [0.22, 0.74], [0.36, 0.76], [0.5, 0.78]]],
      ],
    },
    catalgecit: {
      name: "Çatal Geçit", theme: "guz", w: 45, h: 29, seed: 804, forest: 0.36, rock: 0.3, keep: [0.11, 0.56], outposts: [[0.42, 0.42]], note: "Dağlar yolu dörde ayırır. Birçok yerden kuşatma yapılır, hiçbiri güvenli değil.",
      design: [
        ["dag", 2.3, [[0.26, 0.34], [0.36, 0.42], [0.36, 0.56]]], ["dag", 2.0, [[0.5, 0.2], [0.44, 0.06]]], ["dag", 1.9, [[0.24, 0.78], [0.34, 0.82]]], ["orman", 2.8, [[0.18, 0.18], [0.3, 0.14]]], ["orman", 2.4, [[0.22, 0.94]]],
        ["nehir", 1.3, [[0.5, 0.5], [0.52, 0.68], [0.44, 0.86], [0.46, 1.05]], { deep: 0.35 }], ["tepe", 1.8, [[0.2, 0.46]]], ["bataklik", 1.6, [[0.4, 0.7]]], ["gecit", 1.4, [[0.3, 0.5], [0.44, 0.44]]],
        ["yol", 0, ["kale", [0.24, 0.56], [0.36, 0.48], "orta"]], ["yol", 0, ["kale", [0.16, 0.3], [0.34, 0.2], [0.5, 0.32], [0.62, 0.36]]], ["yol", 0, ["kale", [0.2, 0.7], [0.36, 0.7], [0.5, 0.8], [0.7, 0.84], [0.84, 0.7], "rakip"]],
      ],
    },
    goller: {
      name: "Göller Ülkesi", theme: "yaz", w: 41, h: 27, seed: 238, forest: 0.3, rock: 0.2, keep: [0.12, 0.44], outposts: [[0.5, 0.5]], note: "Adalar, uzun köprüler, saklı koylar. Deniz halkı, nagalar ve uçanlar üstün.",
      design: [
        ["gol", 3.6, [[0.34, 0.24], [0.42, 0.3]], { deep: 0.6 }], ["gol", 3.2, [[0.3, 0.74], [0.36, 0.7]], { deep: 0.6 }], ["gol", 2.6, [[0.5, 0.08]], { deep: 0.6 }], ["nehir", 1.6, [[0.42, 0.3], [0.44, 0.5], [0.36, 0.7]], { deep: 0.5 }], ["nehir", 1.3, [[0.3, 0.74], [0.12, 0.86], [-0.05, 0.9]], { deep: 0.4 }],
        ["ova", 1.5, [[0.34, 0.25]]], ["orman", 1.2, [[0.33, 0.24]]], ["bataklik", 1.8, [[0.22, 0.6]]], ["orman", 2.2, [[0.14, 0.18]]], ["tepe", 1.6, [[0.24, 0.42]]], ["ova", 2.3, [[0.5, 0.5]]],
        ["yol", 0, ["kale", [0.28, 0.46], "orta"]], ["yol", 0, ["kale", [0.2, 0.22], [0.34, 0.24], [0.5, 0.2], [0.64, 0.28]]], ["yol", 0, ["kale", [0.16, 0.7], [0.3, 0.88], [0.5, 0.86]]],
      ],
    },
    kartalyuvasi: {
      name: "Kartal Yuvası", theme: "yaz", w: 41, h: 29, seed: 119, forest: 0.4, rock: 0.36, keep: [0.13, 0.3], outposts: [[0.46, 0.5]], note: "Yaylalar, çam ormanları ve şelale vadisi. Tepeyi tutan savaşı tutar.",
      design: [
        ["dag", 2.6, [[0.3, 0.06], [0.38, 0.2], [0.34, 0.34]]], ["dag", 2.2, [[0.06, 0.62], [0.2, 0.64]]], ["tepe", 3.0, [[0.44, 0.44], [0.5, 0.5]]], ["orman", 3.0, [[0.2, 0.46], [0.28, 0.54]]], ["orman", 2.6, [[0.12, 0.9], [0.26, 0.86]]],
        ["nehir", 1.2, [[0.34, 0.34], [0.4, 0.56], [0.36, 0.72], [0.42, 0.88], [0.4, 1.05]], { deep: 0.3 }], ["gol", 2.0, [[0.4, 0.62]], { deep: 0.5 }], ["gecit", 1.5, [[0.28, 0.2], [0.44, 0.22]], { as: "h" }],
        ["yol", 0, ["kale", [0.24, 0.38], [0.46, 0.5]]], ["yol", 0, ["kale", [0.28, 0.2], [0.44, 0.2], [0.6, 0.2], [0.78, 0.4]]], ["yol", 0, ["kale", [0.1, 0.46], [0.24, 0.74], [0.42, 0.8]]], ["yol", 0, [[0.46, 0.5], [0.54, 0.5]]],
      ],
    },
    batiksehir: {
      name: "Batık Şehir", theme: "guz", w: 41, h: 27, seed: 357, forest: 0.34, rock: 0.14, keep: [0.12, 0.6], outposts: [[0.5, 0.5], [0.3, 0.22]], note: "Bataklığın yuttuğu eski başkent. Kuru yer az, pusu çok.",
      design: [
        ["bataklik", 3.4, [[0.34, 0.4], [0.44, 0.52]], { wobble: 3 }], ["bataklik", 2.6, [[0.24, 0.8], [0.36, 0.84]]], ["bataklik", 2.2, [[0.46, 0.12]]], ["gol", 1.8, [[0.4, 0.66]], { deep: 0.4 }], ["nehir", 1.0, [[0.4, 0.66], [0.44, 0.84], [0.4, 1.05]], { deep: 0 }], ["ova", 2.4, [[0.5, 0.5]]],
        ["orman", 2.4, [[0.16, 0.3], [0.2, 0.36]]], ["dag", 1.8, [[0.02, 0.06], [0.1, 0.1]]], ["tepe", 1.6, [[0.3, 0.22]]],
        ["yol", 0, ["kale", [0.28, 0.56], [0.4, 0.48], "orta"]], ["yol", 0, ["kale", [0.2, 0.42], [0.3, 0.22], [0.5, 0.24], [0.7, 0.22]]], ["yol", 0, ["kale", [0.24, 0.76], [0.4, 0.8], [0.56, 0.76]]],
      ],
    },
    hisar: {
      name: "Kuşatılmış Hisar", theme: "yaz", w: 39, h: 25, seed: 411, forest: 0.24, rock: 0.2, keep: [0.16, 0.5], walls: [1], note: "Doğudaki kale surların ardında, kapıları kapalı. Batıdaki ordu mancınık kurup kapıyı kırmalı.",
      design: [
        ["orman", 2.6, [[0.34, 0.14], [0.42, 0.2]]], ["orman", 2.2, [[0.3, 0.86], [0.4, 0.9]]], ["tepe", 1.9, [[0.44, 0.5]]], ["dag", 2.0, [[0.02, 0.03], [0.1, 0.06]]], ["gol", 1.6, [[0.42, 0.72]], { deep: 0.4 }],
        ["yol", 0, ["kale", [0.36, 0.5], "orta"]], ["yol", 0, ["kale", [0.3, 0.28], [0.5, 0.24], [0.68, 0.3]]],
      ],
    },
    ciftehisar: {
      name: "Çifte Hisar", theme: "guz", w: 41, h: 27, seed: 733, forest: 0.3, rock: 0.24, keep: [0.15, 0.44], walls: [0, 1], note: "İki ordu da surların arkasında. Kapını koru, ötekininkini kır.",
      design: [
        ["nehir", 1.3, [[0.5, -0.05], [0.46, 0.24], [0.5, 0.5]], { deep: 0.3 }], ["orman", 2.4, [[0.34, 0.2], [0.4, 0.28]]], ["orman", 2.0, [[0.3, 0.84]]], ["tepe", 1.8, [[0.38, 0.66], [0.42, 0.7]]], ["dag", 1.8, [[0.04, 0.92], [0.14, 0.98]]],
        ["yol", 0, ["kale", [0.36, 0.46], "orta"]], ["yol", 0, ["kale", [0.32, 0.72], [0.5, 0.8], [0.66, 0.74]]],
      ],
    },
    adalar: {
      name: "Fener Adaları", theme: "yaz", base: "d", w: 43, h: 27, seed: 95, keep: [0.13, 0.4], outposts: [[0.38, 0.8]], note: "Köprülerle bağlı adalar. Kıyı köylerinden gemi kur: asker taşı, geçitleri denizden kes.",
      design: [
        ["ova", 5.2, [[0.13, 0.4], [0.16, 0.52]]], ["ova", 3.6, [[0.4, 0.18], [0.46, 0.14]]], ["ova", 3.8, [[0.5, 0.5]]], ["ova", 3.4, [[0.36, 0.8], [0.42, 0.84]]], ["ova", 2.2, [[0.3, 0.44]]], ["ova", 2.4, [[0.12, 0.92]]],
        ["orman", 2.0, [[0.1, 0.24]]], ["orman", 1.8, [[0.44, 0.16]]], ["orman", 1.5, [[0.36, 0.86]]], ["tepe", 1.7, [[0.5, 0.5]]], ["tepe", 1.4, [[0.18, 0.62]]], ["kum", 1.4, [[0.22, 0.34]]],
        ["yol", 0, ["kale", [0.3, 0.44], "orta"]], ["yol", 0, ["kale", [0.4, 0.18], [0.64, 0.2]]], ["yol", 0, ["kale", [0.36, 0.8], [0.5, 0.86], [0.62, 0.82]]],
      ],
    },
    bogaz: {
      name: "Balina Boğazı", theme: "kis", w: 43, h: 27, seed: 268, forest: 0.26, rock: 0.26, keep: [0.12, 0.5], note: "İki kıyının arasında geniş bir boğaz ve tek uzun köprü. Tipide boğaz donar, ordular buzun üstünden yürür.",
      design: [
        ["nehir", 5.6, [[0.5, -0.05], [0.46, 0.2], [0.5, 0.5]], { deep: 0.72 }], ["ova", 1.6, [[0.5, 0.5]]], ["orman", 2.4, [[0.2, 0.14], [0.26, 0.2]]], ["orman", 2.2, [[0.24, 0.84]]], ["dag", 2.0, [[0.02, 0.06], [0.1, 0.1]]], ["tepe", 1.7, [[0.28, 0.44]]],
        ["yol", 0, ["kale", [0.3, 0.5], "orta"]], ["yol", 0, ["kale", [0.22, 0.26], [0.3, 0.12]]], ["yol", 0, ["kale", [0.24, 0.76], [0.3, 0.9]]],
      ],
    },
  };

  window.Data = {
    TOD, ALIGN, DAMAGE, DAMAGE_TYPES, GROUPS, TERRAIN, MOVETYPE, SPECIALS, ABILITIES, TRAITS, RACES, TYPES, FACTIONS, RELICS, SPELLS, WEATHER, THEMES, MAPS,
  };
})();
