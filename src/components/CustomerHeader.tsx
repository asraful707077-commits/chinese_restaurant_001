import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  CalendarDays,
  ChevronDown,
  Clock,
  Globe,
  Heart,
  Home,
  LogOut,
  Menu as MenuIcon,
  Moon,
  Plus,
  Search,
  Settings,
  ShoppingBag,
  Sun,
  Sunrise,
  Sunset,
  User,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { COPY, type AppLang } from '../lib/i18n';
import { THEME_META } from '../lib/timeTheme';
import type {
  Dish,
  PublicUser,
  ResolvedTimeTheme,
  RestaurantSettings,
  TimeThemeMode,
} from '../types';
import { BrandMark } from './BrandMark';
import { DishVisual } from './DishVisual';
import { ThemeSelector } from './ThemeSelector';

interface CustomerHeaderProps {
  settings: RestaurantSettings;
  lang: AppLang;
  categories: string[];
  menu: Dish[];
  cartCount: number;
  user: PublicUser | null;
  themeMode: TimeThemeMode;
  resolvedTheme: ResolvedTimeTheme;
  activeSection: string;
  onChangeLang: (lang: AppLang) => void;
  onChangeTheme: (mode: TimeThemeMode) => void;
  onNavigateSection: (id: string) => void;
  onJumpCategory: (category: string) => void;
  onSelectDish: (dish: Dish) => void;
  onQuickAdd: (dish: Dish) => void;
  onOpenSearch: () => void;
  onOpenCart: () => void;
  onOpenAccount: () => void;
  onLogout: () => void;
  onOpenAdmin: () => void;
}

const THEME_ICONS: Record<ResolvedTimeTheme, typeof Sun> = {
  morning: Sunrise,
  afternoon: Sun,
  evening: Sunset,
  night: Moon,
};

const TONE_DOT: Record<Dish['visualTone'], string> = {
  celadon: '#7BAEA3',
  jade: '#3E6B62',
  clay: '#C85A32',
  plum: '#9E6E7D',
  stone: '#7C857E',
  ink: '#2A3834',
};

