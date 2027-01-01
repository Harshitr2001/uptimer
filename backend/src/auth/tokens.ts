import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import type { SessionUser } from '../types.js';

const LIVE_UPDATES = 'live-updates';

type Payload = SessionUser & { aud?: string };

function read(token: unknown): Payload | null {
  if (typeof token !== 'string') {
    return null;
  }
  try {
    return jwt.verify(token, config.JWT_TOKEN) as Payload;
  } catch {
    return null;
  }
}

export const createSessionToken = ({ id, username, email }: SessionUser) =>
  jwt.sign({ id, username, email }, config.JWT_TOKEN, { expiresIn: '7d' });

export function readSessionToken(token: unknown): SessionUser | null {
  const payload = read(token);
  return payload && !payload.aud ? { id: payload.id, username: payload.username, email: payload.email } : null;
}

/** The live connection goes straight to the API, where Safari sends no cookie, so it uses this short-lived token. */
export const createLiveToken = (userId: number) =>
  jwt.sign({ id: userId }, config.JWT_TOKEN, { audience: LIVE_UPDATES, expiresIn: '1m' });

export function readLiveToken(token: unknown): number | null {
  const payload = read(token);
  return payload?.aud === LIVE_UPDATES ? payload.id : null;
}
