# Wesnoth 2 — hayran yapımı

Tarayıcıda oynanan, sıra tabanlı 3D fantastik strateji oyunu. [Battle for Wesnoth](https://www.wesnoth.org)'tan esinlendi; onun ekibiyle bir bağı yoktur, kodu ve modelleri bu proje için sıfırdan yapılmıştır.

![Savaş](ekran/savas.png)

## Oynamak

Depoyu indir (**Code → Download ZIP**), klasörü çıkar ve `index.html` dosyasını Chrome, Edge ya da Firefox ile aç. Kurulum gerekmez.

### Arkadaşlarla

1. `Sunucuyu_Ac.bat` dosyasını aç (aynı ağdaki arkadaşlar için). Arkadaşların başka yerdeyse `Internete_Ac.bat` dosyasını aç.
2. **Birlikte Oyna → Oda Kur** de.
3. Odadaki davet bağlantısını yolla; açan doğrudan odaya girer.

![Oda](ekran/oda.png)

Oyuncular birbirine WebRTC ile bağlanır. Tanışma için PeerJS'in ücretsiz sunucusu, `Internete_Ac.bat` için localhost.run kullanılır.

## İçinde neler var

- 8 ordu, 140 birim, 12 yadigâr
- İki senaryo: 10 bölümlük "Üç Sancak" ve 5 bölümlük "Kara Taç", seçimlere göre değişen yollar
- Kale kuşatması, kervan koruma, kaçış ve dev canavar görevleri
- Kişi sayısına göre büyüyen haritalarla çok oyunculu oda: takımlar, sohbet, tur süresi, izleyici, kopunca geri dönme
- Harita editörü ve paylaşım kodu
- Gece-gündüz, hava, yanan köyler, ayak izleri, yakın plan vuruş kamerası

![Yakın plan](ekran/yakin_plan.png)

## Klasörler

| Yer | İçerik |
| --- | --- |
| `engine.js`, `data.js` | Kurallar, yapay zekâ, birim ve harita verileri |
| `view.js`, `figures.js`, `vfx.js` | 3D çizim, karakterler, efektler |
| `ui.js`, `menu.js`, `campaign.js`, `tutorial.js`, `editor.js` | Arayüz, senaryolar, eğitim, harita editörü |
| `net.js`, `room.js` | Bağlantı ve oda |
| `models-*.js` | Oyunun okuduğu paketlenmiş modeller |
| `karakterler.blend` | Karakterlerin kemikli Blender dosyası |
| `kaynak/` | Modelleri üreten Python betikleri |
| `sunucu/` | Kurulum istemeyen küçük Windows web sunucusu |

## Kullanılan kitaplıklar

[three.js](https://threejs.org) ve [PeerJS](https://peerjs.com), ikisi de MIT lisanslı. Lisans metinleri `lib/` klasöründedir.
