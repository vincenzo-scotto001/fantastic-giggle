const test = require('node:test');
const assert = require('node:assert/strict');
const { loadWithMocks, fakeCouncilChat, seededRandom, silenceErrors, api } = require('./helpers');
const { parseGrouping, heldFrom } = require('../api/_positions');

// The debate from Vincenzo's screenshots: four elders end on Spain, three on New Zealand.
const names = ['The Peter Pan', 'The Hoarder', 'The Adventurer', 'The Free Spirit', 'The Leader', 'The Entertainer', 'The Conspiracy Theorist'];
const participants = names.map((name, i) => ({ id: i + 1, name, description: `${name} personality` }));
const SPAIN = ['The Peter Pan', 'The Hoarder', 'The Leader', 'The Entertainer'];
const NZ = ['The Adventurer', 'The Free Spirit', 'The Conspiracy Theorist'];

// 14 turns: each elder speaks twice, in seat order.
const transcript = Array.from({ length: 14 }, (_, t) => {
  const elder = participants[t % 7];
  return { elderId: elder.id, elder: elder.name, content: `turn ${t + 1}` };
});

// Clerk: positions by camp, with a stance for each debate turn (1 = Spain, 2 = NZ).
const byCamp = (camps, stances = {}) => (answers) => ({
  positions: camps.map(([label, members]) => ({
    label,
    answers: answers.filter((a) => members.includes(a.name)).map((a) => a.letter),
  })),
  messages: stances,
});
const campStances = (overrides = {}) => {
  const stances = {};
  transcript.forEach((m, t) => {
    stances[String(t + 1)] = SPAIN.includes(m.elder) ? 1 : 2;
  });
  return { ...stances, ...overrides };
};

function setup(options) {
  const fake = fakeCouncilChat(options);
  const voting = loadWithMocks(api('_voting.js'), {
    '../api/_openai': { chat: fake.chat, describeError: (e) => e.message, DEFAULT_MODEL: 'gpt-6.1-terra' },
  });
  const run = (random = seededRandom(3)) =>
    voting.runVote({ model: 'm', question: 'What is the best country?', participants, transcript, random });
  return { fake, run };
}

// The screenshot's first-round ballots: answer votes split 2/2/1/1/1 across two positions.
const screenshotBallots = {
  'The Entertainer': 'The Peter Pan',
  'The Adventurer': 'The Peter Pan',
  'The Hoarder': 'The Leader',
  'The Conspiracy Theorist': 'The Leader',
  'The Leader': 'The Free Spirit',
  'The Free Spirit': 'The Conspiracy Theorist',
  'The Peter Pan': 'The Adventurer',
};

test('the screenshot: Spain beats New Zealand 4-3 with no runoff, and the earliest Spain holder gets the point', async () => {
  const { fake, run } = setup({
    grouping: byCamp([['Spain', SPAIN], ['New Zealand', NZ]], campStances()),
    ballotPlan: (voter) => screenshotBallots[voter],
  });
  const result = await run();
  assert.equal(result.grouped, true);
  assert.equal(result.runoff, null, 'two Spain answers must never face each other in a runoff');
  assert.deepEqual(result.positionTally, [
    { id: 'P1', label: 'Spain', votes: 4 },
    { id: 'P2', label: 'New Zealand', votes: 3 },
  ]);
  assert.equal(result.winner, 'The Peter Pan'); // spoke first for Spain and never left it
  assert.equal(result.summary, 'ANSWER-The Peter Pan');
  assert.equal(result.reasoning, 'Spain won 4 of 7 votes. The Peter Pan held it longest, so the point goes to them.');
  assert.deepEqual([...result.supporters].sort(), ['The Adventurer', 'The Conspiracy Theorist', 'The Entertainer', 'The Hoarder']);
  assert.equal(result.closings.find((c) => c.name === 'The Leader').positionId, 'P1');
  assert.equal(result.ballots.find((b) => b.voter === 'The Hoarder').position, 'Spain');
  assert.equal(fake.calls.clerk.length, 1);
  assert.equal(fake.calls.clerk[0].turns, 14);
  assert.equal(fake.calls.ballots.length, 7);
});

test('the point goes to whoever stuck with the idea, not whoever said it first and then left', async () => {
  // Turn 1: The Peter Pan argues Spain, but switches to New Zealand in round 2 and ends there.
  // Turn 2: The Hoarder argues Spain and keeps it. Turn 5: The Leader only joins Spain in round 2.
  const camps = [['Spain', ['The Hoarder', 'The Leader', 'The Entertainer']], ['New Zealand', ['The Peter Pan', 'The Adventurer', 'The Free Spirit', 'The Conspiracy Theorist']]];
  const stances = { 1: 1, 8: 2, 2: 1, 9: 1, 5: 2, 12: 1, 6: null, 13: 1, 3: 2, 10: 2, 4: 2, 11: 2, 7: 2, 14: 2 };
  const { run } = setup({
    grouping: byCamp(camps, stances),
    // Spain 4, New Zealand 3
    ballotPlan: (voter, options) => (['The Peter Pan', 'The Adventurer', 'The Free Spirit', 'The Conspiracy Theorist'].includes(voter) && voter !== 'The Peter Pan'
      ? (options.includes('The Leader') ? 'The Leader' : options[0])
      : voter === 'The Peter Pan' ? 'The Hoarder' : (options.includes('The Adventurer') ? 'The Adventurer' : options[0])),
  });
  const result = await run();
  assert.equal(result.positions.find((p) => p.label === 'Spain').votes, 4);
  assert.equal(result.winner, 'The Hoarder');
  assert.match(result.reasoning, /^Spain won 4 of 7 votes\. The Hoarder held it longest/);
  assert.equal(result.positions.find((p) => p.label === 'Spain').heldFromTurn, 1); // 0-based turn 2
});

