import type { Monitor } from '../db/models.js';
import type { CheckResult } from '../types.js';

const DEFAULT_TIMEOUT_SECONDS = 10;
const MAX_TIMEOUT_SECONDS = 60;

/** Reads a saved list, either JSON (`["200"]`) or comma separated. */
export function parseList(value: string | null | undefined): string[] {
  if (!value) {
    return [];
  }
  let items: unknown = value;
  try {
    items = JSON.parse(value);
  } catch {
    // Plain text.
  }
  const list = Array.isArray(items) ? items : String(items).split(',');
  return list.map((item) => String(item).trim()).filter(Boolean);
}

/** Timeouts are in seconds, but the first version saved TCP ones in milliseconds. */
export function timeoutMs({ timeout }: Pick<Monitor, 'timeout'>): number {
  const seconds = timeout >= 1000 ? timeout / 1000 : timeout || DEFAULT_TIMEOUT_SECONDS;
  return Math.min(seconds, MAX_TIMEOUT_SECONDS) * 1000;
}

export function maxResponseTime({ responseTime }: Pick<Monitor, 'responseTime'>): number {
  return Number.parseInt(String(responseTime ?? '').replaceAll('"', ''), 10) || 0;
}

/** Anything but an explicit "refused" means established. The first version saved a misspelt default. */
export const expectedConnection = (connection: string | null | undefined): 'established' | 'refused' =>
  connection === 'refused' ? 'refused' : 'established';

interface ConnectionAttempt {
  monitor: Pick<Monitor, 'connection' | 'responseTime'>;
  open: () => Promise<void>;
  successMessage: string;
  describeError: (error: unknown) => string;
}

/** Shared by TCP, MongoDB and Redis: try to connect, then compare with what the monitor expects. */
export async function checkConnection(attempt: ConnectionAttempt): Promise<CheckResult> {
  const startedAt = performance.now();
  let connection: 'established' | 'refused' = 'established';
  let message = attempt.successMessage;
  try {
    await attempt.open();
  } catch (error) {
    connection = 'refused';
    message = attempt.describeError(error);
  }
  const responseTime = Math.round(performance.now() - startedAt);
  const expected = expectedConnection(attempt.monitor.connection);
  const limit = maxResponseTime(attempt.monitor);
  if (connection !== expected) {
    return {
      up: false,
      code: 0,
      message: connection === 'refused' ? message : 'Connected, but the connection should be refused',
      responseTime,
      connection
    };
  }
  if (connection === 'established' && limit && responseTime > limit) {
    return { up: false, code: 200, message: `Took ${responseTime} ms, the limit is ${limit} ms`, responseTime, connection };
  }
  return { up: true, code: 200, message: connection === 'refused' ? 'Refused, as expected' : message, responseTime, connection };
}
