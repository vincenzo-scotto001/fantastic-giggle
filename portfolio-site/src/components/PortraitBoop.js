import React, { useEffect, useRef, useState } from 'react';

// Easter egg: press the portrait and it squishes while an elder heckles you.
export const QUIPS = [
  ['The Contrarian', 'That is not his best angle.'],
  ['The Optimist', 'Best portrait on the internet!'],
  ['The Doomsayer', 'Stop poking it. Something will break.'],
  ['The Gambler', 'Ten bucks says you press it again.'],
  ['The Skeptic', 'Is that even really him?'],
  ['The Name-Dropper', 'I knew him before the glasses.'],
  ['The Hypochondriac', 'Did you wash your hands first?'],
  ['The Sage', 'He answers questions. Ask CenzGPT instead.'],
];

const QUIP_MS = 2800;

function PortraitBoop() {
  const [count, setCount] = useState(0);
  const [visible, setVisible] = useState(false);
  const hideTimer = useRef(null);
  const buttonRef = useRef(null);

  useEffect(() => () => clearTimeout(hideTimer.current), []);

  const boop = () => {
    // restart the squish animation even on rapid presses
    const el = buttonRef.current;
    if (el) {
      el.classList.remove('is-booped');
      // eslint-disable-next-line no-unused-expressions
      el.offsetWidth;
      el.classList.add('is-booped');
    }
    setCount((n) => n + 1);
    setVisible(true);
    clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setVisible(false), QUIP_MS);
  };

  const [elder, line] = QUIPS[(Math.max(count, 1) - 1) % QUIPS.length];

  return (
    <div className="portrait-wrap">
      <button
        ref={buttonRef}
        type="button"
        className="portrait"
        onClick={boop}
        onAnimationEnd={() => buttonRef.current && buttonRef.current.classList.remove('is-booped')}
        aria-label="Poke the portrait of Vincenzo"
      >
        <img src="/images/vincenzo-240.jpg" alt="" width="112" height="112" />
      </button>
      <p className={`quip${visible ? ' is-visible' : ''}`} role="status" aria-live="polite">
        {visible ? (
          <>
            <strong>{elder}:</strong> {line}
          </>
        ) : null}
      </p>
    </div>
  );
}

export default PortraitBoop;
