import React, { createContext, useContext, useReducer, ReactNode, useEffect, useState } from 'react';
import { GameState, GameAction, Segment } from '../types/game.types';
import { gameReducer } from './gameReducer';
import { loadBuildingsCache } from '../utils/buildingCache';
import { GAME_CONFIG } from '../game/config/gameConfig';

const initialState: GameState = {
  meta: {
    planetName: '',
    gameTime: 0,
    timeSpeed: 1,
    isPaused: false,
    currentView: 'circle',
    selectedSegment: null,
  },
  resources: {
    money: 0,
    power: { generated: 0, consumed: 0 },
    pollution: 0,
    researchPoints: 0,
  },
  planet: {
    segments: [],
    rotation: 0,
    zoom: 1,
  },
  tech: {
    unlockedIds: [],
    modifiers: {},
  },
  ui: {
    showBuildMenu: false,
    showTechTree: false,
  },
};

interface GameStateContextType {
  state: GameState;
  dispatch: React.Dispatch<GameAction>;
}

const GameStateContext = createContext<GameStateContextType | undefined>(undefined);

export function GameStateProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(gameReducer, initialState);
  const [isInitialized, setIsInitialized] = useState(false);

  // Load tutorial world data and initialize state
  useEffect(() => {
    if (isInitialized) return;

    const loadWorldData = async () => {
      try {
        // Load buildings cache first
        await loadBuildingsCache();
        
        const response = await fetch('/data/worlds/tutorial.json');
        const worldData = await response.json();

        // Process segments from world data
        const segments: Segment[] = worldData.initialPlanet.segments.map((seg: any) => ({
          id: seg.id,
          type: seg.building ? 'built' : seg.type,
          treeVariant: seg.treeVariant,
          rockType: seg.rockType,
          building: seg.building,
          subsurface: seg.subsurface || { type: null, fuelRemaining: 0 },
          pollution: seg.pollution || 0,
        }));

        // Fill remaining segments with forest (up to NUM_SEGMENTS total)
        while (segments.length < GAME_CONFIG.NUM_SEGMENTS) {
          const id = segments.length;
          segments.push({
            id,
            type: 'forest',
            subsurface: {
              type: null,
              fuelRemaining: 0,
            },
            pollution: 0,
          });
        }

        // Initialize game state with world data
        dispatch({
          type: 'START_NEW_GAME',
          worldId: worldData.worldId,
          planetName: worldData.name,
          segments,
          startingResources: worldData.startingResources,
          unlockedTech: worldData.unlockedTech || [],
        });

        setIsInitialized(true);

        // Emit state initialized event for Phaser
        if (window.gameEvents) {
          window.gameEvents.emit('state:initialized', {
            segments,
            resources: worldData.startingResources,
            unlockedTech: worldData.unlockedTech || [],
          });
        }
      } catch (error) {
        console.error('Failed to load world data:', error);
      }
    };

    loadWorldData();
  }, [isInitialized]);

  // Listen for Phaser events
  useEffect(() => {
    const handleSegmentClicked = (segmentId: number) => {
      dispatch({ type: 'SELECT_SEGMENT', id: segmentId });
    };

    const handleViewChanged = (view: 'circle' | 'arc') => {
      dispatch({ type: 'SET_VIEW', view });
    };

    const handleSegmentSelected = (segmentId: number) => {
      dispatch({ type: 'SELECT_SEGMENT', id: segmentId });
    };

    const handleGameTick = (deltaTime: number) => {
      // Only process if not paused
      if (!state.meta.isPaused) {
        dispatch({ type: 'ECONOMIC_TICK', deltaTime });
      }
    };

    if (window.gameEvents) {
      window.gameEvents.on('segment:clicked', handleSegmentClicked);
      window.gameEvents.on('view:changed', handleViewChanged);
      window.gameEvents.on('segment:selected', handleSegmentSelected);
      window.gameEvents.on('game:tick', handleGameTick);
      
      return () => {
        window.gameEvents.off('segment:clicked', handleSegmentClicked);
        window.gameEvents.off('view:changed', handleViewChanged);
        window.gameEvents.off('segment:selected', handleSegmentSelected);
        window.gameEvents.off('game:tick', handleGameTick);
      };
    }
  }, [state.meta.isPaused]);

  // Emit planet:changed event when segments update
  useEffect(() => {
    if (isInitialized && window.gameEvents) {
      window.gameEvents.emit('planet:changed', state.planet.segments);
    }
  }, [state.planet.segments, isInitialized]);

  return (
    <GameStateContext.Provider value={{ state, dispatch }}>
      {children}
    </GameStateContext.Provider>
  );
}

export function useGameState() {
  const context = useContext(GameStateContext);
  if (context === undefined) {
    throw new Error('useGameState must be used within a GameStateProvider');
  }
  return context;
}

