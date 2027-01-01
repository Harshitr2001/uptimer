import { config } from '../config.js';
import type { ContactGroup } from '../db/models.js';
import { errorMessage } from '../errors.js';
import { logger } from '../logger.js';
import type { SlackChannel } from '../types.js';
import { sendEmail } from './email.js';
import { emailMessage, type Notice, slackText } from './messages.js';
import { sendToSlack } from './slack.js';

function readList<T>(json: string | null): T[] {
  try {
    const value: unknown = JSON.parse(json || '[]');
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

/** Sends to every address and channel in the group. One failure does not stop the others. */
export async function notifyGroup(
  group: Pick<ContactGroup, 'id' | 'emails' | 'slack'>,
  notice: Notice
): Promise<{ sent: number; failed: number }> {
  const email = emailMessage(notice, config.CLIENT_URL);
  const results = await Promise.allSettled([
    ...readList<string>(group.emails).map((to) => sendEmail({ to, ...email })),
    ...readList<SlackChannel>(group.slack)
      .filter(({ webhookUrl }) => webhookUrl)
      .map(({ webhookUrl, memberIds }) => sendToSlack(webhookUrl, slackText(notice, config.CLIENT_URL, memberIds)))
  ]);
  const failures = results.filter((result) => result.status === 'rejected');
  for (const { reason } of failures) {
    logger.warn(`Alert for contact group ${group.id} was not sent: ${errorMessage(reason)}`);
  }
  return { sent: results.length - failures.length, failed: failures.length };
}
