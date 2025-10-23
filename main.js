// main.js - Electron main process
const { app, BrowserWindow, ipcMain } = require('electron');
const { SerialPort } = require('serialport');
const { ReadlineParser } = require('@serialport/parser-readline');
const path = require('path');

let mainWindow;
let gsPort = null;
let dronePort = null;
let gsParser = null;
let droneParser = null;

// Connection states
let connections = {
  gs: { connected: false, port: null },
  drone: { connected: false, port: null }
};

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js')
    }
  });

  mainWindow.loadFile('index.html');
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  closeAllConnections();
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});

// List available ports
ipcMain.handle('list-ports', async () => {
  try {
    const ports = await SerialPort.list();
    return ports.map(p => ({ path: p.path, manufacturer: p.manufacturer || 'Unknown' }));
  } catch (error) {
    console.error('Error listing ports:', error);
    return [];
  }
});

// Connect to Ground Station
ipcMain.handle('connect-gs', async (event, portPath) => {
  try {
    if (gsPort && gsPort.isOpen) {
      gsPort.close();
    }

    gsPort = new SerialPort({
      path: portPath || 'COM3',
      baudRate: 9600,
      autoOpen: false
    });

    gsParser = gsPort.pipe(new ReadlineParser({ delimiter: '\n' }));

    return new Promise((resolve, reject) => {
      gsPort.open((err) => {
        if (err) {
          connections.gs.connected = false;
          reject(err);
          return;
        }

        connections.gs.connected = true;
        connections.gs.port = portPath || 'COM3';

        gsParser.on('data', (data) => {
          try {
            const cleanData = data.trim();
            if (cleanData) {
              const parsed = JSON.parse(cleanData);
              mainWindow.webContents.send('gs-data', parsed);
            }
          } catch (e) {
            // If not JSON, send as raw
            mainWindow.webContents.send('gs-data', { raw: data.trim() });
          }
        });

        gsPort.on('error', (err) => {
          console.error('GS Port Error:', err);
          connections.gs.connected = false;
          mainWindow.webContents.send('gs-error', err.message);
        });

        gsPort.on('close', () => {
          connections.gs.connected = false;
          mainWindow.webContents.send('gs-disconnected');
        });

        resolve({ success: true, port: portPath || 'COM3' });
      });
    });
  } catch (error) {
    connections.gs.connected = false;
    throw error;
  }
});

// Connect to Drone (Bluetooth/Serial)
ipcMain.handle('connect-drone', async (event, portPath) => {
  try {
    if (dronePort && dronePort.isOpen) {
      dronePort.close();
    }

    dronePort = new SerialPort({
      path: portPath,
      baudRate: 9600,
      autoOpen: false
    });

    droneParser = dronePort.pipe(new ReadlineParser({ delimiter: '\n' }));

    return new Promise((resolve, reject) => {
      dronePort.open((err) => {
        if (err) {
          connections.drone.connected = false;
          reject(err);
          return;
        }

        connections.drone.connected = true;
        connections.drone.port = portPath;

        droneParser.on('data', (data) => {
          try {
            const cleanData = data.trim();
            if (cleanData) {
              // Parse drone data
              const parsed = parseDroneData(cleanData);
              mainWindow.webContents.send('drone-data', parsed);
            }
          } catch (e) {
            mainWindow.webContents.send('drone-data', { raw: data.trim() });
          }
        });

        dronePort.on('error', (err) => {
          console.error('Drone Port Error:', err);
          connections.drone.connected = false;
          mainWindow.webContents.send('drone-error', err.message);
        });

        dronePort.on('close', () => {
          connections.drone.connected = false;
          mainWindow.webContents.send('drone-disconnected');
        });

        resolve({ success: true, port: portPath });
      });
    });
  } catch (error) {
    connections.drone.connected = false;
    throw error;
  }
});

// Disconnect handlers
ipcMain.handle('disconnect-gs', async () => {
  if (gsPort && gsPort.isOpen) {
    gsPort.close();
    connections.gs.connected = false;
    return { success: true };
  }
  return { success: false, message: 'Not connected' };
});

