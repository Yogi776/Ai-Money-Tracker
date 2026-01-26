/**
 * Generate PWA icons from SVG
 * 
 * This is a placeholder script. In production, you would use a tool like
 * sharp or canvas to generate actual PNG icons from the SVG.
 * 
 * For now, copy the icon.svg to each required size directory.
 * 
 * Recommended tools:
 * - pwa-asset-generator: npx pwa-asset-generator icon.svg public/icons
 * - sharp: For programmatic image generation
 * - Real icon should be designed at 512x512 minimum
 */

const fs = require('fs');
const path = require('path');

const sizes = [16, 32, 72, 96, 128, 144, 152, 180, 192, 384, 512];
const iconsDir = path.join(__dirname, '../public/icons');

// Create a simple SVG for each size
const createSvgIcon = (size) => {
  const padding = Math.round(size * 0.15);
  const iconSize = size - (padding * 2);
  const cornerRadius = Math.round(size * 0.18);
  const circleR = Math.round(iconSize * 0.25);
  const circleY = Math.round(size * 0.4);
  const fontSize = Math.round(iconSize * 0.2);
  const textY = Math.round(size * 0.85);
  
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" fill="none" xmlns="http://www.w3.org/2000/svg">
  <rect width="${size}" height="${size}" rx="${cornerRadius}" fill="#10b981"/>
  <circle cx="${size/2}" cy="${circleY}" r="${circleR}" fill="white"/>
  <text x="${size/2}" y="${textY}" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-size="${fontSize}" font-weight="bold" fill="white">₹</text>
</svg>`;
};

// Ensure directory exists
if (!fs.existsSync(iconsDir)) {
  fs.mkdirSync(iconsDir, { recursive: true });
}

// Generate icons
sizes.forEach(size => {
  const filename = `icon-${size}x${size}.svg`;
  const filepath = path.join(iconsDir, filename);
  fs.writeFileSync(filepath, createSvgIcon(size));
  console.log(`Generated: ${filename}`);
});

// Create apple-touch-icon
fs.writeFileSync(
  path.join(iconsDir, 'apple-touch-icon.svg'),
  createSvgIcon(180)
);
console.log('Generated: apple-touch-icon.svg');

// Create favicon
fs.writeFileSync(
  path.join(iconsDir, 'favicon.svg'),
  createSvgIcon(32)
);
console.log('Generated: favicon.svg');

console.log('\\nNote: These are SVG placeholders.');
console.log('For production, generate PNG icons using:');
console.log('  npx pwa-asset-generator public/icons/icon.svg public/icons');
