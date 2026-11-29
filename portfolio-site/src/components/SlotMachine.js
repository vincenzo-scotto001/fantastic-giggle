import React, { useEffect, useRef, useState } from 'react';
import ElderAvatar from './council/ElderAvatar';
import { rainChips } from './ChipRain';
import { ELDERS } from '../data/elders';
import '../styles/SlotMachine.css';

// The 404 page's slot machine. Three reels of elders; three of a kind wins.
// The reels are weighted a little in the visitor's favour (about one pull in
// eight is a jackpot) so the payout is something people actually get to see.

const SYMBOL_IDS = [1, 2, 3, 4, 5, 8]; // Gambler, Liar, Contrarian, Hoarder, Conspiracy Theorist, Doomsayer
export const SYMBOLS = SYMBOL_IDS.map((id) => ELDERS.find((elder) => elder.id === id));

export const QUIPS = {
  1: 'A page that isn’t there? I’d still bet on it. Pull again.',
  2: 'That page was here a minute ago. I saw it. Probably.',
  3: 'Honestly, the best page on this site is the one you can’t find.',
  4: 'I’d have kept that page. You never know when you’ll need it.',
  5: 'Pages don’t just vanish. Someone wanted this one gone.',
  8: 'First this page. Next, the whole internet.',
};

const JACKPOT_ODDS = 1 / 8;
const SPIN_MS = [1100, 1500, 1900]; // each reel lands a beat after the one to its left
const FILLER = [14, 18, 22]; // symbols that roll past before each reel lands

const shortName = (elder) => elder.name.replace(/^The\s+/i, '');
export const plural = (elder) => `${shortName(elder)}s`;

function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
    : false;
}

// Three symbol indexes. A jackpot about one time in eight; otherwise any
// result except three of a kind (pairs happen naturally).
export function spinOutcome(random = Math.random) {
  const pick = () => Math.floor(random() * SYMBOLS.length);
  if (random() < JACKPOT_ODDS) {
    const s = pick();
    return [s, s, s];
  }
  const result = [pick(), pick(), pick()];
  if (result[0] === result[1] && result[1] === result[2]) {
    result[2] = (result[2] + 1 + Math.floor(random() * (SYMBOLS.length - 1))) % SYMBOLS.length;
  }
  return result;
}

export function describeOutcome(result) {
  const [a, b, c] = result.map((i) => SYMBOLS[i]);
  if (a === b && b === c) {
    return { kind: 'jackpot', elder: a, text: `Jackpot. Three ${plural(a)}. The page still doesn’t exist, though.` };
  }
  const pair = a === b || a === c ? a : b === c ? b : null;
  if (pair) return { kind: 'pair', elder: pair, text: `Two ${plural(pair)}. So close. Pull again.` };
  return { kind: 'miss', elder: b, text: QUIPS[b.id] };
}

function Reel({ index, landed, spin }) {
  // While spinning, the strip runs [landing symbol, ...filler, current symbol]
  // and rolls down from the bottom of the strip to its top, so the current
  // symbol scrolls away and the landing one settles in the window.
  const strip = spin ? spin.strip : [landed];
  const travel = spin ? `${(-(strip.length - 1) / strip.length) * 100}%` : '0%';
  return (
    <div className="reel">
      <div
        key={spin ? spin.key : 'rest'}
        className={`reel-strip${spin ? ' is-spinning' : ''}`}
        style={spin ? { '--travel': travel, animationDuration: `${SPIN_MS[index]}ms` } : undefined}
      >
        {strip.map((symbol, i) => {
          const elder = SYMBOLS[symbol];
          return (
            <div className="reel-cell" key={i}>
              <ElderAvatar elder={elder} size="xl" />
              <span className="reel-name">{shortName(elder)}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Lever({ pulling, onPull }) {
  return (
    // The visible "Pull the lever" button is the accessible control; this is the drawn one.
    <button type="button" className="lever" onClick={onPull} tabIndex={-1} aria-hidden="true">
      <svg viewBox="0 0 44 150" width="44" height="150" focusable="false">
        <rect x="12" y="104" width="20" height="40" rx="6" className="lever-housing" />
        <g className={`lever-arm${pulling ? ' is-pulling' : ''}`}>
          <rect x="19" y="26" width="6" height="96" rx="3" className="lever-rod" />
          <circle cx="22" cy="22" r="14" className="lever-knob" />
          <circle cx="17" cy="17" r="4" className="lever-shine" />
        </g>
      </svg>
    </button>
  );
}

function SlotMachine({ random = Math.random }) {
  const [landed, setLanded] = useState([0, 1, 2]);
  const [spin, setSpin] = useState(null); // { key, strips: [[...], [...], [...]] }
  const [outcome, setOutcome] = useState(null);
  const [pulls, setPulls] = useState(0);
  const timer = useRef(null);

  useEffect(() => () => clearTimeout(timer.current), []);

  const pull = () => {
    if (spin) return;
    const result = spinOutcome(random);
    const reduce = prefersReducedMotion();
    const key = Date.now();
    const strips = result.map((final, reel) => [
      final,
      ...Array.from({ length: FILLER[reel] }, () => Math.floor(random() * SYMBOLS.length)),
      landed[reel],
    ]);
    setOutcome(null);
    setPulls((n) => n + 1);
    setSpin({ key, strips });

    clearTimeout(timer.current);
    timer.current = setTimeout(
      () => {
        const described = describeOutcome(result);
        setLanded(result);
        setSpin(null);
        setOutcome(described);
        // The machine announces the win itself, so the chips fall without a toast.
        if (described.kind === 'jackpot') rainChips(null);
      },
      reduce ? 0 : SPIN_MS[SPIN_MS.length - 1] + 80
    );
  };

  const jackpot = outcome && outcome.kind === 'jackpot';
  const status = spin
    ? 'The elders hold their breath.'
    : outcome
    ? outcome.text
    : 'Line up three of the same elder to win.';

  return (
    <section className={`slots${jackpot ? ' is-jackpot' : ''}`} aria-labelledby="slots-title">
      <div className="slots-head">
        <h2 id="slots-title" className="slots-title">
          Elder Slots
        </h2>
        <p className="slots-pulls">
          Pulls <span className="num">{pulls}</span>
        </p>
      </div>

      <div className="slots-body">
        <div className="slots-bezel">
          <div
            className="slots-window"
            role="img"
            aria-label={`Reels: ${landed.map((i) => shortName(SYMBOLS[i])).join(', ')}`}
          >
            {[0, 1, 2].map((reel) => (
              <Reel
                key={reel}
                index={reel}
                landed={landed[reel]}
                spin={spin ? { key: spin.key, strip: spin.strips[reel] } : null}
              />
            ))}
            <span className="slots-payline" aria-hidden="true" />
          </div>
        </div>
        <Lever pulling={Boolean(spin)} onPull={pull} />
      </div>

      <p className={`slots-status${outcome ? ` is-${outcome.kind}` : ''}`} aria-live="polite">
        {outcome && outcome.kind === 'miss' ? (
          <>
            <strong>{outcome.elder.name}:</strong> “{outcome.text}”
          </>
        ) : (
          status
        )}
      </p>

      {/* aria-disabled, not disabled: a disabled button drops keyboard focus mid-spin.
          pull() already ignores presses while the reels turn. */}
      <button type="button" className="btn btn-primary slots-pull" onClick={pull} aria-disabled={Boolean(spin)}>
        {spin ? 'Spinning…' : 'Pull the lever'}
      </button>
    </section>
  );
}

export default SlotMachine;
