import type { ResolvedTimeTheme, TimeThemeMode } from '../types';

export interface ThemeMeta {
  id: ResolvedTimeTheme;
  label: string;
  chapter: string;
  hoursLabel: string;
  moodLine: string;
  editorialNote: string;
  greeting: string;
  serviceTitle: string;
  isDark: boolean;
  swatchBg: string;
  swatchPrimary: string;
  swatchAccent: string;
}

export const THEME_META: Record<ResolvedTimeTheme, ThemeMeta> = {
  morning: {
    id: 'morning',
    label: 'Morning',
    chapter: 'Celadon Mist',
    hoursLabel: '5:00 AM – 11:59 AM',
    moodLine: 'First steam, pale jade, and high-mountain oolong',
    editorialNote: 'Morning Tea House',
    greeting: 'Good morning from the courtyard',
    serviceTitle: 'Dim Sum & Morning Tea',
    isDark: false,
    swatchBg: '#F4F6F3',
    swatchPrimary: '#2B4C43',
    swatchAccent: '#B56A4A',
  },
  afternoon: {
    id: 'afternoon',
    label: 'Afternoon',
    chapter: 'Courtyard Kiln',
    hoursLabel: '12:00 PM – 4:59 PM',
    moodLine: 'Sunlit travertine, brisk wok flame, and charred scallions',
    editorialNote: 'Midday Courtyard Service',
    greeting: 'Welcome to midday service',
    serviceTitle: 'Hand-Pulled Noodles & Roast Craft',
    isDark: false,
    swatchBg: '#FAF6F0',
    swatchPrimary: '#264653',
    swatchAccent: '#C85A32',
  },
  evening: {
    id: 'evening',
    label: 'Evening',
    chapter: 'Lantern Plum',
    hoursLabel: '5:00 PM – 7:59 PM',
    moodLine: 'Warm amber reflection, aged plum lacquer, and quiet conversation',
    editorialNote: 'Twilight Tasting Salon',
    greeting: 'Twilight settles across the stone pool',
    serviceTitle: 'Evening Tasting & Tea-Smoked Duck',
    isDark: true,
    swatchBg: '#1F171D',
    swatchPrimary: '#E8C9A1',
    swatchAccent: '#D4845A',
  },
  night: {
    id: 'night',
    label: 'Night',
    chapter: 'Jade Nocturne',
    hoursLabel: '8:00 PM – 4:59 AM',
    moodLine: 'Midnight obsidian, slow-braised short rib, and smoked plum pours',
    editorialNote: 'Late-Night Supper Club',
    greeting: 'Late lanterns illuminate the courtyard',
    serviceTitle: 'Nocturne Supper & Baijiu Salon',
    isDark: true,
    swatchBg: '#0B1211',
    swatchPrimary: '#DFC79C',
    swatchAccent: '#7BAEA3',
  },
};

export function detectLocalTimeTheme(date: Date = new Date()): ResolvedTimeTheme {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 20) return 'evening';
  return 'night';
}

export function resolveTimeTheme(mode: TimeThemeMode): ResolvedTimeTheme {
  return mode === 'auto' ? detectLocalTimeTheme() : mode;
}

const STORAGE_KEY = 'qingshi_theme_mode';

export function loadSavedThemeMode(): TimeThemeMode {
  try {
    const val = window.localStorage.getItem(STORAGE_KEY);
    if (val === 'auto' || val === 'morning' || val === 'afternoon' || val === 'evening' || val === 'night') {
      return val;
    }
  } catch {
    // ignore storage access issues
  }
  return 'auto';
}

export function saveThemeMode(mode: TimeThemeMode) {
  try {
    window.localStorage.setItem(STORAGE_KEY, mode);
  } catch {
    // ignore storage access issues
  }
}

export function applyTimeThemeToDocument(theme: ResolvedTimeTheme) {
  const root = document.documentElement;
  root.setAttribute('data-time-theme', theme);
  if (THEME_META[theme].isDark) {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
}
