import { Plus, RotateCcw, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { apiRequest } from '../../../lib/api';
import { downloadCsv, formatMoney, formatShortDate, printReport } from '../../../lib/exportUtils';
import type { Expense, Order, Refund } from '../../../types';
import { ExportButtons, KpiCard, ModuleHeader, StatusBadge, getAdminClasses } from '../AdminPrimitives';

const EXPENSE_CATEGORIES: Expense['category'][] = [
  'Ingredients',
  'Labor',
  'Rent & Utilities',
  'Marketing',
  'Equipment',
  'Packaging',
  'Other',
];

export function FinanceModule({
  view,
  orders,
  expenses,
  refunds,
  currency,
  dark,
  onReload,
}: {
  view: 'fin-revenue' | 'fin-expenses' | 'fin-payments' | 'fin-refunds' | 'fin-tax' | 'fin-discounts' | 'fin-reports';
  orders: Order[];
  expenses: Expense[];
  refunds: Refund[];
  currency: string;
  dark: boolean;
  onReload: () => Promise<void>;
}) {
  const cls = getAdminClasses(dark);
  const [paymentFilter, setPaymentFilter] = useState<'All' | Order['paymentStatus']>('All');
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const [newExp, setNewExp] = useState({
    date: new Date().toISOString().slice(0, 10),
    category: 'Ingredients' as Expense['category'],
    vendor: '',
    description: '',
    amount: 0,
    paymentMethod: 'Corporate Card' as Expense['paymentMethod'],
    recurring: false,
  });

  const [newRefund, setNewRefund] = useState({ orderId: '', amount: 0, reason: '' });

  const metrics = useMemo(() => {
    const valid = orders.filter((o) => o.status !== 'Cancelled');
    const grossRevenue = valid.reduce((s, o) => s + o.total, 0);
    const taxes = valid.reduce((s, o) => s + o.tax, 0);
    const discounts = valid.reduce((s, o) => s + o.discount, 0);
    const deliveryFees = valid.reduce((s, o) => s + o.deliveryFee, 0);
    const totalExpenses = expenses.reduce((s, e) => s + e.amount, 0);
    const totalRefunds = refunds.reduce((s, r) => s + r.amount, 0);
    const netProfit = grossRevenue - totalRefunds - totalExpenses;
    const marginPct = grossRevenue > 0 ? (netProfit / grossRevenue) * 100 : 0;
    return { valid, grossRevenue, taxes, discounts, deliveryFees, totalExpenses, totalRefunds, netProfit, marginPct };
  }, [orders, expenses, refunds]);

  const flash = (t: string) => {
    setMsg(t);
    setErr('');
    window.setTimeout(() => setMsg(''), 3000);
  };

  const addExpense = async () => {
    if (!newExp.vendor.trim() || newExp.amount <= 0) {
      setErr('Enter vendor name and a positive expense amount.');
      return;
    }
    setErr('');
    try {
      await apiRequest('/api/admin/expenses', {
        method: 'POST',
        auth: 'admin',
        body: JSON.stringify(newExp),
      });
      setNewExp({
        date: new Date().toISOString().slice(0, 10),
        category: 'Ingredients',
        vendor: '',
        description: '',
        amount: 0,
        paymentMethod: 'Corporate Card',
        recurring: false,
      });
      flash('Expense logged.');
      await onReload();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Unable to save expense.');
    }
  };

  const deleteExpense = async (id: string) => {
    await apiRequest(`/api/admin/expenses/${id}`, { method: 'DELETE', auth: 'admin' });
    await onReload();
  };

  const submitRefund = async () => {
    if (!newRefund.orderId) {
      setErr('Select an order to refund.');
      return;
    }
    setErr('');
    try {
      await apiRequest('/api/admin/refunds', {
        method: 'POST',
        auth: 'admin',
        body: JSON.stringify(newRefund),
      });
      setNewRefund({ orderId: '', amount: 0, reason: '' });
      flash('Refund processed.');
      await onReload();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Refund failed.');
    }
  };

  if (view === 'fin-expenses') {
    const byCat = EXPENSE_CATEGORIES.map((cat) => ({
      cat,
      total: expenses.filter((e) => e.category === cat).reduce((s, e) => s + e.amount, 0),
    })).filter((c) => c.total > 0);

    return (
      <div className="space-y-6">
        <ModuleHeader
          title="Expenses Ledger"
          description="Record supplier invoices, payroll, utilities, packaging, and marketing spend."
          dark={dark}
          actions={
            <ExportButtons
              dark={dark}
              onCsv={() =>
                downloadCsv(
                  'qingshi-expenses',
                  ['Date', 'Category', 'Vendor', 'Description', 'Method', 'Amount'],
                  expenses.map((e) => [e.date, e.category, e.vendor, e.description, e.paymentMethod, e.amount.toFixed(2)])
                )
              }
            />
          }
        />
        {msg && <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-xs text-emerald-600 dark:text-emerald-400">{msg}</div>}
        {err && <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs text-rose-500">{err}</div>}

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard label="Total Expenses" value={formatMoney(metrics.totalExpenses, currency)} dark={dark} />
          <KpiCard label="Entries Logged" value={String(expenses.length)} dark={dark} />
          <KpiCard label="Recurring Items" value={String(expenses.filter((e) => e.recurring).length)} dark={dark} />
          <KpiCard label="Top Category" value={byCat.sort((a, b) => b.total - a.total)[0]?.cat ?? '—'} dark={dark} />
        </div>

        <div className={`rounded-2xl border p-5 space-y-3 ${cls.panel}`}>
          <h3 className="text-sm font-semibold">Log Expense</h3>
          <div className="grid grid-cols-1 md:grid-cols-6 gap-3">
            <input
              type="date"
              value={newExp.date}
              onChange={(e) => setNewExp({ ...newExp, date: e.target.value })}
              className={`rounded-xl border px-3 py-2 text-xs outline-none ${cls.input}`}
            />
            <select
              value={newExp.category}
              onChange={(e) => setNewExp({ ...newExp, category: e.target.value as Expense['category'] })}
              className={`rounded-xl border px-3 py-2 text-xs outline-none ${cls.input}`}
            >
              {EXPENSE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
            <input
              type="text"
              placeholder="Vendor"
              value={newExp.vendor}
              onChange={(e) => setNewExp({ ...newExp, vendor: e.target.value })}
              className={`rounded-xl border px-3 py-2 text-xs outline-none ${cls.input}`}
            />
            <input
              type="text"
              placeholder="Description"
              value={newExp.description}
              onChange={(e) => setNewExp({ ...newExp, description: e.target.value })}
              className={`rounded-xl border px-3 py-2 text-xs outline-none ${cls.input}`}
            />
            <input
              type="number"
              step="0.01"
              min={0}
              placeholder="Amount"
              value={newExp.amount || ''}
              onChange={(e) => setNewExp({ ...newExp, amount: Number(e.target.value) })}
              className={`rounded-xl border px-3 py-2 text-xs font-mono-num outline-none ${cls.input}`}
            />
            <button
              type="button"
              onClick={addExpense}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-medium cursor-pointer ${cls.btnPrimary}`}
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Log</span>
            </button>
          </div>
        </div>

        <div className={`rounded-2xl border overflow-hidden ${cls.panel}`}>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className={dark ? 'bg-[#172022] text-[#8ea09a]' : 'bg-[#f8faf9] text-[#5b6b65]'}>
                <tr>
                  <th className="text-left font-medium px-4 py-3">Date</th>
                  <th className="text-left font-medium px-4 py-3">Category</th>
                  <th className="text-left font-medium px-4 py-3">Vendor</th>
                  <th className="text-left font-medium px-4 py-3">Description</th>
                  <th className="text-right font-medium px-4 py-3">Amount</th>
                  <th className="text-right font-medium px-4 py-3">Delete</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${cls.divider}`}>
                {expenses.map((e) => (
                  <tr key={e.id} className={cls.rowHover}>
                    <td className="px-4 py-3 font-mono-num">{e.date}</td>
                    <td className="px-4 py-3">{e.category}</td>
                    <td className="px-4 py-3 font-medium">{e.vendor}</td>
                    <td className={`px-4 py-3 ${cls.muted}`}>{e.description}</td>
                    <td className="px-4 py-3 text-right font-mono-num font-semibold">{formatMoney(e.amount, currency)}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => deleteExpense(e.id)}
                        className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  if (view === 'fin-refunds') {
    const refundableOrders = orders.filter((o) => o.paymentStatus !== 'Refunded');
    return (
      <div className="space-y-6">
        <ModuleHeader
          title="Refunds Management"
          description="Issue full or partial order refunds with server-side validation against the original order total."
          dark={dark}
          actions={
            <ExportButtons
              dark={dark}
              onCsv={() =>
                downloadCsv(
                  'qingshi-refunds',
                  ['Order', 'Guest', 'Amount', 'Reason', 'Processed By', 'Date'],
                  refunds.map((r) => [r.orderNumber, r.customerName, r.amount.toFixed(2), r.reason, r.processedBy ?? '', formatShortDate(r.createdAt)])
                )
              }
            />
          }
        />
        {msg && <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-xs text-emerald-600 dark:text-emerald-400">{msg}</div>}
        {err && <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs text-rose-500">{err}</div>}

        <div className={`rounded-2xl border p-5 space-y-3 ${cls.panel}`}>
          <h3 className="text-sm font-semibold">Process Refund</h3>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <select
              value={newRefund.orderId}
              onChange={(e) => {
                const ord = orders.find((o) => o.id === e.target.value);
                setNewRefund({ orderId: e.target.value, amount: ord ? ord.total : 0, reason: newRefund.reason });
              }}
              className={`rounded-xl border px-3 py-2 text-xs outline-none ${cls.input}`}
            >
              <option value="">Select order...</option>
              {refundableOrders.slice(0, 60).map((o) => (
                <option key={o.id} value={o.id}>
                  {o.orderNumber} · {o.customerName} ({formatMoney(o.total, currency)})
                </option>
              ))}
            </select>
            <input
              type="number"
              step="0.01"
              min={0.01}
              placeholder="Refund amount"
              value={newRefund.amount || ''}
              onChange={(e) => setNewRefund({ ...newRefund, amount: Number(e.target.value) })}
              className={`rounded-xl border px-3 py-2 text-xs font-mono-num outline-none ${cls.input}`}
            />
            <input
              type="text"
              placeholder="Reason for refund"
              value={newRefund.reason}
              onChange={(e) => setNewRefund({ ...newRefund, reason: e.target.value })}
              className={`rounded-xl border px-3 py-2 text-xs outline-none ${cls.input}`}
            />
            <button
              type="button"
              onClick={submitRefund}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-medium cursor-pointer ${cls.btnPrimary}`}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Issue Refund</span>
            </button>
          </div>
        </div>

        <div className={`rounded-2xl border overflow-hidden ${cls.panel}`}>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className={dark ? 'bg-[#172022] text-[#8ea09a]' : 'bg-[#f8faf9] text-[#5b6b65]'}>
                <tr>
                  <th className="text-left font-medium px-4 py-3">Order</th>
                  <th className="text-left font-medium px-4 py-3">Guest</th>
                  <th className="text-left font-medium px-4 py-3">Reason</th>
                  <th className="text-left font-medium px-4 py-3">Status</th>
                  <th className="text-right font-medium px-4 py-3">Amount</th>
                  <th className="text-left font-medium px-4 py-3">Date</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${cls.divider}`}>
                {refunds.map((r) => (
                  <tr key={r.id} className={cls.rowHover}>
                    <td className="px-4 py-3 font-mono-num font-medium">{r.orderNumber}</td>
                    <td className="px-4 py-3">{r.customerName}</td>
                    <td className={`px-4 py-3 ${cls.muted}`}>{r.reason}</td>
                    <td className="px-4 py-3"><StatusBadge status={r.status} /></td>
                    <td className="px-4 py-3 text-right font-mono-num font-semibold text-rose-500">-{formatMoney(r.amount, currency)}</td>
                    <td className={`px-4 py-3 ${cls.muted}`}>{formatShortDate(r.createdAt)}</td>
                  </tr>
                ))}
                {refunds.length === 0 && (
                  <tr>
                    <td colSpan={6} className={`px-4 py-8 text-center ${cls.muted}`}>No refunds processed.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  const paymentRows = orders.filter((o) => (paymentFilter === 'All' ? true : o.paymentStatus === paymentFilter));

  return (
    <div className="space-y-6">
      <ModuleHeader
        title={
          view === 'fin-payments'
            ? 'Payments Log'
            : view === 'fin-tax'
            ? 'Tax Summary'
            : view === 'fin-discounts'
            ? 'Discounts & Coupons Impact'
            : view === 'fin-reports'
            ? 'Financial Reports (P&L)'
            : 'Revenue Ledger'
        }
        description="Real financial summary calculated directly from orders, refunds, taxes, discounts, and logged expenses."
        dark={dark}
        actions={
          <ExportButtons
            dark={dark}
            onPrint={printReport}
            onCsv={() =>
              downloadCsv(
                'qingshi-financial-ledger',
                ['Order', 'Guest', 'Method', 'Payment Status', 'Subtotal', 'Discount', 'Tax', 'Delivery', 'Total', 'Date'],
                paymentRows.map((o) => [
                  o.orderNumber,
                  o.customerName,
                  o.paymentMethod,
                  o.paymentStatus,
                  o.subtotal.toFixed(2),
                  o.discount.toFixed(2),
                  o.tax.toFixed(2),
                  o.deliveryFee.toFixed(2),
                  o.total.toFixed(2),
                  formatShortDate(o.createdAt),
                ])
              )
            }
          />
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard label="Gross Revenue" value={formatMoney(metrics.grossRevenue, currency)} dark={dark} />
        <KpiCard label="Expenses" value={formatMoney(metrics.totalExpenses, currency)} dark={dark} />
        <KpiCard label="Refunds" value={formatMoney(metrics.totalRefunds, currency)} dark={dark} />
        <KpiCard
          label="Net Operating Profit"
          value={formatMoney(metrics.netProfit, currency)}
          sub={`${metrics.marginPct.toFixed(1)}% margin`}
          dark={dark}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <KpiCard label="Collected Sales Tax" value={formatMoney(metrics.taxes, currency)} dark={dark} />
        <KpiCard label="Discounts Granted" value={formatMoney(metrics.discounts, currency)} dark={dark} />
        <KpiCard label="Delivery Fee Revenue" value={formatMoney(metrics.deliveryFees, currency)} dark={dark} />
      </div>

      <div className={`rounded-2xl border overflow-hidden ${cls.panel}`}>
        <div className={`p-4 border-b flex flex-wrap items-center justify-between gap-2 ${cls.divider}`}>
          <h3 className="text-sm font-semibold">Transaction Ledger</h3>
          <div className="flex flex-wrap gap-1.5">
            {(['All', 'Paid', 'Due on Arrival', 'Refunded', 'Partial Refund'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setPaymentFilter(st)}
                className={`rounded-full border px-3 py-1 text-[11px] font-medium cursor-pointer ${
                  paymentFilter === st ? cls.btnPrimary + ' border-transparent' : cls.btnSecondary
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className={dark ? 'bg-[#172022] text-[#8ea09a]' : 'bg-[#f8faf9] text-[#5b6b65]'}>
              <tr>
                <th className="text-left font-medium px-4 py-3">Order</th>
                <th className="text-left font-medium px-4 py-3">Guest</th>
                <th className="text-left font-medium px-4 py-3">Method</th>
                <th className="text-left font-medium px-4 py-3">Payment</th>
                <th className="text-right font-medium px-4 py-3">Discount</th>
                <th className="text-right font-medium px-4 py-3">Tax</th>
                <th className="text-right font-medium px-4 py-3">Total</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${cls.divider}`}>
              {paymentRows.slice(0, 80).map((o) => (
                <tr key={o.id} className={cls.rowHover}>
                  <td className="px-4 py-3 font-mono-num font-medium">{o.orderNumber}</td>
                  <td className="px-4 py-3">{o.customerName}</td>
                  <td className={`px-4 py-3 ${cls.muted}`}>{o.paymentMethod.replace(/_/g, ' ')}</td>
                  <td className="px-4 py-3"><StatusBadge status={o.paymentStatus} /></td>
                  <td className="px-4 py-3 text-right font-mono-num">{o.discount ? `-${formatMoney(o.discount, currency)}` : '—'}</td>
                  <td className="px-4 py-3 text-right font-mono-num">{formatMoney(o.tax, currency)}</td>
                  <td className="px-4 py-3 text-right font-mono-num font-semibold">{formatMoney(o.total, currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
