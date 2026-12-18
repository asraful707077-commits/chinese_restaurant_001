import crypto from 'node:crypto';
import type { Express } from 'express';
import { computeEnterpriseAnalytics } from './analytics.ts';
import { hashPassword, requireAdmin, requirePermission, type AuthedRequest } from './auth.ts';
import { createDefaultCmsConfig, createDefaultDesignConfig } from './cmsDefaults.ts';
import { ALL_PERMISSIONS } from './opsSeed.ts';
import {
  appendAudit,
  bumpConfigVersion,
  getStore,
  pushNotification,
  saveStore,
  syncDishAvailabilityFromInventory,
} from './store.ts';
import type {
  Campaign,
  CmsConfig,
  ConfigVersion,
  CustomerReview,
  DashboardWidgetConfig,
  DesignConfig,
  Expense,
  Ingredient,
  Permission,
  Refund,
  RestaurantTable,
  RoleDefinition,
  Supplier,
} from '../src/types.ts';

function roundMoney(n: number): number {
  return Math.round(n * 100) / 100;
}

function isValidEmail(v: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
}

function sanitizeSafeUrl(val: unknown): string | undefined {
  if (typeof val !== 'string' || !val.trim()) return undefined;
  const trimmed = val.trim();
  if (trimmed.startsWith('/') || trimmed.startsWith('#')) return trimmed;
  try {
    const u = new URL(trimmed);
    if (u.protocol === 'https:' || u.protocol === 'http:') return trimmed;
  } catch {
    return undefined;
  }
  return undefined;
}

function actorInfo(req: AuthedRequest) {
  return {
    actorName: req.auth?.name ?? 'Director',
    actorRole: req.auth?.roleName ?? 'Super Admin',
  };
}

