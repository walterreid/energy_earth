import { useGameState } from '../../context/GameStateContext';

export default function ZoomControls() {
  const { state } = useGameState();

  const handleZoomOut = () => {
    if (window.gameEvents && state.meta.currentView === 'arc') {
      window.gameEvents.emit('zoom:out');
    }
  };

  if (state.meta.currentView === 'circle') {
    return null; // No zoom controls in circle view
  }

  return (
    <button
      onClick={handleZoomOut}
      style={{
        position: 'absolute',
        bottom: '20px',
        left: '50%',
        padding: '10px 20px',
        backgroundColor: '#0f3460',
        color: '#ffffff',
        border: '2px solid #16213e',
        borderRadius: '8px',
        cursor: 'pointer',
        fontSize: '16px',
        fontFamily: 'monospace',
        zIndex: 1000,
        transition: 'background-color 0.3s',
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.backgroundColor = '#16213e';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.backgroundColor = '#0f3460';
      }}
    >
      Zoom Out
    </button>
  );
}