ipcMain.handle('disconnect-drone', async () => {
  if (dronePort && dronePort.isOpen) {
    dronePort.close();
    connections.drone.connected = false;
    return { success: true };
  }
  return { success: false, message: 'Not connected' };
});

// Get connection status
ipcMain.handle('get-connection-status', async () => {
  return connections;
});

function parseDroneData(data) {
  const lines = data.split('\n').filter(l => l.trim());
  const result = { timestamp: Date.now() };

  for (const line of lines) {
    try {
      // Temperature
      if (line.includes('Temperature:')) {
        const match = line.match(/Temperature:\s*([\d.]+)\s*°C/);
        if (match) result.temperature_c = parseFloat(match[1]);
      }
      // PM values
      else if (line.includes('PM1.0:')) {
        const match = line.match(/PM1\.0:\s*([\d.]+)\s*µg\/m³\s*-\s*([RN])/);
        if (match) {
          result.pm1 = parseFloat(match[1]);
          result.pm1_risk = match[2];
        }
      }
      else if (line.includes('PM2.5:')) {
        const match = line.match(/PM2\.5:\s*([\d.]+)\s*µg\/m³\s*-\s*([RN])/);
        if (match) {
          result.pm25 = parseFloat(match[1]);
          result.pm25_risk = match[2];
        }
      }
      else if (line.includes('PM4.0:')) {
        const match = line.match(/PM4\.0:\s*([\d.]+)\s*µg\/m³\s*-\s*([RN])/);
        if (match) {
          result.pm4 = parseFloat(match[1]);
          result.pm4_risk = match[2];
        }
      }
      else if (line.includes('PM10.0:')) {
        const match = line.match(/PM10\.0:\s*([\d.]+)\s*µg\/m³\s*-\s*([RN])/);
        if (match) {
          result.pm10 = parseFloat(match[1]);
          result.pm10_risk = match[2];
        }
      }
      // Gas values
      else if (line.includes('CO2:')) {
        const match = line.match(/CO2:\s*([\d.]+)\s*ppm\s*-\s*([RN])/);
        if (match) {
          result.co2_ppm = parseFloat(match[1]);
          result.co2_risk = match[2];
        }
      }
      else if (line.includes('CO:') && !line.includes('CO2')) {
        const match = line.match(/CO:\s*([\d.]+)\s*ppm\s*-\s*([RN])/);
        if (match) {
          result.co_ppm = parseFloat(match[1]);
          result.co_risk = match[2];
        }
      }
      else if (line.includes('NO2:')) {
        const match = line.match(/NO2:\s*([\d.]+)\s*ppm\s*-\s*([RN])/);
        if (match) {
          result.no2_ppm = parseFloat(match[1]);
          result.no2_risk = match[2];
        }
      }
      else if (line.includes('SO2:')) {
        const match = line.match(/SO2:\s*([\d.]+)\s*ppm\s*-\s*([RN])/);
        if (match) {
          result.so2_ppm = parseFloat(match[1]);
          result.so2_risk = match[2];
        }
      }
      else if (line.includes('NH3:')) {
        const match = line.match(/NH3:\s*([\d.]+)\s*ppm\s*-\s*([RN])/);
        if (match) {
          result.nh3_ppm = parseFloat(match[1]);
          result.nh3_risk = match[2];
        }
      }
      else if (line.includes('O3:')) {
        const match = line.match(/O3:\s*([\d.]+)\s*ppm\s*-\s*([RN])/);
        if (match) {
          result.o3_ppm = parseFloat(match[1]);
          result.o3_risk = match[2];
        }
      }
      // Spray status
      else if (line.includes('Spraying')) {
        result.spraying = line.includes('on');
      }
    } catch (e) {
      console.error('Parse error on line:', line, e);
    }
  }

  return result;
}

function closeAllConnections() {
  if (gsPort && gsPort.isOpen) gsPort.close();
  if (dronePort && dronePort.isOpen) dronePort.close();
}