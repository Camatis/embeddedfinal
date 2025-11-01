const WebSocket = require('ws');
const ESP32Data = require('./models/ESP32Data');

function setupWebSocket(server) {
  const wss = new WebSocket.Server({ server });

  wss.on('connection', (ws) => {
    console.log('New WebSocket connection');

    // Send initial system status
    sendSystemStatus(ws);

    ws.on('message', async (message) => {
      try {
        const data = JSON.parse(message);

        // Normalize incoming message formats - accept both the backend's own 'status' shape
        // and the ESP32 sketch flat shape { detectedSize, small, medium, large, ledStatus }
        let deviceId = data.deviceId || data.device_id || 'esp32';
        let lastDetectedSize = data.lastDetectedSize || data.detectedSize || data.lastDetected || 0;

        // Determine sensor booleans (true = detected)
        const sensorReadings = {
          small: false,
          medium: false,
          large: false
        };

        if (data.sensors) {
          // sensors may be numeric (0 = LOW = detected) or boolean
          sensorReadings.small = (typeof data.sensors.small === 'number') ? (data.sensors.small === 0) : !!data.sensors.small;
          sensorReadings.medium = (typeof data.sensors.medium === 'number') ? (data.sensors.medium === 0) : !!data.sensors.medium;
          sensorReadings.large = (typeof data.sensors.large === 'number') ? (data.sensors.large === 0) : !!data.sensors.large;
        } else {
          // flat properties from sketch: small/medium/large are booleans where true = detected
          if (typeof data.small !== 'undefined') sensorReadings.small = !!data.small;
          if (typeof data.medium !== 'undefined') sensorReadings.medium = !!data.medium;
          if (typeof data.large !== 'undefined') sensorReadings.large = !!data.large;
        }

        const motorStatus = {
          small: data.motors ? !!data.motors.small : false,
          medium: data.motors ? !!data.motors.medium : false,
          large: data.motors ? !!data.motors.large : false
        };

        const esp32Data = new ESP32Data({
          deviceId,
          sizeDetected: getSizeLabel(lastDetectedSize),
          sensorReadings,
          motorStatus,
          ledStatus: !!data.ledStatus
        });

        await esp32Data.save();

        // Broadcast updated status to all connected clients
        broadcastStatus(wss);
      } catch (err) {
        console.error('WebSocket error:', err);
      }
    });

    ws.on('close', () => {
      console.log('Client disconnected');
    });
  });

  return wss;
}

// Helper function to convert size number to label
function getSizeLabel(size) {
  switch(parseInt(size)) {
    case 1: return 'Small';
    case 2: return 'Medium';
    case 3: return 'Large';
    default: return 'Unknown';
  }
}

// Helper function to send system status
async function sendSystemStatus(ws) {
  try {
    const latestData = await ESP32Data.findOne().sort({ timestamp: -1 });
    if (latestData && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({
        type: 'status',
        data: latestData
      }));
    }
  } catch (err) {
    console.error('Error sending system status:', err);
  }
}

// Helper function to broadcast status to all clients
async function broadcastStatus(wss) {
  try {
    const latestData = await ESP32Data.findOne().sort({ timestamp: -1 });
    wss.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(JSON.stringify({
          type: 'status',
          data: latestData
        }));
      }
    });
  } catch (err) {
    console.error('Error broadcasting status:', err);
  }
}

module.exports = setupWebSocket;