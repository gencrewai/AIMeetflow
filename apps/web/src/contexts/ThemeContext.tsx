import { createContext, useContext, useEffect, useState, useMemo } from 'react';
import type { ReactNode } from 'react';

type Theme = 'dark' | 'light';

interface ThemeContextValue {
  theme: Theme;
  toggle: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

const STORAGE_KEY = 'meetflow-theme';

function applyTheme(theme: Theme): void {
  const root = document.documentElement;
  if (theme === 'light') {
    root.style.setProperty('--sidebar-bg', '#f8f9fb');
    root.style.setProperty('--sidebar-border', '#e5e7ef');
    root.style.setProperty('--sidebar-text', '#5c6070');
    root.style.setProperty('--sidebar-text-active', '#111827');
    root.style.setProperty('--sidebar-item-hover', '#eef0f5');
    root.style.setProperty('--sidebar-item-active', '#e4e8f5');
    root.style.setProperty('--sidebar-accent', '#4f6ef7');

    root.style.setProperty('--main-bg', '#f3f4f8');
    root.style.setProperty('--main-surface', '#ffffff');
    root.style.setProperty('--main-surface-2', '#f0f1f6');
    root.style.setProperty('--main-border', '#e5e7ef');

    root.style.setProperty('--text-primary', '#111827');
    root.style.setProperty('--text-secondary', '#4b5563');
    root.style.setProperty('--text-muted', '#9ca3af');

    root.style.setProperty('--input-bg', '#ffffff');
    root.style.setProperty('--input-border', '#d1d5db');
    root.style.setProperty('--input-border-focus', '#4f6ef7');

    root.style.setProperty('--scrollbar-thumb', '#d1d5db');
  } else {
    root.style.setProperty('--sidebar-bg', '#0f1117');
    root.style.setProperty('--sidebar-border', '#1e2130');
    root.style.setProperty('--sidebar-text', '#8b93a7');
    root.style.setProperty('--sidebar-text-active', '#f0f2f5');
    root.style.setProperty('--sidebar-item-hover', '#1a1d2e');
    root.style.setProperty('--sidebar-item-active', '#1e2440');
    root.style.setProperty('--sidebar-accent', '#4f6ef7');

    root.style.setProperty('--main-bg', '#13151f');
    root.style.setProperty('--main-surface', '#1a1d2e');
    root.style.setProperty('--main-surface-2', '#212438');
    root.style.setProperty('--main-border', '#252840');

    root.style.setProperty('--text-primary', '#f0f2f5');
    root.style.setProperty('--text-secondary', '#8b93a7');
    root.style.setProperty('--text-muted', '#4e5568');

    root.style.setProperty('--input-bg', '#0f1117');
    root.style.setProperty('--input-border', '#252840');
    root.style.setProperty('--input-border-focus', '#4f6ef7');

    root.style.setProperty('--scrollbar-thumb', '#252840');
  }
}

export function ThemeProvider({ children }: { children: ReactNode }): JSX.Element {
  const [theme, setTheme] = useState<Theme>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY) as Theme | null;
      if (stored === 'light' || stored === 'dark') return stored;
    } catch { /* ignore */ }
    return 'dark';
  });

  useEffect(() => {
    applyTheme(theme);
    try { localStorage.setItem(STORAGE_KEY, theme); } catch { /* ignore */ }
  }, [theme]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      toggle: () => setTheme((t) => (t === 'dark' ? 'light' : 'dark')),
    }),
    [theme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be inside <ThemeProvider>');
  return ctx;
}
