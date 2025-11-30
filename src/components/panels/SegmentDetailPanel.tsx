// SegmentDetailPanel component
import { useGameState } from '../../context/GameStateContext';
import { Segment } from '../../types/game.types';
import './SegmentDetailPanel.css';

interface SegmentDetailPanelProps {
  segmentId: number | null;
  onClose: () => void;
  onHarvest: (id: number) => void;
  onBuild: (id: number) => void;
  onDemolish: (id: number) => void;
}

export function SegmentDetailPanel({
  segmentId,
  onClose,
  onHarvest,
  onBuild,
  onDemolish,
}: SegmentDetailPanelProps) {
  const { state } = useGameState();

  if (segmentId === null) return null;

  const segment: Segment | undefined = state.planet.segments.find(s => s.id === segmentId);
  if (!segment) return null;

  const getResourceName = (type: string | null): string => {
    if (!type) return 'None';
    const names: Record<string, string> = {
      coal_vein: 'Coal Vein',
      oil_pocket: 'Oil Pocket',
      gas_deposit: 'Gas Deposit',
      geothermal: 'Geothermal Source',
      uranium: 'Uranium Deposit',
    };
    return names[type] || type;
  };

  const getBuildingName = (type: string): string => {
    const names: Record<string, string> = {
      residential_house_1: 'Small House',
      residential_house_2: 'Large House',
      residential_apartment: 'Apartment Complex',
      power_coal_1: 'Coal Plant',
      power_gas_1: 'Gas Plant',
      power_solar_1: 'Solar Farm',
    };
    return names[type] || type;
  };

  return (
    <div className="segment-detail-panel">
      <div className="panel-header">
        <h2>
          {segment.type === 'forest' && '🌲 Forest'}
          {segment.type === 'cleared' && '🌍 Cleared'}
          {segment.type === 'built' && segment.building && '🏭 Building'}
          {' '}
          (Segment {segmentId})
        </h2>
        <button className="close-button" onClick={onClose}>×</button>
      </div>

      <div className="panel-content">
        {/* Subsurface Resource Info */}
        <div className="info-section">
          <h3>Subsurface Resource</h3>
          <p>
            <strong>Type:</strong> {getResourceName(segment.subsurface.type)}
          </p>
          {segment.subsurface.type && (
            <p>
              <strong>Fuel Remaining:</strong> {segment.subsurface.fuelRemaining.toFixed(1)} units
            </p>
          )}
        </div>

        {/* Pollution Info */}
        <div className="info-section">
          <h3>Pollution</h3>
          <p>{segment.pollution.toFixed(2)}</p>
        </div>

        {/* Building Info (if built) */}
        {segment.type === 'built' && segment.building && (
          <div className="info-section">
            <h3>Building</h3>
            <p><strong>Type:</strong> {getBuildingName(segment.building.type)}</p>
            {segment.building.occupiedSegments.length > 1 && (
              <p>
                <strong>Occupies:</strong> Segments {segment.building.occupiedSegments.join(', ')}
              </p>
            )}
            <p>
              <strong>Status:</strong>{' '}
              {segment.building.powered ? '✓ Powered' : '✗ Unpowered'}
            </p>
            {segment.building.fuelRemaining !== undefined && (
              <p>
                <strong>Fuel:</strong> {segment.building.fuelRemaining.toFixed(1)} units
              </p>
            )}
          </div>
        )}

        {/* Action Buttons */}
        <div className="action-buttons">
          {segment.type === 'forest' && (
            <button
              className="action-button harvest-button"
              onClick={() => {
                onHarvest(segmentId);
                onClose();
              }}
              disabled={state.resources.money < 500}
            >
              Harvest + $500
            </button>
          )}

          {segment.type === 'cleared' && (
            <button
              className="action-button build-button"
              onClick={() => onBuild(segmentId)}
            >
              Build
            </button>
          )}

          {segment.type === 'built' && segment.building && (
            <button
              className="action-button demolish-button"
              onClick={() => {
                onDemolish(segmentId);
                onClose();
              }}
            >
              Demolish (50% Refund)
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

