import { UniqueConstraintError } from 'sequelize';
import { Monitor, StatusPage } from '../db/models.js';
import { badInput, parseInput } from '../errors.js';
import { statusPageInput } from '../validation.js';
import { getDailyUptime } from './history.js';

const DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;
/** Anyone can open a public page, so its result is reused for a short time. */
const CACHE_MS = 30_000;
const MAX_CACHED = 500;

export const getStatusPage = (userId: number) => StatusPage.findOne({ where: { userId } });

export async function saveStatusPage(userId: number, input: unknown): Promise<StatusPage> {
  const values = parseInput(statusPageInput, input);
  const owned = await Monitor.findAll({ where: { id: values.monitorIds, userId }, attributes: ['id'] });
  const ownedIds = new Set(owned.map(({ id }) => id));
  const page = {
    ...values,
    monitorIds: [...new Set(values.monitorIds)].filter((id) => ownedIds.has(id))
  };
  try {
    const existing = await getStatusPage(userId);
    if (existing) {
      cache.delete(existing.slug);
    }
    cache.delete(page.slug);
    return await (existing ? existing.update(page) : StatusPage.create({ ...page, userId }));
  } catch (error) {
    throw error instanceof UniqueConstraintError ? badInput('That address is already taken.') : error;
  }
}

const percent = (checks: number, failures: number) => (checks ? (100 * (checks - failures)) / checks : null);

async function describeMonitor(monitor: Monitor, dates: string[]) {
  const totals = await getDailyUptime(monitor, new Date(`${dates[0]}T00:00:00Z`));
  const all = [...totals.values()];
  const sum = (key: 'checks' | 'failures') => all.reduce((total, day) => total + day[key], 0);
  return {
    name: monitor.name,
    type: monitor.type,
    active: monitor.active,
    status: monitor.status,
    uptime: percent(sum('checks'), sum('failures')),
    days: dates.map((date) => {
      const day = totals.get(date);
      return { date, uptime: day ? percent(day.checks, day.failures) : null };
    })
  };
}

async function buildPublicPage(slug: string) {
  const page = await StatusPage.findOne({ where: { slug, enabled: true } });
  if (!page) {
    return null;
  }
  const today = Date.now();
  const dates = Array.from({ length: DAYS }, (_, index) =>
    new Date(today - (DAYS - 1 - index) * DAY_MS).toISOString().slice(0, 10)
  );
  const monitors = await Monitor.findAll({ where: { id: page.monitorIds, userId: page.userId } });
  const inOrder = monitors.sort((a, b) => page.monitorIds.indexOf(a.id) - page.monitorIds.indexOf(b.id));
  return {
    title: page.title,
    updatedAt: new Date(today).toISOString(),
    monitors: await Promise.all(inOrder.map((monitor) => describeMonitor(monitor, dates)))
  };
}

type PublicPage = Awaited<ReturnType<typeof buildPublicPage>>;
const cache = new Map<string, { page: Promise<PublicPage>; expiresAt: number }>();

export function getPublicStatusPage(slug: string): Promise<PublicPage> {
  const cached = cache.get(slug);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.page;
  }
  if (cache.size >= MAX_CACHED) {
    cache.clear();
  }
  const page = buildPublicPage(slug);
  cache.set(slug, { page, expiresAt: Date.now() + CACHE_MS });
  page.catch(() => cache.delete(slug));
  return page;
}
