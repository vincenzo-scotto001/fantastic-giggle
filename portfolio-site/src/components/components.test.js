import { render, screen, fireEvent, act, waitFor, within } from '@testing-library/react';
import CenzGPT from './CenzGPT';
import PortraitBoop, { QUIPS } from './PortraitBoop';
import ChipRain from './ChipRain';
import Verdict from './council/Verdict';
import Leaderboard from './council/Leaderboard';
import { elderInitials } from './council/ElderAvatar';

const reply = (status, body) => ({ ok: status < 400, status, json: async () => body });

afterEach(() => {
  delete global.fetch;
  jest.useRealTimers();
});

describe('CenzGPT', () => {
  test('answers inside the card, showing the question that was asked', async () => {
    global.fetch = jest.fn(async () => reply(200, { result: 'He studied at MIT.' }));
    render(<CenzGPT />);
    fireEvent.change(screen.getByLabelText(/your question for cenzgpt/i), { target: { value: 'Where did he study?' } });
    fireEvent.click(screen.getByRole('button', { name: /^ask/i }));
    expect(await screen.findByText('He studied at MIT.')).toBeInTheDocument();
    expect(screen.getByText('Where did he study?')).toBeInTheDocument();
    expect(JSON.parse(global.fetch.mock.calls[0][1].body)).toEqual({ userInput: 'Where did he study?' });
    expect(screen.getByLabelText(/your question for cenzgpt/i)).toHaveValue('');
  });

  test('formats the answer: bold and lists instead of raw asterisks', async () => {
    global.fetch = jest.fn(async () =>
      reply(200, { result: 'He has built:\n- **StackTrack**, a tracker\n- **Oden**, a security system' })
    );
    const { container } = render(<CenzGPT />);
    fireEvent.click(screen.getByRole('button', { name: 'What has he built?' }));
    expect(await screen.findByText('StackTrack')).toHaveProperty('tagName', 'STRONG');
    expect(container.querySelectorAll('.cenz-reply li')).toHaveLength(2);
    expect(container.querySelector('.cenz-reply').textContent).not.toMatch(/\*/);
  });

  test('a suggested question is asked straight away', async () => {
    global.fetch = jest.fn(async () => reply(200, { result: 'Lots of things.' }));
    render(<CenzGPT />);
    fireEvent.click(screen.getByRole('button', { name: 'What has he built?' }));
    expect(await screen.findByText('Lots of things.')).toBeInTheDocument();
  });

  test('asking with an empty box points to the input instead of doing nothing', () => {
    global.fetch = jest.fn();
    render(<CenzGPT />);
    fireEvent.click(screen.getByRole('button', { name: /^ask/i }));
    expect(screen.getByText(/type a question first/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/your question for cenzgpt/i)).toHaveFocus();
    expect(global.fetch).not.toHaveBeenCalled();
  });

  test('rate limits show the server message and are not retried', async () => {
    global.fetch = jest.fn(async () => reply(429, { message: 'The Council needs a breather. Please try again in 4 minutes.' }));
    render(<CenzGPT />);
    fireEvent.click(screen.getByRole('button', { name: 'What has he built?' }));
    expect(await screen.findByText(/try again in 4 minutes/i)).toBeInTheDocument();
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });
});

