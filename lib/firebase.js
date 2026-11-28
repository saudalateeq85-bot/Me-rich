// Google sign-in through Firebase: verify a player's Firebase ID token and read their
// saved profile (name, avatar, wins) from Firestore. No extra packages needed.
const crypto = require('crypto');

const CERTS_URL = process.env.FIREBASE_CERTS_URL || 'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
const FIRESTORE = process.env.FIRESTORE_BASE || 'https://firestore.googleapis.com'; // overridable for tests

function config() {
  try {
    const c = JSON.parse(process.env.FIREBASE_CONFIG || 'null');
    return c && c.apiKey && c.projectId ? c : null;
  } catch { return null; }
}

let certCache = { certs: null, until: 0 };
async function googleCerts() {
  if (certCache.certs && Date.now() < certCache.until) return certCache.certs;
  const res = await fetch(CERTS_URL);
  if (!res.ok) throw new Error('Could not fetch Google sign-in keys');
  const maxAge = Number((/max-age=(\d+)/.exec(res.headers.get('cache-control') || '') || [])[1] || 3600);
  certCache = { certs: await res.json(), until: Date.now() + maxAge * 1000 };
  return certCache.certs;
}

const b64json = (s) => JSON.parse(Buffer.from(s, 'base64url').toString('utf8'));

// Checks the token's Google signature and claims; returns { uid, name, email, picture }.
async function verifyIdToken(idToken, projectId, getCerts = googleCerts) {
  const parts = String(idToken || '').split('.');
  if (parts.length !== 3) throw new Error('Bad sign-in token');
  let header, payload;
  try { header = b64json(parts[0]); payload = b64json(parts[1]); } catch { throw new Error('Bad sign-in token'); }
  if (header.alg !== 'RS256') throw new Error('Bad sign-in token');
  const cert = (await getCerts())[header.kid];
  if (!cert) throw new Error('Sign-in token key not recognized');
  const okSig = crypto.verify('RSA-SHA256', Buffer.from(parts[0] + '.' + parts[1]), cert, Buffer.from(parts[2], 'base64url'));
  if (!okSig) throw new Error('Bad sign-in token signature');
  const now = Math.floor(Date.now() / 1000);
  if (payload.aud !== projectId || payload.iss !== `https://securetoken.google.com/${projectId}`) throw new Error('Sign-in token is for another app');
  if (!(payload.exp > now) || payload.iat > now + 300 || !payload.sub) throw new Error('Sign-in expired, please sign in again');
  return { uid: payload.sub, name: payload.name || '', email: payload.email || '', picture: payload.picture || '' };
}

// ---- Firestore REST (read as the player, so Firestore's own security rules apply)
function fromValue(v) {
  if (!v) return null;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('nullValue' in v) return null;
  if ('timestampValue' in v) return v.timestampValue;
  if ('mapValue' in v) return fromFields(v.mapValue.fields || {});
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(fromValue);
  return null;
}
function fromFields(fields) {
  const o = {};
  for (const [k, v] of Object.entries(fields)) o[k] = fromValue(v);
  return o;
}

async function getDoc(projectId, path, idToken) {
  const url = `${FIRESTORE}/v1/projects/${projectId}/databases/(default)/documents/${path}`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${idToken}` } });
  if (res.status === 404) return null;
  if (!res.ok) {
    const body = await res.text();
    const e = new Error(res.status === 403 ? 'The game database is not set up yet (Firestore rules)' : 'Could not read your profile');
    e.detail = res.status + ' ' + body.slice(0, 300);
    throw e;
  }
  return fromFields((await res.json()).fields || {});
}

module.exports = { config, verifyIdToken, getDoc, googleCerts };
