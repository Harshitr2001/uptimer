import net from 'node:net';
import type { Monitor } from '../db/models.js';
import { errorMessage } from '../errors.js';
import { assertPublicLiteral, guardedLookup } from './network.js';
import { checkConnection, timeoutMs } from './settings.js';

function openSocket(host: string, port: number, timeout: number): Promise<void> {
  return new Promise((resolve, reject) => {
    assertPublicLiteral(host);
    const socket = net.connect({ host, port, lookup: guardedLookup });
    // A timer, because the socket's own timeout does not cover the name lookup.
    const timer = setTimeout(
      () => socket.destroy(new Error(`No answer within ${timeout / 1000} seconds`)),
      timeout
    );
    socket.once('connect', () => {
      resolve();
      socket.destroy();
    });
    socket.once('error', reject);
    socket.once('close', () => clearTimeout(timer));
  });
}

export const checkTcp = (monitor: Monitor) =>
  checkConnection({
    monitor,
    open: () => openSocket(monitor.url, monitor.port ?? 80, timeoutMs(monitor)),
    successMessage: 'Port is open',
    describeError: errorMessage
  });
