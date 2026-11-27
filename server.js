// Land Grab — real-world territory game server.
const express = require('express');
const http = require('http');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { Server } = require('socket.io');
const Avatar = require('./public/avatar.js');

const PORT = process.env.PORT || 3000;
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

const MAX_PLAYERS = 12;
const START_RADIUS = 1;          // starting land = (2r+1)^2 cells
const MAX_CELLS = 12000;         // cells inside the play area
const MAX_JUMP_CELLS = 20;       // bigger GPS jumps are treated as teleports (no trail)

// ---------------------------------------------------------------- storage
let db = { users: {}, sessions: {} };
try { db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); } catch { /* first run */ }
db.users ||= {}; db.sessions ||= {};

let saveTimer = null;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(DB_FILE + '.tmp', JSON.stringify(db));
    fs.renameSync(DB_FILE + '.tmp', DB_FILE);
  }, 200);
}

const hashPw = (pw, salt) => crypto.scryptSync(pw, salt, 64).toString('hex');
const userOf = (token) => (token && db.sessions[token] && db.users[db.sessions[token]]) || null;
const publicUser = (u) => ({ username: u.username, avatar: u.avatar, wins: u.wins || 0, games: u.games || 0 });

function newSession(key) {
  const token = crypto.randomBytes(24).toString('hex');
  db.sessions[token] = key;
  save();
  return token;
}

// ---------------------------------------------------------------- http api
const app = express();
app.use(express.json({ limit: '20kb' }));
app.use(express.static(path.join(__dirname, 'public')));
app.use('/vendor/leaflet', express.static(path.join(__dirname, 'node_modules/leaflet/dist')));
app.use('/vendor/maplibre', express.static(path.join(__dirname, 'node_modules/maplibre-gl/dist')));

const bearer = (req) => (req.headers.authorization || '').replace(/^Bearer\s+/i, '');

// ---- Map providers
// Apple Maps (MapKit JS): either paste a ready-made token from the Apple Developer site
// (APPLE_MAPKIT_TOKEN), or give your Team ID, Key ID and .p8 private key so the server makes tokens.
const apple = {
  token: process.env.APPLE_MAPKIT_TOKEN || '',
  teamId: process.env.APPLE_MAPKIT_TEAM_ID || '',
  keyId: process.env.APPLE_MAPKIT_KEY_ID || '',
  privateKey: (process.env.APPLE_MAPKIT_PRIVATE_KEY || '').replace(/\\n/g, '\n'),
};
const appleEnabled = !!(apple.token || (apple.teamId && apple.keyId && apple.privateKey));

function makeMapkitToken(origin) {
  if (apple.token) return apple.token;
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const payload = { iss: apple.teamId, iat: now, exp: now + 60 * 60 };
  if (origin) payload.origin = origin;
  const data = b64({ alg: 'ES256', kid: apple.keyId, typ: 'JWT' }) + '.' + b64(payload);
  const sig = crypto.sign('sha256', Buffer.from(data), { key: apple.privateKey, dsaEncoding: 'ieee-p1363' });
  return data + '.' + sig.toString('base64url');
}

app.get('/healthz', (req, res) => res.send('ok'));

app.get('/api/config', (req, res) => res.json({
  appleMaps: appleEnabled,
  // Google Maps browser key (restrict it to your site's domain in Google Cloud Console).
  googleMapsKey: process.env.GOOGLE_MAPS_API_KEY || '',
}));

app.get('/api/mapkit-token', (req, res) => {
  if (!appleEnabled) return res.status(404).send('Apple Maps is not set up');
  try {
    res.type('text/plain').send(makeMapkitToken(req.headers.origin));
  } catch (e) {
    console.error('Could not make MapKit token — check APPLE_MAPKIT_PRIVATE_KEY', e.message);
    res.status(500).send('MapKit token error');
  }
});

app.post('/api/signup', (req, res) => {
  const { username, password, avatar } = req.body || {};
  if (typeof username !== 'string' || !/^[A-Za-z0-9_]{3,16}$/.test(username))
    return res.status(400).json({ error: 'Username must be 3–16 letters, numbers or _' });
  if (typeof password !== 'string' || password.length < 4 || password.length > 100)
    return res.status(400).json({ error: 'Password must be at least 4 characters' });
  const key = username.toLowerCase();
  if (db.users[key]) return res.status(409).json({ error: 'That username is taken' });
  const salt = crypto.randomBytes(16).toString('hex');
  db.users[key] = { username, salt, hash: hashPw(password, salt), avatar: Avatar.sanitize(avatar || Avatar.random()), wins: 0, games: 0 };
  res.json({ token: newSession(key), user: publicUser(db.users[key]) });
});

