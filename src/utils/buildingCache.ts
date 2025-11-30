// Global cache for building definitions
// Loaded once at app start, accessed by reducer

import { BuildingDefinition } from '../types/building.types';

let buildingsCache: BuildingDefinition[] | null = null;

export async function loadBuildingsCache(): Promise<void> {
  if (buildingsCache) return; // Already loaded

  try {
    const response = await fetch('/data/buildings.json');
    const data = await response.json();
    buildingsCache = data.buildings || [];
  } catch (error) {
    console.error('Failed to load buildings cache:', error);
    buildingsCache = [];
  }
}

export function getBuildingDefinition(buildingId: string): BuildingDefinition | null {
  if (!buildingsCache) {
    console.warn('Buildings cache not loaded yet');
    return null;
  }
  return buildingsCache.find(b => b.id === buildingId) || null;
}

export function getAllBuildings(): BuildingDefinition[] {
  return buildingsCache || [];
}

