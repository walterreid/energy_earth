Power Planets - Complete Game Design Document
Version 2.1 - Real-Time System Specification
Last Updated: 2024-11-30
Table of Contents
1. Executive Summary
2. Technical Architecture
3. File Structure
4. Data Schemas
5. Game Systems
6. UI/UX Flow
7. Asset Specifications
8. Implementation Phases
9. Design Q&A & Nuances

1. Executive Summary
Core Concept
A browser-based planetary management game where players balance energy production, city growth, and environmental health across configurable tile segments (NUM_SEGMENTS) in REAL-TIME.

🚨 CRITICAL: This is a REAL-TIME incremental/idle game, NOT turn-based.

Key Mechanics
* Unified planet model: Single continuous 2D circular planet with zoom/rotation (zoomed out = full circle, zoomed in = top arc)
* Real-time resource economy: Money, Power, Pollution (continuous generation/consumption)
* Progression: Technology tree unlocks cleaner/better buildings
* Win condition: Power X buildings with Y pollution threshold (checked every 5 seconds)
* Time controls: Pause, 1x, 2x, 5x speed
Target Session Length
30 minutes per scenario
Technical Stack
* Game Engine: Phaser 3 (rendering, physics, input)
* UI Framework: React 18 (HUD, menus, overlays)
* State Management: React Context + useReducer
* Build Tool: Vite
* Language: TypeScript
* Game Loop: 60 FPS visual updates, 1 second economic ticks
* Display: Full screen canvas (window.innerWidth × window.innerHeight, scales with window resize)

2. Technical Architecture
Component Hierarchy
App (React)
├── GameStateProvider (Context)
├── MenuSystem
│   ├── MainMenu
│   │   ├── NewGameButton
│   │   ├── ContinueButton (if save exists)
│   │   └── SettingsButton
│   ├── PlanetNameModal
│   └── PauseMenu
│       ├── ResumeButton
│       ├── ResearchTreeOverlay
│       ├── SaveButton
│       └── MainMenuButton
├── GameHUD
│   ├── ResourceDisplay (Money, Power, Pollution, Research)
│   ├── TimeDisplay (Game time MM:SS)
│   ├── TimeControls (Pause, 1x, 2x, 5x)
│   └── ZoomControls
├── PhaserGame (Canvas Container)
│   └── [Phaser handles all rendering]
└── InteractionPanels
    ├── SegmentDetailPanel
    ├── BuildMenuPanel
    └── TechTreeOverlay
State Management Pattern
// Global game state structure
interface GameState {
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
    segments: Segment[]; // Array length = GAME_CONFIG.NUM_SEGMENTS (default: 64)
    rotation: number; // 0 to (NUM_SEGMENTS - 1)
    zoom: number; // 0.5, 1, 2
  };
  tech: {
    unlockedIds: string[];
  };
  ui: {
    showBuildMenu: boolean;
    showTechTree: boolean;
  };
}
Phaser ↔ React Communication
// Event bus pattern
window.gameEvents = new EventEmitter();

// Phaser emits:
gameEvents.emit('segment:clicked', segmentId);
gameEvents.emit('zoom:changed', newZoom);

// React listens:
useEffect(() => {
  const handler = (id) => dispatch({ type: 'SELECT_SEGMENT', id });
  gameEvents.on('segment:clicked', handler);
  return () => gameEvents.off('segment:clicked', handler);
}, []);

// React triggers Phaser:
gameEvents.emit('camera:zoom', 'in');
gameEvents.emit('planet:rotate', direction);

Real-Time Game Loop
// Core game loop runs at 60 FPS, economic updates every 1 second
const gameLoop = (deltaTime: number) => {
  if (gameState.meta.isPaused) return;
  
  const timeMultiplier = gameState.meta.timeSpeed;
  const scaledDelta = deltaTime * timeMultiplier;
  
  // Economic updates (every 1 second)
  if (accumulatedTime >= 1000) {
    // 1. Generate income from powered buildings
    buildings.forEach(b => {
      if (b.powered) {
        money += b.incomePerMinute / 60; // Convert per-minute to per-second
      }
    });
    
    // 2. Consume fuel continuously
    powerPlants.forEach(p => {
      if (p.fuelRemaining > 0 && p.active) {
        p.fuelRemaining -= p.fuelConsumptionRate / 60; // Per second
        if (p.fuelRemaining <= 0) {
          p.active = false; // Shut down when depleted
        }
      }
    });
    
    // 3. Generate pollution
    powerPlants.forEach(p => {
      if (p.active) {
        const segment = getSegment(p.primarySegment);
        segment.pollution += p.pollutionPerMinute / 60;
      }
    });
    
    // 4. Apply tree mitigation
    applyTreeMitigation();
    
    // 5. Spread pollution (every 10 seconds)
    if (gameTime % 10 === 0) {
      diffusePollution();
    }
    
    // 6. Generate research points
    researchPoints += poweredBuildings.length * 0.1 / 60; // 0.1 per building per minute
    
    // 7. Check victory conditions (every 5 seconds)
    if (gameTime % 5 === 0) {
      checkVictoryConditions();
    }
    
    accumulatedTime = 0;
  }
  
  accumulatedTime += scaledDelta;
  gameState.meta.gameTime += scaledDelta / 1000; // Track in seconds
};

