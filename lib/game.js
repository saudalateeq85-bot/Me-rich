// Land Grab game rules. Rooms are plain JSON objects so they can be saved anywhere
// (memory, Postgres). Every function mutates the room and returns what changed.
const crypto = require('crypto');
const Avatar = require('../public/avatar.js');

const MAX_PLAYERS = 12;
const START_RADIUS = 1;          // starting land = (2r+1)^2 cells
const MAX_CELLS = 12000;         // cells inside the play area
const MAX_JUMP_CELLS = 20;       // bigger GPS jumps are treated as teleports (no trail)
const ONLINE_MS = 75 * 1000;     // seen this recently = online
const PALETTE = Avatar.OPTIONS.color;
const FLAG_LOCK_MS = 20 * 1000;  // a just-captured flag can't be stolen for this long
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

class GameError extends Error {}
const fail = (msg) => { throw new GameError(msg); };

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
  const tooBig = 'Area is too big for this land size — pick bigger squares or a smaller area';
  if (cols * rows > MAX_CELLS * 4) fail(tooBig);
  let inside = '', count = 0;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const la = minLat + ((r + 0.5) * cellSize) / mLat, ln = minLng + ((c + 0.5) * cellSize) / mLng;
    const isIn = pointInPolygon(la, ln, polygon);
    inside += isIn ? '1' : '0';
    if (isIn) count++;
  }
  if (count < 25) fail('Area is too small — make it bigger or use smaller land squares');
  if (count > MAX_CELLS) fail(tooBig);
  return { polygon, cellSize, minLat, minLng, mLat, mLng, cols, rows, inside, count };
}

const isInside = (area, i) => area.inside.charCodeAt(i) === 49; // '1'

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

// ---------------------------------------------------------------- helpers
const randomCode = (n) => Array.from({ length: n }, () => CODE_CHARS[crypto.randomInt(CODE_CHARS.length)]).join('');
function makeCode() { return randomCode(5); }

const newDelta = () => ({ changes: [], trails: new Set(), events: [], roomChanged: false, boardChanged: false, results: null });

function nameOfSlot(room, slot) {
  if (!slot) return null;
  for (const p of Object.values(room.players)) if (p.slot === slot) return p.username;
  return null;
}

function setOwner(room, idx, username, d) {
  const prevSlot = room.owners[idx];
  const slot = username ? room.players[username].slot : 0;
  if (prevSlot === slot) return;
  const prev = nameOfSlot(room, prevSlot);
  if (prev) room.counts[prev]--;
  if (username) room.counts[username] = (room.counts[username] || 0) + 1;
  room.owners[idx] = slot;
  d.changes.push([idx, username || null]);
}

function clearLand(room, username, d) {
  const slot = room.players[username] && room.players[username].slot;
  if (!slot) return;
  room.owners.forEach((s, i) => { if (s === slot) setOwner(room, i, null, d); });
}

function pickColor(room, preferred) {
  const used = new Set(Object.values(room.players).map((p) => p.color));
  if (!used.has(preferred)) return preferred;
  return PALETTE.find((c) => !used.has(c)) || preferred;
}

function resetTrail(p) { p.trail = []; }

function resetBoard(room) {
  room.owners = room.area ? new Array(room.area.cols * room.area.rows).fill(0) : [];
  room.counts = {};
  room.results = null;
  room.boardVersion = (room.boardVersion || 0) + 1;
  for (const p of Object.values(room.players)) { resetTrail(p); p.lastCell = -1; }
  for (const f of room.flags || []) { f.owner = null; f.lockedUntil = 0; f.captures = 0; }
}

