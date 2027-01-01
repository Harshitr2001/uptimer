import type { Monitor } from '../db/models.js';
import type { CheckResult, MonitorType } from '../types.js';
import { checkHttp } from './http.js';
import { checkMongoDb } from './mongodb.js';
import { checkRedis } from './redis.js';
import { checkTcp } from './tcp.js';

/** To support a new kind of monitor, add its check here, its table in db/models.ts and its rules in validation.ts. */
export const checks: Record<MonitorType, (monitor: Monitor) => Promise<CheckResult>> = {
  http: checkHttp,
  tcp: checkTcp,
  mongodb: checkMongoDb,
  redis: checkRedis
};
