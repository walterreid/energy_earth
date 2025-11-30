import Phaser from 'phaser';
import { Segment } from '../../types/game.types';
import { GAME_CONFIG } from '../config/gameConfig';

interface SegmentGraphics {
  graphics: Phaser.GameObjects.Graphics;
  polygon: Phaser.Geom.Polygon;
  segment: Segment;
  resourceCircle?: Phaser.GameObjects.Arc;
}

// Zoom configuration constants
const ZOOM_CONFIG = {
  ZOOMED_OUT_SCALE: 1.0,
  ZOOMED_IN_SCALE: 3.4,
  
  // Camera positioning when zoomed in:
  // Planet center: (centerX, centerY)
  // Top of planet crust: (centerX, centerY - 220)
  // CAMERA_OFFSET_Y: Vertical offset from top of planet
  // Negative = camera center is ABOVE top arc (top arc appears below viewport center)
  // Positive = camera center is BELOW top arc (top arc appears above viewport center)
  // 
  // Example: -180 means camera is 180px above planet top
  // Top arc at centerY - 220, camera at centerY - 220 - 180 = centerY - 400
  // Viewport center is at centerY - 400, so top arc appears 180px below viewport center
  CAMERA_OFFSET_Y: -40,
  
  TRANSITION_DURATION: 500,
};

export default class MainScene extends Phaser.Scene {
  private segments: Segment[] = [];
  private segmentGraphics: Map<number, SegmentGraphics> = new Map();
  private hoveredSegmentId: number | null = null;
  private centerX: number = 0;
  private centerY: number = 0;
  
  // Unified planet model
  private planetContainer: Phaser.GameObjects.Container | null = null;
  private wedgeOverlay: Phaser.GameObjects.Container | null = null;
  private currentZoom: number = 1.0;
  private planetRotation: number = 0; // Rotation in radians
  private isDragging: boolean = false;
  private dragStartX: number = 0;
  private dragStartY: number = 0;
  private dragStartRotation: number = 0;
  private dragStartTime: number = 0;
  private clickThreshold: number = 5; // Pixels moved to consider it a drag
  private clickTimeThreshold: number = 200; // Milliseconds to consider it a click
  private currentView: 'circle' | 'arc' = 'circle';
  private debugEnabled: boolean = false;
  
  // Power visualization
  private selectedPowerPlantId: number | null = null;
  private powerRangeHighlight: Phaser.GameObjects.Graphics | null = null;
  private powerStatusIndicators: Map<number, Phaser.GameObjects.Container> = new Map();
  private debugLines: (Phaser.GameObjects.Line | Phaser.GameObjects.Arc)[] = [];
  
  // Game loop state
  private accumulatedTime: number = 0;

  constructor() {
    super({ key: 'MainScene' });
  }

  create() {
    // Set background
    this.cameras.main.setBackgroundColor('#1a1a2e');
    
    // Get center of canvas (use actual camera dimensions for full screen)
    this.centerX = this.cameras.main.width / 2;
    this.centerY = this.cameras.main.height / 2;
    
    // Handle window resize to update center position
    this.scale.on('resize', this.handleResize, this);

    // Initialize segments from React state (source of truth)
    // React state will be loaded via state:initialized event
    this.segments = Array.from({ length: GAME_CONFIG.NUM_SEGMENTS }, (_, i) => ({
      id: i,
      type: 'forest' as const,
      subsurface: {
        type: null,
        fuelRemaining: 0,
      },
      pollution: 0,
    }));

    // Create unified planet container at canvas center
    this.planetContainer = this.add.container(this.centerX, this.centerY);
    
    // Center camera on planet initially
    this.cameras.main.centerOn(this.centerX, this.centerY);
    this.cameras.main.setZoom(ZOOM_CONFIG.ZOOMED_OUT_SCALE);
    this.currentZoom = ZOOM_CONFIG.ZOOMED_OUT_SCALE;
    
    // Render the unified planet
    this.renderUnifiedPlanet();

    // Add visual debug markers to verify rotation center and camera positioning
    // Red crosshair at planet center (should be below viewport when zoomed in)
    const centerMarkerH = this.add.line(0, 0, -50, 0, 50, 0, 0xff0000, 1);
    const centerMarkerV = this.add.line(0, 0, 0, -50, 0, 50, 0xff0000, 1);
    centerMarkerH.setLineWidth(3);
    centerMarkerV.setLineWidth(3);
    this.planetContainer!.add(centerMarkerH);
    this.planetContainer!.add(centerMarkerV);
    
    // Green marker at top of planet (segment 0 position)
    const topMarker = this.add.circle(0, -220, 8, 0x00ff00, 0.8);
    this.planetContainer!.add(topMarker);
    
    // Blue circle showing camera target area when zoomed in
    const cameraTargetY = -220 + ZOOM_CONFIG.CAMERA_OFFSET_Y;
    const cameraTarget = this.add.circle(0, cameraTargetY, 5, 0x0000ff, 0.6);
    this.planetContainer!.add(cameraTarget);

    // Set up input handlers
    this.input.on('pointermove', this.handlePointerMove, this);
    this.input.on('pointerdown', this.handlePointerDown, this);
    this.input.on('pointerup', this.handlePointerUp, this);
    
    // Add pointer exit handlers to ensure dragging stops if pointer leaves canvas
    this.input.on('pointerout', () => {
      this.isDragging = false;
    });
    
    this.input.on('pointerupoutside', () => {
      this.isDragging = false;
    });
    
    // Listen for events from React
    if (window.gameEvents) {
      window.gameEvents.on('segment:clicked', this.handleSegmentClick, this);
      window.gameEvents.on('zoom:out', this.handleZoomOut, this);
      window.gameEvents.on('planet:rotate', this.handleRotate, this);
      
      // Listen for state initialization and planet changes
      window.gameEvents.on('state:initialized', this.handleStateInitialized, this);
      window.gameEvents.on('planet:changed', this.handlePlanetChanged, this);
      
      // Listen for debug toggle
      window.gameEvents.on('debug:toggle', this.handleDebugToggle, this);
    }

    // Keyboard controls for rotation
    this.input.keyboard?.on('keydown-LEFT', () => this.rotatePlanet(1));
    this.input.keyboard?.on('keydown-RIGHT', () => this.rotatePlanet(-1));
  }

