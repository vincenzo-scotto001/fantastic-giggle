// API endpoint for Council of Elders debates (POST /api/council).
//
// Actions: elderResponse | voting | summary
//
// Changes vs. the previous version:
//  - elders are resolved server-side by id (client-sent descriptions are ignored)
//  - all inputs are validated and size-capped
//  - upstream failures return 502 instead of a fake "canned" 200, so the client
//    can retry / decide what to do
//  - the winner returned by the judge is matched back to a real participant
//    (a slightly different spelling used to mean "no winner, nothing shown")
//  - the judge also writes the final summary, saving a whole round trip
//  - the point is awarded here, on the server, only when a real vote happened
const { chat, describeError } = require('./_openai');
const { applyCors, readBody } = require('./_http');
const { getElder } = require('./_elders');
const { awardPoint } = require('./_leaderboard');
const {
  LIMITS,
  clampText,
  cleanTranscript,
  resolveParticipant,
  sanitizeVotes,
  pickRandom,
} = require('./_council-utils');

const MODEL = process.env.COUNCIL_MODEL || 'gpt-4o-mini';
const DEFAULT_REASONING = 'The council reached a decision through deliberation.';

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

  try {
    switch (action) {
      case 'elderResponse':
        return await handleElderResponse(payload, res);
      case 'voting':
        return await handleVoting(payload, res);
      case 'summary':
        return await handleSummary(payload, res);
      default:
        return res.status(400).json({ error: 'Invalid action' });
    }
  } catch (error) {
    console.error('Council API Error:', error);
    return res.status(500).json({ error: 'Failed to process request' });
  }
};

function badRequest(res, message) {
  return res.status(400).json({ error: message });
}

function formatTranscript(messages, separator) {
  return messages.map((m) => `${m.elder}: ${m.content}`).join(separator);
}

// ---------------------------------------------------------------------------
// elderResponse
// ---------------------------------------------------------------------------
async function handleElderResponse(data, res) {
  const elder = getElder(data.elder && data.elder.id);
  if (!elder) return badRequest(res, 'Unknown elder');

  const question = clampText(data.question, LIMITS.question);
  if (!question) return badRequest(res, 'A question is required');

  const previousMessages = cleanTranscript(data.previousMessages);
  const round = Number(data.round) > 0 ? 1 : 0;

  const systemPrompt = `You are ${elder.name}. Personality: ${elder.description}

  You are in a debate. You are NOT a polite collaborator. Your job is to:
  - Hold your position fiercely
  - Mock, dismiss, or aggressively endorse other elders by name
  - Use sharp language: "wrong," "absurd," "exactly right," "naive," "delusional"
  - Never hedge with "I think" or "perhaps" — speak with conviction
  - If you agree with someone, agree LOUDLY and add fuel
  - If you disagree, attack their reasoning, not just state your own view

  Stay 100% in character. The Contrarian contradicts everyone. The Doomsayer catastrophizes. The Optimist is annoyingly cheerful in the face of doom. The Skeptic doubts everything anyone says. Play these traits to the hilt — characters who barely tolerate each other.

  Maximum 2-3 sentences. Be punchy.`;

  const isFirstSpeaker = previousMessages.length === 0;
  const lastMessage = previousMessages[previousMessages.length - 1];

  let userPrompt;
  if (isFirstSpeaker) {
    userPrompt = `The council convenes to debate: "${question}"

  Open the debate. State your position with conviction. Be bold and stake out clear ground that other elders can attack. 2-3 sentences.`;
  } else if (round === 0) {
    userPrompt = `The council is debating: "${question}"

  So far in the debate:
  ${formatTranscript(previousMessages, '\n\n')}

  ${lastMessage.elder} just said: "${lastMessage.content}"

  You MUST do ONE of these — pick whichever fits your personality:
  (a) Directly attack their argument. Quote them or paraphrase, then explain why they're wrong. Use phrases like "That's nonsense because..." or "${lastMessage.elder} is missing the point entirely..."
  (b) Aggressively agree and escalate. "${lastMessage.elder} is right, and it's worse than they're admitting..." then push further.
  (c) Pivot the debate. Call out what everyone is ignoring.

  Do NOT politely add your own separate perspective. You must engage with what was just said. Name names. Be sharp. 2-3 sentences.`;
  } else {
    userPrompt = `The council is debating: "${question}"

  This is round 2. The debate so far:
  ${formatTranscript(previousMessages, '\n\n')}

  Pick the elder you most disagree with and tear into their argument by name. Or, if you've changed your mind because of someone, say who convinced you and why the others are still wrong. No fence-sitting. 2-3 sentences.`;
  }

  try {
    const response = await chat({
      model: MODEL,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.9,
      max_tokens: 200,
    });
    return res.status(200).json({ response });
  } catch (error) {
    console.error('Error generating elder response:', describeError(error));
    return res.status(502).json({ error: 'Elder response unavailable' });
  }
}

