import React, { useCallback, useEffect, useRef, useState } from 'react';
import useKonamiCode from '../hooks/useKonamiCode';
import PokerChip from './PokerChip';
import '../styles/ChipRain.css';

// Easter egg: the Konami code makes it rain poker chips (a nod to StackTrack
// and Las Vegas). Purely decorative, never blocks the page, and people who
// prefer reduced motion get the message without the animation.
const CHIP_COLORS = [
  ['#c93b22', '#ffffff'],
  ['#3e4a1e', '#ffde6b'],
  ['#ffde6b', '#3e4a1e'],
  ['#1d2010', '#fbf3d4'],
];
const CHIP_COUNT = 34;
const RAIN_MS = 3600;

function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
    : false;
}

function makeChips() {
  return Array.from({ length: CHIP_COUNT }, (_, i) => {
    const [face, edge] = CHIP_COLORS[i % CHIP_COLORS.length];
    return {
      id: i,
      face,
      edge,
      x: Math.random() * 100,
      drift: (Math.random() - 0.5) * 22,
      size: 26 + Math.random() * 20,
      delay: Math.random() * 900,
      duration: 1500 + Math.random() * 1300,
      spin: (Math.random() - 0.5) * 900,
    };
  });
}

function ChipRain() {
  const [round, setRound] = useState(null); // { key, chips }
  const timer = useRef(null);

  const unlock = useCallback(() => {
    clearTimeout(timer.current);
    setRound({ key: Date.now(), chips: prefersReducedMotion() ? [] : makeChips() });
    timer.current = setTimeout(() => setRound(null), RAIN_MS);
  }, []);

  useKonamiCode(unlock);
  useEffect(() => () => clearTimeout(timer.current), []);

  if (!round) return null;

  return (
    <div className="chip-rain" key={round.key}>
      {round.chips.map((chip) => (
        <span
          key={chip.id}
          className="chip"
          style={{
            left: `${chip.x}vw`,
            width: chip.size,
            height: chip.size,
            animationDelay: `${chip.delay}ms`,
            animationDuration: `${chip.duration}ms`,
            '--drift': `${chip.drift}vw`,
            '--spin': `${chip.spin}deg`,
          }}
        >
          <PokerChip face={chip.face} edge={chip.edge} />
        </span>
      ))}
      <p className="chip-toast" role="status">
        <strong>Jackpot.</strong> The Gambler approves.
      </p>
    </div>
  );
}

export default ChipRain;