app.post('/api/login', (req, res) => {
  const { username, password } = req.body || {};
  const u = typeof username === 'string' && db.users[username.toLowerCase()];
  if (!u || typeof password !== 'string') return res.status(401).json({ error: 'Wrong username or password' });
  const a = Buffer.from(hashPw(password, u.salt), 'hex'), b = Buffer.from(u.hash, 'hex');
  if (!crypto.timingSafeEqual(a, b)) return res.status(401).json({ error: 'Wrong username or password' });
  res.json({ token: newSession(username.toLowerCase()), user: publicUser(u) });
});

app.get('/api/me', (req, res) => {
  const u = userOf(bearer(req));
  if (!u) return res.status(401).json({ error: 'Not logged in' });
  res.json({ user: publicUser(u) });
});

app.post('/api/avatar', (req, res) => {
  const u = userOf(bearer(req));
  if (!u) return res.status(401).json({ error: 'Not logged in' });
  u.avatar = Avatar.sanitize(req.body && req.body.avatar);
  save();
  res.json({ user: publicUser(u) });
});

app.post('/api/logout', (req, res) => {
  delete db.sessions[bearer(req)];
  save();
  res.json({ ok: true });
});

// ---------------------------------------------------------------- geometry
function pointInPolygon(lat, lng, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [yi, xi] = poly[i], [yj, xj] = poly[j];
    if ((yi > lat) !== (yj > lat) && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function buildGrid(polygon, cellSize) {
  let minLat = Infinity, maxLat = -Infinity, minLng = Infinity, maxLng = -Infinity;
  for (const [la, ln] of polygon) {
    minLat = Math.min(minLat, la); maxLat = Math.max(maxLat, la);
    minLng = Math.min(minLng, ln); maxLng = Math.max(maxLng, ln);
  }
  const lat0 = (minLat + maxLat) / 2;
  const mLat = 111320, mLng = 111320 * Math.cos((lat0 * Math.PI) / 180);
  const cols = Math.ceil(((maxLng - minLng) * mLng) / cellSize);
  const rows = Math.ceil(((maxLat - minLat) * mLat) / cellSize);
  if (cols * rows > MAX_CELLS * 4) throw new Error('Area is too big for this cell size — pick bigger cells or a smaller area');
  const inside = new Uint8Array(cols * rows);
  let count = 0;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const la = minLat + ((r + 0.5) * cellSize) / mLat, ln = minLng + ((c + 0.5) * cellSize) / mLng;
    if (pointInPolygon(la, ln, polygon)) { inside[r * cols + c] = 1; count++; }
  }
  if (count < 25) throw new Error('Area is too small — make it bigger or use smaller cells');
  if (count > MAX_CELLS) throw new Error('Area is too big for this cell size — pick bigger cells or a smaller area');
  let insideStr = '';
  for (let i = 0; i < inside.length; i++) insideStr += inside[i];
  return { polygon, cellSize, minLat, minLng, mLat, mLng, cols, rows, inside, insideStr, count };
}

function cellAt(area, lat, lng) {
  const c = Math.floor(((lng - area.minLng) * area.mLng) / area.cellSize);
  const r = Math.floor(((lat - area.minLat) * area.mLat) / area.cellSize);
  if (c < 0 || r < 0 || c >= area.cols || r >= area.rows) return -1;
  return r * area.cols + c;
}

// Cells crossed going from cell a to cell b (8-connected, excludes a).
function lineCells(area, a, b) {
  let x0 = a % area.cols, y0 = Math.floor(a / area.cols);
  const x1 = b % area.cols, y1 = Math.floor(b / area.cols);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  const out = [];
  while (x0 !== x1 || y0 !== y1) {
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
    out.push(y0 * area.cols + x0);
  }
  return out;
}

// ---------------------------------------------------------------- rooms
const rooms = new Map();
const PALETTE = Avatar.OPTIONS.color;

function makeCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code;
  do code = Array.from({ length: 5 }, () => chars[crypto.randomInt(chars.length)]).join('');
  while (rooms.has(code));
  return code;
}

