import React, { useId } from 'react';

/**
 * Client brand mark, traced from the supplied logo artwork.
 * Keep in sync with public/beaumont-logo.svg (favicon).
 * variant="dark" adds a white outline so the navy ring stays visible on dark backgrounds.
 */
export function BeaumontLogo({ size = 36, variant = 'light', className = '' }) {
  const clipId = useId();
  const onDark = variant === 'dark';

  return (
    <svg
      width={size}
      height={size}
      viewBox={onDark ? '-8 -8 226 226' : '0 0 210 210'}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <clipPath id={clipId}>
          <circle cx="105" cy="105" r="96" />
        </clipPath>
      </defs>
      <circle cx="105" cy="105" r={onDark ? 113 : 99} fill="#FFFFFF" />
      <g clipPath={`url(#${clipId})`}>
        <path d="M7 85.5C39 74.5 76 77.5 111 106.5V210H7Z" fill="#89C5EB" />
        <path
          d="M21 155.5C57 151.5 83 125.5 107 104.5C133 81.5 163 68.5 201 75.5V210H21Z"
          fill="#54A4E1"
        />
      </g>
      <circle cx="105" cy="105" r="99" stroke="#1B5085" strokeWidth="12" />
    </svg>
  );
}
