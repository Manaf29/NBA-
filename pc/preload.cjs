// Seul pont entre le jeu et l'appli PC (voir src/ui/pc.ts).
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('fo27pc', {
  verifierMaj: () => ipcRenderer.invoke('verifier-maj'),
  installerMaj: () => ipcRenderer.send('installer-maj'),
  pret: () => ipcRenderer.send('pret'),
  quitter: () => ipcRenderer.send('quitter'),
  demander: (message, choix) => ipcRenderer.sendSync('demander', { message, choix }),
});
