'use client';

import clsx from 'clsx';
import type { useLiveMonitors } from './useLiveMonitors';

export function AutoRefreshToggle({ live }: { live: ReturnType<typeof useLiveMonitors> }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={live.on}
      title={live.failed ? 'The live connection was lost. Turn this off and on to try again.' : undefined}
      onClick={() => live.setOn(!live.on)}
      className="inline-flex h-9 items-center gap-2 rounded-md px-2 font-medium text-muted hover:text-ink"
    >
      <span
        aria-hidden
        className={clsx('flex h-5 w-9 items-center rounded-full p-0.5 transition-colors', live.on ? 'bg-accent' : 'bg-line-strong')}
      >
        <span className={clsx('size-4 rounded-full bg-surface transition-transform', live.on && 'translate-x-4')} />
      </span>
      {live.failed ? 'Auto refresh lost' : 'Auto refresh'}
    </button>
  );
}
