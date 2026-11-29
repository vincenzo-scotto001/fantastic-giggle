// API endpoint for Council of Elders debates (POST /api/council).
//
// A debate is three kinds of request, all rate limited:
//   start         -> the server picks 7 elders and their speaking order, and
//                    returns a signed debate token
//   elderResponse -> the next elder in order speaks (2 rounds); each reply comes
//                    with a signature over the transcript so far
//   voting        -> every elder gives a closing answer and votes for the best
//                    one (see _voting.js); the winner gets one leaderboard point
//
// The token + transcript signature mean the browser can't choose the elders,
// speak out of turn, edit what an elder said or replay a debate for points.
const crypto = require('crypto');
const { chat, describeError, DEFAULT_MODEL } = require('./_openai');
const { applyCors, readBody } = require('./_http');
const { getElder, pickCouncil } = require('./_elders');
const { recordDebate } = require('./_leaderboard');
const { LIMITS, clampText, parseContents } = require('./_council-utils');
const { createDebateToken, verifyDebateToken, transcriptMac, verifyTranscript } = require('./_tokens');
const { RATE_LIMITS, enforceRateLimits } = require('./_rate-limit');
const { runVote } = require('./_voting');
const { MOVES, pickMove, findRepetition, openingsUsed } = require('./_debate-style');

const MODEL = process.env.COUNCIL_MODEL || DEFAULT_MODEL; // gpt-6.1-terra
const ROUNDS = 2;
const ACTIONS = new Set(['start', 'elderResponse', 'voting']);

module.exports = async (req, res) => {
  applyCors(res);

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).end(`Method ${req.method} Not Allowed`);
  }

  const { action, data } = readBody(req);
  const payload = data && typeof data === 'object' ? data : {};

  if (!ACTIONS.has(action)) {
    return res.status(400).json({ error: 'Invalid action' });
  }

  try {
    if (!(await enforceRateLimits(req, res, [RATE_LIMITS.councilCallsPerIp]))) return undefined;

    switch (action) {
      case 'start':
        return await handleStart(payload, req, res);
      case 'elderResponse':
        return await handleElderResponse(payload, res);
      default:
        return await handleVoting(payload, req, res);
    }
  } catch (error) {
    console.error('Council API Error:', error);
    return res.status(500).json({ error: 'Failed to process request' });
  }
};

function badRequest(res, message, status = 400) {
  return res.status(status).json({ error: message });
}

const publicElder = ({ id, name }) => ({ id, name });

// ---------------------------------------------------------------------------
// start
// ---------------------------------------------------------------------------
async function handleStart(data, req, res) {
  const question = clampText(data.question, LIMITS.question);
  if (!question) return badRequest(res, 'A question is required');

  // Per-visitor limit first, so one visitor can't burn the site-wide budget.
  const allowed = await enforceRateLimits(req, res, [RATE_LIMITS.debatesPerIp, RATE_LIMITS.debatesGlobal]);
  if (!allowed) return undefined;

  const council = pickCouncil();
  const id = crypto.randomUUID();
  const token = createDebateToken({ id, question, order: council.map((e) => e.id) });

  return res.status(200).json({
    debateId: id,
    token,
    elders: council.map(publicElder),
    rounds: ROUNDS,
    turns: council.length * ROUNDS,
  });
}

// Validates the token and the transcript the client sent back.
// Returns { debate, council, contents } or sends a 400 and returns null.
function loadDebate(data, res) {
  const debate = verifyDebateToken(data.token);
  if (!debate) {
    badRequest(res, 'This debate has expired or is invalid. Please ask again.');
    return null;
  }

  const council = debate.o.map(getElder);
  if (council.some((elder) => !elder)) {
    badRequest(res, 'This debate has expired or is invalid. Please ask again.');
    return null;
  }

  const contents = parseContents(data.previousMessages, council.length * ROUNDS);
  if (!contents) {
    badRequest(res, 'Invalid debate transcript');
    return null;
  }
  if (contents.length && !verifyTranscript(debate.id, contents, data.transcriptMac)) {
    badRequest(res, 'The debate transcript does not match');
    return null;
  }

  return { debate, council, contents };
}

// Speaker of each message is implied by the speaking order in the token.
function buildTranscript(council, contents) {
  return contents.map((content, i) => {
    const elder = council[i % council.length];
    return { elderId: elder.id, elder: elder.name, content };
  });
}

