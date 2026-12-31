// Herkese açık odaların listesi. Ortak bir konu vardır: listeyi isteyen sorar, açık odası olanlar yanıtlar.
(function () {
  "use strict";

  const Net = window.Net;
  const Relay = window.Relay;
  const BOARD = `wesnoth2/ilan/${Net.VERSION}`;
  let mine = null;
  let stop = null;

  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  /** İlanın alanları tek tek süzülür; dışarıdan gelen hiçbir şeye güvenilmez. */
  function tidy(info) {
    if (!info || !/^[A-Z0-9]{5}$/.test(info.code || "")) return null;
    const words = (value, length) => Net.scrub(String(value ?? "")).slice(0, length);
    const number = (value) => Math.max(0, Math.min(99, Math.round(Number(value) || 0)));
    return { code: info.code, host: words(info.host, 18), map: words(info.map, 40), players: number(info.players), armies: number(info.armies), started: Boolean(info.started) };
  }

  window.Lobby = {
    /** Odayı ilan eder ya da (null ile) ilandan kaldırır. */
    announce(info) {
      mine = info ? tidy(info) : null;
      if (mine && !stop) {
        stop = Relay.listen(BOARD, ({ ask }) => {
          if (mine && typeof ask === "string" && /^[a-z0-9]{8,20}$/.test(ask)) Relay.say(`${BOARD}/${ask}`, { room: mine });
        });
      } else if (!mine && stop) {
        stop();
        stop = null;
      }
    },
    /** Açık odaları sorar; iki buçuk saniye içinde yanıt verenler listelenir. */
    async list() {
      const ask = Relay.token();
      const rooms = new Map();
      const close = Relay.listen(`${BOARD}/${ask}`, ({ room }) => {
        const clean = tidy(room);
        if (clean && rooms.size < 60) rooms.set(clean.code, clean);
      });
      try {
        await Relay.ready();
        for (let i = 0; i < 2; i++) {
          await wait(250);
          Relay.say(BOARD, { ask });
          await wait(1000);
        }
      } finally {
        close();
      }
      return [...rooms.values()];
    },
  };
})();
