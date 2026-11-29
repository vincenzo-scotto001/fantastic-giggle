import React from 'react';

// A drawn poker chip: the site's nod to Las Vegas. The Konami chip rain uses it
// for fun; the Council uses it as the token for a point won.
function PokerChip({ face = '#c93b22', edge = '#ffffff', size = '100%', className, flat = false }) {
  if (flat) {
    // Small sizes: four bold edge marks and a ring, no fine dashes.
    return (
      <svg className={className} viewBox="0 0 40 40" width={size} height={size} aria-hidden="true" focusable="false">
        <circle cx="20" cy="20" r="19" fill={face} />
        <circle cx="20" cy="20" r="15.5" fill="none" stroke={edge} strokeWidth="7" strokeDasharray="8.2 16.1" strokeDashoffset="4.1" />
        <circle cx="20" cy="20" r="9" fill="none" stroke={edge} strokeWidth="2.5" />
      </svg>
    );
  }
  return (
    <svg className={className} viewBox="0 0 40 40" width={size} height={size} aria-hidden="true" focusable="false">
      <circle cx="20" cy="20" r="19" fill={face} />
      <circle cx="20" cy="20" r="16.5" fill="none" stroke={edge} strokeWidth="5" strokeDasharray="5.2 4.2" />
      <circle cx="20" cy="20" r="10.5" fill={face} stroke={edge} strokeWidth="1.5" />
      <circle cx="20" cy="20" r="19" fill="none" stroke="rgba(0,0,0,.18)" strokeWidth="1" />
    </svg>
  );
}

export default PokerChip;
