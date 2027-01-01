'use client';

import { useEffect, useRef, useState } from 'react';
import type { StatPoint } from '@/graphql/monitors';
import { formatDateTime, formatResponseTime, parseTime } from '@/lib/format';

const HEIGHT = 220;
const MARGIN = { top: 12, right: 12, bottom: 26, left: 56 };
const DAY = 86_400_000;

/** The next round number above the data, so the grid lines have readable labels. */
export const niceMax = (value: number): number => {
  const power = 10 ** Math.floor(Math.log10(Math.max(value, 1)));
  return ([1, 2, 4, 5, 10].find((step) => step * power >= value) ?? 10) * power;
};

/** Splits the line where a point has no response time, so a gap is not drawn over. */
export const toSegments = <T extends { y: number | null }>(points: T[]): (T & { y: number })[][] => {
  const segments: (T & { y: number })[][] = [[]];
  for (const point of points) {
    if (point.y === null) segments.push([]);
    else segments[segments.length - 1].push({ ...point, y: point.y });
  }
  return segments.filter((segment) => segment.length > 0);
};

const tickLabel = (time: number, span: number) =>
  new Intl.DateTimeFormat('en-GB', span > 2 * DAY ? { day: 'numeric', month: 'short' } : { hour: '2-digit', minute: '2-digit' }).format(time);

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

/** Response time from the oldest point on the left to the newest on the right. */
export function ResponseChart({ points, label }: { points: StatPoint[]; label: string }) {
  const [ref, width] = useWidth();
  const [active, setActive] = useState<number | null>(null);

  const times = points.map((point) => parseTime(point.time)?.getTime() ?? 0);
  const start = times[0];
  const span = Math.max(1, times[times.length - 1] - start);
  const max = niceMax(Math.max(0, ...points.map((point) => point.responseTime ?? 0)));
  const plotWidth = Math.max(0, width - MARGIN.left - MARGIN.right);
  const baseline = HEIGHT - MARGIN.bottom;

  const marks = points.map((point, index) => ({
    ...point,
    x: MARGIN.left + (points.length > 1 ? ((times[index] - start) / span) * plotWidth : plotWidth / 2),
    y: point.responseTime === null ? null : baseline - (point.responseTime / max) * (baseline - MARGIN.top)
  }));
  const selected = active === null ? undefined : marks[active];

  const tickCount = points.length > 1 ? Math.max(2, Math.min(6, Math.floor(plotWidth / 90))) : 1;
  const ticks = Array.from({ length: tickCount }, (_, index) => start + (span * index) / Math.max(1, tickCount - 1));

  const pick = (event: React.PointerEvent<SVGSVGElement>) => {
    const x = event.clientX - event.currentTarget.getBoundingClientRect().left;
    const distances = marks.map((mark) => Math.abs(mark.x - x));
    setActive(distances.indexOf(Math.min(...distances)));
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (event.key === 'Escape') setActive(null);
    if (!step) return;
    event.preventDefault();
    setActive((current) => Math.min(marks.length - 1, Math.max(0, (current ?? marks.length - 1) + step)));
  };

  return (
    <div ref={ref} className="relative">
      <svg
        role="img"
        aria-label={`${label}. Use the left and right arrow keys to read the points.`}
        tabIndex={0}
        width={width}
        height={HEIGHT}
        className="block max-w-full touch-pan-y rounded"
        onPointerMove={pick}
        onPointerDown={pick}
        onPointerLeave={() => setActive(null)}
        onBlur={() => setActive(null)}
        onKeyDown={onKeyDown}
      >
        {[0, max / 2, max].map((value) => {
          const y = baseline - (value / max) * (baseline - MARGIN.top);
          return (
            <g key={value}>
              <line x1={MARGIN.left} x2={width - MARGIN.right} y1={y} y2={y} stroke="var(--line)" />
              <text x={MARGIN.left - 8} y={y + 4} textAnchor="end" fontSize={11} fill="var(--muted)">
                {formatResponseTime(value)}
              </text>
            </g>
          );
        })}
        {ticks.map((time, index) => (
          <text
            key={time}
            x={MARGIN.left + (ticks.length > 1 ? ((time - start) / span) * plotWidth : plotWidth / 2)}
            y={HEIGHT - 6}
            textAnchor={ticks.length === 1 ? 'middle' : index === 0 ? 'start' : index === ticks.length - 1 ? 'end' : 'middle'}
            fontSize={11}
            fill="var(--muted)"
          >
            {tickLabel(time, span)}
          </text>
        ))}
        {selected && <line x1={selected.x} x2={selected.x} y1={MARGIN.top} y2={baseline} stroke="var(--line-strong)" />}
        {toSegments(marks).map((segment) =>
          segment.length === 1 ? (
            <circle key={segment[0].time} cx={segment[0].x} cy={segment[0].y} r={3} fill="var(--accent)" />
          ) : (
            <polyline
              key={segment[0].time}
              points={segment.map((mark) => `${mark.x},${mark.y}`).join(' ')}
              fill="none"
              stroke="var(--accent)"
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          )
        )}
        {marks
          .filter((mark) => mark.failures > 0)
          .map((mark) => (
            <path
              key={mark.time}
              d={`M${mark.x - 4} ${baseline - 9}l8 8m0 -8l-8 8`}
              stroke="var(--bar-down)"
              strokeWidth={2.5}
              strokeLinecap="round"
            />
          ))}
        {selected && selected.y !== null && (
          <circle cx={selected.x} cy={selected.y} r={5} fill="var(--accent)" stroke="var(--surface)" strokeWidth={2} />
        )}
      </svg>
      {selected && (
        <div
          aria-live="polite"
          style={{ left: selected.x, transform: `translateX(-${(selected.x / width) * 100}%)` }}
          className="pointer-events-none absolute top-0 rounded-md border border-line bg-surface px-2.5 py-1.5 text-xs whitespace-nowrap shadow-lg"
        >
          <p className="text-sm font-semibold">
            {selected.responseTime === null ? 'No answer' : formatResponseTime(selected.responseTime)}
          </p>
          <p className="text-muted">{formatDateTime(selected.time)}</p>
          {selected.failures > 0 && (
            <p className="text-down">
              {selected.failures} failed {selected.failures === 1 ? 'check' : 'checks'}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
