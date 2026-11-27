// Picks storage, realtime and video handling from environment variables.
//  - Vercel (or any host with Supabase env vars): Postgres + Supabase Realtime + Supabase Storage
//  - Otherwise: in-memory/file storage (+ Socket.IO realtime, wired up in server.js)
const { createMemoryStore } = require('./store-memory');
const { createPgStore } = require('./store-pg');
const { createSupabase } = require('./supabase');

const env = (...names) => names.map((n) => process.env[n]).find(Boolean) || '';

function supabaseEnv() {
  return {
    url: env('SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_URL'),
    anonKey: env('SUPABASE_ANON_KEY', 'NEXT_PUBLIC_SUPABASE_ANON_KEY', 'SUPABASE_PUBLISHABLE_KEY', 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY'),
    serviceKey: env('SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_SECRET_KEY'),
    dbUrl: env('DATABASE_URL', 'POSTGRES_URL', 'POSTGRES_PRISMA_URL', 'POSTGRES_URL_NON_POOLING'),
  };
}

// Serverless context (Vercel). Throws a readable error if setup is incomplete.
function createSupabaseContext() {
  const s = supabaseEnv();
  const missing = [];
  if (!s.url) missing.push('SUPABASE_URL');
  if (!s.anonKey) missing.push('SUPABASE_ANON_KEY');
  if (!s.serviceKey) missing.push('SUPABASE_SERVICE_ROLE_KEY');
  if (!s.dbUrl) missing.push('POSTGRES_URL');
  if (missing.length) {
    const e = new Error('Supabase is not connected. Missing: ' + missing.join(', '));
    e.setup = true;
    throw e;
  }
  const sb = createSupabase({ url: s.url, serviceKey: s.serviceKey });
  const VIDEO_TYPES = { 'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov' };
  return {
    store: createPgStore(s.dbUrl),
    broadcast: (code, msgs) => sb.broadcast(code, msgs),
    clientConfig: {
      realtime: { kind: 'supabase', url: s.url, anonKey: s.anonKey },
      video: { mode: 'supabase', maxMB: 50 },
    },
    video: {
      async signUpload(code, type, size) {
        const ext = VIDEO_TYPES[type.split(';')[0]];
        if (!ext) throw new (require('./game').GameError)('Unsupported video type');
        if (size > 50 * 1024 * 1024) throw new (require('./game').GameError)('Video is too big (max 50 MB)');
        const objectPath = `${code}/${Date.now()}-${require('crypto').randomBytes(6).toString('hex')}.${ext}`;
        return sb.signVideoUpload(objectPath);
      },
      isOurVideo: (url) => sb.isOurVideo(url),
      deleteVideo: (url) => sb.deleteVideo(url),
    },
  };
}

module.exports = { createMemoryStore, createPgStore, createSupabaseContext, supabaseEnv };
