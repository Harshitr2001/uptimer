import { ApolloClient, ApolloLink } from '@apollo/client';
import { ApolloProvider } from '@apollo/client/react';
import { render } from '@testing-library/react';
import { buildSchema, execute, GraphQLError } from 'graphql';
import type { ReactNode } from 'react';
import { from } from 'rxjs';
import { Toaster } from 'sonner';
import { SessionGuard } from '@/features/auth/session';
import type { ContactGroup } from '@/graphql/contacts';
import type { MonitorSettings, RecentCheck } from '@/graphql/monitors';
import type { PublicStatusPage, StatusPage } from '@/graphql/statusPage';
import { createCache, sessionLink } from '@/lib/apollo';
import { typeDefs } from '../../../backend/src/graphql/schema';

// The server's own schema, so an API change that breaks the site fails here.
export const schema = buildSchema(typeDefs);

const fail = (code: string, message: string): never => {
  throw new GraphQLError(message, { extensions: { code } });
};

const time = (minutesAgo: number) => JSON.stringify(new Date(Date.UTC(2026, 4, 4, 12) - minutesAgo * 60_000).toISOString());

export const makeChecks = (statuses: (0 | 1)[]): RecentCheck[] =>
  statuses.map((status, index) => ({
    id: String(100 - index),
    status,
    message: status === 1 ? 'Expected status 200, got 503' : '200 OK',
    timestamp: time(index),
    responseTime: 100 + index
  }));

type StoredMonitor = Partial<MonitorSettings> & { uptime: number | null; lastChanged: string | null; heartbeats: RecentCheck[] };

export const makeMonitor = (values: Partial<StoredMonitor>): StoredMonitor => ({
  name: 'Shop website',
  active: true,
  status: 0,
  frequency: 60,
  url: 'https://shop.example',
  type: 'http',
  alertThreshold: 1,
  uptime: 100,
  lastChanged: null,
  heartbeats: makeChecks([0, 0, 0]),
  notifications: { id: '1' },
  ...values
});

/** A small server in memory. It runs the real operations against the real schema. */
export class MockApi {
  signedIn = true;
  monitors: StoredMonitor[] = [
    makeMonitor({ id: 1 }),
    makeMonitor({ id: 2, name: 'Mail server', type: 'tcp', url: 'mail.example', port: 587, status: 1, uptime: 94, heartbeats: makeChecks([1, 1, 0]) }),
    makeMonitor({ id: 3, name: 'Session cache', type: 'redis', url: 'redis://app:secret@cache.example', active: false })
  ];
  groups: (ContactGroup & { userId: number })[] = [
    { id: '1', userId: 1, groupName: 'On-call team', emails: '["oncall@example.com"]', slack: '[]' }
  ];
  statusPage: StatusPage | null = null;
  publicPages: Record<string, PublicStatusPage> = {};
  testResult = { sent: 1, failed: 0 };
  /** Inputs of the mutations, newest last. */
  calls: { name: string; input: unknown }[] = [];

  private user = { id: 1, username: 'Robin', email: 'robin@example.com' };

  private session() {
    if (!this.signedIn) fail('UNAUTHENTICATED', 'Please log in again.');
  }

  private record(name: string, input: unknown) {
    this.calls.push({ name, input });
  }

  private monitor(id: string | number) {
    return this.monitors.find((monitor) => monitor.id === Number(id)) ?? fail('NOT_FOUND', 'This monitor does not exist.');
  }

  readonly root = {
    checkCurrentUser: () => {
      this.session();
      return { user: this.user };
    },
    loginUser: ({ password }: { password: string }) => {
      if (password !== 'right') fail('UNAUTHENTICATED', 'The username or password is wrong.');
      this.signedIn = true;
      return { user: this.user, notifications: [] };
    },
    getUserMonitors: () => {
      this.session();
      return { monitors: this.monitors };
    },
    getSingleMonitor: ({ monitorId }: { monitorId: string }) => ({ monitors: [this.monitor(monitorId)] }),
    createMonitor: ({ monitor }: { monitor: object }) => {
      this.record('createMonitor', monitor);
      const created = makeMonitor({ ...monitor, id: 50, heartbeats: [], uptime: null });
      this.monitors = [created, ...this.monitors];
      return { monitors: [created] };
    },
    updateMonitor: ({ monitorId, monitor }: { monitorId: string; monitor: object }) => {
      this.record('updateMonitor', monitor);
      Object.assign(this.monitor(monitorId), monitor);
      return { monitors: this.monitors };
    },
    toggleMonitor: ({ monitor }: { monitor: { monitorId: number; active: boolean } }) => {
      this.monitor(monitor.monitorId).active = monitor.active;
      return { monitors: this.monitors };
    },
    deleteMonitor: ({ monitorId }: { monitorId: string }) => {
      this.monitors = this.monitors.filter((monitor) => monitor.id !== Number(monitorId));
      return { id: monitorId };
    },
    getMonitorStats: () => ({
      uptime: 97.5,
      averageResponseTime: 120,
      latestResponseTime: 1500,
      checks: 40,
      failures: 1,
      points: [
        { time: '2026-05-04T10:00:00.000Z', responseTime: 110, failures: 0 },
        { time: '2026-05-04T11:00:00.000Z', responseTime: null, failures: 1 },
        { time: '2026-05-04T12:00:00.000Z', responseTime: 130, failures: 0 }
      ]
    }),
    getIncidents: () => [
      { startedAt: '2026-05-04T11:00:00.000Z', endedAt: '2026-05-04T11:05:30.000Z', checks: 5, message: 'Expected status 200, got 503' }
    ],
    getHeartbeats: ({ limit, offset }: { limit: number; offset: number }) => {
      const all = Array.from({ length: 23 }, (_, index) => ({
        ...makeChecks([0])[0],
        id: String(500 - index),
        code: 200,
        resHeaders: '{"content-type":"text/html"}',
        resBody: `Body of check ${500 - index}`
      }));
      return { heartbeats: all.slice(offset, offset + limit), total: all.length };
    },
    getUserNotificationGroups: () => ({ notifications: this.groups }),
    createNotificationGroup: ({ group }: { group: Omit<ContactGroup, 'id'> & { userId: number } }) => {
      this.record('createNotificationGroup', group);
      this.groups = [...this.groups, { ...group, id: '9' }];
      return { notifications: this.groups.slice(-1) };
    },
    deleteNotificationGroup: () => fail('BAD_USER_INPUT', 'Shop website still uses this group.'),
    sendTestNotification: () => this.testResult,
    getStatusPage: () => this.statusPage,
    saveStatusPage: ({ page }: { page: StatusPage }) => {
      this.record('saveStatusPage', page);
      return (this.statusPage = page);
    },
    getPublicStatusPage: ({ slug }: { slug: string }) => this.publicPages[slug] ?? null
  };

  lastCall(name: string) {
    return this.calls.findLast((call) => call.name === name)?.input;
  }

  private link = new ApolloLink(({ query, variables, operationName }) =>
    from(Promise.resolve(execute({ schema, document: query, rootValue: this.root, variableValues: variables, operationName })))
  );

  render(children: ReactNode, { guard = true } = {}) {
    const client = new ApolloClient({
      cache: createCache(),
      link: ApolloLink.from([sessionLink, this.link])
    });
    return render(
      <ApolloProvider client={client}>
        {guard ? <SessionGuard>{children}</SessionGuard> : children}
        <Toaster />
      </ApolloProvider>
    );
  }
}
