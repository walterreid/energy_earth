export interface BuildingDefinition {
  id: string;
  name: string;
  category: 'residential' | 'commercial' | 'power';
  cost: number;
  powerConsumption?: number;
  powerGeneration?: number;
  powerRange?: number;
  incomePerMinute?: number;
  pollutionPerMinute: number;
  segmentsOccupied: number;
  primarySegment?: number | null; // Set on placement
  occupiedSegments?: number[]; // Set on placement
  image: string;
  requiresTech: string | null;
  fuelType?: string | null;
  fuelConsumptionRate?: number; // Units per minute
}

export interface BuildingsData {
  buildings: BuildingDefinition[];
}

