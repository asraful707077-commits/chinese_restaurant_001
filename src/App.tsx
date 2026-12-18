import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { useCallback, useEffect, useState } from 'react';
import { AccountModal } from './components/AccountModal';
import { AdminDashboard } from './components/AdminDashboard';
import { CartDrawer } from './components/CartDrawer';
import { CustomerExperience } from './components/CustomerExperience';
import { DishModal } from './components/DishModal';
import { apiRequest, setCustomerToken } from './lib/api';
import {
  applyTimeThemeToDocument,
  loadSavedThemeMode,
  resolveTimeTheme,
  saveThemeMode,
} from './lib/timeTheme';
import { applyPublishedDesignToDocument, resolveWithSchedule } from './lib/designRuntime';
import type {
  BootstrapPayload,
  CartItem,
  CmsConfig,
  Coupon,
  CustomerReview,
  DesignConfig,
  Dish,
  PublicUser,
  ResolvedTimeTheme,
  RestaurantSettings,
  TimeThemeMode,
} from './types';

const CART_STORAGE_KEY = 'qingshi_cart_v1';

function loadInitialCart(): CartItem[] {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [view, setView] = useState<'storefront' | 'admin'>(() =>
    window.location.hash === '#/admin' ? 'admin' : 'storefront'
  );

  // Dynamic time-based theme state
  const [themeMode, setThemeMode] = useState<TimeThemeMode>(() => loadSavedThemeMode());
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTimeTheme>(() =>
    resolveTimeTheme(loadSavedThemeMode())
  );

  // Server-driven restaurant state
  const [settings, setSettings] = useState<RestaurantSettings | null>(null);
  const [categories, setCategories] = useState<string[]>([]);
  const [menu, setMenu] = useState<Dish[]>([]);
  const [activePromos, setActivePromos] = useState<Coupon[]>([]);
  const [reviews, setReviews] = useState<CustomerReview[]>([]);
  const [cms, setCms] = useState<CmsConfig | null>(null);
  const [design, setDesign] = useState<DesignConfig | null>(null);
  const [bootError, setBootError] = useState('');

  // Customer interactions
  const [cart, setCart] = useState<CartItem[]>(() => loadInitialCart());
  const [cartOpen, setCartOpen] = useState(false);
  const [selectedDish, setSelectedDish] = useState<Dish | null>(null);
  const [accountOpen, setAccountOpen] = useState(false);
  const [user, setUser] = useState<PublicUser | null>(null);
  const [toast, setToast] = useState('');

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? '' : curr));
    }, 2600);
  }, []);

  // Apply theme on change (using published admin schedule & palette tokens when available)
  useEffect(() => {
    const sync = () => {
      const effectiveMode = themeMode === 'auto' && design ? design.forcedTheme : themeMode;
      const next = design
        ? resolveWithSchedule(effectiveMode, design.autoSchedule)
        : resolveTimeTheme(themeMode);
      setResolvedTheme(next);
      if (view === 'storefront') {
        if (design) applyPublishedDesignToDocument(design, next);
        else applyTimeThemeToDocument(next);
      }
    };
    sync();

    const interval = window.setInterval(sync, 60_000);
    window.addEventListener('focus', sync);
    document.addEventListener('visibilitychange', sync);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', sync);
      document.removeEventListener('visibilitychange', sync);
    };
  }, [themeMode, design, view]);

  // Apply published SEO title & meta description live
  useEffect(() => {
    if (view !== 'storefront' || !cms?.seo) return;
    if (cms.seo.siteTitle) document.title = cms.seo.siteTitle;
    const desc = document.querySelector('meta[name="description"]');
    if (desc && cms.seo.metaDescription) desc.setAttribute('content', cms.seo.metaDescription);
  }, [cms, view]);

  const handleChangeTheme = (mode: TimeThemeMode) => {
    setThemeMode(mode);
    saveThemeMode(mode);
    const next = design
      ? resolveWithSchedule(mode, design.autoSchedule)
      : resolveTimeTheme(mode);
    setResolvedTheme(next);
    if (design) applyPublishedDesignToDocument(design, next);
    else applyTimeThemeToDocument(next);
  };

  // Sync hash navigation for #/admin
  useEffect(() => {
    const onHash = () => {
      setView(window.location.hash === '#/admin' ? 'admin' : 'storefront');
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const navigateView = (next: 'storefront' | 'admin') => {
    setView(next);
    window.location.hash = next === 'admin' ? '#/admin' : '';
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  // Load restaurant data + published CMS & Design from server
  const fetchBootstrap = useCallback(async () => {
    try {
      const data = await apiRequest<BootstrapPayload>('/api/bootstrap');
      setSettings(data.settings);
      setCategories(data.categories);
      setMenu(data.menu);
      setActivePromos(data.activePromos);
      if (Array.isArray(data.reviews)) setReviews(data.reviews);
      if (data.cms) setCms(data.cms);
      if (data.design) setDesign(data.design);
      setBootError('');
    } catch (err) {
      setBootError(err instanceof Error ? err.message : 'Unable to load restaurant data.');
    }
  }, []);

  useEffect(() => {
    fetchBootstrap();
  }, [fetchBootstrap]);

  // Persist cart locally for guest convenience (auth tokens stay strictly in memory)
  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage errors
    }
  }, [cart]);

  const handleAddToCart = (item: CartItem) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.cartKey === item.cartKey);
      if (existing) {
        return prev.map((i) =>
          i.cartKey === item.cartKey ? { ...i, quantity: Math.min(25, i.quantity + item.quantity) } : i
        );
      }
      return [...prev, item];
    });
    showToast(`Added ${item.name} to bag`);
  };

  const handleQuickAdd = (dish: Dish) => {
    if (!dish.available) return;
    const defaults = dish.optionGroups
      .filter((g) => g.required && !g.multi && g.options[0])
      .map((g) => ({
        groupId: g.id,
        groupName: g.name,
        optionId: g.options[0].id,
        label: g.options[0].label,
        priceDelta: g.options[0].priceDelta,
      }));
    const delta = defaults.reduce((sum, s) => sum + s.priceDelta, 0);
    const keyParts = defaults.map((s) => `${s.groupId}:${s.optionId}`).sort().join('|');
    handleAddToCart({
      cartKey: `${dish.id}__${keyParts}__`,
      dishId: dish.id,
      name: dish.name,
      chineseName: dish.chineseName,
      image: dish.image,
      visualTone: dish.visualTone,
      basePrice: dish.price,
      unitPrice: dish.price + delta,
      quantity: 1,
      selections: defaults,
    });
  };

  const handleUpdateQty = (cartKey: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((i) => (i.cartKey === cartKey ? { ...i, quantity: i.quantity + delta } : i))
        .filter((i) => i.quantity > 0)
    );
  };

  const handleRemoveItem = (cartKey: string) => {
    setCart((prev) => prev.filter((i) => i.cartKey !== cartKey));
  };

  const handleToggleFavorite = async (dishId: string) => {
    if (!user) {
      setAccountOpen(true);
      showToast('Sign in to save dishes to your guest ledger');
      return;
    }
    try {
      const res = await apiRequest<{ favorites: string[] }>('/api/account/favorites/toggle', {
        method: 'POST',
        auth: 'customer',
        body: JSON.stringify({ dishId }),
      });
      setUser({ ...user, favorites: res.favorites });
    } catch {
      showToast('Could not update saved dishes');
    }
  };

  const cartCount = cart.reduce((sum, i) => sum + i.quantity, 0);

  if (view === 'admin') {
    return (
      <MotionConfig reducedMotion="user">
        <AdminDashboard
          onExit={() => navigateView('storefront')}
          onDataUpdated={fetchBootstrap}
        />
      </MotionConfig>
    );
  }

  if (bootError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg)] text-[var(--text)] p-6">
        <div className="max-w-md border border-[var(--border)] bg-[var(--surface)] p-8 text-center space-y-4">
          <h1 className="font-display text-3xl font-medium">Unable to open dining room</h1>
          <p className="text-xs text-[var(--muted)]">{bootError}</p>
          <button
            type="button"
            onClick={fetchBootstrap}
            className="px-6 py-2.5 bg-[var(--cta)] text-[var(--cta-text)] text-xs font-semibold cursor-pointer"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  if (!settings) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[var(--bg)] text-[var(--text)] gap-3">
        <span className="font-display text-4xl font-medium tracking-wide">Qīng Shī</span>
        <span className="text-xs text-[var(--muted)] tracking-widest">青石</span>
      </div>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <CustomerExperience
        settings={settings}
        categories={categories}
        menu={menu}
        activePromos={activePromos}
        reviews={reviews}
        cms={cms}
        design={design}
        cartCount={cartCount}
        user={user}
        themeMode={themeMode}
        resolvedTheme={resolvedTheme}
        onChangeTheme={handleChangeTheme}
        onSelectDish={setSelectedDish}
        onQuickAdd={handleQuickAdd}
        onOpenCart={() => setCartOpen(true)}
        onOpenAccount={() => setAccountOpen(true)}
        onLogout={() => {
          setCustomerToken(null);
          setUser(null);
          showToast('Signed out');
        }}
        onToggleFavorite={handleToggleFavorite}
        onOpenAdmin={() => navigateView('admin')}
      />

      <DishModal
        dish={selectedDish}
        currency={settings.currencySymbol}
        isFavorite={Boolean(selectedDish && user?.favorites.includes(selectedDish.id))}
        onToggleFavorite={handleToggleFavorite}
        onClose={() => setSelectedDish(null)}
        onAddToCart={handleAddToCart}
      />

      <CartDrawer
        open={cartOpen}
        items={cart}
        settings={settings}
        user={user}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onClearCart={() => setCart([])}
        onOrderCreated={(order) => showToast(`Order ${order.orderNumber} confirmed`)}
      />

      <AccountModal
        open={accountOpen}
        user={user}
        menu={menu}
        currency={settings.currencySymbol}
        onClose={() => setAccountOpen(false)}
        onAuthChange={setUser}
        onSelectDish={setSelectedDish}
      />

      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{ duration: 0.2 }}
            className="fixed bottom-22 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] px-5 py-2.5 text-xs font-medium shadow-lg whitespace-nowrap"
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </MotionConfig>
  );
}
