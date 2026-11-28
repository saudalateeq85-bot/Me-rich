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
  let config = null;            // from /api/config
  let room = null;             // latest public room state

  // ------------------------------------------------------------ helpers
  function show(id) {
    for (const s of document.querySelectorAll('.screen')) s.classList.toggle('hidden', s.id !== id);
  }

  function toast(text, ms = 3200) {
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = text;
    const box = $('#toasts');
    box.appendChild(el);
    while (box.children.length > 3) box.firstChild.remove();
    setTimeout(() => el.remove(), ms);
  }

  async function api(path, body, retried) {
    const res = await fetch(path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    // The game server forgets sessions when it restarts; with Google sign-in we just log in again quietly.
    if (res.status === 401 && !retried && path !== '/api/google-login' && googleMode && GoogleAuth.user()) {
      const again = await googleSession({ silent: true }).catch(() => null);
      if (again) return api(path, body, true);
    }
    if (!res.ok) throw Object.assign(new Error(data.error || 'Something went wrong'), { status: res.status });
    return data;
  }

  // Game actions go to the server over HTTP; updates come back over Realtime.
  async function act(action, data = {}) {
    try {
      return await api('/api/game', { action, code: room && room.code, ...data });
    } catch (e) {
      if (e.status === 401) logout();
      return { error: e.message };
    }
  }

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
      rejoinRoom();
    } catch (err) {
      $('#auth-error').textContent = err.message;
    } finally {
      btn.disabled = false;
    }
  };

  $('#logout-btn').onclick = async () => {
    try { await api('/api/logout', {}); } catch { /* ignore */ }
    if (googleMode) await GoogleAuth.signOut().catch(() => {});
    logout();
  };

  function logout() {
    token = null; me = null;
    store.del('lg_token'); store.del('lg_room');
    Realtime.reset();
    show('screen-auth');
  }

  // ------------------------------------------------------------ Google sign-in
  let googleMode = false;

  // Swap the Firebase sign-in for a game-server session. Returns true when signed in.
  async function googleSession({ silent } = {}) {
    const idToken = await GoogleAuth.idToken();
    let data;
    try {
      data = await api('/api/google-login', { idToken }, true);
    } catch (e) {
      if (!silent) { show('screen-auth'); $('#google-error').textContent = e.message; }
      return false;
    }
    if (data.needsUsername) {
      if (silent) return false;
      $('#name-input').value = data.suggested && data.suggested.length >= 3 ? data.suggested : '';
      $('#name-error').textContent = '';
      show('screen-name');
      return false;
    }
    token = data.token;
    store.set('lg_token', token);
    if (!silent) {
      enterHome(data.user);
      await rejoinRoom();
    }
    return true;
  }

  $('#google-signin').onclick = async () => {
    $('#google-error').textContent = '';
    try {
      await GoogleAuth.signIn(); // onChange takes it from here
    } catch (e) {
      const msg = {
        'auth/popup-closed-by-user': '',
        'auth/unauthorized-domain': 'This website isn’t approved in Firebase yet (Authorized domains).',
        'auth/operation-not-allowed': 'Google sign-in isn’t turned on in Firebase yet.',
        'auth/web-storage-unsupported': 'Open this link in Safari or Chrome to sign in.',
      }[e.code];
      $('#google-error').textContent = msg !== undefined ? msg : (e.message || 'Sign-in failed') + ' — if this keeps happening, open the link in Safari or Chrome.';
    }
  };

  $('#name-form').onsubmit = async (e) => {
    e.preventDefault();
    const name = $('#name-input').value.trim();
    $('#name-error').textContent = '';
    if (!/^[A-Za-z0-9_]{3,16}$/.test(name)) { $('#name-error').textContent = 'Use 3–16 letters, numbers or _'; return; }
    $('#name-submit').disabled = true;
    try {
      await GoogleAuth.claimName(name, Avatar.random());
      await googleSession();
    } catch (err) {
      $('#name-error').textContent = /permission/i.test(err.message) ? 'That name is taken — try another' : err.message;
    } finally {
      $('#name-submit').disabled = false;
    }
  };
  $('#name-cancel').onclick = async () => { await GoogleAuth.signOut(); logout(); };

  async function rejoinRoom() {
    const flag = takePendingFlag();
    const code = flag ? flagTokenFrom(flag).slice(0, 5).toUpperCase() : store.get('lg_room');
    if (!code) return;
    try {
      await connect();
      const r = await act('join', { code });
      if (r.error) { store.del('lg_room'); if (flag) toast('❌ ' + r.error, 5000); return; }
      startRoom(r.room);
      if (flag) {
        const res = await scanCode(flag);
        toast(res.title + (res.detail ? ' — ' + res.detail : ''), 5000);
      }
    } catch { store.del('lg_room'); }
  }

  // ------------------------------------------------------------ home + avatar
  function enterHome(user) {
    me = user;
    draft = { ...user.avatar };
    $('#hello').innerHTML = `Hi, ${esc(user.username)}! <span class="muted" style="font-size:14px">🏆 ${user.wins} wins · ${user.games} games</span>`;
    renderAvatarEditor();
    $('#delete-account').classList.toggle('hidden', !googleMode);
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
      if (googleMode) await GoogleAuth.saveAvatar(data.user.avatar);
      me = data.user;
      $('#avatar-msg').textContent = 'Saved ✓';
    } catch (err) {
      $('#avatar-msg').textContent = err.message;
    }
  };

  // ------------------------------------------------------------ connection / rooms
  async function connect() {
    await Maps.ready;
    config ||= await fetch('/api/config').then((r) => r.json()).catch(() => ({}));
    if (config.setupError) throw new Error(config.setupError);
    await Realtime.init(config, () => token);
  }

  $('#create-room').onclick = async () => {
    try { await connect(); } catch (e) { return toast(e.message, 6000); }
    await saveDraftIfChanged();
    const r = await act('create');
    if (r.error) return toast(r.error);
    startRoom(r.room);
  };

  $('#join-form').onsubmit = async (e) => {
    e.preventDefault();
    $('#join-error').textContent = '';
    const code = $('#join-code').value.trim().toUpperCase();
    if (code.length !== 5) { $('#join-error').textContent = 'Room codes have 5 characters'; return; }
    try { await connect(); } catch (err) { $('#join-error').textContent = err.message; return; }
    await saveDraftIfChanged();
    const r = await act('join', { code });
    if (r.error) { $('#join-error').textContent = r.error; return; }
    startRoom(r.room);
  };

  function startRoom(full) {
    enterGame(full.code);
    onRoom(full);
    Realtime.subscribe(full.code, onMessage, refresh);
  }

  // Fetch the whole room (land, area grid). Used on join, reconnect, and when the board resets.
  let refreshing = null;
  function refresh() {
    if (!room || refreshing) return refreshing;
    const code = room.code;
    refreshing = api('/api/room?code=' + encodeURIComponent(code)).then(({ room: full }) => {
      if (room && room.code === code) onRoom(full);
    }).catch((e) => {
      if (e.status === 401) return logout();
      if (e.status === 404 || e.status === 400) { toast(e.message); exitGame(); }
    }).finally(() => { refreshing = null; });
    return refreshing;
  }

  const lastHeard = new Map(); // username -> time we last got a realtime message from them

  function onMessage(event, payload) {
    if (!room || !payload) return;
    if (event === 'room') onRoom(payload);
    else if (event === 'cells') onCells(payload);
    else if (event === 'trail') {
      const p = playerMap.get(payload.username);
      if (p) p.trail = payload.trail;
      drawTrail(payload.username, payload.trail);
    } else if (event === 'pos' || event === 'hello') {
      lastHeard.set(payload.username, Date.now());
      const p = playerMap.get(payload.username);
      if (p && event === 'pos' && Array.isArray(payload.pos)) { p.pos = payload.pos; updateMarker(p); }
    } else if (event === 'event') toast(payload.text);
  }

  async function saveDraftIfChanged() {
    if (JSON.stringify(draft) === JSON.stringify(me.avatar)) return;
    try {
      me = (await api('/api/avatar', { avatar: draft })).user;
      if (googleMode) await GoogleAuth.saveAvatar(me.avatar);
    } catch { /* ignore */ }
  }

  // ------------------------------------------------------------ map
  let map = null;                    // Maps adapter (Google or Leaflet)
  let areaShapes = [];
  const cellRects = new Map();       // idx -> { handle, color }
  const trailGroups = new Map();     // username -> [handles]
  const markers = new Map();         // username -> { handle, key }
  let owners = [];                   // idx -> username|null
  let areaKey = null;
  let area = null;
  const playerMap = new Map();       // username -> player
  let draftPts = [];

  function initMap() {
    if (map) return;
    map = Maps.create($('#map'));
    map.onClick(onMapClick);
  }

  $('#layer-btn').onclick = () => {
    if (!map) return;
    const sat = map.toggleSatellite();
    $('#layer-btn').textContent = sat ? '🗺️' : '🛰️';
  };

  $('#locate-btn').onclick = () => {
    startGps();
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
    const rect = cellRects.get(idx);
    if (!o) {
      if (rect) { rect.handle.remove(); cellRects.delete(idx); }
      return;
    }
    const color = colorOf(o);
    if (!rect) {
      cellRects.set(idx, { color, handle: map.addRect(cellBounds(idx), { weight: 0.6, color, opacity: 0.6, fillColor: color, fillOpacity: 0.55 }) });
    } else if (rect.color !== color) {
      rect.color = color;
      rect.handle.setStyle({ color, fillColor: color });
    }
  }

  function drawTrail(username, trail) {
    for (const h of trailGroups.get(username) || []) h.remove();
    const handles = [];
    trailGroups.set(username, handles);
    if (!area || !trail || !trail.length) return;
    const color = colorOf(username);
    for (const idx of trail) {
      handles.push(map.addRect(cellBounds(idx), { weight: 1.5, color, dashArray: '4 3', fillColor: color, fillOpacity: 0.22 }));
    }
  }

  function rebuildArea() {
    for (const h of areaShapes) h.remove();
    for (const r of cellRects.values()) r.handle.remove();
    for (const hs of trailGroups.values()) for (const h of hs) h.remove();
    areaShapes = []; cellRects.clear(); trailGroups.clear();
    owners = [];
    if (!area) return;
    owners = new Array(area.cols * area.rows).fill(null);
    // Highlighted play area: dim the outside world, glow the inside.
    const [[bs, bw], [bn, be]] = Maps.boundsOf(area.polygon);
    const P = 0.5; // degrees of dimmed frame around the play area
    const frame = [[bs - P, bw - P], [bn + P, bw - P], [bn + P, be + P], [bs - P, be + P]];
    areaShapes.push(map.addPolygon([frame, area.polygon], { stroke: false, fillColor: '#000', fillOpacity: 0.35 }));
    areaShapes.push(map.addPolygon([area.polygon], { color: '#ffcc33', weight: 3, fillColor: '#ffcc33', fillOpacity: 0.12 }));
  }

  function avatarHtml(p, isMe) {
    return `<div class="pmarker ${isMe ? 'me' : ''}" style="--c:${p.color}"><div class="ring">${Avatar.svg(p.avatar, 40)}</div><div class="tag">${esc(p.username)}</div></div>`;
  }

  function updateMarker(p) {
    const isMe = me && p.username === me.username;
    const pos = isMe ? myPos() : p.pos;
    if (!map) return;
    const m = markers.get(p.username);
    if (!pos) { if (m) { m.handle.remove(); markers.delete(p.username); } return; }
    const key = p.color + JSON.stringify(p.avatar);
    if (!m) {
      markers.set(p.username, { key, handle: map.addMarker(pos, avatarHtml(p, isMe), isMe ? 1000 : 0) });
    } else {
      m.handle.setPos(pos);
      if (m.key !== key) { m.handle.setHtml(avatarHtml(p, isMe)); m.key = key; }
    }
  }

  // ------------------------------------------------------------ host area drawing
  function drawDraft() {
    if (!map) return;
    map.setDraft(draftPts, (pts) => { draftPts = pts; updateDraftInfo(); });
    updateDraftInfo();
  }

  function updateDraftInfo() {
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

  async function onMapClick(lat, lng) {
    if (!room) return;
    const isHost = room.host === me.username;
    if (room.phase === 'lobby' && isHost) {
      draftPts.push([lat, lng]);
      drawDraft();
    } else if (room.phase === 'claiming') {
      const r = await act('pickStart', { lat, lng });
      if (r.error) toast(r.error);
    }
  }

  // ------------------------------------------------------------ GPS + test mode
  let gpsWatch = null, gpsPos = null, gpsAcc = null, gpsError = null;
  let mode = 'gps';                 // 'gps' | 'sim'
  let simPos = null;
  let lastSent = { t: 0, pos: null };

  const myPos = () => (mode === 'sim' ? simPos : gpsPos);

  let geoAllowed = false;
  try {
    navigator.permissions.query({ name: 'geolocation' }).then((st) => {
      geoAllowed = st.state === 'granted';
      st.onchange = () => { geoAllowed = st.state === 'granted'; };
    }).catch(() => {});
  } catch { /* older browsers */ }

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
    if (!pos || !room) return;
    // In GPS mode, skip readings that are too inaccurate to trust.
    if (mode === 'gps' && gpsAcc > Math.max(40, area ? area.cellSize * 2 : 40)) return;
    const now = Date.now();
    const moved = !lastSent.pos || Maps.distance(pos, lastSent.pos) > 1.5;
    if (moved || now - lastSent.t >= 5000) {
      lastSent = { t: now, pos };
      Realtime.send('pos', { username: me.username, pos }); // straight to the other players
    }
    // The server only needs to hear about it when you step into a new land square.
    if (room.phase === 'playing' && area) {
      const cell = cellAt(pos[0], pos[1]);
      if (cell !== lastMove.cell || now - lastMove.t > 15000) {
        lastMove = { cell, t: now };
        sendMove(pos);
      }
    }
  }

  // Moves are sent one at a time; if several pile up, only the newest is sent
  // (the server fills in the squares in between).
  let lastMove = { cell: -2, t: 0 }, pendingMove = null, moving = false;
  async function sendMove(pos) {
    pendingMove = pos;
    if (moving) return;
    moving = true;
    while (pendingMove) {
      const p = pendingMove;
      pendingMove = null;
      const r = await act('move', { lat: p[0], lng: p[1] });
      if (r.error && /not in this room|No room/.test(r.error)) { refresh(); break; }
    }
    moving = false;
  }

  function setMode(m) {
    mode = m;
    if (mode === 'sim' && !simPos) simPos = defaultSimPos();
    $('#dpad').classList.toggle('hidden', mode !== 'sim');
    lastSent = { t: 0, pos: null };
    onMyMove();
    const p = myPos();
    if (p && map) map.panTo(p);
    renderPanel(true);
  }

  function defaultSimPos() {
    if (area) {
      // Start on your own land so you can draw a loop right away.
      const mine = owners.map((o, i) => (o === me.username ? i : -1)).filter((i) => i >= 0);
      if (mine.length) return cellCenter(mine[Math.floor(mine.length / 2)]);
      if (gpsPos && cellAt(...gpsPos) >= 0) return gpsPos;
      return Maps.centerOf(area.polygon);
    }
    return gpsPos || map.getCenter();
  }

  function simMove(dir) {
    if (mode !== 'sim' || !simPos) return;
    const step = (area ? area.cellSize : 20) * 0.7;
    const dLat = step / 111320, dLng = step / (111320 * Math.cos((simPos[0] * Math.PI) / 180));
    const [la, ln] = simPos;
    simPos = dir === 'n' ? [la + dLat, ln] : dir === 's' ? [la - dLat, ln] : dir === 'e' ? [la, ln + dLng] : [la, ln - dLng];
    onMyMove();
    if (!map.contains(simPos, 0.2)) map.panTo(simPos);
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
  let timerInt = null, endsAt = 0, panelKey = '', tickSent = false;

  function enterGame(code) {
    store.set('lg_room', code);
    show('screen-game');
    initMap();
    setTimeout(() => { map.resize(); if (area) map.fitPoints(area.polygon); }, 50);
    clearInterval(timerInt);
    timerInt = setInterval(tickTimer, 500);
    clearInterval(heartbeatInt);
    heartbeatInt = setInterval(heartbeat, 20000);
  }

  // Tell the others we're still here, and keep the server's clock moving.
  let heartbeatInt = null, beats = 0;
  function heartbeat() {
    if (!room) return;
    Realtime.send('hello', { username: me.username });
    if (++beats % 3 === 0) act('ping');
    if (room.phase === 'playing' && beats % 6 === 0) refresh(); // catch anything missed
    renderPlayers();
  }

  function exitGame() {
    store.del('lg_room');
    if (rec) stopRecording(false);
    recordedVideo = null;
    keepAwake(false);
    room = null; area = null; areaKey = null; panelKey = '';
    draftPts = [];
    playerMap.clear();
    if (map) {
      rebuildArea();
      for (const m of markers.values()) m.handle.remove();
      markers.clear();
      map.setDraft([], () => {});
    }
    stopGps();
    mode = 'gps'; simPos = null;
    $('#dpad').classList.add('hidden');
    $('#results').classList.add('hidden');
    document.body.classList.remove('qr-mode');
    Scanner.close();
    clearInterval(timerInt);
    clearInterval(heartbeatInt);
    Realtime.unsubscribe();
    lastHeard.clear();
    lastMove = { cell: -2, t: 0 };
    boardVersion = null;
    enterHome(me);
  }

  $('#leave-btn').onclick = async () => {
    if (room && room.phase === 'playing' && !confirm('Leave the game? Your land stays on the map.')) return;
    await act('leave');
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

  let boardVersion = null, clockOffset = 0;

  // data is either the full room (data.full: land + grid) or a light update (players, phase…).
  function onRoom(data) {
    initMap();
    const prevPhase = room && room.phase;
    const light = data.full === false;
    if (data.now) clockOffset = data.now - Date.now();
    room = data;
    $('#room-code').textContent = data.code;

    const prevPlayers = new Map(playerMap);
    playerMap.clear();
    for (const p of data.players) {
      const old = prevPlayers.get(p.username);
      if (old && old.pos && !p.pos) p.pos = old.pos;
      playerMap.set(p.username, p);
    }

    // Area changed? Rebuild everything (a light update doesn't carry the grid, so fetch it).
    const key = data.area ? data.area.cellSize + ':' + JSON.stringify(data.area.polygon) : null;
    if (key !== areaKey) {
      if (light && data.area) { refresh(); }
      else {
        areaKey = key;
        area = data.area ? { ...data.area } : null;
        rebuildArea();
        if (area) { draftPts = []; map.setDraft([], () => {}); map.fitPoints(area.polygon); }
      }
    }
    if (light && boardVersion !== null && data.boardVersion !== boardVersion) refresh();

    // Sync owned cells.
    if (!light) boardVersion = data.boardVersion;
    if (area && !light) {
      const next = new Array(owners.length).fill(null);
      for (const [i, o] of Object.entries(data.owners)) next[i] = o;
      for (let i = 0; i < next.length; i++) {
        if (next[i] !== owners[i] || (next[i] && cellRects.get(i) && cellRects.get(i).color !== colorOf(next[i]))) { owners[i] = next[i]; paintCell(i); }
      }
    }

    // Trails + markers.
    for (const [u, hs] of trailGroups) if (!playerMap.has(u)) { hs.forEach((h) => h.remove()); trailGroups.delete(u); }
    for (const p of data.players) drawTrail(p.username, p.trail);
    for (const [u, m] of markers) if (!playerMap.has(u)) { m.handle.remove(); markers.delete(u); }
    for (const p of data.players) updateMarker(p);

    if (data.remaining != null) endsAt = Date.now() + data.remaining; else endsAt = 0;
    tickTimer();

    // QR flag games don't use location or the map at all.
    const qr = data.mode === 'qr';
    document.body.classList.toggle('qr-mode', qr);
    // Ask for location only once a GPS game needs it (or if it was already allowed).
    if (!qr && (data.phase !== 'lobby' || geoAllowed)) startGps();
    flagsAt = Date.now();
    keepAwake(data.phase === 'playing' || !!rec);
    if (prevPhase !== data.phase) {
      if (data.phase === 'playing') toast(qr ? '🏁 Go! Find the flags and scan them!' : '🏁 The game has started — go grab land!');
      if (data.phase === 'claiming' && prevPhase && !qr) toast('📍 Tap the map to pick your starting land');
      if (data.phase !== 'playing' && mode === 'sim' && !data.settings.allowSim) setMode('gps');
    }
    if (mode === 'sim' && !data.settings.allowSim) setMode('gps');

    renderPanel();
    renderFlagsBoard();
    renderPlayers();
    renderResults(prevPhase !== data.phase);
  }

  function onCells({ changes, scores, boardVersion: bv }) {
    if (!area) return;
    if (bv !== undefined && bv !== boardVersion) { refresh(); return; }
    for (const [idx, o] of changes) { owners[idx] = o; paintCell(idx); }
    for (const [u, s] of Object.entries(scores)) { const p = playerMap.get(u); if (p) p.score = s; }
    renderPlayers();
  }

  function tickTimer() {
    const el = $('#timer');
    if (!room || room.phase !== 'playing' || !endsAt) { el.textContent = ''; return; }
    const s = Math.max(0, Math.round((endsAt - Date.now()) / 1000));
    if (s === 0 && !tickSent) { tickSent = true; act('tick'); setTimeout(() => { tickSent = false; }, 5000); }
    el.textContent = `⏱ ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    el.style.color = s <= 60 ? 'var(--danger)' : '';
    if (room.mode === 'qr') renderFlagsBoard(); // keeps the 🔒 countdowns moving
  }

  function renderPlayers() {
    if (!room) return;
    const total = area ? area.count : room.mode === 'qr' ? (room.flags || []).length : 0;
    const list = [...playerMap.values()].sort((a, b) => b.score - a.score);
    const now = Date.now();
    for (const p of list) {
      p.connected = p.username === me.username || now + clockOffset - p.lastSeen < 75000 || now - (lastHeard.get(p.username) || 0) < 60000;
    }
    $('#players').innerHTML = `<div class="players">${list.map((p) => `
      <div class="player ${p.connected ? '' : 'offline'}" style="--c:${p.color}">
        <div class="pav">${Avatar.svg(p.avatar, 34)}</div>
        <div class="pname">${esc(p.username)} ${p.username === room.host ? '👑' : ''} ${p.username === me.username ? '<small>(you)</small>' : ''} ${p.connected ? '' : '<small>offline</small>'}</div>
        ${area || room.mode === 'qr' ? `<div class="pscore">${p.score}<span class="muted" style="font-size:12px"> · ${total ? Math.round((p.score / total) * 100) : 0}%</span></div>` : ''}
      </div>`).join('')}</div>`;
  }

  const opt = (vals, cur, fmt) => vals.map((v) => `<option value="${v}" ${v === cur ? 'selected' : ''}>${fmt(v)}</option>`).join('');

  function renderPanel(force) {
    const isHost = room.host === me.username;
    const key = [room.phase, isHost, room.host, JSON.stringify(room.settings), mode, room.video && room.video.v, !!recordedVideo,
      room.mode, (room.flags || []).map((f) => f.name).join('\u0001')].join('|');
    if (key === panelKey && !force) { updateGpsStatus(); return; }
    panelKey = key;
    const s = room.settings;
    const host = esc(room.host);
    const durationSel = `<label>Game length<select id="duration">${opt([5, 10, 15, 20, 30, 45, 60, 90, 120], s.duration, (v) => v + ' min')}</select></label>`;
    let html = '';

    const modeSwitch = isHost && room.phase === 'lobby' ? `
      <p class="muted small-note" style="margin:0 0 6px">How do you want to play?</p>
      <div class="mode-switch">
        <button class="btn ${room.mode !== 'qr' ? 'primary' : ''}" id="pick-gps">🏃 Run with GPS</button>
        <button class="btn ${room.mode === 'qr' ? 'primary' : ''}" id="pick-qr">📷 QR-code flags</button>
      </div>` : '';
    if (room.mode === 'qr') {
      html = modeSwitch + qrPanel(isHost, host, durationSel);
    } else if (room.phase === 'lobby') {
      if (isHost) {
        html = modeSwitch + `
          <p class="phase-title">👑 Make the play area</p>
          <p class="phase-sub">Go to the place you want to play, press <b>Walk to draw</b> and walk or run around its edge — your path draws the map. Or tap corners on the map.</p>
          <button class="btn primary big" id="rec-start" style="margin-bottom:8px">🚶 Walk to draw the map</button>
          <label class="toggle"><input type="checkbox" id="rec-film"> 📹 Also film a video while walking</label>
          <form id="search-form" class="join-row" style="margin-bottom:10px"><input id="search-q" placeholder="Search a place…" style="letter-spacing:0;text-align:left;font-weight:500;text-transform:none"><button class="btn" type="submit">🔍</button></form>
          <div class="setting">
            <label>Land size<select id="cell-size">${opt([10, 15, 20, 30, 50, 100], 20, (v) => v + ' m squares')}</select></label>
            ${durationSel}
          </div>
          <label class="toggle"><input type="checkbox" id="allow-sim" ${s.allowSim ? 'checked' : ''}> Allow test mode (move with arrows instead of running — for trying it at home)</label>
          <p class="muted" id="draft-info" style="font-size:13px;margin:0 0 8px">Tap the map to add corners</p>
          <div class="row">
            <button class="btn" id="draft-undo">↶ Undo</button>
            <button class="btn" id="draft-clear">Clear</button>
          </div>
          <button class="btn primary big" id="draft-done" style="margin-top:10px">🧊 Preview in 3D &amp; confirm</button>
          ${recordedVideo ? '<p class="muted" style="font-size:13px;margin:6px 0 0">📹 Your recording will be shared with the room.</p>' : ''}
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
        <p class="phase-sub">Run out of your land to draw a trail, then run back in to capture everything inside the loop.</p>
        ${s.allowSim ? `<div class="row" style="margin-bottom:6px">
            <button class="btn ${mode === 'gps' ? 'primary' : ''}" id="mode-gps">🏃 Run (GPS)</button>
            <button class="btn ${mode === 'sim' ? 'primary' : ''}" id="mode-sim">🎮 Test mode</button></div>` : ''}
        <div class="gps-status" id="gps-status"></div>
        ${isHost ? '<button class="btn danger small" id="end-game">End game now</button>' : ''}`;
    } else if (room.phase === 'ended') {
      html = `<p class="phase-title">🏁 Game over</p>
        <button class="btn" id="show-results" style="width:100%;margin-bottom:8px">Show results</button>
        ${isHost ? `<div class="row"><button class="btn primary" id="again">Play again</button><button class="btn" id="new-area">New area</button></div>`
                 : `<p class="muted">Waiting for ${host} to start another round…</p>`}`;
    }
    if (room.phase !== 'lobby' && area) {
      html += `<div class="row" style="margin-top:10px">
        <button class="btn" id="view-3d">🧊 3D view</button>
        ${room.video ? '<button class="btn" id="view-video">📹 Area video</button>' : ''}</div>`;
    }
    $('#phase-panel').innerHTML = html;
    bindPanel();
    renderFlagsBoard();
    updateGpsStatus();
    drawDraft();
  }

  // ------------------------------------------------------------ QR-code flag mode
  function qrPanel(isHost, host, durationSel) {
    const flags = room.flags || [];
    if (room.phase === 'lobby') {
      if (!isHost) return `<p class="phase-title">⏳ Waiting for ${host}</p>
        <p class="phase-sub">${host} is setting up QR-code flags. Share the room code with more friends!</p>`;
      return `<p class="phase-title">📷 QR-code flags</p>
        <p class="phase-sub">Print one QR code per flag and hide them around the yard or park. Players run to them and scan them with the game to capture — and steal — flags. Works on any iPad or phone, no GPS needed.</p>
        <div class="setting">
          <label>How many flags<select id="flag-count">${opt([4, 6, 8, 10, 12, 15, 20, 25, 30], 8, (v) => v + ' flags')}</select></label>
          ${durationSel}
        </div>
        <button class="btn primary big" id="make-flags">🚩 Make the flags</button>
        <p class="error" id="panel-error"></p>`;
    }
    if (room.phase === 'claiming') {
      if (!isHost) return `<p class="phase-title">🙈 Get ready!</p>
        <p class="phase-sub">${host} is hiding ${flags.length} flags. When the game starts, find them and tap <b>📷 Scan a flag</b>. Scan a friend’s flag to steal it!</p>
        <div id="flags-board"></div>`;
      return `<p class="phase-title">🖨️ Print &amp; hide the flags</p>
        <p class="phase-sub">Print the QR codes, cut them out and hide them around your play area. Give each flag a fun name if you like (like “Big tree”).</p>
        <button class="btn primary big" id="print-flags">🖨️ Print the QR codes</button>
        <div class="flag-names">${flags.map((f) => `<label class="flag-rename"><span>#${f.id}</span><input data-flag="${f.id}" value="${esc(f.name)}" maxlength="24"></label>`).join('')}</div>
        <div class="setting">${durationSel}</div>
        <div class="row"><button class="btn" id="back-lobby">◀ Change setup</button><button class="btn primary" id="start-game">Start game ▶</button></div>`;
    }
    if (room.phase === 'playing') {
      return `<p class="phase-title">🚩 Find &amp; scan the flags!</p>
        <button class="btn primary big scan-btn" id="scan-open">📷 Scan a flag</button>
        <form id="type-code" class="join-row" style="margin-top:8px">
          <input id="type-code-input" placeholder="or type a code" maxlength="6" autocomplete="off" autocapitalize="characters">
          <button class="btn" type="submit">OK</button>
        </form>
        <div id="flags-board"></div>
        ${isHost ? '<button class="btn danger small" id="end-game" style="margin-top:12px">End game now</button>' : ''}`;
    }
    return `<p class="phase-title">🏁 Game over</p>
      <button class="btn" id="show-results" style="width:100%;margin-bottom:8px">Show results</button>
      ${isHost ? `<div class="row"><button class="btn primary" id="again">Play again</button><button class="btn" id="new-area">New setup</button></div>`
               : `<p class="muted">Waiting for ${host} to start another round…</p>`}
      <div id="flags-board"></div>`;
  }

  let flagsAt = 0; // when we last got the flags (for 🔒 countdowns)
  function renderFlagsBoard() {
    const el = $('#flags-board');
    if (!el || !room || room.mode !== 'qr') return;
    const now = Date.now();
    el.innerHTML = `<div class="flags">${(room.flags || []).map((f) => {
      const p = f.owner && playerMap.get(f.owner);
      const left = f.owner ? Math.ceil((flagsAt + f.lockedFor - now) / 1000) : 0;
      return `<div class="flag ${f.owner ? 'owned' : ''}" style="--c:${p ? p.color : '#3a4a6b'}">
        <div class="flag-top"><span>#${f.id}</span>${left > 0 ? `<span>🔒 ${left}s</span>` : ''}</div>
        <div class="flag-title">${esc(f.name)}</div>
        <div class="flag-owner">${f.owner ? `${p ? `<span class="mini-av">${Avatar.svg(p.avatar, 22)}</span>` : ''}${esc(f.owner)}` : '🏳️ Free'}</div>
      </div>`;
    }).join('')}</div>`;
  }

  // Accepts the QR text (a link with ?flag=ROOM-SECRET) or a typed 6-letter code.
  function flagTokenFrom(text) {
    const t = String(text || '').trim();
    try { const f = new URL(t).searchParams.get('flag'); if (f) return f; } catch { /* not a link */ }
    return t;
  }

  async function scanCode(text) {
    const r = await act('scan', { token: flagTokenFrom(text) });
    if (r.error) return { ok: false, title: '❌ ' + r.error };
    const sc = r.scan || {};
    switch (sc.status) {
      case 'captured': return { ok: true, title: `🚩 You captured ${sc.name}!` };
      case 'stolen': return { ok: true, title: `⚔️ You stole ${sc.name}!`, detail: `from ${sc.from}` };
      case 'mine': return { ok: false, title: `✅ ${sc.name} is already yours`, detail: 'Go find another flag!' };
      case 'locked': return { ok: false, title: `🔒 ${sc.name} is protected`, detail: `${sc.owner} just took it — try again in ${sc.seconds}s` };
      default: return { ok: false, title: 'Hmm, try again' };
    }
  }

  // A flag scanned with the iPad's own Camera app opens the site with ?flag=…
  function takePendingFlag() {
    let f = null;
    try { f = sessionStorage.getItem('lg_flag'); sessionStorage.removeItem('lg_flag'); } catch { /* ignore */ }
    return f;
  }
  (function rememberFlagFromUrl() {
    const f = new URLSearchParams(location.search).get('flag');
    if (!f) return;
    try { sessionStorage.setItem('lg_flag', f); } catch { /* ignore */ }
    history.replaceState(null, '', location.pathname);
  })();

  function bindPanel() {
    const on = (id, fn) => { const el = document.getElementById(id); if (el) el.onclick = fn; };
    const phase = async (p) => { const r = await act('phase', { phase: p }); if (r.error) toast(r.error); };
    const settings = () => act('settings', {
      duration: Number(($('#duration') || {}).value || room.settings.duration),
      allowSim: !!($('#allow-sim') || {}).checked,
    });
    const dur = $('#duration'); if (dur) dur.onchange = settings;
    const sim = $('#allow-sim'); if (sim) sim.onchange = settings;

    on('draft-undo', () => { draftPts.pop(); drawDraft(); });
    on('draft-clear', () => { draftPts = []; drawDraft(); });
    on('draft-done', () => {
      if (draftPts.length < 3) { $('#panel-error').textContent = 'Record the area or tap at least 3 corners first'; return; }
      previewAndConfirm();
    });
    on('rec-start', () => startRecording({ camera: !!($('#rec-film') || {}).checked }));
    on('view-3d', open3dView);
    on('view-video', openVideo);
    const sf = $('#search-form');
    if (sf) sf.onsubmit = async (e) => {
      e.preventDefault();
      const q = $('#search-q').value.trim();
      if (!q) return;
      if (!(await map.search(q))) toast('Place not found');
    };
    on('back-lobby', () => phase('lobby'));
    on('start-game', () => phase('playing'));
    on('end-game', () => { if (confirm('End the game for everyone?')) phase('ended'); });
    on('again', () => phase('claiming'));
    on('new-area', () => phase('lobby'));
    on('mode-gps', () => setMode('gps'));
    on('mode-sim', () => setMode('sim'));
    on('show-results', () => renderResults(true));

    // QR flag mode
    const pickMode = async (m) => { const r = await act('mode', { mode: m }); if (r.error) toast(r.error); };
    on('pick-gps', () => pickMode('gps'));
    on('pick-qr', () => pickMode('qr'));
    on('make-flags', async () => {
      const r = await act('flags', { count: Number($('#flag-count').value) });
      if (r.error) $('#panel-error').textContent = r.error;
    });
    on('print-flags', () => window.open('/print.html?room=' + encodeURIComponent(room.code), '_blank'));
    document.querySelectorAll('[data-flag]').forEach((inp) => {
      inp.onchange = async () => { const r = await act('renameFlag', { id: Number(inp.dataset.flag), name: inp.value }); if (r.error) toast(r.error); };
    });
    on('scan-open', () => Scanner.open(scanCode));
    const tc = $('#type-code');
    if (tc) tc.onsubmit = async (e) => {
      e.preventDefault();
      const v = $('#type-code-input').value.trim();
      if (!v) return;
      const res = await scanCode(v);
      toast(res.title + (res.detail ? ' — ' + res.detail : ''), 4000);
      if (res.ok) $('#type-code-input').value = '';
    };
  }

  function renderResults(open) {
    const el = $('#results');
    if (room.phase !== 'ended' || !room.results) { el.classList.add('hidden'); return; }
    if (googleMode && GoogleAuth.user()) {
      const ranking = room.results.ranking, mine = ranking.find((r) => r.username === me.username);
      if (mine) {
        const won = ranking[0].username === me.username && mine.score > 0;
        GoogleAuth.recordResult(`${room.code}-${room.boardVersion}`, won)
          .then((next) => { if (next) { me.wins = next.wins; me.games = next.games; } })
          .catch((e) => console.warn('Could not save result', e));
      }
    }
    if (!open) return;
    const { ranking, total } = room.results;
    const w = ranking[0];
    const medal = ['🥇', '🥈', '🥉'];
    el.innerHTML = `<div class="card results-card">
      <div class="crown">👑</div>
      ${w ? `<div class="winner-av" style="--c:${w.color}">${Avatar.svg(w.avatar, 104)}</div>
      <h2>${esc(w.username)} wins!</h2>
      <p class="muted">${room.mode === 'qr' ? `${w.score} of ${total} flags` : `${w.score} cells · ${total ? Math.round((w.score / total) * 100) : 0}% of the map`}</p>` : ''}
      <ol>${ranking.map((r, i) => `<li style="--c:${r.color}"><span>${medal[i] || i + 1 + '.'}</span><span>${esc(r.username)}</span><span>${r.score}</span></li>`).join('')}</ol>
      <button class="btn primary big" id="close-results">See the map</button>
    </div>`;
    el.classList.remove('hidden');
    $('#close-results').onclick = () => el.classList.add('hidden');
  }

  // ------------------------------------------------------------ host recording (camera + GPS)
  let rec = null;              // active recording
  let recordedVideo = null;    // Blob from the last recording, uploaded on confirm
  let wakeLock = null;

  async function keepAwake(on) {
    try {
      if (on && !wakeLock && navigator.wakeLock) {
        wakeLock = await navigator.wakeLock.request('screen');
        wakeLock.addEventListener('release', () => { wakeLock = null; });
      } else if (!on && wakeLock) {
        await wakeLock.release();
        wakeLock = null;
      }
    } catch { /* not supported */ }
  }

  const REC_MAX_ACC = 50; // metres; rougher readings are skipped

  async function startRecording({ camera = false } = {}) {
    if (rec) return;
    if (!navigator.geolocation) return toast('This device can’t share its location');
    rec = { pts: [], chunks: [], startedAt: Date.now(), dist: 0, acc: null, shape: null, bestAcc: Infinity, readings: 0 };
    $('#rec').classList.remove('hidden');
    $('#sheet').classList.add('hidden');
    $('#rec-label').textContent = camera ? 'REC' : 'DRAWING';
    $('#rec-stop').textContent = '⏹ Finish map';
    const vid = $('#rec-video');
    vid.classList.toggle('hidden', !camera);
    if (camera) try {
      rec.stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false,
      });
      vid.srcObject = rec.stream;
      const type = ['video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']
        .find((t) => window.MediaRecorder && MediaRecorder.isTypeSupported(t));
      rec.recorder = new MediaRecorder(rec.stream, { ...(type ? { mimeType: type } : {}), videoBitsPerSecond: ((config && config.video && config.video.maxMB) || 50) <= 50 ? 800000 : 1500000 });
      const chunks = rec.chunks; // keep a reference: the last piece arrives after Stop
      rec.recorder.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
      rec.recorder.start(1000);
    } catch (err) {
      console.warn('camera', err);
      vid.classList.add('hidden');
      toast('Camera not available — recording your GPS path only');
    }
    rec.watch = navigator.geolocation.watchPosition(
      (p) => addRecPoint([p.coords.latitude, p.coords.longitude], p.coords.accuracy),
      (err) => {
        // Timeouts are normal while GPS warms up; only complain once if it's actually blocked.
        if (err.code === 1 && rec && !rec.warned) { rec.warned = true; toast('Location is blocked — allow location access to record the area', 6000); }
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 },
    );
    if (gpsPos && gpsAcc != null) addRecPoint(gpsPos, gpsAcc);
    rec.timer = setInterval(updateRecUi, 500);
    keepAwake(true);
    updateRecUi();
  }

  function addRecPoint(pt, acc) {
    if (!rec) return;
    rec.acc = acc;
    rec.readings++;
    rec.bestAcc = Math.min(rec.bestAcc, acc);
    if (acc > REC_MAX_ACC) { rec.rough = (rec.rough || 0) + 1; updateRecUi(); return; } // too fuzzy to trust
    const last = rec.pts[rec.pts.length - 1];
    if (last) {
      const d = Maps.distance(last, pt);
      if (d < 3) return;
      rec.dist += d;
    }
    rec.pts.push(pt);
    if (rec.shape) rec.shape.remove();
    rec.shape = rec.pts.length >= 2 ? map.addPolygon([rec.pts], { color: '#ffcc33', weight: 5, fillColor: '#ffcc33', fillOpacity: 0.15 }) : null;
    if (!map.contains(pt, 0.15)) map.setView(pt, Math.max(map.getZoom(), 17));
    updateRecUi();
  }

  function updateRecUi() {
    if (!rec) return;
    const s = Math.floor((Date.now() - rec.startedAt) / 1000);
    $('#rec-time').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    $('#rec-dist').textContent = rec.dist > 1000 ? (rec.dist / 1000).toFixed(2) + ' km' : Math.round(rec.dist) + ' m';
    $('#rec-gps').textContent = rec.acc == null ? 'finding location…' : `GPS ±${Math.round(rec.acc)} m`;
    let tip = 'Walk around the edge of your play area — your path draws the map.';
    const waited = Date.now() - rec.startedAt;
    if (rec.pts.length > 2 && rec.dist > 60) {
      const back = Maps.distance(rec.pts[rec.pts.length - 1], rec.pts[0]);
      tip = back < 20 ? '✅ You’re back at the start — tap Finish map!' : `Keep going… ${Math.round(back)} m back to where you started.`;
    } else if (rec.acc == null && waited > 15000) {
      tip = '⚠️ No location yet. Check that location is allowed for this browser.';
    } else if (rec.acc != null && rec.acc > REC_MAX_ACC) {
      tip = waited > 20000 && (rec.rough || 0) > rec.readings / 2
        ? `⚠️ This device’s location is too rough (±${Math.round(rec.acc)} m). iPads without a SIM and laptops have no GPS — use a phone.`
        : 'Waiting for a stronger GPS signal — step into the open.';
    } else if (rec.pts.length) {
      tip = `Drawing… ${rec.pts.length} points so far. Keep walking along the edge.`;
    }
    $('#rec-tip').textContent = tip;
  }

  async function stopRecording(keep) {
    if (!rec) return;
    const r = rec;
    rec = null;
    clearInterval(r.timer);
    navigator.geolocation.clearWatch(r.watch);
    if (r.shape) r.shape.remove();
    let blob = null;
    if (r.recorder && r.recorder.state !== 'inactive') {
      await new Promise((resolve) => { r.recorder.onstop = resolve; r.recorder.stop(); });
      if (r.chunks.length) blob = new Blob(r.chunks, { type: r.recorder.mimeType || 'video/webm' });
    }
    if (r.stream) r.stream.getTracks().forEach((t) => t.stop());
    $('#rec-video').srcObject = null;
    $('#rec').classList.add('hidden');
    $('#sheet').classList.remove('hidden');
    keepAwake(room && room.phase === 'playing');
    if (!keep) return;

    if (r.pts.length < 3 || r.dist < 30) {
      const mostlyRough = (r.rough || 0) > r.readings / 2;
      const why = r.readings && mostlyRough
        ? `Your device’s location was too rough (around ±${Math.round(r.acc)} m), so the map couldn’t be drawn. Try with a phone outdoors, or tap corners on the map instead.`
        : !r.readings ? 'No location came through. Allow location for this browser, then try again outdoors.'
        : `Only ${Math.round(r.dist)} m was drawn — walk all the way around the area (at least 30 m).`;
      toast(why, 8000);
      return;
    }
    const gap = Maps.distance(r.pts[r.pts.length - 1], r.pts[0]);
    draftPts = simplifyPath(r.pts);
    recordedVideo = blob;
    drawDraft();
    renderPanel(true);
    map.fitPoints(draftPts);
    if (gap > 40) toast(`You finished ${Math.round(gap)} m from the start, so the ends were joined with a straight line.`, 5000);
    previewAndConfirm();
  }

  // Douglas–Peucker: keep the shape, drop the GPS wobble.
  function simplifyPath(pts) {
    const lat0 = pts[0][0], mx = 111320 * Math.cos((lat0 * Math.PI) / 180), my = 111320;
    const xy = pts.map(([la, ln]) => [ln * mx, la * my]);
    const segDist = (p, a, b) => {
      const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
      const t = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2)) : 0;
      return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
    };
    const run = (tol) => {
      const keep = new Uint8Array(xy.length);
      keep[0] = keep[xy.length - 1] = 1;
      const stack = [[0, xy.length - 1]];
      while (stack.length) {
        const [i, j] = stack.pop();
        let best = -1, bd = tol;
        for (let k = i + 1; k < j; k++) { const d = segDist(xy[k], xy[i], xy[j]); if (d > bd) { bd = d; best = k; } }
        if (best > 0) { keep[best] = 1; stack.push([i, best], [best, j]); }
      }
      return pts.filter((_, i) => keep[i]);
    };
    let tol = 3, out = run(tol);
    while (out.length > 150) { tol *= 1.5; out = run(tol); }
    if (out.length > 3 && Maps.distance(out[0], out[out.length - 1]) < 5) out.pop();
    return out;
  }

  $('#rec-stop').onclick = () => stopRecording(true);
  $('#rec-cancel').onclick = () => { if (confirm('Throw away this recording?')) stopRecording(false); };

  async function previewAndConfirm() {
    const answer = await Preview3D.open({
      polygon: draftPts, confirm: true, title: 'Is this your play area?',
      subtitle: recordedVideo ? 'Made from your recording. Spin it around to check it.' : 'Spin it around to check it.',
    });
    if (answer !== 'confirm') {
      toast('Fix the corners on the map, or record again.');
      return;
    }
    const cellSize = Number(($('#cell-size') || {}).value || 20);
    const r = await act('area', { polygon: draftPts, cellSize });
    if (r.error) {
      const el = $('#panel-error');
      if (el) el.textContent = r.error;
      toast(r.error);
      return;
    }
    if (recordedVideo) {
      const blob = recordedVideo;
      recordedVideo = null;
      uploadVideo(blob);
    }
  }

  async function uploadVideo(blob) {
    const type = (blob.type || 'video/webm').split(';')[0];
    const maxMB = (config && config.video && config.video.maxMB) || 50;
    if (blob.size > maxMB * 1024 * 1024) {
      toast(`📹 The recording is too long to share (max ${maxMB} MB), but your area is saved.`, 6000);
      return;
    }
    toast(`📹 Uploading your recording (${(blob.size / 1e6).toFixed(1)} MB)…`);
    try {
      if (config && config.video && config.video.mode === 'supabase') {
        const r = await act('videoUpload', { type, size: blob.size });
        if (r.error) throw new Error(r.error);
        const res = await fetch(r.uploadUrl, {
          method: 'PUT', body: blob,
          headers: { 'Content-Type': type, apikey: config.realtime.anonKey, 'x-upsert': 'false' },
        });
        if (!res.ok) throw new Error('Upload failed (' + res.status + ')');
        const done = await act('videoDone', { url: r.publicUrl });
        if (done.error) throw new Error(done.error);
      } else {
        const res = await fetch(`/api/room/${room.code}/video`, {
          method: 'POST', body: blob, headers: { Authorization: 'Bearer ' + token, 'Content-Type': type },
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Upload failed');
      }
      toast('📹 Recording shared with the room');
    } catch (err) {
      toast('Couldn’t upload the video: ' + err.message);
    }
  }

  function open3dView() {
    if (!area) return;
    const cells = [];
    owners.forEach((o, i) => {
      if (!o) return;
      const [[s, w], [n, e]] = cellBounds(i);
      cells.push({ s, w, n, e, color: colorOf(o) });
    });
    Preview3D.open({ polygon: area.polygon, cells, title: '🧊 3D view', subtitle: 'Drag to look around. Land is shown in each player’s color.' });
  }

  function openVideo() {
    if (!room || !room.video) return;
    const el = $('#video-overlay');
    el.innerHTML = `<div class="card video-card">
      <p class="phase-title">📹 The play area</p>
      <p class="phase-sub">Recorded by ${esc(room.host)} while mapping the area.</p>
      <video controls playsinline src="${esc(room.video.url)}?v=${room.video.v}"></video>
      <button class="btn primary big" id="video-close" style="margin-top:12px">Close</button></div>`;
    el.classList.remove('hidden');
    $('#video-close').onclick = () => { el.innerHTML = ''; el.classList.add('hidden'); };
  }

  // ------------------------------------------------------------ install as an app
  const standalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  let installPrompt = null;
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
  }
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installPrompt = e; updateInstallBtn(); });
  window.addEventListener('appinstalled', () => { installPrompt = null; updateInstallBtn(); toast('📲 Land Grab is installed!'); });
  function updateInstallBtn() { $('#install-btn').classList.toggle('hidden', standalone()); }
  updateInstallBtn();

  $('#install-btn').onclick = async () => {
    if (installPrompt) {
      installPrompt.prompt();
      await installPrompt.userChoice.catch(() => null);
      installPrompt = null;
      return;
    }
    const ua = navigator.userAgent;
    const ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const steps = ios
      ? `<ol><li>Tap the <b>Share</b> button <span class="big-icon">⬆️</span> (${/CriOS/.test(ua) ? 'in Chrome it’s at the top right, next to the address bar' : 'at the bottom of Safari, or the top on iPad'}).</li>
           <li>Scroll down and tap <b>Add to Home Screen</b>.</li>
           <li>Tap <b>Add</b>. Land Grab now has its own icon!</li></ol>
         <p class="muted small-note">The first time you open the app, sign in once more — it keeps its own login.</p>`
      : `<ol><li>Open your browser’s menu <span class="big-icon">⋮</span> (top right).</li>
           <li>Tap <b>Install app</b> or <b>Add to Home screen</b>.</li>
           <li>Confirm. Land Grab now has its own icon!</li></ol>`;
    $('#install-steps').innerHTML = steps;
    $('#install-help').classList.remove('hidden');
  };
  $('#install-close').onclick = () => $('#install-help').classList.add('hidden');

  // ------------------------------------------------------------ delete account
  $('#delete-account').onclick = async () => {
    if (!me || !googleMode) return;
    if (!confirm(`Delete your Land Grab account "${me.username}"? Your name, avatar and wins will be erased. This can’t be undone.`)) return;
    try {
      await api('/api/delete-account', {}).catch(() => {});
      await GoogleAuth.deleteAccount(me.username);
      toast('Your account was deleted. 👋', 5000);
    } catch (e) {
      toast('Couldn’t delete the account: ' + (e.message || e.code), 6000);
      return;
    }
    logout();
  };

  // ------------------------------------------------------------ boot
  (async function boot() {
    config = await fetch('/api/config').then((r) => r.json()).catch(() => ({}));
    if (config.firebase) {
      googleMode = true;
      $('#password-box').classList.add('hidden');
      $('#google-loading').classList.remove('hidden');
      try {
        await GoogleAuth.init(config.firebase);
      } catch (e) {
        $('#google-loading').textContent = 'Couldn’t load Google sign-in. Check your connection and reload.';
        return;
      }
      $('#google-loading').classList.add('hidden');
      $('#google-box').classList.remove('hidden');
      let first = true;
      GoogleAuth.onChange(async (u) => {
        if (!u) { if (!first) logout(); else show('screen-auth'); first = false; return; }
        first = false;
        if (me) return; // already in
        await googleSession();
      });
      return;
    }
    if (!token) return show('screen-auth');
    try {
      const { user } = await api('/api/me');
      enterHome(user);
      await rejoinRoom();
    } catch (err) {
      if (err.status === 401) logout(); else show('screen-auth');
    }
  })();
})();
