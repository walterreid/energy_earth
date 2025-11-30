import { useGameState } from '../../context/GameStateContext';

export default function TimeControls() {
  const { state, dispatch } = useGameState();

  const handlePause = () => {
    dispatch({ type: 'SET_PAUSED', paused: !state.meta.isPaused });
  };

  const handleSpeedChange = (speed: 1 | 2 | 5) => {
    dispatch({ type: 'SET_TIME_SPEED', speed });
  };

  return (
    <div style={{
      position: 'absolute',
      bottom: 10,
      left: 10,
      display: 'flex',
      gap: '10px',
      alignItems: 'center',
      background: 'rgba(0, 0, 0, 0.7)',
      padding: '10px',
      borderRadius: '8px',
      zIndex: 1000,
    }}>
      <button
        onClick={handlePause}
        style={{
          padding: '8px 16px',
          background: state.meta.isPaused ? '#4CAF50' : '#f44336',
          color: '#fff',
          border: 'none',
          borderRadius: '4px',
          cursor: 'pointer',
          fontSize: '14px',
          fontWeight: 'bold',
        }}
      >
        {state.meta.isPaused ? '▶' : '⏸'}
      </button>
      <button
        onClick={() => handleSpeedChange(1)}
        style={{
          padding: '8px 16px',
          background: state.meta.timeSpeed === 1 ? '#2196F3' : '#555',
          color: '#fff',
          border: 'none',
          borderRadius: '4px',
          cursor: 'pointer',
          fontSize: '14px',
          fontWeight: 'bold',
        }}
      >
        1x
      </button>
      <button
        onClick={() => handleSpeedChange(2)}
        style={{
          padding: '8px 16px',
          background: state.meta.timeSpeed === 2 ? '#2196F3' : '#555',
          color: '#fff',
          border: 'none',
          borderRadius: '4px',
          cursor: 'pointer',
          fontSize: '14px',
          fontWeight: 'bold',
        }}
      >
        2x
      </button>
      <button
        onClick={() => handleSpeedChange(5)}
        style={{
          padding: '8px 16px',
          background: state.meta.timeSpeed === 5 ? '#2196F3' : '#555',
          color: '#fff',
          border: 'none',
          borderRadius: '4px',
          cursor: 'pointer',
          fontSize: '14px',
          fontWeight: 'bold',
        }}
      >
        5x
      </button>
    </div>
  );
}
