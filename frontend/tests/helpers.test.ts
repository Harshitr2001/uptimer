import { describe, expect, test } from 'vitest';
import { registerSchema, safeNextPath } from '@/features/auth/schemas';
import { formatBody, parseHeaders } from '@/features/monitors/CheckDetails';
import { searchMonitors, summarize, toRange } from '@/features/monitors/monitor';
import { niceMax, toSegments } from '@/features/monitors/ResponseChart';
import { parseCertificate } from '@/features/ssl/certificate';
import { dayBars, overallState } from '@/features/status-page/publicStatus';
import { statusPageSchema, toSlug } from '@/features/status-page/schema';
import type { Monitor } from '@/graphql/monitors';
import type { PublicMonitor } from '@/graphql/statusPage';
import { makeChecks, makeMonitor } from './support/mockApi';

const monitor = (values: Parameters<typeof makeMonitor>[0]) => makeMonitor(values) as unknown as Monitor;

describe('auth', () => {
  test.each([
    ['/uptime/view/http/1/24', '/uptime/view/http/1/24'],
    ['https://evil.example', '/status'],
    ['//evil.example', '/status'],
    ['/\\evil.example', '/status'],
    [null, '/status']
  ])('after the login, %s goes to %s', (next, path) => {
    expect(safeNextPath(next)).toBe(path);
  });

  test('a new password needs 8 to 72 characters', () => {
    const user = { username: 'robin', email: 'robin@example.com' };
    expect(registerSchema.safeParse({ ...user, password: 'a'.repeat(7) }).success).toBe(false);
    expect(registerSchema.safeParse({ ...user, password: 'a'.repeat(8) }).success).toBe(true);
    expect(registerSchema.safeParse({ ...user, password: 'a'.repeat(73) }).success).toBe(false);
  });
});

describe('monitors', () => {
  test('the summary counts each state once and leaves failed checks out of the average', () => {
    const summary = summarize([
      monitor({ id: 1, heartbeats: makeChecks([0]) }),
      monitor({ id: 2, status: 1, heartbeats: makeChecks([1, 0]) }),
      monitor({ id: 3, active: false }),
      monitor({ id: 4, heartbeats: [] })
    ]);
    expect(summary).toEqual({ up: 1, down: 1, paused: 1, pending: 1, averageResponseTime: 100 });
  });

  test('search looks at name, address and type, but not at passwords', () => {
    const monitors = [monitor({ id: 1 }), monitor({ id: 2, name: 'Cache', type: 'redis', url: 'redis://app:secret@cache.example' })];
    expect(searchMonitors(monitors, ' REDIS ')).toHaveLength(1);
    expect(searchMonitors(monitors, 'shop.example')).toHaveLength(1);
    expect(searchMonitors(monitors, 'secret')).toHaveLength(0);
  });

  test('old ranges open the last 24 hours', () => {
    expect([toRange('168'), toRange('6'), toRange(undefined)]).toEqual(['168', '24', '24']);
  });
});

describe('check details', () => {
  test('headers can be an object, a raw list or broken', () => {
    expect(parseHeaders('{"a":"1"}')).toEqual([['a', '1']]);
    expect(parseHeaders('["A","1","B","2"]')).toEqual([['A', '1'], ['B', '2']]);
    expect(parseHeaders('oops')).toEqual([]);
    expect(parseHeaders(null)).toEqual([]);
  });

  test('JSON bodies are indented, other bodies stay as they are', () => {
    expect(formatBody('{"a":1}')).toBe('{\n  "a": 1\n}');
    expect(formatBody('<p>Hi</p>')).toBe('<p>Hi</p>');
  });
});

describe('chart', () => {
  test.each([[0, 1], [87, 100], [130, 200], [430, 500], [1001, 2000]])('%i fits below %i', (value, max) => {
    expect(niceMax(value)).toBe(max);
  });

  test('the line breaks where a point has no response time', () => {
    const points = [{ y: 1 }, { y: null }, { y: 2 }, { y: 3 }];
    expect(toSegments(points)).toEqual([[{ y: 1 }], [{ y: 2 }, { y: 3 }]]);
  });
});

describe('certificates', () => {
  const read = (info: object | null, status = 0) =>
    parseCertificate({ active: true, status, reason: null, info: info && JSON.stringify(info) });
  const withDays = (type: string, daysLeft: number) => ({ type, info: { daysLeft: String(daysLeft) } });

  test.each([
    [null, 0, 'pending', 'Waiting for first check'],
    [withDays('success', 80), 0, 'up', 'Valid'],
    [withDays('danger', 20), 0, 'warn', 'Expires in 20 days'],
    [withDays('danger', 1), 1, 'down', 'Expires in 1 day'],
    [withDays('error', -3), 1, 'down', 'Expired 3 days ago'],
    [withDays('error', 90), 1, 'down', 'Not trusted'],
    [{ type: 'error', reason: 'Host not found' }, 1, 'down', 'Check failed'],
    [{}, 0, 'down', 'Check failed']
  ])('%j with status %i is %s', (info, status, state, summary) => {
    expect(read(info, status)).toMatchObject({ state, summary });
  });

  test('reads the names of a certificate', () => {
    expect(read({ subject: { sans: 'DNS:a.example, DNS:b.example' } }).names).toEqual(['a.example', 'b.example']);
  });
});

describe('status page', () => {
  const service = (values: Partial<PublicMonitor>): PublicMonitor => ({
    name: 'Shop',
    type: 'http',
    active: true,
    status: 0,
    uptime: 100,
    days: [],
    ...values
  });

  test.each([
    [[service({}), service({})], 'All services are up'],
    [[service({}), service({ status: 1 })], '1 of 2 services is down'],
    [[service({ status: 1 }), service({ active: false })], 'All services are down'],
    [[service({ active: false }), service({ uptime: null })], 'Nothing is being checked right now']
  ])('case %#', (monitors, text) => {
    expect(overallState(monitors).text).toBe(text);
  });

  test('a day without data is not an outage', () => {
    const days = [null, 100, 99.5, 40].map((uptime, index) => ({ date: `2026-05-0${index + 1}`, uptime }));
    expect(dayBars(days).map((bar) => bar.state)).toEqual(['none', 'up', 'warn', 'down']);
  });

  test.each(['Robin’s Shop!', 'ab', '---', 'x'.repeat(60)])('the suggested address for %s is valid', (name) => {
    expect(statusPageSchema.shape.slug.safeParse(toSlug(name)).success).toBe(true);
  });
});
