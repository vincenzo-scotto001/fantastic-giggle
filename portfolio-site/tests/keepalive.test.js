const test = require('node:test');
const assert = require('node:assert/strict');
const { loadWithMocks, makeRes, fakeSupabase, silenceErrors, api } = require('./helpers');

function setup(client) {
  return loadWithMocks(api('keepalive.js'), { '../api/_supabase': { getSupabase: () => client } });
}

test('runs a tiny query and reports ok', async () => {
  const handler = setup(fakeSupabase().client);
  const res = makeRes();
  await handler({ method: 'GET', headers: {} }, res);
  assert.deepEqual(res.body, { ok: true });
});

test('honours CRON_SECRET when it is set', async () => {
  process.env.CRON_SECRET = 'cron-secret';
  try {
    const handler = setup(fakeSupabase().client);
    let res = makeRes();
    await handler({ method: 'GET', headers: {} }, res);
    assert.equal(res.statusCode, 401);
    res = makeRes();
    await handler({ method: 'GET', headers: { authorization: 'Bearer cron-secret' } }, res);
    assert.equal(res.statusCode, 200);
  } finally {
    delete process.env.CRON_SECRET;
  }
});

test('reports failure when the database is unreachable', async () => {
  const restore = silenceErrors();
  try {
    const handler = setup({ from: () => { throw new Error('not configured'); } });
    const res = makeRes();
    await handler({ method: 'GET', headers: {} }, res);
    assert.equal(res.statusCode, 500);
  } finally { restore(); }
});