  private renderUnifiedPlanet() {
    if (!this.planetContainer) return;

    // Clear existing graphics (wedge overlay is managed separately at scene level)
    this.planetContainer.removeAll(true);
    
    this.segmentGraphics.clear();

    // Layer 1 - Core Glow (brown/orange gradient, always visible)
    const coreGradient = this.add.graphics();
    // Create gradient effect with multiple circles
    for (let i = 0; i < 5; i++) {
      const radius = 100 - (i * 15);
      const alpha = 0.8 - (i * 0.1);
      const color = i < 2 ? 0xff6600 : 0xff0000; // Orange to red transition
      coreGradient.fillStyle(color, alpha);
      coreGradient.fillCircle(0, 0, radius);
    }
    this.planetContainer.add(coreGradient);

    // Layer 2 - Crust (brown circle, always visible)
    // NOTE: Removed atmospheric glow circle - it was causing visual artifacts
    const crust = this.add.circle(0, 0, 220, 0x8b4513); // Brown, larger radius
    this.planetContainer.add(crust);

    // Layer 4 - Subsurface resources (visible when zoomed in)
    const resourceColors: Record<string, number> = {
      coal_vein: 0x000000,
      oil_pocket: 0x654321,
      gas_deposit: 0xa9a9a9,
      geothermal: 0xff6600,
      uranium: 0x00ff00,
    };

    this.segments.forEach((seg, i) => {
      if (!seg.subsurface || !seg.subsurface.type) return;
      
      // Angle relative to container (container rotation handles planet rotation)
      const angle = (i / GAME_CONFIG.NUM_SEGMENTS) * Math.PI * 2 - Math.PI / 2;
      const x = Math.cos(angle) * 150;
      const y = Math.sin(angle) * 150;
      
      const resource = this.add.circle(x, y, 15, resourceColors[seg.subsurface.type] || 0xffffff);
      resource.setAlpha(this.currentZoom > 1.5 ? 1 : 0.3); // More visible when zoomed in
      this.planetContainer?.add(resource);
    });

    // Layer 5 - Surface (buildings/trees on crust edge)
    this.segments.forEach((seg, i) => {
      // Calculate segment arc boundaries
      // Segment i spans from angle i to angle i+1
      const startAngle = (i / GAME_CONFIG.NUM_SEGMENTS) * Math.PI * 2 - Math.PI / 2;
      const endAngle = ((i + 1) / GAME_CONFIG.NUM_SEGMENTS) * Math.PI * 2 - Math.PI / 2;
      const midAngle = (startAngle + endAngle) / 2; // Midpoint of segment arc
      
      // Calculate arc width at crust radius (220px)
      const arcWidth = (Math.PI * 2 / GAME_CONFIG.NUM_SEGMENTS) * 220;
      
      // Position at midpoint of segment arc on crust edge
      const x = Math.cos(midAngle) * 220;
      const y = Math.sin(midAngle) * 220;

      if (seg.type === 'forest') {
        // Tree placeholder - spans the segment width along the arc
        // Tree width should match the arc width of the segment
        const treeWidth = Math.max(arcWidth, 20); // Minimum 20px, but ideally span the segment
        const treeHeight = 30;
        
        const tree = this.add.rectangle(x, y, treeWidth, treeHeight, 0x00aa00);
        tree.setOrigin(0.5);
        // Rotate tree to align with the arc (perpendicular to radius)
        tree.setRotation(midAngle + Math.PI / 2); // +90° to align with arc
        this.planetContainer?.add(tree);
        
        const treeText = this.add.text(x, y, 'TREE', {
          fontSize: '8px',
          color: '#ffffff',
          fontStyle: 'bold',
        });
        treeText.setOrigin(0.5);
        treeText.setRotation(midAngle + Math.PI / 2); // Rotate text to match tree
        treeText.setAlpha(this.currentZoom > 1.5 ? 1 : 0); // Only visible when zoomed in
        this.planetContainer?.add(treeText);
      } else if (seg.type === 'built' && seg.building) {
        // Only render building on primary segment (to avoid duplicates for multi-segment buildings)
        if (seg.building.primarySegment === seg.id) {
          const buildingType = seg.building.type;
          const occupiedSegments = seg.building.occupiedSegments;
          
          // Calculate position for multi-segment buildings
          let buildingX = x;
          let buildingY = y;
          let buildingWidth = 30;
          let buildingHeight = 25;
          let buildingRotation = midAngle + Math.PI / 2; // Align with arc
          
          if (occupiedSegments.length > 1) {
            // Multi-segment building: center between segments
            const seg1 = occupiedSegments[0];
            const seg2 = occupiedSegments[occupiedSegments.length - 1]; // Last occupied segment
            
            // Handle wrap-around case (e.g., segments 63 and 0)
            let angle1 = (seg1 / GAME_CONFIG.NUM_SEGMENTS) * Math.PI * 2 - Math.PI / 2;
            let angle2 = ((seg2 + 1) / GAME_CONFIG.NUM_SEGMENTS) * Math.PI * 2 - Math.PI / 2;
            
            // If segments wrap around (seg2 < seg1), adjust angle2
            if (seg2 < seg1) {
              angle2 += Math.PI * 2; // Add full rotation for wrap-around
            }
            
            const avgAngle = (angle1 + angle2) / 2;
            // Normalize angle back to -PI to PI range
            const normalizedAngle = ((avgAngle + Math.PI) % (Math.PI * 2)) - Math.PI;
            
            buildingX = Math.cos(normalizedAngle) * 220;
            buildingY = Math.sin(normalizedAngle) * 220;
            
            // Calculate width to span all occupied segments
            const totalArcWidth = (occupiedSegments.length * Math.PI * 2 / GAME_CONFIG.NUM_SEGMENTS) * 220;
            buildingWidth = Math.max(totalArcWidth, 40); // Minimum 40px, but span all segments proportionally
            buildingHeight = 40; // Proportional height for 2-segment buildings
            buildingRotation = normalizedAngle + Math.PI / 2; // Align with arc
          } else {
            // Single-segment building: span the segment width
            buildingWidth = Math.max(arcWidth, 30); // Minimum 30px, but ideally span the segment
            buildingRotation = midAngle + Math.PI / 2; // Align with arc
          }
          
          // Determine building appearance
          let color = 0x808080;
          let label = 'BUILD';
          const calculatedWidth = buildingWidth; // Store calculated width from arc

          if (buildingType.includes('coal') || buildingType.includes('power_coal')) {
            color = 0xffff00; // Yellow for coal plant
            label = 'COAL';
            // Debug: Log building type to see what we're getting (Disabled)
            // console.log(`[MainScene] Coal plant detected! Setting color to yellow (0xffff00), label: COAL, width: ${buildingWidth}, height: ${buildingHeight}, position: (${buildingX}, ${buildingY})`);
            
            if (occupiedSegments.length === 1) {
              buildingHeight = 30;
              // Use arc width, but ensure minimum for visibility
              buildingWidth = Math.max(calculatedWidth, 40);
            }
          } else if (buildingType.includes('house') || buildingType.includes('residential')) {
            color = 0x808080;
            label = 'HOUSE';
            // Use calculated arc width
            buildingWidth = calculatedWidth;
          } else if (buildingType.includes('gas') || buildingType.includes('power_gas')) {
            color = 0x654321;
            label = 'GAS';
            if (occupiedSegments.length === 1) {
              buildingHeight = 30;
              // Use arc width, but ensure minimum for visibility
              buildingWidth = Math.max(calculatedWidth, 40);
            }
          } else if (buildingType.includes('solar') || buildingType.includes('power_solar')) {
            color = 0xffd700;
            label = 'SOLAR';
            if (occupiedSegments.length === 1) {
              buildingHeight = 30;
              // Use arc width, but ensure minimum for visibility
              buildingWidth = Math.max(calculatedWidth, 40);
            }
          }

          const building = this.add.rectangle(buildingX, buildingY, buildingWidth, buildingHeight, color);
          building.setOrigin(0.5);
          building.setRotation(buildingRotation); // Rotate to align with arc
          this.planetContainer?.add(building);

          const buildingText = this.add.text(buildingX, buildingY, label, {
            fontSize: '10px',
            color: '#ffffff',
            fontStyle: 'bold',
          });
          buildingText.setOrigin(0.5);
          buildingText.setRotation(buildingRotation); // Rotate text to match building
          buildingText.setAlpha(this.currentZoom > 1.5 ? 1 : 0); // Only visible when zoomed in
          this.planetContainer?.add(buildingText);
          
          // Add power status indicator (green checkmark or red X)
          if (this.currentZoom > 1.5) {
            const powerIndicator = this.add.container(buildingX, buildingY - buildingHeight / 2 - 15);
            const indicatorIcon = seg.building.powered 
              ? this.add.text(0, 0, '✓', { fontSize: '16px', color: '#00ff00', fontStyle: 'bold' })
              : this.add.text(0, 0, '✗', { fontSize: '16px', color: '#ff0000', fontStyle: 'bold' });
            indicatorIcon.setOrigin(0.5);
            powerIndicator.add(indicatorIcon);
            powerIndicator.setAlpha(seg.building.type.includes('power') ? 0 : 1); // Hide for power plants
            this.planetContainer?.add(powerIndicator);
            this.powerStatusIndicators.set(seg.id, powerIndicator);
          }
        }
      }
    });

    // Layer 6 - Segment dividers (NUM_SEGMENTS lines radiating from center)
    for (let i = 0; i < GAME_CONFIG.NUM_SEGMENTS; i++) {
      // Angle relative to container (container rotation handles planet rotation)
      const angle = (i / GAME_CONFIG.NUM_SEGMENTS) * Math.PI * 2 - Math.PI / 2;
      const line = this.add.line(
        0, 0,
        0, 0,
        Math.cos(angle) * 250,
        Math.sin(angle) * 250,
        0xffffff
      );
      line.setOrigin(0, 0);
      line.setAlpha(this.currentZoom > 1.5 ? 0.3 : 0.5); // Less visible when zoomed in
      this.planetContainer.add(line);
    }

    // Layer 7 - Wedge overlay (for circle view coloring)
    this.renderWedgeOverlay();
    
    // Restore debug lines if they were enabled
    if (this.debugEnabled) {
      this.updateDebugLines();
    }
    
    // TEMPORARY: Visual marker for segment 0 (top position) - remove in production
    // Uncomment to verify segment 0 is at 12 o'clock
    // const marker = this.add.circle(0, -220, 10, 0xff0000); // Red dot at segment 0 position
    // marker.setDepth(100);
    // this.planetContainer.add(marker);
  }

