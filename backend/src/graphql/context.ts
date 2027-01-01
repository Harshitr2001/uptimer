import DataLoader from 'dataloader';
import type { Request } from 'express';
import { createSessionToken, readSessionToken } from '../auth/tokens.js';
import { ContactGroup, type Monitor } from '../db/models.js';
import { unauthenticated } from '../errors.js';
import { type MonitorSummary, summarise } from '../services/history.js';
import type { SessionUser } from '../types.js';

/** Collects the look-ups of one request, so a list of monitors needs a few queries instead of a few per monitor. */
function createLoaders() {
  return {
    summary: new DataLoader<Monitor, MonitorSummary>(summarise),
    contactGroup: new DataLoader<number, ContactGroup | null>(async (ids) => {
      const groups = await ContactGroup.findAll({ where: { id: [...ids] } });
      const byId = new Map(groups.map((group) => [group.id, group]));
      return ids.map((id) => byId.get(id) ?? null);
    })
  };
}

export interface Context {
  loaders: ReturnType<typeof createLoaders>;
  ip: string;
  user: SessionUser | null;
  /** Set for a live connection only. It can receive updates and nothing else. */
  liveUserId: number | null;
  logIn: (user: SessionUser) => void;
  logOut: () => void;
}

export const createRequestContext = (req: Request): Context => ({
  loaders: createLoaders(),
  ip: req.ip ?? '',
  user: readSessionToken((req.session as { jwt?: unknown } | null)?.jwt),
  liveUserId: null,
  logIn: (user) => {
    req.session = { jwt: createSessionToken(user) };
  },
  logOut: () => {
    req.session = null;
  }
});

export const createLiveContext = (liveUserId: number | null): Context => ({
  loaders: createLoaders(),
  ip: '',
  user: null,
  liveUserId,
  logIn: () => undefined,
  logOut: () => undefined
});

export function requireUser({ user }: Context): SessionUser {
  if (!user) {
    throw unauthenticated();
  }
  return user;
}
