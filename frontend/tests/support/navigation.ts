import { vi } from 'vitest';

const router = { push: vi.fn(), replace: vi.fn(), back: vi.fn(), forward: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() };

/** Stands in for the Next.js router. Tests read where a page wanted to go. */
export const navigation = {
  router,
  pathname: '/status',
  reset() {
    Object.values(router).forEach((mock) => mock.mockReset());
  }
};
