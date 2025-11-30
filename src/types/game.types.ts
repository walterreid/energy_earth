// Global game state structure
export interface GameState {
  meta: {
    planetName: string;
    gameTime: number; // Total seconds elapsed
    timeSpeed: 1 | 2 | 5; // Game speed multiplier
    isPaused: boolean;
    currentView: 'circle' | 'arc';
    selectedSegment: number | null;
  };
  resources: {
    money: number;
    power: { generated: number; consumed: number };
    pollution: number; // Total planet pollution
    researchPoints: number;
  };
  planet: {
    segments: Segment[];
    rotation: number; // 0-63
    zoom: number; // 0.5, 1, 2
  };
  tech: {
    unlockedIds: string[];
    modifiers?: {
      pollutionReduction?: number; // 0-1, e.g., 0.25 = 25% reduction
      powerEfficiency?: number; // 0-1, e.g., 0.20 = 20% reduction
    };
  };
  ui: {
    showBuildMenu: boolean;
    showTechTree: boolean;
  };
}

export interface Segment {
  id: number; // 0-63
  type: 'forest' | 'cleared' | 'built';
  
  // If forest
  treeVariant?: string; // 'oak_1', 'pine_1', etc.
  rockType?: string; // 'small', 'medium', 'large'
  
  // If built
  building?: {
    type: string; // Building ID from buildings.json
    primarySegment: number; // Lower ID of occupied segments
    occupiedSegments: number[]; // All segment IDs this building occupies
    powered: boolean;
    active: boolean; // For power plants: true if fuel available
    fuelRemaining?: number; // For power plants: remaining fuel
    timeBuilt: number; // Game time when built (seconds)
  };
  
  // Always present
  subsurface: {
    type: string | null; // Resource type ('coal_vein', 'oil_pocket', etc.)
    fuelRemaining: number; // Remaining fuel units (0 if no resource)
  };
  pollution: number; // Local pollution (no hard cap, but visual tiers)
}

export type GameAction =
  | { type: 'SELECT_SEGMENT'; id: number | null }
  | { type: 'SET_VIEW'; view: 'circle' | 'arc' }
  | { type: 'SET_PAUSED'; paused: boolean }
  | { type: 'SET_TIME_SPEED'; speed: 1 | 2 | 5 }
  | { type: 'UPDATE_GAME_TIME'; time: number }
  | { type: 'UPDATE_RESOURCES'; resources: Partial<GameState['resources']> }
  | { type: 'UPDATE_SEGMENT'; id: number; segment: Partial<Segment> }
  | { type: 'TOGGLE_BUILD_MENU' }
  | { type: 'TOGGLE_TECH_TREE' }
  | { type: 'UNLOCK_TECH'; techId: string }
  | { type: 'START_NEW_GAME'; worldId: string; planetName: string; segments: Segment[]; startingResources: { money: number; researchPoints: number }; unlockedTech: string[] }
  | { type: 'HARVEST_SEGMENT'; id: number }
  | { type: 'BUILD_SEGMENT'; segmentId: number; buildingType: string }
  | { type: 'DEMOLISH_SEGMENT'; id: number }
  | { type: 'ECONOMIC_TICK'; deltaTime: number }
  | { type: 'RESEARCH_TECH'; techId: string }
  | { type: 'LOAD_GAME'; gameState: GameState };

