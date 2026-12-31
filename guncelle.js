// Ana menüde yeni sürüm haberi. Yalnız PC uygulamasında çalışır; web sürümü zaten her açılışta yenidir.
(function () {
  "use strict";
  const box = document.getElementById("guncelleme");
  const app = window.Masaustu?.update;
  let found = null;

  function draw(text, button) {
    box.hidden = false;
    box.innerHTML = `<span></span>${button ? `<button class="ana">${button}</button>` : ""}`;
    box.querySelector("span").textContent = text;
    box.querySelector("button")?.addEventListener("click", take);
  }
  function take() {
    window.Sound?.play("click");
    app.take();
    if (!found.portable) draw(`Sürüm ${found.version} iniyor…`);
  }
  async function look() {
    if (!app || !box) return;
    found = await app.look();
    if (!found) return;
    draw(`Yeni sürüm hazır: ${found.version}. Odada oynamak için ikiniz de aynı sürümde olmalısınız.`, found.portable ? "İndirme Sayfasını Aç" : "Güncelle");
    app.watch(({ step, percent }) => {
      if (step === "iniyor") draw(`Sürüm ${found.version} iniyor… %${percent}`);
      else if (step === "hazir") draw(`Sürüm ${found.version} indi.`, "Kur ve Yeniden Başlat");
      else if (step === "hata") draw("Güncelleme indirilemedi. İnternetini denetleyip yeniden dene.", "Yeniden Dene");
    });
  }
  // Açılışı geciktirmesin: menü geldikten biraz sonra bakılır.
  setTimeout(look, 3500);
  window.Updates = { look };
})();