3. File Structure
power-planets/
├── public/
│   ├── assets/
│   │   ├── images/
│   │   │   ├── surface/
│   │   │   │   ├── trees/
│   │   │   │   │   ├── oak_1.png          # 64x80px
│   │   │   │   │   ├── oak_2.png          # 64x80px
│   │   │   │   │   ├── pine_1.png         # 64x80px
│   │   │   │   │   └── palm_1.png         # 64x80px
│   │   │   │   ├── rocks/
│   │   │   │   │   ├── small.png          # 48x48px
│   │   │   │   │   ├── medium.png         # 72x64px
│   │   │   │   │   └── large.png          # 96x80px
│   │   │   │   ├── buildings/
│   │   │   │   │   ├── residential/
│   │   │   │   │   │   ├── house_1.png    # 96x64px
│   │   │   │   │   │   ├── house_2.png    # 96x64px
│   │   │   │   │   │   └── apartment.png  # 128x96px
│   │   │   │   │   ├── commercial/
│   │   │   │   │   │   ├── shop.png       # 96x72px
│   │   │   │   │   │   └── office.png     # 128x96px
│   │   │   │   │   └── power/
│   │   │   │   │       ├── coal_plant.png # 160x120px
│   │   │   │   │       ├── gas_plant.png  # 160x120px
│   │   │   │   │       ├── solar_farm.png # 128x80px
│   │   │   │   │       ├── wind_turbine.png # 64x128px
│   │   │   │   │       └── fusion.png     # 192x144px
│   │   │   ├── subsurface/
│   │   │   │   ├── coal_vein.png          # 32x32px
│   │   │   │   ├── oil_pocket.png         # 32x32px
│   │   │   │   ├── gas_deposit.png        # 32x32px
│   │   │   │   ├── geothermal.png         # 40x40px (animated)
│   │   │   │   └── uranium.png            # 32x32px
│   │   │   ├── ui/
│   │   │   │   ├── segment_highlight.png  # 128x128px (alpha)
│   │   │   │   ├── power_indicator.png    # 16x16px
│   │   │   │   ├── pollution_particle.png # 8x8px
│   │   │   │   └── icons/
│   │   │   │       ├── money.png          # 24x24px
│   │   │   │       ├── power.png          # 24x24px
│   │   │   │       ├── pollution.png      # 24x24px
│   │   │   │       └── research.png       # 24x24px
│   │   │   └── backgrounds/
│   │   │       ├── crust_texture.png      # 256x256px (tileable)
│   │   │       ├── core_glow.png          # 512x512px (radial)
│   │   │       └── space_bg.png           # 1920x1080px
│   │   └── audio/ (future)
│   ├── data/
│   │   ├── worlds/
│   │   │   ├── tutorial.json
│   │   │   ├── scenario_01.json
│   │   │   └── sandbox.json
│   │   ├── buildings.json
│   │   ├── tech_tree.json
│   │   ├── subsurface_resources.json
│   │   └── subsurface_patterns.json
│   └── fonts/ (optional)
├── src/
│   ├── main.tsx                    # Entry point
│   ├── App.tsx                     # Root component
│   ├── game/
│   │   ├── PhaserGame.tsx          # Phaser canvas wrapper
│   │   ├── scenes/
│   │   │   ├── PreloadScene.ts     # Asset loading
│   │   │   ├── MainScene.ts        # Core gameplay
│   │   │   └── UIScene.ts          # Phaser UI overlay (optional)
│   │   ├── entities/
│   │   │   ├── Planet.ts           # Planet rendering logic
│   │   │   ├── Segment.ts          # Individual segment
│   │   │   └── Building.ts         # Building sprite management
│   │   └── utils/
│   │       ├── geometry.ts         # Circle/arc math
│   │       └── assetLoader.ts      # Dynamic image loading
│   ├── components/
│   │   ├── menus/
│   │   │   ├── MainMenu.tsx
│   │   │   ├── PauseMenu.tsx
│   │   │   └── PlanetNameModal.tsx
│   │   ├── hud/
│   │   │   ├── ResourceDisplay.tsx
│   │   │   ├── TimeDisplay.tsx
│   │   │   ├── TimeControls.tsx
│   │   │   └── ZoomControls.tsx
│   │   ├── panels/
│   │   │   ├── SegmentDetail.tsx
│   │   │   ├── BuildMenu.tsx
│   │   │   └── TechTree.tsx
│   │   └── shared/
│   │       ├── Button.tsx
│   │       ├── Modal.tsx
│   │       └── ToastNotification.tsx
│   ├── context/
│   │   ├── GameStateContext.tsx    # Global state
│   │   └── gameReducer.ts          # State mutations
│   ├── hooks/
│   │   ├── useGameState.ts
│   │   ├── useSaveLoad.ts
│   │   ├── usePhaserEvents.ts
│   │   └── useToast.ts
│   ├── types/
│   │   ├── game.types.ts
│   │   ├── world.types.ts
│   │   └── building.types.ts
│   └── styles/
│       ├── global.css
│       └── components/ (CSS modules)
├── package.json
├── tsconfig.json
├── vite.config.ts
└── README.md

