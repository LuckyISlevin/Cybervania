// Desktop-Hülle: zeigt das Spiel in einem eigenen Fenster, ohne Netzwerkzugriff.
const { app, BrowserWindow, ipcMain, protocol, session, Menu } = require('electron');
const { readFile, writeFile } = require('node:fs/promises');
const { extname, join, normalize, sep } = require('node:path');

const root = normalize(join(__dirname, '..'));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const smokeDir = process.argv.find(a => a.startsWith('--smoke='))?.slice(8); // Selbsttest für die Build-Pipeline
const allowed = ['index.html', `css${sep}`, `src${sep}`];

app.setName('Cybervania');
if (smokeDir) app.setPath('userData', join(smokeDir, 'profil'));
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required'); // Ton auch bei reiner Controller-Bedienung
protocol.registerSchemesAsPrivileged([{ scheme: 'game', privileges: { standard: true, secure: true } }]);
Menu.setApplicationMenu(null);

if (!app.requestSingleInstanceLock()) app.quit();
else {
  let win;
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(() => {
    protocol.handle('game', async req => {
      try {
        const path = decodeURIComponent(new URL(req.url).pathname), file = normalize(join(root, path === '/' ? 'index.html' : path));
        if (!file.startsWith(root) || !allowed.some(a => file.slice(root.length).replace(/^[\\/]/, '').startsWith(a))) throw 0;
        return new Response(await readFile(file), { headers: { 'Content-Type': `${types[extname(file)] || 'application/octet-stream'}; charset=utf-8` } });
      } catch { return new Response('404', { status: 404 }); }
    });
    win = new BrowserWindow({
      width: 1184, height: 705, minWidth: 480, minHeight: 300, backgroundColor: '#07060f', title: 'Cybervania', show: false,
      webPreferences: { preload: join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true },
    });
    win.once('ready-to-show', () => { win.maximize(); win.show(); });
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    win.webContents.on('will-navigate', e => e.preventDefault());
    win.loadURL('game://cybervania/' + (smokeDir || process.argv.includes('--debug') ? '?debug' : ''));
    if (smokeDir) win.webContents.once('did-finish-load', () => smoke(win).catch(e => { console.error(e); app.exit(1); }));
    const save = setInterval(() => session.defaultSession.flushStorageData(), 5000);
    win.on('closed', () => { clearInterval(save); win = null; });
  });
  ipcMain.on('fullscreen', () => win?.setFullScreen(!win.isFullScreen()));
  ipcMain.on('quit', () => app.quit());
  app.on('window-all-closed', () => app.quit());
}

// Startet ein Spiel, schreibt Bild und Bericht nach smokeDir und beendet sich.
async function smoke(w) {
  const wait = ms => new Promise(r => setTimeout(r, ms)), js = code => w.webContents.executeJavaScript(code);
  await wait(1500);
  const hadSave = await js("localStorage.getItem('cybervania.stand') !== null");
  await js('cybervania.begin(null)');
  await wait(2500);
  const report = { hadSave, ...await js(`({ mode: cybervania.mode, room: cybervania.game.room.id, frames: cybervania.game.frame, desktop: !!window.desktop, gamepad: typeof navigator.getGamepads, gpu: (() => { const g = document.createElement('canvas').getContext('webgl'), e = g?.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : null; })() })`) };
  await writeFile(join(smokeDir, 'bild.png'), (await w.webContents.capturePage()).toPNG());
  await writeFile(join(smokeDir, 'bericht.json'), JSON.stringify(report));
  await session.defaultSession.flushStorageData(); await wait(500);
  app.exit(report.mode === 'play' && report.frames > 30 && report.desktop ? 0 : 1);
}
