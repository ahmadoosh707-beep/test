// Renderer Process - Main Application Logic

// Application State
const state = {
  gs: {
    connected: false,
    lastData: null
  },
  drone: {
    connected: false,
    lastData: null
  },
  logs: [],
  alerts: [],
  alertHistory: [],
  chartData: {
    gs: { labels: [], datasets: [] },
    drone: { labels: [], datasets: [] }
  },
  settings: {
    gsPort: 'COM3',
    dronePort: '',
    thresholds: {
      gs: {
        tempMax: 35,
        tempMin: 10,
        humidityMax: 80,
        soilMin: 20
      },
      drone: {
        pm1: 50,
        pm25: 50,
        pm4: 100,
        pm10: 340,
        co2: 1000,
        co: 17,
        no2: 0.106,
        so2: 0.115,
        nh3: 0.604,
        o3: 0.1
      }
    }
  }
};

// Chart instance
let chart = null;

// Initialize Application
document.addEventListener('DOMContentLoaded', () => {
  initNavigation();
  initConnectionHandlers();
  initDataListeners();
  initSettings();
  initCharts();
  initLogs();
  initAlerts();
  loadSettings();
  refreshPorts();
  updateUI();
});

// Navigation
function initNavigation() {
  const navItems = document.querySelectorAll('.nav-item');
  const pages = document.querySelectorAll('.page');
  const pageTitle = document.getElementById('page-title');

  navItems.forEach(item => {
    item.addEventListener('click', () => {
      const pageName = item.dataset.page;
      
      navItems.forEach(nav => nav.classList.remove('active'));
      item.classList.add('active');
      
      pages.forEach(page => page.classList.remove('active'));
      document.getElementById(`page-${pageName}`).classList.add('active');
      
      pageTitle.textContent = item.textContent.trim();
      
      if (pageName === 'graphs') {
        updateChart();
      }
    });
  });
}

// Connection Handlers
function initConnectionHandlers() {
  document.getElementById('btn-connect-gs').addEventListener('click', connectGS);
  document.getElementById('btn-disconnect-gs').addEventListener('click', disconnectGS);
  document.getElementById('btn-connect-drone').addEventListener('click', connectDrone);
  document.getElementById('btn-disconnect-drone').addEventListener('click', disconnectDrone);
}

async function connectGS() {
  try {
    const port = document.getElementById('gs-port').value || 'COM3';
    await window.electronAPI.connectGS(port);
    state.gs.connected = true;
    updateConnectionUI();
    addLog('system', 'Ground Station connected successfully');
  } catch (error) {
    addLog('error', `Failed to connect to Ground Station: ${error.message}`);
    alert(`Failed to connect to Ground Station: ${error.message}`);
  }
}

async function disconnectGS() {
  try {
    await window.electronAPI.disconnectGS();
    state.gs.connected = false;
    state.gs.lastData = null;
    updateConnectionUI();
    updateDashboard();
    addLog('system', 'Ground Station disconnected');
  } catch (error) {
    addLog('error', `Failed to disconnect Ground Station: ${error.message}`);
  }
}

async function connectDrone() {
  try {
    const port = document.getElementById('drone-port').value;
    if (!port) {
      alert('Please select a drone port');
      return;
    }
    await window.electronAPI.connectDrone(port);
    state.drone.connected = true;
    updateConnectionUI();
    addLog('system', 'Drone connected successfully');
  } catch (error) {
    addLog('error', `Failed to connect to Drone: ${error.message}`);
    alert(`Failed to connect to Drone: ${error.message}`);
  }
}

async function disconnectDrone() {
  try {
    await window.electronAPI.disconnectDrone();
    state.drone.connected = false;
    state.drone.lastData = null;
    updateConnectionUI();
    updateDashboard();
    addLog('system', 'Drone disconnected');
  } catch (error) {
    addLog('error', `Failed to disconnect Drone: ${error.message}`);
  }
}