function pickColor(room, preferred) {
  const used = new Set([...room.players.values()].map((p) => p.color));
  if (!used.has(preferred)) return preferred;
  return PALETTE.find((c) => !used.has(c)) || preferred;
}

function publicRoom(room) {
  const a = room.area;
  const owners = {};
  if (a) room.owners.forEach((o, i) => { if (o) owners[i] = o; });
  return {
    code: room.code, host: room.host, phase: room.phase, settings: room.settings,
    remaining: room.phase === 'playing' ? Math.max(0, room.endsAt - Date.now()) : null,
    area: a && { polygon: a.polygon, cellSize: a.cellSize, minLat: a.minLat, minLng: a.minLng, mLat: a.mLat,
                 mLng: a.mLng, cols: a.cols, rows: a.rows, count: a.count, inside: a.insideStr },
    owners,
    results: room.results || null,
    video: room.video ? { url: `/api/room/${room.code}/video`, v: room.video.v } : null,
    players: [...room.players.values()].map((p) => ({
      username: p.username, avatar: p.avatar, color: p.color, connected: p.sockets.size > 0,
      score: room.counts[p.username] || 0, trail: p.trail, pos: p.pos,
    })),
  };
}

const broadcastRoom = (room) => io.to(room.code).emit('room', publicRoom(room));

function setOwner(room, idx, owner, changes) {
  const prev = room.owners[idx];
  if (prev === owner) return;
  if (prev) room.counts[prev]--;
  if (owner) room.counts[owner] = (room.counts[owner] || 0) + 1;
  room.owners[idx] = owner;
  changes.push([idx, owner]);
}

function clearLand(room, username, changes) {
  room.owners.forEach((o, i) => { if (o === username) setOwner(room, i, null, changes); });
}

// Give a player a starting block centred on idx. Returns false if it overlaps someone else.
function giveStart(room, p, idx, changes) {
  const a = room.area, c0 = idx % a.cols, r0 = Math.floor(idx / a.cols);
  const cells = [];
  for (let dr = -START_RADIUS; dr <= START_RADIUS; dr++) for (let dc = -START_RADIUS; dc <= START_RADIUS; dc++) {
    const r = r0 + dr, c = c0 + dc;
    if (r < 0 || c < 0 || r >= a.rows || c >= a.cols) continue;
    const i = r * a.cols + c;
    if (!a.inside[i]) continue;
    if (room.owners[i] && room.owners[i] !== p.username) return false;
    cells.push(i);
  }
  if (!cells.length) return false;
  clearLand(room, p.username, changes);
  for (const i of cells) setOwner(room, i, p.username, changes);
  return true;
}

function giveRandomStart(room, p, changes) {
  const a = room.area;
  const candidates = [];
  for (let i = 0; i < a.inside.length; i++) if (a.inside[i] && !room.owners[i]) candidates.push(i);
  for (let tries = 0; tries < 200 && candidates.length; tries++) {
    if (giveStart(room, p, candidates[crypto.randomInt(candidates.length)], changes)) return;
  }
}

function resetTrail(p) { p.trail = []; p.trailSet = new Set(); }

function emitDelta(room, changes, trailChanged, events) {
  if (changes.length) {
    const scores = {};
    for (const p of room.players.values()) scores[p.username] = room.counts[p.username] || 0;
    io.to(room.code).emit('cells', { changes, scores });
  }
  for (const p of trailChanged) io.to(room.code).emit('trail', { username: p.username, trail: p.trail });
  for (const e of events) io.to(room.code).emit('event', e);
}

// Close a loop: the trail plus everything it encloses becomes the player's.
function closeLoop(room, p, changes, events) {
  const a = room.area, me = p.username, W = a.cols + 2, H = a.rows + 2;
  const pad = (i) => (Math.floor(i / a.cols) + 1) * W + (i % a.cols) + 1;
  const blocked = new Uint8Array(W * H);
  for (let i = 0; i < room.owners.length; i++) if (room.owners[i] === me) blocked[pad(i)] = 1;
  for (const i of p.trail) blocked[pad(i)] = 1;

  const seen = new Uint8Array(W * H);
  const stack = [0];
  seen[0] = 1;
  while (stack.length) {
    const k = stack.pop(), x = k % W, y = (k - x) / W;
    const nb = [x > 0 ? k - 1 : -1, x < W - 1 ? k + 1 : -1, y > 0 ? k - W : -1, y < H - 1 ? k + W : -1];
    for (const n of nb) if (n >= 0 && !seen[n] && !blocked[n]) { seen[n] = 1; stack.push(n); }
  }

  let gained = 0;
  const stolen = {};
  for (let i = 0; i < room.owners.length; i++) {
    if (!a.inside[i] || seen[pad(i)] || room.owners[i] === me) continue;
    const prev = room.owners[i];
    if (prev) stolen[prev] = (stolen[prev] || 0) + 1;
    setOwner(room, i, me, changes);
    gained++;
  }
  resetTrail(p);
  if (gained) {
    const steals = Object.entries(stolen).map(([v, n]) => `${n} from ${v}`).join(', ');
    events.push({ type: 'capture', who: me, text: `${me} captured ${gained} cells${steals ? ` (stole ${steals})` : ''}!` });
  }
}

