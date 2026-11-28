// Pure helpers for the Council of Elders API. Kept free of I/O so they can be
// unit tested (see tests/).

const LIMITS = {
  question: 500, // characters in the user's question
  message: 1200, // characters in one elder message / closing answer
  debateTtlSeconds: 60 * 60, // how long a debate token stays valid
};

function clampText(value, max) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, max);
}

// Unbiased Fisher-Yates shuffle; returns a new array.
function shuffle(list, random = Math.random) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function pickRandom(list, random = Math.random) {
  return list[Math.floor(random() * list.length)];
}

// The client echoes back the debate so far as [{ content, ... }]. Returns the
// message texts EXACTLY as sent (they are checked against a signature, so
// nothing may be trimmed or rewritten), or null when the shape is wrong.
function parseContents(raw, maxCount) {
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw) || raw.length > maxCount) return null;
  const contents = [];
  for (const entry of raw) {
    const content = entry && typeof entry === 'object' ? entry.content : undefined;
    if (typeof content !== 'string' || !content || content.length > LIMITS.message) return null;
    contents.push(content);
  }
  return contents;
}

module.exports = { LIMITS, clampText, shuffle, pickRandom, parseContents };
