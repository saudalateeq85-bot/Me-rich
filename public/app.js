/* Land Grab — client */
(() => {
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = {
    get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } },
    del: (k) => { try { localStorage.removeItem(k); } catch { /* ignore */ } },
  };

  let token = store.get('lg_token');
  let me = null;               // { username, avatar, wins, games }
  let draft = null;            // avatar being edited
  let socket = null;
  let room = null;             // latest public room state

  // ------------------------------------------------------------ helpers
  function show(id) {
    for (const s of document.querySelectorAll('.screen')) s.classList.toggle('hidden', s.id !== id);
  }

  function toast(text, ms = 3200) {
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = text;
    $('#toasts').appendChild(el);
    setTimeout(() => el.remove(), ms);
  }

  async function api(path, body) {
    const res = await fetch(path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(data.error || 'Something went wrong'), { status: res.status });
    return data;
  }

  const emit = (ev, data) => new Promise((resolve) => socket.emit(ev, data, (r) => resolve(r || {})));

  // ------------------------------------------------------------ auth
  let authMode = 'login';
  for (const t of document.querySelectorAll('.tab')) {
    t.onclick = () => {
      authMode = t.dataset.tab;
      document.querySelectorAll('.tab').forEach((x) => x.classList.toggle('active', x === t));
      $('#auth-submit').textContent = authMode === 'login' ? 'Log in' : 'Create account';
      $('#auth-pass').autocomplete = authMode === 'login' ? 'current-password' : 'new-password';
      $('#auth-error').textContent = '';
    };
  }

  $('#auth-form').onsubmit = async (e) => {
    e.preventDefault();
    $('#auth-error').textContent = '';
    const btn = $('#auth-submit');
    btn.disabled = true;
    try {
      const body = { username: $('#auth-user').value.trim(), password: $('#auth-pass').value };
      if (authMode === 'signup') body.avatar = Avatar.random();
      const data = await api('/api/' + authMode, body);
      token = data.token;
      store.set('lg_token', token);
      enterHome(data.user);
    } catch (err) {
      $('#auth-error').textContent = err.message;
    } finally {
      btn.disabled = false;
    }
  };

  $('#logout-btn').onclick = async () => {
    try { await api('/api/logout', {}); } catch { /* ignore */ }
    logout();
  };

  function logout() {
    token = null; me = null;
    store.del('lg_token'); store.del('lg_room');
    if (socket) { socket.disconnect(); socket = null; }
    show('screen-auth');
  }

  // ------------------------------------------------------------ home + avatar
  function enterHome(user) {
    me = user;
    draft = { ...user.avatar };
    $('#hello').innerHTML = `Hi, ${esc(user.username)}! <span class="muted" style="font-size:14px">🏆 ${user.wins} wins · ${user.games} games</span>`;
    renderAvatarEditor();
    show('screen-home');
  }

  function renderAvatarEditor() {
    $('#avatar-preview').innerHTML = Avatar.svg(draft, 140);
    const wrap = $('#avatar-options');
    wrap.innerHTML = '';
    for (const [key, values] of Object.entries(Avatar.OPTIONS)) {
      if (key === 'hairColor' && draft.hair === 'none') continue;
      const g = document.createElement('div');
      g.className = 'opt-group';
      const isColor = values[0].startsWith('#');
      g.innerHTML = `<div class="opt-label">${Avatar.LABELS[key]}</div><div class="opt-list">${values.map((v) =>
        `<button class="opt ${isColor ? 'swatch' : ''} ${draft[key] === v ? 'selected' : ''}" data-k="${key}" data-v="${v}"
          ${isColor ? `style="background:${v}" aria-label="${v}"` : ''}>${isColor ? '' : esc(v)}</button>`).join('')}</div>`;
      wrap.appendChild(g);
    }
    wrap.querySelectorAll('.opt').forEach((b) => {
      b.onclick = () => { draft[b.dataset.k] = b.dataset.v; $('#avatar-msg').textContent = ''; renderAvatarEditor(); };
    });
  }

  $('#avatar-random').onclick = () => { draft = Avatar.random(); renderAvatarEditor(); };
  $('#avatar-save').onclick = async () => {
    try {
      const data = await api('/api/avatar', { avatar: draft });
      me = data.user;
      $('#avatar-msg').textContent = 'Saved ✓';
    } catch (err) {
      $('#avatar-msg').textContent = err.message;
    }
  };

  // ------------------------------------------------------------ socket / rooms
  function connect() {
    if (socket && socket.connected) return Promise.resolve();
    return new Promise((resolve, reject) => {
      socket = io({ auth: { token } });
      socket.once('connect', resolve);
      socket.on('connect_error', (err) => {
        if (err.message === 'unauthorized') { logout(); reject(err); }
      });
      socket.on('connect', async () => {
        // Rejoin after a dropped connection
        if (room) {
          const r = await emit('room:join', { code: room.code });
          if (r.error) { toast(r.error); exitGame(); }
        }
      });
      socket.on('room', onRoom);
      socket.on('cells', onCells);
      socket.on('trail', ({ username, trail }) => { const p = playerMap.get(username); if (p) p.trail = trail; drawTrail(username, trail); });
      socket.on('pos', ({ username, pos }) => { const p = playerMap.get(username); if (p) { p.pos = pos; updateMarker(p); } });
      socket.on('event', (e) => toast(e.text));
    });
  }

  $('#create-room').onclick = async () => {
    await connect();
    if (me.avatar) await saveDraftIfChanged();
    const r = await emit('room:create', {});
    if (r.error) return toast(r.error);
    enterGame(r.code);
  };

  $('#join-form').onsubmit = async (e) => {
    e.preventDefault();
    $('#join-error').textContent = '';
    const code = $('#join-code').value.trim().toUpperCase();
    if (code.length !== 5) { $('#join-error').textContent = 'Room codes have 5 characters'; return; }
    await connect();
    await saveDraftIfChanged();
    const r = await emit('room:join', { code });
    if (r.error) { $('#join-error').textContent = r.error; return; }
    enterGame(r.code);
  };

  async function saveDraftIfChanged() {
    if (JSON.stringify(draft) === JSON.stringify(me.avatar)) return;
    try { me = (await api('/api/avatar', { avatar: draft })).user; } catch { /* ignore */ }
  }

  // ------------------------------------------------------------ map
  let map, streetLayer, satLayer, usingSat = false, renderer;
  let areaLayer, cellLayer, trailLayer, markerLayer, draftLayer;
  const cellRects = new Map();       // idx -> rectangle
  const trailGroups = new Map();     // username -> layerGroup
  const markers = new Map();         // username -> marker
  let owners = [];                   // idx -> username|null
  let areaKey = null;
  let area = null;
  const playerMap = new Map();       // username -> player
  let draftPts = [];
  let fittedOnce = false;

  function initMap() {
    if (map) return;
    map = L.map('map', { zoomControl: false, attributionControl: true, preferCanvas: true }).setView([20, 0], 2);
    renderer = L.canvas({ padding: 0.5 });
    streetLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);
    satLayer = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 19, attribution: 'Imagery &copy; Esri',
    });
    areaLayer = L.layerGroup().addTo(map);
    cellLayer = L.layerGroup().addTo(map);
    trailLayer = L.layerGroup().addTo(map);
    draftLayer = L.layerGroup().addTo(map);
    markerLayer = L.layerGroup().addTo(map);
    map.on('click', onMapClick);
  }

  $('#layer-btn').onclick = () => {
    usingSat = !usingSat;
    if (usingSat) { map.removeLayer(streetLayer); satLayer.addTo(map); }
    else { map.removeLayer(satLayer); streetLayer.addTo(map); }
    $('#layer-btn').textContent = usingSat ? '🗺️' : '🛰️';
  };

  $('#locate-btn').onclick = () => {
    const p = myPos();
    if (p) map.setView(p, Math.max(map.getZoom(), 17));
    else toast('Waiting for your location… allow location access in your browser.');
  };

  function cellBounds(idx) {
    const r = Math.floor(idx / area.cols), c = idx % area.cols, cs = area.cellSize;
    const s = area.minLat + (r * cs) / area.mLat, w = area.minLng + (c * cs) / area.mLng;
    return [[s, w], [s + cs / area.mLat, w + cs / area.mLng]];
  }

  function cellCenter(idx) {
    const [[s, w], [n, e]] = cellBounds(idx);
    return [(s + n) / 2, (w + e) / 2];
  }

  function cellAt(lat, lng) {
    if (!area) return -1;
    const c = Math.floor(((lng - area.minLng) * area.mLng) / area.cellSize);
    const r = Math.floor(((lat - area.minLat) * area.mLat) / area.cellSize);
    if (c < 0 || r < 0 || c >= area.cols || r >= area.rows) return -1;
    return r * area.cols + c;
  }

  const colorOf = (u) => (playerMap.get(u) || {}).color || '#888';

  function paintCell(idx) {
    const o = owners[idx];
    let rect = cellRects.get(idx);
    if (!o) {
      if (rect) { cellLayer.removeLayer(rect); cellRects.delete(idx); }
      return;
    }
    const color = colorOf(o);
    if (!rect) {
      rect = L.rectangle(cellBounds(idx), { renderer, interactive: false, weight: 0.6, color, opacity: 0.6, fillColor: color, fillOpacity: 0.55 });
      cellLayer.addLayer(rect);
      cellRects.set(idx, rect);
    } else {
      rect.setStyle({ color, fillColor: color });
    }
  }

  function drawTrail(username, trail) {
    let g = trailGroups.get(username);
    if (!g) { g = L.layerGroup().addTo(trailLayer); trailGroups.set(username, g); }
    g.clearLayers();
    if (!area || !trail || !trail.length) return;
    const color = colorOf(username);
    for (const idx of trail) {
      g.addLayer(L.rectangle(cellBounds(idx), { renderer, interactive: false, weight: 1.5, color, dashArray: '4 3', fillColor: color, fillOpacity: 0.22 }));
    }
  }

  function rebuildArea() {
    areaLayer.clearLayers(); cellLayer.clearLayers(); trailLayer.clearLayers();
    cellRects.clear(); trailGroups.clear();
    owners = [];
    if (!area) return;
    owners = new Array(area.cols * area.rows).fill(null);
    // Highlighted play area: dim the outside world, glow the inside.
    const world = [[-90, -360], [-90, 360], [90, 360], [90, -360]];
    areaLayer.addLayer(L.polygon([world, area.polygon], { renderer, interactive: false, stroke: false, fillColor: '#000', fillOpacity: 0.35 }));
    areaLayer.addLayer(L.polygon(area.polygon, { renderer, interactive: false, color: '#ffcc33', weight: 3, fillColor: '#ffcc33', fillOpacity: 0.12 }));
  }

  function avatarIcon(p, isMe) {
    return L.divIcon({
      className: '', iconSize: [44, 44], iconAnchor: [22, 22],
      html: `<div class="pmarker ${isMe ? 'me' : ''}" style="--c:${p.color}"><div class="ring">${Avatar.svg(p.avatar, 40)}</div><div class="tag">${esc(p.username)}</div></div>`,
    });
  }

  function updateMarker(p) {
    const isMe = me && p.username === me.username;
    const pos = isMe ? myPos() : p.pos;
    let m = markers.get(p.username);
    if (!pos) { if (m) { markerLayer.removeLayer(m); markers.delete(p.username); } return; }
    const iconKey = p.color + JSON.stringify(p.avatar);
    if (!m) {
      m = L.marker(pos, { icon: avatarIcon(p, isMe), interactive: false, zIndexOffset: isMe ? 1000 : 0 });
      m._iconKey = iconKey;
      markerLayer.addLayer(m);
      markers.set(p.username, m);
    } else {
      m.setLatLng(pos);
      if (m._iconKey !== iconKey) { m.setIcon(avatarIcon(p, isMe)); m._iconKey = iconKey; }
    }
  }

  // ------------------------------------------------------------ host area drawing
  function drawDraft() {
    draftLayer.clearLayers();
    if (!draftPts.length) return;
    if (draftPts.length >= 2) {
      draftLayer.addLayer(L.polygon(draftPts, { color: '#ffcc33', weight: 3, dashArray: '8 6', fillColor: '#ffcc33', fillOpacity: 0.15, interactive: false }));
    }
    draftPts.forEach((pt, i) => {
      const m = L.marker(pt, { draggable: true, icon: L.divIcon({ className: '', html: '<div class="vertex"></div>', iconSize: [14, 14], iconAnchor: [7, 7] }) });
      m.on('drag', (e) => { draftPts[i] = [e.latlng.lat, e.latlng.lng]; const poly = draftLayer.getLayers()[0]; if (poly && poly.setLatLngs) poly.setLatLngs(draftPts); });
      m.on('dragend', drawDraft);
      draftLayer.addLayer(m);
    });
    const info = $('#draft-info');
    if (info) info.textContent = draftPts.length < 3 ? `${draftPts.length} corner${draftPts.length === 1 ? '' : 's'} — tap at least 3` : `${draftPts.length} corners · ~${areaSize(draftPts)}`;
  }

  function areaSize(pts) {
    const lat0 = pts.reduce((s, p) => s + p[0], 0) / pts.length;
    const mx = 111320 * Math.cos((lat0 * Math.PI) / 180), my = 111320;
    let a = 0;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) a += (pts[j][1] * mx) * (pts[i][0] * my) - (pts[i][1] * mx) * (pts[j][0] * my);
    a = Math.abs(a / 2);
    return a > 1e6 ? (a / 1e6).toFixed(2) + ' km²' : Math.round(a).toLocaleString() + ' m²';
  }

  async function onMapClick(e) {
    if (!room) return;
    const isHost = room.host === me.username;
    if (room.phase === 'lobby' && isHost) {
      draftPts.push([e.latlng.lat, e.latlng.lng]);
      drawDraft();
    } else if (room.phase === 'claiming') {
      const r = await emit('pickStart', { lat: e.latlng.lat, lng: e.latlng.lng });
      if (r.error) toast(r.error);
    }
  }

  // ------------------------------------------------------------ GPS + test mode
  let gpsWatch = null, gpsPos = null, gpsAcc = null, gpsError = null;
  let mode = 'gps';                 // 'gps' | 'sim'
  let simPos = null;
  let lastSent = { t: 0, pos: null };

  const myPos = () => (mode === 'sim' ? simPos : gpsPos);

  function startGps() {
    if (gpsWatch !== null || !navigator.geolocation) {
      if (!navigator.geolocation) gpsError = 'This device has no GPS / location support';
      return;
    }
    gpsWatch = navigator.geolocation.watchPosition((p) => {
      const first = !gpsPos;
      gpsPos = [p.coords.latitude, p.coords.longitude];
      gpsAcc = p.coords.accuracy;
      gpsError = null;
      if (first && !area && map) map.setView(gpsPos, 17);
      if (mode === 'gps') onMyMove();
      updateGpsStatus();
    }, (err) => {
      gpsError = err.code === 1 ? 'Location blocked — allow location access for this site' : 'Can’t get your location right now';
      updateGpsStatus();
    }, { enableHighAccuracy: true, maximumAge: 2000, timeout: 20000 });
  }

  function stopGps() {
    if (gpsWatch !== null) navigator.geolocation.clearWatch(gpsWatch);
    gpsWatch = null;
  }

  function updateGpsStatus() {
    const el = $('#gps-status');
    if (!el) return;
    if (mode === 'sim') { el.className = 'gps-status'; el.textContent = '🎮 Test mode: use the arrows or keyboard to move.'; return; }
    if (gpsError) { el.className = 'gps-status bad'; el.textContent = '⚠️ ' + gpsError; return; }
    if (!gpsPos) { el.className = 'gps-status'; el.textContent = '📡 Finding your location…'; return; }
    const good = gpsAcc <= Math.max(25, area ? area.cellSize : 25);
    el.className = 'gps-status ' + (good ? 'good' : 'bad');
    el.textContent = `📡 GPS ${good ? 'locked' : 'weak'} (±${Math.round(gpsAcc)} m)`;
  }

  function onMyMove() {
    const p = me && playerMap.get(me.username);
    if (p) updateMarker(p);
    const pos = myPos();
    if (!pos || !socket || !room) return;
    // In GPS mode, skip readings that are too inaccurate to trust.
    if (mode === 'gps' && gpsAcc > Math.max(40, area ? area.cellSize * 2 : 40)) return;
    const now = Date.now();
    const moved = !lastSent.pos || map.distance(pos, lastSent.pos) > 1.5;
    if (!moved && now - lastSent.t < 5000) return;
    lastSent = { t: now, pos };
    socket.emit('pos', { lat: pos[0], lng: pos[1] });
  }

  function setMode(m) {
    mode = m;
    if (mode === 'sim' && !simPos) simPos = defaultSimPos();
    $('#dpad').classList.toggle('hidden', mode !== 'sim');
    lastSent = { t: 0, pos: null };
    onMyMove();
    const p = myPos();
    if (p) map.panTo(p);
    renderPanel(true);
  }

  function defaultSimPos() {
    if (area) {
      // Start on your own land so you can draw a loop right away.
      const mine = owners.map((o, i) => (o === me.username ? i : -1)).filter((i) => i >= 0);
      if (mine.length) return cellCenter(mine[Math.floor(mine.length / 2)]);
      if (gpsPos && cellAt(...gpsPos) >= 0) return gpsPos;
      const c = L.latLngBounds(area.polygon).getCenter();
      return [c.lat, c.lng];
    }
    return gpsPos || [map.getCenter().lat, map.getCenter().lng];
  }

  function simMove(dir) {
    if (mode !== 'sim' || !simPos) return;
    const step = (area ? area.cellSize : 20) * 0.7;
    const dLat = step / 111320, dLng = step / (111320 * Math.cos((simPos[0] * Math.PI) / 180));
    const [la, ln] = simPos;
    simPos = dir === 'n' ? [la + dLat, ln] : dir === 's' ? [la - dLat, ln] : dir === 'e' ? [la, ln + dLng] : [la, ln - dLng];
    onMyMove();
    if (!map.getBounds().pad(-0.2).contains(simPos)) map.panTo(simPos);
  }

  let holdTimer = null;
  document.querySelectorAll('#dpad button').forEach((b) => {
    const start = (e) => { e.preventDefault(); simMove(b.dataset.d); clearInterval(holdTimer); holdTimer = setInterval(() => simMove(b.dataset.d), 160); };
    const stop = () => clearInterval(holdTimer);
    b.addEventListener('pointerdown', start);
    b.addEventListener('pointerup', stop);
    b.addEventListener('pointerleave', stop);
    b.addEventListener('pointercancel', stop);
  });
  document.addEventListener('keydown', (e) => {
    if (mode !== 'sim' || e.target.tagName === 'INPUT') return;
    const d = { ArrowUp: 'n', w: 'n', ArrowDown: 's', s: 's', ArrowLeft: 'w', a: 'w', ArrowRight: 'e', d: 'e' }[e.key];
    if (d) { e.preventDefault(); simMove(d); }
  });

  // ------------------------------------------------------------ game screen
  let timerInt = null, endsAt = 0, panelKey = '';

  function enterGame(code) {
    store.set('lg_room', code);
    show('screen-game');
    initMap();
    setTimeout(() => map.invalidateSize(), 50);
    startGps();
    clearInterval(timerInt);
    timerInt = setInterval(tickTimer, 500);
  }

  function exitGame() {
    store.del('lg_room');
    room = null; area = null; areaKey = null; panelKey = ''; fittedOnce = false;
    draftPts = [];
    playerMap.clear();
    if (map) { rebuildArea(); markerLayer.clearLayers(); markers.clear(); draftLayer.clearLayers(); }
    stopGps();
    mode = 'gps'; simPos = null;
    $('#dpad').classList.add('hidden');
    $('#results').classList.add('hidden');
    clearInterval(timerInt);
    enterHome(me);
  }

  $('#leave-btn').onclick = async () => {
    if (room && room.phase === 'playing' && !confirm('Leave the game? Your land stays on the map.')) return;
    await emit('room:leave', {});
    exitGame();
  };

  $('#code-chip').onclick = async () => {
    if (!room) return;
    const text = `Join my Land Grab game! Room code: ${room.code}\n${location.origin}`;
    try {
      if (navigator.share) await navigator.share({ text });
      else { await navigator.clipboard.writeText(room.code); toast('Room code copied!'); }
    } catch { /* cancelled */ }
  };

  $('#sheet-handle').onclick = () => $('#sheet').classList.toggle('collapsed');

  function onRoom(data) {
    initMap();
    const prevPhase = room && room.phase;
    room = data;
    $('#room-code').textContent = data.code;

    playerMap.clear();
    for (const p of data.players) playerMap.set(p.username, p);

    // Area changed? Rebuild everything.
    const key = data.area ? data.area.cellSize + ':' + JSON.stringify(data.area.polygon) : null;
    if (key !== areaKey) {
      areaKey = key;
      area = data.area ? { ...data.area, insideArr: data.area.inside } : null;
      rebuildArea();
      if (area) { draftPts = []; draftLayer.clearLayers(); map.fitBounds(L.latLngBounds(area.polygon).pad(0.1)); fittedOnce = true; }
    }

    // Sync owned cells.
    if (area) {
      const next = new Array(owners.length).fill(null);
      for (const [i, o] of Object.entries(data.owners)) next[i] = o;
      for (let i = 0; i < next.length; i++) {
        if (next[i] !== owners[i] || (next[i] && cellRects.get(i) && cellRects.get(i).options.fillColor !== colorOf(next[i]))) { owners[i] = next[i]; paintCell(i); }
      }
    }

    // Trails + markers.
    for (const [u, g] of trailGroups) if (!playerMap.has(u)) { g.clearLayers(); trailGroups.delete(u); }
    for (const p of data.players) drawTrail(p.username, p.trail);
    for (const [u, m] of markers) if (!playerMap.has(u)) { markerLayer.removeLayer(m); markers.delete(u); }
    for (const p of data.players) updateMarker(p);

    if (data.remaining != null) endsAt = Date.now() + data.remaining; else endsAt = 0;
    tickTimer();

    if (prevPhase !== data.phase) {
      if (data.phase === 'playing') toast('🏁 The game has started — go grab land!');
      if (data.phase === 'claiming' && prevPhase) toast('📍 Tap the map to pick your starting land');
      if (data.phase !== 'playing' && mode === 'sim' && !data.settings.allowSim) setMode('gps');
    }
    if (mode === 'sim' && !data.settings.allowSim) setMode('gps');

    renderPanel();
    renderPlayers();
    renderResults(prevPhase !== data.phase);
  }

  function onCells({ changes, scores }) {
    if (!area) return;
    for (const [idx, o] of changes) { owners[idx] = o; paintCell(idx); }
    for (const [u, s] of Object.entries(scores)) { const p = playerMap.get(u); if (p) p.score = s; }
    renderPlayers();
  }

  function tickTimer() {
    const el = $('#timer');
    if (!room || room.phase !== 'playing' || !endsAt) { el.textContent = ''; return; }
    const s = Math.max(0, Math.round((endsAt - Date.now()) / 1000));
    el.textContent = `⏱ ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    el.style.color = s <= 60 ? 'var(--danger)' : '';
  }

  function renderPlayers() {
    if (!room) return;
    const total = area ? area.count : 0;
    const list = [...playerMap.values()].sort((a, b) => b.score - a.score);
    $('#players').innerHTML = `<div class="players">${list.map((p) => `
      <div class="player ${p.connected ? '' : 'offline'}" style="--c:${p.color}">
        <div class="pav">${Avatar.svg(p.avatar, 34)}</div>
        <div class="pname">${esc(p.username)} ${p.username === room.host ? '👑' : ''} ${p.username === me.username ? '<small>(you)</small>' : ''} ${p.connected ? '' : '<small>offline</small>'}</div>
        ${area ? `<div class="pscore">${p.score}<span class="muted" style="font-size:12px"> · ${total ? Math.round((p.score / total) * 100) : 0}%</span></div>` : ''}
      </div>`).join('')}</div>`;
  }

  const opt = (vals, cur, fmt) => vals.map((v) => `<option value="${v}" ${v === cur ? 'selected' : ''}>${fmt(v)}</option>`).join('');

  function renderPanel(force) {
    const isHost = room.host === me.username;
    const key = [room.phase, isHost, room.host, JSON.stringify(room.settings), mode].join('|');
    if (key === panelKey && !force) { updateGpsStatus(); return; }
    panelKey = key;
    const s = room.settings;
    const host = esc(room.host);
    const durationSel = `<label>Game length<select id="duration">${opt([5, 10, 15, 20, 30, 45, 60, 90, 120], s.duration, (v) => v + ' min')}</select></label>`;
    let html = '';

    if (room.phase === 'lobby') {
      if (isHost) {
        html = `
          <p class="phase-title">👑 Highlight the play area</p>
          <p class="phase-sub">Tap the map to drop corners around where you’ll play — a park, your block, a campus. Drag corners to adjust.</p>
          <form id="search-form" class="join-row" style="margin-bottom:10px"><input id="search-q" placeholder="Search a place…" style="letter-spacing:0;text-align:left;font-weight:500;text-transform:none"><button class="btn" type="submit">🔍</button></form>
          <div class="setting">
            <label>Land size<select id="cell-size">${opt([10, 15, 20, 30, 50, 100], 20, (v) => v + ' m squares')}</select></label>
            ${durationSel}
          </div>
          <label class="toggle"><input type="checkbox" id="allow-sim" ${s.allowSim ? 'checked' : ''}> Allow test mode (move with arrows instead of walking)</label>
          <p class="muted" id="draft-info" style="font-size:13px;margin:0 0 8px">Tap the map to add corners</p>
          <div class="row">
            <button class="btn" id="draft-undo">↶ Undo</button>
            <button class="btn" id="draft-clear">Clear</button>
          </div>
          <button class="btn primary big" id="draft-done" style="margin-top:10px">✨ Highlight this area</button>
          <p class="error" id="panel-error"></p>`;
      } else {
        html = `<p class="phase-title">⏳ Waiting for ${host}</p>
          <p class="phase-sub">${host} is highlighting the play area on the map. Share the room code with more friends!</p>`;
      }
    } else if (room.phase === 'claiming') {
      html = `<p class="phase-title">📍 Pick your starting land</p>
        <p class="phase-sub">Tap anywhere inside the glowing area to claim your starting plot. You can move it until the game starts.</p>`;
      if (isHost) {
        html += `<div class="setting">${durationSel}</div>
          <label class="toggle"><input type="checkbox" id="allow-sim" ${s.allowSim ? 'checked' : ''}> Allow test mode</label>
          <div class="row"><button class="btn" id="back-lobby">◀ Change area</button><button class="btn primary" id="start-game">Start game ▶</button></div>
          <p class="muted" style="font-size:13px">Players who don’t pick get a random spot.</p>`;
      } else {
        html += `<p class="muted">Waiting for ${host} to start the game…</p>`;
      }
    } else if (room.phase === 'playing') {
      html = `<p class="phase-title">🏃 Go grab land!</p>
        <p class="phase-sub">Walk out of your land to draw a trail, then walk back in to capture everything inside the loop.</p>
        ${s.allowSim ? `<div class="row" style="margin-bottom:6px">
            <button class="btn ${mode === 'gps' ? 'primary' : ''}" id="mode-gps">📡 Walk (GPS)</button>
            <button class="btn ${mode === 'sim' ? 'primary' : ''}" id="mode-sim">🎮 Test mode</button></div>` : ''}
        <div class="gps-status" id="gps-status"></div>
        ${isHost ? '<button class="btn danger small" id="end-game">End game now</button>' : ''}`;
    } else if (room.phase === 'ended') {
      html = `<p class="phase-title">🏁 Game over</p>
        <button class="btn" id="show-results" style="width:100%;margin-bottom:8px">Show results</button>
        ${isHost ? `<div class="row"><button class="btn primary" id="again">Play again</button><button class="btn" id="new-area">New area</button></div>`
                 : `<p class="muted">Waiting for ${host} to start another round…</p>`}`;
    }
    $('#phase-panel').innerHTML = html;
    bindPanel();
    updateGpsStatus();
    drawDraft();
  }

  function bindPanel() {
    const on = (id, fn) => { const el = document.getElementById(id); if (el) el.onclick = fn; };
    const phase = async (p) => { const r = await emit('host:phase', { phase: p }); if (r.error) toast(r.error); };
    const settings = () => emit('host:settings', {
      duration: Number(($('#duration') || {}).value || room.settings.duration),
      allowSim: !!($('#allow-sim') || {}).checked,
    });
    const dur = $('#duration'); if (dur) dur.onchange = settings;
    const sim = $('#allow-sim'); if (sim) sim.onchange = settings;

    on('draft-undo', () => { draftPts.pop(); drawDraft(); });
    on('draft-clear', () => { draftPts = []; drawDraft(); });
    on('draft-done', async () => {
      if (draftPts.length < 3) { $('#panel-error').textContent = 'Tap at least 3 corners on the map first'; return; }
      const r = await emit('host:area', { polygon: draftPts, cellSize: Number($('#cell-size').value) });
      if (r.error) $('#panel-error').textContent = r.error;
    });
    const sf = $('#search-form');
    if (sf) sf.onsubmit = async (e) => {
      e.preventDefault();
      const q = $('#search-q').value.trim();
      if (!q) return;
      try {
        const res = await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&q=' + encodeURIComponent(q));
        const [hit] = await res.json();
        if (!hit) return toast('Place not found');
        map.setView([+hit.lat, +hit.lon], 17);
      } catch { toast('Search failed'); }
    };
    on('back-lobby', () => phase('lobby'));
    on('start-game', () => phase('playing'));
    on('end-game', () => { if (confirm('End the game for everyone?')) phase('ended'); });
    on('again', () => phase('claiming'));
    on('new-area', () => phase('lobby'));
    on('mode-gps', () => setMode('gps'));
    on('mode-sim', () => setMode('sim'));
    on('show-results', () => renderResults(true));
  }

  function renderResults(open) {
    const el = $('#results');
    if (room.phase !== 'ended' || !room.results) { el.classList.add('hidden'); return; }
    if (!open) return;
    const { ranking, total } = room.results;
    const w = ranking[0];
    const medal = ['🥇', '🥈', '🥉'];
    el.innerHTML = `<div class="card results-card">
      <div class="crown">👑</div>
      ${w ? `<div class="winner-av" style="--c:${w.color}">${Avatar.svg(w.avatar, 104)}</div>
      <h2>${esc(w.username)} wins!</h2>
      <p class="muted">${w.score} cells · ${total ? Math.round((w.score / total) * 100) : 0}% of the map</p>` : ''}
      <ol>${ranking.map((r, i) => `<li style="--c:${r.color}"><span>${medal[i] || i + 1 + '.'}</span><span>${esc(r.username)}</span><span>${r.score}</span></li>`).join('')}</ol>
      <button class="btn primary big" id="close-results">See the map</button>
    </div>`;
    el.classList.remove('hidden');
    $('#close-results').onclick = () => el.classList.add('hidden');
  }

  // ------------------------------------------------------------ boot
  (async function boot() {
    if (!token) return show('screen-auth');
    try {
      const { user } = await api('/api/me');
      enterHome(user);
      const code = store.get('lg_room');
      if (code) {
        await connect();
        const r = await emit('room:join', { code });
        if (r.error) store.del('lg_room'); else enterGame(r.code);
      }
    } catch (err) {
      if (err.status === 401) logout(); else show('screen-auth');
    }
  })();
})();
