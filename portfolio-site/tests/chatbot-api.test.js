const test = require('node:test');
const assert = require('node:assert/strict');
const { loadWithMocks, makeRes, fakeSupabase, api } = require('./helpers');

process.env.COUNCIL_SECRET = 'test-secret';

function setup({ matches = [{ metadata: { text: 'Vincenzo likes data.' } }] } = {}) {
  const calls = { chat: [] };
  const db = fakeSupabase();
  const handler = loadWithMocks(api('index_2.js'), {
    '@pinecone-database/pinecone': {
      Pinecone: class { index() { return { query: async () => ({ matches }) }; } },
    },
    '../api/_openai': {
      embed: async () => [0.1, 0.2],
      chat: async (args) => { calls.chat.push(args); return 'He is a data scientist.'; },
      describeError: (e) => e.message,
      DEFAULT_MODEL: 'gpt-6.1-terra',
    },
    '../api/_supabase': { getSupabase: () => db.client },
  });
  const ask = async (body, ip = '198.51.100.9') => {
    const res = makeRes();
    await handler({ method: 'POST', headers: { 'x-forwarded-for': ip }, body }, res);
    return res;
  };
  return { handler, calls, db, ask };
}

test('POST validates userInput type and length with the response shape Home.js expects', async () => {
  const { ask } = setup();
  for (const body of [undefined, {}, { userInput: '   ' }, { userInput: 42 }, { userInput: { a: 1 } }]) {
    const res = await ask(body);
    assert.equal(res.statusCode, 400);
    assert.equal(res.body.result, 'Please type a question.');
  }
  const res = await ask({ userInput: 'x'.repeat(1001) });
  assert.equal(res.statusCode, 400);
  assert.match(res.body.result, /under 1000/);
});

test('POST answers using retrieved context and logs the interaction', async () => {
  const { ask, calls, db } = setup();
  const res = await ask({ userInput: 'Who is Vincenzo?' });
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body, { result: 'He is a data scientist.' });
  assert.match(calls.chat[0].messages[1].content, /Context:\nVincenzo likes data\./);
  assert.equal(calls.chat[0].model, 'gpt-6.1-terra');
  await new Promise((r) => setImmediate(r)); // let the background log settle
  const logged = db.state.inserts.filter((i) => i.table === 'Questions_and_Answers');
  assert.equal(logged.length, 1);
  assert.equal(logged[0].rows[0].Question, 'Who is Vincenzo?');
});

test('POST with no retrieved context sends the "not enough information" prompt', async () => {
  const { ask, calls } = setup({ matches: [] });
  const res = await ask({ userInput: 'Unknown thing?' });
  assert.equal(res.statusCode, 200);
  assert.match(calls.chat[0].messages[1].content, /don't have enough information/);
});

test('POST is rate limited per visitor (30 per 10 minutes)', async () => {
  const { ask, calls } = setup();
  for (let i = 0; i < 30; i++) assert.equal((await ask({ userInput: `q${i}` }, '192.0.2.50')).statusCode, 200);
  const res = await ask({ userInput: 'one too many' }, '192.0.2.50');
  assert.equal(res.statusCode, 429);
  assert.equal(calls.chat.length, 30); // the 31st never reached OpenAI
  assert.equal((await ask({ userInput: 'hi' }, '192.0.2.51')).statusCode, 200);
});

test('GET serves the leaderboard and 404s otherwise; other methods get 405', async () => {
  const { handler } = setup();
  let res = makeRes();
  await handler({ method: 'GET', headers: {}, query: { action: 'getLeaderboard' } }, res);
  assert.ok(Array.isArray(res.body.elders));

  res = makeRes();
  await handler({ method: 'GET', headers: {}, query: {} }, res);
  assert.equal(res.statusCode, 404);

  res = makeRes();
  await handler({ method: 'DELETE', headers: {} }, res);
  assert.equal(res.statusCode, 405);
});