function updateConnectionUI() {
  const gsStatus = document.getElementById('gs-status');
  const droneStatus = document.getElementById('drone-status');
  const gsCardStatus = document.getElementById('gs-card-status');
  const droneCardStatus = document.getElementById('drone-card-status');
  
  if (state.gs.connected) {
    gsStatus.textContent = 'Connected';
    gsStatus.className = 'status-value connected';
    gsCardStatus.className = 'card-status connected';
    document.getElementById('btn-connect-gs').disabled = true;
    document.getElementById('btn-disconnect-gs').disabled = false;
  } else {
    gsStatus.textContent = 'Disconnected';
    gsStatus.className = 'status-value disconnected';
    gsCardStatus.className = 'card-status';
    document.getElementById('btn-connect-gs').disabled = false;
    document.getElementById('btn-disconnect-gs').disabled = true;
  }
  
  if (state.drone.connected) {
    droneStatus.textContent = 'Connected';
    droneStatus.className = 'status-value connected';
    droneCardStatus.className = 'card-status connected';
    document.getElementById('btn-connect-drone').disabled = true;
    document.getElementById('btn-disconnect-drone').disabled = false;
  } else {
    droneStatus.textContent = 'Disconnected';
    droneStatus.className = 'status-value disconnected';
    droneCardStatus.className = 'card-status';
    document.getElementById('btn-connect-drone').disabled = false;
    document.getElementById('btn-disconnect-drone').disabled = true;
  }
}

// Data Listeners
function initDataListeners() {
  window.electronAPI.onGSData((data) => {
    state.gs.lastData = data;
    addLog('gs', JSON.stringify(data));
    updateDashboard();
    checkThresholds('gs', data);
    addChartData('gs', data);
    document.getElementById('last-update').textContent = new Date().toLocaleTimeString();
  });

  window.electronAPI.onDroneData((data) => {
    state.drone.lastData = data;
    addLog('drone', JSON.stringify(data));
    updateDashboard();
    checkThresholds('drone', data);
    addChartData('drone', data);
    document.getElementById('last-update').textContent = new Date().toLocaleTimeString();
  });

  window.electronAPI.onGSError((error) => {
    addLog('error', `GS Error: ${error}`);
  });

  window.electronAPI.onDroneError((error) => {
    addLog('error', `Drone Error: ${error}`);
  });

  window.electronAPI.onGSDisconnected(() => {
    state.gs.connected = false;
    state.gs.lastData = null;
    updateConnectionUI();
    updateDashboard();
    addLog('system', 'Ground Station disconnected unexpectedly');
  });

  window.electronAPI.onDroneDisconnected(() => {
    state.drone.connected = false;
    state.drone.lastData = null;
    updateConnectionUI();
    updateDashboard();
    addLog('system', 'Drone disconnected unexpectedly');
  });
}

// Dashboard Updates
function updateDashboard() {
  updateGSDisplay();
  updateDroneDisplay();
}

function updateGSDisplay() {
  const data = state.gs.lastData;
  
  if (!data || !state.gs.connected) {
    document.getElementById('gs-temp').textContent = '-- °C';
    document.getElementById('gs-humidity').textContent = '-- %';
    document.getElementById('gs-soil').textContent = '-- %';
    document.getElementById('gs-flame').textContent = '--';
    return;
  }

  if (data.temperature_c !== undefined) {
    document.getElementById('gs-temp').textContent = `${data.temperature_c.toFixed(1)} °C`;
  }
  if (data.humidity_pct !== undefined) {
    document.getElementById('gs-humidity').textContent = `${data.humidity_pct.toFixed(1)} %`;
  }
  if (data.soil_pct !== undefined) {
    document.getElementById('gs-soil').textContent = `${data.soil_pct.toFixed(1)} %`;
  }
  if (data.flame !== undefined) {
    document.getElementById('gs-flame').textContent = data.flame === 0 ? 'Yes' : 'No';
    document.getElementById('gs-flame').style.color = data.flame === 0 ? '#e74c3c' : '#27ae60';
  }
}

function updateDroneDisplay() {
  const data = state.drone.lastData;
  
  if (!data || !state.drone.connected) {
    document.getElementById('drone-temp').textContent = '-- °C';
    document.getElementById('drone-spray').textContent = '--';
    updatePMDisplay(null);
    updateGasDisplay(null);
    return;
  }

  if (data.temperature_c !== undefined) {
    document.getElementById('drone-temp').textContent = `${data.temperature_c.toFixed(1)} °C`;
  }
  if (data.spraying !== undefined) {
    const sprayEl = document.getElementById('drone-spray');
    sprayEl.textContent = data.spraying ? 'Active' : 'Inactive';
    sprayEl.style.color = data.spraying ? '#e74c3c' : '#27ae60';
  }

  updatePMDisplay(data);
  updateGasDisplay(data);
}

