// Positions: the distinct answers the council actually gave.
//
// Seven final answers are often only two or three positions ("Spain" four
// times, "New Zealand" three times). A neutral clerk call groups the answers
// into positions and tags which position each debate message argued for, so
// votes can be counted per position and the point can go to the elder who held
// the winning position longest. If the clerk fails, every answer is its own
// position, which is exactly how voting worked before.
const { chat, describeError } = require('./_openai');
const { clampText } = require('./_council-utils');

const LETTERS = 'ABCDEFGHIJKLMNOP';

function individualPositions(closings) {
  return closings.map((c, i) => ({ id: `P${i + 1}`, label: c.name, memberIds: [c.id] }));
}

function cleanLabel(label) {
  return clampText(String(label || '').replace(/[*_`#]/g, '').trim(), 40);
}

// Parses and checks the clerk's JSON. Returns { positions, stanceByTurn } or null.
function parseGrouping(content, closings, turns) {
  let parsed;
  try {
    parsed = JSON.parse(content);
  } catch {
    return null;
  }
  if (!parsed || !Array.isArray(parsed.positions) || !parsed.positions.length) return null;

  const letterToId = new Map(closings.map((c, i) => [LETTERS[i], c.id]));
  const seen = new Set();
  const positions = [];
  for (const raw of parsed.positions) {
    const label = cleanLabel(raw && raw.label);
    const answers = Array.isArray(raw && raw.answers) ? raw.answers : [];
    const memberIds = [];
    for (const letter of answers) {
      const id = letterToId.get(String(letter).trim().toUpperCase());
      if (id === undefined || seen.has(id)) return null; // unknown or double-booked answer
      seen.add(id);
      memberIds.push(id);
    }
    if (!label || !memberIds.length) return null;
    positions.push({ id: `P${positions.length + 1}`, label, memberIds });
  }
  if (seen.size !== closings.length) return null; // every answer belongs to exactly one position

  const messages = parsed.messages && typeof parsed.messages === 'object' ? parsed.messages : {};
  const stanceByTurn = Array.from({ length: turns }, (_, t) => {
    const n = Number(messages[String(t + 1)]);
    return Number.isInteger(n) && n >= 1 && n <= positions.length ? positions[n - 1].id : null;
  });
  return { positions, stanceByTurn };
}

// transcript: [{ elder, content }] in speaking order. closings: [{ id, name, answer }].
// Returns { grouped, positions: [{ id, label, memberIds }], stanceByTurn: [positionId | null] }.
async function groupPositions({ model, question, transcript, closings }) {
  const debate = transcript.map((m, i) => `${i + 1}. ${m.elder}: ${m.content}`).join('\n');
  const answers = closings.map((c, i) => `${LETTERS[i]}) ${c.answer}`).join('\n');
  try {
    const content = await chat({
      model,
      messages: [
        {
          role: 'system',
          content:
            "You are the Council of Elders' clerk. You sort answers into positions, literally and neutrally. You never judge which answer is best.",
        },
        {
          role: 'user',
          content: `A visitor asked: "${question}"

The debate, numbered:
${debate}

The final answers, lettered:
${answers}

Group the final answers by the position they take on the visitor's question. Answers that recommend the same thing are the same position, even when their reasons differ; answers that recommend different things are different positions. Give each position a short label of 1-4 words (for example "Spain" or "Learn Rust first").
Then, for each numbered debate message, give the number of the position it argues for, or null if it argues for none of them or takes no side.

Respond with JSON only, in this format:
{"positions": [{"label": "<label>", "answers": ["A", "C"]}], "messages": {"1": 1, "2": null}}`,
        },
      ],
      temperature: 0,
      max_tokens: 700,
      response_format: { type: 'json_object' },
    });
    const parsed = parseGrouping(content, closings, transcript.length);
    if (parsed) return { grouped: true, ...parsed };
    console.error('Position grouping returned an unusable result; counting each answer separately.');
  } catch (error) {
    console.error('Position grouping failed:', describeError(error));
  }
  return {
    grouped: false,
    positions: individualPositions(closings),
    stanceByTurn: transcript.map(() => null),
  };
}

// The first debate turn from which an elder held `positionId` without switching
// away, through to their final answer. Messages that take no side don't break it.
// Infinity when they only reached it in their final answer.
function heldFrom(turns, stanceByTurn, positionId) {
  let start = Infinity;
  for (let i = turns.length - 1; i >= 0; i -= 1) {
    const stance = stanceByTurn[turns[i]];
    if (stance === positionId) start = turns[i];
    else if (stance !== null && stance !== undefined) break;
  }
  return start;
}

// Who gets the point for a position: whoever held it longest; then the
// member whose own answer drew the most first-round votes; then speaking order.
function pickHolder({ position, transcript, stanceByTurn, answerVotes, order }) {
  const turnsOf = (id, name) =>
    transcript
      .map((m, t) => ((m.elderId !== undefined ? m.elderId === id : m.elder === name) ? t : -1))
      .filter((t) => t >= 0);
  const ranked = position.memberIds
    .map((id) => {
      const name = order.find((e) => e.id === id)?.name;
      return {
        id,
        from: heldFrom(turnsOf(id, name), stanceByTurn, position.id),
        votes: answerVotes.get(id) || 0,
        seat: order.findIndex((e) => e.id === id),
      };
    })
    .sort((a, b) => a.from - b.from || b.votes - a.votes || a.seat - b.seat);
  const [best, next] = ranked;
  let why = 'only';
  if (next) {
    if (best.from !== next.from) why = 'held';
    else if (best.votes !== next.votes) why = 'votes';
    else why = 'order';
  }
  return { id: best.id, why, heldFrom: Number.isFinite(best.from) ? best.from : null };
}

module.exports = { groupPositions, parseGrouping, heldFrom, pickHolder, individualPositions };