// ---------------------------------------------------------------------------
// voting
// ---------------------------------------------------------------------------
async function handleVoting(data, res) {
  const question = clampText(data.question, LIMITS.question);
  if (!question) return badRequest(res, 'A question is required');

  // Resolve participants by id (deduplicated), ignoring any client-sent text.
  const participants = [];
  for (const entry of Array.isArray(data.elders) ? data.elders : []) {
    const elder = getElder(entry && entry.id);
    if (elder && !participants.some((p) => p.id === elder.id)) participants.push(elder);
  }
  if (
    participants.length < LIMITS.minParticipants ||
    participants.length > LIMITS.maxParticipants
  ) {
    return badRequest(res, 'Invalid list of elders');
  }

  const transcript = cleanTranscript(data.debateMessages);
  if (!transcript.length) return badRequest(res, 'The debate transcript is empty');

  const names = participants.map((p) => p.name);

  const votingPrompt = `
    Based on the debate about "${question}", which elder provided the most compelling answer?

    The elders who took part: ${names.join(', ')}.

    Debate summary:
    ${formatTranscript(transcript, '\n')}

    Analyze each elder's argument and determine which one presented the strongest case.
    Consider factors like logic, evidence, persuasiveness, and addressing the core question.
    The winner MUST be exactly one of the elders listed above, spelled exactly as listed.

    Respond with a JSON object in this exact format:
    {
      "winner": "Elder Name",
      "votes": {
        "Elder Name": ["Supporting Elder 1", "Supporting Elder 2"]
      },
      "reasoning": "Brief explanation of why this elder won",
      "summary": "A 2-3 sentence final answer to the question, written from the perspective of the winning elder"
    }
  `;

  let parsed = null;
  try {
    const content = await chat({
      model: MODEL,
      messages: [
        {
          role: 'system',
          content:
            'You are an impartial judge analyzing a debate between council elders. Always respond with valid JSON.',
        },
        { role: 'user', content: votingPrompt },
      ],
      temperature: 0.3,
      max_tokens: 700,
      response_format: { type: 'json_object' },
    });
    parsed = JSON.parse(content);
  } catch (error) {
    console.error('Error conducting voting:', describeError(error));
  }

  const judged = parsed && typeof parsed === 'object' ? resolveParticipant(parsed.winner, participants) : null;

  // The judge failed or named someone who isn't in the room: still give the
  // user a result, but flag it and do NOT award a leaderboard point for it.
  if (!judged) {
    const fallbackWinner = pickRandom(participants);
    return res.status(200).json({
      winner: fallbackWinner.name,
      winnerId: fallbackWinner.id,
      reasoning: DEFAULT_REASONING,
      votes: {},
      summary: '',
      fallback: true,
      pointsAwarded: false,
    });
  }

  let pointsAwarded = false;
  try {
    await awardPoint(judged);
    pointsAwarded = true;
  } catch (error) {
    console.error('Error awarding point:', error && (error.message || error));
  }

  return res.status(200).json({
    winner: judged.name,
    winnerId: judged.id,
    votes: sanitizeVotes(parsed.votes, participants),
    reasoning: clampText(parsed.reasoning, 600) || DEFAULT_REASONING,
    summary: clampText(parsed.summary, 800),
    fallback: false,
    pointsAwarded,
  });
}

// ---------------------------------------------------------------------------
// summary (kept for compatibility; `voting` now returns a summary itself)
// ---------------------------------------------------------------------------
async function handleSummary(data, res) {
  const question = clampText(data.question, LIMITS.question);
  const winner = clampText(data.winner, LIMITS.speakerName);
  const reasoning = clampText(data.reasoning, 600);
  if (!question || !winner) return badRequest(res, 'A question and winner are required');

  const summaryPrompt = `
    Summarize the Council of Elders' decision on the question: "${question}"

    The winning perspective came from ${winner}.
    Reasoning: ${reasoning}

    Provide a 2-3 sentence summary of the council's final answer to the question,
    written from the perspective of ${winner}.
  `;

  try {
    const summary = await chat({
      model: MODEL,
      messages: [{ role: 'user', content: summaryPrompt }],
      temperature: 0.7,
      max_tokens: 150,
    });
    return res.status(200).json({ summary });
  } catch (error) {
    console.error('Error generating summary:', describeError(error));
    return res.status(502).json({ error: 'Summary unavailable' });
  }
}
