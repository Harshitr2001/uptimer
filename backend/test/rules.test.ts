import { describe, expect, it, vi } from 'vitest';
import { AttemptLimit } from '../src/auth/attemptLimit.js';
import { createLiveToken, createSessionToken, readLiveToken, readSessionToken } from '../src/auth/tokens.js';
import { describeCertificate, needsAttention } from '../src/checks/certificate.js';
import { isPrivateAddress } from '../src/checks/network.js';
import { expectedConnection, maxResponseTime, parseList, timeoutMs } from '../src/checks/settings.js';
import { nextAlertState } from '../src/monitoring/alertState.js';
import { Scheduler } from '../src/monitoring/scheduler.js';
import { emailMessage, slackText } from '../src/notifications/messages.js';
import { contactGroupInput, monitorInput, statusPageInput } from '../src/validation.js';

describe('alert rules', () => {
  const run = (results: boolean[], threshold: number) => {
    let state = { failures: 0, alerted: false };
    return results.map((up) => {
      const next = nextAlertState(state, up, threshold);
      state = next.state;
      return next.event;
    });
  };

  it('alerts once per incident and once when it ends', () => {
    expect(run([false, false, false, false, true, true], 2)).toEqual([null, 'down', null, null, 'recovered', null]);
  });
  it('needs the failures to be in a row', () => {
    expect(run([false, true, false, true], 2)).toEqual([null, null, null, null]);
  });
  it('stays silent with a threshold of 0', () => {
    expect(run([false, false, true], 0)).toEqual([null, null, null]);
  });
});

describe('scheduler', () => {
  it('repeats on the interval, never overlaps and stops', async () => {
    vi.useFakeTimers();
    const scheduler = new Scheduler();
    let finish = () => {};
    const run = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
    scheduler.start('a', 1000, run);
    await vi.advanceTimersByTimeAsync(5000);
    expect(run).toHaveBeenCalledTimes(1);
    finish();
    await vi.advanceTimersByTimeAsync(0);
    expect(run).toHaveBeenCalledTimes(2);
    scheduler.stop('a');
    finish();
    await vi.advanceTimersByTimeAsync(5000);
    expect(run).toHaveBeenCalledTimes(2);
    vi.useRealTimers();
  });

  it('waits longer than one timer allows', async () => {
    vi.useFakeTimers();
    const scheduler = new Scheduler();
    const run = vi.fn(async () => {});
    const month = 30 * 24 * 60 * 60 * 1000;
    scheduler.start('a', month, run, month);
    await vi.advanceTimersByTimeAsync(month - 1000);
    expect(run).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1000);
    expect(run).toHaveBeenCalledTimes(1);
    scheduler.stopAll();
    vi.useRealTimers();
  });

  it('limits how many jobs run at once, and a failing job keeps its schedule', async () => {
    vi.useFakeTimers();
    const scheduler = new Scheduler(2);
    let running = 0;
    let most = 0;
    for (let index = 0; index < 6; index++) {
      scheduler.start(String(index), 60_000, async () => {
        most = Math.max(most, ++running);
        await new Promise((resolve) => setTimeout(resolve, 10));
        running -= 1;
      });
    }
    const failing = vi.fn().mockRejectedValue(new Error('broken'));
    scheduler.start('failing', 1000, failing);
    await vi.advanceTimersByTimeAsync(5000);
    expect(most).toBe(2);
    expect(failing.mock.calls.length).toBeGreaterThan(3);
    scheduler.stopAll();
    vi.useRealTimers();
  });
});

describe('saved settings', () => {
  it('reads lists saved by either version', () => {
    expect(parseList('[200,201]')).toEqual(['200', '201']);
    expect(parseList('200, 201')).toEqual(['200', '201']);
    expect(parseList('')).toEqual([]);
  });
  it('treats old TCP timeouts as milliseconds', () => {
    expect(timeoutMs({ timeout: 3000 })).toBe(3000);
    expect(timeoutMs({ timeout: 10 })).toBe(10_000);
    expect(timeoutMs({ timeout: 0 })).toBe(10_000);
  });
  it('reads the limit and the misspelt default connection', () => {
    expect(maxResponseTime({ responseTime: '"2000"' })).toBe(2000);
    expect(expectedConnection('estbalished')).toBe('established');
    expect(expectedConnection('refused')).toBe('refused');
  });
});

describe('private addresses', () => {
  it.each(['127.0.0.1', '10.1.2.3', '172.20.0.1', '192.168.1.1', '169.254.169.254', '::1', 'fd00::1', '::ffff:10.0.0.1'])(
    'blocks %s',
    (address) => expect(isPrivateAddress(address)).toBe(true)
  );
  it.each(['8.8.8.8', '172.32.0.1', '2606:4700:4700::1111', 'example.com'])('allows %s', (address) =>
    expect(isPrivateAddress(address)).toBe(false)
  );
});

