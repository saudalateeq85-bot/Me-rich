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
const TEAMS = { red: { name: 'Red team', color: '#e63946' }, blue: { name: 'Blue team', color: '#3a86ff' } };
const POWERUP_TYPES = ['shield', 'bomb', 'paint', 'ghost'];
const PAINT_MS = 20 * 1000;          // 🖌️ every square you walk on becomes yours
const GHOST_MS = 45 * 1000;          // 👻 your trail is hidden and can't be cut
const COMBO_MS = 45 * 1000;          // captures this close together build a combo
const MAX_BOTS = 5;
const BOT_NAMES = ['Falcon', 'Rocket', 'Tiger', 'Comet', 'Blaze', 'Shadow', 'Storm', 'Panda'];
// Quick rounds speed everything up.
const timing = (room) => (room.settings.quick
  ? { powerup: 20000, zoneFirst: 30000, zoneEvery: 50000, botSpeed: 5 }      // m/s
  : { powerup: POWERUP_EVERY_MS, zoneFirst: ZONE_FIRST_MS, zoneEvery: ZONE_EVERY_MS, botSpeed: 3.5 });
const POWERUP_EVERY_MS = 45 * 1000;   // a new power-up box appears this often…
const POWERUP_MAX = 3;                // …up to this many on the map at once
const SHIELD_MS = 60 * 1000;
const BOMB_RADIUS = 2;                // 5×5 squares
const MAX_CORNERS = 500;
const ZONE_FIRST_MS = 60 * 1000;      // 👑 first crown zone appears a minute into the game…
const ZONE_EVERY_MS = 120 * 1000;     // …then a new one this long after the last one ends
const ZONE_LIFE_MS = 90 * 1000;       // each zone lasts this long
const ZONE_HOLD_MS = 10 * 1000;       // stand inside this long to win it
const ZONE_RADIUS = 1;                // 3×3 squares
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

const newStats = () => ({ captures: 0, steals: 0, bestLoop: 0, cuts: 0, powerups: 0, distance: 0, zones: 0, bestCombo: 0 });
const ghosted = (p, now) => !!(p && p.ghostUntil > now);
const painting = (p, now) => !!(p && p.paintUntil > now);

// In team games, teammates share land: they can't steal from or cut each other.
function friends(room, a, b) {
  if (!a || !b) return false;
  if (a === b) return true;
  return !!(room.settings.teams && a.team && a.team === b.team);
}
const playerBySlot = (room, slot) => (slot ? Object.values(room.players).find((p) => p.slot === slot) || null : null);
const shielded = (p, now) => !!(p && p.shieldUntil > now);

function teamCounts(room) {
  const t = { red: 0, blue: 0 };
  for (const p of Object.values(room.players)) if (p.team) t[p.team] += room.counts[p.username] || 0;
  return t;
}

function smallerTeam(room, except) {
  const n = { red: 0, blue: 0 };
  for (const p of Object.values(room.players)) if (p !== except && p.team) n[p.team]++;
  return n.blue < n.red ? 'blue' : 'red';
}

// Team games paint everyone in their team's color; solo games use each player's own color.
function applyTeamColors(room) {
  for (const p of Object.values(room.players)) {
    p.personalColor ||= p.color;
    if (room.settings.teams) {
      if (!p.team) p.team = smallerTeam(room, p);
      p.color = TEAMS[p.team].color;
    } else {
      p.color = p.personalColor;
    }
  }
}

