// The Council's vote.
//
//  1. Closing answers: every elder (in parallel) writes their final 2-3 sentence
//     answer to the question, in character, informed by the debate.
//  2. Ballots: every elder (in parallel) votes for the best answer for the
//     person who asked. Answers are shown WITHOUT names, in a fresh random order
//     for each voter (so position and name bias don't decide it), and an elder
//     never sees, or can vote for, their own answer.
//     Meanwhile a clerk groups the answers into positions (see _positions.js):
//     four answers saying "Spain" are one position, not four rivals.
//  3. Votes count for the position of the answer they chose; the position with
//     the most votes wins. A tie between positions goes to a runoff between them
//     (one answer stands for each), voted on by everyone else; a tie after that
//     is broken by drawing lots.
//  4. The point goes to the elder who held the winning position longest without
//     switching away (see pickHolder), and their final answer is the one the
//     visitor receives. Without a usable grouping every answer is its own
//     position, so this reduces to "most-voted answer wins".
const { chat, describeError } = require('./_openai');
const { LIMITS, clampText, shuffle, pickRandom } = require('./_council-utils');
const { groupPositions, pickHolder } = require('./_positions');

const LETTERS = 'ABCDEFGHIJKLMNOP';

// Fewer valid ballots than this and the vote doesn't count (no point awarded).
const MIN_BALLOTS = 3;

const FALLBACK_REASONING =
  'The council could not complete its vote, so the chair picked an answer. No point was awarded.';

function persona(elder) {
  return `You are ${elder.name}. Personality: ${elder.description}\nStay fully in character.`;
}

function formatTranscript(transcript) {
  return transcript.map((m) => `${m.elder}: ${m.content}`).join('\n\n');
}

async function closingAnswer({ model, elder, question, transcriptText }) {
  try {
    const answer = await chat({
      model,
      messages: [
        { role: 'system', content: persona(elder) },
        {
          role: 'user',
          content: `The council has finished debating this question from a visitor: "${question}"

The debate:
${transcriptText}

Now give your FINAL ANSWER to the visitor in 2-3 sentences, speaking directly to them in your own voice.
The council will vote on which elder's final answer to give them, so actually answer the question.
No attacks on other elders this time and no hedging.
Write plain sentences: no Markdown, so no asterisks, bold, bullet points or headings.`,
        },
      ],
      temperature: 0.8,
      max_tokens: 300,
    });
    return clampText(answer, LIMITS.message) || null;
  } catch (error) {
    console.error(`Closing answer failed for ${elder.name}:`, describeError(error));
    return null;
  }
}

// options: [{ id, answer }] - never includes the voter's own answer.
// Returns { choiceId, reason } or null if the ballot is spoiled.
async function castBallot({ model, voter, question, options, random }) {
  const shuffled = shuffle(options, random);
  const lettered = shuffled.map((option, i) => ({ ...option, letter: LETTERS[i] }));
  const list = lettered.map((o) => `${o.letter}) ${o.answer}`).join('\n\n');

  try {
    const content = await chat({
      model,
      messages: [
        { role: 'system', content: persona(voter) },
        {
          role: 'user',
          content: `A visitor asked the council: "${question}"

These are the other elders' final answers (names hidden; your own answer is not listed):

${list}

Vote for the ONE answer that would best serve the visitor. Judge it through your own personality and values,
but remember you are choosing the answer they will actually receive.

Respond with JSON only, in this format: {"choice": "<letter>", "reason": "<one short plain sentence, in character, no Markdown>"}`,
        },
      ],
      temperature: 0.4,
      max_tokens: 200,
      response_format: { type: 'json_object' },
    });

    const parsed = JSON.parse(content);
    const letter = String((parsed && parsed.choice) || '')
      .toUpperCase()
      .replace(/[^A-Z]/g, '')
      .charAt(0);
    const picked = lettered.find((o) => o.letter === letter);
    if (!picked) return null;
    return { choiceId: picked.id, reason: clampText(parsed.reason, 240) };
  } catch (error) {
    console.error(`Ballot failed for ${voter.name}:`, describeError(error));
    return null;
  }
}

// One round of voting. Returns ballots [{ voterId, choiceId, reason }].
async function ballotRound({ model, question, voters, candidates, random }) {
  const results = await Promise.all(
    voters.map(async (voter) => {
      const options = candidates.filter((c) => c.id !== voter.id);
      if (!options.length) return null;
      const ballot = await castBallot({ model, voter, question, options, random });
      return ballot ? { voterId: voter.id, ...ballot } : null;
    })
  );
  return results.filter(Boolean);
}

