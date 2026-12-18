export type TimeThemeMode = 'auto' | 'morning' | 'afternoon' | 'evening' | 'night';
export type ResolvedTimeTheme = 'morning' | 'afternoon' | 'evening' | 'night';

export type OrderStatus =
  | 'Pending'
  | 'Preparing'
  | 'Ready'
  | 'Out for Delivery'
  | 'Completed'
  | 'Cancelled';

export type ReservationStatus = 'Confirmed' | 'Seated' | 'Completed' | 'Cancelled';

export type Permission =
  | 'dashboard.view'
  | 'analytics.view'
  | 'orders.manage'
  | 'kitchen.manage'
  | 'tables.manage'
  | 'menu.manage'
  | 'inventory.manage'
  | 'customers.manage'
  | 'marketing.manage'
  | 'cms.edit'
  | 'cms.publish'
  | 'design.manage'
  | 'finance.view'
  | 'finance.manage'
  | 'staff.manage'
  | 'settings.manage'
  | 'backup.manage'
  | 'audit.view';

export interface RoleDefinition {
  id: string;
  name: string;
  description: string;
  permissions: Permission[];
  system?: boolean;
}

export interface StaffUser {
  id: string;
  name: string;
  email: string;
  roleId: string;
  title: string;
  active: boolean;
  createdAt: string;
  lastLoginAt?: string;
}

export interface DishOption {
  id: string;
  label: string;
  priceDelta: number;
}

export interface DishOptionGroup {
  id: string;
  name: string;
  required?: boolean;
  multi?: boolean;
  options: DishOption[];
}

export interface Dish {
  id: string;
  name: string;
  chineseName: string;
  category: string;
  description: string;
  ingredients: string[];
  price: number;
  costPrice?: number;
  compareAtPrice?: number;
  image?: string;
  visualTone: 'celadon' | 'ink' | 'clay' | 'plum' | 'jade' | 'stone';
  spiceLevel: 0 | 1 | 2 | 3;
  dietary: string[];
  popular?: boolean;
  chefSpecial?: boolean;
  seasonal?: boolean;
  featured?: boolean;
  available: boolean;
  prepMinutes: number;
  rating?: number;
  reviewCount?: number;
  technique?: string;
  flavorProfile?: string;
  servingPeriod: ('morning' | 'afternoon' | 'evening' | 'night')[];
  optionGroups: DishOptionGroup[];
}

export interface CartSelection {
  groupId: string;
  groupName: string;
  optionId: string;
  label: string;
  priceDelta: number;
}

export interface CartItem {
  cartKey: string;
  dishId: string;
  name: string;
  chineseName: string;
  image?: string;
  visualTone: Dish['visualTone'];
  basePrice: number;
  unitPrice: number;
  quantity: number;
  selections: CartSelection[];
  note?: string;
}

export interface OrderItem {
  dishId: string;
  name: string;
  category: string;
  unitPrice: number;
  unitCost?: number;
  quantity: number;
  selections: CartSelection[];
  note?: string;
  lineTotal: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId?: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  fulfillment: 'delivery' | 'pickup';
  address?: string;
  deliveryNotes?: string;
  courierName?: string;
  priority?: 'normal' | 'high' | 'rush';
  items: OrderItem[];
  subtotal: number;
  discount: number;
  couponCode?: string;
  tax: number;
  deliveryFee: number;
  total: number;
  paymentMethod: 'card_sandbox' | 'pay_at_pickup' | 'cash_on_delivery';
  paymentStatus: 'Paid' | 'Due on Arrival' | 'Refunded' | 'Partial Refund';
  status: OrderStatus;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
}

export interface RestaurantTable {
  id: string;
  label: string;
  zone: 'Courtyard Pool' | 'Main Salon' | 'Moon Gate Alcove' | 'Tea Counter' | 'Private Room';
  capacity: number;
  status?: 'Available' | 'Occupied' | 'Reserved' | 'Cleaning';
  active: boolean;
}

export interface Reservation {
  id: string;
  confirmationCode: string;
  userId?: string;
  guestName: string;
  guestEmail: string;
  guestPhone: string;
  date: string;
  timeSlot: string;
  guests: number;
  seatingPreference: string;
  tableId?: string;
  tableLabel?: string;
  specialRequests?: string;
  status: ReservationStatus;
  createdAt: string;
}

