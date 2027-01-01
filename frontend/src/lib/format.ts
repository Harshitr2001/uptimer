const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const plural = (count: number, unit: string) => `${count} ${unit}${count === 1 ? '' : 's'}`;

/** "30 seconds", "5 minutes", "1 hour", "7 days". */
export const formatInterval = (seconds: number): string => {
  if (seconds >= DAY && seconds % DAY === 0 && seconds !== DAY) return plural(seconds / DAY, 'day');
  if (seconds >= HOUR && seconds % HOUR === 0) return plural(seconds / HOUR, 'hour');
  if (seconds >= MINUTE && seconds % MINUTE === 0) return plural(seconds / MINUTE, 'minute');
  return plural(seconds, 'second');
};

/** Milliseconds in, the unit that fits out: "84 ms", "1.24 s". */
export const formatResponseTime = (ms: number | null | undefined): string => {
  if (ms === null || ms === undefined) return '–';
  return ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(ms < 10_000 ? 2 : 1)} s`;
};

/** Never rounds a failure away: 99.996 stays below 100. */
export const formatUptime = (percent: number | null | undefined): string => {
  if (percent === null || percent === undefined) return '–';
  const floored = Math.floor(percent * 100) / 100;
  return `${Number.isInteger(floored) ? floored : floored.toFixed(2)}%`;
};

/** Accepts plain ISO strings and the JSON-quoted ones of the older API fields. */
export const parseTime = (value: string | null | undefined): Date | null => {
  if (!value) return null;
  const date = new Date(value.replace(/^"|"$/g, ''));
  return Number.isNaN(date.getTime()) ? null : date;
};

type TimeInput = string | Date | null | undefined;
const toDate = (value: TimeInput) => (value instanceof Date ? value : parseTime(value));

const dateTime = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit'
});
const timeOnly = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
const dayOnly = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const utcDay = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const relative = new Intl.RelativeTimeFormat('en', { numeric: 'always' });

export const formatDateTime = (value: TimeInput): string => {
  const date = toDate(value);
  return date ? dateTime.format(date) : '–';
};

export const formatDate = (value: TimeInput): string => {
  const date = toDate(value);
  return date ? dayOnly.format(date) : '–';
};

export const formatTime = (value: TimeInput): string => {
  const date = toDate(value);
  return date ? timeOnly.format(date) : '–';
};

/** For calendar days such as "2026-05-04", which must not shift with the time zone. */
export const formatDay = (value: string): string => {
  const date = parseTime(value);
  return date ? utcDay.format(date) : '–';
};

export const timeAgo = (value: TimeInput, now: Date = new Date()): string => {
  const date = toDate(value);
  if (!date) return '–';
  const seconds = Math.max(0, Math.round((now.getTime() - date.getTime()) / 1000));
  if (seconds < 5) return 'just now';
  if (seconds < MINUTE) return relative.format(-seconds, 'second');
  if (seconds < HOUR) return relative.format(-Math.floor(seconds / MINUTE), 'minute');
  if (seconds < DAY) return relative.format(-Math.floor(seconds / HOUR), 'hour');
  return relative.format(-Math.floor(seconds / DAY), 'day');
};

/** Time between two moments with its two largest units: "2 h 5 min". */
export const formatDuration = (from: TimeInput, to: TimeInput): string => {
  const start = toDate(from);
  const end = toDate(to);
  if (!start || !end) return '–';
  let rest = Math.max(0, Math.round((end.getTime() - start.getTime()) / 1000));
  const parts: string[] = [];
  for (const [size, unit] of [[DAY, 'd'], [HOUR, 'h'], [MINUTE, 'min'], [1, 's']] as const) {
    const count = Math.floor(rest / size);
    rest -= count * size;
    if (count > 0) parts.push(`${count} ${unit}`);
    else if (parts.length > 0) break;
    if (parts.length === 2) break;
  }
  return parts.join(' ') || '0 s';
};

/** What a monitor checks, without the password that a connection string can hold. */
export const formatTarget = (monitor: { url: string; port?: number | null; type?: string }): string => {
  const url = monitor.url.replace(/^(\w[\w+.-]*:\/\/)[^/?#]*@/, '$1•••@');
  return monitor.type === 'tcp' && monitor.port ? `${url}:${monitor.port}` : url;
};
