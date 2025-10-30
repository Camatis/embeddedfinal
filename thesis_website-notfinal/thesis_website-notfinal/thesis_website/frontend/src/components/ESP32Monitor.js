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
    const websocket = new WebSocket('ws://localhost:5000');

    websocket.onopen = () => {
      setConnectionStatus('Connected');
    };

    websocket.onmessage = (event) => {
      const data = JSON.parse(event.data);
      setSensorData({
        temperature: data.temperature,
        humidity: data.humidity
      });
    };

    websocket.onclose = () => {
      setConnectionStatus('Disconnected');
    };

    setWs(websocket);

    return () => {
      websocket.close();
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