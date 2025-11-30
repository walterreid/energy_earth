### Phase 5 Prompt
```
Implement real-time-based economy and power system.

Given:
- Buildings can be placed on segments
- buildings.json defines powerGeneration, powerConsumption, incomePerSecond (configurable and default to 60 seconds - Most "per second" is likely goin to be set to some default NOT 1 second just for optimization)

Tasks:
1. Add REAL-TIME Counter in HUD

2. Implement REAL-TIME GAME. Real-time system:
- Unlimited actions (constrained by money/resources)
- Buildings generate income continuously (per minute)
- Fuel depletes continuously
- Pollution generates/spreads continuously
- No "End Turn" button
- Player can build/harvest/research at any time (if resources available)

Game loop tick rate: 60 FPS for visuals, economic updates every 5 second (but configurable). Research limit: Unlimited tech unlocks (if you have RP), no artificial cap.

3. Create power range calculation:
```typescript
   function isInPowerRange(plantSegment, buildingSegment, range) {
     const distance = Math.min(
       Math.abs(plantSegment - buildingSegment),
       64 - Math.abs(plantSegment - buildingSegment)
     );
     return distance <= range;
   }
```

4. Visual power indicators:
   - When power plant selected, highlight range in green glow
   - Powered buildings show green checkmark icon
   - Unpowered buildings show red X icon

5. Update HUD to show:
   - Power: Generated/Consumed (e.g., "⚡ 10/5")
   - Money updates per second (default 60 seconds, but configurable if I want faster )

6. Implement fuel consumption:
   - Coal plants consume # coal/per second (default to 10 second to keep optimized, but can be reduced to 1) from subsurface (upgraded plants may increase consumption rate but reduce the polution or decrease polution but increase consumption, etc)
   - If subsurface depleted, plant becomes inactive (all buildings become unpower unless another active power plant is available and has enough power to serve)

Success criteria:
- Building a coal plant generates X power (default 5 but configurable via json file)
- Houses within range are powered (range configurble but default to 5 in each direction)
- Powered houses generate income each second (default to 1, but configurable in json file)
- HUD shows accurate power stats
```

---

### Phase 6 Prompt
```
Implement pollution generation, spread, and visual effects.

Given:
- Realtime system processes each second
- buildings.json defines pollutionPerMinute

Tasks:
1. In gameReducer, add pollution calculation in realtime (per second, but configurable about how many seconds -- can be as low as 1 second):
   - Each active power plant adds pollutionPerMinute to its segment
   - Pollution spreads: each segment transfers 10% to adjacent segments

2. Create pollution diffusion algorithm:
```typescript
   function diffusePollution(segments) {
     const newPollution = segments.map(s => s.pollution);
     segments.forEach((seg, i) => {
       const left = (i - 1 + 64) % 64;
       const right = (i + 1) % 64;
       const transfer = seg.pollution * 0.1;
       newPollution[left] += transfer / 2;
       newPollution[right] += transfer / 2;
       newPollution[i] -= transfer;
     });
     return newPollution;
   }
```

3. Visual pollution effects in Phaser:
   - Atmosphere color (see getAtmosphereColor in GDD)
   - Segments with pollution > 5 show smoke particles
   - Trees show -0.5 pollution reduction icon

4. Add pollution counter to HUD (☠️ icon)

5. Pollution mitigation:
   - Each tree reduces pollution of adjacent segments by 0.5/per configurable number of seconds

Success criteria:
- Running coal plant for 5 seconds (this is configurable to as low as 1 second) increases pollution
- Atmosphere color shifts from blue to yellow
- Pollution spreads to nearby segments
- Trees visibly reduce pollution
```

---

### Phase 7 Prompt
```
Implement research/tech tree system.

Given:
- tech_tree.json defines nodes with prerequisites, costs, unlocks
- GameState includes tech.unlockedIds and tech.researchPoints

Tasks:
1. Create TechTreeOverlay component:
   - Blur background when open
   - Render 3 branches (Energy, Pollution, Infrastructure)
   - Show nodes connected by lines

2. Node rendering:
   - Available (prerequisites met): Green glow, clickable
   - Locked (missing prerequisites): Grayed out
   - Purchased: Gold checkmark

3. Click node → Show confirmation modal:
   - "Research [name] for [cost] RP?"
   - Confirm → dispatch({ type: 'RESEARCH_TECH', techId })

4. In gameReducer, implement RESEARCH_TECH:
   - Validate prerequisites and cost
   - Add to unlockedIds
   - Deduct research points
   - If tech unlocks buildings, add to available builds
   - If tech has effect, apply modifier (e.g., pollution reduction)

5. Update BuildMenuPanel to only show unlocked buildings

6. Research point generation:
   - Money 100 (configurable): 1 RP
   - Powered buildings: +1 RP per confiburable second (default to 10)

Success criteria:
- Tech tree displays with correct locked/unlocked states
- Researching Solar Power unlocks solar farms
- Passive effects (e.g., pollution reduction) apply correctly
```

---

### Phase 8 Prompt
```
Implement save/load system and victory condition.

Given:
- GameState contains full game state
- worlds/*.json define victoryConditions

Tasks:
1. Create useSaveLoad hook:
```typescript
   function useSaveLoad() {
     const saveGame = (state) => {
       const saveData = {
         saveVersion: '1.0',
         timestamp: new Date().toISOString(),
         worldId: state.meta.worldId,
         planetName: state.meta.planetName,
         gameState: state
       };
       localStorage.setItem('powerPlanetsSave', JSON.stringify(saveData));
     };

     const loadGame = () => {
       const data = localStorage.getItem('powerPlanetsSave');
       return data ? JSON.parse(data).gameState : null;
     };

     return { saveGame, loadGame };
   }
```

2. Add "Save Game" button in Pause Menu

3. Update Main Menu:
   - Show "Continue" only if save exists
   - Continue → Load save and start game

4. Victory condition check:
   - At end of a configurable number of seconds (default to 20), check:
     * Powered buildings >= victoryConditions.poweredBuildings
     * Pollution <= victoryConditions.maxPollution
   - If both true → Show victory screen

5. Create VictoryScreen component:
   - "Congratulations! You powered [X] buildings with [Y] pollution."
   - Final score calculation
   - "Play Again" and "Main Menu" buttons

Success criteria:
- You can save mid-game
- Closing and reopening browser loads saved game
- Achieving victory conditions triggers victory screen
```

---

### Phase 9 Prompt
```
Add tutorial system and polish.

Given:
- worlds/tutorial.json contains tutorialSteps array
- Game has all core mechanics working

Tasks:
1. Create TutorialOverlay component:
   - Shows message box with tutorial text
   - Highlights specific segments (yellow pulsing outline)
   - "Next" button advances step
   - "Skip Tutorial" option

2. Tutorial step triggers:
   - 'game_start': Welcome message
   - 'segment_clicked': "Great! Now harvest this tree."
   - 'segment_cleared': "Build a power plant here."
   - etc.

3. Animation polish:
   - Smooth zoom transitions (already done)
   - Coin pop-up animation when gaining money
   - Building placement "construction" animation (brief)
   - Particle burst when harvesting trees

4. Sound effects (optional, use Howler.js):
   - Click: soft beep
   - Build: construction sound
   - Harvest: tree falling
   - End turn: cash register

5. UI polish:
   - Button hover states
   - Loading spinner during PreloadScene
   - Tooltips on hover (show building stats without clicking)

Success criteria:
- Tutorial guides new player through first 5 actions
- Animations feel smooth and satisfying
- UI is intuitive and responsive


Phase 9 will come after 5-8