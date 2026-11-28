// Land Grab — long-running Node server (local play, Render, Railway…).
// For Vercel, see api/index.js — both use the same game rules and API (lib/).
const express = require('express');
const http = require('http');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { Server } = require('socket.io');
const { handle, cleanupRooms } = require('./lib/api');
const game = require('./lib/game');
const { createMemoryStore, createPgStore } = require('./lib/context');

const PORT = process.env.PORT || 3000;
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const VIDEO_DIR = path.join(DATA_DIR, 'videos');
const MAX_VIDEO_BYTES = 200 * 1024 * 1024;
const REACTIONS = ['👍', '😂', '😮', '🔥', '😡', '🏃', '🎉', '💪'];
const VIDEO_TYPES = { 'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov' };

const store = process.env.DATABASE_URL ? createPgStore(process.env.DATABASE_URL) : createMemoryStore(DATA_DIR);
// With in-memory rooms, videos left from before a restart belong to no room: remove them.
if (!process.env.DATABASE_URL) fs.rmSync(VIDEO_DIR, { recursive: true, force: true });
fs.mkdirSync(VIDEO_DIR, { recursive: true });

const app = express();
express.static.mime.define({ 'application/manifest+json': ['webmanifest'] });
const server = http.createServer(app);
const io = new Server(server);

const videoFile = (url) => (url && url.startsWith('/videos/') ? path.join(VIDEO_DIR, path.basename(url)) : null);

const ctx = {
  store,
  async broadcast(code, msgs) { for (const m of msgs) io.to('room-' + code).emit(m.event, m.payload); },
  clientConfig: { realtime: { kind: 'socket' }, video: { mode: 'direct', maxMB: 200 } },
  video: {
    async deleteVideo(url) { const f = videoFile(url); if (f) fs.unlink(f, () => {}); },
  },
};

app.set('trust proxy', true); // Render/Railway put the site behind a proxy (needed for https links)
app.use(express.json({ limit: '20kb' }));

// The home page, with full links for the share-preview picture (WhatsApp, Instagram…).
const indexHtml = fs.readFileSync(path.join(__dirname, 'public', 'index.html'), 'utf8');
app.get(['/', '/index.html'], (req, res) => {
  const origin = `${req.protocol}://${req.get('host')}`;
  res.type('html').set('Cache-Control', 'no-cache').send(indexHtml.replace(/content="\/og\.png"/g, `content="${origin}/og.png"`));
});
app.use(express.static(path.join(__dirname, 'public')));
app.use('/vendor/leaflet', express.static(path.join(__dirname, 'node_modules/leaflet/dist')));
app.use('/vendor/maplibre', express.static(path.join(__dirname, 'node_modules/maplibre-gl/dist')));
app.use('/videos', express.static(VIDEO_DIR));
app.get('/healthz', (req, res) => res.send('ok'));

// Host uploads the video filmed while recording the area (raw body, streamed to disk).
app.post('/api/room/:code/video', async (req, res) => {
  const user = await store.getSessionUser(String(req.headers.authorization || '').replace(/^Bearer\s+/i, ''));
  const code = String(req.params.code).toUpperCase();
  const room = await store.getRoom(code);
  if (!user || !room || room.host !== user.username) return res.status(403).json({ error: 'Only the host can upload' });
  const type = String(req.headers['content-type'] || '').split(';')[0].trim();
  if (!VIDEO_TYPES[type]) return res.status(415).json({ error: 'Unsupported video type' });
  if (Number(req.headers['content-length']) > MAX_VIDEO_BYTES) return res.status(413).json({ error: 'Video is too big (max 200 MB)' });

  const name = `${code}-${Date.now()}-${crypto.randomBytes(8).toString('hex')}.${VIDEO_TYPES[type]}`;
  const file = path.join(VIDEO_DIR, name);
  const out = fs.createWriteStream(file);
  let size = 0, failed = false;
  const fail = (status, msg) => {
    if (failed) return;
    failed = true;
    req.unpipe(out); out.destroy(); fs.unlink(file, () => {});
    if (!res.headersSent) res.status(status).json({ error: msg });
  };
  req.on('data', (c) => { size += c.length; if (size > MAX_VIDEO_BYTES) fail(413, 'Video is too big (max 200 MB)'); });
  req.on('aborted', () => fail(400, 'Upload cancelled'));
  out.on('error', () => fail(500, 'Could not save video'));
  out.on('finish', async () => {
    if (failed) return;
    const url = '/videos/' + name;
    const now = Date.now();
    const result = await store.withRoom(code, async (r) => {
      if (!r) return { result: null };
      const old = r.video && r.video.url;
      const d = game.setVideo(r, user, url);
      r.updatedAt = now;
      return { write: r, result: { room: r, d, old } };
    }).catch(() => null);
    if (!result) { fs.unlink(file, () => {}); return res.status(410).json({ error: 'Room closed' }); }
    if (result.old) ctx.video.deleteVideo(result.old);
    await ctx.broadcast(code, game.messagesFor(result.room, result.d, now));
    res.json({ ok: true });
  });
  req.pipe(out);
});

