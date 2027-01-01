import { ContactGroup, Monitor, SslMonitor } from '../db/models.js';
import { badInput, notFound, parseInput } from '../errors.js';
import { notifyGroup } from '../notifications/index.js';
import { contactGroupInput } from '../validation.js';

export const listContactGroups = (userId: number) =>
  ContactGroup.findAll({ where: { userId }, order: [['createdAt', 'DESC']] });

export async function getContactGroup(userId: number, id: number): Promise<ContactGroup> {
  const group = await ContactGroup.findOne({ where: { id, userId } });
  if (!group) {
    throw notFound('Contact group');
  }
  return group;
}

export const createContactGroup = async (userId: number, input: unknown) =>
  ContactGroup.create({ ...parseInput(contactGroupInput, input), userId });

export async function updateContactGroup(userId: number, id: number, input: unknown): Promise<ContactGroup> {
  const group = await getContactGroup(userId, id);
  return group.update(parseInput(contactGroupInput, input));
}

export async function deleteContactGroup(userId: number, id: number): Promise<void> {
  const group = await getContactGroup(userId, id);
  const where = { notificationId: id, userId };
  const [uptime, ssl] = await Promise.all([Monitor.count({ where }), SslMonitor.count({ where })]);
  const used = uptime + ssl;
  if (used) {
    throw badInput(
      `${used} ${used === 1 ? 'monitor sends' : 'monitors send'} alerts to this group. Choose another group there first.`
    );
  }
  await group.destroy();
}

export async function sendTestAlert(userId: number, id: number) {
  const group = await getContactGroup(userId, id);
  return notifyGroup(group, {
    event: 'test',
    name: group.groupName,
    detail: 'If you can read this, alerts from Uptimer reach you here.'
  });
}
