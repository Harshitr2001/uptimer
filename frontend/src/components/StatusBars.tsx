'use client';

import clsx from 'clsx';
import { useState } from 'react';

export interface StatusBar {
  key: string;
  state: 'up' | 'warn' | 'down' | 'none';
  tooltip?: string;
}

/** The height repeats what the colour says. */
const LOOKS = {
  up: 'h-full bg-bar-up',
  warn: 'h-3/4 bg-bar-warn',
  down: 'h-1/2 bg-bar-down',
  none: 'h-full bg-line'
};

interface Props {
  /** Says the same as the bars for people who do not see them. */
  label: string;
  /** Oldest first. */
  bars: StatusBar[];
  /** Lets the arrow keys move through the bars. */
  focusable?: boolean;
  className?: string;
}

export function StatusBars({ label, bars, focusable = false, className = 'h-6' }: Props) {
  const [active, setActive] = useState<number | null>(null);
  const tooltip = active === null ? undefined : bars[active]?.tooltip;
  // Shifting the bubble by its own position keeps it inside the row, also at both ends.
  const position = active === null ? 0 : ((active + 0.5) / bars.length) * 100;

  const onKeyDown = (event: React.KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (event.key === 'Escape') setActive(null);
    if (!step) return;
    event.preventDefault();
    setActive((current) => Math.min(bars.length - 1, Math.max(0, (current ?? bars.length - 1) + step)));
  };

  return (
    <div
      role="img"
      aria-label={label}
      tabIndex={focusable ? 0 : undefined}
      onFocus={focusable ? () => setActive((current) => current ?? bars.length - 1) : undefined}
      onBlur={() => setActive(null)}
      onKeyDown={focusable ? onKeyDown : undefined}
      onPointerLeave={() => setActive(null)}
      className={clsx('relative flex rounded-sm', className)}
    >
      {bars.map((bar, index) => (
        <span
          key={bar.key}
          onPointerEnter={() => setActive(index)}
          className={clsx('flex min-w-0 flex-1 items-end px-px', active === index && 'opacity-70')}
        >
          <span className={clsx('w-full rounded-[2px]', LOOKS[bar.state])} />
        </span>
      ))}
      {tooltip && (
        <span
          aria-live={focusable ? 'polite' : undefined}
          style={{ left: `${position}%`, transform: `translateX(-${position}%)` }}
          className="pointer-events-none absolute bottom-full z-10 mb-1.5 w-max max-w-full rounded bg-ink px-2 py-1 text-xs whitespace-pre-line text-bg"
        >
          {tooltip}
        </span>
      )}
    </div>
  );
}
