import { errorMessage } from '../errors.js';
import { logger } from '../logger.js';

/** setTimeout cannot wait longer than this (about 24 days), so longer waits are split. */
const MAX_TIMER_MS = 2 ** 31 - 1;

interface Job {
  intervalMs: number;
  run: () => Promise<void>;
  nextAt: number;
  timer?: NodeJS.Timeout;
}

/**
 * Runs each job on its own interval. A job never overlaps itself, and only a limited number of
 * jobs run at once, so a burst of slow checks cannot exhaust the server.
 */
export class Scheduler {
  private readonly jobs = new Map<string, Job>();
  private readonly waiting: (() => void)[] = [];
  private running = 0;

  constructor(private readonly maxRunning = 25) {}

  /** Starts a job, replacing any job with the same key. */
  start(key: string, intervalMs: number, run: () => Promise<void>, firstRunInMs = 0): void {
    this.stop(key);
    const job: Job = { intervalMs, run, nextAt: Date.now() + Math.max(0, firstRunInMs) };
    this.jobs.set(key, job);
    this.wait(key, job);
  }

  stop(key: string): void {
    clearTimeout(this.jobs.get(key)?.timer);
    this.jobs.delete(key);
  }

  stopAll(): void {
    for (const key of [...this.jobs.keys()]) {
      this.stop(key);
    }
  }

  has(key: string): boolean {
    return this.jobs.has(key);
  }

  private wait(key: string, job: Job): void {
    const delay = Math.max(0, job.nextAt - Date.now());
    job.timer = setTimeout(
      () => (delay > MAX_TIMER_MS ? this.wait(key, job) : void this.execute(key, job)),
      Math.min(delay, MAX_TIMER_MS)
    );
  }

  private async execute(key: string, job: Job): Promise<void> {
    await this.takeSlot();
    try {
      if (this.jobs.get(key) === job) {
        await job.run();
      }
    } catch (error) {
      logger.error(`Job ${key} failed: ${errorMessage(error)}`);
    } finally {
      this.releaseSlot();
    }
    // The job may have been stopped or replaced while it ran.
    if (this.jobs.get(key) === job) {
      job.nextAt = Math.max(job.nextAt + job.intervalMs, Date.now());
      this.wait(key, job);
    }
  }

  private async takeSlot(): Promise<void> {
    if (this.running < this.maxRunning) {
      this.running += 1;
      return;
    }
    // releaseSlot hands its slot over, so the count stays the same.
    await new Promise<void>((resolve) => this.waiting.push(resolve));
  }

  private releaseSlot(): void {
    const next = this.waiting.shift();
    if (next) {
      next();
    } else {
      this.running -= 1;
    }
  }
}
