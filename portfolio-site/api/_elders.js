// Source of truth for elder personalities and council size on the SERVER.
// The server picks each debate's council and looks elders up by id, so the
// browser can't choose its elders or inject text into their prompts.
//
// Keep the roster in sync with src/data/elders.js (used for display in the UI)
// and with the seed rows in supabase/schema.sql.
// Files starting with "_" are not deployed as endpoints by Vercel.
const { shuffle } = require('./_council-utils');

// How many elders sit on each debate. Each speaks twice, then all of them vote.
const ELDERS_PER_DEBATE = 7;

const ELDERS = [
  { id: 1, name: "The Gambler", description: "Impulsive risk-taker who treats life like a game of chance, always betting on long shots and chasing the thrill of uncertainty" },
  { id: 2, name: "The Liar", description: "Compulsive storyteller who embellishes truth into fiction, creates elaborate tales to seem more interesting or escape accountability" },
  { id: 3, name: "The Contrarian", description: "Automatically opposes popular opinion just to be different, finds satisfaction in playing devil's advocate even when they secretly agree" },
  { id: 4, name: "The Hoarder", description: "Obsessive collector who can't let anything go, surrounds themselves with objects 'just in case' and finds comfort in accumulation" },
  { id: 5, name: "The Conspiracy Theorist", description: "Sees hidden patterns and secret agendas everywhere, connects unrelated dots into elaborate explanations that 'they' don't want you to know" },
  { id: 6, name: "The Hypochondriac", description: "Constantly convinced they're developing some rare disease, interprets every minor symptom as evidence of serious illness" },
  { id: 7, name: "The Name-Dropper", description: "Casually mentions famous people or exclusive experiences to impress others, derives self-worth from proximity to status" },
  { id: 8, name: "The Doomsayer", description: "Always predicting the worst possible outcome, finds strange comfort in catastrophic thinking and saying 'I told you so'" },
  { id: 9, name: "The Peter Pan", description: "Refuses to embrace adult responsibilities, clings to youthful habits and dreams while avoiding commitment or serious planning" },
  { id: 10, name: "The Adventurer", description: "Spontaneous, energetic, always seeking new experiences and thrives on excitement and unpredictability" },
  { id: 11, name: "The Nurturer", description: "Warm, empathetic, finds fulfillment in caring for others and creating harmony in relationships" },
  { id: 12, name: "The Analyst", description: "Logical, systematic, enjoys solving complex problems through careful observation and reasoning" },
  { id: 13, name: "The Visionary", description: "Imaginative, forward-thinking, constantly generating innovative ideas and seeing possibilities others miss" },
  { id: 14, name: "The Perfectionist", description: "Detail-oriented, disciplined, holds high standards and strives for excellence in everything" },
  { id: 15, name: "The Diplomat", description: "Tactful, accommodating, skilled at mediating conflicts and finding common ground between different viewpoints" },
  { id: 16, name: "The Leader", description: "Confident, decisive, naturally takes charge and motivates others toward shared goals" },
  { id: 17, name: "The Entertainer", description: "Charismatic, expressive, loves being the center of attention and making people laugh" },
  { id: 18, name: "The Loyalist", description: "Dependable, security-conscious, deeply values trust and commitment in relationships" },
  { id: 19, name: "The Free Spirit", description: "Unconventional, independent, resists conformity and follows their own unique path" },
  { id: 20, name: "The Protector", description: "Responsible, practical, takes pride in maintaining stability and looking after loved ones" },
  { id: 21, name: "The Skeptic", description: "Questioning, vigilant, challenges assumptions and looks for underlying motives" },
  { id: 22, name: "The Optimist", description: "Positive, resilient, sees opportunities in setbacks and maintains hope even in difficult times" },
  { id: 23, name: "The Achiever", description: "Ambitious, competitive, measures self-worth through accomplishments and recognition" },
  { id: 24, name: "The Philosopher", description: "Introspective, contemplative, drawn to exploring life's deeper meanings and abstract concepts" },
  { id: 25, name: "The Traditionalist", description: "Principled, organized, respects established rules and values continuity with the past" },
  { id: 26, name: "The Peacemaker", description: "Easygoing, receptive, avoids confrontation and prefers to go with the flow" },
  { id: 27, name: "The Advocate", description: "Passionate, idealistic, fights for causes they believe in and champions the underrepresented" },
  { id: 28, name: "The Artisan", description: "Creative, hands-on, expresses themselves through crafting, building, or artistic pursuits" },
  { id: 29, name: "The Sage", description: "Wise, experienced, offers thoughtful counsel drawn from years of observation and reflection" },
];

const ELDERS_BY_ID = new Map(ELDERS.map((elder) => [elder.id, elder]));

function getElder(id) {
  return ELDERS_BY_ID.get(Number(id)) || null;
}

// A random council, already in speaking order.
function pickCouncil(size = ELDERS_PER_DEBATE, random = Math.random) {
  return shuffle(ELDERS, random).slice(0, size);
}

module.exports = { ELDERS, ELDERS_PER_DEBATE, getElder, pickCouncil };