  private renderWedgeOverlay() {
    // Remove existing overlay
    if (this.wedgeOverlay) {
      this.wedgeOverlay.destroy();
      this.wedgeOverlay = null;
    }

    // Only show wedges when zoomed out
    if (this.currentZoom > 1.5) {
      return;
    }

    // Create wedge overlay as a separate scene-level container (not inside planetContainer)
    // This prevents it from rotating with the planet and causing artifacts
    this.wedgeOverlay = this.add.container(this.centerX, this.centerY);
    this.wedgeOverlay.setDepth(10); // Above everything
    // Rotate the overlay container to match planet rotation
    this.wedgeOverlay.setRotation(this.planetRotation);

    const typeColors: Record<string, number> = {
      forest: 0x00aa00,
      cleared: 0x8b4513,
      built: 0x808080,
    };

    const numSegments = GAME_CONFIG.NUM_SEGMENTS;
    const radius = 220;

    // Draw colored wedges (in container-relative coordinates, no rotation needed - container handles it)
    for (let i = 0; i < numSegments; i++) {
      const segment = this.segments[i];
      // Angles in container space (container rotation handles planet rotation)
      const baseStartAngle = (i / numSegments) * Math.PI * 2 - Math.PI / 2;
      const baseEndAngle = ((i + 1) / numSegments) * Math.PI * 2 - Math.PI / 2;

      const color = typeColors[segment.type] || 0x00aa00;
      
      const wedge = this.add.graphics();
      wedge.fillStyle(color, 0.7); // 70% alpha
      wedge.lineStyle(1, 0xffffff, 0.3);
      
      // Draw relative to container center (0, 0)
      wedge.beginPath();
      wedge.moveTo(0, 0);
      wedge.arc(
        0,
        0,
        radius,
        baseStartAngle,
        baseEndAngle,
        false
      );
      wedge.closePath();
      wedge.fillPath();
      wedge.strokePath();
      
      this.wedgeOverlay.add(wedge);
    }

    // Create hit areas for clicking
    this.updateHitAreas();
  }

