const test = require('node:test');
const assert = require('node:assert/strict');
const { loadWithMocks, makeRes, fakeSupabase, silenceErrors, api } = require('./helpers');

process.env.COUNCIL_SECRET = 'test-secret';

function setup(options) {
  const { client, state } = fakeSupabase(options);
  const rl = loadWithMocks(api('_rate-limit.js'), { '../api/_supabase': { getSupabase: () => client } });
  return { rl, state };
}

const reqFrom = (ip) => ({ headers: { 'x-forwarded-for': `${ip}, 10.0.0.1` } });

test('allows up to the limit, then answers 429 with Retry-After and a friendly message', async () => {
  const { rl } = setup();
  const spec = { name: 't', perIp: true, limit: 3, windowSeconds: 600 };
  for (let i = 0; i < 3; i++) {
    const res = makeRes();
    assert.equal(await rl.enforceRateLimits(reqFrom('1.1.1.1'), res, [spec]), true);
    assert.equal(res.ended, false);
  }
  const res = makeRes();
  assert.equal(await rl.enforceRateLimits(reqFrom('1.1.1.1'), res, [spec]), false);
  assert.equal(res.statusCode, 429);
  assert.equal(res.body.error, 'rate_limited');
  assert.match(res.body.message, /try again in \d+ minute/);
  assert.ok(Number(res.headers['Retry-After']) >= 1 && Number(res.headers['Retry-After']) <= 600);

  // a different visitor is unaffected
  assert.equal(await rl.enforceRateLimits(reqFrom('2.2.2.2'), makeRes(), [spec]), true);
});

test('stores hashed keys, never raw IP addresses', async () => {
  const { rl, state } = setup();
  await rl.hit({ name: 'chat-ip', perIp: true, limit: 5, windowSeconds: 600 }, reqFrom('203.0.113.9'));
  const key = state.rpcCalls[0].args.p_key;
  assert.match(key, /^chat-ip:[A-Za-z0-9_-]{32}$/);
  assert.ok(!key.includes('203.0.113.9'));
});

test('stops at the first exceeded limit, so per-visitor abuse cannot drain the global budget', async () => {
  const { rl, state } = setup();
  const perIp = { name: 'ip', perIp: true, limit: 1, windowSeconds: 600 };
  const global = { name: 'all', perIp: false, limit: 100, windowSeconds: 86400 };
  await rl.enforceRateLimits(reqFrom('1.1.1.1'), makeRes(), [perIp, global]);
  for (let i = 0; i < 5; i++) await rl.enforceRateLimits(reqFrom('1.1.1.1'), makeRes(), [perIp, global]);
  assert.equal(state.counters.get('all|86400'), 1);
});

test('global limits say "come back tomorrow"', async () => {
  const { rl } = setup();
  const global = { name: 'all', perIp: false, limit: 0, windowSeconds: 86400 };
  const res = makeRes();
  await rl.enforceRateLimits(reqFrom('1.1.1.1'), res, [global]);
  assert.match(res.body.message, /come back tomorrow/);
});

test('keeps limiting (in memory) when Supabase is down or not set up', async () => {
  const restore = silenceErrors();
  try {
    const { rl } = setup({ failRpc: true });
    const spec = { name: 'm', perIp: true, limit: 2, windowSeconds: 600 };
    assert.equal(await rl.enforceRateLimits(reqFrom('1.1.1.1'), makeRes(), [spec]), true);
    assert.equal(await rl.enforceRateLimits(reqFrom('1.1.1.1'), makeRes(), [spec]), true);
    const res = makeRes();
    assert.equal(await rl.enforceRateLimits(reqFrom('1.1.1.1'), res, [spec]), false);
    assert.equal(res.statusCode, 429);
  } finally { restore(); }
});

test('clientIp uses the first x-forwarded-for entry, then x-real-ip', () => {
  const { rl } = setup();
  assert.equal(rl.clientIp(reqFrom('9.9.9.9')), '9.9.9.9');
  assert.equal(rl.clientIp({ headers: { 'x-real-ip': '8.8.8.8' } }), '8.8.8.8');
  assert.equal(rl.clientIp({ headers: {}, socket: { remoteAddress: '7.7.7.7' } }), '7.7.7.7');
});

test('default limits', () => {
  const { rl } = setup();
  assert.equal(rl.RATE_LIMITS.debatesPerIp.limit, 10);
  assert.equal(rl.RATE_LIMITS.debatesGlobal.limit, 300);
  assert.equal(rl.RATE_LIMITS.councilCallsPerIp.limit, 120);
  assert.equal(rl.RATE_LIMITS.chatPerIp.limit, 30);
});
