const test = require('node:test');
const assert = require('node:assert/strict');
const { LIMITS, clampText, shuffle, parseContents } = require('../api/_council-utils');
const { ELDERS, ELDERS_PER_DEBATE, getElder, pickCouncil } = require('../api/_elders');

test('clampText trims, caps length and rejects non-strings', () => {
  assert.equal(clampText('  hi  ', 10), 'hi');
  assert.equal(clampText('abcdef', 3), 'abc');
  assert.equal(clampText(123, 10), '');
  assert.equal(clampText(undefined, 10), '');
});

test('shuffle returns a permutation, leaves input alone, and is uniform', () => {
  const input = [1, 2, 3, 4, 5];
  const out = shuffle(input);
  assert.notEqual(out, input);
  assert.deepEqual([...out].sort(), [1, 2, 3, 4, 5]);
  assert.deepEqual(input, [1, 2, 3, 4, 5]);

  const counts = {};
  for (let i = 0; i < 6000; i++) {
    const key = shuffle(['a', 'b', 'c']).join('');
    counts[key] = (counts[key] || 0) + 1;
  }
  assert.equal(Object.keys(counts).length, 6);
  for (const n of Object.values(counts)) assert.ok(n > 800 && n < 1200, `uneven: ${JSON.stringify(counts)}`);
});

test('parseContents returns exact texts and rejects bad shapes', () => {
  assert.deepEqual(parseContents(undefined, 14), []);
  assert.deepEqual(parseContents([{ content: '  keep spacing ' }, { content: 'b', elder: 'x' }], 14), ['  keep spacing ', 'b']);
  assert.equal(parseContents('nope', 14), null);
  assert.equal(parseContents([{ content: 'a' }, { content: 'b' }], 1), null); // too many
  assert.equal(parseContents([{ content: '' }], 14), null);
  assert.equal(parseContents([{ content: 5 }], 14), null);
  assert.equal(parseContents([null], 14), null);
  assert.equal(parseContents([{ content: 'x'.repeat(LIMITS.message + 1) }], 14), null);
});

test('the council has 7 distinct, real elders', () => {
  assert.equal(ELDERS_PER_DEBATE, 7);
  for (let i = 0; i < 50; i++) {
    const council = pickCouncil();
    assert.equal(council.length, 7);
    assert.equal(new Set(council.map((e) => e.id)).size, 7);
    for (const elder of council) assert.equal(getElder(elder.id), elder);
  }
  assert.equal(getElder(9999), null);
  assert.ok(ELDERS.length >= ELDERS_PER_DEBATE);
});

test('client and server rosters match, and the SQL seed matches the server roster', async () => {
  const { ELDERS: client } = await import('../src/data/elders.js');
  assert.deepEqual(
    client.map(({ id, name, description }) => ({ id, name, description })),
    ELDERS.map(({ id, name, description }) => ({ id, name, description }))
  );
  const sql = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'supabase', 'schema.sql'), 'utf8');
  const seeded = [...sql.matchAll(/^\s*\((\d+), '((?:[^']|'')*)'\)/gm)].map((m) => ({ id: Number(m[1]), name: m[2].replace(/''/g, "'") }));
  assert.deepEqual(seeded, ELDERS.map(({ id, name }) => ({ id, name })));
});
