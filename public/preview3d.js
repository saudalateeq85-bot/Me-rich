// 3D flyover of the play area (MapLibre GL + free OpenFreeMap 3D buildings).
// Preview3D.open({ polygon, cells, title, subtitle, confirm }) → Promise<'confirm' | 'redo' | 'close'>
(function (root) {
  const STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';
  const BLANK_STYLE = {
    version: 8, sources: {},
    layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#18233b' } }],
  };

  // MapLibre ships as an ES module; load it the first time a 3D view opens.
  let libPromise = null;
  const loadLib = () => (libPromise ||= import('/vendor/maplibre/maplibre-gl.mjs')
    .then((m) => (m.Map ? m : m.default))
    .catch((e) => { libPromise = null; throw e; }));

  let stylePromise = null;
  function loadStyle() {
    // Use the real 3D city map if it loads quickly, otherwise a plain background.
    stylePromise ||= Promise.race([
      fetch(STYLE_URL).then((r) => (r.ok ? STYLE_URL : BLANK_STYLE)),
      new Promise((resolve) => setTimeout(() => resolve(BLANK_STYLE), 5000)),
    ]).catch(() => BLANK_STYLE);
    return stylePromise;
  }

  function toLocal(lat0) {
    const mLat = 111320, mLng = 111320 * Math.cos((lat0 * Math.PI) / 180);
    return {
      fwd: ([lat, lng]) => [lng * mLng, lat * mLat],
      back: ([x, y]) => [x / mLng, y / mLat], // returns [lng, lat] for GeoJSON
    };
  }

  // Thin extruded wall along each edge of the play area.
  function wallFeatures(polygon) {
    const lat0 = polygon.reduce((s, p) => s + p[0], 0) / polygon.length;
    const { fwd, back } = toLocal(lat0);
    const half = 1.2; // metres
    const feats = [];
    for (let i = 0; i < polygon.length; i++) {
      const a = fwd(polygon[i]), b = fwd(polygon[(i + 1) % polygon.length]);
      const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
      if (len < 0.5) continue;
      const nx = (-dy / len) * half, ny = (dx / len) * half;
      const ring = [[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [a[0] - nx, a[1] - ny], [a[0] + nx, a[1] + ny]].map(back);
      feats.push({ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [ring] } });
    }
    return { type: 'FeatureCollection', features: feats };
  }

  const ringLngLat = (polygon) => [...polygon, polygon[0]].map(([la, ln]) => [ln, la]);

  function perimeter(polygon) {
    let d = 0;
    for (let i = 0; i < polygon.length; i++) d += Maps.distance(polygon[i], polygon[(i + 1) % polygon.length]);
    return d;
  }

  function area(polygon) {
    const lat0 = polygon.reduce((s, p) => s + p[0], 0) / polygon.length;
    const { fwd } = toLocal(lat0);
    const pts = polygon.map(fwd);
    let a = 0;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) a += pts[j][0] * pts[i][1] - pts[i][0] * pts[j][1];
    return Math.abs(a / 2);
  }

  const fmtArea = (a) => (a > 1e6 ? (a / 1e6).toFixed(2) + ' km²' : Math.round(a).toLocaleString() + ' m²');
  const fmtDist = (d) => (d > 1000 ? (d / 1000).toFixed(2) + ' km' : Math.round(d) + ' m');

  async function open(opts) {
    const { polygon, cells = [], confirm = false } = opts;
    const el = document.createElement('div');
    el.className = 'p3d';
    el.innerHTML = `
      <div class="p3d-map"></div>
      <div class="p3d-top">
        <div class="p3d-title">${opts.title || '3D view'}</div>
        <div class="p3d-sub">${opts.subtitle || ''}</div>
        <div class="p3d-stats">📐 ${fmtArea(area(polygon))} · 🏃 ${fmtDist(perimeter(polygon))} around</div>
      </div>
      <div class="p3d-msg hidden"></div>
      <div class="p3d-actions">
        ${confirm ? '<button class="btn big" data-a="redo">↺ Redo</button><button class="btn primary big" data-a="confirm">✓ Confirm area</button>'
                  : '<button class="btn primary big" data-a="close">Close</button>'}
      </div>`;
    document.body.appendChild(el);

    let map = null, raf = 0, spinning = true;
    const result = new Promise((resolve) => {
      el.querySelectorAll('[data-a]').forEach((b) => { b.onclick = () => resolve(b.dataset.a); });
    });

    try {
      const [maplibregl, style] = await Promise.all([loadLib(), loadStyle()]);
      if (style === BLANK_STYLE) {
        const m = el.querySelector('.p3d-msg');
        m.textContent = 'Showing a simple 3D view (the 3D city map couldn’t load).';
        m.classList.remove('hidden');
      }
      const [[s, w], [n, e]] = Maps.boundsOf(polygon);
      map = new maplibregl.Map({
        container: el.querySelector('.p3d-map'), style, attributionControl: { compact: true },
        bounds: [[w, s], [e, n]], fitBoundsOptions: { padding: 70 }, pitch: 60, bearing: -20, maxPitch: 75,
      });
      map.on('error', (ev) => console.warn('3D map:', ev && ev.error && ev.error.message));
      map.on('load', () => {
        map.addSource('area', { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [ringLngLat(polygon)] } } });
        map.addSource('walls', { type: 'geojson', data: wallFeatures(polygon) });
        map.addSource('cells', {
          type: 'geojson',
          data: { type: 'FeatureCollection', features: cells.map((c) => ({
            type: 'Feature', properties: { color: c.color },
            geometry: { type: 'Polygon', coordinates: [[[c.w, c.s], [c.e, c.s], [c.e, c.n], [c.w, c.n], [c.w, c.s]]] },
          })) },
        });
        map.addLayer({ id: 'area-fill', type: 'fill', source: 'area', paint: { 'fill-color': '#ffcc33', 'fill-opacity': 0.18 } });
        map.addLayer({ id: 'area-glow', type: 'line', source: 'area', paint: { 'line-color': '#ffcc33', 'line-width': 10, 'line-blur': 8, 'line-opacity': 0.7 } });
        map.addLayer({ id: 'cells', type: 'fill-extrusion', source: 'cells', paint: {
          'fill-extrusion-color': ['get', 'color'], 'fill-extrusion-height': 3, 'fill-extrusion-opacity': 0.8 } });
        map.addLayer({ id: 'walls', type: 'fill-extrusion', source: 'walls', paint: {
          'fill-extrusion-color': '#ffcc33', 'fill-extrusion-height': 14, 'fill-extrusion-base': 0, 'fill-extrusion-opacity': 0.75 } });
        const spin = () => {
          if (!spinning) return;
          map.setBearing(map.getBearing() + 0.15);
          raf = requestAnimationFrame(spin);
        };
        spin();
      });
      ['mousedown', 'touchstart', 'wheel'].forEach((ev) => map.on(ev, () => { spinning = false; }));
    } catch (err) {
      console.warn(err);
      const m = el.querySelector('.p3d-msg');
      m.textContent = '3D view isn’t supported on this device, but you can still confirm the area.';
      m.classList.remove('hidden');
    }

    const answer = await result;
    spinning = false;
    cancelAnimationFrame(raf);
    if (map) map.remove();
    el.remove();
    return answer;
  }

  root.Preview3D = { open };
})(this);
