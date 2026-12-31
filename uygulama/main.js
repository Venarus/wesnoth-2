// Wesnoth 2'nin PC uygulaması: aynı oyun dosyalarını kendi penceresinde açar. Oyun kodu web sürümüyle ortaktır.
"use strict";
const { app, BrowserWindow, Menu, ipcMain, net, protocol, session, shell } = require("electron");
const { listen: listenForUpdates } = require("./guncelleme");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const ROOT = path.join(__dirname, "..");
const HOME = "oyun://wesnoth2/index.html";
const STATE_FILE = () => path.join(app.getPath("userData"), "pencere.json");
let win = null;

// Kendi adresi olan güvenli bir köken: kayıtlar kalıcı olur, dosya yolu değişse de kaybolmaz.
protocol.registerSchemesAsPrivileged([{ scheme: "oyun", privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
app.commandLine.appendSwitch("autoplay-policy", "no-user-gesture-required");
// Üstü başka pencereyle örtülünce çizim durmasın: odadakiler bu ekranın canlandırmasını bekler.
// Simge durumunda ise sayfa gizli sayılır; oyun o zaman canlandırmadan ilerler.
app.commandLine.appendSwitch("disable-features", "CalculateNativeWinOcclusion");

/** Yalnız oyunun kendi dosyaları açılır; klasörün dışına çıkılamaz. */
function serve(request) {
  const wanted = path.normalize(decodeURIComponent(new URL(request.url).pathname)).replace(/^[\\/]+/, "");
  const file = path.join(ROOT, wanted);
  const allowed = /^(index\.html|style\.css|[\w-]+\.js|lib[\\/][\w.-]+|(?:dil|topluluk)[\\/][\w-]+\.js|(?:muzik|ses)[\\/][\w-]+\.mp3)$/.test(wanted);
  if (!allowed || !fs.existsSync(file)) return new Response("Yok", { status: 404 });
  return net.fetch(pathToFileURL(file).href, { headers: request.headers });
}

function readState() {
  try {
    return JSON.parse(fs.readFileSync(STATE_FILE(), "utf8"));
  } catch {
    return {};
  }
}

function open() {
  const kept = readState();
  win = new BrowserWindow({
    width: kept.width || 1440, height: kept.height || 860, minWidth: 900, minHeight: 600, title: "Wesnoth 2",
    icon: path.join(__dirname, "simge.png"), backgroundColor: "#0b1122", autoHideMenuBar: true, fullscreen: Boolean(kept.fullscreen),
    webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true, sandbox: true, nodeIntegration: false, additionalArguments: [`--surum=${app.getVersion()}`] },
  });
  if (kept.maximized) win.maximize();
  win.on("close", () => {
    const { width, height } = win.getNormalBounds();
    try {
      fs.writeFileSync(STATE_FILE(), JSON.stringify({ width, height, maximized: win.isMaximized(), fullscreen: win.isFullScreen() }));
    } catch (error) {
      console.warn("Pencere durumu yazılamadı", error);
    }
  });
  win.on("closed", () => { win = null; });
  // Oyun penceresi başka bir siteye gidemez; dış bağlantı tarayıcıda açılır.
  win.webContents.on("will-navigate", (event, url) => { if (!url.startsWith("oyun://wesnoth2/")) event.preventDefault(); });
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("https://")) shell.openExternal(url);
    return { action: "deny" };
  });
  win.loadURL(HOME);
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on("second-instance", () => {
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.focus();
  });
  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    protocol.handle("oyun", serve);
    session.defaultSession.setPermissionRequestHandler((_, permission, answer) => answer(["clipboard-sanitized-write", "fullscreen"].includes(permission)));
    ipcMain.on("tam-ekran", () => win?.setFullScreen(!win.isFullScreen()));
    ipcMain.on("cikis", () => win?.close());
    listenForUpdates(() => win);
    // Chromium kayıtları diske birkaç saniye gecikmeyle yazar. Uygulama çökerse ya da elektrik giderse savaş kaybolmasın.
    let lastFlush = 0;
    let later = null;
    ipcMain.on("diske-yaz", () => {
      clearTimeout(later);
      const write = () => {
        lastFlush = Date.now();
        session.defaultSession.flushStorageData();
      };
      const since = Date.now() - lastFlush;
      if (since > 1500) write();
      else later = setTimeout(write, 1500 - since);
    });
    open();
  });
  app.on("window-all-closed", () => app.quit());
}
