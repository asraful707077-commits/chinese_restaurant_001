import { Download, Printer, TrendingDown, TrendingUp } from 'lucide-react';
import type { ReactNode } from 'react';

export interface AdminThemeProps {
  dark: boolean;
}

export function getAdminClasses(dark: boolean) {
  return {
    bg: dark ? 'bg-[#0b0f10] text-[#edf1ef]' : 'bg-[#f4f6f7] text-[#111917]',
    panel: dark ? 'bg-[#121819] border-[#222d2b]' : 'bg-white border-[#e2e7e5]',
    panelSub: dark ? 'bg-[#172022] border-[#263331]' : 'bg-[#f8faf9] border-[#e6ebe9]',
    muted: dark ? 'text-[#8ea09a]' : 'text-[#5b6b65]',
    input: dark
      ? 'bg-[#0d1314] border-[#263331] text-[#edf1ef] placeholder:text-[#5d6e69] focus:border-[#4e8f80]'
      : 'bg-white border-[#d6ddd9] text-[#111917] placeholder:text-[#86948e] focus:border-[#245348]',
    rowHover: dark ? 'hover:bg-[#172022]' : 'hover:bg-[#f7faf8]',
    divider: dark ? 'border-[#202b29]' : 'border-[#e8ecea]',
    btnPrimary: dark
      ? 'bg-[#d8c196] text-[#0b0f10] hover:bg-[#e5d2ad]'
      : 'bg-[#1d453c] text-white hover:bg-[#16362f]',
    btnSecondary: dark
      ? 'border-[#2a3835] text-[#dce4e1] hover:bg-[#1a2426]'
      : 'border-[#d4dcd8] text-[#1c2824] hover:bg-[#eef2f0]',
  };
}

export function KpiCard({
  label,
  value,
  sub,
  deltaPct,
  dark,
  accent,
}: {
  label: string;
  value: string;
  sub?: string;
  deltaPct?: number;
  dark: boolean;
  accent?: string;
}) {
  const cls = getAdminClasses(dark);
  return (
    <div className={`rounded-2xl border p-5 flex flex-col justify-between gap-2 ${cls.panel}`}>
      <div className="flex items-center justify-between gap-2">
        <span className={`text-xs font-medium ${cls.muted}`}>{label}</span>
        {typeof deltaPct === 'number' && (
          <span
            className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 font-mono-num text-[10px] font-semibold ${
              deltaPct >= 0
                ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'
                : 'bg-rose-500/12 text-rose-600 dark:text-rose-400'
            }`}
          >
            {deltaPct >= 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
            {deltaPct >= 0 ? '+' : ''}
            {deltaPct.toFixed(1)}%
          </span>
        )}
      </div>
      <div className="font-mono-num text-2xl font-semibold tracking-tight" style={accent ? { color: accent } : undefined}>
        {value}
      </div>
      {sub && <span className={`text-[11px] ${cls.muted}`}>{sub}</span>}
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    Pending: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
    Preparing: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
    Ready: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300',
    'Out for Delivery': 'bg-purple-500/15 text-purple-700 dark:text-purple-300',
    Completed: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
    Approved: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
    Active: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
    Confirmed: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
    Paid: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
    Processed: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
    Available: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
    Seated: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
    Occupied: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
    Reserved: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
    Scheduled: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
    Draft: 'bg-slate-500/15 text-slate-700 dark:text-slate-300',
    Cleaning: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
    Cancelled: 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
    Refunded: 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
    'Partial Refund': 'bg-orange-500/15 text-orange-700 dark:text-orange-300',
    Hidden: 'bg-slate-500/15 text-slate-700 dark:text-slate-300',
    Ended: 'bg-slate-500/15 text-slate-700 dark:text-slate-300',
    Inactive: 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
  };
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap ${
        map[status] ?? 'bg-slate-500/15 text-slate-600 dark:text-slate-300'
      }`}
    >
      {status}
    </span>
  );
}

export function ModuleHeader({
  title,
  description,
  actions,
  dark,
}: {
  title: string;
  description: string;
  actions?: ReactNode;
  dark: boolean;
}) {
  const cls = getAdminClasses(dark);
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-1">
      <div>
        <h1 className="text-xl md:text-2xl font-semibold tracking-tight">{title}</h1>
        <p className={`text-xs mt-1 ${cls.muted}`}>{description}</p>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}

export function ExportButtons({
  onCsv,
  onPrint,
  dark,
}: {
  onCsv?: () => void;
  onPrint?: () => void;
  dark: boolean;
}) {
  const cls = getAdminClasses(dark);
  return (
    <>
      {onCsv && (
        <button
          type="button"
          onClick={onCsv}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${cls.btnSecondary}`}
        >
          <Download className="h-3.5 w-3.5" />
          <span>Export CSV</span>
        </button>
      )}
      {onPrint && (
        <button
          type="button"
          onClick={onPrint}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${cls.btnSecondary}`}
        >
          <Printer className="h-3.5 w-3.5" />
          <span>Print</span>
        </button>
      )}
    </>
  );
}

export function ColorHexField({
  label,
  value,
  onChange,
  dark,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
  dark: boolean;
}) {
  const cls = getAdminClasses(dark);
  return (
    <label className="block space-y-1">
      <span className={`text-[11px] font-medium ${cls.muted}`}>{label}</span>
      <div className="flex items-center gap-2">
        <input
          type="color"
          value={/^#[0-9a-fA-F]{6}$/.test(value) ? value : '#2b4c43'}
          onChange={(e) => onChange(e.target.value)}
          className="h-9 w-9 shrink-0 rounded-full border border-black/15 cursor-pointer bg-transparent p-0.5"
        />
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={`h-9 w-full rounded-xl border px-2.5 font-mono-num text-xs outline-none ${cls.input}`}
        />
      </div>
    </label>
  );
}
