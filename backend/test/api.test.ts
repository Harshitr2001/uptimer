import { once } from 'node:events';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import net from 'node:net';
import { createClient } from 'graphql-ws';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { connectDatabase, sequelize } from '../src/db/connection.js';
import { AlertStateRow, heartbeats, Monitor, SslMonitor } from '../src/db/models.js';
import { deleteOldHeartbeats, runSslCheck, runUptimeCheck, scheduler } from '../src/monitoring/index.js';
import { createServer } from '../src/server.js';

type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

let api: Awaited<ReturnType<typeof createServer>>;
let apiUrl: string;
let target: http.Server;
let targetUrl: string;
/** What the monitored website answers. */
let answer: { status: number; headers?: http.OutgoingHttpHeaders; body?: string; delay?: number };
let received: http.IncomingMessage[] = [];

const addressOf = (server: net.Server) => (server.address() as AddressInfo).port;

class Session {
  private cookie = '';
  id = 0;
  groupId = 0;

  async send(query: string, variables: Json = {}): Promise<{ data: Json; errors?: Json[] }> {
    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: this.cookie },
      body: JSON.stringify({ query, variables })
    });
    const cookies = response.headers.getSetCookie();
    if (cookies.length) {
      this.cookie = cookies.map((cookie) => cookie.split(';')[0]).join('; ');
    }
    return (await response.json()) as { data: Json; errors?: Json[] };
  }

  async ok(query: string, variables?: Json): Promise<Json> {
    const { data, errors } = await this.send(query, variables);
    expect(errors).toBeUndefined();
    return data;
  }

  async code(query: string, variables?: Json): Promise<string> {
    const { errors } = await this.send(query, variables);
    return errors?.[0]?.extensions?.code;
  }
}

const REGISTER = `mutation ($user: Auth!) { registerUser(user: $user) { user { id username } notifications { id emails } } }`;
const LOGIN = `mutation ($username: String!, $password: String!) { loginUser(username: $username, password: $password) { user { id } } }`;
const CREATE = `mutation ($monitor: Monitor!) { createMonitor(monitor: $monitor) { monitors { id userId statusCode } } }`;
const LIST = `{ getUserMonitors(userId: "0") { monitors { id status uptime lastChanged responseTime notifications { groupName } heartbeats { status code message timestamp } } } }`;

async function signUp(username: string): Promise<Session> {
  const session = new Session();
  const { registerUser } = await session.ok(REGISTER, {
    user: { username, email: `${username}@example.com`, password: 'correct horse' }
  });
  session.id = registerUser.user.id;
  session.groupId = Number(registerUser.notifications[0].id);
  return session;
}

const httpMonitor = (session: Session, values: Json = {}) => ({
  name: 'Shop',
  userId: session.id,
  notificationId: session.groupId,
  active: false,
  status: 0,
  frequency: 60,
  alertThreshold: 1,
  type: 'http',
  url: targetUrl,
  ...values
});

/** Creates a paused monitor, so the tests decide when a check runs, then marks it active. */
async function addMonitor(session: Session, values: Json = {}): Promise<number> {
  const { createMonitor } = await session.ok(CREATE, { monitor: httpMonitor(session, values) });
  const { id } = createMonitor.monitors[0];
  await Monitor.update({ active: true }, { where: { id } });
  return id;
}

async function check(id: number): Promise<Json> {
  await runUptimeCheck(id);
  const monitor = await Monitor.findByPk(id);
  return (await heartbeats[monitor!.type].findOne({ where: { monitorId: id }, order: [['id', 'DESC']] }))!.toJSON();
}

beforeAll(async () => {
  await connectDatabase();
  api = await createServer();
  await once(api.server.listen(0), 'listening');
  apiUrl = `http://127.0.0.1:${addressOf(api.server)}/graphql`;
  target = http.createServer((request, response) => {
    received.push(request);
    if (request.url === '/private') {
      response.writeHead(302, { Location: '/' }).end();
      return;
    }
    setTimeout(
      () => response.writeHead(answer.status, answer.headers ?? { 'Content-Type': 'text/html' }).end(answer.body ?? 'hello'),
      answer.delay ?? 0
    );
  });
  await once(target.listen(0), 'listening');
  targetUrl = `http://127.0.0.1:${addressOf(target)}/`;
});

beforeEach(async () => {
  scheduler.stopAll();
  await sequelize.truncate({ cascade: true, restartIdentity: true });
  answer = { status: 200 };
  received = [];
});

afterAll(async () => {
  scheduler.stopAll();
  await api.stop();
  target.close();
  await sequelize.close();
});

