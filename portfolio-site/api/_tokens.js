// Signed debate tokens and transcript signatures.
//
// The server is stateless between debate turns, so it hands the browser:
//  - a debate token: { id, question, speaking order, expiry }, HMAC-signed, and
//  - after every turn, an HMAC over the transcript so far.
// Each request must present both, so the browser cannot choose its own elders,
// skip turns, put words in an elder's mouth, or invent a transcript to farm
// leaderboard points.
//
// Secret: COUNCIL_SECRET if set (recommended). Otherwise a key derived from
// OPENAI_API_KEY, which the council needs anyway, so nothing breaks if the new
// variable hasn't been added yet.
const crypto = require('crypto');
const { LIMITS } = require('./_council-utils');

let cachedSecret;
let cachedFrom;

function getSecret() {
  const source = process.env.COUNCIL_SECRET || process.env.OPENAI_API_KEY;
  if (!source) {
    throw new Error('COUNCIL_SECRET (or OPENAI_API_KEY) must be configured');
  }
  if (source !== cachedFrom) {
    cachedFrom = source;
    cachedSecret = process.env.COUNCIL_SECRET
      ? Buffer.from(source)
      : crypto.createHmac('sha256', source).update('council-secret-v1').digest();
  }
  return cachedSecret;
}

function sign(data) {
  return crypto.createHmac('sha256', getSecret()).update(data).digest('base64url');
}

function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

function nowSeconds() {
  return Math.floor(Date.now() / 1000);
}

function createDebateToken({ id, question, order, ttlSeconds = LIMITS.debateTtlSeconds }) {
  const payload = { v: 1, id, q: question, o: order, exp: nowSeconds() + ttlSeconds };
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${body}.${sign(`token.${body}`)}`;
}

// Returns the payload, or null if the token is malformed, tampered with or expired.
function verifyDebateToken(token) {
  if (typeof token !== 'string' || token.length > 4000) return null;
  const [body, signature, extra] = token.split('.');
  if (!body || !signature || extra !== undefined) return null;
  if (!safeEqual(signature, sign(`token.${body}`))) return null;

  let payload;
  try {
    payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
  const valid =
    payload &&
    payload.v === 1 &&
    typeof payload.id === 'string' &&
    typeof payload.q === 'string' &&
    Array.isArray(payload.o) &&
    payload.o.length >= 2 &&
    payload.o.every(Number.isInteger) &&
    Number.isInteger(payload.exp) &&
    payload.exp > nowSeconds();
  return valid ? payload : null;
}

function transcriptMac(debateId, contents) {
  return sign(JSON.stringify(['transcript', debateId, contents]));
}

function verifyTranscript(debateId, contents, mac) {
  return safeEqual(mac, transcriptMac(debateId, contents));
}

// One-way, keyed hash so rate-limit rows never store a raw IP address.
function hashIdentifier(value) {
  return sign(`id.${value}`).slice(0, 32);
}

module.exports = {
  createDebateToken,
  verifyDebateToken,
  transcriptMac,
  verifyTranscript,
  hashIdentifier,
};