function giveStart(room, p, idx, d) {
  const a = room.area, c0 = idx % a.cols, r0 = Math.floor(idx / a.cols), mySlot = p.slot;
  const cells = [];
  for (let dr = -START_RADIUS; dr <= START_RADIUS; dr++) for (let dc = -START_RADIUS; dc <= START_RADIUS; dc++) {
    const r = r0 + dr, c = c0 + dc;
    if (r < 0 || c < 0 || r >= a.rows || c >= a.cols) continue;
    const i = r * a.cols + c;
    if (!isInside(a, i)) continue;
    if (room.owners[i] && room.owners[i] !== mySlot) return false;
    cells.push(i);
  }
  if (!cells.length) return false;
  clearLand(room, p.username, d);
  for (const i of cells) setOwner(room, i, p.username, d);
  return true;
}

function giveRandomStart(room, p, d) {
  const a = room.area, candidates = [];
  for (let i = 0; i < room.owners.length; i++) if (isInside(a, i) && !room.owners[i]) candidates.push(i);
  for (let tries = 0; tries < 200 && candidates.length; tries++) {
    if (giveStart(room, p, candidates[crypto.randomInt(candidates.length)], d)) return;
  }
}

// ---------------------------------------------------------------- capture
function closeLoop(room, p, d) {
  const a = room.area, me = p.username, mySlot = p.slot, W = a.cols + 2, H = a.rows + 2;
  const pad = (i) => (Math.floor(i / a.cols) + 1) * W + (i % a.cols) + 1;
  const blocked = new Uint8Array(W * H);
  for (let i = 0; i < room.owners.length; i++) if (room.owners[i] === mySlot) blocked[pad(i)] = 1;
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
    if (!isInside(a, i) || seen[pad(i)] || room.owners[i] === mySlot) continue;
    const prev = nameOfSlot(room, room.owners[i]);
    if (prev) stolen[prev] = (stolen[prev] || 0) + 1;
    setOwner(room, i, me, d);
    gained++;
  }
  resetTrail(p);
  d.trails.add(me);
  if (gained) {
    const steals = Object.entries(stolen).map(([v, n]) => `${n} from ${v}`).join(', ');
    d.events.push({ type: 'capture', who: me, text: `${me} captured ${gained} cells${steals ? ` (stole ${steals})` : ''}!` });
  }
}

function stepInto(room, p, idx, d) {
  if (!isInside(room.area, idx)) return;
  for (const o of Object.values(room.players)) {
    if (o !== p && o.trail.includes(idx)) {
      resetTrail(o);
      d.trails.add(o.username);
      d.events.push({ type: 'cut', who: p.username, text: `✂️ ${p.username} cut ${o.username}'s trail!` });
    }
  }
  if (room.owners[idx] === p.slot) {
    if (p.trail.length) closeLoop(room, p, d);
  } else if (!room.counts[p.username] && !p.trail.length) {
    setOwner(room, idx, p.username, d); // lost everything: re-seed on the spot
  } else if (!p.trail.includes(idx)) {
    p.trail.push(idx);
    d.trails.add(p.username);
  }
}

// ---------------------------------------------------------------- phases
function startGame(room, d, now) {
  for (const p of Object.values(room.players)) {
    if (room.mode !== 'qr' && !room.counts[p.username]) giveRandomStart(room, p, d);
    resetTrail(p);
    p.lastCell = -1;
  }
  room.phase = 'playing';
  room.results = null;
  room.endsAt = now + room.settings.duration * 60000;
  room.boardVersion++;
  d.roomChanged = d.boardChanged = true;
}

function endGame(room, d) {
  if (room.phase !== 'playing') return;
  room.phase = 'ended';
  const ranking = Object.values(room.players)
    .map((p) => ({ username: p.username, avatar: p.avatar, color: p.color, score: room.counts[p.username] || 0 }))
    .sort((x, y) => y.score - x.score);
  room.results = { ranking, total: room.mode === 'qr' ? room.flags.length : room.area.count };
  for (const p of Object.values(room.players)) resetTrail(p);
  d.roomChanged = true;
  d.results = ranking; // caller updates win/game stats
}