function updatePMDisplay(data) {
  const pmMetrics = [
    { key: 'pm1', label: 'PM1.0' },
    { key: 'pm25', label: 'PM2.5' },
    { key: 'pm4', label: 'PM4.0' },
    { key: 'pm10', label: 'PM10.0' }
  ];

  pmMetrics.forEach(metric => {
    const valueEl = document.getElementById(`drone-${metric.key}`);
    const riskEl = document.getElementById(`drone-${metric.key}-risk`);
    
    if (!data || data[metric.key] === undefined) {
      valueEl.textContent = '-- µg/m³';
      riskEl.textContent = '';
      riskEl.className = 'risk-badge';
    } else {
      valueEl.textContent = `${data[metric.key].toFixed(2)} µg/m³`;
      const risk = data[`${metric.key}_risk`];
      if (risk) {
        riskEl.textContent = risk === 'R' ? 'RISK' : 'Normal';
        riskEl.className = risk === 'R' ? 'risk-badge risk' : 'risk-badge normal';
      }
    }
  });
}

function updateGasDisplay(data) {
  const gasMetrics = [
    { key: 'co2', label: 'CO₂', unit: 'ppm' },
    { key: 'co', label: 'CO', unit: 'ppm' },
    { key: 'no2', label: 'NO₂', unit: 'ppm' },
    { key: 'so2', label: 'SO₂', unit: 'ppm' },
    { key: 'nh3', label: 'NH₃', unit: 'ppm' },
    { key: 'o3', label: 'O₃', unit: 'ppm' }
  ];

  gasMetrics.forEach(metric => {
    const valueEl = document.getElementById(`drone-${metric.key}`);
    const riskEl = document.getElementById(`drone-${metric.key}-risk`);
    
    if (!data || data[`${metric.key}_ppm`] === undefined) {
      valueEl.textContent = `-- ${metric.unit}`;
      riskEl.textContent = '';
      riskEl.className = 'risk-badge';
    } else {
      const value = data[`${metric.key}_ppm`];
      valueEl.textContent = `${value.toFixed(3)} ${metric.unit}`;
      const risk = data[`${metric.key}_risk`];
      if (risk) {
        riskEl.textContent = risk === 'R' ? 'RISK' : 'Normal';
        riskEl.className = risk === 'R' ? 'risk-badge risk' : 'risk-badge normal';
      }
    }
  });
}

