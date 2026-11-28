const test = require('node:test');
const assert = require('node:assert/strict');
const { loadWithMocks, fakeCouncilChat, seededRandom, silenceErrors, api } = require('./helpers');

const participants = ['The Sage', 'The Analyst', 'The Gambler', 'The Liar', 'The Optimist', 'The Skeptic', 'The Doomsayer']
  .map((name, i) => ({ id: i + 1, name, description: `${name} personality` }));
const transcript = [{ elder: 'The Sage', content: 'Opening.' }, { elder: 'The Analyst', content: 'Rebuttal.' }];

function setup(options) {
  const fake = fakeCouncilChat(options);
  const voting = loadWithMocks(api('_voting.js'), {
    '../api/_openai': { chat: fake.chat, describeError: (e) => e.message, DEFAULT_MODEL: 'gpt-6.1-terra' },
  });
  const run = (random = seededRandom(7)) =>
    voting.runVote({ model: 'm', question: 'Q?', participants, transcript, random });
  return { voting, fake, run };
}

test('clear majority: the most-voted answer wins and becomes the final answer', async () => {
  const { fake, run } = setup({
    ballotPlan: (voter, options) => (options.includes('The Sage') ? 'The Sage' : 'The Analyst'),
  });
  const result = await run();

  assert.equal(result.fallback, false);
  assert.equal(result.winner, 'The Sage');
  assert.equal(result.winnerId, 1);
  assert.equal(result.summary, 'ANSWER-The Sage');
  assert.equal(result.reasoning, 'Won 6 of 7 votes.');
  assert.equal(result.totalBallots, 7);
  assert.equal(result.votes['The Sage'].length, 6);
  assert.deepEqual(result.votes['The Analyst'], ['The Sage']);
  assert.deepEqual(result.tally[0], { id: 1, name: 'The Sage', votes: 6 });
  assert.equal(result.runoff, null);
  assert.equal(result.closings.length, 7);
  assert.equal(fake.calls.closing.length, 7);
  assert.equal(fake.calls.ballots.length, 7);
});

test('no elder can see or vote for their own answer; options are shuffled per voter', async () => {
  const { fake, run } = setup();
  await run();
  for (const { voter, options } of fake.calls.ballots) {
    assert.equal(options.length, 6);
    assert.ok(!options.some((o) => o.name === voter), `${voter} saw their own answer`);
  }
  // the same answer sits behind different letters for different voters
  const lettersForSage = new Set(
    fake.calls.ballots.map((b) => (b.options.find((o) => o.name === 'The Sage') || {}).letter).filter(Boolean)
  );
  assert.ok(lettersForSage.size > 1, 'options were not shuffled');
});

test('a tie goes to a runoff decided by the elders who are not in it', async () => {
  // Round 1: Sage 3, Analyst 3, Gambler 1. Runoff: everyone picks the Analyst.
  const round1 = {
    'The Sage': 'The Analyst', 'The Analyst': 'The Sage', 'The Gambler': 'The Sage', 'The Liar': 'The Sage',
    'The Optimist': 'The Analyst', 'The Skeptic': 'The Analyst', 'The Doomsayer': 'The Gambler',
  };
  const { fake, run } = setup({
    ballotPlan: (voter, options) => (options.length === 2 ? 'The Analyst' : round1[voter]),
  });
  const result = await run();

  assert.equal(result.winner, 'The Analyst');
  assert.deepEqual([...result.runoff.candidates].sort(), ['The Analyst', 'The Sage']);
  assert.equal(result.runoff.totalBallots, 5);
  assert.match(result.reasoning, /runoff with 5 of 5 votes/);
  assert.equal(result.votes['The Analyst'].length, 5); // "Supported by" = deciding round
  assert.equal(result.tieBrokenRandomly, false);
  const runoffVoters = fake.calls.ballots.slice(7).map((b) => b.voter);
  assert.ok(!runoffVoters.includes('The Sage') && !runoffVoters.includes('The Analyst'), 'tied elders must not vote in the runoff');
  assert.equal(result.ballots.filter((b) => b.round === 2).length, 5);
});

test('a tie after the runoff is broken by drawing lots', async () => {
  const round1 = {
    'The Sage': 'The Analyst', 'The Analyst': 'The Sage', 'The Gambler': 'The Sage', 'The Liar': 'The Sage',
    'The Optimist': 'The Analyst', 'The Skeptic': 'The Analyst', 'The Doomsayer': 'The Gambler',
  };
  const runoff = { 'The Gambler': 'The Sage', 'The Liar': 'The Sage', 'The Optimist': 'The Analyst', 'The Skeptic': 'The Analyst', 'The Doomsayer': 'spoiled' };
  const { run } = setup({ ballotPlan: (voter, options) => (options.length === 2 ? runoff[voter] : round1[voter]) });
  const result = await run();
  assert.equal(result.tieBrokenRandomly, true);
  assert.ok(['The Sage', 'The Analyst'].includes(result.winner));
  assert.equal(result.fallback, false); // still a real vote
});

test('elders whose closing answer failed are not candidates but can still vote', async () => {
  const restore = silenceErrors();
  try {
    const { fake, run } = setup({ failClosingFor: ['The Sage'] });
    const result = await run();
    assert.equal(result.closings.length, 6);
    assert.ok(!fake.calls.ballots.some((b) => b.options.some((o) => o.name === 'The Sage')));
    assert.ok(fake.calls.ballots.some((b) => b.voter === 'The Sage'));
    assert.equal(result.fallback, false);
  } finally { restore(); }
});

test('too few valid ballots or answers -> fallback, flagged so no point is awarded', async () => {
  const restore = silenceErrors();
  try {
    let { run } = setup({ failBallotFor: ['The Sage', 'The Analyst', 'The Gambler', 'The Liar', 'The Optimist'] });
    let result = await run();
    assert.equal(result.fallback, true);
    assert.equal(result.totalBallots, 2);
    assert.match(result.reasoning, /No point was awarded/);

    ({ run } = setup({ failClosingFor: participants.slice(1).map((p) => p.name) }));
    result = await run();
    assert.equal(result.fallback, true);
  } finally { restore(); }
});

test('tally counts only known candidates and finds all leaders', () => {
  const { voting } = setup();
  const { rows, leaders } = voting.tally(
    [{ choiceId: 1 }, { choiceId: 2 }, { choiceId: 2 }, { choiceId: 1 }, { choiceId: 99 }],
    [1, 2, 3]
  );
  assert.deepEqual(leaders.sort(), [1, 2]);
  assert.equal(rows.find((r) => r.id === 3).votes, 0);
  assert.deepEqual(voting.tally([], [1, 2]).leaders, []);
});
