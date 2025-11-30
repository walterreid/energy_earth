import { useGameState } from '../../context/GameStateContext';
import { useSaveLoad } from '../../hooks/useSaveLoad';
import './PauseMenu.css';

interface PauseMenuProps {
  onResume: () => void;
  onMainMenu: () => void;
  onResearch: () => void;
}

export default function PauseMenu({ onResume, onMainMenu, onResearch }: PauseMenuProps) {
  const { state } = useGameState();
  const { saveGame } = useSaveLoad();

  const handleSave = () => {
    const success = saveGame(state);
    if (success) {
      alert('Game saved successfully!');
    } else {
      alert('Failed to save game.');
    }
  };

  return (
    <div className="pause-menu-overlay">
      <div className="pause-menu">
        <h1>PAUSED</h1>
        <div className="pause-actions">
          <button className="pause-button" onClick={onResume}>
            Resume
          </button>
          <button className="pause-button" onClick={onResearch}>
            Research
          </button>
          <button className="pause-button" onClick={handleSave}>
            Save Game
          </button>
          <button className="pause-button" onClick={onMainMenu}>
            Main Menu
          </button>
        </div>
      </div>
    </div>
  );
}
