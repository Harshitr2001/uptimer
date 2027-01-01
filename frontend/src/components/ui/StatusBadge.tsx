import clsx from 'clsx';
import { CircleAlert, CircleCheck, CircleDashed, CirclePause, CircleX, type LucideIcon } from 'lucide-react';

export type State = 'up' | 'down' | 'warn' | 'paused' | 'pending';

const STATES: Record<State, { icon: LucideIcon; text: string; badge: string; label: string }> = {
  up: { icon: CircleCheck, text: 'text-up', badge: 'bg-up-soft text-up', label: 'Up' },
  down: { icon: CircleX, text: 'text-down', badge: 'bg-down-soft text-down', label: 'Down' },
  warn: { icon: CircleAlert, text: 'text-warn', badge: 'bg-warn-soft text-warn', label: 'Warning' },
  paused: { icon: CirclePause, text: 'text-muted', badge: 'bg-raised text-muted', label: 'Paused' },
  pending: { icon: CircleDashed, text: 'text-muted', badge: 'bg-raised text-muted', label: 'Waiting for first check' }
};

export function StateIcon({ state, size = 18 }: { state: State; size?: number }) {
  const { icon: Icon, text } = STATES[state];
  return <Icon size={size} aria-hidden className={clsx('shrink-0', text)} />;
}

/** State is always an icon and a word, never only a colour. */
export function StatusBadge({ state, label }: { state: State; label?: string }) {
  const { badge, label: fallback } = STATES[state];
  return (
    <span className={clsx('inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full pr-2.5 pl-1.5 text-xs font-medium whitespace-nowrap', badge)}>
      <StateIcon state={state} size={14} />
      {label ?? fallback}
    </span>
  );
}
