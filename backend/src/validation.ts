import { isIP } from 'node:net';
import { z } from 'zod';
import { expectedConnection, parseList } from './checks/settings.js';
import type { MonitorType } from './types.js';

const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const UPTIME_FREQUENCIES = [10, 30, MINUTE, 5 * MINUTE, 15 * MINUTE, 30 * MINUTE, HOUR, DAY];
const SSL_FREQUENCIES = [...UPTIME_FREQUENCIES, 5 * DAY, 7 * DAY, 15 * DAY, 30 * DAY];
const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'];
const COLUMN_LENGTH = 255;

const text = (label: string, max = COLUMN_LENGTH) =>
  z.string().trim().min(1, `${label} is required.`).max(max, `${label} can have at most ${max} characters.`);

const optionalText = (label: string, max: number) =>
  z
    .string()
    .max(max, `${label} can have at most ${max} characters.`)
    .nullish()
    .transform((value) => value?.trim() || null);

const urlWith = (protocols: string[], example: string) =>
  text('The address').refine((value) => {
    // MongoDB allows several hosts, which URL cannot parse, so only the start is checked here.
    const [protocol, rest] = value.split('://');
    return protocols.includes(protocol?.toLowerCase() ?? '') && Boolean(rest) && !/\s/.test(value);
  }, `Enter an address like ${example}.`);

const webUrl = (protocols: string[], example: string) =>
  urlWith(protocols, example).refine((value) => URL.canParse(value), `Enter an address like ${example}.`);

const frequency = (allowed: number[]) =>
  z.number().refine((value) => allowed.includes(value), 'Choose one of the listed intervals.');

const shared = {
  name: text('The name', 100),
  notificationId: z.number().int(),
  active: z.boolean().nullish().transform((value) => value ?? true),
  alertThreshold: z.number().int().min(0, 'The alert threshold cannot be negative.').max(100, 'The alert threshold can be at most 100.')
};

const uptimeShared = { ...shared, frequency: frequency(UPTIME_FREQUENCIES) };

const responseTime = z
  .string()
  .nullish()
  .transform((value) => String(Number.parseInt((value ?? '').replaceAll('"', ''), 10) || 2000));

const timeout = z
  .number()
  .int()
  .nullish()
  .transform((value) => value || 10)
  // The first version of the site sent TCP timeouts in milliseconds.
  .transform((value) => (value >= 1000 ? Math.ceil(value / 1000) : value))
  .refine((value) => value >= 1 && value <= 60, 'The timeout must be between 1 and 60 seconds.');

const connection = z.string().nullish().transform(expectedConnection);

const jsonList = (label: string, check: (item: string) => boolean) =>
  z
    .string()
    .nullish()
    .transform(parseList)
    .refine((items) => items.every(check), `${label} is not valid.`);

const isJson = (value: string | null) => {
  try {
    return value === null || JSON.parse(value) !== undefined;
  } catch {
    return false;
  }
};

