import { AttemptLimit } from '../auth/attemptLimit.js';
import { createLiveToken } from '../auth/tokens.js';
import { type ContactGroup, type Heartbeat, type Monitor, type SslMonitor, User } from '../db/models.js';
import { parseInput, unauthenticated } from '../errors.js';
import { subscribeToUser } from '../monitoring/liveUpdates.js';
import * as contactGroups from '../services/contactGroups.js';
import * as history from '../services/history.js';
import * as monitors from '../services/monitors.js';
import * as sslMonitors from '../services/sslMonitors.js';
import * as statusPages from '../services/statusPages.js';
import * as users from '../services/users.js';
import { registration } from '../validation.js';
import { createLiveContext, type Context, requireUser } from './context.js';

const MINUTE = 60_000;
const loginLimit = new AttemptLimit(10, 15 * MINUTE);
// The site forwards requests, so many visitors can share one address here.
const registerLimit = new AttemptLimit(60, 60 * MINUTE);
const testAlertLimit = new AttemptLimit(5, 10 * MINUTE);

type Args = Record<string, unknown>;
type Resolver<A, R = unknown> = (parent: unknown, args: A, context: Context) => R;

/** A resolver that needs a logged-in user and receives that user's id. */
const forUser =
  <A = Args>(run: (userId: number, args: A) => unknown): Resolver<A> =>
  (_parent, args, context) =>
    run(requireUser(context).id, args);

const toUser = ({ id, username, email, createdAt }: User) => ({
  id,
  username,
  email,
  createdAt: createdAt.toISOString()
});

async function startSession(user: User, context: Context) {
  context.logIn({ id: user.id, username: user.username, email: user.email });
  return { user: toUser(user), notifications: await contactGroups.listContactGroups(user.id) };
}

/** The first version sent dates as quoted JSON, and the site parses them that way. */
const quotedDate = (date: Date | null | undefined) => (date ? JSON.stringify(date) : null);
const heartbeatFields = { timestamp: ({ timestamp }: Heartbeat) => quotedDate(timestamp) };

const contactGroupOf = async (
  { notificationId, userId }: Pick<Monitor, 'notificationId' | 'userId'>,
  _args: unknown,
  { loaders }: Context
): Promise<ContactGroup | null> => {
  const group = await loaders.contactGroup.load(notificationId);
  return group?.userId === userId ? group : null;
};

const monitorList = async (userId: number) => ({ userId, monitors: await monitors.listMonitors(userId) });
const sslMonitorList = async (userId: number) => ({
  userId,
  sslMonitors: await sslMonitors.listSslMonitors(userId)
});

