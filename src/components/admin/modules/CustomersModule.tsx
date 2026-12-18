import { Check, EyeOff, Plus, Search, Star, Trash2, UserCheck, UserX, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { apiRequest } from '../../../lib/api';
import { downloadCsv, formatMoney, formatShortDate } from '../../../lib/exportUtils';
import type { CustomerReview, Order, PublicUser } from '../../../types';
import { ExportButtons, KpiCard, ModuleHeader, StatusBadge, getAdminClasses } from '../AdminPrimitives';

type SegmentKey = 'VIP' | 'Returning' | 'New' | 'At Risk';

function computeSegment(ordersForUser: Order[], createdAt: string): SegmentKey {
  const valid = ordersForUser.filter((o) => o.status !== 'Cancelled');
  const spent = valid.reduce((s, o) => s + o.total, 0);
  if (valid.length >= 4 || spent >= 350) return 'VIP';
  if (valid.length > 0) {
    const latest = valid.reduce((max, o) => (o.createdAt > max ? o.createdAt : max), valid[0].createdAt);
    const daysAgo = (Date.now() - new Date(latest).getTime()) / (1000 * 60 * 60 * 24);
    if (daysAgo > 30) return 'At Risk';
    if (valid.length >= 2) return 'Returning';
    return 'New';
  }
  const joinedDays = (Date.now() - new Date(createdAt).getTime()) / (1000 * 60 * 60 * 24);
  return joinedDays > 45 ? 'At Risk' : 'New';
}

export function CustomersModule({
  view,
  users,
  orders,
  reviews,
  currency,
  dark,
  onReload,
}: {
  view: 'cust-directory' | 'cust-profiles' | 'cust-segments' | 'cust-feedback' | 'cust-reviews';
  users: PublicUser[];
  orders: Order[];
  reviews: CustomerReview[];
  currency: string;
  dark: boolean;
  onReload: () => Promise<void>;
}) {
  const cls = getAdminClasses(dark);
  const [search, setSearch] = useState('');
  const [segmentFilter, setSegmentFilter] = useState<'All' | SegmentKey>('All');
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [reviewFilter, setReviewFilter] = useState<'All' | CustomerReview['status']>('All');
  const [showAddReview, setShowAddReview] = useState(false);
  const [newReview, setNewReview] = useState({ author: '', role: 'Verified Diner', rating: 5, quote: '', dishName: '' });
  const [error, setError] = useState('');

  const enrichedUsers = useMemo(() => {
    return users.map((u) => {
      const userOrders = orders.filter(
        (o) => o.userId === u.id || (o.customerEmail && o.customerEmail.toLowerCase() === u.email.toLowerCase())
      );
      const validOrders = userOrders.filter((o) => o.status !== 'Cancelled');
      const totalSpent = validOrders.reduce((s, o) => s + o.total, 0);
      const segment = u.segment ?? computeSegment(userOrders, u.createdAt);
      const loyaltyPoints = u.loyaltyPoints ?? Math.round(totalSpent * 10);
      return {
        ...u,
        userOrders,
        orderCount: validOrders.length,
        totalSpent,
        segment,
        loyaltyPoints,
      };
    });
  }, [users, orders]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrichedUsers.filter((u) => {
      if (segmentFilter !== 'All' && u.segment !== segmentFilter) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.phone.toLowerCase().includes(q)
      );
    });
  }, [enrichedUsers, search, segmentFilter]);

  const selectedUser = useMemo(
    () => enrichedUsers.find((u) => u.id === selectedUserId) ?? (view === 'cust-profiles' ? enrichedUsers[0] ?? null : null),
    [enrichedUsers, selectedUserId, view]
  );

  const segmentCounts = useMemo(() => {
    const counts: Record<SegmentKey, { count: number; revenue: number }> = {
      VIP: { count: 0, revenue: 0 },
      Returning: { count: 0, revenue: 0 },
      New: { count: 0, revenue: 0 },
      'At Risk': { count: 0, revenue: 0 },
    };
    for (const u of enrichedUsers) {
      counts[u.segment].count += 1;
      counts[u.segment].revenue += u.totalSpent;
    }
    return counts;
  }, [enrichedUsers]);

  const toggleUserStatus = async (user: PublicUser) => {
    setError('');
    try {
      await apiRequest(`/api/admin/users/${user.id}/status`, {
        method: 'PATCH',
        auth: 'admin',
        body: JSON.stringify({ active: !user.active }),
      });
      await onReload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update guest status.');
    }
  };

  const updateReview = async (id: string, status: CustomerReview['status']) => {
    setError('');
    try {
      await apiRequest(`/api/admin/reviews/${id}`, {
        method: 'PATCH',
        auth: 'admin',
        body: JSON.stringify({ status }),
      });
      await onReload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update review.');
    }
  };

  const deleteReview = async (id: string) => {
    setError('');
    try {
      await apiRequest(`/api/admin/reviews/${id}`, {
        method: 'DELETE',
        auth: 'admin',
      });
      await onReload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete review.');
    }
  };

  const createReview = async () => {
    if (!newReview.author.trim() || !newReview.quote.trim()) return;
    setError('');
    try {
      await apiRequest('/api/admin/reviews', {
        method: 'POST',
        auth: 'admin',
        body: JSON.stringify({
          author: newReview.author.trim(),
          role: newReview.role.trim() || 'Verified Diner',
          rating: newReview.rating,
          dishName: newReview.dishName.trim() || undefined,
          quote: newReview.quote.trim(),
          status: 'Approved',
          verified: true,
        }),
      });
      setNewReview({ author: '', role: 'Verified Diner', rating: 5, quote: '', dishName: '' });
      setShowAddReview(false);
      await onReload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add review.');
    }
  };

  const exportCustomersCsv = () => {
    downloadCsv(
      'qingshi-customers',
      ['Name', 'Email', 'Phone', 'Segment', 'Orders', 'Lifetime Spend', 'Loyalty Points', 'Status', 'Joined'],
      filteredUsers.map((u) => [
        u.name,
        u.email,
        u.phone,
        u.segment,
        u.orderCount,
        u.totalSpent.toFixed(2),
        u.loyaltyPoints,
        u.active ? 'Active' : 'Inactive',
        formatShortDate(u.createdAt),
      ])
    );
  };

  const filteredReviews = reviews.filter((r) => (reviewFilter === 'All' ? true : r.status === reviewFilter));
  const avgRating = reviews.length
    ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length
    : 0;

  if (view === 'cust-reviews' || view === 'cust-feedback') {
    return (
      <div className="space-y-6">
        <ModuleHeader
          title={view === 'cust-feedback' ? 'Customer Feedback' : 'Reviews & Ratings'}
          description="Moderate guest reviews, verify dining quotes, and publish approved testimonials to the storefront."
          dark={dark}
          actions={
            <>
              <ExportButtons
                dark={dark}
                onCsv={() =>
                  downloadCsv(
                    'qingshi-reviews',
                    ['Author', 'Role', 'Rating', 'Dish', 'Quote', 'Status', 'Date'],
                    filteredReviews.map((r) => [r.author, r.role, r.rating, r.dishName ?? '', r.quote, r.status, formatShortDate(r.createdAt)])
                  )
                }
              />
              <button
                type="button"
                onClick={() => setShowAddReview((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium cursor-pointer ${cls.btnPrimary}`}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Review</span>
              </button>
            </>
          }
        />

        {error && <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-500">{error}</div>}

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard label="Total Reviews" value={String(reviews.length)} dark={dark} />
          <KpiCard label="Average Rating" value={avgRating ? avgRating.toFixed(2) : '—'} sub="Out of 5.0 stars" dark={dark} />
          <KpiCard label="Approved Live" value={String(reviews.filter((r) => r.status === 'Approved').length)} dark={dark} />
          <KpiCard label="Awaiting Moderation" value={String(reviews.filter((r) => r.status === 'Pending').length)} dark={dark} />
        </div>

        {showAddReview && (
          <div className={`rounded-2xl border p-5 space-y-4 ${cls.panel}`}>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Record Verified Guest Testimonial</h3>
              <button type="button" onClick={() => setShowAddReview(false)} className={`p-1 rounded-lg cursor-pointer ${cls.muted}`}>
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <input
                type="text"
                placeholder="Guest name"
                value={newReview.author}
                onChange={(e) => setNewReview({ ...newReview, author: e.target.value })}
                className={`rounded-xl border px-3 py-2 text-xs outline-none ${cls.input}`}
              />
              <input
                type="text"
                placeholder="Role (e.g. Dining Guest)"
                value={newReview.role}
                onChange={(e) => setNewReview({ ...newReview, role: e.target.value })}
                className={`rounded-xl border px-3 py-2 text-xs outline-none ${cls.input}`}
              />
              <input
                type="text"
                placeholder="Dish mentioned (optional)"
                value={newReview.dishName}
                onChange={(e) => setNewReview({ ...newReview, dishName: e.target.value })}
                className={`rounded-xl border px-3 py-2 text-xs outline-none ${cls.input}`}
              />
              <select
                value={newReview.rating}
                onChange={(e) => setNewReview({ ...newReview, rating: Number(e.target.value) })}
                className={`rounded-xl border px-3 py-2 text-xs outline-none ${cls.input}`}
              >
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>{n} Stars</option>
                ))}
              </select>
            </div>
            <textarea
              rows={2}
              placeholder="Quote from guest..."
              value={newReview.quote}
              onChange={(e) => setNewReview({ ...newReview, quote: e.target.value })}
              className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${cls.input}`}
            />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={createReview}
                className={`rounded-xl px-4 py-2 text-xs font-medium cursor-pointer ${cls.btnPrimary}`}
              >
                Save & Publish Review
              </button>
            </div>
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          {(['All', 'Approved', 'Pending', 'Hidden'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setReviewFilter(st)}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                reviewFilter === st ? cls.btnPrimary + ' border-transparent' : cls.btnSecondary
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredReviews.map((rev) => (
            <div key={rev.id} className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 ${cls.panel}`}>
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold">{rev.author}</div>
                    <div className={`text-[11px] ${cls.muted}`}>{rev.role}{rev.dishName ? ` · ${rev.dishName}` : ''}</div>
                  </div>
                  <StatusBadge status={rev.status} />
                </div>
                <div className="flex items-center gap-1 text-amber-500">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star key={i} className={`h-3.5 w-3.5 ${i < rev.rating ? 'fill-amber-500' : 'opacity-25'}`} />
                  ))}
                  <span className={`ml-2 text-[11px] ${cls.muted}`}>{formatShortDate(rev.createdAt)}</span>
                </div>
                <p className="text-xs leading-relaxed">“{rev.quote}”</p>
              </div>
              <div className={`flex items-center justify-between pt-3 border-t ${cls.divider}`}>
                <div className="flex items-center gap-2">
                  {rev.status !== 'Approved' && (
                    <button
                      type="button"
                      onClick={() => updateReview(rev.id, 'Approved')}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium cursor-pointer ${cls.btnSecondary}`}
                    >
                      <Check className="h-3 w-3 text-emerald-500" />
                      Approve
                    </button>
                  )}
                  {rev.status !== 'Hidden' && (
                    <button
                      type="button"
                      onClick={() => updateReview(rev.id, 'Hidden')}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium cursor-pointer ${cls.btnSecondary}`}
                    >
                      <EyeOff className="h-3 w-3" />
                      Hide
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => deleteReview(rev.id)}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
          {filteredReviews.length === 0 && (
            <div className={`col-span-full rounded-2xl border p-8 text-center text-xs ${cls.panel} ${cls.muted}`}>
              No reviews match this filter.
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <ModuleHeader
        title={
          view === 'cust-segments'
            ? 'Customer Segmentation'
            : view === 'cust-profiles'
            ? 'Customer Profiles'
            : 'Customer Directory'
        }
        description="Analyze lifetime value, dining frequency, loyalty balances, and account status across registered guests."
        dark={dark}
        actions={<ExportButtons dark={dark} onCsv={exportCustomersCsv} />}
      />

      {error && <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-500">{error}</div>}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {(['VIP', 'Returning', 'New', 'At Risk'] as SegmentKey[]).map((seg) => (
          <button
            key={seg}
            type="button"
            onClick={() => setSegmentFilter(segmentFilter === seg ? 'All' : seg)}
            className={`text-left rounded-2xl border p-4 transition-colors cursor-pointer ${
              segmentFilter === seg
                ? dark
                  ? 'border-[#d8c196] bg-[#1a2223]'
                  : 'border-[#1d453c] bg-[#edf3f1]'
                : cls.panel
            }`}
          >
            <div className={`text-xs font-medium ${cls.muted}`}>{seg} Guests</div>
            <div className="font-mono-num text-2xl font-semibold mt-1">{segmentCounts[seg].count}</div>
            <div className={`text-[11px] mt-1 ${cls.muted}`}>
              {formatMoney(segmentCounts[seg].revenue, currency)} revenue
            </div>
          </button>
        ))}
      </div>

      <div className={`grid grid-cols-1 ${selectedUser ? 'xl:grid-cols-12' : ''} gap-5`}>
        <div className={`${selectedUser ? 'xl:col-span-7' : ''} rounded-2xl border overflow-hidden ${cls.panel}`}>
          <div className={`p-4 border-b flex flex-col sm:flex-row sm:items-center gap-3 justify-between ${cls.divider}`}>
            <div className="relative flex-1 max-w-sm">
              <Search className={`h-3.5 w-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${cls.muted}`} />
              <input
                type="text"
                placeholder="Search guest name, email, phone..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className={`w-full rounded-xl border pl-8 pr-3 py-1.5 text-xs outline-none ${cls.input}`}
              />
            </div>
            {segmentFilter !== 'All' && (
              <button
                type="button"
                onClick={() => setSegmentFilter('All')}
                className={`text-xs font-medium underline cursor-pointer ${cls.muted}`}
              >
                Clear segment filter ({segmentFilter})
              </button>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className={dark ? 'bg-[#172022] text-[#8ea09a]' : 'bg-[#f8faf9] text-[#5b6b65]'}>
                <tr>
                  <th className="text-left font-medium px-4 py-3">Guest</th>
                  <th className="text-left font-medium px-4 py-3">Segment</th>
                  <th className="text-right font-medium px-4 py-3">Orders</th>
                  <th className="text-right font-medium px-4 py-3">Spent</th>
                  <th className="text-left font-medium px-4 py-3">Status</th>
                  <th className="text-right font-medium px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${cls.divider}`}>
                {filteredUsers.map((u) => (
                  <tr
                    key={u.id}
                    onClick={() => setSelectedUserId(u.id)}
                    className={`cursor-pointer transition-colors ${cls.rowHover} ${
                      selectedUser?.id === u.id ? (dark ? 'bg-[#1b2628]' : 'bg-[#eff5f3]') : ''
                    }`}
                  >
                    <td className="px-4 py-3">
                      <div className="font-medium">{u.name}</div>
                      <div className={`text-[11px] ${cls.muted}`}>{u.email}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-medium bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
                        {u.segment}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono-num">{u.orderCount}</td>
                    <td className="px-4 py-3 text-right font-mono-num">{formatMoney(u.totalSpent, currency)}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={u.active ? 'Active' : 'Inactive'} />
                    </td>
                    <td className="px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => toggleUserStatus(u)}
                        title={u.active ? 'Deactivate account' : 'Activate account'}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] cursor-pointer ${cls.btnSecondary}`}
                      >
                        {u.active ? <UserX className="h-3 w-3 text-rose-500" /> : <UserCheck className="h-3 w-3 text-emerald-500" />}
                        <span>{u.active ? 'Suspend' : 'Restore'}</span>
                      </button>
                    </td>
                  </tr>
                ))}
                {filteredUsers.length === 0 && (
                  <tr>
                    <td colSpan={6} className={`px-4 py-8 text-center ${cls.muted}`}>
                      No customer records match your filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {selectedUser && (
          <div className={`xl:col-span-5 rounded-2xl border p-5 space-y-5 h-fit ${cls.panel}`}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-semibold">{selectedUser.name}</h3>
                  <StatusBadge status={selectedUser.active ? 'Active' : 'Inactive'} />
                </div>
                <p className={`text-xs mt-0.5 ${cls.muted}`}>{selectedUser.email} · {selectedUser.phone}</p>
                <p className={`text-[11px] mt-0.5 ${cls.muted}`}>Member since {formatShortDate(selectedUser.createdAt)}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedUserId(null)}
                className={`p-1.5 rounded-lg cursor-pointer ${cls.muted}`}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className={`rounded-xl border p-3 ${cls.panelSub}`}>
                <div className={`text-[10px] ${cls.muted}`}>Lifetime Spend</div>
                <div className="font-mono-num text-sm font-semibold mt-0.5">{formatMoney(selectedUser.totalSpent, currency)}</div>
              </div>
              <div className={`rounded-xl border p-3 ${cls.panelSub}`}>
                <div className={`text-[10px] ${cls.muted}`}>Orders</div>
                <div className="font-mono-num text-sm font-semibold mt-0.5">{selectedUser.orderCount}</div>
              </div>
              <div className={`rounded-xl border p-3 ${cls.panelSub}`}>
                <div className={`text-[10px] ${cls.muted}`}>Loyalty Pts</div>
                <div className="font-mono-num text-sm font-semibold mt-0.5">{selectedUser.loyaltyPoints.toLocaleString()}</div>
              </div>
            </div>

            <div className="space-y-2.5">
              <h4 className="text-xs font-semibold">Recent Order History</h4>
              {selectedUser.userOrders.length > 0 ? (
                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {selectedUser.userOrders.slice(0, 8).map((o) => (
                    <div key={o.id} className={`rounded-xl border p-3 flex items-center justify-between gap-2 ${cls.panelSub}`}>
                      <div>
                        <div className="font-mono-num text-xs font-medium">{o.orderNumber}</div>
                        <div className={`text-[11px] ${cls.muted}`}>{formatShortDate(o.createdAt)} · {o.items.length} items</div>
                      </div>
                      <div className="text-right">
                        <div className="font-mono-num text-xs font-semibold">{formatMoney(o.total, currency)}</div>
                        <StatusBadge status={o.status} />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className={`rounded-xl border p-4 text-xs text-center ${cls.panelSub} ${cls.muted}`}>
                  No orders recorded for this guest yet.
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
