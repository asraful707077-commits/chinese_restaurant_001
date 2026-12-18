import {
  Bell,
  CheckCheck,
  ChevronDown,
  ExternalLink,
  Lock,
  LogOut,
  Menu,
  Moon,
  Search,
  Shield,
  Sun,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { apiRequest, getAdminToken, setAdminToken } from '../lib/api';
import { formatTimeAgo } from '../lib/exportUtils';
import type {
  AdminNotification,
  AnalyticsPayload,
  AuditLogEntry,
  Campaign,
  CmsConfig,
  ConfigVersion,
  Coupon,
  CustomerReview,
  DashboardWidgetConfig,
  DesignConfig,
  Dish,
  Expense,
  Ingredient,
  LoyaltyConfig,
  MediaAsset,
  NewsletterSubscriber,
  Order,
  Permission,
  PublicUser,
  Refund,
  Reservation,
  RestaurantSettings,
  RestaurantTable,
  RoleDefinition,
  StaffUser,
  StockMovement,
  Supplier,
} from '../types';
import { ADMIN_NAV_GROUPS } from './admin/AdminNav';
import { getAdminClasses } from './admin/AdminPrimitives';
import { AnalyticsModule } from './admin/modules/AnalyticsModule';
import { CmsModule } from './admin/modules/CmsModule';
import { CustomersModule } from './admin/modules/CustomersModule';
import { DashboardOverview } from './admin/modules/DashboardOverview';
import { DesignModule } from './admin/modules/DesignModule';
import { FinanceModule } from './admin/modules/FinanceModule';
import { MarketingModule } from './admin/modules/MarketingModule';
import { MenuInventoryModule } from './admin/modules/MenuInventoryModule';
import { OperationsModule } from './admin/modules/OperationsModule';
import { SystemModule } from './admin/modules/SystemModule';

interface AdminOverviewPayload {
  analytics: AnalyticsPayload;
  categories: string[];
  menu: Dish[];
  orders: Order[];
  reservations: Reservation[];
  tables: RestaurantTable[];
  coupons: Coupon[];
  users: PublicUser[];
  settings: RestaurantSettings;
}

interface AdminWorkspacePayload {
  me: {
    id: string;
    name: string;
    email: string;
    roleId: string;
    roleName: string;
    permissions: Permission[];
  };
  configVersion: number;
  dashboardWidgets: DashboardWidgetConfig[];
  notifications: AdminNotification[];
  unreadCount: number;
  roles: RoleDefinition[];
  suppliers: Supplier[];
  ingredients: Ingredient[];
  stockMovements: StockMovement[];
  expenses: Expense[];
  refunds: Refund[];
  campaigns: Campaign[];
  reviews: CustomerReview[];
  subscribers: NewsletterSubscriber[];
  loyaltyConfig: LoyaltyConfig;
  cmsDraft: CmsConfig;
  cmsPublished: CmsConfig;
  designDraft: DesignConfig;
  designPublished: DesignConfig;
  mediaLibrary: MediaAsset[];
  configVersions: ConfigVersion[];
  staffUsers: StaffUser[];
  auditLogs: AuditLogEntry[];
}

export function AdminDashboard({
  onExit,
  onDataUpdated,
}: {
  onExit: () => void;
  onDataUpdated: () => void;
}) {
  const [dark, setDark] = useState(false);
  const cls = getAdminClasses(dark);

  // Auth states
  const [authLoading, setAuthLoading] = useState(true);
  const [configured, setConfigured] = useState(true);
  const [usingEnvPasscode, setUsingEnvPasscode] = useState(false);
  const [authenticated, setAuthenticated] = useState(Boolean(getAdminToken()));
  const [loginMode, setLoginMode] = useState<'director' | 'staff'>('director');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmInput, setConfirmInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  // Data states
  const [overview, setOverview] = useState<AdminOverviewPayload | null>(null);
  const [workspace, setWorkspace] = useState<AdminWorkspacePayload | null>(null);
  const [enterpriseAnalytics, setEnterpriseAnalytics] = useState<AnalyticsPayload | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [loadError, setLoadError] = useState('');

  // Shell states
  const [activeNav, setActiveNav] = useState('overview-dashboard');
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({
    overview: true,
    operations: true,
    menu: false,
    customers: false,
    marketing: false,
    cms: true,
    design: false,
    finance: false,
    system: false,
  });
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [quickSearch, setQuickSearch] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);

  const checkAuth = useCallback(async () => {
    setAuthLoading(true);
    try {
      const status = await apiRequest<{ configured: boolean; usingEnvPasscode: boolean; authenticated: boolean }>(
        '/api/admin/auth/status',
        { auth: 'admin' }
      );
      setConfigured(status.configured);
      setUsingEnvPasscode(status.usingEnvPasscode);
      setAuthenticated(status.authenticated);
    } catch {
      setAuthenticated(false);
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    void checkAuth();
  }, [checkAuth]);

  const loadAll = useCallback(async () => {
    if (!getAdminToken()) return;
    setLoadingData(true);
    setLoadError('');
    try {
      const [ov, ws] = await Promise.all([
        apiRequest<AdminOverviewPayload>('/api/admin/overview', { auth: 'admin' }),
        apiRequest<AdminWorkspacePayload>('/api/admin/workspace', { auth: 'admin' }),
      ]);
      setOverview(ov);
      setWorkspace(ws);

      const canAnalytics = ws.me.roleId === 'super_admin' || ws.me.permissions.includes('analytics.view') || ws.me.permissions.includes('finance.view');
      if (canAnalytics) {
        try {
          const ent = await apiRequest<AnalyticsPayload>('/api/admin/analytics/enterprise?range=30d', { auth: 'admin' });
          setEnterpriseAnalytics(ent);
        } catch {
          setEnterpriseAnalytics(ov.analytics);
        }
      } else {
        setEnterpriseAnalytics(ov.analytics);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to load workspace.';
      if (msg.toLowerCase().includes('auth') || msg.includes('401')) {
        setAdminToken(null);
        setAuthenticated(false);
      } else {
        setLoadError(msg);
      }
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (authenticated) {
      void loadAll();
    }
  }, [authenticated, loadAll]);

  const hasPerm = useCallback(
    (perm?: Permission) => {
      if (!perm) return true;
      if (!workspace) return false;
      if (workspace.me.roleId === 'super_admin') return true;
      return workspace.me.permissions.includes(perm);
    },
    [workspace]
  );

  // Filter nav groups by permissions + quick search
  const visibleGroups = useMemo(() => {
    const q = quickSearch.trim().toLowerCase();
    return ADMIN_NAV_GROUPS.map((group) => ({
      ...group,
      items: group.items.filter((item) => {
        if (!hasPerm(item.permission)) return false;
        if (!q) return true;
        return item.label.toLowerCase().includes(q) || group.label.toLowerCase().includes(q);
      }),
    })).filter((g) => g.items.length > 0);
  }, [hasPerm, quickSearch]);

  const badgeCounts = useMemo(() => {
    const pendingOrders = overview?.orders.filter((o) => o.status === 'Pending' || o.status === 'Preparing').length ?? 0;
    const lowStock = workspace?.ingredients.filter((i) => i.stockQty <= i.reorderLevel).length ?? 0;
    const pendingReviews = workspace?.reviews.filter((r) => r.status === 'Pending').length ?? 0;
    const unreadNotifs = workspace?.unreadCount ?? 0;
    return { pendingOrders, lowStock, pendingReviews, unreadNotifs };
  }, [overview, workspace]);

  const activeNavMeta = useMemo(() => {
    for (const g of ADMIN_NAV_GROUPS) {
      const found = g.items.find((i) => i.id === activeNav);
      if (found) return { group: g, item: found };
    }
    return null;
  }, [activeNav]);

  const handleAuthSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthBusy(true);
    try {
      if (!configured && !usingEnvPasscode) {
        if (passwordInput.length < 8) {
          throw new Error('Choose an administrator password of at least 8 characters.');
        }
        if (passwordInput !== confirmInput) {
          throw new Error('Passwords do not match.');
        }
        const res = await apiRequest<{ token: string }>('/api/admin/auth/setup', {
          method: 'POST',
          body: JSON.stringify({ password: passwordInput }),
        });
        setAdminToken(res.token);
        setConfigured(true);
        setAuthenticated(true);
      } else {
        const res = await apiRequest<{ token: string }>('/api/admin/auth/login', {
          method: 'POST',
          body: JSON.stringify(
            loginMode === 'staff'
              ? { email: emailInput.trim(), password: passwordInput }
              : { password: passwordInput }
          ),
        });
        setAdminToken(res.token);
        setAuthenticated(true);
      }
      setPasswordInput('');
      setConfirmInput('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = () => {
    setAdminToken(null);
    setAuthenticated(false);
    setOverview(null);
    setWorkspace(null);
    setEnterpriseAnalytics(null);
  };

  const saveWidgets = async (next: DashboardWidgetConfig[]) => {
    await apiRequest('/api/admin/dashboard-widgets', {
      method: 'PUT',
      auth: 'admin',
      body: JSON.stringify({ widgets: next }),
    });
    await loadAll();
  };

  const markNotifRead = async (id: string) => {
    await apiRequest(`/api/admin/notifications/${id}`, {
      method: 'PATCH',
      auth: 'admin',
      body: JSON.stringify({ read: true }),
    });
    await loadAll();
  };

  const markAllNotifsRead = async () => {
    await apiRequest('/api/admin/notifications/read-all', { method: 'PATCH', auth: 'admin' });
    await loadAll();
  };

  const navigateTo = (id: string) => {
    setActiveNav(id);
    setSidebarOpen(false);
    const parent = ADMIN_NAV_GROUPS.find((g) => g.items.some((i) => i.id === id));
    if (parent) {
      setExpandedGroups((prev) => ({ ...prev, [parent.id]: true }));
    }
  };

  // ---------- AUTH SCREEN ----------
  if (authLoading) {
    return (
      <div className={`min-h-screen flex items-center justify-center ${cls.bg}`}>
        <div className={`text-xs ${cls.muted}`}>Verifying operations console...</div>
      </div>
    );
  }

  if (!authenticated) {
    const isSetup = !configured && !usingEnvPasscode;
    return (
      <div className={`min-h-screen flex items-center justify-center p-6 ${cls.bg}`}>
        <div className={`w-full max-w-md rounded-3xl border p-8 space-y-6 shadow-sm ${cls.panel}`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="h-11 w-11 rounded-full bg-[#1d453c] text-white flex items-center justify-center font-display text-lg">
                青
              </div>
              <div>
                <h1 className="text-lg font-semibold tracking-tight">Qīng Shī Console</h1>
                <p className={`text-xs ${cls.muted}`}>Restaurant Management & CMS</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setDark((d) => !d)}
              className={`h-9 w-9 rounded-full border flex items-center justify-center cursor-pointer ${cls.btnSecondary}`}
              aria-label="Toggle theme"
            >
              {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>

          {!isSetup && (
            <div className={`grid grid-cols-2 rounded-full border p-1 ${cls.panelSub}`}>
              <button
                type="button"
                onClick={() => {
                  setLoginMode('director');
                  setAuthError('');
                }}
                className={`rounded-full py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                  loginMode === 'director' ? cls.btnPrimary : cls.muted
                }`}
              >
                Director Passcode
              </button>
              <button
                type="button"
                onClick={() => {
                  setLoginMode('staff');
                  setAuthError('');
                }}
                className={`rounded-full py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                  loginMode === 'staff' ? cls.btnPrimary : cls.muted
                }`}
              >
                Staff Account
              </button>
            </div>
          )}

          {isSetup && (
            <div className={`rounded-2xl border p-3.5 text-xs space-y-1 ${cls.panelSub}`}>
              <div className="font-semibold flex items-center gap-1.5">
                <Shield className="h-3.5 w-3.5 text-emerald-500" />
                <span>First-Time Administrator Setup</span>
              </div>
              <p className={cls.muted}>
                Claim your Director password (minimum 8 characters) to unlock the management console and secure your storefront controls.
              </p>
            </div>
          )}

          {authError && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-500">
              {authError}
            </div>
          )}

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            {!isSetup && loginMode === 'staff' && (
              <label className="block space-y-1.5">
                <span className={`text-xs font-medium ${cls.muted}`}>Staff Email</span>
                <input
                  type="email"
                  required
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="name@qingshi.dining"
                  className={`w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none ${cls.input}`}
                />
              </label>
            )}

            <label className="block space-y-1.5">
              <span className={`text-xs font-medium ${cls.muted}`}>
                {isSetup ? 'New Director Password' : loginMode === 'staff' ? 'Password' : 'Director Passcode'}
              </span>
              <input
                type="password"
                required
                minLength={isSetup ? 8 : 1}
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="Enter password"
                className={`w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none ${cls.input}`}
              />
            </label>

            {isSetup && (
              <label className="block space-y-1.5">
                <span className={`text-xs font-medium ${cls.muted}`}>Confirm Password</span>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={confirmInput}
                  onChange={(e) => setConfirmInput(e.target.value)}
                  placeholder="Repeat password"
                  className={`w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none ${cls.input}`}
                />
              </label>
            )}

            <button
              type="submit"
              disabled={authBusy}
              className={`w-full inline-flex items-center justify-center gap-2 rounded-full py-2.5 text-sm font-medium cursor-pointer disabled:opacity-60 ${cls.btnPrimary}`}
            >
              <Lock className="h-4 w-4" />
              <span>{authBusy ? 'Signing in...' : isSetup ? 'Claim & Open Console' : 'Sign In'}</span>
            </button>
          </form>

          <button
            type="button"
            onClick={onExit}
            className={`w-full text-center text-xs underline cursor-pointer ${cls.muted}`}
          >
            Return to live restaurant website
          </button>
        </div>
      </div>
    );
  }

  // ---------- LOADING WORKSPACE ----------
  if (!overview || !workspace) {
    return (
      <div className={`min-h-screen flex flex-col items-center justify-center gap-3 p-6 ${cls.bg}`}>
        {loadError ? (
          <>
            <p className="text-sm text-rose-500">{loadError}</p>
            <button
              type="button"
              onClick={() => void loadAll()}
              className={`rounded-full px-4 py-2 text-xs font-medium cursor-pointer ${cls.btnPrimary}`}
            >
              Retry
            </button>
          </>
        ) : (
          <div className={`text-xs ${cls.muted}`}>Loading restaurant operations console...</div>
        )}
      </div>
    );
  }

  const currency = overview.settings.currencySymbol || '$';

  // ---------- MODULE ROUTER ----------
  const renderContent = () => {
    if (activeNavMeta?.item.permission && !hasPerm(activeNavMeta.item.permission)) {
      return (
        <div className={`rounded-2xl border p-8 text-center space-y-2 ${cls.panel}`}>
          <Shield className="h-8 w-8 mx-auto text-amber-500" />
          <h2 className="text-base font-semibold">Access Restricted</h2>
          <p className={`text-xs ${cls.muted}`}>
            Your current role ({workspace.me.roleName}) does not have permission for this module.
          </p>
        </div>
      );
    }

    if (activeNav === 'overview-dashboard') {
      return (
        <DashboardOverview
          analytics={enterpriseAnalytics ?? overview.analytics}
          widgets={workspace.dashboardWidgets}
          ingredients={workspace.ingredients}
          reviews={workspace.reviews}
          currency={currency}
          dark={dark}
          onSaveWidgets={saveWidgets}
          onNavigate={navigateTo}
        />
      );
    }

    if (activeNav === 'analytics-revenue' || activeNav === 'overview-reports') {
      return (
        <AnalyticsModule
          initialTab={activeNav === 'overview-reports' ? 'financials' : 'revenue'}
          currency={currency}
          dark={dark}
        />
      );
    }

    if (activeNav.startsWith('ops-')) {
      return (
        <OperationsModule
          view={
            activeNav as
              | 'ops-live'
              | 'ops-orders'
              | 'ops-history'
              | 'ops-kitchen'
              | 'ops-delivery'
              | 'ops-tables'
              | 'ops-reservations'
          }
          orders={overview.orders}
          reservations={overview.reservations}
          tables={overview.tables}
          currency={currency}
          dark={dark}
          onReload={loadAll}
        />
      );
    }

    if (activeNav.startsWith('menu-')) {
      return (
        <MenuInventoryModule
          view={
            activeNav as
              | 'menu-all'
              | 'menu-add'
              | 'menu-categories'
              | 'menu-ingredients'
              | 'menu-variations'
              | 'menu-addons'
              | 'menu-inventory'
              | 'menu-availability'
          }
          menu={overview.menu}
          categories={overview.categories}
          ingredients={workspace.ingredients}
          suppliers={workspace.suppliers}
          stockMovements={workspace.stockMovements}
          currency={currency}
          dark={dark}
          onReload={loadAll}
        />
      );
    }

    if (activeNav.startsWith('cust-')) {
      return (
        <CustomersModule
          view={
            activeNav as
              | 'cust-directory'
              | 'cust-profiles'
              | 'cust-segments'
              | 'cust-feedback'
              | 'cust-reviews'
          }
          users={overview.users}
          orders={overview.orders}
          reviews={workspace.reviews}
          currency={currency}
          dark={dark}
          onReload={loadAll}
        />
      );
    }

    if (activeNav.startsWith('mkt-')) {
      return (
        <MarketingModule
          view={
            activeNav as
              | 'mkt-promos'
              | 'mkt-coupons'
              | 'mkt-campaigns'
              | 'mkt-loyalty'
              | 'mkt-featured'
              | 'mkt-newsletter'
          }
          coupons={overview.coupons}
          campaigns={workspace.campaigns}
          subscribers={workspace.subscribers}
          loyaltyConfig={workspace.loyaltyConfig}
          menu={overview.menu}
          currency={currency}
          dark={dark}
          onReload={loadAll}
        />
      );
    }

    if (activeNav.startsWith('cms-')) {
      return (
        <CmsModule
          view={activeNav}
          cmsDraft={workspace.cmsDraft}
          mediaLibrary={workspace.mediaLibrary}
          versions={workspace.configVersions}
          dark={dark}
          onReload={loadAll}
          onPublished={onDataUpdated}
        />
      );
    }

    if (activeNav.startsWith('design-')) {
      return (
        <DesignModule
          view={activeNav}
          designDraft={workspace.designDraft}
          dark={dark}
          onReload={loadAll}
          onPublished={onDataUpdated}
        />
      );
    }

    if (activeNav.startsWith('fin-')) {
      return (
        <FinanceModule
          view={
            activeNav as
              | 'fin-revenue'
              | 'fin-expenses'
              | 'fin-payments'
              | 'fin-refunds'
              | 'fin-tax'
              | 'fin-discounts'
              | 'fin-reports'
          }
          orders={overview.orders}
          expenses={workspace.expenses}
          refunds={workspace.refunds}
          currency={currency}
          dark={dark}
          onReload={loadAll}
        />
      );
    }

    return (
      <SystemModule
        view={
          activeNav as
            | 'sys-general'
            | 'sys-info'
            | 'sys-hours'
            | 'sys-delivery'
            | 'sys-payment'
            | 'sys-notifs'
            | 'sys-staff'
            | 'sys-perms'
            | 'sys-security'
            | 'sys-backup'
            | 'system-audit'
        }
        settings={overview.settings}
        staffUsers={workspace.staffUsers}
        roles={workspace.roles}
        auditLogs={workspace.auditLogs}
        dark={dark}
        onReload={loadAll}
        onSettingsUpdated={onDataUpdated}
      />
    );
  };

  return (
    <div className={`min-h-screen flex ${cls.bg}`}>
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-30 bg-black/40 lg:hidden cursor-pointer"
          aria-label="Close navigation menu"
        />
      )}

      {/* Expandable 9-Group Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-72 border-r flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        } ${dark ? 'bg-[#0e1415] border-[#202b29]' : 'bg-white border-[#e2e7e5]'}`}
      >
        {/* Brand */}
        <div className={`h-16 px-5 border-b flex items-center justify-between shrink-0 ${cls.divider}`}>
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-full bg-[#1d453c] text-white flex items-center justify-center font-display text-base">
              青
            </div>
            <div>
              <div className="text-sm font-semibold leading-tight">Qīng Shī Ops</div>
              <div className={`text-[10px] ${cls.muted}`}>{workspace.me.roleName}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className={`lg:hidden p-1.5 rounded-lg cursor-pointer ${cls.muted}`}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Nav Search */}
        <div className="p-3">
          <div className="relative">
            <Search className={`h-3.5 w-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${cls.muted}`} />
            <input
              type="text"
              placeholder="Find module..."
              value={quickSearch}
              onChange={(e) => setQuickSearch(e.target.value)}
              className={`w-full rounded-full border pl-8 pr-3 py-1.5 text-xs outline-none ${cls.input}`}
            />
          </div>
        </div>

        {/* Accordion Groups */}
        <nav className="flex-1 overflow-y-auto px-3 pb-4 space-y-1">
          {visibleGroups.map((group) => {
            const Icon = group.icon;
            const expanded = Boolean(quickSearch.trim()) || Boolean(expandedGroups[group.id]);
            return (
              <div key={group.id} className="space-y-0.5">
                <button
                  type="button"
                  onClick={() => setExpandedGroups((prev) => ({ ...prev, [group.id]: !expanded }))}
                  className={`w-full flex items-center justify-between rounded-xl px-2.5 py-2 text-xs font-semibold cursor-pointer transition-colors ${cls.rowHover}`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className={`h-4 w-4 ${cls.muted}`} />
                    <span>{group.label}</span>
                  </span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform ${expanded ? 'rotate-180' : ''} ${cls.muted}`}
                  />
                </button>
                {expanded && (
                  <div className="pl-7 space-y-0.5 pb-1">
                    {group.items.map((item) => {
                      const active = activeNav === item.id;
                      const badge = item.badgeKey ? badgeCounts[item.badgeKey] : 0;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => navigateTo(item.id)}
                          className={`w-full flex items-center justify-between gap-2 rounded-xl px-3 py-1.5 text-xs cursor-pointer transition-colors ${
                            active
                              ? dark
                                ? 'bg-[#d8c196] text-[#0b0f10] font-semibold'
                                : 'bg-[#1d453c] text-white font-medium'
                              : `${cls.muted} ${cls.rowHover}`
                          }`}
                        >
                          <span className="truncate">{item.label}</span>
                          {badge > 0 && (
                            <span
                              className={`inline-flex items-center justify-center min-w-[18px] h-[18px] rounded-full px-1 text-[10px] font-mono-num font-semibold ${
                                active
                                  ? 'bg-black/15 text-current'
                                  : 'bg-amber-500/20 text-amber-600 dark:text-amber-300'
                              }`}
                            >
                              {badge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* Footer Actions */}
        <div className={`p-3 border-t space-y-1.5 shrink-0 ${cls.divider}`}>
          <button
            type="button"
            onClick={onExit}
            className={`w-full flex items-center justify-center gap-2 rounded-full border py-2 text-xs font-medium cursor-pointer ${cls.btnSecondary}`}
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>View Live Site</span>
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            className={`w-full flex items-center justify-center gap-2 rounded-full py-1.5 text-xs cursor-pointer text-rose-500 hover:bg-rose-500/10`}
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header
          className={`h-16 px-4 md:px-6 border-b flex items-center justify-between gap-3 sticky top-0 z-20 ${
            dark ? 'bg-[#0e1415]/95 border-[#202b29]' : 'bg-white/95 border-[#e2e7e5]'
          } backdrop-blur-md`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className={`lg:hidden p-2 rounded-xl border cursor-pointer ${cls.btnSecondary}`}
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <div className={`text-[10px] font-medium ${cls.muted} truncate`}>
                {activeNavMeta?.group.label ?? 'Overview'}
              </div>
              <div className="text-sm font-semibold truncate">
                {activeNavMeta?.item.label ?? 'Dashboard'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {loadingData && (
              <span className={`hidden sm:inline text-[11px] ${cls.muted}`}>Syncing…</span>
            )}
            <span className={`hidden md:inline-flex items-center rounded-full border px-3 py-1 text-[11px] font-medium ${cls.panelSub}`}>
              {workspace.me.name} · {workspace.me.roleName}
            </span>
            <button
              type="button"
              onClick={() => setDark((d) => !d)}
              className={`h-9 w-9 rounded-full border flex items-center justify-center cursor-pointer ${cls.btnSecondary}`}
              aria-label="Toggle admin appearance"
            >
              {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                className={`relative h-9 w-9 rounded-full border flex items-center justify-center cursor-pointer ${cls.btnSecondary}`}
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {badgeCounts.unreadNotifs > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 h-4 min-w-[16px] rounded-full bg-rose-500 text-white text-[9px] font-mono-num font-bold flex items-center justify-center px-1">
                    {badgeCounts.unreadNotifs > 9 ? '9+' : badgeCounts.unreadNotifs}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div
                  className={`absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border shadow-xl z-50 overflow-hidden ${cls.panel}`}
                >
                  <div className={`px-4 py-3 border-b flex items-center justify-between ${cls.divider}`}>
                    <span className="text-xs font-semibold">Alerts ({badgeCounts.unreadNotifs} unread)</span>
                    <button
                      type="button"
                      onClick={markAllNotifsRead}
                      className={`inline-flex items-center gap-1 text-[11px] font-medium cursor-pointer ${cls.muted}`}
                    >
                      <CheckCheck className="h-3.5 w-3.5" />
                      <span>Mark all read</span>
                    </button>
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-black/5 dark:divide-white/5">
                    {workspace.notifications.slice(0, 15).map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          void markNotifRead(n.id);
                          if (n.targetModule) {
                            navigateTo(n.targetModule);
                            setNotifOpen(false);
                          }
                        }}
                        className={`w-full text-left px-4 py-3 cursor-pointer transition-colors ${cls.rowHover} ${
                          !n.read ? (dark ? 'bg-[#172324]' : 'bg-[#f1f7f5]') : ''
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-xs font-semibold">{n.title}</span>
                          <span className={`text-[10px] shrink-0 ${cls.muted}`}>{formatTimeAgo(n.createdAt)}</span>
                        </div>
                        <p className={`text-[11px] mt-0.5 ${cls.muted}`}>{n.message}</p>
                      </button>
                    ))}
                    {workspace.notifications.length === 0 && (
                      <div className={`p-6 text-center text-xs ${cls.muted}`}>All caught up.</div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Active Module View */}
        <main className="flex-1 p-4 md:p-6 lg:p-8 max-w-[1600px] w-full mx-auto">
          {renderContent()}
        </main>
      </div>
    </div>
  );
}
