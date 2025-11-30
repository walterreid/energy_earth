#!/usr/bin/env node

/**
 * Generate placeholder PNG images based on ENERGY_EARTH_GAME_DESIGN.md specifications
 * This script creates colored rectangle placeholders matching the exact dimensions
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import sharp from 'sharp';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const assetsDir = path.join(rootDir, 'public', 'assets', 'images');

// Color scheme for different asset types
const COLORS = {
  // Trees - various greens
  tree: {
    oak_1: '#228B22',      // Forest green
    oak_2: '#32CD32',      // Lime green
    pine_1: '#006400',     // Dark green
    palm_1: '#9ACD32',     // Yellow green
  },
  // Rocks - grays/browns
  rock: {
    small: '#8B7355',      // Tan
    medium: '#696969',     // Dim gray
    large: '#556B2F',       // Dark olive
  },
  // Residential - grays
  residential: {
    house_1: '#808080',    // Gray
    house_2: '#A9A9A9',    // Dark gray
    apartment: '#708090',   // Slate gray
  },
  // Commercial - blues/purples
  commercial: {
    shop: '#4169E1',        // Royal blue
    office: '#9370DB',      // Medium purple
  },
  // Power plants - various colors
  power: {
    coal_plant: '#FFFF00',  // Yellow
    gas_plant: '#654321',   // Brown
    solar_farm: '#FFD700',  // Gold
    wind_turbine: '#87CEEB', // Sky blue
    fusion: '#9370DB',      // Purple
  },
  // Subsurface resources
  subsurface: {
    coal_vein: '#000000',   // Black
    oil_pocket: '#654321',  // Brown
    gas_deposit: '#A9A9A9', // Gray
    geothermal: '#FF6600',  // Orange
    uranium: '#00FF00',     // Green (radioactive)
  },
  // UI elements
  ui: {
    segment_highlight: '#FFFF00', // Yellow with alpha
    power_indicator: '#00FF00',    // Green
    pollution_particle: '#8B4513',  // Brown
    money: '#FFD700',               // Gold
    power: '#FFFF00',                // Yellow
    pollution: '#8B4513',            // Brown
    research: '#9370DB',             // Purple
  },
  // Backgrounds
  background: {
    crust_texture: '#8B4513',       // Brown
    core_glow: '#FF6600',           // Orange (gradient)
    space_bg: '#000033',             // Dark blue
  },
};

/**
 * Convert hex color to RGB
 */
function hexToRgb(hex) {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result ? {
    r: parseInt(result[1], 16),
    g: parseInt(result[2], 16),
    b: parseInt(result[3], 16)
  } : { r: 128, g: 128, b: 128 };
}

/**
 * Generate placeholder PNG image using sharp
 */
