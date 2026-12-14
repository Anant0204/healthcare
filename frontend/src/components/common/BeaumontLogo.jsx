import React, { useId } from 'react';

export function BeaumontLogo({ size = 36, variant = 'light', className = '' }) {
  const clipId = useId();
  const ringStroke = variant === 'dark' ? '#4E95DF' : '#183E7D';
  const bgFill = variant === 'dark' ? '#0B1D3A' : '#FFFFFF';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <clipPath id={clipId}>
          <circle cx="60" cy="60" r="50" />
        </clipPath>
      </defs>
      <circle cx="60" cy="60" r="50" fill={bgFill} />
      <g clipPath={`url(#${clipId})`}>
        <path d="M4 62 C 26 42, 48 48, 66 72 L 66 116 L 4 116 Z" fill="#9CC4EA" />
        <path d="M12 108 C 44 82, 72 42, 114 52 L 114 116 L 12 116 Z" fill="#4E95DF" />
      </g>
      <circle cx="60" cy="60" r="50" stroke={ringStroke} strokeWidth="6" />
    </svg>
  );
}