// Threshold Checking
function checkThresholds(source, data) {
  if (source === 'gs') {
    const thresh = state.settings.thresholds.gs;
    
    if (data.temperature_c !== undefined) {
      if (data.temperature_c > thresh.tempMax) {
        addAlert('gs', 'High Temperature', `Temperature is ${data.temperature_c.toFixed(1)}°C (threshold: ${thresh.tempMax}°C)`);
      } else if (data.temperature_c < thresh.tempMin) {
        addAlert('gs', 'Low Temperature', `Temperature is ${data.temperature_c.toFixed(1)}°C (threshold: ${thresh.tempMin}°C)`);
      }
    }
    
    if (data.humidity_pct !== undefined && data.humidity_pct > thresh.humidityMax) {
      addAlert('gs', 'High Humidity', `Humidity is ${data.humidity_pct.toFixed(1)}% (threshold: ${thresh.humidityMax}%)`);
    }
    
    if (data.soil_pct !== undefined && data.soil_pct < thresh.soilMin) {
      addAlert('gs', 'Low Soil Moisture', `Soil moisture is ${data.soil_pct.toFixed(1)}% (threshold: ${thresh.soilMin}%)`);
    }
    
    if (data.flame === 0) {
      addAlert('gs', 'Flame Detected', 'Flame sensor has detected fire!', true);
    }
  } else if (source === 'drone') {
    const thresh = state.settings.thresholds.drone;
    
    // Check PM levels
    if (data.pm1 !== undefined && data.pm1 > thresh.pm1) {
      addAlert('drone', 'High PM1.0', `PM1.0 is ${data.pm1.toFixed(2)} µg/m³ (threshold: ${thresh.pm1})`);
    }
    if (data.pm25 !== undefined && data.pm25 > thresh.pm25) {
      addAlert('drone', 'High PM2.5', `PM2.5 is ${data.pm25.toFixed(2)} µg/m³ (threshold: ${thresh.pm25})`);
    }
    if (data.pm4 !== undefined && data.pm4 > thresh.pm4) {
      addAlert('drone', 'High PM4.0', `PM4.0 is ${data.pm4.toFixed(2)} µg/m³ (threshold: ${thresh.pm4})`);
    }
    if (data.pm10 !== undefined && data.pm10 > thresh.pm10) {
      addAlert('drone', 'High PM10.0', `PM10.0 is ${data.pm10.toFixed(2)} µg/m³ (threshold: ${thresh.pm10})`);
    }
    
    // Check gas levels
    if (data.co2_ppm !== undefined && data.co2_ppm > thresh.co2) {
      addAlert('drone', 'High CO₂', `CO₂ is ${data.co2_ppm.toFixed(0)} ppm (threshold: ${thresh.co2})`);
    }
    if (data.co_ppm !== undefined && data.co_ppm > thresh.co) {
      addAlert('drone', 'High CO', `CO is ${data.co_ppm.toFixed(2)} ppm (threshold: ${thresh.co})`);
    }
    if (data.no2_ppm !== undefined && data.no2_ppm > thresh.no2) {
      addAlert('drone', 'High NO₂', `NO₂ is ${data.no2_ppm.toFixed(3)} ppm (threshold: ${thresh.no2})`);
    }
    if (data.so2_ppm !== undefined && data.so2_ppm > thresh.so2) {
      addAlert('drone', 'High SO₂', `SO₂ is ${data.so2_ppm.toFixed(3)} ppm (threshold: ${thresh.so2})`);
    }
    if (data.nh3_ppm !== undefined && data.nh3_ppm > thresh.nh3) {
      addAlert('drone', 'High NH₃', `NH₃ is ${data.nh3_ppm.toFixed(3)} ppm (threshold: ${thresh.nh3})`);
    }
    if (data.o3_ppm !== undefined && data.o3_ppm > thresh.o3) {
      addAlert('drone', 'High O₃', `O₃ is ${data.o3_ppm.toFixed(3)} ppm (threshold: ${thresh.o3})`);
    }
  }
}

// Charts
function initCharts() {
  const ctx = document.getElementById('main-chart');
  chart = new Chart(ctx, {
    type: 'line',
    data: {
      labels: [],
      datasets: []
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'top'
        },
        title: {
          display: true,
          text: 'Real-time Data'
        }
      },
      scales: {
        y: {
          beginAtZero: true
        }
      }
    }
  });

  document.getElementById('graph-source').addEventListener('change', updateChart);
  document.getElementById('graph-range').addEventListener('change', updateChart);
  document.getElementById('btn-clear-graphs').addEventListener('click', clearChartData);
}

function addChartData(source, data) {
  const now = new Date().toLocaleTimeString();
  const maxPoints = 100;
  
  if (!state.chartData[source].labels) {
    state.chartData[source].labels = [];
    state.chartData[source].datasets = [];
  }
  
  state.chartData[source].labels.push(now);
  
  if (state.chartData[source].labels.length > maxPoints) {
    state.chartData[source].labels.shift();
  }
  
  // Initialize datasets if needed
  if (state.chartData[source].datasets.length === 0) {
    if (source === 'gs') {
      state.chartData[source].datasets = [
        { label: 'Temperature (°C)', data: [], borderColor: 'rgb(255, 99, 132)', tension: 0.1 },
        { label: 'Humidity (%)', data: [], borderColor: 'rgb(54, 162, 235)', tension: 0.1 },
        { label: 'Soil (%)', data: [], borderColor: 'rgb(75, 192, 192)', tension: 0.1 }
      ];
    } else {
      state.chartData[source].datasets = [
        { label: 'Temperature (°C)', data: [], borderColor: 'rgb(255, 99, 132)', tension: 0.1 },
        { label: 'PM2.5 (µg/m³)', data: [], borderColor: 'rgb(54, 162, 235)', tension: 0.1 },
        { label: 'CO₂ (ppm)', data: [], borderColor: 'rgb(255, 206, 86)', tension: 0.1 },
        { label: 'CO (ppm)', data: [], borderColor: 'rgb(75, 192, 192)', tension: 0.1 }
      ];
    }
  }
  
  // Add data points
  if (source === 'gs') {
    state.chartData[source].datasets[0].data.push(data.temperature_c || null);
    state.chartData[source].datasets[1].data.push(data.humidity_pct || null);
    state.chartData[source].datasets[2].data.push(data.soil_pct || null);
  } else {
    state.chartData[source].datasets[0].data.push(data.temperature_c || null);
    state.chartData[source].datasets[1].data.push(data.pm25 || null);
    state.chartData[source].datasets[2].data.push(data.co2_ppm || null);
    state.chartData[source].datasets[3].data.push(data.co_ppm || null);
  }
  
  // Trim data
  state.chartData[source].datasets.forEach(dataset => {
    if (dataset.data.length > maxPoints) {
      dataset.data.shift();
    }
  });
}

