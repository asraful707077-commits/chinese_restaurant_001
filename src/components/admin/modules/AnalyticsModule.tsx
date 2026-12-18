import { useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiRequest } from '../../../lib/api';
import { downloadCsv, formatMoney, printReport } from '../../../lib/exportUtils';
import type { AnalyticsPayload } from '../../../types';
import { ExportButtons, KpiCard, ModuleHeader, getAdminClasses } from '../AdminPrimitives';

const PALETTE = ['#1d453c', '#c85a32', '#3d7080', '#9f6b7b', '#6d7c58', '#d4a359'];
const RANGES = [
  { id: 'today', label: 'Today' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: '7d', label: '7D' },
  { id: '30d', label: '30D' },
  { id: '90d', label: '90D' },
  { id: 'year', label: 'This Year' },
  { id: 'all', label: 'All Time' },
  { id: 'custom', label: 'Custom' },
];

export function AnalyticsModule({
  initialTab = 'revenue',
  currency,
  dark,
}: {
  initialTab?: 'revenue' | 'orders' | 'products' | 'customers' | 'financials' | 'operations';
  currency: string;
  dark: boolean;
}) {
  const cls = getAdminClasses(dark);
  const [tab, setTab] = useState(initialTab);
  const [range, setRange] = useState('30d');
  const [customStart, setCustomStart] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 14);
    return d.toISOString().slice(0, 10);
  });
  const [customEnd, setCustomEnd] = useState(() => new Date().toISOString().slice(0, 10));
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const qs =
      range === 'custom'
        ? `range=custom&start=${encodeURIComponent(customStart)}&end=${encodeURIComponent(customEnd)}`
        : `range=${encodeURIComponent(range)}`;
    apiRequest<AnalyticsPayload>(`/api/admin/analytics/enterprise?${qs}`, { auth: 'admin' })
      .then((res) => {
        if (active) setData(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [range, customStart, customEnd]);

  const handleExport = () => {
    if (!data) return;
    if (tab === 'products') {
      downloadCsv(
        `qingshi-products-${range}.csv`,
        ['Dish', 'Category', 'Units', 'Revenue', 'Est Cost', 'Est Profit'],
        data.bestSellers.map((d) => [d.name, d.category, d.units, d.revenue, d.cost, d.profit])
      );
    } else if (tab === 'customers') {
      downloadCsv(
        `qingshi-customers-${range}.csv`,
        ['Name', 'Email', 'Orders', 'Total Spent', 'Avg Order'],
        data.topCustomers.map((c) => [c.name, c.email, c.orders, c.spent, c.avgOrder])
      );
    } else {
      downloadCsv(
        `qingshi-analytics-${range}.csv`,
        ['Period', 'Revenue', 'Expenses', 'Profit', 'Orders'],
        data.revenueTrend.map((t) => [t.label, t.revenue, t.expenses, t.profit, t.orders])
      );
    }
  };

  return (
    <div className="space-y-6">
      <ModuleHeader
        title="Business Intelligence & Analytics"
        description={
          data
            ? `Database-verified metrics · ${data.startDate} through ${data.endDate}`
            : 'Loading live restaurant analytics...'
        }
        dark={dark}
        actions={<ExportButtons dark={dark} onCsv={handleExport} onPrint={printReport} />}
      />

      {/* Date Range & Category Tab Controls */}
      <div className={`rounded-2xl border p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${cls.panel}`}>
        <div className="flex flex-wrap gap-1.5">
          {(['revenue', 'orders', 'products', 'customers', 'financials', 'operations'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-medium capitalize cursor-pointer transition-colors ${
                tab === t ? cls.btnPrimary : `${cls.muted} hover:bg-black/5 dark:hover:bg-white/5`
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {RANGES.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setRange(r.id)}
              className={`rounded-full border px-3 py-1 text-[11px] font-medium cursor-pointer transition-colors ${
                range === r.id ? 'border-transparent ' + cls.btnPrimary : cls.btnSecondary
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {range === 'custom' && (
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="date"
            value={customStart}
            onChange={(e) => setCustomStart(e.target.value)}
            className={`h-9 rounded-xl border px-3 text-xs ${cls.input}`}
          />
          <span className={`text-xs ${cls.muted}`}>to</span>
          <input
            type="date"
            value={customEnd}
            onChange={(e) => setCustomEnd(e.target.value)}
            className={`h-9 rounded-xl border px-3 text-xs ${cls.input}`}
          />
        </div>
      )}

      {loading || !data ? (
        <div className={`rounded-2xl border p-12 text-center text-xs ${cls.panel} ${cls.muted}`}>
          Aggregating live database records...
        </div>
      ) : (
        <>
          {tab === 'revenue' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <KpiCard label="Gross Revenue" value={formatMoney(data.summary.revenue, currency)} deltaPct={data.summary.revenueDeltaPct} dark={dark} />
                <KpiCard label="Net Revenue" value={formatMoney(data.summary.netRevenue, currency)} sub="After tax & processed refunds" dark={dark} />
                <KpiCard label="Avg Order Value" value={formatMoney(data.summary.averageOrderValue, currency)} deltaPct={data.summary.ordersDeltaPct} dark={dark} />
                <KpiCard label="Delivery Fee Revenue" value={formatMoney(data.summary.deliveryRevenue, currency)} dark={dark} />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className={`lg:col-span-8 rounded-2xl border p-5 space-y-3 ${cls.panel}`}>
                  <h3 className="text-sm font-semibold">Revenue, Expenses & Operating Profit</h3>
                  <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={data.revenueTrend}>
                        <CartesianGrid strokeDasharray="3 3" stroke={dark ? '#222d2b' : '#e6ebe9'} />
                        <XAxis dataKey="label" tick={{ fontSize: 11, fill: dark ? '#8ea09a' : '#5b6b65' }} />
                        <YAxis tick={{ fontSize: 11, fill: dark ? '#8ea09a' : '#5b6b65' }} />
                        <Tooltip />
                        <Area type="monotone" dataKey="revenue" name="Revenue" stroke="#1d453c" fill="#1d453c" fillOpacity={0.22} />
                        <Area type="monotone" dataKey="expenses" name="Expenses" stroke="#c85a32" fill="#c85a32" fillOpacity={0.14} />
                        <Area type="monotone" dataKey="profit" name="Cash Delta" stroke="#3d7080" fill="#3d7080" fillOpacity={0.1} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className={`lg:col-span-4 rounded-2xl border p-5 space-y-3 ${cls.panel}`}>
                  <h3 className="text-sm font-semibold">Revenue by Payment Method</h3>
                  <div className="h-60">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={data.paymentDistribution} dataKey="revenue" nameKey="method" innerRadius={46} outerRadius={76}>
                          {data.paymentDistribution.map((e, i) => (
                            <Cell key={e.method} fill={PALETTE[i % PALETTE.length]} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="space-y-1.5 text-xs">
                    {data.paymentDistribution.map((p, i) => (
                      <div key={p.method} className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-2">
                          <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: PALETTE[i % PALETTE.length] }} />
                          <span>{p.method}</span>
                        </span>
                        <span className="font-mono-num font-medium">{formatMoney(p.revenue, currency)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className={`rounded-2xl border p-5 space-y-3 ${cls.panel}`}>
                <h3 className="text-sm font-semibold">Revenue by Food Category</h3>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.categoryBreakdown.slice(0, 8)}>
                      <CartesianGrid strokeDasharray="3 3" stroke={dark ? '#222d2b' : '#e6ebe9'} />
                      <XAxis dataKey="category" tick={{ fontSize: 10, fill: dark ? '#8ea09a' : '#5b6b65' }} />
                      <YAxis tick={{ fontSize: 11, fill: dark ? '#8ea09a' : '#5b6b65' }} />
                      <Tooltip />
                      <Bar dataKey="revenue" name="Revenue" fill="#1d453c" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          )}

          {tab === 'orders' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <KpiCard label="Total Orders" value={String(data.summary.totalOrders)} dark={dark} />
                <KpiCard label="Completed" value={String(data.summary.completedOrders)} dark={dark} />
                <KpiCard label="Cancelled" value={String(data.summary.cancelledOrders)} sub={`${data.summary.cancellationRatePct}% rate`} dark={dark} />
                <KpiCard label="Avg Prep Time" value={`${data.summary.avgPrepMinutes} min`} dark={dark} />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className={`rounded-2xl border p-5 space-y-3 ${cls.panel}`}>
                  <h3 className="text-sm font-semibold">Orders by Weekday</h3>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={data.weekdayDistribution}>
                        <CartesianGrid strokeDasharray="3 3" stroke={dark ? '#222d2b' : '#e6ebe9'} />
                        <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Bar dataKey="orders" name="Orders" fill="#3d7080" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
                <div className={`rounded-2xl border p-5 space-y-3 ${cls.panel}`}>
                  <h3 className="text-sm font-semibold">Peak Ordering Hours</h3>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={data.peakHours}>
                        <CartesianGrid strokeDasharray="3 3" stroke={dark ? '#222d2b' : '#e6ebe9'} />
                        <XAxis dataKey="hour" tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Line type="monotone" dataKey="orders" stroke="#c85a32" strokeWidth={2.5} dot={{ r: 4 }} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              <div className={`rounded-2xl border p-5 space-y-3 ${cls.panel}`}>
                <h3 className="text-sm font-semibold">Delivery vs Pickup</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {data.fulfillmentDistribution.map((f) => (
                    <div key={f.type} className={`rounded-xl border p-4 flex items-center justify-between ${cls.panelSub}`}>
                      <div>
                        <p className="text-sm font-semibold">{f.type}</p>
                        <p className={`text-xs ${cls.muted}`}>{f.count} orders</p>
                      </div>
                      <span className="font-mono-num text-base font-semibold">{formatMoney(f.revenue, currency)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'products' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className={`lg:col-span-8 rounded-2xl border p-5 space-y-3 ${cls.panel}`}>
                  <h3 className="text-sm font-semibold">Top-Selling Dishes & Profitability</h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className={`border-b text-left ${cls.divider} ${cls.muted}`}>
                          <th className="py-2 pr-3">Dish</th>
                          <th className="py-2 pr-3">Category</th>
                          <th className="py-2 pr-3 text-right">Qty</th>
                          <th className="py-2 pr-3 text-right">Revenue</th>
                          <th className="py-2 pr-3 text-right">Est Cost</th>
                          <th className="py-2 text-right">Gross Profit</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.bestSellers.map((d) => (
                          <tr key={d.dishId} className={`border-b last:border-0 ${cls.divider}`}>
                            <td className="py-2.5 pr-3 font-medium">{d.name}</td>
                            <td className={`py-2.5 pr-3 ${cls.muted}`}>{d.category}</td>
                            <td className="py-2.5 pr-3 text-right font-mono-num">{d.units}</td>
                            <td className="py-2.5 pr-3 text-right font-mono-num">{formatMoney(d.revenue, currency)}</td>
                            <td className={`py-2.5 pr-3 text-right font-mono-num ${cls.muted}`}>{formatMoney(d.cost, currency)}</td>
                            <td className="py-2.5 text-right font-mono-num font-semibold text-emerald-600 dark:text-emerald-400">
                              {formatMoney(d.profit, currency)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className={`lg:col-span-4 rounded-2xl border p-5 space-y-3 ${cls.panel}`}>
                  <h3 className="text-sm font-semibold">Popular Dish Combinations</h3>
                  {data.popularCombos.length === 0 ? (
                    <p className={`text-xs ${cls.muted}`}>More multi-item orders will populate pair insights.</p>
                  ) : (
                    <div className="space-y-2">
                      {data.popularCombos.map((c) => (
                        <div key={c.pair} className={`rounded-xl border p-3 flex items-center justify-between gap-2 text-xs ${cls.panelSub}`}>
                          <span className="truncate">{c.pair}</span>
                          <span className="font-mono-num font-semibold shrink-0">{c.count}×</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className={`rounded-2xl border p-5 space-y-3 ${cls.panel}`}>
                <h3 className="text-sm font-semibold">Slowest-Moving Menu Items</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {data.leastSellers.slice(0, 8).map((d) => (
                    <div key={d.dishId} className={`rounded-xl border p-3 ${cls.panelSub}`}>
                      <p className="text-xs font-medium truncate">{d.name}</p>
                      <p className={`text-[11px] ${cls.muted}`}>{d.category}</p>
                      <p className="font-mono-num text-xs font-semibold mt-1">{d.units} sold</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'customers' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <KpiCard label="Total Active Customers" value={String(data.summary.activeCustomers)} dark={dark} />
                <KpiCard label="New Customers" value={String(data.summary.newCustomers)} dark={dark} />
                <KpiCard label="Returning Guests" value={String(data.summary.returningCustomers)} dark={dark} />
              </div>

              <div className={`rounded-2xl border p-5 space-y-3 ${cls.panel}`}>
                <h3 className="text-sm font-semibold">Top Customers by Lifetime Spend</h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className={`border-b text-left ${cls.divider} ${cls.muted}`}>
                        <th className="py-2 pr-3">Guest</th>
                        <th className="py-2 pr-3">Email</th>
                        <th className="py-2 pr-3 text-right">Orders</th>
                        <th className="py-2 pr-3 text-right">Avg Order</th>
                        <th className="py-2 text-right">Total Spend</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.topCustomers.map((c) => (
                        <tr key={c.email} className={`border-b last:border-0 ${cls.divider}`}>
                          <td className="py-2.5 pr-3 font-medium">{c.name}</td>
                          <td className={`py-2.5 pr-3 ${cls.muted}`}>{c.email}</td>
                          <td className="py-2.5 pr-3 text-right font-mono-num">{c.orders}</td>
                          <td className="py-2.5 pr-3 text-right font-mono-num">{formatMoney(c.avgOrder, currency)}</td>
                          <td className="py-2.5 text-right font-mono-num font-semibold">{formatMoney(c.spent, currency)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {tab === 'financials' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <KpiCard label="Gross Revenue" value={formatMoney(data.summary.revenue, currency)} dark={dark} />
                <KpiCard label="Operating Expenses" value={formatMoney(data.summary.expensesTotal, currency)} dark={dark} />
                <KpiCard label="Refunds + Discounts" value={formatMoney(data.summary.refundsTotal + data.summary.discountsTotal, currency)} dark={dark} />
                <KpiCard label="Taxes Collected" value={formatMoney(data.summary.taxesTotal, currency)} dark={dark} />
              </div>

              <div className={`rounded-2xl border p-6 space-y-4 ${cls.panel}`}>
                <h3 className="text-sm font-semibold">Profit & Loss Statement (Period Estimate)</h3>
                <div className="space-y-2.5 text-xs max-w-xl">
                  {[
                    { label: 'Gross Sales Revenue', val: data.summary.revenue, bold: true },
                    { label: 'Less: Sales Tax Remitted', val: -data.summary.taxesTotal },
                    { label: 'Less: Refunds Issued', val: -data.summary.refundsTotal },
                    { label: 'Net Revenue', val: data.summary.netRevenue, bold: true },
                    { label: 'Less: Estimated Dish COGS', val: -data.summary.estimatedCogs },
                    { label: 'Less: Logged Operating Expenses', val: -data.summary.expensesTotal },
                    { label: 'Estimated Operating Profit', val: data.summary.estimatedProfit, bold: true },
                  ].map((row) => (
                    <div
                      key={row.label}
                      className={`flex items-center justify-between py-2 border-b last:border-0 ${cls.divider} ${
                        row.bold ? 'font-semibold text-sm' : cls.muted
                      }`}
                    >
                      <span>{row.label}</span>
                      <span className="font-mono-num">{formatMoney(row.val, currency)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'operations' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <KpiCard label="Avg Kitchen Prep Time" value={`${data.summary.avgPrepMinutes} min`} dark={dark} />
              <KpiCard label="Table Utilization Today" value={`${data.summary.tableUtilizationPct}%`} dark={dark} />
              <KpiCard label="Active Reservations" value={String(data.summary.reservationsCount)} dark={dark} />
              <KpiCard label="Cancellation Rate" value={`${data.summary.cancellationRatePct}%`} dark={dark} />
            </div>
          )}
        </>
      )}
    </div>
  );
}
