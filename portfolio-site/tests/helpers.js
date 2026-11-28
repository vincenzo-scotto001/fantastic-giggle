// Test helpers: load an API module with some of its dependencies mocked, and a
// minimal fake of the Vercel/Express-style req/res objects.
const path = require('node:path');

function loadWithMocks(modulePath, mocks = {}) {
  for (const [id, exports] of Object.entries(mocks)) {
    const resolved = require.resolve(id);
    require.cache[resolved] = { id: resolved, filename: resolved, loaded: true, exports };
  }
  const target = require.resolve(modulePath);
  delete require.cache[target];
  return require(target);
}

function makeRes() {
  const res = {
    statusCode: 200,
    headers: {},
    body: undefined,
    ended: false,
    setHeader(name, value) { this.headers[name] = value; return this; },
    status(code) { this.statusCode = code; return this; },
    json(payload) { this.body = payload; this.ended = true; return this; },
    end(payload) { this.body = payload; this.ended = true; return this; },
  };
  return res;
}

module.exports = { loadWithMocks, makeRes, api: (name) => path.join(__dirname, '..', 'api', name) };
