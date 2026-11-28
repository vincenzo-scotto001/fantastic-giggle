// Fixed-window rate limiting, stored in Supabase (function public.rate_limit_hit,
// see supabase/schema.sql). If Supabase is unreachable or not set up yet, it
// falls back to an in-memory counter per function instance: weaker, but it
// keeps working instead of either blocking everyone or letting everything through.
//
// Limits can be tuned with environment variables (see RATE_LIMITS below).
const crypto = require('crypto');
const { getSupabase } = require('./_supabase');
const { hashIdentifier } = require('./_tokens');

function envInt(name, fallback) {
  const value = parseInt(process.env[name], 10);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

const TEN_MINUTES = 600;
const HOUR = 3600;
const DAY = 86400;

const debatesPerDay = envInt('COUNCIL_DEBATES_PER_DAY', 300);
const debatesPerIpPerHour = envInt('COUNCIL_DEBATES_PER_IP_PER_HOUR', 10);

const RATE_LIMITS = {
  // every request to /api/council (a debate is ~16 requests)
  councilCallsPerIp: {
    name: 'council-calls-ip',
    perIp: true,
    limit: envInt('COUNCIL_CALLS_PER_IP_PER_10_MIN', 120),
    windowSeconds: TEN_MINUTES,
  },
  // starting a new debate
  debatesPerIp: { name: 'council-debates-ip', perIp: true, limit: debatesPerIpPerHour, windowSeconds: HOUR },
  debatesGlobal: { name: 'council-debates-all', perIp: false, limit: debatesPerDay, windowSeconds: DAY },
  // the vote is the most expensive call (14+ model calls); each debate needs one
  votesPerIp: { name: 'council-votes-ip', perIp: true, limit: debatesPerIpPerHour, windowSeconds: HOUR },
  votesGlobal: { name: 'council-votes-all', perIp: false, limit: debatesPerDay * 2, windowSeconds: DAY },
  // homepage chatbot
  chatPerIp: {
    name: 'chat-ip',
    perIp: true,
    limit: envInt('CHAT_QUESTIONS_PER_IP_PER_10_MIN', 30),
    windowSeconds: TEN_MINUTES,
  },
};

// Vercel overwrites x-forwarded-for with the real client IP, so it can't be spoofed there.
function clientIp(req) {
  const headers = (req && req.headers) || {};
  const forwarded = headers['x-forwarded-for'];
  const first = (Array.isArray(forwarded) ? forwarded[0] : forwarded || '').split(',')[0].trim();
  return first || headers['x-real-ip'] || (req.socket && req.socket.remoteAddress) || 'unknown';
}

// --- in-memory fallback ------------------------------------------------------
const memory = new Map();
let lastWarning = 0;

function windowStart(windowSeconds, nowMs) {
  return Math.floor(nowMs / 1000 / windowSeconds) * windowSeconds;
}

function memoryHit(key, windowSeconds, nowMs) {
  const bucket = `${key}|${windowStart(windowSeconds, nowMs)}`;
  const count = (memory.get(bucket) || 0) + 1;
  memory.set(bucket, count);
  if (memory.size > 5000) {
    const cutoff = nowMs / 1000 - DAY;
    for (const k of memory.keys()) {
      if (Number(k.split('|').pop()) < cutoff) memory.delete(k);
    }
  }
  return count;
}

function warnFallback(error) {
  const now = Date.now();
  if (now - lastWarning > 5 * 60 * 1000) {
    lastWarning = now;
    console.error('Rate limiter using in-memory fallback:', (error && error.message) || error);
  }
}

// -----------------------------------------------------------------------------

function hashedIp(req) {
  const ip = clientIp(req);
  try {
    return hashIdentifier(ip);
  } catch {
    // no secret configured: still never store the raw IP
    return crypto.createHash('sha256').update(`ip.${ip}`).digest('base64url').slice(0, 32);
  }
}

function bucketKey(spec, req) {
  if (!spec.perIp) return spec.name;
  return `${spec.name}:${hashedIp(req)}`;
}

// Counts one hit against `spec`. Never throws.
async function hit(spec, req) {
  const key = bucketKey(spec, req);
  let count;
  try {
    const { data, error } = await getSupabase().rpc('rate_limit_hit', {
      p_key: key,
      p_window_seconds: spec.windowSeconds,
    });
    if (error) throw error;
    count = Number(data);
    if (!Number.isFinite(count)) throw new Error('rate_limit_hit returned no count');
  } catch (error) {
    warnFallback(error);
    count = memoryHit(key, spec.windowSeconds, Date.now());
  }

  const nowS = Date.now() / 1000;
  const resetAt = windowStart(spec.windowSeconds, Date.now()) + spec.windowSeconds;
  return {
    allowed: count <= spec.limit,
    count,
    limit: spec.limit,
    retryAfter: Math.max(1, Math.ceil(resetAt - nowS)),
  };
}

function limitMessage(spec, retryAfter) {
  if (!spec.perIp) {
    return 'The Council has heard all the questions it can for today. Please come back tomorrow.';
  }
  const minutes = Math.max(1, Math.ceil(retryAfter / 60));
  return `The Council needs a breather. Please try again in ${minutes} minute${minutes === 1 ? '' : 's'}.`;
}

// Checks limits in order and stops at the first one exceeded, so a visitor who
// is over their personal limit can't use up the site-wide daily budget.
// Returns true if the request may continue; otherwise sends a 429 and returns false.
async function enforceRateLimits(req, res, specs) {
  for (const spec of specs) {
    const result = await hit(spec, req);
    if (!result.allowed) {
      res.setHeader('Retry-After', String(result.retryAfter));
      res.status(429).json({
        error: 'rate_limited',
        message: limitMessage(spec, result.retryAfter),
        retryAfter: result.retryAfter,
      });
      return false;
    }
  }
  return true;
}

module.exports = { RATE_LIMITS, enforceRateLimits, hit, clientIp, _memory: memory };
