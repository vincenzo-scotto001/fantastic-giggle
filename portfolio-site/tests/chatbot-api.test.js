const test = require('node:test');
const assert = require('node:assert/strict');
const { loadWithMocks, makeRes, api } = require('./helpers');

function setup({ matches = [{ metadata: { text: 'Vincenzo likes data.' } }] } = {}) {
  const calls = { chat: [], inserts: [] };
  const handler = loadWithMocks(api('index_2.js'), {
    '@pinecone-database/pinecone': {
      Pinecone: class { index() { return { query: async () => ({ matches }) }; } },
    },
    '../api/_openai': {
      embed: async () => [0.1, 0.2],
      chat: async (args) => { calls.chat.push(args); return 'He is a data scientist.'; },
      describeError: (e) => e.message,
    },
    '../api/_supabase': {
      getSupabase: () => ({
        from: () => ({ insert: async (rows) => { calls.inserts.push(rows); return { error: null }; } }),
      }),
    },
    '../api/_leaderboard': {
      getLeaderboard: async () => [{ id: 1, name: 'The Gambler', points: 2 }],
    },
  });
  return { handler, calls };
}

test('POST validates userInput type and length with the response shape Home.js expects', async () => {
  const { handler } = setup();
  for (const body of [undefined, {}, { userInput: '   ' }, { userInput: 42 }, { userInput: { a: 1 } }]) {
    const res = makeRes();
    await handler({ method: 'POST', body }, res);
    assert.equal(res.statusCode, 400);
    assert.equal(res.body.result, 'Please type a question.');
  }
  const res = makeRes();
  await handler({ method: 'POST', body: { userInput: 'x'.repeat(1001) } }, res);
  assert.equal(res.statusCode, 400);
  assert.match(res.body.result, /under 1000/);
});

test('POST answers using retrieved context and logs the interaction', async () => {
  const { handler, calls } = setup();
  const res = makeRes();
  await handler({ method: 'POST', body: { userInput: 'Who is Vincenzo?' } }, res);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body, { result: 'He is a data scientist.' });
  assert.match(calls.chat[0].messages[1].content, /Context:\nVincenzo likes data\./);
  await new Promise((r) => setImmediate(r)); // let the background log settle
  assert.equal(calls.inserts.length, 1);
  assert.equal(calls.inserts[0][0].Question, 'Who is Vincenzo?');
});

test('POST with no retrieved context sends the "not enough information" prompt', async () => {
  const { handler, calls } = setup({ matches: [] });
  const res = makeRes();
  await handler({ method: 'POST', body: { userInput: 'Unknown thing?' } }, res);
  assert.equal(res.statusCode, 200);
  assert.match(calls.chat[0].messages[1].content, /don't have enough information/);
});

test('GET serves the leaderboard and 404s otherwise; other methods get 405', async () => {
  const { handler } = setup();
  let res = makeRes();
  await handler({ method: 'GET', query: { action: 'getLeaderboard' } }, res);
  assert.deepEqual(res.body, { elders: [{ id: 1, name: 'The Gambler', points: 2 }] });

  res = makeRes();
  await handler({ method: 'GET', query: {} }, res);
  assert.equal(res.statusCode, 404);

  res = makeRes();
  await handler({ method: 'DELETE' }, res);
  assert.equal(res.statusCode, 405);
});

test('the old unauthenticated updatePoints / council actions are gone from /api', async () => {
  const { handler } = setup();
  const res = makeRes();
  await handler({ method: 'POST', body: { action: 'updatePoints', data: { elderId: 1, elderName: 'x' } } }, res);
  assert.equal(res.statusCode, 400); // no userInput -> rejected, no points written
});
