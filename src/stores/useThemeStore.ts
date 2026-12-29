import { create } from 'zustand';
import type { ThemeMode } from '../lib/types';

interface ThemeState {
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  initTheme: () => void;
}

function applyDomTheme(theme: ThemeMode) {
  const root = document.documentElement;
  if (theme === 'dark') {
    root.classList.add('dark');
    root.classList.remove('light');
  } else {
    root.classList.add('light');
    root.classList.remove('dark');
  }
  try {
    localStorage.setItem('zihinarena-theme', theme);
  } catch {
    // ignore storage errors
  }
}

export const useThemeStore = create<ThemeState>((set, get) => ({
  theme: 'dark',
  setTheme: (theme) => {
    applyDomTheme(theme);
    set({ theme });
  },
  toggleTheme: () => {
    const next: ThemeMode = get().theme === 'dark' ? 'light' : 'dark';
    applyDomTheme(next);
    set({ theme: next });
  },
  initTheme: () => {
    let saved: ThemeMode = 'dark';
    try {
      const raw = localStorage.getItem('zihinarena-theme');
      if (raw === 'light' || raw === 'dark') saved = raw;
    } catch {
      saved = 'dark';
    }
    applyDomTheme(saved);
    set({ theme: saved });
  },
}));