function updateChart() {
  const source = document.getElementById('graph-source').value;
  const range = parseInt(document.getElementById('graph-range').value);
  
  if (!state.chartData[source] || !state.chartData[source].labels) {
    chart.data.labels = [];
    chart.data.datasets = [];
    chart.update();
    return;
  }
  
  // Calculate how many data points to show based on range
  const totalPoints = state.chartData[source].labels.length;
  const pointsToShow = Math.min(totalPoints, Math.floor(range / 2)); // Assuming 2 second intervals
  
  const startIdx = Math.max(0, totalPoints - pointsToShow);
  
  chart.data.labels = state.chartData[source].labels.slice(startIdx);
  chart.data.datasets = state.chartData[source].datasets.map(ds => ({
    ...ds,
    data: ds.data.slice(startIdx)
  }));
  
  chart.update();
}

function clearChartData() {
  const source = document.getElementById('graph-source').value;
  state.chartData[source] = { labels: [], datasets: [] };
  updateChart();
  addLog('system', `Cleared ${source} chart data`);
}

// Logs
function initLogs() {
  document.getElementById('btn-clear-logs').addEventListener('click', clearLogs);
  document.getElementById('btn-export-logs').addEventListener('click', exportLogs);
  document.getElementById('log-filter').addEventListener('change', filterLogs);
}

function addLog(source, message) {
  const timestamp = new Date().toISOString();
  const logEntry = { timestamp, source, message };
  
  state.logs.push(logEntry);
  
  // Keep only last 1000 logs
  if (state.logs.length > 1000) {
    state.logs.shift();
  }
  
  displayLog(logEntry);
}

function displayLog(entry) {
  const filter = document.getElementById('log-filter').value;
  
  if (filter !== 'all' && filter !== entry.source) {
    return;
  }
  
  const container = document.getElementById('logs-container');
  const logDiv = document.createElement('div');
  logDiv.className = `log-entry ${entry.source}`;
  
  logDiv.innerHTML = `
    <span class="log-timestamp">${new Date(entry.timestamp).toLocaleString()}</span>
    <span class="log-source">${entry.source.toUpperCase()}</span>
    <span class="log-message">${entry.message}</span>
  `;
  
  container.appendChild(logDiv);
  container.scrollTop = container.scrollHeight;
}

function filterLogs() {
  const container = document.getElementById('logs-container');
  container.innerHTML = '';
  
  const filter = document.getElementById('log-filter').value;
  const filtered = filter === 'all' ? state.logs : state.logs.filter(log => log.source === filter);
  
  filtered.forEach(log => displayLog(log));
}

function clearLogs() {
  state.logs = [];
  document.getElementById('logs-container').innerHTML = '';
  addLog('system', 'Logs cleared');
}

function exportLogs() {
  const dataStr = JSON.stringify(state.logs, null, 2);
  const dataBlob = new Blob([dataStr], { type: 'application/json' });
  const url = URL.createObjectURL(dataBlob);
  
  const link = document.createElement('a');
  link.href = url;
  link.download = `scada-logs-${Date.now()}.json`;
  link.click();
  
  addLog('system', 'Logs exported');
}