function resetBoard(room) {
  room.owners = room.area ? new Array(room.area.cols * room.area.rows).fill(0) : [];
  room.counts = {};
  room.results = null;
  room.boardVersion = (room.boardVersion || 0) + 1;
  room.powerups = [];
  for (const p of Object.values(room.players)) { resetTrail(p); p.lastCell = -1; p.shieldUntil = 0; p.stats = newStats(); }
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
  const a = room.area, me = p.username, W = a.cols + 2, H = a.rows + 2, now = d.now || Date.now();
  const pad = (i) => (Math.floor(i / a.cols) + 1) * W + (i % a.cols) + 1;
  const slotInfo = new Map(); // slot -> { friend, safe }
  for (const o of Object.values(room.players)) slotInfo.set(o.slot, { friend: friends(room, p, o), safe: !friends(room, p, o) && shielded(o, now) });
  const blocked = new Uint8Array(W * H);
  for (let i = 0; i < room.owners.length; i++) {
    const info = slotInfo.get(room.owners[i]);
    if (info && info.friend) blocked[pad(i)] = 1;
  }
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
  let protectedCells = 0;
  for (let i = 0; i < room.owners.length; i++) {
    if (!isInside(a, i) || seen[pad(i)]) continue;
    const info = slotInfo.get(room.owners[i]);
    if (info && info.friend) continue;
    if (info && info.safe) { protectedCells++; continue; } // 🛡️ shielded land can't be taken
    const prev = nameOfSlot(room, room.owners[i]);
    if (prev) stolen[prev] = (stolen[prev] || 0) + 1;
    setOwner(room, i, me, d);
    gained++;
  }
  resetTrail(p);
  d.trails.add(me);
  p.stats ||= newStats();
  p.stats.captures += gained;
  p.stats.steals += Object.values(stolen).reduce((x, y) => x + y, 0);
  p.stats.bestLoop = Math.max(p.stats.bestLoop, gained);
  if (protectedCells) d.events.push({ type: 'shielded', who: me, text: `🛡️ ${protectedCells} squares were protected by a shield!` });
  if (gained) addCombo(room, p, d, now);
  if (gained) {
    const steals = Object.entries(stolen).map(([v, n]) => `${n} from ${v}`).join(', ');
    d.events.push({ type: 'capture', who: me, cells: gained, victims: Object.keys(stolen), text: `${me} captured ${gained} cells${steals ? ` (stole ${steals})` : ''}!` });
  }
}

function stepInto(room, p, idx, d) {
  if (!isInside(room.area, idx)) return;
  const now = d.now || Date.now();
  for (const o of Object.values(room.players)) {
    if (!friends(room, p, o) && !shielded(o, now) && !ghosted(o, now) && o.trail.includes(idx)) {
      resetTrail(o);
      d.trails.add(o.username);
      (p.stats ||= newStats()).cuts++;
      d.events.push({ type: 'cut', who: p.username, victim: o.username, text: `✂️ ${p.username} cut ${o.username}'s trail!` });
    }
  }
  collectPowerup(room, p, idx, d);
  if (painting(p, now)) {
    // 🖌️ Paint brush: the square becomes yours right away (not teammates' or shielded land).
    const owner = playerBySlot(room, room.owners[idx]);
    if (owner !== p && !(owner && (friends(room, p, owner) || shielded(owner, now)))) {
      if (owner) (p.stats ||= newStats()).steals++;
      setOwner(room, idx, p.username, d);
      (p.stats ||= newStats()).captures++;
    }
    if (p.trail.length && room.owners[idx] === p.slot) closeLoop(room, p, d);
    return;
  }
  if (friends(room, p, playerBySlot(room, room.owners[idx]))) {
    if (p.trail.length) closeLoop(room, p, d);
  } else if (!room.counts[p.username] && !p.trail.length) {
    setOwner(room, idx, p.username, d); // lost everything: re-seed on the spot
  } else if (!p.trail.includes(idx)) {
    p.trail.push(idx);
    d.trails.add(p.username);
  }
}

// 🔥 Back-to-back captures build a combo.
function addCombo(room, p, d, now) {
  p.combo = now - (p.lastCaptureAt || 0) < COMBO_MS ? (p.combo || 1) + 1 : 1;
  p.lastCaptureAt = now;
  (p.stats ||= newStats()).bestCombo = Math.max(p.stats.bestCombo || 0, p.combo);
  if (p.combo >= 3) d.events.push({ type: 'combo', who: p.username, n: p.combo, text: `🔥 ${p.username} COMBO x${p.combo}!` });
}

