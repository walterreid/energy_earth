import { Segment } from '../../types/game.types';
import { GAME_CONFIG } from '../config/gameConfig';
import { getBuildingDefinition } from '../../utils/buildingCache';

/**
 * Calculate distance between two segments (wrapping around the circle)
 */
export function getDistance(segmentA: number, segmentB: number): number {
  const diff = Math.abs(segmentA - segmentB);
  return Math.min(diff, GAME_CONFIG.NUM_SEGMENTS - diff);
}

/**
 * Check if a building segment is within power range of a plant segment
 */
export function isInPowerRange(
  plantSegment: number,
  buildingSegment: number,
  range: number
): boolean {
  const distance = getDistance(plantSegment, buildingSegment);
  return distance <= range;
}

/**
 * Get all power plants from segments
 */
export function getPowerPlants(segments: Segment[]): Array<{ segment: Segment; segmentIndex: number }> {
  return segments
    .map((seg, idx) => ({ segment: seg, segmentIndex: idx }))
    .filter(({ segment }) => {
      if (!segment.building) return false;
      const buildingType = segment.building.type;
      // Check if it's a power plant (contains 'power' in type or category)
      return buildingType.includes('power') || buildingType.startsWith('power_');
    });
}

/**
 * Allocate power from power plants to buildings
 * Returns updated segments with powered flags set
 */
export function allocatePower(segments: Segment[]): Segment[] {
  // Reset all buildings to unpowered
  const updatedSegments = segments.map(seg => {
    if (seg.building && !seg.building.type.includes('power')) {
      return {
        ...seg,
        building: {
          ...seg.building,
          powered: false,
        },
      };
    }
    return seg;
  });

  // Get all active power plants
  const powerPlants = getPowerPlants(updatedSegments).filter(({ segment }) => {
    return segment.building?.active && (segment.building.fuelRemaining ?? 0) > 0;
  });

  // Process each power plant
  powerPlants.forEach(({ segment: plantSegment, segmentIndex: plantIdx }) => {
    const plant = plantSegment.building!;
    const plantData = getBuildingDefinition(plant.type);
    
    if (!plantData) return;
    
    const powerGeneration = plantData.powerGeneration || 0;
    const powerRange = plantData.powerRange || GAME_CONFIG.DEFAULT_POWER_RANGE;
    let remainingPower = powerGeneration;

    // Find all buildings in range, sorted by distance (closest first)
    const inRange = updatedSegments
      .map((seg, idx) => ({ seg, idx }))
      .filter(({ seg, idx }) => {
        if (!seg.building || seg.building.type.includes('power')) return false;
        return isInPowerRange(plantIdx, idx, powerRange);
      })
      .sort((a, b) => {
        const distA = getDistance(plantIdx, a.idx);
        const distB = getDistance(plantIdx, b.idx);
        if (distA !== distB) return distA - distB;
        return a.idx - b.idx; // Tie-breaker: lower segment ID
      });

    // Allocate power to closest buildings first
    inRange.forEach(({ seg }) => {
      if (remainingPower <= 0) return;
      
      const buildingData = getBuildingDefinition(seg.building!.type);
      const consumption = buildingData?.powerConsumption || 0;
      
      if (remainingPower >= consumption && !seg.building!.powered) {
        const segmentIndex = updatedSegments.findIndex(s => s.id === seg.id);
        if (segmentIndex >= 0) {
          updatedSegments[segmentIndex] = {
            ...updatedSegments[segmentIndex],
            building: {
              ...updatedSegments[segmentIndex].building!,
              powered: true,
            },
          };
          remainingPower -= consumption;
        }
      }
    });
  });

  return updatedSegments;
}

