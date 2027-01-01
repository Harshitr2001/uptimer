import { describe, expect, test } from 'vitest';
import type { BaseOutput, FormInput, MonitorConfig } from '@/features/monitor-form/fields';
import { MONITOR_CONFIGS, MONITOR_TYPES, toFormValues } from '@/features/monitors/config';
import { SSL_CONFIG } from '@/features/ssl/config';
import type { MonitorSettings } from '@/graphql/monitors';

const check = <T extends BaseOutput>(config: MonitorConfig<T>, values: FormInput) => {
  const result = config.schema.safeParse({ ...config.defaults, name: 'Shop', notificationId: '3', ...values });
  return {
    data: result.data,
    errors: Object.fromEntries((result.error?.issues ?? []).map((issue) => [String(issue.path[0]), issue.message]))
  };
};
const { http, tcp, mongodb, redis } = MONITOR_CONFIGS;

describe('every config', () => {
  test.each([...MONITOR_TYPES.map((type) => [type, MONITOR_CONFIGS[type]] as const), ['ssl', SSL_CONFIG] as const])(
    '%s has a default for each field and reports an empty form',
    (_, config) => {
      const names = config.sections.flatMap((section) => section.fields.map((field) => field.name));
      expect(Object.keys(config.defaults)).toEqual(expect.arrayContaining(names));
      const result = config.schema.safeParse(config.defaults);
      expect(result.error?.issues.map((issue) => issue.path[0])).toEqual(expect.arrayContaining(['name', 'url', 'notificationId']));
    }
  );
});

describe('http', () => {
  test('turns text into what the API expects', () => {
    const { data } = check(http, { url: 'https://shop.example', statusCode: '200, 201', contentType: 'text/html, application/json' });
    expect(data).toMatchObject({
      notificationId: 3,
      frequency: 60,
      alertThreshold: 1,
      timeout: 10,
      responseTime: '2000',
      statusCode: '[200,201]',
      contentType: '["text/html","application/json"]'
    });
  });

  test('empty status codes mean 200', () => {
    expect(check(http, { url: 'https://shop.example', statusCode: ' ' }).data?.statusCode).toBe('[200]');
  });

  test.each([
    [{ url: 'shop.example' }, 'url'],
    [{ url: 'ftp://shop.example' }, 'url'],
    [{ statusCode: '200, ok' }, 'statusCode'],
    [{ contentType: 'json' }, 'contentType'],
    [{ headers: '["a"]' }, 'headers'],
    [{ headers: '{"a": 1}' }, 'headers'],
    [{ method: 'POST', body: '{oops' }, 'body'],
    [{ timeout: '61' }, 'timeout'],
    [{ alertThreshold: '-1' }, 'alertThreshold'],
    [{ httpAuthMethod: 'token' }, 'bearerToken']
  ])('%j is reported at %s', (values, field) => {
    expect(check(http, { url: 'https://shop.example', ...values }).errors).toHaveProperty(field);
  });

  test('shows login errors together with the other errors', () => {
    const { errors } = check(http, { url: '', httpAuthMethod: 'basic' });
    expect(Object.keys(errors).sort()).toEqual(['basicAuthPass', 'basicAuthUser', 'url']);
  });

  test('does not save fields that are hidden', () => {
    const { data } = check(http, {
      url: 'https://shop.example',
      method: 'GET',
      body: '{broken',
      httpAuthMethod: 'token',
      bearerToken: 'abc',
      basicAuthPass: 'old'
    });
    expect(data).toMatchObject({ body: '', bearerToken: 'abc', basicAuthPass: '' });
  });
});

describe('tcp', () => {
  test('needs a host without a protocol, and the port in its own field', () => {
    expect(check(tcp, { url: 'https://mail.example', port: '25' }).errors).toHaveProperty('url');
    expect(check(tcp, { url: 'mail.example:25', port: '25' }).errors).toHaveProperty('url');
    expect(check(tcp, { url: 'mail.example', port: '70000' }).errors).toHaveProperty('port');
    expect(check(tcp, { url: 'mail.example', port: '25' }).data).toMatchObject({ port: 25, connection: 'established' });
    expect(check(tcp, { url: '::1', port: '25' }).errors).toEqual({});
  });
});

test('databases check their protocol', () => {
  expect(check(mongodb, { url: 'redis://cache' }).errors).toHaveProperty('url');
  expect(check(mongodb, { url: 'mongodb+srv://db.example/orders' }).errors).toEqual({});
  expect(check(redis, { url: 'rediss://cache.example:6379' }).errors).toEqual({});
});

test('SSL keeps only the host', () => {
  expect(check(SSL_CONFIG, { url: 'https://shop.example/cart?a=1' }).data?.url).toBe('https://shop.example');
  expect(check(SSL_CONFIG, { url: 'http://shop.example' }).errors).toHaveProperty('url');
});

describe('saved monitors', () => {
  const saved: MonitorSettings = {
    id: 1,
    name: 'Mail server',
    active: false,
    status: 0,
    frequency: 60,
    url: 'mail.example',
    type: 'tcp',
    alertThreshold: 2,
    method: null,
    headers: null,
    body: null,
    httpAuthMethod: null,
    basicAuthUser: null,
    basicAuthPass: null,
    bearerToken: null,
    timeout: 3000,
    redirects: null,
    responseTime: 1500,
    statusCode: null,
    contentType: null,
    connection: 'estbalished',
    port: 25,
    notifications: { id: '4' }
  };

  test('old values are repaired', () => {
    expect(toFormValues(saved)).toMatchObject({ timeout: '3', connection: 'established', notificationId: '4', port: '25' });
  });

  test('lists become text and survive a round trip', () => {
    const values = toFormValues({
      ...saved,
      type: 'http',
      url: 'https://shop.example',
      method: 'get',
      statusCode: '[200,204]',
      contentType: '["text/html"]'
    });
    expect(values).toMatchObject({ method: 'GET', statusCode: '200, 204', contentType: 'text/html' });
    expect(http.schema.safeParse(values).data).toMatchObject({ statusCode: '[200,204]', contentType: '["text/html"]', active: false });
  });
});
