import { Clock, Moon, Sun, Sunrise, Sunset } from 'lucide-react';
import { THEME_META } from '../lib/timeTheme';
import type { ResolvedTimeTheme, TimeThemeMode } from '../types';

interface ThemeSelectorProps {
  mode: TimeThemeMode;
  resolved: ResolvedTimeTheme;
  onChange: (mode: TimeThemeMode) => void;
  compact?: boolean;
}

const OPTIONS: { id: TimeThemeMode; label: string; icon: typeof Clock }[] = [
  { id: 'auto', label: 'Auto', icon: Clock },
  { id: 'morning', label: 'Morning', icon: Sunrise },
  { id: 'afternoon', label: 'Afternoon', icon: Sun },
  { id: 'evening', label: 'Evening', icon: Sunset },
  { id: 'night', label: 'Night', icon: Moon },
];

export function ThemeSelector({ mode, resolved, onChange, compact = false }: ThemeSelectorProps) {
  return (
    <div
      className={`inline-flex flex-wrap items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)]/92 backdrop-blur-md p-1 theme-transition ${
        compact ? 'text-[11px]' : 'text-xs'
      }`}
      role="group"
      aria-label="Atmosphere time theme selector"
    >
      {OPTIONS.map(({ id, label, icon: Icon }) => {
        const active = mode === id;
        const swatch = id === 'auto' ? THEME_META[resolved].swatchAccent : THEME_META[id].swatchAccent;
        return (
          <button
            key={id}
            type="button"
            onClick={() => onChange(id)}
            aria-pressed={active}
            className={`inline-flex items-center gap-1.5 rounded-full whitespace-nowrap shrink-0 px-3 py-1.5 font-medium transition-colors cursor-pointer ${
              active
                ? 'bg-[var(--cta)] text-[var(--cta-text)]'
                : 'text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--surface-alt)]'
            }`}
          >
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{label}</span>
            {id !== 'auto' && !active && (
              <span
                className="inline-block h-2 w-2 rounded-full opacity-90"
                style={{ backgroundColor: swatch }}
                aria-hidden="true"
              />
            )}
          </button>
        );
      })}
    </div>
  );
}