  private updateHitAreas() {
    this.segmentGraphics.clear();
    const numSegments = GAME_CONFIG.NUM_SEGMENTS;
    const radius = 250; // Slightly larger than planet for easier clicking

    for (let i = 0; i < numSegments; i++) {
      const segment = this.segments[i];
      // Angles in world space (accounting for planet rotation)
      const baseStartAngle = (i / numSegments) * Math.PI * 2 - Math.PI / 2;
      const baseEndAngle = ((i + 1) / numSegments) * Math.PI * 2 - Math.PI / 2;
      const startAngle = baseStartAngle + this.planetRotation;
      const endAngle = baseEndAngle + this.planetRotation;

      // Create polygon for hit detection
      const points: Phaser.Geom.Point[] = [
        new Phaser.Geom.Point(this.centerX, this.centerY),
      ];
      
      // Add points along the arc
      const numArcPoints = 10;
      for (let j = 0; j <= numArcPoints; j++) {
        const angle = startAngle + (endAngle - startAngle) * (j / numArcPoints);
        points.push(
          new Phaser.Geom.Point(
            this.centerX + Math.cos(angle) * radius,
            this.centerY + Math.sin(angle) * radius
          )
        );
      }
      
      const polygon = new Phaser.Geom.Polygon(points);
      
      // Store reference for hit detection
      // Note: graphics field is not used for hit detection (we use polygon), but required by interface
      this.segmentGraphics.set(i, {
        graphics: this.add.graphics(), // Dummy graphics object for type compatibility
        polygon,
        segment,
      });
    }
  }