// ---------------------------------------------------------------------------
// elderResponse
// ---------------------------------------------------------------------------
async function handleElderResponse(data, res) {
  const loaded = loadDebate(data, res);
  if (!loaded) return undefined;
  const { debate, council, contents } = loaded;

  const turn = contents.length;
  if (turn >= council.length * ROUNDS) return badRequest(res, 'The debate is already over');

  const elder = council[turn % council.length];
  const requestedId = data.elder && data.elder.id;
  if (requestedId !== undefined && requestedId !== null && Number(requestedId) !== elder.id) {
    return badRequest(res, "It is not this elder's turn", 409);
  }

  const round = Math.floor(turn / council.length);
  const question = debate.q;
  const previousMessages = buildTranscript(council, contents);
  const transcriptText = previousMessages.map((m) => `${m.elder}: ${m.content}`).join('\n\n');
  const names = council.map((e) => e.name);
  const move = pickMove(debate.id, turn, council.length);

  const systemPrompt = `You are ${elder.name}. Personality: ${elder.description}
Your voice: ${elder.voice}

The Council of Elders is debating a visitor's question. It is a real argument between strong characters who barely tolerate each other: hold your ground, react to what the others actually said, and play your personality to the hilt. Push back with substance (a reason, an example, a consequence), not with stock insults, and speak with conviction, without hedging.

Keep it to 2-3 punchy sentences in your own voice. Write plain spoken sentences: no Markdown, so no asterisks, bold, bullet points or headings. Never start the way another elder started, and never reuse a phrase someone in this debate already used.`;

  const openings = contents.length ? `\nOpenings already used, so start differently: ${openingsUsed(contents)}` : '';
  let userPrompt;
  if (turn === 0) {
    userPrompt = `The council convenes to debate: "${question}"

You speak first. Take a clear, specific position the others can push back on, and give the reason only you would give. 2-3 sentences.`;
  } else if (round === 0) {
    const lastMessage = previousMessages[previousMessages.length - 1];
    userPrompt = `The council is debating: "${question}"

The debate so far:
${transcriptText}

${lastMessage.elder} just spoke. Your move: ${MOVES[move]}${openings}

2-3 sentences.`;
  } else {
    const ownPoint = previousMessages[turn - council.length];
    userPrompt = `The council is debating: "${question}"

This is round 2, the last round before everyone gives a final answer. The debate so far:
${transcriptText}

Your round 1 point was: "${ownPoint.content}" Stay consistent with it unless someone genuinely changed your mind.
Your move: ${MOVES[move]}${openings}

2-3 sentences.`;
  }

  const ask = (extra = []) =>
    chat({
      model: MODEL,
      messages: [{ role: 'system', content: systemPrompt }, { role: 'user', content: userPrompt }, ...extra],
      temperature: 0.9,
      max_tokens: 300,
    });

  let response = '';
  let rewritten = false;
  try {
    response = clampText(await ask(), LIMITS.message);
    // One rewrite if the reply sounds scripted; the rewrite stands either way.
    const problem = response && findRepetition(response, contents, names);
    if (problem) {
      const retry = clampText(
        await ask([
          { role: 'assistant', content: response },
          {
            role: 'user',
            content: `That draft ${problem}. Rewrite it so it sounds like no one else in this debate: a different opening, no stock lines, the same position and move. 2-3 sentences, plain text.`,
          },
        ]),
        LIMITS.message
      );
      if (retry) {
        response = retry;
        rewritten = true;
      }
    }
  } catch (error) {
    console.error('Error generating elder response:', describeError(error));
  }

  // If the model failed, the elder "passes" with a stock line. It is signed like
  // any other message, so the debate can carry on.
  const degraded = !response;
  if (degraded) {
    response = `As ${elder.name}, I believe we need to carefully consider all aspects of this question.`;
  }

  return res.status(200).json({
    response,
    transcriptMac: transcriptMac(debate.id, [...contents, response]),
    elderId: elder.id,
    turn,
    round,
    degraded,
    rewritten,
  });
}

// ---------------------------------------------------------------------------
// voting
// ---------------------------------------------------------------------------
async function handleVoting(data, req, res) {
  const loaded = loadDebate(data, res);
  if (!loaded) return undefined;
  const { debate, council, contents } = loaded;

  if (contents.length !== council.length * ROUNDS) {
    return badRequest(res, 'The debate is not finished yet');
  }

  const allowed = await enforceRateLimits(req, res, [RATE_LIMITS.votesPerIp, RATE_LIMITS.votesGlobal]);
  if (!allowed) return undefined;

  const transcript = buildTranscript(council, contents);
  const result = await runVote({ model: MODEL, question: debate.q, participants: council, transcript });

  let pointsAwarded = false;
  try {
    pointsAwarded = await recordDebate({
      id: debate.id,
      question: debate.q,
      participants: council,
      transcript,
      closings: result.closings,
      ballots: result.ballots,
      winner: getElder(result.winnerId),
      award: !result.fallback,
    });
  } catch (error) {
    console.error('Error saving debate result:', (error && error.message) || error);
  }

  return res.status(200).json({ ...result, debateId: debate.id, pointsAwarded });
}
