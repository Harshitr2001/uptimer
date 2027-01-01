import { AlertStateRow, ContactGroup } from '../db/models.js';
import { notifyGroup } from '../notifications/index.js';
import { nextAlertState } from './alertState.js';

interface CheckedMonitor {
  id: number;
  userId: number;
  name: string;
  notificationId: number;
  alertThreshold: number;
}

/** Saves the new failure count and notifies the contact group when the state calls for it. */
export async function recordForAlerts(
  kind: 'uptime' | 'ssl',
  monitor: CheckedMonitor,
  up: boolean,
  detail: string
): Promise<void> {
  const key = { kind, monitorId: monitor.id };
  const saved = await AlertStateRow.findOne({ where: key });
  if (up && !saved?.failures && !saved?.alerted) {
    return;
  }
  const current = { failures: saved?.failures ?? 0, alerted: saved?.alerted ?? false };
  const { state, event } = nextAlertState(current, up, monitor.alertThreshold);
  await AlertStateRow.upsert({ ...key, ...state });
  if (!event) {
    return;
  }
  const group = await ContactGroup.findOne({ where: { id: monitor.notificationId, userId: monitor.userId } });
  if (group) {
    await notifyGroup(group, { event, name: monitor.name, detail });
  }
}

export const forgetAlerts = (kind: 'uptime' | 'ssl', monitorId: number) =>
  AlertStateRow.destroy({ where: { kind, monitorId } });
