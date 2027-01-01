'use client';

import clsx from 'clsx';
import { Activity, LogOut, Megaphone, ShieldCheck, Users } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { toast } from 'sonner';
import { useLogout, useUser } from '@/features/auth/session';
import { errorMessage } from '@/lib/errors';
import { Brand } from './Brand';
import { ThemeToggle } from './ThemeToggle';
import { IconButton } from './ui/Button';

const LINKS = [
  { href: '/status', label: 'Monitors', short: 'Monitors', icon: Activity, match: ['/status', '/uptime'] },
  { href: '/ssl', label: 'SSL certificates', short: 'SSL', icon: ShieldCheck, match: ['/ssl'] },
  { href: '/contact', label: 'Contact groups', short: 'Contacts', icon: Users, match: ['/contact'] },
  { href: '/status-page', label: 'Status page', short: 'Status page', icon: Megaphone, match: ['/status-page'] }
];

const isCurrent = (pathname: string, match: string[]) =>
  match.some((path) => pathname === path || pathname.startsWith(`${path}/`));

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const user = useUser();
  const logout = useLogout();

  const logoutButton = (
    <IconButton
      icon={LogOut}
      label="Log out"
      onClick={() => void logout().catch((error: unknown) => toast.error(errorMessage(error)))}
    />
  );

  return (
    <div className="md:grid md:min-h-dvh md:grid-cols-[14rem_minmax(0,1fr)]">
      <a
        href="#content"
        className="sr-only z-50 rounded bg-surface px-3 py-2 focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to content
      </a>

      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line bg-surface p-3 md:flex">
        <div className="px-2.5 py-3">
          <Brand href="/status" />
        </div>
        <nav aria-label="Main" className="mt-2 flex flex-1 flex-col gap-0.5">
          {LINKS.map(({ href, label, icon: Icon, match }) => {
            const current = isCurrent(pathname, match);
            return (
              <Link
                key={href}
                href={href}
                aria-current={current ? 'page' : undefined}
                className={clsx(
                  'flex h-9 items-center gap-2.5 rounded-md px-2.5 font-medium transition-colors',
                  current ? 'bg-accent-soft text-accent' : 'text-muted hover:bg-raised hover:text-ink'
                )}
              >
                <Icon size={18} aria-hidden />
                {label}
              </Link>
            );
          })}
        </nav>
        <div className="flex items-center border-t border-line pt-3">
          <p className="min-w-0 flex-1 truncate px-2.5" title={user.email}>
            {user.username}
          </p>
          <ThemeToggle />
          {logoutButton}
        </div>
      </aside>

      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-surface pr-2 pl-4 md:hidden">
        <Brand href="/status" />
        <div className="flex">
          <ThemeToggle />
          {logoutButton}
        </div>
      </header>

      <main id="content" tabIndex={-1} className="min-w-0 px-4 pt-6 pb-28 outline-none sm:px-6 md:px-8 md:pt-8 md:pb-12">
        <div className="mx-auto max-w-5xl">{children}</div>
      </main>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {LINKS.map(({ href, short, icon: Icon, match }) => {
          const current = isCurrent(pathname, match);
          return (
            <Link
              key={href}
              href={href}
              aria-current={current ? 'page' : undefined}
              className={clsx(
                'flex h-14 flex-col items-center justify-center gap-0.5 text-xs font-medium',
                current ? 'text-accent' : 'text-muted'
              )}
            >
              <Icon size={20} aria-hidden />
              {short}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
