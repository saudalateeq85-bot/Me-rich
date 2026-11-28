// HTTP API shared by the Vercel function (api/index.js) and the Node server (server.js).
// handle(ctx, req) → { status, json } | { status, text, type }
//
// ctx = {
//   store,                          // lib/store-memory or lib/store-pg
//   broadcast(code, messages),      // realtime fan-out to everyone in a room
//   clientConfig,                   // extra fields for GET /api/config (realtime + video settings)
//   video: { signUpload?(code, type), deleteVideo?(url), isOurVideo?(url) },
// }
const crypto = require('crypto');
const Avatar = require('../public/avatar.js');
const Progress = require('../public/progress.js');
const game = require('./game');
const mapkit = require('./mapkit');
const firebase = require('./firebase');

const ROOM_TTL_MS = 24 * 60 * 60 * 1000;

const hashPw = (pw, salt) => crypto.scryptSync(pw, salt, 64).toString('hex');
const publicUser = (u) => ({
  username: u.username, avatar: u.avatar, wins: u.wins || 0, games: u.games || 0,
  xp: u.xp || 0, badges: u.badges || [], totals: u.totals || null, history: u.history || [], daily: u.daily || null,
  areas: u.areas || [], streak: u.streak || null, weekly: u.weekly || null,
});

// Saved play areas: [{ name, cellSize, points: [lat, lng, lat, lng, …], savedAt }] (max 15)
function cleanAreas(list) {
  if (!Array.isArray(list)) return [];
  return list.slice(0, 15).map((a) => ({
    name: String((a && a.name) || 'My area').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 30) || 'My area',
    cellSize: [10, 15, 20, 30, 50, 100].includes(Number(a && a.cellSize)) ? Number(a.cellSize) : 20,
    points: (Array.isArray(a && a.points) ? a.points : []).slice(0, 1000).map(Number).filter(Number.isFinite),
    savedAt: Number(a && a.savedAt) || Date.now(),
  })).filter((a) => a.points.length >= 6 && a.points.length % 2 === 0);
}
const ok = (json) => ({ status: 200, json });
const err = (status, error) => ({ status, json: { error } });

async function newSession(ctx, key) {
  const token = crypto.randomBytes(24).toString('hex');
  await ctx.store.putSession(token, key);
  return token;
}

// Server-side copy of each player's progress. (With Google sign-in, the browser also saves
// it to the player's Firestore profile, which is the permanent record.)
async function recordResults(ctx, results) {
  const { ranking } = results;
  for (let i = 0; i < ranking.length; i++) {
    const r = ranking[i];
    const u = await ctx.store.getUser(r.username.toLowerCase());
    if (!u) continue;
    if ((u.history || []).some((h) => h.gameId === results.gameId)) continue;
    const { fields } = Progress.applyResult(u, { ...r, mode: results.mode, place: i + 1, players: ranking.length, gameId: results.gameId, at: results.endedAt });
    Object.assign(u, fields);
    await ctx.store.putUser(u);
  }
}

async function cleanupRooms(ctx) {
  try {
    for (const r of await ctx.store.staleRooms(Date.now() - ROOM_TTL_MS)) {
      if (r.video && ctx.video.deleteVideo) await ctx.video.deleteVideo(r.video.url).catch(() => {});
      await ctx.store.deleteRoom(r.code);
    }
  } catch (e) { console.error('cleanup', e.message); }
}

// Run a game action on a room inside a lock, save it, and broadcast what changed.
async function roomAction(ctx, code, fn) {
  const now = Date.now();
  const out = await ctx.store.withRoom(code, async (room) => {
    if (!room) return { write: undefined, result: { error: err(404, 'No room with that code') } };
    const deltas = [game.tick(room, now)];
    let result;
    try {
      result = await fn(room, now, deltas);
    } catch (e) {
      if (!(e instanceof game.GameError)) throw e;
      // Still save a game that just timed out.
      const changed = deltas.some(game.hasChanges);
      return { write: changed ? room : undefined, result: { error: err(400, e.message), room, deltas } };
    }
    if (result && result.deleteRoom) return { write: null, result: { ...result, deltas: [] } };
    room.updatedAt = now;
    const changed = deltas.some(game.hasChanges) || (result && result.touched);
    return { write: changed ? room : undefined, result: { ...result, room, deltas } };
  });
  if (out.room && out.deltas) {
    const msgs = out.deltas.flatMap((d) => game.messagesFor(out.room, d, now));
    if (msgs.length) await ctx.broadcast(out.room.code, msgs);
    for (const d of out.deltas) if (d.results) await recordResults(ctx, d.results).catch((e) => console.error('results', e.message));
  }
  if (out.error) return out.error;
  return null;
}

