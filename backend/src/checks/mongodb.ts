import dns from 'node:dns/promises';
import { MongoClient } from 'mongodb';
import type { Monitor } from '../db/models.js';
import { errorMessage } from '../errors.js';
import { assertPublicHosts } from './network.js';
import { checkConnection, timeoutMs } from './settings.js';

async function ping(url: string, timeout: number): Promise<void> {
  const client = new MongoClient(url, {
    serverSelectionTimeoutMS: timeout,
    connectTimeoutMS: timeout,
    socketTimeoutMS: timeout
  });
  try {
    const { srvHost, hosts } = client.options;
    const names = srvHost
      ? (await dns.resolveSrv(`_mongodb._tcp.${srvHost}`)).map(({ name }) => name)
      : hosts.flatMap(({ host }) => (host ? [host] : []));
    await assertPublicHosts(names);
    await client.db().command({ ping: 1 });
  } finally {
    await client.close();
  }
}

export const checkMongoDb = (monitor: Monitor) =>
  checkConnection({
    monitor,
    open: () => ping(monitor.url, timeoutMs(monitor)),
    successMessage: 'MongoDB answered the ping',
    describeError: errorMessage
  });
