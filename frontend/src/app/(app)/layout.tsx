import type { ReactNode } from 'react';
import { AppShell } from '@/components/AppShell';
import { SessionGuard } from '@/features/auth/session';

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <SessionGuard>
      <AppShell>{children}</AppShell>
    </SessionGuard>
  );
}
