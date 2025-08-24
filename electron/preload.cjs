const { contextBridge } = require('electron');

// Expose a minimal, safe API to the renderer as needed later.
// For now we keep it empty to maintain strong isolation.
contextBridge.exposeInMainWorld('electronAPI', {
  // add bridged functions here when needed
});
