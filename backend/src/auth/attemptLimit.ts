import { tooManyRequests } from '../errors.js';

const MAX_KEYS = 10_000;

/** Counts attempts per key in memory, which is enough for one server process. */
export class AttemptLimit {
  private readonly attempts = new Map<string, { count: number; resetAt: number }>();

  constructor(
    private readonly max: number,
    private readonly windowMs: number
  ) {}

  /** Counts one attempt and throws once the limit is passed. */
  use(key: string): void {
    const now = Date.now();
    let entry = this.attempts.get(key);
    if (!entry || entry.resetAt <= now) {
      this.makeRoom(now);
      entry = { count: 0, resetAt: now + this.windowMs };
      this.attempts.set(key, entry);
    }
    entry.count += 1;
    if (entry.count > this.max) {
      throw tooManyRequests();
    }
  }

  clear(key: string): void {
    this.attempts.delete(key);
  }

  private makeRoom(now: number): void {
    if (this.attempts.size < MAX_KEYS) {
      return;
    }
    for (const [key, entry] of this.attempts) {
      if (entry.resetAt <= now) {
        this.attempts.delete(key);
      }
    }
    const oldest = this.attempts.keys().next();
    if (this.attempts.size >= MAX_KEYS && !oldest.done) {
      this.attempts.delete(oldest.value);
    }
  }
}
