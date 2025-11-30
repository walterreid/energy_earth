import { Segment } from './game.types';

export interface WorldData {
  worldId: string;
  name: string;
  description: string;
  difficulty: number;
  startingResources: {
    money: number;
    researchPoints: number;
  };
  victoryConditions: {
    poweredBuildings: number;
    maxPollution: number;
    timeLimit: number | null; // Optional: seconds (null = no limit)
  };
  initialPlanet: {
    segments: Segment[];
  };
  unlockedTech: string[];
  tutorialSteps?: Array<{
    trigger: string;
    message: string;
    highlightSegment?: number;
  }>;
}

