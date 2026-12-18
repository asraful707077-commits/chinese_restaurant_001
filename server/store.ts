import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type {
  AdminNotification,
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
  Refund,
  Reservation,
  RestaurantSettings,
  RestaurantTable,
  RoleDefinition,
  SavedAddress,
  StaffUser,
  StockMovement,
  Supplier,
} from '../src/types.ts';
import {
  createDefaultCmsConfig,
  createDefaultDesignConfig,
  INITIAL_MEDIA_ASSETS,
} from './cmsDefaults.ts';
import {
  buildInitialExpenses,
  DEFAULT_ROLES,
  INITIAL_AUDIT_LOGS,
  INITIAL_CAMPAIGNS,
  INITIAL_DASHBOARD_WIDGETS,
  INITIAL_INGREDIENTS,
  INITIAL_LOYALTY,
  INITIAL_NOTIFICATIONS,
  INITIAL_REFUNDS,
  INITIAL_REVIEWS,
  INITIAL_STOCK_MOVEMENTS,
  INITIAL_SUBSCRIBERS,
  INITIAL_SUPPLIERS,
} from './opsSeed.ts';
import {
  buildInitialOrders,
  buildInitialReservations,
  INITIAL_COUPONS,
  INITIAL_MENU,
  INITIAL_SETTINGS,
  INITIAL_TABLES,
  MENU_CATEGORIES,
} from './seedData.ts';

export interface StoredUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  passwordHash: string;
  createdAt: string;
  active: boolean;
  loyaltyPoints?: number;
  favorites: string[];
  addresses: SavedAddress[];
}

export interface StoredStaffUser extends StaffUser {
  passwordHash: string;
}

export interface StoreSchema {
  adminConfig: {
    passcodeHash: string | null;
    claimedAt: string | null;
  };
  configVersion: number;
  categories: string[];
  menu: Dish[];
  tables: RestaurantTable[];
  coupons: Coupon[];
  settings: RestaurantSettings;
  users: StoredUser[];
  orders: Order[];
  reservations: Reservation[];
  roles: RoleDefinition[];
  staffUsers: StoredStaffUser[];
  suppliers: Supplier[];
  ingredients: Ingredient[];
  stockMovements: StockMovement[];
  expenses: Expense[];
  refunds: Refund[];
  campaigns: Campaign[];
  reviews: CustomerReview[];
  subscribers: NewsletterSubscriber[];
  loyaltyConfig: LoyaltyConfig;
  notifications: AdminNotification[];
  auditLogs: AuditLogEntry[];
  dashboardWidgets: DashboardWidgetConfig[];
  cmsDraft: CmsConfig;
  cmsPublished: CmsConfig;
  designDraft: DesignConfig;
  designPublished: DesignConfig;
  mediaLibrary: MediaAsset[];
  configVersions: ConfigVersion[];
}

const IS_VERCEL = Boolean(process.env.VERCEL || process.env.VERCEL_ENV);
const SEED_STORE_PATH = path.resolve(process.cwd(), 'data', 'store.json');
const DATA_DIR = IS_VERCEL
  ? path.join(os.tmpdir(), 'qingshi-data')
  : path.resolve(process.cwd(), 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'store.json');

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function createDefaultStore(): StoreSchema {
  const cms = createDefaultCmsConfig();
  const design = createDefaultDesignConfig();
  return {
    adminConfig: {
      passcodeHash: null,
      claimedAt: null,
    },
    configVersion: 1,
    categories: [...MENU_CATEGORIES],
    menu: structuredClone(INITIAL_MENU).map((d) => ({
      ...d,
      costPrice: d.costPrice ?? Math.round(d.price * 0.31 * 100) / 100,
    })),
    tables: structuredClone(INITIAL_TABLES).map((t) => ({ ...t, status: t.status ?? 'Available' })),
    coupons: structuredClone(INITIAL_COUPONS),
    settings: {
      ...structuredClone(INITIAL_SETTINGS),
      deliveryRadiusKm: 8,
      avgPrepMinutes: 22,
      minDeliveryOrder: 25,
      paymentMethods: { cardOnline: true, payAtPickup: true, cashOnDelivery: true },
      notificationPrefs: {
        newOrders: true,
        cancelledOrders: true,
        newReservations: true,
        lowStock: true,
        newReviews: true,
        refundRequests: true,
      },
      securitySettings: {
        sessionTimeoutHours: 168,
        requireStrongPasswords: true,
        auditRetentionDays: 180,
      },
    },
    users: [],
    orders: buildInitialOrders(),
    reservations: buildInitialReservations(),
    roles: structuredClone(DEFAULT_ROLES),
    staffUsers: [],
    suppliers: structuredClone(INITIAL_SUPPLIERS),
    ingredients: structuredClone(INITIAL_INGREDIENTS),
    stockMovements: structuredClone(INITIAL_STOCK_MOVEMENTS),
    expenses: buildInitialExpenses(),
    refunds: structuredClone(INITIAL_REFUNDS),
    campaigns: structuredClone(INITIAL_CAMPAIGNS),
    reviews: structuredClone(INITIAL_REVIEWS),
    subscribers: structuredClone(INITIAL_SUBSCRIBERS),
    loyaltyConfig: structuredClone(INITIAL_LOYALTY),
    notifications: structuredClone(INITIAL_NOTIFICATIONS),
    auditLogs: structuredClone(INITIAL_AUDIT_LOGS),
    dashboardWidgets: structuredClone(INITIAL_DASHBOARD_WIDGETS),
    cmsDraft: structuredClone(cms),
    cmsPublished: structuredClone(cms),
    designDraft: structuredClone(design),
    designPublished: structuredClone(design),
    mediaLibrary: structuredClone(INITIAL_MEDIA_ASSETS),
    configVersions: [
      {
        id: 'ver-cms-init',
        kind: 'cms',
        label: 'Initial Published Configuration',
        actorName: 'System',
        createdAt: new Date().toISOString(),
        snapshot: structuredClone(cms),
      },
      {
        id: 'ver-design-init',
        kind: 'design',
        label: 'Initial 4-Period Theme Palette',
        actorName: 'System',
        createdAt: new Date().toISOString(),
        snapshot: structuredClone(design),
      },
    ],
  };
}

