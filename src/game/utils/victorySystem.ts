import { GameState } from '../../types/game.types';

interface VictoryConditions {
  poweredBuildings: number;
  maxPollution: number;
  timeLimit?: number | null;
}

interface VictoryResult {
  victory: boolean;
  poweredBuildings: number;
  pollution: number;
}

/**
 * Check if victory conditions are met
 */
export function checkVictoryConditions(
  state: GameState,
  victoryConditions: VictoryConditions
): VictoryResult {
  // Count current powered buildings
  let poweredBuildings = 0;
  state.planet.segments.forEach(seg => {
    if (seg.building && seg.building.powered && !seg.building.type.includes('power')) {
      poweredBuildings++;
    }
  });

  // Get total planet pollution
  const totalPollution = state.resources.pollution;

  // Check victory conditions
  const victory = 
    poweredBuildings >= victoryConditions.poweredBuildings &&
    totalPollution <= victoryConditions.maxPollution;

  return {
    victory,
    poweredBuildings,
    pollution: totalPollution,
  };
}

