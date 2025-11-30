import { Segment } from '../../types/game.types';
import { GAME_CONFIG } from '../config/gameConfig';

/**
 * Diffuse pollution between adjacent segments
 * Each segment transfers 10% to neighbors (5% each direction)
 */
export function diffusePollution(segments: Segment[]): Segment[] {
  const newPollution = segments.map(s => s.pollution);
  
  segments.forEach((seg, i) => {
    if (seg.pollution > 0) {
      const spreadAmount = seg.pollution * 0.1; // 10% spreads
      const left = (i - 1 + GAME_CONFIG.NUM_SEGMENTS) % GAME_CONFIG.NUM_SEGMENTS;
      const right = (i + 1) % GAME_CONFIG.NUM_SEGMENTS;
      
      newPollution[left] += spreadAmount / 2;   // 5% to left neighbor
      newPollution[right] += spreadAmount / 2;  // 5% to right neighbor
      newPollution[i] -= spreadAmount;          // Source loses 10%
    }
  });
  
  // Apply new pollution values
  return segments.map((seg, i) => ({
    ...seg,
    pollution: Math.max(0, newPollution[i]), // Prevent negative
  }));
}

/**
 * Apply tree mitigation to pollution
 * Returns updated segments and global reduction amount
 */
export function applyTreeMitigation(segments: Segment[], deltaSeconds: number): {
  updatedSegments: Segment[];
  globalReduction: number;
} {
  let globalReduction = 0;
  // Create a copy of segments first to avoid mutation during map
  const updatedSegments = segments.map(seg => ({ ...seg }));
  
  segments.forEach((seg, idx) => {
    if (seg.type === 'forest') {
      // Reduce pollution in adjacent segments (8 total: 4 each direction)
      for (let offset = -4; offset <= 4; offset++) {
        if (offset === 0) continue; // Skip own segment
        const adjIdx = (idx + offset + GAME_CONFIG.NUM_SEGMENTS) % GAME_CONFIG.NUM_SEGMENTS;
        const adjSeg = segments[adjIdx];
        if (adjSeg) {
          // -0.5 per minute per tree = -0.5 / 60 * deltaSeconds
          const reduction = (0.5 / 60) * deltaSeconds;
          updatedSegments[adjIdx] = {
            ...updatedSegments[adjIdx],
            pollution: Math.max(0, updatedSegments[adjIdx].pollution - reduction),
          };
        }
      }
      // Global reduction: -0.01 per minute per tree = -0.01 / 60 * deltaSeconds
      globalReduction += (0.01 / 60) * deltaSeconds;
    }
  });
  
  return { updatedSegments, globalReduction };
}

/**
 * Get pollution tier based on pollution level
 */
export function getPollutionTier(pollution: number): 'clean' | 'moderate' | 'heavy' | 'severe' {
  if (pollution < 5) return 'clean';
  if (pollution < 10) return 'moderate';
  if (pollution < 20) return 'heavy';
  return 'severe';
}

/**
 * Get atmosphere color based on total planet pollution
 */
export function getAtmosphereColor(totalPollution: number): number {
  if (totalPollution < 10) return 0x87CEEB; // Sky blue
  if (totalPollution < 25) return 0xFFFF99; // Yellow
  if (totalPollution < 50) return 0xFFCC66; // Orange
  return 0x8B4513; // Brown
}