// Alerts
function initAlerts() {
  document.getElementById('btn-clear-alerts').addEventListener('click', clearAlerts);
}

function addAlert(source, title, message, critical = false) {
  // Check if similar alert already exists in active alerts
  const exists = state.alerts.some(alert => 
    alert.source === source && alert.title === title && !alert.resolved
  );
  
  if (exists) {
    return; // Don't add duplicate active alerts
  }
  
  const alert = {
    id: Date.now(),
    timestamp: new Date().toISOString(),
    source,
    title,
    message,
    critical,
    resolved: false
  };
  
  state.alerts.unshift(alert);
  addLog('alert', `[${source.toUpperCase()}] ${title}: ${message}`);
  displayAlert(alert);
  
  // Auto-resolve after 30 seconds if not critical
  if (!critical) {
    setTimeout(() => resolveAlert(alert.id), 30000);
  }
}

function displayAlert(alert) {
  const container = document.getElementById('active-alerts');
  const alertDiv = document.createElement('div');
  alertDiv.className = 'alert-item';
  alertDiv.id = `alert-${alert.id}`;
  
  alertDiv.innerHTML = `
    <div class="alert-header">
      <span class="alert-title">${alert.title}</span>
      <span class="alert-time">${new Date(alert.timestamp).toLocaleString()}</span>
    </div>
    <div class="alert-message">${alert.message}</div>
    <span class="alert-source">${alert.source.toUpperCase()}</span>
  `;
  
  container.insertBefore(alertDiv, container.firstChild);
}

function resolveAlert(id) {
  const alertIndex = state.alerts.findIndex(a => a.id === id);
  if (alertIndex === -1) return;
  
  const alert = state.alerts[alertIndex];
  alert.resolved = true;
  
  // Move to history
  state.alertHistory.unshift(alert);
  state.alerts.splice(alertIndex, 1);
  
  // Update UI
  const alertEl = document.getElementById(`alert-${id}`);
  if (alertEl) {
    alertEl.remove();
  }
  
  // Display in history
  displayAlertHistory(alert);
}

function displayAlertHistory(alert) {
  const container = document.getElementById('alert-history');
  const alertDiv = document.createElement('div');
  alertDiv.className = 'alert-item resolved';
  
  alertDiv.innerHTML = `
    <div class="alert-header">
      <span class="alert-title">${alert.title}</span>
      <span class="alert-time">${new Date(alert.timestamp).toLocaleString()}</span>
    </div>
    <div class="alert-message">${alert.message}</div>
    <span class="alert-source">${alert.source.toUpperCase()}</span>
  `;
  
  container.insertBefore(alertDiv, container.firstChild);
  
  // Keep only last 50 in history
  while (container.children.length > 50) {
    container.removeChild(container.lastChild);
  }
}

function clearAlerts() {
  state.alerts.forEach(alert => {
    alert.resolved = true;
    state.alertHistory.unshift(alert);
  });
  
  state.alerts = [];
  document.getElementById('active-alerts').innerHTML = '';
  addLog('system', 'All alerts cleared');
}

// Settings
function initSettings() {
  document.getElementById('btn-save-settings').addEventListener('click', saveSettings);
  document.getElementById('btn-reset-settings').addEventListener('click', resetSettings);
  document.getElementById('btn-refresh-ports').addEventListener('click', refreshPorts);
}

