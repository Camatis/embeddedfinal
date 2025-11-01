// frontend/src/components/Dashboard.js
import React, { useState, useEffect } from 'react';
import './Dashboard.css';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from 'recharts';

function Dashboard({ user, onLogout }) {
  const [sensorStates, setSensorStates] = useState({
    small: { status: 'Inactive', detecting: false },
    medium: { status: 'Inactive', detecting: false },
    large: { status: 'Inactive', detecting: false }
  });
  const [detectedSize, setDetectedSize] = useState('N/A');
  const [connectionStatus, setConnectionStatus] = useState('Disconnected');
  const [sortingStats, setSortingStats] = useState({
    small: 0,
    medium: 0,
    large: 0,
    total: 0
  });
  const [sortingHistory, setSortingHistory] = useState([]);
  


  useEffect(() => {
    // Create WebSocket connection
    // Use env var REACT_APP_WS_URL if provided, otherwise default to backend on port 5000
    const defaultHost = window.location.hostname || 'localhost';
    const wsUrl = process.env.REACT_APP_WS_URL || `ws://${defaultHost}:5000`;
    const ws = new WebSocket(wsUrl);
    
    ws.onopen = () => {
      console.log('Connected to ESP32');
      setConnectionStatus('Connected');
      setSensorStates(prev => ({
        small: { ...prev.small, status: 'Active' },
        medium: { ...prev.medium, status: 'Active' },
        large: { ...prev.large, status: 'Active' }
      }));
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);

        // If message is broadcasted status from backend: { type: 'status', data: {...} }
        const payload = msg.type === 'status' && msg.data ? msg.data : msg;

        // payload may either be the backend DB shape (sensorReadings.small) or the ESP sketch flat shape (small)
        const smallDetect = payload.sensorReadings ? !!payload.sensorReadings.small : !!payload.small;
        const mediumDetect = payload.sensorReadings ? !!payload.sensorReadings.medium : !!payload.medium;
        const largeDetect = payload.sensorReadings ? !!payload.sensorReadings.large : !!payload.large;

        // Update sensor states
        setSensorStates(prev => ({
          small: { ...prev.small, detecting: smallDetect },
          medium: { ...prev.medium, detecting: mediumDetect },
          large: { ...prev.large, detecting: largeDetect }
        }));

        // Determine detected size - payload may provide numeric detectedSize or string label
        let detected = 'N/A';
        const detectedSize = payload.detectedSize || payload.lastDetectedSize || payload.sizeDetected || payload.size || payload.sizeDetected;
        if (typeof detectedSize === 'number') {
          if (detectedSize === 1) detected = 'SMALL';
          else if (detectedSize === 2) detected = 'MEDIUM';
          else if (detectedSize === 3) detected = 'LARGE';
        } else if (typeof detectedSize === 'string') {
          detected = detectedSize;
        }

        setDetectedSize(detected);

        // Add to sorting history and stats when numeric code received
        if (typeof detectedSize === 'number' && detectedSize >= 1 && detectedSize <= 3) {
          const timestamp = new Date().toLocaleTimeString();
          setSortingHistory(prev => {
            const sizeLabel = detectedSize === 1 ? 'SMALL' : detectedSize === 2 ? 'MEDIUM' : 'LARGE';
            const newHistory = [...prev, { timestamp, size: sizeLabel }];
            return newHistory.slice(-100);
          });

          setSortingStats(prev => {
            const next = { ...prev };
            if (detectedSize === 1) next.small += 1;
            if (detectedSize === 2) next.medium += 1;
            if (detectedSize === 3) next.large += 1;
            next.total += 1;
            return next;
          });
        }
      } catch (error) {
        console.error('Error parsing WebSocket message:', error);
      }
    };

    ws.onclose = () => {
      console.log('Disconnected from ESP32');
      setSensorStates(prev => ({
        small: { ...prev.small, status: 'Inactive' },
        medium: { ...prev.medium, status: 'Inactive' },
        large: { ...prev.large, status: 'Inactive' }
      }));
    };

    // Cleanup on unmount
    return () => {
      ws.close();
    };
  }, []);

  return (
    <div className="dashboard">
      <header className="dashboard-header">
        <div className="header-content">
          <h1>Automated Carabao Mango Sorting System</h1>
          <div className="user-section">
            <span className="user-name">Welcome, {user.name}!</span>
            <button className="logout-button" onClick={onLogout}>
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="dashboard-main">
        <div className="welcome-card">
          <h2>Welcome to the Dashboard</h2>
          <p>You are successfully logged in to the Automated Carabao Mango Sorting System.</p>
          <div className="user-info">
            <p><strong>Name:</strong> {user.name}</p>
            <p><strong>Email:</strong> {user.email}</p>
          </div>
        </div>
      </main>
      <section className="sensor-status welcome-card">
        <h2>IR Sensor Status</h2>
        <div className="sensor-cards">
          {Object.entries(sensorStates).map(([size, state]) => (
            <div className={`sensor-card ${size}`} key={size}>
              <h3>{size.charAt(0).toUpperCase() + size.slice(1)} Mango Sensor</h3>
              <p>Status: <span className={state.status.toLowerCase()}>{state.status}</span></p>
              <p>
                Detection Status: 
                <span className={`serial-monitor ${state.detecting ? 'detecting' : 'not-detecting'}`}>
                  {state.detecting ? 'Detecting' : 'Not Detecting'}
                </span>
              </p>
            </div>
          ))}
        </div>
        <div className="size-card">
          <h3>Detected Mango Size</h3>
          <div className="size-display">{detectedSize}</div>
        </div>
      </section>

      <section className="statistics-section welcome-card">
        <h2>Sorting Statistics</h2>
        <div className="stats-cards">
          <div className="stats-card">
            <h3>Small Mangoes</h3>
            <p className="stats-count">{sortingStats.small}</p>
          </div>
          <div className="stats-card">
            <h3>Medium Mangoes</h3>
            <p className="stats-count">{sortingStats.medium}</p>
          </div>
          <div className="stats-card">
            <h3>Large Mangoes</h3>
            <p className="stats-count">{sortingStats.large}</p>
          </div>
          <div className="stats-card total">
            <h3>Total Sorted</h3>
            <p className="stats-count">{sortingStats.total}</p>
          </div>
        </div>

        <div className="sorting-history">
          <h3>Recent Sorting History</h3>
          <div className="history-list">
            {sortingHistory.slice(-10).reverse().map((entry, index) => (
              <div key={index} className="history-item">
                <span className="history-time">{entry.timestamp}</span>
                <span className={`history-size ${entry.size.toLowerCase()}`}>
                  {entry.size}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="sorting-chart">
          <h3>Sorting Distribution</h3>
          <LineChart width={600} height={300} data={sortingHistory.slice(-20)}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="timestamp" />
            <YAxis />
            <Tooltip />
            <Legend />
            <Line type="monotone" dataKey="size" stroke="#8884d8" />
          </LineChart>
        </div>
      </section>
    </div>
  );
}

export default Dashboard;