import { AnimatePresence, motion } from 'framer-motion';
import { ArrowDown, ArrowRight, ChevronDown, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { COPY, type AppLang } from '../lib/i18n';
import { THEME_META } from '../lib/timeTheme';
import type {
  CmsConfig,
  Coupon,
  CustomerReview,
  DesignConfig,
  Dish,
  PublicUser,
  ResolvedTimeTheme,
  RestaurantSettings,
  TimeThemeMode,
} from '../types';
import { BrandMark } from './BrandMark';
import {
  ChefProfileCard,
  CircularFoodCard,
  CompactMenuCard,
  EditorialFoodCard,
  ExperienceCard,
  PromotionalCard,
  SignatureFoodCard,
  TestimonialCard,
  type ChefInfo,
  type ExperienceItem,
  type RichReview,
} from './cards/CardSystem';
import { CircularCategoryExplorer } from './CircularCategoryExplorer';
import { CircularProgressButton } from './CircularProgressButton';
import { CustomerHeader } from './CustomerHeader';
import { RadialPhilosophy } from './RadialPhilosophy';
import { ReservationSection } from './ReservationSection';
import { SearchOverlay } from './SearchOverlay';
import { ThemeSelector } from './ThemeSelector';

const IMG_HERO = '/src/assets/images/hero_qing_shi_courtyard_1797610726848.jpg';
const IMG_CHEF = '/src/assets/images/chef_lin_portrait_1797610729878.jpg';
const IMG_DUCK = '/src/assets/images/dish_peking_duck_1797610728329.jpg';
const IMG_DUMPLINGS = '/src/assets/images/dish_soup_dumplings_1797610728337.jpg';
const IMG_NOODLES = '/src/assets/images/dish_scallion_noodles_1797610728887.jpg';
const IMG_BEEF = '/src/assets/images/dish_braised_beef_1797610727336.jpg';

const CHEFS: ChefInfo[] = [
  {
    id: 'chef-lin',
    name: 'Kenjiro Lin',
    title: 'Executive Chef & Founder',
    experience: '15 yrs',
    specialization: 'Jiangnan broths · Architectural Cantonese roast',
    bio: 'Trained between Hangzhou, Hong Kong, and Kyoto, Chef Lin distills classic Chinese banqueting into lucid seasonal plates served on custom ash-jade stoneware.',
    fullBio:
      'Over fifteen years across Suzhou water-gardens, Central Hong Kong roast houses, and Kyoto kaiseki counters, Chef Kenjiro Lin developed Qīng Shī’s signature philosophy: clarity before ornament, smoke without heaviness, and sauces rested with aged rice vinegars instead of dense starch. Each dawn begins with checking the 48-hour dry-aging chamber and first-flush tea infusions.',
    signatureDishId: 'dish-tea-duck',
    signatureDishName: 'Jasmine Tea-Smoked Duck',
    image: IMG_CHEF,
    initials: 'KL',
  },
  {
    id: 'chef-mei',
    name: 'Mei-Hua Zhou',
    title: 'Head Dim Sum Artisan',
    experience: '12 yrs',
    specialization: '18-fold soup dumplings · Seasonal pastries',
    bio: 'Leads the morning flour table, hand-rolling spinach-tinted xiaolongbao wrappers and osmanthus turnip mille-feuille before dawn service.',
    fullBio:
      'A third-generation pastry master from Nanxiang, Mei-Hua Zhou oversees every steamed basket and layered pastry served at Qīng Shī. Her jade soup dumpling wrapper measures under half a millimeter at the edge while remaining supple enough to hold aromatic golden Shaoxing broth.',
    signatureDishId: 'dish-jade-xlb',
    signatureDishName: 'Emerald Jade Soup Dumplings',
    initials: 'MZ',
  },
  {
    id: 'chef-chen',
    name: 'Soren Chen',
    title: 'Tea Master & Beverage Director',
    experience: '9 yrs',
    specialization: 'High-mountain oolong · Botanical baijiu pours',
    bio: 'Curates single-estate Taiwanese and Zhejiang teas paired directly with wok-hei dishes, smoked plum highballs, and late-night baijiu flights.',
    fullBio:
      'Working directly with small family tea gardens on Alishan and West Lake slopes, Soren Chen builds beverage pairings that shift with the dining clock — delicate green and white infusions at morning dim sum, charcoal-roasted oolongs at dusk, and crisp botanical highballs after 8 PM.',
    signatureDishId: 'dish-oolong-tea',
    signatureDishName: 'Roasted Oolong Flight',
    initials: 'SC',
  },
];

const EXPERIENCES: ExperienceItem[] = [
  {
    id: 'exp-courtyard',
    title: 'Courtyard Pool Dining',
    chinese: '水池主廳',
    detail: 'Intimate river-cedar tables beside our serene indoor reflection pool and lanterns.',
    capacity: '2–6 guests',
    image: IMG_HERO,
    actionLabel: 'Reserve seating',
    target: 'reservations',
  },
  {
    id: 'exp-private',
    title: 'Private Dining Salon',
    chinese: '靜石私宴',
    detail: 'Acoustic bluestone room with bespoke multi-course roast duck and aged tea service.',
    capacity: '8–10 guests',
    image: IMG_DUCK,
    actionLabel: 'Inquire & reserve',
    target: 'reservations',
  },
  {
    id: 'exp-family',
    title: 'Family Feasting Table',
    chinese: '闔家雅集',
    detail: 'Shared whole tea-smoked duck, steamed sea bass, dumplings, and hand-pulled noodles.',
    capacity: '4–8 guests',
    image: IMG_NOODLES,
    actionLabel: 'Browse family dishes',
    target: 'menu',
  },
  {
    id: 'exp-tasting',
    title: "Chef's Evening Tasting",
    chinese: '主廚晚宴',
    detail: 'Six seasonal courses moving from double-boiled matsutake broth to 12-hour braised beef.',
    capacity: '2–4 guests',
    image: IMG_BEEF,
    actionLabel: 'Book tasting seat',
    target: 'reservations',
  },
  {
    id: 'exp-catering',
    title: 'Private Catering',
    chinese: '定制外燴',
    detail: 'Architectural dim sum receptions and plated supper salons hosted across Manhattan.',
    capacity: '15–80 guests',
    image: IMG_DUMPLINGS,
    actionLabel: 'Request details',
    target: 'reservations',
  },
  {
    id: 'exp-delivery',
    title: 'Stoneware Delivery & Pickup',
    chinese: '外送自取',
    detail: 'Crisp skins, broths, and crispy shallots packed separately with brief finishing notes.',
    capacity: 'Daily service',
    image: IMG_DUCK,
    actionLabel: 'Order online',
    target: 'menu',
  },
];

const REVIEWS: RichReview[] = [
  {
    id: 'rev-1',
    author: 'Elena Vance',
    initials: 'EV',
    role: 'Chief Dining Critic · Architectural Table',
    date: 'Dec 2026',
    rating: 5.0,
    verified: true,
    dishId: 'dish-tea-duck',
    dishName: 'Jasmine Tea-Smoked Duck',
    quote:
      'Qīng Shī treats silence, stoneware, and steam as equal ingredients. The jasmine tea-smoked duck redefines quiet Cantonese precision in New York.',
  },
  {
    id: 'rev-2',
    author: 'Kenji Watanabe',
    initials: 'KW',
    role: 'Principal Architect · Atelier K.W.',
    date: 'Nov 2026',
    rating: 4.9,
    verified: true,
    dishId: 'dish-short-rib',
    dishName: 'Black Vinegar Braised Short Rib',
    quote:
      'Returning after dusk feels like entering a sister sanctuary. Twelve hours in Zhenjiang vinegar gave the short rib effortless depth.',
  },
  {
    id: 'rev-3',
    author: 'Miriam Goldstein',
    initials: 'MG',
    role: 'Editorial Director · Savor & Ink',
    date: 'Nov 2026',
    rating: 4.9,
    verified: true,
    dishId: 'dish-jade-xlb',
    dishName: 'Emerald Jade Soup Dumplings',
    quote:
      'Eighteen-fold spinach wrappers bursting with clean aromatic broth rather than heaviness — every course balances discipline with warmth.',
  },
];

const FAQS = [
  {
    q: 'How does the courtyard atmosphere shift across the day?',
    a: 'Our dining room and digital menu adapt automatically to your local hour — brightening for Morning Tea House service, warming for midday wok dining, deepening into plum twilight at 5 PM, and darkening into our Night Supper Club after 8 PM. You may also preview any period manually.',
  },
  {
    q: 'Can you accommodate vegan, vegetarian, and gluten-free guests?',
    a: 'Yes. Every dish lists dietary indicators in the menu, and you may filter directly by Vegan, Vegetarian, or Gluten-Free. Please include severe allergies in the kitchen preference box when ordering or reserving.',
  },
  {
    q: 'How far in advance should we book the Courtyard Pool or Private Room?',
    a: 'Courtyard Pool tables for weekend evenings typically fill 7 to 10 days ahead. The ten-seat Private Room can be requested directly through our reservation studio.',
  },
  {
    q: 'How are delivery dishes packaged to preserve wok-hei and crispness?',
    a: 'Roast duck skins, crispy shallots, and broths are packed separately in compostable stoneware-lined vessels with brief table-finishing notes from Chef Kenjiro Lin.',
  },
];

interface CustomerExperienceProps {
  settings: RestaurantSettings;
  categories: string[];
  menu: Dish[];
  activePromos: Coupon[];
  reviews?: CustomerReview[];
  cms?: CmsConfig | null;
  design?: DesignConfig | null;
  cartCount: number;
  user: PublicUser | null;
  themeMode: TimeThemeMode;
  resolvedTheme: ResolvedTimeTheme;
  onChangeTheme: (mode: TimeThemeMode) => void;
  onSelectDish: (dish: Dish) => void;
  onQuickAdd: (dish: Dish) => void;
  onOpenCart: () => void;
  onOpenAccount: () => void;
  onLogout: () => void;
  onToggleFavorite: (dishId: string) => void;
  onOpenAdmin: () => void;
}

export function CustomerExperience({
  settings,
  categories,
  menu,
  activePromos,
  reviews: cmsReviews,
  cms,
  design,
  cartCount,
  user,
  themeMode,
  resolvedTheme,
  onChangeTheme,
  onSelectDish,
  onQuickAdd,
  onOpenCart,
  onOpenAccount,
  onLogout,
  onToggleFavorite,
  onOpenAdmin,
}: CustomerExperienceProps) {
  const [lang, setLang] = useState<AppLang>('en');
  const [searchOpen, setSearchOpen] = useState(false);
  const [activeSection, setActiveSection] = useState('hero');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterMsg, setNewsletterMsg] = useState('');
  const [popupDismissed, setPopupDismissed] = useState(false);
  const [popupVisible, setPopupVisible] = useState(false);

  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [dietaryFilter, setDietaryFilter] = useState('All');
  const [onlyChefSpecial, setOnlyChefSpecial] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  // Trigger CMS promotional popup if enabled
  useEffect(() => {
    if (!cms?.popup?.enabled || popupDismissed) {
      setPopupVisible(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setPopupVisible(true);
    }, Math.max(1, cms.popup.delaySeconds || 3) * 1000);
    return () => window.clearTimeout(timer);
  }, [cms?.popup?.enabled, cms?.popup?.delaySeconds, popupDismissed]);

  const secMap = useMemo(() => {
    const map = new Map<string, NonNullable<CmsConfig['homepageSections']>[number]>();
    if (cms?.homepageSections) {
      for (const s of cms.homepageSections) map.set(s.type, s);
    }
    return map;
  }, [cms]);

  const isSecVisible = (type: string) => {
    const s = secMap.get(type);
    return s ? s.visible : true;
  };
  const getSec = (type: string) => secMap.get(type);

  const activeReviews: RichReview[] = useMemo(() => {
    if (cmsReviews && cmsReviews.length > 0) {
      return cmsReviews.map((r) => ({
        id: r.id,
        author: r.author,
        initials: r.author
          .split(' ')
          .map((p) => p[0])
          .join('')
          .slice(0, 2)
          .toUpperCase(),
        role: r.role,
        date: new Date(r.createdAt).toLocaleDateString('en-US', { month: 'short', year: 'numeric' }),
        rating: r.rating,
        verified: r.verified,
        dishId: r.dishId ?? 'dish-tea-duck',
        dishName: r.dishName ?? 'Signature Dish',
        quote: r.quote,
      }));
    }
    return REVIEWS;
  }, [cmsReviews]);

  const activeFaqs = cms?.faqItems && cms.faqItems.length > 0 ? cms.faqItems : FAQS;
  const heroSec = getSec('hero');
  const effectiveThemeCopy = design?.themes?.[resolvedTheme];
  const decorativeRings = design?.appearance?.decorativeRings !== false;

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail.trim()) return;
    try {
      const res = await fetch('/api/newsletter/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: newsletterEmail.trim(), source: 'Footer Ledger' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Could not subscribe');
      setNewsletterMsg(data.message || 'Subscribed to the Courtyard Ledger.');
      setNewsletterEmail('');
    } catch (err) {
      setNewsletterMsg(err instanceof Error ? err.message : 'Unable to subscribe.');
    }
  };

  const t = COPY[lang];
  const currency = settings.currencySymbol;
  const themeMeta = THEME_META[resolvedTheme];

  // Scroll-spy for floating capsule header active indicator
  useEffect(() => {
    const ids = ['hero', 'signatures', 'menu', 'story', 'offers', 'gallery', 'reservations', 'contact'];
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target.id) {
          setActiveSection(visible[0].target.id);
        }
      },
      { rootMargin: '-25% 0px -55% 0px', threshold: [0.1, 0.35, 0.6] }
    );
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, []);

  const featuredDishes = useMemo(() => {
    const flagged = menu.filter((d) => d.featured && d.image);
    return (flagged.length >= 4 ? flagged : menu.slice(0, 4)).slice(0, 4);
  }, [menu]);

  const filteredMenu = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return menu.filter((d) => {
      if (selectedCategory !== 'All' && d.category !== selectedCategory) return false;
      if (dietaryFilter !== 'All' && !d.dietary.includes(dietaryFilter)) return false;
      if (onlyChefSpecial && !d.chefSpecial) return false;
      if (q) {
        const hay = `${d.name} ${d.chineseName} ${d.category} ${d.description} ${d.ingredients.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [menu, selectedCategory, searchQuery, dietaryFilter, onlyChefSpecial]);

  const scrollTo = (id: string) => {
    if (id === 'hero') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleJumpCategory = (category: string) => {
    setSelectedCategory(category);
    scrollTo('menu');
  };

  const handleSelectDishById = (dishId: string) => {
    const found = menu.find((d) => d.id === dishId);
    if (found) onSelectDish(found);
  };

  const handleCopyCode = (code: string) => {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedCode(code);
    window.setTimeout(() => setCopiedCode(null), 2000);
  };

  const heroPrimary = featuredDishes[0];
  const heroSatA = featuredDishes[1];
  const heroSatB = featuredDishes[2];

  const circularMenuItems = filteredMenu.filter((d) => d.chefSpecial || d.popular || Boolean(d.image)).slice(0, 6);
  const circularIds = new Set(circularMenuItems.map((d) => d.id));
  const compactMenuItems = filteredMenu.filter((d) => !circularIds.has(d.id));

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)] atmosphere-backdrop theme-transition pb-20 lg:pb-0 overflow-x-hidden">
      {/* FLOATING GLASS-CAPSULE HEADER + MEGA MENU + MOBILE DOCK */}
      <CustomerHeader
        settings={settings}
        lang={lang}
        categories={categories}
        menu={menu}
        cartCount={cartCount}
        user={user}
        themeMode={themeMode}
        resolvedTheme={resolvedTheme}
        activeSection={activeSection}
        onChangeLang={setLang}
        onChangeTheme={onChangeTheme}
        onNavigateSection={scrollTo}
        onJumpCategory={handleJumpCategory}
        onSelectDish={onSelectDish}
        onQuickAdd={onQuickAdd}
        onOpenSearch={() => setSearchOpen(true)}
        onOpenCart={onOpenCart}
        onOpenAccount={onOpenAccount}
        onLogout={onLogout}
        onOpenAdmin={onOpenAdmin}
      />

      {/* ANIMATED SEARCH OVERLAY */}
      <SearchOverlay
        open={searchOpen}
        lang={lang}
        menu={menu}
        categories={categories}
        currency={currency}
        onClose={() => setSearchOpen(false)}
        onSelectDish={onSelectDish}
        onQuickAdd={onQuickAdd}
        onJumpCategory={handleJumpCategory}
      />

      {/* 1. CIRCULAR-FIRST LAYERED CAMPAIGN HERO */}
      <section
        id="hero"
        className="relative min-h-[90vh] w-full overflow-hidden flex flex-col justify-between elevated-float"
      >
        <img
          src={heroSec?.imageUrl || IMG_HERO}
          alt={settings.name}
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover themed-photo"
        />
        <div
          className="absolute inset-0 transition-opacity duration-500"
          style={{ background: 'var(--hero-scrim)' }}
          aria-hidden="true"
        />

        {/* Oversized concentric background circles */}
        {decorativeRings && (
          <>
            <div
              className="pointer-events-none absolute -right-40 -top-28 h-[680px] w-[680px] rounded-full border border-white/14"
              aria-hidden="true"
            />
            <div
              className="pointer-events-none absolute -right-24 -top-12 h-[540px] w-[540px] rounded-full border border-dashed border-white/16"
              aria-hidden="true"
            />
            <div
              className="pointer-events-none absolute -left-32 bottom-10 h-[360px] w-[360px] rounded-full border border-white/12"
              aria-hidden="true"
            />
          </>
        )}

        <div className="relative z-10 mx-auto w-full max-w-[1380px] px-6 md:px-10 pt-32 md:pt-36 pb-14 flex-1 flex items-center">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center w-full">
            {/* Left Editorial Narrative */}
            <motion.div
              className="lg:col-span-6 space-y-6 text-white"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
            >
              <div className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-black/28 backdrop-blur-md px-4 py-1.5 text-xs text-white/90">
                <span>{effectiveThemeCopy?.editorialNote ?? themeMeta.editorialNote}</span>
                <span aria-hidden="true">·</span>
                <span>{effectiveThemeCopy?.chapter ?? themeMeta.chapter}</span>
                <span aria-hidden="true">·</span>
                <span>{settings.chineseName}</span>
              </div>

              <h1 className="font-display text-[clamp(2.9rem,5.4vw,5.1rem)] font-medium leading-[1.02] tracking-tight text-white">
                {effectiveThemeCopy?.serviceTitle ?? heroSec?.title ?? themeMeta.serviceTitle}
              </h1>

              <p className="text-sm md:text-base text-white/85 max-w-lg leading-relaxed">
                {effectiveThemeCopy?.moodLine ?? themeMeta.moodLine}. {settings.tagline}
              </p>

              <div className="flex flex-wrap items-center gap-3.5 pt-2">
                <button
                  type="button"
                  onClick={() => scrollTo('menu')}
                  className="group inline-flex items-center gap-2.5 h-12 px-7 rounded-full bg-[var(--cta)] text-[var(--cta-text)] hover:bg-[var(--cta-hover)] text-xs font-semibold tracking-wide transition-all cursor-pointer active:scale-[0.98]"
                >
                  <span>{t.hero.exploreMenu}</span>
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-black/15 transition-transform group-hover:translate-x-0.5">
                    <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => scrollTo('reservations')}
                  className="inline-flex items-center gap-2 h-12 px-7 rounded-full border border-white/50 bg-white/10 backdrop-blur-md text-white hover:bg-white/20 text-xs font-semibold tracking-wide transition-colors cursor-pointer"
                >
                  <span>{t.hero.bookTable}</span>
                </button>
              </div>

              {/* Circular Scroll Indicator + Atmosphere Label */}
              <div className="flex flex-wrap items-center gap-5 pt-4">
                <button
                  type="button"
                  onClick={() => scrollTo('signatures')}
                  aria-label="Scroll to signature dishes"
                  className="flex h-12 w-12 items-center justify-center rounded-full border border-white/40 bg-white/10 backdrop-blur-md text-white hover:bg-white/20 transition-colors cursor-pointer"
                >
                  <ArrowDown className="h-4 w-4" />
                </button>
                <div className="space-y-1.5">
                  <p className="text-[11px] text-white/75">{t.hero.atmosphereLabel}</p>
                  <ThemeSelector mode={themeMode} resolved={resolvedTheme} onChange={onChangeTheme} compact />
                </div>
              </div>
            </motion.div>

            {/* Right: Layered Multi-Circle Art-Directed Food Composition */}
            <div className="lg:col-span-6 relative flex items-center justify-center min-h-[340px] sm:min-h-[460px]">
              {/* Rotating circular typography ring */}
              <motion.svg
                viewBox="0 0 420 420"
                className="hidden sm:block absolute h-[430px] w-[430px] md:h-[468px] md:w-[468px] pointer-events-none"
                animate={{ rotate: 360 }}
                transition={{ duration: 72, repeat: Infinity, ease: 'linear' }}
                aria-hidden="true"
              >
                <defs>
                  <path
                    id="heroCircleText"
                    d="M 210, 210 m -190, 0 a 190,190 0 1,1 380,0 a 190,190 0 1,1 -380,0"
                  />
                </defs>
                <text
                  fill="rgba(255,255,255,0.72)"
                  fontSize="11"
                  letterSpacing="5.5"
                  style={{ fontFamily: "'Manrope', sans-serif" }}
                >
                  <textPath href="#heroCircleText" startOffset="0%">
                    QĪNG SHĪ · 青石 · CONTEMPORARY JIANGNAN DINING · WEST SOHO ·
                  </textPath>
                </text>
              </motion.svg>

              {/* Outer concentric ring */}
              <div
                className="absolute h-[300px] w-[300px] sm:h-[360px] sm:w-[360px] rounded-full border border-white/25"
                aria-hidden="true"
              />

              {/* Primary Hero Circular Dish */}
              {heroPrimary && (
                <motion.button
                  type="button"
                  onClick={() => onSelectDish(heroPrimary)}
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
                  className="relative z-10 h-[250px] w-[250px] sm:h-[316px] sm:w-[316px] rounded-full overflow-hidden border-[5px] border-white/80 elevated-float cursor-pointer group"
                >
                  <img
                    src={heroPrimary.image}
                    alt={heroPrimary.name}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover group-hover:scale-108 transition-transform duration-700"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent flex flex-col justify-end items-center pb-5 px-4 text-white text-center">
                    <span className="font-display text-lg sm:text-xl leading-tight">
                      {heroPrimary.name}
                    </span>
                    <span className="font-mono-num text-xs opacity-90 mt-0.5">
                      {currency}{heroPrimary.price.toFixed(2)}
                    </span>
                  </div>
                </motion.button>
              )}

              {/* Overlapping Circular Satellite Dish A (top-left) */}
              {heroSatA && (
                <motion.button
                  type="button"
                  onClick={() => onSelectDish(heroSatA)}
                  initial={{ opacity: 0, x: -16, y: -12 }}
                  animate={{ opacity: 1, x: 0, y: 0 }}
                  transition={{ duration: 0.65, delay: 0.16 }}
                  whileHover={{ scale: 1.07 }}
                  className="absolute z-20 left-2 sm:left-8 top-4 sm:top-8 h-24 w-24 sm:h-30 sm:w-30 rounded-full overflow-hidden border-[3px] border-white/85 elevated-float cursor-pointer"
                  aria-label={`Inspect ${heroSatA.name}`}
                >
                  <img
                    src={heroSatA.image}
                    alt={heroSatA.name}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                  <span className="font-mono-num absolute bottom-1.5 left-1/2 -translate-x-1/2 rounded-full bg-black/70 px-2 py-0.5 text-[10px] text-white whitespace-nowrap">
                    {currency}{heroSatA.price.toFixed(0)}
                  </span>
                </motion.button>
              )}

              {/* Overlapping Circular Satellite Dish B (bottom-right) */}
              {heroSatB && (
                <motion.button
                  type="button"
                  onClick={() => onSelectDish(heroSatB)}
                  initial={{ opacity: 0, x: 16, y: 12 }}
                  animate={{ opacity: 1, x: 0, y: 0 }}
                  transition={{ duration: 0.65, delay: 0.24 }}
                  whileHover={{ scale: 1.07 }}
                  className="absolute z-20 right-2 sm:right-8 bottom-3 sm:bottom-8 h-24 w-24 sm:h-28 sm:w-28 rounded-full overflow-hidden border-[3px] border-white/85 elevated-float cursor-pointer"
                  aria-label={`Inspect ${heroSatB.name}`}
                >
                  <img
                    src={heroSatB.image}
                    alt={heroSatB.name}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                  <span className="font-mono-num absolute bottom-1.5 left-1/2 -translate-x-1/2 rounded-full bg-black/70 px-2 py-0.5 text-[10px] text-white whitespace-nowrap">
                    {currency}{heroSatB.price.toFixed(0)}
                  </span>
                </motion.button>
              )}

              {/* Circular Promotional Discount Badge */}
              <button
                type="button"
                onClick={() => scrollTo('offers')}
                className="absolute z-20 right-4 sm:right-14 top-6 sm:top-10 flex h-18 w-18 sm:h-20 sm:w-20 flex-col items-center justify-center rounded-full bg-[var(--cta)] text-[var(--cta-text)] border-2 border-white/70 elevated-float hover:scale-105 transition-transform cursor-pointer leading-none text-center"
              >
                <span className="font-mono-num text-sm sm:text-base font-bold">-15%</span>
                <span className="text-[9px] mt-0.5 opacity-90">First Order</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* FLOATING 4-CHAPTER SERVICE CAPSULE STRIP */}
      <section className="mx-auto max-w-[1320px] px-4 sm:px-8 -mt-7 relative z-20">
        <div className="rounded-[34px] border border-[var(--border)] bg-[var(--surface)] p-2.5 grid grid-cols-2 lg:grid-cols-4 gap-2 elevated-float theme-transition">
          {(
            [
              { id: 'morning', title: 'Morning Tea', hours: settings.hours.morning, note: 'Jade dim sum & oolong' },
              { id: 'afternoon', title: 'Courtyard Lunch', hours: settings.hours.afternoon, note: 'Hand-pulled noodles' },
              { id: 'evening', title: 'Tasting Salon', hours: settings.hours.evening, note: 'Tea-smoked roast duck' },
              { id: 'night', title: 'Nocturne Supper', hours: settings.hours.night, note: 'Braised beef & baijiu' },
            ] as const
          ).map((slot) => {
            const isActive = resolvedTheme === slot.id;
            return (
              <button
                key={slot.id}
                type="button"
                onClick={() => onChangeTheme(slot.id)}
                className={`rounded-[26px] px-4 py-3.5 md:px-5 text-left transition-all cursor-pointer ${
                  isActive
                    ? 'bg-[var(--cta)] text-[var(--cta-text)]'
                    : 'hover:bg-[var(--surface-alt)] text-[var(--text)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold">{slot.title}</span>
                  {isActive && <span className="h-2 w-2 rounded-full bg-current opacity-85" aria-hidden="true" />}
                </div>
                <p className={`font-mono-num text-[11px] mt-1 ${isActive ? 'opacity-85' : 'text-[var(--muted)]'}`}>
                  {slot.hours}
                </p>
                <p className={`text-[11px] mt-0.5 hidden sm:block ${isActive ? 'opacity-80' : 'text-[var(--muted)]'}`}>
                  {slot.note}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. EDITORIAL FEATURED + SIGNATURE FOOD CARDS */}
      <section id="signatures" className="mx-auto max-w-[1360px] px-6 md:px-10 py-20 md:py-28 space-y-14 scroll-mt-24">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <p className="text-xs text-[var(--accent)] font-medium">{t.sections.signaturesKicker}</p>
            <h2 className="text-4xl md:text-5xl lg:text-6xl font-medium leading-[1.04] tracking-tight">
              {t.sections.signaturesTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => scrollTo('menu')}
            className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-5 py-2.5 text-xs font-semibold hover:bg-[var(--cta)] hover:text-[var(--cta-text)] transition-colors cursor-pointer whitespace-nowrap self-start md:self-auto"
          >
            <span>View complete menu ({menu.length})</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Premium Editorial Featured Card (Flagship #1 with concentric halo) */}
        {featuredDishes[0] && (
          <EditorialFoodCard
            dish={featuredDishes[0]}
            currency={currency}
            onSelect={onSelectDish}
            onQuickAdd={onQuickAdd}
          />
        )}

        {/* Signature Informative Dish Cards (Varied organic / elliptical masks) */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
          {featuredDishes.slice(1, 4).map((dish, idx) => (
            <SignatureFoodCard
              key={dish.id}
              dish={dish}
              currency={currency}
              isFavorite={Boolean(user?.favorites.includes(dish.id))}
              onToggleFavorite={onToggleFavorite}
              onSelect={onSelectDish}
              onQuickAdd={onQuickAdd}
              shapeClass={idx === 0 ? 'shape-organic-c' : idx === 1 ? 'shape-organic-a' : 'shape-organic-b'}
            />
          ))}
        </div>
      </section>

      {/* CONCENTRIC CIRCLE HAIRLINE DIVIDER */}
      <div className="mx-auto max-w-[1360px] px-6 md:px-10 flex items-center gap-4" aria-hidden="true">
        <div className="h-px flex-1 bg-[var(--border)]" />
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full border border-[var(--accent)]/60" />
          <span className="h-3.5 w-3.5 rounded-full border border-[var(--accent)] flex items-center justify-center">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
          </span>
          <span className="h-2 w-2 rounded-full border border-[var(--accent)]/60" />
        </div>
        <div className="h-px flex-1 bg-[var(--border)]" />
      </div>

      {/* 3. CIRCULAR CATEGORY EXPLORER + MULTI-VARIANT MENU DISCOVERY */}
      <section id="menu" className="bg-[var(--surface)]/70 py-16 md:py-24 theme-transition scroll-mt-20">
        <div className="mx-auto max-w-[1360px] px-6 md:px-10 space-y-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
            <div className="lg:col-span-6 space-y-2">
              <p className="text-xs text-[var(--accent)] font-medium">{t.sections.menuKicker}</p>
              <h2 className="text-4xl md:text-5xl font-medium leading-[1.06] tracking-tight">
                {t.sections.menuTitle}
              </h2>
            </div>

            <div className="lg:col-span-6 flex flex-wrap sm:flex-nowrap gap-2.5 lg:justify-end">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--muted)] pointer-events-none" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter dishes..."
                  aria-label="Filter menu"
                  className="w-full h-11 rounded-full border border-[var(--border)] bg-[var(--bg)] pl-10 pr-4 text-xs outline-none focus:border-[var(--accent)]"
                />
              </div>
              <select
                value={dietaryFilter}
                onChange={(e) => setDietaryFilter(e.target.value)}
                aria-label="Dietary preference"
                className="h-11 rounded-full border border-[var(--border)] bg-[var(--bg)] px-4 text-xs outline-none focus:border-[var(--accent)]"
              >
                <option value="All">All dietary</option>
                <option value="Vegetarian">Vegetarian</option>
                <option value="Vegan">Vegan</option>
                <option value="Gluten-Free">Gluten-Free</option>
                <option value="Dairy-Free">Dairy-Free</option>
              </select>
              <button
                type="button"
                onClick={() => setOnlyChefSpecial((v) => !v)}
                aria-pressed={onlyChefSpecial}
                className={`h-11 px-5 rounded-full border text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  onlyChefSpecial
                    ? 'border-[var(--cta)] bg-[var(--cta)] text-[var(--cta-text)]'
                    : 'border-[var(--border)] bg-[var(--bg)] text-[var(--muted)] hover:text-[var(--text)]'
                }`}
              >
                Chef Specials
              </button>
            </div>
          </div>

          {/* Circular Food Category Explorer (All 12 Categories) */}
          <CircularCategoryExplorer
            categories={categories}
            menu={menu}
            selectedCategory={selectedCategory}
            onSelectCategory={setSelectedCategory}
          />

          {filteredMenu.length === 0 ? (
            <div className="rounded-[34px] py-16 text-center space-y-3 border border-[var(--border)] bg-[var(--surface)]">
              <p className="font-display text-3xl">No dishes match your current filter</p>
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('All');
                  setDietaryFilter('All');
                  setSearchQuery('');
                  setOnlyChefSpecial(false);
                }}
                className="rounded-full px-6 py-2.5 border border-[var(--border)] text-xs font-semibold hover:bg-[var(--surface-alt)] cursor-pointer"
              >
                Reset filters
              </button>
            </div>
          ) : (
            <div className="space-y-12">
              {/* Highlighted Circular Porcelain Food Cards */}
              {circularMenuItems.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {circularMenuItems.map((dish) => (
                    <CircularFoodCard
                      key={dish.id}
                      dish={dish}
                      currency={currency}
                      isFavorite={Boolean(user?.favorites.includes(dish.id))}
                      onToggleFavorite={onToggleFavorite}
                      onSelect={onSelectDish}
                      onQuickAdd={onQuickAdd}
                    />
                  ))}
                </div>
              )}

              {/* Space-Efficient Compact Horizontal Menu Cards */}
              {compactMenuItems.length > 0 && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between border-t border-[var(--border)] pt-8">
                    <h3 className="font-display text-2xl font-medium">More seasonal selections</h3>
                    <span className="font-mono-num text-xs text-[var(--muted)]">
                      {compactMenuItems.length} dishes
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {compactMenuItems.map((dish) => (
                      <CompactMenuCard
                        key={dish.id}
                        dish={dish}
                        currency={currency}
                        isFavorite={Boolean(user?.favorites.includes(dish.id))}
                        onToggleFavorite={onToggleFavorite}
                        onSelect={onSelectDish}
                        onQuickAdd={onQuickAdd}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* CONCENTRIC CIRCLE HAIRLINE DIVIDER */}
      <div className="mx-auto max-w-[1360px] px-6 md:px-10 pt-2 flex items-center gap-4" aria-hidden="true">
        <div className="h-px flex-1 bg-[var(--border)]" />
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full border border-[var(--accent)]/60" />
          <span className="h-3.5 w-3.5 rounded-full border border-[var(--accent)] flex items-center justify-center">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
          </span>
          <span className="h-2 w-2 rounded-full border border-[var(--accent)]/60" />
        </div>
        <div className="h-px flex-1 bg-[var(--border)]" />
      </div>

      {/* 4. CONCENTRIC RADIAL CULINARY PHILOSOPHY */}
      <section id="story" className="py-20 md:py-28 scroll-mt-20">
        <div className="mx-auto max-w-[1360px] px-6 md:px-10 space-y-14">
          <div className="text-center max-w-2xl mx-auto space-y-3">
            <p className="text-xs text-[var(--accent)] font-medium">{t.sections.storyKicker}</p>
            <h2 className="text-4xl md:text-5xl lg:text-6xl font-medium leading-[1.05] tracking-tight">
              {t.sections.storyTitle}
            </h2>
            <p className="text-sm text-[var(--muted)] leading-relaxed">
              Select any of the six courtyard pillars arranged around the plate to explore our kitchen craft.
            </p>
          </div>

          <RadialPhilosophy />
        </div>
      </section>

      {/* 5. RESTAURANT EXPERIENCE CARDS */}
      <section className="py-16 md:py-24 bg-[var(--surface-alt)]/50 theme-transition">
        <div className="mx-auto max-w-[1360px] px-6 md:px-10 space-y-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <p className="text-xs text-[var(--accent)] font-medium">Ways to Dine</p>
              <h2 className="text-4xl md:text-5xl font-medium mt-1">Spaces &amp; dining experiences</h2>
            </div>
            <p className="text-xs text-[var(--muted)] max-w-xs">
              From quiet pool tables for two to private ten-seat salons and Manhattan catering.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {EXPERIENCES.map((exp, idx) => (
              <ExperienceCard
                key={exp.id}
                item={exp}
                shape={idx % 3 === 0 ? 'ellipse' : idx % 3 === 1 ? 'circle' : 'organic'}
                onAction={(target) => scrollTo(target)}
              />
            ))}
          </div>
        </div>
      </section>

      {/* 6. CHEF PROFILE CARDS */}
      <section className="py-20 md:py-28">
        <div className="mx-auto max-w-[1360px] px-6 md:px-10 space-y-10">
          <div className="max-w-xl space-y-2">
            <p className="text-xs text-[var(--accent)] font-medium">Culinary Leadership</p>
            <h2 className="text-4xl md:text-5xl font-medium">The hands behind the flame</h2>
          </div>

          <ChefProfileCard
            chef={CHEFS[0]}
            featured
            onSelectDish={handleSelectDishById}
          />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {CHEFS.slice(1).map((chef) => (
              <ChefProfileCard
                key={chef.id}
                chef={chef}
                onSelectDish={handleSelectDishById}
              />
            ))}
          </div>
        </div>
      </section>

      {/* 7. PROMOTIONAL CARDS (Concentric rings & circular discount seals) */}
      {activePromos.length > 0 && (
        <section id="offers" className="mx-auto max-w-[1360px] px-6 md:px-10 py-14 scroll-mt-24">
          <div className="rounded-[48px] border border-[var(--border)] bg-[var(--surface-alt)]/75 p-7 md:p-12 space-y-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <p className="text-xs text-[var(--accent)] font-medium">{t.sections.offersKicker}</p>
                <h2 className="text-3xl md:text-5xl font-medium mt-1">Seasonal dining privileges</h2>
              </div>
              <p className="text-xs text-[var(--muted)] max-w-xs">
                Copy any privilege code below and apply it inside your checkout bag.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {activePromos.slice(0, 3).map((promo) => (
                <PromotionalCard
                  key={promo.id}
                  coupon={promo}
                  currency={currency}
                  copied={copiedCode === promo.code}
                  onCopy={handleCopyCode}
                  onApplyJump={() => scrollTo('menu')}
                />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 8. MIXED-SHAPE GALLERY (Circle + Organic) */}
      <section id="gallery" className="py-20 md:py-28 scroll-mt-20">
        <div className="mx-auto max-w-[1360px] px-6 md:px-10 space-y-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <p className="text-xs text-[var(--accent)] font-medium">{t.sections.galleryKicker}</p>
              <h2 className="text-4xl md:text-5xl font-medium tracking-tight mt-1">
                {t.sections.galleryTitle}
              </h2>
            </div>
            <p className="text-xs text-[var(--muted)] max-w-xs">
              Select any photograph to preview that hour&apos;s palette across the entire site.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
            {[
              { img: IMG_DUMPLINGS, title: 'Morning · Celadon Mist', sub: 'Dawn steam & jasmine tea', theme: 'morning' as const, span: 'md:col-span-5', cls: 'aspect-square rounded-full max-w-[400px] mx-auto w-full', circular: true },
              { img: IMG_NOODLES, title: 'Afternoon · Courtyard Kiln', sub: 'High flame & charred scallion', theme: 'afternoon' as const, span: 'md:col-span-7', cls: 'aspect-[16/10] shape-organic-a', circular: false },
              { img: IMG_DUCK, title: 'Evening · Lantern Plum', sub: 'Lacquer roast & amber twilight', theme: 'evening' as const, span: 'md:col-span-7', cls: 'aspect-[16/10] shape-organic-b', circular: false },
              { img: IMG_BEEF, title: 'Night · Jade Nocturne', sub: 'Aged vinegar braise & late supper', theme: 'night' as const, span: 'md:col-span-5', cls: 'aspect-square rounded-full max-w-[400px] mx-auto w-full', circular: true },
            ].map((card) => (
              <button
                key={card.title}
                type="button"
                onClick={() => onChangeTheme(card.theme)}
                className={`${card.span} ${card.cls} group relative overflow-hidden cursor-pointer border border-[var(--border)] elevated-float ${
                  card.circular ? 'text-center' : 'text-left'
                }`}
              >
                <img
                  src={card.img}
                  alt={card.title}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover themed-photo group-hover:scale-[1.06]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/78 via-black/22 to-transparent" />
                <div
                  className={`absolute bottom-8 flex flex-col text-white ${
                    card.circular ? 'left-10 right-10 items-center' : 'left-7 right-7 items-start'
                  }`}
                >
                  <span className="rounded-full border border-white/40 bg-white/15 backdrop-blur-md px-3 py-0.5 text-[10px] font-medium mb-2">
                    Preview mood
                  </span>
                  <p className="font-display text-2xl md:text-3xl font-medium leading-tight">{card.title}</p>
                  <p className="text-xs text-white/80 mt-0.5">{card.sub}</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 9. RICH CUSTOMER REVIEW CARDS (Live from DB) */}
      {isSecVisible('testimonials') && (
        <section className="py-16 md:py-24 bg-[var(--surface)]/55 border-y border-[var(--border)] theme-transition">
          <div className="mx-auto max-w-[1360px] px-6 md:px-10 space-y-10">
            <div className="text-center max-w-xl mx-auto space-y-2">
              <p className="text-xs text-[var(--accent)] font-medium">
                {getSec('testimonials')?.kicker ?? 'Guest Impressions'}
              </p>
              <h2 className="text-4xl md:text-5xl font-medium">
                {getSec('testimonials')?.title ?? 'Voices from the courtyard'}
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {activeReviews.slice(0, 6).map((review, idx) => (
                <TestimonialCard
                  key={review.id}
                  review={review}
                  variantClass={
                    idx % 3 === 0 ? 'shape-organic-a' : idx % 3 === 1 ? 'rounded-[36px]' : 'shape-organic-b'
                  }
                  onSelectDish={handleSelectDishById}
                />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 10. LIVE TABLE RESERVATION STUDIO */}
      <ReservationSection settings={settings} user={user} />

      {/* 11. FAQ */}
      <section className="py-20 md:py-24">
        <div className="mx-auto max-w-[1360px] px-6 md:px-10 grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-4 space-y-4">
            <p className="text-xs text-[var(--accent)] font-medium">{t.sections.faqKicker}</p>
            <h2 className="text-3xl md:text-4xl font-medium leading-tight">{t.sections.faqTitle}</h2>
            <p className="text-sm text-[var(--muted)] leading-relaxed">
              For private dining or press requests, contact our concierge at{' '}
              <a href={`mailto:${settings.email}`} className="underline underline-offset-4 text-[var(--text)]">
                {settings.email}
              </a>
              .
            </p>
          </div>
          <div className="lg:col-span-8 space-y-3">
            {activeFaqs.map((item, idx) => {
              const expanded = openFaq === idx;
              return (
                <div
                  key={item.q}
                  className="rounded-[26px] border border-[var(--border)] bg-[var(--surface)] px-6 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(expanded ? null : idx)}
                    aria-expanded={expanded}
                    className="w-full py-5 flex items-center justify-between gap-4 text-left cursor-pointer"
                  >
                    <span className="font-display text-xl md:text-2xl font-medium">{item.q}</span>
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--surface-alt)] transition-transform duration-200 ${
                        expanded ? 'rotate-180' : ''
                      }`}
                    >
                      <ChevronDown className="h-4 w-4 text-[var(--text)]" />
                    </span>
                  </button>
                  <AnimatePresence initial={false}>
                    {expanded && (
                      <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="pb-5 text-sm text-[var(--muted)] leading-relaxed max-w-2xl"
                      >
                        {item.a}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 12. FOOTER */}
      <footer
        id="contact"
        className="border-t border-[var(--border)] bg-[var(--surface)] theme-transition scroll-mt-20"
      >
        <div className="mx-auto max-w-[1360px] px-6 md:px-10 py-14 grid grid-cols-1 md:grid-cols-12 gap-10">
          <div className="md:col-span-5 space-y-4">
            <div className="flex items-center gap-3">
              <BrandMark size={40} className="text-[var(--primary)]" />
              <div>
                <span className="font-display text-3xl font-semibold block leading-none">{settings.name}</span>
                <span className="text-xs text-[var(--muted)]">{settings.chineseName} · West SoHo</span>
              </div>
            </div>
            <p className="text-xs text-[var(--muted)] leading-relaxed max-w-sm">
              {cms?.footer?.description ?? settings.tagline}
              <br />
              {settings.address} · {settings.phone}
            </p>
            {cms?.footer?.newsletterEnabled !== false && (
              <form onSubmit={handleSubscribe} className="pt-2 space-y-2 max-w-sm">
                <p className="text-xs font-semibold text-[var(--text)]">
                  {cms?.footer?.newsletterTitle ?? 'Join the Courtyard Ledger'}
                </p>
                <div className="flex gap-2">
                  <input
                    type="email"
                    required
                    value={newsletterEmail}
                    onChange={(e) => setNewsletterEmail(e.target.value)}
                    placeholder="your@email.com"
                    className="flex-1 h-9 rounded-full border border-[var(--border)] bg-[var(--bg)] px-4 text-xs outline-none focus:border-[var(--accent)]"
                  />
                  <button
                    type="submit"
                    className="h-9 rounded-full bg-[var(--cta)] px-4 text-xs font-semibold text-[var(--cta-text)] cursor-pointer"
                  >
                    Join
                  </button>
                </div>
                {newsletterMsg && <p className="text-[11px] text-[var(--accent)]">{newsletterMsg}</p>}
              </form>
            )}
            <div className="pt-2">
              <ThemeSelector mode={themeMode} resolved={resolvedTheme} onChange={onChangeTheme} compact />
            </div>
          </div>

          <div className="md:col-span-3 space-y-2.5 text-xs">
            <p className="font-semibold text-[var(--text)]">Dining Hours</p>
            <p className="text-[var(--muted)]">Morning: {settings.hours.morning}</p>
            <p className="text-[var(--muted)]">Afternoon: {settings.hours.afternoon}</p>
            <p className="text-[var(--muted)]">Evening: {settings.hours.evening}</p>
            <p className="text-[var(--muted)]">Night: {settings.hours.night}</p>
          </div>

          <div className="md:col-span-4 space-y-2.5 text-xs md:text-right flex flex-col md:items-end">
            <p className="font-semibold text-[var(--text)]">Explore</p>
            <button type="button" onClick={() => scrollTo('menu')} className="text-[var(--muted)] hover:text-[var(--text)] cursor-pointer">
              Seasonal Menu
            </button>
            <button type="button" onClick={() => scrollTo('reservations')} className="text-[var(--muted)] hover:text-[var(--text)] cursor-pointer">
              Table Reservations
            </button>
            <button type="button" onClick={onOpenAccount} className="text-[var(--muted)] hover:text-[var(--text)] cursor-pointer">
              Guest Account
            </button>
            <button type="button" onClick={onOpenAdmin} className="text-[var(--muted)] hover:text-[var(--accent)] cursor-pointer">
              Restaurant Management Console
            </button>
            {cms?.footer?.paymentMethods && cms.footer.paymentMethods.length > 0 && (
              <div className="pt-2 flex flex-wrap gap-1.5 md:justify-end">
                {cms.footer.paymentMethods.map((pm) => (
                  <span
                    key={pm}
                    className="rounded-full border border-[var(--border)] px-2.5 py-0.5 text-[10px] text-[var(--muted)]"
                  >
                    {pm}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
        <div className="border-t border-[var(--border)]">
          <div className="mx-auto max-w-[1360px] px-6 md:px-10 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[var(--muted)]">
            <span>{cms?.footer?.copyright ?? `© ${new Date().getFullYear()} ${settings.name} Dining Group`}</span>
            <span>Contemporary Jiangnan &amp; Architectural Cantonese Kitchen</span>
          </div>
        </div>
      </footer>

      {/* CMS-CONTROLLED PROMOTIONAL POPUP */}
      <AnimatePresence>
        {popupVisible && cms?.popup?.enabled && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[70] flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative w-full max-w-md rounded-[32px] border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] p-8 text-center space-y-4 elevated-float"
            >
              <button
                type="button"
                onClick={() => {
                  setPopupDismissed(true);
                  setPopupVisible(false);
                }}
                aria-label="Close announcement"
                className="absolute top-4 right-4 h-8 w-8 rounded-full border border-[var(--border)] text-xs cursor-pointer"
              >
                ×
              </button>
              <p className="font-display text-3xl font-medium">{cms.popup.title}</p>
              <p className="text-sm text-[var(--muted)] leading-relaxed">{cms.popup.message}</p>
              {cms.popup.couponCode && (
                <div className="inline-flex items-center gap-2 rounded-full border border-dashed border-[var(--accent)] px-4 py-1.5 font-mono-num text-xs font-semibold text-[var(--accent)]">
                  Code: {cms.popup.couponCode}
                </div>
              )}
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setPopupDismissed(true);
                    setPopupVisible(false);
                    if (cms.popup.ctaTarget) scrollTo(cms.popup.ctaTarget.replace('#', ''));
                  }}
                  className="rounded-full bg-[var(--cta)] px-7 py-2.5 text-xs font-semibold text-[var(--cta-text)] cursor-pointer"
                >
                  {cms.popup.ctaText || 'Explore Menu'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* FLOATING CIRCULAR SCROLL PROGRESS RING */}
      <CircularProgressButton />
    </div>
  );
}
