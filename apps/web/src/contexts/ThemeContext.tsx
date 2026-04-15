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
    // Prototype tokens (source: ui-prototypes/proto-meeting-detail-product1.html light theme)
    root.style.setProperty('--bg', '#f5f5f7');
    root.style.setProperty('--e1', '#ffffff');
    root.style.setProperty('--e2', '#f9f9fb');
    root.style.setProperty('--e3', '#f2f2f5');
    root.style.setProperty('--border', 'rgba(0,0,0,0.08)');
    root.style.setProperty('--border-subtle', 'rgba(0,0,0,0.05)');
    root.style.setProperty('--text-hi', 'rgba(0,0,0,0.88)');
    root.style.setProperty('--text-mid', 'rgba(0,0,0,0.48)');
    root.style.setProperty('--text-lo', 'rgba(0,0,0,0.28)');
    root.style.setProperty('--accent', '#6644e8');
    root.style.setProperty('--accent-hover', '#5534d8');
    root.style.setProperty('--accent-glow', 'rgba(102,68,232,0.12)');
    root.style.setProperty('--accent-subtle', 'rgba(102,68,232,0.07)');
    root.style.setProperty('--green', '#28a86c');
    root.style.setProperty('--green-subtle', 'rgba(40,168,108,0.08)');
    root.style.setProperty('--red', '#e04848');
    root.style.setProperty('--red-subtle', 'rgba(224,72,72,0.08)');
    root.style.setProperty('--amber', '#c88428');
    root.style.setProperty('--shadow-card', '0 0 0 1px rgba(0,0,0,0.06), 0 1px 4px rgba(0,0,0,0.06)');
    root.style.setProperty('--shadow-float', '0 8px 32px rgba(0,0,0,0.14), 0 0 0 1px rgba(0,0,0,0.06)');

    // Legacy aliases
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
    // Prototype tokens — reset to dark defaults (matches :root in index.css)
    root.style.setProperty('--bg', '#111113');
    root.style.setProperty('--e1', 'rgba(255, 255, 255, 0.03)');
    root.style.setProperty('--e2', 'rgba(255, 255, 255, 0.06)');
    root.style.setProperty('--e3', 'rgba(255, 255, 255, 0.10)');
    root.style.setProperty('--border', 'rgba(255, 255, 255, 0.07)');
    root.style.setProperty('--border-subtle', 'rgba(255, 255, 255, 0.04)');
    root.style.setProperty('--text-hi', 'rgba(255, 255, 255, 0.92)');
    root.style.setProperty('--text-mid', 'rgba(255, 255, 255, 0.52)');
    root.style.setProperty('--text-lo', 'rgba(255, 255, 255, 0.24)');
    root.style.setProperty('--accent', '#7c5af5');
    root.style.setProperty('--accent-hover', '#6b48e8');
    root.style.setProperty('--accent-glow', 'rgba(124, 90, 245, 0.18)');
    root.style.setProperty('--accent-subtle', 'rgba(124, 90, 245, 0.10)');
    root.style.setProperty('--green', '#30c87c');
    root.style.setProperty('--green-subtle', 'rgba(48, 200, 124, 0.12)');
    root.style.setProperty('--red', '#f05858');
    root.style.setProperty('--red-subtle', 'rgba(240, 88, 88, 0.10)');
    root.style.setProperty('--amber', '#f0a840');
    root.style.setProperty('--shadow-card', '0 0 0 1px rgba(255, 255, 255, 0.05), 0 1px 3px rgba(0, 0, 0, 0.20)');
    root.style.setProperty('--shadow-float', '0 8px 28px rgba(0, 0, 0, 0.36), 0 0 0 1px rgba(255, 255, 255, 0.05)');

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