describe('easter eggs', () => {
  test('poking the portrait makes an elder heckle, cycling through quips', () => {
    jest.useFakeTimers();
    render(<PortraitBoop />);
    const portrait = screen.getByRole('button', { name: /poke the portrait/i });
    fireEvent.click(portrait);
    expect(screen.getByRole('status')).toHaveTextContent(QUIPS[0][1]);
    fireEvent.click(portrait);
    expect(screen.getByRole('status')).toHaveTextContent(QUIPS[1][1]);
    act(() => {
      jest.advanceTimersByTime(3000);
    });
    expect(screen.getByRole('status')).toHaveTextContent('');
  });

  const konami = (target = window) => {
    for (const key of ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a']) {
      fireEvent.keyDown(target, { key });
    }
  };

  test('the Konami code rains chips, then cleans up after itself', () => {
    jest.useFakeTimers();
    const { container } = render(<ChipRain />);
    expect(container.querySelector('.chip-rain')).toBeNull();
    konami();
    expect(screen.getByText(/the gambler approves/i)).toBeInTheDocument();
    expect(container.querySelectorAll('.chip').length).toBeGreaterThan(10);
    act(() => {
      jest.advanceTimersByTime(4000);
    });
    expect(container.querySelector('.chip-rain')).toBeNull();
  });

  test('typing the code inside a text field does not trigger it', () => {
    render(
      <>
        <ChipRain />
        <textarea aria-label="field" />
      </>
    );
    konami(screen.getByLabelText('field'));
    expect(screen.queryByText(/the gambler approves/i)).toBeNull();
  });
});

