import { config } from './config.js';
import { connectDatabase, sequelize } from './db/connection.js';
import { logger } from './logger.js';
import { scheduler, startAllMonitors } from './monitoring/index.js';
import { emailIsSetUp } from './notifications/email.js';
import { createServer } from './server.js';

async function main(): Promise<void> {
  await connectDatabase();
  const { server, stop } = await createServer();
  server.listen(config.PORT, () => logger.info(`Server running on port ${config.PORT}`));
  if (!emailIsSetUp) {
    logger.warn('Alert emails are off. Set SENDER_EMAIL and either SMTP_HOST or RESEND_API_KEY to turn them on.');
  }

  const shutDown = async () => {
    logger.info('Shutting down');
    scheduler.stopAll();
    await stop();
    await sequelize.close();
    process.exit(0);
  };
  process.once('SIGTERM', shutDown);
  process.once('SIGINT', shutDown);

  await startAllMonitors();
}

main().catch((error: unknown) => {
  // Exit with an error so the host restarts the server instead of leaving a broken one running.
  logger.fatal(error, 'The server could not start');
  process.exitCode = 1;
  setTimeout(() => process.exit(1), 500);
});
