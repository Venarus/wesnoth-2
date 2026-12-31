// Yeni sürüm denetimi. Sürümler GitHub'daki yayın sayfasından gelir.
// Kurulumlu oyun yenisini kendisi indirip kurar; taşınabilir oyunda indirme sayfası açılır.
"use strict";
const { app, ipcMain, net, shell } = require("electron");

const REPO = "Venarus/wesnoth-2";
const PORTABLE = Boolean(process.env.PORTABLE_EXECUTABLE_FILE);

/** "4.0.1" > "4.0.0" */
function newer(candidate, current) {
  const a = candidate.split(".").map(Number);
  const b = current.split(".").map(Number);
  for (let i = 0; i < 3; i++) if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) > (b[i] || 0);
  return false;
}

async function latest() {
  const answer = await net.fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { Accept: "application/vnd.github+json" } });
  if (!answer.ok) return null;
  const release = await answer.json();
  const version = String(release.tag_name || "").replace(/^v/, "");
  if (!/^\d+\.\d+\.\d+$/.test(version) || !newer(version, app.getVersion())) return null;
  return { version, notes: String(release.body || "").slice(0, 1200) };
}

function listen(windowOf) {
  let updater = null;
  let ready = false;
  const tell = (message) => windowOf()?.webContents.send("guncelleme", message);
  function tool() {
    if (updater) return updater;
    updater = require("electron-updater").autoUpdater;
    updater.autoDownload = false;
    updater.autoInstallOnAppQuit = true;
    updater.on("download-progress", ({ percent }) => tell({ step: "iniyor", percent: Math.round(percent) }));
    updater.on("update-downloaded", () => {
      ready = true;
      tell({ step: "hazir" });
    });
    updater.on("error", (error) => tell({ step: "hata", text: String(error?.message || error).slice(0, 200) }));
    return updater;
  }
  ipcMain.handle("guncelleme-bak", async () => {
    if (!app.isPackaged) return null;
    try {
      const found = await latest();
      return found && { ...found, portable: PORTABLE };
    } catch {
      return null; // İnternet yok ya da GitHub yanıt vermiyor: oyun olduğu gibi açılır.
    }
  });
  ipcMain.handle("guncelleme-al", async () => {
    if (PORTABLE) return shell.openExternal(`https://github.com/${REPO}/releases/latest`);
    if (ready) return tool().quitAndInstall(true, true);
    try {
      await tool().checkForUpdates();
      await tool().downloadUpdate();
    } catch (error) {
      tell({ step: "hata", text: String(error?.message || error).slice(0, 200) });
    }
  });
}

module.exports = { listen, newer };