describe('accounts', () => {
  it('signs up, stays logged in and logs out', async () => {
    const session = await signUp('demo_user');
    const { checkCurrentUser } = await session.ok('{ checkCurrentUser { user { username email } notifications { groupName } } }');
    expect(checkCurrentUser.user).toEqual({ username: 'Demo_user', email: 'demo_user@example.com' });
    await session.ok('mutation { logout { message } }');
    expect(await session.code('{ checkCurrentUser { user { id } } }')).toBe('UNAUTHENTICATED');
  });

  it('logs in by username or email and refuses a wrong password', async () => {
    await signUp('demo_user');
    await new Session().ok(LOGIN, { username: 'demo_user', password: 'correct horse' });
    await new Session().ok(LOGIN, { username: 'Demo_user@example.com', password: 'correct horse' });
    expect(await new Session().code(LOGIN, { username: 'demo_user', password: 'wrong' })).toBe('BAD_USER_INPUT');
    expect(await new Session().code(LOGIN, { username: 'nobody', password: 'wrong' })).toBe('BAD_USER_INPUT');
  });

  it('refuses a taken name and a short password', async () => {
    await signUp('demo_user');
    const user = { username: 'demo_user', email: 'other@example.com', password: 'correct horse' };
    expect(await new Session().code(REGISTER, { user })).toBe('BAD_USER_INPUT');
    expect(await new Session().code(REGISTER, { user: { ...user, username: 'other', password: 'short' } })).toBe('BAD_USER_INPUT');
  });

  it('limits login attempts per account', async () => {
    const attempts = [];
    for (let index = 0; index < 11; index++) {
      attempts.push(await new Session().code(LOGIN, { username: 'guessed', password: 'wrong' }));
    }
    expect(attempts.at(-2)).toBe('BAD_USER_INPUT');
    expect(attempts.at(-1)).toBe('TOO_MANY_REQUESTS');
  });
});

describe('ownership', () => {
  it('needs a login for everything private', async () => {
    const visitor = new Session();
    for (const query of [LIST, '{ getUserSSLMonitors(userId: "1") { userId } }', '{ getUserNotificationGroups(userId: "1") { notifications { id } } }', '{ getStatusPage { slug } }', '{ subscriptionToken }']) {
      expect(await visitor.code(query)).toBe('UNAUTHENTICATED');
    }
  });

  it("keeps one user away from another user's data", async () => {
    const owner = await signUp('owner');
    const other = await signUp('other');
    const id = await addMonitor(owner);
    await check(id);
    const { createSSLMonitor } = await owner.ok(
      `mutation ($monitor: SSLMonitor!) { createSSLMonitor(monitor: $monitor) { sslMonitors { id } } }`,
      { monitor: { name: 'Cert', userId: 0, notificationId: owner.groupId, active: false, frequency: 86400, alertThreshold: 1, url: 'https://example.com' } }
    );
    const sslId = createSSLMonitor.sslMonitors[0].id;

    const attempts: [string, Json?][] = [
      [`{ getSingleMonitor(monitorId: "${id}") { monitors { id } } }`],
      [`{ getHeartbeats(type: "http", monitorId: "${id}", duration: "24") { total } }`],
      [`{ getMonitorStats(monitorId: ${id}, hours: 24) { checks } }`],
      [`{ getIncidents(monitorId: ${id}, hours: 24) { checks } }`],
      [`{ getSingleSSLMonitor(monitorId: "${sslId}") { sslMonitors { id } } }`],
      [`mutation { deleteMonitor(monitorId: "${id}", userId: "${owner.id}", type: "http") { id } }`],
      [`mutation { toggleMonitor(monitor: { monitorId: ${id}, userId: ${owner.id}, name: "x", active: false }) { userId } }`],
      [`mutation { deleteSSLMonitor(monitorId: ${sslId}, userId: ${owner.id}) { id } }`],
      [`mutation { deleteNotificationGroup(notificationId: "${owner.groupId}") { id } }`],
      [`mutation { sendTestNotification(notificationId: ${owner.groupId}) { sent } }`],
      [`mutation ($monitor: Monitor!) { updateMonitor(monitorId: "${id}", userId: "${owner.id}", monitor: $monitor) { userId } }`, { monitor: httpMonitor(owner) }],
      [CREATE, { monitor: httpMonitor(other, { notificationId: owner.groupId }) }]
    ];
    for (const [query, variables] of attempts) {
      expect(await other.code(query, variables), query).toBe('NOT_FOUND');
    }
    const list = await other.ok(`{ getUserMonitors(userId: "${owner.id}") { userId monitors { id } } }`);
    expect(list.getUserMonitors).toEqual({ userId: other.id, monitors: [] });
    expect(await Monitor.count()).toBe(1);
  });
});

