'use client';

import { Monitor, Moon, Sun } from 'lucide-react';
import { THEMES, useTheme } from '@/lib/theme';
import { IconButton } from './ui/Button';

const ICONS = { system: Monitor, light: Sun, dark: Moon };

export function ThemeToggle() {
  const [theme, setTheme] = useTheme();
  const next = THEMES[(THEMES.indexOf(theme) + 1) % THEMES.length];
  return <IconButton icon={ICONS[theme]} label={`Theme: ${theme}. Switch to ${next}`} onClick={() => setTheme(next)} />;
}