function hydrateLegacyStore(parsed: StoreSchema): StoreSchema {
  if (!parsed.adminConfig) parsed.adminConfig = { passcodeHash: null, claimedAt: null };
  if (typeof parsed.configVersion !== 'number') parsed.configVersion = 1;
  if (!Array.isArray(parsed.categories) || parsed.categories.length === 0) {
    parsed.categories = [...MENU_CATEGORIES];
  }
  for (const dish of parsed.menu) {
    const seed = INITIAL_MENU.find((s) => s.id === dish.id);
    if (seed) {
      if (dish.rating === undefined && seed.rating !== undefined) dish.rating = seed.rating;
      if (dish.reviewCount === undefined && seed.reviewCount !== undefined) dish.reviewCount = seed.reviewCount;
      if (!dish.technique && seed.technique) dish.technique = seed.technique;
      if (!dish.flavorProfile && seed.flavorProfile) dish.flavorProfile = seed.flavorProfile;
      if (dish.compareAtPrice === undefined && seed.compareAtPrice !== undefined) {
        dish.compareAtPrice = seed.compareAtPrice;
      }
    }
    if (dish.costPrice === undefined) {
      dish.costPrice = Math.round(dish.price * 0.31 * 100) / 100;
    }
  }
  for (const t of parsed.tables) {
    if (!t.status) t.status = 'Available';
  }
  if (!parsed.settings.paymentMethods) {
    parsed.settings.paymentMethods = { cardOnline: true, payAtPickup: true, cashOnDelivery: true };
  }
  if (!parsed.settings.notificationPrefs) {
    parsed.settings.notificationPrefs = {
      newOrders: true,
      cancelledOrders: true,
      newReservations: true,
      lowStock: true,
      newReviews: true,
      refundRequests: true,
    };
  }
  if (!parsed.settings.securitySettings) {
    parsed.settings.securitySettings = {
      sessionTimeoutHours: 168,
      requireStrongPasswords: true,
      auditRetentionDays: 180,
    };
  }
  if (parsed.settings.deliveryRadiusKm === undefined) parsed.settings.deliveryRadiusKm = 8;
  if (parsed.settings.avgPrepMinutes === undefined) parsed.settings.avgPrepMinutes = 22;
  if (parsed.settings.minDeliveryOrder === undefined) parsed.settings.minDeliveryOrder = 25;

  if (!Array.isArray(parsed.roles) || parsed.roles.length === 0) {
    parsed.roles = structuredClone(DEFAULT_ROLES);
  }
  if (!Array.isArray(parsed.staffUsers)) parsed.staffUsers = [];
  if (!Array.isArray(parsed.suppliers)) parsed.suppliers = structuredClone(INITIAL_SUPPLIERS);
  if (!Array.isArray(parsed.ingredients)) parsed.ingredients = structuredClone(INITIAL_INGREDIENTS);
  if (!Array.isArray(parsed.stockMovements)) parsed.stockMovements = structuredClone(INITIAL_STOCK_MOVEMENTS);
  if (!Array.isArray(parsed.expenses)) parsed.expenses = buildInitialExpenses();
  if (!Array.isArray(parsed.refunds)) parsed.refunds = structuredClone(INITIAL_REFUNDS);
  if (!Array.isArray(parsed.campaigns)) parsed.campaigns = structuredClone(INITIAL_CAMPAIGNS);
  if (!Array.isArray(parsed.reviews)) parsed.reviews = structuredClone(INITIAL_REVIEWS);
  if (!Array.isArray(parsed.subscribers)) parsed.subscribers = structuredClone(INITIAL_SUBSCRIBERS);
  if (!parsed.loyaltyConfig) parsed.loyaltyConfig = structuredClone(INITIAL_LOYALTY);
  if (!Array.isArray(parsed.notifications)) parsed.notifications = structuredClone(INITIAL_NOTIFICATIONS);
  if (!Array.isArray(parsed.auditLogs)) parsed.auditLogs = structuredClone(INITIAL_AUDIT_LOGS);
  if (!Array.isArray(parsed.dashboardWidgets) || parsed.dashboardWidgets.length === 0) {
    parsed.dashboardWidgets = structuredClone(INITIAL_DASHBOARD_WIDGETS);
  }
  if (!parsed.cmsPublished || !parsed.cmsDraft) {
    const cms = createDefaultCmsConfig();
    parsed.cmsPublished = parsed.cmsPublished ?? structuredClone(cms);
    parsed.cmsDraft = parsed.cmsDraft ?? structuredClone(parsed.cmsPublished);
  }
  if (!parsed.designPublished || !parsed.designDraft) {
    const design = createDefaultDesignConfig();
    parsed.designPublished = parsed.designPublished ?? structuredClone(design);
    parsed.designDraft = parsed.designDraft ?? structuredClone(parsed.designPublished);
  }
  if (!Array.isArray(parsed.mediaLibrary)) {
    parsed.mediaLibrary = structuredClone(INITIAL_MEDIA_ASSETS);
  }
  if (!Array.isArray(parsed.configVersions)) {
    parsed.configVersions = [];
  }
  return parsed;
}

