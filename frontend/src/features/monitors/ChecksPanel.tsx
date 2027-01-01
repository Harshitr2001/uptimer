'use client';

import { useQuery } from '@apollo/client/react';
import clsx from 'clsx';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Pagination } from '@/components/ui/Pagination';
import { ErrorState, LoadingRows, Panel } from '@/components/ui/Panel';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { CHECKS, type Check, type MonitorType } from '@/graphql/monitors';
import { errorMessage } from '@/lib/errors';
import { formatDate, formatDateTime, formatResponseTime, formatTime } from '@/lib/format';
import { CheckDetails } from './CheckDetails';
import type { Range } from './monitor';

const PAGE_SIZE = 10;

export function ChecksPanel({ type, monitorId, range }: { type: MonitorType; monitorId: number; range: Range }) {
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<{ check: Check; position: number } | null>(null);
  const { data, previousData, error, loading, refetch } = useQuery(CHECKS, {
    variables: { type, monitorId: String(monitorId), duration: range, limit: PAGE_SIZE, offset: page * PAGE_SIZE },
    fetchPolicy: 'cache-and-network'
  });
  const result = (data ?? previousData)?.getHeartbeats;

  return (
    <Panel title="Checks">
      {error && !result && <ErrorState message={errorMessage(error)} onRetry={() => void refetch().catch(() => undefined)} />}
      {!error && !result && <LoadingRows className="h-9" />}
      {result && result.heartbeats.length === 0 && <p className="px-4 py-6 text-muted">No checks in this period.</p>}
      {result && result.heartbeats.length > 0 && (
        <table className={clsx('w-full table-fixed text-left tabular-nums', loading && !data && 'opacity-60')}>
          <thead className="border-b border-line text-xs text-muted">
            <tr>
              <th scope="col" className="w-20 py-2 pl-4 font-normal">
                Result
              </th>
              <th scope="col" className="py-2 pl-3 font-normal sm:w-52">
                Time
              </th>
              <th scope="col" className="hidden w-16 py-2 pl-3 font-normal sm:table-cell">
                Code
              </th>
              <th scope="col" className="w-[4.5rem] py-2 pl-2 text-right font-normal sm:w-20">
                Response
              </th>
              <th scope="col" className="hidden py-2 pl-6 font-normal md:table-cell">
                Message
              </th>
              <th scope="col" className="w-20 py-2 pr-2">
                <span className="sr-only">Details</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {result.heartbeats.map((check, index) => (
              <tr key={check.id}>
                <td className="py-1.5 pl-4">
                  <StatusBadge state={check.status === 1 ? 'down' : 'up'} />
                </td>
                <td className="py-1.5 pl-3 text-[0.8125rem] sm:text-sm">
                  <span className="whitespace-nowrap">{formatDate(check.timestamp)},</span>{' '}
                  <span className="whitespace-nowrap">{formatTime(check.timestamp)}</span>
                </td>
                <td className="hidden py-1.5 pl-3 sm:table-cell">{check.code || '–'}</td>
                <td className="py-1.5 pl-2 text-right whitespace-nowrap">{formatResponseTime(check.responseTime)}</td>
                <td className="hidden truncate py-1.5 pl-6 text-muted md:table-cell" title={check.message ?? undefined}>
                  {check.message || '–'}
                </td>
                <td className="py-1.5 pr-2 text-right">
                  <Button
                    variant="ghost"
                    className="px-2.5"
                    aria-label={`Details of the check at ${formatDateTime(check.timestamp)}`}
                    onClick={() => setSelected({ check, position: page * PAGE_SIZE + index })}
                  >
                    Details
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <Pagination page={page} pageSize={PAGE_SIZE} total={result?.total ?? 0} onChange={setPage} />
      {selected && (
        <CheckDetails {...selected} type={type} monitorId={monitorId} range={range} onClose={() => setSelected(null)} />
      )}
    </Panel>
  );
}
