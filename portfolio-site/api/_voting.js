// The Council's vote.
//
//  1. Closing answers: every elder (in parallel) writes their final 2-3 sentence
//     answer to the question, in character, informed by the debate.
//  2. Ballots: every elder (in parallel) votes for the best answer for the
//     person who asked. Answers are shown WITHOUT names, in a fresh random order
//     for each voter (so position and name bias don't decide it), and an elder
//     never sees, or can vote for, their own answer.
//  3. Most votes wins. A tie goes to a runoff between the tied answers, voted on
//     by everyone else; a tie after that is broken by drawing lots.
//
// The winner's closing answer is the answer given to the user.
const { chat, describeError } = require('./_openai');
const { LIMITS, clampText, shuffle, pickRandom } = require('./_council-utils');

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

// participants: elders in speaking order. transcript: [{ elder, content }].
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

  const describeBallots = (ballots, round) =>
    ballots.map((b) => ({
      round,
      voterId: b.voterId,
      voter: byId.get(b.voterId).name,
      choiceId: b.choiceId,
      choice: byId.get(b.choiceId).name,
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
      tally: [],
      runoff: null,
      ballots: describeBallots(ballots, 1),
      closings,
      totalBallots: ballots.length,
      tieBrokenRandomly: false,
      fallback: true,
    };
  };

  if (closings.length < 2) return fallback();

  // 2. First round
  const firstBallots = await ballotRound({
    model,
    question,
    voters: participants,
    candidates: closings,
    random,
  });
  if (firstBallots.length < MIN_BALLOTS) return fallback(firstBallots);

  const first = tally(firstBallots, closings.map((c) => c.id));
  const tallyRows = (rows) => rows.map((r) => ({ id: r.id, name: byId.get(r.id).name, votes: r.votes }));

  let winnerId = first.leaders.length === 1 ? first.leaders[0] : null;
  let decidingBallots = firstBallots;
  let runoff = null;
  let tieBrokenRandomly = false;
  let reasoning;

  // 3. Runoff between tied answers, voted on by everyone who isn't in it
  if (!winnerId) {
    const tied = closings.filter((c) => first.leaders.includes(c.id));
    const outsiders = participants.filter((e) => !first.leaders.includes(e.id));
    const runoffBallots = await ballotRound({
      model,
      question,
      voters: outsiders.length ? outsiders : participants,
      candidates: tied,
      random,
    });
    const second = tally(runoffBallots, tied.map((c) => c.id));
    runoff = {
      candidates: tied.map((c) => c.name),
      tally: tallyRows(second.rows),
      totalBallots: runoffBallots.length,
    };

    if (second.leaders.length === 1) {
      winnerId = second.leaders[0];
      const won = second.rows[0].votes;
      reasoning = `Tied in the first vote, then won the runoff with ${won} of ${runoffBallots.length} votes.`;
    } else {
      const pool = second.leaders.length ? second.leaders : first.leaders;
      winnerId = pickRandom(pool, random);
      tieBrokenRandomly = true;
      reasoning = 'Still tied after a runoff, so the chair drew lots between the tied answers.';
    }
    decidingBallots = runoffBallots;
  } else {
    reasoning = `Won ${first.rows[0].votes} of ${firstBallots.length} votes.`;
  }

  const winner = byId.get(winnerId);
  return {
    winner: winner.name,
    winnerId,
    summary: answerById.get(winnerId) || '',
    reasoning,
    votes: supportersByName(decidingBallots, byId),
    tally: tallyRows(first.rows),
    runoff,
    ballots: [
      ...describeBallots(firstBallots, 1),
      ...(runoff ? describeBallots(decidingBallots, 2) : []),
    ],
    closings,
    totalBallots: firstBallots.length,
    tieBrokenRandomly,
    fallback: false,
  };
}

module.exports = { runVote, tally, MIN_BALLOTS, FALLBACK_REASONING };