describe('checks', () => {
  it('saves a working HTTP check without storing credentials', async () => {
    const session = await signUp('demo_user');
    const id = await addMonitor(session, { httpAuthMethod: 'token', bearerToken: 'very-secret', headers: '{"X-Api-Key":"hidden-too","X-Team":"web"}' });
    const saved = await check(id);
    expect(saved).toMatchObject({ status: 0, code: 200, message: '200 OK', resBody: 'hello' });
    expect(saved.reqHeaders).toContain('"X-Team":"web"');
    expect(saved.reqHeaders).not.toMatch(/very-secret|hidden-too/);
    expect(received[0]?.headers).toMatchObject({ authorization: 'Bearer very-secret', 'x-api-key': 'hidden-too' });
  });

  it.each([
    [{}, { status: 503 }, 'Expected status 200, got 503'],
    [{ statusCode: '[404]' }, { status: 200 }, 'Expected status 404, got 200'],
    [{ responseTime: '20' }, { status: 200, delay: 60 }, 'the limit is 20 ms'],
    [{ contentType: '["application/json"]' }, { status: 200 }, 'Expected content type application/json, got text/html'],
    [{ timeout: 1 }, { status: 200, delay: 1500 }, 'No answer within 1 seconds'],
    [{ url: 'http://127.0.0.1:1/' }, { status: 200 }, 'ECONNREFUSED']
  ])('marks HTTP %j as down when the site answers %j', async (settings, reply, message) => {
    answer = reply;
    const saved = await check(await addMonitor(await signUp('demo_user'), settings));
    expect(saved.status).toBe(1);
    expect(saved.message).toContain(message);
  });

  it('accepts an expected error page, a content type with a charset and allowed redirects', async () => {
    const session = await signUp('demo_user');
    answer = { status: 404, headers: { 'Content-Type': 'application/json; charset=utf-8' }, body: '{}' };
    const id = await addMonitor(session, { statusCode: '404', contentType: '["application/json"]', url: `${targetUrl}private`, redirects: 1 });
    expect(await check(id)).toMatchObject({ status: 0, code: 404 });
  });

  it('checks TCP ports, including ones that should be closed', async () => {
    const session = await signUp('demo_user');
    const tcp = { type: 'tcp', url: '127.0.0.1', connection: 'estbalished', timeout: 3000 };
    const open = await addMonitor(session, { ...tcp, port: Number(new URL(targetUrl).port) });
    const closed = await addMonitor(session, { ...tcp, port: 1 });
    const shouldBeClosed = await addMonitor(session, { ...tcp, port: 1, connection: 'refused' });
    expect(await check(open)).toMatchObject({ status: 0, connection: 'established' });
    expect(await check(closed)).toMatchObject({ status: 1, connection: 'refused' });
    expect(await check(shouldBeClosed)).toMatchObject({ status: 0, connection: 'refused' });
  });

  it('reports MongoDB and Redis servers that are not there', async () => {
    const session = await signUp('demo_user');
    const mongo = await addMonitor(session, { type: 'mongodb', url: 'mongodb://127.0.0.1:1/db', timeout: 1 });
    await Monitor.update({ timeout: 1 }, { where: { id: mongo } });
    const redis = await addMonitor(session, { type: 'redis', url: 'redis://127.0.0.1:1' });
    const [mongoResult, redisResult] = await Promise.all([check(mongo), check(redis)]);
    expect(mongoResult).toMatchObject({ status: 1, connection: 'refused' });
    expect(redisResult).toMatchObject({ status: 1, connection: 'refused' });
  });

  it('records a certificate problem', async () => {
    const session = await signUp('demo_user');
    const monitor = await SslMonitor.create({
      name: 'Cert', userId: session.id, notificationId: session.groupId, active: true, status: 0, frequency: 86400, alertThreshold: 1,
      url: `https://127.0.0.1:${new URL(targetUrl).port}`
    });
    await runSslCheck(monitor.id);
    await monitor.reload();
    expect(monitor.status).toBe(1);
    expect(JSON.parse(monitor.info!)).toMatchObject({ type: 'error', info: { backgroundClass: 'danger' } });
  });

  it('keeps an edit made while a check is running', async () => {
    const id = await addMonitor(await signUp('demo_user'));
    answer = { status: 200, delay: 100 };
    const running = runUptimeCheck(id);
    await Monitor.update({ name: 'Renamed' }, { where: { id } });
    await running;
    expect((await Monitor.findByPk(id))?.name).toBe('Renamed');
  });

  it('saves nothing for a monitor deleted while its check is running', async () => {
    const session = await signUp('demo_user');
    const id = await addMonitor(session);
    answer = { status: 200, delay: 100 };
    const running = runUptimeCheck(id);
    await session.ok(`mutation { deleteMonitor(monitorId: "${id}", userId: "0", type: "http") { id } }`);
    await running;
    expect(await heartbeats.http.count()).toBe(0);
  });
});