export interface Coupon {
  id: string;
  code: string;
  title: string;
  description: string;
  type: 'percent' | 'fixed';
  value: number;
  minOrder: number;
  maxDiscount?: number;
  active: boolean;
  usedCount: number;
  expiresAt: string;
}

export interface SavedAddress {
  id: string;
  label: string;
  line1: string;
  city: string;
  postalCode: string;
}

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  createdAt: string;
  active: boolean;
  loyaltyPoints?: number;
  segment?: 'VIP' | 'Returning' | 'New' | 'At Risk';
  favorites: string[];
  addresses: SavedAddress[];
  orderCount?: number;
  totalSpent?: number;
}

export interface PromoBanner {
  enabled: boolean;
  headline: string;
  detail: string;
  couponCode?: string;
}

export interface RestaurantSettings {
  name: string;
  chineseName: string;
  tagline: string;
  phone: string;
  email: string;
  address: string;
  hours: {
    morning: string;
    afternoon: string;
    evening: string;
    night: string;
  };
  currencySymbol: string;
  taxRate: number;
  deliveryFee: number;
  freeDeliveryThreshold: number;
  deliveryRadiusKm?: number;
  avgPrepMinutes?: number;
  minDeliveryOrder?: number;
  paymentMethods?: {
    cardOnline: boolean;
    payAtPickup: boolean;
    cashOnDelivery: boolean;
  };
  notificationPrefs?: {
    newOrders: boolean;
    cancelledOrders: boolean;
    newReservations: boolean;
    lowStock: boolean;
    newReviews: boolean;
    refundRequests: boolean;
  };
  securitySettings?: {
    sessionTimeoutHours: number;
    requireStrongPasswords: boolean;
    auditRetentionDays: number;
  };
  banner: PromoBanner;
}

/* ---------- INVENTORY & SUPPLIERS ---------- */
export interface Supplier {
  id: string;
  name: string;
  contactName: string;
  email: string;
  phone: string;
  category: string;
  leadTimeDays: number;
}

export interface Ingredient {
  id: string;
  sku: string;
  name: string;
  category: string;
  unit: string;
  stockQty: number;
  reorderLevel: number;
  unitCost: number;
  supplierId?: string;
  linkedDishIds: string[];
  autoDisableDish: boolean;
  lastRestockedAt: string;
}

export interface StockMovement {
  id: string;
  ingredientId: string;
  ingredientName: string;
  type: 'restock' | 'usage' | 'adjustment' | 'waste';
  qtyDelta: number;
  costTotal: number;
  note: string;
  actor: string;
  createdAt: string;
}

/* ---------- FINANCIALS ---------- */
export interface Expense {
  id: string;
  date: string;
  category: 'Ingredients' | 'Labor' | 'Rent & Utilities' | 'Marketing' | 'Equipment' | 'Packaging' | 'Other';
  vendor: string;
  description: string;
  amount: number;
  paymentMethod: 'Bank Transfer' | 'Corporate Card' | 'Cash' | 'Check';
  recurring?: boolean;
  createdAt: string;
}

export interface Refund {
  id: string;
  orderId: string;
  orderNumber: string;
  customerName: string;
  amount: number;
  reason: string;
  status: 'Requested' | 'Approved' | 'Processed' | 'Rejected';
  processedBy?: string;
  createdAt: string;
}

/* ---------- MARKETING, REVIEWS, SUBSCRIBERS, LOYALTY ---------- */
export interface Campaign {
  id: string;
  title: string;
  channel: 'Email' | 'Homepage Banner' | 'Social' | 'In-Store' | 'Popup';
  status: 'Draft' | 'Scheduled' | 'Active' | 'Ended';
  targetSegment: 'All Guests' | 'VIP' | 'Returning' | 'New';
  couponCode?: string;
  budget: number;
  startDate: string;
  endDate: string;
  subject?: string;
  message: string;
  impressions: number;
  clicks: number;
  createdAt: string;
}

export interface CustomerReview {
  id: string;
  author: string;
  role: string;
  rating: number;
  dishId?: string;
  dishName?: string;
  quote: string;
  status: 'Approved' | 'Pending' | 'Hidden';
  verified: boolean;
  createdAt: string;
}

