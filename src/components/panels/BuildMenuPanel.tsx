import { useState, useEffect } from 'react';
import { useGameState } from '../../context/GameStateContext';
import './BuildMenuPanel.css';

interface BuildingDefinition {
  id: string;
  name: string;
  category: string;
  cost: number;
  powerConsumption?: number;
  powerGeneration?: number;
  powerRange?: number;
  pollutionPerMinute: number;
  fuelType?: string | null;
  fuelConsumptionRate?: number;
  segmentsOccupied: number;
  image: string;
  requiresTech?: string | null;
}

interface BuildMenuPanelProps {
  segmentId: number | null;
  onClose: () => void;
  onBuildSelect: (segmentId: number, buildingType: string) => void;
}

export function BuildMenuPanel({
  segmentId,
  onClose,
  onBuildSelect,
}: BuildMenuPanelProps) {
  const { state } = useGameState();
  const [buildings, setBuildings] = useState<BuildingDefinition[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('residential');

  useEffect(() => {
    // Load buildings.json
    fetch('/data/buildings.json')
      .then(res => res.json())
      .then(data => {
        setBuildings(data.buildings || []);
      })
      .catch(err => {
        console.error('Failed to load buildings:', err);
      });
  }, []);

  if (segmentId === null) return null;

  const segment = state.planet.segments.find(s => s.id === segmentId);
  if (!segment || segment.type !== 'cleared') return null;

  const categories = ['residential', 'commercial', 'power'];
  const filteredBuildings = buildings.filter(b => {
    // Filter by category only - show all buildings including locked ones
    return b.category === selectedCategory;
  });

  const canAfford = (cost: number) => state.resources.money >= cost;

  const handleBuild = (buildingType: string) => {
    onBuildSelect(segmentId, buildingType);
  };

  const getFuelTypeName = (fuelType: string | null | undefined): string => {
    if (!fuelType) return 'None';
    const names: Record<string, string> = {
      coal: 'Coal',
      gas: 'Gas',
      oil: 'Oil',
      uranium: 'Uranium',
    };
    return names[fuelType] || fuelType;
  };

  return (
    <div className="build-menu-panel">
      <div className="panel-header">
        <h2>Build on Segment {segmentId}</h2>
        <button className="close-button" onClick={onClose}>×</button>
      </div>

      <div className="panel-content">
        {/* Category Tabs */}
        <div className="category-tabs">
          {categories.map(cat => (
            <button
              key={cat}
              className={`tab-button ${selectedCategory === cat ? 'active' : ''}`}
              onClick={() => setSelectedCategory(cat)}
            >
              {cat.charAt(0).toUpperCase() + cat.slice(1)}
            </button>
          ))}
        </div>

        {/* Building List */}
        <div className="building-list">
          {filteredBuildings.length === 0 ? (
            <p className="no-buildings">No buildings available in this category.</p>
          ) : (
            filteredBuildings.map(building => {
              const affordable = canAfford(building.cost);
              const isLocked = !!(building.requiresTech && !state.tech.unlockedIds.includes(building.requiresTech));

              return (
                <div
                  key={building.id}
                  className={`building-card ${!affordable ? 'disabled' : ''} ${isLocked ? 'locked' : ''}`}
                >
                  <div className="building-header">
                    <h3>{building.name}</h3>
                    {isLocked && <span className="locked-badge">🔒 Locked</span>}
                  </div>

                  <div className="building-stats">
                    {building.powerGeneration !== undefined && (
                      <div className="stat">
                        <span className="stat-label">⚡ Power:</span>
                        <span className="stat-value">{building.powerGeneration}</span>
                      </div>
                    )}
                    {building.powerConsumption !== undefined && (
                      <div className="stat">
                        <span className="stat-label">⚡ Consumes:</span>
                        <span className="stat-value">{building.powerConsumption}</span>
                      </div>
                    )}
                    {building.powerRange !== undefined && (
                      <div className="stat">
                        <span className="stat-label">📡 Range:</span>
                        <span className="stat-value">{building.powerRange}</span>
                      </div>
                    )}
                    <div className="stat">
                      <span className="stat-label">☠️ Pollution:</span>
                      <span className="stat-value">{building.pollutionPerMinute}/min</span>
                    </div>
                    {building.fuelType && (
                      <div className="stat">
                        <span className="stat-label">⛽ Fuel:</span>
                        <span className="stat-value">{getFuelTypeName(building.fuelType)}</span>
                      </div>
                    )}
                    <div className="stat">
                      <span className="stat-label">📐 Segments:</span>
                      <span className="stat-value">{building.segmentsOccupied}</span>
                    </div>
                  </div>

                  <div className="building-footer">
                    <div className="cost">
                      💰 ${building.cost.toLocaleString()}
                    </div>
                    <button
                      className="build-button"
                      onClick={() => handleBuild(building.id)}
                      disabled={!affordable || isLocked}
                    >
                      Build
                    </button>
                  </div>

                  {building.requiresTech && isLocked && (
                    <div className="tech-requirement">
                      Requires: {building.requiresTech}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