describe('certificates', () => {
  const now = Date.parse('2027-01-01T00:00:00Z');
  const describeDays = (days: number, problem?: string) =>
    describeCertificate(
      'example.com',
      {
        certificate: { valid_to: new Date(now + days * 86_400_000).toUTCString(), subject: {}, issuer: {} } as never,
        problem
      },
      now
    );

  it('grades by the days left', () => {
    expect(describeDays(90).type).toBe('success');
    expect(describeDays(45).type).toBe('expiring soon');
    expect(describeDays(20).type).toBe('danger');
    expect(describeDays(90, 'SELF_SIGNED').type).toBe('error');
  });
  it('alerts for untrusted certificates and in the last 14 days', () => {
    expect([describeDays(20), describeDays(14), describeDays(90, 'SELF_SIGNED')].map(needsAttention)).toEqual([
      false,
      true,
      true
    ]);
  });
});

describe('messages', () => {
  const notice = { event: 'down', name: '<b>Shop</b>', detail: 'a & b' } as const;
  it('escapes names in email and Slack', () => {
    expect(emailMessage(notice, 'https://app.test').html).not.toContain('<b>Shop');
    expect(slackText(notice, 'https://app.test', 'U1, U2')).toBe(
      '<@U1> <@U2> :red_circle: *&lt;b&gt;Shop&lt;/b&gt; is down*\na &amp; b\nhttps://app.test'
    );
  });
});

describe('tokens and limits', () => {
  const user = { id: 7, username: 'Demo', email: 'demo@example.com' };
  it('keeps session and live tokens apart', () => {
    expect(readSessionToken(createSessionToken(user))).toEqual(user);
    expect(readLiveToken(createLiveToken(7))).toBe(7);
    expect(readSessionToken(createLiveToken(7))).toBeNull();
    expect(readLiveToken(createSessionToken(user))).toBeNull();
    expect(readSessionToken('broken')).toBeNull();
  });
  it('blocks after the limit until the window ends', () => {
    vi.useFakeTimers();
    const limit = new AttemptLimit(2, 1000);
    limit.use('a');
    limit.use('a');
    expect(() => limit.use('a')).toThrow('Too many attempts');
    limit.use('b');
    vi.advanceTimersByTime(1000);
    expect(() => limit.use('a')).not.toThrow();
    vi.useRealTimers();
  });
});

describe('input', () => {
  const base = { name: 'Api', notificationId: 1, frequency: 60, alertThreshold: 1 };
  const message = (result: { error?: { issues: { message: string }[] } }) => result.error?.issues[0]?.message;

  it('fills in HTTP defaults', () => {
    expect(monitorInput.http.parse({ ...base, url: 'https://example.com' })).toMatchObject({
      method: 'GET',
      statusCode: '[200]',
      contentType: '',
      timeout: 10,
      responseTime: '2000',
      active: true
    });
  });
  it.each([
    ['http', { url: 'ftp://example.com' }, 'Enter an address'],
    ['http', { url: 'https://example.com', headers: '{"a":"b\\r\\nc"}' }, 'Headers must be'],
    ['http', { url: 'https://example.com', body: '{broken' }, 'valid JSON'],
    ['http', { url: 'https://example.com', statusCode: 'abc' }, 'status code'],
    ['http', { url: 'https://example.com', frequency: 1 }, 'intervals'],
    ['tcp', { url: 'https://example.com', port: 80 }, 'host name'],
    ['tcp', { url: 'example.com' }, 'port is required'],
    ['mongodb', { url: 'https://example.com' }, 'mongodb://'],
    ['redis', { url: 'redis://' }, 'redis://']
  ] as const)('rejects a wrong %s monitor %j', (type, values, expected) => {
    expect(message(monitorInput[type].safeParse({ ...base, ...values }))).toContain(expected);
  });
  it('accepts several MongoDB hosts', () => {
    expect(monitorInput.mongodb.safeParse({ ...base, url: 'mongodb://a:1,b:2/db?replicaSet=x' }).success).toBe(true);
  });
  it('checks contact groups', () => {
    expect(message(contactGroupInput.safeParse({ groupName: 'Team', emails: '[]' }))).toContain('at least one');
    expect(message(contactGroupInput.safeParse({ groupName: 'Team', emails: '["x"]' }))).toContain('not valid');
    expect(message(contactGroupInput.safeParse({ groupName: 'Team', emails: 'x' }))).toContain('JSON list');
    expect(contactGroupInput.parse({ groupName: 'Team', emails: '["a@b.co"]' })).toMatchObject({ slack: '[]' });
  });
  it('checks status page addresses', () => {
    expect(statusPageInput.safeParse({ slug: 'My Page', title: 'x', enabled: true, monitorIds: [] }).success).toBe(false);
  });
});