// ---------------------------------------------------------------- power-ups (GPS games)
function spawnPowerups(room, d, now) {
  if (room.mode === 'qr' || !room.area || room.phase !== 'playing' || !room.settings.powerups) return;
  room.powerups ||= [];
  if (now < (room.nextPowerupAt || 0) || room.powerups.length >= POWERUP_MAX) return;
  room.nextPowerupAt = now + timing(room).powerup;
  const taken = new Set(room.powerups.map((x) => x.idx));
  for (let tries = 0; tries < 50; tries++) {
    const idx = crypto.randomInt(room.owners.length);
    if (!isInside(room.area, idx) || taken.has(idx)) continue;
    const type = POWERUP_TYPES[crypto.randomInt(POWERUP_TYPES.length)];
    room.powerups.push({ id: randomCode(6), idx, type });
    d.roomChanged = true;
    d.events.push({ type: 'powerup-spawn', text: {
      shield: '🛡️ A shield appeared on the map!', bomb: '💣 A land bomb appeared on the map!',
      paint: '🖌️ A paint brush appeared on the map!', ghost: '👻 A ghost potion appeared on the map!' }[type] });
    return;
  }
}

function collectPowerup(room, p, idx, d) {
  const list = room.powerups || [];
  const k = list.findIndex((x) => x.idx === idx);
  if (k < 0) return;
  const [pu] = list.splice(k, 1);
  const now = d.now || Date.now();
  (p.stats ||= newStats()).powerups++;
  d.roomChanged = true;
  if (pu.type === 'shield') {
    p.shieldUntil = now + SHIELD_MS;
    d.events.push({ type: 'powerup', who: p.username, power: 'shield', text: `🛡️ ${p.username} got a shield — their land and trail are safe for 60s!` });
    return;
  }
  if (pu.type === 'paint') {
    p.paintUntil = now + PAINT_MS;
    d.events.push({ type: 'powerup', who: p.username, power: 'paint', text: `🖌️ ${p.username} got a paint brush — every square they step on is theirs for 20s!` });
    return;
  }
  if (pu.type === 'ghost') {
    p.ghostUntil = now + GHOST_MS;
    d.events.push({ type: 'powerup', who: p.username, power: 'ghost', text: `👻 ${p.username} turned into a ghost — their trail is invisible for 45s!` });
    return;
  }
  // 💣 Land bomb: claim a 5×5 block around the box (not teammates' or shielded land).
  const a = room.area, c0 = idx % a.cols, r0 = Math.floor(idx / a.cols);
  let got = 0;
  for (let dr = -BOMB_RADIUS; dr <= BOMB_RADIUS; dr++) for (let dc = -BOMB_RADIUS; dc <= BOMB_RADIUS; dc++) {
    const r = r0 + dr, c = c0 + dc;
    if (r < 0 || c < 0 || r >= a.rows || c >= a.cols) continue;
    const i = r * a.cols + c;
    if (!isInside(a, i)) continue;
    const owner = playerBySlot(room, room.owners[i]);
    if (owner && (friends(room, p, owner) || shielded(owner, now))) continue;
    if (owner) p.stats.steals++;
    setOwner(room, i, p.username, d);
    got++;
  }
  p.stats.captures += got;
  d.events.push({ type: 'powerup', who: p.username, power: 'bomb', cells: got, text: `💣 ${p.username} used a land bomb and grabbed ${got} squares!` });
}

// ---------------------------------------------------------------- 🤖 bots (GPS games)
// Bots run from their land, loop back to capture, and sometimes hunt a player's trail.
function setBots(room, user, count, now) {
  requireHost(room, user);
  if (room.mode === 'qr') fail('Bots only play GPS games');
  if (room.phase !== 'lobby' && room.phase !== 'claiming') fail('Add bots before the game starts');
  count = Math.max(0, Math.min(MAX_BOTS, Math.round(Number(count) || 0)));
  const d = newDelta();
  const bots = Object.values(room.players).filter((p) => p.isBot);
  for (const b of bots.slice(count)) { if (room.area) clearLand(room, b.username, d); delete room.counts[b.username]; delete room.players[b.username]; }
  let have = Math.min(bots.length, count);
  const used = new Set(Object.keys(room.players));
  for (const name of BOT_NAMES) {
    if (have >= count) break;
    const username = `${name} Bot`;
    if (used.has(username)) continue;
    if (Object.keys(room.players).length >= MAX_PLAYERS) fail('Room is full');
    const avatar = Avatar.random((k, v) => k !== 'pet' || v === 'none');
    avatar.hat = ['cap', 'headphones', 'beanie', 'party'][crypto.randomInt(4)];
    room.players[username] = { username, avatar, color: pickColor(room, avatar.color), slot: room.nextSlot++, isBot: true,
      trail: [], lastCell: -1, pos: null, lastSeen: now, team: null, shieldUntil: 0, stats: newStats(), bot: { mode: 'home', target: -1, nextAt: 0 } };
    have++;
  }
  applyTeamColors(room);
  room.boardVersion++;
  d.roomChanged = d.boardChanged = true;
  return d;
}