  private rotateSegmentToTop(segmentId: number) {
    // Calculate current angle of segment (in radians)
    // Segment 0 is at -π/2 (top), segments increase clockwise
    // Segment angle in world space: (segmentId / NUM_SEGMENTS) * 2π - π/2
    const segmentAngle = (segmentId / GAME_CONFIG.NUM_SEGMENTS) * Math.PI * 2 - Math.PI / 2;
    
    // Calculate rotation needed to move segment to top (12 o'clock = -π/2)
    // If segment is at angle A, we need to rotate by -A - (-π/2) = -A + π/2
    // But since we want segment to end up at -π/2, we rotate by: -A - (-π/2) = -A + π/2
    // Actually: targetRotation = -segmentAngle (to cancel out current angle) + offset to reach -π/2
    // Since segment is at segmentAngle, to get it to -π/2: rotate by -π/2 - segmentAngle
    const targetRotation = -Math.PI / 2 - segmentAngle;
    
    // Normalize rotation to -π to π range (shortest rotation)
    let normalizedRotation = targetRotation % (Math.PI * 2);
    if (normalizedRotation > Math.PI) {
      normalizedRotation -= Math.PI * 2;
    } else if (normalizedRotation < -Math.PI) {
      normalizedRotation += Math.PI * 2;
    }

    return normalizedRotation;
  }

  private handleSegmentClick = (segmentId: number) => {
    if (this.currentView === 'circle') {
      // In circle view: zoom to segment
      this.zoomToSegment(segmentId);
    } else {
      // In arc view: just select segment (opens panel, no zoom)
      // Emit event for React to show panel
      if (window.gameEvents) {
        window.gameEvents.emit('segment:selected', segmentId);
      }
    }
  };

  private zoomToSegment(segmentId: number) {
    
    // Step 1: Rotate segment to top
    const targetRotation = this.rotateSegmentToTop(segmentId);

    // Update React state
    if (window.gameEvents) {
      window.gameEvents.emit('view:changed', 'arc');
      window.gameEvents.emit('segment:selected', segmentId);
    }

    this.currentView = 'arc';

    // Tween planet rotation
    this.tweens.add({
      targets: this.planetContainer,
      rotation: targetRotation,
      duration: ZOOM_CONFIG.TRANSITION_DURATION,
      ease: 'Cubic.easeInOut',
      onUpdate: () => {
        this.planetRotation = this.planetContainer!.rotation;
        this.updatePlanetRotation(); // Update rotation without full re-render
        // Debug lines rotate automatically with planetContainer, no need to update
      },
      onComplete: () => {
        this.planetRotation = this.planetContainer!.rotation;
        this.renderUnifiedPlanet(); // Final render with correct rotation
        
        // Step 2: After rotation completes, zoom + pan camera
        this.zoomAndPanCamera(segmentId);
      },
    });
  }

  private zoomAndPanCamera(_segmentId: number) {
    // CRITICAL: Camera position is based on planet center, NOT segment position
    // This ensures camera stays fixed during rotation
    // Planet center: (centerX, centerY)
    // Top of planet crust: (centerX, centerY - 220)
    // Camera target: (centerX, centerY - 220 + CAMERA_OFFSET_Y)
    const targetCameraX = this.centerX;  // Always center horizontally
    const targetCameraY = this.centerY - 220 + ZOOM_CONFIG.CAMERA_OFFSET_Y;
    
    // Store starting camera position
    const startScrollX = this.cameras.main.scrollX;
    const startScrollY = this.cameras.main.scrollY;
    
    // Tween camera zoom and pan
    this.tweens.add({
      targets: this,
      currentZoom: ZOOM_CONFIG.ZOOMED_IN_SCALE,
      duration: ZOOM_CONFIG.TRANSITION_DURATION,
      ease: 'Cubic.easeInOut',
      onUpdate: (tween) => {
        const progress = tween.progress;
        const currentZoom = Phaser.Math.Linear(
          ZOOM_CONFIG.ZOOMED_OUT_SCALE,
          ZOOM_CONFIG.ZOOMED_IN_SCALE,
          progress
        );
        this.cameras.main.setZoom(currentZoom);
        
        // Interpolate camera position
        const currentScrollX = Phaser.Math.Linear(startScrollX, targetCameraX, progress);
        const currentScrollY = Phaser.Math.Linear(startScrollY, targetCameraY, progress);
        this.cameras.main.centerOn(currentScrollX, currentScrollY);
        
        this.renderWedgeOverlay(); // Update wedge visibility
      },
      onComplete: () => {
        this.currentZoom = ZOOM_CONFIG.ZOOMED_IN_SCALE;
        // CRITICAL: Camera position is now FIXED at this position
        // It will NOT move during subsequent rotations
        this.cameras.main.centerOn(targetCameraX, targetCameraY);
        this.renderWedgeOverlay(); // Final wedge update
      },
    });
    
    // Fade out wedge overlay
    if (this.wedgeOverlay) {
      this.tweens.add({
        targets: this.wedgeOverlay,
        alpha: 0,
        duration: ZOOM_CONFIG.TRANSITION_DURATION,
        ease: 'Cubic.easeInOut',
      });
    }
  }