// Everything else under /api goes to the shared handler.
app.all('/api/*', async (req, res) => {
  try {
    const out = await handle(ctx, { method: req.method, path: req.path, body: req.body || {}, query: req.query, headers: req.headers });
    if (out.text !== undefined) res.status(out.status).type(out.type || 'text/plain').send(out.text);
    else res.status(out.status).json(out.json);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Server error' });
  }
});

// ---- Realtime: clients subscribe to their room; positions are relayed between players.
io.use(async (socket, next) => {
  const user = await store.getSessionUser(socket.handshake.auth && socket.handshake.auth.token).catch(() => null);
  if (!user) return next(new Error('unauthorized'));
  socket.data.username = user.username;
  next();
});

io.on('connection', (socket) => {
  socket.on('sub', async ({ code } = {}, cb) => {
    code = String(code || '').toUpperCase();
    for (const r of socket.rooms) if (r.startsWith('room-')) socket.leave(r);
    const room = await store.getRoom(code).catch(() => null);
    const allowed = room && (room.players[socket.data.username] || (room.watchers && room.watchers[socket.data.username]));
    if (!allowed) return typeof cb === 'function' && cb({ error: 'Not in room' });
    socket.join('room-' + code);
    socket.data.code = code;
    if (typeof cb === 'function') cb({ ok: true });
  });
  socket.on('unsub', () => { for (const r of socket.rooms) if (r.startsWith('room-')) socket.leave(r); socket.data.code = null; });
  socket.on('relay', async ({ event, payload } = {}) => {
    if (!socket.data.code || !payload) return;
    const to = socket.to('room-' + socket.data.code), username = socket.data.username;
    if (event === 'hello') return to.emit('hello', { username });
    if (event === 'chat' || event === 'react') {
      const now = Date.now();
      if (now - (socket.data.lastMsg || 0) < 400) return; // gentle rate limit
      socket.data.lastMsg = now;
      if (event === 'react') {
        if (REACTIONS.includes(payload.emoji)) to.emit('react', { username, emoji: payload.emoji });
        return;
      }
      const room = await store.getRoom(socket.data.code).catch(() => null);
      if (!room || (room.settings && room.settings.chat === false)) return;
      const text = String(payload.text || '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 120);
      if (text) to.emit('chat', { username, text });
      return;
    }
    if (event !== 'pos') return;
    const pos = Array.isArray(payload.pos) ? payload.pos.map(Number) : null;
    if (!pos || pos.length !== 2 || !pos.every(Number.isFinite)) return;
    socket.to('room-' + socket.data.code).emit('pos', { username: socket.data.username, pos });
  });
});

// Delete rooms (and their videos) nobody has used for 24 hours.
setInterval(() => cleanupRooms(ctx), 60 * 60 * 1000).unref();

server.listen(PORT, () => console.log(`Land Grab running on http://localhost:${PORT}`));
