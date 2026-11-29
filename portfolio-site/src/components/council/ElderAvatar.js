import React from 'react';
import '../../styles/ElderAvatar.css';

// Initials badge for an elder ("The Conspiracy Theorist" -> "CT"), coloured
// from the site palette by elder id so each elder keeps the same colour.
const TONES = ['olive', 'butter', 'moss', 'ink', 'sage'];

export function elderInitials(name = '') {
  const words = name.replace(/^The\s+/i, '').split(/[\s-]+/).filter(Boolean);
  return words
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join('');
}

function ElderAvatar({ elder, size = 'md' }) {
  if (!elder) return null;
  const tone = TONES[Math.abs(Number(elder.id) || 0) % TONES.length];
  return (
    <span className={`elder-avatar tone-${tone} size-${size}`} aria-hidden="true">
      {elderInitials(elder.name)}
    </span>
  );
}

export default ElderAvatar;
