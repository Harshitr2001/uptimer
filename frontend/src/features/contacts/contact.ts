import { z } from 'zod';
import type { ContactGroup, SlackChannel } from '@/graphql/contacts';
import { isRecord, isString, parseList } from '@/lib/json';

const isSlackChannel = (item: unknown): item is SlackChannel =>
  isRecord(item) && isString(item.name) && isString(item.webhookUrl);

export const contactEmails = (group: ContactGroup): string[] => parseList(group.emails, isString);
export const contactChannels = (group: ContactGroup): SlackChannel[] => parseList(group.slack, isSlackChannel);

export const emailSchema = z.email('Enter a valid email address.');

export const channelSchema = z.object({
  name: z.string().trim().min(1, 'Enter a name.'),
  webhookUrl: z.string().trim().pipe(z.url({ protocol: /^https$/, error: 'Enter a webhook URL that starts with https://.' })),
  memberIds: z
    .string()
    .trim()
    .regex(/^(\w+(\s*,\s*\w+)*)?$/, 'Separate the member IDs with commas.')
});

export type ChannelValues = z.input<typeof channelSchema>;
export const EMPTY_CHANNEL: ChannelValues = { name: '', webhookUrl: '', memberIds: '' };
