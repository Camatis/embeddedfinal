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
        
        // Process ESP32 data
        const esp32Data = new ESP32Data({
          deviceId: data.deviceId,
          sizeDetected: getSizeLabel(data.lastDetectedSize),
          sensorReadings: {
            small: data.sensors.small === 0,  // LOW (0) means detected
            medium: data.sensors.medium === 0,
            large: data.sensors.large === 0
          },
          motorStatus: {
            small: data.motors ? data.motors.small : false,
            medium: data.motors ? data.motors.medium : false,
            large: data.motors ? data.motors.large : false
          },
          ledStatus: data.ledStatus || false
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