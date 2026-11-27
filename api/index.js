// Vercel serverless entry: every /api/* request is rewritten here (see vercel.json).
const { handle } = require('../lib/api');
const { createSupabaseContext } = require('../lib/context');

let ctx = null;

module.exports = async function handler(req, res) {
  // Path comes from the rewrite (?path=...) or, failing that, the URL itself.
  const url = new URL(req.url, 'http://x');
  let sub = req.query && req.query.path;
  if (Array.isArray(sub)) sub = sub.join('/');
  const apiPath = sub ? '/api/' + String(sub).replace(/^\/+/, '') : url.pathname;
  const query = { ...(req.query || {}) };
  delete query.path;

  if (apiPath === '/api/healthz') return res.status(200).send('ok');

  try {
    ctx ||= createSupabaseContext();
  } catch (e) {
    if (apiPath === '/api/config') {
      // Let the page show a helpful setup message instead of a blank error.
      return res.status(200).json({ setupError: e.message });
    }
    return res.status(503).json({ error: e.message });
  }

  try {
    let body = req.body;
    if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }
    const out = await handle(ctx, { method: req.method, path: apiPath, body: body || {}, query, headers: req.headers });
    if (out.text !== undefined) {
      res.setHeader('Content-Type', out.type || 'text/plain');
      return res.status(out.status).send(out.text);
    }
    res.setHeader('Cache-Control', 'no-store');
    return res.status(out.status).json(out.json);
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: 'Server error' });
  }
};