export function registerEnterpriseAdminRoutes(app: Express) {
  // ---------- ENTERPRISE BOOTSTRAP / FULL WORKSPACE ----------
  app.get('/api/admin/workspace', requireAdmin, (req: AuthedRequest, res) => {
    const store = getStore();
    const role = store.roles.find((r) => r.id === req.auth?.roleId) ?? store.roles[0];
    res.json({
      me: {
        id: req.auth?.sub ?? 'admin',
        name: req.auth?.name ?? 'Director',
        email: req.auth?.email ?? '',
        roleId: req.auth?.roleId ?? 'super_admin',
        roleName: req.auth?.roleName ?? role?.name ?? 'Super Admin',
        permissions:
          req.auth?.roleId === 'super_admin' || !req.auth?.roleId
            ? ALL_PERMISSIONS
            : req.auth?.permissions ?? [],
      },
      configVersion: store.configVersion,
      dashboardWidgets: store.dashboardWidgets,
      notifications: store.notifications,
      unreadCount: store.notifications.filter((n) => !n.read).length,
      roles: store.roles,
      suppliers: store.suppliers,
      ingredients: store.ingredients,
      stockMovements: store.stockMovements.slice(0, 80),
      expenses: [...store.expenses].sort((a, b) => b.date.localeCompare(a.date)),
      refunds: [...store.refunds].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      campaigns: store.campaigns,
      reviews: [...store.reviews].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      subscribers: [...store.subscribers].sort((a, b) => b.subscribedAt.localeCompare(a.subscribedAt)),
      loyaltyConfig: store.loyaltyConfig,
      cmsDraft: store.cmsDraft,
      cmsPublished: store.cmsPublished,
      designDraft: store.designDraft,
      designPublished: store.designPublished,
      mediaLibrary: store.mediaLibrary,
      configVersions: store.configVersions.slice(0, 30),
      staffUsers: store.staffUsers.map(({ passwordHash: _ph, ...safe }) => safe),
      auditLogs: store.auditLogs.slice(0, 120),
    });
  });

  // ---------- DASHBOARD WIDGETS ----------
  app.put('/api/admin/dashboard-widgets', requirePermission('dashboard.view'), (req: AuthedRequest, res) => {
    const store = getStore();
    if (!Array.isArray(req.body?.widgets)) {
      res.status(400).json({ error: 'Widgets array is required.' });
      return;
    }
    const sanitized: DashboardWidgetConfig[] = req.body.widgets
      .filter((w: unknown) => w && typeof (w as DashboardWidgetConfig).id === 'string')
      .map((w: DashboardWidgetConfig) => ({
        id: w.id,
        title: String(w.title ?? w.id).slice(0, 60),
        visible: Boolean(w.visible),
        span: ([1, 2, 3].includes(Number(w.span)) ? Number(w.span) : 1) as 1 | 2 | 3,
      }));
    store.dashboardWidgets = sanitized;
    saveStore(store);
    res.json({ dashboardWidgets: store.dashboardWidgets });
  });

  // ---------- ANALYTICS (DATE RANGE + CUSTOM) ----------
  app.get('/api/admin/analytics/enterprise', requirePermission('analytics.view', 'finance.view'), (req, res) => {
    const store = getStore();
    const range = typeof req.query.range === 'string' ? req.query.range : '30d';
    const startDate = typeof req.query.start === 'string' ? req.query.start : undefined;
    const endDate = typeof req.query.end === 'string' ? req.query.end : undefined;
    res.json(computeEnterpriseAnalytics(store, range, startDate, endDate));
  });

  // ---------- CATEGORIES ----------
  app.post('/api/admin/categories', requirePermission('menu.manage'), (req: AuthedRequest, res) => {
    const store = getStore();
    const name = String(req.body?.name ?? '').trim().slice(0, 40);
    if (name.length < 2) {
      res.status(400).json({ error: 'Category name is required.' });
      return;
    }
    if (!store.categories.includes(name)) {
      store.categories.push(name);
      bumpConfigVersion(store);
      appendAudit(store, { ...actorInfo(req), action: 'CREATE', module: 'Menu', summary: `Added category "${name}"` });
      saveStore(store);
    }
    res.status(201).json({ categories: store.categories });
  });

  app.delete('/api/admin/categories/:name', requirePermission('menu.manage'), (req: AuthedRequest, res) => {
    const store = getStore();
    const target = decodeURIComponent(req.params.name);
    store.categories = store.categories.filter((c) => c !== target);
    bumpConfigVersion(store);
    appendAudit(store, { ...actorInfo(req), action: 'DELETE', module: 'Menu', summary: `Removed category "${target}"` });
    saveStore(store);
    res.json({ categories: store.categories });
  });

  // ---------- TABLES MANAGEMENT ----------
  app.post('/api/admin/tables', requirePermission('tables.manage'), (req: AuthedRequest, res) => {
    const store = getStore();
    const b = req.body ?? {};
    const label = String(b.label ?? '').trim().slice(0, 24);
    const capacity = Math.max(1, Math.min(20, Math.floor(Number(b.capacity ?? 4))));
    const validZones: RestaurantTable['zone'][] = [
      'Courtyard Pool',
      'Main Salon',
      'Moon Gate Alcove',
      'Tea Counter',
      'Private Room',
    ];
    const zone = validZones.includes(b.zone) ? b.zone : 'Main Salon';
    if (!label) {
      res.status(400).json({ error: 'Table label is required.' });
      return;
    }
    const table: RestaurantTable = {
      id: `tbl-${crypto.randomUUID().slice(0, 6)}`,
      label,
      zone,
      capacity,
      status: 'Available',
      active: b.active !== false,
    };
    store.tables.push(table);
    appendAudit(store, { ...actorInfo(req), action: 'CREATE', module: 'Tables', summary: `Created table ${label} (${zone}, ${capacity} seats)` });
    saveStore(store);
    res.status(201).json({ table, tables: store.tables });
  });

  app.patch('/api/admin/tables/:id', requirePermission('tables.manage'), (req: AuthedRequest, res) => {
    const store = getStore();
    const tbl = store.tables.find((t) => t.id === req.params.id);
    if (!tbl) {
      res.status(404).json({ error: 'Table not found.' });
      return;
    }
    const b = req.body ?? {};
    if (typeof b.label === 'string' && b.label.trim()) tbl.label = b.label.trim().slice(0, 24);
    if (typeof b.capacity === 'number') tbl.capacity = Math.max(1, Math.min(20, Math.floor(b.capacity)));
    if (typeof b.active === 'boolean') tbl.active = b.active;
    if (['Available', 'Occupied', 'Reserved', 'Cleaning'].includes(b.status)) {
      tbl.status = b.status;
    }
    if (['Courtyard Pool', 'Main Salon', 'Moon Gate Alcove', 'Tea Counter', 'Private Room'].includes(b.zone)) {
      tbl.zone = b.zone;
    }
    saveStore(store);
    res.json({ table: tbl });
  });

  app.delete('/api/admin/tables/:id', requirePermission('tables.manage'), (req: AuthedRequest, res) => {
    const store = getStore();
    store.tables = store.tables.filter((t) => t.id !== req.params.id);
    appendAudit(store, { ...actorInfo(req), action: 'DELETE', module: 'Tables', summary: `Deleted table ${req.params.id}` });
    saveStore(store);
    res.json({ deleted: true });
  });

  // ---------- ORDER DETAILS (COURIER / PRIORITY) ----------
  app.patch('/api/admin/orders/:id/ops', requirePermission('orders.manage', 'kitchen.manage'), (req: AuthedRequest, res) => {
    const store = getStore();
    const order = store.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    if (typeof req.body?.courierName === 'string') {
      order.courierName = req.body.courierName.trim().slice(0, 60) || undefined;
    }
    if (['normal', 'high', 'rush'].includes(req.body?.priority)) {
      order.priority = req.body.priority;
    }
    order.updatedAt = new Date().toISOString();
    appendAudit(store, { ...actorInfo(req), action: 'UPDATE', module: 'Orders', summary: `Updated operations metadata on ${order.orderNumber}` });
    saveStore(store);
    res.json({ order });
  });

  // ---------- INVENTORY & SUPPLIERS ----------
  app.post('/api/admin/suppliers', requirePermission('inventory.manage'), (req: AuthedRequest, res) => {
    const store = getStore();
    const b = req.body ?? {};
    const name = String(b.name ?? '').trim();
    if (!name) {
      res.status(400).json({ error: 'Supplier name is required.' });
      return;
    }
    const supplier: Supplier = {
      id: `sup-${crypto.randomUUID().slice(0, 6)}`,
      name: name.slice(0, 80),
      contactName: String(b.contactName ?? '').trim().slice(0, 60),
      email: String(b.email ?? '').trim().slice(0, 80),
      phone: String(b.phone ?? '').trim().slice(0, 30),
      category: String(b.category ?? 'General').trim().slice(0, 40),
      leadTimeDays: Math.max(1, Math.min(60, Number(b.leadTimeDays ?? 2))),
    };
    store.suppliers.push(supplier);
    appendAudit(store, { ...actorInfo(req), action: 'CREATE', module: 'Inventory', summary: `Added supplier ${supplier.name}` });
    saveStore(store);
    res.status(201).json({ supplier });
  });

  app.post('/api/admin/ingredients', requirePermission('inventory.manage'), (req: AuthedRequest, res) => {
    const store = getStore();
    const b = req.body ?? {};
    const name = String(b.name ?? '').trim();
    if (!name) {
      res.status(400).json({ error: 'Ingredient name is required.' });
      return;
    }
    const ing: Ingredient = {
      id: `ing-${crypto.randomUUID().slice(0, 6)}`,
      sku: String(b.sku ?? `SKU-${Math.floor(100 + Math.random() * 900)}`).trim().slice(0, 20),
      name: name.slice(0, 80),
      category: String(b.category ?? 'Pantry').trim().slice(0, 40),
      unit: String(b.unit ?? 'kg').trim().slice(0, 16),
      stockQty: Math.max(0, Number(b.stockQty ?? 0)),
      reorderLevel: Math.max(0, Number(b.reorderLevel ?? 5)),
      unitCost: Math.max(0, roundMoney(Number(b.unitCost ?? 0))),
      supplierId: typeof b.supplierId === 'string' && b.supplierId ? b.supplierId : undefined,
      linkedDishIds: Array.isArray(b.linkedDishIds) ? b.linkedDishIds.map(String) : [],
      autoDisableDish: Boolean(b.autoDisableDish),
      lastRestockedAt: new Date().toISOString(),
    };
    store.ingredients.unshift(ing);
    syncDishAvailabilityFromInventory(store);
    bumpConfigVersion(store);
    appendAudit(store, { ...actorInfo(req), action: 'CREATE', module: 'Inventory', summary: `Added ingredient ${ing.name}` });
    saveStore(store);
    res.status(201).json({ ingredient: ing, menu: store.menu });
  });

  app.post('/api/admin/ingredients/:id/adjust', requirePermission('inventory.manage'), (req: AuthedRequest, res) => {
    const store = getStore();
    const ing = store.ingredients.find((i) => i.id === req.params.id);
    if (!ing) {
      res.status(404).json({ error: 'Ingredient not found.' });
      return;
    }
    const type = ['restock', 'usage', 'adjustment', 'waste'].includes(req.body?.type)
      ? req.body.type
      : 'adjustment';
    const rawDelta = Number(req.body?.qtyDelta ?? 0);
    if (Number.isNaN(rawDelta) || rawDelta === 0) {
      res.status(400).json({ error: 'Non-zero quantity adjustment required.' });
      return;
    }
    const signedDelta = type === 'restock' ? Math.abs(rawDelta) : type === 'usage' || type === 'waste' ? -Math.abs(rawDelta) : rawDelta;
    ing.stockQty = Math.max(0, roundMoney(ing.stockQty + signedDelta));
    if (type === 'restock') ing.lastRestockedAt = new Date().toISOString();

    const movement = {
      id: `mov-${crypto.randomUUID().slice(0, 8)}`,
      ingredientId: ing.id,
      ingredientName: ing.name,
      type,
      qtyDelta: signedDelta,
      costTotal: roundMoney(Math.abs(signedDelta) * ing.unitCost),
      note: String(req.body?.note ?? '').trim().slice(0, 140) || `Manual ${type}`,
      actor: req.auth?.name ?? 'Director',
      createdAt: new Date().toISOString(),
    };
    store.stockMovements.unshift(movement);

    if (ing.stockQty <= ing.reorderLevel && ing.stockQty > 0) {
      pushNotification(store, {
        type: 'inventory',
        severity: 'warning',
        title: `Low stock: ${ing.name}`,
        message: `${ing.stockQty} ${ing.unit} left (reorder at ${ing.reorderLevel} ${ing.unit}).`,
        targetModule: 'menu-inventory',
      });
    }
    const dishChanges = syncDishAvailabilityFromInventory(store);
    bumpConfigVersion(store);
    appendAudit(store, {
      ...actorInfo(req),
      action: 'STOCK_ADJUST',
      module: 'Inventory',
      summary: `${type.toUpperCase()} ${ing.name} by ${signedDelta} ${ing.unit} (now ${ing.stockQty})`,
    });
    saveStore(store);
    res.json({ ingredient: ing, movement, dishChanges, menu: store.menu });
  });

  app.patch('/api/admin/ingredients/:id', requirePermission('inventory.manage'), (req: AuthedRequest, res) => {
    const store = getStore();
    const ing = store.ingredients.find((i) => i.id === req.params.id);
    if (!ing) {
      res.status(404).json({ error: 'Ingredient not found.' });
      return;
    }
    const b = req.body ?? {};
    if (typeof b.autoDisableDish === 'boolean') ing.autoDisableDish = b.autoDisableDish;
    if (typeof b.reorderLevel === 'number') ing.reorderLevel = Math.max(0, b.reorderLevel);
    if (typeof b.unitCost === 'number') ing.unitCost = Math.max(0, roundMoney(b.unitCost));
    if (Array.isArray(b.linkedDishIds)) ing.linkedDishIds = b.linkedDishIds.map(String);
    syncDishAvailabilityFromInventory(store);
    bumpConfigVersion(store);
    saveStore(store);
    res.json({ ingredient: ing, menu: store.menu });
  });

  // ---------- FINANCIALS: EXPENSES & REFUNDS ----------
  app.post('/api/admin/expenses', requirePermission('finance.manage'), (req: AuthedRequest, res) => {
    const store = getStore();
    const b = req.body ?? {};
    const amount = Number(b.amount);
    if (Number.isNaN(amount) || amount <= 0) {
      res.status(400).json({ error: 'Positive expense amount required.' });
      return;
    }
    const validCats: Expense['category'][] = [
      'Ingredients',
      'Labor',
      'Rent & Utilities',
      'Marketing',
      'Equipment',
      'Packaging',
      'Other',
    ];
    const validPm: Expense['paymentMethod'][] = ['Bank Transfer', 'Corporate Card', 'Cash', 'Check'];
    const exp: Expense = {
      id: `exp-${crypto.randomUUID().slice(0, 8)}`,
      date: /^\d{4}-\d{2}-\d{2}$/.test(String(b.date ?? '')) ? String(b.date) : new Date().toISOString().slice(0, 10),
      category: validCats.includes(b.category) ? b.category : 'Other',
      vendor: String(b.vendor ?? 'Vendor').trim().slice(0, 80),
      description: String(b.description ?? '').trim().slice(0, 180),
      amount: roundMoney(amount),
      paymentMethod: validPm.includes(b.paymentMethod) ? b.paymentMethod : 'Corporate Card',
      recurring: Boolean(b.recurring),
      createdAt: new Date().toISOString(),
    };
    store.expenses.unshift(exp);
    appendAudit(store, {
      ...actorInfo(req),
      action: 'CREATE',
      module: 'Finance',
      summary: `Logged expense $${exp.amount.toFixed(2)} (${exp.category} · ${exp.vendor})`,
    });
    saveStore(store);
    res.status(201).json({ expense: exp });
  });

  app.delete('/api/admin/expenses/:id', requirePermission('finance.manage'), (req: AuthedRequest, res) => {
    const store = getStore();
    store.expenses = store.expenses.filter((e) => e.id !== req.params.id);
    appendAudit(store, { ...actorInfo(req), action: 'DELETE', module: 'Finance', summary: `Deleted expense ${req.params.id}` });
    saveStore(store);
    res.json({ deleted: true });
  });

  app.post('/api/admin/refunds', requirePermission('finance.manage'), (req: AuthedRequest, res) => {
    const store = getStore();
    const b = req.body ?? {};
    const order = store.orders.find((o) => o.id === String(b.orderId ?? '') || o.orderNumber === String(b.orderId ?? ''));
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    const amount = roundMoney(Number(b.amount ?? order.total));
    if (Number.isNaN(amount) || amount <= 0 || amount > order.total) {
      res.status(400).json({ error: `Refund must be between $0.01 and $${order.total.toFixed(2)}.` });
      return;
    }
    const refund: Refund = {
      id: `rfd-${crypto.randomUUID().slice(0, 8)}`,
      orderId: order.id,
      orderNumber: order.orderNumber,
      customerName: order.customerName,
      amount,
      reason: String(b.reason ?? 'Customer request').trim().slice(0, 200),
      status: 'Processed',
      processedBy: req.auth?.name ?? 'Director',
      createdAt: new Date().toISOString(),
    };
    store.refunds.unshift(refund);
    order.paymentStatus = amount >= order.total ? 'Refunded' : 'Partial Refund';
    order.updatedAt = new Date().toISOString();
    pushNotification(store, {
      type: 'refund',
      severity: 'warning',
      title: `Refund processed: ${order.orderNumber}`,
      message: `$${amount.toFixed(2)} refunded to ${order.customerName}.`,
      targetModule: 'finance-refunds',
    });
    appendAudit(store, {
      ...actorInfo(req),
      action: 'REFUND',
      module: 'Finance',
      summary: `Refunded $${amount.toFixed(2)} on ${order.orderNumber}`,
    });
    saveStore(store);
    res.status(201).json({ refund, order });
  });

  // ---------- MARKETING: CAMPAIGNS, REVIEWS, SUBSCRIBERS, LOYALTY ----------
  app.post('/api/admin/campaigns', requirePermission('marketing.manage'), (req: AuthedRequest, res) => {
    const store = getStore();
    const b = req.body ?? {};
    const title = String(b.title ?? '').trim();
    if (!title) {
      res.status(400).json({ error: 'Campaign title is required.' });
      return;
    }
    const cmp: Campaign = {
      id: `cmp-${crypto.randomUUID().slice(0, 8)}`,
      title: title.slice(0, 90),
      channel: ['Email', 'Homepage Banner', 'Social', 'In-Store', 'Popup'].includes(b.channel)
        ? b.channel
        : 'Email',
      status: ['Draft', 'Scheduled', 'Active', 'Ended'].includes(b.status) ? b.status : 'Draft',
      targetSegment: ['All Guests', 'VIP', 'Returning', 'New'].includes(b.targetSegment)
        ? b.targetSegment
        : 'All Guests',
      couponCode: b.couponCode ? String(b.couponCode).trim().toUpperCase() : undefined,
      budget: Math.max(0, roundMoney(Number(b.budget ?? 0))),
      startDate: String(b.startDate ?? new Date().toISOString().slice(0, 10)),
      endDate: String(b.endDate ?? '2027-03-31'),
      subject: b.subject ? String(b.subject).trim().slice(0, 120) : undefined,
      message: String(b.message ?? '').trim().slice(0, 400),
      impressions: 0,
      clicks: 0,
      createdAt: new Date().toISOString(),
    };
    store.campaigns.unshift(cmp);
    appendAudit(store, { ...actorInfo(req), action: 'CREATE', module: 'Marketing', summary: `Created campaign "${cmp.title}"` });
    saveStore(store);
    res.status(201).json({ campaign: cmp });
  });

  app.patch('/api/admin/campaigns/:id', requirePermission('marketing.manage'), (req: AuthedRequest, res) => {
    const store = getStore();
    const cmp = store.campaigns.find((c) => c.id === req.params.id);
    if (!cmp) {
      res.status(404).json({ error: 'Campaign not found.' });
      return;
    }
    if (['Draft', 'Scheduled', 'Active', 'Ended'].includes(req.body?.status)) cmp.status = req.body.status;
    if (typeof req.body?.title === 'string' && req.body.title.trim()) cmp.title = req.body.title.trim().slice(0, 90);
    if (typeof req.body?.budget === 'number') cmp.budget = Math.max(0, roundMoney(req.body.budget));
    saveStore(store);
    res.json({ campaign: cmp });
  });

  app.delete('/api/admin/campaigns/:id', requirePermission('marketing.manage'), (req: AuthedRequest, res) => {
    const store = getStore();
    store.campaigns = store.campaigns.filter((c) => c.id !== req.params.id);
    saveStore(store);
    res.json({ deleted: true });
  });

  app.post('/api/admin/reviews', requirePermission('customers.manage', 'marketing.manage'), (req: AuthedRequest, res) => {
    const store = getStore();
    const b = req.body ?? {};
    const rev: CustomerReview = {
      id: `rev-${crypto.randomUUID().slice(0, 8)}`,
      author: String(b.author ?? 'Guest').trim().slice(0, 60),
      role: String(b.role ?? 'Verified Diner').trim().slice(0, 80),
      rating: Math.max(1, Math.min(5, Number(b.rating ?? 5))),
      dishId: typeof b.dishId === 'string' ? b.dishId : undefined,
      dishName: typeof b.dishName === 'string' ? b.dishName : undefined,
      quote: String(b.quote ?? '').trim().slice(0, 420),
      status: ['Approved', 'Pending', 'Hidden'].includes(b.status) ? b.status : 'Approved',
      verified: Boolean(b.verified),
      createdAt: new Date().toISOString(),
    };
    store.reviews.unshift(rev);
    bumpConfigVersion(store);
    saveStore(store);
    res.status(201).json({ review: rev });
  });

  app.patch('/api/admin/reviews/:id', requirePermission('customers.manage', 'marketing.manage'), (req: AuthedRequest, res) => {
    const store = getStore();
    const rev = store.reviews.find((r) => r.id === req.params.id);
    if (!rev) {
      res.status(404).json({ error: 'Review not found.' });
      return;
    }
    if (['Approved', 'Pending', 'Hidden'].includes(req.body?.status)) rev.status = req.body.status;
    if (typeof req.body?.verified === 'boolean') rev.verified = req.body.verified;
    bumpConfigVersion(store);
    saveStore(store);
    res.json({ review: rev });
  });

  app.delete('/api/admin/reviews/:id', requirePermission('customers.manage', 'marketing.manage'), (req: AuthedRequest, res) => {
    const store = getStore();
    store.reviews = store.reviews.filter((r) => r.id !== req.params.id);
    bumpConfigVersion(store);
    saveStore(store);
    res.json({ deleted: true });
  });

  app.put('/api/admin/loyalty', requirePermission('marketing.manage'), (req: AuthedRequest, res) => {
    const store = getStore();
    const b = req.body ?? {};
    store.loyaltyConfig = {
      enabled: Boolean(b.enabled),
      pointsPerDollar: Math.max(1, Number(b.pointsPerDollar ?? 10)),
      pointRedemptionValue: Math.max(0.01, Number(b.pointRedemptionValue ?? 0.05)),
      welcomeBonus: Math.max(0, Number(b.welcomeBonus ?? 150)),
      tiers: Array.isArray(b.tiers) ? b.tiers : store.loyaltyConfig.tiers,
    };
    appendAudit(store, { ...actorInfo(req), action: 'UPDATE', module: 'Marketing', summary: 'Updated loyalty program configuration' });
    saveStore(store);
    res.json({ loyaltyConfig: store.loyaltyConfig });
  });

  app.delete('/api/admin/subscribers/:id', requirePermission('marketing.manage'), (req, res) => {
    const store = getStore();
    store.subscribers = store.subscribers.filter((s) => s.id !== req.params.id);
    saveStore(store);
    res.json({ deleted: true });
  });

  // Public newsletter subscribe & real review submission
  app.post('/api/newsletter/subscribe', (req, res) => {
    const store = getStore();
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const name = String(req.body?.name ?? '').trim().slice(0, 60);
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    const existing = store.subscribers.find((s) => s.email.toLowerCase() === email);
    if (existing) {
      existing.status = 'Active';
      saveStore(store);
      res.json({ subscribed: true, message: 'You are subscribed to the Courtyard Ledger.' });
      return;
    }
    store.subscribers.unshift({
      id: `sub-${crypto.randomUUID().slice(0, 8)}`,
      email,
      name: name || 'Guest',
      source: String(req.body?.source ?? 'Website Footer').slice(0, 40),
      status: 'Active',
      subscribedAt: new Date().toISOString(),
    });
    saveStore(store);
    res.status(201).json({ subscribed: true, message: 'Welcome to the Courtyard Ledger.' });
  });

  // Track real campaign click/impression events (no synthetic numbers)
  app.post('/api/campaigns/:id/track', (req, res) => {
    const store = getStore();
    const cmp = store.campaigns.find((c) => c.id === req.params.id);
    if (!cmp) {
      res.status(404).json({ error: 'Campaign not found.' });
      return;
    }
    if (req.body?.event === 'click') cmp.clicks += 1;
    else cmp.impressions += 1;
    saveStore(store);
    res.json({ ok: true });
  });

  // ---------- CMS DRAFT / PUBLISH / VERSION HISTORY / MEDIA ----------
  app.put('/api/admin/cms/draft', requirePermission('cms.edit'), (req: AuthedRequest, res) => {
    const store = getStore();
    const incoming = req.body?.cms as Partial<CmsConfig> | undefined;
    if (!incoming) {
      res.status(400).json({ error: 'CMS payload required.' });
      return;
    }
    const next: CmsConfig = {
      ...store.cmsDraft,
      homepageSections: Array.isArray(incoming.homepageSections)
        ? incoming.homepageSections.map((s) => ({
            ...s,
            ctaTarget: s.ctaTarget ? sanitizeSafeUrl(s.ctaTarget) ?? s.ctaTarget : undefined,
            imageUrl: s.imageUrl ? sanitizeSafeUrl(s.imageUrl) : undefined,
          }))
        : store.cmsDraft.homepageSections,
      pages: Array.isArray(incoming.pages)
        ? incoming.pages.map((p) => ({
            ...p,
            imageUrl: p.imageUrl ? sanitizeSafeUrl(p.imageUrl) : undefined,
          }))
        : store.cmsDraft.pages,
      header: incoming.header
        ? {
            ...store.cmsDraft.header,
            ...incoming.header,
            logoUrl: incoming.header.logoUrl ? sanitizeSafeUrl(incoming.header.logoUrl) : undefined,
          }
        : store.cmsDraft.header,
      footer: incoming.footer ? { ...store.cmsDraft.footer, ...incoming.footer } : store.cmsDraft.footer,
      popup: incoming.popup ? { ...store.cmsDraft.popup, ...incoming.popup } : store.cmsDraft.popup,
      seo: incoming.seo ? { ...store.cmsDraft.seo, ...incoming.seo } : store.cmsDraft.seo,
      faqItems: Array.isArray(incoming.faqItems) ? incoming.faqItems : store.cmsDraft.faqItems,
      updatedAt: new Date().toISOString(),
      updatedBy: req.auth?.name ?? 'Director',
    };
    store.cmsDraft = next;
    appendAudit(store, { ...actorInfo(req), action: 'CMS_DRAFT', module: 'Website CMS', summary: 'Saved CMS draft changes' });
    saveStore(store);
    res.json({ cmsDraft: store.cmsDraft });
  });

  app.post('/api/admin/cms/publish', requirePermission('cms.publish'), (req: AuthedRequest, res) => {
    const store = getStore();
    const label = String(req.body?.label ?? 'Manual CMS Publish').trim().slice(0, 80);
    const now = new Date().toISOString();
    store.cmsDraft.publishedAt = now;
    store.cmsDraft.updatedAt = now;
    store.cmsDraft.updatedBy = req.auth?.name ?? 'Director';
    store.cmsPublished = structuredClone(store.cmsDraft);

    const version: ConfigVersion = {
      id: `ver-cms-${crypto.randomUUID().slice(0, 6)}`,
      kind: 'cms',
      label,
      actorName: req.auth?.name ?? 'Director',
      createdAt: now,
      snapshot: structuredClone(store.cmsPublished),
    };
    store.configVersions.unshift(version);
    if (store.configVersions.length > 40) store.configVersions = store.configVersions.slice(0, 40);

    bumpConfigVersion(store);
    pushNotification(store, {
      type: 'cms',
      severity: 'success',
      title: 'Website CMS Published',
      message: `"${label}" is now live on the storefront.`,
      targetModule: 'cms-homepage',
    });
    appendAudit(store, { ...actorInfo(req), action: 'CMS_PUBLISH', module: 'Website CMS', summary: `Published CMS: "${label}"` });
    saveStore(store);
    res.json({ cmsPublished: store.cmsPublished, cmsDraft: store.cmsDraft, configVersions: store.configVersions.slice(0, 30), configVersion: store.configVersion });
  });

  app.post('/api/admin/cms/reset', requirePermission('cms.publish'), (req: AuthedRequest, res) => {
    const store = getStore();
    const fresh = createDefaultCmsConfig();
    store.cmsDraft = structuredClone(fresh);
    appendAudit(store, { ...actorInfo(req), action: 'CMS_RESET', module: 'Website CMS', summary: 'Reset CMS draft to defaults' });
    saveStore(store);
    res.json({ cmsDraft: store.cmsDraft });
  });

  // ---------- DESIGN & 4-PERIOD THEME EDITOR ----------
  app.put('/api/admin/design/draft', requirePermission('design.manage'), (req: AuthedRequest, res) => {
    const store = getStore();
    const incoming = req.body?.design as Partial<DesignConfig> | undefined;
    if (!incoming) {
      res.status(400).json({ error: 'Design payload required.' });
      return;
    }
    store.designDraft = {
      ...store.designDraft,
      ...incoming,
      themes: incoming.themes ? { ...store.designDraft.themes, ...incoming.themes } : store.designDraft.themes,
      autoSchedule: incoming.autoSchedule
        ? { ...store.designDraft.autoSchedule, ...incoming.autoSchedule }
        : store.designDraft.autoSchedule,
      typography: incoming.typography
        ? { ...store.designDraft.typography, ...incoming.typography }
        : store.designDraft.typography,
      appearance: incoming.appearance
        ? { ...store.designDraft.appearance, ...incoming.appearance }
        : store.designDraft.appearance,
      updatedAt: new Date().toISOString(),
    };
    appendAudit(store, { ...actorInfo(req), action: 'DESIGN_DRAFT', module: 'Design', summary: 'Saved theme & appearance draft' });
    saveStore(store);
    res.json({ designDraft: store.designDraft });
  });

  app.post('/api/admin/design/publish', requirePermission('design.manage'), (req: AuthedRequest, res) => {
    const store = getStore();
    const label = String(req.body?.label ?? 'Theme & Appearance Publish').trim().slice(0, 80);
    const now = new Date().toISOString();
    store.designDraft.publishedAt = now;
    store.designDraft.updatedAt = now;
    store.designPublished = structuredClone(store.designDraft);

    const version: ConfigVersion = {
      id: `ver-des-${crypto.randomUUID().slice(0, 6)}`,
      kind: 'design',
      label,
      actorName: req.auth?.name ?? 'Director',
      createdAt: now,
      snapshot: structuredClone(store.designPublished),
    };
    store.configVersions.unshift(version);
    bumpConfigVersion(store);
    pushNotification(store, {
      type: 'cms',
      severity: 'success',
      title: 'Design Theme Published',
      message: `"${label}" is live across the storefront.`,
      targetModule: 'design-themes',
    });
    appendAudit(store, { ...actorInfo(req), action: 'DESIGN_PUBLISH', module: 'Design', summary: `Published design: "${label}"` });
    saveStore(store);
    res.json({ designPublished: store.designPublished, designDraft: store.designDraft, configVersions: store.configVersions.slice(0, 30), configVersion: store.configVersion });
  });

  app.post('/api/admin/design/reset', requirePermission('design.manage'), (req: AuthedRequest, res) => {
    const store = getStore();
    store.designDraft = createDefaultDesignConfig();
    saveStore(store);
    res.json({ designDraft: store.designDraft });
  });

  app.post('/api/admin/versions/:id/restore', requirePermission('cms.publish', 'design.manage'), (req: AuthedRequest, res) => {
    const store = getStore();
    const ver = store.configVersions.find((v) => v.id === req.params.id);
    if (!ver) {
      res.status(404).json({ error: 'Version snapshot not found.' });
      return;
    }
    if (ver.kind === 'cms') {
      store.cmsDraft = structuredClone(ver.snapshot as CmsConfig);
      store.cmsPublished = structuredClone(ver.snapshot as CmsConfig);
    } else {
      store.designDraft = structuredClone(ver.snapshot as DesignConfig);
      store.designPublished = structuredClone(ver.snapshot as DesignConfig);
    }
    bumpConfigVersion(store);
    appendAudit(store, { ...actorInfo(req), action: 'RESTORE_VERSION', module: ver.kind.toUpperCase(), summary: `Restored "${ver.label}"` });
    saveStore(store);
    res.json({
      cmsDraft: store.cmsDraft,
      cmsPublished: store.cmsPublished,
      designDraft: store.designDraft,
      designPublished: store.designPublished,
      configVersion: store.configVersion,
    });
  });

  // ---------- NOTIFICATIONS ----------
  app.patch('/api/admin/notifications/read-all', requireAdmin, (_req, res) => {
    const store = getStore();
    for (const n of store.notifications) n.read = true;
    saveStore(store);
    res.json({ ok: true });
  });

  app.patch('/api/admin/notifications/:id', requireAdmin, (req, res) => {
    const store = getStore();
    const n = store.notifications.find((item) => item.id === req.params.id);
    if (n) {
      n.read = req.body?.read !== false;
      saveStore(store);
    }
    res.json({ ok: true });
  });

  // ---------- STAFF & GRANULAR RBAC ROLES ----------
  app.post('/api/admin/staff', requirePermission('staff.manage'), (req: AuthedRequest, res) => {
    const store = getStore();
    const b = req.body ?? {};
    const name = String(b.name ?? '').trim();
    const email = String(b.email ?? '').trim().toLowerCase();
    const password = String(b.password ?? '');
    const roleId = String(b.roleId ?? 'kitchen_staff');
    if (name.length < 2 || !isValidEmail(email) || password.length < 8) {
      res.status(400).json({ error: 'Name, valid email, and 8+ character password are required.' });
      return;
    }
    if (store.staffUsers.some((s) => s.email.toLowerCase() === email)) {
      res.status(409).json({ error: 'A staff account with that email already exists.' });
      return;
    }
    if (!store.roles.some((r) => r.id === roleId)) {
      res.status(400).json({ error: 'Invalid role selected.' });
      return;
    }
    const staff = {
      id: `stf-${crypto.randomUUID().slice(0, 8)}`,
      name: name.slice(0, 60),
      email,
      roleId,
      title: String(b.title ?? 'Team Member').trim().slice(0, 50),
      active: true,
      passwordHash: hashPassword(password),
      createdAt: new Date().toISOString(),
    };
    store.staffUsers.push(staff);
    appendAudit(store, { ...actorInfo(req), action: 'CREATE', module: 'Staff', summary: `Created staff account ${staff.email} (${roleId})` });
    saveStore(store);
    const { passwordHash: _ph, ...safe } = staff;
    res.status(201).json({ staff: safe });
  });

  app.patch('/api/admin/staff/:id', requirePermission('staff.manage'), (req: AuthedRequest, res) => {
    const store = getStore();
    const staff = store.staffUsers.find((s) => s.id === req.params.id);
    if (!staff) {
      res.status(404).json({ error: 'Staff member not found.' });
      return;
    }
    if (typeof req.body?.active === 'boolean') staff.active = req.body.active;
    if (typeof req.body?.roleId === 'string' && store.roles.some((r) => r.id === req.body.roleId)) {
      staff.roleId = req.body.roleId;
    }
    if (typeof req.body?.title === 'string') staff.title = req.body.title.trim().slice(0, 50);
    if (typeof req.body?.password === 'string' && req.body.password.length >= 8) {
      staff.passwordHash = hashPassword(req.body.password);
    }
    appendAudit(store, { ...actorInfo(req), action: 'UPDATE', module: 'Staff', summary: `Updated staff account ${staff.email}` });
    saveStore(store);
    const { passwordHash: _ph, ...safe } = staff;
    res.json({ staff: safe });
  });

  app.put('/api/admin/roles/:id', requirePermission('staff.manage'), (req: AuthedRequest, res) => {
    const store = getStore();
    const role = store.roles.find((r) => r.id === req.params.id);
    if (!role) {
      res.status(404).json({ error: 'Role not found.' });
      return;
    }
    if (role.id === 'super_admin') {
      res.status(400).json({ error: 'Super Admin retains full permissions.' });
      return;
    }
    const incomingPerms = Array.isArray(req.body?.permissions)
      ? (req.body.permissions.filter((p: string) => ALL_PERMISSIONS.includes(p as Permission)) as Permission[])
      : role.permissions;
    role.permissions = incomingPerms;
    if (typeof req.body?.description === 'string') role.description = req.body.description.slice(0, 180);
    appendAudit(store, { ...actorInfo(req), action: 'UPDATE_ROLE', module: 'Staff', summary: `Updated permissions for ${role.name}` });
    saveStore(store);
    res.json({ role });
  });

  // ---------- DATABASE BACKUP & RESTORE ----------
  app.get('/api/admin/backup/export', requirePermission('backup.manage'), (_req, res) => {
    const store = getStore();
    const safeBackup = {
      exportedAt: new Date().toISOString(),
      configVersion: store.configVersion,
      categories: store.categories,
      menu: store.menu,
      tables: store.tables,
      coupons: store.coupons,
      settings: store.settings,
      suppliers: store.suppliers,
      ingredients: store.ingredients,
      expenses: store.expenses,
      refunds: store.refunds,
      campaigns: store.campaigns,
      reviews: store.reviews,
      subscribers: store.subscribers,
      loyaltyConfig: store.loyaltyConfig,
      cmsPublished: store.cmsPublished,
      designPublished: store.designPublished,
      dashboardWidgets: store.dashboardWidgets,
    };
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="qingshi-backup-${new Date().toISOString().slice(0, 10)}.json"`);
    res.send(JSON.stringify(safeBackup, null, 2));
  });

  app.post('/api/admin/backup/restore', requirePermission('backup.manage'), (req: AuthedRequest, res) => {
    const store = getStore();
    const b = req.body?.backup;
    if (!b || typeof b !== 'object' || !Array.isArray(b.menu) || !b.settings) {
      res.status(400).json({ error: 'Invalid backup archive structure.' });
      return;
    }
    if (Array.isArray(b.categories)) store.categories = b.categories;
    store.menu = b.menu;
    if (Array.isArray(b.tables)) store.tables = b.tables;
    if (Array.isArray(b.coupons)) store.coupons = b.coupons;
    store.settings = { ...store.settings, ...b.settings };
    if (b.cmsPublished) {
      store.cmsPublished = b.cmsPublished;
      store.cmsDraft = structuredClone(b.cmsPublished);
    }
    if (b.designPublished) {
      store.designPublished = b.designPublished;
      store.designDraft = structuredClone(b.designPublished);
    }
    if (Array.isArray(b.ingredients)) store.ingredients = b.ingredients;
    if (Array.isArray(b.expenses)) store.expenses = b.expenses;
    bumpConfigVersion(store);
    appendAudit(store, { ...actorInfo(req), action: 'BACKUP_RESTORE', module: 'System', summary: 'Restored database from backup JSON archive' });
    saveStore(store);
    res.json({ restored: true, configVersion: store.configVersion });
  });
}