// ---------------------------------------------------------------- actions
function createRoom(code, user, now) {
  const room = {
    code, host: user.username, phase: 'lobby', players: {}, nextSlot: 1, area: null, owners: [], counts: {},
    settings: { duration: 15, allowSim: false }, endsAt: 0, results: null, video: null, boardVersion: 1,
    mode: 'gps', flags: [],
    createdAt: now, updatedAt: now,
  };
  joinRoom(room, user, now);
  return room;
}

function joinRoom(room, user, now) {
  const d = newDelta();
  let p = room.players[user.username];
  if (!p) {
    if (Object.keys(room.players).length >= MAX_PLAYERS) fail('Room is full');
    p = { username: user.username, avatar: user.avatar, color: pickColor(room, user.avatar.color), slot: room.nextSlot++,
          trail: [], lastCell: -1, pos: null, lastSeen: now };
    room.players[user.username] = p;
    if (room.phase === 'playing' && room.mode !== 'qr') giveRandomStart(room, p, d);
  } else {
    p.avatar = user.avatar;
    p.lastSeen = now;
  }
  d.roomChanged = true;
  return d;
}

function leaveRoom(room, username) {
  const d = newDelta();
  const p = room.players[username];
  if (!p) return d;
  if (room.phase === 'lobby' || room.phase === 'claiming') {
    if (room.area) clearLand(room, username, d);
    delete room.counts[username];
    delete room.players[username];
  } else {
    p.lastSeen = 0;
  }
  if (room.host === username) {
    const next = Object.values(room.players).filter((x) => x.username !== username).sort((a, b) => b.lastSeen - a.lastSeen)[0];
    if (next) room.host = next.username;
  }
  d.roomChanged = true;
  return d;
}

function requireHost(room, user) { if (room.host !== user.username) fail('Only the host can do that'); }
function requirePlayer(room, user) {
  const p = room.players[user.username];
  if (!p) fail('You are not in this room');
  return p;
}

function setSettings(room, user, s) {
  requireHost(room, user);
  if (room.phase === 'playing') fail('Game already running');
  const dur = Number(s.duration);
  if (Number.isFinite(dur)) room.settings.duration = Math.min(240, Math.max(1, Math.round(dur)));
  if (typeof s.allowSim === 'boolean') room.settings.allowSim = s.allowSim;
  const d = newDelta();
  d.roomChanged = true;
  return d;
}

function setArea(room, user, polygon, cellSize) {
  requireHost(room, user);
  if (room.phase !== 'lobby') fail('Go back to setup first');
  if (!Array.isArray(polygon) || polygon.length < 3 || polygon.length > 200) fail('Tap at least 3 corners on the map');
  const poly = polygon.map((pt) => {
    if (!Array.isArray(pt) || pt.length !== 2) fail('Bad area');
    const [la, ln] = pt.map(Number);
    if (!(Math.abs(la) <= 85 && Math.abs(ln) <= 180)) fail('Bad area');
    return [la, ln];
  });
  const size = [10, 15, 20, 30, 50, 100].includes(Number(cellSize)) ? Number(cellSize) : 20;
  room.area = buildGrid(poly, size);
  room.mode = 'gps';
  room.flags = [];
  resetBoard(room);
  room.phase = 'claiming';
  const d = newDelta();
  d.roomChanged = d.boardChanged = true;
  return d;
}

function setPhase(room, user, phase, now) {
  requireHost(room, user);
  const d = newDelta();
  if (phase === 'playing' && room.phase === 'claiming') startGame(room, d, now);
  else if (phase === 'ended' && room.phase === 'playing') endGame(room, d);
  else if (phase === 'claiming' && room.phase === 'ended') { resetBoard(room); room.phase = 'claiming'; d.roomChanged = d.boardChanged = true; }
  else if (phase === 'lobby' && room.phase !== 'playing') { room.area = null; room.flags = []; resetBoard(room); room.phase = 'lobby'; d.roomChanged = d.boardChanged = true; }
  else fail('Not allowed right now');
  return d;
}

