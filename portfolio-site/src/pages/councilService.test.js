import CouncilDebateService, { isAbortError, RateLimitError } from './councilService';

const FAST = { opening: 1, typingMin: 1, typingJitter: 1, afterSpeak: 1, deliberating: 1, reveal: 1 };
const council = [
  { id: 1, name: 'The Gambler' },
  { id: 2, name: 'The Liar' },
  { id: 3, name: 'The Contrarian' },
];

const ok = (body) => ({ ok: true, status: 200, json: async () => body });
const fail = (status = 500, body = {}) => ({ ok: false, status, json: async () => body });

// A fake /api/council: start -> turns (each returns an incrementing "mac") -> voting.
function fakeApi({ onVote, onTurn } = {}) {
  const bodies = [];
  let turn = 0;
  const fetchMock = jest.fn(async (url, init) => {
    const body = JSON.parse(init.body);
    bodies.push(body);
    if (body.action === 'start') return ok({ token: 'tok', elders: council, turns: council.length * 2 });
    if (body.action === 'elderResponse') {
      if (onTurn) {
        const custom = onTurn(turn, body);
        if (custom) return custom;
      }
      turn += 1;
      return ok({ response: `m${turn}`, transcriptMac: `mac${turn}` });
    }
    return onVote ? onVote(body) : ok({ winner: 'The Liar', winnerId: 2, summary: 's', pointsAwarded: true });
  });
  return { fetchMock, bodies };
}

function makeCallbacks(log) {
  return {
    onCouncilSelected: (elders) => log.push(`council:${elders.map((e) => e.id).join(',')}`),
    onElderTyping: (e) => log.push(`typing:${e.name}`),
    onElderSpeak: (e, m) => log.push(`speak:${e.name}:${m}`),
    onSystemMessage: (m) => log.push(`system:${m.split(' ').slice(0, 3).join(' ')}`),
    onDebateComplete: async (r) => {
      await new Promise((resolve) => setTimeout(resolve, 5));
      log.push(`complete:${r.winner}`);
    },
  };
}

afterEach(() => {
  delete global.fetch;
});

test('runs start -> 2 rounds in the server order -> vote, and awaits onDebateComplete', async () => {
  const { fetchMock } = fakeApi();
  global.fetch = fetchMock;
  const log = [];
  await new CouncilDebateService({ pacing: FAST }).orchestrateDebate('Q?', makeCallbacks(log));

  expect(log[0]).toBe('council:1,2,3');
  expect(log[1]).toBe('system:The Council convenes');
  expect(log[log.length - 1]).toBe('complete:The Liar');
  const speakers = log.filter((l) => l.startsWith('speak:')).map((l) => l.split(':')[1]);
  expect(speakers).toEqual(['The Gambler', 'The Liar', 'The Contrarian', 'The Gambler', 'The Liar', 'The Contrarian']);
  log.forEach((entry, i) => {
    if (entry.startsWith('typing:')) expect(log[i + 1].startsWith(`speak:${entry.slice(7)}:`)).toBe(true);
  });
});

test('passes the token, the growing transcript and the latest signature on every call', async () => {
  const { fetchMock, bodies } = fakeApi();
  global.fetch = fetchMock;
  await new CouncilDebateService({ pacing: FAST }).orchestrateDebate('Q?', makeCallbacks([]));

  expect(bodies[0]).toEqual({ action: 'start', data: { question: 'Q?' } });
  const turns = bodies.filter((b) => b.action === 'elderResponse');
  expect(turns).toHaveLength(6);
  expect(turns[0].data).toEqual({ token: 'tok', elder: { id: 1 }, previousMessages: [], transcriptMac: '' });
  expect(turns[3].data.previousMessages.map((m) => m.content)).toEqual(['m1', 'm2', 'm3']);
  expect(turns[3].data.transcriptMac).toBe('mac3');
  const vote = bodies.find((b) => b.action === 'voting');
  expect(vote.data.token).toBe('tok');
  expect(vote.data.previousMessages).toHaveLength(6);
  expect(vote.data.transcriptMac).toBe('mac6');
});

test('a 429 on start becomes a RateLimitError with the server message', async () => {
  global.fetch = jest.fn(async () => fail(429, { message: 'The Council needs a breather. Please try again in 5 minutes.', retryAfter: 300 }));
  const promise = new CouncilDebateService({ pacing: FAST }).orchestrateDebate('Q?', makeCallbacks([]));
  await expect(promise).rejects.toBeInstanceOf(RateLimitError);
  await expect(promise).rejects.toThrow(/5 minutes/);
});

test('a turn is retried once on a server error, then succeeds', async () => {
  let failures = 0;
  const { fetchMock } = fakeApi({ onTurn: (turn) => (turn === 1 && failures++ === 0 ? fail(502) : null) });
  global.fetch = fetchMock;
  jest.spyOn(console, 'error').mockImplementation(() => {});
  const log = [];
  await new CouncilDebateService({ pacing: FAST }).orchestrateDebate('Q?', makeCallbacks(log));
  expect(log.filter((l) => l.startsWith('speak:'))).toHaveLength(6);
  console.error.mockRestore();
});

test('a turn that keeps failing interrupts the debate (the signed transcript cannot continue)', async () => {
  const { fetchMock } = fakeApi({ onTurn: (turn) => (turn === 2 ? fail(500) : null) });
  global.fetch = fetchMock;
  jest.spyOn(console, 'error').mockImplementation(() => {});
  await expect(
    new CouncilDebateService({ pacing: FAST }).orchestrateDebate('Q?', makeCallbacks([]))
  ).rejects.toMatchObject({ name: 'DebateInterruptedError' });
  console.error.mockRestore();
});

test('a failed vote still shows a result, flagged as a fallback with no point', async () => {
  const { fetchMock } = fakeApi({ onVote: () => fail(500) });
  global.fetch = fetchMock;
  jest.spyOn(console, 'error').mockImplementation(() => {});
  let result;
  const callbacks = { ...makeCallbacks([]), onDebateComplete: async (r) => { result = r; } };
  await new CouncilDebateService({ pacing: FAST }).orchestrateDebate('Q?', callbacks);
  expect(result.fallback).toBe(true);
  expect(result.pointsAwarded).toBe(false);
  expect(council.map((e) => e.id)).toContain(result.winnerId);
  console.error.mockRestore();
});

test('aborting stops the debate and any further API calls', async () => {
  const { fetchMock } = fakeApi();
  global.fetch = fetchMock;
  const controller = new AbortController();
  const callbacks = makeCallbacks([]);
  callbacks.onElderSpeak = () => controller.abort();

  let error;
  try {
    await new CouncilDebateService({ pacing: FAST }).orchestrateDebate('Q?', callbacks, controller.signal);
  } catch (e) {
    error = e;
  }
  expect(isAbortError(error)).toBe(true);
  const callsAtAbort = fetchMock.mock.calls.length;
  await new Promise((resolve) => setTimeout(resolve, 30));
  expect(fetchMock.mock.calls.length).toBe(callsAtAbort);
  expect(callsAtAbort).toBe(2); // start + first turn
});
