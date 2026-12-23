const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
const srcDist = path.join(rootDir, 'dist');
const destWebDist = path.join(__dirname, 'web-dist');
const destAssets = path.join(__dirname, 'assets');

if (!fs.existsSync(srcDist)) {
  console.error('Khong tim thay thu muc dist/. Hay chay "npm run build" o thu muc goc truoc.');
  process.exit(1);
}

fs.rmSync(destWebDist, { recursive: true, force: true });
fs.cpSync(srcDist, destWebDist, { recursive: true, force: true });

fs.mkdirSync(destAssets, { recursive: true });
const icon512 = path.join(rootDir, 'public', 'pwa-512x512.png');
const icon192 = path.join(rootDir, 'public', 'pwa-192x192.png');

if (fs.existsSync(icon512)) {
  fs.copyFileSync(icon512, path.join(destAssets, 'icon.png'));
}
if (fs.existsSync(icon192)) {
  fs.copyFileSync(icon192, path.join(destAssets, 'tray-icon.png'));
}

console.log('Da chuan bi du lieu web-dist va assets thanh cong.');
