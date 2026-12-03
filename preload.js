const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('rmLib', {
  list: () => ipcRenderer.invoke('lib:list'),
  add: (name, ext, bytes) => ipcRenderer.invoke('lib:add', name, ext, bytes),
  read: id => ipcRenderer.invoke('lib:read', id),
  update: (id, patch) => ipcRenderer.invoke('lib:update', id, patch),
  remove: id => ipcRenderer.invoke('lib:remove', id),
  openFolder: () => ipcRenderer.invoke('lib:open')
});
