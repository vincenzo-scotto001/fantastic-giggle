import React from 'react';

// Drawn medals for the top three places (no emoji).
const MEDALS = {
  1: { face: '#ffde6b', rim: '#b8901f', ribbon: '#c93b22', label: '1st place' },
  2: { face: '#e4e6d6', rim: '#8f9472', ribbon: '#3e4a1e', label: '2nd place' },
  3: { face: '#e6a071', rim: '#a5592c', ribbon: '#55642b', label: '3rd place' },
};

function Medal({ place }) {
  const medal = MEDALS[place];
  if (!medal) return null;
  return (
    <svg className="medal" width="26" height="30" viewBox="0 0 26 30" role="img" aria-label={medal.label}>
      <path d="M7 0h5l3 9H10L7 0Zm7 0h5l-3 9h-5l3-9Z" fill={medal.ribbon} />
      <circle cx="13" cy="19" r="10" fill={medal.face} stroke={medal.rim} strokeWidth="1.6" />
      <circle cx="13" cy="19" r="6.8" fill="none" stroke={medal.rim} strokeWidth="0.9" opacity="0.6" />
      <text x="13" y="22.6" textAnchor="middle" fontSize="10" fontWeight="700" fill="#1d2010" fontFamily="inherit">
        {place}
      </text>
    </svg>
  );
}

export default Medal;
