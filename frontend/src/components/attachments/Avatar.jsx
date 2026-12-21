import React from 'react';

function getInitials(name) {
  if (!name) return '?';
  const parts = String(name).trim().split(/\s+/);
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
}

export function Avatar({ src, name, sizeClass = 'h-9 w-9 text-xs' }) {
  if (src) {
    return (
      <img
        src={src}
        alt={name || 'Avatar'}
        className={`${sizeClass} rounded-full border border-slate-200 object-cover shrink-0`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} flex items-center justify-center rounded-full bg-navy-900 font-semibold text-white shrink-0`}
      aria-label={name || 'Avatar initials'}
    >
      {getInitials(name)}
    </div>
  );
}
