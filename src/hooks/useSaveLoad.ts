import { GameState } from '../types/game.types';

interface SaveData {
  saveVersion: string;
  timestamp: string;
  worldId?: string;
  planetName?: string;
  gameState: GameState;
}

const SAVE_KEY = 'powerPlanetsSave';
const SAVE_VERSION = '2.0';

export function useSaveLoad() {
  const saveGame = (state: GameState): boolean => {
    try {
      const saveData: SaveData = {
        saveVersion: SAVE_VERSION,
        timestamp: new Date().toISOString(),
        worldId: state.meta.planetName ? 'tutorial' : undefined,
        planetName: state.meta.planetName,
        gameState: state,
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(saveData));
      return true;
    } catch (error) {
      console.error('Failed to save game:', error);
      return false;
    }
  };

  const loadGame = (): GameState | null => {
    try {
      const data = localStorage.getItem(SAVE_KEY);
      if (!data) return null;
      
      const saveData: SaveData = JSON.parse(data);
      
      // Validate save version
      if (saveData.saveVersion !== SAVE_VERSION) {
        console.warn(`Save version mismatch: ${saveData.saveVersion} vs ${SAVE_VERSION}`);
        // Could implement migration logic here
      }
      
      return saveData.gameState;
    } catch (error) {
      console.error('Failed to load game:', error);
      return null;
    }
  };

  const hasSave = (): boolean => {
    return localStorage.getItem(SAVE_KEY) !== null;
  };

  return { saveGame, loadGame, hasSave };
}