let cachedStore: StoreSchema | null = null;

export function getStore(): StoreSchema {
  if (cachedStore) return cachedStore;
  const sourcePath = fs.existsSync(STORE_PATH)
    ? STORE_PATH
    : IS_VERCEL && fs.existsSync(SEED_STORE_PATH)
      ? SEED_STORE_PATH
      : null;

  if (sourcePath) {
    try {
      const raw = fs.readFileSync(sourcePath, 'utf-8');
      const parsed = JSON.parse(raw) as StoreSchema;
      if (parsed && Array.isArray(parsed.menu) && parsed.settings) {
        cachedStore = hydrateLegacyStore(parsed);
        if (sourcePath !== STORE_PATH) saveStore(cachedStore);
        return cachedStore;
      }
    } catch (err) {
      console.error('Failed to read store.json, initializing fresh store:', err);
    }
  }
  cachedStore = createDefaultStore();
  saveStore(cachedStore);
  return cachedStore;
}

export function saveStore(store: StoreSchema): void {
  cachedStore = store;
  try {
    ensureDir();
    const tmpPath = `${STORE_PATH}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), 'utf-8');
    fs.renameSync(tmpPath, STORE_PATH);
  } catch (err) {
    console.error('Failed to persist store.json:', err);
  }
}

export function bumpConfigVersion(store: StoreSchema): void {
  store.configVersion = (store.configVersion ?? 0) + 1;
}

export function appendAudit(
  store: StoreSchema,
  entry: { actorName: string; actorRole: string; action: string; module: string; summary: string }
): void {
  const item: AuditLogEntry = {
    id: `aud-${crypto.randomUUID().slice(0, 8)}`,
    ...entry,
    createdAt: new Date().toISOString(),
  };
  store.auditLogs.unshift(item);
  if (store.auditLogs.length > 400) {
    store.auditLogs = store.auditLogs.slice(0, 400);
  }
}

export function pushNotification(
  store: StoreSchema,
  notif: Omit<AdminNotification, 'id' | 'read' | 'createdAt'>
): void {
  const item: AdminNotification = {
    id: `ntf-${crypto.randomUUID().slice(0, 8)}`,
    ...notif,
    read: false,
    createdAt: new Date().toISOString(),
  };
  store.notifications.unshift(item);
  if (store.notifications.length > 150) {
    store.notifications = store.notifications.slice(0, 150);
  }
}

/**
 * Automatically updates dish availability when linked ingredients with autoDisableDish
 * drop to 0 or recover above 0.
 */
export function syncDishAvailabilityFromInventory(store: StoreSchema): string[] {
  const changed: string[] = [];
  for (const dish of store.menu) {
    const blocking = store.ingredients.filter(
      (ing) => ing.autoDisableDish && ing.linkedDishIds.includes(dish.id)
    );
    if (blocking.length === 0) continue;
    const anyOut = blocking.some((ing) => ing.stockQty <= 0);
    if (anyOut && dish.available) {
      dish.available = false;
      changed.push(`${dish.name} marked unavailable (out of stock ingredient)`);
      pushNotification(store, {
        type: 'inventory',
        severity: 'critical',
        title: `Dish auto-paused: ${dish.name}`,
        message: `Linked ingredient depleted. Restock to restore ordering.`,
        targetModule: 'menu-inventory',
      });
    } else if (!anyOut && !dish.available) {
      dish.available = true;
      changed.push(`${dish.name} restored to available`);
    }
  }
  return changed;
}
