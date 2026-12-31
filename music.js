// Müzik: duruma göre parça seçer, parçaları yumuşakça geçirir. Besteler kaynak/muzik.py ile üretilir.
(function () {
  "use strict";

  const TRACKS = {
    menu: "muzik/uc-sancak.mp3", gunduz: "muzik/yol-turkusu.mp3", gece: "muzik/ay-nobeti.mp3", savas: "muzik/demir-saat.mp3",
    zafer: "muzik/zafer.mp3", yenilgi: "muzik/yenilgi.mp3",
  };
  const STINGS = ["zafer", "yenilgi"];
  const FADE = 2200;
  /** Saat ve savaş durumu sık değişir; parça en az bu kadar çalmadan başkasına geçilmez. */
  const HOLD = 25000;
  const REST = 3500;

  const players = {};
  let volume = 0.6;
  let muted = false;
  let wanted = null;
  let current = null;
  let since = 0;
  let resting = 0;
  let blocked = false;

  function player(name) {
    if (!players[name]) {
      const audio = new Audio(TRACKS[name]);
      audio.preload = "auto";
      audio.addEventListener("ended", () => ended(name));
      players[name] = { audio, level: 0 };
    }
    return players[name];
  }

  function begin(name) {
    clearTimeout(resting);
    resting = 0;
    current = name;
    since = performance.now();
    const { audio } = player(name);
    // Yarım kalan parça baştan değil, kaldığı yerden sürer.
    if (audio.ended || STINGS.includes(name)) audio.currentTime = 0;
    if (STINGS.includes(name)) players[name].level = 1;
    start();
  }

  function start() {
    if (!current || muted || document.hidden) return;
    player(current).audio.play().then(() => { blocked = false; }, (error) => {
      // Tarayıcı ilk tıklamaya kadar sese izin vermez; ilk dokunuşta yeniden denenir.
      if (error.name === "NotAllowedError") blocked = true;
    });
  }

  function ended(name) {
    if (name !== current) return;
    if (STINGS.includes(name)) {
      current = null;
      resting = setTimeout(() => {
        resting = 0;
        if (!current && wanted) begin(wanted);
      }, 1500);
      return;
    }
    resting = setTimeout(() => begin(wanted || name), REST);
  }

  function step() {
    const now = performance.now();
    if (wanted && current !== wanted && !STINGS.includes(current) && current && (now - since > HOLD || wanted === "menu" || current === "menu")) begin(wanted);
    for (const [name, entry] of Object.entries(players)) {
      const target = name === current && !muted ? 1 : 0;
      const move = 50 / FADE;
      entry.level = target > entry.level ? Math.min(1, entry.level + move) : Math.max(0, entry.level - move);
      entry.audio.volume = Math.min(1, volume * entry.level);
      if (entry.level === 0 && target === 0 && !entry.audio.paused) entry.audio.pause();
    }
  }
  setInterval(step, 50);

  for (const kind of ["pointerdown", "keydown"]) window.addEventListener(kind, () => { if (blocked) start(); }, true);
  document.addEventListener("visibilitychange", () => {
    if (!current) return;
    if (document.hidden) player(current).audio.pause();
    else if (!player(current).audio.ended) start();
  });

  window.Music = {
    TRACKS,
    /** İstenen hava: menu, gunduz, gece, savas. Hemen değil, uygun anda geçer. */
    mood(name) {
      wanted = name;
      if (!current && !resting) begin(name);
    },
    /** Zafer ya da yenilgi parçası; bitince istenen havaya dönülür. */
    sting(name) { begin(name); },
    get volume() { return volume; },
    set volume(value) { volume = Math.max(0, Math.min(1, value)); },
    get muted() { return muted; },
    set muted(value) {
      muted = value;
      if (!muted) start();
    },
    get playing() { return current && !player(current).audio.paused ? current : null; },
  };
})();