const isHeaderObject = (value: string | null) => {
  if (value === null) {
    return true;
  }
  const parsed: unknown = isJson(value) ? JSON.parse(value) : null;
  return (
    typeof parsed === 'object' &&
    parsed !== null &&
    !Array.isArray(parsed) &&
    Object.entries(parsed).every(
      ([name, item]) => /^[\w!#$%&'*+.^`|~-]+$/.test(name) && typeof item === 'string' && !/[\r\n\0]/.test(item)
    )
  );
};

const httpMonitor = z.object({
  ...uptimeShared,
  url: webUrl(['http', 'https'], 'https://example.com'),
  timeout,
  responseTime,
  redirects: z.number().int().min(0).max(20, 'At most 20 redirects.').nullish().transform((value) => value ?? 0),
  method: z
    .string()
    .nullish()
    .transform((value) => (value || 'GET').toUpperCase())
    .refine((value) => METHODS.includes(value), 'Choose one of the listed methods.'),
  headers: optionalText('Headers', 10_000).refine(isHeaderObject, 'Headers must be a JSON object with text values.'),
  body: optionalText('The body', 100_000).refine(isJson, 'The body must be valid JSON.'),
  httpAuthMethod: z
    .string()
    .nullish()
    .transform((value) => (value === 'basic' || value === 'token' ? value : 'none')),
  basicAuthUser: optionalText('The user name', 1000),
  basicAuthPass: optionalText('The password', 1000),
  bearerToken: optionalText('The token', 10_000),
  statusCode: jsonList('The status code list', (item) => /^[1-5]\d\d$/.test(item)).transform((codes) =>
    JSON.stringify(codes.length ? codes.map(Number) : [200])
  ),
  contentType: jsonList('The content type list', (item) => /^[\w.+-]+\/[\w.+*-]+/.test(item)).transform((types) =>
    types.length ? JSON.stringify(types) : ''
  )
});

const isHost = (value: string) => isIP(value.replace(/^\[|\]$/g, '')) !== 0 || /^[a-z0-9_]([a-z0-9_.-]*[a-z0-9])?$/i.test(value);

const tcpMonitor = z.object({
  ...uptimeShared,
  url: text('The host').refine(isHost, 'Enter a host name or IP address, without https:// or a port.'),
  port: z
    .number('The port is required.')
    .int()
    .min(1, 'The port must be between 1 and 65535.')
    .max(65_535, 'The port must be between 1 and 65535.'),
  timeout,
  responseTime,
  connection
});

const mongoMonitor = z.object({
  ...uptimeShared,
  url: urlWith(['mongodb', 'mongodb+srv'], 'mongodb://host:27017'),
  connection
});

const redisMonitor = z.object({
  ...uptimeShared,
  url: webUrl(['redis', 'rediss'], 'redis://host:6379'),
  connection
});

export const monitorInput = {
  http: httpMonitor,
  tcp: tcpMonitor,
  mongodb: mongoMonitor,
  redis: redisMonitor
} satisfies Record<MonitorType, z.ZodType>;

export const monitorType = z.enum(['http', 'tcp', 'mongodb', 'redis'], 'Unknown monitor type.');

export const sslMonitorInput = z.object({
  ...shared,
  frequency: frequency(SSL_FREQUENCIES),
  url: webUrl(['https'], 'https://example.com')
});

const json = (label: string) =>
  z.string().transform((value, context): unknown => {
    try {
      return JSON.parse(value);
    } catch {
      context.addIssue({ code: 'custom', message: `${label} must be a JSON list.` });
      return z.NEVER;
    }
  });

const slackChannel = z.object({
  name: text('The channel name', 100),
  webhookUrl: webUrl(['https'], 'https://hooks.slack.com/services/…'),
  memberIds: z.string().max(500).nullish().transform((value) => value ?? '')
});

export const contactGroupInput = z.object({
  groupName: text('The group name', 100),
  emails: json('Emails')
    .pipe(z.array(z.email('One of the email addresses is not valid.')))
    .transform((emails) => JSON.stringify([...new Set(emails)]))
    .refine((emails) => emails.length <= COLUMN_LENGTH, 'Too many email addresses for one group. Use a second group.'),
  slack: z
    .string()
    .nullish()
    .transform((value) => value || '[]')
    .pipe(json('Slack channels'))
    .pipe(z.array(slackChannel).max(10, 'At most 10 Slack channels.'))
    .transform((channels) => JSON.stringify(channels))
}).refine(({ emails, slack }) => emails !== '[]' || slack !== '[]', 'Add at least one email address or Slack channel.');

export const registration = z.object({
  username: z
    .string('Username is required.')
    .min(4, 'The username needs at least 4 characters.')
    .max(20, 'The username can have at most 20 characters.')
    .regex(/^\w+$/, 'The username can only have letters, numbers and underscores.'),
  email: z.email('Enter a valid email address.').max(COLUMN_LENGTH).toLowerCase(),
  password: z
    .string('Password is required.')
    .min(8, 'The password needs at least 8 characters.')
    // bcrypt ignores everything after 72 bytes.
    .refine((value) => Buffer.byteLength(value) <= 72, 'The password can have at most 72 characters.')
});

export const statusPageInput = z.object({
  slug: z
    .string()
    .regex(/^[a-z0-9][a-z0-9-]{2,39}$/, 'The address needs 3 to 40 small letters, numbers or dashes.'),
  title: text('The title', 100),
  enabled: z.boolean(),
  monitorIds: z.array(z.number().int()).max(100, 'At most 100 monitors on one page.')
});

export const hoursRange = z.number().int().min(1, 'Choose at least 1 hour.').max(720, 'Choose at most 720 hours.');
