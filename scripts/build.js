// Copies browser libraries from node_modules into public/vendor so static hosts
// (like Vercel) can serve them. The Node server also serves them straight from node_modules.
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const out = path.join(root, 'public', 'vendor');
const copies = [
  ['node_modules/leaflet/dist/leaflet.js', 'leaflet/leaflet.js'],
  ['node_modules/leaflet/dist/leaflet.css', 'leaflet/leaflet.css'],
  ['node_modules/leaflet/dist/images', 'leaflet/images'],
  ['node_modules/maplibre-gl/dist/maplibre-gl.mjs', 'maplibre/maplibre-gl.mjs'],
  ['node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs', 'maplibre/maplibre-gl-worker.mjs'],
  ['node_modules/maplibre-gl/dist/maplibre-gl-shared.mjs', 'maplibre/maplibre-gl-shared.mjs'],
  ['node_modules/maplibre-gl/dist/maplibre-gl.css', 'maplibre/maplibre-gl.css'],
  ['node_modules/@supabase/supabase-js/dist/umd/supabase.js', 'supabase/supabase.js'],
  ['node_modules/socket.io/client-dist/socket.io.min.js', 'socket.io/socket.io.min.js'],
  ['node_modules/jsqr/dist/jsQR.js', 'jsqr/jsQR.js'],
  ['node_modules/qrcode-generator/dist/qrcode.js', 'qrcode/qrcode.js'],
];

fs.rmSync(out, { recursive: true, force: true });
for (const [from, to] of copies) {
  const dest = path.join(out, to);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.cpSync(path.join(root, from), dest, { recursive: true });
}
console.log('Copied browser libraries to public/vendor');
