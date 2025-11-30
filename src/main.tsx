import React from 'react';
import ReactDOM from 'react-dom/client';
import { EventEmitter } from 'eventemitter3';
import App from './App';
import './styles/global.css';

// Initialize global EventEmitter bridge for Phaser ↔ React communication
window.gameEvents = new EventEmitter();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

