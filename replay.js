// Savaş tekrarı: başlangıç durumu ile hamleleri saklar, baştan oynatır, kod olarak paylaşır.
// Bant = {id, title, start: durumun JSON yazısı, moves: [[hamle, o anki kura sayısı, seçilen gelişimler]]}
(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const LIST_KEY = "wesnoth2-tekrarlar";
  const NOW_KEY = "wesnoth2-bant";
  const KEEP = 10;
  const VERSION = 1;
  let tape = null;
  let last = null;

  const fresh = (state) => ({ v: VERSION, id: Math.random().toString(36).slice(2, 10), title: "", start: JSON.stringify(state), moves: [] });

  // ---------------------------------------------------------------- sıkıştırma ve paylaşım kodu

  async function squeeze(text) {
    const stream = new Blob([text]).stream().pipeThrough(new CompressionStream("gzip"));
    const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
    let binary = "";
    for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
    return btoa(binary);
  }
  async function expand(code) {
    const binary = atob(code);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip")).getReader();
    const parts = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      // Küçük bir kodun belleği dolduracak kadar açılmasına izin verilmez.
      if (size > 12e6) throw new Error("Kod çok büyük.");
      parts.push(value);
    }
    return new Blob(parts).text();
  }
  const encode = async (item) => `WES2T:${await squeeze(JSON.stringify(item))}`;
  async function decode(code) {
    const text = String(code).trim();
    if (!text.startsWith("WES2T:")) throw new Error("Bu bir savaş tekrarı kodu değil.");
    const item = JSON.parse(await expand(text.slice(6)));
    const start = window.Net.scrub(JSON.parse(item.start));
    if (!Array.isArray(item.moves) || !Array.isArray(start.units) || !Array.isArray(start.sides)) throw new Error("Tekrar kodu bozuk.");
    return { v: VERSION, id: Math.random().toString(36).slice(2, 10), title: window.Net.scrub(String(item.title || "Savaş")).slice(0, 60), line: window.Net.scrub(String(item.line || "")).slice(0, 80), start: JSON.stringify(start), moves: window.Net.scrub(item.moves) };
  }

  // ---------------------------------------------------------------- kayıt

  const Tape = {
    get length() { return tape ? tape.moves.length : 0; },
    get tape() { return tape; },
    /** Süren ya da az önce biten savaşın hamleleri. */
    moves: () => (tape ? tape.moves : []),
    start(state) {
      tape = fresh(state);
      state.tape = tape.id;
    },
    add(action, seed) {
      if (tape && !window.Game.replay) tape.moves.push([action, seed]);
    },
    choose(type) {
      if (!tape || window.Game.replay || !tape.moves.length) return;
      const move = tape.moves[tape.moves.length - 1];
      (move[2] = move[2] || []).push(type);
    },
    cut(length) {
      if (tape) tape.moves.length = Math.min(length, tape.moves.length);
    },
    /** Yarım kalan savaşın bandı da saklanır ki tekrar en baştan izlenebilsin. */
    save() {
      try {
        localStorage.setItem(NOW_KEY, JSON.stringify(tape));
      } catch {
        localStorage.removeItem(NOW_KEY);
      }
    },
    saved(state) {
      const kept = window.Game.read(NOW_KEY, null);
      return kept && kept.id === state.tape ? kept : null;
    },
    resume(kept) {
      tape = kept;
      window.Game.state.tape = kept.id;
    },
    /** Biten savaş listeye girer; en yeni on tanesi durur. */
    async keep(title, won) {
      if (!tape || !tape.moves.length || window.Game.replay) return;
      const { state } = window.Game;
      const mine = state.sides.findIndex((side) => side.controller === "human");
      tape.title = title;
      tape.line = `${state.sides.slice(0, 4).map((_, i) => window.Game.sideOf(i).people).join(" – ")} · ${window.Game.turnNumber()} tur${mine < 0 ? "" : won ? " · zafer" : " · yenilgi"}`;
      tape.when = new Date().toLocaleString("tr-TR");
      last = tape;
      localStorage.removeItem(NOW_KEY);
      const item = { title: tape.title, line: tape.line, when: tape.when, code: await encode(tape) };
      const list = [item, ...window.Game.read(LIST_KEY, [])].slice(0, KEEP);
      // Yer dolarsa en eski tekrarlar silinir.
      while (list.length) {
        try {
          window.Game.write(LIST_KEY, list);
          return;
        } catch {
          list.pop();
        }
      }
    },
    watchLast() {
      if (last) window.Game.watchReplay(last);
    },
    encode, decode, squeeze, expand,

    // ---------------------------------------------------------------- pencere

    window() {
      const G = window.Game;
      const list = G.read(LIST_KEY, []);
      G.openWindow(`<h2>Savaş Tekrarları</h2><p>Son ${KEEP} savaşın burada durur. İzle, istediğin ana atla ya da kodunu arkadaşına gönder.</p>
        ${list.map((item, i) => `<div class="kayit duz"><span><b>${item.title}</b>${item.line}<small>${item.when}</small></span><span class="secim"><button class="ana" data-izle="${i}">İzle</button><button data-kod="${i}">Kod</button><button data-sil="${i}">Sil</button></span></div>`).join("") || '<p class="bos">Henüz bitmiş bir savaş yok.</p>'}
        <div class="eylemler"><button id="r-al">Kod ile Aç</button><button class="ana" id="r-geri">Geri</button></div>`);
      G.on("[data-izle]", async (b) => {
        try {
          const item = await decode(list[Number(b.dataset.izle)].code);
          last = item;
          G.watchReplay(item);
        } catch (error) {
          G.note(error.message);
        }
      });
      G.on("[data-kod]", (b) => Tape.share("Tekrar kodu", "Bu metnin tamamını gönder. Arkadaşın \"Savaş Tekrarları\" penceresinde \"Kod ile Aç\" desin.", list[Number(b.dataset.kod)].code, Tape.window));
      G.on("[data-sil]", (b) => {
        list.splice(Number(b.dataset.sil), 1);
        G.write(LIST_KEY, list);
        Tape.window();
      });
      G.on("#r-al", () => Tape.ask("Tekrar kodunu yapıştır", "WES2T:…", async (code) => G.watchReplay(await decode(code)), Tape.window));
      G.on("#r-geri", G.closeWindow);
      G.setEscape(G.closeWindow);
    },
    /** Kopyalanacak uzun metin penceresi. */
    share(title, text, code, back) {
      const G = window.Game;
      G.openWindow(`<h2>${title}</h2><p>${text}</p><textarea id="r-metin" readonly rows="6"></textarea><div class="eylemler"><button id="r-kopya">Kopyala</button><button class="ana" id="r-kapat">Kapat</button></div>`);
      $("r-metin").value = code;
      G.on("#r-kopya", (b) => {
        $("r-metin").select();
        navigator.clipboard?.writeText(code).catch(() => {});
        document.execCommand("copy");
        b.textContent = "Kopyalandı";
      });
      G.on("#r-kapat", back);
      G.setEscape(back);
    },
    ask(title, hint, use, back) {
      const G = window.Game;
      G.openWindow(`<h2>${title}</h2><textarea id="r-metin" rows="6" placeholder="${hint}"></textarea><p id="r-hata" class="eksi"></p><div class="eylemler"><button id="r-kapat">Vazgeç</button><button class="ana" id="r-ac">Aç</button></div>`);
      G.on("#r-ac", async () => {
        try {
          await use($("r-metin").value);
        } catch (error) {
          if ($("r-hata")) $("r-hata").textContent = /[çğışöü]|kod/i.test(error.message) ? error.message : "Kod okunamadı.";
        }
      });
      G.on("#r-kapat", back);
      G.setEscape(back);
      $("r-metin").focus();
    },

    // ---------------------------------------------------------------- oynatıcı

    drawBar(replay) {
      const bar = $("tekrar");
      if (!replay) return;
      const { moves } = replay.tape;
      const done = replay.at >= moves.length;
      if (!bar.dataset.hazir) {
        bar.dataset.hazir = "1";
        bar.innerHTML = '<button data-t="bas">Başa Dön</button><button data-t="dur"></button><button data-t="tur">Sonraki Tur</button><input type="range" min="0" step="1"><span></span><button data-t="kod">Kod</button><button data-t="cik">Kapat</button>';
        const now = () => window.Game.replay;
        const jump = (at) => {
          const r = now();
          r.want = Math.max(0, Math.min(r.tape.moves.length, at));
        };
        bar.querySelector("input").addEventListener("change", (event) => jump(Number(event.target.value)));
        const work = {
          bas: () => jump(0),
          dur: () => {
            const r = now();
            if (r.at >= r.tape.moves.length) jump(0);
            r.paused = !r.paused;
          },
          tur: () => {
            const r = now();
            const next = r.tape.moves.findIndex((move, i) => i >= r.at && move[0].type === "end");
            jump(next < 0 ? r.tape.moves.length : next + 1);
          },
          kod: async () => Tape.share("Tekrar kodu", "Bu metnin tamamını gönder.", await encode(now().tape), window.Game.closeWindow),
          cik: () => {
            // Sırayla oynanan savaşta kapatmak, izlemeyi geçip kendi turuna başlamaktır.
            if (now().tape.letter) now().skip = true;
            else window.Game.leaveReplay();
          },
        };
        bar.querySelectorAll("[data-t]").forEach((b) => b.addEventListener("click", () => {
          window.Sound.play("click");
          work[b.dataset.t]();
          if (now()) Tape.drawBar(now());
        }));
      }
      bar.querySelector('[data-t="dur"]').textContent = done || replay.paused ? "Oynat" : "Durdur";
      const slider = bar.querySelector("input");
      slider.max = moves.length;
      slider.value = replay.want ?? replay.at;
      bar.querySelector("span").textContent = done ? "Tekrar bitti" : `${window.Game.turnNumber()}. tur · ${replay.at}/${moves.length}`;
    },
  };
  window.Tape = Tape;
})();
