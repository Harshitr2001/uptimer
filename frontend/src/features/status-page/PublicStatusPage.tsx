'use client';

import { useQuery } from '@apollo/client/react';
import { FileQuestion } from 'lucide-react';
import { useEffect } from 'react';
import { Brand } from '@/components/Brand';
import { StatusBars } from '@/components/StatusBars';
import { ThemeToggle } from '@/components/ThemeToggle';
import { EmptyState, ErrorState, LoadingRows, Panel } from '@/components/ui/Panel';
import { StateIcon, StatusBadge } from '@/components/ui/StatusBadge';
import { PUBLIC_STATUS_PAGE, type PublicStatusPage as PageData } from '@/graphql/statusPage';
import { errorMessage } from '@/lib/errors';
import { formatDateTime, formatUptime } from '@/lib/format';
import { dayBars, dayBarsLabel, overallState, publicState } from './publicStatus';

const REFRESH_EVERY = 60_000;

function Services({ page }: { page: PageData }) {
  const { state, text } = overallState(page.monitors);
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight break-words">{page.title}</h1>
      <div className="mt-6 flex items-center gap-3 rounded-lg border border-line bg-surface p-4">
        <StateIcon state={state} size={24} />
        <p className="text-base font-semibold">{text}</p>
      </div>
      <Panel className="mt-4">
        {page.monitors.length === 0 && <p className="px-4 py-6 text-muted">This page has no services yet.</p>}
        <ul className="divide-y divide-line">
          {page.monitors.map((monitor, index) => (
            <li key={`${monitor.name}-${index}`} className="p-4">
              <div className="mb-3 flex items-center gap-3">
                <h2 className="min-w-0 flex-1 font-medium break-words">{monitor.name}</h2>
                <StatusBadge state={publicState(monitor)} />
              </div>
              <StatusBars
                focusable
                className="h-8"
                label={dayBarsLabel(monitor.name, monitor.days)}
                bars={dayBars(monitor.days)}
              />
              <div className="mt-2 flex justify-between text-xs text-muted tabular-nums">
                <span>{monitor.days.length} days ago</span>
                <span>{monitor.uptime === null ? 'No data yet' : `${formatUptime(monitor.uptime)} uptime`}</span>
                <span>Today</span>
              </div>
            </li>
          ))}
        </ul>
      </Panel>
      <p className="mt-4 text-[0.8125rem] text-muted">Updated {formatDateTime(page.updatedAt)}</p>
    </>
  );
}

export function PublicStatusPage({ slug }: { slug: string }) {
  const { data, error, refetch } = useQuery(PUBLIC_STATUS_PAGE, {
    variables: { slug },
    fetchPolicy: 'cache-and-network',
    pollInterval: REFRESH_EVERY,
    skipPollAttempt: () => document.hidden
  });
  const page = data?.getPublicStatusPage;
  const title = page?.title;

  useEffect(() => {
    if (title) document.title = title;
  }, [title]);

  const content = () => {
    if (!data) {
      return error ? <ErrorState message={errorMessage(error)} onRetry={() => void refetch().catch(() => undefined)} /> : <LoadingRows />;
    }
    if (page) return <Services page={page} />;
    return (
      <EmptyState icon={FileQuestion} title="Status page not found">
        The address is wrong, or its owner turned the page off.
      </EmptyState>
    );
  };

  return (
    <div className="mx-auto flex min-h-dvh max-w-3xl flex-col px-4 sm:px-6">
      <header className="flex justify-end pt-3">
        <ThemeToggle />
      </header>
      <main className="flex-1 pt-4 pb-12">{content()}</main>
      <footer className="flex items-center gap-2 border-t border-line py-4 text-muted">
        Made with <Brand />
      </footer>
    </div>
  );
}
