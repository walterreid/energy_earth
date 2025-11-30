import { useState } from 'react';
import './DebugToggle.css';

export function DebugToggle() {
  const [debugEnabled, setDebugEnabled] = useState(false);

  const handleToggle = () => {
    const newState = !debugEnabled;
    setDebugEnabled(newState);
    
    // Emit event for Phaser to toggle debug lines
    // Use setTimeout to ensure Phaser scene is ready
    setTimeout(() => {
      if (window.gameEvents) {
        window.gameEvents.emit('debug:toggle', newState);
      }
    }, 0);
  };

  return (
    <div className="debug-toggle">
      <button
        className={`debug-button ${debugEnabled ? 'active' : ''}`}
        onClick={handleToggle}
        title="Toggle segment debug lines"
      >
        🐛 Debug
      </button>
    </div>
  );
}