function cellCenterLL(area, idx) {
  const r = Math.floor(idx / area.cols), c = idx % area.cols;
  return [area.minLat + ((r + 0.5) * area.cellSize) / area.mLat, area.minLng + ((c + 0.5) * area.cellSize) / area.mLng];
}

function pickBotTarget(room, b) {
  const a = room.area, cur = b.lastCell >= 0 ? b.lastCell : room.owners.findIndex((s) => s === b.slot);
  if (cur < 0) return -1;
  // Sometimes go hunting: aim for a player's trail to cut it.
  const prey = Object.values(room.players).filter((o) => !o.isBot && o.trail.length && !friends(room, b, o));
  if (prey.length && Math.random() < 0.35) {
    const o = prey[crypto.randomInt(prey.length)];
    return o.trail[crypto.randomInt(o.trail.length)];
  }
  const r0 = Math.floor(cur / a.cols), c0 = cur % a.cols;
  for (let tries = 0; tries < 40; tries++) {
    const dist = 3 + crypto.randomInt(5);
    const r = r0 + crypto.randomInt(2 * dist + 1) - dist, c = c0 + crypto.randomInt(2 * dist + 1) - dist;
    if (r < 0 || c < 0 || r >= a.rows || c >= a.cols) continue;
    const i = r * a.cols + c;
    if (isInside(a, i) && room.owners[i] !== b.slot) return i;
  }
  return -1;
}

function nearestOwn(room, b) {
  const a = room.area, cur = b.lastCell;
  let best = -1, bd = Infinity;
  for (let i = 0; i < room.owners.length; i++) {
    if (room.owners[i] !== b.slot) continue;
    const d = Math.abs(Math.floor(i / a.cols) - Math.floor(cur / a.cols)) + Math.abs((i % a.cols) - (cur % a.cols));
    if (d < bd) { bd = d; best = i; }
  }
  return best;
}

