import { ArrowDown, ArrowUp, Eye, EyeOff, LayoutGrid, SlidersHorizontal, AlertTriangle, Star } from 'lucide-react';
import { useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatMoney } from '../../../lib/exportUtils';
import type {
  AnalyticsPayload,
  CustomerReview,
  DashboardWidgetConfig,
  Ingredient,
} from '../../../types';
import { KpiCard, ModuleHeader, StatusBadge, getAdminClasses } from '../AdminPrimitives';

const CHART_COLORS = ['#1d453c', '#c85a32', '#3d7080', '#9f6b7b', '#6d7c58', '#d4a359'];

export function DashboardOverview({
  analytics,
  widgets,
  ingredients,
  reviews,
  currency,
  dark,
  onSaveWidgets,
  onNavigate,
}: {
  analytics: AnalyticsPayload;
  widgets: DashboardWidgetConfig[];
  ingredients: Ingredient[];
  reviews: CustomerReview[];
  currency: string;
  dark: boolean;
  onSaveWidgets: (next: DashboardWidgetConfig[]) => Promise<void>;
  onNavigate: (moduleId: string) => void;
}) {
  const cls = getAdminClasses(dark);
  const [customizing, setCustomizing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [draftWidgets, setDraftWidgets] = useState<DashboardWidgetConfig[]>(widgets);

  const activeWidgets = customizing ? draftWidgets : widgets;
  const lowStock = ingredients.filter((i) => i.stockQty <= i.reorderLevel);

  const moveWidget = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= draftWidgets.length) return;
    const copy = [...draftWidgets];
    const [item] = copy.splice(idx, 1);
    copy.splice(target, 0, item);
    setDraftWidgets(copy);
  };

  const toggleVisibility = (id: DashboardWidgetConfig['id']) => {
    setDraftWidgets((prev) => prev.map((w) => (w.id === id ? { ...w, visible: !w.visible } : w)));
  };

  const cycleSpan = (id: DashboardWidgetConfig['id']) => {
    setDraftWidgets((prev) =>
      prev.map((w) => (w.id === id ? { ...w, span: (w.span === 3 ? 1 : w.span + 1) as 1 | 2 | 3 } : w))
    );
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSaveWidgets(draftWidgets);
      setCustomizing(false);
    } finally {
      setSaving(false);
    }
  };

  const renderWidget = (w: DashboardWidgetConfig) => {
    const spanClass =
      w.span === 3 ? 'lg:col-span-3' : w.span === 2 ? 'lg:col-span-2' : 'lg:col-span-1';

    switch (w.id) {
      case 'revenue_overview':
        return (
          <div key={w.id} className={spanClass}>
            <KpiCard
              label="Gross Revenue"
              value={formatMoney(analytics.summary.revenue, currency)}
              sub={`Net: ${formatMoney(analytics.summary.netRevenue, currency)} after tax & refunds`}
              deltaPct={analytics.summary.revenueDeltaPct}
              dark={dark}
            />
          </div>
        );
      case 'today_orders':
        return (
          <div key={w.id} className={spanClass}>
            <KpiCard
              label="Orders in Period"
              value={String(analytics.summary.totalOrders)}
              sub={`AOV ${formatMoney(analytics.summary.averageOrderValue, currency)} · ${analytics.summary.completedOrders} completed`}
              deltaPct={analytics.summary.ordersDeltaPct}
              dark={dark}
            />
          </div>
        );
      case 'pending_orders':
        return (
          <div key={w.id} className={spanClass}>
            <KpiCard
              label="Active Kitchen Queue"
              value={String(analytics.summary.pendingOrders)}
              sub={`Avg prep ${analytics.summary.avgPrepMinutes} min · Cancel ${analytics.summary.cancellationRatePct}%`}
              dark={dark}
              accent={analytics.summary.pendingOrders > 4 ? '#c85a32' : undefined}
            />
          </div>
        );
      case 'active_reservations':
        return (
          <div key={w.id} className={spanClass}>
            <KpiCard
              label="Active Reservations"
              value={String(analytics.summary.reservationsCount)}
              sub={`Table utilization ${analytics.summary.tableUtilizationPct}% today`}
              dark={dark}
            />
          </div>
        );
      case 'sales_chart':
        return (
          <div key={w.id} className={`rounded-2xl border p-5 space-y-3 ${spanClass} ${cls.panel}`}>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Revenue vs Expenses Trend</h3>
              <button
                type="button"
                onClick={() => onNavigate('analytics-revenue')}
                className={`text-xs font-medium hover:underline cursor-pointer ${cls.muted}`}
              >
                Full analytics →
              </button>
            </div>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={analytics.revenueTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke={dark ? '#222d2b' : '#e6ebe9'} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: dark ? '#8ea09a' : '#5b6b65' }} />
                  <YAxis tick={{ fontSize: 11, fill: dark ? '#8ea09a' : '#5b6b65' }} />
                  <Tooltip />
                  <Area type="monotone" dataKey="revenue" name="Revenue" stroke="#1d453c" fill="#1d453c" fillOpacity={0.22} />
                  <Area type="monotone" dataKey="expenses" name="Expenses" stroke="#c85a32" fill="#c85a32" fillOpacity={0.14} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        );
      case 'order_status':
        return (
          <div key={w.id} className={`rounded-2xl border p-5 space-y-3 ${spanClass} ${cls.panel}`}>
            <h3 className="text-sm font-semibold">Order Status Breakdown</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={analytics.statusDistribution}
                    dataKey="count"
                    nameKey="status"
                    innerRadius={48}
                    outerRadius={78}
                    paddingAngle={2}
                  >
                    {analytics.statusDistribution.map((e, idx) => (
                      <Cell key={e.status} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="flex flex-wrap gap-2 justify-center">
              {analytics.statusDistribution.map((s, idx) => (
                <span key={s.status} className="inline-flex items-center gap-1.5 text-[11px]">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }} />
                  <span>{s.status} ({s.count})</span>
                </span>
              ))}
            </div>
          </div>
        );
      case 'popular_dishes':
        return (
          <div key={w.id} className={`rounded-2xl border p-5 space-y-3 ${spanClass} ${cls.panel}`}>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Best-Selling Dishes</h3>
              <button type="button" onClick={() => onNavigate('menu-all')} className={`text-xs hover:underline cursor-pointer ${cls.muted}`}>
                Manage menu →
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className={`border-b text-left ${cls.divider} ${cls.muted}`}>
                    <th className="py-2 pr-3 font-medium">Dish</th>
                    <th className="py-2 pr-3 font-medium">Category</th>
                    <th className="py-2 pr-3 font-medium text-right">Units</th>
                    <th className="py-2 text-right font-medium">Revenue</th>
                  </tr>
                </thead>
                <tbody>
                  {analytics.bestSellers.slice(0, 5).map((d) => (
                    <tr key={d.dishId} className={`border-b last:border-0 ${cls.divider}`}>
                      <td className="py-2.5 pr-3 font-medium">{d.name}</td>
                      <td className={`py-2.5 pr-3 ${cls.muted}`}>{d.category}</td>
                      <td className="py-2.5 pr-3 text-right font-mono-num">{d.units}</td>
                      <td className="py-2.5 text-right font-mono-num font-semibold">{formatMoney(d.revenue, currency)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        );
      case 'low_stock':
        return (
          <div key={w.id} className={`rounded-2xl border p-5 space-y-3 ${spanClass} ${cls.panel}`}>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold flex items-center gap-1.5">
                <AlertTriangle className="h-4 w-4 text-amber-500" /> Low-Stock Alerts
              </h3>
              <button type="button" onClick={() => onNavigate('menu-inventory')} className={`text-xs hover:underline cursor-pointer ${cls.muted}`}>
                Restock →
              </button>
            </div>
            {lowStock.length === 0 ? (
              <p className={`text-xs py-6 text-center ${cls.muted}`}>All ingredients are safely above reorder levels.</p>
            ) : (
              <div className="space-y-2">
                {lowStock.map((ing) => (
                  <div key={ing.id} className={`rounded-xl border p-3 flex items-center justify-between gap-2 ${cls.panelSub}`}>
                    <div>
                      <p className="text-xs font-medium">{ing.name}</p>
                      <p className={`text-[11px] ${cls.muted}`}>Reorder at {ing.reorderLevel} {ing.unit}</p>
                    </div>
                    <span className="font-mono-num text-xs font-semibold text-amber-600 dark:text-amber-400">
                      {ing.stockQty} {ing.unit}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      case 'recent_transactions':
        return (
          <div key={w.id} className={`rounded-2xl border p-5 space-y-3 ${spanClass} ${cls.panel}`}>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Recent Transactions</h3>
              <button type="button" onClick={() => onNavigate('ops-orders')} className={`text-xs hover:underline cursor-pointer ${cls.muted}`}>
                All orders →
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className={`border-b text-left ${cls.divider} ${cls.muted}`}>
                    <th className="py-2 pr-3 font-medium">Order</th>
                    <th className="py-2 pr-3 font-medium">Guest</th>
                    <th className="py-2 pr-3 font-medium">Status</th>
                    <th className="py-2 text-right font-medium">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {analytics.recentOrders.slice(0, 5).map((o) => (
                    <tr key={o.id} className={`border-b last:border-0 ${cls.divider}`}>
                      <td className="py-2.5 pr-3 font-mono-num font-semibold">{o.orderNumber}</td>
                      <td className="py-2.5 pr-3">{o.customerName}</td>
                      <td className="py-2.5 pr-3"><StatusBadge status={o.status} /></td>
                      <td className="py-2.5 text-right font-mono-num font-semibold">{formatMoney(o.total, currency)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        );
      case 'recent_reviews':
        return (
          <div key={w.id} className={`rounded-2xl border p-5 space-y-3 ${spanClass} ${cls.panel}`}>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Recent Guest Reviews</h3>
              <button type="button" onClick={() => onNavigate('cust-reviews')} className={`text-xs hover:underline cursor-pointer ${cls.muted}`}>
                Moderate →
              </button>
            </div>
            <div className="space-y-2.5">
              {reviews.slice(0, 3).map((r) => (
                <div key={r.id} className={`rounded-xl border p-3 space-y-1 ${cls.panelSub}`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium">{r.author}</span>
                    <span className="inline-flex items-center gap-0.5 text-[11px] font-mono-num text-amber-600 dark:text-amber-400">
                      <Star className="h-3 w-3" fill="currentColor" /> {r.rating}
                    </span>
                  </div>
                  <p className={`text-[11px] line-clamp-2 ${cls.muted}`}>&ldquo;{r.quote}&rdquo;</p>
                </div>
              ))}
            </div>
          </div>
        );
      case 'business_performance':
        return (
          <div key={w.id} className={`rounded-2xl border p-5 space-y-4 ${spanClass} ${cls.panel}`}>
            <h3 className="text-sm font-semibold">Unit Economics & Profit Summary</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: 'Net Revenue', val: formatMoney(analytics.summary.netRevenue, currency) },
                { label: 'Est. COGS', val: formatMoney(analytics.summary.estimatedCogs, currency) },
                { label: 'Expenses', val: formatMoney(analytics.summary.expensesTotal, currency) },
                {
                  label: 'Est. Operating Profit',
                  val: formatMoney(analytics.summary.estimatedProfit, currency),
                  highlight: true,
                },
              ].map((m) => (
                <div key={m.label} className={`rounded-xl border p-3 ${cls.panelSub}`}>
                  <p className={`text-[10px] ${cls.muted}`}>{m.label}</p>
                  <p className={`font-mono-num text-sm font-semibold mt-1 ${m.highlight ? (analytics.summary.estimatedProfit >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500') : ''}`}>
                    {m.val}
                  </p>
                </div>
              ))}
            </div>
            <p className={`text-[11px] ${cls.muted}`}>
              {analytics.summary.hasFullCostData
                ? 'Calculated strictly from recorded dish unit costs, refunds, taxes, and logged operating expenses.'
                : 'Some order items lack recorded cost price; add cost prices in Menu & Products for exact profit margins.'}
            </p>
          </div>
        );
      case 'customer_activity':
        return (
          <div key={w.id} className={`rounded-2xl border p-5 space-y-3 ${spanClass} ${cls.panel}`}>
            <h3 className="text-sm font-semibold">Customer Mix</h3>
            <div className="grid grid-cols-2 gap-3">
              <div className={`rounded-xl border p-3 ${cls.panelSub}`}>
                <p className={`text-[11px] ${cls.muted}`}>New Guests</p>
                <p className="font-mono-num text-xl font-semibold mt-1">{analytics.summary.newCustomers}</p>
              </div>
              <div className={`rounded-xl border p-3 ${cls.panelSub}`}>
                <p className={`text-[11px] ${cls.muted}`}>Returning</p>
                <p className="font-mono-num text-xl font-semibold mt-1">{analytics.summary.returningCustomers}</p>
              </div>
            </div>
            <p className={`text-[11px] ${cls.muted}`}>
              {analytics.summary.activeCustomers} total active dining profiles across registered accounts and orders.
            </p>
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <div className="space-y-6">
      <ModuleHeader
        title="Executive Operations Overview"
        description={`Real-time business intelligence for ${analytics.startDate} to ${analytics.endDate}`}
        dark={dark}
        actions={
          <button
            type="button"
            onClick={() => {
              if (!customizing) setDraftWidgets(widgets);
              setCustomizing((v) => !v);
            }}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium cursor-pointer ${cls.btnSecondary}`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>{customizing ? 'Cancel Layout Edit' : 'Customize Widgets'}</span>
          </button>
        }
      />

      {customizing && (
        <div className={`rounded-2xl border p-4 space-y-3 ${cls.panel}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold">
              <LayoutGrid className="h-4 w-4" />
              <span>Reorder, resize, or hide dashboard widgets — saved to database</span>
            </div>
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className={`rounded-xl px-4 py-1.5 text-xs font-semibold cursor-pointer ${cls.btnPrimary}`}
            >
              {saving ? 'Saving...' : 'Save Layout'}
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {draftWidgets.map((w, idx) => (
              <div
                key={w.id}
                className={`rounded-xl border px-3 py-2 flex items-center justify-between gap-2 text-xs ${cls.panelSub}`}
              >
                <span className={`truncate font-medium ${!w.visible ? 'opacity-45 line-through' : ''}`}>
                  {w.title}
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  <button type="button" onClick={() => cycleSpan(w.id)} title="Resize width" className="rounded-lg border border-current/20 px-1.5 py-0.5 font-mono-num text-[10px] cursor-pointer">
                    {w.span}x
                  </button>
                  <button type="button" onClick={() => moveWidget(idx, -1)} aria-label="Move up" className="p-1 cursor-pointer opacity-70 hover:opacity-100">
                    <ArrowUp className="h-3 w-3" />
                  </button>
                  <button type="button" onClick={() => moveWidget(idx, 1)} aria-label="Move down" className="p-1 cursor-pointer opacity-70 hover:opacity-100">
                    <ArrowDown className="h-3 w-3" />
                  </button>
                  <button type="button" onClick={() => toggleVisibility(w.id)} aria-label="Toggle visibility" className="p-1 cursor-pointer opacity-70 hover:opacity-100">
                    {w.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {activeWidgets.filter((w) => w.visible).map((w) => renderWidget(w))}
      </div>
    </div>
  );
}
