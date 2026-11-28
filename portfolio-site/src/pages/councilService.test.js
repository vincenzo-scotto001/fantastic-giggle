import CouncilDebateService, { shuffle, isAbortError } from './councilService';

const FAST = { opening: 1, typingMin: 1, typingJitter: 1, afterSpeak: 1, deliberating: 1, reveal: 1 };
const elders = [
  { id: 1, name: 'The Gambler', description: 'secret personality text', points: 3 },
  { id: 2, name: 'The Liar', description: 'another description', points: 0 },
  { id: 3, name: 'The Contrarian', description: 'yet another', points: 1 },
];

const ok = (body) => ({ ok: true, status: 200, json: async () => body });
const fail = (status = 500) => ({ ok: false, status, json: async () => ({}) });

function makeCallbacks(log) {
  return {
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

describe('shuffle', () => {
  test('returns a permutation and leaves the input untouched', () => {
    const input = [1, 2, 3, 4, 5];
    const out = shuffle(input);
    expect(out).not.toBe(input);
    expect([...out].sort()).toEqual([1, 2, 3, 4, 5]);
    expect(input).toEqual([1, 2, 3, 4, 5]);
  });

  test('is deterministic for a fixed random source', () => {
    expect(shuffle([1, 2, 3], () => 0)).toEqual([2, 3, 1]);
  });

  test('produces all 6 orderings of 3 items about equally often', () => {
    const counts = {};
    for (let i = 0; i < 6000; i++) {
      const key = shuffle(['a', 'b', 'c']).join('');
      counts[key] = (counts[key] || 0) + 1;
    }
    expect(Object.keys(counts)).toHaveLength(6);
    Object.values(counts).forEach((n) => {
      expect(n).toBeGreaterThan(800);
      expect(n).toBeLessThan(1200);
    });
  });
});

describe('orchestrateDebate', () => {
  test('runs two rounds in order, then verdict, and awaits onDebateComplete', async () => {
    let n = 0;
    global.fetch = jest.fn(async (url, init) => {
      const { action } = JSON.parse(init.body);
      if (action === 'elderResponse') return ok({ response: `m${++n}` });
      return ok({ winner: 'The Liar', winnerId: 2, summary: 's', pointsAwarded: true });
    });

    const service = new CouncilDebateService({ pacing: FAST });
    const log = [];
    await service.orchestrateDebate('Q?', elders, makeCallbacks(log));

    // `complete` must already be logged: the service awaited the async callback.
    expect(log[0]).toBe('system:The Council convenes');
    expect(log[log.length - 1]).toBe('complete:The Liar');
    expect(log.filter((l) => l.startsWith('typing:'))).toHaveLength(6); // 3 elders x 2 rounds
    expect(log.filter((l) => l.startsWith('speak:'))).toHaveLength(6);
    expect(log.indexOf('system:The Council is')).toBeGreaterThan(log.lastIndexOf(log.find((l) => l.startsWith('speak:'))) - 1);
    // typing always comes right before the matching speak
    log.forEach((entry, i) => {
      if (entry.startsWith('typing:')) {
        expect(log[i + 1].startsWith(`speak:${entry.slice(7)}:`)).toBe(true);
      }
    });
  });

  test('sends only ids/names to the API (server owns personalities) and the growing transcript', async () => {
    const bodies = [];
    global.fetch = jest.fn(async (url, init) => {
      const body = JSON.parse(init.body);
      bodies.push(body);
      return body.action === 'elderResponse'
        ? ok({ response: 'hello there' })
        : ok({ winner: 'The Gambler', winnerId: 1 });
    });

    const service = new CouncilDebateService({ pacing: FAST });
    await service.orchestrateDebate('Q?', elders, makeCallbacks([]));

    const raw = JSON.stringify(bodies);
    expect(raw).not.toContain('secret personality text');
    expect(raw).not.toContain('points');

    const turns = bodies.filter((b) => b.action === 'elderResponse');
    expect(turns[0].data.previousMessages).toHaveLength(0);
    expect(turns[5].data.previousMessages).toHaveLength(5);
    expect(turns[5].data.round).toBe(1);
    const voting = bodies.find((b) => b.action === 'voting');
    expect(voting.data.debateMessages).toHaveLength(6);
    expect(voting.data.elders).toEqual(elders.map(({ id, name }) => ({ id, name })));
  });

  test('aborting stops the debate and any further API calls', async () => {
    global.fetch = jest.fn(async (url, init) => {
      const { action } = JSON.parse(init.body);
      return action === 'elderResponse' ? ok({ response: 'hi' }) : ok({ winner: 'The Liar', winnerId: 2 });
    });
    const controller = new AbortController();
    const service = new CouncilDebateService({ pacing: FAST });
    const callbacks = makeCallbacks([]);
    const originalSpeak = callbacks.onElderSpeak;
    callbacks.onElderSpeak = (e, m) => {
      originalSpeak(e, m);
      controller.abort();
    };

    let error;
    try {
      await service.orchestrateDebate('Q?', elders, callbacks, controller.signal);
    } catch (e) {
      error = e;
    }
    expect(isAbortError(error)).toBe(true);
    const callsAtAbort = global.fetch.mock.calls.length;
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(global.fetch.mock.calls.length).toBe(callsAtAbort); // nothing more was requested
    expect(callsAtAbort).toBe(1);
  });
});

describe('getElderResponse', () => {
  test('retries once, then succeeds', async () => {
    global.fetch = jest.fn().mockResolvedValueOnce(fail(502)).mockResolvedValueOnce(ok({ response: 'second time lucky' }));
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const service = new CouncilDebateService({ pacing: FAST });
    await expect(service.getElderResponse(elders[0], 'Q', [], 0)).resolves.toBe('second time lucky');
    expect(global.fetch).toHaveBeenCalledTimes(2);
    console.error.mockRestore();
  });

  test('falls back to a canned line after two failures', async () => {
    global.fetch = jest.fn().mockResolvedValue(fail(502));
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const service = new CouncilDebateService({ pacing: FAST });
    const text = await service.getElderResponse(elders[0], 'Q', [], 0);
    expect(text).toMatch(/As The Gambler/);
    expect(global.fetch).toHaveBeenCalledTimes(2);
    console.error.mockRestore();
  });
});

describe('conductVoting / generateDebateSummary', () => {
  test('a failed verdict is flagged as a fallback and never awards a point', async () => {
    global.fetch = jest.fn().mockResolvedValue(fail(500));
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const service = new CouncilDebateService({ pacing: FAST });
    const result = await service.conductVoting('Q', elders, [{ elder: 'x', content: 'y' }]);
    expect(result.fallback).toBe(true);
    expect(result.pointsAwarded).toBe(false);
    expect(elders.map((e) => e.id)).toContain(result.winnerId);
    console.error.mockRestore();
  });

  test('summary falls back to a sensible sentence when the API fails', async () => {
    global.fetch = jest.fn().mockResolvedValue(fail(502));
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const service = new CouncilDebateService({ pacing: FAST });
    await expect(service.generateDebateSummary('Q', 'The Liar', 'r')).resolves.toMatch(/The Liar presented the winning argument/);
    console.error.mockRestore();
  });
});
