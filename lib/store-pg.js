// Storage on Postgres (e.g. Supabase) for serverless hosting like Vercel.
const { Pool } = require('pg');

function cleanUrl(url) {
  // Supabase/Vercel URLs carry options (sslmode, supa, pgbouncer) that node-postgres
  // misreads; strip them and set SSL ourselves.
  const u = new URL(url);
  u.search = '';
  return u.toString();
}

function createPgStore(connectionString) {
  const local = /@(localhost|127\.0\.0\.1)[:/]/.test(connectionString);
  const pool = new Pool({
    connectionString: cleanUrl(connectionString),
    ssl: local ? false : { rejectUnauthorized: false },
    max: 3, idleTimeoutMillis: 10000,
  });

  let ready = null;
  const migrate = () => (ready ||= pool.query(`
    create table if not exists lg_users (key text primary key, data jsonb not null);
    create table if not exists lg_sessions (token text primary key, user_key text not null, created_at timestamptz not null default now());
    create table if not exists lg_rooms (code text primary key, data jsonb not null, updated_at timestamptz not null default now());
    alter table lg_users enable row level security;
    alter table lg_sessions enable row level security;
    alter table lg_rooms enable row level security;
  `).catch((e) => { ready = null; throw e; }));

  const q = async (sql, params) => { await migrate(); return pool.query(sql, params); };

  return {
    kind: 'pg',
    async getUser(key) { return (await q('select data from lg_users where key = $1', [key])).rows[0]?.data || null; },
    async putUser(user) {
      await q('insert into lg_users (key, data) values ($1, $2) on conflict (key) do update set data = excluded.data',
        [user.username.toLowerCase(), user]);
    },
    async createUser(user) {
      const r = await q('insert into lg_users (key, data) values ($1, $2) on conflict do nothing', [user.username.toLowerCase(), user]);
      return r.rowCount === 1;
    },
    async getSessionUser(token) {
      if (!token) return null;
      const r = await q('select u.data from lg_sessions s join lg_users u on u.key = s.user_key where s.token = $1', [token]);
      return r.rows[0]?.data || null;
    },
    async putSession(token, key) { await q('insert into lg_sessions (token, user_key) values ($1, $2)', [token, key]); },
    async deleteSession(token) { await q('delete from lg_sessions where token = $1', [token]); },
    async topUsers(n, week) {
      const r = week
        ? await q("select data from lg_users where coalesce((data->'weekly'->>$2)::int, 0) > 0 order by (data->'weekly'->>$2)::int desc limit $1", [n, week])
        : await q("select data from lg_users where coalesce((data->>'games')::int, 0) > 0 order by coalesce((data->>'xp')::int, 0) desc, coalesce((data->>'wins')::int, 0) desc limit $1", [n]);
      return r.rows.map((x) => x.data);
    },
    async deleteUser(key) {
      await q('delete from lg_sessions where user_key = $1', [key]);
      await q('delete from lg_users where key = $1', [key]);
    },

    async getRoom(code) { return (await q('select data from lg_rooms where code = $1', [code])).rows[0]?.data || null; },
    async createRoom(room) {
      const r = await q('insert into lg_rooms (code, data) values ($1, $2) on conflict do nothing', [room.code, room]);
      return r.rowCount === 1;
    },
    async withRoom(code, fn) {
      await migrate();
      const client = await pool.connect();
      try {
        await client.query('begin');
        const room = (await client.query('select data from lg_rooms where code = $1 for update', [code])).rows[0]?.data || null;
        const { write, result } = await fn(room);
        if (write === null) await client.query('delete from lg_rooms where code = $1', [code]);
        else if (write) await client.query('update lg_rooms set data = $2, updated_at = now() where code = $1', [code, write]);
        await client.query('commit');
        return result;
      } catch (e) {
        await client.query('rollback').catch(() => {});
        throw e;
      } finally {
        client.release();
      }
    },
    async staleRooms(olderThan) {
      const r = await q('select data from lg_rooms where updated_at < to_timestamp($1 / 1000.0) limit 50', [olderThan]);
      return r.rows.map((x) => x.data);
    },
    async deleteRoom(code) { await q('delete from lg_rooms where code = $1', [code]); },
  };
}

module.exports = { createPgStore };