function runBots(room, d, now) {
  if (room.mode === 'qr' || !room.area || room.phase !== 'playing') return;
  const a = room.area, stepMs = Math.round((a.cellSize / timing(room).botSpeed) * 1000); // bots jog, they don't sprint
  for (const b of Object.values(room.players)) {
    if (!b.isBot) continue;
    b.lastSeen = now;
    b.bot ||= { mode: 'home', target: -1, nextAt: now };
    let steps = 0;
    while (now >= b.bot.nextAt && steps < 6) { // catch up a little after a quiet spell, never teleport
      b.bot.nextAt = Math.max(b.bot.nextAt, now - stepMs * 6) + stepMs + crypto.randomInt(400);
      steps++;
      if (b.lastCell < 0) { b.lastCell = room.owners.findIndex((s) => s === b.slot); if (b.lastCell < 0) giveRandomStart(room, b, d); b.lastCell = room.owners.findIndex((s) => s === b.slot); }
      if (b.lastCell < 0) break;
      // Decide where to go.
      if (b.bot.target < 0 || b.bot.target === b.lastCell) {
        if (b.bot.mode === 'out') { b.bot.mode = 'home'; b.bot.target = nearestOwn(room, b); }
        else { b.bot.mode = 'out'; b.bot.target = pickBotTarget(room, b); }
        if (b.bot.target < 0) continue;
      }
      if (b.bot.mode === 'out' && b.trail.length >= 14) { b.bot.mode = 'home'; b.bot.target = nearestOwn(room, b); }
      // One step toward the target (a little wobbly, like a person).
      const r = Math.floor(b.lastCell / a.cols), c = b.lastCell % a.cols;
      const tr = Math.floor(b.bot.target / a.cols), tc = b.bot.target % a.cols;
      let nr = r, nc = c;
      const goRow = tr !== r && (tc === c || Math.random() < Math.abs(tr - r) / (Math.abs(tr - r) + Math.abs(tc - c)));
      if (goRow) nr += Math.sign(tr - r); else nc += Math.sign(tc - c);
      const next = nr * a.cols + nc;
      if (next === b.lastCell) { b.bot.target = -1; continue; }
      const from = cellCenterLL(a, b.lastCell), to = cellCenterLL(a, next);
      (b.stats ||= newStats()).distance += metersBetween(from, to);
      b.lastCell = next;
      b.pos = to;
      stepInto(room, b, next, d);
      holdZone(room, b, next, d, now);
      if (b.bot.mode === 'home' && room.owners[next] === b.slot) b.bot.target = -1; // home: plan the next run
      d.roomChanged = true;
    }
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
  room.powerups = [];
  room.nextPowerupAt = now + (room.settings.quick ? 8000 : 20000);
  room.zone = null;
  room.nextZoneAt = now + timing(room).zoneFirst;
  for (const p of Object.values(room.players)) {
    Object.assign(p, { stats: newStats(), shieldUntil: 0, paintUntil: 0, ghostUntil: 0, lastPos: null, zoneSeen: 0, combo: 0, lastCaptureAt: 0 });
    if (p.isBot) p.bot = { mode: 'home', target: -1, nextAt: now + 3000 };
  }
  room.boardVersion++;
  d.roomChanged = d.boardChanged = true;
}

function endGame(room, d) {
  if (room.phase !== 'playing') return;
  room.phase = 'ended';
  const ranking = Object.values(room.players)
    .map((p) => ({ username: p.username, avatar: p.avatar, color: p.color, team: room.settings.teams ? p.team : null,
                   score: room.counts[p.username] || 0, stats: p.stats || newStats() }))
    .sort((x, y) => y.score - x.score);
  let teams = null;
  if (room.settings.teams) {
    const tc = teamCounts(room);
    teams = Object.entries(TEAMS).map(([id, t]) => ({ id, name: t.name, color: t.color, score: tc[id],
      members: ranking.filter((r) => r.team === id).map((r) => r.username) })).sort((x, y) => y.score - x.score);
  }
  const winnerTeam = teams && teams[0].score > teams[1].score ? teams[0].id : null;
  for (const r of ranking) {
    r.won = teams ? r.team === winnerTeam : r === ranking[0] && r.score > 0 && (!ranking[1] || ranking[1].score < r.score);
  }
  const total = room.mode === 'qr' ? room.flags.reduce((n, f) => n + (f.value || 1), 0) : room.area.count;
  room.results = { ranking, teams, total, mode: room.mode, gameId: `${room.code}-${room.boardVersion}`, endedAt: Date.now() };
  room.powerups = [];
  room.zone = null;
  for (const p of Object.values(room.players)) resetTrail(p);
  d.roomChanged = true;
  d.results = room.results; // caller updates each player's profile (wins, XP, badges)
}

// ---------------------------------------------------------------- actions
function createRoom(code, user, now) {
  const room = {
    code, host: user.username, phase: 'lobby', players: {}, nextSlot: 1, area: null, owners: [], counts: {},
    settings: { duration: 15, allowSim: false, teams: false, powerups: true, chat: true },
    endsAt: 0, results: null, video: null, boardVersion: 1, mode: 'gps', flags: [], powerups: [],
    createdAt: now, updatedAt: now,
  };
  joinRoom(room, user, now);
  return room;
}

function joinRoom(room, user, now) {
  const d = newDelta();
  let p = room.players[user.username];
  if (room.watchers) delete room.watchers[user.username]; // a watcher who joins becomes a player
  if (!p) {
    if (Object.keys(room.players).length >= MAX_PLAYERS) fail('Room is full');
    p = { username: user.username, avatar: user.avatar, color: pickColor(room, user.avatar.color), slot: room.nextSlot++,
          trail: [], lastCell: -1, pos: null, lastSeen: now, team: null, shieldUntil: 0, stats: newStats(), xp: user.xp || 0 };
    room.players[user.username] = p;
    applyTeamColors(room);
    if (room.phase === 'playing' && room.mode !== 'qr') giveRandomStart(room, p, d);
  } else {
    p.avatar = user.avatar;
    p.xp = user.xp || 0;
    p.lastSeen = now;
  }
  d.roomChanged = true;
  return d;
}

// Watchers see the map and scores (e.g. on a TV) without playing.
function watchRoom(room, user, now) {
  room.watchers ||= {};
  if (!room.players[user.username]) {
    if (!room.watchers[user.username] && Object.keys(room.watchers).length >= 20) fail('Too many people are watching this room');
    room.watchers[user.username] = now;
  }
  const d = newDelta();
  d.roomChanged = true;
  return d;
}

function leaveRoom(room, username) {
  const d = newDelta();
  if (room.watchers && room.watchers[username]) { delete room.watchers[username]; d.roomChanged = true; }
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
  if (typeof s.powerups === 'boolean') room.settings.powerups = s.powerups;
  if (typeof s.chat === 'boolean') room.settings.chat = s.chat;
  if (typeof s.quick === 'boolean') room.settings.quick = s.quick;
  const d = newDelta();
  if (typeof s.teams === 'boolean' && s.teams !== !!room.settings.teams) {
    room.settings.teams = s.teams;
    if (s.teams) for (const p of Object.values(room.players)) p.team = null; // re-balance
    applyTeamColors(room);
    room.boardVersion++;          // colors changed: everyone repaints the land
    d.boardChanged = true;
  }
  d.roomChanged = true;
  return d;
}

function setTeam(room, user, team) {
  const p = requirePlayer(room, user);
  if (!room.settings.teams) fail('This isn’t a team game');
  if (!TEAMS[team]) fail('Unknown team');
  if (room.phase === 'playing') fail('You can’t switch teams during the game');
  p.team = team;
  applyTeamColors(room);
  room.boardVersion++;
  const d = newDelta();
  d.roomChanged = d.boardChanged = true;
  return d;
}

function setArea(room, user, polygon, cellSize) {
  requireHost(room, user);
  if (room.phase !== 'lobby') fail('Go back to setup first');
  if (!Array.isArray(polygon) || polygon.length < 3) fail('Tap at least 3 corners on the map');
  if (polygon.length > MAX_CORNERS) fail(`Too many corners (the most is ${MAX_CORNERS})`);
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
  else if (phase === 'paused' && room.phase === 'playing') {
    room.phase = 'paused';
    room.pausedLeft = Math.max(0, room.endsAt - now);
    room.pausedAt = now;
    d.roomChanged = true;
    d.events.push({ type: 'pause', text: '⏸️ The host paused the game' });
  } else if (phase === 'playing' && room.phase === 'paused') {
    room.phase = 'playing';
    room.endsAt = now + (room.pausedLeft || 0);
    if (room.zone) room.zone.until += now - (room.pausedAt || now);
    room.nextPowerupAt = Math.max(room.nextPowerupAt || 0, now + 10000);
    for (const p of Object.values(room.players)) { p.lastCell = -1; p.lastPos = null; }
    d.roomChanged = true;
    d.events.push({ type: 'resume', text: '▶️ The game is back on!' });
  } else if (phase === 'ended' && (room.phase === 'playing' || room.phase === 'paused')) { room.phase = 'playing'; endGame(room, d); }
  else if (phase === 'claiming' && room.phase === 'ended') { resetBoard(room); room.phase = 'claiming'; d.roomChanged = d.boardChanged = true; }
  else if (phase === 'lobby' && room.phase !== 'playing' && room.phase !== 'paused') { room.area = null; room.flags = []; resetBoard(room); room.phase = 'lobby'; d.roomChanged = d.boardChanged = true; }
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
  d.now = now;
  lat = Number(lat); lng = Number(lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return d;
  const p = requirePlayer(room, user);
  // 🏃 How far you ran this game (big jumps are GPS glitches, not running).
  if (room.phase === 'playing' && p.lastPos) {
    const step = metersBetween(p.lastPos, [lat, lng]);
    if (step >= 2 && step < 120) (p.stats ||= newStats()).distance += step;
  }
  if (room.phase === 'playing') p.lastPos = [lat, lng];
  p.pos = [lat, lng];
  p.lastSeen = now;
  if (room.phase !== 'playing' || !room.area) return d;
  const idx = cellAt(room.area, lat, lng);
  if (idx < 0) { p.lastCell = -1; p.zoneSeen = 0; return d; }
  if (idx === p.lastCell) { holdZone(room, p, idx, d, now); return d; }
  let path = [idx];
  if (p.lastCell >= 0) {
    const line = lineCells(room.area, p.lastCell, idx);
    if (line.length <= MAX_JUMP_CELLS) path = line;
  }
  p.lastCell = idx;
  for (const i of path) stepInto(room, p, i, d);
  holdZone(room, p, idx, d, now);
  return d;
}

function metersBetween(a, b) {
  const rad = Math.PI / 180, dLat = (b[0] - a[0]) * rad, dLng = (b[1] - a[1]) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
}

// ---------------------------------------------------------------- 👑 crown zone (GPS games)
function spawnZone(room, d, now) {
  if (room.mode === 'qr' || !room.area || room.phase !== 'playing' || !room.settings.powerups) return;
  if (room.zone && now >= room.zone.until) {
    room.zone = null;
    room.nextZoneAt = now + timing(room).zoneEvery;
    d.roomChanged = true;
    d.events.push({ type: 'zone-gone', text: '👑 Nobody took the crown zone in time' });
    return;
  }
  if (room.zone || now < (room.nextZoneAt || Infinity)) return;
  const a = room.area;
  for (let tries = 0; tries < 60; tries++) {
    const c = crypto.randomInt(a.cols * a.rows);
    const cells = [];
    const c0 = c % a.cols, r0 = Math.floor(c / a.cols);
    for (let dr = -ZONE_RADIUS; dr <= ZONE_RADIUS; dr++) for (let dc = -ZONE_RADIUS; dc <= ZONE_RADIUS; dc++) {
      const r = r0 + dr, cc = c0 + dc;
      if (r >= 0 && cc >= 0 && r < a.rows && cc < a.cols && isInside(a, r * a.cols + cc)) cells.push(r * a.cols + cc);
    }
    if (cells.length < 5) continue;
    room.zone = { center: c, cells, until: now + ZONE_LIFE_MS, progress: {} };
    d.roomChanged = true;
    d.events.push({ type: 'zone', text: '👑 A crown zone appeared! Stand in it for 10 seconds to win it!' });
    return;
  }
}

function holdZone(room, p, idx, d, now) {
  const z = room.zone;
  if (!z || now >= z.until) return;
  if (!z.cells.includes(idx)) { p.zoneSeen = 0; return; }
  if (p.zoneSeen) z.progress[p.username] = (z.progress[p.username] || 0) + Math.min(now - p.zoneSeen, 5000);
  p.zoneSeen = now;
  d.roomChanged = true;
  if ((z.progress[p.username] || 0) < ZONE_HOLD_MS) return;
  // Won it: every square of the zone (except teammates' and shielded land) becomes yours.
  let got = 0;
  for (const i of z.cells) {
    const owner = playerBySlot(room, room.owners[i]);
    if (owner && owner !== p && (friends(room, p, owner) || shielded(owner, now))) continue;
    if (owner && owner !== p) (p.stats ||= newStats()).steals++;
    if (room.owners[i] !== p.slot) { setOwner(room, i, p.username, d); got++; }
  }
  (p.stats ||= newStats()).zones++;
  p.stats.captures += got;
  room.zone = null;
  room.nextZoneAt = now + timing(room).zoneEvery;
  for (const o of Object.values(room.players)) o.zoneSeen = 0;
  d.events.push({ type: 'zone-won', who: p.username, cells: got, text: `👑 ${p.username} won the crown zone!` });
}

// End the game once its time is up (called on every request — serverless has no timers).
function tick(room, now) {
  const d = newDelta();
  d.now = now;
  if (room.phase === 'playing' && now >= room.endsAt) endGame(room, d);
  else { spawnPowerups(room, d, now); spawnZone(room, d, now); runBots(room, d, now); }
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
  if (mode === 'qr') for (const b of Object.values(room.players)) if (b.isBot) delete room.players[b.username];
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
    return { id: i + 1, name: `Flag ${i + 1}`, secret, owner: null, lockedUntil: 0, captures: 0, value: 1 };
  });
  // About one flag in four is a ⭐ golden flag worth 3 points.
  const golden = Math.max(1, Math.round(count / 4));
  const order = room.flags.map((f) => f).sort(() => crypto.randomInt(3) - 1);
  for (const f of order.slice(0, golden)) f.value = 3;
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
  if (room.phase !== 'playing') fail(room.phase === 'ended' ? 'The game is over' : room.phase === 'paused' ? 'The game is paused' : 'The game hasn’t started yet');
  const d = newDelta();
  const result = { flag: f.id, name: f.name };
  if (f.owner === p.username) return { d, result: { ...result, status: 'mine' } };
  if (f.owner && friends(room, p, room.players[f.owner])) return { d, result: { ...result, status: 'team', owner: f.owner } };
  if (f.owner && f.lockedUntil > now) {
    return { d, result: { ...result, status: 'locked', seconds: Math.ceil((f.lockedUntil - now) / 1000), owner: f.owner } };
  }
  const prev = f.owner, value = f.value || 1;
  if (prev) room.counts[prev] = Math.max(0, (room.counts[prev] || 0) - value);
  room.counts[p.username] = (room.counts[p.username] || 0) + value;
  f.owner = p.username;
  f.lockedUntil = now + FLAG_LOCK_MS;
  f.captures++;
  p.stats ||= newStats();
  p.stats.captures++;
  if (prev) p.stats.steals++;
  addCombo(room, p, d, now);
  d.roomChanged = true;
  const star = value > 1 ? ' ⭐' : '';
  d.events.push({ type: prev ? 'steal' : 'capture', who: p.username, victim: prev || undefined,
    text: prev ? `⚔️ ${p.username} stole ${f.name}${star} from ${prev}!` : `🚩 ${p.username} captured ${f.name}${star}!` });
  return { d, result: { ...result, value, status: prev ? 'stolen' : 'captured', from: prev } };
}