export interface NewsletterSubscriber {
  id: string;
  email: string;
  name: string;
  source: string;
  status: 'Active' | 'Unsubscribed';
  subscribedAt: string;
}

export interface LoyaltyConfig {
  enabled: boolean;
  pointsPerDollar: number;
  pointRedemptionValue: number;
  welcomeBonus: number;
  tiers: { name: string; minPoints: number; perk: string }[];
}

/* ---------- NOTIFICATIONS & AUDIT ---------- */
export interface AdminNotification {
  id: string;
  type: 'order' | 'cancel' | 'reservation' | 'inventory' | 'review' | 'refund' | 'cms' | 'system';
  severity: 'info' | 'warning' | 'critical' | 'success';
  title: string;
  message: string;
  targetModule?: string;
  read: boolean;
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  actorName: string;
  actorRole: string;
  action: string;
  module: string;
  summary: string;
  createdAt: string;
}

/* ---------- DASHBOARD WIDGETS ---------- */
export type DashboardWidgetId =
  | 'revenue_overview'
  | 'today_orders'
  | 'pending_orders'
  | 'active_reservations'
  | 'sales_chart'
  | 'popular_dishes'
  | 'recent_transactions'
  | 'customer_activity'
  | 'order_status'
  | 'low_stock'
  | 'recent_reviews'
  | 'business_performance';

export interface DashboardWidgetConfig {
  id: DashboardWidgetId;
  title: string;
  visible: boolean;
  span: 1 | 2 | 3;
}

/* ---------- WEBSITE CMS ---------- */
export type CmsSectionType =
  | 'hero'
  | 'chapters'
  | 'featured_dishes'
  | 'food_categories'
  | 'signature_collection'
  | 'story_philosophy'
  | 'experiences'
  | 'chef_intro'
  | 'promo_banner'
  | 'gallery'
  | 'testimonials'
  | 'reservations'
  | 'newsletter'
  | 'faq'
  | 'contact';

export interface CmsSection {
  id: string;
  type: CmsSectionType;
  label: string;
  kicker: string;
  title: string;
  subtitle: string;
  body?: string;
  ctaText?: string;
  ctaTarget?: string;
  secondaryCtaText?: string;
  secondaryCtaTarget?: string;
  imageUrl?: string;
  bgVariant: 'default' | 'surface' | 'alt' | 'accent';
  layout: 'standard' | 'centered' | 'split' | 'compact';
  visible: boolean;
  scheduledAt?: string;
}

export interface CmsPage {
  id: string;
  slug: string;
  title: string;
  navLabel: string;
  metaTitle: string;
  metaDescription: string;
  heroHeadline: string;
  heroSubheadline: string;
  content: string;
  imageUrl?: string;
  layout: 'editorial' | 'centered' | 'split';
  visible: boolean;
  published: boolean;
  custom?: boolean;
  updatedAt: string;
}

export interface CmsNavItem {
  id: string;
  label: string;
  target: string;
  visible: boolean;
  isMega?: boolean;
}

export interface CmsHeaderConfig {
  brandName: string;
  brandSubtitle: string;
  logoUrl?: string;
  ctaLabel: string;
  ctaTarget: string;
  sticky: boolean;
  autoHideOnScroll: boolean;
  showSearch: boolean;
  showLanguageToggle: boolean;
  showThemeToggle: boolean;
  visible: boolean;
  navItems: CmsNavItem[];
}

export interface CmsFooterColumn {
  id: string;
  heading: string;
  links: { label: string; target: string }[];
}

export interface CmsFooterConfig {
  description: string;
  copyright: string;
  newsletterEnabled: boolean;
  newsletterTitle: string;
  newsletterSubtitle: string;
  socialLinks: { platform: string; url: string }[];
  paymentMethods: string[];
  columns: CmsFooterColumn[];
}

export interface CmsPopupConfig {
  enabled: boolean;
  title: string;
  message: string;
  ctaText: string;
  ctaTarget: string;
  couponCode?: string;
  delaySeconds: number;
}

export interface CmsSeoConfig {
  siteTitle: string;
  metaDescription: string;
  ogTitle: string;
  ogDescription: string;
  keywords: string;
}

export interface MediaAsset {
  id: string;
  filename: string;
  url: string;
  alt: string;
  category: string;
  sizeBytes: number;
  uploadedAt: string;
}

