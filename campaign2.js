// İki yeni senaryo: orkların gözünden "Külün Sürüsü", cücelerin gözünden "Dağın Altı".
// Alanlar campaign.js ile aynıdır; ayrıca extra (müttefik ve öteki ordular), waves (takviyeler), goal.limit (tur sınırı), fog, shroud.
(function () {
  "use strict";

  const say = (type, side, name, text) => ({ type, side, name, text });
  const ugra = (text) => say("ruler", 0, "Ugra", text);
  const snik = (text) => say("assassin", 0, "Snik", text);
  const tok = (text) => say("troll", 0, "Koca Tok", text);
  const dedem = (text) => say("orcarcher", 0, "Kör Dede", text);
  const borin = (text) => say("dwarflord", 0, "Borin", text);
  const hilda = (text) => say("thunderer", 0, "Hilda", text);
  const orsik = (text) => say("guardsman", 0, "Orsik", text);
  const nithral = (text, side = 0) => say("elfcaptain", side, "Nithral", text);

  const ashHorde = {
    id: "kulsuru", name: "Külün Sürüsü", faction: "orc", image: "ruler", start: "kovulus", leaderName: "Ugra",
    note: "Dağın ateşi yurtlarını yaktı. Krallar onlara akıncı diyor; onlar kendilerine ev arayanlar diyor. Mağara Anası Ugra, açlıktan ölen bir sürüyü güneye götürüyor.",
    scenarios: {
      kovulus: {
        title: "Yanan Yuva", image: "drakeburner", firstTurn: 5, gold: [110, 60],
        map: { id: "yananyuva", name: "Yanan Yuva", theme: "lav", w: 35, h: 23, seed: 611, forest: 0.16, rock: 0.26, keep: [0.14, 0.32], design: [
          ["nehir", 1.0, [[0.44, -0.05], [0.4, 0.3], [0.5, 0.5]]], ["dag", 2.2, [[0.02, 0.6], [0.16, 0.72]]], ["dag", 1.8, [[0.26, 0.05], [0.32, 0.2]]], ["orman", 1.8, [[0.3, 0.6]]],
          ["yol", 0, ["kale", [0.32, 0.42], "orta"]], ["yol", 0, ["kale", [0.2, 0.52], [0.36, 0.84], [0.7, 0.8]]]] },
        enemy: { faction: "drake", leaderName: "Pyrrak", income: 2 }, goal: { type: "escape", corner: "bottom", reach: 0.62 }, goalText: "Ugra'yı güneydeki altın ışığa ulaştır",
        gifts: ["grunt", "grunt", "troll", "wolfrider"], waves: [{ turn: 5, side: 1, units: ["drakeglider", "drakeburner"], text: "Gökten yeni ejderler iniyor!" }],
        note: "Ejderler yuvayı yaktı. Savaşı kazanamazsın, ama sürüyü çıkarabilirsin.",
        intro: [
          snik("Ana! Kuzey dehlizi çöktü. Gökte kaç kanat var, sayamadım."),
          ugra("Sayma. Yavruları topla, yağ tulumlarını bırak. Yuva yandıysa yuva biziz."),
          say("drakeflare", 1, "Pyrrak", "Karınca yuvasını tekmelemek ne tuhaf zevk. Kaçın küçükler, kaçarken daha güzel yanıyorsunuz."),
          dedem("Güneyde yeşil bir ova var derdi babam. Hiçbirimiz görmedik. Belki yoktur."),
          ugra("Yoksa yaparız. Yürüyün!"),
        ],
        events: { 7: [tok("Tok geride kalıyor. Tok'un derisi kalın."), ugra("Kimse geride kalmıyor koca kafa. Yürü dedim!")], 9: [snik("Gün doğuyor Ana. Bu saatte bizi iyi görürler. Taşların dibinden gidelim.")] },
        outro: [dedem("Arkaya bakmayın. Yuva yandı, hatırası kalsın."), ugra("Üç gün yürüdük, üç gündür kimse ölmedi. Bu bir başlangıç.")],
        next: "erzak",
      },
      erzak: {
        title: "Ekmek Kavgası", image: "caravan", firstTurn: 1, gold: [110, 80],
        map: { id: "tuzovasi", name: "Tuz Ovası", theme: "guz", w: 37, h: 23, seed: 415, forest: 0.34, rock: 0.24, keep: [0.12, 0.44], outposts: [[0.44, 0.7]], design: [
          ["nehir", 1.3, [[0.5, -0.05], [0.46, 0.24], [0.54, 0.4], [0.5, 0.5]], { deep: 0.3 }], ["orman", 2.6, [[0.24, 0.74], [0.32, 0.8]]], ["tepe", 2.0, [[0.3, 0.24]]], ["bataklik", 1.6, [[0.4, 0.4]]],
          ["yol", 0, ["kale", [0.28, 0.46], "orta"]], ["yol", 0, ["kale", [0.24, 0.2], [0.46, 0.16], [0.66, 0.24]]]] },
        enemy: { faction: "human", leaderName: "Muhtar Leof", garrison: ["spearman", "bowman"] }, goal: { type: "leader", limit: 18 }, goalText: "Muhtar Leof'u devir",
        gifts: ["orcarcher", "assassin"], waves: [{ turn: 8, side: 1, units: ["horseman", "cavalry"], text: "Muhtara atlı yardım geldi!" }],
        note: "Sürü aç. Köylülerin ambarı dolu. Kar düşmeden bitmesi gerek.",
        intro: [
          snik("Ambar dolu Ana. Buğday, tuzlu et, elma! Kapıda yirmi mızrak var."),
          ugra("İstedik mi?"),
          snik("İstedim. Ok attılar."),
          say("spearman", 1, "Muhtar Leof", "Bir ork daha gelirse ambarı yakarım! Size bir tane buğday bile yok!"),
          ugra("Yakarsa hepimiz aç kalırız, o da biz de. Kar on sekiz güne düşer. Ondan önce al o ambarı."),
        ],
        events: { 6: [dedem("Köyleri yakmayın, tutun. Karnı doyan köylü, akşam kapıyı kendi açar.")] },
        outro: [say("spearman", 1, "Muhtar Leof", "Öldürecek misiniz bizi?"), ugra("Ambarın yarısı senin, yarısı bizim. Kış uzun, düşman değil komşu lazım. İnanmazsan yarın say.")],
        next: "gecekoru",
      },
      gecekoru: {
        title: "Fısıldayan Koru", image: "elfranger", firstTurn: 4, gold: [150, 75], shroud: true,
        map: { id: "fisiltikoru", name: "Fısıldayan Koru", theme: "guz", w: 37, h: 25, seed: 733, forest: 0.7, rock: 0.2, keep: [0.12, 0.62], outposts: [[0.4, 0.3]], design: [
          ["orman", 3.6, [[0.34, 0.34], [0.4, 0.6]], { wobble: 3 }], ["ova", 2.2, [[0.24, 0.6], [0.3, 0.56]]], ["nehir", 1.0, [[0.3, -0.05], [0.34, 0.2], [0.44, 0.34], [0.5, 0.5]], { deep: 0 }], ["tepe", 1.8, [[0.2, 0.24]]], ["bataklik", 1.8, [[0.36, 0.84]]],
          ["yol", 0, ["kale", [0.3, 0.56], "orta"]], ["yol", 0, ["kale", [0.2, 0.84], [0.44, 0.84]]]] },
        enemy: { faction: "elf", leaderName: "Nithral", garrison: ["elfarcher", "elfscout"] }, goal: { type: "leader" }, goalText: "Nithral'ı yen",
        gifts: ["wolfrider", "troll"], note: "Haritası olmayan bir orman. Attığın her adımı ilk sen görüyorsun.",
        intro: [
          dedem("Bu ormanın haritası yok evlat. Giren çok, anlatan yok."),
          nithral("Geri dönün. Bu ağaçların yaşı sizin dilinizden eski.", 1),
          ugra("Geri dönecek yerimiz yandı elf. Yol ver, dal bile kırmayız."),
          nithral("Orklar her zaman böyle der. Sonra balta sesi gelir.", 1),
        ],
        events: { 7: [snik("Ağaçların arasında biri var Ana. Bana bakıyor. Ben ona bakınca yok oluyor.")], 10: [tok("Ağaç yürüdü. Tok gördü. Kimse Tok'a inanmıyor.")] },
        outro: [nithral("Kestiğiniz tek dal yok. Beni öldürebilirdiniz, onu da yapmadınız.", 1), ugra("Söz verdik. Sürüde söz, etten değerlidir."), nithral("Güneyde ölüler yürüyor. Oradan geçmeniz gerekecek. Sizi uyardım.", 1)],
        next: {
          text: "Nithral, güneydeki ölülerle elflerin de başının dertte olduğunu söylüyor. Birlikte savaşmayı teklif ediyor. Snik ise elflerin arkanda durmasındansa önünde durmasını istiyor.",
          options: [
            { label: "Elflerle el sıkış", note: "Sonraki savaşta Nithral'ın ordusu yanında savaşır. Yolun sonunda da hatırlanır.", next: "mezarlik", flag: "elf" },
            { label: "Yola yalnız devam et", note: "Elflerin haracını alırsın: 80 altın. Ama yalnızsın.", next: "mezarlik2", flag: "yalniz", gold: 80 },
          ],
        },
      },
      mezarlik: {
        title: "İki Sancak, Bir Gece", image: "ghoul", firstTurn: 3, gold: [120, 170],
        map: { id: "kemikovasi", name: "Kemik Ovası", theme: "guz", w: 39, h: 27, seed: 271, forest: 0.24, rock: 0.22, keep: [0.12, 0.3], outposts: [[0.14, 0.74]], design: [
          ["bataklik", 2.4, [[0.42, 0.5], [0.5, 0.56]]], ["dag", 2.0, [[0.02, 0.5], [0.12, 0.52]]], ["orman", 2.4, [[0.26, 0.5], [0.3, 0.56]]], ["tepe", 2.0, [[0.36, 0.2]]], ["nehir", 1.0, [[0.5, 0.5], [0.42, 0.76], [0.44, 1.05]], { deep: 0 }],
          ["yol", 0, ["kale", [0.34, 0.34], "orta"]], ["yol", 0, [[0.14, 0.74], [0.32, 0.72], [0.5, 0.8], [0.7, 0.76]]]] },
        enemy: { faction: "undead", leaderName: "Vorr", garrison: ["skeleton", "skelarcher", "ghoul"] }, goal: { type: "leader" }, goalText: "Vorr'u yok et",
        extra: [{ friend: true, faction: "elf", leaderName: "Nithral", gold: 110, keep: 2, garrison: ["elffighter", "elfshaman"] }],
        gifts: ["grunt", "orcarcher"], note: "Tarihte ilk kez elf ve ork aynı ateşin başında.",
        intro: [
          nithral("Kuzeyi siz tutun, güneyi biz. Ortada buluşuruz."), snik("Ya buluşamazsak?"), nithral("O zaman sabahı göremeyiz, tartışmaya da gerek kalmaz."),
          say("necromancer", 1, "Vorr", "Ork eti, elf kemiği. İkisinden de iyi asker olur."),
          ugra("Ölülerden korkmuyorum. Ölmekten korkuyorum. İkisi aynı şey değil. Saldırın!"),
        ],
        events: { 6: [dedem("Kemiğe kılıç işlemez. Trolleri öne sür, yumruk işler!")] },
        outro: [nithral("Dört yüz yıldır orklarla savaşıyorum. Yan yana, ilk kez."), ugra("Nasıl buldun?"), nithral("Gürültülü.")],
        next: "kopru",
      },
      mezarlik2: {
        title: "Yalnız Sancak", image: "ghoul", firstTurn: 1, gold: [150, 120],
        map: { id: "kemikovasi2", name: "Kemik Ovası", theme: "guz", w: 37, h: 25, seed: 277, forest: 0.24, rock: 0.24, keep: [0.12, 0.4], outposts: [[0.4, 0.74]], design: [
          ["bataklik", 2.4, [[0.42, 0.5], [0.5, 0.56]]], ["orman", 2.4, [[0.26, 0.62], [0.3, 0.7]]], ["tepe", 2.2, [[0.34, 0.24]]], ["dag", 1.8, [[0.04, 0.08], [0.14, 0.12]]],
          ["yol", 0, ["kale", [0.32, 0.42], "orta"]], ["yol", 0, ["kale", [0.2, 0.7], [0.4, 0.76], [0.6, 0.8]]]] },
        enemy: { faction: "undead", leaderName: "Vorr", garrison: ["skeleton", "skelarcher"] }, goal: { type: "survive", turns: 11 }, goalText: "11 tur dayan ya da Vorr'u yok et",
        gifts: ["troll", "troll"], note: "Yalnız yürüyen, yalnız dövüşür.",
        intro: [say("necromancer", 1, "Vorr", "Yalnız mısınız? Ben asla yalnız değilim."), ugra("Sırt sırta verin! Sabahı görenle içeriz, görmeyenin adını söyleriz!")],
        events: { 5: [snik("Elfler olsaydı şimdi arkamızda olurlardı. İyi mi olurdu, bilmiyorum.")] },
        outro: [dedem("On bir gün. On bir gecede on bir ad söyledik."), ugra("On iki olmayacak. Köprüye.")],
        next: "kopru",
      },
      kopru: {
        title: "Taşköprü'nün Öte Yakası", image: "lieutenant", firstTurn: 1, gold: [190, 100], map: { id: "taskopru" },
        enemy: { faction: "human", leaderName: "Yüzbaşı Garet", garrison: ["spearman", "spearman", "bowman"] }, goal: { type: "siege", limit: 24 }, goalText: "Köprünün ardındaki iç kaleye gir",
        extra: [{ faction: "human", leaderName: "Çavuş Merek", gold: 40, keep: 3, passive: true, garrison: ["heavy", "bowman"] }],
        gifts: ["wolfknight", "crossbowman"], giftsIf: { elf: ["elfranger"] }, note: "Köprüyü tutan kral adamları, arkasında yeşil ova.",
        intro: [
          say("lieutenant", 1, "Yüzbaşı Garet", "Köprü kapalı! Kralın emri: Tek ork geçmeyecek!"),
          ugra("Kralın öldü yüzbaşı. Haberin yok mu? Kimin emrini tutuyorsun?"),
          say("lieutenant", 1, "Yüzbaşı Garet", "…Son verilen emri."),
          dedem("Kış yirmi dört güne bastırır. İç kaleye bir ayak bassak yeter, gerisi kendiliğinden gelir."),
        ],
        events: { 4: [snik("Köprünün yanında sığ yer var. Kurtlar oradan geçer.")] },
        outro: [say("lieutenant", 1, "Yüzbaşı Garet", "Beni öldürün."), ugra("Kalk. Bu köprünün bekçiye ihtiyacı olacak. Bizden kötüsü arkamızdan geliyor.")],
        next: "kapan",
      },
      kapan: {
        title: "Ejderin Kapanı", image: "drakeflare", firstTurn: 1, gold: [160, 180],
        map: { id: "yesilova", name: "Yeşil Ova", theme: "yaz", w: 41, h: 27, seed: 902, forest: 0.26, rock: 0.2, keep: [0.12, 0.5], outposts: [[0.3, 0.16], [0.3, 0.84]], design: [
          ["nehir", 1.4, [[0.5, -0.05], [0.46, 0.2], [0.54, 0.36], [0.5, 0.5]], { deep: 0.35 }], ["orman", 2.4, [[0.2, 0.26], [0.24, 0.32]]], ["tepe", 2.2, [[0.34, 0.5], [0.38, 0.56]]], ["dag", 1.8, [[0.02, 0.92], [0.12, 0.96]]], ["gol", 1.6, [[0.18, 0.74]]],
          ["yol", 0, ["kale", [0.3, 0.46], "orta"]], ["yol", 0, ["kale", [0.2, 0.36], [0.3, 0.16], [0.5, 0.18]]], ["yol", 0, ["kale", [0.22, 0.66], [0.3, 0.84], [0.5, 0.82]]]] },
        enemy: { faction: "drake", leaderName: "Pyrrak", garrison: ["drakefighter", "drakeburner"] }, goal: { type: "leader" }, goalText: "Pyrrak'ı ve Azzur'u devir",
        extra: [{ faction: "drake", leaderName: "Azzur", gold: 90, keep: 3, garrison: ["drakeglider"], color: "#e8a13a" }, { friend: true, faction: "human", leaderName: "Yüzbaşı Garet", gold: 90, keep: 2, garrison: ["bowman", "spearman"] }],
        gifts: ["troll", "orcarcher"], giftsIf: { elf: ["elfmarksman", "elfdruid"] }, waves: [{ turn: 6, side: 1, units: ["drakeclasher", "drakeclasher"], text: "Ejder muhafızları nehri geçti!" }],
        note: "Yeşil ova gerçekmiş. Ejderler de peşinizden gelmiş.",
        intro: [
          dedem("Kokla Ana. Çimen. Gerçekten varmış."),
          say("drakeflare", 1, "Pyrrak", "Bizi buraya kadar getirdiniz, teşekkür ederim. Ova da güzel yanar."),
          say("lieutenant", 3, "Yüzbaşı Garet", "Ugra! Köprüde bana bir can borcun vardı… Hayır. Benim sana vardı. Geldim."),
          ugra("Bu sefer kaçmıyoruz! Bu ova bizim, bu ateş son ateş!"),
        ],
        events: { 5: [tok("Tok ejder ısırdı. Tadı kötü.")] },
        outro: [say("drakeflare", 1, "Pyrrak", "Dağın altındaki… sizi de… bulacak…"), ugra("Bulsun. Adresi veririm.")],
        next: "ev",
      },
      ev: {
        title: "Ev", image: "sovereign", firstTurn: 4, gold: [260, 0],
        map: { id: "evdedigin", name: "Evdediğin Yer", theme: "yaz", w: 41, h: 29, seed: 1207, forest: 0.3, rock: 0.22, keep: [0.5, 0.5], design: [
          ["gol", 2.0, [[0.3, 0.3]]], ["orman", 2.6, [[0.2, 0.6], [0.26, 0.68]]], ["tepe", 2.4, [[0.38, 0.4]]], ["nehir", 1.0, [[0.3, 0.3], [0.14, 0.4], [-0.05, 0.44]], { deep: 0.2 }], ["dag", 2.0, [[0.02, 0.04], [0.12, 0.08]]],
          ["yol", 0, ["kale", [0.36, 0.56], [0.14, 0.56], [0.02, 0.6]]], ["yol", 0, ["kale", [0.44, 0.3], [0.46, 0.04]]]] },
        enemy: { faction: "drake", leader: "elderdragon", leaderName: "Külün Efendisi", rampage: true, garrison: ["drakewarrior", "skydrake"], at: [0.96, 0.12] }, goal: { type: "leader" }, goalText: "Külün Efendisi'ni yok et",
        gifts: ["bigtroll", "wolfknight", "slayer", "warrior", "crossbowman"], giftsIf: { elf: ["elfhero", "elfmarksman", "elfdruid"], yalniz: ["direrider"] },
        waves: [{ turn: 4, side: 0, units: ["swordsman", "longbowman", "whitemage"], text: "Köprüden boru sesi: Garet'in adamları geldi!" }, { turn: 7, side: 1, units: ["firedrake", "drakethrasher"], text: "Gök yeniden kızardı." }],
        note: "Yuvayı yakan ateşin kendisi geldi. Bu kez kaçacak yer yok, gerek de yok.",
        intro: [
          say("elderdragon", 1, "Külün Efendisi", "KÜLÜMDEN KAÇTINIZ. KÜL SABIRLIDIR."),
          snik("Ana… O… bir dağ kadar."), ugra("Dağda doğduk Snik. Dağdan korkmayız."),
          dedem("Ben görmüyorum. Biri bana ne kadar büyük olduğunu söylesin."), tok("Büyük. Ama Tok da büyük."),
          ugra("Bu evi biz yaptık. Çatısı var, kapısı var, komşusu var. Kimse yakmayacak. SÜRÜ! ÖNE!"),
        ],
        events: { 5: [ugra("Yaralı geriye, sağlam öne! Yarası kapanmadan vurun!")] },
        outro: [say("elderdragon", 1, "Külün Efendisi", "…SÖNÜYORUM… NE GARİP… SOĞUK DEĞİLMİŞ…"), dedem("Sessizlik. Güzel sessizlik."), ugra("Snik. Kapıya bir tabela as. Üstünde 'Sürünün Evi' yazsın."), snik("Yazmayı bilmiyorum Ana."), ugra("Öğreniriz. Vaktimiz var artık.")],
        endings: { elf: [nithral("Kapınıza bir fidan diktim. Dalını kırarsanız gelirim. Kırmazsanız da gelirim.")], yalniz: [snik("Elfler sınırda bizi izliyor Ana. El salladım. Biri… el salladı.")] },
      },
    },
  };

  const underMountain = {
    id: "daginalti", name: "Dağın Altı", faction: "dwarf", image: "dwarflord", start: "ocak", leaderName: "Borin",
    note: "Demirdağ'ın ocakları sönüyor. Genç bey Borin, dedesinin kapattığı derin kapıyı açmak zorunda. Kapının ardında ne olduğunu herkes biliyor, kimse söylemiyor.",
    scenarios: {
      ocak: {
        title: "Sönen Ocak", image: "thief", firstTurn: 1, gold: [120, 90],
        map: { id: "demirdag", name: "Demirdağ Etekleri", theme: "kis", w: 37, h: 23, seed: 188, forest: 0.24, rock: 0.4, keep: [0.12, 0.4], outposts: [[0.4, 0.3]], design: [
          ["dag", 2.4, [[0.3, 0.62], [0.4, 0.72], [0.46, 0.9]]], ["dag", 2.0, [[0.02, 0.04], [0.2, 0.1]]], ["tepe", 2.4, [[0.26, 0.36], [0.34, 0.3]]], ["gol", 1.8, [[0.5, 0.5]], { deep: 0.5 }], ["orman", 2.2, [[0.16, 0.8]]],
          ["yol", 0, ["kale", [0.28, 0.4], [0.4, 0.3], [0.56, 0.3], [0.72, 0.42], "rakip"]]] },
        enemy: { faction: "orc", leaderName: "Çengel Pruk", garrison: ["grunt"] }, goal: { type: "leader", limit: 24 }, goalText: "Çengel Pruk'u kov",
        gifts: ["dwarffighter", "thunderer", "guardsman"], note: "Kömür yolu kesik. Ocak yirmi dört gün daha yanar, fazlası yok.",
        intro: [
          hilda("Beyim, ocakta kömür yirmi dört günlük. Sonra demir soğur, sonra biz."),
          borin("Yolu kim tutuyor?"), hilda("Pruk adında bir ork. Kömürü yemiyor, yakmıyor. Sadece üstünde oturuyor."),
          say("ruler", 1, "Çengel Pruk", "Kara taş benim! Kara taş isteyen, kafasını versin!"),
          orsik("Kafasını isteyen çok oldu. Boyumuz kısa, yetişemediler."),
        ],
        events: { 4: [borin("Tepeyi tutun! Biz tepede altmış santim daha uzunuz.")] },
        outro: [hilda("Yol açık. Ama damar bitmiş beyim. Pruk son taşın üstünde oturuyormuş."), borin("O zaman derine ineceğiz."), orsik("Dedenin kapattığı kapıya mı? …Tamam. Fenerimi alayım.")],
        next: "kapi",
      },
      kapi: {
        title: "Mühürlü Kapı", image: "stalwart", firstTurn: 1, gold: [170, 65], shroud: true,
        map: { id: "muhurlukapi", name: "Mühürlü Kapı", theme: "magara", base: "m", w: 41, h: 27, seed: 442, keep: [0.1, 0.24], design: [
          ["ova", 3.0, [[0.1, 0.24]]], ["ova", 2.6, [[0.28, 0.2], [0.34, 0.24]]], ["ova", 2.6, [[0.24, 0.62]]], ["ova", 3.2, [[0.5, 0.5]]], ["ova", 2.4, [[0.4, 0.84]]],
          ["ova", 1.3, [[0.1, 0.24], [0.3, 0.22], [0.5, 0.18], [0.66, 0.3]]], ["ova", 1.3, [[0.1, 0.24], [0.24, 0.62], [0.5, 0.5]]], ["ova", 1.2, [[0.24, 0.62], [0.4, 0.84], [0.6, 0.8]]], ["orman", 1.8, [[0.26, 0.64]]], ["orman", 1.6, [[0.4, 0.86]]], ["nehir", 1.0, [[0.5, 0.5], [0.44, 0.7], [0.4, 0.84]], { deep: 0.2 }],
          ["yol", 0, ["kale", [0.24, 0.6], "orta"]]] },
        enemy: { faction: "undead", leaderName: "Unutulmuş Karth", garrison: ["skeleton", "ghost", "bat"] }, goal: { type: "leader" }, goalText: "Karth'ı bul ve yok et",
        gifts: ["ulfserker", "thunderer"], waves: [{ turn: 6, side: 1, units: ["corpse", "corpse", "ghoul"], text: "Taşların altından bir şeyler kıpırdadı." }],
        note: "Üç kuşaktır açılmamış bir kapı. Haritası da onunla gömülmüş.",
        intro: [
          orsik("Mühür hâlâ sağlam. Üstünde bir yazı var: 'Açan, kapatsın.'"), borin("Dedemin yazısı. Okunaklı yazardı, az yazardı."),
          say("necromancer", 1, "Unutulmuş Karth", "Üç kuşak… Kapının ardında oturdum. Deden bana 'birazdan dönerim' demişti."),
          hilda("Bunu bize kimse anlatmamıştı."), borin("Şimdi anlatıyorlar. Fenerleri yakın, yan yana yürüyün."),
        ],
        events: { 4: [orsik("Hayaletler duvardan geçiyor. Duvarla ilgili bütün planlarımı geri alıyorum.")] },
        outro: [say("necromancer", 1, "Unutulmuş Karth", "Kapıyı… bu sefer… kapatma…"), borin("Kapatmayacağım. Adını da kapının üstüne yazacağım."), hilda("Beyim, damar burada! Ama… damar sıcak.")],
        next: "misafir",
      },
      misafir: {
        title: "Davetsiz Misafirler", image: "drakeclasher", firstTurn: 2, gold: [140, 130],
        map: { id: "buzgecidi" }, enemy: { faction: "drake", leaderName: "Kerrak", garrison: ["drakefighter", "saurian"] }, goal: { type: "survive", turns: 12 }, goalText: "12 tur dayan ya da Kerrak'ı devir",
        extra: [{ friend: true, faction: "human", leaderName: "Teğmen Aldric", gold: 90, keep: 2, garrison: ["spearman", "mage"] }],
        gifts: ["guardsman", "dwarffighter"], waves: [{ turn: 5, side: 1, units: ["drakeburner", "drakeglider"] }, { turn: 9, side: 1, units: ["drakeclasher", "augur"] }],
        note: "Ejderler sıcağın kokusunu aldı. Neyse ki köprüden bir dost geldi.",
        intro: [
          say("lieutenant", 2, "Teğmen Aldric", "Thrain'in akrabası mısın? Burnundan belli. Ordum küçük ama tok."),
          borin("Thrain amcam olur. Bana senden 'boyu uzun ama aklı başında' diye söz etti."),
          say("drakeflare", 1, "Kerrak", "Dağın kalbi uyanıyor. Onu biz uyandıracağız, siz değil, taş kemiren böcekler."),
          orsik("On iki gün. Kapıyı tutmayı bilirim. Kapı bizi tanır."),
        ],
        events: { 5: [hilda("Gümbürçubukları soğutun! Uçan hedefe önce mızrak, sonra ateş!")] },
        outro: [say("lieutenant", 2, "Teğmen Aldric", "Sizinle savaşmak bir duvarla savaşmak gibi. Duvarın yanında durmak kaydıyla."), borin("Yolun düşerse uğra teğmen. Kapı artık açık.")],
        next: {
          text: "Damarın dibinde iki yol var. Hilda lav kanallarını çevirip ocağı bir günde yakabileceğini söylüyor, ama bu dağın kalbini kızdırır. Orsik eski usulü öneriyor: kazma, sabır ve üç gün daha tehlike.",
          options: [
            { label: "Lavı ocağa çevir", note: "Hemen 90 altın. Ama derinde bir şey bunu fark edecek.", next: "kanallar", flag: "lav", gold: 90 },
            { label: "Eski usul kaz", note: "Yavaş ama temiz. Kazıcılar sonraki savaşlarda seninle gelir.", next: "kazi", flag: "kazma" },
          ],
        },
      },
      kanallar: {
        title: "Lav Kanalları", image: "lavagolem", firstTurn: 1, gold: [150, 110], map: { id: "korocagi" },
        enemy: { faction: "drake", leaderName: "Morrakh", garrison: ["drakeburner"] }, goal: { type: "siege", limit: 18 }, goalText: "Karşı setin iç kalesine gir",
        gifts: ["thunderguard", "steelclad"], waves: [{ turn: 7, side: 1, units: ["lavagolem"], text: "Lavın içinden bir yumruk çıktı!" }], note: "Setin öteki ucundaki vanayı çevirmek gerek. Lav beklemez.",
        intro: [hilda("Vana karşı kalede. On sekiz gün içinde çevirmezsek kanal taşar, biz de çorba oluruz."), orsik("Çorbayı severim. İçinde olmayı değil.")],
        events: { 5: [borin("Köprülerden sapmayın! Kestirme diye baktığınız şey lav!")] },
        outro: [hilda("Ocak yandı beyim! Demirdağ'da üç kuşaktır böyle ateş olmadı!"), orsik("Beyim… Ateş bize bakıyor gibi geldi. Bir tek bana mı?")],
        next: "altin",
      },
      kazi: {
        title: "Eski Usul", image: "steelclad", firstTurn: 1, gold: [150, 120], map: { id: "derinyol" },
        enemy: { faction: "orc", leaderName: "Derin Zugt", garrison: ["troll", "troll", "orcarcher"] }, goal: { type: "leader" }, goalText: "Derin Zugt'u devir",
        extra: [{ friend: true, faction: "dwarf", leaderName: "Kazıcıbaşı Dvalin", gold: 60, keep: 2, garrison: ["dwarffighter", "guardsman"], color: "#d8c27a" }], gifts: ["steelclad"],
        note: "Kazma sesi troller için yemek zili demek. Kazıcıları koru.",
        intro: [say("dwarffighter", 2, "Kazıcıbaşı Dvalin", "Kırk yıldır kazarım, kırk yıldır troller gelir. Artık isimlerini biliyorum."), borin("Kaz Dvalin. Kapıyı biz tutarız.")],
        events: { 6: [say("dwarffighter", 2, "Kazıcıbaşı Dvalin", "Az kaldı! Az kaldı derken üç gün daha!")] },
        outro: [say("dwarffighter", 2, "Kazıcıbaşı Dvalin", "Damar temiz, kimse kızmadı. Kazmam sizinle beyim."), borin("Ocağın ilk demirinden sana yeni bir kazma dökeceğim.")],
        next: "altin",
      },
      altin: {
        title: "Altın Hastalığı", image: "nagaqueen", firstTurn: 1, gold: [220, 90],
        map: { id: "yeraltigolu", name: "Yer Altı Gölü", theme: "magara", w: 41, h: 27, seed: 575, forest: 0.4, rock: 0.34, keep: [0.12, 0.5], outposts: [[0.3, 0.16], [0.5, 0.5]], design: [
          ["gol", 3.6, [[0.42, 0.3], [0.5, 0.36]], { deep: 0.6 }], ["dag", 2.6, [[0.2, 0.86], [0.36, 0.92]]], ["dag", 2.0, [[0.02, 0.1], [0.14, 0.08]]], ["ova", 2.0, [[0.5, 0.5]]], ["orman", 2.2, [[0.24, 0.66]]], ["nehir", 1.2, [[0.42, 0.3], [0.3, 0.34], [0.24, 0.1], [0.22, -0.05]], { deep: 0.3 }],
          ["yol", 0, ["kale", [0.32, 0.56], "orta"]], ["yol", 0, ["kale", [0.2, 0.26], [0.3, 0.16], [0.5, 0.1], [0.7, 0.16]]]] },
        enemy: { faction: "naga", leaderName: "Altın Gözlü Ophira", garrison: ["nagawarrior", "nagawitch"] }, goal: { type: "leader" }, goalText: "Ophira'yı ve Haydut Bey'i devir",
        extra: [{ faction: "human", leaderName: "Haydut Bey", leader: "rogue", gold: 45, keep: 3, garrison: ["thief", "thief"], recruits: ["bowman", "spearman", "cavalry"], color: "#9a8f7c" }],
        gifts: ["gryphon"], giftsIf: { kazma: ["steelclad", "stalwart"] }, note: "Damarın haberi çabuk yayıldı. Hem sudan hem yoldan geliyorlar.",
        intro: [
          say("nagaqueen", 1, "Altın Gözlü Ophira", "Parıltı suya vurdu. Suya vuran, suyundur."), say("rogue", 2, "Haydut Bey", "Ben paylaşmayı severim! Yarısı benim, öteki yarısı da benim!"),
          borin("Altın istemeye gelmişler."), hilda("Altın yok ki beyim, demir var."), borin("Söyledim. İnanmadılar."),
        ],
        events: { 5: [orsik("Nagalarla suda dövüşmeyin. Köprüde durun, ıslanmak isteyen onlar olsun.")] },
        outro: [say("nagaqueen", 1, "Altın Gözlü Ophira", "Demir mi… bunca şey… demir için mi…"), borin("Demirden saban olur, köprü olur, kapı olur. Altından yalnız kavga olur."), hilda("Beyim. Zemin ısınıyor.")],
        next: "kalp",
      },
      kalp: {
        title: "Dağın Kalbi", image: "lavagolem", firstTurn: 1, gold: [200, 0],
        map: { id: "daginkalbi", name: "Dağın Kalbi", theme: "lav", w: 39, h: 27, seed: 808, forest: 0.1, rock: 0.34, keep: [0.12, 0.5], outposts: [[0.32, 0.22], [0.32, 0.78]], design: [
          ["dag", 2.2, [[0.02, 0.06], [0.16, 0.1]]], ["nehir", 1.1, [[0.5, 0.5], [0.42, 0.3], [0.46, 0.1], [0.44, -0.05]]], ["gol", 2.2, [[0.5, 0.5]]], ["tepe", 2.6, [[0.24, 0.5], [0.32, 0.5]]], ["dag", 1.8, [[0.22, 0.94], [0.3, 0.98]]],
          ["yol", 0, ["kale", [0.32, 0.22], [0.5, 0.16], [0.68, 0.24], "rakip"]], ["yol", 0, ["kale", [0.32, 0.78], [0.5, 0.84]]]] },
        enemy: { faction: "drake", leader: "lavagolem", leaderName: "Dağın Kalbi", rampage: true, garrison: ["drakethrasher", "drakethrasher", "firedrake", "inferno", "drakeburner"] }, goal: { type: "leader" }, goalText: "Dağın Kalbi'ni durdur",
        gifts: ["steelclad", "thunderguard", "stalwart"], giftsIf: { kazma: ["runemaster"], lav: ["dragonguard"] },
        waves: [{ turn: 3, side: 0, units: ["swordsman", "whitemage", "knight"], text: "Aldric sözünü tuttu: köprü muhafızları geldi!" }, { turn: 6, side: 1, units: ["basilisk"], text: "Yarıktan taş gözlü bir şey tırmandı. Gözlerine bakmayın!" }],
        note: "Ocak, dağın kendi kalbiymiş. Ve atmaya başladı.",
        intro: [
          say("lavagolem", 1, "Dağın Kalbi", "…BENİ… YAKTINIZ… ÜŞÜYORDUM…"), orsik("Konuşuyor. Dağ konuşuyor. Fenerimi evde bırakmalıydım."),
          borin("Üç kuşak önce dedem seni kapattı. Sorsaydı anlardı. Ben soracağım, ama önce durman gerek."), hilda("Sorunun cevabı bir yumruk gibi görünüyor beyim. Herkes yerine!"),
        ],
        events: { 6: [hilda("O yaratığın bakışı taşa çeviriyor! Uzaktan vurun; taşlaşanın yanına ak büyücüyü götürün, çözer.")] },
        outro: [say("lavagolem", 1, "Dağın Kalbi", "…YAVAŞ… YAK… YAVAŞ… YAKARSAN… SÖNMEM…"), borin("Yavaş yakacağız. Söz."), orsik("Dedenin mührüne bir satır ekleyelim mi? 'Açan, konuşsun.'")],
        endings: {
          kazma: [say("dwarffighter", 0, "Kazıcıbaşı Dvalin", "Ocak ılık, demir güzel, troller hâlâ geliyor. Bir tanesine kazma verdim. İyi kazıyor.")],
          lav: [hilda("Kanalları kapattım beyim. Acele ettim, dağ acele etmezmiş. Bir daha sana sormadan vana çevirmem."), borin("Çevirirsin. Ama bu sefer önce dağa sorarız.")],
        },
      },
    },
  };

  window.Campaigns.push(ashHorde, underMountain);
})();
