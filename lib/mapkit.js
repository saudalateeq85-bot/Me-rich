// Apple Maps (MapKit JS) tokens. Either paste a ready-made token from the Apple Developer site
// (APPLE_MAPKIT_TOKEN), or give your Team ID, Key ID and .p8 private key so the server makes them.
const crypto = require('crypto');

const env = () => ({
  token: process.env.APPLE_MAPKIT_TOKEN || '',
  teamId: process.env.APPLE_MAPKIT_TEAM_ID || '',
  keyId: process.env.APPLE_MAPKIT_KEY_ID || '',
  privateKey: (process.env.APPLE_MAPKIT_PRIVATE_KEY || '').replace(/\\n/g, '\n'),
});

function enabled() {
  const a = env();
  return !!(a.token || (a.teamId && a.keyId && a.privateKey));
}

function token(origin) {
  const a = env();
  if (a.token) return a.token;
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const payload = { iss: a.teamId, iat: now, exp: now + 60 * 60 };
  if (origin) payload.origin = origin;
  const data = b64({ alg: 'ES256', kid: a.keyId, typ: 'JWT' }) + '.' + b64(payload);
  const sig = crypto.sign('sha256', Buffer.from(data), { key: a.privateKey, dsaEncoding: 'ieee-p1363' });
  return data + '.' + sig.toString('base64url');
}

module.exports = { enabled, token };
