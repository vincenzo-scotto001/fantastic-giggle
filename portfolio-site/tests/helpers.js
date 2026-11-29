// Test helpers: load an API module with some of its dependencies mocked, and a
// minimal fake of the Vercel/Express-style req/res objects.
const path = require('node:path');

const API_DIR = path.join(__dirname, '..', 'api');

function loadWithMocks(modulePath, mocks = {}) {
  // Fresh copies of every api/ module, so each test gets its own state and
  // picks up the mocks below (modules capture their dependencies at load time).
  for (const key of Object.keys(require.cache)) {
    if (key.startsWith(API_DIR)) delete require.cache[key];
  }
  for (const [id, exports] of Object.entries(mocks)) {
    const resolved = require.resolve(id);
    require.cache[resolved] = { id: resolved, filename: resolved, loaded: true, exports };
  }
  return require(require.resolve(modulePath));
}

function makeRes() {
  return {
    statusCode: 200,
    headers: {},
    body: undefined,
    ended: false,
    setHeader(name, value) { this.headers[name] = value; return this; },
    status(code) { this.statusCode = code; return this; },
    json(payload) { this.body = payload; this.ended = true; return this; },
    end(payload) { this.body = payload; this.ended = true; return this; },
  };
}

// In-memory stand-in for the Supabase client: rate_limit_hit counters,
// council_record_debate (one point per debate id) and simple selects/inserts.
function fakeSupabase({ failRpc = false } = {}) {
  const state = { counters: new Map(), debates: new Map(), points: new Map(), inserts: [], rpcCalls: [] };
  const client = {
    async rpc(name, args) {
      state.rpcCalls.push({ name, args });
      if (failRpc) return { data: null, error: new Error('database unavailable') };
      if (name === 'rate_limit_hit') {
        const k = `${args.p_key}|${args.p_window_seconds}`;
        const c = (state.counters.get(k) || 0) + 1;
        state.counters.set(k, c);
        return { data: c, error: null };
      }
      if (name === 'council_record_debate') {
        if (state.debates.has(args.p_id)) return { data: false, error: null };
        state.debates.set(args.p_id, args);
        if (!args.p_award || args.p_winner_id === null) return { data: false, error: null };
        state.points.set(args.p_winner_id, (state.points.get(args.p_winner_id) || 0) + 1);
        return { data: true, error: null };
      }
      return { data: null, error: new Error(`unknown rpc ${name}`) };
    },
    from(table) {
      return {
        insert: async (rows) => { state.inserts.push({ table, rows }); return { error: null }; },
        select: () => ({
          order: async () => ({ data: [...state.points].map(([id, points]) => ({ id, points })), error: null }),
          limit: async () => ({ data: [], error: null }),
        }),
      };
    },
  };
  return { client, state };
}

const silenceErrors = () => {
  const original = console.error;
  console.error = () => {};
  return () => { console.error = original; };
};

module.exports = {
  loadWithMocks,
  makeRes,
  fakeSupabase,
  silenceErrors,
  api: (name) => path.join(API_DIR, name),
};

// Fake OpenAI for council tests. Elders answer "ANSWER-<name>" as their
// closing statement and vote according to `ballotPlan(voterName, optionNames)`,
// which returns the name to vote for (or anything else to spoil the ballot).
// debateReply(index, elderName, messages) scripts a debate turn; by default each
// reply opens differently so the repetition check leaves it alone.
// grouping(answers, turns) scripts the clerk: answers are [{ letter, name }] and it
// returns the clerk's JSON (object or raw string). By default every answer is its
// own position, which is how voting worked before positions existed.
function fakeCouncilChat({
  grouping = (answers) => ({ positions: answers.map((a) => ({ label: a.name, answers: [a.letter] })), messages: {} }),
  ballotPlan = (voter, options) => options[0],
  failClosingFor = [],
  failBallotFor = [],
  failDebate = () => false,
  debateReply = (index, me) => `Point ${index + 1}: ${me} says something sharp.`,
} = {}) {
  const calls = { debate: [], debateMessages: [], closing: [], ballots: [], clerk: [], models: new Set() };
  const nameOf = (system) => (system.match(/^You are (.+?)\. Personality/) || [])[1];

  const chat = async ({ model, messages, response_format }) => {
    calls.models.add(model);
    const me = nameOf(messages[0].content);
    const user = messages[1].content;

    if (user.includes('FINAL ANSWER')) {
      calls.closing.push(me);
      if (failClosingFor.includes(me)) throw new Error('closing failed');
      return `ANSWER-${me}`;
    }

    if (user.includes('Group the final answers')) {
      const answers = [...user.matchAll(/^([A-P])\) ANSWER-(.+)$/gm)].map((m) => ({ letter: m[1], name: m[2] }));
      const turns = [...user.matchAll(/^\d+\. /gm)].length;
      calls.clerk.push({ answers, turns, user });
      const out = grouping(answers, turns);
      return typeof out === 'string' ? out : JSON.stringify(out);
    }

    if (response_format) {
      const options = [...user.matchAll(/^([A-P])\) ANSWER-(.+)$/gm)].map((m) => ({ letter: m[1], name: m[2] }));
      calls.ballots.push({ voter: me, options });
      if (failBallotFor.includes(me)) throw new Error('ballot failed');
      const pick = ballotPlan(me, options.map((o) => o.name));
      const chosen = options.find((o) => o.name === pick);
      return JSON.stringify({ choice: chosen ? chosen.letter : 'Z', reason: `${me} approves.` });
    }

    calls.debate.push(me);
    calls.debateMessages.push(messages);
    const index = calls.debate.length - 1;
    if (failDebate(index, me)) throw new Error('debate turn failed');
    return debateReply(index, me, messages);
  };

  return { chat, calls };
}

// Small deterministic PRNG for reproducible shuffles.
function seededRandom(seed = 42) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

module.exports.fakeCouncilChat = fakeCouncilChat;
module.exports.seededRandom = seededRandom;
