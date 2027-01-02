# Wesnoth 2 — hayran yapımı

Windows uygulaması olarak ve tarayıcıda oynanan, sıra tabanlı 3D fantastik strateji oyunu. [Battle for Wesnoth](https://www.wesnoth.org)'tan esinlendi; onun ekibiyle bir bağı yoktur, kodu ve modelleri bu proje için sıfırdan yapılmıştır.

![Savaş](ekran/savas.png)

| Kanlı Ay | Yıldız Yağmuru |
| --- | --- |
| ![Kanlı Ay](ekran/kanli_ay.png) | ![Yıldız Yağmuru](ekran/yildiz.png) |

## Oynamak

**PC uygulaması (Windows):** [Son sürüm](https://github.com/Venarus/wesnoth-2/releases/latest) sayfasından indir. `Wesnoth2-Kurulum-….exe` kurar ve kendisini günceller, `Wesnoth2-Tasinabilir-….exe` kurmadan açar. <kbd>F11</kbd> tam ekran yapar. Uygulamadaki ve tarayıcıdaki oyuncular aynı odada oynayabilir; kayıtları ise ayrıdır.

**Tarayıcıda:** Depoyu indir (**Code → Download ZIP**), klasörü çıkar ve `index.html` dosyasını Chrome, Edge ya da Firefox ile aç. Kurulum gerekmez.

### Arkadaşlarla

1. İkinizde de **aynı sürüm** olsun. Kurulan oyun yeni sürüm çıkınca ana menüde haber verir ve kendisi günceller.
2. **Birlikte Oyna → Oda Kur** de, çıkan 5 harfli kodu arkadaşına söyle.
3. Arkadaşın **Birlikte Oyna** penceresinde kodu yazıp **Katıl** desin. Başka şehirde olması fark etmez.

İki internet hattı birbirine doğrudan ulaşamazsa oyun birkaç saniye içinde aktarmaya geçer: mesajlar uçtan uca şifreli olarak bir aracı sunucudan geçer. Ayar gerekmez. Sorun olursa ikiniz de **Birlikte Oyna → Bağlantı Testi**'ni çalıştırın.

Bağlantı koparsa oyun kendiliğinden geri bağlanır. Uygulaması kapanan oyuncu aynı kodla ve aynı adla girince ordusunu geri alır; oda sahibi de **Yarım kalan odanı aç** düğmesiyle savaşı kaldığı yerden sürdürür.

Aynı anda çevrimiçi olamıyorsanız **Sırayla Oyna (Kodla)**: turunu bitirince çıkan kodu yollarsın, arkadaşın yapıştırıp kendi turunu oynar.

Tarayıcıdan oynatmak istersen: aynı ağ için `Sunucuyu_Ac.bat`, başka yerdekiler için `Internete_Ac.bat` dosyasını aç ve odadaki davet bağlantısını yolla. Kalıcı bir adres için aşağıdaki Docker kurulumunu kullan.

![Oda](ekran/oda.png)

Oyuncular birbirine WebRTC ile bağlanır. Tanışma için PeerJS'in, aktarma için HiveMQ ile EMQX'in ücretsiz genel sunucuları kullanılır; garantileri yoktur. Odayı "Herkese açık" yaparsan **Birlikte Oyna** penceresindeki listede görünür.

## Kendi sunucunda (Docker)

Hazır imaj: `ghcr.io/venarus/wesnoth-2` (Intel/AMD ve ARM). VPS'te yalnız [`docker-compose.yml`](docker-compose.yml) gerekir; oyunun web sürümünü ve kendi aktarma sunucunu birlikte açar, HTTPS sertifikasını kendisi alır.

```
mkdir wesnoth2 && cd wesnoth2
curl -O https://raw.githubusercontent.com/Venarus/wesnoth-2/main/docker-compose.yml
echo "DOMAIN=oyun.alanadin.com" > .env
docker compose up -d
```

- `DOMAIN`, sunucunun IP adresine yönlenmiş bir alan adı olmalı. Alan adın yoksa `203.0.113.7` adresi için `203-0-113-7.sslip.io` yazabilirsin.
- Güvenlik duvarında **80** ve **443** açık olmalı. HTTPS şarttır; tarayıcılar odaların şifrelemesine yalnız https sayfalarında izin verir.
- Güncelleme: `docker compose pull && docker compose up -d`. Belirli bir sürüm için `.env` dosyasına `SURUM=5.0.0` ekle.
- Oyun `https://alanadın` adresinde açılır; odadaki davet bağlantısını açan arkadaşın kurulum yapmadan girer. PC uygulamasında **Ayarlar → Kendi oda sunucun** kutusuna aynı adı yazarsan uygulama da bu sunucuyu kullanır.
- Sunucunu dışarıdan sınamak için depoda: `node testler/sunucu_dene.js oyun.alanadin.com`

## İçinde neler var

- 10 ordu, 238 birim (hepsinin kendi modeli, yüzü, duruşu, silah izi ve bitirici vuruşu), dallanan gelişim yolları, 12 yadigâr. İnsanlar, orklar, elfler, ölümsüzler, cüceler, ejderler, nagalar, Çöl Halkı, Buz Halkı ve Japonlar
- Dört senaryo, 30 bölüm: "Üç Sancak", "Kara Taç", orkların gözünden "Külün Sürüsü", cücelerin gözünden "Dağın Altı"
- **Fetih:** 30 bölgeli diyar; binalar, elçiler, barış ve ittifak, mevsimler, olaylar, denizden çıkarma. Tek başına ya da arkadaşınla aynı diyarda
- **Gök olayları:** Kanlı Ay, Yıldız Yağmuru, Güneş Tutulması, Altın Şafak, Hasat Günü. Gelecekleri saat gün çizelgesinde önceden görünür, ışığı ve kuralları değiştirir
- **Yiğitlik nişanı:** düşman deviren asker nişan ve unvan kazanır, savaştan savaşa taşır
- **Köy yapıları** (değirmen, okçu kulesi, şifahane) ve **savunma duruşu**
- **Zindan Seferi:** kahramanın ve beş askerinle sekiz kat; savaş, tuzak, bilmece, tüccar ve en dipte bir dev
- **Hızlı Savaş** (tepeyi tut, bayrak kapmaca, son kalan) ve beş devli **Canavar Avı**
- **Kendi Ordun:** birimlerini, önderini, rengini ve armasını seçtiğin ordu; odada da oynanır
- **Kahraman:** üç yollu yetenek ağacı, kuşanılan 21 eşya, dokuz büyülük kitap
- Yıkılan kapı, sur ve köprüler; mancınık, gemiler, yayılan yangın, donan sular
- 15 kurgulu geniş harita, 51×33'e kadar rastgele harita, araziye göre kurulan köprüler
- **Günün Savaşı:** her gün herkese aynı savaş; puanlar tekrar bandı oynatılarak doğrulanır
- Ordusuna göre farklı düşünen, birlikte saldıran, hat tutan, saate ve göreve göre davranan bilgisayar
- Silaha göre vuruşlar, ölüm sahneleri ve zafer duruşları; gerçek silah, yaratık ve çevre kayıtları
- Tek Savaş'ta 2–8 ordu ve takımlar; odada takımlar, ortak senaryo, sohbet, tur süresi, izleyici, kopunca geri dönme
- Savaş sisi, kara örtü, gece-gündüz, hava, önder güçleri, taşa çevirme, ışınlanma, pusu ve daha fazlası
- Sağ tık menüsü, planlama modu, birkaç turluk hedef verme, savaş tekrarı (kodla paylaşılır), istatistikler, 37 başarım, değiştirilebilir kısayollar
- Harita ve senaryo editörü, topluluk içeriği
- Düşük, orta, yüksek ve otomatik grafik ayarı
- Oyunun kendi bestesi 4 uzun parça, zafer ve yenilgi ezgileri
- Türkçe ve İngilizce

![Yakın plan](ekran/yakin_plan.png)

![Ejderha](ekran/ejderha.png)

## Klasörler

| Yer | İçerik |
| --- | --- |
| `engine.js`, `data.js` | Kurallar, birim ve harita verileri |
| `ai.js` | Bilgisayarın aklı |
| `saha.js`, `nizam.js` | Büyüler, kuşatma, gemiler, yangın, dev canavarlar; gök olayları, nişanlar, köy yapıları, savunma |
| `motion.js`, `ruh.js` | Vuruş, ölüm ve zafer hareketleri; her birimin kendi duruşu, izi ve bitirici vuruşu |
| `kahraman.js`, `fetih.js`, `zindan.js`, `oyunlar.js`, `ordum.js`, `gunluk.js`, `isci.js` | Yetenek ağacı ve eşyalar, Fetih, Zindan Seferi, hızlı savaş ve av, kendi ordun, günün savaşı ve arka plan hesabı |
| `ikon.js` | Simgeler ve ordu armaları |
| `world.js`, `kopru.js`, `izler.js`, `textures.js` | Arazi: zemin, su, bitki örtüsü, yapılar, köprüler, yıkıntılar; Blender'da çizilen dokular |
| `view.js`, `figures.js`, `vfx.js`, `mercek.js`, `gok.js` | Birimler, canlandırma, efektler, görüntü işleme (HDR, parlama, temas gölgesi), gök olaylarının ışığı |
| `ui.js`, `menu.js`, `sagtik.js`, `tutorial.js`, `stats.js`, `awards.js`, `replay.js` | Arayüz, eğitim, istatistik, başarım, tekrar |
| `campaign.js`, `campaign2.js` | Senaryolar |
| `editor.js`, `community.js`, `topluluk/` | Editör ve topluluk içeriği |
| `net.js`, `aktarma.js`, `room.js`, `lobby.js`, `sirali.js` | Bağlantı, şifreli aktarma, oda, açık oda listesi, kodla sırayla oynama |
| `dil.js`, `dil/` | Çeviri; yeni dil için `dil/en.js` örnek alınır |
| `sound.js`, `ses/`, `music.js`, `muzik/` | Efektler ve kayıtları (CC0, kaynakları `ses/LICENSE.txt`), müzik çalar ve parçalar |
| `uygulama/`, `guncelle.js`, `package.json` | PC uygulaması (Electron) ve güncelleme |
| `Dockerfile`, `docker-compose.yml`, `sunucu/docker/` | Web sunucusu |
| `testler/` | Kural ve bağlantı testleri |
| `models-*.js` | Oyunun okuduğu paketlenmiş modeller |
| `karakterler.blend` | Modeller Blender'da: iskeletli ve savaş duruşunda 238 karakter, doğa ve yapılar, pişirme atölyesi, doku sahnesi |
| `kaynak/` | Modelleri, dokuları ve müziği üreten Python betikleri |
| `sunucu/sunucu.ps1` | Kurulum istemeyen küçük Windows web sunucusu |

`karakterler.blend`, `kaynak/` ve `testler/` ZIP'e girmez; onlar için depoyu `git clone` ile al.

### Topluluk içeriği eklemek

Editörde "Paylaşım Kodu" al, `topluluk/liste.json` dosyasına `{"kind": "harita" ya da "senaryo", "name", "author", "note", "code"}` biçiminde bir satır ekle ve gönder. Oyun bu listeyi GitHub'dan okur.

## Geliştirmek

[Node.js](https://nodejs.org) gerekir.

```
npm install          bir kez
npm test             kural ve bağlantı testleri
npm start            PC uygulamasını dener
npm run paket        kurulum ve taşınabilir .exe üretir (dagitim/)
```

Modelleri değiştirmek için `kaynak/` içindeki betikleri düzenle (numpy ve scipy gerekir), sonra:

```
python kaynak/uret.py modeller spearman knight oak1      istediğin modelleri üretir
python kaynak/paketle.py kaynak modeller models.js       klasördeki bütün modelleri paketler
```

Paketlemeden önce modeller Blender'da gök ışığıyla pişirilir (kıvrımlar koyulaşır, tepeler aydınlanır). `karakterler.blend` içinde Python konsoluna:

```
exec(open("kaynak/atolye.py", encoding="utf-8").read())
hazirla()
isle(["spearman", "knight"], "modeller")
```

Zemin dokuları `kaynak/dokular.py` ile Blender'da çizilir. Müzik için `kaynak/muzik.py` içindeki notaları düzenle, sonra:

```
python kaynak/muzik.py wav        numpy ve scipy gerekir
npm run mp3 -- wav
```

Ses kayıtlarının hangi dosyadan kesildiği `kaynak/sesler.json` içindedir; `kaynak/ses_hazirla.js` onları `ses/` klasörüne hazırlar.

**Yayınlamak:** `package.json` sürümünü yükselt, `npm run paket` ile çıkan iki exe'yi, `latest.yml`'i ve `.blockmap` dosyasını `v…` etiketli bir GitHub sürümüne koy. Etiket itilince Docker imajı kendiliğinden kurulur, sınanır ve yayınlanır.

## Kullanılan kitaplıklar

[three.js](https://threejs.org) ve [PeerJS](https://peerjs.com), ikisi de MIT lisanslı. Lisans metinleri `lib/` klasöründedir. PC uygulaması [Electron](https://www.electronjs.org) (MIT) ile paketlenir.
Yazı tipleri [Grenze](https://github.com/Omnibus-Type/Grenze) ve [Source Sans 3](https://github.com/adobe-fonts/source-sans) (SIL Open Font License). Ses kayıtları OpenGameArt'tan, hepsi CC0. Docker imajında [Caddy](https://caddyserver.com) (Apache 2.0), yanında [Mosquitto](https://mosquitto.org) (EPL 2.0) çalışır.
