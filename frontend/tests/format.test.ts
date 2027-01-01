import { describe, expect, test } from 'vitest';
import {
  formatDuration,
  formatInterval,
  formatResponseTime,
  formatTarget,
  formatUptime,
  parseTime,
  timeAgo
} from '@/lib/format';

test.each([
  [10, '10 seconds'],
  [60, '1 minute'],
  [300, '5 minutes'],
  [3600, '1 hour'],
  [86_400, '24 hours'],
  [432_000, '5 days']
])('an interval of %i seconds reads "%s"', (seconds, text) => {
  expect(formatInterval(seconds)).toBe(text);
});

test.each([
  [null, '–'],
  [0, '0 ms'],
  [84, '84 ms'],
  [999, '999 ms'],
  [1240, '1.24 s'],
  [12_300, '12.3 s']
])('a response time of %s ms reads "%s"', (ms, text) => {
  expect(formatResponseTime(ms)).toBe(text);
});

test.each([
  [null, '–'],
  [100, '100%'],
  [99.996, '99.99%'],
  [97.5, '97.50%'],
  [0, '0%']
])('an uptime of %s reads "%s"', (percent, text) => {
  expect(formatUptime(percent)).toBe(text);
});

describe('times', () => {
  const noon = new Date('2026-05-04T12:00:00.000Z');

  test('plain and JSON-quoted ISO strings both work', () => {
    expect(parseTime('2026-05-04T12:00:00.000Z')).toEqual(noon);
    expect(parseTime('"2026-05-04T12:00:00.000Z"')).toEqual(noon);
  });

  test.each([null, undefined, '', 'null', 'nonsense'])('%s is not a time', (value) => {
    expect(parseTime(value)).toBeNull();
  });

  test.each([
    [2, 'just now'],
    [45, '45 seconds ago'],
    [61, '1 minute ago'],
    [7200, '2 hours ago'],
    [200_000, '2 days ago']
  ])('%i seconds earlier is "%s"', (seconds, text) => {
    expect(timeAgo(new Date(noon.getTime() - seconds * 1000), noon)).toBe(text);
  });

  test.each([
    [0, '0 s'],
    [42, '42 s'],
    [330, '5 min 30 s'],
    [7500, '2 h 5 min'],
    [86_460, '1 d']
  ])('%i seconds last "%s"', (seconds, text) => {
    expect(formatDuration(noon, new Date(noon.getTime() + seconds * 1000))).toBe(text);
  });
});

describe('targets', () => {
  test('a connection string loses its login', () => {
    expect(formatTarget({ url: 'mongodb+srv://app:p%40ss@db.example/orders' })).toBe('mongodb+srv://•••@db.example/orders');
  });

  test('an @ later in a URL is not a login', () => {
    expect(formatTarget({ url: 'https://example.com/@team' })).toBe('https://example.com/@team');
  });

  test('TCP shows the port', () => {
    expect(formatTarget({ url: 'mail.example', port: 587, type: 'tcp' })).toBe('mail.example:587');
  });
});
