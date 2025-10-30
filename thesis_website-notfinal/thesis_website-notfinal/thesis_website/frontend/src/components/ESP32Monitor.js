import React, { useState, useEffect } from 'react';
import './ESP32Monitor.css';

function ESP32Monitor() {
  const [sensorData, setSensorData] = useState({
    temperature: null,
    humidity: null
  });
  const [connectionStatus, setConnectionStatus] = useState('Disconnected');
  const [ws, setWs] = useState(null);

  useEffect(() => {
    let reconnectTimer;
    const connectWebSocket = () => {
      const websocket = new WebSocket('ws://192.168.1.176:81');

      websocket.onopen = () => {
        setConnectionStatus('Connected');
        console.log('WebSocket Connected');
      };

      websocket.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          setSensorData({
            temperature: data.temperature,
            humidity: data.humidity
          });
        } catch (error) {
          console.error('Error parsing WebSocket message:', error);
        }
      };

      websocket.onclose = () => {
        setConnectionStatus('Disconnected');
        console.log('WebSocket Disconnected - Attempting to reconnect...');
        // Attempt to reconnect after 5 seconds
        reconnectTimer = setTimeout(connectWebSocket, 5000);
      };

      websocket.onerror = (error) => {
        console.error('WebSocket Error:', error);
      };

      setWs(websocket);
    };

    connectWebSocket();

    return () => {
      if (ws) {
        ws.close();
      }
      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
      }
    };
  }, []);

  return (
    <div className="esp32-monitor">
      <h2>ESP32 Sensor Monitor</h2>
      <div className="connection-status">
        Status: <span className={connectionStatus.toLowerCase()}>{connectionStatus}</span>
      </div>
      <div className="sensor-readings">
        <div className="reading">
          <h3>Temperature</h3>
          <p>{sensorData.temperature !== null ? `${sensorData.temperature}°C` : 'N/A'}</p>
        </div>
        <div className="reading">
          <h3>Humidity</h3>
          <p>{sensorData.humidity !== null ? `${sensorData.humidity}%` : 'N/A'}</p>
        </div>
      </div>
    </div>
  );
}

export default ESP32Monitor;