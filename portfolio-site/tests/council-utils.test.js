const test = require('node:test');
const assert = require('node:assert/strict');
const {
  LIMITS, clampText, cleanTranscript, normalizeName, resolveParticipant, sanitizeVotes,
} = require('../api/_council-utils');

const participants = [
  { id: 3, name: 'The Contrarian' },
  { id: 8, name: 'The Doomsayer' },
  { id: 22, name: 'The Optimist' },
];

test('normalizeName ignores case, punctuation, whitespace and a leading "The"', () => {
  assert.equal(normalizeName('The Contrarian'), 'contrarian');
  assert.equal(normalizeName('  the   CONTRARIAN. '), 'contrarian');
  assert.equal(normalizeName('Contrarian'), 'contrarian');
  assert.equal(normalizeName(null), '');
});

test('resolveParticipant maps sloppy judge output onto real participants', () => {
  assert.equal(resolveParticipant('the doomsayer', participants).id, 8);
  assert.equal(resolveParticipant('Optimist', participants).id, 22);
  assert.equal(resolveParticipant('The Gambler', participants), null); // not in the room
  assert.equal(resolveParticipant('', participants), null);
  assert.equal(resolveParticipant(undefined, participants), null);
});

test('sanitizeVotes only keeps real participants and removes duplicates', () => {
  const clean = sanitizeVotes(
    {
      'the contrarian': ['The Doomsayer', 'doomsayer', 'The Gambler', 42],
      'The Gambler': ['The Optimist'],
      'The Optimist': 'not-an-array',
    },
    participants,
  );
  assert.deepEqual(clean, { 'The Contrarian': ['The Doomsayer'] });
  assert.deepEqual(sanitizeVotes(null, participants), {});
  assert.deepEqual(sanitizeVotes([], participants), {});
});

test('clampText trims, caps length and rejects non-strings', () => {
  assert.equal(clampText('  hi  ', 10), 'hi');
  assert.equal(clampText('abcdef', 3), 'abc');
  assert.equal(clampText(123, 10), '');
  assert.equal(clampText(undefined, 10), '');
});

test('cleanTranscript drops malformed entries and caps size', () => {
  const messy = [
    { elder: 'A', content: 'ok' },
    { elder: 'B' },
    null,
    'string',
    { elder: 'C', content: 'x'.repeat(LIMITS.messageContent + 500) },
  ];
  const cleaned = cleanTranscript(messy);
  assert.equal(cleaned.length, 2);
  assert.equal(cleaned[1].content.length, LIMITS.messageContent);
  assert.deepEqual(cleanTranscript('nope'), []);

  const many = Array.from({ length: 100 }, (_, i) => ({ elder: `E${i}`, content: 'hi' }));
  const kept = cleanTranscript(many);
  assert.equal(kept.length, LIMITS.transcriptMessages);
  assert.equal(kept[kept.length - 1].elder, 'E99'); // keeps the most recent messages
});
