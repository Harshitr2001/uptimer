import { Op } from 'sequelize';
import { checks } from '../checks/index.js';
import { checkCertificate, needsAttention } from '../checks/certificate.js';
import { config } from '../config.js';
import { heartbeats, Monitor, SslMonitor } from '../db/models.js';
import { logger } from '../logger.js';
import { DOWN, MONITOR_TYPES, UP } from '../types.js';
import { recordForAlerts } from './alerts.js';
import { announceChange } from './liveUpdates.js';
import { Scheduler } from './scheduler.js';

const SECOND = 1000;
const DAY = 24 * 60 * 60 * SECOND;
/** Checks that are due at start-up are spread over this time. */
const START_SPREAD_MS = 5 * SECOND;
const MAX_MESSAGE = 255;

export const scheduler = new Scheduler();

const uptimeKey = (id: number) => `uptime:${id}`;
const sslKey = (id: number) => `ssl:${id}`;

export async function runUptimeCheck(id: number): Promise<void> {
  // Read every time, so edits apply to the next check.
  const monitor = await Monitor.findByPk(id);
  if (!monitor?.active) {
    scheduler.stop(uptimeKey(id));
    return;
  }
  const { up, ...result } = await checks[monitor.type](monitor);
  const timestamp = new Date();
  const status = up ? UP : DOWN;
  const message = result.message.slice(0, MAX_MESSAGE);

  // Only these columns, so a check never overwrites an edit made while it ran.
  const [stillActive] = await Monitor.update(
    { status, ...(status === monitor.status ? {} : { lastChanged: timestamp }) },
    { where: { id, active: true } }
  );
  if (!stillActive) {
    return;
  }
  await heartbeats[monitor.type].create({ ...result, message, monitorId: id, status, timestamp });
  announceChange(monitor.userId);
  await recordForAlerts('uptime', monitor, up, message);
}

export async function runSslCheck(id: number): Promise<void> {
  const monitor = await SslMonitor.findByPk(id);
  if (!monitor?.active) {
    scheduler.stop(sslKey(id));
    return;
  }
  const certificate = await checkCertificate(monitor.url);
  const problem = needsAttention(certificate);
  const [stillActive] = await SslMonitor.update(
    { info: JSON.stringify(certificate), status: problem ? DOWN : UP },
    { where: { id, active: true } }
  );
  if (stillActive) {
    const detail = certificate.reason ?? `The certificate ends in ${certificate.info.daysLeft} days`;
    await recordForAlerts('ssl', monitor, !problem, detail);
  }
}

export function startUptimeMonitor({ id, frequency }: Pick<Monitor, 'id' | 'frequency'>, firstRunInMs = 0): void {
  scheduler.start(uptimeKey(id), frequency * SECOND, () => runUptimeCheck(id), firstRunInMs);
}

export function startSslMonitor({ id, frequency }: Pick<SslMonitor, 'id' | 'frequency'>, firstRunInMs = 0): void {
  scheduler.start(sslKey(id), frequency * SECOND, () => runSslCheck(id), firstRunInMs);
}

export const stopUptimeMonitor = (id: number) => scheduler.stop(uptimeKey(id));
export const stopSslMonitor = (id: number) => scheduler.stop(sslKey(id));

/** Continues from the last check, so long intervals survive restarts. Overdue checks run at once. */
function firstRun(lastCheck: Date | undefined, frequency: number): number {
  const due = lastCheck ? lastCheck.getTime() + frequency * SECOND - Date.now() : 0;
  return Math.max(0, due) + Math.random() * START_SPREAD_MS;
}

export async function startAllMonitors(): Promise<void> {
  for (const type of MONITOR_TYPES) {
    const monitors = await Monitor.findAll({ where: { active: true, type }, attributes: ['id', 'frequency'] });
    for (const monitor of monitors) {
      const latest = await heartbeats[type].findOne({
        where: { monitorId: monitor.id },
        attributes: ['timestamp'],
        order: [['timestamp', 'DESC']]
      });
      startUptimeMonitor(monitor, firstRun(latest?.timestamp, monitor.frequency));
    }
  }
  for (const monitor of await SslMonitor.findAll({ where: { active: true } })) {
    startSslMonitor(monitor, firstRun(monitor.info ? monitor.updatedAt : undefined, monitor.frequency));
  }
  if (config.HEARTBEAT_RETENTION_DAYS > 0) {
    scheduler.start('cleanup', DAY, deleteOldHeartbeats);
  }
  logger.info('Monitors started');
}

export async function deleteOldHeartbeats(): Promise<void> {
  const timestamp = { [Op.lt]: new Date(Date.now() - config.HEARTBEAT_RETENTION_DAYS * DAY) };
  for (const type of MONITOR_TYPES) {
    await heartbeats[type].destroy({ where: { timestamp } });
  }
}
