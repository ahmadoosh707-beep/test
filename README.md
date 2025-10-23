# SCADA Monitoring System

A comprehensive SCADA (Supervisory Control and Data Acquisition) system for monitoring both a ground station and a drone in real-time. Built with Electron, Node.js, and Chart.js.

## Features

### 🎯 Core Functionality
- **Dual Device Monitoring**: Monitor both ground station and drone simultaneously
- **Independent Connection Control**: Connect/disconnect each device independently
- **Robust Error Handling**: Application never crashes - handles null data, connection losses, and errors gracefully
- **Real-time Updates**: Live data display with automatic refresh

### 📊 Dashboard
- Ground Station metrics: Temperature, Humidity, Soil Moisture, Flame Detection
- Drone environmental: Temperature, Spray Status
- Particulate Matter (PM): PM1.0, PM2.5, PM4.0, PM10.0
- Gas Sensors: CO₂, CO, NO₂, SO₂, NH₃, O₃
- Visual risk indicators (Normal/Risk) for all metrics

### 📈 Graphs
- Real-time charting with Chart.js
- Selectable data source (GS or Drone)
- Adjustable time range (1, 5, 10, 30 minutes)
- Multiple metrics per source
- Clear data functionality

### 📋 Logs
- Complete system logging
- Timestamped entries with source identification
- Filter by source (All, GS, Drone, Error, Alert)
- Export logs to JSON
- Automatic log rotation (keeps last 1000 entries)

### 🔔 Alerts
- User-configurable threshold alerts
- Active alerts and alert history
- Auto-resolve for non-critical alerts (30s)
- Critical alerts (e.g., flame detection) require manual resolution
- Alert details with timestamp and source

### ⚙️ Settings
- Connection port configuration
- Customizable alert thresholds for all metrics
- Ground Station thresholds:
  - Temperature (min/max)
  - Humidity (max)
  - Soil moisture (min)
- Drone thresholds:
  - All PM levels
  - All gas sensors
- Save/Reset functionality with localStorage persistence

## Installation

### Prerequisites
- Node.js (v16 or higher)
- npm or yarn
- Windows OS (for Bluetooth/Serial communication)

### Setup Steps

1. **Clone or create project directory**
```bash
mkdir scada-system
cd scada-system
```

2. **Create the following files:**
   - `main.js` (Electron main process)
   - `preload.js` (IPC bridge)
   - `index.html` (Main HTML)
   - `styles.css` (Styles)
   - `renderer.js` (Frontend logic)
   - `package.json` (Dependencies)

3. **Install dependencies**
```bash
npm install
```

4. **Connect your devices:**
   - Ground Station: Connect to COM3 (or configure in settings)
   - Drone: Pair Bluetooth device, note the COM port

5. **Run the application**
```bash
npm start
```

## Hardware Configuration

### Ground Station (COM3 @ 9600 baud)
**Sensors:**
- DHT11: Temperature & Humidity (Pin 2)
- Soil Moisture: Analog (Pin A0)
- Flame Sensor: Digital (Pin 3)

**Output Format:** JSON
```json
{
  "temperature_c": 25.5,
  "humidity_pct": 60.2,
  "soil_pct": 45.0,
  "flame": 1
}
```

### Drone (Bluetooth @ 9600 baud)
**Sensors:**
- MH-Z19B: CO₂ & Temperature
- SPS30: Particulate Matter (PM1.0, PM2.5, PM4.0, PM10.0)
- MQ-7: CO
- MiCS-2714: NO₂
- 2SH12: SO₂
- MQ-137: NH₃
- MQ-131: O₃

**Output Format:** Text lines
```
Temperature: 26.5 °C
PM2.5: 35.2 µg/m³ - N
CO2: 450 ppm - N
Spraying is on
```

## Usage Guide

### Initial Setup
1. Launch the application
2. Go to Settings page
3. Configure ports if different from defaults
4. Adjust alert thresholds as needed
5. Save settings

### Connecting Devices
1. Click "Connect GS" to connect Ground Station (COM3)
2. Select Drone port from dropdown, click "Connect Drone"
3. Monitor connection status in the header
4. Disconnect anytime using respective disconnect buttons

### Monitoring
- **Dashboard**: Real-time metrics with risk indicators
- **Graphs**: Visual trends over time
- **Logs**: Detailed system logs and data history
- **Alerts**: Active warnings and alert history

### Data Export
- **Logs**: Click "Export Logs" to save as JSON file
- **Settings**: Automatically saved to localStorage

## Troubleshooting

### Device Not Connecting
- Verify correct COM port in Settings
- Ensure device is powered and connected
- Check Windows Device Manager for port conflicts
- Restart application

### No Data Displayed
- Verify connection status shows "Connected"
- Check logs for error messages
- Ensure devices are transmitting data
- Verify baud rate (9600) matches hardware

### Application Crashes
- This application is designed to never crash
- All errors are caught and logged
- If crash occurs, please report with logs

### Bluetooth Connection Issues
- Pair device in Windows Bluetooth settings first
- Note the assigned COM port (e.g., COM5)
- Select correct port in Settings
- Some Bluetooth adapters may require driver updates

## Architecture

### Technology Stack
- **Electron**: Desktop application framework
- **Node.js**: Backend/main process
- **SerialPort**: Serial communication
- **Chart.js**: Real-time graphing
- **Vanilla JavaScript**: Frontend (no framework dependencies)

### File Structure
```
scada-system/
├── main.js           # Electron main process, serial handling
├── preload.js        # IPC bridge (security)
├── renderer.js       # Frontend logic, UI updates
├── index.html        # Main application layout
├── styles.css        # UI styling
└── package.json      # Dependencies and scripts
```

### Data Flow
1. Hardware → Serial/Bluetooth → SerialPort library
2. SerialPort → Main Process → Parser
3. Parser → IPC → Renderer Process
4. Renderer → UI Update, Logging, Alerts, Charts

## Safety Features

- **Null-safe operations**: All data access protected
- **Connection monitoring**: Auto-detect disconnections
- **Error recovery**: Continues operation despite errors
- **Data validation**: Validates all incoming data
- **Independent operation**: Each device operates independently
- **Graceful degradation**: Shows "no connection" when offline

## Customization

### Adding New Sensors
1. Update Arduino code to output new sensor data
2. Modify `parseDroneData()` or handle GS JSON in `main.js`
3. Add display elements to `index.html`
4. Update `updateDashboard()` in `renderer.js`
5. Add threshold settings if needed

### Changing Alert Thresholds
- Use Settings page for runtime changes
- Or modify defaults in `renderer.js` state initialization

### Styling
- Edit `styles.css` for visual customization
- Color scheme, fonts, layout all configurable

## License

MIT License - Feel free to modify and distribute

## Support

For issues, questions, or contributions:
- Check logs for detailed error messages
- Verify hardware connections and configurations
- Review console output (`Ctrl+Shift+I` for DevTools)

## Future Enhancements

- [ ] Database integration for long-term storage
- [ ] Remote monitoring via web interface
- [ ] Email/SMS alert notifications
- [ ] Data analysis and reporting tools
- [ ] Multi-device support (multiple drones)
- [ ] CSV data export
- [ ] Custom alert sound notifications