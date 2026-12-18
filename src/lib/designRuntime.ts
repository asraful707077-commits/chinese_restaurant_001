import type { DesignConfig, ResolvedTimeTheme } from '../types';

export function resolveWithSchedule(
  mode: DesignConfig['forcedTheme'],
  schedule?: DesignConfig['autoSchedule']
): ResolvedTimeTheme {
  if (mode !== 'auto') return mode;
  const hour = new Date().getHours();
  const m = schedule?.morningStart ?? 5;
  const a = schedule?.afternoonStart ?? 12;
  const e = schedule?.eveningStart ?? 17;
  const n = schedule?.nightStart ?? 20;
  if (hour >= m && hour < a) return 'morning';
  if (hour >= a && hour < e) return 'afternoon';
  if (hour >= e && hour < n) return 'evening';
  return 'night';
}

export function applyPublishedDesignToDocument(
  design: DesignConfig | null | undefined,
  themeId: ResolvedTimeTheme
) {
  if (!design) return;
  const root = document.documentElement;
  const t = design.themes[themeId];
  if (t) {
    root.setAttribute('data-time-theme', themeId);
    if (t.isDark) root.classList.add('dark');
    else root.classList.remove('dark');

    root.style.setProperty('--bg', t.bg);
    root.style.setProperty('--surface', t.surface);
    root.style.setProperty('--surface-alt', t.surfaceAlt);
    root.style.setProperty('--primary', t.primary);
    root.style.setProperty('--secondary', t.secondary);
    root.style.setProperty('--accent', t.accent);
    root.style.setProperty('--text', t.text);
    root.style.setProperty('--muted', t.muted);
    root.style.setProperty('--border', t.border);
    root.style.setProperty('--cta', t.cta);
    root.style.setProperty('--cta-text', t.ctaText);
    root.style.setProperty('--cta-hover', t.ctaHover);
    root.style.setProperty(
      '--photo-filter',
      `brightness(${t.photoBrightness}) saturate(${t.photoSaturate})`
    );
  }

  if (design.appearance) {
    root.style.setProperty('--radius-card', `${design.appearance.cardRadiusPx}px`);
    const btnRad =
      design.appearance.buttonStyle === 'pill'
        ? '999px'
        : design.appearance.buttonStyle === 'rounded'
        ? '18px'
        : '10px';
    root.style.setProperty('--btn-radius', btnRad);
    const shadow =
      design.appearance.cardShadow === 'none'
        ? 'none'
        : design.appearance.cardShadow === 'elevated'
        ? '0 24px 62px -16px rgba(15, 23, 20, 0.28)'
        : '0 14px 36px -18px rgba(15, 23, 20, 0.14)';
    root.style.setProperty('--soft-shadow', shadow);
  }

  if (design.typography) {
    root.style.setProperty('--font-display', `'${design.typography.displayFont}', Georgia, serif`);
    root.style.setProperty('--font-body', `'${design.typography.bodyFont}', -apple-system, sans-serif`);
  }
}
