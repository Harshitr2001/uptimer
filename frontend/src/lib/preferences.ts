import { useCallback, useSyncExternalStore } from 'react';

const CHANGED = 'preference-changed';

const subscribe = (listener: () => void) => {
  window.addEventListener('storage', listener);
  window.addEventListener(CHANGED, listener);
  return () => {
    window.removeEventListener('storage', listener);
    window.removeEventListener(CHANGED, listener);
  };
};

const read = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null; // Storage can be blocked. The default is used then.
  }
};

/** A choice kept in this browser. Unknown stored values fall back to the first option. */
export function usePreference<T extends string>(key: string, options: readonly T[]): [T, (value: T) => void] {
  const stored = useSyncExternalStore(subscribe, () => read(key), () => null);
  const value = options.find((option) => option === stored) ?? options[0];

  const update = useCallback(
    (next: T) => {
      try {
        localStorage.setItem(key, next);
      } catch {
        // See read().
      }
      window.dispatchEvent(new Event(CHANGED));
    },
    [key]
  );

  return [value, update];
}
