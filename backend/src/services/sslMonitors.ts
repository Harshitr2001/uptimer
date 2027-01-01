import { SslMonitor } from '../db/models.js';
import { notFound, parseInput } from '../errors.js';
import { forgetAlerts } from '../monitoring/alerts.js';
import { startSslMonitor, stopSslMonitor } from '../monitoring/index.js';
import { UP } from '../types.js';
import { sslMonitorInput } from '../validation.js';
import { getContactGroup } from './contactGroups.js';

export const listSslMonitors = (userId: number) =>
  SslMonitor.findAll({ where: { userId }, order: [['createdAt', 'DESC']] });

export async function getSslMonitor(userId: number, id: number): Promise<SslMonitor> {
  const monitor = await SslMonitor.findOne({ where: { id, userId } });
  if (!monitor) {
    throw notFound('SSL monitor');
  }
  return monitor;
}

async function parseMonitor(userId: number, input: unknown) {
  const values = parseInput(sslMonitorInput, input);
  await getContactGroup(userId, values.notificationId);
  return values;
}

export async function createSslMonitor(userId: number, input: unknown): Promise<SslMonitor> {
  const monitor = await SslMonitor.create({ ...(await parseMonitor(userId, input)), userId, status: UP });
  applySchedule(monitor);
  return monitor;
}

export async function updateSslMonitor(userId: number, id: number, input: unknown): Promise<void> {
  const monitor = await getSslMonitor(userId, id);
  await monitor.update(await parseMonitor(userId, input));
  applySchedule(monitor);
}

export async function toggleSslMonitor(userId: number, id: number, active: boolean): Promise<void> {
  const monitor = await getSslMonitor(userId, id);
  await monitor.update({ active });
  applySchedule(monitor);
}

export async function deleteSslMonitor(userId: number, id: number): Promise<void> {
  const monitor = await getSslMonitor(userId, id);
  stopSslMonitor(id);
  await monitor.destroy();
  await forgetAlerts('ssl', id);
}

function applySchedule(monitor: SslMonitor): void {
  if (monitor.active) {
    startSslMonitor(monitor);
  } else {
    stopSslMonitor(monitor.id);
  }
}