describe('schedule', () => {
  it('runs monitors with the same name separately and follows pause, resume and delete', async () => {
    const session = await signUp('demo_user');
    const ids: number[] = [];
    for (let index = 0; index < 2; index++) {
      const { createMonitor } = await session.ok(CREATE, { monitor: httpMonitor(session, { active: true }) });
      ids.push(createMonitor.monitors[0].id);
    }
    await expect.poll(() => heartbeats.http.count({ distinct: true, col: 'monitorId' })).toBe(2);
    const toggle = (active: boolean) =>
      session.ok(`mutation { toggleMonitor(monitor: { monitorId: ${ids[0]}, userId: 0, name: "Shop", active: ${active} }) { userId } }`);
    await toggle(false);
    expect([scheduler.has(`uptime:${ids[0]}`), scheduler.has(`uptime:${ids[1]}`)]).toEqual([false, true]);
    await toggle(true);
    expect(scheduler.has(`uptime:${ids[0]}`)).toBe(true);
    await session.ok(`mutation { deleteMonitor(monitorId: "${ids[1]}", userId: "0", type: "http") { id } }`);
    expect(scheduler.has(`uptime:${ids[1]}`)).toBe(false);
  });
});

describe('alerts', () => {
  it('tells only the failing monitor, once, and again when it recovers', async () => {
    const session = await signUp('demo_user');
    const failing = await addMonitor(session, { name: 'Broken', alertThreshold: 2 });
    const healthy = await addMonitor(session, { name: 'Healthy', alertThreshold: 2, statusCode: '[503]' });
    answer = { status: 503 };
    for (let index = 0; index < 3; index++) {
      await check(failing);
      await check(healthy);
    }
    const states = await AlertStateRow.findAll({ raw: true });
    expect(states).toMatchObject([{ kind: 'uptime', monitorId: failing, failures: 3, alerted: true }]);
    answer = { status: 200 };
    await check(failing);
    expect(await AlertStateRow.findOne({ where: { monitorId: failing }, raw: true })).toMatchObject({ failures: 0, alerted: false });
  });

  it('reports a test alert that could not be sent', async () => {
    const session = await signUp('demo_user');
    const { sendTestNotification } = await session.ok(
      `mutation { sendTestNotification(notificationId: ${session.groupId}) { sent failed } }`
    );
    expect(sendTestNotification).toEqual({ sent: 0, failed: 1 });
  });

  it('keeps a contact group that monitors still use', async () => {
    const session = await signUp('demo_user');
    await addMonitor(session);
    const { errors } = await session.send(`mutation { deleteNotificationGroup(notificationId: "${session.groupId}") { id } }`);
    expect(errors?.[0]?.message).toContain('1 monitor sends alerts to this group');
  });
});

