// Senaryolar: konusmalar, gorevler, secimler. next: sonraki bolum ya da secim listesi.
(function () {
  "use strict";

  const say = (type, side, name, text) => ({ type, side, name, text });
  const aldric = (text) => say("lieutenant", 0, "Aldric", text);
  const bram = (text) => say("spearman", 0, "Bram", text);
  const merek = (text) => say("mage", 0, "Büyücü Merek", text);
  const elf = (text) => say("elfcaptain", 0, "Ilyandir", text);
  const thrain = (text) => say("dwarflord", 0, "Thrain", text);
  const tarhan = (text) => say("desertlord", 0, "Tarhan", text);
  const malakar = (text, side = 1) => say("necromancer", side, "Malakar", text);

  const threeBanners = {
    id: "sancak", name: "Üç Sancak", faction: "human", image: "lieutenant", start: "kopru",
    note: "Kral öldü, sınır yanıyor. Teğmen Aldric'in elinde bir köprü ve bir avuç asker var. Kiminle dost olacağına sen karar vereceksin.",
    scenarios: {
      kopru: {
        title: "Taşköprü", image: "ruler", map: { id: "taskopru" }, firstTurn: 1, gold: [180, 65],
        enemy: { faction: "orc", leaderName: "Gorzhak" }, goal: { type: "leader" }, goalText: "Gorzhak'ı öldür",
        note: "Orklar nehri geçmeden köprüyü tut ve reislerini öldür.",
        intro: [
          bram("Komutanım! Doğu kıyısında ateşler yanıyor. Saymayı yüzde bıraktım."),
          aldric("Kaç tane olduğunun önemi yok Bram. Köprü iki kişi genişliğinde, demek ki hep ikişer ikişer gelecekler."),
          say("ruler", 1, "Gorzhak", "Küçük insan! Kralın öldü, sancağın sahipsiz. Köprüyü ver, belki seni köle yaparım!"),
          aldric("Hava aydınlıkken bizden korkarlar. Akşama kadar köyleri tutun, karanlıkta surlardan ve ormandan çıkmayın!"),
        ],
        events: { 4: [merek("Güneş batıyor. Bu saatten sonra her ork bir buçuk ork gibi vurur. Yaralıları köylere çekin.")], 7: [aldric("Şafak söktü! Şimdi sıra bizde. İleri!")] },
        outro: [say("ruler", 1, "Gorzhak", "Beni öldürmek… bir şeyi değiştirmez… Bizi buraya süren… dağda bekliyor…"), aldric("Dağda mı? Bram, atları hazırla. Bu daha bitmemiş.")],
        next: "kervan",
      },
      kervan: {
        title: "Tuz Yolu", image: "caravan", map: { id: "tuzyolu", name: "Tuz Yolu", theme: "guz", w: 39, h: 23, seed: 145, forest: 0.4, rock: 0.24, keep: [0.1, 0.52], outposts: [[0.5, 0.66]], design: [
          ["nehir", 1.1, [[0.4, -0.05], [0.36, 0.24], [0.42, 0.46], [0.5, 0.5]], { deep: 0.2 }], ["orman", 2.6, [[0.24, 0.2], [0.3, 0.3]]], ["tepe", 2.0, [[0.3, 0.7], [0.36, 0.76]]], ["bataklik", 1.6, [[0.2, 0.86]]],
          ["yol", 0, ["kale", [0.26, 0.48], "orta", [0.7, 0.3], [0.96, 0.06]]], ["yol", 0, ["kale", [0.24, 0.7], [0.5, 0.66], [0.7, 0.7]]]] }, firstTurn: 1, gold: [110, 70],
        enemy: { faction: "orc", leaderName: "Snagga" }, goal: { type: "escort", corner: "top" }, goalText: "Kervanı altın ışığa ulaştır",
        gifts: ["caravan", "cavalry", "spearman", "spearman"],
        note: "Ordu açlıktan dağılmak üzere. Erzak kervanını ork akıncılarının arasından geçir.",
        intro: [
          bram("Üç günlük ekmeğimiz kaldı Teğmenim. Bu araba yoksa ordu da yok."),
          aldric("O zaman arabayı çocuğun gibi koru. Önünde süvari, iki yanında mızrak. Araba asla en önde gitmeyecek."),
          say("wolfrider", 1, "Snagga", "Ekmek kokusu… ve at eti kokusu! Önce atı yiyin!"),
        ],
        events: { 3: [merek("Akıncılar doğrudan arabaya koşuyor. Yollarına bir mızrakçı dikin, kontrol alanı onları durdurur.")] },
        outro: [bram("Araba sağlam, ekmek sıcak! Askerler adınıza türkü yakıyor Teğmenim."), aldric("Karınları doydu. Şimdi önümüzde iki yol var, ikisinden de yardım istenmiş.")],
        next: {
          text: "İki haberci bekliyor. Yeşilyaprak elfleri ormanlarını saran ölüler için, çöl beyi Tarhan ise nagalara kaptırdığı vaha için yardım istiyor. İkisine birden yetişemezsin.",
          options: [
            { label: "Elflere git", note: "Ormanda ölümsüzlerle savaşırsın. Elfler dostun olur.", next: "orman", flag: "elf" },
            { label: "Çöle git", note: "Vahada nagalarla savaşırsın. Çöl halkı dostun olur.", next: "vaha", flag: "desert" },
          ],
        },
      },
      orman: {
        title: "Ölüler Ormanı", image: "ghoul", map: { id: "sariorman" }, firstTurn: 4, gold: [110, 125],
        enemy: { faction: "undead", leaderName: "Vexar" }, goal: { type: "survive", turns: 10 }, goalText: "10 tur dayan ya da Vexar'ı yok et",
        gifts: ["elfarcher", "elffighter", "elfshaman"],
        note: "Akşam çöküyor. Elflerle omuz omuza sabahları bekle.",
        intro: [
          elf("Dur, insan. Bir adım daha atarsan üstüne bastığın mezar uyanır."),
          aldric("Biz düşman değiliz elf. Bu ormanda ne oldu?"),
          elf("Ölüm Çağıran Malakar oldu. Toprağa verdiklerimizi geri çağırıyor. Okçularımı sana veriyorum, ama onlara iyi bak."),
          merek("İskelete kılıç işlemez! Topuz, ateş ve kutsal ışık kullanın. Cesetlere kimseyi kaptırmayın, ölen onlara katılır."),
        ],
        events: { 7: [say("elfshaman", 0, "Elowen", "Gün doğuyor. Işıkta zayıflarlar, ama acele etme. Ormanın içinde bize dokunamazlar.")] },
        outro: [elf("Orman nefes alıyor. Sana bir borcum var teğmen, ve elfler borcunu unutmaz."), aldric("O zaman borcunu dağda öde. Oraya yerin altından gideceğiz.")],
        next: "derinyol",
      },
      vaha: {
        title: "Çalınan Vaha", image: "nagaqueen", map: { id: "kizilvadi" }, firstTurn: 1, gold: [130, 95],
        enemy: { faction: "naga", leaderName: "Sshyrra" }, goal: { type: "leader" }, goalText: "Sshyrra'yı öldür",
        gifts: ["dunesword", "dunearcher", "firedancer"],
        note: "Nagalar çölün tek suyunu tutuyor. Onları suyun dışına çek.",
        intro: [
          tarhan("Hoş geldin kuzeyli. Yüzün yanmış, daha ilk günün. Çöl seni sevmiş."),
          aldric("Suyunu geri almak için geldim, güneşlenmek için değil."),
          say("nagaqueen", 1, "Sshyrra", "Su bizimdir. Yağmur bizimdir. Senin damarlarındaki bile, sıcakkanlı, ödünçtür."),
          tarhan("Suda onlarla dövüşen boğulur. Kuma çıkar, kum bizim."),
        ],
        events: { 4: [tarhan("Akşam rüzgârı kum kaldırır. Okçular görmez olunca palalar konuşur!")] },
        outro: [tarhan("Bu akşam bütün çadırlarda adın içilecek. Yarın palalarım seninle yürüyecek."), aldric("Yolumuz dağa Tarhan. Ve kestirme, yerin altından geçiyor.")],
        next: "derinyol",
      },
      derinyol: {
        title: "Derin Yol", image: "troll", map: { id: "derinyol" }, firstTurn: 1, gold: [110, 60],
        enemy: { faction: "orc", leaderName: "Mağara Anası Ugra", income: -8 }, goal: { type: "escape", corner: "bottom", reach: 0.7 }, goalText: "Aldric'i çıkıştaki altın ışığa ulaştır",
        gifts: ["dwarffighter", "thunderer", "guardsman"],
        note: "Karanlıkta yüzlerce trol var. Savaşma, geç.",
        intro: [
          thrain("Işığı söndür evlat. Burada ışık, 'yemek hazır' demektir."),
          aldric("Sen de kimsin?"),
          thrain("Bu yolu kazan adamın torunu. Çıkışı bilirim, ama arkamızdan yüz trol gelir. Kazanmaya değil, kaçmaya bak!"),
        ],
        events: { 4: [thrain("Yürü, yürü! Arkada kalanı kurtaramayız, önce sen çıkacaksın!")] },
        outro: [thrain("Temiz hava! Üç yıldır özlemiştim. Şimdi kötü haber: çıktığımız yer Kor Ocağı.")],
        next: "korocagi",
      },
      korocagi: {
        title: "Kor Ocağı", image: "lavagolem", map: { id: "korocagi" }, firstTurn: 1, gold: [150, 0],
        enemy: { faction: "drake", leader: "lavagolem", leaderName: "Kazan Kalbi", rampage: true, garrison: ["drakeburner", "drakeglider"] }, goal: { type: "leader" }, goalText: "Lav Golemi'ni yık",
        gifts: ["dwarffighter", "guardsman", "mage"], giftsIf: { elf: ["elfarcher", "elfshaman"], desert: ["dunesword", "dunespear"] },
        note: "Yanardağın bekçisi uyandı. Tek başına bir orduya bedel.",
        intro: [
          thrain("Dedem ona Kazan Kalbi derdi. Bin yıldır uyuyordu. Birisi uyandırmış."),
          merek("Kılıcınız erir, okunuz yanar! Ama soğuk ve gizemli güç canını yakar. Sırayla vurun, yaralıyı geri çekin!"),
          say("lavagolem", 1, "Kazan Kalbi", "…S I C A K   D A M L A L A R…"),
        ],
        events: { 3: [aldric("Etrafını sarın! Altı yönden vurursak altı yöne birden dönemez!")] },
        outro: [thrain("Dedem görse ağlardı. Sonra taşını satardı."), malakar("Etkileyici, teğmen. Kazan Kalbi'ni uyandıran bendim. Seninle konuşmak istiyorum. Savaşmadan."), aldric("Malakar! Bram, yayları indirin. Dinleyeceğim. Şimdilik.")],
        next: {
          text: "Malakar bir teklif getirdi: \"Ejder Karrag beni de kandırdı. Kara Hisar'ımı bana bırak, ordumla yanında dağa çıkayım.\" Merek ona güvenmiyor. Karar senin.",
          options: [
            { label: "Teklifi kabul et", note: "Kuşatmayı atlarsın, son savaşta ölümsüzler yanında olur. Dostların bundan hoşlanmaz.", next: "goller", flag: "pact" },
            { label: "Reddet, Kara Hisar'ı kuşat", note: "Zor bir kuşatma. Ama ödülü büyük: hisarın hazinesi.", next: "karahisar", flag: "honor", gold: 60 },
          ],
        },
      },
      karahisar: {
        title: "Kara Hisar", image: "necromancer", map: { id: "karahisar", name: "Kara Hisar", theme: "kis", w: 37, h: 25, seed: 219, forest: 0.34, rock: 0.3, keep: [0.1, 0.5], outposts: [[0.42, 0.24]], design: [
          ["dag", 2.4, [[0.2, 0.14], [0.2, 0.32]]], ["dag", 2.4, [[0.2, 0.7], [0.2, 0.86]]], ["orman", 2.4, [[0.34, 0.66], [0.4, 0.74]]], ["gol", 2.0, [[0.5, 0.5]], { deep: 0.5 }], ["tepe", 1.8, [[0.34, 0.4]]],
          ["yol", 0, ["kale", [0.3, 0.5], [0.42, 0.34], [0.58, 0.34], [0.7, 0.48], "rakip"]], ["yol", 0, [[0.3, 0.5], [0.4, 0.86], [0.6, 0.84]]]] }, firstTurn: 1, gold: [170, 130],
        enemy: { faction: "undead", leaderName: "Malakar", garrison: ["revenant", "boneshooter", "skeleton", "skelarcher"] }, goal: { type: "siege" }, goalText: "Düşmanın iç kalesine birim sok ya da Malakar'ı yok et",
        gifts: ["heavy", "mage"], giftsIf: { elf: ["elfranger"], desert: ["bladedancer"] },
        note: "Surlar yüksek, geceler uzun. İç kaleye giren kazanır.",
        intro: [
          malakar("Dostluğumu geri çevirdin. O zaman düşmanlığımla ısın."),
          aldric("Surun arkasında güçlüler. Ağır piyade öne, büyücüler hemen arkasına. İç kaleye bir asker sokmamız yeter!"),
        ],
        events: { 4: [bram("Gece çöküyor! Surun dibinde kalırsak eziliriz. Geri çekilip sabahı mı beklesek?")], 7: [merek("Gün ışığı! Şimdi yüklenin!")] },
        outro: [malakar("Taşlarımı aldın… ama taş soğuktur teğmen… Karrag'ın ateşi değil…"), aldric("Hazineyi askerlere dağıtın. Yol göllerden geçiyor.")],
        next: "goller",
      },
      goller: {
        title: "Göller Geçidi", image: "crab", map: { id: "goller" }, firstTurn: 2, gold: [140, 95],
        enemy: { faction: "naga", leaderName: "Morwyss" }, goal: { type: "leader" }, goalText: "Morwyss'i öldür",
        gifts: ["merman", "merman"], giftsIf: { elf: ["elfscout"], desert: ["camelrider"], pact: ["skeleton", "ghost"] },
        note: "Dağın eteği su altında ve suyun sahipleri var.",
        intro: [
          say("merman", 0, "Kael", "Kara insanı! Nagalar bizim de düşmanımız. Suda senin için yüzeriz, karada bizim için yürü."),
          aldric("Anlaştık. Köprüleri tutacağız, suyu size bırakıyorum."),
          say("nagaqueen", 1, "Morwyss", "Dağdaki ateş bize gölleri vaat etti. Siz ne vaat ediyorsunuz? Tuz mu?"),
        ],
        events: {},
        outro: [say("merman", 0, "Kael", "Su yine bizim. Dağa kadar gelemem, ama yağmur yağarsa beni hatırla."), thrain("İşte orada. Ateşkanat Zirvesi. Evim, o kertenkele gelmeden önce.")],
        next: "zirve",
      },
      zirve: {
        title: "Ateşkanat Zirvesi", image: "drakeflare", map: { id: "buzgecidi" }, firstTurn: 1, gold: [130, 210],
        enemy: { faction: "drake", leaderName: "Karrag" }, goal: { type: "leader" }, goalText: "Karrag'ı öldür",
        gifts: ["thunderer", "guardsman", "dwarffighter"], giftsIf: { elf: ["elfmarksman", "elfdruid"], desert: ["bladedancer", "firedancer"], pact: ["revenant", "darksorcerer"], honor: ["whitemage"] },
        note: "Kışın ortasında, ejderlerin yuvasında.",
        intro: [
          say("drakeflare", 1, "Karrag", "Krallar ölür, ormanlar yanar, dağ kalır. Dağ BENİM, küçük sıcak et parçası."),
          thrain("Ejder uçar ama saklanamaz. Mızrak, ok ve soğuk… Üçü de canını yakar. Vuralım!"),
        ],
        events: { 5: [say("guardsman", 0, "Orsik", "Rüzgâr dönüyor. Tipi bastırırsa okçuların gözü görmez, göğüs göğüse girin!")] },
        outro: [
          say("drakeflare", 1, "Karrag", "Aptallar… Ben yalnız… bekçiydim… O… uyanıyor…"),
          say("elderdragon", 1, "Vurhalax", "KİM BENİM ZİRVEMDE KAN DÖKTÜ?"),
          aldric("Tanrılar aşkına. Bütün bunlar… bunun için miymiş. Herkes yerine! Kaçmak yok!"),
        ],
        next: "kadim",
      },
      kadim: {
        title: "Kadim Ejderha", image: "elderdragon", map: { id: "dunyanincatisi", name: "Dünyanın Çatısı", theme: "lav", w: 37, h: 27, seed: 301, forest: 0.12, rock: 0.3, keep: [0.14, 0.5], outposts: [[0.36, 0.2], [0.36, 0.8]], design: [
          ["nehir", 1.0, [[0.36, -0.05], [0.3, 0.24], [0.34, 0.44]]], ["dag", 2.4, [[0.02, 0.06], [0.16, 0.12]]], ["dag", 2.0, [[0.1, 0.92], [0.24, 0.96]]], ["tepe", 3.0, [[0.44, 0.5], [0.5, 0.5]]], ["gol", 1.6, [[0.5, 0.14]]], ["orman", 1.6, [[0.22, 0.72]]],
          ["yol", 0, ["kale", [0.3, 0.52], "orta"]], ["yol", 0, ["kale", [0.36, 0.2], [0.5, 0.26], [0.66, 0.24], "rakip"]]] }, firstTurn: 1, gold: [220, 0],
        enemy: { faction: "drake", leader: "elderdragon", leaderName: "Vurhalax", rampage: true, garrison: ["drakewarrior", "firedrake", "drakethrasher", "drakeblade", "skydrake", "drakeenforcer"] }, goal: { type: "leader" }, goalText: "Vurhalax'ı öldür",
        gifts: ["steelclad", "thunderguard"], giftsIf: { elf: ["elfmarksman", "elderwose"], desert: ["sunguard", "hawkeye"], pact: ["draug", "ghost"], honor: ["whitemage", "shocktrooper"] },
        note: "Son savaş. Dağ kadar eski, dağ kadar büyük.",
        intro: [
          say("elderdragon", 1, "Vurhalax", "BİN YIL UYUDUM. BİR KRAL ÖLDÜ DİYE UYANDIRILDIM. SİZİ UNUTMAK BİR NEFES SÜRER."),
          aldric("Askerler! Bu köprüde başladı. Bram, sancak sende mi?"),
          bram("Hiç bırakmadım Teğmenim."),
          aldric("Yaralanan geri çekilsin, sağlam olan yerini alsın. Yarası çabuk kapanıyor, hepiniz birden vurun!"),
        ],
        events: { 4: [merek("Soğuk ve gizemli büyü pullarının altına işliyor. Durmayın!")] },
        outro: [say("elderdragon", 1, "Vurhalax", "…GÜZEL… BİR… RÜYAYDI…"), aldric("Bram. Sancağı zirveye dik.")],
        endings: {
          elf: [elf("İnsan, elf ve cüce sancağı aynı rüzgârda. Bunu görmek için dört yüz yıl bekledim.")],
          desert: [tarhan("Kum, taş ve demir. Üçü bir arada ev olur derdi babam. Haklıymış.")],
          pact: [malakar("Sözümü tuttum teğmen. Şimdi sen tut: Kara Hisar'ıma kimse dokunmayacak. Bir gün… yine konuşuruz.", 0)],
          honor: [merek("Karanlıkla pazarlık etmedin. Kral olsan, iyi bir kral olurdun."), aldric("Kral değilim Merek. Köprü bekçisiyim. Ve köprü sağlam.")],
        },
      },
    },
  };

  const blackCrown = {
    id: "tac", name: "Kara Taç", faction: "undead", image: "necromancer", start: "mezar",
    note: "Öteki taraf. Malakar kötü doğmadı, kötü gömüldü. Ölümsüzleri yönet.",
    scenarios: {
      mezar: {
        title: "İlk Mezar", image: "bowman", map: { id: "sariorman" }, firstTurn: 4, gold: [110, 90],
        enemy: { faction: "human", leaderName: "Yargıç Osric" }, goal: { type: "leader" }, goalText: "Yargıç Osric'i öldür",
        gifts: ["skeleton", "corpse", "corpse"],
        note: "Seni diri diri gömdüler. Şimdi kürek sende.",
        intro: [
          malakar("Köyü vebadan kurtardım. Ölülerini konuşturup hastalığın kuyuda olduğunu öğrendim. Teşekkür olarak beni gömdüler.", 0),
          say("lieutenant", 1, "Yargıç Osric", "Ölüyle konuşan, ölüyle yatar! Mezarına dön büyücü!"),
          malakar("Döndüm yargıç. Yanımda komşularımı da getirdim.", 0),
        ],
        events: { 7: [say("skeleton", 0, "Mortis", "Gün… yakıyor… Efendim… gölge…")] },
        outro: [malakar("Adaletin sesi bu kadar kısıkmış. Kalk Osric. Artık benim için hüküm vereceksin.", 0)],
        next: "agit",
      },
      agit: {
        title: "Elf Ağıtı", image: "elfcaptain", map: { id: "agitkorusu", name: "Ağıt Korusu", theme: "yaz", w: 37, h: 25, seed: 377, forest: 0.6, rock: 0.22, keep: [0.12, 0.44], outposts: [[0.44, 0.78]], design: [
          ["orman", 3.4, [[0.3, 0.24], [0.36, 0.56]], { wobble: 3 }], ["gol", 2.2, [[0.5, 0.36]], { deep: 0.5 }], ["ova", 2.2, [[0.24, 0.46]]], ["ova", 2.0, [[0.5, 0.5]]], ["nehir", 0.9, [[0.5, 0.36], [0.38, 0.4], [0.3, 0.7], [0.32, 1.05]], { deep: 0 }], ["tepe", 1.8, [[0.16, 0.8]]],
          ["yol", 0, ["kale", [0.28, 0.46], "orta"]], ["yol", 0, ["kale", [0.2, 0.7], [0.44, 0.78], [0.6, 0.72]]]] }, firstTurn: 4, gold: [120, 120],
        enemy: { faction: "elf", leaderName: "Ilyandir" }, goal: { type: "survive", turns: 10 }, goalText: "10 tur dayan ya da Ilyandir'i öldür",
        gifts: ["ghoul", "bat"],
        note: "Taç, elf krallarının mezarında. Kazı bitene kadar dayan.",
        intro: [
          malakar("Üç gece kazacağız. Taç bu köklerin altında.", 0),
          say("elfcaptain", 1, "Ilyandir", "Dört yüz yıldır uyuyanları uyandıramazsın. Buna izin vermem."),
          malakar("İzin istemedim. Yalnız kürek istedim.", 0),
        ],
        events: { 9: [say("ghoul", 0, "Drat", "Taş… kapı… bulduk! Az kaldı!")] },
        outro: [malakar("Kara Taç. Soğukmuş. Ve… bir ses var içinde. Dağdan gelen bir ses.", 0)],
        next: {
          text: "Tacın içindeki ses, ejder Karrag'a ait. İki müttefik öneriyor: köprüyü zorlayan orklar ya da dağın altındaki troller. İkisi de seni kullanmak istiyor.",
          options: [
            { label: "Orklarla anlaş", note: "Taşköprü'ye insanların üstüne yürürsün. Orklar yanında.", next: "gece", flag: "orc" },
            { label: "Kimseye güvenme", note: "Orkların hisarını alır, gücüne güç katarsın.", next: "ihanet", flag: "alone", gold: 50 },
          ],
        },
      },
      gece: {
        title: "Köprüde Gece", image: "lieutenant", map: { id: "taskopru" }, firstTurn: 4, gold: [180, 70],
        enemy: { faction: "human", leaderName: "Aldric", garrison: ["spearman", "bowman"] }, goal: { type: "siege" }, goalText: "Aldric'in iç kalesine gir ya da onu öldür",
        gifts: ["grunt", "troll"],
        note: "Bir teğmen, bir köprü. Bu sefer karşı kıyıdasın.",
        intro: [
          say("lieutenant", 1, "Aldric", "Sen Gorzhak'ın büyücüsü olmalısın. Köprüden geçiş ücretli: canın."),
          malakar("Onu zaten bir kez ödedim teğmen.", 0),
        ],
        events: {},
        outro: [malakar("Köprü geçildi teğmen. Asıl merak ettiğim, ejderhanın bizi neden birbirimize düşürdüğü.", 0)],
        next: "ejder",
      },
      ihanet: {
        title: "Kızıl Pala Hisarı", image: "ruler", map: { id: "palahisari", name: "Kızıl Pala Hisarı", theme: "col", w: 39, h: 25, seed: 133, forest: 0.14, rock: 0.24, keep: [0.1, 0.4], outposts: [[0.38, 0.78]], design: [
          ["dag", 2.2, [[0.22, 0.1], [0.24, 0.26]]], ["dag", 2.2, [[0.24, 0.58], [0.26, 0.74]]], ["dag", 2.0, [[0.44, 0.3], [0.5, 0.36]]], ["kum", 3.0, [[0.34, 0.46], [0.42, 0.52]]], ["gol", 1.6, [[0.34, 0.9]]], ["orman", 1.4, [[0.3, 0.94]]],
          ["yol", 0, ["kale", [0.3, 0.42], "orta"]], ["yol", 0, ["kale", [0.14, 0.7], [0.38, 0.78], [0.56, 0.82], [0.76, 0.66]]]] }, firstTurn: 4, gold: [150, 105],
        enemy: { faction: "orc", leaderName: "Gorzhak", garrison: ["grunt", "orcarcher"] }, goal: { type: "siege" }, goalText: "Gorzhak'ın iç kalesine gir ya da onu öldür",
        gifts: ["ghost", "adept"],
        note: "Orklar geceyi sever. Sen gecenin ta kendisisin.",
        intro: [say("ruler", 1, "Gorzhak", "Kemik torbası! Ejder bize 'müttefik' dedi!"), malakar("Ejder bana da öyle dedi. İkimize de yalan söylemiş demek ki.", 0)],
        events: {},
        outro: [malakar("Üç yüz ork, üç yüz iskelet. Hesap basit. Şimdi dağa.", 0)],
        next: "ejder",
      },
      ejder: {
        title: "Tacın Sahibi", image: "elderdragon", map: { id: "korocagi" }, firstTurn: 1, gold: [230, 0],
        enemy: { faction: "drake", leader: "elderdragon", leaderName: "Vurhalax", rampage: true, garrison: ["drakewarrior", "firedrake"] }, goal: { type: "leader" }, goalText: "Vurhalax'ı öldür",
        gifts: ["revenant", "darksorcerer", "wraith"], giftsIf: { orc: ["warrior", "bigtroll"], alone: ["draug", "banebow"] },
        note: "Tacı fısıldatan, krallardan eski.",
        intro: [
          say("elderdragon", 1, "Vurhalax", "TACIMI GETİRDİN KÜÇÜK ÖLÜ. ŞİMDİ DİZ ÇÖK."),
          malakar("Bir kez gömüldüm, bir kez dirildim. Diz çökmeyi ikisinde de öğretmediler.", 0),
        ],
        events: { 4: [malakar("Kemiklerini bana bırak ejderha. Onlara iyi bakarım.", 0)] },
        outro: [malakar("Sessizlik. Sonunda kafamın içinde yalnız ben varım.", 0)],
        endings: {
          orc: [malakar("Orklar batıya döndü, köprüde bir teğmen hâlâ nöbette. Dünya dengede. Ben de… kuyuyu temizlemeye gideyim.", 0)],
          alone: [malakar("Hisarım, ordum ve bir ejderha iskeletim var. Belki şimdi beni dinlerler. Dinlemezlerse, vaktim çok.", 0)],
        },
      },
    },
  };

  window.Campaigns = [threeBanners, blackCrown];
})();
