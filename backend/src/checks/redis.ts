import { createClient } from 'redis';
import type { Monitor } from '../db/models.js';
import { errorMessage } from '../errors.js';
import { assertPublicHosts } from './network.js';
import { checkConnection, timeoutMs } from './settings.js';

async function ping(url: string, timeout: number): Promise<void> {
  await assertPublicHosts([new URL(url).hostname]);
  const client = createClient({
    url,
    socket: { connectTimeout: timeout, socketTimeout: timeout, reconnectStrategy: false }
  });
  // Without a listener the client would throw outside this function.
  client.on('error', () => undefined);
  try {
    await client.connect();
    await client.ping();
  } finally {
    if (client.isOpen) {
      client.destroy();
    }
  }
}

export const checkRedis = (monitor: Monitor) =>
  checkConnection({
    monitor,
    open: () => ping(monitor.url, timeoutMs(monitor)),
    successMessage: 'Redis answered the ping',
    describeError: errorMessage
  });
