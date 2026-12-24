// Masaüstü kabuğu: oyunun derlemesini (dist) kendi penceresinde açar. İnternete çıkmaz.
const { app, BrowserWindow, Menu, protocol, net } = require('electron');
const path = require('node:path'), { pathToFileURL } = require('node:url');
const KOK = path.join(__dirname, 'dist');
app.commandLine.appendSwitch('force_high_performance_gpu');
// file:// üzerinde ES modülleri ve WebGPU çalışmaz; bu yüzden güvenli sayılan kendi şemamız var
protocol.registerSchemesAsPrivileged([{ scheme: 'oyun', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
if (!app.requestSingleInstanceLock()) app.exit(0);
let pencere = null;
function ac() {
  pencere = new BrowserWindow({ width: 1440, height: 810, minWidth: 800, minHeight: 450, backgroundColor: '#0d162c', show: false, title: 'Son Teleferik', autoHideMenuBar: true, webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false } });
  pencere.once('ready-to-show', () => { pencere.maximize(); pencere.show(); });
  pencere.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  pencere.webContents.on('will-navigate', (e, u) => { if (!u.startsWith('oyun://')) e.preventDefault(); });
  pencere.webContents.on('before-input-event', (e, g) => { if (g.type === 'keyDown' && g.key === 'F11') { pencere.setFullScreen(!pencere.isFullScreen()); e.preventDefault(); } });
  pencere.on('closed', () => { pencere = null; });
  pencere.loadURL('oyun://son-teleferik/index.html');
}
app.on('second-instance', () => { if (pencere) { if (pencere.isMinimized()) pencere.restore(); pencere.focus(); } });
app.whenReady().then(() => {
  protocol.handle('oyun', (istek) => {
    let ad; try { ad = decodeURIComponent(new URL(istek.url).pathname); } catch { return new Response('geçersiz', { status: 400 }); }
    const yol = path.normalize(path.join(KOK, ad));
    if (yol !== KOK && !yol.startsWith(KOK + path.sep)) return new Response('yok', { status: 403 });
    return net.fetch(pathToFileURL(yol).toString());
  });
  Menu.setApplicationMenu(process.platform === 'darwin' ? Menu.buildFromTemplate([
    { label: 'Son Teleferik', submenu: [{ role: 'hide', label: 'Gizle' }, { type: 'separator' }, { role: 'quit', label: 'Çık' }] },
    { label: 'Pencere', submenu: [{ role: 'togglefullscreen', label: 'Tam Ekran' }, { role: 'minimize', label: 'Küçült' }] },
  ]) : null);
  ac();
});
app.on('activate', () => { if (!pencere && app.isReady()) ac(); });
app.on('window-all-closed', () => app.quit());
