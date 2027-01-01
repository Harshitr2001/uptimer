import { once } from 'node:events';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

let server: http.Server;
let url: string;
const requests: { headers: http.IncomingHttpHeaders; body: Record<string, unknown> }[] = [];

beforeAll(async () => {
  server = http.createServer(async (request, response) => {
    let text = '';
    for await (const chunk of request) {
      text += chunk;
    }
    requests.push({ headers: request.headers, body: JSON.parse(text) });
    response.end('{}');
  });
  await once(server.listen(0), 'listening');
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
  vi.stubEnv('SENDER_EMAIL', 'alerts@example.com');
  vi.stubEnv('RESEND_API_KEY', 'test-key');
  vi.stubEnv('RESEND_API_URL', url);
  vi.resetModules();
});

afterAll(() => {
  vi.unstubAllEnvs();
  server.close();
});

describe('notifyGroup', () => {
  it('sends to every address and channel, and counts failures', async () => {
    const { notifyGroup } = await import('../src/notifications/index.js');
    const slack = [
      { name: 'ops', webhookUrl: url, memberIds: 'U1' },
      { name: 'gone', webhookUrl: 'http://127.0.0.1:1/' }
    ];
    const result = await notifyGroup(
      { id: 1, emails: '["a@example.com","b@example.com"]', slack: JSON.stringify(slack) },
      { event: 'down', name: 'Shop', detail: 'Expected status 200, got 503' }
    );
    expect(result).toEqual({ sent: 3, failed: 1 });
    const emails = requests.filter(({ body }) => body.to);
    expect(emails.map(({ body }) => body.to).sort()).toEqual(['a@example.com', 'b@example.com']);
    expect(emails[0]).toMatchObject({
      headers: { authorization: 'Bearer test-key' },
      body: { from: 'Uptimer <alerts@example.com>', subject: 'Shop is down' }
    });
    expect(requests.find(({ body }) => !body.to)?.body.text).toContain('<@U1> :red_circle: *Shop is down*');
  });
});