const flagSecrets = (room) => (room.flags || []).map((f) => ({ id: f.id, name: f.name, secret: f.secret, value: f.value || 1 }));

// ---------------------------------------------------------------- views
function publicRoom(room, { full = true, now = Date.now() } = {}) {
  const a = room.area;
  const out = {
    full, code: room.code, host: room.host, phase: room.phase, settings: room.settings, now,
    remaining: room.phase === 'playing' ? Math.max(0, room.endsAt - now) : room.phase === 'paused' ? room.pausedLeft : null,
    zone: room.zone && room.phase === 'playing' ? { center: room.zone.center, cells: room.zone.cells, leftMs: Math.max(0, room.zone.until - now), progress: room.zone.progress, holdMs: ZONE_HOLD_MS } : null,
    boardVersion: room.boardVersion, results: room.results || null, video: room.video || null,
    mode: room.mode || 'gps', watchers: Object.keys(room.watchers || {}).length,
    flags: (room.flags || []).map((f) => ({ id: f.id, name: f.name, owner: f.owner, lockedFor: Math.max(0, f.lockedUntil - now), captures: f.captures, value: f.value || 1 })),
    powerups: (room.powerups || []).map((x) => ({ id: x.id, idx: x.idx, type: x.type })),
    teamScores: room.settings.teams ? teamCounts(room) : null,
    players: Object.values(room.players).map((p) => ({
      username: p.username, avatar: p.avatar, color: p.color, lastSeen: p.lastSeen,
      team: room.settings.teams ? p.team : null, shieldFor: Math.max(0, (p.shieldUntil || 0) - now),
      paintFor: Math.max(0, (p.paintUntil || 0) - now), ghostFor: Math.max(0, (p.ghostUntil || 0) - now),
      isBot: !!p.isBot, xp: p.xp || 0, combo: p.combo || 0,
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
  setMode, setFlags, renameFlag, scanFlag, flagSecrets, setTeam, TEAMS, watchRoom, setBots,
  publicRoom, messagesFor, hasChanges, newDelta, buildGrid, cellAt, ONLINE_MS,
};