  private handleZoomOut = () => {
    if (this.currentView === 'arc') {
      this.zoomOut();
    }
  };

  private zoomOut() {
    // Update React state
    if (window.gameEvents) {
      window.gameEvents.emit('view:changed', 'circle');
    }

    this.currentView = 'circle';

    // Tween camera zoom and pan back to center
    this.tweens.add({
      targets: this,
      currentZoom: ZOOM_CONFIG.ZOOMED_OUT_SCALE,
      duration: ZOOM_CONFIG.TRANSITION_DURATION,
      ease: 'Cubic.easeInOut',
      onUpdate: (tween) => {
        const progress = tween.progress;
        const currentZoom = Phaser.Math.Linear(
          ZOOM_CONFIG.ZOOMED_IN_SCALE,
          ZOOM_CONFIG.ZOOMED_OUT_SCALE,
          progress
        );
        this.cameras.main.setZoom(currentZoom);
        
        // Interpolate camera position back to center
        const startScrollX = this.cameras.main.scrollX;
        const startScrollY = this.cameras.main.scrollY;
        const currentScrollX = Phaser.Math.Linear(startScrollX, this.centerX, progress);
        const currentScrollY = Phaser.Math.Linear(startScrollY, this.centerY, progress);
        this.cameras.main.centerOn(currentScrollX, currentScrollY);
        
        this.renderWedgeOverlay(); // Show wedges again
      },
      onComplete: () => {
        this.currentZoom = ZOOM_CONFIG.ZOOMED_OUT_SCALE;
        this.cameras.main.centerOn(this.centerX, this.centerY);
        this.renderWedgeOverlay(); // Final wedge update
      },
    });

    // Fade in wedge overlay
    if (this.wedgeOverlay) {
      this.wedgeOverlay.setAlpha(0);
      this.tweens.add({
        targets: this.wedgeOverlay,
        alpha: 0.7,
        duration: ZOOM_CONFIG.TRANSITION_DURATION,
        ease: 'Cubic.easeInOut',
      });
    }

    // Planet rotation stays the same (preserves position)
  }

  private handleRotate = (direction: 'left' | 'right') => {
    if (this.currentView === 'arc') {
      this.rotatePlanet(direction === 'left' ? 1 : -1);
    }
  };

  private rotatePlanet(direction: number) {
    // Rotate by one segment (2π/NUM_SEGMENTS)
    const segmentAngle = (Math.PI * 2) / GAME_CONFIG.NUM_SEGMENTS;
    const targetRotation = this.planetRotation + (direction * segmentAngle);

    this.tweens.add({
      targets: this.planetContainer,
      rotation: targetRotation,
      duration: 300,
      ease: 'Cubic.easeInOut',
      onUpdate: () => {
        this.planetRotation = this.planetContainer!.rotation;
        this.updatePlanetRotation(); // Update rotation without full re-render
        // Debug lines rotate automatically with planetContainer, no need to update
        // Camera NEVER moves during rotation - it stays fixed
      },
      onComplete: () => {
        this.planetRotation = this.planetContainer!.rotation;
        this.renderUnifiedPlanet(); // Final render with correct rotation
        this.updateHitAreas(); // Update hit areas
        // Debug lines rotate automatically with planetContainer, no need to update
        // Camera NEVER moves during rotation - it stays fixed
      },
    });
  }


  private updatePlanetRotation() {
    // Update rotation of planet container without full re-render
    // This is called during tweens for smooth rotation
    if (!this.planetContainer) return;
    
    // Update wedge overlay rotation to match planet rotation
    if (this.wedgeOverlay && this.currentZoom <= 1.5) {
      this.wedgeOverlay.setRotation(this.planetRotation);
      this.renderWedgeOverlay(); // Re-render to update hit areas
    }
    
    // Update hit areas
    this.updateHitAreas();
  }