export interface CmsConfig {
  homepageSections: CmsSection[];
  pages: CmsPage[];
  header: CmsHeaderConfig;
  footer: CmsFooterConfig;
  popup: CmsPopupConfig;
  seo: CmsSeoConfig;
  faqItems: { id: string; q: string; a: string }[];
  updatedAt: string;
  publishedAt?: string;
  updatedBy?: string;
}

/* ---------- DESIGN & APPEARANCE ---------- */
export interface ThemePaletteConfig {
  id: ResolvedTimeTheme;
  label: string;
  chapter: string;
  hoursLabel: string;
  editorialNote: string;
  serviceTitle: string;
  moodLine: string;
  isDark: boolean;
  bg: string;
  surface: string;
  surfaceAlt: string;
  primary: string;
  secondary: string;
  accent: string;
  text: string;
  muted: string;
  border: string;
  cta: string;
  ctaText: string;
  ctaHover: string;
  photoBrightness: number;
  photoSaturate: number;
}

export interface DesignConfig {
  forcedTheme: TimeThemeMode;
  autoSchedule: {
    morningStart: number;
    afternoonStart: number;
    eveningStart: number;
    nightStart: number;
  };
  themes: Record<ResolvedTimeTheme, ThemePaletteConfig>;
  typography: {
    displayFont: string;
    bodyFont: string;
    headingScale: number;
    bodySizePx: number;
  };
  appearance: {
    cardRadiusPx: number;
    buttonStyle: 'pill' | 'soft' | 'rounded';
    circularScale: 'standard' | 'bold' | 'subtle';
    decorativeRings: boolean;
    cardShadow: 'none' | 'subtle' | 'elevated';
    animationLevel: 'rich' | 'subtle' | 'minimal';
    sectionSpacing: 'compact' | 'comfortable' | 'spacious';
  };
  updatedAt: string;
  publishedAt?: string;
}

export interface ConfigVersion {
  id: string;
  kind: 'cms' | 'design';
  label: string;
  actorName: string;
  createdAt: string;
  snapshot: CmsConfig | DesignConfig;
}

/* ---------- ANALYTICS ---------- */
export interface AnalyticsPayload {
  range: string;
  startDate: string;
  endDate: string;
  summary: {
    revenue: number;
    netRevenue: number;
    revenueDeltaPct: number;
    totalOrders: number;
    ordersDeltaPct: number;
    pendingOrders: number;
    completedOrders: number;
    cancelledOrders: number;
    activeCustomers: number;
    newCustomers: number;
    returningCustomers: number;
    reservationsCount: number;
    tableUtilizationPct: number;
    averageOrderValue: number;
    avgPrepMinutes: number;
    cancellationRatePct: number;
    expensesTotal: number;
    refundsTotal: number;
    discountsTotal: number;
    taxesTotal: number;
    deliveryRevenue: number;
    estimatedCogs: number;
    estimatedProfit: number;
    hasFullCostData: boolean;
  };
  revenueTrend: {
    label: string;
    revenue: number;
    expenses: number;
    profit: number;
    orders: number;
  }[];
  categoryBreakdown: { category: string; revenue: number; count: number; cost: number; marginPct: number }[];
  statusDistribution: { status: string; count: number }[];
  paymentDistribution: { method: string; revenue: number; count: number }[];
  fulfillmentDistribution: { type: string; revenue: number; count: number }[];
  peakHours: { hour: string; orders: number; revenue: number }[];
  weekdayDistribution: { day: string; orders: number; revenue: number }[];
  bestSellers: {
    dishId: string;
    name: string;
    category: string;
    units: number;
    revenue: number;
    cost: number;
    profit: number;
  }[];
  leastSellers: {
    dishId: string;
    name: string;
    category: string;
    units: number;
    revenue: number;
  }[];
  popularCombos: { pair: string; count: number }[];
  topCustomers: { name: string; email: string; orders: number; spent: number; avgOrder: number }[];
  recentOrders: Order[];
}

export interface BootstrapPayload {
  settings: RestaurantSettings;
  categories: string[];
  menu: Dish[];
  tables: RestaurantTable[];
  activePromos: Coupon[];
  timeSlots: string[];
  reviews: CustomerReview[];
  cms: CmsConfig;
  design: DesignConfig;
  configVersion: number;
}
