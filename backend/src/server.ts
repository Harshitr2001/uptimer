import http from 'node:http';
import { ApolloServer } from '@apollo/server';
import { unwrapResolverError } from '@apollo/server/errors';
import { ApolloServerPluginLandingPageDisabled } from '@apollo/server/plugin/disabled';
import { ApolloServerPluginDrainHttpServer } from '@apollo/server/plugin/drainHttpServer';
import { expressMiddleware } from '@as-integrations/express5';
import { makeExecutableSchema } from '@graphql-tools/schema';
import cookieSession from 'cookie-session';
import cors from 'cors';
import express from 'express';
import { GraphQLError } from 'graphql';
import { useServer } from 'graphql-ws/use/ws';
import helmet from 'helmet';
import { WebSocketServer } from 'ws';
import { readLiveToken } from './auth/tokens.js';
import { config } from './config.js';
import { errorMessage } from './errors.js';
import { type Context, createLiveContext, createRequestContext } from './graphql/context.js';
import { resolvers } from './graphql/resolvers.js';
import { typeDefs } from './graphql/schema.js';
import { logger } from './logger.js';

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const isLocal = config.NODE_ENV !== 'production';

/** Errors meant for the user are GraphQLErrors. Anything else is logged and hidden. */
function formatError(formatted: { message: string }, error: unknown) {
  const original = unwrapResolverError(error);
  if (original instanceof GraphQLError) {
    return formatted;
  }
  logger.error(original, 'Unexpected error');
  return { ...formatted, message: 'Something went wrong. Please try again.' };
}

function startLiveUpdates(server: http.Server, schema: ReturnType<typeof makeExecutableSchema>) {
  const webSocketServer = new WebSocketServer({ server, path: '/graphql', maxPayload: 64 * 1024 });
  return useServer(
    {
      schema,
      // The token only works for a minute, so it is read once, when the connection opens.
      onConnect: (context) => {
        const userId = readLiveToken(context.connectionParams?.token);
        (context.extra as { userId?: number | null }).userId = userId;
        return userId !== null;
      },
      context: (context) => createLiveContext((context.extra as { userId?: number | null }).userId ?? null)
    },
    webSocketServer
  );
}

export async function createServer() {
  const app = express();
  const server = http.createServer(app);
  const schema = makeExecutableSchema({ typeDefs, resolvers });
  const liveUpdates = startLiveUpdates(server, schema);

  const apollo = new ApolloServer<Context>({
    schema,
    introspection: isLocal,
    formatError,
    includeStacktraceInErrorResponses: false,
    stopOnTerminationSignals: false,
    plugins: [
      ApolloServerPluginLandingPageDisabled(),
      ApolloServerPluginDrainHttpServer({ httpServer: server }),
      { serverWillStart: async () => ({ drainServer: async () => void (await liveUpdates.dispose()) }) }
    ]
  });
  await apollo.start();

  app.set('trust proxy', 1);
  // The website is on another domain and calls /health to wake the server.
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(cors({ origin: config.CLIENT_URL, credentials: true }));
  app.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  app.get('/health', (_req, res) => {
    res.send('Uptimer monitor service is healthy and OK.');
  });
  app.use(
    '/graphql',
    cookieSession({
      name: 'session',
      keys: [config.SECRET_KEY_ONE, config.SECRET_KEY_TWO],
      maxAge: WEEK_MS,
      secure: !isLocal,
      sameSite: isLocal ? 'lax' : 'none'
    }),
    express.json({ limit: '1mb' }),
    expressMiddleware(apollo, { context: async ({ req }) => createRequestContext(req) })
  );

  const handleError: express.ErrorRequestHandler = (error, _req, res, _next) => {
    const status = (error as { status?: number }).status ?? 500;
    if (status >= 500) {
      logger.error(`Request failed: ${errorMessage(error)}`);
    }
    res.status(status).json({ errors: [{ message: status < 500 ? 'The request is not valid.' : 'Something went wrong.' }] });
  };
  app.use(handleError);

  return { server, stop: () => apollo.stop() };
}
