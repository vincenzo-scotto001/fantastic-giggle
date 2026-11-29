import React, { useCallback, useEffect, useRef, useState } from 'react';
import useKonamiCode from '../hooks/useKonamiCode';
import PokerChip from './PokerChip';
import '../styles/ChipRain.css';

// Easter egg: the Konami code makes it rain poker chips (a nod to Las Vegas).
// Other parts of the site can make it rain too (the 404 slot machine's jackpot)
// with rainChips(). Purely decorative, never blocks the page, and people who
// prefer reduced motion get the message without the animation.
const CHIP_COLORS = [
  ['#c93b22', '#ffffff'],
  ['#3e4a1e', '#ffde6b'],
  ['#ffde6b', '#3e4a1e'],
  ['#1d2010', '#fbf3d4'],
];
const CHIP_COUNT = 34;
const RAIN_MS = 3600;
const RAIN_EVENT = 'vsdu:chip-rain';
const KONAMI_TOAST = { lead: 'Jackpot.', text: 'The Gambler approves.' };

// Make it rain from anywhere: rainChips({ lead: 'Jackpot.', text: '...' }), or
// rainChips(null) for chips with no toast (when the caller announces the win itself).
export function rainChips(toast = KONAMI_TOAST) {
  window.dispatchEvent(new CustomEvent(RAIN_EVENT, { detail: { toast } }));
}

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
  const [round, setRound] = useState(null); // { key, chips, toast }
  const timer = useRef(null);

  const rain = useCallback((toast = KONAMI_TOAST) => {
    const chips = prefersReducedMotion() ? [] : makeChips();
    if (!toast && !chips.length) return; // nothing to show
    clearTimeout(timer.current);
    setRound({ key: Date.now(), chips, toast });
    timer.current = setTimeout(() => setRound(null), RAIN_MS);
  }, []);

  useKonamiCode(rain);
  useEffect(() => {
    const onRain = (event) => rain(event.detail ? event.detail.toast : KONAMI_TOAST);
    window.addEventListener(RAIN_EVENT, onRain);
    return () => {
      window.removeEventListener(RAIN_EVENT, onRain);
      clearTimeout(timer.current);
    };
  }, [rain]);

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
      {round.toast && (
        <p className="chip-toast" role="status">
          <strong>{round.toast.lead}</strong> {round.toast.text}
        </p>
      )}
    </div>
  );
}

export default ChipRain;
