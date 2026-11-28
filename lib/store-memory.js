// Storage for a normal long-running server: users/sessions in a JSON file, rooms in memory.
const fs = require('fs');
const path = require('path');

function createMemoryStore(dataDir) {
  const file = path.join(dataDir, 'db.json');
  let db = { users: {}, sessions: {} };
  try { db = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { /* first run */ }
  db.users ||= {}; db.sessions ||= {};
  const rooms = new Map();
  const locks = new Map();

  let saveTimer = null;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      fs.mkdirSync(dataDir, { recursive: true });
      fs.writeFileSync(file + '.tmp', JSON.stringify(db));
      fs.renameSync(file + '.tmp', file);
    }, 200);
  }

  return {
    kind: 'memory',
    async getUser(key) { return db.users[key] || null; },
    async putUser(user) { db.users[user.username.toLowerCase()] = user; save(); },
    async createUser(user) {
      const key = user.username.toLowerCase();
      if (db.users[key]) return false;
      db.users[key] = user; save();
      return true;
    },
    async getSessionUser(token) {
      const key = token && db.sessions[token];
      return (key && db.users[key]) || null;
    },
    async putSession(token, key) { db.sessions[token] = key; save(); },
    async topUsers(n, week) {
      const score = (u) => (week ? (u.weekly || {})[week] || 0 : u.xp || 0);
      return Object.values(db.users).filter((u) => u.games && score(u) > 0)
        .sort((a, b) => score(b) - score(a) || (b.wins || 0) - (a.wins || 0)).slice(0, n);
    },
    async deleteUser(key) {
      delete db.users[key];
      for (const [t, k] of Object.entries(db.sessions)) if (k === key) delete db.sessions[t];
      save();
    },
    async deleteSession(token) { delete db.sessions[token]; save(); },

    async getRoom(code) { const r = rooms.get(code); return r ? structuredClone(r) : null; },
    async createRoom(room) {
      if (rooms.has(room.code)) return false;
      rooms.set(room.code, structuredClone(room));
      return true;
    },
    // Run fn on the room with exclusive access. fn returns { write: room | null | undefined, result }.
    async withRoom(code, fn) {
      const prev = locks.get(code) || Promise.resolve();
      let release;
      const mine = new Promise((r) => { release = r; });
      locks.set(code, prev.then(() => mine));
      await prev;
      try {
        const room = rooms.has(code) ? structuredClone(rooms.get(code)) : null;
        const { write, result } = await fn(room);
        if (write === null) rooms.delete(code);
        else if (write) rooms.set(code, structuredClone(write));
        return result;
      } finally {
        release();
        if (locks.get(code) === mine) locks.delete(code);
      }
    },
    async staleRooms(olderThan) {
      return [...rooms.values()].filter((r) => r.updatedAt < olderThan).map((r) => structuredClone(r));
    },
    async deleteRoom(code) { rooms.delete(code); },
  };
}

module.exports = { createMemoryStore };
