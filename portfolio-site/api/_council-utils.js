// Pure helpers for the Council of Elders API: input limits, transcript
// cleaning, and matching the judge's answer back to a real participant.
// Kept free of I/O so they can be unit tested (see tests/).

// Hard caps so this public endpoint can't be used as a free, unbounded GPT proxy.
const LIMITS = {
  question: 500,
  messageContent: 800,
  speakerName: 60,
  transcriptMessages: 40,
  minParticipants: 2,
  maxParticipants: 10,
};

function clampText(value, max) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, max);
}

// [{ elder, content }, ...] with unexpected shapes dropped and lengths capped.
function cleanTranscript(messages) {
  if (!Array.isArray(messages)) return [];
  return messages
    .slice(-LIMITS.transcriptMessages)
    .map((m) => ({
      elder: clampText(m && m.elder, LIMITS.speakerName),
      content: clampText(m && m.content, LIMITS.messageContent),
    }))
    .filter((m) => m.elder && m.content);
}

// "The Contrarian", " the contrarian. " and "Contrarian" all normalise the same.
function normalizeName(name) {
  return String(name || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^the /, '');
}

// Maps whatever name the judge model returned onto a real participant.
// Returns null when it is not (confidently) one of them.
function resolveParticipant(rawName, participants) {
  const wanted = normalizeName(rawName);
  if (!wanted) return null;
  return participants.find((p) => normalizeName(p.name) === wanted) || null;
}

// The judge's `votes` field is model-generated, so rebuild it from scratch:
// only real participants as keys and values, no duplicates.
function sanitizeVotes(rawVotes, participants) {
  const clean = {};
  if (!rawVotes || typeof rawVotes !== 'object' || Array.isArray(rawVotes)) return clean;

  for (const [candidate, supporters] of Object.entries(rawVotes)) {
    const candidateElder = resolveParticipant(candidate, participants);
    if (!candidateElder || !Array.isArray(supporters)) continue;

    const names = new Set();
    for (const supporter of supporters) {
      const supporterElder = resolveParticipant(supporter, participants);
      if (supporterElder) names.add(supporterElder.name);
    }
    if (names.size) clean[candidateElder.name] = [...names];
  }
  return clean;
}

function pickRandom(list) {
  return list[Math.floor(Math.random() * list.length)];
}

module.exports = {
  LIMITS,
  clampText,
  cleanTranscript,
  normalizeName,
  resolveParticipant,
  sanitizeVotes,
  pickRandom,
};
