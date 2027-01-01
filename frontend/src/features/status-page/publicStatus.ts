import type { StatusBar } from '@/components/StatusBars';
import type { State } from '@/components/ui/StatusBadge';
import type { PublicMonitor } from '@/graphql/statusPage';
import { formatDay, formatUptime } from '@/lib/format';

export const publicState = (monitor: PublicMonitor): State => {
  if (!monitor.active) return 'paused';
  if (monitor.uptime === null) return 'pending';
  return monitor.status === 1 ? 'down' : 'up';
};

export const overallState = (monitors: PublicMonitor[]): { state: State; text: string } => {
  const states = monitors.map(publicState);
  const down = states.filter((state) => state === 'down').length;
  const checked = down + states.filter((state) => state === 'up').length;
  if (checked === 0) return { state: 'paused', text: 'Nothing is being checked right now' };
  if (down === 0) return { state: 'up', text: 'All services are up' };
  if (down === checked) return { state: 'down', text: 'All services are down' };
  return { state: 'warn', text: `${down} of ${checked} services ${down === 1 ? 'is' : 'are'} down` };
};

/** Below this, a day counts as an outage and not as a short problem. */
const OUTAGE_BELOW = 95;

const dayState = (uptime: number | null): StatusBar['state'] => {
  if (uptime === null) return 'none';
  if (uptime >= 100) return 'up';
  return uptime >= OUTAGE_BELOW ? 'warn' : 'down';
};

export const dayBars = (days: PublicMonitor['days']): StatusBar[] =>
  days.map(({ date, uptime }) => ({
    key: date,
    state: dayState(uptime),
    tooltip: `${formatDay(date)}\n${uptime === null ? 'No data' : `${formatUptime(uptime)} uptime`}`
  }));

export const dayBarsLabel = (name: string, days: PublicMonitor['days']): string => {
  const failures = days
    .filter(({ uptime }) => uptime !== null && uptime < 100)
    .map(({ date, uptime }) => `${formatDay(date)} ${formatUptime(uptime)}`);
  return `${name}, last ${days.length} days: ${failures.length === 0 ? 'no failed checks' : `failures on ${failures.join(', ')}`}`;
};