test('a tie between positions goes to a runoff between those positions, voted on by everyone else', async () => {
  // Spain 3, New Zealand 3, Japan 1 (The Conspiracy Theorist alone).
  const camps = [['Spain', ['The Peter Pan', 'The Hoarder', 'The Leader']], ['New Zealand', ['The Adventurer', 'The Free Spirit', 'The Entertainer']], ['Japan', ['The Conspiracy Theorist']]];
  const round1 = {
    'The Peter Pan': 'The Hoarder', 'The Hoarder': 'The Leader', 'The Leader': 'The Adventurer',
    'The Adventurer': 'The Free Spirit', 'The Free Spirit': 'The Peter Pan', 'The Entertainer': 'The Conspiracy Theorist',
    'The Conspiracy Theorist': 'The Entertainer',
  };
  const { fake, run } = setup({
    grouping: byCamp(camps, {}),
    ballotPlan: (voter, options) => (options.length <= 2 ? options.find((o) => ['The Peter Pan', 'The Hoarder', 'The Leader'].includes(o)) || options[0] : round1[voter]),
  });
  const result = await run();
  assert.deepEqual(result.runoff.candidates, ['Spain', 'New Zealand']);
  assert.equal(result.runoff.representatives.length, 2);
  const reps = result.runoff.representatives.map((r) => r.name);
  const runoffVoters = fake.calls.ballots.slice(7).map((b) => b.voter);
  assert.equal(runoffVoters.length, 5);
  for (const rep of reps) assert.ok(!runoffVoters.includes(rep), `${rep} stands for a position and must not vote in the runoff`);
  assert.equal(result.positions.find((p) => p.id === result.winningPositionId).label, 'Spain');
  assert.match(result.reasoning, /^Spain and New Zealand tied in the first vote, then Spain won the runoff with 5 of 5 votes\./);
  assert.ok(['The Peter Pan', 'The Hoarder', 'The Leader'].includes(result.winner));
  assert.equal(result.ballots.filter((b) => b.round === 2).every((b) => b.position === 'Spain'), true);
});

test('when every elder lands on the same position it is a consensus, and the longest holder gets the point', async () => {
  const stances = Object.fromEntries(transcript.map((_, t) => [String(t + 1), t === 0 ? null : 1]));
  const { run } = setup({ grouping: byCamp([['Spain', names]], stances) });
  const result = await run();
  assert.equal(result.positions.length, 1);
  assert.equal(result.runoff, null);
  assert.equal(result.winner, 'The Hoarder'); // The Peter Pan's opener took no side; The Hoarder argued Spain from turn 2
  assert.equal(result.reasoning, 'Every elder landed on Spain. The Hoarder held it longest, so the point goes to them.');
});

test('if the clerk fails, every answer counts on its own, exactly as before', async () => {
  const restore = silenceErrors();
  try {
    const { run } = setup({
      grouping: () => 'not json at all',
      ballotPlan: (voter, options) => (options.includes('The Leader') ? 'The Leader' : options[0]),
    });
    const result = await run();
    assert.equal(result.grouped, false);
    assert.equal(result.positions.length, 7);
    assert.equal(result.winner, 'The Leader');
    assert.equal(result.reasoning, 'Won 6 of 7 votes.');
  } finally {
    restore();
  }
});

test('parseGrouping rejects answers that are missing, unknown or in two positions', () => {
  const closings = [{ id: 1 }, { id: 2 }, { id: 3 }];
  const ok = parseGrouping(JSON.stringify({ positions: [{ label: '**Spain**', answers: ['A', 'C'] }, { label: 'NZ', answers: ['b'] }], messages: { 1: 2, 2: 9, 3: null } }), closings, 3);
  assert.deepEqual(ok.positions, [{ id: 'P1', label: 'Spain', memberIds: [1, 3] }, { id: 'P2', label: 'NZ', memberIds: [2] }]);
  assert.deepEqual(ok.stanceByTurn, ['P2', null, null]); // 9 is out of range
  assert.equal(parseGrouping(JSON.stringify({ positions: [{ label: 'Spain', answers: ['A', 'B'] }] }), closings, 0), null);
  assert.equal(parseGrouping(JSON.stringify({ positions: [{ label: 'X', answers: ['A', 'B'] }, { label: 'Y', answers: ['B', 'C'] }] }), closings, 0), null);
  assert.equal(parseGrouping(JSON.stringify({ positions: [{ label: 'X', answers: ['A', 'B', 'Z'] }] }), closings, 0), null);
  assert.equal(parseGrouping(JSON.stringify({ positions: [{ label: '', answers: ['A', 'B', 'C'] }] }), closings, 0), null);
  assert.equal(parseGrouping('nope', closings, 0), null);
});

test('heldFrom: side-less messages do not break a streak; switching away does', () => {
  const stances = ['P1', null, 'P2', 'P1', null, 'P1'];
  assert.equal(heldFrom([0, 3], stances, 'P1'), 0); // P1 on both of their turns (turn 2 is someone else's)
  assert.equal(heldFrom([0, 1], stances, 'P1'), 0); // P1 then a side-less message
  assert.equal(heldFrom([2, 5], stances, 'P1'), 5); // P2 then P1: held only from turn 5
  assert.equal(heldFrom([1, 4], stances, 'P1'), Infinity); // never argued it in the debate
});
