import Link from 'next/link';

export function Brand({ href = '/' }: { href?: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2 rounded text-base font-semibold tracking-tight">
      <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden className="text-accent" fill="currentColor">
        <rect x="1" y="8" width="4" height="11" rx="1.5" />
        <rect x="8" y="4" width="4" height="15" rx="1.5" />
        <rect x="15" y="1" width="4" height="18" rx="1.5" />
      </svg>
      Uptimer
    </Link>
  );
}
