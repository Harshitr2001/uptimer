import { Op, QueryTypes } from 'sequelize';
import { sequelize } from '../db/connection.js';
import { type Heartbeat, heartbeats, type Monitor } from '../db/models.js';
import { parseInput } from '../errors.js';
import type { MonitorType } from '../types.js';
import { hoursRange } from '../validation.js';

const HOUR_MS = 60 * 60 * 1000;
const MAX_ROWS = 2000;
const MAX_POINTS = 60;
const MAX_INCIDENTS = 50;
const RECENT_CHECKS = 16;

type MonitorRef = Pick<Monitor, 'id' | 'type'>;

const since = (hours: number) => new Date(Date.now() - hours * HOUR_MS);

const select = <T extends object>(sql: string, replacements: Record<string, unknown>) =>
  sequelize.query<T>(sql, { replacements, type: QueryTypes.SELECT });

/** Table names come from our own models, never from input. */
const tableOf = (type: MonitorType) => `"${heartbeats[type].getTableName() as string}"`;

export async function getHeartbeatPage(
  { id, type }: MonitorRef,
  hours: number,
  limit = MAX_ROWS,
  offset = 0
): Promise<{ heartbeats: Heartbeat[]; total: number }> {
  const { rows, count } = await heartbeats[type].findAndCountAll({
    where: { monitorId: id, timestamp: { [Op.gte]: since(parseInput(hoursRange, hours)) } },
    order: [
      ['timestamp', 'DESC'],
      ['id', 'DESC']
    ],
    limit: Math.min(Math.max(limit, 1), MAX_ROWS),
    offset: Math.max(offset, 0)
  });
  return { heartbeats: rows, total: count };
}

export interface MonitorSummary {
  /** Whole percent over the last 24 hours, or null without checks. 100 means no failure at all. */
  uptime: number | null;
  recent: Pick<Heartbeat, 'id' | 'monitorId' | 'status' | 'code' | 'message' | 'timestamp' | 'responseTime'>[];
}

/** One query pair per monitor type instead of several per monitor. */
export async function summarise(monitors: readonly MonitorRef[]): Promise<MonitorSummary[]> {
  const summaries = new Map<number, MonitorSummary>(monitors.map(({ id }) => [id, { uptime: null, recent: [] }]));
  const byType = Map.groupBy(monitors, ({ type }) => type);
  await Promise.all(
    [...byType].map(async ([type, group]) => {
      const values = { ids: group.map(({ id }) => id), since: since(24), recent: RECENT_CHECKS };
      const [totals, recent] = await Promise.all([
        select<{ monitorId: number; uptime: number }>(
          `SELECT "monitorId", floor(100.0 * count(*) FILTER (WHERE status = 0) / count(*))::int AS uptime
           FROM ${tableOf(type)} WHERE "monitorId" IN (:ids) AND timestamp >= :since GROUP BY "monitorId"`,
          values
        ),
        select<MonitorSummary['recent'][number]>(
          `SELECT h.* FROM unnest(ARRAY[:ids]) AS m(id) CROSS JOIN LATERAL (
             SELECT id, "monitorId", status, code, message, timestamp, "responseTime" FROM ${tableOf(type)}
             WHERE "monitorId" = m.id AND timestamp >= :since ORDER BY timestamp DESC, id DESC LIMIT :recent
           ) h ORDER BY h.timestamp DESC, h.id DESC`,
          values
        )
      ]);
      for (const { monitorId, uptime } of totals) {
        summaries.get(monitorId)!.uptime = uptime;
      }
      for (const check of recent) {
        summaries.get(check.monitorId)!.recent.push(check);
      }
    })
  );
  return monitors.map(({ id }) => summaries.get(id)!);
}

export async function getStats({ id, type }: MonitorRef, hours: number) {
  const from = since(parseInput(hoursRange, hours));
  const values = { id, since: from, bucket: (hours * 3600) / MAX_POINTS, start: from.getTime() / 1000 };
  const [totals, points, latest] = await Promise.all([
    select<{ checks: number; failures: number; average: number | null }>(
      `SELECT count(*)::int AS checks, count(*) FILTER (WHERE status = 1)::int AS failures,
         round(avg("responseTime") FILTER (WHERE status = 0))::int AS average
       FROM ${tableOf(type)} WHERE "monitorId" = :id AND timestamp >= :since`,
      values
    ),
    select<{ time: Date; responseTime: number | null; failures: number }>(
      `SELECT min(timestamp) AS time, round(avg("responseTime") FILTER (WHERE status = 0))::int AS "responseTime",
         count(*) FILTER (WHERE status = 1)::int AS failures
       FROM ${tableOf(type)} WHERE "monitorId" = :id AND timestamp >= :since
       GROUP BY least(floor((extract(epoch FROM timestamp) - :start) / :bucket), ${MAX_POINTS - 1}) ORDER BY 1`,
      values
    ),
    heartbeats[type].findOne({
      where: { monitorId: id },
      attributes: ['status', 'responseTime'],
      order: [
        ['timestamp', 'DESC'],
        ['id', 'DESC']
      ]
    })
  ]);
  const { checks, failures, average } = totals[0]!;
  return {
    checks,
    failures,
    uptime: checks ? (100 * (checks - failures)) / checks : null,
    averageResponseTime: average,
    latestResponseTime: latest?.responseTime ?? null,
    points: points.map((point) => ({ ...point, time: point.time.toISOString() }))
  };
}

/** Failed checks in a row are one incident. It ends with the next check that works. */
export async function getIncidents({ id, type }: MonitorRef, hours: number) {
  const rows = await select<{ startedAt: Date; endedAt: Date | null; checks: number; message: string | null }>(
    `WITH numbered AS (
       SELECT timestamp, status, message, count(*) FILTER (WHERE status = 0) OVER (ORDER BY timestamp, id) AS run
       FROM ${tableOf(type)} WHERE "monitorId" = :id AND timestamp >= :since
     ), runs AS (
       SELECT min(timestamp) FILTER (WHERE status = 1) AS "startedAt",
         lead(min(timestamp) FILTER (WHERE status = 0)) OVER (ORDER BY run) AS "endedAt",
         count(*) FILTER (WHERE status = 1)::int AS checks,
         (array_agg(message ORDER BY timestamp) FILTER (WHERE status = 1))[1] AS message
       FROM numbered GROUP BY run
     )
     SELECT * FROM runs WHERE checks > 0 ORDER BY "startedAt" DESC LIMIT ${MAX_INCIDENTS}`,
    { id, since: since(parseInput(hoursRange, hours)) }
  );
  return rows.map((row) => ({
    ...row,
    startedAt: row.startedAt.toISOString(),
    endedAt: row.endedAt?.toISOString() ?? null
  }));
}

/** Uptime per UTC day, keyed by date (`2027-01-31`). */
export async function getDailyUptime({ id, type }: MonitorRef, from: Date): Promise<Map<string, DayTotals>> {
  const rows = await select<DayTotals & { date: string }>(
    `SELECT to_char(timestamp AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS date, count(*)::int AS checks,
       count(*) FILTER (WHERE status = 1)::int AS failures
     FROM ${tableOf(type)} WHERE "monitorId" = :id AND timestamp >= :from GROUP BY 1`,
    { id, from }
  );
  return new Map(rows.map(({ date, checks, failures }) => [date, { checks, failures }]));
}

interface DayTotals {
  checks: number;
  failures: number;
}
