import { Award, Plus, Save, Star, Tag, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { apiRequest } from '../../../lib/api';
import { downloadCsv, formatMoney, formatShortDate } from '../../../lib/exportUtils';
import type { Campaign, Coupon, Dish, LoyaltyConfig, NewsletterSubscriber } from '../../../types';
import { ExportButtons, KpiCard, ModuleHeader, StatusBadge, getAdminClasses } from '../AdminPrimitives';

export function MarketingModule({
  view,
  coupons,
  campaigns,
  subscribers,
  loyaltyConfig,
  menu,
  currency,
  dark,
  onReload,
}: {
  view: 'mkt-promos' | 'mkt-coupons' | 'mkt-campaigns' | 'mkt-loyalty' | 'mkt-featured' | 'mkt-newsletter';
  coupons: Coupon[];
  campaigns: Campaign[];
  subscribers: NewsletterSubscriber[];
  loyaltyConfig: LoyaltyConfig;
  menu: Dish[];
  currency: string;
  dark: boolean;
  onReload: () => Promise<void>;
}) {
  const cls = getAdminClasses(dark);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const [newCoupon, setNewCoupon] = useState({
    code: '',
    title: '',
    description: '',
    type: 'percent' as 'percent' | 'fixed',
    value: 15,
    minOrder: 40,
    expiresAt: '2027-12-31',
  });

  const [newCampaign, setNewCampaign] = useState({
    title: '',
    channel: 'Email' as Campaign['channel'],
    status: 'Draft' as Campaign['status'],
    targetSegment: 'All Guests' as Campaign['targetSegment'],
    couponCode: '',
    budget: 250,
    startDate: new Date().toISOString().slice(0, 10),
    endDate: '2027-06-30',
    message: '',
  });

  const [loyalty, setLoyalty] = useState<LoyaltyConfig>(loyaltyConfig);
  useEffect(() => {
    setLoyalty(loyaltyConfig);
  }, [loyaltyConfig]);

  const flash = (text: string) => {
    setMsg(text);
    setErr('');
    window.setTimeout(() => setMsg(''), 3000);
  };

  const createCoupon = async () => {
    setErr('');
    try {
      await apiRequest('/api/admin/coupons', {
        method: 'POST',
        auth: 'admin',
        body: JSON.stringify(newCoupon),
      });
      setNewCoupon({ code: '', title: '', description: '', type: 'percent', value: 15, minOrder: 40, expiresAt: '2027-12-31' });
      flash('Coupon created.');
      await onReload();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Unable to create coupon.');
    }
  };

  const toggleCoupon = async (coupon: Coupon) => {
    await apiRequest(`/api/admin/coupons/${coupon.id}`, {
      method: 'PATCH',
      auth: 'admin',
      body: JSON.stringify({ active: !coupon.active }),
    });
    await onReload();
  };

  const deleteCoupon = async (id: string) => {
    await apiRequest(`/api/admin/coupons/${id}`, { method: 'DELETE', auth: 'admin' });
    await onReload();
  };

  const createCampaign = async () => {
    setErr('');
    try {
      await apiRequest('/api/admin/campaigns', {
        method: 'POST',
        auth: 'admin',
        body: JSON.stringify(newCampaign),
      });
      setNewCampaign({
        title: '',
        channel: 'Email',
        status: 'Draft',
        targetSegment: 'All Guests',
        couponCode: '',
        budget: 250,
        startDate: new Date().toISOString().slice(0, 10),
        endDate: '2027-06-30',
        message: '',
      });
      flash('Campaign created.');
      await onReload();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Unable to create campaign.');
    }
  };

  const updateCampaignStatus = async (id: string, status: Campaign['status']) => {
    await apiRequest(`/api/admin/campaigns/${id}`, {
      method: 'PATCH',
      auth: 'admin',
      body: JSON.stringify({ status }),
    });
    await onReload();
  };

  const deleteCampaign = async (id: string) => {
    await apiRequest(`/api/admin/campaigns/${id}`, { method: 'DELETE', auth: 'admin' });
    await onReload();
  };

  const saveLoyalty = async () => {
    setErr('');
    try {
      await apiRequest('/api/admin/loyalty', {
        method: 'PUT',
        auth: 'admin',
        body: JSON.stringify(loyalty),
      });
      flash('Loyalty program updated.');
      await onReload();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Unable to save loyalty settings.');
    }
  };

  const toggleDishFlag = async (dish: Dish, field: 'featured' | 'chefSpecial' | 'popular') => {
    await apiRequest(`/api/admin/menu/${dish.id}`, {
      method: 'PUT',
      auth: 'admin',
      body: JSON.stringify({ [field]: !dish[field] }),
    });
    await onReload();
  };

  const deleteSubscriber = async (id: string) => {
    await apiRequest(`/api/admin/subscribers/${id}`, { method: 'DELETE', auth: 'admin' });
    await onReload();
  };

  if (view === 'mkt-loyalty') {
    return (
      <div className="space-y-6">
        <ModuleHeader
          title="Loyalty Program"
          description="Configure points accrual, redemption values, welcome bonuses, and guest membership tiers."
          dark={dark}
          actions={
            <button
              type="button"
              onClick={saveLoyalty}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-medium cursor-pointer ${cls.btnPrimary}`}
            >
              <Save className="h-3.5 w-3.5" />
              <span>Save Rules</span>
            </button>
          }
        />
        {msg && <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-xs text-emerald-600 dark:text-emerald-400">{msg}</div>}
        {err && <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs text-rose-500">{err}</div>}

        <div className={`rounded-2xl border p-5 space-y-5 ${cls.panel}`}>
          <label className="flex items-center gap-2.5 text-xs font-medium cursor-pointer">
            <input
              type="checkbox"
              checked={loyalty.enabled}
              onChange={(e) => setLoyalty({ ...loyalty, enabled: e.target.checked })}
              className="h-4 w-4 accent-[#1d453c]"
            />
            <span>Enable guest loyalty rewards program</span>
          </label>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <label className="block space-y-1">
              <span className={`text-[11px] font-medium ${cls.muted}`}>Points per $1 spent</span>
              <input
                type="number"
                min={1}
                value={loyalty.pointsPerDollar}
                onChange={(e) => setLoyalty({ ...loyalty, pointsPerDollar: Number(e.target.value) })}
                className={`w-full rounded-xl border px-3 py-2 text-xs font-mono-num outline-none ${cls.input}`}
              />
            </label>
            <label className="block space-y-1">
              <span className={`text-[11px] font-medium ${cls.muted}`}>Value per point ({currency})</span>
              <input
                type="number"
                step="0.01"
                min={0.01}
                value={loyalty.pointRedemptionValue}
                onChange={(e) => setLoyalty({ ...loyalty, pointRedemptionValue: Number(e.target.value) })}
                className={`w-full rounded-xl border px-3 py-2 text-xs font-mono-num outline-none ${cls.input}`}
              />
            </label>
            <label className="block space-y-1">
              <span className={`text-[11px] font-medium ${cls.muted}`}>Welcome bonus points</span>
              <input
                type="number"
                min={0}
                value={loyalty.welcomeBonus}
                onChange={(e) => setLoyalty({ ...loyalty, welcomeBonus: Number(e.target.value) })}
                className={`w-full rounded-xl border px-3 py-2 text-xs font-mono-num outline-none ${cls.input}`}
              />
            </label>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {loyalty.tiers.map((tier, idx) => (
            <div key={tier.name + idx} className={`rounded-2xl border p-5 space-y-3 ${cls.panel}`}>
              <div className="flex items-center gap-2">
                <Award className="h-4 w-4 text-amber-500" />
                <input
                  type="text"
                  value={tier.name}
                  onChange={(e) => {
                    const next = [...loyalty.tiers];
                    next[idx] = { ...tier, name: e.target.value };
                    setLoyalty({ ...loyalty, tiers: next });
                  }}
                  className={`flex-1 rounded-lg border px-2 py-1 text-xs font-semibold outline-none ${cls.input}`}
                />
              </div>
              <label className="block space-y-1">
                <span className={`text-[11px] ${cls.muted}`}>Minimum points</span>
                <input
                  type="number"
                  value={tier.minPoints}
                  onChange={(e) => {
                    const next = [...loyalty.tiers];
                    next[idx] = { ...tier, minPoints: Number(e.target.value) };
                    setLoyalty({ ...loyalty, tiers: next });
                  }}
                  className={`w-full rounded-lg border px-2.5 py-1.5 text-xs font-mono-num outline-none ${cls.input}`}
                />
              </label>
              <label className="block space-y-1">
                <span className={`text-[11px] ${cls.muted}`}>Member perk</span>
                <input
                  type="text"
                  value={tier.perk}
                  onChange={(e) => {
                    const next = [...loyalty.tiers];
                    next[idx] = { ...tier, perk: e.target.value };
                    setLoyalty({ ...loyalty, tiers: next });
                  }}
                  className={`w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none ${cls.input}`}
                />
              </label>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (view === 'mkt-featured') {
    return (
      <div className="space-y-6">
        <ModuleHeader
          title="Featured Dishes & Highlights"
          description="Control which menu items appear in Featured, Chef's Special, and Popular storefront collections."
          dark={dark}
        />
        <div className={`rounded-2xl border overflow-hidden ${cls.panel}`}>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className={dark ? 'bg-[#172022] text-[#8ea09a]' : 'bg-[#f8faf9] text-[#5b6b65]'}>
                <tr>
                  <th className="text-left font-medium px-4 py-3">Dish</th>
                  <th className="text-left font-medium px-4 py-3">Category</th>
                  <th className="text-right font-medium px-4 py-3">Price</th>
                  <th className="text-center font-medium px-4 py-3">Featured</th>
                  <th className="text-center font-medium px-4 py-3">Chef Special</th>
                  <th className="text-center font-medium px-4 py-3">Popular</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${cls.divider}`}>
                {menu.map((dish) => (
                  <tr key={dish.id} className={cls.rowHover}>
                    <td className="px-4 py-3 font-medium">
                      {dish.name} <span className={`font-normal ${cls.muted}`}>{dish.chineseName}</span>
                    </td>
                    <td className={`px-4 py-3 ${cls.muted}`}>{dish.category}</td>
                    <td className="px-4 py-3 text-right font-mono-num">{formatMoney(dish.price, currency)}</td>
                    {(['featured', 'chefSpecial', 'popular'] as const).map((flag) => (
                      <td key={flag} className="px-4 py-3 text-center">
                        <button
                          type="button"
                          onClick={() => toggleDishFlag(dish, flag)}
                          className={`inline-flex items-center justify-center rounded-full px-3 py-1 text-[11px] font-medium cursor-pointer transition-colors ${
                            dish[flag]
                              ? 'bg-amber-500/20 text-amber-600 dark:text-amber-300'
                              : dark
                              ? 'bg-[#172022] text-[#6d7f79]'
                              : 'bg-[#eef2f0] text-[#7a8983]'
                          }`}
                        >
                          <Star className={`h-3 w-3 mr-1 ${dish[flag] ? 'fill-amber-500' : ''}`} />
                          {dish[flag] ? 'On' : 'Off'}
                        </button>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  if (view === 'mkt-newsletter') {
    return (
      <div className="space-y-6">
        <ModuleHeader
          title="Newsletter Subscribers"
          description="Guests subscribed through the Courtyard Ledger footer form."
          dark={dark}
          actions={
            <ExportButtons
              dark={dark}
              onCsv={() =>
                downloadCsv(
                  'qingshi-subscribers',
                  ['Name', 'Email', 'Source', 'Status', 'Subscribed'],
                  subscribers.map((s) => [s.name, s.email, s.source, s.status, formatShortDate(s.subscribedAt)])
                )
              }
            />
          }
        />
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
          <KpiCard label="Total Subscribers" value={String(subscribers.length)} dark={dark} />
          <KpiCard label="Active" value={String(subscribers.filter((s) => s.status === 'Active').length)} dark={dark} />
          <KpiCard label="Unsubscribed" value={String(subscribers.filter((s) => s.status === 'Unsubscribed').length)} dark={dark} />
        </div>
        <div className={`rounded-2xl border overflow-hidden ${cls.panel}`}>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className={dark ? 'bg-[#172022] text-[#8ea09a]' : 'bg-[#f8faf9] text-[#5b6b65]'}>
                <tr>
                  <th className="text-left font-medium px-4 py-3">Name</th>
                  <th className="text-left font-medium px-4 py-3">Email</th>
                  <th className="text-left font-medium px-4 py-3">Source</th>
                  <th className="text-left font-medium px-4 py-3">Status</th>
                  <th className="text-left font-medium px-4 py-3">Subscribed</th>
                  <th className="text-right font-medium px-4 py-3">Remove</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${cls.divider}`}>
                {subscribers.map((s) => (
                  <tr key={s.id} className={cls.rowHover}>
                    <td className="px-4 py-3 font-medium">{s.name}</td>
                    <td className="px-4 py-3">{s.email}</td>
                    <td className={`px-4 py-3 ${cls.muted}`}>{s.source}</td>
                    <td className="px-4 py-3"><StatusBadge status={s.status} /></td>
                    <td className={`px-4 py-3 ${cls.muted}`}>{formatShortDate(s.subscribedAt)}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => deleteSubscriber(s.id)}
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

  if (view === 'mkt-campaigns') {
    const totalImpressions = campaigns.reduce((s, c) => s + c.impressions, 0);
    const totalClicks = campaigns.reduce((s, c) => s + c.clicks, 0);
    return (
      <div className="space-y-6">
        <ModuleHeader
          title="Campaign Management"
          description="Plan seasonal promotions and inspect real tracked impressions and clicks from live guests."
          dark={dark}
        />
        {msg && <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-xs text-emerald-600 dark:text-emerald-400">{msg}</div>}
        {err && <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs text-rose-500">{err}</div>}

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard label="Total Campaigns" value={String(campaigns.length)} dark={dark} />
          <KpiCard label="Active Now" value={String(campaigns.filter((c) => c.status === 'Active').length)} dark={dark} />
          <KpiCard label="Tracked Impressions" value={totalImpressions.toLocaleString()} dark={dark} />
          <KpiCard
            label="Tracked Clicks"
            value={totalClicks.toLocaleString()}
            sub={totalImpressions ? `${((totalClicks / totalImpressions) * 100).toFixed(1)}% CTR` : 'No traffic yet'}
            dark={dark}
          />
        </div>

        <div className={`rounded-2xl border p-5 space-y-4 ${cls.panel}`}>
          <h3 className="text-sm font-semibold">Launch New Campaign</h3>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <input
              type="text"
              placeholder="Campaign title"
              value={newCampaign.title}
              onChange={(e) => setNewCampaign({ ...newCampaign, title: e.target.value })}
              className={`rounded-xl border px-3 py-2 text-xs outline-none ${cls.input}`}
            />
            <select
              value={newCampaign.channel}
              onChange={(e) => setNewCampaign({ ...newCampaign, channel: e.target.value as Campaign['channel'] })}
              className={`rounded-xl border px-3 py-2 text-xs outline-none ${cls.input}`}
            >
              {['Email', 'Homepage Banner', 'Social', 'In-Store', 'Popup'].map((ch) => (
                <option key={ch} value={ch}>{ch}</option>
              ))}
            </select>
            <select
              value={newCampaign.targetSegment}
              onChange={(e) => setNewCampaign({ ...newCampaign, targetSegment: e.target.value as Campaign['targetSegment'] })}
              className={`rounded-xl border px-3 py-2 text-xs outline-none ${cls.input}`}
            >
              {['All Guests', 'VIP', 'Returning', 'New'].map((seg) => (
                <option key={seg} value={seg}>{seg}</option>
              ))}
            </select>
            <input
              type="number"
              placeholder="Budget"
              value={newCampaign.budget}
              onChange={(e) => setNewCampaign({ ...newCampaign, budget: Number(e.target.value) })}
              className={`rounded-xl border px-3 py-2 text-xs font-mono-num outline-none ${cls.input}`}
            />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input
              type="text"
              placeholder="Coupon code (optional)"
              value={newCampaign.couponCode}
              onChange={(e) => setNewCampaign({ ...newCampaign, couponCode: e.target.value.toUpperCase() })}
              className={`rounded-xl border px-3 py-2 text-xs font-mono-num outline-none ${cls.input}`}
            />
            <input
              type="date"
              value={newCampaign.startDate}
              onChange={(e) => setNewCampaign({ ...newCampaign, startDate: e.target.value })}
              className={`rounded-xl border px-3 py-2 text-xs outline-none ${cls.input}`}
            />
            <input
              type="date"
              value={newCampaign.endDate}
              onChange={(e) => setNewCampaign({ ...newCampaign, endDate: e.target.value })}
              className={`rounded-xl border px-3 py-2 text-xs outline-none ${cls.input}`}
            />
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              placeholder="Campaign message..."
              value={newCampaign.message}
              onChange={(e) => setNewCampaign({ ...newCampaign, message: e.target.value })}
              className={`flex-1 rounded-xl border px-3 py-2 text-xs outline-none ${cls.input}`}
            />
            <button
              type="button"
              onClick={createCampaign}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-medium cursor-pointer ${cls.btnPrimary}`}
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Create Campaign</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {campaigns.map((c) => (
            <div key={c.id} className={`rounded-2xl border p-5 space-y-3 ${cls.panel}`}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h4 className="text-sm font-semibold">{c.title}</h4>
                  <p className={`text-[11px] ${cls.muted}`}>{c.channel} · {c.targetSegment}{c.couponCode ? ` · Code ${c.couponCode}` : ''}</p>
                </div>
                <StatusBadge status={c.status} />
              </div>
              <p className={`text-xs ${cls.muted}`}>{c.message}</p>
              <div className="grid grid-cols-3 gap-2 pt-1">
                <div className={`rounded-xl border p-2.5 ${cls.panelSub}`}>
                  <div className={`text-[10px] ${cls.muted}`}>Budget</div>
                  <div className="font-mono-num text-xs font-semibold">{formatMoney(c.budget, currency)}</div>
                </div>
                <div className={`rounded-xl border p-2.5 ${cls.panelSub}`}>
                  <div className={`text-[10px] ${cls.muted}`}>Impressions</div>
                  <div className="font-mono-num text-xs font-semibold">{c.impressions}</div>
                </div>
                <div className={`rounded-xl border p-2.5 ${cls.panelSub}`}>
                  <div className={`text-[10px] ${cls.muted}`}>Clicks</div>
                  <div className="font-mono-num text-xs font-semibold">{c.clicks}</div>
                </div>
              </div>
              <div className={`flex items-center justify-between pt-3 border-t ${cls.divider}`}>
                <select
                  value={c.status}
                  onChange={(e) => updateCampaignStatus(c.id, e.target.value as Campaign['status'])}
                  className={`rounded-lg border px-2 py-1 text-[11px] outline-none ${cls.input}`}
                >
                  {['Draft', 'Scheduled', 'Active', 'Ended'].map((st) => (
                    <option key={st} value={st}>{st}</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => deleteCampaign(c.id)}
                  className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Default: Coupons / Promotions
  return (
    <div className="space-y-6">
      <ModuleHeader
        title={view === 'mkt-promos' ? 'Promotions & Offers' : 'Coupon Management'}
        description="Create percentage or fixed discount codes, enforce minimum orders, and track real redemption counts."
        dark={dark}
      />
      {msg && <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-xs text-emerald-600 dark:text-emerald-400">{msg}</div>}
      {err && <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs text-rose-500">{err}</div>}

      <div className={`rounded-2xl border p-5 space-y-4 ${cls.panel}`}>
        <h3 className="text-sm font-semibold">Create Discount Code</h3>
        <div className="grid grid-cols-1 md:grid-cols-6 gap-3">
          <input
            type="text"
            placeholder="CODE (e.g. AUTUMN15)"
            value={newCoupon.code}
            onChange={(e) => setNewCoupon({ ...newCoupon, code: e.target.value.toUpperCase() })}
            className={`rounded-xl border px-3 py-2 text-xs font-mono-num outline-none ${cls.input}`}
          />
          <input
            type="text"
            placeholder="Title"
            value={newCoupon.title}
            onChange={(e) => setNewCoupon({ ...newCoupon, title: e.target.value })}
            className={`rounded-xl border px-3 py-2 text-xs outline-none ${cls.input}`}
          />
          <select
            value={newCoupon.type}
            onChange={(e) => setNewCoupon({ ...newCoupon, type: e.target.value as 'percent' | 'fixed' })}
            className={`rounded-xl border px-3 py-2 text-xs outline-none ${cls.input}`}
          >
            <option value="percent">Percent %</option>
            <option value="fixed">Fixed {currency}</option>
          </select>
          <input
            type="number"
            min={1}
            placeholder="Value"
            value={newCoupon.value}
            onChange={(e) => setNewCoupon({ ...newCoupon, value: Number(e.target.value) })}
            className={`rounded-xl border px-3 py-2 text-xs font-mono-num outline-none ${cls.input}`}
          />
          <input
            type="number"
            min={0}
            placeholder="Min order"
            value={newCoupon.minOrder}
            onChange={(e) => setNewCoupon({ ...newCoupon, minOrder: Number(e.target.value) })}
            className={`rounded-xl border px-3 py-2 text-xs font-mono-num outline-none ${cls.input}`}
          />
          <button
            type="button"
            onClick={createCoupon}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-medium cursor-pointer ${cls.btnPrimary}`}
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {coupons.map((cpn) => (
          <div key={cpn.id} className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 ${cls.panel}`}>
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-mono-num text-sm font-semibold">
                  <Tag className="h-3.5 w-3.5 text-emerald-500" />
                  {cpn.code}
                </span>
                <StatusBadge status={cpn.active ? 'Active' : 'Inactive'} />
              </div>
              <div className="text-xs font-medium">{cpn.title}</div>
              <p className={`text-[11px] ${cls.muted}`}>{cpn.description || 'Promotional discount code'}</p>
              <div className="text-xs font-mono-num">
                {cpn.type === 'percent' ? `${cpn.value}% off` : `${formatMoney(cpn.value, currency)} off`} · Min {formatMoney(cpn.minOrder, currency)}
              </div>
              <div className={`text-[11px] ${cls.muted}`}>Used {cpn.usedCount} times · Expires {cpn.expiresAt}</div>
            </div>
            <div className={`flex items-center justify-between pt-3 border-t ${cls.divider}`}>
              <button
                type="button"
                onClick={() => toggleCoupon(cpn)}
                className={`rounded-lg border px-3 py-1 text-[11px] font-medium cursor-pointer ${cls.btnSecondary}`}
              >
                {cpn.active ? 'Pause' : 'Activate'}
              </button>
              <button
                type="button"
                onClick={() => deleteCoupon(cpn.id)}
                className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