function stepInto(room, p, idx, changes, trailChanged, events) {
  const a = room.area;
  if (!a.inside[idx]) return;
  for (const o of room.players.values()) {
    if (o !== p && o.trailSet.has(idx)) {
      resetTrail(o);
      trailChanged.add(o);
      events.push({ type: 'cut', who: p.username, text: `✂️ ${p.username} cut ${o.username}'s trail!` });
    }
  }
  const owner = room.owners[idx];
  if (owner === p.username) {
    if (p.trail.length) { closeLoop(room, p, changes, events); trailChanged.add(p); }
  } else if (!room.counts[p.username] && !p.trail.length) {
    // Lost everything? Re-seed on the spot so you can rebuild.
    setOwner(room, idx, p.username, changes);
  } else if (!p.trailSet.has(idx)) {
    p.trail.push(idx);
    p.trailSet.add(idx);
    trailChanged.add(p);
  }
}

function startGame(room) {
  const changes = [];
  for (const p of room.players.values()) {
    if (!room.counts[p.username]) giveRandomStart(room, p, changes);
    resetTrail(p);
    p.lastCell = -1;
  }
  room.phase = 'playing';
  room.results = null;
  room.endsAt = Date.now() + room.settings.duration * 60000;
  clearTimeout(room.timer);
  room.timer = setTimeout(() => endGame(room), room.settings.duration * 60000);
  broadcastRoom(room);
}

function endGame(room) {
  if (room.phase !== 'playing') return;
  clearTimeout(room.timer);
  room.phase = 'ended';
  const ranking = [...room.players.values()]
    .map((p) => ({ username: p.username, avatar: p.avatar, color: p.color, score: room.counts[p.username] || 0 }))
    .sort((x, y) => y.score - x.score);
  room.results = { ranking, total: room.area.count };
  ranking.forEach((r, i) => {
    const u = db.users[r.username.toLowerCase()];
    if (!u) return;
    u.games = (u.games || 0) + 1;
    if (i === 0 && r.score > 0) u.wins = (u.wins || 0) + 1;
  });
  save();
  for (const p of room.players.values()) resetTrail(p);
  broadcastRoom(room);
}

function resetBoard(room) {
  room.owners = room.area ? new Array(room.area.inside.length).fill(null) : [];
  room.counts = {};
  room.results = null;
  for (const p of room.players.values()) { resetTrail(p); p.lastCell = -1; }
}

// ---------------------------------------------------------------- area videos
const MAX_VIDEO_BYTES = 200 * 1024 * 1024;
const VIDEO_DIR = path.join(DATA_DIR, 'videos');
// Rooms only live in memory, so videos from before a restart are orphaned.
fs.rmSync(VIDEO_DIR, { recursive: true, force: true });
const VIDEO_TYPES = { 'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov' };

function removeVideo(room) {
  if (room.video) fs.unlink(room.video.file, () => {});
  room.video = null;
}

function deleteRoom(room) {
  clearTimeout(room.timer);
  removeVideo(room);
  rooms.delete(room.code);
}

