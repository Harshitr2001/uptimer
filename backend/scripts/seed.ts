import { connectDatabase, sequelize } from '../src/db/connection.js';
import { config } from '../src/config.js';
import { ContactGroup, heartbeats, Monitor, SslMonitor, StatusPage, User } from '../src/db/models.js';
import { registerUser } from '../src/services/users.js';
import type { MonitorType } from '../src/types.js';

/** Fills an empty local database with a demo account and a month of invented history. */

const USERNAME = 'demo';
const PASSWORD = 'demo-password';
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const STEP = 15 * MINUTE;

interface Demo {
  name: string;
  type: MonitorType;
  url: string;
  port?: number;
  speed: number;
  /** Outages as [hours ago, length in minutes, message]. */
  outages: [number, number, string][];
}

const demos: Demo[] = [
  { name: 'Northwind website', type: 'http', url: 'https://example.com/', speed: 180, outages: [[310, 45, 'Expected status 200, got 503']] },
  {
    name: 'Orders API', type: 'http', url: 'https://example.org/', speed: 240,
    outages: [[9, 45, 'Expected status 200, got 502'], [130, 90, 'No answer within 10 seconds'], [505, 30, 'Expected status 200, got 500']]
  },
  { name: 'Docs', type: 'http', url: 'https://example.net/', speed: 95, outages: [] },
  { name: 'Mail server', type: 'tcp', url: 'mail.northwind.example', port: 587, speed: 40, outages: [[0, 60, 'getaddrinfo ENOTFOUND mail.northwind.example']] },
  { name: 'Customer database', type: 'mongodb', url: 'mongodb://localhost:27017', speed: 22, outages: [[62, 30, 'Server selection timed out']] },
  { name: 'Session cache', type: 'redis', url: 'redis://localhost:6379', speed: 6, outages: [] }
];

async function addHistory(monitor: Monitor, demo: Demo): Promise<void> {
  const now = Date.now();
  const rows = [];
  for (let at = now - 30 * DAY; at < now; at += STEP) {
    const outage = demo.outages.find(([hoursAgo, minutes]) => {
      const end = now - hoursAgo * 60 * MINUTE;
      return at <= end && at > end - minutes * MINUTE;
    });
    const wave = 1 + 0.25 * Math.sin((at / DAY) * 2 * Math.PI) + Math.random() * 0.3;
    rows.push({
      monitorId: monitor.id,
      status: outage ? 1 : 0,
      code: outage ? Number(/got (\d+)/.exec(outage[2])?.[1] ?? 0) : 200,
      message: outage?.[2] ?? (demo.type === 'http' ? '200 OK' : 'Connected'),
      timestamp: new Date(at),
      responseTime: Math.round(demo.speed * wave),
      ...(demo.type === 'http' ? {} : { connection: outage ? 'refused' : 'established' })
    });
  }
  await heartbeats[demo.type].bulkCreate(rows);
}

if (config.isProduction) {
  throw new Error('The demo data is for local use only.');
}
await connectDatabase();
if (await User.count()) {
  throw new Error('This database already has users. Use an empty one.');
}
const user = await registerUser({ username: USERNAME, email: 'demo@example.com', password: PASSWORD });
const group = await ContactGroup.findOne({ where: { userId: user.id }, rejectOnEmpty: true });
const shared = { userId: user.id, notificationId: group.id, active: true, alertThreshold: 2 };
const ids: number[] = [];
for (const demo of demos) {
  const monitor = await Monitor.create({
    ...shared, name: demo.name, type: demo.type, url: demo.url, port: demo.port ?? null, frequency: 300,
    status: demo.outages[0]?.[0] === 0 ? 1 : 0, statusCode: '[200]', responseTime: '2000', method: 'GET', redirects: 2
  });
  ids.push(monitor.id);
  await addHistory(monitor, demo);
}
await Monitor.update({ active: false }, { where: { name: 'Docs' } });
for (const [name, url] of [['Northwind website', 'https://example.com'], ['Old shop', 'https://expired.badssl.com']] as const) {
  await SslMonitor.create({ ...shared, name, url, status: 0, frequency: 86_400 });
}
await StatusPage.create({ userId: user.id, slug: 'northwind', title: 'Northwind status', enabled: true, monitorIds: ids });
await sequelize.close();
console.log(`Demo data added. Log in as "${USERNAME}" with the password "${PASSWORD}".`);
