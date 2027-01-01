import clsx from 'clsx';
import { LoaderCircle, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import type { ComponentProps } from 'react';

const VARIANTS = {
  primary: 'bg-accent text-accent-ink hover:opacity-90',
  secondary: 'border border-line bg-surface text-ink hover:bg-raised',
  ghost: 'text-muted hover:bg-raised hover:text-ink',
  danger: 'bg-down text-surface hover:opacity-90'
};

interface Look {
  variant?: keyof typeof VARIANTS;
  icon?: LucideIcon;
}

const look = (variant: keyof typeof VARIANTS, className?: string) =>
  clsx(
    'inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-md px-3.5 font-medium whitespace-nowrap transition-colors',
    'disabled:cursor-not-allowed disabled:opacity-60',
    VARIANTS[variant],
    className
  );

export function Button({
  variant = 'secondary',
  icon: Icon,
  loading = false,
  className,
  children,
  disabled,
  ...props
}: ComponentProps<'button'> & Look & { loading?: boolean }) {
  return (
    <button
      type="button"
      className={look(variant, className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? <LoaderCircle size={16} className="animate-spin" aria-hidden /> : Icon && <Icon size={16} aria-hidden />}
      {children}
    </button>
  );
}

export function ButtonLink({
  variant = 'secondary',
  icon: Icon,
  className,
  children,
  ...props
}: ComponentProps<typeof Link> & Look) {
  return (
    <Link className={look(variant, className)} {...props}>
      {Icon && <Icon size={16} aria-hidden />}
      {children}
    </Link>
  );
}

export function IconButton({
  icon: Icon,
  label,
  className,
  ...props
}: Omit<ComponentProps<'button'>, 'children'> & { icon: LucideIcon; label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={clsx(
        'inline-flex size-9 shrink-0 items-center justify-center rounded-md text-muted transition-colors hover:bg-raised hover:text-ink disabled:opacity-60',
        className
      )}
      {...props}
    >
      <Icon size={18} aria-hidden />
    </button>
  );
}
