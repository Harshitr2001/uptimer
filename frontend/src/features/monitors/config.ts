import { Database, Globe, Network, Zap } from 'lucide-react';
import { z } from 'zod';
import type { MonitorInput, MonitorSettings, MonitorType } from '@/graphql/monitors';
import { isRecord, parseJson, parseList } from '@/lib/json';
import {
  baseDefaults,
  baseShape,
  nameField,
  scheduleSection,
  wholeNumber,
  type FieldConfig,
  type FormInput,
  type MonitorConfig
} from '@/features/monitor-form/fields';

export type MonitorOutput = Omit<MonitorInput, 'userId' | 'status' | 'type'>;

export const FREQUENCIES = [10, 30, 60, 300, 900, 1800, 3600, 86400];

const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD'];
const METHODS_WITH_BODY = ['POST', 'PUT', 'PATCH'];
const hasBody = (method?: string) => METHODS_WITH_BODY.includes(method ?? '');

const splitList = (value: string) => value.split(',').map((item) => item.trim()).filter(Boolean);

const isHeaders = (value: string) => {
  const parsed = parseJson(value);
  return isRecord(parsed) && Object.values(parsed).every((item) => typeof item === 'string');
};

const maxResponseTime: FieldConfig = {
  name: 'responseTime',
  label: 'Slowest response in ms',
  kind: 'number',
  half: true,
  hint: 'A slower answer counts as a failure.'
};
const timeout: FieldConfig = { name: 'timeout', label: 'Timeout in seconds', kind: 'number', half: true };
const connection: FieldConfig = {
  name: 'connection',
  label: 'The connection should be',
  kind: 'select',
  options: [
    { value: 'established', label: 'Established' },
    { value: 'refused', label: 'Refused' }
  ]
};

const timeoutShape = wholeNumber(1, 60);
const responseTimeShape = wholeNumber(1, 120_000).transform(String);
const connectionShape = z.enum(['established', 'refused']);

const http: MonitorConfig<MonitorOutput> = {
  label: 'HTTP',
  icon: Globe,
  sections: [
    {
      title: 'What to check',
      fields: [
        nameField,
        { name: 'url', label: 'URL', placeholder: 'https://example.com' },
        {
          name: 'method',
          label: 'Method',
          kind: 'select',
          options: METHODS.map((method) => ({ value: method, label: method }))
        }
      ]
    },
    scheduleSection(FREQUENCIES),
    {
      title: 'Counts as up when',
      fields: [
        {
          name: 'statusCode',
          label: 'Status codes',
          placeholder: '200, 201',
          half: true,
          hint: 'Separate codes with commas.'
        },
        maxResponseTime,
        {
          name: 'contentType',
          label: 'Content types',
          optional: true,
          placeholder: 'application/json',
          hint: 'Separate types with commas. Leave empty to accept any.'
        }
      ]
    },
    {
      title: 'Request',
      fields: [
        timeout,
        { name: 'redirects', label: 'Redirects to follow', kind: 'number', half: true },
        {
          name: 'headers',
          label: 'Headers',
          kind: 'textarea',
          optional: true,
          placeholder: '{ "Accept-Language": "en" }',
          hint: 'A JSON object.'
        },
        {
          name: 'body',
          label: 'Body',
          kind: 'textarea',
          optional: true,
          placeholder: '{ "ping": true }',
          hint: 'JSON, sent with the request.',
          when: (values) => hasBody(values.method)
        },
        {
          name: 'httpAuthMethod',
          label: 'Authentication',
          kind: 'select',
          options: [
            { value: 'none', label: 'None' },
            { value: 'basic', label: 'Username and password' },
            { value: 'token', label: 'Bearer token' }
          ]
        },
        {
          name: 'basicAuthUser',
          label: 'Username',
          half: true,
          when: (values) => values.httpAuthMethod === 'basic'
        },
        {
          name: 'basicAuthPass',
          label: 'Password',
          kind: 'password',
          half: true,
          when: (values) => values.httpAuthMethod === 'basic'
        },
        {
          name: 'bearerToken',
          label: 'Token',
          kind: 'password',
          when: (values) => values.httpAuthMethod === 'token'
        }
      ]
    }
  ],
  defaults: {
    ...baseDefaults,
    method: 'GET',
    headers: '',
    body: '',
    httpAuthMethod: 'none',
    basicAuthUser: '',
    basicAuthPass: '',
    bearerToken: '',
    timeout: '10',
    redirects: '5',
    responseTime: '2000',
    statusCode: '200',
    contentType: ''
  },
  schema: z
    .object({
      ...baseShape,
      url: z.string().trim().pipe(z.url({ protocol: /^https?$/, error: 'Enter a URL that starts with http:// or https://.' })),
      method: z.string(),
      headers: z
        .string()
        .trim()
        .refine((value) => !value || isHeaders(value), 'Enter a JSON object with text values.'),
      body: z.string().trim(),
      httpAuthMethod: z.string(),
      basicAuthUser: z.string(),
      basicAuthPass: z.string(),
      bearerToken: z.string(),
      timeout: timeoutShape,
      redirects: wholeNumber(0, 20),
      responseTime: responseTimeShape,
      statusCode: z
        .string()
        .refine((value) => splitList(value).every((code) => /^[1-5]\d\d$/.test(code)), 'Enter codes such as 200, 201.')
        .transform((value) => JSON.stringify(value.trim() ? splitList(value).map(Number) : [200])),
      contentType: z
        .string()
        .refine((value) => splitList(value).every((type) => /^[\w.+-]+\/[\w.+*-]+/.test(type)), 'Enter types such as application/json.')
        .transform((value) => (value.trim() ? JSON.stringify(splitList(value)) : ''))
    })
    // `when` lets these run next to the field checks, so all problems show at once.
    .refine((data) => !hasBody(data.method) || !data.body || parseJson(data.body) !== undefined, {
      path: ['body'],
      message: 'Enter valid JSON.',
      when: () => true
    })
    .refine((data) => data.httpAuthMethod !== 'basic' || data.basicAuthUser, {
      path: ['basicAuthUser'],
      message: 'Enter the username.',
      when: () => true
    })
    .refine((data) => data.httpAuthMethod !== 'basic' || data.basicAuthPass, {
      path: ['basicAuthPass'],
      message: 'Enter the password.',
      when: () => true
    })
    .refine((data) => data.httpAuthMethod !== 'token' || data.bearerToken, {
      path: ['bearerToken'],
      message: 'Enter the token.',
      when: () => true
    })
    // Hidden fields are not saved, so old secrets do not stay behind.
    .transform((data) => ({
      ...data,
      body: hasBody(data.method) ? data.body : '',
      basicAuthUser: data.httpAuthMethod === 'basic' ? data.basicAuthUser : '',
      basicAuthPass: data.httpAuthMethod === 'basic' ? data.basicAuthPass : '',
      bearerToken: data.httpAuthMethod === 'token' ? data.bearerToken : ''
    }))
};

