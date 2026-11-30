const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { loadWithMocks, makeRes, fakeSupabase, api } = require('./helpers');
const { loadWiki, ageOn, PAGE_ORDER, KNOWLEDGE_DIR } = require('../api/_knowledge');

process.env.COUNCIL_SECRET = 'test-secret';

function setup({ wiki } = {}) {
  const calls = { chat: [] };
  const db = fakeSupabase();
  const mocks = {
    '../api/_openai': {
      chat: async (args) => {
        calls.chat.push(args);
        return 'He is a data scientist.';
      },
      describeError: (e) => e.message,
      DEFAULT_MODEL: 'gpt-6.1-terra',
    },
    '../api/_supabase': { getSupabase: () => db.client },
  };
  if (wiki) mocks['../api/_knowledge'] = wiki;
  const handler = loadWithMocks(api('index_2.js'), mocks);
  const ask = async (body, ip = '198.51.100.9') => {
    const res = makeRes();
    await handler({ method: 'POST', headers: { 'x-forwarded-for': ip }, body }, res);
    return res;
  };
  return { handler, calls, db, ask };
}

test('the wiki loads every page in order, without the index or editor notes', () => {
  const wiki = loadWiki();
  assert.deepEqual(wiki.pages, PAGE_ORDER);
  assert.ok(!wiki.pages.includes('index.md'));
  assert.doesNotMatch(wiki.text, /<!--|CHECK:/);
  for (const fact of ['German shepherd named Zeus', 'Westmoreland, New Hampshire', 'StackTrack', 'seafood risotto', 'Associate Director of AI Strategy and Engineering']) {
    assert.ok(wiki.text.includes(fact), fact);
  }
  assert.match(wiki.version, /^[0-9a-f]{10}$/);
  // small enough to send whole with every question
  assert.ok(wiki.text.length < 40000, `wiki is ${wiki.text.length} characters`);
});

test('no page states his age; it is worked out from his birthday', () => {
  assert.doesNotMatch(loadWiki().text, /\b\d{2} years old\b/);
  assert.equal(ageOn(new Date('2026-08-28T12:00:00Z')), 31);
  assert.equal(ageOn(new Date('2026-08-29T12:00:00Z')), 32);
  assert.equal(ageOn(new Date('2027-01-01T12:00:00Z')), 32);
});

test('extra pages load after the listed ones, alphabetically', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wiki-'));
  fs.writeFileSync(path.join(dir, 'index.md'), '# not sent');
  fs.writeFileSync(path.join(dir, 'zebra.md'), '# Z\n- last');
  fs.writeFileSync(path.join(dir, 'about.md'), '# About\n<!-- note -->\n- first');
  fs.writeFileSync(path.join(dir, 'aardvark.md'), '# A\n- extra');
  const wiki = loadWiki(dir);
  assert.deepEqual(wiki.pages, ['about.md', 'aardvark.md', 'zebra.md']);
  assert.doesNotMatch(wiki.text, /note|not sent/);
});

test('every wiki page is bundled with the chatbot function on Vercel', () => {
  const config = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'vercel.json'), 'utf8'));
  assert.equal(config.functions['api/index_2.js'].includeFiles, 'knowledge/**');
  assert.equal(KNOWLEDGE_DIR, path.join(__dirname, '..', 'knowledge'));
});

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

test('POST answers from the whole wiki, with the date and his age, and logs which wiki answered', async () => {
  const { ask, calls, db } = setup();
  const res = await ask({ userInput: 'Who is Vincenzo?' });
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body, { result: 'He is a data scientist.' });
  const [system, user] = calls.chat[0].messages;
  assert.equal(system.role, 'system');
  assert.ok(system.content.includes(loadWiki().text), 'the full wiki is in the system prompt');
  assert.match(system.content, /Answer only from the wiki below/);
  assert.match(user.content, new RegExp(`Vincenzo is ${ageOn()} years old`));
  assert.match(user.content, /Question: Who is Vincenzo\?$/);
  assert.equal(calls.chat[0].model, 'gpt-6.1-terra');
  await new Promise((r) => setImmediate(r)); // let the background log settle
  const logged = db.state.inserts.filter((i) => i.table === 'Questions_and_Answers');
  assert.equal(logged.length, 1);
  assert.equal(logged[0].rows[0].Question, 'Who is Vincenzo?');
  assert.equal(logged[0].rows[0].Context, `wiki ${loadWiki().version}`);
});

test('the system prompt is identical across questions, so it can be cached', async () => {
  const { ask, calls } = setup();
  await ask({ userInput: 'Where did he study?' });
  await ask({ userInput: 'What is his dog called?' });
  assert.equal(calls.chat[0].messages[0].content, calls.chat[1].messages[0].content);
});

test('if the wiki cannot be read, POST fails cleanly instead of answering without facts', async () => {
  const restore = console.error;
  console.error = () => {};
  try {
    const { ask, calls } = setup({
      wiki: {
        loadWiki: () => {
          throw new Error('ENOENT knowledge');
        },
        ageOn: () => 32,
      },
    });
    const res = await ask({ userInput: 'Who is Vincenzo?' });
    assert.equal(res.statusCode, 500);
    assert.equal(calls.chat.length, 0);
  } finally {
    console.error = restore;
  }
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
