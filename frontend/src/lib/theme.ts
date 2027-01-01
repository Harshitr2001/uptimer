import { useEffect } from 'react';
import { usePreference } from './preferences';

export const THEMES = ['system', 'light', 'dark'] as const;

export function useTheme() {
  const [theme, setTheme] = usePreference('theme', THEMES);

  useEffect(() => {
    const system = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'system' && system.matches);
      document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    };
    apply();
    system.addEventListener('change', apply);
    return () => system.removeEventListener('change', apply);
  }, [theme]);

  return [theme, setTheme] as const;
}
