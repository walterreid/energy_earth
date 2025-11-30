import { GameState, GameAction } from '../types/game.types';
import { getBuildingDefinition } from '../utils/buildingCache';
import { GAME_CONFIG } from '../game/config/gameConfig';
import { allocatePower, getPowerPlants } from '../game/utils/powerSystem';
import { diffusePollution, applyTreeMitigation } from '../game/utils/pollutionSystem';
import { checkVictoryConditions } from '../game/utils/victorySystem';

export function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case 'SELECT_SEGMENT':
      return {
        ...state,
        meta: {
          ...state.meta,
          selectedSegment: action.id,
        },
      };

    case 'SET_VIEW':
      return {
        ...state,
        meta: {
          ...state.meta,
          currentView: action.view,
        },
      };

    case 'SET_PAUSED':
      return {
        ...state,
        meta: {
          ...state.meta,
          isPaused: action.paused,
        },
      };

    case 'SET_TIME_SPEED':
      return {
        ...state,
        meta: {
          ...state.meta,
          timeSpeed: action.speed,
          isPaused: false, // Unpause when changing speed
        },
      };

    case 'UPDATE_GAME_TIME':
      return {
        ...state,
        meta: {
          ...state.meta,
          gameTime: action.time,
        },
      };

    case 'UPDATE_RESOURCES':
      return {
        ...state,
        resources: {
          ...state.resources,
          ...action.resources,
        },
      };

    case 'UPDATE_SEGMENT':
      return {
        ...state,
        planet: {
          ...state.planet,
          segments: state.planet.segments.map((seg) =>
            seg.id === action.id ? { ...seg, ...action.segment } : seg
          ),
        },
      };

    case 'TOGGLE_BUILD_MENU':
      return {
        ...state,
        ui: {
          ...state.ui,
          showBuildMenu: !state.ui.showBuildMenu,
        },
      };

    case 'TOGGLE_TECH_TREE':
      return {
        ...state,
        ui: {
          ...state.ui,
          showTechTree: !state.ui.showTechTree,
        },
      };

    case 'UNLOCK_TECH':
      return {
        ...state,
        tech: {
          ...state.tech,
          unlockedIds: [...state.tech.unlockedIds, action.techId],
        },
      };

    case 'START_NEW_GAME':
      return {
        ...state,
        meta: {
          ...state.meta,
          planetName: action.planetName,
          gameTime: 0,
          currentView: 'circle',
          selectedSegment: null,
        },
        resources: {
          money: action.startingResources.money,
          power: { generated: 0, consumed: 0 },
          pollution: 0,
          researchPoints: action.startingResources.researchPoints,
        },
        planet: {
          segments: action.segments,
          rotation: 0,
          zoom: 1,
        },
        tech: {
          unlockedIds: action.unlockedTech,
        },
        ui: {
          showBuildMenu: false,
          showTechTree: false,
        },
      };

    case 'HARVEST_SEGMENT': {
      const segment = state.planet.segments.find(s => s.id === action.id);
      if (!segment || segment.type !== 'forest' || state.resources.money < 500) {
        return state; // Invalid harvest or insufficient funds
      }

      return {
        ...state,
        resources: {
          ...state.resources,
          money: state.resources.money + 500,
          researchPoints: state.resources.researchPoints + 1,
        },
        planet: {
          ...state.planet,
          segments: state.planet.segments.map(s =>
            s.id === action.id
              ? { ...s, type: 'cleared' as const, treeVariant: undefined, rockType: undefined }
              : s
          ),
        },
      };
    }

    case 'BUILD_SEGMENT': {
      const segment = state.planet.segments.find(s => s.id === action.segmentId);
      if (!segment || segment.type !== 'cleared') {
        // Emit toast for invalid location
        if (window.gameEvents) {
          window.gameEvents.emit('toast:show', {
            message: 'Cannot build here: Segment must be cleared first',
            type: 'error',
          });
        }
        return state; // Invalid build location
      }

      // Get building definition from cache
      const buildingData = getBuildingDefinition(action.buildingType);
      if (!buildingData) {
        console.error(`Building definition not found: ${action.buildingType}`);
        if (window.gameEvents) {
          window.gameEvents.emit('toast:show', {
            message: 'Building type not found',
            type: 'error',
          });
        }
        return state;
      }

      // Check tech requirement
      if (buildingData.requiresTech && !state.tech.unlockedIds.includes(buildingData.requiresTech)) {
        if (window.gameEvents) {
          window.gameEvents.emit('toast:show', {
            message: `Tech requirement not met: ${buildingData.requiresTech}`,
            type: 'error',
          });
        }
        return state;
      }

      // Check funds
      if (state.resources.money < buildingData.cost) {
        if (window.gameEvents) {
          window.gameEvents.emit('toast:show', {
            message: `Insufficient funds: Need $${buildingData.cost.toLocaleString()}`,
            type: 'error',
          });
        }
        return state; // Insufficient funds
      }

      // Validate multi-segment placement
      const occupiedSegments = [action.segmentId];
      if (buildingData.segmentsOccupied > 1) {
        const nextSegmentId = (action.segmentId + 1) % GAME_CONFIG.NUM_SEGMENTS;
        const nextSegment = state.planet.segments.find(s => s.id === nextSegmentId);
        if (!nextSegment || nextSegment.type !== 'cleared') {
          if (window.gameEvents) {
            window.gameEvents.emit('toast:show', {
              message: `Adjacent segment ${nextSegmentId} must be cleared first`,
              type: 'error',
            });
          }
          return state; // Adjacent segment not available
        }
        occupiedSegments.push(nextSegmentId);
      }

      // Check if any occupied segment already has a building
      const hasExistingBuilding = occupiedSegments.some(id => {
        const seg = state.planet.segments.find(s => s.id === id);
        return seg && seg.type === 'built';
      });
      if (hasExistingBuilding) {
        if (window.gameEvents) {
          window.gameEvents.emit('toast:show', {
            message: 'Segment already occupied by another building',
            type: 'error',
          });
        }
        return state; // Segment already occupied
      }

      // Create building object
      const building = {
        type: action.buildingType,
        primarySegment: action.segmentId,
        occupiedSegments,
        powered: false,
        active: true,
        timeBuilt: state.meta.gameTime,
      };

      // For power plants, check fuel availability from occupied segments
      if (buildingData.fuelType) {
        // Map fuel types to subsurface resource types
        const fuelTypeMap: Record<string, string> = {
          'coal': 'coal_vein',
          'gas': 'gas_deposit',
          'oil': 'oil_pocket',
          'uranium': 'uranium',
          'geothermal': 'geothermal',
        };
        
        const requiredSubsurfaceType = fuelTypeMap[buildingData.fuelType] || buildingData.fuelType;
        
        const hasFuel = occupiedSegments.some(id => {
          const seg = state.planet.segments.find(s => s.id === id);
          return seg && seg.subsurface.type === requiredSubsurfaceType && seg.subsurface.fuelRemaining > 0;
        });
        building.active = hasFuel;
      }

      // Update segments - only primary segment gets the full building object
      const updatedSegments = state.planet.segments.map(s => {
        if (occupiedSegments.includes(s.id)) {
          if (s.id === action.segmentId) {
            // Primary segment gets the building
            return {
              ...s,
              type: 'built' as const,
              building,
            };
          } else {
            // Other occupied segments reference the same building but mark as occupied
            return {
              ...s,
              type: 'built' as const,
              building: {
                ...building,
                primarySegment: action.segmentId, // Keep reference to primary
              },
            };
          }
        }
        return s;
      });

      // Emit success toast
      if (window.gameEvents) {
        window.gameEvents.emit('toast:show', {
          message: `${buildingData.name} built successfully!`,
          type: 'success',
        });
      }

      return {
        ...state,
        resources: {
          ...state.resources,
          money: state.resources.money - buildingData.cost,
        },
        planet: {
          ...state.planet,
          segments: updatedSegments,
        },
      };
    }

    case 'DEMOLISH_SEGMENT': {
      const segment = state.planet.segments.find(s => s.id === action.id);
      if (!segment || segment.type !== 'built' || !segment.building) {
        return state; // Invalid demolish
      }

      // Get building cost from cache for refund calculation
      const buildingData = getBuildingDefinition(segment.building.type);
      const buildingCost = buildingData?.cost || 1000; // Fallback if not found
      const refund = buildingCost * 0.5;

      // Get all occupied segments for this building
      const occupiedSegments = segment.building.occupiedSegments;

      // Clear building from all occupied segments
      const updatedSegments = state.planet.segments.map(s => {
        if (occupiedSegments.includes(s.id)) {
          return {
            ...s,
            type: 'cleared' as const,
            building: undefined,
            pollution: Math.max(0, s.pollution - 1), // Small pollution reduction
          };
        }
        return s;
      });

      return {
        ...state,
        resources: {
          ...state.resources,
          money: state.resources.money + refund,
        },
        planet: {
          ...state.planet,
          segments: updatedSegments,
        },
      };
    }

    case 'ECONOMIC_TICK': {
      if (state.meta.isPaused) {
        return state;
      }

      const deltaTime = action.deltaTime; // milliseconds
      const timeMultiplier = state.meta.timeSpeed;
      const scaledDelta = deltaTime * timeMultiplier;
      const deltaSeconds = scaledDelta / 1000; // Convert to seconds

      let newState = { ...state };
      let segmentsUpdated = false;
      let resourcesUpdated = false;

      // 1. Generate income from powered buildings
      let incomeGenerated = 0;
      newState.planet.segments.forEach(seg => {
        if (seg.building && seg.building.powered) {
          const buildingData = getBuildingDefinition(seg.building.type);
          if (buildingData && buildingData.incomePerMinute) {
            // Convert per-minute to per-second: incomePerMinute / 60 * deltaSeconds
            const income = (buildingData.incomePerMinute / 60) * deltaSeconds;
            incomeGenerated += income;
          }
        }
      });
      if (incomeGenerated > 0) {
        newState.resources.money += incomeGenerated;
        resourcesUpdated = true;
      }

      // 2. Consume fuel from power plants
      const updatedSegments = newState.planet.segments.map(seg => {
        if (seg.building && seg.building.active) {
          const buildingData = getBuildingDefinition(seg.building.type);
          if (buildingData && buildingData.fuelType && buildingData.fuelConsumptionRate) {
            // Calculate consumption: fuelConsumptionRate / 60 * deltaSeconds
            const consumption = (buildingData.fuelConsumptionRate / 60) * deltaSeconds;
            
            // Extract fuel from occupied segments
            // Map fuel types to subsurface resource types
            const fuelTypeMap: Record<string, string> = {
              'coal': 'coal_vein',
              'gas': 'gas_deposit',
              'oil': 'oil_pocket',
              'uranium': 'uranium',
              'geothermal': 'geothermal',
            };
            
            const requiredSubsurfaceType = fuelTypeMap[buildingData.fuelType] || buildingData.fuelType;
            let totalFuelAvailable = 0;
            
            seg.building.occupiedSegments.forEach(occupiedId => {
              const occupiedSeg = newState.planet.segments.find(s => s.id === occupiedId);
              if (occupiedSeg && occupiedSeg.subsurface.type === requiredSubsurfaceType) {
                totalFuelAvailable += occupiedSeg.subsurface.fuelRemaining;
              }
            });

            if (totalFuelAvailable > 0) {
              // Consume fuel from occupied segments (distribute consumption)
              let remainingConsumption = consumption;
              const updatedSegs = newState.planet.segments.map(s => {
                if (seg.building!.occupiedSegments.includes(s.id) && 
                    s.subsurface.type === requiredSubsurfaceType && 
                    remainingConsumption > 0) {
                  const consumed = Math.min(s.subsurface.fuelRemaining, remainingConsumption);
                  remainingConsumption -= consumed;
                  return {
                    ...s,
                    subsurface: {
                      ...s.subsurface,
                      fuelRemaining: Math.max(0, s.subsurface.fuelRemaining - consumed),
                    },
                  };
                }
                return s;
              });
              newState.planet.segments = updatedSegs;
              segmentsUpdated = true;

              // Update building fuel remaining (sum of occupied segments)
              let newFuelRemaining = 0;
              seg.building.occupiedSegments.forEach(occupiedId => {
                const occupiedSeg = newState.planet.segments.find(s => s.id === occupiedId);
                if (occupiedSeg && occupiedSeg.subsurface.type === requiredSubsurfaceType) {
                  newFuelRemaining += occupiedSeg.subsurface.fuelRemaining;
                }
              });

              // Update building active status
              if (newFuelRemaining <= 0) {
                return {
                  ...seg,
                  building: {
                    ...seg.building,
                    active: false,
                    fuelRemaining: 0,
                  },
                };
              } else {
                return {
                  ...seg,
                  building: {
                    ...seg.building,
                    fuelRemaining: newFuelRemaining,
                  },
                };
              }
            } else {
              // No fuel available, deactivate
              return {
                ...seg,
                building: {
                  ...seg.building,
                  active: false,
                  fuelRemaining: 0,
                },
              };
            }
          }
        }
        return seg;
      });
      if (segmentsUpdated) {
        newState.planet.segments = updatedSegments;
      }

      // 3. Allocate power (after fuel consumption)
      newState.planet.segments = allocatePower(newState.planet.segments);
      segmentsUpdated = true;

      // 4. Calculate power stats
      let totalGenerated = 0;
      let totalConsumed = 0;
      const powerPlants = getPowerPlants(newState.planet.segments);
      powerPlants.forEach(({ segment }) => {
        if (segment.building?.active) {
          const plantData = getBuildingDefinition(segment.building.type);
          if (plantData) {
            totalGenerated += plantData.powerGeneration || 0;
          }
        }
      });
      // Apply power efficiency modifier
      const powerEfficiency = newState.tech.modifiers?.powerEfficiency || 0;
      newState.planet.segments.forEach(seg => {
        if (seg.building && seg.building.powered && !seg.building.type.includes('power')) {
          const buildingData = getBuildingDefinition(seg.building.type);
          if (buildingData) {
            // Apply efficiency modifier (reduce consumption)
            const consumption = (buildingData.powerConsumption || 0) * (1 - powerEfficiency);
            totalConsumed += consumption;
          }
        }
      });
      newState.resources.power = { generated: totalGenerated, consumed: totalConsumed };
      resourcesUpdated = true;

      // 5. Generate pollution from active power plants
      // Apply pollution reduction modifier if tech unlocked
      const pollutionReduction = newState.tech.modifiers?.pollutionReduction || 0;
      let totalPollutionGenerated = 0;
      newState.planet.segments = newState.planet.segments.map(seg => {
        if (seg.building && seg.building.active) {
          const buildingData = getBuildingDefinition(seg.building.type);
          if (buildingData && buildingData.pollutionPerMinute) {
            // Calculate: pollutionPerMinute / 60 * deltaSeconds
            // Apply pollution reduction modifier
            const basePollution = (buildingData.pollutionPerMinute / 60) * deltaSeconds;
            const pollution = basePollution * (1 - pollutionReduction);
            totalPollutionGenerated += pollution;
            return {
              ...seg,
              pollution: seg.pollution + pollution,
            };
          }
        }
        return seg;
      });
      if (totalPollutionGenerated > 0) {
        newState.resources.pollution += totalPollutionGenerated;
        segmentsUpdated = true;
        resourcesUpdated = true;
      }

      // 6. Apply tree mitigation (every tick)
      const { updatedSegments: treeMitigatedSegments, globalReduction } = applyTreeMitigation(
        newState.planet.segments,
        deltaSeconds
      );
      newState.planet.segments = treeMitigatedSegments;
      if (globalReduction > 0) {
        newState.resources.pollution = Math.max(0, newState.resources.pollution - globalReduction);
        segmentsUpdated = true;
        resourcesUpdated = true;
      }

      // 7. Diffuse pollution (every POLLUTION_DIFFUSION_INTERVAL_MS)
      const diffusionIntervalSeconds = GAME_CONFIG.POLLUTION_DIFFUSION_INTERVAL_MS / 1000;
      if (Math.floor(newState.meta.gameTime / diffusionIntervalSeconds) !== 
          Math.floor((newState.meta.gameTime - deltaSeconds) / diffusionIntervalSeconds)) {
        newState.planet.segments = diffusePollution(newState.planet.segments);
        segmentsUpdated = true;
      }

      // 8. Generate research points from powered buildings
      let researchPointsGenerated = 0;
      newState.planet.segments.forEach(seg => {
        if (seg.building && seg.building.powered) {
          // 0.1 RP per building per minute = 0.1 / 60 * deltaSeconds
          researchPointsGenerated += (GAME_CONFIG.RESEARCH_POINT_RATE_PER_BUILDING / 60) * deltaSeconds;
        }
      });
      if (researchPointsGenerated > 0) {
        newState.resources.researchPoints += researchPointsGenerated;
        resourcesUpdated = true;
      }

      // 9. Update game time
      newState.meta.gameTime += deltaSeconds;

      // 10. Check victory conditions (every VICTORY_CHECK_INTERVAL_MS)
      const victoryCheckIntervalSeconds = GAME_CONFIG.VICTORY_CHECK_INTERVAL_MS / 1000;
      if (Math.floor(newState.meta.gameTime / victoryCheckIntervalSeconds) !== 
          Math.floor((newState.meta.gameTime - deltaSeconds) / victoryCheckIntervalSeconds)) {
        // Victory conditions should be cached from world data
        const worldData = (window as any).worldDataCache;
        if (worldData && worldData.victoryConditions) {
          const result = checkVictoryConditions(newState, worldData.victoryConditions);
          if (result.victory && window.gameEvents) {
            window.gameEvents.emit('victory:achieved', result);
          }
        }
      }

      // Emit events for Phaser/React sync
      if (segmentsUpdated && window.gameEvents) {
        window.gameEvents.emit('planet:changed', newState.planet.segments);
      }
      if (resourcesUpdated && window.gameEvents) {
        window.gameEvents.emit('resources:changed', newState.resources);
      }

      return newState;
    }

    case 'RESEARCH_TECH': {
      // Get tech tree data from cache
      const techTreeData = (window as any).techTreeCache;
      if (!techTreeData) {
        console.error('Tech tree data not loaded');
        return state;
      }

      // Find the tech node
      const techNode = techTreeData.nodes.find((node: any) => node.id === action.techId);
      if (!techNode) {
        console.error(`Tech node not found: ${action.techId}`);
        return state;
      }

      // Check if already unlocked
      if (state.tech.unlockedIds.includes(action.techId)) {
        console.warn(`Tech already unlocked: ${action.techId}`);
        return state;
      }

      // Validate prerequisites
      const prerequisitesMet = techNode.prerequisites.every((prereq: string) =>
        state.tech.unlockedIds.includes(prereq)
      );
      if (!prerequisitesMet) {
        console.warn(`Prerequisites not met for: ${action.techId}`);
        return state;
      }

      // Check cost
      if (state.resources.researchPoints < techNode.cost) {
        console.warn(`Insufficient research points for: ${action.techId}`);
        return state;
      }

      // Apply tech unlock
      const newUnlockedIds = [...state.tech.unlockedIds, action.techId];

      // Apply modifiers if effect exists
      const currentModifiers = state.tech.modifiers || {};
      let newModifiers = { ...currentModifiers };

      if (techNode.effect) {
        if (techNode.effect.type === 'pollution_reduction') {
          // Accumulate pollution reduction (can stack)
          const currentReduction = currentModifiers.pollutionReduction || 0;
          newModifiers.pollutionReduction = Math.min(1, currentReduction + techNode.effect.value);
        } else if (techNode.effect.type === 'power_efficiency') {
          // Accumulate power efficiency (can stack)
          const currentEfficiency = currentModifiers.powerEfficiency || 0;
          newModifiers.powerEfficiency = Math.min(1, currentEfficiency + techNode.effect.value);
        }
      }

      return {
        ...state,
        resources: {
          ...state.resources,
          researchPoints: state.resources.researchPoints - techNode.cost,
        },
        tech: {
          ...state.tech,
          unlockedIds: newUnlockedIds,
          modifiers: newModifiers,
        },
      };
    }

    case 'LOAD_GAME': {
      // Restore full game state from save
      return action.gameState;
    }

    default:
      return state;
  }
}

