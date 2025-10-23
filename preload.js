// preload.js - Secure IPC bridge between renderer and main
const { contextBridge, ipcRenderer } = require('electron');

// Helper to create a listener that can be unsubscribed
function on(channel, handler) {
  const wrapped = (_event, ...args) => handler(...args);
  ipcRenderer.on(channel, wrapped);
  // Return an unsubscribe function
  return () => ipcRenderer.removeListener(channel, wrapped);
}

contextBridge.exposeInMainWorld('electronAPI', {
  // Invocations
  listPorts: () => ipcRenderer.invoke('list-ports'),
  connectGS: (port) => ipcRenderer.invoke('connect-gs', port),
  disconnectGS: () => ipcRenderer.invoke('disconnect-gs'),
  connectDrone: (port) => ipcRenderer.invoke('connect-drone', port),
  disconnectDrone: () => ipcRenderer.invoke('disconnect-drone'),
  getConnectionStatus: () => ipcRenderer.invoke('get-connection-status'),

  // Ground Station events
  onGSData: (callback) => on('gs-data', callback),
  onGSError: (callback) => on('gs-error', callback),
  onGSDisconnected: (callback) => on('gs-disconnected', callback),

  // Drone events
  onDroneData: (callback) => on('drone-data', callback),
  onDroneError: (callback) => on('drone-error', callback),
  onDroneDisconnected: (callback) => on('drone-disconnected', callback),
});
