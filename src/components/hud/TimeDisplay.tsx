import { useGameState } from '../../context/GameStateContext';

export default function TimeDisplay() {
  const { state } = useGameState();

  const formatTime = (seconds: number): string => {
    const minutes = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div style={{
      position: 'absolute',
      top: 10,
      left: '50%',
      transform: 'translateX(-50%)',
      background: 'rgba(0, 0, 0, 0.7)',
      padding: '10px 20px',
      borderRadius: '8px',
      color: '#fff',
      fontFamily: 'Arial, sans-serif',
      fontSize: '16px',
      zIndex: 1000,
    }}>
      ⏱️ {formatTime(state.meta.gameTime)}
    </div>
  );
}