function pickStart(room, user, lat, lng) {
  if (room.phase !== 'claiming') fail('Not the claiming phase');
  const p = requirePlayer(room, user);
  const idx = cellAt(room.area, Number(lat), Number(lng));
  if (idx < 0 || !isInside(room.area, idx)) fail('Pick a spot inside the highlighted area');
  const d = newDelta();
  if (!giveStart(room, p, idx, d)) fail('Too close to someone else’s land');
  return d;
}

function move(room, user, lat, lng, now) {
  const d = newDelta();
  lat = Number(lat); lng = Number(lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return d;
  const p = requirePlayer(room, user);
  p.pos = [lat, lng];
  p.lastSeen = now;
  if (room.phase !== 'playing' || !room.area) return d;
  const idx = cellAt(room.area, lat, lng);
  if (idx < 0) { p.lastCell = -1; return d; }
  if (idx === p.lastCell) return d;
  let path = [idx];
  if (p.lastCell >= 0) {
    const line = lineCells(room.area, p.lastCell, idx);
    if (line.length <= MAX_JUMP_CELLS) path = line;
  }
  p.lastCell = idx;
  for (const i of path) stepInto(room, p, i, d);
  return d;
}

// End the game once its time is up (called on every request — serverless has no timers).
function tick(room, now) {
  const d = newDelta();
  if (room.phase === 'playing' && now >= room.endsAt) endGame(room, d);
  return d;
}

function setVideo(room, user, url) {
  requireHost(room, user);
  room.video = { url, v: Date.now() };
  const d = newDelta();
  d.roomChanged = true;
  return d;
}

// ---------------------------------------------------------------- QR-code flag mode
// The host prints one QR code per flag and hides them; players scan them to capture.
function setMode(room, user, mode) {
  requireHost(room, user);
  if (room.phase !== 'lobby') fail('Go back to setup first');
  if (mode !== 'gps' && mode !== 'qr') fail('Unknown mode');
  room.mode = mode;
  const d = newDelta();
  d.roomChanged = true;
  return d;
}

const cleanName = (name, fallback) => {
  const n = String(name || '').replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, 24);
  return n || fallback;
};

function setFlags(room, user, count) {
  requireHost(room, user);
  if (room.phase !== 'lobby') fail('Go back to setup first');
  count = Math.round(Number(count));
  if (!(count >= 2 && count <= 40)) fail('Pick between 2 and 40 flags');
  room.mode = 'qr';
  room.area = null;
  const used = new Set();
  room.flags = Array.from({ length: count }, (_, i) => {
    let secret;
    do secret = randomCode(6); while (used.has(secret));
    used.add(secret);
    return { id: i + 1, name: `Flag ${i + 1}`, secret, owner: null, lockedUntil: 0, captures: 0 };
  });
  resetBoard(room);
  room.phase = 'claiming';
  const d = newDelta();
  d.roomChanged = d.boardChanged = true;
  return d;
}

function renameFlag(room, user, id, name) {
  requireHost(room, user);
  if (room.phase === 'playing') fail('Rename flags before the game starts');
  const f = (room.flags || []).find((x) => x.id === Number(id));
  if (!f) fail('No such flag');
  f.name = cleanName(name, `Flag ${f.id}`);
  const d = newDelta();
  d.roomChanged = true;
  return d;
}

