// Game configuration constants
export const GAME_CONFIG = {
  // Number of segments/wedges in the planet circle
  NUM_SEGMENTS: 24,
  
  // Timing configuration (all in milliseconds)
  ECONOMIC_TICK_INTERVAL_MS: 1000, // Default 1 second (configurable)
  FUEL_CONSUMPTION_TICK_INTERVAL_MS: 10000, // Default 10 seconds (configurable down to 1)
  POLLUTION_DIFFUSION_INTERVAL_MS: 10000, // Default 10 seconds
  VICTORY_CHECK_INTERVAL_MS: 5000, // Default 5 seconds
  RESEARCH_POINT_INTERVAL_MS: 10000, // Default 10 seconds for building-based RP
  
  // Power system defaults
  DEFAULT_POWER_RANGE: 3, // Segments in each direction
  
  // Research point generation rates
  RESEARCH_POINT_RATE_PER_BUILDING: 0.1, // Per minute per powered building
} as const;

