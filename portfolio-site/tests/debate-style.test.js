const test = require('node:test');
const assert = require('node:assert/strict');
const {
  MOVES,
  FIRST_ROUND_MOVES,
  pickMove,
  findRepetition,
  openingKey,
  openingsUsed,
} = require('../api/_debate-style');
const { ELDERS } = require('../api/_elders');

const names = ['The Hoarder', 'The Peter Pan', 'The Free Spirit', 'The Adventurer', 'The Leader', 'The Entertainer', 'The Conspiracy Theorist'];

test('every elder has a voice of their own', () => {
  assert.equal(ELDERS.length, 29);
  for (const elder of ELDERS) assert.ok(elder.voice && elder.voice.length > 20, elder.name);
  assert.equal(new Set(ELDERS.map((e) => e.voice)).size, ELDERS.length);
});

test('moves: none for the opening, stable for a debate, no repeats within two turns', () => {
  assert.equal(pickMove('debate-1', 0, 7), null);
  for (const id of ['debate-1', 'debate-2', 'x', 'another-uuid']) {
    const moves = Array.from({ length: 14 }, (_, t) => pickMove(id, t, 7));
    assert.deepEqual(moves, Array.from({ length: 14 }, (_, t) => pickMove(id, t, 7)));
    for (let t = 2; t < moves.length; t += 1) {
      assert.notEqual(moves[t], moves[t - 1], `${id} turn ${t}`);
      if (t > 2) assert.notEqual(moves[t], moves[t - 2], `${id} turn ${t}`);
    }
    for (const move of moves.slice(1)) assert.ok(MOVES[move]);
    // changing your mind only makes sense once there is something to change it
    for (const move of moves.slice(1, 7)) assert.ok(FIRST_ROUND_MOVES.includes(move));
  }
});

test('moves vary between debates', () => {
  const seqs = new Set(['a', 'b', 'c', 'd', 'e'].map((id) => Array.from({ length: 14 }, (_, t) => pickMove(id, t, 7)).join()));
  assert.ok(seqs.size > 1);
});

test('the lines from the screenshot are caught', () => {
  const previous = ['The Peter Pan is missing the point entirely: beaches and late nights will not store a lifetime of things.'];
  assert.match(
    findRepetition('The Hoarder is missing the point entirely: a country is not a storage unit.', previous, names),
    /stock debate line/
  );
  assert.match(findRepetition("The Hoarder's argument is absurd: a country is not a trophy cabinet.", previous, names), /stock/);
  assert.match(findRepetition('Hoarder is wrong about Spain, full stop.', previous, names), /verdict/);
  assert.match(findRepetition("That's nonsense, and you know it.", previous, names), /stock/);
  assert.match(
    findRepetition("The Leader is right, and it's worse than they're admitting.", previous, names),
    /stock/
  );
});

test('the same opening as an earlier reply is caught, names and all', () => {
  const previous = ['The Free Spirit makes a fair case, but freedom does not pay rent.'];
  assert.match(
    findRepetition('Adventurer makes a fair point about the coastlines.', previous, names),
    /opens the same way/
  );
  assert.equal(openingKey('The Peter Pan wants a beach', names), openingKey('Hoarder wants a storage unit', names));
});

test('varied, in-character replies pass', () => {
  const previous = ['The Peter Pan is right about the beaches.', 'Spain wins for its flea markets.'];
  for (const line of [
    'I once lived in Spain for a week, and the siesta rewired me.',
    'Spain wins? Only if you never leave the beach.',
    'Odds on New Zealand are long, and I love a long shot.',
    'Who benefits from everyone saying Spain? The tourist board, that is who.',
    'Peter Pan is mixing up a holiday with a life.',
  ]) {
    assert.equal(findRepetition(line, previous, names), null, line);
  }
});

test('openingsUsed lists the first words of each reply', () => {
  assert.equal(openingsUsed(['One two three four five', 'Alpha beta']), '"One two three four...", "Alpha beta..."');
  assert.equal(openingsUsed([]), '');
});
