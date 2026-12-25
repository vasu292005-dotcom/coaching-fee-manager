import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../../hooks/useTheme';

export function ThemeToggle({ className = '' }) {
  const { isDark, toggleTheme } = useTheme();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Switch to light mode (Theme Wipe)' : 'Switch to dark mode (Theme Wipe)'}
      className={`relative w-9 h-9 rounded-lg flex items-center justify-center text-stone-600 hover:text-[#111214] hover:bg-stone-200/60 cursor-pointer transition-all duration-200 active:scale-95 ${className}`}
    >
      <span className="relative w-4 h-4 flex items-center justify-center">
        <Sun
          className={`w-[17px] h-[17px] absolute transition-all duration-300 ${
            isDark ? 'rotate-0 scale-100 opacity-100 text-amber-400' : '-rotate-90 scale-50 opacity-0'
          }`}
          aria-hidden="true"
        />
        <Moon
          className={`w-[17px] h-[17px] absolute transition-all duration-300 ${
            isDark ? 'rotate-90 scale-50 opacity-0' : 'rotate-0 scale-100 opacity-100'
          }`}
          aria-hidden="true"
        />
      </span>
    </button>
  );
}
