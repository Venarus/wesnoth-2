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
  };

  const DAMAGE_TYPES = ["blade", "pierce", "impact", "fire", "cold", "arcane"];
  const DAMAGE = { blade: "kesici", pierce: "delici", impact: "ezici", fire: "ateş", cold: "soğuk", arcane: "gizemli" };

  const GROUPS = ["flat", "forest", "hills", "mountain", "shallow", "deep", "swamp", "sand", "village", "castle", "cave", "fungus", "lava"];
  const TERRAIN = {
    g: { name: "Çayır", as: "flat" }, r: { name: "Yol", as: "flat" }, b: { name: "Köprü", as: "flat" },
    f: { name: "Orman", as: "forest" }, h: { name: "Tepe", as: "hills" }, m: { name: "Dağ", as: "mountain" },
    w: { name: "Sığ Su", as: "shallow" }, d: { name: "Derin Su", as: "deep" }, s: { name: "Bataklık", as: "swamp" },
    a: { name: "Kum", as: "sand" }, v: { name: "Köy", as: "village" }, c: { name: "Kale", as: "castle" }, k: { name: "İç Kale", as: "castle" },
    u: { name: "Mağara", as: "cave" }, y: { name: "Mantar Korusu", as: "fungus" }, l: { name: "Lav", as: "lava" },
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
    whitemage: unit("Ak Büyücü", "mage", "human", 2, 40, 35, 5, 130, "lawful", "smallfoot", [melee("topuz", "impact", 6, 2), ranged("ışık huzmesi", "arcane", 9, 3, ["magical"], "holy")], [], { abilities: ["heals8", "illuminates"], tint: "#efe9d8", resist: { arcane: 40 } }),
    redmage: unit("Kızıl Büyücü", "mage", "human", 2, 40, 42, 5, 100, "neutral", "smallfoot", [melee("asa", "impact", 6, 2), ranged("ateş topu", "fire", 8, 4, ["magical"], "fireball")], [], { tint: "#c2410c", resist: { fire: 10 } }),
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
    skeleton: unit("İskelet", "skeleton", "undead", 1, 15, 34, 5, 39, "chaotic", "undeadfoot", [melee("balta", "blade", 7, 3)], ["revenant"], { abilities: ["submerge"] }),
    revenant: unit("Hortlak", "skeleton", "undead", 2, 28, 47, 5, 85, "chaotic", "undeadfoot", [melee("balta", "blade", 8, 4)], [], { abilities: ["submerge"] }),
    skelarcher: unit("İskelet Okçu", "skelarcher", "undead", 1, 14, 31, 5, 35, "chaotic", "undeadfoot", [melee("yumruk", "impact", 3, 2), ranged("yay", "pierce", 6, 3)], ["boneshooter"], { abilities: ["submerge"] }),
    boneshooter: unit("Kemik Avcısı", "skelarcher", "undead", 2, 26, 40, 5, 80, "chaotic", "undeadfoot", [melee("hançer", "blade", 6, 2), ranged("yay", "pierce", 10, 3)], [], { abilities: ["submerge"] }),
    ghoul: unit("Gulyabani", "ghoul", "undead", 1, 16, 33, 5, 35, "chaotic", "gruefoot", [melee("pençe", "blade", 4, 3, ["poison"], "claw")], ["necrophage"]),
    necrophage: unit("Leş Yiyen", "ghoul", "undead", 2, 27, 47, 5, 90, "chaotic", "gruefoot", [melee("pençe", "blade", 7, 3, ["poison"], "claw")]),
    ghost: unit("Hayalet", "ghost", "undead", 1, 20, 18, 7, 30, "chaotic", "spirit", [melee("soğuk el", "arcane", 4, 3, ["drain"], "claw"), ranged("çığlık", "cold", 3, 3, [], "frost")], ["wraith"]),
    wraith: unit("Tayf", "ghost", "undead", 2, 38, 25, 7, 80, "chaotic", "spirit", [melee("soğuk el", "arcane", 6, 4, ["drain"], "claw"), ranged("çığlık", "cold", 4, 3, [], "frost")]),
    bat: unit("Vampir Yarasa", "bat", "bat", 1, 13, 16, 8, 22, "chaotic", "fly", [melee("ısırık", "blade", 4, 2, ["drain"], "claw")], ["bloodbat"]),
    bloodbat: unit("Kan Yarasası", "bat", "bat", 2, 23, 27, 9, 70, "chaotic", "fly", [melee("ısırık", "blade", 5, 4, ["drain"], "claw")]),
    corpse: unit("Yürüyen Ceset", "corpse", "undead", 0, 8, 18, 4, 24, "chaotic", "gruefoot", [melee("dokunuş", "impact", 6, 2, ["plague"], "claw")], ["soulless"]),
    soulless: unit("Ruhsuz", "corpse", "undead", 1, 13, 28, 4, 35, "chaotic", "gruefoot", [melee("dokunuş", "impact", 7, 3, ["plague"], "claw")]),
    adept: unit("Kara Çırak", "adept", "human", 1, 16, 28, 5, 48, "chaotic", "smallfoot", [ranged("donduran dalga", "cold", 10, 2, ["magical"], "frost"), ranged("gölge dalgası", "arcane", 7, 2, ["magical"], "shadow")], ["darksorcerer"]),
    darksorcerer: unit("Kara Büyücü", "adept", "human", 2, 32, 48, 5, 90, "chaotic", "smallfoot", [melee("asa", "impact", 4, 3), ranged("donduran dalga", "cold", 13, 2, ["magical"], "frost"), ranged("gölge dalgası", "arcane", 9, 2, ["magical"], "shadow")]),

    // cüceler
    dwarflord: unit("Cüce Beyi", "dwarflord", "dwarf", 2, 35, 59, 4, 90, "neutral", "dwarvish", [melee("balta", "blade", 11, 3), melee("çekiç", "impact", 14, 2)], ["dwarfking"], { abilities: ["leadership"] }),
    dwarfking: unit("Cüce Kralı", "dwarflord", "dwarf", 3, 54, 76, 4, 150, "neutral", "dwarvish", [melee("balta", "blade", 14, 3), melee("çekiç", "impact", 18, 2), ranged("fırlatma baltası", "blade", 10, 1, [], "knife")], [], { abilities: ["leadership"] }),
    dwarffighter: unit("Cüce Savaşçı", "dwarffighter", "dwarf", 1, 16, 38, 4, 41, "neutral", "dwarvish", [melee("balta", "blade", 7, 3), melee("çekiç", "impact", 8, 2)], ["steelclad"]),
    steelclad: unit("Çelik Zırhlı", "dwarffighter", "dwarf", 2, 32, 59, 4, 80, "neutral", "dwarvish", [melee("balta", "blade", 11, 3), melee("çekiç", "impact", 14, 2)]),
    thunderer: unit("Cüce Tüfekçi", "thunderer", "dwarf", 1, 17, 34, 4, 40, "neutral", "dwarvish", [melee("hançer", "blade", 6, 1, [], "stab"), ranged("gümbürçubuk", "pierce", 18, 1, [], "gun")], ["thunderguard"]),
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
    archmage: unit("Başbüyücü", "mage", "human", 3, 59, 56, 5, 200, "neutral", "smallfoot", [melee("asa", "impact", 7, 2), ranged("alev fırtınası", "fire", 12, 4, ["magical"], "fireball")], [], { tint: "#8f2f0c", resist: { fire: 20 } }),
    lightmage: unit("Işık Bilgesi", "mage", "human", 3, 58, 47, 5, 180, "lawful", "smallfoot", [melee("topuz", "impact", 9, 2), ranged("ışık huzmesi", "arcane", 12, 3, ["magical"], "holy")], [], { abilities: ["heals8", "illuminates"], tint: "#fff3cf", resist: { arcane: 60 } }),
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
    dunesword: unit("Çift Palalı", "dunesword", "nomad", 1, 16, 32, 6, 38, "neutral", "dunefoot", [melee("çift pala", "blade", 4, 5)], ["bladedancer"], { abilities: ["skirmisher"] }),
    bladedancer: unit("Pala Dansçısı", "dunesword", "nomad", 2, 30, 46, 6, 85, "neutral", "dunefoot", [melee("çift pala", "blade", 6, 6)], ["sandstorm"], { abilities: ["skirmisher"] }),
    sandstorm: unit("Kum Fırtınası", "dunesword", "nomad", 3, 48, 60, 7, 150, "neutral", "dunefoot", [melee("çift pala", "blade", 9, 6)], [], { abilities: ["skirmisher"] }),
    dunespear: unit("Çöl Mızrakçısı", "dunespear", "nomad", 1, 14, 36, 5, 40, "lawful", "dunefoot", [melee("mızrak", "pierce", 6, 3, ["firststrike"], "thrust"), ranged("cirit", "pierce", 5, 2, [], "spear")], ["sunguard"]),
    sunguard: unit("Güneş Muhafızı", "dunespear", "nomad", 2, 27, 54, 5, 90, "lawful", "dunefoot", [melee("mızrak", "pierce", 9, 3, ["firststrike"], "thrust"), ranged("cirit", "pierce", 8, 2, [], "spear")]),
    dunearcher: unit("Çöl Okçusu", "dunearcher", "nomad", 1, 16, 30, 6, 40, "neutral", "dunefoot", [melee("hançer", "blade", 4, 2, [], "stab"), ranged("kompozit yay", "pierce", 5, 4)], ["hawkeye"]),
    hawkeye: unit("Atmaca", "dunearcher", "nomad", 2, 30, 43, 6, 90, "neutral", "dunefoot", [melee("hançer", "blade", 6, 2, [], "stab"), ranged("kompozit yay", "pierce", 8, 4, ["marksman"])]),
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
  });
  const ADVANCES = {
    swordsman: "master_at_arms", pikeman: "halberdier", longbowman: "masterbowman", whitemage: "lightmage", redmage: "archmage", shocktrooper: "ironmauler", knight: "grandknight",
    warrior: "orcwarlord", bigtroll: "trollwarrior", crossbowman: "orcslurbow", elfhero: "elfchampion", elfmarksman: "elfsharpshooter", elfdruid: "elfshyde", elderwose: "ancientwose",
    revenant: "draug", boneshooter: "banebow", wraith: "spectre", darksorcerer: "lich", steelclad: "runemaster", thunderguard: "dragonguard", stalwart: "sentinel",
    firedrake: "inferno", drakewarrior: "drakeblade", drakethrasher: "drakeenforcer",
  };
  for (const [from, to] of Object.entries(ADVANCES)) TYPES[from].adv = [to];

  // power: önder gücü (orijinal oyunda yok); cooldown tur cinsinden
  // aiIncome: ordu bilgisayardayken tur başına ek altın (denge denemelerinden)
  const FACTIONS = {
    human: {
      name: "Krallık Sancağı", people: "İnsanlar", leader: "lieutenant", aiIncome: 7, color: "#2f6fe0", leaderName: "Aldric", castle: "stone", village: "village_human",
      note: "Her göreve uygun bir askeri olan dengeli ordu. Gündüz saldır, gece surlara çekil.",
      power: { id: "banner", name: "Sancak Çağrısı", cooldown: 4, note: "3 hex içindeki dostların bu tur %25 fazla vurur." },
      recruits: { spearman: 4, bowman: 2, mage: 2.2, heavy: 1.2, cavalry: 1.5, horseman: 0.8, merman: 0.5 },
      names: ["Edren", "Corwin", "Halric", "Bram", "Osric", "Tomlin", "Garet", "Wystan", "Rowan", "Leof", "Merek", "Doran", "Alwin", "Sefton", "Hugo", "Perrin", "Cadoc", "Ivor"],
    },
    orc: {
      name: "Kızıl Pala Sürüsü", people: "Orklar", leader: "ruler", aiIncome: 0, color: "#d0312d", leaderName: "Gorzhak", castle: "wood", village: "village_orc",
      note: "Ucuz, kalabalık ve öfkeli. Gündüzü atlat, geceyi bekle, sonra ez.",
      power: { id: "warcry", name: "Savaş Narası", cooldown: 4, note: "3 hex içindeki dostlar bu tur 2 hareket kazanır." },
      recruits: { grunt: 4.5, troll: 2.2, wolfrider: 1.2, orcarcher: 1.8, assassin: 1.6 },
      names: ["Urgash", "Mogru", "Drazk", "Krull", "Snagga", "Vrok", "Hurgh", "Bolgar", "Zugt", "Rakk", "Gharm", "Skarn", "Thokk", "Narzug", "Grimsh", "Pruk", "Ozgar"],
    },
    elf: {
      name: "Yeşilyaprak Meclisi", people: "Elfler", leader: "elfcaptain", aiIncome: 3, color: "#2fa35a", leaderName: "Ilyandir", castle: "wood", tint: "#a9c78a", village: "village_human",
      note: "Ormanın efendileri. Ağaçların içinden savaş, entlerini pusuya yatır.",
      power: { id: "roots", name: "Kök Sarması", cooldown: 4, note: "4 hex içindeki düşmanları yavaşlatır." },
      recruits: { elffighter: 3.6, elfarcher: 2.6, elfshaman: 1.4, elfscout: 1, wose: 1.4, mage: 1, merman: 0.4 },
      names: ["Aelar", "Faelyn", "Loriel", "Thalion", "Sylas", "Elowen", "Caelum", "Miriel", "Nithral", "Eryndor", "Vaelis", "Ithilwen", "Orophin", "Saelia", "Taelor"],
    },
    undead: {
      name: "Kara Taç Lejyonu", people: "Ölümsüzler", leader: "necromancer", aiIncome: 1, color: "#8a5cd0", leaderName: "Malakar", castle: "stone", tint: "#8d84a0", village: "village_orc",
      note: "Yorulmaz, korkmaz, zehirlenmez. Öldürdüğün düşman senin safında kalkar.",
      power: { id: "raise", name: "Mezar Çağrısı", cooldown: 5, note: "Önderin çevresinde 2 yürüyen ceset kalkar." },
      recruits: { skeleton: 3.2, skelarcher: 2, ghoul: 1.6, adept: 2.2, ghost: 1, bat: 1, corpse: 1.6 },
      names: ["Mortis", "Vexar", "Nulgath", "Sorn", "Draugen", "Karth", "Zareth", "Morvain", "Ulric", "Shade", "Grimwald", "Ossian", "Thanis", "Vorr"],
    },
    dwarf: {
      name: "Demirdağ Birliği", people: "Cüceler", leader: "dwarflord", aiIncome: 3, color: "#e08a22", leaderName: "Thrain", castle: "stone", tint: "#c9b48c", village: "village_human",
      note: "Yavaş ama yıkılmaz. Tepeyi tut, düşman sana gelsin, tüfekler konuşsun.",
      power: { id: "stoneskin", name: "Taş Deri", cooldown: 4, note: "3 hex içindeki dostlar bir sonraki turuna kadar %25 az hasar alır." },
      recruits: { dwarffighter: 3.6, thunderer: 2.2, guardsman: 1.2, ulfserker: 1.2, gryphon: 1, thief: 1.6 },
      names: ["Borin", "Durgan", "Hrothi", "Kazrik", "Thovar", "Grundi", "Balrin", "Orsik", "Dvalin", "Rurik", "Torgun", "Brokk", "Gimrin", "Skalf"],
    },
    drake: {
      name: "Ateşkanat Uçuşu", people: "Ejderler", leader: "drakeflare", aiIncome: -1, color: "#14b3bf", leaderName: "Karrag", castle: "wood", tint: "#d49a78", village: "village_orc",
      note: "Dağ, su demez uçar ve yakar. Zor vurulmaz, o yüzden önce vur.",
      power: { id: "inferno", name: "Alev Yağmuru", cooldown: 5, note: "3 hex içindeki tüm düşmanlara 8 ateş hasarı verir (öldürmez)." },
      recruits: { drakeburner: 2.6, drakefighter: 2.6, drakeclasher: 2, drakeglider: 1.2, saurian: 2, augur: 1.6 },
      names: ["Vraskar", "Ignar", "Sszarik", "Pyrrak", "Rhaxas", "Thyrax", "Kerrak", "Azzur", "Drovak", "Ember", "Skorr", "Xiraz", "Morrakh", "Tzerin"],
    },
  };

  Object.assign(FACTIONS, {
    naga: {
      name: "Derinler Hanedanı", people: "Nagalar", leader: "nagaqueen", aiIncome: 2, color: "#c23b8f", leaderName: "Sshyrra", castle: "stone", tint: "#8fb5a4", village: "village_orc",
      note: "Suyun ve bataklığın sahipleri. Karada savaşma, düşmanı kıyıya çek.",
      power: { id: "tide", name: "Gelgit", cooldown: 4, note: "3 hex içindeki dostları 8 iyileştirir, zehri temizler." },
      recruits: { nagawarrior: 3.4, nagahunter: 2.2, nagawitch: 1.8, merman: 0.9, crab: 1.8, saurian: 1.4 },
      names: ["Sszara", "Ithiss", "Vashk", "Nysseth", "Zalira", "Hessk", "Ophira", "Sythane", "Kass", "Lissara", "Thessik", "Morwyss", "Issken"],
    },
    desert: {
      name: "Kum Rüzgârı Boyları", people: "Çöl Halkı", leader: "desertlord", aiIncome: 3, color: "#e6dcc0", leaderName: "Tarhan", castle: "stone", tint: "#dcc79c", village: "village_human",
      note: "Hızlı ve yakalanmaz. Vur, kumların arasında kaybol, yine vur.",
      power: { id: "mirage", name: "Serap", cooldown: 4, note: "3 hex içindeki dostlar bir sonraki turuna kadar %25 az hasar alır ve bu tur 1 hareket kazanır." },
      recruits: { dunespear: 3.2, dunesword: 2.8, dunearcher: 2.2, firedancer: 1.6, camelrider: 1.6, scorpion: 1.4 },
      names: ["Kasım", "Yusra", "Tarık", "Zehra", "Selman", "Leyla", "Harun", "Nesim", "Rüstem", "Adem", "Melike", "Bahadır", "Sinan", "Emine"],
    },
  });

  const RELICS = {
    whetstone: { name: "Kan Bileyi", icon: "⚔️", note: "+2 yakın dövüş hasarı", melee: 2 },
    string: { name: "Yıldız Kirişi", icon: "🏹", note: "+2 uzak dövüş hasarı", ranged: 2 },
    boots: { name: "Rüzgâr Çizmesi", icon: "👢", note: "+1 hareket", mp: 1 },
    heart: { name: "Dağ Yüreği", icon: "❤️", note: "+10 can", hp: 10 },
    amulet: { name: "Ay Muskası", icon: "🧿", note: "aldığı hasar %15 azalır", ward: 15 },
    leaf: { name: "Yaşam Yaprağı", icon: "🍃", note: "her tur 4 can yeniler", regen: 4 },
    crown: { name: "Fatih Tacı", icon: "👑", note: "+1 yakın, +1 uzak, +5 can", melee: 1, ranged: 1, hp: 5 },
    ember: { name: "Sönmez Kor", icon: "🔥", note: "+3 yakın hasar, −4 can", melee: 3, hp: -4 },
    feather: { name: "Anka Tüyü", icon: "🪶", note: "+2 hareket, −3 can", mp: 2, hp: -3 },
    scale: { name: "Ejder Pulu", icon: "🛡️", note: "aldığı hasar %25 azalır, −1 hareket", ward: 25, mp: -1 },
    chalice: { name: "Kan Kadehi", icon: "🍷", note: "her tur 6 can yeniler, −1 uzak hasar", regen: 6, ranged: -1 },
    eye: { name: "Kâhin Gözü", icon: "👁️", note: "%30 daha az tecrübe ister", wise: 30 },
  };

  const WEATHER = {
    clear: { name: "Açık", icon: "☀️", note: "" },
    rain: { name: "Yağmur", icon: "🌧️", note: "ateş hasarı −%25", fire: -25 },
    mist: { name: "Sis", icon: "🌫️", note: "uzak saldırı isabeti −10", aim: -10 },
    snow: { name: "Tipi", icon: "❄️", note: "soğuk hasarı +%25, uzak isabet −10", cold: 25, aim: -10 },
    sand: { name: "Kum Fırtınası", icon: "🌪️", note: "uzak saldırı isabeti −15", aim: -15 },
    ash: { name: "Kül Yağmuru", icon: "🌋", note: "ateş hasarı +%25, soğuk −%25", fire: 25, cold: -25 },
  };

  const THEMES = {
    yaz: { name: "Yaz", weathers: ["clear", "clear", "rain", "mist"] },
    guz: { name: "Sonbahar", weathers: ["clear", "rain", "mist", "rain"] },
    kis: { name: "Kış", weathers: ["clear", "snow", "snow", "mist"] },
    col: { name: "Çöl", weathers: ["clear", "clear", "sand", "clear"] },
    magara: { name: "Mağara", weathers: ["clear"], dark: true },
    lav: { name: "Volkan", weathers: ["clear", "ash", "ash"] },
  };

  // Taşköprü elle çizildi; ötekiler tohumdan üretilir. Hepsi iki tarafa eşittir.
  const MAPS = {
    taskopru: {
      name: "Taşköprü", theme: "yaz", w: 23, h: 15, note: "Nehrin üstünde iki köprü. İlk oyun için en iyisi.", chests: [[8, 2], [9, 11]],
      half: ["mmhffggvfhh", "mhggfgggghh", "hvgggfffggg", "fggghgfvggw", "fgghhgggfgw", "gcccggggssw", "gckcgghgssg", "vgcgrrgrrrr",
        "ggggfvrghgg", "fggggggggfw", "ffgvgghhgww", "gggggffhggd", "agvgffggvaw", "waggggmhgaa", "dwaagghmhaw"],
      middle: "wwddwwb",
    },
    sariorman: { name: "Sarı Orman", theme: "guz", w: 23, h: 15, seed: 412, water: 0.3, forest: 0.56, rock: 0.3, note: "Sık orman. Elfler ve entler için cennet, süvari için kâbus." },
    buzgecidi: { name: "Buz Geçidi", theme: "kis", w: 25, h: 15, seed: 77, water: 0.28, forest: 0.4, rock: 0.62, note: "Dağların arasından dar yollar. Cüceler ve ejderler evinde." },
    kizilvadi: { name: "Kızıl Vadi", theme: "col", w: 25, h: 15, seed: 90, water: 0.2, forest: 0.2, rock: 0.46, note: "Açık çöl, az siper. Hızlı birlikler ve hücum için." },
    derinyol: { name: "Derin Yol", theme: "magara", w: 27, h: 17, seed: 31, water: 0.24, forest: 0.42, rock: 0.5, note: "Yer altında gece gündüz yoktur: hep loş. Cüceler ve troller rahat eder." },
    korocagi: { name: "Kor Ocağı", theme: "lav", w: 27, h: 17, seed: 66, water: 0.36, forest: 0.12, rock: 0.5, note: "Lav nehirleri. Uçanlar ve ejderler üstünden geçer, ötekiler dolaşır." },
    ovalar: { name: "Bin Sancak Ovası", theme: "yaz", w: 35, h: 23, seed: 512, water: 0.3, forest: 0.42, rock: 0.32, note: "Dev harita. Uzun ve kalabalık savaşlar için." },
    catalgecit: { name: "Çatal Geçit", theme: "guz", w: 33, h: 21, seed: 804, water: 0.4, forest: 0.46, rock: 0.5, note: "Büyük harita. Birçok yoldan kuşatma yapılır." },
    goller: { name: "Göller Ülkesi", theme: "yaz", w: 25, h: 17, seed: 238, water: 0.62, forest: 0.4, rock: 0.3, note: "Her yer su. Deniz halkı ve uçanlar üstün." },
  };

  window.Data = {
    TOD, ALIGN, DAMAGE, DAMAGE_TYPES, GROUPS, TERRAIN, MOVETYPE, SPECIALS, ABILITIES, TRAITS, RACES, TYPES, FACTIONS, RELICS, WEATHER, THEMES, MAPS,
  };
})();
