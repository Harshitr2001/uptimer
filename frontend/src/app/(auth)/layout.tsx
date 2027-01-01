import type { ReactNode } from 'react';
import { Brand } from '@/components/Brand';
import { ThemeToggle } from '@/components/ThemeToggle';

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex h-14 items-center justify-between px-4 sm:px-6">
        <Brand />
        <ThemeToggle />
      </header>
      <main className="flex flex-1 justify-center px-4 pt-10 pb-24 sm:pt-20">{children}</main>
    </div>
  );
}
