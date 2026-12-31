// Oyuna yalnız şunlar açılır: sürüm, tam ekran, çıkış, kayıtları hemen diske yazdırma ve güncelleme.
"use strict";
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("Masaustu", {
  version: (process.argv.find((word) => word.startsWith("--surum=")) || "").slice(8),
  fullscreen: () => ipcRenderer.send("tam-ekran"),
  quit: () => ipcRenderer.send("cikis"),
  flush: () => ipcRenderer.send("diske-yaz"),
  update: {
    look: () => ipcRenderer.invoke("guncelleme-bak"),
    take: () => ipcRenderer.invoke("guncelleme-al"),
    watch: (listener) => ipcRenderer.on("guncelleme", (_, message) => listener(message)),
  },
});