export function CustomerHeader({
  settings,
  lang,
  categories,
  menu,
  cartCount,
  user,
  themeMode,
  resolvedTheme,
  activeSection,
  onChangeLang,
  onChangeTheme,
  onNavigateSection,
  onJumpCategory,
  onSelectDish,
  onQuickAdd,
  onOpenSearch,
  onOpenCart,
  onOpenAccount,
  onLogout,
  onOpenAdmin,
}: CustomerHeaderProps) {
  const t = COPY[lang];
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [megaOpen, setMegaOpen] = useState(false);
  const [hoveredCat, setHoveredCat] = useState<string>(categories[0] ?? 'Signature Starters');
  const [themeOpen, setThemeOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const lastScrollY = useRef(0);
  const headerRef = useRef<HTMLDivElement>(null);

  const anyPopoverOpen = megaOpen || themeOpen || accountMenuOpen || mobileDrawerOpen;

  // Smart scroll behavior: transparent at top → floating glass capsule → auto-hide on fast scroll down
  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 56);
      if (anyPopoverOpen || y < 160) {
        setHidden(false);
      } else if (y > lastScrollY.current + 14) {
        setHidden(true);
      } else if (y < lastScrollY.current - 8) {
        setHidden(false);
      }
      lastScrollY.current = y;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, [anyPopoverOpen]);

  // Close popovers on outside click
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setMegaOpen(false);
        setThemeOpen(false);
        setAccountMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const spotlightDish = useMemo(() => {
    return (
      menu.find((d) => d.category === hoveredCat && d.image) ??
      menu.find((d) => d.category === hoveredCat) ??
      menu.find((d) => d.featured) ??
      menu[0]
    );
  }, [menu, hoveredCat]);

  const navItems = [
    { id: 'hero', label: t.nav.home },
    { id: 'signatures', label: t.nav.signatures },
    { id: 'menu', label: t.nav.menu, isMega: true },
    { id: 'story', label: t.nav.story },
    { id: 'offers', label: t.nav.offers },
    { id: 'gallery', label: t.nav.gallery },
    { id: 'contact', label: t.nav.contact },
  ];

  const ThemeIcon = THEME_ICONS[resolvedTheme];
  const currency = settings.currencySymbol;
  const overHeroLight = !scrolled && !anyPopoverOpen;

  return (
    <div ref={headerRef}>
      {/* DESKTOP & TABLET FLOATING CAPSULE HEADER */}
      <motion.header
        initial={false}
        animate={{ y: hidden ? -110 : 0 }}
        transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
        className={`fixed left-0 right-0 z-50 px-3 sm:px-6 transition-[top] duration-300 ${
          scrolled ? 'top-3' : 'top-4 md:top-6'
        }`}
      >
        <div
          className={`mx-auto max-w-[1380px] rounded-full px-3.5 sm:px-5 h-15 md:h-[68px] flex items-center justify-between gap-3 transition-all duration-300 ${
            overHeroLight
              ? 'bg-black/28 border border-white/22 text-white backdrop-blur-md shadow-[0_14px_40px_-14px_rgba(0,0,0,0.4)]'
              : 'glass-capsule text-[var(--text)]'
          }`}
        >
          {/* BRAND AREA: Animated Concentric Crest + Wordmark + Tagline */}
          <button
            type="button"
            onClick={() => {
              setMegaOpen(false);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="flex items-center gap-2.5 shrink-0 cursor-pointer group pl-1"
          >
            <BrandMark size={36} className={overHeroLight ? 'text-white' : 'text-[var(--primary)]'} />
            <div className="text-left leading-none">
              <span className="block font-display text-xl md:text-2xl font-semibold tracking-wide whitespace-nowrap">
                {settings.name}
              </span>
              <span
                className={`hidden sm:block text-[10px] tracking-wider mt-0.5 whitespace-nowrap ${
                  overHeroLight ? 'text-white/75' : 'text-[var(--muted)]'
                }`}
              >
                {settings.chineseName} · West SoHo
              </span>
            </div>
          </button>

          {/* MAIN FLOATING PILL NAVIGATION (Desktop) */}
          <nav
            aria-label="Primary navigation"
            className={`hidden xl:flex items-center gap-0.5 rounded-full p-1 ${
              overHeroLight ? 'bg-white/10' : 'bg-[var(--surface-alt)]/75'
            }`}
          >
            {navItems.map((item) => {
              const isActive = item.isMega ? megaOpen || activeSection === 'menu' : activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (item.isMega) {
                      setMegaOpen((v) => !v);
                      setThemeOpen(false);
                      setAccountMenuOpen(false);
                    } else {
                      setMegaOpen(false);
                      onNavigateSection(item.id);
                    }
                  }}
                  aria-expanded={item.isMega ? megaOpen : undefined}
                  className={`relative px-3.5 py-2 rounded-full text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer inline-flex items-center gap-1 ${
                    isActive
                      ? overHeroLight
                        ? 'text-[#141d19]'
                        : 'text-[var(--cta-text)]'
                      : overHeroLight
                      ? 'text-white/85 hover:text-white'
                      : 'text-[var(--muted)] hover:text-[var(--text)]'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="activeNavCapsule"
                      className={`absolute inset-0 rounded-full -z-0 ${
                        overHeroLight ? 'bg-white' : 'bg-[var(--cta)]'
                      }`}
                      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    />
                  )}
                  <span className="relative z-10">{item.label}</span>
                  {item.isMega && (
                    <ChevronDown
                      className={`relative z-10 h-3 w-3 transition-transform duration-200 ${
                        megaOpen ? 'rotate-180' : ''
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Compact tablet/laptop nav links (lg–xl) */}
          <nav
            aria-label="Compact navigation"
            className={`hidden lg:flex xl:hidden items-center gap-0.5 rounded-full p-1 ${
              overHeroLight ? 'bg-white/10' : 'bg-[var(--surface-alt)]/75'
            }`}
          >
            {navItems.slice(0, 5).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.isMega) {
                    setMegaOpen((v) => !v);
                  } else {
                    setMegaOpen(false);
                    onNavigateSection(item.id);
                  }
                }}
                className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap cursor-pointer inline-flex items-center gap-1 ${
                  overHeroLight ? 'text-white/90 hover:bg-white/15' : 'text-[var(--muted)] hover:text-[var(--text)]'
                }`}
              >
                <span>{item.label}</span>
                {item.isMega && <ChevronDown className="h-3 w-3" />}
              </button>
            ))}
          </nav>

          {/* INTERACTIVE ACTION CLUSTER */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Circular Search Trigger */}
            <button
              type="button"
              onClick={() => {
                setMegaOpen(false);
                onOpenSearch();
              }}
              aria-label="Open menu search"
              className={`flex h-9 w-9 md:h-10 md:w-10 items-center justify-center rounded-full border transition-all cursor-pointer active:scale-95 ${
                overHeroLight
                  ? 'border-white/25 bg-white/10 text-white hover:bg-white/20'
                  : 'border-[var(--border)] bg-[var(--surface)]/80 text-[var(--text)] hover:bg-[var(--surface-alt)]'
              }`}
            >
              <Search className="h-4 w-4" />
            </button>

            {/* Language Switcher Capsule (EN / 中文) */}
            <button
              type="button"
              onClick={() => onChangeLang(lang === 'en' ? 'zh' : 'en')}
              aria-label="Switch language"
              className={`hidden sm:inline-flex items-center gap-1 h-9 md:h-10 px-3 rounded-full border text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                overHeroLight
                  ? 'border-white/25 bg-white/10 text-white hover:bg-white/20'
                  : 'border-[var(--border)] bg-[var(--surface)]/80 text-[var(--text)] hover:bg-[var(--surface-alt)]'
              }`}
            >
              <Globe className="h-3.5 w-3.5 opacity-80" />
              <span>{lang === 'en' ? '中文' : 'EN'}</span>
            </button>

            {/* Atmosphere Theme Popover Trigger */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setThemeOpen((v) => !v);
                  setMegaOpen(false);
                  setAccountMenuOpen(false);
                }}
                aria-label="Change time atmosphere"
                aria-expanded={themeOpen}
                className={`flex h-9 w-9 md:h-10 md:w-10 items-center justify-center rounded-full border transition-colors cursor-pointer ${
                  overHeroLight
                    ? 'border-white/25 bg-white/10 text-white hover:bg-white/20'
                    : 'border-[var(--border)] bg-[var(--surface)]/80 text-[var(--text)] hover:bg-[var(--surface-alt)]'
                }`}
              >
                <ThemeIcon className="h-4 w-4" />
              </button>

              <AnimatePresence>
                {themeOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 10, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.96 }}
                    transition={{ duration: 0.2 }}
                    className="absolute right-0 mt-3 w-64 rounded-[28px] border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] p-4 elevated-float theme-transition"
                  >
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-xs font-semibold">Atmosphere Mood</span>
                      <span className="text-[11px] text-[var(--muted)]">{THEME_META[resolvedTheme].label}</span>
                    </div>
                    <div className="space-y-1.5">
                      {(['auto', 'morning', 'afternoon', 'evening', 'night'] as TimeThemeMode[]).map((m) => {
                        const active = themeMode === m;
                        const label = m === 'auto' ? 'Auto (Local time)' : THEME_META[m].label;
                        const sub = m === 'auto' ? `Now: ${THEME_META[resolvedTheme].chapter}` : THEME_META[m].chapter;
                        const swatch =
                          m === 'auto' ? THEME_META[resolvedTheme].swatchAccent : THEME_META[m].swatchAccent;
                        return (
                          <button
                            key={m}
                            type="button"
                            onClick={() => {
                              onChangeTheme(m);
                              setThemeOpen(false);
                            }}
                            className={`w-full flex items-center justify-between rounded-2xl px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                              active
                                ? 'bg-[var(--cta)] text-[var(--cta-text)]'
                                : 'hover:bg-[var(--surface-alt)] text-[var(--text)]'
                            }`}
                          >
                            <div>
                              <div className="font-semibold flex items-center gap-1.5">
                                {m === 'auto' && <Clock className="h-3 w-3" />}
                                <span>{label}</span>
                              </div>
                              <div className={`text-[10px] ${active ? 'opacity-80' : 'text-[var(--muted)]'}`}>
                                {sub}
                              </div>
                            </div>
                            <span
                              className="h-3.5 w-3.5 rounded-full border border-white/40 shrink-0"
                              style={{ backgroundColor: swatch }}
                            />
                          </button>
                        );
                      })}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Customer Account Circular Dropdown */}
            <div className="relative hidden sm:block">
              <button
                type="button"
                onClick={() => {
                  setAccountMenuOpen((v) => !v);
                  setMegaOpen(false);
                  setThemeOpen(false);
                }}
                aria-label="Customer account menu"
                aria-expanded={accountMenuOpen}
                className={`flex h-9 w-9 md:h-10 md:w-10 items-center justify-center rounded-full border transition-colors cursor-pointer ${
                  overHeroLight
                    ? 'border-white/25 bg-white/10 text-white hover:bg-white/20'
                    : 'border-[var(--border)] bg-[var(--surface)]/80 text-[var(--text)] hover:bg-[var(--surface-alt)]'
                }`}
              >
                <User className="h-4 w-4" />
              </button>

              <AnimatePresence>
                {accountMenuOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 10, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.96 }}
                    transition={{ duration: 0.2 }}
                    className="absolute right-0 mt-3 w-56 rounded-[24px] border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] p-2 elevated-float"
                  >
                    {user ? (
                      <div className="px-3 py-2 border-b border-[var(--border)] mb-1">
                        <p className="text-xs font-semibold truncate">{user.name}</p>
                        <p className="text-[11px] text-[var(--muted)] truncate">{user.email}</p>
                      </div>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        onOpenAccount();
                      }}
                      className="w-full flex items-center gap-2.5 rounded-2xl px-3 py-2 text-xs hover:bg-[var(--surface-alt)] cursor-pointer text-left"
                    >
                      <User className="h-3.5 w-3.5" />
                      <span>{user ? 'Guest Profile & Orders' : 'Sign In / Register'}</span>
                    </button>
                    {user && (
                      <button
                        type="button"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          onOpenAccount();
                        }}
                        className="w-full flex items-center gap-2.5 rounded-2xl px-3 py-2 text-xs hover:bg-[var(--surface-alt)] cursor-pointer text-left"
                      >
                        <Heart className="h-3.5 w-3.5" />
                        <span>Saved Dishes ({user.favorites.length})</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        onOpenAdmin();
                      }}
                      className="w-full flex items-center gap-2.5 rounded-2xl px-3 py-2 text-xs hover:bg-[var(--surface-alt)] cursor-pointer text-left"
                    >
                      <Settings className="h-3.5 w-3.5" />
                      <span>{t.nav.admin} Console</span>
                    </button>
                    {user && (
                      <button
                        type="button"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          onLogout();
                        }}
                        className="w-full flex items-center gap-2.5 rounded-2xl px-3 py-2 text-xs text-[var(--badge-danger)] hover:bg-[var(--surface-alt)] cursor-pointer text-left"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        <span>Sign Out</span>
                      </button>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Capsule Reserve CTA (Desktop) */}
            <button
              type="button"
              onClick={() => {
                setMegaOpen(false);
                onNavigateSection('reservations');
              }}
              className={`hidden md:inline-flex items-center gap-1.5 h-10 px-4 rounded-full border text-xs font-semibold transition-all cursor-pointer whitespace-nowrap group ${
                overHeroLight
                  ? 'border-white/35 text-white hover:bg-white hover:text-[#141d19]'
                  : 'border-[var(--border)] text-[var(--text)] hover:border-[var(--accent)] hover:text-[var(--accent)]'
              }`}
            >
              <span>{t.nav.reserveCta}</span>
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </button>

            {/* Capsule Shopping Bag CTA with Live Count */}
            <motion.button
              key={cartCount}
              initial={{ scale: cartCount > 0 ? 1.09 : 1 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 450, damping: 24 }}
              type="button"
              onClick={() => {
                setMegaOpen(false);
                onOpenCart();
              }}
              className="inline-flex items-center gap-2 h-9 md:h-10 px-3.5 md:px-4 rounded-full bg-[var(--cta)] text-[var(--cta-text)] hover:bg-[var(--cta-hover)] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t.nav.bag}</span>
              <span className="font-mono-num inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-black/15 px-1.5 text-[11px]">
                {cartCount}
              </span>
            </motion.button>

            {/* Mobile Full-Screen Drawer Trigger */}
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Open menu drawer"
              className={`lg:hidden flex h-9 w-9 items-center justify-center rounded-full border transition-colors cursor-pointer ${
                overHeroLight
                  ? 'border-white/25 bg-white/10 text-white'
                  : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text)]'
              }`}
            >
              <MenuIcon className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* SCULPTURAL EDITORIAL MEGA MENU */}
        <AnimatePresence>
          {megaOpen && (
            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.985 }}
              transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
              className="mx-auto mt-3 hidden lg:block max-w-[1240px] rounded-[36px] border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] p-8 elevated-float theme-transition"
            >
              <div className="grid grid-cols-12 gap-8 items-stretch">
                {/* Left: 12 Culinary Categories with miniature tone discs */}
                <div className="col-span-5 space-y-3 border-r border-[var(--border)] pr-6">
                  <p className="text-xs text-[var(--muted)]">{t.mega.allCategories}</p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {categories.map((cat) => {
                      const sample = menu.find((d) => d.category === cat);
                      const count = menu.filter((d) => d.category === cat).length;
                      const active = hoveredCat === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          onMouseEnter={() => setHoveredCat(cat)}
                          onClick={() => {
                            setMegaOpen(false);
                            onJumpCategory(cat);
                          }}
                          className={`flex items-center justify-between gap-2 rounded-full px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                            active
                              ? 'bg-[var(--surface-alt)] text-[var(--text)] font-semibold'
                              : 'text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--bg)]'
                          }`}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <span
                              className="h-2.5 w-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: sample ? TONE_DOT[sample.visualTone] : 'var(--accent)' }}
                              aria-hidden="true"
                            />
                            <span className="truncate">{cat}</span>
                          </span>
                          <span className="font-mono-num text-[10px] opacity-70">{count}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Center: Circular Dynamic Featured Dish Spotlight */}
                <div className="col-span-4 flex flex-col items-center text-center justify-between px-2">
                  {spotlightDish && (
                    <>
                      <p className="text-xs text-[var(--muted)]">{t.mega.featuredLabel}</p>
                      <div className="relative my-3 p-2.5 rounded-full border border-dashed border-[var(--accent)]/40">
                        <button
                          type="button"
                          onClick={() => {
                            setMegaOpen(false);
                            onSelectDish(spotlightDish);
                          }}
                          className="group block h-44 w-44 rounded-full overflow-hidden border border-[var(--border)] cursor-pointer elevated-float"
                        >
                          <DishVisual dish={spotlightDish} aspectClass="aspect-square" showCaption={false} />
                        </button>
                        <span className="font-mono-num pointer-events-none absolute bottom-1.5 right-0 rounded-full bg-[var(--surface)]/95 px-3 py-1 text-xs font-semibold text-[var(--text)] border border-[var(--border)] elevated-float">
                          {currency}{spotlightDish.price.toFixed(2)}
                        </span>
                      </div>
                      <div className="space-y-1">
                        <h3 className="font-display text-2xl font-medium leading-tight">
                          {spotlightDish.name}
                        </h3>
                        <p className="text-xs text-[var(--muted)]">{spotlightDish.chineseName}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onQuickAdd(spotlightDish);
                          setMegaOpen(false);
                        }}
                        className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[var(--cta)] px-5 py-2 text-xs font-semibold text-[var(--cta-text)] hover:bg-[var(--cta-hover)] transition-colors cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>{t.search.quickAdd}</span>
                      </button>
                    </>
                  )}
                </div>

                {/* Right: Quick Editorial Actions */}
                <div className="col-span-3 flex flex-col justify-between rounded-[28px] bg-[var(--surface-alt)] p-5">
                  <div className="space-y-3">
                    <p className="font-display text-2xl font-medium leading-tight">
                      {THEME_META[resolvedTheme].serviceTitle}
                    </p>
                    <p className="text-xs text-[var(--muted)] leading-relaxed">
                      {t.mega.reserveNote}
                    </p>
                  </div>
                  <div className="space-y-2 pt-6">
                    <button
                      type="button"
                      onClick={() => {
                        setMegaOpen(false);
                        onNavigateSection('menu');
                      }}
                      className="w-full flex items-center justify-between rounded-full bg-[var(--surface)] px-4 py-2.5 text-xs font-semibold hover:bg-[var(--cta)] hover:text-[var(--cta-text)] transition-colors cursor-pointer"
                    >
                      <span>{t.mega.exploreAll}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMegaOpen(false);
                        onNavigateSection('reservations');
                      }}
                      className="w-full flex items-center justify-between rounded-full border border-[var(--border)] px-4 py-2.5 text-xs font-medium hover:bg-[var(--surface)] transition-colors cursor-pointer"
                    >
                      <span>{t.nav.reservations}</span>
                      <CalendarDays className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.header>

      {/* MOBILE CURVED FLOATING BOTTOM NAVIGATION DOCK */}
      <nav
        aria-label="Mobile quick navigation"
        className="lg:hidden fixed bottom-3 left-3 right-3 z-40"
      >
        <div className="mx-auto max-w-md rounded-full glass-capsule px-2 py-1.5 flex items-center justify-around">
          {[
            { icon: Home, label: t.nav.home, onClick: () => window.scrollTo({ top: 0, behavior: 'smooth' }), active: activeSection === 'hero' },
            { icon: UtensilsCrossed, label: t.nav.menu, onClick: () => onNavigateSection('menu'), active: activeSection === 'menu' },
            { icon: CalendarDays, label: t.nav.reserveCta, onClick: () => onNavigateSection('reservations'), active: activeSection === 'reservations' },
            { icon: ShoppingBag, label: `${cartCount}`, onClick: onOpenCart, active: false, highlight: true },
            { icon: User, label: user ? user.name.split(' ')[0] : t.nav.account, onClick: onOpenAccount, active: false },
          ].map((btn) => {
            const Icon = btn.icon;
            return (
              <button
                key={btn.label}
                type="button"
                onClick={btn.onClick}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-full px-3 py-1.5 min-w-[54px] text-[10px] font-medium transition-colors cursor-pointer ${
                  btn.highlight
                    ? 'bg-[var(--cta)] text-[var(--cta-text)]'
                    : btn.active
                    ? 'text-[var(--accent)]'
                    : 'text-[var(--muted)] hover:text-[var(--text)]'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="truncate max-w-[56px]">{btn.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* FULL-SCREEN SCULPTURAL MOBILE DRAWER */}
      <AnimatePresence>
        {mobileDrawerOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[65] bg-[var(--bg)] text-[var(--text)] p-5 flex flex-col overflow-y-auto theme-transition"
          >
            <div className="flex items-center justify-between rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5">
              <div className="flex items-center gap-2.5">
                <BrandMark size={30} className="text-[var(--primary)]" />
                <span className="font-display text-xl font-semibold">{settings.name}</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                aria-label="Close navigation"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--surface-alt)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-col gap-2 py-8">
              {[
                { id: 'hero', label: t.nav.home },
                { id: 'signatures', label: t.nav.signatures },
                { id: 'menu', label: t.nav.menu },
                { id: 'story', label: t.nav.story },
                { id: 'offers', label: t.nav.offers },
                { id: 'gallery', label: t.nav.gallery },
                { id: 'reservations', label: t.nav.reservations },
                { id: 'contact', label: t.nav.contact },
              ].map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setMobileDrawerOpen(false);
                    onNavigateSection(item.id);
                  }}
                  className="flex items-center justify-between rounded-full px-5 py-3 text-left font-display text-3xl hover:bg-[var(--surface-alt)] transition-colors cursor-pointer"
                >
                  <span>{item.label}</span>
                  <span className="font-mono-num text-xs text-[var(--muted)]">0{idx + 1}</span>
                </button>
              ))}
            </div>

            <div className="mt-auto space-y-4 rounded-[30px] border border-[var(--border)] bg-[var(--surface)] p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs text-[var(--muted)]">Language</span>
                <button
                  type="button"
                  onClick={() => onChangeLang(lang === 'en' ? 'zh' : 'en')}
                  className="rounded-full border border-[var(--border)] px-4 py-1.5 text-xs font-semibold cursor-pointer"
                >
                  {lang === 'en' ? 'Switch to 中文' : 'Switch to English'}
                </button>
              </div>
              <ThemeSelector mode={themeMode} resolved={resolvedTheme} onChange={onChangeTheme} compact />
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setMobileDrawerOpen(false);
                    onOpenAccount();
                  }}
                  className="rounded-full border border-[var(--border)] py-2.5 text-xs font-medium cursor-pointer"
                >
                  {user ? user.name : t.nav.account}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileDrawerOpen(false);
                    onOpenAdmin();
                  }}
                  className="rounded-full bg-[var(--surface-alt)] py-2.5 text-xs font-medium cursor-pointer"
                >
                  {t.nav.admin}
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
