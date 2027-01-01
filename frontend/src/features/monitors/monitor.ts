import type { State } from '@/components/ui/StatusBadge';
import type { Monitor, RecentCheck } from '@/graphql/monitors';
import { formatTarget } from '@/lib/format';

export const RANGES = [
  { value: '24', label: '24 h', name: '24 hours' },
  { value: '168', label: '7 d', name: '7 days' },
  { value: '720', label: '30 d', name: '30 days' }
] as const;

export type Range = (typeof RANGES)[number]['value'];

/** Old links use ranges that no longer exist, they open the last 24 hours. */
export const toRange = (value: string | undefined): Range => RANGES.find((range) => range.value === value)?.value ?? '24';

export const monitorPath = (monitor: { id: number; type: string }, range: Range = '24') =>
  `/uptime/view/${monitor.type}/${monitor.id}/${range}`;

export const monitorState = (monitor: Pick<Monitor, 'active' | 'status'> & { heartbeats: readonly unknown[] }): State => {
  if (!monitor.active) return 'paused';
  if (monitor.heartbeats.length === 0) return 'pending';
  return monitor.status === 1 ? 'down' : 'up';
};

/** Of the last check, or nothing when it failed: the time until a failure is not a response time. */
export const latestResponseTime = ([latest]: RecentCheck[]): number | null =>
  latest?.status === 0 ? latest.responseTime : null;

const average = (values: number[]): number | null =>
  values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;

export interface Summary {
  up: number;
  down: number;
  paused: number;
  pending: number;
  averageResponseTime: number | null;
}

export const summarize = (monitors: Monitor[]): Summary => {
  const count = (state: State) => monitors.filter((monitor) => monitorState(monitor) === state).length;
  const times = monitors
    .filter((monitor) => monitor.active)
    .map((monitor) => latestResponseTime(monitor.heartbeats))
    .filter((time) => time !== null);
  return {
    up: count('up'),
    down: count('down'),
    paused: count('paused'),
    pending: count('pending'),
    averageResponseTime: average(times)
  };
};

/** Searches what the lists show, so a hidden password never matches. */
export const searchMonitors = <T extends { name: string; url: string; port?: number | null; type?: string }>(
  monitors: T[],
  query: string
): T[] => {
  const needle = query.trim().toLowerCase();
  if (!needle) return monitors;
  return monitors.filter((monitor) =>
    [monitor.name, formatTarget(monitor), monitor.type ?? ''].some((value) => value.toLowerCase().includes(needle))
  );
};