async function generatePlaceholderImage(filePath, width, height, color, label = '') {
  // Create directory if it doesn't exist
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  
  const rgb = hexToRgb(color);
  
  // Create SVG with the color and optional label
  const fontSize = Math.min(width, height) / 4;
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
  <rect width="${width}" height="${height}" fill="${color}" stroke="#000" stroke-width="${Math.max(1, Math.min(width, height) / 32)}"/>
  ${label ? `<text x="50%" y="50%" text-anchor="middle" dominant-baseline="middle" font-family="Arial, sans-serif" font-size="${fontSize}" font-weight="bold" fill="#000" opacity="0.6">${label}</text>` : ''}
</svg>`;
  
  // Convert SVG to PNG using sharp
  await sharp(Buffer.from(svg))
    .png()
    .toFile(filePath);
  
  console.log(`✅ Created: ${filePath} (${width}x${height}, ${color}${label ? `, label: ${label}` : ''})`);
}

// Asset definitions from design document
const assets = [
  // Trees (64x80px)
  { path: 'surface/trees/oak_1.png', width: 64, height: 80, color: COLORS.tree.oak_1, label: 'OAK1' },
  { path: 'surface/trees/oak_2.png', width: 64, height: 80, color: COLORS.tree.oak_2, label: 'OAK2' },
  { path: 'surface/trees/pine_1.png', width: 64, height: 80, color: COLORS.tree.pine_1, label: 'PINE' },
  { path: 'surface/trees/palm_1.png', width: 64, height: 80, color: COLORS.tree.palm_1, label: 'PALM' },
  
  // Rocks
  { path: 'surface/rocks/small.png', width: 48, height: 48, color: COLORS.rock.small, label: 'ROCK' },
  { path: 'surface/rocks/medium.png', width: 72, height: 64, color: COLORS.rock.medium, label: 'ROCK' },
  { path: 'surface/rocks/large.png', width: 96, height: 80, color: COLORS.rock.large, label: 'ROCK' },
  
  // Residential buildings
  { path: 'surface/buildings/residential/house_1.png', width: 96, height: 64, color: COLORS.residential.house_1, label: 'HOUSE' },
  { path: 'surface/buildings/residential/house_2.png', width: 96, height: 64, color: COLORS.residential.house_2, label: 'HOUSE' },
  { path: 'surface/buildings/residential/apartment.png', width: 128, height: 96, color: COLORS.residential.apartment, label: 'APT' },
  
  // Commercial buildings
  { path: 'surface/buildings/commercial/shop.png', width: 96, height: 72, color: COLORS.commercial.shop, label: 'SHOP' },
  { path: 'surface/buildings/commercial/office.png', width: 128, height: 96, color: COLORS.commercial.office, label: 'OFFICE' },
  
  // Power plants
  { path: 'surface/buildings/power/coal_plant.png', width: 160, height: 120, color: COLORS.power.coal_plant, label: 'COAL' },
  { path: 'surface/buildings/power/gas_plant.png', width: 160, height: 120, color: COLORS.power.gas_plant, label: 'GAS' },
  { path: 'surface/buildings/power/solar_farm.png', width: 128, height: 80, color: COLORS.power.solar_farm, label: 'SOLAR' },
  { path: 'surface/buildings/power/wind_turbine.png', width: 64, height: 128, color: COLORS.power.wind_turbine, label: 'WIND' },
  { path: 'surface/buildings/power/fusion.png', width: 192, height: 144, color: COLORS.power.fusion, label: 'FUSION' },
  
  // Subsurface resources
  { path: 'subsurface/coal_vein.png', width: 32, height: 32, color: COLORS.subsurface.coal_vein, label: 'COAL' },
  { path: 'subsurface/oil_pocket.png', width: 32, height: 32, color: COLORS.subsurface.oil_pocket, label: 'OIL' },
  { path: 'subsurface/gas_deposit.png', width: 32, height: 32, color: COLORS.subsurface.gas_deposit, label: 'GAS' },
  { path: 'subsurface/geothermal.png', width: 40, height: 40, color: COLORS.subsurface.geothermal, label: 'GEO' },
  { path: 'subsurface/uranium.png', width: 32, height: 32, color: COLORS.subsurface.uranium, label: 'U' },
  
  // UI elements
  { path: 'ui/segment_highlight.png', width: 128, height: 128, color: COLORS.ui.segment_highlight, label: '' },
  { path: 'ui/power_indicator.png', width: 16, height: 16, color: COLORS.ui.power_indicator, label: '' },
  { path: 'ui/pollution_particle.png', width: 8, height: 8, color: COLORS.ui.pollution_particle, label: '' },
  { path: 'ui/icons/money.png', width: 24, height: 24, color: COLORS.ui.money, label: '$' },
  { path: 'ui/icons/power.png', width: 24, height: 24, color: COLORS.ui.power, label: '⚡' },
  { path: 'ui/icons/pollution.png', width: 24, height: 24, color: COLORS.ui.pollution, label: '☠' },
  { path: 'ui/icons/research.png', width: 24, height: 24, color: COLORS.ui.research, label: '🔬' },
  
  // Backgrounds
  { path: 'backgrounds/crust_texture.png', width: 256, height: 256, color: COLORS.background.crust_texture, label: '' },
  { path: 'backgrounds/core_glow.png', width: 512, height: 512, color: COLORS.background.core_glow, label: '' },
  { path: 'backgrounds/space_bg.png', width: 1920, height: 1080, color: COLORS.background.space_bg, label: '' },
];

// Generate all placeholder images
async function generateAllPlaceholders() {
  console.log('Generating placeholder images...\n');
  
  for (const asset of assets) {
    const fullPath = path.join(assetsDir, asset.path);
    await generatePlaceholderImage(fullPath, asset.width, asset.height, asset.color, asset.label);
  }
  
  console.log(`\n✅ Generated ${assets.length} placeholder PNG images`);
  console.log('All images created with exact dimensions and colors as specified in the design document.');
}

generateAllPlaceholders().catch(console.error);

