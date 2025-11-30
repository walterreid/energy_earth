import Phaser from 'phaser';

export default class PreloadScene extends Phaser.Scene {
  constructor() {
    super({ key: 'PreloadScene' });
  }

  preload() {
    // Show loading progress bar
    const width = this.cameras.main.width;
    const height = this.cameras.main.height;
    const progressBar = this.add.graphics();
    const progressBox = this.add.graphics();
    progressBox.fillStyle(0x222222, 0.8);
    progressBox.fillRect(width / 2 - 160, height / 2 - 30, 320, 50);

    const loadingText = this.add.text(
      width / 2,
      height / 2 - 50,
      'Loading...',
      {
        font: '20px monospace',
        color: '#ffffff',
      }
    );
    loadingText.setOrigin(0.5, 0.5);

    // Store percent as a variable and update text in next frame
    let percentValue = 0;
    const percentText = this.add.text(
      width / 2,
      height / 2 - 5,
      '0%',
      {
        font: '18px monospace',
        color: '#ffffff',
      }
    );
    percentText.setOrigin(0.5, 0.5);

    // Update progress bar
    this.load.on('progress', (value: number) => {
      progressBar.clear();
      progressBar.fillStyle(0xffffff, 1);
      progressBar.fillRect(width / 2 - 150, height / 2 - 20, 300 * value, 30);
      // Store value and update text in next frame to avoid initialization issues
      percentValue = Math.round(value * 100);
      // Use a timer to update text safely
      this.time.delayedCall(0, () => {
        if (percentText && percentText.active) {
          try {
            percentText.setText(percentValue + '%');
          } catch (e) {
            // Text might not be ready, ignore
          }
        }
      });
    });

    this.load.on('complete', () => {
      progressBar.destroy();
      progressBox.destroy();
      loadingText.destroy();
      percentText.destroy();
    });

    // Step 1: Load all JSON data files first
    this.load.json('buildings', '/data/buildings.json');
    this.load.json('techTree', '/data/tech_tree.json');
    this.load.json('subsurfaceResources', '/data/subsurface_resources.json');
    this.load.json('tutorial', '/data/worlds/tutorial.json');
  }

  create() {
    // Get loaded JSON data
    const buildings = this.cache.json.get('buildings');
    const techTree = this.cache.json.get('techTree');
    const subsurfaceResources = this.cache.json.get('subsurfaceResources');
    const tutorial = this.cache.json.get('tutorial');

    // Cache data globally for reducer access
    (window as any).techTreeCache = techTree;
    (window as any).worldDataCache = tutorial;

    // Log all JSON data to console
    console.log('=== Loaded Game Data ===');
    console.log('Buildings:', buildings);
    console.log('Tech Tree:', techTree);
    console.log('Subsurface Resources:', subsurfaceResources);
    console.log('Tutorial World:', tutorial);
    console.log('========================');

    // Step 2: Load all images based on JSON data and design document
    this.loadImages(buildings);

    // Wait for images to load, then start MainScene
    this.load.once('complete', () => {
      console.log('✅ All assets loaded successfully');
      
      // Small delay to ensure everything is ready
      this.time.delayedCall(100, () => {
        // Emit loading complete event
        if (window.gameEvents) {
          window.gameEvents.emit('loading:complete');
        }

        // Start MainScene
        this.scene.start('MainScene');
      });
    });

    // Start loading images
    this.load.start();
  }

  private loadImages(buildings: any) {
    // Load building images from buildings.json
    if (buildings?.buildings) {
      buildings.buildings.forEach((building: any) => {
        if (building.image) {
          const imagePath = `/assets/images/${building.image}`;
          const imageKey = building.id || building.image.replace(/[\/\.]/g, '_');
          this.load.image(imageKey, imagePath);
          console.log(`Loading building image: ${imageKey} from ${imagePath}`);
        }
      });
    }

    // Load tree images (from design document and tutorial.json)
    const treeVariants = ['oak_1', 'oak_2', 'pine_1', 'palm_1'];
    treeVariants.forEach((variant) => {
      const imagePath = `/assets/images/surface/trees/${variant}.png`;
      this.load.image(`tree_${variant}`, imagePath);
      console.log(`Loading tree image: tree_${variant} from ${imagePath}`);
    });

    // Load rock images
    const rockTypes = ['small', 'medium', 'large'];
    rockTypes.forEach((type) => {
      const imagePath = `/assets/images/surface/rocks/${type}.png`;
      this.load.image(`rock_${type}`, imagePath);
      console.log(`Loading rock image: rock_${type} from ${imagePath}`);
    });

    // Load subsurface resource images
    const subsurfaceTypes = ['coal_vein', 'oil_pocket', 'gas_deposit', 'geothermal', 'uranium'];
    subsurfaceTypes.forEach((type) => {
      const imagePath = `/assets/images/subsurface/${type}.png`;
      this.load.image(`subsurface_${type}`, imagePath);
      console.log(`Loading subsurface image: subsurface_${type} from ${imagePath}`);
    });

    // Load UI images
    const uiImages = [
      { key: 'segment_highlight', path: 'ui/segment_highlight.png' },
      { key: 'power_indicator', path: 'ui/power_indicator.png' },
      { key: 'pollution_particle', path: 'ui/pollution_particle.png' },
      { key: 'icon_money', path: 'ui/icons/money.png' },
      { key: 'icon_power', path: 'ui/icons/power.png' },
      { key: 'icon_pollution', path: 'ui/icons/pollution.png' },
      { key: 'icon_research', path: 'ui/icons/research.png' },
    ];
    uiImages.forEach(({ key, path }) => {
      const imagePath = `/assets/images/${path}`;
      this.load.image(key, imagePath);
      console.log(`Loading UI image: ${key} from ${imagePath}`);
    });

    // Load background images
    const backgrounds = [
      { key: 'crust_texture', path: 'backgrounds/crust_texture.png' },
      { key: 'core_glow', path: 'backgrounds/core_glow.png' },
      { key: 'space_bg', path: 'backgrounds/space_bg.png' },
    ];
    backgrounds.forEach(({ key, path }) => {
      const imagePath = `/assets/images/${path}`;
      this.load.image(key, imagePath);
      console.log(`Loading background image: ${key} from ${imagePath}`);
    });
  }
}