function loadSettings() {
  // Load from localStorage if available
  const saved = localStorage.getItem('scada-settings');
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      state.settings = { ...state.settings, ...parsed };
    } catch (e) {
      console.error('Failed to load settings:', e);
    }
  }
  
  // Update UI
  document.getElementById('gs-port').value = state.settings.gsPort;
  
  // GS thresholds
  document.getElementById('thresh-gs-temp-max').value = state.settings.thresholds.gs.tempMax;
  document.getElementById('thresh-gs-temp-min').value = state.settings.thresholds.gs.tempMin;
  document.getElementById('thresh-gs-humidity-max').value = state.settings.thresholds.gs.humidityMax;
  document.getElementById('thresh-gs-soil-min').value = state.settings.thresholds.gs.soilMin;
  
  // Drone thresholds
  document.getElementById('thresh-pm1').value = state.settings.thresholds.drone.pm1;
  document.getElementById('thresh-pm25').value = state.settings.thresholds.drone.pm25;
  document.getElementById('thresh-pm4').value = state.settings.thresholds.drone.pm4;
  document.getElementById('thresh-pm10').value = state.settings.thresholds.drone.pm10;
  document.getElementById('thresh-co2').value = state.settings.thresholds.drone.co2;
  document.getElementById('thresh-co').value = state.settings.thresholds.drone.co;
  document.getElementById('thresh-no2').value = state.settings.thresholds.drone.no2;
  document.getElementById('thresh-so2').value = state.settings.thresholds.drone.so2;
  document.getElementById('thresh-nh3').value = state.settings.thresholds.drone.nh3;
  document.getElementById('thresh-o3').value = state.settings.thresholds.drone.o3;
}

function saveSettings() {
  state.settings.gsPort = document.getElementById('gs-port').value;
  state.settings.dronePort = document.getElementById('drone-port').value;
  
  // GS thresholds
  state.settings.thresholds.gs.tempMax = parseFloat(document.getElementById('thresh-gs-temp-max').value);
  state.settings.thresholds.gs.tempMin = parseFloat(document.getElementById('thresh-gs-temp-min').value);
  state.settings.thresholds.gs.humidityMax = parseFloat(document.getElementById('thresh-gs-humidity-max').value);
  state.settings.thresholds.gs.soilMin = parseFloat(document.getElementById('thresh-gs-soil-min').value);
  
  // Drone thresholds
  state.settings.thresholds.drone.pm1 = parseFloat(document.getElementById('thresh-pm1').value);
  state.settings.thresholds.drone.pm25 = parseFloat(document.getElementById('thresh-pm25').value);
  state.settings.thresholds.drone.pm4 = parseFloat(document.getElementById('thresh-pm4').value);
  state.settings.thresholds.drone.pm10 = parseFloat(document.getElementById('thresh-pm10').value);
  state.settings.thresholds.drone.co2 = parseFloat(document.getElementById('thresh-co2').value);
  state.settings.thresholds.drone.co = parseFloat(document.getElementById('thresh-co').value);
  state.settings.thresholds.drone.no2 = parseFloat(document.getElementById('thresh-no2').value);
  state.settings.thresholds.drone.so2 = parseFloat(document.getElementById('thresh-so2').value);
  state.settings.thresholds.drone.nh3 = parseFloat(document.getElementById('thresh-nh3').value);
  state.settings.thresholds.drone.o3 = parseFloat(document.getElementById('thresh-o3').value);
  
  localStorage.setItem('scada-settings', JSON.stringify(state.settings));
  addLog('system', 'Settings saved');
  alert('Settings saved successfully');
}

function resetSettings() {
  if (!confirm('Reset all settings to defaults?')) return;
  
  localStorage.removeItem('scada-settings');
  state.settings = {
    gsPort: 'COM3',
    dronePort: '',
    thresholds: {
      gs: { tempMax: 35, tempMin: 10, humidityMax: 80, soilMin: 20 },
      drone: { pm1: 50, pm25: 50, pm4: 100, pm10: 340, co2: 1000, co: 17, no2: 0.106, so2: 0.115, nh3: 0.604, o3: 0.1 }
    }
  };
  
  loadSettings();
  addLog('system', 'Settings reset to defaults');
  alert('Settings reset to defaults');
}

async function refreshPorts() {
  try {
    const ports = await window.electronAPI.listPorts();
    const select = document.getElementById('drone-port');
    select.innerHTML = '<option value="">Select Port...</option>';
    
    ports.forEach(port => {
      const option = document.createElement('option');
      option.value = port.path;
      option.textContent = `${port.path} (${port.manufacturer})`;
      select.appendChild(option);
    });
    
    addLog('system', `Found ${ports.length} serial ports`);
  } catch (error) {
    addLog('error', `Failed to list ports: ${error.message}`);
  }
}

function updateUI() {
  updateConnectionUI();
  updateDashboard();
  
  // Update every second
  setInterval(() => {
    if (state.gs.connected || state.drone.connected) {
      // UI is already updated on data receive
    }
  }, 1000);
}