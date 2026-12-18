import { Clock, Flame, Plus, Truck, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { apiRequest } from '../../../lib/api';
import { downloadCsv, formatMoney, formatShortDate } from '../../../lib/exportUtils';
import type { Order, OrderStatus, Reservation, ReservationStatus, RestaurantTable } from '../../../types';
import { ExportButtons, ModuleHeader, StatusBadge, getAdminClasses } from '../AdminPrimitives';

const ORDER_STATUSES: OrderStatus[] = [
  'Pending',
  'Preparing',
  'Ready',
  'Out for Delivery',
  'Completed',
  'Cancelled',
];

const TABLE_ZONES: RestaurantTable['zone'][] = [
  'Courtyard Pool',
  'Main Salon',
  'Moon Gate Alcove',
  'Tea Counter',
  'Private Room',
];

export function OperationsModule({
  view,
  orders,
  reservations,
  tables,
  currency,
  dark,
  onReload,
}: {
  view: 'ops-live' | 'ops-orders' | 'ops-history' | 'ops-kitchen' | 'ops-delivery' | 'ops-tables' | 'ops-reservations';
  orders: Order[];
  reservations: Reservation[];
  tables: RestaurantTable[];
  currency: string;
  dark: boolean;
  onReload: () => Promise<void>;
}) {
  const cls = getAdminClasses(dark);
  const [search, setSearch] = useState('');
  const [nowTick, setNowTick] = useState(Date.now());
  const [newTable, setNewTable] = useState({ label: '', zone: 'Main Salon' as RestaurantTable['zone'], capacity: 4 });
  const [error, setError] = useState('');

  // Live timer tick for Kitchen Display System
  useEffect(() => {
    if (view !== 'ops-kitchen') return;
    const t = window.setInterval(() => setNowTick(Date.now()), 10_000);
    return () => window.clearInterval(t);
  }, [view]);

  const updateOrderStatus = async (orderId: string, status: OrderStatus) => {
    setError('');
    try {
      await apiRequest(`/api/admin/orders/${orderId}/status`, {
        method: 'PATCH',
        auth: 'admin',
        body: JSON.stringify({ status }),
      });
      await onReload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update order.');
    }
  };

  const updateOrderOps = async (orderId: string, payload: { courierName?: string; priority?: 'normal' | 'high' | 'rush' }) => {
    try {
      await apiRequest(`/api/admin/orders/${orderId}/ops`, {
        method: 'PATCH',
        auth: 'admin',
        body: JSON.stringify(payload),
      });
      await onReload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update delivery/priority.');
    }
  };

  const updateReservation = async (id: string, patch: { status?: ReservationStatus; tableId?: string }) => {
    try {
      await apiRequest(`/api/admin/reservations/${id}`, {
        method: 'PATCH',
        auth: 'admin',
        body: JSON.stringify(patch),
      });
      await onReload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update reservation.');
    }
  };

  const handleAddTable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTable.label.trim()) return;
    try {
      await apiRequest('/api/admin/tables', {
        method: 'POST',
        auth: 'admin',
        body: JSON.stringify(newTable),
      });
      setNewTable({ label: '', zone: 'Main Salon', capacity: 4 });
      await onReload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add table.');
    }
  };

  const handleTableStatus = async (id: string, status: NonNullable<RestaurantTable['status']>) => {
    await apiRequest(`/api/admin/tables/${id}`, {
      method: 'PATCH',
      auth: 'admin',
      body: JSON.stringify({ status }),
    });
    await onReload();
  };

  const filteredOrders = orders.filter((o) => {
    if (view === 'ops-live' && !['Pending', 'Preparing', 'Ready', 'Out for Delivery'].includes(o.status)) return false;
    if (view === 'ops-history' && !['Completed', 'Cancelled'].includes(o.status)) return false;
    if (view === 'ops-delivery' && o.fulfillment !== 'delivery') return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return `${o.orderNumber} ${o.customerName} ${o.customerEmail}`.toLowerCase().includes(q);
    }
    return true;
  });

  // DEDICATED KITCHEN DISPLAY SYSTEM (KDS)
  if (view === 'ops-kitchen') {
    const queue = orders.filter((o) => ['Pending', 'Preparing', 'Ready'].includes(o.status));
    const lanes: { status: OrderStatus; title: string; next?: OrderStatus; action?: string }[] = [
      { status: 'Pending', title: 'New Tickets', next: 'Preparing', action: 'Start Prep' },
      { status: 'Preparing', title: 'On the Flame', next: 'Ready', action: 'Mark Ready' },
      { status: 'Ready', title: 'Pass / Ready', next: 'Completed', action: 'Complete' },
    ];

    return (
      <div className="space-y-6">
        <ModuleHeader
          title="Kitchen Display System (KDS)"
          description="Live ticket queue with elapsed preparation timers, dietary notes, and priority escalation."
          dark={dark}
        />
        {error && <p className="text-xs text-rose-500">{error}</p>}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {lanes.map((lane) => {
            const laneOrders = queue.filter((o) => o.status === lane.status);
            return (
              <div key={lane.status} className={`rounded-2xl border p-4 space-y-3 min-h-[420px] ${cls.panel}`}>
                <div className="flex items-center justify-between border-b pb-2.5 border-current/10">
                  <h2 className="text-sm font-semibold">{lane.title}</h2>
                  <span className="font-mono-num rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                    {laneOrders.length}
                  </span>
                </div>

                {laneOrders.length === 0 ? (
                  <p className={`text-xs py-12 text-center ${cls.muted}`}>No active tickets in {lane.title.toLowerCase()}.</p>
                ) : (
                  <div className="space-y-3">
                    {laneOrders.map((ord) => {
                      const elapsedMin = Math.max(0, Math.floor((nowTick - new Date(ord.createdAt).getTime()) / 60_000));
                      const late = elapsedMin >= 20;
                      return (
                        <div
                          key={ord.id}
                          className={`rounded-xl border p-4 space-y-3 ${
                            ord.priority === 'rush'
                              ? 'border-rose-500/60 bg-rose-500/5'
                              : late
                              ? 'border-amber-500/50'
                              : ''
                          } ${cls.panelSub}`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono-num text-sm font-semibold">{ord.orderNumber}</span>
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono-num text-[10px] font-semibold ${
                                  late ? 'bg-amber-500/20 text-amber-600 dark:text-amber-300' : 'bg-slate-500/15'
                                }`}
                              >
                                <Clock className="h-3 w-3" /> {elapsedMin}m
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  updateOrderOps(ord.id, {
                                    priority: ord.priority === 'rush' ? 'normal' : 'rush',
                                  })
                                }
                                title="Toggle Rush Priority"
                                className={`rounded-full p-1 cursor-pointer ${
                                  ord.priority === 'rush' ? 'bg-rose-500 text-white' : 'opacity-45 hover:opacity-100'
                                }`}
                              >
                                <Flame className="h-3 w-3" />
                              </button>
                            </div>
                          </div>

                          <div className={`text-[11px] flex items-center justify-between ${cls.muted}`}>
                            <span>{ord.customerName}</span>
                            <span className="uppercase font-medium">{ord.fulfillment}</span>
                          </div>

                          <ul className="space-y-1.5 border-y py-2.5 border-current/10 text-xs">
                            {ord.items.map((item, idx) => (
                              <li key={`${ord.id}-${idx}`} className="space-y-0.5">
                                <div className="flex items-start justify-between gap-2 font-medium">
                                  <span>
                                    <span className="font-mono-num mr-1.5">{item.quantity}×</span>
                                    {item.name}
                                  </span>
                                </div>
                                {item.selections.length > 0 && (
                                  <p className={`text-[11px] pl-5 ${cls.muted}`}>
                                    {item.selections.map((s) => s.label).join(' · ')}
                                  </p>
                                )}
                                {item.note && (
                                  <p className="text-[11px] pl-5 text-amber-600 dark:text-amber-400">
                                    Note: {item.note}
                                  </p>
                                )}
                              </li>
                            ))}
                          </ul>

                          {lane.next && (
                            <button
                              type="button"
                              onClick={() => updateOrderStatus(ord.id, lane.next!)}
                              className={`w-full rounded-xl py-2 text-xs font-semibold cursor-pointer ${cls.btnPrimary}`}
                            >
                              {lane.action}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // TABLE MANAGEMENT
  if (view === 'ops-tables') {
    return (
      <div className="space-y-6">
        <ModuleHeader
          title="Dining Room & Table Management"
          description="Live occupancy across Courtyard Pool, Main Salon, Alcove, Tea Counter, and Private Room."
          dark={dark}
        />

        <form onSubmit={handleAddTable} className={`rounded-2xl border p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end ${cls.panel}`}>
          <label className="space-y-1">
            <span className={`text-[11px] ${cls.muted}`}>Table Label</span>
            <input
              required
              value={newTable.label}
              onChange={(e) => setNewTable({ ...newTable, label: e.target.value })}
              placeholder="e.g. C5 or P2"
              className={`h-9 w-full rounded-xl border px-3 text-xs ${cls.input}`}
            />
          </label>
          <label className="space-y-1">
            <span className={`text-[11px] ${cls.muted}`}>Zone</span>
            <select
              value={newTable.zone}
              onChange={(e) => setNewTable({ ...newTable, zone: e.target.value as RestaurantTable['zone'] })}
              className={`h-9 w-full rounded-xl border px-3 text-xs ${cls.input}`}
            >
              {TABLE_ZONES.map((z) => (
                <option key={z} value={z}>{z}</option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className={`text-[11px] ${cls.muted}`}>Capacity</span>
            <input
              type="number"
              min={1}
              max={20}
              value={newTable.capacity}
              onChange={(e) => setNewTable({ ...newTable, capacity: Number(e.target.value) })}
              className={`h-9 w-full rounded-xl border px-3 text-xs font-mono-num ${cls.input}`}
            />
          </label>
          <button type="submit" className={`h-9 rounded-xl px-4 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${cls.btnPrimary}`}>
            <Plus className="h-3.5 w-3.5" /> Add Table
          </button>
        </form>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {tables.map((t) => (
            <div key={t.id} className={`rounded-2xl border p-5 space-y-3 ${cls.panel}`}>
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-mono-num text-lg font-semibold">{t.label}</p>
                  <p className={`text-xs ${cls.muted}`}>{t.zone}</p>
                </div>
                <StatusBadge status={t.status ?? 'Available'} />
              </div>
              <div className={`text-xs flex items-center gap-1.5 ${cls.muted}`}>
                <Users className="h-3.5 w-3.5" /> {t.capacity} seats
              </div>
              <select
                value={t.status ?? 'Available'}
                onChange={(e) => handleTableStatus(t.id, e.target.value as NonNullable<RestaurantTable['status']>)}
                className={`h-8 w-full rounded-lg border px-2 text-xs ${cls.input}`}
              >
                {['Available', 'Occupied', 'Reserved', 'Cleaning'].map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // RESERVATIONS
  if (view === 'ops-reservations') {
    return (
      <div className="space-y-6">
        <ModuleHeader
          title="Table Reservations"
          description="Confirm seating, reassign tables, and monitor upcoming courtyard covers."
          dark={dark}
          actions={
            <ExportButtons
              dark={dark}
              onCsv={() =>
                downloadCsv(
                  'qingshi-reservations.csv',
                  ['Code', 'Guest', 'Email', 'Date', 'Time', 'Guests', 'Table', 'Status'],
                  reservations.map((r) => [r.confirmationCode, r.guestName, r.guestEmail, r.date, r.timeSlot, r.guests, r.tableLabel ?? '', r.status])
                )
              }
            />
          }
        />

        <div className={`rounded-2xl border overflow-x-auto ${cls.panel}`}>
          <table className="w-full text-xs">
            <thead>
              <tr className={`border-b text-left ${cls.divider} ${cls.muted}`}>
                <th className="p-3.5">Code</th>
                <th className="p-3.5">Guest</th>
                <th className="p-3.5">Date &amp; Time</th>
                <th className="p-3.5">Party</th>
                <th className="p-3.5">Assigned Table</th>
                <th className="p-3.5">Status</th>
              </tr>
            </thead>
            <tbody>
              {reservations.map((r) => (
                <tr key={r.id} className={`border-b last:border-0 ${cls.divider} ${cls.rowHover}`}>
                  <td className="p-3.5 font-mono-num font-semibold">{r.confirmationCode}</td>
                  <td className="p-3.5">
                    <p className="font-medium">{r.guestName}</p>
                    <p className={`text-[11px] ${cls.muted}`}>{r.guestEmail}</p>
                  </td>
                  <td className="p-3.5 font-mono-num">{r.date} · {r.timeSlot}</td>
                  <td className="p-3.5 font-mono-num">{r.guests}</td>
                  <td className="p-3.5">
                    <select
                      value={r.tableId ?? ''}
                      onChange={(e) => updateReservation(r.id, { tableId: e.target.value })}
                      className={`h-8 rounded-lg border px-2 text-xs ${cls.input}`}
                    >
                      <option value="">Unassigned</option>
                      {tables.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.label} ({t.zone} · {t.capacity}p)
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="p-3.5">
                    <select
                      value={r.status}
                      onChange={(e) => updateReservation(r.id, { status: e.target.value as ReservationStatus })}
                      className={`h-8 rounded-lg border px-2 text-xs ${cls.input}`}
                    >
                      {['Confirmed', 'Seated', 'Completed', 'Cancelled'].map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // LIVE ORDERS / ALL ORDERS / HISTORY / DELIVERY
  const titleMap: Record<string, string> = {
    'ops-live': 'Live Active Orders',
    'ops-orders': 'All Orders',
    'ops-history': 'Order History',
    'ops-delivery': 'Delivery & Courier Management',
  };

  return (
    <div className="space-y-6">
      <ModuleHeader
        title={titleMap[view] ?? 'Orders'}
        description={`${filteredOrders.length} orders matching current operational view.`}
        dark={dark}
        actions={
          <ExportButtons
            dark={dark}
            onCsv={() =>
              downloadCsv(
                `qingshi-${view}.csv`,
                ['Order', 'Guest', 'Fulfillment', 'Status', 'Payment', 'Total', 'Date'],
                filteredOrders.map((o) => [o.orderNumber, o.customerName, o.fulfillment, o.status, o.paymentStatus, o.total, o.createdAt])
              )
            }
          />
        }
      />
      {error && <p className="text-xs text-rose-500">{error}</p>}

      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search by order #, guest name, or email..."
        className={`h-10 w-full max-w-md rounded-xl border px-3.5 text-xs outline-none ${cls.input}`}
      />

      <div className={`rounded-2xl border overflow-x-auto ${cls.panel}`}>
        <table className="w-full text-xs">
          <thead>
            <tr className={`border-b text-left ${cls.divider} ${cls.muted}`}>
              <th className="p-3.5">Order</th>
              <th className="p-3.5">Guest</th>
              <th className="p-3.5">Items</th>
              <th className="p-3.5">Fulfillment</th>
              {view === 'ops-delivery' && <th className="p-3.5">Courier</th>}
              <th className="p-3.5 text-right">Total</th>
              <th className="p-3.5">Status</th>
            </tr>
          </thead>
          <tbody>
            {filteredOrders.map((o) => (
              <tr key={o.id} className={`border-b last:border-0 ${cls.divider} ${cls.rowHover}`}>
                <td className="p-3.5">
                  <p className="font-mono-num font-semibold">{o.orderNumber}</p>
                  <p className={`text-[10px] ${cls.muted}`}>{formatShortDate(o.createdAt)}</p>
                </td>
                <td className="p-3.5">
                  <p className="font-medium">{o.customerName}</p>
                  <p className={`text-[11px] ${cls.muted}`}>{o.address || o.customerPhone}</p>
                </td>
                <td className="p-3.5 max-w-[240px]">
                  <p className="truncate">{o.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}</p>
                </td>
                <td className="p-3.5 capitalize">{o.fulfillment}</td>
                {view === 'ops-delivery' && (
                  <td className="p-3.5">
                    <div className="flex items-center gap-1.5">
                      <Truck className="h-3.5 w-3.5 opacity-60 shrink-0" />
                      <input
                        defaultValue={o.courierName ?? ''}
                        onBlur={(e) => {
                          if (e.target.value !== (o.courierName ?? '')) {
                            updateOrderOps(o.id, { courierName: e.target.value });
                          }
                        }}
                        placeholder="Assign courier"
                        className={`h-7 w-32 rounded-lg border px-2 text-[11px] ${cls.input}`}
                      />
                    </div>
                  </td>
                )}
                <td className="p-3.5 text-right font-mono-num font-semibold">
                  {formatMoney(o.total, currency)}
                </td>
                <td className="p-3.5">
                  <select
                    value={o.status}
                    onChange={(e) => updateOrderStatus(o.id, e.target.value as OrderStatus)}
                    className={`h-8 rounded-lg border px-2 text-xs ${cls.input}`}
                  >
                    {ORDER_STATUSES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