// Host uploads the video they filmed while recording the area.
app.post('/api/room/:code/video', (req, res) => {
  const u = userOf(bearer(req));
  const room = rooms.get(String(req.params.code).toUpperCase());
  if (!u || !room || room.host !== u.username) return res.status(403).json({ error: 'Only the host can upload' });
  const type = String(req.headers['content-type'] || '').split(';')[0].trim();
  if (!VIDEO_TYPES[type]) return res.status(415).json({ error: 'Unsupported video type' });
  if (Number(req.headers['content-length']) > MAX_VIDEO_BYTES) return res.status(413).json({ error: 'Video is too big (max 200 MB)' });

  fs.mkdirSync(VIDEO_DIR, { recursive: true });
  const file = path.join(VIDEO_DIR, `${room.code}-${Date.now()}.${VIDEO_TYPES[type]}`);
  const out = fs.createWriteStream(file);
  let size = 0, failed = false;
  const fail = (code, msg) => {
    if (failed) return;
    failed = true;
    req.unpipe(out);
    out.destroy();
    fs.unlink(file, () => {});
    if (!res.headersSent) res.status(code).json({ error: msg });
  };
  req.on('data', (chunk) => { size += chunk.length; if (size > MAX_VIDEO_BYTES) fail(413, 'Video is too big (max 200 MB)'); });
  req.on('aborted', () => fail(400, 'Upload cancelled'));
  out.on('error', () => fail(500, 'Could not save video'));
  out.on('finish', () => {
    if (failed) return;
    if (!rooms.has(room.code)) { fs.unlink(file, () => {}); return res.status(410).json({ error: 'Room closed' }); }
    removeVideo(room);
    room.video = { file, type, v: Date.now() };
    broadcastRoom(room);
    res.json({ ok: true });
  });
  req.pipe(out);
});

// Players in the room can watch it (token in the query because <video> can't send headers).
app.get('/api/room/:code/video', (req, res) => {
  const u = userOf(String(req.query.t || ''));
  const room = rooms.get(String(req.params.code).toUpperCase());
  if (!u || !room || !room.video || !room.players.has(u.username)) return res.status(404).end();
  res.type(room.video.type);
  res.sendFile(room.video.file);
});

// ---------------------------------------------------------------- sockets
const server = http.createServer(app);
const io = new Server(server);

io.use((socket, next) => {
  const u = userOf(socket.handshake.auth && socket.handshake.auth.token);
  if (!u) return next(new Error('unauthorized'));
  socket.data.key = u.username.toLowerCase();
  next();
});

