'use client';

import { useApolloClient, useQuery } from '@apollo/client/react';
import clsx from 'clsx';
import { RefreshCw } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { IconButton } from '@/components/ui/Button';
import { ErrorState, LoadingRows, PageHeader, Panel, StatTile } from '@/components/ui/Panel';
import { Segmented } from '@/components/ui/Segmented';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { CHECKS, MONITOR, MONITOR_STATS, type MonitorType } from '@/graphql/monitors';
import { errorMessage } from '@/lib/errors';
import { formatInterval, formatResponseTime, formatTarget, formatUptime, timeAgo } from '@/lib/format';
import { withToast } from '@/lib/withToast';
import { AutoRefreshToggle } from './AutoRefreshToggle';
import { ChecksPanel } from './ChecksPanel';
import { MONITOR_CONFIGS } from './config';
import { IncidentsPanel } from './IncidentsPanel';
import { monitorPath, monitorState, RANGES, type Range } from './monitor';
import { MonitorActions } from './MonitorActions';
import { ResponseChart } from './ResponseChart';
import { useLiveMonitors } from './useLiveMonitors';

interface Props {
  type: MonitorType;
  monitorId: number;
  range: Range;
}

function StatsSection({ monitorId, range }: Omit<Props, 'type'>) {
  const { data, previousData, error, loading, refetch } = useQuery(MONITOR_STATS, {
    variables: { monitorId, hours: Number(range) },
    fetchPolicy: 'cache-and-network'
  });
  const shown = data ?? previousData;
  const period = RANGES.find(({ value }) => value === range)?.name ?? '';

  if (!shown) {
    return (
      <Panel>
        {error ? <ErrorState message={errorMessage(error)} onRetry={() => void refetch().catch(() => undefined)} /> : <LoadingRows />}
      </Panel>
    );
  }
  const { uptime, averageResponseTime, latestResponseTime, checks, failures, points } = shown.getMonitorStats;

  return (
    <div className={clsx('space-y-4 transition-opacity', loading && !data && 'opacity-60')}>
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Uptime" value={formatUptime(uptime)} note={`Last ${period}`} />
        <StatTile label="Average response" value={formatResponseTime(averageResponseTime)} note={`Last ${period}`} />
        <StatTile label="Latest response" value={formatResponseTime(latestResponseTime)} />
        <StatTile label="Failed checks" value={failures} note={`Of ${checks.toLocaleString('en')}`} />
      </dl>
      <Panel
        title="Response time"
        action={
          failures > 0 && (
            <span className="flex items-center gap-1.5 text-[0.8125rem] text-muted">
              <svg width="10" height="10" aria-hidden>
                <path d="M1 1l8 8m0 -8l-8 8" stroke="var(--bar-down)" strokeWidth="2.5" strokeLinecap="round" />
              </svg>
              Failed checks
            </span>
          )
        }
      >
        {points.length === 0 ? (
          <p className="px-4 py-6 text-muted">No checks in this period.</p>
        ) : (
          <div className="p-3">
            <ResponseChart
              points={points}
              label={`Response time over the last ${period}, on average ${formatResponseTime(averageResponseTime)}, with ${failures} failed checks`}
            />
          </div>
        )}
      </Panel>
      <IncidentsPanel key={range} incidents={shown.getIncidents} />
    </div>
  );
}

export function MonitorPage({ type, monitorId, range }: Props) {
  const router = useRouter();
  const client = useApolloClient();
  const live = useLiveMonitors();
  const [refreshing, setRefreshing] = useState(false);
  const { data, error, refetch } = useQuery(MONITOR, {
    variables: { monitorId: String(monitorId) },
    fetchPolicy: 'cache-and-network'
  });
  const monitor = data?.getSingleMonitor?.monitors[0];

  // A live update only carries the recent checks, so a new one means the rest is out of date.
  const latestCheck = monitor?.heartbeats[0]?.timestamp;
  const shownCheck = useRef(latestCheck);
  useEffect(() => {
    if (shownCheck.current && latestCheck && shownCheck.current !== latestCheck) {
      client.refetchQueries({ include: [MONITOR_STATS, CHECKS] }).catch(() => undefined);
    }
    shownCheck.current = latestCheck ?? shownCheck.current;
  }, [client, latestCheck]);

  const refresh = async () => {
    setRefreshing(true);
    await withToast(() => client.refetchQueries({ include: [MONITOR, MONITOR_STATS, CHECKS] }), 'The page is up to date.');
    setRefreshing(false);
  };

  if (!monitor) {
    return (
      <Panel>
        {error ? <ErrorState message={errorMessage(error)} onRetry={() => void refetch().catch(() => undefined)} /> : <LoadingRows />}
      </Panel>
    );
  }

  const state = monitorState(monitor);
  const since = monitor.active && monitor.lastChanged ? timeAgo(monitor.lastChanged) : '–';

  return (
    <>
      <PageHeader
        title={monitor.name}
        description={
          <>
            <span className="block break-all">{formatTarget(monitor)}</span>
            <span className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
              <StatusBadge state={state} />
              <span>
                {MONITOR_CONFIGS[monitor.type]?.label ?? monitor.type}, every {formatInterval(monitor.frequency)}
              </span>
              {since !== '–' && <span>Last changed {since}</span>}
            </span>
          </>
        }
      >
        <MonitorActions monitor={monitor} layout="buttons" onDeleted={() => router.replace('/status')} />
      </PageHeader>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Segmented
          label="Period"
          value={range}
          options={RANGES}
          onChange={(next) => router.replace(monitorPath(monitor, next), { scroll: false })}
        />
        <div className="ml-auto flex items-center gap-2">
          <AutoRefreshToggle live={live} />
          <IconButton
            icon={RefreshCw}
            label="Refresh"
            disabled={refreshing}
            onClick={() => void refresh()}
            className={refreshing ? '[&_svg]:animate-spin' : undefined}
          />
        </div>
      </div>

      <div className="space-y-4">
        <StatsSection monitorId={monitorId} range={range} />
        <ChecksPanel key={range} type={type} monitorId={monitorId} range={range} />
      </div>
    </>
  );
}
