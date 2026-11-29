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
    },
  };
});
const { RateLimitError, DebateInterruptedError } = jest.requireActual('./councilService');

const council = [
  { id: 3, name: 'The Contrarian' }, { id: 1, name: 'The Gambler' }, { id: 22, name: 'The Optimist' },
  { id: 8, name: 'The Doomsayer' }, { id: 12, name: 'The Analyst' }, { id: 29, name: 'The Sage' }, { id: 2, name: 'The Liar' },
];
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

const finishWith = (verdict) => async (question, callbacks) => {
  callbacks.onCouncilSelected(council);
  callbacks.onSystemMessage('The Council convenes to discuss');
  callbacks.onElderTyping(council[0]);
  callbacks.onElderSpeak(council[0], 'Utter nonsense.');
  await callbacks.onDebateComplete({ winner: council[0].name, winnerId: council[0].id, votes: {}, ...verdict });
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

test('highlights the server-picked council and shows the winning answer, vote count and supporters', async () => {
  mockOrchestrate = jest.fn(finishWith({
    summary: 'Hot dogs are sandwiches. Fight me.',
    reasoning: 'Won 4 of 7 votes.',
    votes: { 'The Contrarian': ['The Liar', 'The Sage', 'The Analyst', 'The Gambler'] },
    pointsAwarded: true,
  }));
  const { container } = render(<CouncilOfEldersWithAPI />);
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
  ask();
  expect(await screen.findByText(/hot dogs are sandwiches/i)).toBeInTheDocument();
  expect(screen.getByText(/won 4 of 7 votes/i)).toBeInTheDocument();
  expect(screen.getByText('The Liar, The Sage, The Analyst, The Gambler')).toBeInTheDocument();
  expect(screen.getByText(/\+1 point awarded to/i)).toBeInTheDocument();
  expect(container.querySelectorAll('.elders-table tr.selected')).toHaveLength(7);
  await waitFor(() => expect(fetchMock.mock.calls.filter(([u]) => String(u).includes('getLeaderboard')).length).toBe(2));
  expect(await screen.findByRole('button', { name: /submit to council/i })).not.toBeDisabled();
});

test('does NOT claim a point when none was awarded (fallback verdict)', async () => {
  mockOrchestrate = jest.fn(finishWith({ summary: '', pointsAwarded: false, fallback: true, reasoning: 'The council could not complete its vote.' }));
  render(<CouncilOfEldersWithAPI />);
  ask();
  expect(await screen.findByText(/the council has spoken/i)).toBeInTheDocument();
  expect(screen.queryByText(/point awarded/i)).not.toBeInTheDocument();
});

test('a rate-limit message appears in the debate instead of a pop-up', async () => {
  const alertSpy = jest.spyOn(window, 'alert').mockImplementation(() => {});
  mockOrchestrate = jest.fn(async () => { throw new RateLimitError('The Council needs a breather. Please try again in 7 minutes.', 420); });
  render(<CouncilOfEldersWithAPI />);
  ask();
  expect(await screen.findByText(/try again in 7 minutes/i)).toBeInTheDocument();
  expect(alertSpy).not.toHaveBeenCalled();
  expect(await screen.findByRole('button', { name: /submit to council/i })).not.toBeDisabled();
  alertSpy.mockRestore();
});

test('an interrupted debate explains itself in the debate', async () => {
  mockOrchestrate = jest.fn(async () => { throw new DebateInterruptedError('x'); });
  render(<CouncilOfEldersWithAPI />);
  ask();
  expect(await screen.findByText(/debate was interrupted/i)).toBeInTheDocument();
});

test('trims the question and ignores a second submit while a debate runs', async () => {
  let release;
  mockOrchestrate = jest.fn(() => new Promise((resolve) => { release = resolve; }));
  render(<CouncilOfEldersWithAPI />);
  ask('  hello?  ');
  await waitFor(() => expect(mockOrchestrate).toHaveBeenCalledTimes(1));
  expect(mockOrchestrate.mock.calls[0][0]).toBe('hello?');
  fireEvent.keyDown(screen.getByPlaceholderText(/ask the council/i), { key: 'Enter' });
  expect(mockOrchestrate).toHaveBeenCalledTimes(1);
  await act(async () => { release(); });
});

test('leaving the page cancels a running debate', async () => {
  let signal;
  mockOrchestrate = jest.fn((q, callbacks, s) => { signal = s; return new Promise(() => {}); });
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
  expect(screen.queryByText(/loading leaderboard/i)).not.toBeInTheDocument();

  await act(async () => { resolveRefresh({ ok: true, status: 200, json: async () => ({ elders: [{ id: 3, name: 'The Contrarian', points: 8 }] }) }); });
  expect(screen.getAllByText('8').length).toBeGreaterThan(0);
});

test('submitting with an empty box points to the input instead of doing nothing', async () => {
  mockOrchestrate = jest.fn();
  render(<CouncilOfEldersWithAPI />);
  const button = screen.getByRole('button', { name: /submit to council/i });
  expect(button).not.toBeDisabled();
  fireEvent.click(button);
  expect(screen.getByText(/type a question for the council first/i)).toBeInTheDocument();
  expect(screen.getByPlaceholderText(/ask the council/i)).toHaveFocus();
  expect(mockOrchestrate).not.toHaveBeenCalled();
  await waitFor(() => expect(fetchMock).toHaveBeenCalled());
});

test('the awarded point lands on the winner\'s leaderboard row', async () => {
  mockOrchestrate = jest.fn(finishWith({ reasoning: 'Won 4 of 7 votes.', pointsAwarded: true }));
  const { container } = render(<CouncilOfEldersWithAPI />);
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
  ask();
  fireEvent.click(await screen.findByRole('button', { name: /see the standings/i }));
  const row = container.querySelector('#standing-3');
  expect(row).toHaveClass('is-landed');
  expect(row).toHaveFocus();
});

test('debate messages and the Council’s answer render **bold** as bold, not asterisks', async () => {
  mockOrchestrate = jest.fn(async (question, callbacks) => {
    callbacks.onCouncilSelected(council);
    callbacks.onElderSpeak(council[0], 'The Hoarder is wrong. **New Zealand wins**, obviously.');
    await callbacks.onDebateComplete({
      winner: council[0].name,
      winnerId: council[0].id,
      votes: {},
      summary: '**Spain is the best country!** Sunny beaches and late nights.',
      reasoning: 'Won 4 of 7 votes.',
      pointsAwarded: false,
    });
  });
  const { container } = render(<CouncilOfEldersWithAPI />);
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
  ask('What is the best country?');
  expect(await screen.findByText('Spain is the best country!')).toHaveProperty('tagName', 'STRONG');
  expect(screen.getByText('New Zealand wins')).toHaveProperty('tagName', 'STRONG');
  expect(container.querySelector('.debate-container').textContent).not.toMatch(/\*\*/);
  expect(container.querySelector('.verdict-answer').textContent).not.toMatch(/\*\*/);
});
