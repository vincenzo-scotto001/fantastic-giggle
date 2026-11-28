import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import CouncilOfEldersWithAPI from './Councilofelderswithapi';

// Replace the debate service with a controllable fake; keep the real helpers.
let mockOrchestrate;
jest.mock('./councilService', () => {
  const actual = jest.requireActual('./councilService');
  return {
    __esModule: true,
    ...actual,
    default: class FakeService {
      orchestrateDebate(...args) { return mockOrchestrate(...args); }
      async generateDebateSummary() { return 'fallback summary'; }
    },
  };
});

const leaderboardRows = [{ id: 3, name: 'The Contrarian', points: 7 }, { id: 1, name: 'The Gambler', points: 2 }];
let fetchMock;

beforeEach(() => {
  fetchMock = jest.fn(async () => ({ ok: true, status: 200, json: async () => ({ elders: leaderboardRows }) }));
  global.fetch = fetchMock;
});
afterEach(() => { delete global.fetch; jest.useRealTimers(); });

const ask = (text = 'Is a hot dog a sandwich?') => {
  fireEvent.change(screen.getByPlaceholderText(/ask the council/i), { target: { value: text } });
  fireEvent.click(screen.getByRole('button', { name: /submit to council/i }));
};

const finishWith = (verdict) => async (question, selected, callbacks) => {
  callbacks.onSystemMessage('The Council convenes to discuss');
  callbacks.onElderTyping(selected[0]);
  callbacks.onElderSpeak(selected[0], 'Utter nonsense.');
  await callbacks.onDebateComplete({ winner: selected[0].name, winnerId: selected[0].id, reasoning: 'r', votes: {}, ...verdict });
};

test('loads the leaderboard from the API and ranks by points', async () => {
  mockOrchestrate = jest.fn();
  render(<CouncilOfEldersWithAPI />);
  await waitFor(() => expect(screen.queryByText(/loading leaderboard/i)).not.toBeInTheDocument());
  const rows = screen.getAllByRole('row').filter((r) => r.className.includes('rank-'));
  expect(rows[0]).toHaveTextContent('The Contrarian');
  expect(rows[0]).toHaveTextContent('7');
  expect(rows[1]).toHaveTextContent('The Gambler');
});

test('shows the verdict, the server-provided final answer and the awarded point', async () => {
  mockOrchestrate = jest.fn(finishWith({ summary: 'Hot dogs are sandwiches. Fight me.', pointsAwarded: true }));
  render(<CouncilOfEldersWithAPI />);
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
  ask();
  expect(await screen.findByText(/hot dogs are sandwiches/i)).toBeInTheDocument();
  expect(screen.getByText(/\+1 point awarded to/i)).toBeInTheDocument();
  // standings are refreshed in the background after a point is awarded
  await waitFor(() => expect(fetchMock.mock.calls.filter(([u]) => String(u).includes('getLeaderboard')).length).toBe(2));
  // the debate is over, so the form is usable again (waits for the final state update)
  expect(await screen.findByRole('button', { name: /submit to council/i })).not.toBeDisabled();
});

test('does NOT claim a point when none was awarded (fallback verdict)', async () => {
  mockOrchestrate = jest.fn(finishWith({ summary: '', pointsAwarded: false, fallback: true }));
  render(<CouncilOfEldersWithAPI />);
  ask();
  expect(await screen.findByText(/fallback summary/i)).toBeInTheDocument(); // separate summary request was used
  expect(screen.queryByText(/point awarded/i)).not.toBeInTheDocument();
});

test('trims the question and ignores a second submit while a debate runs', async () => {
  let release;
  mockOrchestrate = jest.fn(() => new Promise((resolve) => { release = resolve; }));
  render(<CouncilOfEldersWithAPI />);
  ask('  hello?  ');
  await waitFor(() => expect(mockOrchestrate).toHaveBeenCalledTimes(1));
  expect(mockOrchestrate.mock.calls[0][0]).toBe('hello?');
  expect(mockOrchestrate.mock.calls[0][1]).toHaveLength(7); // ELDERS_PER_DEBATE, all distinct
  expect(new Set(mockOrchestrate.mock.calls[0][1].map((e) => e.id)).size).toBe(7);
  fireEvent.keyDown(screen.getByPlaceholderText(/ask the council/i), { key: 'Enter' });
  expect(mockOrchestrate).toHaveBeenCalledTimes(1);
  await act(async () => { release(); });
});

test('leaving the page cancels a running debate', async () => {
  let signal;
  mockOrchestrate = jest.fn((q, selected, callbacks, s) => { signal = s; return new Promise(() => {}); });
  const { unmount } = render(<CouncilOfEldersWithAPI />);
  ask();
  await waitFor(() => expect(signal).toBeDefined());
  expect(signal.aborted).toBe(false);
  unmount();
  expect(signal.aborted).toBe(true);
});

test('periodic leaderboard refreshes update in place instead of showing "Loading..." again', async () => {
  jest.useFakeTimers();
  mockOrchestrate = jest.fn();
  render(<CouncilOfEldersWithAPI />);
  await act(async () => {});
  expect(screen.queryByText(/loading leaderboard/i)).not.toBeInTheDocument();

  let resolveRefresh;
  fetchMock.mockImplementationOnce(() => new Promise((resolve) => { resolveRefresh = resolve; }));
  act(() => { jest.advanceTimersByTime(30000); });
  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect(screen.queryByText(/loading leaderboard/i)).not.toBeInTheDocument(); // old code flashed this every 30s
  expect(screen.getAllByText('The Contrarian').length).toBeGreaterThan(0); // table still there

  await act(async () => { resolveRefresh({ ok: true, status: 200, json: async () => ({ elders: [{ id: 3, name: 'The Contrarian', points: 8 }] }) }); });
  expect(screen.getAllByText('8').length).toBeGreaterThan(0);
});
