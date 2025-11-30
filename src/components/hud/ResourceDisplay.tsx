import { useGameState } from '../../context/GameStateContext';

export default function ResourceDisplay() {
  const { state } = useGameState();

  const formatMoney = (amount: number): string => {
    return `$${Math.floor(amount).toLocaleString()}`;
  };

  const formatPollution = (amount: number): string => {
    return amount.toFixed(1);
  };

  return (
    <div style={{
      position: 'absolute',
      top: 10,
      left: 10,
      display: 'flex',
      gap: '20px',
      alignItems: 'center',
      background: 'rgba(0, 0, 0, 0.7)',
      padding: '10px 20px',
      borderRadius: '8px',
      color: '#fff',
      fontFamily: 'Arial, sans-serif',
      fontSize: '16px',
      zIndex: 1000,
    }}>
      <span>💰 {formatMoney(state.resources.money)}</span>
      <span>⚡ {state.resources.power.generated}/{state.resources.power.consumed}</span>
      <span>☠️ {formatPollution(state.resources.pollution)}</span>
      <span>🔬 {Math.floor(state.resources.researchPoints)}</span>
    </div>
  );
}
