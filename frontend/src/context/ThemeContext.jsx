import { useCallback, useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { ThemeContext } from './contextInstances';

const THEME_STORAGE_KEY = 'cfm_theme_preference';

function readInitialTheme() {
  if (typeof window === 'undefined') return 'light';
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // Ignore storage access errors
  }
  if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

function applyThemeAttribute(theme) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.setAttribute('data-theme', theme);
  root.style.colorScheme = theme;
}

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(readInitialTheme);

  useEffect(() => {
    applyThemeAttribute(theme);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage persistence errors
    }
  }, [theme]);

  const toggleTheme = useCallback(
    (event) => {
      const nextTheme = theme === 'dark' ? 'light' : 'dark';
      const prefersReduced =
        typeof window !== 'undefined' &&
        window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      let originX = typeof window !== 'undefined' ? window.innerWidth - 48 : 0;
      let originY = 28;

      if (event?.currentTarget && typeof event.currentTarget.getBoundingClientRect === 'function') {
        const rect = event.currentTarget.getBoundingClientRect();
        originX = Math.round(rect.left + rect.width / 2);
        originY = Math.round(rect.top + rect.height / 2);
      } else if (typeof event?.clientX === 'number' && typeof event?.clientY === 'number') {
        originX = Math.round(event.clientX);
        originY = Math.round(event.clientY);
      }

      const root = document.documentElement;
      const maxRadius = Math.hypot(
        Math.max(originX, window.innerWidth - originX),
        Math.max(originY, window.innerHeight - originY),
      );

      if (prefersReduced) {
        applyThemeAttribute(nextTheme);
        setThemeState(nextTheme);
        return;
      }

      if (typeof document.startViewTransition === 'function') {
        root.style.setProperty('--wipe-x', `${originX}px`);
        root.style.setProperty('--wipe-y', `${originY}px`);
        root.style.setProperty('--wipe-r', `${Math.ceil(maxRadius)}px`);
        root.classList.add('theme-wiping');

        const transition = document.startViewTransition(() => {
          flushSync(() => {
            applyThemeAttribute(nextTheme);
            setThemeState(nextTheme);
          });
        });

        transition.finished.finally(() => {
          root.classList.remove('theme-wiping');
        });
        return;
      }

      // Smooth radial overlay fallback when View Transitions API is unavailable
      const overlay = document.createElement('div');
      overlay.className = 'theme-wipe-fallback';
      overlay.style.setProperty('--wipe-x', `${originX}px`);
      overlay.style.setProperty('--wipe-y', `${originY}px`);
      overlay.style.setProperty('--wipe-bg', nextTheme === 'dark' ? '#0d0f13' : '#f7f7f5');
      document.body.appendChild(overlay);

      requestAnimationFrame(() => {
        applyThemeAttribute(nextTheme);
        setThemeState(nextTheme);
        overlay.classList.add('is-active');
      });

      window.setTimeout(() => {
        overlay.remove();
      }, 480);
    },
    [theme],
  );

  return (
    <ThemeContext.Provider value={{ theme, isDark: theme === 'dark', toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}