4. Data Schemas
4.1 World Data (worlds/*.json)
{
  "worldId": "tutorial",
  "name": "Getting Started",
  "description": "Learn the basics of planetary management",
  "difficulty": 1,
  "startingResources": {
    "money": 5000,
    "researchPoints": 0
  },
  "victoryConditions": {
    "poweredBuildings": 20,
    "maxPollution": 15,
    "timeLimit": null // Optional: seconds (null = no limit)
  },
  "initialPlanet": {
    "segments": [
      {
        "id": 0,
        "type": "forest",
        "treeVariant": "oak_1",
        "subsurface": {
          "type": "coal_vein",
          "fuelRemaining": 100
        },
        "building": null,
        "pollution": 0
      },
      {
        "id": 1,
        "type": "cleared",
        "subsurface": {
          "type": null,
          "fuelRemaining": 0
        },
        "building": {
          "type": "residential_house_1",
          "primarySegment": 1,
          "occupiedSegments": [1],
          "powered": false,
          "active": true,
          "timeBuilt": 0
        },
        "pollution": 0
      }
      // ... (NUM_SEGMENTS - 2) more segments (default: 62 more for 64 total)
    ]
  },
  "unlockedTech": ["coal_plant"],
  "tutorialSteps": [
    {
      "trigger": "game_start",
      "message": "Welcome! Click a forest segment to begin.",
      "highlightSegment": 0
    }
    // ... more steps
  ]
}
4.2 Building Definitions (buildings.json)
{
  "buildings": [
    {
      "id": "residential_house_1",
      "name": "Small House",
      "category": "residential",
      "cost": 1000,
      "powerConsumption": 1,
      "incomePerMinute": 50,
      "pollutionPerMinute": 0,
      "segmentsOccupied": 1,
      "primarySegment": null, // Set on placement
      "occupiedSegments": [], // Set on placement
      "image": "surface/buildings/residential/house_1.png",
      "requiresTech": null
    },
    {
      "id": "residential_house_2",
      "name": "Large House",
      "category": "residential",
      "cost": 2500,
      "powerConsumption": 1,
      "incomePerMinute": 150,
      "pollutionPerMinute": 0,
      "segmentsOccupied": 1,
      "image": "surface/buildings/residential/house_2.png",
      "requiresTech": "habitation_1"
    },
    {
      "id": "residential_apartment",
      "name": "Apartment Complex",
      "category": "residential",
      "cost": 5000,
      "powerConsumption": 2,
      "incomePerMinute": 400,
      "pollutionPerMinute": 0.1,
      "segmentsOccupied": 1,
      "image": "surface/buildings/residential/apartment.png",
      "requiresTech": "habitation_2"
    },
    {
      "id": "power_coal_1",
      "name": "Coal Plant",
      "category": "power",
      "cost": 2500,
      "powerGeneration": 5,
      "powerRange": 3,
      "pollutionPerMinute": 2,
      "fuelType": "coal",
      "fuelConsumptionRate": 1.0, // Units per minute
      "segmentsOccupied": 2,
      "image": "surface/buildings/power/coal_plant.png",
      "requiresTech": "coal_plant"
    },
    {
      "id": "power_gas_1",
      "name": "Gas Plant",
      "category": "power",
      "cost": 4000,
      "powerGeneration": 5,
      "powerRange": 3,
      "pollutionPerMinute": 1,
      "fuelType": "gas",
      "fuelConsumptionRate": 1.0,
      "segmentsOccupied": 2,
      "image": "surface/buildings/power/gas_plant.png",
      "requiresTech": "gas_power"
    },
    {
      "id": "power_solar_1",
      "name": "Solar Farm",
      "category": "power",
      "cost": 5000,
      "powerGeneration": 3,
      "powerRange": 2,
      "pollutionPerMinute": 0,
      "fuelType": null,
      "fuelConsumptionRate": 0,
      "segmentsOccupied": 2,
      "image": "surface/buildings/power/solar_farm.png",
      "requiresTech": "solar_power"
    }
    // ... more buildings
  ]
}
4.3 Tech Tree (tech_tree.json)
{
  "nodes": [
    {
      "id": "coal_plant",
      "name": "Coal Power",
      "description": "Basic power generation using coal",
      "cost": 0,
      "prerequisites": [],
      "unlocks": ["power_coal_1"],
      "branch": "energy"
    },
    {
      "id": "gas_power",
      "name": "Natural Gas",
      "description": "Cleaner than coal, 50% less pollution",
      "cost": 1000,
      "prerequisites": ["coal_plant"],
      "unlocks": ["power_gas_1"],
      "branch": "energy"
    },
    {
      "id": "solar_power",
      "name": "Solar Energy",
      "description": "Clean renewable energy from the sun",
      "cost": 2000,
      "prerequisites": ["gas_power"],
      "unlocks": ["power_solar_1"],
      "branch": "energy"
    },
    {
      "id": "pollution_filter_1",
      "name": "Basic Filters",
      "description": "Reduce pollution from all plants by 25%",
      "cost": 1500,
      "prerequisites": ["coal_plant"],
      "unlocks": [],
      "branch": "pollution",
      "effect": {
        "type": "pollution_reduction",
        "value": 0.25
      }
    },
    {
      "id": "building_capacity_1",
      "name": "Efficient Design",
      "description": "Buildings consume 20% less power",
      "cost": 1200,
      "prerequisites": [],
      "unlocks": [],
      "branch": "infrastructure",
      "effect": {
        "type": "power_efficiency",
        "value": 0.20
      }
    }
    // ... more nodes
  ],
  "branches": [
    {
      "id": "energy",
      "name": "Energy Production",
      "color": "#FFD700"
    },
    {
      "id": "pollution",
      "name": "Pollution Control",
      "color": "#00FF00"
    },
    {
      "id": "infrastructure",
      "name": "Infrastructure",
      "color": "#00BFFF"
    }
  ]
}
4.4 Subsurface Resource Definitions (subsurface_resources.json)
{
  "resources": {
    "coal_vein": {
      "totalFuel": 100,
      "depletionMultiplier": 1.0,
      "name": "Coal Vein"
    },
    "oil_pocket": {
      "totalFuel": 150,
      "depletionMultiplier": 1.0,
      "name": "Oil Pocket"
    },
    "gas_deposit": {
      "totalFuel": 200,
      "depletionMultiplier": 1.0,
      "name": "Gas Deposit"
    },
    "geothermal": {
      "totalFuel": 10000,
      "depletionMultiplier": 0.1,
      "name": "Geothermal Source"
    },
    "uranium": {
      "totalFuel": 500,
      "depletionMultiplier": 1.0,
      "name": "Uranium Deposit"
    }
  }
}

4.5 Subsurface Patterns (subsurface_patterns.json)
{
  "patterns": {
    "balanced": {
      "coal_vein": { "min": 8, "max": 12, "clustered": true },
      "oil_pocket": { "min": 6, "max": 10, "clustered": true },
      "gas_deposit": { "min": 5, "max": 8, "clustered": false },
      "geothermal": { "min": 2, "max": 4, "clustered": false },
      "uranium": { "min": 1, "max": 2, "clustered": true }
    },
    "coal_rich": {
      "coal_vein": { "min": 15, "max": 20, "clustered": true },
      "oil_pocket": { "min": 3, "max": 5, "clustered": true },
      "geothermal": { "min": 1, "max": 2, "clustered": false }
    }
  }
}
4.6 Save Game Format (localStorage)
{
  "saveVersion": "2.0",
  "timestamp": "2025-11-29T19:30:00Z",
  "worldId": "tutorial",
  "planetName": "New Earth",
  "gameTime": 1250.5, // Total seconds elapsed
  "gameState": {
    // Full GameState object as defined in architecture
  }
}

5. Game Systems
5.1 Segment System
Segment States:
1. Forest - Natural state, can harvest
2. Cleared - Ready to build
3. Built - Contains structure
Segment Properties:
interface Segment {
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
Harvesting Rules:
* Trees: Clearing earns $500, clears segment, grants 1 research point (instant)
* Rocks: Cost $1000 (harder to clear)
* Subsurface resources: Always visible, never destroyed. Power plants extract fuel from occupied segments only.

5.2 Power System
Power Flow:
1. Each active power plant generates X power (only if fuel available)
2. Power affects segments within range (left/right from plant, wraps around)
3. Buildings within range consume power
4. Buildings powered = active (generate income, count toward victory)
5. Buildings unpowered = inactive (no income, red indicator)

Power Allocation Algorithm (Priority System):
function allocatePower(segments: Segment[], powerPlants: Building[]): void {
  // Reset all buildings to unpowered
  segments.forEach(seg => {
    if (seg.building && seg.building.type !== 'power') {
      seg.building.powered = false;
    }
  });
  
  // Process each power plant
  powerPlants.forEach(plant => {
    if (!plant.active || plant.fuelRemaining <= 0) return;
    
    let remainingPower = plant.powerGeneration;
    const plantSegment = plant.primarySegment;
    
    // Find all buildings in range, sorted by distance (closest first)
    const inRange = segments
      .map((seg, idx) => ({ seg, idx }))
      .filter(({ seg, idx }) => {
        if (!seg.building || seg.building.type === 'power') return false;
        return isInPowerRange(plantSegment, idx, plant.powerRange);
      })
      .sort((a, b) => {
        const distA = getDistance(plantSegment, a.idx);
        const distB = getDistance(plantSegment, b.idx);
        if (distA !== distB) return distA - distB;
        return a.idx - b.idx; // Tie-breaker: lower segment ID
      });
    
    // Allocate power to closest buildings first
    inRange.forEach(({ seg }) => {
      const consumption = getBuildingData(seg.building.type).powerConsumption;
      if (remainingPower >= consumption && !seg.building.powered) {
        seg.building.powered = true;
        remainingPower -= consumption;
      }
    });
  });
}

Range Calculation:
function isInPowerRange(plantSegment: number, buildingSegment: number, range: number): boolean {
  const distance = Math.min(
    Math.abs(plantSegment - buildingSegment),
    NUM_SEGMENTS - Math.abs(plantSegment - buildingSegment) // Wrap around
  );
  return distance <= range;
}

function getDistance(segmentA: number, segmentB: number): number {
  return Math.min(
    Math.abs(segmentA - segmentB),
    NUM_SEGMENTS - Math.abs(segmentA - segmentB)
  );
}

Visual Indicators:
* Power plant selected → Static green highlight on all segments in range
* When selecting existing plant → Animated electricity particles from plant → powered buildings
* Unpowered building in range → Gray outline (no particles)
* Unpowered building out of range → No indicator
* Powered building → Green checkmark icon + animated particles

5.3 Pollution System
Pollution Sources (per minute):
* Coal plant: +2 per minute (when active)
* Gas plant: +1 per minute (when active)
* Residential/commercial: +0.1 per minute (negligible)

Pollution Mitigation:
* Trees: Dual impact
  - Local: Each tree reduces pollution by -0.5 per minute to ~4 segments in each direction (8 total adjacent segments)
  - Global: Each tree reduces total planet pollution by -0.01 per minute
  - Own segment: No special reduction (adjacent coverage is sufficient)
* Tech upgrade "Basic Filters": -25% pollution from all plants (passive modifier)
* Demolishing polluting buildings: Removes ongoing source, existing pollution remains (must mitigate naturally)

Pollution Effects:
* Visual: Atmosphere color shifts based on total planet pollution (blue → yellow → brown)
* Local: Segments show visual tiers based on pollution level
* Global: Total pollution affects victory condition
* Spread: Every 10 seconds, pollution diffuses to adjacent segments (10% transfer, source loses 10%)

Pollution Diffusion Model:
function diffusePollution(segments: Segment[]): void {
  const newPollution = [...segments.map(s => s.pollution)];
  
  segments.forEach((seg, i) => {
    if (seg.pollution > 0) {
      const spreadAmount = seg.pollution * 0.1; // 10% spreads
      const left = (i - 1 + NUM_SEGMENTS) % NUM_SEGMENTS;
      const right = (i + 1) % NUM_SEGMENTS;
      
      newPollution[left] += spreadAmount / 2;   // 5% to left neighbor
      newPollution[right] += spreadAmount / 2;  // 5% to right neighbor
      newPollution[i] -= spreadAmount;          // Source loses 10%
    }
  });
  
  // Apply new pollution values
  segments.forEach((seg, i) => {
    seg.pollution = Math.max(0, newPollution[i]); // Prevent negative
  });
}

Tree Mitigation:
function applyTreeMitigation(segments: Segment[]): void {
  let globalReduction = 0;
  
  segments.forEach((seg, idx) => {
    if (seg.type === 'forest') {
      // Reduce pollution in adjacent segments (8 total: 4 each direction)
      for (let offset = -4; offset <= 4; offset++) {
        if (offset === 0) continue; // Skip own segment
        const adjIdx = (idx + offset + NUM_SEGMENTS) % NUM_SEGMENTS;
        segments[adjIdx].pollution = Math.max(0, segments[adjIdx].pollution - 0.5 / 60);
      }
      globalReduction += 0.01 / 60; // Per tree global reduction
    }
  });
  
  // Apply global reduction to total pollution
  gameState.resources.pollution = Math.max(0, gameState.resources.pollution - globalReduction);
}

Pollution Visual Tiers:
const getPollutionTier = (pollution: number) => {
  if (pollution < 5) return 'clean';      // Blue atmosphere, no particles
  if (pollution < 10) return 'moderate';  // Yellow, light smog particles
  if (pollution < 20) return 'heavy';     // Orange, thick smoke particles
  return 'severe';                        // Brown, visually "dead", heavy particles
};

Atmosphere Color Mapping (based on total planet pollution):
const getAtmosphereColor = (totalPollution: number) => {
  if (totalPollution < 10) return 0x87CEEB; // Sky blue
  if (totalPollution < 25) return 0xFFFF99; // Yellow
  if (totalPollution < 50) return 0xFFCC66; // Orange
  return 0x8B4513; // Brown
};

5.4 Economy System (Real-Time)
Income Sources (per minute):
* Residential buildings (powered): $50-400/minute (varies by building tier)
* Commercial buildings (powered): $100-500/minute

Expenses:
* Building construction (one-time cost)
* Fuel for power plants (consumed continuously, no purchase cost - extracted from subsurface)
* Tech research (one-time cost in research points)
* Harvesting terrain (one-time cost)

Real-Time Game Loop Structure:
1. Player actions (unlimited, constrained by resources): build, demolish, research, harvest
2. Continuous updates (every 1 second):
   - Power allocation (recalculated continuously)
   - Income generation from powered buildings
   - Fuel consumption from power plants
   - Pollution generation from active plants
   - Research point generation (0.1 per powered building per minute)
3. Periodic updates:
   - Pollution diffusion (every 10 seconds)
   - Victory condition check (every 5 seconds)
4. Visual updates (60 FPS): Rendering, animations, particles

Demolition System:
function demolishBuilding(segmentId: number): number {
  const segment = gameState.planet.segments[segmentId];
  if (!segment.building) return 0;
  
  const building = getBuildingData(segment.building.type);
  const refund = building.cost * 0.5; // 50% refund
  
  // Clear building
  segment.type = 'cleared';
  segment.building = null;
  
  // Small pollution reduction
  segment.pollution = Math.max(0, segment.pollution - 1);
  
  // Recalculate power allocation
  allocatePower(gameState.planet.segments, getPowerPlants());
  
  return refund;
}

5.5 Technology System
Research Points:
* Gained from:
  - Harvesting trees: +1 RP (instant, one-time per tree)
  - Powered buildings: +0.1 RP per powered building per minute (continuous)
* Spent on: Tech unlocks (one-time cost)
* No cap on total research points

Tech Effects:
* Immediate: Unlock new buildings (can build immediately after research)
* Passive: Global modifiers applied to all relevant buildings
  - Pollution reduction: Reduces pollution from all power plants by percentage
  - Power efficiency: Reduces power consumption of all buildings by percentage

Building Progression (Not Upgrades):
Buildings are standalone, not upgrades. Progression works by:
1. Research prerequisite tech (e.g., "Habitation 1")
2. Unlock new building tier (e.g., "House 2" with better income)
3. Demolish old building (50% refund)
4. Build new building on cleared segment

Example Progression:
- House 1 (no tech) → House 2 (requires "habitation_1") → Apartment (requires "habitation_2")

UI Flow:
1. Click "Research" button → Overlay with blur
2. Show tech tree (3 branches radiating from center)
3. Available nodes = pulsing green glow, locked = grayed out, purchased = gold checkmark
4. Click node → Show detailed description + Confirm purchase → Unlock immediately
5. Hover locked node → Show prerequisites tooltip

6. UI/UX Flow
6.1 Main Menu
┌─────────────────────────────────────┐
│        POWER PLANETS                │
│                                     │
│      [  New Game  ]                │
│      [  Continue  ] (if save)      │
│      [  Settings  ]                │
│                                     │
│   (Background: Rotating planet)     │
└─────────────────────────────────────┘
Interactions:
* New Game → Planet Name Modal
* Continue → Load last save, jump to game
* Settings → Volume, graphics quality (future)

6.2 Planet Name Modal
┌─────────────────────────────────────┐
│   Name Your Planet                  │
│                                     │
│   ┌─────────────────────────────┐  │
│   │ [Planet Name Input]         │  │
│   └─────────────────────────────┘  │
│                                     │
│   [Randomize]        [Confirm]     │
└─────────────────────────────────────┘
Random Names: Earth-II, Gaia, Terra Nova, etc. (from preset list)

6.3 Game HUD (Always Visible)
┌──────────────────────────────────────────────────────────────┐
│ 💰 $5,000  ⚡ 10/5  ☠️ 12  🔬 250  [⏸] [1x] [2x] [5x]        │  ← Top bar (left)
│                    ⏱️ 20:45                                  │  ← Top center (time display)
└──────────────────────────────────────────────────────────────┘

                [GAME CANVAS]

┌──────────────────────────────────────────────┐
│  [Zoom Out] [<] [>] [Zoom In] [Research]     │  ← Bottom bar
└──────────────────────────────────────────────┘
Top Bar (Left):
* Money (with icon, updates continuously)
* Power (generated/consumed, updates continuously)
* Pollution total (updates continuously)
* Research points (updates continuously)
* Time controls: Pause, 1x, 2x, 5x speed (only one active at a time)
Top Center:
* Game time (MM:SS format) - positioned at top center of screen
Bottom Bar:
* Zoom controls
* Rotate left/right (only visible in arc view)
* Research button

6.4 Unified Planet View System

🚨 CRITICAL DESIGN CHANGE: The game uses a SINGLE CONTINUOUS PLANET MODEL, not separate circle/arc views.

The planet is rendered as one unified 2D circular model that can be zoomed and rotated:
* **Zoomed Out (scale 1.0)**: Full NUM_SEGMENTS-segment circle visible (default: NUM_SEGMENTS-segments)
* **Zoomed In (scale 3.4)**: Top ~120° arc visible, showing detailed buildings/trees

Visual Layers (from innermost to outermost):
1. **Core Glow**: Brown/orange gradient (radius 100px, always visible)
2. **Crust**: Brown circle (radius 220px, always visible) - buildings/trees sit on this edge
3. **Subsurface Resources**: Colored circles at radius 150px (more visible when zoomed in)
4. **Surface Elements**: Buildings/trees at radius 220px (on crust edge, spanning segment arc width)
5. **Segment Dividers**: NUM_SEGMENTS white lines radiating from center (radius 250px)
6. **Wedge Overlay**: Colored wedges showing segment types (only visible when zoomed out, fades when zooming in)

**Surface Element Positioning:**
* Trees and buildings are positioned along the **arc** of each segment (the "crust edge")
* Each element spans the width of its segment(s) along the arc, not just a single point
* Elements are rotated to align with the arc (perpendicular to the radius, tangent to the arc)
* Single-segment buildings: Width = arc width of one segment
* Multi-segment buildings: Width = arc width of all occupied segments combined

Circle View (Zoomed Out - scale 1.0)
        Segment 0 (Top)
          ╱│╲
    N-1 ╱  │  ╲  1
       │   🌍   │      ← Full NUM_SEGMENTS-segment circle (default: default:64)
    N-2 ╲  │  ╱  2
          ╲│╱
        Segment N/2 (Bottom)
Visual Elements:
* Colored wedge overlay shows segment types:
    * Green = forest
    * Brown = cleared
    * Gray = built
* Subsurface resources visible as small colored dots (30% alpha)
* Core and crust always visible (consistent colors)
* Drag to rotate planet around center
* Click segment → Rotate segment to top, then zoom in

Arc View (Zoomed In - scale 3.4)
    ══════════════════════════════════
    🌲  🏠  🏭  🌲  🏢  🌲  🏠     ← Surface (top arc)
    ──────────────────────────────────  ← Crust
    ⚫  🟤  ⚫  🟠  ⚫  🟤  ⚫     ← Subsurface
    ══════════════════════════════════
Interactions:
* Selected segment is centered at top of screen (after initial zoom transition)
* Camera stays FIXED relative to planet center during rotation (does NOT follow segment)
* Click segment → SegmentDetailPanel opens
* Click building → BuildingDetailPanel opens
* Drag horizontally → Rotate planet (camera stays fixed, planet rotates through viewport)
* Arrow keys → Rotate by one segment (camera stays fixed)
* Zoom Out button → Return to circle view (camera returns to center)

Rotation System:
* Planet always rotates around its center (planetContainer position)
* **CRITICAL**: When zoomed in, camera is positioned at a FIXED location relative to planet center
* Camera position = `(centerX, centerY - 220 + CAMERA_OFFSET_Y)` - this is constant
* Camera moves ONLY during zoom transitions (in/out), NEVER during rotation
* Top arc of planet rotates through the fixed camera viewport like a Ferris wheel
* Rotation preserves spatial continuity between views
* Arrow keys rotate by one segment: `2π / NUM_SEGMENTS` radians

6.6 Segment Detail Panel
┌─────────────────────────────┐
│  🌲 Forest (Segment 12)     │
│                             │
│  Subsurface: Coal Vein      │
│  Fuel: 100 units            │
│  Pollution: 2.3             │
│                             │
│  [ Harvest + $500 ]         │
│  [ Cancel ]                 │
└─────────────────────────────┘

┌─────────────────────────────┐
│  🏭 Coal Plant (Seg 10-11)  │
│                             │
│  Power: 5                   │
│  Range: 3 segments         │
│  Fuel: 45/100 (Coal)        │
│  Pollution: +2/min          │
│  Status: Active ✓          │
│                             │
│  [ Demolish - 50% Refund ]  │
│  [ Cancel ]                 │
└─────────────────────────────┘
States:
* Forest: Show Harvest button, subsurface resource info
* Cleared: Show Build button → opens BuildMenu, subsurface resource info
* Built: Show building stats + Demolish button (50% refund)
  - Power plants: Show fuel remaining, active status
  - Residential/Commercial: Show income, power status

6.7 Build Menu Panel
┌─────────────────────────────────────┐
│  Build on Segment 12                │
│  ──────────────────────────────     │
│                                     │
│  [POWER]  [RESIDENTIAL] [COMMERCIAL]│
│                                     │
│  Coal Plant         Wind Turbine    │
│  ⚡ 5  ☠️ +2/min    ⚡ 2  ☠️ 0        │
│  ⛽ Coal (100)      ⛽ None          │
│  💰 $2,500          💰 $4,000       │
│  [Build]            [Build]         │
│                                     │
│  Solar Farm (LOCKED - Research)     │
│                                     │
│  [Cancel]                           │
└─────────────────────────────────────┘
Features:
* Tab system for categories
* Locked buildings show tech requirement
* Hover building → Show power range preview on planet
* Multi-segment buildings: Highlight all occupied segments in green/red
* Show fuel type and available fuel from occupied segments
* Invalid placement: Show red highlight on occupied/invalid segments
* Toast notifications appear at top center for build success/failure messages

6.7.1 Toast Notification System
Toast notifications appear at the top center of the screen to provide feedback:
* Success (green): "Coal Plant built successfully!"
* Error (red): "Insufficient funds: Need $2,500" or "Adjacent segment must be cleared first"
* Info (blue): General information messages
* Auto-fades after 3 seconds (configurable)
* Multiple toasts can stack vertically
* Positioned at top: 80px, centered horizontally

6.8 Tech Tree Overlay
┌──────────────────────────────────────────┐
│  Research & Technology        [X Close]  │
│  ──────────────────────────────────────  │
│                                          │
│       Energy      Pollution  Infra       │
│         │             │         │        │
│     Coal Plant    Filters   Efficient    │
│         │             │       Design     │
│     Gas Power    Scrubbers     │         │
│         │             │      Range+      │
│    Solar Power  Carbon Cap     │         │
│         │             │      Automation  │
│      Fusion                              │
│                                          │
│  Research Points: 250                    │
└──────────────────────────────────────────┘
Visual Design:
* Nodes connected by lines
* Available = pulsing green glow
* Locked = grayed out (show prerequisites on hover)
* Purchased = gold checkmark
* Click node → Show detailed description + Confirm purchase

6.9 Pause Menu
┌─────────────────────────────┐
│        PAUSED               │
│                             │
│      [  Resume  ]           │
│      [  Research  ]         │
│      [  Save Game  ]        │
│      [  Main Menu  ]        │
│                             │
│  (Background blurred)       │
└─────────────────────────────┘

7. Asset Specifications
7.1 Image Asset Guidelines
Surface Buildings/Trees:
* Trees: 64x80px (can overlap 1 segment)
* Small buildings: 96x64px (occupy 1 segment)
* Medium buildings: 128x96px (overlap 2 segments)
* Large buildings: 160x120px (overlap 2-3 segments)
* Format: PNG with transparency
* Style: Stylized 2D, slight isometric angle (like original game)
Subsurface Resources:
* Size: 32x32px (centered below segment)
* Format: PNG with transparency
* Style: Icons/symbols visible through crust
UI Icons:
* Size: 24x24px (HUD) or 16x16px (inline indicators)
* Format: PNG with transparency
* Style: Simple, high contrast
Backgrounds:
* Crust texture: 256x256px tileable
* Core glow: 512x512px radial gradient (PNG)
* Space background: 1920x1080px (or SVG)

7.2 Placeholder Asset System
Placeholder PNG images are generated using a script (`scripts/generate-placeholders.js`) that creates colored rectangles with labels matching the exact dimensions specified in the design document.

**Generated Placeholder Images:**
* All images are created as actual PNG files in `/public/assets/images/`
* Images use color-coded rectangles with text labels for easy identification
* Exact dimensions match design specifications (e.g., trees 64x80px, coal plant 160x120px)
* Color scheme:
  - Trees: Various greens (oak_1: forest green, oak_2: lime green, pine_1: dark green, palm_1: yellow green)
  - Rocks: Grays/browns (small: tan, medium: dim gray, large: dark olive)
  - Residential: Grays (house_1: gray, house_2: dark gray, apartment: slate gray)
  - Commercial: Blues/purples (shop: royal blue, office: medium purple)
  - Power plants: Yellow (coal), brown (gas), gold (solar), sky blue (wind), purple (fusion)
  - Subsurface: Black (coal), brown (oil), gray (gas), orange (geothermal), green (uranium)
  - UI: Yellow (highlight), green (power), brown (pollution), gold (money), purple (research)
  - Backgrounds: Brown (crust), orange (core), dark blue (space)

**Generation Script:**
Run `node scripts/generate-placeholders.js` to regenerate all placeholder images. The script uses the `sharp` library to create PNG files from SVG templates.

Later, you swap placeholder PNGs with final art assets without changing game logic - just replace the files in the same directory structure.

7.3 Loading System
PreloadScene.ts Flow:
1. Show progress bar with percentage (top center of screen)
2. Load all JSON data files (worlds, buildings, tech, subsurface resources)
3. After JSON loads, dynamically load all images:
   - Building images from buildings.json (using building.id as key, image path from JSON)
   - Tree images (oak_1, oak_2, pine_1, palm_1)
   - Rock images (small, medium, large)
   - Subsurface resource images (coal_vein, oil_pocket, gas_deposit, geothermal, uranium)
   - UI images (segment_highlight, power_indicator, pollution_particle, icons)
   - Background images (crust_texture, core_glow, space_bg)
4. Wait for all images to load
5. Emit 'loading:complete' event → React shows Main Menu
6. Start MainScene

**Image Loading Keys:**
* Buildings: Use building `id` from buildings.json (e.g., `residential_house_1`, `power_coal_1`)
* Trees: `tree_${variant}` (e.g., `tree_oak_1`, `tree_pine_1`)
* Rocks: `rock_${type}` (e.g., `rock_small`, `rock_medium`)
* Subsurface: `subsurface_${type}` (e.g., `subsurface_coal_vein`, `subsurface_geothermal`)
* UI: Descriptive keys (e.g., `segment_highlight`, `icon_money`, `icon_power`)

**Image Paths:**
All images are loaded from `/assets/images/` with paths matching the directory structure:
* Buildings: `/assets/images/surface/buildings/{category}/{filename}.png`
* Trees: `/assets/images/surface/trees/{variant}.png`
* Rocks: `/assets/images/surface/rocks/{type}.png`
* Subsurface: `/assets/images/subsurface/{type}.png`
* UI: `/assets/images/ui/{element}.png` or `/assets/images/ui/icons/{icon}.png`
* Backgrounds: `/assets/images/backgrounds/{name}.png`

8. Implementation Phases
Phase 1: Project Setup & Data Loading ⏱️ 2 hours
Goal: Get Vite + React + Phaser running, load JSON data
Deliverables:
* ✅ Vite project initialized
* ✅ Phaser scene renders blank canvas
* ✅ React HUD displays
* ✅ Load worlds/tutorial.json and display in console
* ✅ EventEmitter bridge between Phaser/React
Success Criteria: You can click "New Game" and see a black Phaser canvas.

Phase 2: Circle View (Zoomed Out) ⏱️ 4 hours
Goal: Render NUM_SEGMENTS-segment circle, clickable
Deliverables:
* ✅ Draw NUM_SEGMENTS wedge segments
* ✅ Color-code based on segment type (green=forest, brown=cleared, gray=built)
* ✅ Click segment → Log ID to console
* ✅ Hover segment → Highlight with yellow outline
* ✅ Basic subsurface resources shown as colored rings
Success Criteria: You see a full circle divided into NUM_SEGMENTS wedges. Clicking a wedge logs its ID.

Phase 3: Unified Planet Model (Refactored) ⏱️ 8 hours
Goal: Single continuous planet with zoom/rotation system
Deliverables:
* ✅ Refactored to single planetContainer for all planet elements
* ✅ Unified zoom system (1.0 = full circle, 3.4 = top arc)
* ✅ Click segment → Rotate to top, then zoom in (smooth 500ms transition)
* ✅ Camera centers on selected segment at top arc when zoomed in
* ✅ Placeholder images for trees/buildings render on surface
* ✅ Subsurface resources visible below crust
* ✅ Rotate with arrow keys or drag (works in both views)
* ✅ Drag rotates planet around center (both views)
* ✅ Distinct click (not drag) zooms in from circle view
* ✅ Zoom out button → Return to circle view
* ✅ Removed atmospheric glow circle (was causing artifacts)
* ✅ Wedge overlay at scene level (prevents rotation artifacts)
Success Criteria: Single continuous planet that zooms smoothly, rotates correctly, and maintains visual consistency.

Phase 3.5: Camera Positioning & Visual Consistency Fixes ⏱️ 2 hours
Goal: Fix camera behavior and visual consistency
Deliverables:
* ✅ Segment rotation to top (12 o'clock position) before zooming
* ✅ Consistent colors (core always brown/orange, crust always brown)
* ✅ Camera positioned at fixed location relative to planet center (NOT following segment)
* ✅ Camera stays fixed during rotation (moves only during zoom transitions)
* ✅ Configurable camera offset (CAMERA_OFFSET_Y: -40px)
* ✅ Removed duplicate/conflicting visual elements
* ✅ Removed buggy `updateCameraForSelectedSegment()` function
* ✅ Added visual debug markers (red crosshair at planet center, green dot at top, blue dot at camera target)
Success Criteria: Clicking segment rotates it to top, camera frames it perfectly, colors stay consistent. Camera never moves during rotation - planet rotates through fixed viewport.

Phase 3.6: Full Screen & Input Fixes ⏱️ 1 hour
Goal: Full screen canvas and robust input handling
Deliverables:
* ✅ Canvas uses full window dimensions (window.innerWidth, window.innerHeight)
* ✅ Scale mode set to RESIZE for true full screen
* ✅ Window resize handler updates game size dynamically
* ✅ MainScene resize handler updates center positions and camera
* ✅ Fixed drag detection bug (added pointer.isDown check)
* ✅ Added pointer exit handlers (pointerout, pointerupoutside) to stop dragging when pointer leaves canvas
Success Criteria: Game fills entire browser window, resizes correctly, dragging only works when mouse is pressed, dragging stops when pointer leaves canvas.

Phase 4: Segment Interaction & State Changes ⏱️ 6 hours
Goal: Click segments to harvest, build, interact
Deliverables:
* ✅ Click forest segment → SegmentDetailPanel shows
* ✅ Harvest button → Segment becomes "cleared", money decreases
* ✅ Click cleared segment → BuildMenuPanel shows
* ✅ Build button → Building appears, money decreases
* ✅ React state syncs with Phaser rendering
* ✅ Buildings render with correct placeholder image
Success Criteria: You can harvest a tree, then build a house on the cleared segment.

Phase 5: Real-Time Economy & Power System ⏱️ 10 hours
Goal: Implement real-time economy and power flow
Deliverables:
* ✅ Real-time game loop (60 FPS visual, 1 second economic ticks)
* ✅ Time controls: Pause, 1x, 2x, 5x speed
* ✅ Power allocation algorithm (priority by distance)
* ✅ Power plants generate power only when active (fuel available)
* ✅ Buildings consume power (show powered/unpowered state)
* ✅ Continuous income generation from powered buildings
* ✅ Fuel consumption system (extract from occupied segments)
* ✅ Resource updates displayed in HUD (real-time)
* ✅ Power range visualization (static highlight + animated particles)
Success Criteria: You can build a coal plant, power a house, see income increase continuously, and watch fuel deplete over time.

Phase 6: Real-Time Pollution System ⏱️ 8 hours
Goal: Pollution generation, spread, and visual feedback in real-time
Deliverables:
* ✅ Continuous pollution generation from active power plants (per minute)
* ✅ Pollution diffusion every 10 seconds (10% transfer to neighbors)
* ✅ Tree mitigation system (local + global reduction)
* ✅ Atmosphere color transitions based on total pollution
* ✅ Pollution particles render based on tier (clean/moderate/heavy/severe)
* ✅ Visual pollution tiers per segment
* ✅ Pollution updates in real-time
Success Criteria: Running a coal plant for 2 minutes visibly pollutes the atmosphere, and trees reduce pollution over time.

Phase 7: Tech Tree ⏱️ 8 hours
Goal: Research system with unlockable technologies
Deliverables:
* ✅ TechTreeOverlay component
* ✅ Render nodes from tech_tree.json
* ✅ Purchase tech with research points
* ✅ Unlock new buildings
* ✅ Apply passive modifiers (pollution reduction, etc.)
Success Criteria: You can research Solar Power and build a solar farm.

Phase 8: Save/Load & Victory ⏱️ 4 hours
Goal: Persistence and win condition
Deliverables:
* ✅ Save game to localStorage (includes gameTime, not turn count)
* ✅ Continue button loads save
* ✅ Victory condition check every 5 seconds (current powered buildings, current pollution)
* ✅ Victory screen
* ✅ Save/load preserves fuel states, building states, tech unlocks
Success Criteria: You can save, close browser, reload, and continue with all state preserved (including fuel remaining, pollution levels, etc.).

Phase 9: Polish & Tutorial ⏱️ 6 hours
Goal: Tutorial steps, animations, sound effects (optional)
Deliverables:
* ✅ Tutorial overlay system
* ✅ Smooth zoom animations
* ✅ Particle effects (coins, smoke)
* ✅ Placeholder sound effects (click, build, etc.)
Success Criteria: New players understand core mechanics in 2 minutes.

Total Estimated Time: ~54 hours (spread over multiple sessions)

9. Design Q&A & Nuances

This section addresses all design questions and clarifies nuanced behaviors.

9.1 Power & Fuel System

Q1: Power allocation - If multiple power plants can reach the same building, how is power allocated?
A: Priority system based on distance from plant. Closest buildings get power first. When total generation < consumption, buildings furthest from plants lose power first. Ties broken by segment ID (lower first). See 5.2 Power System for full algorithm.

Q2: Fuel resources - How much fuel does each subsurface resource provide? Finite or infinite?
A: All resources are finite with varying capacities:
- coal_vein: 100 units, depletion multiplier 1.0
- oil_pocket: 150 units, depletion multiplier 1.0
- gas_deposit: 200 units, depletion multiplier 1.0
- geothermal: 10000 units, depletion multiplier 0.1 (10x slower depletion)
- uranium: 500 units, depletion multiplier 1.0

When fuel reaches 0, plant shuts down automatically (no power generation). Visual: Resource icon dims/grays when depleted. No fuel purchasing - scarcity forces strategic planning.

Q3: Fuel extraction - Can a power plant draw fuel from any segment, or only occupied segments?
A: Plants can ONLY extract fuel from segments they physically occupy.

Example:
- Coal plant occupies segments 10-11
- Segment 10 has coal_vein (100 fuel)
- Segment 11 has coal_vein (100 fuel)
→ Total available: 200 fuel

Cannot use fuel from segment 5 even if it has coal. Subsurface resources are always visible (even before clearing), allowing strategic planning.

9.2 Multi-Segment Buildings

Q4: Building placement - Must segments be adjacent? How does visual spanning work?
A: Adjacent required: 2-segment buildings must occupy N and N+1 (wraps at 63→0). Visual spanning: Building sprite is centered between segments, overlapping both.

Placement flow:
1. Click primary segment (e.g., 10)
2. Game highlights 10 + 11 in green (valid) or red (occupied/invalid)
3. Confirm → Building spans both

Invalid placements:
- Segment 11 already occupied → Cannot place
- Segment 11 is forest → Must clear BOTH segments first

Q5: Subsurface resources - What happens to resources in all occupied segments?
A: All occupied segments' resources are available to the building. Resources are NOT consumed/destroyed - they remain as permanent assets. When building demolished, resources stay in segments for future use.

Example:
- Segment 10: coal_vein (100)
- Segment 11: oil_pocket (150)
- Coal plant on 10-11 → Uses coal only (100), oil ignored but remains

Q16: Segment selection - Which ID for multi-segment buildings?
A: Select the primary segment (lower ID). Example: Coal plant occupies 10-11, click sprite → Segment 10 selected. UI shows: "Coal Plant (Segments 10-11)".

Q20: Multi-segment building wrap-around - How are buildings positioned when they span segments 63→0?
A: Wrap-around positioning uses angle normalization:
- Calculate angles for both segments
- If seg2 < seg1 (wrap-around case), add 2π to angle2
- Average the angles and normalize back to -π to π range
- Position building at normalized angle on planet circumference
- Width spans all occupied segments proportionally (minimum 40px for 2-segment buildings)
- Height: 40px for multi-segment buildings, 25-30px for single-segment

9.3 Pollution System

Q6: Pollution cap - Is there a maximum per segment?
A: No hard cap, but visual feedback tiers:
- clean (< 5): Blue atmosphere, no particles
- moderate (5-10): Yellow, light smog particles
- heavy (10-20): Orange, thick smoke particles
- severe (20+): Brown, visually "dead", heavy particles

Soft cap behavior: At 20+ pollution, excess spreads at normal rate.

Q7: Tree mitigation - Does each tree reduce adjacent segments or its own?
A: Trees have dual impact:
1. Local (adjacent segments): -0.5 pollution per minute to ~4 segments in each direction (8 total)
2. Global: -0.01 pollution per minute to total planet pollution (adds up with many trees)
3. Own segment: No special reduction (adjacent coverage is sufficient)

Example:
- Segment 10: 10 pollution
- Adjacent trees: segments 6-9 and 11-14 (8 trees)
- Segment 10 reduction: -4.0 per minute (8 × 0.5)
- Global pollution also reduces by -0.08 per minute (8 × 0.01)

Q8: Pollution spread - Does source reduce when spreading?
A: Yes, diffusion model (realistic). See 5.3 Pollution System for full algorithm. Trigger: Every 10 seconds (not every frame), configurable in game settings.

9.4 Economy & Research

Q9: Research points - 0.1 per building or total?
A: 0.1 RP per powered building per minute (real-time). Example: 5 powered buildings → +0.5 RP/minute, 20 powered buildings → +2.0 RP/minute. Additional sources: Harvesting trees: +1 RP instant. No cap on total RP.

Q10: Building upgrades - How do they work?
A: Standalone buildings with research prerequisites (not level-ups). See 5.5 Technology System for progression examples. Flow: Research tech → Unlock new building → Demolish old (50% refund) → Build new.

Q11: Demolition - Cost, refund, pollution impact?
A: Free to demolish (no cost). 50% refund of original build cost. Pollution: Removes ongoing source, existing pollution remains (must mitigate naturally). Small one-time reduction: -1 pollution on segment.

9.5 Victory & Game Flow

Q12: Victory conditions - Cumulative or current powered buildings?
A: Current (real-time) powered buildings at moment of check. Victory logic checks every 5 seconds:
- currentPoweredBuildings >= victoryConditions.poweredBuildings
- totalPollution <= victoryConditions.maxPollution

Pollution threshold: Not instant loss - just blocks victory until reduced below threshold.

Q13: Turn actions - Is there a limit?
A: ⚠️ NOT TURN-BASED - REAL-TIME GAME. Real-time system:
- Unlimited actions (constrained by money/resources)
- Buildings generate income continuously (per minute)
- Fuel depletes continuously
- Pollution generates/spreads continuously
- No "End Turn" button
- Player can build/harvest/research at any time (if resources available)

Game loop tick rate: 60 FPS for visuals, economic updates every 1 second. Research limit: Unlimited tech unlocks (if you have RP), no artificial cap.

Q14: Arc view rotation - Global planet or local camera?
A: Global planet rotation (affects both views). The planet always rotates around its center (planetContainer position). **CRITICAL FIX**: When zoomed in, the camera is positioned at a FIXED location relative to planet center - it does NOT follow the selected segment. The camera position is `(centerX, centerY - 220 + CAMERA_OFFSET_Y)` and remains constant during rotation. Behavior: Rotating in arc view rotates the entire planet, while the camera stays stationary - the top arc rotates through the fixed viewport like a Ferris wheel. Zoom out to circle → Planet maintains rotation. Circle view: Segment 0 is always at 12 o'clock (top) when rotation is 0. Maintains spatial continuity.

Q17: Drag vs Click behavior - How does the game distinguish between dragging and clicking?
A: The game uses thresholds to distinguish:
* **Drag threshold**: 5 pixels movement
* **Click threshold**: 200ms time limit
* **CRITICAL**: Drag only processes when `pointer.isDown` is true - prevents dragging when mouse is just moving (not pressed)
* **Pointer exit handlers**: `pointerout` and `pointerupoutside` events stop dragging when pointer leaves canvas or is released outside
* **Circle view**: Dragging rotates the planet (no zoom). Only distinct clicks (small movement, quick) on segments zoom in.
* **Arc view**: Dragging rotates the planet, camera stays fixed (planet rotates through viewport).
* Both views rotate around the same planet center for consistency.

9.6 Visual & UX Nuances

Q15: Power range visualization - Highlight all or show flow?
A: Hybrid approach:
- When placing power plant: Static green highlight on all segments in range, no particles yet
- When selecting existing plant: Static green highlight on range + animated electricity particles from plant → powered buildings only
- Unpowered buildings in range: Show gray outline
- Out of range: No indicator

Q18: Building visual colors - What colors represent different building types?
A: Visual color coding for placeholder buildings:
- Coal Plant: Yellow (0xffff00) - spans 2 segments, height 40px, width proportional to arc
- Gas Plant: Brown (0x654321) - spans 2 segments, height 40px, width proportional to arc
- Solar Farm: Gold (0xffd700) - spans 2 segments, height 40px, width proportional to arc
- Residential Houses: Gray (0x808080) - spans 1 segment, height 25px, width spans segment arc
- Trees: Green (0x00aa00) - spans 1 segment
- Multi-segment buildings: Centered between occupied segments, width spans all segments proportionally
- Wrap-around handling: Buildings spanning segments 63→0 are positioned correctly using angle normalization

Q19: User feedback - How are build errors communicated?
A: Toast notification system:
- Appears at top center of screen (80px from top, centered horizontally)
- Shows error messages for: insufficient funds, tech requirements, invalid placement, adjacent segment issues
- Shows success messages when buildings are placed
- Auto-fades after 3 seconds (configurable)
- Multiple toasts can stack vertically
- Types: success (green), error (red), info (blue)
- Uses event bus pattern: `window.gameEvents.emit('toast:show', { message, type })`
- React component: `ToastNotification.tsx` with `useToast` hook for state management

9.7 Critical Implementation Notes

1. This is NOT a turn-based game - it's a real-time incremental/idle game
2. All "per turn" references should be "per minute" in code/comments
3. Game loop runs continuously at 60 FPS, economic updates every 1 second
4. Add time controls: Pause, 1x, 2x, 5x speed (like typical incremental games)
5. Victory checks every 5 seconds (not every turn)
6. Keep all values configurable in JSON files for easy balancing
7. Fuel depletion: Multiple plants on same resource deplete faster (additive consumption)
8. Power allocation recalculated every economic tick (1 second)
9. Pollution diffusion: Every 10 seconds (configurable)
10. Subsurface resources: Always visible, never destroyed, fuel tracked per segment

9.8 Unified Planet Rendering System

**CRITICAL**: The game uses a SINGLE CONTINUOUS PLANET MODEL, not separate views.

**Planet Container Structure:**
* All planet elements are children of `planetContainer` (Phaser.Container)
* Container positioned at canvas center (centerX, centerY)
* Container rotation rotates entire planet around its center
* Visual layers (from innermost to outermost):
  1. Core Glow: Brown/orange gradient (radius 100px)
  2. Crust: Brown circle (radius 220px) - buildings/trees sit on edge
  3. Subsurface Resources: Colored circles (radius 150px)
  4. Surface Elements: Buildings/trees (radius 220px)
  5. Segment Dividers: NUM_SEGMENTS white lines (radius 250px)

**Wedge Overlay:**
* Separate scene-level container (NOT inside planetContainer)
* Positioned at (centerX, centerY) to align with planet
* Rotates independently to match planet rotation
* Only visible when zoomed out (fades when zooming in)
* Graphics drawn in container-relative coordinates

**Zoom System:**
* Zoomed Out (scale 1.0): Full circle visible, wedge overlay visible
* Zoomed In (scale 3.4): Top ~120° arc visible, wedge overlay hidden
* Camera positioned at fixed location: `(centerX, centerY - 220 + CAMERA_OFFSET_Y)` when zoomed in
* CAMERA_OFFSET_Y: -40px (configurable, negative = camera above top arc)
* Camera position is CONSTANT - does NOT change during rotation
* Smooth transitions (500ms, Cubic.easeInOut)

**Rotation System:**
* Planet always rotates around its center (planetContainer position)
* **CRITICAL**: When zoomed in, camera is FIXED at position relative to planet center
* Camera does NOT follow segments - it stays stationary while planet rotates through viewport
* Think of it like watching a Ferris wheel: you stand still (camera fixed), wheel rotates around center axle
* Drag rotation: 1 pixel = 0.01 radians
* Arrow keys: Rotate by one segment (2π/NUM_SEGMENTS radians)
* Rotation preserves spatial continuity between views

**Input Handling:**
* Drag threshold: 5 pixels movement
* Click threshold: 200ms time limit
* **CRITICAL**: Drag only processes when `pointer.isDown` is true (prevents dragging when mouse not pressed)
* Pointer exit handlers: `pointerout` and `pointerupoutside` stop dragging when pointer leaves canvas
* Circle view: Drag rotates, click zooms in
* Arc view: Drag rotates, camera stays fixed (planet rotates through viewport)
* Full screen: Canvas uses `window.innerWidth` and `window.innerHeight`, scales with window resize

**Removed Elements:**
* Atmospheric glow circle (was causing visual artifacts in corners)
* `updateCameraForSelectedSegment()` function (was causing camera to chase segments during rotation - architectural bug)

**Debug Markers (Temporary):**
* Red crosshair at planet center (visualizes rotation anchor point)
* Green dot at top of planet (segment 0 position)
* Blue dot at camera target (viewport center when zoomed in)
* These markers help verify rotation happens around planet center, not viewport bottom

**Full Screen Implementation:**
* Canvas uses `window.innerWidth` and `window.innerHeight` for full screen
* Scale mode: `Phaser.Scale.RESIZE` for true full screen
* Window resize handler updates game size dynamically
* MainScene resize handler updates center positions, planet container, and camera
* Planet and camera positions recalculate on window resize

**Camera Architecture (Critical Fix):**
* **Key Principle**: Camera position = function of planet center only, NOT segment position
* When zoomed in, camera is positioned at: `(centerX, centerY - 220 + CAMERA_OFFSET_Y)`
* This position is CONSTANT - it does NOT change during rotation
* Camera moves ONLY during zoom transitions (in/out), NEVER during rotation
* The buggy `updateCameraForSelectedSegment()` function was removed - it caused camera to "chase" segments
* **Visual Analogy**: Think of a Ferris wheel - you stand still (camera fixed), watching the wheel rotate around its central axle (planet center). The top car (top arc) moves through your field of view as the wheel turns. The previous bug moved the camera to "chase" the top car, making it seem like the wheel rotated around the car instead of the center axle.
