import clsx from 'clsx';
import { EllipsisVertical, type LucideIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { IconButton } from './Button';

export interface MenuItem {
  label: string;
  icon: LucideIcon;
  onSelect: () => void;
  danger?: boolean;
}

export function Menu({ label, items }: { label: string; items: MenuItem[] }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const entries = () => Array.from(rootRef.current?.querySelectorAll<HTMLElement>('[role=menuitem]') ?? []);
  const close = () => {
    setOpen(false);
    rootRef.current?.querySelector('button')?.focus();
  };

  useEffect(() => {
    if (!open) return;
    entries()[0]?.focus();
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  const onKeyDown = (event: React.KeyboardEvent) => {
    const all = entries();
    const current = all.indexOf(document.activeElement as HTMLElement);
    const targets: Record<string, number> = {
      ArrowDown: (current + 1) % all.length,
      ArrowUp: (current - 1 + all.length) % all.length,
      Home: 0,
      End: all.length - 1
    };
    if (event.key === 'Escape') close();
    else if (event.key === 'Tab') setOpen(false);
    else if (event.key in targets) {
      event.preventDefault();
      all[targets[event.key]]?.focus();
    }
  };

  return (
    <div ref={rootRef} className="relative">
      <IconButton
        icon={EllipsisVertical}
        label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      />
      {open && (
        <div
          role="menu"
          aria-label={label}
          onKeyDown={onKeyDown}
          className="absolute right-0 z-20 mt-1 min-w-40 rounded-md border border-line bg-surface p-1 shadow-lg"
        >
          {items.map(({ label: text, icon: Icon, onSelect, danger }) => (
            <button
              key={text}
              type="button"
              role="menuitem"
              tabIndex={-1}
              onClick={() => {
                close();
                onSelect();
              }}
              className={clsx(
                'flex w-full items-center gap-2.5 rounded px-2.5 py-2 text-left hover:bg-raised focus-visible:bg-raised',
                danger && 'text-down'
              )}
            >
              <Icon size={16} aria-hidden />
              {text}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
