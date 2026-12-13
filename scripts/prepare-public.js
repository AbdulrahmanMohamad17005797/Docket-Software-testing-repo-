// Vercel serves static files from public/, so the built React app is copied there after `vite build`.
const fs = require('fs');
const path = require('path');

const source = path.join(__dirname, '..', 'frontend', 'dist');
const target = path.join(__dirname, '..', 'public');

if (!fs.existsSync(path.join(source, 'index.html'))) {
  console.error('frontend/dist/index.html is missing: run the frontend build first.');
  process.exit(1);
}

fs.rmSync(target, { recursive: true, force: true });
fs.cpSync(source, target, { recursive: true });
console.log(`Copied ${source} -> ${target}`);