// Counts ballots for the given candidate ids. Returns rows sorted by votes and the leaders.
function tally(ballots, candidateIds) {
  const counts = new Map(candidateIds.map((id) => [id, 0]));
  for (const ballot of ballots) {
    if (counts.has(ballot.choiceId)) counts.set(ballot.choiceId, counts.get(ballot.choiceId) + 1);
  }
  const rows = [...counts.entries()]
    .map(([id, votes]) => ({ id, votes }))
    .sort((a, b) => b.votes - a.votes);
  const top = rows.length ? rows[0].votes : 0;
  const leaders = top > 0 ? rows.filter((r) => r.votes === top).map((r) => r.id) : [];
  return { rows, leaders };
}

function supportersByName(ballots, byId) {
  const votes = {};
  for (const ballot of ballots) {
    const candidate = byId.get(ballot.choiceId);
    const voter = byId.get(ballot.voterId);
    if (!candidate || !voter) continue;
    (votes[candidate.name] = votes[candidate.name] || []).push(voter.name);
  }
  return votes;
}

const joinNames = (names) =>
  names.length <= 2 ? names.join(' and ') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;

// Why the point went to this member of the winning camp.
function creditLine(name, why) {
  if (why === 'held') return ` ${name} held it longest, so the point goes to them.`;
  if (why === 'votes') return ` ${name}'s answer for it drew the most votes, so the point goes to them.`;
  if (why === 'order') return ` ${name} spoke first of those who held it, so the point goes to them.`;
  return '';
}

