const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('maddlerDesktop', {
  read: (name) => ipcRenderer.sendSync('read', name),
  write: (name, raw) => ipcRenderer.sendSync('write', name, raw),
  filled: () => ipcRenderer.sendSync('filled'),
  fill: (on) => ipcRenderer.send('fill', on),
  onFill: (run) => { ipcRenderer.on('filled', () => run()); },
  quit: () => ipcRenderer.send('quit'),
});
