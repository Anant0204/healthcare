import React, { useEffect, useMemo, useRef, useState } from 'react';

const SHORT_DATE_FMT = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});

function formatShortDate(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  return SHORT_DATE_FMT.format(new Date(Date.UTC(y, m - 1, d)));
}

function computeNiceMax(maxValue) {
  if (maxValue <= 0) return 1000;
  const rough = maxValue * 1.15;
  const step = rough <= 1000 ? 250 : rough <= 2500 ? 500 : 1000;
  return Math.ceil(rough / step) * step;
}

export function LineChart({ data = [], height = 240, unit = 'ml', ariaLabel = 'Fluid intake chart' }) {
  const [activeIndex, setActiveIndex] = useState(null);
  const wrapRef = useRef(null);
  const [measuredWidth, setMeasuredWidth] = useState(0);

  // Draw at the real container width so text stays readable on phones
  // (scaling a fixed 640px drawing down to 340px shrank labels to ~6px).
  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(([entry]) => setMeasuredWidth(Math.round(entry.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const width = measuredWidth > 0 ? Math.max(280, measuredWidth) : 640;
  const pad = { top: 32, right: 20, bottom: 38, left: 54 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const { maxY, ticks, points, polylinePoints, areaPoints, xLabelStep } = useMemo(() => {
    const peak = data.reduce((m, d) => Math.max(m, d.totalMl || 0), 0);
    const niceMax = computeNiceMax(peak);
    const tickCount = 4;
    const yTicks = Array.from({ length: tickCount + 1 }, (_, i) => Math.round((niceMax / tickCount) * i));

    const pts = data.map((d, idx) => {
      const x =
        data.length <= 1
          ? pad.left + plotW / 2
          : pad.left + (idx / (data.length - 1)) * plotW;
      const y = pad.top + plotH - ((d.totalMl || 0) / niceMax) * plotH;
      return {
        ...d,
        x,
        y,
        label: formatShortDate(d.date),
      };
    });

    const line = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    const area =
      pts.length > 0
        ? `${pts[0].x.toFixed(1)},${(pad.top + plotH).toFixed(1)} ${line} ${pts[pts.length - 1].x.toFixed(1)},${(pad.top + plotH).toFixed(1)}`
        : '';

    // About one date label per 64px so labels never collide.
    const maxLabels = Math.max(2, Math.floor(plotW / 64));
    const step = Math.max(1, Math.ceil(data.length / maxLabels));

    return {
      maxY: niceMax,
      ticks: yTicks,
      points: pts,
      polylinePoints: line,
      areaPoints: area,
      xLabelStep: step,
    };
  }, [data, plotH, plotW, pad.left, pad.top]);

  const activePoint = activeIndex !== null ? points[activeIndex] : null;
  const summaryText = useMemo(() => {
    if (!points.length) return 'No data points available.';
    const total = points.reduce((s, p) => s + (p.totalMl || 0), 0);
    return `${ariaLabel}: ${points.length} days shown, total ${total.toLocaleString()} ${unit}.`;
  }, [points, ariaLabel, unit]);

  return (
    <div ref={wrapRef} className="relative w-full">
      <p className="sr-only">{summaryText}</p>

      {activePoint && (
        <div
          role="status"
          aria-live="polite"
          className="mb-2 inline-flex items-center gap-2 rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-medium text-teal-900"
        >
          <span>
            {activePoint.label}: {Number(activePoint.totalMl || 0).toLocaleString()} {unit} (
            {activePoint.entries} {activePoint.entries === 1 ? 'drink' : 'drinks'})
          </span>
        </div>
      )}

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-auto w-full select-none overflow-visible"
        role="img"
        aria-label={summaryText}
      >
        {/* Horizontal gridlines & Y-axis labels */}
        {ticks.map((val) => {
          const y = pad.top + plotH - (val / maxY) * plotH;
          return (
            <g key={val}>
              <line
                x1={pad.left}
                y1={y}
                x2={pad.left + plotW}
                y2={y}
                stroke="#e2e8f0"
                strokeDasharray="3 3"
              />
              <text
                x={pad.left - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-slate-500 text-[11px]"
              >
                {val.toLocaleString()}
              </text>
            </g>
          );
        })}

        {/* Y-axis unit */}
        {/* Sits above the top gridline so it never overlaps the highest value */}
        <text x={pad.left - 8} y={12} textAnchor="end" className="fill-slate-500 text-[11px] font-medium">
          {unit}
        </text>

        {/* Area & Line */}
        {areaPoints && <polygon points={areaPoints} fill="#0d9488" fillOpacity="0.1" />}
        {polylinePoints && (
          <polyline
            fill="none"
            stroke="#0f766e"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={polylinePoints}
          />
        )}

        {/* X-axis labels */}
        {points.map((pt, idx) => {
          const isLast = idx === points.length - 1;
          // The last date is shown only if it is not squeezed against the previous label.
          const showLabel =
            idx % xLabelStep === 0 || (isLast && (xLabelStep === 1 || idx % xLabelStep >= xLabelStep / 2));
          if (!showLabel) return null;
          return (
            <text
              key={pt.date}
              x={pt.x}
              y={pad.top + plotH + 22}
              textAnchor="middle"
              className="fill-slate-500 text-[11px]"
            >
              {pt.label}
            </text>
          );
        })}

        {/* Interactive data points */}
        {points.map((pt, idx) => {
          const isActive = activeIndex === idx;
          return (
            <g key={pt.date}>
              <circle
                cx={pt.x}
                cy={pt.y}
                r={isActive ? 6 : 4}
                fill={isActive ? '#0f766e' : '#ffffff'}
                stroke="#0f766e"
                strokeWidth="2"
              />
              <circle
                cx={pt.x}
                cy={pt.y}
                r={14}
                fill="transparent"
                className="cursor-pointer"
                tabIndex={0}
                role="button"
                aria-label={`${pt.label}: ${Number(pt.totalMl || 0).toLocaleString()} ${unit} (${pt.entries} ${pt.entries === 1 ? 'drink' : 'drinks'})`}
                onMouseEnter={() => setActiveIndex(idx)}
                onMouseLeave={() => setActiveIndex(null)}
                onFocus={() => setActiveIndex(idx)}
                onBlur={() => setActiveIndex(null)}
                onClick={() => setActiveIndex((prev) => (prev === idx ? null : idx))}
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
}