io.on('connection', (socket) => {
  const user = () => db.users[socket.data.key];
  let room = null;

  const fail = (cb, msg) => typeof cb === 'function' && cb({ error: msg });
  const ok = (cb, data) => typeof cb === 'function' && cb({ ok: true, ...data });
  const isHost = () => room && room.host === user().username;
  const me = () => room && room.players.get(user().username);

  function leaveCurrent() {
    if (!room) return;
    const p = me();
    if (p) p.sockets.delete(socket.id);
    socket.leave(room.code);
    room = null;
  }

  function joinRoom(r) {
    leaveCurrent();
    const u = user();
    let p = r.players.get(u.username);
    if (!p) {
      if (r.players.size >= MAX_PLAYERS) return 'Room is full';
      p = { username: u.username, avatar: u.avatar, color: pickColor(r, u.avatar.color), sockets: new Set(), pos: null, lastCell: -1 };
      resetTrail(p);
      r.players.set(u.username, p);
      if (r.phase === 'playing') {
        const changes = [];
        giveRandomStart(r, p, changes);
      }
    } else {
      p.avatar = u.avatar;
    }
    p.sockets.add(socket.id);
    r.emptySince = null;
    room = r;
    socket.join(r.code);
    broadcastRoom(r);
    return null;
  }

  socket.on('room:create', (_, cb) => {
    const code = makeCode();
    const r = {
      code, host: user().username, phase: 'lobby', players: new Map(), area: null, owners: [], counts: {},
      settings: { duration: 15, allowSim: false }, endsAt: 0, timer: null, results: null, emptySince: null, video: null,
    };
    rooms.set(code, r);
    joinRoom(r);
    ok(cb, { code });
  });

  socket.on('room:join', ({ code } = {}, cb) => {
    const r = rooms.get(String(code || '').toUpperCase().trim());
    if (!r) return fail(cb, 'No room with that code');
    const err = joinRoom(r);
    if (err) return fail(cb, err);
    ok(cb, { code: r.code });
  });

  socket.on('room:leave', (_, cb) => {
    if (!room) return ok(cb);
    const r = room, name = user().username, p = me();
    leaveCurrent();
    if (p && p.sockets.size === 0) {
      if (r.phase === 'lobby' || r.phase === 'claiming') {
        const changes = [];
        if (r.area) clearLand(r, name, changes);
        delete r.counts[name];
        r.players.delete(name);
      }
      if (r.host === name) {
        const next = [...r.players.values()].find((x) => x.sockets.size > 0 && x.username !== name);
        if (next) r.host = next.username;
      }
    }
    if (r.players.size === 0) deleteRoom(r);
    else broadcastRoom(r);
    ok(cb);
  });

  socket.on('host:settings', (s = {}, cb) => {
    if (!isHost()) return fail(cb, 'Only the host can do that');
    if (room.phase === 'playing') return fail(cb, 'Game already running');
    const d = Number(s.duration);
    if (Number.isFinite(d)) room.settings.duration = Math.min(240, Math.max(1, Math.round(d)));
    if (typeof s.allowSim === 'boolean') room.settings.allowSim = s.allowSim;
    broadcastRoom(room);
    ok(cb);
  });

  socket.on('host:area', ({ polygon, cellSize } = {}, cb) => {
    if (!isHost()) return fail(cb, 'Only the host can do that');
    if (room.phase !== 'lobby') return fail(cb, 'Go back to setup first');
    if (!Array.isArray(polygon) || polygon.length < 3 || polygon.length > 200) return fail(cb, 'Tap at least 3 corners on the map');
    const poly = [];
    for (const pt of polygon) {
      if (!Array.isArray(pt) || pt.length !== 2) return fail(cb, 'Bad area');
      const [la, ln] = pt.map(Number);
      if (!(Math.abs(la) <= 85 && Math.abs(ln) <= 180)) return fail(cb, 'Bad area');
      poly.push([la, ln]);
    }
    const size = [10, 15, 20, 30, 50, 100].includes(Number(cellSize)) ? Number(cellSize) : 20;
    try { room.area = buildGrid(poly, size); } catch (e) { return fail(cb, e.message); }
    resetBoard(room);
    room.phase = 'claiming';
    broadcastRoom(room);
    ok(cb);
  });

  socket.on('host:phase', ({ phase } = {}, cb) => {
    if (!isHost()) return fail(cb, 'Only the host can do that');
    if (phase === 'playing' && room.phase === 'claiming') startGame(room);
    else if (phase === 'ended' && room.phase === 'playing') endGame(room);
    else if (phase === 'claiming' && room.phase === 'ended') { resetBoard(room); room.phase = 'claiming'; broadcastRoom(room); }
    else if (phase === 'lobby' && room.phase !== 'playing') { room.area = null; resetBoard(room); room.phase = 'lobby'; broadcastRoom(room); }
    else return fail(cb, 'Not allowed right now');
    ok(cb);
  });

  socket.on('pickStart', ({ lat, lng } = {}, cb) => {
    if (!room || room.phase !== 'claiming') return fail(cb, 'Not the claiming phase');
    const idx = cellAt(room.area, Number(lat), Number(lng));
    if (idx < 0 || !room.area.inside[idx]) return fail(cb, 'Pick a spot inside the highlighted area');
    const changes = [];
    if (!giveStart(room, me(), idx, changes)) return fail(cb, 'Too close to someone else’s land');
    emitDelta(room, changes, [], []);
    ok(cb);
  });

  socket.on('pos', ({ lat, lng } = {}) => {
    if (!room || !room.area) return;
    lat = Number(lat); lng = Number(lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
    const p = me();
    if (!p) return;
    p.pos = [lat, lng];
    socket.to(room.code).emit('pos', { username: p.username, pos: p.pos });
    if (room.phase !== 'playing') return;

    const idx = cellAt(room.area, lat, lng);
    if (idx < 0) { p.lastCell = -1; return; }
    if (idx === p.lastCell) return;
    let path = [idx];
    if (p.lastCell >= 0) {
      const line = lineCells(room.area, p.lastCell, idx);
      if (line.length <= MAX_JUMP_CELLS) path = line;
    }
    p.lastCell = idx;
    const changes = [], trailChanged = new Set(), events = [];
    for (const i of path) stepInto(room, p, i, changes, trailChanged, events);
    emitDelta(room, changes, trailChanged, events);
  });

  socket.on('disconnect', () => {
    if (!room) return;
    const r = room;
    leaveCurrent();
    if (![...r.players.values()].some((p) => p.sockets.size)) r.emptySince = Date.now();
    broadcastRoom(r);
  });
});

// Remove rooms nobody has been connected to for 30 minutes.
setInterval(() => {
  for (const r of rooms.values()) {
    if (r.emptySince && Date.now() - r.emptySince > 30 * 60000) deleteRoom(r);
  }
}, 60000);

server.listen(PORT, () => console.log(`Land Grab running on http://localhost:${PORT}`));