export const resolvers = {
  Query: {
    checkCurrentUser: async (_parent: unknown, _args: unknown, context: Context) => {
      const user = await User.findByPk(requireUser(context).id);
      if (!user) {
        throw unauthenticated();
      }
      return { user: toUser(user), notifications: await contactGroups.listContactGroups(user.id) };
    },
    subscriptionToken: forUser((userId) => createLiveToken(userId)),
    getUserNotificationGroups: forUser(async (userId) => ({
      notifications: await contactGroups.listContactGroups(userId)
    })),
    getUserMonitors: forUser(monitorList),
    getSingleMonitor: forUser<{ monitorId: string }>(async (userId, { monitorId }) => ({
      userId,
      monitors: [await monitors.getMonitor(userId, Number(monitorId) || 0)]
    })),
    autoRefresh: forUser<{ refresh: boolean }>((_userId, { refresh }) => ({ refresh })),
    getHeartbeats: forUser<{ monitorId: string; duration: string; limit?: number; offset?: number }>(
      async (userId, { monitorId, duration, limit, offset }) =>
        history.getHeartbeatPage(
          await monitors.getMonitor(userId, Number(monitorId) || 0),
          Number(duration),
          limit ?? undefined,
          offset ?? undefined
        )
    ),
    getMonitorStats: forUser<{ monitorId: number; hours: number }>(async (userId, { monitorId, hours }) =>
      history.getStats(await monitors.getMonitor(userId, monitorId), hours)
    ),
    getIncidents: forUser<{ monitorId: number; hours: number }>(async (userId, { monitorId, hours }) =>
      history.getIncidents(await monitors.getMonitor(userId, monitorId), hours)
    ),
    getUserSSLMonitors: forUser(sslMonitorList),
    getSingleSSLMonitor: forUser<{ monitorId: string }>(async (userId, { monitorId }) => ({
      userId,
      sslMonitors: [await sslMonitors.getSslMonitor(userId, Number(monitorId) || 0)]
    })),
    getStatusPage: forUser((userId) => statusPages.getStatusPage(userId)),
    getPublicStatusPage: (_parent: unknown, { slug }: { slug: string }) => statusPages.getPublicStatusPage(slug)
  },

  Mutation: {
    loginUser: async (_parent: unknown, args: { username: string; password: string }, context: Context) => {
      const key = `${context.ip}:${args.username.toLowerCase()}`;
      loginLimit.use(key);
      const user = await users.findUserForLogin(args.username, args.password);
      loginLimit.clear(key);
      return startSession(user, context);
    },
    registerUser: async (_parent: unknown, args: { user: unknown }, context: Context) => {
      const input = parseInput(registration, args.user);
      registerLimit.use(context.ip);
      return startSession(await users.registerUser(input), context);
    },
    logout: (_parent: unknown, _args: unknown, context: Context) => {
      context.logOut();
      return { message: 'Logged out' };
    },

    createNotificationGroup: forUser<{ group: unknown }>(async (userId, { group }) => ({
      notifications: [await contactGroups.createContactGroup(userId, group)]
    })),
    updateNotificationGroup: forUser<{ notificationId: string; group: unknown }>(
      async (userId, { notificationId, group }) => ({
        notifications: [await contactGroups.updateContactGroup(userId, Number(notificationId) || 0, group)]
      })
    ),
    deleteNotificationGroup: forUser<{ notificationId: string }>(async (userId, { notificationId }) => {
      await contactGroups.deleteContactGroup(userId, Number(notificationId) || 0);
      return { id: notificationId };
    }),
    sendTestNotification: forUser<{ notificationId: number }>((userId, { notificationId }) => {
      testAlertLimit.use(String(userId));
      return contactGroups.sendTestAlert(userId, notificationId);
    }),

    createMonitor: forUser<{ monitor: { type: string } }>(async (userId, { monitor }) => ({
      userId,
      monitors: [await monitors.createMonitor(userId, monitor)]
    })),
    updateMonitor: forUser<{ monitorId: string; monitor: object }>(async (userId, { monitorId, monitor }) => {
      await monitors.updateMonitor(userId, Number(monitorId) || 0, monitor);
      return monitorList(userId);
    }),
    toggleMonitor: forUser<{ monitor: { monitorId: number; active: boolean } }>(async (userId, { monitor }) => {
      await monitors.toggleMonitor(userId, monitor.monitorId, monitor.active);
      return monitorList(userId);
    }),
    deleteMonitor: forUser<{ monitorId: string }>(async (userId, { monitorId }) => {
      await monitors.deleteMonitor(userId, Number(monitorId) || 0);
      return { id: monitorId };
    }),

    createSSLMonitor: forUser<{ monitor: unknown }>(async (userId, { monitor }) => ({
      userId,
      sslMonitors: [await sslMonitors.createSslMonitor(userId, monitor)]
    })),
    updateSSLMonitor: forUser<{ monitorId: number; monitor: unknown }>(async (userId, { monitorId, monitor }) => {
      await sslMonitors.updateSslMonitor(userId, monitorId, monitor);
      return sslMonitorList(userId);
    }),
    toggleSSLMonitor: forUser<{ monitor: { monitorId: number; active: boolean } }>(async (userId, { monitor }) => {
      await sslMonitors.toggleSslMonitor(userId, monitor.monitorId, monitor.active);
      return sslMonitorList(userId);
    }),
    deleteSSLMonitor: forUser<{ monitorId: number }>(async (userId, { monitorId }) => {
      await sslMonitors.deleteSslMonitor(userId, monitorId);
      return { id: monitorId };
    }),

    saveStatusPage: forUser<{ page: unknown }>((userId, { page }) => statusPages.saveStatusPage(userId, page))
  },

  Subscription: {
    monitorsUpdated: {
      subscribe: (_parent: unknown, _args: unknown, { liveUserId }: Context) => {
        if (!liveUserId) {
          throw unauthenticated();
        }
        return subscribeToUser(liveUserId);
      },
      resolve: ({ userId }: { userId: number }, _args: unknown, context: Context) => {
        // One live connection sends many updates, so each one needs fresh look-ups.
        context.loaders = createLiveContext(userId).loaders;
        return monitorList(userId);
      }
    }
  },

  MonitorResult: {
    lastChanged: ({ lastChanged }: Monitor) => quotedDate(lastChanged),
    responseTime: ({ responseTime }: Monitor) =>
      Number.parseInt(String(responseTime ?? '').replaceAll('"', ''), 10) || null,
    notifications: contactGroupOf,
    uptime: async (monitor: Monitor, _args: unknown, { loaders }: Context) =>
      (await loaders.summary.load(monitor)).uptime,
    heartbeats: async (monitor: Monitor, _args: unknown, { loaders }: Context) =>
      (await loaders.summary.load(monitor)).recent
  },
  SSLMonitorResult: {
    reason: ({ info }: SslMonitor) => {
      try {
        return info ? ((JSON.parse(info) as { reason?: string }).reason ?? null) : null;
      } catch {
        return null;
      }
    },
    notifications: contactGroupOf
  },
  HeartBeat: heartbeatFields,
  HeartBeatResponse: heartbeatFields
};
