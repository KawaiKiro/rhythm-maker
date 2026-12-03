const { app, BrowserWindow, Menu, ipcMain, shell } = require('electron');
const path = require('path');
const { createLibrary } = require('./library');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

let lib;
function create() {
  const win = new BrowserWindow({
    width: 1280, height: 800, minWidth: 900, minHeight: 600, backgroundColor: '#0a0d16', title: 'Rhythm Maker',
    webPreferences: { contextIsolation: true, sandbox: true, backgroundThrottling: false, preload: path.join(__dirname, 'preload.js') }
  });
  Menu.setApplicationMenu(null);
  win.loadFile(path.join(__dirname, 'app', 'index.html'));
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type === 'keyDown' && input.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
  });
}
app.whenReady().then(() => {
  lib = createLibrary(path.join(app.getPath('userData'), 'library'));
  ipcMain.handle('lib:list', () => lib.list());
  ipcMain.handle('lib:add', (_e, name, ext, bytes) => lib.add(name, ext, bytes));
  ipcMain.handle('lib:read', (_e, id) => lib.read(id));
  ipcMain.handle('lib:update', (_e, id, patch) => lib.update(id, patch));
  ipcMain.handle('lib:remove', (_e, id) => lib.remove(id));
  ipcMain.handle('lib:open', async () => { const fs = require('fs/promises'); await fs.mkdir(lib.songsDir, { recursive: true }); return shell.openPath(lib.songsDir); });
  create();
});
app.on('window-all-closed', () => app.quit());