async function handle(ctx, req) {
  const { method, path, body = {}, query = {}, headers = {} } = req;
  const token = String(headers.authorization || '').replace(/^Bearer\s+/i, '');

  // ---------------------------------------------------------------- public
  if (method === 'GET' && path === '/api/config') {
    return ok({ appleMaps: mapkit.enabled(), googleMapsKey: process.env.GOOGLE_MAPS_API_KEY || '', firebase: firebase.config(), ...ctx.clientConfig });
  }
  if (method === 'GET' && path === '/api/mapkit-token') {
    if (!mapkit.enabled()) return { status: 404, text: 'Apple Maps is not set up', type: 'text/plain' };
    try { return { status: 200, text: mapkit.token(headers.origin), type: 'text/plain' }; }
    catch (e) { console.error('MapKit token error', e.message); return { status: 500, text: 'MapKit token error', type: 'text/plain' }; }
  }
  if (method === 'POST' && path === '/api/signup') {
    const { username, password, avatar } = body;
    if (typeof username !== 'string' || !/^[A-Za-z0-9_]{3,16}$/.test(username)) return err(400, 'Username must be 3–16 letters, numbers or _');
    if (typeof password !== 'string' || password.length < 4 || password.length > 100) return err(400, 'Password must be at least 4 characters');
    const salt = crypto.randomBytes(16).toString('hex');
    const user = { username, salt, hash: hashPw(password, salt), avatar: Avatar.sanitize(avatar || Avatar.random()), wins: 0, games: 0 };
    if (!(await ctx.store.createUser(user))) return err(409, 'That username is taken');
    return ok({ token: await newSession(ctx, username.toLowerCase()), user: publicUser(user) });
  }
  if (method === 'POST' && path === '/api/login') {
    const { username, password } = body;
    const u = typeof username === 'string' && (await ctx.store.getUser(username.toLowerCase()));
    if (!u || typeof password !== 'string') return err(401, 'Wrong username or password');
    if (!crypto.timingSafeEqual(Buffer.from(hashPw(password, u.salt), 'hex'), Buffer.from(u.hash, 'hex'))) return err(401, 'Wrong username or password');
    return ok({ token: await newSession(ctx, username.toLowerCase()), user: publicUser(u) });
  }

  // Google sign-in: the browser signs in with Firebase and sends its ID token. The player's
  // name, avatar and stats live in Firestore (profiles/{uid}); names are reserved in
  // usernames/{lowercase name} so two people can't share one.
  if (method === 'POST' && path === '/api/google-login') {
    const fb = firebase.config();
    if (!fb) return err(400, 'Google sign-in is not set up');
    let who;
    try { who = await firebase.verifyIdToken(body.idToken, fb.projectId); } catch (e) { return err(401, e.message); }
    let profile, claim;
    try {
      profile = await firebase.getDoc(fb.projectId, `profiles/${who.uid}`, body.idToken);
      if (profile && profile.username) claim = await firebase.getDoc(fb.projectId, `usernames/${profile.username.toLowerCase()}`, body.idToken);
    } catch (e) {
      console.error('Firestore read failed:', e.detail || e.message);
      return err(503, e.message);
    }
    if (!profile || !profile.username || !claim || claim.uid !== who.uid) {
      const suggested = (who.name.split(/\s+/)[0] || '').normalize('NFKD').replace(/[^A-Za-z0-9_]/g, '').slice(0, 16);
      return ok({ needsUsername: true, suggested });
    }
    // Keep a working copy on the game server (it may forget it on restart — Firestore is the record).
    const key = profile.username.toLowerCase();
    const existing = await ctx.store.getUser(key);
    if (existing && existing.uid && existing.uid !== who.uid) return err(409, 'That player name belongs to someone else');
    const user = {
      ...(existing || {}), username: profile.username, uid: who.uid,
      avatar: Progress.lockAvatar(Avatar.sanitize(profile.avatar), Number(profile.xp) || 0, Avatar.defaults()),
      wins: Number(profile.wins) || 0, games: Number(profile.games) || 0, xp: Number(profile.xp) || 0,
      badges: Array.isArray(profile.badges) ? profile.badges : [], totals: profile.totals || null,
      history: Array.isArray(profile.history) ? profile.history : [], daily: profile.daily || null,
      areas: cleanAreas(profile.areas), streak: profile.streak || null, weekly: profile.weekly || null,
    };
    await ctx.store.putUser(user);
    return ok({ token: await newSession(ctx, key), user: publicUser(user) });
  }

  // ---------------------------------------------------------------- signed in
  const user = await ctx.store.getSessionUser(token);
  if (!user) return err(401, 'Not logged in');

  if (method === 'GET' && path === '/api/me') return ok({ user: publicUser(user) });
  if (method === 'POST' && path === '/api/areas') {
    user.areas = cleanAreas(body.areas);
    await ctx.store.putUser(user);
    return ok({ areas: user.areas });
  }
  if (method === 'GET' && path === '/api/leaderboard') {
    const week = query.period === 'week' ? Progress.weekKey() : null;
    const top = await ctx.store.topUsers(20, week);
    return ok({ week, players: top.map((u) => ({ username: u.username, avatar: u.avatar, xp: u.xp || 0, wins: u.wins || 0, games: u.games || 0,
      weekXp: week ? (u.weekly || {})[week] || 0 : undefined })) });
  }
  if (method === 'POST' && path === '/api/logout') { await ctx.store.deleteSession(token); return ok({ ok: true }); }
  // Removes the game server's copy of the account (the Google sign-in and saved profile
  // are deleted by the browser, see public/google-auth.js).
  if (method === 'POST' && path === '/api/delete-account') {
    await ctx.store.deleteUser(user.username.toLowerCase());
    return ok({ ok: true });
  }
  if (method === 'POST' && path === '/api/avatar') {
    user.avatar = Progress.lockAvatar(Avatar.sanitize(body.avatar), user.xp, Avatar.defaults());
    await ctx.store.putUser(user);
    return ok({ user: publicUser(user) });
  }

  // Flag codes for the host's print page (never broadcast to players).
  if (method === 'GET' && path === '/api/room-flags') {
    const room = await ctx.store.getRoom(String(query.code || '').toUpperCase());
    if (!room) return err(404, 'No room with that code');
    if (room.host !== user.username) return err(403, 'Only the host can print the flags');
    return ok({ code: room.code, flags: game.flagSecrets(room) });
  }

  if (method === 'GET' && path === '/api/room') {
    const code = String(query.code || '').toUpperCase();
    let room = null;
    const e = await roomAction(ctx, code, (r) => { room = r; requireMember(r, user); return { touched: false }; });
    if (e) return e;
    return ok({ room: game.publicRoom(room) });
  }

  if (method === 'POST' && path === '/api/game') {
    const action = String(body.action || '');
    const code = String(body.code || '').toUpperCase().trim();

    if (action === 'create') {
      if (Math.random() < 0.2) await cleanupRooms(ctx);
      for (let tries = 0; tries < 10; tries++) {
        const room = game.createRoom(game.makeCode(), user, Date.now());
        if (await ctx.store.createRoom(room)) return ok({ code: room.code, room: game.publicRoom(room) });
      }
      return err(500, 'Could not create a room, try again');
    }

    let reply = {};
    const e = await roomAction(ctx, code, async (room, now, deltas) => {
      switch (action) {
        case 'join': deltas.push(game.joinRoom(room, user, now)); break;
        case 'watch': deltas.push(game.watchRoom(room, user, now)); break;
        case 'leave': {
          requireMember(room, user);
          deltas.push(game.leaveRoom(room, user.username));
          if (!Object.keys(room.players).length) {
            if (room.video && ctx.video.deleteVideo) await ctx.video.deleteVideo(room.video.url).catch(() => {});
            return { deleteRoom: true };
          }
          break;
        }
        case 'ping': {
          const p = requireMember(room, user);
          p.lastSeen = now;
          return { touched: true };
        }
        case 'tick': break; // tick already ran
        case 'settings': deltas.push(game.setSettings(room, user, body)); break;
        case 'area': deltas.push(game.setArea(room, user, body.polygon, body.cellSize)); break;
        case 'phase': deltas.push(game.setPhase(room, user, body.phase, now)); break;
        case 'pickStart': deltas.push(game.pickStart(room, user, body.lat, body.lng)); break;
        case 'mode': deltas.push(game.setMode(room, user, body.mode)); break;
        case 'team': deltas.push(game.setTeam(room, user, String(body.team || ''))); break;
        case 'bots': deltas.push(game.setBots(room, user, body.count, now)); break;
        case 'flags': deltas.push(game.setFlags(room, user, body.count)); break;
        case 'renameFlag': deltas.push(game.renameFlag(room, user, body.id, body.name)); break;
        case 'scan': {
          const { d, result } = game.scanFlag(room, user, body.token, now);
          deltas.push(d);
          reply = { scan: result };
          return { touched: true };
        }
        case 'move': deltas.push(game.move(room, user, body.lat, body.lng, now)); return { touched: true };
        case 'videoUpload': {
          if (room.host !== user.username) throw new game.GameError('Only the host can upload');
          if (!ctx.video.signUpload) throw new game.GameError('Video upload is not available');
          reply = await ctx.video.signUpload(room.code, String(body.type || ''), Number(body.size) || 0);
          break;
        }
        case 'videoDone': {
          if (!ctx.video.isOurVideo || !ctx.video.isOurVideo(body.url)) throw new game.GameError('Bad video');
          if (room.video && room.video.url !== body.url && ctx.video.deleteVideo) await ctx.video.deleteVideo(room.video.url).catch(() => {});
          deltas.push(game.setVideo(room, user, body.url));
          break;
        }
        default: throw new game.GameError('Unknown action');
      }
      return {};
    }).catch((x) => { throw x; });
    if (e) return e;
    if (action === 'join' || action === 'watch') {
      const room = await ctx.store.getRoom(code);
      return ok({ code, room: game.publicRoom(room) });
    }
    return ok({ ok: true, ...reply });
  }

  return err(404, 'Not found');
}

function requireMember(room, user) {
  const p = room.players[user.username];
  if (!p && !(room.watchers && room.watchers[user.username])) throw new game.GameError('You are not in this room');
  return p || { lastSeen: 0 };
}

module.exports = { handle, publicUser, cleanupRooms };