  private handlePointerMove(pointer: Phaser.Input.Pointer) {
    if (!pointer.isDown) {
      if (this.currentView === 'circle') {
        // CRITICAL FIX: Account for camera position AND zoom (same as click detection)
        const camera = this.cameras.main;
        
        // Convert pointer position to world coordinates
        const worldPoint = new Phaser.Math.Vector2();
        camera.getWorldPoint(pointer.x, pointer.y, worldPoint);
        const worldX = worldPoint.x;
        const worldY = worldPoint.y;
        
        const dx = worldX - this.centerX;
        const dy = worldY - this.centerY;
        const distance = Math.sqrt(dx * dx + dy * dy);
        
        let newHoveredId: number | null = null;
        if (distance <= 250) {
          let worldAngle = Math.atan2(dy, dx);
          let localAngle = worldAngle - this.planetRotation;
          
          while (localAngle > Math.PI) localAngle -= Math.PI * 2;
          while (localAngle < -Math.PI) localAngle += Math.PI * 2;
          
          let segmentId = Math.floor(((localAngle + Math.PI / 2) / (Math.PI * 2)) * GAME_CONFIG.NUM_SEGMENTS);
          
          if (segmentId < 0) segmentId += GAME_CONFIG.NUM_SEGMENTS;
          if (segmentId >= GAME_CONFIG.NUM_SEGMENTS) segmentId -= GAME_CONFIG.NUM_SEGMENTS;
          
          segmentId = Math.max(0, Math.min(63, segmentId));
          newHoveredId = segmentId;
        }
  
        if (newHoveredId !== this.hoveredSegmentId) {
          this.hoveredSegmentId = newHoveredId;
        }
      }
      return;
    }
    
    // ... rest of drag logic unchanged

    // Rest of the existing drag logic...
    const dragDistance = Math.sqrt(
      Math.pow(pointer.x - this.dragStartX, 2) + 
      Math.pow(pointer.y - this.dragStartY, 2)
    );
    
    // If movement exceeds threshold, start dragging
    if (dragDistance > this.clickThreshold) {
      this.isDragging = true;
    }
    
    if (this.isDragging) {
      // Handle drag rotation (works in both circle and arc view)
      // Always rotate around planet center (planetContainer position)
      const deltaX = pointer.x - this.dragStartX;
      const rotationSensitivity = 0.01; // 1 pixel = 0.01 radians
      const deltaRotation = deltaX * rotationSensitivity;
      
      const newRotation = this.dragStartRotation + deltaRotation;
      
      // Rotate planet around its center
      this.planetContainer!.rotation = newRotation;
      this.planetRotation = newRotation;
      
      // Update visuals without full re-render
      this.updatePlanetRotation();
      
      // Debug lines rotate automatically with planetContainer, no need to update
      
      // Camera NEVER moves during drag - only planet rotates
    }
  }
  
  private handlePointerDown(pointer: Phaser.Input.Pointer) {
    // Start tracking drag (works in both views)
    this.isDragging = false; // Will be set to true if movement exceeds threshold
    this.dragStartX = pointer.x;
    this.dragStartY = pointer.y;
    this.dragStartRotation = this.planetRotation;
    this.dragStartTime = this.time.now;
  }
  
  private handlePointerUp(pointer: Phaser.Input.Pointer) {
    const dragDistance = Math.sqrt(
      Math.pow(pointer.x - this.dragStartX, 2) + 
      Math.pow(pointer.y - this.dragStartY, 2)
    );
    const dragTime = this.time.now - this.dragStartTime;
    
    const isClick = dragDistance < this.clickThreshold && 
                    dragTime < this.clickTimeThreshold;
    
    if (isClick && !this.isDragging) {
      // CRITICAL FIX: Account for camera position AND zoom
      // When zoomed/panned, pointer coordinates are in screen space, not world space
      const camera = this.cameras.main;
      
      // Convert pointer position to world coordinates (accounts for zoom and pan)
      const worldPoint = new Phaser.Math.Vector2();
      camera.getWorldPoint(pointer.x, pointer.y, worldPoint);
      const worldX = worldPoint.x;
      const worldY = worldPoint.y;
      
      // Calculate distance from planet center (which is always at this.centerX, this.centerY in world space)
      const dx = worldX - this.centerX;
      const dy = worldY - this.centerY;
      
      const distanceFromCenter = Math.sqrt(dx * dx + dy * dy);
      
      // Get world angle from atan2 (returns -π to π)
      let worldAngle = Math.atan2(dy, dx);
      
      // Convert to planet local space
      let localAngle = worldAngle - this.planetRotation;
      
      // Normalize to -π to π range
      while (localAngle > Math.PI) localAngle -= Math.PI * 2;
      while (localAngle < -Math.PI) localAngle += Math.PI * 2;
      
      // Calculate segment ID
      let segmentId = Math.floor(((localAngle + Math.PI / 2) / (Math.PI * 2)) * GAME_CONFIG.NUM_SEGMENTS);
      
      // Handle wrap-around
      if (segmentId < 0) segmentId += GAME_CONFIG.NUM_SEGMENTS;
      if (segmentId >= GAME_CONFIG.NUM_SEGMENTS) segmentId -= GAME_CONFIG.NUM_SEGMENTS;
      
      // Clamp to valid range
      segmentId = Math.max(0, Math.min(63, segmentId));
      
      console.log(`Clicked segment ${segmentId} (world: ${(worldAngle * 180 / Math.PI).toFixed(1)}°, local: ${(localAngle * 180 / Math.PI).toFixed(1)}°, rotation: ${(this.planetRotation * 180 / Math.PI).toFixed(1)}°)`);
      console.log(`  Mouse: screen=(${pointer.x.toFixed(0)}, ${pointer.y.toFixed(0)}), world=(${worldX.toFixed(0)}, ${worldY.toFixed(0)}), relative=(${dx.toFixed(0)}, ${dy.toFixed(0)}), distance=${distanceFromCenter.toFixed(0)}px`);
      console.log(`  Camera: scroll=(${camera.scrollX.toFixed(0)}, ${camera.scrollY.toFixed(0)}), zoom=${camera.zoom.toFixed(2)}`);
      console.log(`  Planet center (world): (${this.centerX.toFixed(0)}, ${this.centerY.toFixed(0)})`);
      
      if (window.gameEvents) {
        window.gameEvents.emit('segment:clicked', segmentId);
      }
    }
    
    this.isDragging = false;
  }

