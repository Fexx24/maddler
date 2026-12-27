// The game as a program for computers: a window, files for the saves and nothing from the internet.
const { app, BrowserWindow, ipcMain, Menu, net, protocol, screen, session, shell } = require('electron');
const { pathToFileURL } = require('node:url');
const fs = require('node:fs'), path = require('node:path');

const GAME = path.join(__dirname, 'game'), HOME = 'app://maddler/';
if (process.env.MADDLER_DATA) app.setPath('userData', process.env.MADDLER_DATA); // for tests
const SAVES = path.join(app.getPath('userData'), 'saves');
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

if (!app.requestSingleInstanceLock()) app.quit();
else {
  let win;
  app.on('second-instance', () => { if (win?.isMinimized()) win.restore(); win?.focus(); });

  // Only the names the game uses. A save is written beside the old one first, so a crash never leaves half a file.
  const file = (name) => (/^maddler\.[a-z]+$/.test(name) ? path.join(SAVES, `${name.slice(8)}.json`) : undefined);
  const mine = (e) => e.senderFrame?.url.startsWith(HOME);
  // The first value given to `returnValue` is sent at once, so it is set only when the answer is known.
  const answer = (name, otherwise, work) => ipcMain.on(name, (e, ...args) => {
    let found = otherwise;
    try { if (mine(e)) found = work(...args); } catch { /* nothing saved yet, or no room: the game tells the player */ }
    e.returnValue = found;
  });
  answer('read', null, (name) => fs.readFileSync(file(name), 'utf8'));
  answer('write', false, (name, raw) => {
    const to = file(name);
    fs.mkdirSync(SAVES, { recursive: true });
    fs.writeFileSync(`${to}.new`, String(raw));
    fs.renameSync(`${to}.new`, to);
    return true;
  });
  const wish = path.join(app.getPath('userData'), 'window.json');
  const wished = () => { try { return JSON.parse(fs.readFileSync(wish, 'utf8')).full !== false; } catch { return true; } };
  answer('filled', false, () => !!win?.isFullScreen());
  ipcMain.on('fill', (e, on) => { if (!mine(e)) return; win.setFullScreen(!!on); try { fs.writeFileSync(wish, JSON.stringify({ full: !!on })); } catch { /* starts in full screen again */ } });
  ipcMain.on('quit', (e) => { if (mine(e)) win.close(); });

  app.whenReady().then(() => {
    protocol.handle('app', (request) => {
      const to = path.normalize(path.join(GAME, decodeURIComponent(new URL(request.url).pathname)));
      if (to !== GAME && !to.startsWith(GAME + path.sep)) return new Response('', { status: 403 });
      return net.fetch(pathToFileURL(to === GAME || to.endsWith(path.sep) ? path.join(GAME, 'index.html') : to).toString()).catch(() => new Response('', { status: 404 }));
    });
    session.defaultSession.setPermissionRequestHandler((_, what, answer) => answer(what === 'fullscreen'));
    const { width, height } = screen.getPrimaryDisplay().workAreaSize;
    win = new BrowserWindow({
      width: Math.min(1280, width), height: Math.min(760, height), minWidth: 640, minHeight: 400,
      fullscreen: wished(), backgroundColor: '#10202c', show: false, title: 'maddler', autoHideMenuBar: true,
      icon: path.join(GAME, 'icon-512.png'),
      webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false, devTools: !app.isPackaged },
    });
    // A Mac always shows a menu bar: the usual entries, among them the ones to quit and to hide.
    if (process.platform === 'darwin') Menu.setApplicationMenu(Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'windowMenu' }]));
    else win.removeMenu();
    win.once('ready-to-show', () => win.show());
    for (const e of ['enter-full-screen', 'leave-full-screen']) win.on(e, () => win.webContents.send('filled'));
    win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith(HOME)) e.preventDefault(); });
    win.webContents.setWindowOpenHandler(({ url }) => { if (url.startsWith('https://')) void shell.openExternal(url); return { action: 'deny' }; });
    void win.loadURL(HOME);
  });
  app.on('window-all-closed', () => app.quit());
}