// participants: elders in speaking order. transcript: [{ elderId?, elder, content }].
async function runVote({ model, question, participants, transcript, random = Math.random }) {
  const byId = new Map(participants.map((e) => [e.id, e]));
  const transcriptText = formatTranscript(transcript);

  // 1. Closing answers
  const answers = await Promise.all(
    participants.map((elder) => closingAnswer({ model, elder, question, transcriptText }))
  );
  const closings = participants
    .map((elder, i) => ({ id: elder.id, name: elder.name, answer: answers[i] }))
    .filter((c) => c.answer);
  const answerById = new Map(closings.map((c) => [c.id, c.answer]));

  const describeBallots = (ballots, round, labelOf) =>
    ballots.map((b) => ({
      round,
      voterId: b.voterId,
      voter: byId.get(b.voterId).name,
      choiceId: b.choiceId,
      choice: byId.get(b.choiceId).name,
      ...(labelOf ? { position: labelOf(b.choiceId) } : {}),
      reason: b.reason,
    }));

  const fallback = (ballots = []) => {
    const pool = closings.length ? closings : participants;
    const pick = pickRandom(pool, random);
    return {
      winner: pick.name,
      winnerId: pick.id,
      summary: answerById.get(pick.id) || '',
      reasoning: FALLBACK_REASONING,
      votes: {},
      supporters: [],
      tally: [],
      positions: [],
      positionTally: [],
      winningPositionId: null,
      grouped: false,
      runoff: null,
      ballots: describeBallots(ballots, 1),
      closings,
      totalBallots: ballots.length,
      tieBrokenRandomly: false,
      fallback: true,
    };
  };

  if (closings.length < 2) return fallback();

  // 2. First round, with the clerk grouping the answers into positions alongside it
  const [firstBallots, grouping] = await Promise.all([
    ballotRound({ model, question, voters: participants, candidates: closings, random }),
    groupPositions({ model, question, transcript, closings }),
  ]);
  if (firstBallots.length < MIN_BALLOTS) return fallback(firstBallots);

  const positionOfAnswer = new Map();
  for (const position of grouping.positions) {
    for (const id of position.memberIds) positionOfAnswer.set(id, position.id);
  }
  const positionById = new Map(grouping.positions.map((p) => [p.id, p]));
  const labelOfAnswer = (answerId) => (positionById.get(positionOfAnswer.get(answerId)) || {}).label;
  const asPositionBallots = (ballots) => ballots.map((b) => ({ ...b, choiceId: positionOfAnswer.get(b.choiceId) }));

  const answerTally = tally(firstBallots, closings.map((c) => c.id));
  const answerVotes = new Map(answerTally.rows.map((r) => [r.id, r.votes]));
  const tallyRows = (rows) => rows.map((r) => ({ id: r.id, name: byId.get(r.id).name, votes: r.votes }));
  const positionRows = (rows) =>
    rows.map((r) => ({ id: r.id, label: positionById.get(r.id).label, votes: r.votes }));

  const holders = new Map(
    grouping.positions.map((position) => [
      position.id,
      pickHolder({ position, transcript, stanceByTurn: grouping.stanceByTurn, answerVotes, order: participants }),
    ])
  );

  // 3. Count by position
  const first = tally(asPositionBallots(firstBallots), grouping.positions.map((p) => p.id));
  let winningPositionId = first.leaders.length === 1 ? first.leaders[0] : null;
  let decidingBallots = firstBallots;
  let runoff = null;
  let tieBrokenRandomly = false;
  let outcome;

  if (!winningPositionId) {
    // Runoff between the tied positions; each is represented by its holder's answer.
    const tiedIds = first.leaders.length ? first.leaders : grouping.positions.map((p) => p.id);
    const representatives = tiedIds.map((pid) => closings.find((c) => c.id === holders.get(pid).id));
    const outsiders = participants.filter((e) => !representatives.some((r) => r.id === e.id));
    const runoffBallots = await ballotRound({
      model,
      question,
      voters: outsiders.length ? outsiders : participants,
      candidates: representatives,
      random,
    });
    const second = tally(asPositionBallots(runoffBallots), tiedIds);
    runoff = {
      candidates: tiedIds.map((pid) => positionById.get(pid).label),
      positionIds: tiedIds,
      representatives: representatives.map((r) => ({ positionId: positionOfAnswer.get(r.id), id: r.id, name: r.name })),
      tally: positionRows(second.rows),
      totalBallots: runoffBallots.length,
    };
    if (second.leaders.length === 1) {
      winningPositionId = second.leaders[0];
      outcome = { kind: 'runoff', won: second.rows[0].votes, of: runoffBallots.length, tiedIds };
    } else {
      winningPositionId = pickRandom(second.leaders.length ? second.leaders : tiedIds, random);
      tieBrokenRandomly = true;
      outcome = { kind: 'lots', tiedIds };
    }
    decidingBallots = runoffBallots;
  } else {
    outcome = { kind: 'majority', won: first.rows[0].votes, of: firstBallots.length };
  }

  // 4. The point goes to whoever held the winning position longest
  const winningPosition = positionById.get(winningPositionId);
  const holder = holders.get(winningPositionId);
  const winner = byId.get(holder.id);
  const camp = winningPosition.memberIds.length > 1;
  const credit = camp ? creditLine(winner.name, holder.why) : '';
  const label = winningPosition.label;
  const anyCamp = (ids) => ids.some((pid) => positionById.get(pid).memberIds.length > 1);

  let reasoning;
  if (outcome.kind === 'majority') {
    if (camp && grouping.positions.length === 1) reasoning = `Every elder landed on ${label}.${credit}`;
    else if (camp) reasoning = `${label} won ${outcome.won} of ${outcome.of} votes.${credit}`;
    else reasoning = `Won ${outcome.won} of ${outcome.of} votes.`;
  } else if (outcome.kind === 'runoff') {
    reasoning = anyCamp(outcome.tiedIds)
      ? `${joinNames(outcome.tiedIds.map((pid) => positionById.get(pid).label))} tied in the first vote, then ${label} won the runoff with ${outcome.won} of ${outcome.of} votes.${credit}`
      : `Tied in the first vote, then won the runoff with ${outcome.won} of ${outcome.of} votes.`;
  } else {
    reasoning = anyCamp(outcome.tiedIds)
      ? `Still tied after a runoff, so the chair drew lots between the tied positions.${credit}`
      : 'Still tied after a runoff, so the chair drew lots between the tied answers.';
  }

  // Everyone whose deciding ballot went to an answer in the winning position
  const supporters = decidingBallots
    .filter((b) => positionOfAnswer.get(b.choiceId) === winningPositionId)
    .map((b) => byId.get(b.voterId).name);

  return {
    winner: winner.name,
    winnerId: winner.id,
    summary: answerById.get(winner.id) || '',
    reasoning,
    votes: supportersByName(decidingBallots, byId),
    supporters,
    tally: tallyRows(answerTally.rows),
    positions: grouping.positions.map((p) => ({
      id: p.id,
      label: p.label,
      memberIds: p.memberIds,
      votes: (first.rows.find((r) => r.id === p.id) || {}).votes || 0,
      holderId: holders.get(p.id).id,
      heldFromTurn: holders.get(p.id).heldFrom,
    })),
    positionTally: positionRows(first.rows),
    winningPositionId,
    grouped: grouping.grouped,
    runoff,
    ballots: [
      ...describeBallots(firstBallots, 1, labelOfAnswer),
      ...(runoff ? describeBallots(decidingBallots, 2, labelOfAnswer) : []),
    ],
    closings: closings.map((c) => ({ ...c, positionId: positionOfAnswer.get(c.id) })),
    totalBallots: firstBallots.length,
    tieBrokenRandomly,
    fallback: false,
  };
}

module.exports = { runVote, tally, MIN_BALLOTS, FALLBACK_REASONING };
