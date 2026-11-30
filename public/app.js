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
    const flag = takePendingFlag(), join = takePendingJoin();
    const code = flag ? flagTokenFrom(flag).slice(0, 5).toUpperCase() : join || store.get('lg_room');
    if (!code) return;
    try {
      await connect();
      const asWatcher = !flag && !join && store.get('lg_watch') === '1';
      const r = await act(asWatcher ? 'watch' : 'join', { code });
      if (r.error) { store.del('lg_room'); if (flag || join) toast('❌ ' + r.error, 5000); return; }
      startRoom(r.room);
      if (flag) {
        const res = await scanCode(flag);
        toast(t(res.title) + (res.detail ? ' — ' + t(res.detail) : ''), 5000);
      }
    } catch { store.del('lg_room'); }
  }

  // ------------------------------------------------------------ home + avatar
  function enterHome(user) {
    me = user;
    draft = { ...user.avatar };
    $('#hello').innerHTML = `Hi, ${esc(user.username)}! <span class="muted" style="font-size:14px">🏆 ${user.wins} wins · ${user.games} games</span>`
      + (user.totals && user.totals.distance ? ` <span class="muted" style="font-size:14px">🏃 ${fmtDist(user.totals.distance)}</span>` : '');
    renderProfile();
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
      g.innerHTML = `<div class="opt-label">${Avatar.LABELS[key]}</div><div class="opt-list">${values.map((v) => {
        const need = Progress.unlockLevel(key, v), locked = need && !Progress.isUnlocked(key, v, me.xp);
        return `<button class="opt ${isColor ? 'swatch' : ''} ${draft[key] === v ? 'selected' : ''} ${locked ? 'locked' : ''}" data-k="${key}" data-v="${v}"
          ${locked ? `data-need="${need}"` : ''} ${isColor ? `style="background:${v}" aria-label="${v}"` : ''}>${isColor ? '' : esc(v)}${locked ? ` 🔒${need}` : ''}</button>`;
      }).join('')}</div>`;
      wrap.appendChild(g);
    }
    wrap.querySelectorAll('.opt').forEach((b) => {
      b.onclick = () => {
        if (b.dataset.need) { toast(`🔒 Reach level ${b.dataset.need} to unlock the ${b.dataset.v}! Play games to earn XP.`, 3500); return; }
        draft[b.dataset.k] = b.dataset.v; $('#avatar-msg').textContent = ''; renderAvatarEditor();
      };
    });
  }

  $('#avatar-random').onclick = () => { draft = Avatar.random((k, v) => Progress.isUnlocked(k, v, me.xp)); renderAvatarEditor(); };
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

  $('#watch-btn').onclick = async () => {
    $('#join-error').textContent = '';
    const code = $('#join-code').value.trim().toUpperCase();
    if (code.length !== 5) { $('#join-error').textContent = 'Type the room code first, then tap Watch'; return; }
    try { await connect(); } catch (err) { $('#join-error').textContent = err.message; return; }
    const r = await act('watch', { code });
    if (r.error) { $('#join-error').textContent = r.error; return; }
    store.set('lg_watch', '1');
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
    } else if (event === 'event') handleGameEvent(payload);
    else if (event === 'chat') onChat(payload);
    else if (event === 'react') onReact(payload);
  }

  function handleGameEvent(e) {
    if (e.type === 'combo') comboBanner(e.n, e.who);
    else toast(e.text);
    if (e.cells && e.who) scorePop(e.who, `+${e.cells}`);
    if (me && (e.victim === me.username || (e.victims || []).includes(me.username))) shake();
    const mine = me && e.who === me.username;
    const hitMe = me && (e.victim === me.username || (e.victims || []).includes(me.username));
    try { // 📳 buzz on phones that support it
      if (hitMe) navigator.vibrate && navigator.vibrate([250, 80, 250]);
      else if (mine && e.type !== 'powerup-spawn') navigator.vibrate && navigator.vibrate([40, 50, 40]);
    } catch { /* ignore */ }
    if (e.type === 'capture') Sounds.play(mine ? (e.cells >= 30 ? 'bigCapture' : 'capture') : hitMe ? 'lost' : 'pop');
    else if (e.type === 'steal') Sounds.play(mine ? 'steal' : hitMe ? 'lost' : 'pop');
    else if (e.type === 'cut') Sounds.play(mine ? 'cut' : hitMe ? 'lost' : 'pop');
    else if (e.type === 'powerup') Sounds.play(mine ? 'powerup' : 'pop');
    else if (e.type === 'powerup-spawn') Sounds.play('pop');
    else if (e.type === 'shielded') Sounds.play('error');
    else if (e.type === 'combo') Sounds.play('bigCapture');
    else if (e.type === 'zone' || e.type === 'zone-won') Sounds.play(mine ? 'win' : 'powerup');
  }

  // "+36" floating up from a player's avatar.
  function scorePop(username, text) {
    const p = playerMap.get(username);
    const pos = p && (me && username === me.username ? myPos() : p.pos);
    if (!map || !pos || room.mode === 'qr') return;
    const h = map.addMarker(pos, `<div class="score-pop" style="--c:${p.color}">${esc(text)}</div>`, 3000);
    setTimeout(() => h.remove(), 1800);
  }
  function comboBanner(n, who) {
    const el = document.createElement('div');
    el.className = 'combo-banner';
    el.textContent = `🔥 COMBO x${n}!`;
    const sub = document.createElement('small');
    sub.textContent = who;
    sub.className = 'notranslate';
    el.appendChild(sub);
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 1700);
  }
  function shake() {
    const el = $('#screen-game');
    el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake');
    setTimeout(() => el.classList.remove('shake'), 500);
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
    const name = map.layerName ? map.layerName() : (sat ? 'satellite' : 'street');
    $('#layer-btn').textContent = { game: '🗺️', street: '🛰️', satellite: '🎮' }[name] || '🛰️';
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
    const pl = playerMap.get(username);
    if (pl && pl.ghostUntil > Date.now() && !(me && username === me.username)) return; // 👻 invisible trail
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
    const st = `${p.shieldFor > 0 ? 'shielded' : ''} ${p.paintFor > 0 ? 'painting' : ''} ${p.ghostFor > 0 ? 'ghost' : ''}`;
    return `<div class="pmarker ${isMe ? 'me' : ''} ${st}" style="--c:${p.color}">${p.isBot ? '<span class="bot-tag">🤖</span>' : ''}<div class="ring">${Avatar.svg(p.avatar, 40)}</div><div class="tag">${esc(p.username)}</div></div>`;
  }

  function updateMarker(p) {
    const isMe = me && p.username === me.username;
    const pos = isMe ? myPos() : p.pos;
    if (!map) return;
    const m = markers.get(p.username);
    if (!pos) { if (m) { m.handle.remove(); markers.delete(p.username); } return; }
    const key = p.color + JSON.stringify(p.avatar) + (p.shieldFor > 0) + (p.paintFor > 0) + (p.ghostFor > 0);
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
      // Zoomed out too far to see streets? The first tap zooms in there instead of adding a corner.
      if (!draftPts.length && (map.getZoom() || 0) < 14) {
        map.setView([lat, lng], Math.min(17, Math.max(14, (map.getZoom() || 3) + 5)));
        toast('Zoomed in — keep tapping to zoom closer, or search your place. Then tap each corner.', 5000);
        return;
      }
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
    el.onclick = null;
    if (gpsError) {
      el.className = 'gps-status bad';
      el.innerHTML = `⚠️ <span>${esc(gpsError)}</span> <button type="button" class="linklike">Fix it</button>`;
      el.querySelector('button').onclick = () => showLocationHelp(gpsError.startsWith('Location blocked') ? 'blocked' : 'none');
      return;
    }
    if (!gpsPos) { el.className = 'gps-status'; el.textContent = '📡 Finding your location…'; return; }
    const good = gpsAcc <= Math.max(25, area ? area.cellSize : 25);
    el.className = 'gps-status ' + (good ? 'good' : 'bad');
    el.textContent = `📡 GPS ${good ? 'locked' : 'weak'} (±${Math.round(gpsAcc)} m)`;
  }

  // Blue circle around me: how far off my location might be.
  let accShape = null, roughWarned = false;
  function drawAccuracy() {
    if (accShape) { accShape.remove(); accShape = null; }
    if (!map || !gpsPos || mode !== 'gps' || watching || !gpsAcc) return;
    const r = Math.min(Math.max(gpsAcc, 3), 2000), pts = [];
    const mLat = 111320, mLng = 111320 * Math.cos((gpsPos[0] * Math.PI) / 180);
    for (let i = 0; i < 40; i++) {
      const t = (i / 40) * Math.PI * 2;
      pts.push([gpsPos[0] + (Math.sin(t) * r) / mLat, gpsPos[1] + (Math.cos(t) * r) / mLng]);
    }
    accShape = map.addPolygon([pts], { color: '#3a86ff', weight: 1.5, opacity: 0.8, fillColor: '#3a86ff', fillOpacity: 0.12 });
    if (gpsAcc > 60 && !roughWarned) {
      roughWarned = true;
      toast(`📡 This device only knows roughly where you are (±${Math.round(gpsAcc)} m) — you’re somewhere inside the blue circle. Phones with GPS are much more exact.`, 8000);
    }
  }

  function onMyMove() {
    const p = me && playerMap.get(me.username);
    if (p) updateMarker(p);
    drawAccuracy();
    const pos = myPos();
    if (!pos || !room || watching) return;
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
  let timerInt = null, endsAt = 0, panelKey = '', tickSent = false, lastBeep = 0, lastBotTick = 0;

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
    // During a game, check in every beat: keeps the clock moving (timer, power-ups) even if nobody moves.
    if (room.phase === 'playing' || ++beats % 3 === 0) act('ping');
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
    if (accShape) { accShape.remove(); accShape = null; }
    mode = 'gps'; simPos = null;
    $('#dpad').classList.add('hidden');
    $('#results').classList.add('hidden');
    document.body.classList.remove('qr-mode', 'watching');
    store.del('lg_watch');
    watching = false;
    Scanner.close();
    for (const h of puMarkers.values()) h.remove();
    puMarkers.clear();
    chatLog.length = 0;
    chatOpen = false;
    $('#chat').classList.add('hidden');
    $('#chat-dot').classList.add('hidden');
    closeModal();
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

  $('#code-chip').onclick = () => { if (room) openInvite(); };

  $('#sheet-handle').onclick = () => $('#sheet').classList.toggle('collapsed');

  let boardVersion = null, clockOffset = 0, watching = false;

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
      const t = Date.now();
      p.ghostUntil = t + (p.ghostFor || 0); p.paintUntil = t + (p.paintFor || 0); p.shieldUntil = t + (p.shieldFor || 0);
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
    const wasWatching = watching;
    watching = !data.players.some((p) => p.username === me.username);
    if (watching !== wasWatching && map) setTimeout(() => { map.resize(); if (area) map.fitPoints(area.polygon); }, 60);
    if (!watching) store.del('lg_watch');
    document.body.classList.toggle('qr-mode', qr);
    document.body.classList.toggle('watching', watching);
    // Ask for location only once a GPS game needs it (or if it was already allowed). Watchers never share it.
    if (!qr && !watching && (data.phase !== 'lobby' || geoAllowed)) startGps();
    flagsAt = Date.now();
    keepAwake(data.phase === 'playing' || !!rec);
    renderPowerups();
    renderZone();
    document.body.classList.toggle('paused', data.phase === 'paused');
    $('#paused-banner').classList.toggle('hidden', data.phase !== 'paused');
    if (prevPhase && prevPhase !== data.phase) {
      if (data.phase === 'playing') countdown(); // also on resume: 3·2·1·GO
      if (data.phase === 'ended' && data.results) {
        const mine = data.results.ranking.find((r) => r.username === me.username);
        Sounds.play(mine && mine.won ? 'win' : 'end');
      }
    }
    if (prevPhase !== data.phase) {
      if (data.phase === 'playing' && prevPhase !== 'paused') toast(qr ? '🏁 Go! Find the flags and scan them!' : '🏁 The game has started — go grab land!');
      if (data.phase === 'claiming' && prevPhase && !qr) toast('📍 Tap the map to pick your starting land');
      if (data.phase !== 'playing' && mode === 'sim' && !data.settings.allowSim) setMode('gps');
    }
    if (mode === 'sim' && !data.settings.allowSim) setMode('gps');

    renderPanel();
    renderFlagsBoard();
    renderPlayers();
    renderResults(prevPhase !== data.phase);
  }

  // 3 · 2 · 1 · GO!
  function countdown() {
    const el = document.createElement('div');
    el.className = 'countdown';
    document.body.appendChild(el);
    const steps = ['3', '2', '1', 'GO!'];
    steps.forEach((txt, i) => setTimeout(() => {
      el.textContent = txt;
      el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
      Sounds.play(i < 3 ? 'tick' : 'start');
      try { navigator.vibrate && navigator.vibrate(i < 3 ? 30 : 120); } catch { /* ignore */ }
    }, i * 800));
    setTimeout(() => el.remove(), steps.length * 800 + 400);
  }

  // 👑 Crown zone: a glowing 3×3 area; stand in it for 10 s to win it.
  let zoneShape = null, zoneMark = null, zoneKey = '', zoneAt = 0;
  function renderZone() {
    if (!map) return;
    const z = room && room.phase === 'playing' && area && room.mode !== 'qr' ? room.zone : null;
    const key = z ? z.center + ':' + z.cells.join(',') : '';
    if (key !== zoneKey) {
      zoneKey = key;
      if (zoneShape) { zoneShape.remove(); zoneShape = null; }
      if (zoneMark) { zoneMark.remove(); zoneMark = null; }
      if (z) {
        zoneAt = Date.now();
        let s = 90, w = 180, n = -90, e = -180;
        for (const i of z.cells) { const [[a1, b1], [a2, b2]] = cellBounds(i); s = Math.min(s, a1); w = Math.min(w, b1); n = Math.max(n, a2); e = Math.max(e, b2); }
        zoneShape = map.addPolygon([[[s, w], [n, w], [n, e], [s, e]]], { color: '#ffd60a', weight: 4, fillColor: '#ffd60a', fillOpacity: 0.28 });
        zoneMark = map.addMarker(cellCenter(z.center), '<div></div>', 800);
      }
    }
    if (!z || !zoneMark) return;
    if (zoneAt && room._zoneLeft !== z.leftMs) { room._zoneLeft = z.leftMs; zoneAt = Date.now(); }
    const left = Math.max(0, Math.ceil((z.leftMs - (Date.now() - zoneAt)) / 1000));
    const mine = Math.min(z.holdMs, (z.progress && z.progress[me.username]) || 0);
    const html = `<div class="zone-mark"><span class="zone-crown">👑</span><span class="zone-time">${left}s</span>${mine ? `<span class="zone-you">You: ${Math.floor(mine / 1000)}/${z.holdMs / 1000} s</span>` : ''}</div>`;
    if (html !== zoneMark.lastHtml) { zoneMark.lastHtml = html; zoneMark.setHtml(html); }
  }

  // Power-up boxes on the map (GPS games).
  const puMarkers = new Map();
  function renderPowerups() {
    if (!map) return;
    const list = room && room.mode !== 'qr' && area && room.phase === 'playing' ? room.powerups || [] : [];
    const ids = new Set(list.map((x) => x.id));
    for (const [id, h] of puMarkers) if (!ids.has(id)) { h.remove(); puMarkers.delete(id); }
    for (const pu of list) {
      const icon = { shield: '🛡️', bomb: '💣', paint: '🖌️', ghost: '👻' }[pu.type] || '🎁';
      if (!puMarkers.has(pu.id)) puMarkers.set(pu.id, map.addMarker(cellCenter(pu.idx), `<div class="pu" title="${pu.type}">${icon}</div>`, 500));
    }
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
    if (room && room.phase === 'paused') {
      const s = Math.round((room.remaining || 0) / 1000);
      el.textContent = `⏸ ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
      el.style.color = '';
      return;
    }
    if (!room || room.phase !== 'playing' || !endsAt) { el.textContent = ''; return; }
    // Standing in the crown zone: keep telling the server, so it can count the seconds.
    const here = myPos();
    if (room.zone && here && !watching && area) {
      const cell = cellAt(here[0], here[1]);
      if (room.zone.cells.includes(cell) && Date.now() - lastMove.t > 2500) { lastMove = { cell, t: Date.now() }; sendMove(here); }
    }
    if (room.zone) renderZone();
    // Bots move when the game is ticked; the host keeps it ticking while bots play.
    if (room.host === me.username && room.players.some((p) => p.isBot) && Date.now() - lastBotTick > 2000) { lastBotTick = Date.now(); act('tick'); }
    const s = Math.max(0, Math.round((endsAt - Date.now()) / 1000));
    if (s === 0 && !tickSent) { tickSent = true; act('tick'); setTimeout(() => { tickSent = false; }, 5000); }
    if (s > 0 && s <= 10 && s !== lastBeep) { lastBeep = s; Sounds.play('tick'); }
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
      p.connected = p.isBot || p.username === me.username || now + clockOffset - p.lastSeen < 75000 || now - (lastHeard.get(p.username) || 0) < 60000;
    }
    const teamTotals = room.settings.teams ? ['red', 'blue'].map((t) => ({ t, n: list.filter((p) => p.team === t).reduce((a, p) => a + (p.score || 0), 0) })) : null;
    $('#players').innerHTML = (teamTotals && (area || room.mode === 'qr') ? `<div class="team-scores small">${teamTotals.map((x) => `<div style="--c:${x.t === 'red' ? '#e63946' : '#3a86ff'}"><b>${x.n}</b><span>${x.t === 'red' ? 'Red' : 'Blue'}</span></div>`).join('')}</div>` : '') + `<div class="players">${list.map((p) => `
      <div class="player ${p.connected ? '' : 'offline'}" style="--c:${p.color}">
        <div class="pav">${Avatar.svg(p.avatar, 34)}</div>
        <div class="pname">${p.isBot ? '🤖 ' : `<span class="rank-ic" title="${Progress.rankFor(p.xp).name}">${Progress.rankFor(p.xp).icon}</span> `}${esc(p.username)} ${p.username === room.host ? '👑' : ''}${p.shieldFor > 0 ? ' 🛡️' : ''}${p.paintFor > 0 ? ' 🖌️' : ''}${p.ghostFor > 0 ? ' 👻' : ''} ${p.username === me.username ? '<small>(you)</small>' : ''} ${p.connected ? '' : '<small>offline</small>'}</div>
        ${area || room.mode === 'qr' ? `<div class="pscore">${p.score}<span class="muted" style="font-size:12px"> · ${total ? Math.round((p.score / total) * 100) : 0}%</span></div>` : ''}
      </div>`).join('')}</div>`;
  }

  const opt = (vals, cur, fmt) => vals.map((v) => `<option value="${v}" ${v === cur ? 'selected' : ''}>${fmt(v)}</option>`).join('');

  const fmtDist = (m) => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m)} m`);

  function pausedPanel(isHost) {
    return `<p class="phase-title">⏸️ Game paused</p>
      <p class="phase-sub">The timer is stopped. Nobody can capture land or flags until the game is back on.</p>
      ${isHost ? `<div class="row"><button class="btn primary big" id="resume-game">▶️ Resume</button></div>
        <button class="btn danger small" id="end-game" style="margin-top:10px">End game now</button>`
               : `<p class="muted">Waiting for the host to resume…</p>`}`;
  }

  function renderPanel(force) {
    const isHost = room.host === me.username;
    const key = [room.phase, isHost, room.host, JSON.stringify(room.settings), mode, room.video && room.video.v, !!recordedVideo,
      room.mode, (room.flags || []).map((f) => f.name).join('\u0001'),
      room.players.map((p) => p.username + ':' + (p.team || '')).join(','), watching, (me.areas || []).length].join('|');
    if (key === panelKey && !force) { updateGpsStatus(); return; }
    panelKey = key;
    const s = room.settings;
    const host = esc(room.host);
    const durationSel = `<label>Game length<select id="duration">${opt([3, 5, 10, 15, 20, 30, 45, 60, 90, 120], s.duration, (v) => v + ' min')}</select></label>`;
    let html = '';

    const modeSwitch = isHost && room.phase === 'lobby' ? `
      <p class="muted small-note" style="margin:0 0 6px">How do you want to play?</p>
      <div class="mode-switch">
        <button class="btn ${room.mode !== 'qr' ? 'primary' : ''}" id="pick-gps">🏃 Run with GPS</button>
        <button class="btn ${room.mode === 'qr' ? 'primary' : ''}" id="pick-qr">📷 QR-code flags</button>
      </div>` : '';
    if (watching) {
      html = tvPanel();
    } else if (room.phase === 'paused') {
      html = pausedPanel(isHost);
    } else if (room.mode === 'qr') {
      html = modeSwitch + qrPanel(isHost, host, durationSel);
    } else if (room.phase === 'lobby') {
      if (isHost) {
        html = modeSwitch + `
          <p class="phase-title">👑 Make the play area</p>
          <p class="phase-sub">Go to the place you want to play, press Walk to draw and walk or run around its edge — your path draws the map. Or tap corners on the map.</p>
          <button class="btn primary big" id="rec-start" style="margin-bottom:8px">🚶 Walk to draw the map</button>
          <label class="toggle"><input type="checkbox" id="rec-film"> 📹 Also film a video while walking</label>
          <p style="margin:2px 0 10px"><button type="button" class="linklike" id="loc-help">📍 Location not working?</button></p>
          ${savedAreasBox()}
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
          <button class="btn small" id="save-area" style="width:100%;margin-top:8px">⭐ Save this area</button>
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
        ${isHost ? '<div class="row"><button class="btn small" id="pause-game">⏸ Pause</button><button class="btn danger small" id="end-game">End game now</button></div>' : ''}`;
    } else if (room.phase === 'ended') {
      html = `<p class="phase-title">🏁 Game over</p>
        <button class="btn" id="show-results" style="width:100%;margin-bottom:8px">Show results</button>
        ${isHost ? `<div class="row"><button class="btn primary" id="again">Play again</button><button class="btn" id="new-area">New area</button></div>`
                 : `<p class="muted">Waiting for ${host} to start another round…</p>`}`;
    }
    if (!watching && (room.phase === 'lobby' || room.phase === 'claiming')) {
      html += (isHost ? hostToggles() : '') + teamBox();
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

  // ------------------------------------------------------------ watch / big-screen mode
  function tvPanel() {
    const phase = { lobby: '⏳ Setting up the game…', claiming: '📍 Players are picking their starting land', playing: '🏁 Game on!', ended: '🏁 Game over' }[room.phase];
    return `<p class="phase-title">📺 Watching ${esc(room.code)}</p>
      <p class="phase-sub">${phase} · ${room.players.length} player${room.players.length === 1 ? '' : 's'}</p>
      ${room.mode === 'qr' && room.phase !== 'lobby' ? '<div id="flags-board"></div>' : ''}
      ${room.phase === 'ended' ? '<button class="btn" id="show-results" style="width:100%;margin:6px 0">Show results</button>' : ''}
      ${room.phase !== 'playing' ? '<button class="btn primary" id="tv-join" style="width:100%;margin-top:6px">🙋 Join the game instead</button>' : ''}`;
  }

  // ------------------------------------------------------------ ⭐ saved play areas
  function savedAreasBox() {
    const list = me.areas || [];
    return `<div class="saved-areas"><p class="muted small-note" style="margin:0 0 6px">⭐ Saved areas</p>
      ${list.length ? `<div class="area-list">${list.map((a, i) => `<span class="area-chip"><button type="button" class="btn small" data-area="${i}">📍 <span class="notranslate">${esc(a.name)}</span></button><button type="button" class="btn small" data-area-del="${i}" aria-label="Delete">✕</button></span>`).join('')}</div>`
                   : '<p class="muted small-note" style="margin:0">Draw an area, then save it to reuse it next time.</p>'}</div>`;
  }

  async function storeAreas(list) {
    const r = await api('/api/areas', { areas: list });
    me.areas = r.areas;
    if (googleMode && GoogleAuth.user()) await GoogleAuth.saveAreas(me.areas).catch((e) => console.warn('areas', e));
  }

  async function saveCurrentArea() {
    if (!area) return;
    const name = (prompt(t('Name this area (like “Our park”):'), '') || '').trim().slice(0, 30);
    if (!name) return;
    const entry = { name, cellSize: area.cellSize, points: area.polygon.flat(), savedAt: Date.now() };
    try {
      await storeAreas([entry, ...(me.areas || []).filter((a) => a.name !== name)].slice(0, 15));
      toast(`⭐ Saved “${name}”!`);
    } catch (e) { toast(e.message); }
  }

  function loadSavedArea(i) {
    const a = (me.areas || [])[i];
    if (!a) return;
    draftPts = [];
    for (let k = 0; k + 1 < a.points.length; k += 2) draftPts.push([a.points[k], a.points[k + 1]]);
    const sel = $('#cell-size');
    if (sel) sel.value = String(a.cellSize);
    drawDraft();
    map.fitPoints(draftPts);
    toast(`Loaded “${a.name}” — tap Preview in 3D & confirm.`, 4000);
  }

  async function deleteSavedArea(i) {
    const a = (me.areas || [])[i];
    if (!a || !confirm(`Delete the saved area “${a.name}”?`)) return;
    try { await storeAreas(me.areas.filter((_, k) => k !== i)); renderPanel(true); } catch (e) { toast(e.message); }
  }

  // ------------------------------------------------------------ teams & options
  function hostToggles() {
    const st = room.settings;
    return `<div class="toggles">
      <p class="muted small-note" style="margin:0 0 4px">Game options</p>
      <label class="toggle"><input type="checkbox" id="opt-quick" ${st.quick ? 'checked' : ''}> ⚡ Quick round (3 minutes, power-ups come faster)</label>
      <label class="toggle"><input type="checkbox" id="opt-teams" ${st.teams ? 'checked' : ''}> 👥 Teams (Red vs Blue)</label>
      ${room.mode !== 'qr' ? `<div class="bots-row"><span>🤖 Bots</span>
        <button type="button" class="btn small" id="bots-minus" aria-label="Fewer bots">−</button>
        <b>${room.players.filter((p) => p.isBot).length}</b>
        <button type="button" class="btn small" id="bots-plus" aria-label="More bots">+</button>
        <small class="muted">Computer players that run, capture and steal.</small></div>` : ''}
      ${room.mode !== 'qr' ? `<label class="toggle"><input type="checkbox" id="opt-powerups" ${st.powerups !== false ? 'checked' : ''}> ⚡ Power-ups &amp; crown zones on the map</label>` : ''}
      <label class="toggle"><input type="checkbox" id="opt-chat" ${st.chat !== false ? 'checked' : ''}> 💬 Room chat (turn off for young kids)</label>
    </div>`;
  }

  function teamBox() {
    if (!room.settings.teams) return '';
    const names = (t) => room.players.filter((p) => p.team === t).map((p) => esc(p.username)).join(', ') || '—';
    const mine = (room.players.find((p) => me && p.username === me.username) || {}).team;
    return `<p class="muted small-note" style="margin:12px 0 6px">Pick your team:</p>
      <div class="teams">${['red', 'blue'].map((t) => `
        <button type="button" class="team-pick team-${t} ${mine === t ? 'on' : ''}" data-team="${t}">
          <b>${t === 'red' ? '🔴 Red team' : '🔵 Blue team'}</b><span>${names(t)}</span>
        </button>`).join('')}</div>`;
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
        <p class="phase-sub">${host} is hiding ${flags.length} flags. When the game starts, find them and tap 📷 Scan a flag. Scan a friend’s flag to steal it!</p>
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
        ${isHost ? '<div class="row" style="margin-top:12px"><button class="btn small" id="pause-game">⏸ Pause</button><button class="btn danger small" id="end-game">End game now</button></div>' : ''}`;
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
      return `<div class="flag ${f.owner ? 'owned' : ''} ${f.value > 1 ? 'golden' : ''}" style="--c:${p ? p.color : '#3a4a6b'}">
        <div class="flag-top"><span>#${f.id}${f.value > 1 ? ` ⭐ ${f.value} pts` : ''}</span>${left > 0 ? `<span>🔒 ${left}s</span>` : ''}</div>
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
    if (r.error) { Sounds.play('error'); return { ok: false, title: '❌ ' + r.error }; }
    const sc = r.scan || {};
    if (sc.status === 'mine' || sc.status === 'locked' || sc.status === 'team') Sounds.play('error');
    switch (sc.status) {
      case 'captured': return { ok: true, title: `🚩 You captured ${sc.name}!`, detail: sc.value > 1 ? `⭐ Golden flag: ${sc.value} points!` : '' };
      case 'stolen': return { ok: true, title: `⚔️ You stole ${sc.name}!`, detail: `from ${sc.from}${sc.value > 1 ? ` · ⭐ ${sc.value} points` : ''}` };
      case 'team': return { ok: false, title: `🤝 Your team already has ${sc.name}`, detail: `${sc.owner} took it. Find another one!` };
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
  (function rememberLinkFromUrl() {
    const q = new URLSearchParams(location.search);
    const f = q.get('flag'), j = q.get('join');
    if (!f && !j) return;
    try {
      if (f) sessionStorage.setItem('lg_flag', f);
      if (j) sessionStorage.setItem('lg_join', j.toUpperCase().slice(0, 5));
    } catch { /* ignore */ }
    history.replaceState(null, '', location.pathname);
  })();
  function takePendingJoin() {
    let j = null;
    try { j = sessionStorage.getItem('lg_join'); sessionStorage.removeItem('lg_join'); } catch { /* ignore */ }
    return j;
  }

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
    on('loc-help', () => showLocationHelp('ask'));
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
    on('pause-game', () => phase('paused'));
    on('resume-game', () => phase('playing'));
    on('save-area', saveCurrentArea);
    document.querySelectorAll('[data-area]').forEach((b) => { b.onclick = () => loadSavedArea(Number(b.dataset.area)); });
    document.querySelectorAll('[data-area-del]').forEach((b) => { b.onclick = () => deleteSavedArea(Number(b.dataset.areaDel)); });
    on('again', () => phase('claiming'));
    on('new-area', () => phase('lobby'));
    on('mode-gps', () => setMode('gps'));
    on('mode-sim', () => setMode('sim'));
    on('show-results', () => renderResults(true));

    on('tv-join', async () => {
      const r = await act('join');
      if (r.error) return toast(r.error);
      store.del('lg_watch');
      onRoom(r.room);
    });

    // Options & teams
    const opt = async (key, val) => { const r = await act('settings', { [key]: val }); if (r.error) toast(r.error); };
    const t1 = $('#opt-teams'); if (t1) t1.onchange = () => opt('teams', t1.checked);
    const t0 = $('#opt-quick');
    if (t0) t0.onchange = async () => { const r = await act('settings', t0.checked ? { quick: true, duration: 3 } : { quick: false, duration: 15 }); if (r.error) toast(r.error); };
    const bots = (delta) => async () => {
      const n = room.players.filter((p) => p.isBot).length + delta;
      const r = await act('bots', { count: n });
      if (r.error) toast(r.error); else Sounds.play('pop');
    };
    on('bots-minus', bots(-1));
    on('bots-plus', bots(1));
    const t2 = $('#opt-powerups'); if (t2) t2.onchange = () => opt('powerups', t2.checked);
    const t3 = $('#opt-chat'); if (t3) t3.onchange = () => opt('chat', t3.checked);
    document.querySelectorAll('[data-team]').forEach((b) => {
      b.onclick = async () => { const r = await act('team', { team: b.dataset.team }); if (r.error) toast(r.error); else Sounds.play('pop'); };
    });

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
      toast(t(res.title) + (res.detail ? ' — ' + t(res.detail) : ''), 4000);
      if (res.ok) $('#type-code-input').value = '';
    };
  }

  const recordedGames = new Set();
  function renderResults(open) {
    const el = $('#results');
    if (room.phase !== 'ended' || !room.results) { el.classList.add('hidden'); return; }
    const R = room.results;
    const idx = R.ranking.findIndex((r) => r.username === me.username);
    if (idx >= 0 && R.gameId && !recordedGames.has(R.gameId)) { recordedGames.add(R.gameId); recordMyResult(R, idx); }
    if (!open) return;
    const { ranking, total, teams } = R;
    const medal = ['🥇', '🥈', '🥉'];
    const unit = room.mode === 'qr' ? 'points' : 'cells';
    let head;
    if (teams) {
      const tie = teams[0].score === teams[1].score;
      head = `<div class="crown">${tie ? '🤝' : '👑'}</div>
        <h2 style="color:${tie ? 'var(--text)' : teams[0].color}">${tie ? 'It’s a tie!' : esc(teams[0].name) + ' wins!'}</h2>
        <div class="team-scores">${teams.map((t) => `<div style="--c:${t.color}"><b>${t.score}</b><span>${esc(t.name)}</span></div>`).join('')}</div>`;
    } else {
      const w = ranking[0];
      head = w ? `<div class="crown">👑</div>
        <div class="winner-av" style="--c:${w.color}">${Avatar.svg(w.avatar, 104)}</div>
        <h2>${esc(w.username)} wins!</h2>
        <p class="muted">${room.mode === 'qr' ? `${w.score} of ${total} points` : `${w.score} cells · ${total ? Math.round((w.score / total) * 100) : 0}% of the map`}</p>` : '';
    }
    el.innerHTML = `<div class="card results-card">
      ${head}
      <ol>${ranking.map((r, i) => `<li style="--c:${r.color}"><span>${medal[i] || i + 1 + '.'}</span><span>${esc(r.username)}${r.won ? ' 🏆' : ''}</span><span>${r.score} ${unit}</span></li>`).join('')}</ol>
      <div class="my-result" id="my-result">${idx >= 0 ? `Saving your progress…` : ''}</div>
      <div class="row">
        <button class="btn" id="share-recap">📸 Share recap</button>
        <button class="btn primary" id="close-results">${room.mode === 'qr' ? 'See the flags' : 'See the map'}</button>
      </div>
    </div>`;
    el.classList.remove('hidden');
    $('#close-results').onclick = () => el.classList.add('hidden');
    $('#share-recap').onclick = shareRecap;
    if (lastProgress && lastProgress.gameId === R.gameId) showMyResult(lastProgress.out);
    const mineR = idx >= 0 && R.ranking[idx];
    if (mineR && mineR.won) confetti();
  }

  // 🎉 A quick confetti burst for winners.
  function confetti() {
    const c = document.createElement('canvas');
    c.className = 'confetti';
    c.width = innerWidth; c.height = innerHeight;
    document.body.appendChild(c);
    const x = c.getContext('2d');
    const colors = ['#ffcc33', '#e63946', '#3a86ff', '#06d6a0', '#c77dff', '#f77f00'];
    const bits = Array.from({ length: 160 }, () => ({
      x: c.width / 2 + (Math.random() - 0.5) * 120, y: c.height * 0.35, vx: (Math.random() - 0.5) * 14, vy: -Math.random() * 14 - 4,
      r: 4 + Math.random() * 5, a: Math.random() * 6, va: (Math.random() - 0.5) * 0.4, col: colors[Math.floor(Math.random() * colors.length)],
    }));
    const t0 = performance.now();
    (function frame(t) {
      x.clearRect(0, 0, c.width, c.height);
      for (const b of bits) {
        b.vy += 0.35; b.x += b.vx; b.y += b.vy; b.a += b.va; b.vx *= 0.99;
        x.save(); x.translate(b.x, b.y); x.rotate(b.a); x.fillStyle = b.col; x.fillRect(-b.r, -b.r / 2, b.r * 2, b.r); x.restore();
      }
      if (t - t0 < 3200) requestAnimationFrame(frame); else c.remove();
    })(t0);
  }

  // Add this game to my profile: XP, badges, history.
  let lastProgress = null;
  async function recordMyResult(R, idx) {
    const mine = R.ranking[idx];
    const result = { ...mine, mode: R.mode, place: idx + 1, players: R.ranking.length, gameId: R.gameId, at: R.endedAt };
    let out = null;
    try {
      if (googleMode && GoogleAuth.user()) out = await GoogleAuth.recordResult(result);
      else out = Progress.applyResult(me, result); // the server saves the same thing for you
    } catch (e) { console.warn('Could not save result', e); }
    if (!out) return;
    Object.assign(me, out.fields);
    lastProgress = { gameId: R.gameId, out, distance: (mine.stats && mine.stats.distance) || 0 };
    showMyResult(out);
  }

  function showMyResult(out) {
    const el = $('#my-result');
    if (!el) return;
    const li = Progress.levelInfo(me.xp || 0);
    const ran = lastProgress && lastProgress.distance;
    el.innerHTML = `<b>+${out.gained} XP</b> · Level ${li.level}${out.levelUp ? ' <span class="levelup">⬆️ Level up!</span>' : ''}
      ${ran >= 10 ? `<div class="new-badge">🏃 You ran ${fmtDist(ran)}!</div>` : ''}
      ${out.newBadges.map((id) => { const b = Progress.badge(id); return `<div class="new-badge">${b.icon} New badge: <b>${esc(b.name)}</b> — ${esc(b.desc)}</div>`; }).join('')}
      ${(out.completed || []).map((c) => `<div class="new-badge">📅 Challenge done: <b>${esc(c.text)}</b> +${c.xp} XP</div>`).join('')}
      ${out.streakBonus ? `<div class="new-badge">🔥 ${out.streakDays}-day streak! +${out.streakBonus} XP</div>` : ''}
      ${out.rankUp ? `<div class="new-badge">${out.rankUp.icon} New rank: <b>${out.rankUp.name}</b>!</div>` : ''}
      ${(out.unlockedNow || []).map((u) => `<div class="new-badge">🎁 Unlocked: <b>${esc(u.value)}</b> ${u.key === 'pet' ? 'pet' : 'hat'}! Try it on your avatar.</div>`).join('')}`;
  }

  // ------------------------------------------------------------ pop-up window
  function openModal(html) {
    $('#modal-card').innerHTML = html + '<button class="btn primary big" id="modal-close" style="margin-top:14px">Close</button>';
    $('#modal').classList.remove('hidden');
    $('#modal-close').onclick = closeModal;
  }
  function closeModal() { $('#modal').classList.add('hidden'); $('#modal-card').innerHTML = ''; }
  $('#modal').addEventListener('click', (e) => { if (e.target.id === 'modal') closeModal(); });

  // ------------------------------------------------------------ profile, history, leaderboard
  function renderProfile() {
    const li = Progress.levelInfo(me.xp || 0);
    const have = new Set(me.badges || []);
    $('#profile-box').innerHTML = `
      <div class="rank-row"><span class="rank-badge">${Progress.rankFor(me.xp).icon} ${Progress.rankFor(me.xp).name}</span>
        ${me.streak && me.streak.days > 1 && [Progress.today(), new Date(Date.now() - 86400000).toISOString().slice(0, 10)].includes(me.streak.last)
          ? `<span class="streak-badge">🔥 ${me.streak.days}-day streak</span>` : ''}</div>
      <div class="level-row"><span class="level">Lv ${li.level}</span>
        <div class="xpbar"><div style="width:${Math.max(3, Math.round(li.progress * 100))}%"></div></div>
        <span class="muted xp">${li.xp} / ${li.to} XP</span></div>
      <div class="badges">${Progress.BADGES.map((b) => `<button type="button" class="badge ${have.has(b.id) ? 'got' : ''}" data-badge="${b.id}" aria-label="${esc(b.name)}">${b.icon}</button>`).join('')}</div>
      <div class="daily"><div class="daily-head"><b>📅 Today’s challenges</b><span class="muted">new ones every day</span></div>
        ${Progress.dailyStatus(me).map((c) => `<div class="challenge ${c.done ? 'done' : ''}">
          <span class="ch-icon">${c.done ? '✅' : c.icon}</span>
          <span class="ch-main">${esc(c.text)}<span class="ch-bar"><span style="width:${Math.round((c.have / c.goal) * 100)}%"></span></span></span>
          <span class="ch-side">${c.done ? 'Done!' : `${c.have}/${c.goal}`}<small>+${c.xp} XP</small></span></div>`).join('')}
      </div>
      <div class="row" style="margin-bottom:14px"><button class="btn small" id="history-btn">📜 Match history</button><button class="btn small" id="leaderboard-btn">🏆 Leaderboard</button></div>`;
    document.querySelectorAll('[data-badge]').forEach((b) => {
      b.onclick = () => { const x = Progress.badge(b.dataset.badge); toast(`${x.icon} ${t(x.name)} — ${t(x.desc)}${have.has(x.id) ? ' ✅' : ''}`, 3500); };
    });
    $('#history-btn').onclick = openHistory;
    $('#leaderboard-btn').onclick = openLeaderboard;
  }

  function openHistory() {
    const h = me.history || [];
    openModal(`<h2>📜 Match history</h2>${h.length ? `<div class="list">${h.map((g) => `
      <div class="list-row">
        <span class="lr-icon">${g.won ? '🏆' : g.mode === 'qr' ? '📷' : '🏃'}</span>
        <span class="lr-main"><b>${g.place ? `#${g.place} of ${g.players}` : 'Played'}</b> · ${g.mode === 'qr' ? 'QR flags' : 'GPS'}${g.team ? ` · ${g.team === 'red' ? '🔴' : '🔵'} team` : ''}<br>
          <small class="muted">${new Date(g.at).toLocaleDateString()} · score ${g.score}</small>${g.distance >= 10 ? `<small class="muted"> · 🏃 ${fmtDist(g.distance)}</small>` : ''}</span>
        <span class="lr-side">+${g.xp} XP</span>
      </div>`).join('')}</div>` : '<p class="muted">No games yet — go play one!</p>'}`);
  }

  async function openLeaderboard(period = 'week') {
    openModal(`<h2>🏆 Leaderboard</h2>
      <div class="tabs lb-tabs"><button class="tab ${period === 'week' ? 'active' : ''}" data-lb="week">This week</button><button class="tab ${period === 'all' ? 'active' : ''}" data-lb="all">All time</button></div>
      <p class="muted" id="lb-body">Loading…</p>`);
    document.querySelectorAll('[data-lb]').forEach((b) => { b.onclick = () => openLeaderboard(b.dataset.lb); });
    const week = period === 'week' ? Progress.weekKey() : null;
    let players = [];
    try {
      players = googleMode ? await GoogleAuth.leaderboard(week) : (await api('/api/leaderboard' + (week ? '?period=week' : ''))).players;
    } catch (e) {
      const b = $('#lb-body'); if (b) b.textContent = 'Couldn’t load the leaderboard.';
      return;
    }
    const body = $('#lb-body');
    if (!body) return;
    if (!players.length) { body.textContent = week ? 'No games yet this week — be the first!' : 'No one has finished a game yet.'; return; }
    const div = document.createElement('div');
    div.className = 'list';
    div.innerHTML = players.map((p, i) => `
      <div class="list-row ${me && p.username === me.username ? 'me' : ''}">
        <span class="lr-icon">${['🥇', '🥈', '🥉'][i] || i + 1}</span>
        <span class="mini-av big">${Avatar.svg(p.avatar, 30)}</span>
        <span class="lr-main"><b>${esc(p.username)}</b><br><small class="muted">${Progress.rankFor(p.xp).icon} Level ${Progress.levelFor(p.xp || 0)} · ${p.wins || 0} wins</small></span>
        <span class="lr-side">${week ? p.weekXp || 0 : p.xp || 0} XP</span>
      </div>`).join('');
    body.replaceWith(div);
  }

  // ------------------------------------------------------------ invites
  function openInvite() {
    const link = `${location.origin}/?join=${room.code}`;
    const qr = qrcode(0, 'M');
    qr.addData(link);
    qr.make();
    openModal(`<h2>📨 Invite friends</h2>
      <p class="muted">Friends can scan this with their camera, or use the room code:</p>
      <p class="center"><b class="big-code notranslate">${room.code}</b></p>
      <div class="invite-qr">${qr.createSvgTag({ cellSize: 6, margin: 2, scalable: true })}</div>
      <div class="row"><button class="btn primary" id="invite-share">📤 Share link</button><button class="btn" id="invite-copy">📋 Copy link</button></div>`);
    $('#invite-share').onclick = async () => {
      try {
        if (navigator.share) await navigator.share({ title: t('Land Grab'), text: t(`Join my Land Grab game! Room code: ${room.code}`), url: link });
        else { await navigator.clipboard.writeText(link); toast('Link copied!'); }
      } catch { /* cancelled */ }
    };
    $('#invite-copy').onclick = async () => {
      try { await navigator.clipboard.writeText(link); toast('Link copied!'); } catch { toast(link, 6000); }
    };
  }

  // ------------------------------------------------------------ recap picture
  const loadImg = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });

  async function makeRecap() {
    const R = room.results, W = 1080, H = 1350;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const x = c.getContext('2d');
    if (I18N.lang === 'ar') x.direction = 'rtl';
    const g = x.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#24365e'); g.addColorStop(1, '#0f1724');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    const font = (w, size) => `${w} ${size}px Fredoka, Inter, sans-serif`;
    x.textAlign = 'center';
    x.fillStyle = '#ffcc33'; x.font = font(700, 84); x.fillText(t('🚩 Land Grab'), W / 2, 120);
    x.fillStyle = '#a9b6d3'; x.font = font(500, 34);
    x.fillText(t(`${R.mode === 'qr' ? 'QR-flag hunt' : 'Land battle'} · ${new Date(R.endedAt || Date.now()).toLocaleDateString()}`), W / 2, 175);

    // Winner
    let y = 230;
    if (R.teams) {
      const tie = R.teams[0].score === R.teams[1].score;
      x.fillStyle = tie ? '#f1f5ff' : R.teams[0].color; x.font = font(700, 76);
      x.fillText(t(tie ? 'It’s a tie!' : `${R.teams[0].name} wins!`), W / 2, y + 90);
      x.font = font(600, 44); x.fillStyle = '#f1f5ff';
      x.fillText(t(R.teams.map((tm) => `${tm.name.split(' ')[0]} ${tm.score}`).join('   ·   ')), W / 2, y + 160);
      y += 200;
    } else if (R.ranking[0]) {
      const w = R.ranking[0];
      try {
        const img = await loadImg('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(Avatar.svg(w.avatar, 220)));
        x.save(); x.beginPath(); x.arc(W / 2, y + 120, 115, 0, Math.PI * 2); x.fillStyle = '#fff'; x.fill();
        x.lineWidth = 12; x.strokeStyle = w.color; x.stroke(); x.clip(); x.drawImage(img, W / 2 - 110, y + 20, 220, 220); x.restore();
      } catch { /* picture without avatar */ }
      x.fillStyle = '#f1f5ff'; x.font = font(700, 70); x.fillText(t(`👑 ${w.username} wins!`), W / 2, y + 320);
      y += 350;
    }

    // Mini map of who owns what
    const box = { x: 90, y: y + 20, w: W - 180, h: 420 };
    x.fillStyle = 'rgba(255,255,255,0.06)'; x.fillRect(box.x, box.y, box.w, box.h);
    if (R.mode === 'qr') {
      const flags = room.flags || [], cols = Math.ceil(Math.sqrt(flags.length * box.w / box.h)), rows = Math.ceil(flags.length / cols);
      const cw = box.w / cols, ch = box.h / rows;
      flags.forEach((f, i) => {
        const p = f.owner && playerMap.get(f.owner);
        x.fillStyle = p ? p.color : '#3a4a6b';
        x.fillRect(box.x + (i % cols) * cw + 6, box.y + Math.floor(i / cols) * ch + 6, cw - 12, ch - 12);
        x.fillStyle = '#fff'; x.font = font(700, Math.min(40, ch / 3));
        x.fillText((f.value > 1 ? '⭐' : '🚩'), box.x + (i % cols) * cw + cw / 2, box.y + Math.floor(i / cols) * ch + ch / 2 + 12);
      });
    } else if (area) {
      const s = Math.min(box.w / area.cols, box.h / area.rows);
      const ox = box.x + (box.w - s * area.cols) / 2, oy = box.y + (box.h - s * area.rows) / 2;
      for (let i = 0; i < area.cols * area.rows; i++) {
        if (area.inside[i] !== '1') continue;
        const r = Math.floor(i / area.cols), col = i % area.cols;
        x.fillStyle = owners[i] ? colorOf(owners[i]) : 'rgba(255,204,51,0.18)';
        x.fillRect(ox + col * s, oy + (area.rows - 1 - r) * s, Math.ceil(s), Math.ceil(s)); // north is up
      }
    }
    y = box.y + box.h + 50;

    // Ranking
    x.textAlign = 'left';
    R.ranking.slice(0, 5).forEach((r, i) => {
      x.fillStyle = r.color; x.fillRect(90, y + i * 64, 14, 46);
      x.fillStyle = '#f1f5ff'; x.font = font(600, 40);
      x.fillText(`${['🥇', '🥈', '🥉'][i] || (i + 1) + '.'} ${r.username}`, 124, y + i * 64 + 36);
      x.textAlign = 'right'; x.fillText(String(r.score), W - 90, y + i * 64 + 36); x.textAlign = 'left';
    });
    x.textAlign = 'center'; x.fillStyle = '#a9b6d3'; x.font = font(500, 32);
    x.fillText(t(`Play free at ${location.host}`), W / 2, H - 50);
    return new Promise((res) => c.toBlob(res, 'image/png'));
  }

  async function shareRecap() {
    const btn = $('#share-recap');
    if (btn) { btn.disabled = true; btn.textContent = 'Making picture…'; }
    try {
      const blob = await makeRecap();
      const file = new File([blob], `land-grab-${room.code}.png`, { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: t('Land Grab'), text: t('Our Land Grab game! 🚩') }).catch(() => {});
      } else {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = file.name;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 5000);
        toast('📸 Recap picture saved!');
      }
    } catch (e) {
      toast('Couldn’t make the picture: ' + e.message);
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '📸 Share recap'; }
    }
  }

  // ------------------------------------------------------------ chat & reactions
  const REACTIONS = ['👍', '😂', '😮', '🔥', '😡', '🏃', '🎉', '💪'];
  const chatLog = [];
  let chatOpen = false, lastChatAt = 0;
  // A short list of words to mask — this is a family game.
  const BAD = /\b(fuck\w*|shit\w*|bitch\w*|bastard|asshole|dick|cunt|whore|slut|nigg\w*|fag\w*|retard\w*)\b/gi;
  const clean = (t) => String(t || '').replace(/[\u0000-\u001f]/g, '').slice(0, 120).replace(BAD, (w) => '*'.repeat(w.length));
  const chatAllowed = () => !room || room.settings.chat !== false;

  $('#reactions').innerHTML = REACTIONS.map((e) => `<button type="button" data-react="${e}">${e}</button>`).join('');
  document.querySelectorAll('[data-react]').forEach((b) => { b.onclick = () => sendReaction(b.dataset.react); });
  $('#chat-btn').onclick = () => {
    chatOpen = !chatOpen;
    $('#chat').classList.toggle('hidden', !chatOpen);
    $('#chat-dot').classList.add('hidden');
    $('#chat-off').classList.toggle('hidden', chatAllowed());
    $('#chat-form').classList.toggle('hidden', !chatAllowed());
    if (chatOpen) renderChat();
  };
  $('#chat-close').onclick = () => { chatOpen = false; $('#chat').classList.add('hidden'); };
  $('#chat-form').onsubmit = (e) => {
    e.preventDefault();
    const text = clean($('#chat-input').value.trim());
    if (!text || !room) return;
    if (!chatAllowed()) return toast('The host turned chat off');
    if (Date.now() - lastChatAt < 1000) return toast('Slow down a little 🙂');
    lastChatAt = Date.now();
    Realtime.send('chat', { username: me.username, text });
    addChat(me.username, text);
    $('#chat-input').value = '';
  };

  function addChat(username, text) {
    chatLog.push({ username, text, at: Date.now() });
    if (chatLog.length > 60) chatLog.shift();
    if (chatOpen) renderChat();
  }
  function renderChat() {
    const list = $('#chat-list');
    list.textContent = '';
    if (!chatLog.length) { const p = document.createElement('p'); p.className = 'muted small-note'; p.textContent = 'No messages yet. Say hi! 👋'; list.appendChild(p); }
    for (const m of chatLog) {
      const row = document.createElement('div');
      row.className = 'chat-msg' + (me && m.username === me.username ? ' mine' : '');
      const who = document.createElement('b');
      who.textContent = m.username;
      const p = playerMap.get(m.username);
      if (p) who.style.color = p.color;
      const t = document.createElement('span');
      t.textContent = m.text;
      row.append(who, t);
      list.appendChild(row);
    }
    list.scrollTop = list.scrollHeight;
  }
  function onChat(m) {
    if (!chatAllowed() || !m || typeof m.text !== 'string') return;
    lastHeard.set(m.username, Date.now());
    addChat(m.username, clean(m.text));
    if (!chatOpen) { $('#chat-dot').classList.remove('hidden'); Sounds.play('pop'); }
  }

  function sendReaction(emoji) {
    if (!room || !REACTIONS.includes(emoji)) return;
    Realtime.send('react', { username: me.username, emoji });
    showReaction(me.username, emoji);
  }
  function onReact(m) {
    if (!m || !REACTIONS.includes(m.emoji)) return;
    lastHeard.set(m.username, Date.now());
    showReaction(m.username, m.emoji);
  }
  // Float the emoji above the player's avatar on the map (or show a small note without a map).
  function showReaction(username, emoji) {
    const p = playerMap.get(username);
    const pos = p && (me && username === me.username ? myPos() : p.pos);
    if (room && room.mode !== 'qr' && map && pos) {
      const h = map.addMarker(pos, `<div class="float-emoji">${emoji}</div>`, 2000);
      setTimeout(() => h.remove(), 2600);
    } else {
      toast(`${username} ${emoji}`, 1800);
    }
  }

  // ------------------------------------------------------------ sound toggle
  const soundBtn = $('#sound-btn');
  const paintSound = () => { soundBtn.textContent = Sounds.muted ? '🔇' : '🔊'; };
  soundBtn.onclick = () => { Sounds.setMuted(!Sounds.muted); paintSound(); };
  paintSound();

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

  // ------------------------------------------------------------ location help
  const UA = navigator.userAgent || '';
  const isIOS = /iPad|iPhone|iPod/.test(UA) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isIPad = /iPad/.test(UA) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isAndroid = /Android/i.test(UA);
  const inAppBrowser = /FBAN|FBAV|Instagram|Snapchat|TikTok|musical_ly|Line\//i.test(UA);
  async function geoState() {
    try { return (await navigator.permissions.query({ name: 'geolocation' })).state; } catch { return 'unknown'; }
  }

  function showLocationHelp(reason) {
    const title = {
      blocked: '📍 Location is turned off for this game',
      rough: '📍 This device’s location is too rough',
      none: '📍 No location is coming through',
    }[reason] || '📍 Location not working?';
    const steps = isIOS ? [
      'Open the Settings app → Privacy & Security → Location Services, and turn Location Services on.',
      /CriOS/.test(UA) ? 'In the same list, tap Chrome → pick “While Using the App” → turn on Precise Location.'
                       : 'In the same list, tap Safari Websites → pick “While Using the App” → turn on Precise Location.',
      ...(/CriOS/.test(UA) ? [] : ['Back in Safari, tap the aA button next to the web address → Website Settings → Location → Allow.']),
      'Come back here and tap Try again.',
    ] : isAndroid ? [
      'Swipe down from the top of the screen and turn Location on.',
      'In Chrome, tap the icon left of the web address → Permissions → Location → Allow.',
      'Come back here and tap Try again.',
    ] : [
      'Click the icon left of the web address → Location → Allow.',
      'Come back here and tap Try again.',
    ];
    openModal(`
      <h2 style="margin-top:0">${title}</h2>
      ${inAppBrowser ? '<p class="loc-warn">⚠️ You opened the game inside another app. Open it in Safari or Chrome instead (tap ⋯ → Open in browser).</p>' : ''}
      ${isIPad || reason === 'rough' ? '<p class="loc-warn">iPads without a SIM card have no GPS — their location is only guessed from Wi-Fi, so they can’t draw a map by walking. Tap the corners on the map instead, or play with QR-code flags.</p>' : ''}
      <p class="muted" style="margin-bottom:4px">How to turn location on:</p>
      <ol class="loc-steps">${steps.map((x) => `<li>${x}</li>`).join('')}</ol>
      <button class="btn big" id="loc-retry" style="margin-top:10px">🔄 Try again</button>
      <button class="btn primary big" id="loc-tap" style="margin-top:8px">✋ Tap corners on the map instead</button>`);
    $('#loc-retry').onclick = () => location.reload();
    $('#loc-tap').onclick = () => {
      closeModal();
      if (rec) stopRecording(false);
      const q = $('#search-q');
      if (q && !gpsPos) q.focus();
      toast('Find your place on the map (search it if you need to), then tap each corner of the play area. Drag a dot to fix it.', 9000);
    };
  }

  const REC_MAX_ACC = 50; // metres; rougher readings are skipped

  async function startRecording({ camera = false } = {}) {
    if (rec) return;
    if (!navigator.geolocation) return showLocationHelp('none');
    if (await geoState() === 'denied') return showLocationHelp('blocked');
    if (rec) return;
    rec = { pts: [], chunks: [], startedAt: Date.now(), dist: 0, acc: null, shape: null, bestAcc: Infinity, readings: 0,
            recent: [], corners: [], cornerMarks: [], cornerShape: null };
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
        if (err.code === 1 && rec && !rec.warned) { rec.warned = true; updateRecUi(); showLocationHelp('blocked'); }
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
    rec.last = pt;
    rec.recent.push({ pt, acc, t: Date.now() });
    rec.recent = rec.recent.filter((x) => Date.now() - x.t < 10000);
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
    // With corners, the walked path is just a faint guide; without, it is the map.
    const faint = rec.corners.length > 0;
    rec.shape = rec.pts.length >= 2 ? map.addPolygon([rec.pts], faint
      ? { color: '#ffffff', weight: 2, opacity: 0.4, fillOpacity: 0, dashArray: '4 6' }
      : { color: '#ffcc33', weight: 5, fillColor: '#ffcc33', fillOpacity: 0.15 }) : null;
    if (!map.contains(pt, 0.15)) map.setView(pt, Math.max(map.getZoom(), 17));
    updateRecUi();
  }

  function updateRecUi() {
    if (!rec) return;
    const s = Math.floor((Date.now() - rec.startedAt) / 1000);
    $('#rec-time').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    $('#rec-dist').textContent = rec.dist > 1000 ? (rec.dist / 1000).toFixed(2) + ' km' : Math.round(rec.dist) + ' m';
    $('#rec-gps').textContent = rec.acc == null ? 'finding location…' : `GPS ±${Math.round(rec.acc)} m`;
    let tip = 'Walk around the edge of your play area. At each corner, tap 📍 Corner here.';
    const waited = Date.now() - rec.startedAt;
    const nc = rec.corners.length;
    $('#rec-undo-corner').disabled = !nc;
    if (nc) {
      tip = nc < 3 ? `📍 ${nc} corner${nc === 1 ? '' : 's'} saved. Walk to the next corner and tap Corner here.`
                   : `📍 ${nc} corners — walk to the next corner, or tap Finish map when you’ve done them all.`;
    } else if (rec.pts.length > 2 && rec.dist > 60) {
      const back = Maps.distance(rec.pts[rec.pts.length - 1], rec.pts[0]);
      tip = back < 20 ? '✅ You’re back at the start — tap Finish map!' : `Keep going… ${Math.round(back)} m back to where you started.`;
    } else if (rec.acc == null && waited > 15000) {
      tip = '⚠️ No location yet. Check that location is allowed for this browser.';
    } else if (rec.acc != null && rec.acc > REC_MAX_ACC) {
      tip = waited > 20000 && (rec.rough || 0) > rec.readings / 2
        ? `⚠️ This device’s location is too rough (±${Math.round(rec.acc)} m). iPads without a SIM and laptops have no GPS — use a phone.`
        : 'Waiting for a stronger GPS signal — step into the open.';
    } else if (rec.pts.length) {
      tip = 'Walk along the edge. At each corner, stop for a second and tap 📍 Corner here.';
    }
    $('#rec-tip').textContent = tip;
    const stuck = rec.warned || (rec.acc == null && waited > 12000) || (rec.acc != null && rec.acc > REC_MAX_ACC && waited > 15000);
    $('#rec-help').classList.toggle('hidden', !stuck || nc > 0);
  }

  // 📍 Save the spot you're standing on as a corner of the play area.
  // Several recent readings are averaged (better ones count more) to cancel out GPS wobble.
  function markCorner() {
    if (!rec) return;
    // Only the last few readings (the moments you're standing at the corner), not the walk there.
    const now = Date.now();
    const fresh = rec.recent.filter((x) => now - x.t < 5000).slice(-3);
    const good = fresh.filter((x) => x.acc <= REC_MAX_ACC);
    const use = good.length ? good : rec.recent.slice(-1);
    if (!use.length) { toast('Still finding your location — wait a moment and try again.'); Sounds.play('error'); return; }
    let w = 0, la = 0, ln = 0;
    for (const x of use) { const k = 1 / Math.max(4, x.acc) ** 2; w += k; la += x.pt[0] * k; ln += x.pt[1] * k; }
    const pt = [la / w, ln / w];
    const prev = rec.corners[rec.corners.length - 1];
    if (prev && Maps.distance(prev, pt) < 6) { toast('That’s the same spot as your last corner — walk to the next corner first.'); Sounds.play('error'); return; }
    rec.corners.push(pt);
    if (!good.length) toast(`⚠️ Location is rough here (±${Math.round(use[0].acc)} m) — this corner may be off.`, 4000);
    Sounds.play('pop');
    try { navigator.vibrate && navigator.vibrate(40); } catch { /* ignore */ }
    drawCorners();
    updateRecUi();
  }

  function drawCorners() {
    if (!rec) return;
    rec.cornerMarks.forEach((m) => m.remove());
    if (rec.cornerShape) rec.cornerShape.remove();
    rec.cornerMarks = rec.corners.map((c, i) => map.addMarker(c, `<div class="vertex">${i + 1}</div>`, 900));
    rec.cornerShape = rec.corners.length >= 2
      ? map.addPolygon([rec.corners], { color: '#ffcc33', weight: 5, fillColor: '#ffcc33', fillOpacity: 0.18 }) : null;
  }

  $('#rec-corner').onclick = markCorner;
  $('#rec-undo-corner').onclick = () => { if (rec && rec.corners.length) { rec.corners.pop(); drawCorners(); updateRecUi(); } };

  async function stopRecording(keep) {
    if (!rec) return;
    const r = rec;
    rec = null;
    clearInterval(r.timer);
    navigator.geolocation.clearWatch(r.watch);
    if (r.shape) r.shape.remove();
    r.cornerMarks.forEach((m) => m.remove());
    if (r.cornerShape) r.cornerShape.remove();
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

    // Corners tapped? They make the map.
    if (r.corners.length >= 3) {
      draftPts = r.corners.slice();
      recordedVideo = blob;
      drawDraft();
      renderPanel(true);
      map.fitPoints(draftPts);
      previewAndConfirm();
      return;
    }
    if (r.corners.length) toast('You tapped fewer than 3 corners, so your walked path was used instead.', 5000);

    if (r.pts.length < 3 || r.dist < 30) {
      const mostlyRough = (r.rough || 0) > r.readings / 2;
      const why = r.readings && mostlyRough
        ? `Your device’s location was too rough (around ±${Math.round(r.acc)} m), so the map couldn’t be drawn. Try with a phone outdoors, or tap corners on the map instead.`
        : !r.readings ? 'No location came through. Allow location for this browser, then try again outdoors.'
        : `Only ${Math.round(r.dist)} m was drawn — walk all the way around the area (at least 30 m).`;
      if (!r.readings || mostlyRough) showLocationHelp(r.readings ? 'rough' : 'none');
      else toast(why, 8000);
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
  $('#rec-help').onclick = () => showLocationHelp(rec && rec.warned ? 'blocked' : rec && rec.acc != null ? 'rough' : 'none');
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
      ? `<ol><li>Tap the Share button ⬆️ (${/CriOS/.test(ua) ? 'in Chrome it’s at the top right, next to the address bar' : 'at the bottom of Safari, or the top on iPad'}).</li>
           <li>Scroll down and tap Add to Home Screen.</li>
           <li>Tap Add. Land Grab now has its own icon!</li></ol>
         <p class="muted small-note">The first time you open the app, sign in once more — it keeps its own login.</p>`
      : `<ol><li>Open your browser’s menu ⋮ (top right).</li>
           <li>Tap Install app or Add to Home screen.</li>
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
