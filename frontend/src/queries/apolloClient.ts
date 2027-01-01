"use client"

import { ApolloClient, ApolloLink, createHttpLink, InMemoryCache, NormalizedCacheObject, split } from "@apollo/client";
import { setContext } from '@apollo/client/link/context';
import { GraphQLWsLink } from '@apollo/client/link/subscriptions';
import { getMainDefinition } from "@apollo/client/utilities";
import { CachePersistor, LocalStorageWrapper } from "apollo3-cache-persist";
import { Kind, OperationTypeNode } from "graphql";
import { createClient } from 'graphql-ws';

const serverUrl: string = process.env.NEXT_PUBLIC_HTTP_SERVER_URL || 'http://localhost:5000';
const wsUrl: string = `${process.env.NEXT_PUBLIC_WS_SERVER_URL || 'ws://localhost:5000'}/graphql`;

const SERVER_START_TIMEOUT = 60_000;

/**
 * A sleeping server can take longer to start than the /graphql proxy is willing to wait.
 * This wakes it directly, and requests wait for it. A failure here is ignored, because
 * the request itself then reports the problem.
 */
const wakeServer = async (): Promise<void> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), SERVER_START_TIMEOUT);
  try {
    await fetch(`${serverUrl}/health`, { mode: 'no-cors', cache: 'no-store', signal: controller.signal });
  } catch {
    // Ignored, see above.
  } finally {
    clearTimeout(timer);
  }
};

const serverReady: Promise<void> = typeof window !== 'undefined' ? wakeServer() : Promise.resolve();

const waitForServerLink: ApolloLink = setContext(async () => {
  await serverReady;
});

// Proxied to the server by the rewrite in next.config.mjs.
const httpLink: ApolloLink = waitForServerLink.concat(
  createHttpLink({
    uri: '/graphql',
    credentials: 'same-origin'
  })
);
const wsLink: GraphQLWsLink = new GraphQLWsLink(
  createClient({
    url: wsUrl,
    retryAttempts: 20,
    shouldRetry: () => true,
    on: {
      closed: () => {
        console.log('Client closed');
      },
      connected: () => {
        console.log('Client connected');
      }
    }
  })
);

const cache: InMemoryCache = new InMemoryCache();
let apolloPersistor: CachePersistor<NormalizedCacheObject> | null = null;

const initPersistorCache = async (): Promise<void> => {
  apolloPersistor = new CachePersistor({
    cache,
    storage: new LocalStorageWrapper(window.localStorage),
    debug: false,
    trigger: 'write'
  });
  await apolloPersistor.restore();
};

/**
 * Queries must not run until the persisted cache has been restored, otherwise
 * restore() can resolve after a network response has already written fresh
 * data into the cache and wholesale-replace it with a stale snapshot.
 */
const persistorReady: Promise<void> = typeof window !== 'undefined' ? initPersistorCache() : Promise.resolve();

const apolloClient: ApolloClient<NormalizedCacheObject> = new ApolloClient({
  link: split(isSubscription, wsLink, httpLink),
  cache,
  connectToDevTools: true // set to false for production
});

function isSubscription({ query }: { query: any }): boolean {
  const definition = getMainDefinition(query);
  return definition.kind === Kind.OPERATION_DEFINITION && definition.operation === OperationTypeNode.SUBSCRIPTION;
}

export { apolloClient, apolloPersistor, persistorReady };