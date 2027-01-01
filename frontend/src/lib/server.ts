import { useSyncExternalStore } from 'react';

export const SERVER_URL = process.env.NEXT_PUBLIC_HTTP_SERVER_URL || 'http://localhost:5000';

const START_TIMEOUT = 60_000;
const SLOW_AFTER = 3_000;
/** An idle server sleeps after about 15 minutes, so older answers say nothing. */
const STILL_AWAKE = 10 * 60_000;

type Listener = () => void;

const listeners = new Set<Listener>();
let slow = false;
let ready: Promise<void> | undefined;
let askedAt = 0;

const setSlow = (value: boolean) => {
  slow = value;
  listeners.forEach((listener) => listener());
};

/**
 * A sleeping server can take longer to start than the /graphql proxy is willing to wait.
 * This wakes it directly, and requests wait for it. A failure here is ignored, because
 * the request itself then reports the problem.
 */
async function wake(): Promise<void> {
  const slowTimer = setTimeout(() => setSlow(true), SLOW_AFTER);
  try {
    await fetch(`${SERVER_URL}/health`, {
      mode: 'no-cors',
      cache: 'no-store',
      signal: AbortSignal.timeout(START_TIMEOUT)
    });
  } catch {
    ready = undefined; // Ignored, see above. The next request tries again.
  } finally {
    clearTimeout(slowTimer);
    setSlow(false);
  }
}

export const serverReady = (): Promise<void> => {
  if (!ready || Date.now() - askedAt > STILL_AWAKE) {
    askedAt = Date.now();
    ready = wake();
  }
  return ready;
};

/** True while the server is starting and it is taking long enough to tell the visitor. */
export const useServerStarting = (): boolean =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => slow,
    () => false
  );