const tcp: MonitorConfig<MonitorOutput> = {
  label: 'TCP',
  icon: Network,
  sections: [
    {
      title: 'What to check',
      fields: [
        { ...nameField, placeholder: 'Mail server' },
        { name: 'url', label: 'Host', placeholder: 'mail.example.com', half: true },
        { name: 'port', label: 'Port', kind: 'number', placeholder: '443', half: true }
      ]
    },
    scheduleSection(FREQUENCIES),
    { title: 'Counts as up when', fields: [connection, maxResponseTime, timeout] }
  ],
  defaults: {
    ...baseDefaults,
    port: '',
    timeout: '10',
    responseTime: '2000',
    connection: 'established'
  },
  schema: z.object({
    ...baseShape,
    url: z
      .string()
      .trim()
      .regex(/^[\w.:-]+$/, 'Enter a host name or an IP address, without http://.')
      .refine((value) => !/^[^:]+:\d+$/.test(value), 'Enter the port in its own field.'),
    port: wholeNumber(1, 65_535),
    timeout: timeoutShape,
    responseTime: responseTimeShape,
    connection: connectionShape
  })
};

const database = (options: {
  label: string;
  icon: MonitorConfig['icon'];
  name: string;
  placeholder: string;
  pattern: RegExp;
  error: string;
}): MonitorConfig<MonitorOutput> => ({
  label: options.label,
  icon: options.icon,
  sections: [
    {
      title: 'What to check',
      fields: [
        { ...nameField, placeholder: options.name },
        {
          name: 'url',
          label: 'Connection string',
          placeholder: options.placeholder,
          hint: 'Use a user that can only read. Lists and pages hide the password.'
        }
      ]
    },
    scheduleSection(FREQUENCIES),
    { title: 'Counts as up when', fields: [connection] }
  ],
  defaults: { ...baseDefaults, connection: 'established' },
  schema: z.object({
    ...baseShape,
    url: z.string().trim().regex(options.pattern, options.error),
    connection: connectionShape
  })
});

export const MONITOR_CONFIGS: Record<MonitorType, MonitorConfig<MonitorOutput>> = {
  http,
  tcp,
  mongodb: database({
    label: 'MongoDB',
    icon: Database,
    name: 'Orders database',
    placeholder: 'mongodb://user:password@host:27017/db',
    pattern: /^mongodb(\+srv)?:\/\/\S+$/,
    error: 'Enter a connection string that starts with mongodb:// or mongodb+srv://.'
  }),
  redis: database({
    label: 'Redis',
    icon: Zap,
    name: 'Session cache',
    placeholder: 'redis://user:password@host:6379',
    pattern: /^rediss?:\/\/\S+$/,
    error: 'Enter a connection string that starts with redis:// or rediss://.'
  })
};

export const MONITOR_TYPES = Object.keys(MONITOR_CONFIGS) as MonitorType[];

export const isMonitorType = (value: string | undefined): value is MonitorType => value !== undefined && value in MONITOR_CONFIGS;

const isText = (item: unknown): item is string | number => typeof item === 'string' || typeof item === 'number';
const text = (value: string | number | null, fallback = '') => (value === null ? fallback : String(value));

/** Saved settings back to what the inputs hold. */
export const toFormValues = (monitor: MonitorSettings): FormInput => ({
  name: monitor.name,
  url: monitor.url,
  port: text(monitor.port),
  notificationId: text(monitor.notifications?.id ?? null),
  frequency: String(monitor.frequency),
  alertThreshold: String(monitor.alertThreshold),
  active: monitor.active,
  method: (monitor.method || 'GET').toUpperCase(),
  headers: text(monitor.headers),
  body: text(monitor.body),
  httpAuthMethod: monitor.httpAuthMethod || 'none',
  basicAuthUser: text(monitor.basicAuthUser),
  basicAuthPass: text(monitor.basicAuthPass),
  bearerToken: text(monitor.bearerToken),
  // Older versions saved TCP timeouts in milliseconds.
  timeout: text(monitor.timeout && monitor.timeout >= 1000 ? Math.ceil(monitor.timeout / 1000) : monitor.timeout, '10'),
  redirects: text(monitor.redirects, '0'),
  responseTime: text(monitor.responseTime, '2000'),
  statusCode: parseList(monitor.statusCode, isText).join(', '),
  contentType: parseList(monitor.contentType, isText).join(', '),
  // Older versions saved a misspelled "established".
  connection: monitor.connection === 'refused' ? 'refused' : 'established'
});
