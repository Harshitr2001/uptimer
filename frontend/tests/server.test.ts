import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

beforeEach(() => {
  vi.useFakeTimers();
  vi.resetModules();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test('tells the visitor when the server takes more than three seconds to start', async () => {
  let answer = () => {};
  vi.stubGlobal('fetch', vi.fn(() => new Promise<void>((resolve) => (answer = resolve))));
  const { serverReady, useServerStarting } = await import('@/lib/server');
  const { result } = renderHook(() => useServerStarting());

  const ready = serverReady();
  act(() => vi.advanceTimersByTime(2_900));
  expect(result.current).toBe(false);
  act(() => vi.advanceTimersByTime(200));
  expect(result.current).toBe(true);

  answer();
  await act(() => ready);
  expect(result.current).toBe(false);
});

test('wakes the server once, and again after a long break or a failure', async () => {
  const fetch = vi.fn(async () => {});
  vi.stubGlobal('fetch', fetch);
  const { serverReady } = await import('@/lib/server');

  await serverReady();
  await serverReady();
  expect(fetch).toHaveBeenCalledTimes(1);

  vi.advanceTimersByTime(11 * 60_000);
  fetch.mockRejectedValueOnce(new Error('offline'));
  await serverReady();
  await serverReady();
  expect(fetch).toHaveBeenCalledTimes(3);
});