describe('Verdict', () => {
  const council = [
    { id: 3, name: 'The Contrarian' },
    { id: 8, name: 'The Doomsayer' },
    { id: 22, name: 'The Optimist' },
  ];
  const result = {
    winner: 'The Optimist',
    winnerId: 22,
    reasoning: 'Tied in the first vote, then won the runoff with 1 of 1 votes.',
    votes: { 'The Optimist': ['The Doomsayer'] },
    tally: [
      { id: 22, name: 'The Optimist', votes: 1 },
      { id: 3, name: 'The Contrarian', votes: 1 },
      { id: 8, name: 'The Doomsayer', votes: 0 },
    ],
    runoff: { candidates: ['The Optimist', 'The Contrarian'], tally: [{ id: 22, name: 'The Optimist', votes: 1 }, { id: 3, name: 'The Contrarian', votes: 0 }], totalBallots: 1 },
    ballots: [
      { round: 1, voterId: 3, voter: 'The Contrarian', choiceId: 22, choice: 'The Optimist', reason: 'Annoyingly right.' },
      { round: 1, voterId: 22, voter: 'The Optimist', choiceId: 3, choice: 'The Contrarian', reason: 'Bold!' },
      { round: 2, voterId: 8, voter: 'The Doomsayer', choiceId: 22, choice: 'The Optimist', reason: 'Least catastrophic.' },
    ],
    closings: [
      { id: 3, name: 'The Contrarian', answer: 'Do the opposite.' },
      { id: 8, name: 'The Doomsayer', answer: 'Brace for impact.' },
      { id: 22, name: 'The Optimist', answer: 'It will work out.' },
    ],
    totalBallots: 2,
    fallback: false,
  };

  test('shows the winning answer, every final answer, who voted for whom and why, and the runoff', () => {
    const { container } = render(
      <Verdict result={result} winner={council[2]} finalAnswer="It will work out." pointsAwarded council={council} />
    );
    expect(screen.getByRole('heading', { name: /the council's answer/i })).toBeInTheDocument();
    expect(screen.getByText(/\+1 point awarded to the optimist/i)).toBeInTheDocument();
    expect(container.querySelectorAll('.answer')).toHaveLength(3);
    expect(container.querySelector('.answer.is-winner')).toHaveTextContent('It will work out.');
    expect(screen.getByText('Annoyingly right.')).toBeInTheDocument();
    expect(screen.getByText('Bold!')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Runoff' })).toBeInTheDocument();
    expect(screen.getByText('Least catastrophic.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'First vote' })).toBeInTheDocument();
    expect(container.querySelector('.verdict-byline')).toHaveTextContent('Presented by The Optimist');
  });

  test('the point pill takes the visitor to the standings', () => {
    const onShowStandings = jest.fn();
    render(
      <Verdict
        result={result}
        winner={council[2]}
        finalAnswer="It will work out."
        pointsAwarded
        council={council}
        onShowStandings={onShowStandings}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: /\+1 point awarded to the optimist.*see the standings/i }));
    expect(onShowStandings).toHaveBeenCalledTimes(1);
  });

  test('a fallback verdict says no point was awarded and copes without vote detail', () => {
    render(
      <Verdict
        result={{ winner: 'The Doomsayer', winnerId: 8, reasoning: 'The council could not complete its vote.', votes: {}, fallback: true }}
        winner={council[1]}
        finalAnswer="The council has spoken."
        pointsAwarded={false}
        council={council}
      />
    );
    expect(screen.getByText(/no point was awarded/i)).toBeInTheDocument();
    expect(screen.queryByText(/every final answer/i)).toBeNull();
  });
  test('groups answers by position: one bar per position, grouped answers, runoffs between positions', () => {
    const elders = [
      { id: 9, name: 'The Peter Pan' },
      { id: 16, name: 'The Leader' },
      { id: 10, name: 'The Adventurer' },
      { id: 19, name: 'The Free Spirit' },
    ];
    const grouped = {
      winner: 'The Peter Pan',
      winnerId: 9,
      reasoning: 'Spain won 3 of 4 votes. The Peter Pan held it longest, so the point goes to them.',
      supporters: ['The Leader', 'The Adventurer', 'The Free Spirit'],
      tally: [
        { id: 9, name: 'The Peter Pan', votes: 2 },
        { id: 16, name: 'The Leader', votes: 1 },
        { id: 10, name: 'The Adventurer', votes: 1 },
        { id: 19, name: 'The Free Spirit', votes: 0 },
      ],
      positions: [
        { id: 'P1', label: 'Spain', memberIds: [9, 16], votes: 3, holderId: 9 },
        { id: 'P2', label: 'New Zealand', memberIds: [10, 19], votes: 1, holderId: 10 },
      ],
      positionTally: [
        { id: 'P1', label: 'Spain', votes: 3 },
        { id: 'P2', label: 'New Zealand', votes: 1 },
      ],
      winningPositionId: 'P1',
      grouped: true,
      runoff: null,
      ballots: [
        { round: 1, voterId: 16, voter: 'The Leader', choiceId: 9, choice: 'The Peter Pan', position: 'Spain', reason: 'Sunshine.' },
        { round: 1, voterId: 10, voter: 'The Adventurer', choiceId: 9, choice: 'The Peter Pan', position: 'Spain', reason: 'Fiesta.' },
        { round: 1, voterId: 19, voter: 'The Free Spirit', choiceId: 16, choice: 'The Leader', position: 'Spain', reason: 'Fair.' },
        { round: 1, voterId: 9, voter: 'The Peter Pan', choiceId: 10, choice: 'The Adventurer', position: 'New Zealand', reason: 'Volcanoes!' },
      ],
      closings: [
        { id: 9, name: 'The Peter Pan', answer: 'Spain, for the late nights.', positionId: 'P1' },
        { id: 16, name: 'The Leader', answer: 'Spain, for the public services.', positionId: 'P1' },
        { id: 10, name: 'The Adventurer', answer: 'New Zealand, for the trails.', positionId: 'P2' },
        { id: 19, name: 'The Free Spirit', answer: 'New Zealand, for the freedom.', positionId: 'P2' },
      ],
      totalBallots: 4,
      fallback: false,
    };
    const { container } = render(
      <Verdict result={grouped} winner={elders[0]} finalAnswer="Spain, for the late nights." pointsAwarded={false} council={elders} />
    );
    const bars = [...container.querySelectorAll('.tally-list li')].map((li) => li.textContent);
    expect(bars).toEqual([expect.stringMatching(/^Spain3/), expect.stringMatching(/^New Zealand1/)]);
    expect(container.querySelector('.tally-list li.is-winner')).toHaveTextContent('Spain');
    const heads = [...container.querySelectorAll('.answer-group-head')].map((h) => h.textContent);
    expect(heads).toEqual(['Spain3 votes · 2 elders', 'New Zealand1 vote · 2 elders']);
    expect(container.querySelector('.answer-group-meta')).toHaveClass('num');
    const spain = container.querySelector('.answer-group');
    expect(within(spain).getByText('Winner')).toBeInTheDocument();
    expect(spain.querySelectorAll('.answer')[0]).toHaveTextContent('The Peter Pan');
    expect(screen.getByText('The Leader, The Adventurer, The Free Spirit')).toBeInTheDocument();

    // a runoff between positions names the positions, not the elders standing for them
    const withRunoff = {
      ...grouped,
      runoff: { candidates: ['Spain', 'New Zealand'], positionIds: ['P1', 'P2'], tally: [{ id: 'P1', label: 'Spain', votes: 2 }, { id: 'P2', label: 'New Zealand', votes: 1 }], totalBallots: 3 },
      ballots: [...grouped.ballots, { round: 2, voterId: 19, voter: 'The Free Spirit', choiceId: 9, choice: 'The Peter Pan', position: 'Spain', reason: 'Fine, Spain.' }],
    };
    const again = render(
      <Verdict result={withRunoff} winner={elders[0]} finalAnswer="Spain, for the late nights." pointsAwarded={false} council={elders} />
    ).container;
    const runoff = again.querySelector('.runoff');
    expect(runoff.querySelector('li.is-winner')).toHaveTextContent('Spain');
    expect(runoff.querySelector('.ballot-list')).toHaveTextContent('The Free Spirit backed Spain');
  });
});

describe('Leaderboard', () => {
  test('ties share a rank, the top three get medals, zero-point elders get no rank', () => {
    const board = [
      { id: 1, name: 'A', points: 5 },
      { id: 2, name: 'B', points: 5 },
      { id: 3, name: 'C', points: 2 },
      { id: 4, name: 'D', points: 1 },
      { id: 5, name: 'E', points: 0 },
    ];
    render(<Leaderboard leaderboard={board} isLoading={false} />);
    expect(screen.getAllByRole('img', { name: '1st place' })).toHaveLength(2);
    expect(screen.getByRole('img', { name: '3rd place' })).toBeInTheDocument();
    const rows = screen.getAllByRole('row');
    expect(rows[4]).toHaveTextContent('4');
    expect(rows[5]).toHaveTextContent('–');
  });

  test('long boards collapse to the top 10 with a toggle', async () => {
    const board = Array.from({ length: 14 }, (_, i) => ({ id: i + 1, name: `Elder ${i + 1}`, points: 14 - i }));
    render(<Leaderboard leaderboard={board} isLoading={false} />);
    expect(screen.getAllByRole('row')).toHaveLength(11);
    fireEvent.click(screen.getByRole('button', { name: /show all 14 elders/i }));
    await waitFor(() => expect(screen.getAllByRole('row')).toHaveLength(15));
  });

  test('the elder who just won the point gets a landed mark, even below the top 10', () => {
    const board = Array.from({ length: 14 }, (_, i) => ({ id: i + 1, name: `Elder ${i + 1}`, points: 14 - i }));
    const { container } = render(<Leaderboard leaderboard={board} isLoading={false} landedId={13} />);
    expect(screen.getAllByRole('row')).toHaveLength(12); // header, top 10, then the landed row
    const landed = container.querySelector('#standing-13');
    expect(landed).toHaveClass('is-landed');
    expect(landed).toHaveTextContent('+1 from this debate');
    expect(container.querySelectorAll('.is-landed')).toHaveLength(1);
  });
});

test('elder initials skip "The" and use up to two words', () => {
  expect(elderInitials('The Gambler')).toBe('G');
  expect(elderInitials('The Conspiracy Theorist')).toBe('CT');
  expect(elderInitials('The Name-Dropper')).toBe('ND');
});