describe('history', () => {
  async function addHistory(id: number, statuses: number[]) {
    const now = Date.now();
    await heartbeats.http.bulkCreate(
      statuses.map((status, index) => ({
        monitorId: id, status, code: status ? 503 : 200, message: status ? `failure ${index}` : 'ok', responseTime: status ? 9999 : 100 + index,
        timestamp: new Date(now - (statuses.length - index) * 60_000)
      }))
    );
  }

  it('summarises, pages and groups incidents', async () => {
    const session = await signUp('demo_user');
    const id = await addMonitor(session);
    const empty = await addMonitor(session, { name: 'New' });
    await addHistory(id, [0, 1, 1, 0, 0, 1]);

    const { getUserMonitors } = await session.ok(LIST);
    const [newest, oldest] = getUserMonitors.monitors;
    expect(newest).toMatchObject({ id: empty, uptime: null, heartbeats: [] });
    expect(oldest).toMatchObject({ id, uptime: 50, responseTime: 2000, notifications: { groupName: 'Default Contact Group' } });
    expect(oldest.heartbeats.map(({ status }: Json) => status)).toEqual([1, 0, 0, 1, 1, 0]);
    expect(Date.parse(JSON.parse(oldest.heartbeats[0].timestamp))).toBeGreaterThan(0);

    const { getMonitorStats: stats } = await session.ok(
      `{ getMonitorStats(monitorId: ${id}, hours: 1) { uptime averageResponseTime latestResponseTime checks failures points { time responseTime failures } } }`
    );
    expect(stats).toMatchObject({ uptime: 50, averageResponseTime: 102, latestResponseTime: 9999, checks: 6, failures: 3 });
    expect(stats.points.map(({ responseTime }: Json) => responseTime)).toEqual([100, null, null, 103, 104, null]);

    const { getIncidents } = await session.ok(`{ getIncidents(monitorId: ${id}, hours: 24) { startedAt endedAt checks message } }`);
    expect(getIncidents).toMatchObject([
      { checks: 1, endedAt: null, message: 'failure 5' },
      { checks: 2, endedAt: expect.any(String), message: 'failure 1' }
    ]);

    const { getHeartbeats } = await session.ok(
      `{ getHeartbeats(type: "http", monitorId: "${id}", duration: "24", limit: 2, offset: 1) { total heartbeats { responseTime } } }`
    );
    expect(getHeartbeats).toEqual({ total: 6, heartbeats: [{ responseTime: 104 }, { responseTime: 103 }] });
  });

  it('deletes only checks older than the limit', async () => {
    const id = await addMonitor(await signUp('demo_user'));
    await addHistory(id, [0]);
    await heartbeats.http.create({ monitorId: id, status: 0, code: 200, message: 'old', responseTime: 1, timestamp: new Date(Date.now() - 31 * 86_400_000) });
    await deleteOldHeartbeats();
    expect(await heartbeats.http.findAll({ attributes: ['message'], raw: true })).toEqual([{ message: 'ok' }]);
  });
});

describe('status page', () => {
  const SAVE = `mutation ($page: StatusPageInput!) { saveStatusPage(page: $page) { slug monitorIds } }`;
  const READ = `query ($slug: String!) { getPublicStatusPage(slug: $slug) { title monitors { name type status uptime days { date uptime } } } }`;

  it('shows only chosen monitors of the owner, and only while it is on', async () => {
    const owner = await signUp('owner');
    const other = await signUp('other');
    const id = await addMonitor(owner);
    const foreign = await addMonitor(other, { name: 'Private' });
    await check(id);
    const page = { slug: 'demo-status', title: 'Demo', enabled: true, monitorIds: [foreign, id] };
    expect((await owner.ok(SAVE, { page })).saveStatusPage.monitorIds).toEqual([id]);

    const visitor = new Session();
    const { getPublicStatusPage } = await visitor.ok(READ, { slug: page.slug });
    expect(getPublicStatusPage).toMatchObject({ title: 'Demo', monitors: [{ name: 'Shop', type: 'http', status: 0, uptime: 100 }] });
    expect(getPublicStatusPage.monitors[0].days).toHaveLength(30);
    expect(getPublicStatusPage.monitors[0].days.at(-1)).toEqual({ date: new Date().toISOString().slice(0, 10), uptime: 100 });
    expect(getPublicStatusPage.monitors[0].days[0].uptime).toBeNull();

    expect(await other.code(SAVE, { page })).toBe('BAD_USER_INPUT');
    await owner.ok(SAVE, { page: { ...page, enabled: false } });
    expect((await visitor.ok(READ, { slug: page.slug })).getPublicStatusPage).toBeNull();
  });
});

describe('live updates', () => {
  const connect = (token: string) =>
    createClient({ url: apiUrl.replace('http', 'ws'), webSocketImpl: WebSocket, connectionParams: { token }, retryAttempts: 0, lazy: false, onNonLazyError: () => {} });

  it("sends a user's own monitors after a check", async () => {
    const owner = await signUp('owner');
    const other = await signUp('other');
    const id = await addMonitor(owner);
    const foreign = await addMonitor(other);
    const client = connect((await owner.ok('{ subscriptionToken }')).subscriptionToken);
    const updates = client.iterate({ query: 'subscription { monitorsUpdated { userId monitors { id heartbeats { status } } } }' });
    const next = updates.next();
    await new Promise((resolve) => setTimeout(resolve, 200));
    await check(foreign);
    await check(id);
    expect((await next).value).toEqual({
      data: { monitorsUpdated: { userId: owner.id, monitors: [{ id, heartbeats: [{ status: 0 }] }] } }
    });
    // The live connection cannot be used for anything else.
    const { value } = await client.iterate({ query: LIST }).next();
    expect(value.errors[0].extensions.code).toBe('UNAUTHENTICATED');
    await client.dispose();
  });

  it('refuses a connection without a valid token', async () => {
    const client = connect('wrong');
    await expect(client.iterate({ query: 'subscription { monitorsUpdated { userId } }' }).next()).rejects.toMatchObject({ code: 4403 });
  });
});
