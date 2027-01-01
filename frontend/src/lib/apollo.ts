import { ApolloClient, ApolloLink, HttpLink, InMemoryCache } from '@apollo/client';
import { SetContextLink } from '@apollo/client/link/context';
import { ErrorLink } from '@apollo/client/link/error';
import { GraphQLWsLink } from '@apollo/client/link/subscriptions';
import { OperationTypeNode } from 'graphql';
import { createClient } from 'graphql-ws';
import { CURRENT_USER, SUBSCRIPTION_TOKEN } from '@/graphql/auth';
import { errorCode } from './errors';
import { serverReady } from './server';

const WS_URL = (process.env.NEXT_PUBLIC_WS_SERVER_URL || 'ws://localhost:5000').replace(/^http/, 'ws');

/** Every monitor type counts its checks from 1, so a check ID alone is not a safe cache key. */
const CHECK_POLICY = { keyFields: false } as const;

export const createCache = () =>
  new InMemoryCache({
    typePolicies: {
      MonitorResult: { fields: { heartbeats: { merge: false } } },
      MonitorResponse: { merge: true, fields: { monitors: { merge: false } } },
      SSLMonitorResponse: { merge: true, fields: { sslMonitors: { merge: false } } },
      HeartBeatResponse: CHECK_POLICY,
      HeartBeat: CHECK_POLICY
    }
  });

/** An expired session clears the current user, and SessionGuard then asks for a new login. */
export const sessionLink = new ErrorLink(({ error, operation }) => {
  if (errorCode(error) === 'UNAUTHENTICATED' && operation.operationName !== 'LoginUser') {
    operation.client.writeQuery({ query: CURRENT_USER, data: { checkCurrentUser: null } });
  }
});

// Proxied to the server by the rewrite in next.config.ts.
const httpLink = ApolloLink.from([
  sessionLink,
  new SetContextLink(async () => {
    await serverReady();
    return {};
  }),
  new HttpLink({ uri: '/graphql', credentials: 'same-origin' })
]);

export function createApolloClient(): ApolloClient {
  const wsLink = new GraphQLWsLink(
    createClient({
      url: `${WS_URL}/graphql`,
      retryAttempts: 20,
      shouldRetry: () => true,
      // The login cookie belongs to this site, so the server gets a short-lived token instead.
      connectionParams: async () => {
        const { data } = await client.query({ query: SUBSCRIPTION_TOKEN, fetchPolicy: 'no-cache' });
        return { token: data?.subscriptionToken };
      }
    })
  );

  const client: ApolloClient = new ApolloClient({
    link: ApolloLink.split(({ operationType }) => operationType === OperationTypeNode.SUBSCRIPTION, wsLink, httpLink),
    cache: createCache()
  });
  return client;
}
