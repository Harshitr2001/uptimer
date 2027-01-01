import clsx from 'clsx';
import type { LucideIcon } from 'lucide-react';

interface Props<T extends string> {
  label: string;
  value: T;
  options: readonly { value: T; label: string; icon?: LucideIcon }[];
  onChange: (value: T) => void;
}

/** A few choices of which one is always active. With an icon, the label is only read out. */
export function Segmented<T extends string>({ label, value, options, onChange }: Props<T>) {
  return (
    <div role="group" aria-label={label} className="inline-flex shrink-0 gap-0.5 rounded-md border border-line bg-raised p-0.5">
      {options.map(({ value: option, label: text, icon: Icon }) => (
        <button
          key={option}
          type="button"
          aria-pressed={option === value}
          aria-label={Icon ? text : undefined}
          title={Icon ? text : undefined}
          onClick={() => onChange(option)}
          className={clsx(
            'inline-flex h-[1.875rem] items-center rounded px-2.5 font-medium transition-colors',
            option === value ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink'
          )}
        >
          {Icon ? <Icon size={16} aria-hidden /> : text}
        </button>
      ))}
    </div>
  );
}
