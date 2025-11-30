import { useState, useEffect } from 'react';
import { useGameState } from '../../context/GameStateContext';
import PhaserGame from '../../game/PhaserGame';
import ZoomControls from '../hud/ZoomControls';
import { DebugToggle } from '../hud/DebugToggle';
import ResourceDisplay from '../hud/ResourceDisplay';
import TimeDisplay from '../hud/TimeDisplay';
import TimeControls from '../hud/TimeControls';
import { SegmentDetailPanel } from '../panels/SegmentDetailPanel';
import { BuildMenuPanel } from '../panels/BuildMenuPanel';
import VictoryScreen from './VictoryScreen';
import PauseMenu from './PauseMenu';
import TechTreeOverlay from '../panels/TechTreeOverlay';
import { useSaveLoad } from '../../hooks/useSaveLoad';
import ToastNotification from '../shared/ToastNotification';
import { useToast } from '../../hooks/useToast';

export default function MainMenu() {
  const [showGame, setShowGame] = useState(false);
  const [showBuildMenu, setShowBuildMenu] = useState(false);
  const [showVictory, setShowVictory] = useState(false);
  const [victoryData, setVictoryData] = useState<{ poweredBuildings: number; pollution: number } | null>(null);
  const { state, dispatch } = useGameState();
  const { loadGame, hasSave } = useSaveLoad();
  const { toasts, showToast, removeToast } = useToast();

  const handleNewGame = () => {
    setShowGame(true);
  };

  // Panel visibility is controlled by selectedSegment state

  const handleHarvest = (segmentId: number) => {
    dispatch({ type: 'HARVEST_SEGMENT', id: segmentId });
  };

  const handleBuild = () => {
    setShowBuildMenu(true);
  };

  const handleBuildSelect = (segmentId: number, buildingType: string) => {
    dispatch({ type: 'BUILD_SEGMENT', segmentId, buildingType });
    setShowBuildMenu(false);
  };

  const handleDemolish = (segmentId: number) => {
    dispatch({ type: 'DEMOLISH_SEGMENT', id: segmentId });
  };

  const handleClosePanel = () => {
    dispatch({ type: 'SELECT_SEGMENT', id: null });
    setShowBuildMenu(false);
  };

  // Listen for victory event
  useEffect(() => {
    const handleVictory = (data: { poweredBuildings: number; pollution: number }) => {
      setVictoryData(data);
      setShowVictory(true);
    };

    if (window.gameEvents) {
      window.gameEvents.on('victory:achieved', handleVictory);
      return () => {
        window.gameEvents.off('victory:achieved', handleVictory);
      };
    }
  }, []);

  // Listen for toast events (deferred to avoid render-phase updates)
  useEffect(() => {
    const handleToast = (data: { message: string; type: 'success' | 'error' | 'info' }) => {
      // Defer state update to avoid render-phase updates
      setTimeout(() => {
        showToast(data.message, data.type);
      }, 0);
    };

    if (window.gameEvents) {
      window.gameEvents.on('toast:show', handleToast);
      return () => {
        window.gameEvents.off('toast:show', handleToast);
      };
    }
  }, [showToast]);

  const handlePlayAgain = () => {
    setShowVictory(false);
    setVictoryData(null);
    // Reset game state
    window.location.reload();
  };

  const handleMainMenu = () => {
    setShowGame(false);
    setShowVictory(false);
    setVictoryData(null);
  };

  const handleContinue = () => {
    const savedState = loadGame();
    if (savedState) {
      dispatch({ type: 'LOAD_GAME', gameState: savedState });
      setShowGame(true);
    }
  };

  if (showGame) {
    return (
      <div style={{ width: '100vw', height: '100vh', position: 'relative' }}>
        <PhaserGame />
        {/* HUD Components */}
        <ResourceDisplay />
        <TimeDisplay />
        <TimeControls />
        
        {/* Zoom Controls */}
        <ZoomControls />
        
        {/* Debug Toggle */}
        <DebugToggle />
        
        {/* Segment Detail Panel */}
        {!showBuildMenu && state.meta.selectedSegment !== null && (
          <SegmentDetailPanel
            segmentId={state.meta.selectedSegment}
            onClose={handleClosePanel}
            onHarvest={handleHarvest}
            onBuild={handleBuild}
            onDemolish={handleDemolish}
          />
        )}
        
        {/* Build Menu Panel */}
        {showBuildMenu && state.meta.selectedSegment !== null && (
          <BuildMenuPanel
            segmentId={state.meta.selectedSegment}
            onClose={handleClosePanel}
            onBuildSelect={handleBuildSelect}
          />
        )}
        
        {/* Victory Screen */}
        {showVictory && victoryData && (
          <VictoryScreen
            poweredBuildings={victoryData.poweredBuildings}
            pollution={victoryData.pollution}
            onPlayAgain={handlePlayAgain}
            onMainMenu={handleMainMenu}
          />
        )}
        
        {/* Pause Menu */}
        {state.meta.isPaused && (
          <PauseMenu
            onResume={() => dispatch({ type: 'SET_PAUSED', paused: false })}
            onMainMenu={handleMainMenu}
            onResearch={() => dispatch({ type: 'TOGGLE_TECH_TREE' })}
          />
        )}
        
        {/* Tech Tree Overlay */}
        {state.ui.showTechTree && (
          <TechTreeOverlay onClose={() => dispatch({ type: 'TOGGLE_TECH_TREE' })} />
        )}
        
        {/* Toast Notifications */}
        {toasts.map(toast => (
          <ToastNotification
            key={toast.id}
            message={toast.message}
            type={toast.type}
            duration={toast.duration}
            onClose={() => removeToast(toast.id)}
          />
        ))}
      </div>
    );
  }

  return (
    <div
      style={{
        width: '100vw',
        height: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#1a1a2e',
        color: '#ffffff',
      }}
    >
      <h1 style={{ fontSize: '48px', marginBottom: '40px' }}>POWER PLANETS</h1>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
        <button
          onClick={handleNewGame}
          style={{
            padding: '15px 30px',
            fontSize: '20px',
            backgroundColor: '#0f3460',
            color: '#ffffff',
            border: '2px solid #16213e',
            borderRadius: '8px',
            cursor: 'pointer',
            transition: 'background-color 0.3s',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.backgroundColor = '#16213e';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.backgroundColor = '#0f3460';
          }}
        >
          New Game
        </button>
        {hasSave() && (
          <button
            onClick={handleContinue}
            style={{
              padding: '15px 30px',
              fontSize: '20px',
              backgroundColor: '#0f3460',
              color: '#ffffff',
              border: '2px solid #16213e',
              borderRadius: '8px',
              cursor: 'pointer',
              transition: 'background-color 0.3s',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = '#16213e';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = '#0f3460';
            }}
          >
            Continue
          </button>
        )}
      </div>
    </div>
  );
}

