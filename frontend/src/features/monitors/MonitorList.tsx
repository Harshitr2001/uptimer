import Link from 'next/link';
import { StateIcon, StatusBadge } from '@/components/ui/StatusBadge';
import type { Monitor } from '@/graphql/monitors';
import { formatInterval, formatResponseTime, formatTarget, formatUptime } from '@/lib/format';
import { MONITOR_CONFIGS } from './config';
import { latestResponseTime, monitorPath, monitorState } from './monitor';
import { MonitorActions } from './MonitorActions';
import { RecentChecks } from './RecentChecks';

/** What both views show about a monitor. */
const describe = (monitor: Monitor) => ({
  state: monitorState(monitor),
  type: MONITOR_CONFIGS[monitor.type]?.label ?? monitor.type,
  target: formatTarget(monitor),
  uptime: formatUptime(monitor.heartbeats.length ? monitor.uptime : null),
  responseTime: formatResponseTime(latestResponseTime(monitor.heartbeats)),
  interval: formatInterval(monitor.frequency)
});

function Title({ monitor, target }: { monitor: Monitor; target: string }) {
  return (
    <div className="min-w-0 flex-1">
      <Link href={monitorPath(monitor)} className="block truncate rounded font-medium hover:underline">
        {monitor.name}
      </Link>
      <p className="truncate text-[0.8125rem] text-muted" title={target}>
        {target}
      </p>
    </div>
  );
}

const COLUMNS = 'lg:grid lg:grid-cols-[minmax(0,1fr)_4.5rem_11rem_4.5rem_5rem_6rem_2.25rem] lg:items-center lg:gap-4';

export function MonitorRows({ monitors }: { monitors: Monitor[] }) {
  return (
    <>
      <div aria-hidden className={`hidden border-b border-line px-4 py-2 text-xs text-muted ${COLUMNS}`}>
        <span>Monitor</span>
        <span>Type</span>
        <span>Recent checks</span>
        <span className="text-right">Uptime 24 h</span>
        <span className="text-right">Response</span>
        <span className="text-right">Every</span>
      </div>
      <ul className="divide-y divide-line">
        {monitors.map((monitor) => {
          const { state, type, target, uptime, responseTime, interval } = describe(monitor);
          return (
            <li key={monitor.id} className={`relative px-4 py-3 ${COLUMNS}`}>
              <div className="flex min-w-0 items-center gap-3 pr-10 lg:pr-0">
                <span className="hidden lg:block">
                  <StateIcon state={state} />
                </span>
                <Title monitor={monitor} target={target} />
                <span className="lg:sr-only">
                  <StatusBadge state={state} />
                </span>
              </div>
              <span className="hidden text-muted lg:block">{type}</span>
              <div className="mt-3 lg:mt-0">
                <RecentChecks checks={monitor.heartbeats} />
              </div>
              <div className="mt-2 grid grid-cols-2 gap-y-1 text-[0.8125rem] text-muted tabular-nums lg:text-sm lg:contents lg:text-ink">
                <span className="lg:text-right">
                  {uptime}
                  <span className="lg:sr-only"> uptime</span>
                </span>
                <span className="text-right">{responseTime}</span>
                <span className="lg:hidden">{type}</span>
                <span className="text-right lg:text-muted">
                  <span className="lg:sr-only">every </span>
                  {interval}
                </span>
              </div>
              <div className="absolute top-3 right-3 lg:static">
                <MonitorActions monitor={monitor} />
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}

export function MonitorCards({ monitors }: { monitors: Monitor[] }) {
  return (
    <ul className="grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-3">
      {monitors.map((monitor) => {
        const { state, type, target, uptime, responseTime, interval } = describe(monitor);
        return (
          <li key={monitor.id} className="flex min-w-0 flex-col gap-3 rounded-lg border border-line p-4">
            <div className="flex items-start gap-2">
              <Title monitor={monitor} target={target} />
              <div className="-mt-1.5 -mr-2">
                <MonitorActions monitor={monitor} />
              </div>
            </div>
            <div className="flex items-center justify-between gap-2">
              <StatusBadge state={state} />
              <span className="text-[0.8125rem] text-muted">
                {type}, every {interval}
              </span>
            </div>
            <RecentChecks checks={monitor.heartbeats} />
            <dl className="flex justify-between gap-2 tabular-nums">
              <div>
                <dt className="text-xs text-muted">Uptime 24 h</dt>
                <dd className="font-medium">{uptime}</dd>
              </div>
              <div className="text-right">
                <dt className="text-xs text-muted">Response</dt>
                <dd className="font-medium">{responseTime}</dd>
              </div>
            </dl>
          </li>
        );
      })}
    </ul>
  );
}
