import { RotateCcw, Save, Send } from 'lucide-react';
import { useEffect, useState } from 'react';
import { apiRequest } from '../../../lib/api';
import type { DesignConfig, ResolvedTimeTheme, ThemePaletteConfig } from '../../../types';
import { ColorHexField, ModuleHeader, getAdminClasses } from '../AdminPrimitives';

const PRESET_PALETTES: { name: string; primary: string; secondary: string; accent: string; cta: string; ctaText: string }[] = [
  { name: 'Celadon Jade', primary: '#2b4c43', secondary: '#687f74', accent: '#b56a4a', cta: '#2b4c43', ctaText: '#f6f8f5' },
  { name: 'Kiln Terracotta', primary: '#264653', secondary: '#5e6b55', accent: '#c85a32', cta: '#c85a32', ctaText: '#fffdf9' },
  { name: 'Lantern Plum', primary: '#e8c9a1', secondary: '#b08291', accent: '#d4845a', cta: '#d4845a', ctaText: '#1f171d' },
  { name: 'Ink & Gold', primary: '#dfc79c', secondary: '#4e7d73', accent: '#7baea3', cta: '#dfc79c', ctaText: '#0b1211' },
];

export function DesignModule({
  view,
  designDraft,
  dark,
  onReload,
  onPublished,
}: {
  view: string;
  designDraft: DesignConfig;
  dark: boolean;
  onReload: () => Promise<void>;
  onPublished: () => void;
}) {
  const cls = getAdminClasses(dark);
  const [draft, setDraft] = useState<DesignConfig>(designDraft);
  const [activeTheme, setActiveTheme] = useState<ResolvedTimeTheme>('morning');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    setDraft(designDraft);
  }, [designDraft]);

  useEffect(() => {
    if (view === 'design-morning') setActiveTheme('morning');
    else if (view === 'design-afternoon') setActiveTheme('afternoon');
    else if (view === 'design-evening') setActiveTheme('evening');
    else if (view === 'design-night') setActiveTheme('night');
  }, [view]);

  const flash = (t: string) => {
    setMsg(t);
    window.setTimeout(() => setMsg(''), 3500);
  };

  const theme = draft.themes[activeTheme];
  const updateTheme = (patch: Partial<ThemePaletteConfig>) => {
    setDraft({
      ...draft,
      themes: {
        ...draft.themes,
        [activeTheme]: { ...theme, ...patch },
      },
    });
  };

  const saveDraft = async () => {
    setSaving(true);
    try {
      await apiRequest('/api/admin/design/draft', {
        method: 'PUT',
        auth: 'admin',
        body: JSON.stringify({ design: draft }),
      });
      flash('Design draft saved.');
      await onReload();
    } finally {
      setSaving(false);
    }
  };

  const publishLive = async () => {
    setSaving(true);
    try {
      await apiRequest('/api/admin/design/draft', {
        method: 'PUT',
        auth: 'admin',
        body: JSON.stringify({ design: draft }),
      });
      await apiRequest('/api/admin/design/publish', {
        method: 'POST',
        auth: 'admin',
        body: JSON.stringify({ label: `Design & Theme Publish (${activeTheme})` }),
      });
      flash('Themes & appearance published live to customer website!');
      await onReload();
      onPublished();
    } finally {
      setSaving(false);
    }
  };

  const actions = (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={async () => {
          await apiRequest('/api/admin/design/reset', { method: 'POST', auth: 'admin' });
          flash('Design draft reset to defaults.');
          await onReload();
        }}
        className={`h-8 rounded-xl border px-3 text-xs inline-flex items-center gap-1 cursor-pointer ${cls.btnSecondary}`}
      >
        <RotateCcw className="h-3.5 w-3.5" /> Reset
      </button>
      <button type="button" onClick={saveDraft} disabled={saving} className={`h-8 rounded-xl border px-3 text-xs inline-flex items-center gap-1 cursor-pointer ${cls.btnSecondary}`}>
        <Save className="h-3.5 w-3.5" /> Save Draft
      </button>
      <button type="button" onClick={publishLive} disabled={saving} className={`h-8 rounded-xl px-3.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${cls.btnPrimary}`}>
        <Send className="h-3.5 w-3.5" /> Publish Live
      </button>
    </div>
  );

  // TYPOGRAPHY / SHAPE / BUTTONS / CARDS / MOTION
  if (['design-typography', 'design-shapes', 'design-buttons', 'design-cards', 'design-motion'].includes(view)) {
    return (
      <div className="space-y-6">
        <ModuleHeader
          title="Typography, Shapes & Component Appearance"
          description="Global visual tokens applied live to the storefront. Only full-circle, ellipse, organic, capsule, and soft-rounded shapes are available (no arches or semicircles)."
          dark={dark}
          actions={actions}
        />
        {msg && <p className="text-xs text-emerald-600 dark:text-emerald-400">{msg}</p>}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className={`rounded-2xl border p-5 space-y-4 ${cls.panel}`}>
            <h3 className="text-sm font-semibold">Typography</h3>
            <label className="block space-y-1">
              <span className={`text-[11px] ${cls.muted}`}>Display Serif Font</span>
              <select
                value={draft.typography.displayFont}
                onChange={(e) => setDraft({ ...draft, typography: { ...draft.typography, displayFont: e.target.value } })}
                className={`h-9 w-full rounded-xl border px-3 text-xs ${cls.input}`}
              >
                {['Cormorant Garamond', 'Playfair Display', 'Georgia', 'Instrument Serif'].map((f) => <option key={f} value={f}>{f}</option>)}
              </select>
            </label>
            <label className="block space-y-1">
              <span className={`text-[11px] ${cls.muted}`}>Body Sans Font</span>
              <select
                value={draft.typography.bodyFont}
                onChange={(e) => setDraft({ ...draft, typography: { ...draft.typography, bodyFont: e.target.value } })}
                className={`h-9 w-full rounded-xl border px-3 text-xs ${cls.input}`}
              >
                {['Manrope', 'Inter', 'Plus Jakarta Sans', 'system-ui'].map((f) => <option key={f} value={f}>{f}</option>)}
              </select>
            </label>
          </div>

          <div className={`rounded-2xl border p-5 space-y-4 ${cls.panel}`}>
            <h3 className="text-sm font-semibold">Shapes, Buttons & Card Geometry</h3>
            <label className="block space-y-1">
              <span className={`text-[11px] ${cls.muted}`}>Card Corner Radius: <strong className="font-mono-num">{draft.appearance.cardRadiusPx}px</strong></span>
              <input
                type="range"
                min={12}
                max={48}
                value={draft.appearance.cardRadiusPx}
                onChange={(e) => setDraft({ ...draft, appearance: { ...draft.appearance, cardRadiusPx: Number(e.target.value) } })}
                className="w-full"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className={`text-[11px] ${cls.muted}`}>Button Style</span>
                <select
                  value={draft.appearance.buttonStyle}
                  onChange={(e) => setDraft({ ...draft, appearance: { ...draft.appearance, buttonStyle: e.target.value as DesignConfig['appearance']['buttonStyle'] } })}
                  className={`h-9 w-full rounded-xl border px-3 text-xs ${cls.input}`}
                >
                  <option value="pill">Capsule Pill</option>
                  <option value="rounded">Soft Rounded</option>
                  <option value="soft">Subtle Edge</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className={`text-[11px] ${cls.muted}`}>Card Elevation</span>
                <select
                  value={draft.appearance.cardShadow}
                  onChange={(e) => setDraft({ ...draft, appearance: { ...draft.appearance, cardShadow: e.target.value as DesignConfig['appearance']['cardShadow'] } })}
                  className={`h-9 w-full rounded-xl border px-3 text-xs ${cls.input}`}
                >
                  <option value="none">Flat Border</option>
                  <option value="subtle">Subtle Float</option>
                  <option value="elevated">Elevated Soft</option>
                </select>
              </label>
            </div>
            <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={draft.appearance.decorativeRings}
                onChange={(e) => setDraft({ ...draft, appearance: { ...draft.appearance, decorativeRings: e.target.checked } })}
              />
              <span>Show Full Concentric Decorative Rings on Hero</span>
            </label>
          </div>
        </div>
      </div>
    );
  }

  // 4-PERIOD TIME-BASED THEME EDITOR + GLOBAL PALETTE
  return (
    <div className="space-y-6">
      <ModuleHeader
        title="Time-Based Theme & Color Control Center"
        description="Customize Morning, Afternoon, Evening, and Night palettes independently with live preview and instant storefront publishing."
        dark={dark}
        actions={actions}
      />
      {msg && <p className="text-xs text-emerald-600 dark:text-emerald-400">{msg}</p>}

      {/* Selector bar + Auto Schedule */}
      <div className={`rounded-2xl border p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${cls.panel}`}>
        <div className="flex flex-wrap gap-2">
          {(['morning', 'afternoon', 'evening', 'night'] as ResolvedTimeTheme[]).map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTheme(id)}
              className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-medium capitalize cursor-pointer ${
                activeTheme === id ? cls.btnPrimary + ' border-transparent' : cls.btnSecondary
              }`}
            >
              <span className="h-3 w-3 rounded-full border border-white/30" style={{ backgroundColor: draft.themes[id].accent }} />
              {id}
            </button>
          ))}
        </div>

        <label className="inline-flex items-center gap-2 text-xs">
          <span className={cls.muted}>Default Visitor Mode:</span>
          <select
            value={draft.forcedTheme}
            onChange={(e) => setDraft({ ...draft, forcedTheme: e.target.value as DesignConfig['forcedTheme'] })}
            className={`h-8 rounded-lg border px-2 text-xs ${cls.input}`}
          >
            <option value="auto">Auto (Local Time)</option>
            <option value="morning">Force Morning</option>
            <option value="afternoon">Force Afternoon</option>
            <option value="evening">Force Evening</option>
            <option value="night">Force Night</option>
          </select>
        </label>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Editor panel */}
        <div className={`lg:col-span-8 rounded-2xl border p-5 space-y-5 ${cls.panel}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold capitalize">{activeTheme} Theme — {theme.chapter}</h3>
            <div className="flex flex-wrap gap-1.5">
              {PRESET_PALETTES.map((p) => (
                <button
                  key={p.name}
                  type="button"
                  onClick={() => updateTheme({ primary: p.primary, secondary: p.secondary, accent: p.accent, cta: p.cta, ctaText: p.ctaText })}
                  className={`rounded-full border px-2.5 py-1 text-[10px] cursor-pointer ${cls.btnSecondary}`}
                >
                  {p.name}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <ColorHexField label="Background" value={theme.bg} onChange={(v) => updateTheme({ bg: v })} dark={dark} />
            <ColorHexField label="Card Surface" value={theme.surface} onChange={(v) => updateTheme({ surface: v })} dark={dark} />
            <ColorHexField label="Surface Alt" value={theme.surfaceAlt} onChange={(v) => updateTheme({ surfaceAlt: v })} dark={dark} />
            <ColorHexField label="Primary" value={theme.primary} onChange={(v) => updateTheme({ primary: v })} dark={dark} />
            <ColorHexField label="Secondary" value={theme.secondary} onChange={(v) => updateTheme({ secondary: v })} dark={dark} />
            <ColorHexField label="Accent" value={theme.accent} onChange={(v) => updateTheme({ accent: v })} dark={dark} />
            <ColorHexField label="Body Text" value={theme.text} onChange={(v) => updateTheme({ text: v })} dark={dark} />
            <ColorHexField label="Muted Text" value={theme.muted} onChange={(v) => updateTheme({ muted: v })} dark={dark} />
            <ColorHexField label="Border" value={theme.border} onChange={(v) => updateTheme({ border: v })} dark={dark} />
            <ColorHexField label="Button Fill" value={theme.cta} onChange={(v) => updateTheme({ cta: v })} dark={dark} />
            <ColorHexField label="Button Text" value={theme.ctaText} onChange={(v) => updateTheme({ ctaText: v })} dark={dark} />
            <ColorHexField label="Button Hover" value={theme.ctaHover} onChange={(v) => updateTheme({ ctaHover: v })} dark={dark} />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-t pt-4 border-current/10">
            <label className="space-y-1"><span className={`text-[11px] ${cls.muted}`}>Chapter Name</span><input value={theme.chapter} onChange={(e) => updateTheme({ chapter: e.target.value })} className={`h-9 w-full rounded-xl border px-3 text-xs ${cls.input}`} /></label>
            <label className="space-y-1"><span className={`text-[11px] ${cls.muted}`}>Hero Service Title</span><input value={theme.serviceTitle} onChange={(e) => updateTheme({ serviceTitle: e.target.value })} className={`h-9 w-full rounded-xl border px-3 text-xs ${cls.input}`} /></label>
            <label className="space-y-1"><span className={`text-[11px] ${cls.muted}`}>Mood Line</span><input value={theme.moodLine} onChange={(e) => updateTheme({ moodLine: e.target.value })} className={`h-9 w-full rounded-xl border px-3 text-xs ${cls.input}`} /></label>
            <label className="inline-flex items-center gap-2 text-xs pt-5 cursor-pointer">
              <input type="checkbox" checked={theme.isDark} onChange={(e) => updateTheme({ isDark: e.target.checked })} />
              <span>Treat as Dark Theme</span>
            </label>
          </div>
        </div>

        {/* Live miniature preview card */}
        <div className="lg:col-span-4 space-y-4">
          <div
            className="rounded-3xl border p-6 space-y-4 transition-all"
            style={{ backgroundColor: theme.bg, borderColor: theme.border, color: theme.text }}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium" style={{ color: theme.accent }}>{theme.chapter}</span>
              <span className="h-6 w-6 rounded-full" style={{ backgroundColor: theme.accent }} />
            </div>
            <h4 className="font-display text-3xl font-medium leading-tight">{theme.serviceTitle}</h4>
            <p className="text-xs leading-relaxed" style={{ color: theme.muted }}>{theme.moodLine}</p>
            <div className="rounded-2xl border p-4 space-y-2" style={{ backgroundColor: theme.surface, borderColor: theme.border }}>
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full shrink-0" style={{ backgroundColor: theme.surfaceAlt }} />
                <div>
                  <p className="text-xs font-semibold">Jasmine Tea-Smoked Duck</p>
                  <p className="text-[11px] font-mono-num" style={{ color: theme.muted }}>$68.00</p>
                </div>
              </div>
              <button
                type="button"
                className="w-full py-2 text-xs font-semibold"
                style={{
                  backgroundColor: theme.cta,
                  color: theme.ctaText,
                  borderRadius: draft.appearance.buttonStyle === 'pill' ? '999px' : '12px',
                }}
              >
                Add to Bag
              </button>
            </div>
          </div>

          <div className={`rounded-2xl border p-4 space-y-3 ${cls.panel}`}>
            <h4 className="text-xs font-semibold">Auto-Schedule Hours (24h)</h4>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {(['morningStart', 'afternoonStart', 'eveningStart', 'nightStart'] as const).map((k) => (
                <label key={k} className="space-y-1">
                  <span className={`text-[10px] capitalize ${cls.muted}`}>{k.replace('Start', ' starts')}</span>
                  <input
                    type="number"
                    min={0}
                    max={23}
                    value={draft.autoSchedule[k]}
                    onChange={(e) => setDraft({ ...draft, autoSchedule: { ...draft.autoSchedule, [k]: Number(e.target.value) } })}
                    className={`h-8 w-full rounded-lg border px-2 font-mono-num ${cls.input}`}
                  />
                </label>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
