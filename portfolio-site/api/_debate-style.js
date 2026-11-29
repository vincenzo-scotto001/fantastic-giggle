// Keeps the debate from sounding scripted.
//
//  - Each turn after the opening gets a "move": a kind of reply, not a phrase
//    to copy. Moves are picked per debate and turn (stable if a request is
//    retried) and never repeat the previous two turns' moves.
//  - findRepetition() spots a reply that opens the way an earlier one did, or
//    leans on a stock debate line; the endpoint then asks for one rewrite.
const crypto = require('crypto');

const MOVES = {
  twist: 'Concede one thing the last speaker got right, then turn it against them.',
  question:
    'Put one pointed question to an elder, by name, that exposes the weak spot in their case, then answer it yourself in a few words.',
  lens: 'Make your case entirely through your own obsession and experience, the way only you would argue it.',
  story: 'Make your point with a quick, specific story or example from your own life.',
  escalate: 'Agree with someone, then take their point further than they dared to.',
  blindspot: 'Step back from the back-and-forth and name the thing the whole council is missing.',
  challenge: 'Pick the weakest argument so far, whoever made it, and take it apart with one concrete reason.',
  convert:
    'Say plainly whether anyone changed your mind, and who. If no one did, say what would have and why it did not happen.',
};

const FIRST_ROUND_MOVES = ['twist', 'question', 'lens', 'story', 'escalate', 'blindspot', 'challenge'];
const LAST_ROUND_MOVES = [...FIRST_ROUND_MOVES, 'convert'];

function hashInt(text) {
  return crypto.createHash('sha256').update(text).digest().readUInt32BE(0);
}

// The move for a turn (null for the opening statement).
function pickMove(debateId, turn, councilSize) {
  if (turn <= 0) return null;
  const recent = [];
  let move = null;
  for (let t = 1; t <= turn; t += 1) {
    const pool = Math.floor(t / councilSize) === 0 ? FIRST_ROUND_MOVES : LAST_ROUND_MOVES;
    const options = pool.filter((m) => !recent.includes(m));
    move = options[hashInt(`${debateId}:${t}`) % options.length];
    recent.push(move);
    if (recent.length > 2) recent.shift();
  }
  return move;
}

// Lines the old prompt used to hand out, and their close cousins.
const STOCK_LINES = [
  /missing the point/i,
  /\b(argument|point|idea|logic|take|position) is (absurd|nonsense|delusional|naive|ridiculous)\b/i,
  /\bthat'?s (absolute |utter |complete )?nonsense\b/i,
  /\b(is|are|sounds?) (absurd|delusional)\b/i,
  /worse than (they|you|he|she)('re| are| is)? (admitting|admit|admits)\b/i,
  /\bcouldn'?t be more wrong\b/i,
  /\bdead wrong\b/i,
  /\beveryone('s| is) ignoring\b/i,
];

function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Lowercase words with every council member's name replaced by "<elder>", so
// "The Peter Pan is missing..." and "Hoarder is missing..." read the same.
function normalize(text, names = []) {
  let s = ` ${String(text).toLowerCase()} `;
  for (const name of names) {
    const bare = name.replace(/^the\s+/i, '').toLowerCase();
    s = s.replace(new RegExp(`(the\\s+)?${escapeRegex(bare)}`, 'g'), ' <elder> ');
  }
  return s
    .replace(/[^a-z0-9<>'\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .join(' ');
}

// The first three words, names normalised.
function openingKey(text, names = []) {
  return normalize(text, names).split(' ').slice(0, 3).join(' ');
}

// "The Hoarder is wrong", "Peter Pan's argument is absurd": a verdict on another elder as the opener.
const VERDICT_OPENING = /^<elder> ?('s)? (argument |point |take |idea |logic )?(is|are) (wrong|absurd|naive|delusional|ridiculous)\b/;

// Why a reply sounds scripted, or null. `previous` holds the earlier replies.
function findRepetition(response, previous = [], names = []) {
  const text = String(response || '');
  for (const pattern of STOCK_LINES) {
    const match = text.match(pattern);
    if (match) return `leans on the stock debate line "${match[0]}"`;
  }
  if (VERDICT_OPENING.test(normalize(text, names))) {
    return 'opens by passing a one-word verdict on another elder';
  }
  const key = openingKey(text, names);
  if (key.split(' ').length === 3 && previous.some((p) => openingKey(p, names) === key)) {
    return `opens the same way an earlier reply did ("${text.split(/\s+/).slice(0, 3).join(' ')}...")`;
  }
  return null;
}

// "Openings already used" hint for the prompt: the first few words of each reply.
function openingsUsed(previous = [], limit = 12) {
  return previous
    .slice(-limit)
    .map((p) => `"${String(p).split(/\s+/).slice(0, 4).join(' ')}..."`)
    .join(', ');
}

module.exports = {
  MOVES,
  FIRST_ROUND_MOVES,
  LAST_ROUND_MOVES,
  pickMove,
  findRepetition,
  openingKey,
  openingsUsed,
  STOCK_LINES,
};
