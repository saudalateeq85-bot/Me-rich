// Server-side Supabase helpers: realtime broadcast and video storage (plain REST, no SDK).
const BUCKET = 'videos';

function createSupabase({ url, serviceKey }) {
  url = url.replace(/\/+$/, '');
  const headers = (extra) => ({
    apikey: serviceKey,
    // Legacy keys are JWTs and go in Authorization too; new sb_secret_ keys only use apikey.
    ...(serviceKey.startsWith('eyJ') ? { Authorization: `Bearer ${serviceKey}` } : {}),
    ...extra,
  });

  async function call(path, opts = {}) {
    const res = await fetch(url + path, { ...opts, headers: headers({ 'Content-Type': 'application/json', ...(opts.headers || {}) }) });
    const text = await res.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch { data = text; }
    return { ok: res.ok, status: res.status, data };
  }

  let bucketReady = null;
  const ensureBucket = () => (bucketReady ||= call('/storage/v1/bucket', {
    method: 'POST',
    body: JSON.stringify({ id: BUCKET, name: BUCKET, public: true, file_size_limit: 50 * 1024 * 1024,
                           allowed_mime_types: ['video/mp4', 'video/webm', 'video/quicktime'] }),
  }).then((r) => {
    const exists = r.status === 409 || /already exists|Duplicate/i.test(JSON.stringify(r.data || ''));
    if (!r.ok && !exists) { bucketReady = null; throw new Error('Could not create video bucket: ' + JSON.stringify(r.data)); }
  }));

  return {
    async broadcast(code, messages) {
      if (!messages.length) return;
      const r = await call('/realtime/v1/api/broadcast', {
        method: 'POST',
        body: JSON.stringify({ messages: messages.map((m) => ({ topic: `room-${code}`, event: m.event, payload: m.payload })) }),
      });
      if (!r.ok) console.error('Realtime broadcast failed', r.status, r.data);
    },
    async signVideoUpload(objectPath) {
      await ensureBucket();
      const r = await call(`/storage/v1/object/upload/sign/${BUCKET}/${objectPath}`, { method: 'POST', body: '{}' });
      if (!r.ok || !r.data || !r.data.url) throw new Error('Could not prepare video upload');
      return {
        uploadUrl: `${url}/storage/v1${r.data.url}`,
        publicUrl: `${url}/storage/v1/object/public/${BUCKET}/${objectPath}`,
      };
    },
    isOurVideo(publicUrl) { return typeof publicUrl === 'string' && publicUrl.startsWith(`${url}/storage/v1/object/public/${BUCKET}/`); },
    async deleteVideo(publicUrl) {
      const prefix = `${url}/storage/v1/object/public/${BUCKET}/`;
      if (!publicUrl || !publicUrl.startsWith(prefix)) return;
      await call(`/storage/v1/object/${BUCKET}`, { method: 'DELETE', body: JSON.stringify({ prefixes: [publicUrl.slice(prefix.length)] }) });
    },
  };
}

module.exports = { createSupabase };
