import { StatusBars, type StatusBar } from '@/components/StatusBars';
import type { RecentCheck } from '@/graphql/monitors';
import { formatDateTime, formatResponseTime } from '@/lib/format';

const SLOTS = 16;

/** The last checks, oldest on the left. Empty slots keep the bars of all rows in line. */
export function RecentChecks({ checks }: { checks: RecentCheck[] }) {
  const recent = checks.slice(0, SLOTS);
  const failed = recent.filter((check) => check.status === 1).length;
  const bars: StatusBar[] = [
    ...Array.from({ length: SLOTS - recent.length }, (_, index) => ({ key: `empty-${index}`, state: 'none' as const })),
    ...recent
      .map((check) => ({
        key: check.id,
        state: check.status === 1 ? ('down' as const) : ('up' as const),
        tooltip: [
          formatDateTime(check.timestamp),
          check.status === 1 ? `Down: ${check.message || 'no answer'}` : `Up in ${formatResponseTime(check.responseTime)}`
        ].join('\n')
      }))
      .reverse()
  ];
  const label = recent.length === 0 ? 'Waiting for first check' : `Last ${recent.length} checks: ${failed} failed`;
  return <StatusBars label={label} bars={bars} />;
}
