// Small HTTP helpers shared by the API functions.
// Files starting with "_" are NOT deployed as endpoints by Vercel.

// NOTE: `Access-Control-Allow-Credentials: true` was removed. Browsers ignore it
// when the allowed origin is "*", and nothing here uses cookies. The wildcard
// origin itself is kept for backwards compatibility; the site calls these
// endpoints same-origin, so it can be tightened to an allowlist whenever you like.
function applyCors(res, methods = 'GET,POST,OPTIONS') {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', methods);
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

// req.body is already parsed by Vercel for JSON requests, but can be
// undefined or a string for malformed/other requests.
function readBody(req) {
  const body = req.body;
  if (body && typeof body === 'object') return body;
  if (typeof body === 'string') {
    try {
      const parsed = JSON.parse(body);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }
  return {};
}

module.exports = { applyCors, readBody };
