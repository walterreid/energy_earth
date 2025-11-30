import './VictoryScreen.css';

interface VictoryScreenProps {
  poweredBuildings: number;
  pollution: number;
  onPlayAgain: () => void;
  onMainMenu: () => void;
}

export default function VictoryScreen({
  poweredBuildings,
  pollution,
  onPlayAgain,
  onMainMenu,
}: VictoryScreenProps) {
  return (
    <div className="victory-screen-overlay">
      <div className="victory-screen">
        <h1 className="victory-title">🎉 VICTORY! 🎉</h1>
        <div className="victory-message">
          <p>Congratulations! You powered <strong>{poweredBuildings}</strong> buildings</p>
          <p>with <strong>{pollution.toFixed(1)}</strong> pollution.</p>
        </div>
        <div className="victory-actions">
          <button className="victory-button" onClick={onPlayAgain}>
            Play Again
          </button>
          <button className="victory-button" onClick={onMainMenu}>
            Main Menu
          </button>
        </div>
      </div>
    </div>
  );
}