// token is "ROOMCODE-SECRET" (from the QR code) or just the 6-letter SECRET (typed in).
function scanFlag(room, user, token, now) {
  if (room.mode !== 'qr') fail('This room isn’t using QR flags');
  const p = requirePlayer(room, user);
  p.lastSeen = now;
  const raw = String(token || '').toUpperCase().trim();
  const m = /^(?:([A-Z0-9]{5})-)?([A-Z0-9]{6})$/.exec(raw);
  if (!m) fail('That isn’t a Land Grab flag code');
  if (m[1] && m[1] !== room.code) fail('That flag is from a different game');
  const f = room.flags.find((x) => x.secret === m[2]);
  if (!f) fail('That flag isn’t in this game');
  if (room.phase !== 'playing') fail(room.phase === 'ended' ? 'The game is over' : 'The game hasn’t started yet');
  const d = newDelta();
  const result = { flag: f.id, name: f.name };
  if (f.owner === p.username) return { d, result: { ...result, status: 'mine' } };
  if (f.owner && f.lockedUntil > now) {
    return { d, result: { ...result, status: 'locked', seconds: Math.ceil((f.lockedUntil - now) / 1000), owner: f.owner } };
  }
  const prev = f.owner;
  if (prev && room.counts[prev]) room.counts[prev]--;
  room.counts[p.username] = (room.counts[p.username] || 0) + 1;
  f.owner = p.username;
  f.lockedUntil = now + FLAG_LOCK_MS;
  f.captures++;
  d.roomChanged = true;
  d.events.push({ type: prev ? 'steal' : 'capture', who: p.username,
    text: prev ? `⚔️ ${p.username} stole ${f.name} from ${prev}!` : `🚩 ${p.username} captured ${f.name}!` });
  return { d, result: { ...result, status: prev ? 'stolen' : 'captured', from: prev } };
}

const flagSecrets = (room) => (room.flags || []).map((f) => ({ id: f.id, name: f.name, secret: f.secret }));

// ---------------------------------------------------------------- views
function publicRoom(room, { full = true, now = Date.now() } = {}) {
  const a = room.area;
  const out = {
    full, code: room.code, host: room.host, phase: room.phase, settings: room.settings, now,
    remaining: room.phase === 'playing' ? Math.max(0, room.endsAt - now) : null,
    boardVersion: room.boardVersion, results: room.results || null, video: room.video || null,
    mode: room.mode || 'gps',
    flags: (room.flags || []).map((f) => ({ id: f.id, name: f.name, owner: f.owner, lockedFor: Math.max(0, f.lockedUntil - now), captures: f.captures })),
    players: Object.values(room.players).map((p) => ({
      username: p.username, avatar: p.avatar, color: p.color, lastSeen: p.lastSeen,
      connected: now - p.lastSeen < ONLINE_MS, score: room.counts[p.username] || 0, trail: p.trail, pos: p.pos,
    })),
    area: a && { polygon: a.polygon, cellSize: a.cellSize, minLat: a.minLat, minLng: a.minLng, mLat: a.mLat,
                 mLng: a.mLng, cols: a.cols, rows: a.rows, count: a.count },
  };
  if (full) {
    if (a) out.area.inside = a.inside;
    const owners = {};
    room.owners.forEach((s, i) => { if (s) owners[i] = nameOfSlot(room, s); });
    out.owners = owners;
  }
  return out;
}

// Turn a delta into the realtime messages everyone in the room should get.
function messagesFor(room, d, now) {
  const msgs = [];
  if (d.roomChanged || d.boardChanged) msgs.push({ event: 'room', payload: publicRoom(room, { full: false, now }) });
  if (d.changes.length) {
    const scores = {};
    for (const p of Object.values(room.players)) scores[p.username] = room.counts[p.username] || 0;
    msgs.push({ event: 'cells', payload: { changes: d.changes, scores, boardVersion: room.boardVersion } });
  }
  for (const u of d.trails) if (room.players[u]) msgs.push({ event: 'trail', payload: { username: u, trail: room.players[u].trail } });
  for (const e of d.events) msgs.push({ event: 'event', payload: e });
  return msgs;
}

const hasChanges = (d) => d.roomChanged || d.boardChanged || d.changes.length || d.trails.size || d.events.length;

module.exports = {
  GameError, makeCode, createRoom, joinRoom, leaveRoom, setSettings, setArea, setPhase, pickStart, move, tick, setVideo,
  setMode, setFlags, renameFlag, scanFlag, flagSecrets,
  publicRoom, messagesFor, hasChanges, newDelta, buildGrid, cellAt, ONLINE_MS,
};
