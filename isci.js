// Arka plan işçisi. İki iş görür, oyunun ekranını bekletmez:
// 1) bilgisayarın hamlesini düşünür (state), 2) günün savaşının bandını baştan oynatıp puanı doğrular (day, moves).
"use strict";
self.window = self;
importScripts("data.js", "engine.js", "saha.js", "nizam.js", "ai.js", "gunluk.js");
self.addEventListener("message", ({ data }) => {
  let result = null;
  try {
    if (data.state) {
      const { state } = data;
      const action = self.Engine.aiAction(state);
      result = { action, aiDone: state.aiDone, seed: state.seed };
    } else result = self.Daily.check(data.day, data.moves);
  } catch (error) {
    if (data.state) console.warn("Arka planda düşünülemedi", error);
    result = null;
  }
  self.postMessage({ id: data.id, result });
});
