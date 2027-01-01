import { sequelize } from '../db/connection.js';
import { heartbeats, Monitor, StatusPage } from '../db/models.js';
import { notFound, parseInput } from '../errors.js';
import { forgetAlerts } from '../monitoring/alerts.js';
import { startUptimeMonitor, stopUptimeMonitor } from '../monitoring/index.js';
import { type MonitorType, UP } from '../types.js';
import { monitorInput, monitorType } from '../validation.js';
import { getContactGroup } from './contactGroups.js';

export const listMonitors = (userId: number) => Monitor.findAll({ where: { userId }, order: [['createdAt', 'DESC']] });

export async function getMonitor(userId: number, id: number): Promise<Monitor> {
  const monitor = await Monitor.findOne({ where: { id, userId } });
  if (!monitor) {
    throw notFound('Monitor');
  }
  return monitor;
}

async function parseMonitor(userId: number, type: MonitorType, input: unknown) {
  const values = parseInput(monitorInput[type], input);
  await getContactGroup(userId, values.notificationId);
  return values;
}

export async function createMonitor(userId: number, input: { type: unknown }): Promise<Monitor> {
  const type = parseInput(monitorType, input.type);
  const values = await parseMonitor(userId, type, input);
  const monitor = await Monitor.create({ ...values, type, userId, status: UP });
  if (monitor.active) {
    startUptimeMonitor(monitor);
  }
  return monitor;
}

export async function updateMonitor(userId: number, id: number, input: object): Promise<void> {
  const monitor = await getMonitor(userId, id);
  // The type decides which table holds the history, so it cannot change.
  await monitor.update(await parseMonitor(userId, monitor.type, input));
  applySchedule(monitor);
}

export async function toggleMonitor(userId: number, id: number, active: boolean): Promise<void> {
  const monitor = await getMonitor(userId, id);
  await monitor.update({ active });
  applySchedule(monitor);
}

export async function deleteMonitor(userId: number, id: number): Promise<void> {
  const monitor = await getMonitor(userId, id);
  stopUptimeMonitor(id);
  await monitor.destroy();
  await heartbeats[monitor.type].destroy({ where: { monitorId: id } });
  await forgetAlerts('uptime', id);
  await sequelize.transaction(async (transaction) => {
    const page = await StatusPage.findOne({ where: { userId }, transaction, lock: true });
    await page?.update({ monitorIds: page.monitorIds.filter((monitorId) => monitorId !== id) }, { transaction });
  });
}

function applySchedule(monitor: Monitor): void {
  if (monitor.active) {
    startUptimeMonitor(monitor);
  } else {
    stopUptimeMonitor(monitor.id);
  }
}
