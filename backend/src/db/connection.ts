import { setTimeout as sleep } from 'node:timers/promises';
import { Sequelize } from 'sequelize';
import { config } from '../config.js';
import { errorMessage } from '../errors.js';
import { logger } from '../logger.js';

export const sequelize = new Sequelize(config.POSTGRES_DB, { dialect: 'postgres', logging: false });

const ATTEMPTS = 5;

/** Connects and creates any missing tables and indexes. Existing tables are never altered. */
export async function connectDatabase(): Promise<void> {
  for (let attempt = 1; ; attempt++) {
    try {
      await sequelize.authenticate();
      break;
    } catch (error) {
      if (attempt === ATTEMPTS) {
        throw error;
      }
      logger.warn(`Database not reachable (${errorMessage(error)}). Trying again.`);
      await sleep(attempt * 1000);
    }
  }
  await sequelize.sync();
  logger.info('Connected to Postgres');
}
