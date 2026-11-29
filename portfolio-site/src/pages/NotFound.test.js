import { act, fireEvent, render, screen, within } from '@testing-library/react';
import App from '../App';
import SlotMachine, { SYMBOLS, describeOutcome, spinOutcome } from '../components/SlotMachine';
import ChipRain from '../components/ChipRain';

// A scripted Math.random: returns the given values in order, then 0.5.
const scripted = (...values) => () => (values.length ? values.shift() : 0.5);

afterEach(() => {
  jest.useRealTimers();
  window.history.pushState({}, '', '/');
});

test('an unknown URL shows the 404 page with the way back', () => {
  window.history.pushState({}, '', '/projects/old-link');
  render(<App />);
  expect(screen.getByRole('heading', { level: 1, name: /this page doesn.t exist/i })).toBeInTheDocument();
  expect(screen.getByText('/projects/old-link')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /back to home/i })).toHaveAttribute('href', '/');
  expect(document.title).toMatch(/page not found/i);
  // a dead link under /projects must not light up Projects in the nav
  const nav = screen.getByRole('navigation', { name: /main/i });
  expect(within(nav).queryByRole('link', { current: 'page' })).toBeNull();
});

test('known pages keep their own titles, with or without a trailing slash', () => {
  window.history.pushState({}, '', '/cv/');
  render(<App />);
  expect(document.title).toMatch(/^CV/);
});

describe('spinOutcome', () => {
  test('a low first draw is a jackpot', () => {
    expect(spinOutcome(scripted(0.05, 0.4))).toEqual([2, 2, 2]);
  });

  test('otherwise it never lands three of a kind', () => {
    for (let s = 0; s < SYMBOLS.length; s += 1) {
      const v = (s + 0.5) / SYMBOLS.length;
      const [a, b, c] = spinOutcome(scripted(0.9, v, v, v, 0.3));
      expect(a === b && b === c).toBe(false);
    }
  });
});

test('describeOutcome names a jackpot, a pair and a miss', () => {
  expect(describeOutcome([0, 0, 0])).toMatchObject({ kind: 'jackpot' });
  expect(describeOutcome([0, 0, 0]).text).toMatch(/three gamblers/i);
  expect(describeOutcome([3, 1, 3]).text).toMatch(/two hoarders/i);
  const miss = describeOutcome([0, 2, 4]);
  expect(miss).toMatchObject({ kind: 'miss' });
  expect(miss.elder.name).toBe('The Contrarian');
});

test('pulling the lever spins, then lands with the middle elder’s comment', () => {
  jest.useFakeTimers();
  render(<SlotMachine random={scripted(0.9, 0.1, 0.4, 0.8)} />);
  const button = screen.getByRole('button', { name: /pull the lever/i });
  fireEvent.click(button);
  const busy = screen.getByRole('button', { name: /spinning/i });
  expect(busy).toHaveAttribute('aria-disabled', 'true');
  fireEvent.click(busy); // ignored mid-spin
  expect(screen.getByText(/hold their breath/i)).toBeInTheDocument();
  act(() => jest.advanceTimersByTime(2500));
  expect(screen.getByText(/the contrarian:/i)).toBeInTheDocument();
  expect(screen.getByText(/pulls/i)).toHaveTextContent('Pulls 1');
  expect(screen.getByRole('button', { name: /pull the lever/i })).not.toBeDisabled();
});

test('a jackpot lights the machine and rains chips without a toast', () => {
  jest.useFakeTimers();
  const { container } = render(
    <>
      <SlotMachine random={scripted(0.05, 0.75)} />
      <ChipRain />
    </>
  );
  fireEvent.click(screen.getByRole('button', { name: /pull the lever/i }));
  act(() => jest.advanceTimersByTime(2500));
  expect(screen.getByText(/jackpot\. three conspiracy theorists/i)).toBeInTheDocument();
  expect(container.querySelector('.slots')).toHaveClass('is-jackpot');
  expect(container.querySelectorAll('.chip-rain .chip').length).toBeGreaterThan(0);
  expect(container.querySelector('.chip-toast')).toBeNull();
});