  private handleStateInitialized = (data: { segments: Segment[]; resources: any; unlockedTech: string[] }) => {
    // Only process if scene is active and initialized
    if (!this.scene.isActive() || !this.planetContainer) {
      // Queue for later if scene isn't ready
      this.time.delayedCall(100, () => {
        if (this.scene.isActive() && this.planetContainer) {
          this.segments = data.segments;
          this.renderUnifiedPlanet();
        }
      });
      return;
    }
    
    // Sync segments from React state (source of truth)
    this.segments = data.segments;
    this.renderUnifiedPlanet();
  };

  private handlePlanetChanged = (segments: Segment[]) => {
    // Only process if scene is active and initialized
    if (!this.scene.isActive() || !this.planetContainer) {
      return;
    }
    
    // React state updated segments - sync and re-render
    this.segments = segments;
    this.renderUnifiedPlanet();
  };

  private handleDebugToggle = (enabled: boolean) => {
    this.debugEnabled = enabled;
    // Only update if scene is active and initialized
    if (this.scene.isActive() && this.planetContainer) {
      this.updateDebugLines();
    }
  };


  private updateDebugLines() {
    if (!this.scene.isActive() || !this.planetContainer) {
      return;
    }
  
    // Clear existing debug lines
    this.debugLines.forEach(line => {
      if (line && line.active) {
        line.destroy();
      }
    });
    this.debugLines = [];
  
    if (!this.debugEnabled) return;
  
    const numSegments = GAME_CONFIG.NUM_SEGMENTS;
    const radius = 250;
  
    // Create ONE Graphics object for all debug lines
    const debugGraphics = this.add.graphics();
    debugGraphics.lineStyle(2, 0x00ffff, 1);
    debugGraphics.setDepth(1000);
  
    for (let i = 0; i < numSegments; i++) {
      const angle = (i / numSegments) * Math.PI * 2 - Math.PI / 2;
      const endX = Math.cos(angle) * radius;
      const endY = Math.sin(angle) * radius;
  
      // Draw line from center to edge
      debugGraphics.lineBetween(0, 0, endX, endY);
    }
  
    // Draw outer circle
    debugGraphics.strokeCircle(0, 0, radius);
  
    // Add to planetContainer
    this.planetContainer!.add(debugGraphics);
    this.debugLines.push(debugGraphics as any);
  }

  private handleResize = (gameSize: Phaser.Structs.Size) => {
    // Update center position when window resizes
    this.centerX = gameSize.width / 2;
    this.centerY = gameSize.height / 2;
    
    // Update planet container position
    if (this.planetContainer) {
      this.planetContainer.setPosition(this.centerX, this.centerY);
    }
    
    // Update wedge overlay position
    if (this.wedgeOverlay) {
      this.wedgeOverlay.setPosition(this.centerX, this.centerY);
    }
    
    // Update camera center if zoomed out
    if (this.currentView === 'circle') {
      this.cameras.main.centerOn(this.centerX, this.centerY);
    }
    // If zoomed in, camera position is already fixed relative to planet center
    
    // Update debug lines if enabled
    if (this.debugEnabled && this.scene.isActive()) {
      this.updateDebugLines();
    }
  }

  update(_time: number, delta: number) {
    // Get game state from React (via window.gameState or event)
    // For now, we'll emit game:tick events and let React handle the state updates
    // The time speed multiplier will be applied in React based on state.meta.timeSpeed
    
    // Accumulate time (delta is in milliseconds)
    this.accumulatedTime += delta;
    
    // Emit game tick when interval reached
    if (this.accumulatedTime >= GAME_CONFIG.ECONOMIC_TICK_INTERVAL_MS) {
      if (window.gameEvents) {
        // Emit with the accumulated delta time
        window.gameEvents.emit('game:tick', this.accumulatedTime);
      }
      this.accumulatedTime = 0;
    }
    
    // Visual updates run at 60 FPS (handled by Phaser automatically)
    // Update visual elements here if needed (pollution particles, animations, etc.)
  }
}
