import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import { registerEnterpriseAdminRoutes } from './server/adminRoutes.ts';
import { computeEnterpriseAnalytics } from './server/analytics.ts';
import {
  extractBearer,
  hashPassword,
  optionalAuth,
  requireAdmin,
  requireAuth,
  requirePermission,
  signToken,
  timingSafeStringMatch,
  verifyPassword,
  type AuthedRequest,
} from './server/auth.ts';
import { ALL_PERMISSIONS } from './server/opsSeed.ts';
import {
  appendAudit,
  bumpConfigVersion,
  getStore,
  pushNotification,
  saveStore,
  type StoredUser,
} from './server/store.ts';
import type {
  AnalyticsPayload,
  CartSelection,
  Coupon,
  Dish,
  Order,
  OrderItem,
  OrderStatus,
  PublicUser,
  Reservation,
  ReservationStatus,
  RestaurantSettings,
} from './src/types.ts';

const IS_VERCEL = Boolean(process.env.VERCEL || process.env.VERCEL_ENV);
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const UPLOADS_DIR = IS_VERCEL
  ? path.join(os.tmpdir(), 'qingshi-uploads')
  : path.resolve(process.cwd(), 'uploads');

const VALID_ORDER_STATUSES: OrderStatus[] = [
  'Pending',
  'Preparing',
  'Ready',
  'Out for Delivery',
  'Completed',
  'Cancelled',
];

const VALID_RESERVATION_STATUSES: ReservationStatus[] = [
  'Confirmed',
  'Seated',
  'Completed',
  'Cancelled',
];

const TIME_SLOTS = [
  '8:00 AM',
  '9:30 AM',
  '11:00 AM',
  '12:30 PM',
  '2:00 PM',
  '5:30 PM',
  '6:30 PM',
  '7:00 PM',
  '7:30 PM',
  '8:00 PM',
  '8:30 PM',
  '9:30 PM',
];

function sanitizeUser(u: StoredUser, orders?: Order[]): PublicUser {
  const userOrders = orders
    ? orders.filter((o) => o.userId === u.id || o.customerEmail.toLowerCase() === u.email.toLowerCase())
    : [];
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    phone: u.phone,
    createdAt: u.createdAt,
    active: u.active,
    favorites: u.favorites,
    addresses: u.addresses,
    orderCount: orders ? userOrders.length : undefined,
    totalSpent: orders
      ? Number(
          userOrders
            .filter((o) => o.status !== 'Cancelled')
            .reduce((acc, o) => acc + o.total, 0)
            .toFixed(2)
        )
      : undefined,
  };
}

function roundMoney(n: number): number {
  return Math.round(n * 100) / 100;
}

function isValidEmail(v: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
}

function validateSafeImageUrl(url: unknown): string | undefined {
  if (typeof url !== 'string' || !url.trim()) return undefined;
  const trimmed = url.trim();
  if (trimmed.startsWith('/src/assets/') || trimmed.startsWith('/uploads/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return trimmed;
  } catch {
    return undefined;
  }
  return undefined;
}

function evaluateCoupon(
  coupon: Coupon | undefined,
  subtotal: number
): { valid: boolean; discount: number; error?: string } {
  if (!coupon || !coupon.active) {
    return { valid: false, discount: 0, error: 'Coupon code is not active.' };
  }
  if (coupon.expiresAt && new Date(`${coupon.expiresAt}T23:59:59Z`).getTime() < Date.now()) {
    return { valid: false, discount: 0, error: 'This coupon has expired.' };
  }
  if (subtotal < coupon.minOrder) {
    return {
      valid: false,
      discount: 0,
      error: `Minimum order of $${coupon.minOrder.toFixed(2)} required for ${coupon.code}.`,
    };
  }
  let discount = coupon.type === 'percent' ? subtotal * (coupon.value / 100) : coupon.value;
  if (coupon.maxDiscount && discount > coupon.maxDiscount) {
    discount = coupon.maxDiscount;
  }
  discount = Math.min(roundMoney(discount), roundMoney(subtotal));
  return { valid: true, discount };
}

function computeAnalytics(range: string): AnalyticsPayload {
  return computeEnterpriseAnalytics(getStore(), range);
}

function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '4mb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'same-origin');
    next();
  });

  try {
    if (!fs.existsSync(UPLOADS_DIR)) {
      fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    }
  } catch (err) {
    console.error('Could not initialize uploads directory:', err);
  }
  app.use('/uploads', express.static(UPLOADS_DIR, { fallthrough: true }));

  // ---------- PUBLIC RESTAURANT & MENU ROUTES ----------
  app.get('/api/bootstrap', optionalAuth, (req: AuthedRequest, res) => {
    const store = getStore();
    const wantsDraft = req.query.preview === 'draft' && req.auth?.role === 'admin';
    res.setHeader('Cache-Control', 'no-cache');
    res.json({
      settings: store.settings,
      categories: store.categories,
      menu: store.menu,
      tables: store.tables.filter((t) => t.active),
      activePromos: store.coupons.filter((c) => c.active),
      reviews: store.reviews.filter((r) => r.status === 'Approved'),
      cms: wantsDraft ? store.cmsDraft : store.cmsPublished,
      design: wantsDraft ? store.designDraft : store.designPublished,
      configVersion: store.configVersion,
      timeSlots: TIME_SLOTS,
    });
  });

  app.get('/api/menu', (_req, res) => {
    const store = getStore();
    res.json({
      categories: store.categories,
      menu: store.menu,
    });
  });

  app.post('/api/coupons/validate', (req, res) => {
    const store = getStore();
    const code = typeof req.body?.code === 'string' ? req.body.code.trim().toUpperCase() : '';
    const subtotal = Number(req.body?.subtotal ?? 0);
    if (!code) {
      res.status(400).json({ error: 'Please enter a coupon code.' });
      return;
    }
    const found = store.coupons.find((c) => c.code.toUpperCase() === code);
    const result = evaluateCoupon(found, subtotal);
    if (!result.valid || !found) {
      res.status(400).json({ error: result.error ?? 'Invalid coupon code.' });
      return;
    }
    res.json({
      code: found.code,
      title: found.title,
      type: found.type,
      value: found.value,
      discount: result.discount,
    });
  });

  // ---------- ORDER CREATION (AUTHORITATIVE SERVER PRICING) ----------
  app.post('/api/orders', optionalAuth, (req: AuthedRequest, res) => {
    const store = getStore();
    const body = req.body ?? {};
    const customerName = String(body.customerName ?? '').trim();
    const customerEmail = String(body.customerEmail ?? '').trim().toLowerCase();
    const customerPhone = String(body.customerPhone ?? '').trim();
    const fulfillment = body.fulfillment === 'pickup' ? 'pickup' : 'delivery';
    const address = String(body.address ?? '').trim();
    const deliveryNotes = String(body.deliveryNotes ?? '').trim().slice(0, 300);
    const paymentMethod =
      body.paymentMethod === 'pay_at_pickup' || body.paymentMethod === 'cash_on_delivery'
        ? body.paymentMethod
        : 'card_sandbox';
    const couponCode =
      typeof body.couponCode === 'string' && body.couponCode.trim()
        ? body.couponCode.trim().toUpperCase()
        : undefined;
    const rawItems = Array.isArray(body.items) ? body.items : [];

    if (customerName.length < 2) {
      res.status(400).json({ error: 'Please provide your full name.' });
      return;
    }
    if (!isValidEmail(customerEmail)) {
      res.status(400).json({ error: 'Please provide a valid email address.' });
      return;
    }
    if (customerPhone.length < 7) {
      res.status(400).json({ error: 'Please provide a reachable phone number.' });
      return;
    }
    if (fulfillment === 'delivery' && address.length < 6) {
      res.status(400).json({ error: 'Please enter a delivery address.' });
      return;
    }
    if (rawItems.length === 0) {
      res.status(400).json({ error: 'Your order bag is empty.' });
      return;
    }

    const orderItems: OrderItem[] = [];
    for (const raw of rawItems) {
      const dishId = String(raw?.dishId ?? '');
      const quantity = Math.max(1, Math.min(25, Math.floor(Number(raw?.quantity ?? 1))));
      const dish = store.menu.find((d) => d.id === dishId);
      if (!dish || !dish.available) {
        res.status(400).json({ error: 'One or more dishes in your bag are currently unavailable.' });
        return;
      }

      const rawSelections = Array.isArray(raw?.selections) ? raw.selections : [];
      const validatedSelections: CartSelection[] = [];
      let deltaSum = 0;

      for (const sel of rawSelections) {
        const group = dish.optionGroups.find((g) => g.id === String(sel?.groupId ?? ''));
        if (!group) continue;
        const opt = group.options.find((o) => o.id === String(sel?.optionId ?? ''));
        if (!opt) continue;
        deltaSum += opt.priceDelta;
        validatedSelections.push({
          groupId: group.id,
          groupName: group.name,
          optionId: opt.id,
          label: opt.label,
          priceDelta: opt.priceDelta,
        });
      }

      const unitPrice = roundMoney(dish.price + deltaSum);
      orderItems.push({
        dishId: dish.id,
        name: dish.name,
        category: dish.category,
        unitPrice,
        unitCost: dish.costPrice,
        quantity,
        selections: validatedSelections,
        note: typeof raw?.note === 'string' ? raw.note.trim().slice(0, 180) : undefined,
        lineTotal: roundMoney(unitPrice * quantity),
      });
    }

    const subtotal = roundMoney(orderItems.reduce((sum, i) => sum + i.lineTotal, 0));
    let discount = 0;
    let appliedCoupon: Coupon | undefined;
    if (couponCode) {
      const found = store.coupons.find((c) => c.code.toUpperCase() === couponCode);
      const result = evaluateCoupon(found, subtotal);
      if (!result.valid || !found) {
        res.status(400).json({ error: result.error ?? 'Coupon could not be applied.' });
        return;
      }
      discount = result.discount;
      appliedCoupon = found;
    }

    const taxable = Math.max(0, subtotal - discount);
    const tax = roundMoney(taxable * store.settings.taxRate);
    const deliveryFee =
      fulfillment === 'delivery' && subtotal < store.settings.freeDeliveryThreshold
        ? store.settings.deliveryFee
        : 0;
    const total = roundMoney(taxable + tax + deliveryFee);

    const nextSeq = 2600 + store.orders.length + 1;
    const nowIso = new Date().toISOString();
    const order: Order = {
      id: `ord-${crypto.randomUUID().slice(0, 8)}`,
      orderNumber: `QS-${nextSeq}`,
      userId: req.auth?.role === 'customer' ? req.auth.sub : undefined,
      customerName,
      customerEmail,
      customerPhone,
      fulfillment,
      address: fulfillment === 'delivery' ? address : undefined,
      deliveryNotes: deliveryNotes || undefined,
      items: orderItems,
      subtotal,
      discount,
      couponCode: appliedCoupon?.code,
      tax,
      deliveryFee,
      total,
      paymentMethod,
      paymentStatus: paymentMethod === 'card_sandbox' ? 'Paid' : 'Due on Arrival',
      status: 'Pending',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    store.orders.unshift(order);
    if (appliedCoupon) {
      appliedCoupon.usedCount += 1;
    }
    pushNotification(store, {
      type: 'order',
      severity: 'info',
      title: `New order ${order.orderNumber}`,
      message: `${order.customerName} · ${order.items.length} items · $${order.total.toFixed(2)} (${order.fulfillment})`,
      targetModule: 'ops-live',
    });
    if (req.auth?.role === 'customer') {
      const cust = store.users.find((u) => u.id === req.auth!.sub);
      if (cust && store.loyaltyConfig.enabled) {
        cust.loyaltyPoints = (cust.loyaltyPoints ?? 0) + Math.floor(order.total * store.loyaltyConfig.pointsPerDollar);
      }
    }
    saveStore(store);

    res.status(201).json({ order });
  });

  // ---------- RESERVATIONS ----------
  app.get('/api/reservations/availability', (req, res) => {
    const store = getStore();
    const date = String(req.query.date ?? new Date().toISOString().slice(0, 10));
    const guests = Math.max(1, Math.min(12, Number(req.query.guests ?? 2)));

    const suitableTables = store.tables.filter((t) => t.active && t.capacity >= guests);
    const booked = store.reservations.filter(
      (r) => r.date === date && r.status !== 'Cancelled'
    );

    const slots = TIME_SLOTS.map((timeSlot) => {
      const takenIds = new Set(
        booked.filter((r) => r.timeSlot === timeSlot && r.tableId).map((r) => r.tableId as string)
      );
      const openTables = suitableTables.filter((t) => !takenIds.has(t.id));
      return {
        timeSlot,
        available: openTables.length > 0,
        openCount: openTables.length,
        zones: Array.from(new Set(openTables.map((t) => t.zone))),
      };
    });

    res.json({ date, guests, slots });
  });

  app.post('/api/reservations', optionalAuth, (req: AuthedRequest, res) => {
    const store = getStore();
    const body = req.body ?? {};
    const guestName = String(body.guestName ?? '').trim();
    const guestEmail = String(body.guestEmail ?? '').trim().toLowerCase();
    const guestPhone = String(body.guestPhone ?? '').trim();
    const date = String(body.date ?? '').trim();
    const timeSlot = String(body.timeSlot ?? '').trim();
    const guests = Math.max(1, Math.min(10, Math.floor(Number(body.guests ?? 2))));
    const seatingPreference = String(body.seatingPreference ?? 'Main Salon').trim();
    const specialRequests = String(body.specialRequests ?? '').trim().slice(0, 350);

    if (guestName.length < 2) {
      res.status(400).json({ error: 'Please provide the guest name.' });
      return;
    }
    if (!isValidEmail(guestEmail)) {
      res.status(400).json({ error: 'Please provide a valid email address.' });
      return;
    }
    if (guestPhone.length < 7) {
      res.status(400).json({ error: 'Please provide a contact phone number.' });
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      res.status(400).json({ error: 'Please choose a valid reservation date.' });
      return;
    }
    if (!TIME_SLOTS.includes(timeSlot)) {
      res.status(400).json({ error: 'Please choose an available seating time.' });
      return;
    }

    const takenIds = new Set(
      store.reservations
        .filter((r) => r.date === date && r.timeSlot === timeSlot && r.status !== 'Cancelled' && r.tableId)
        .map((r) => r.tableId as string)
    );

    const candidateTables = store.tables
      .filter((t) => t.active && t.capacity >= guests && !takenIds.has(t.id))
      .sort((a, b) => a.capacity - b.capacity);

    const assignedTable =
      candidateTables.find((t) => t.zone === seatingPreference) ?? candidateTables[0];

    if (!assignedTable) {
      res.status(409).json({
        error: `No tables remain open at ${timeSlot} for ${guests} guests. Please select another time.`,
      });
      return;
    }

    const confirmationCode = `RSV-${Math.floor(1000 + Math.random() * 9000)}`;
    const reservation: Reservation = {
      id: `rsv-${crypto.randomUUID().slice(0, 8)}`,
      confirmationCode,
      userId: req.auth?.role === 'customer' ? req.auth.sub : undefined,
      guestName,
      guestEmail,
      guestPhone,
      date,
      timeSlot,
      guests,
      seatingPreference: assignedTable.zone,
      tableId: assignedTable.id,
      tableLabel: assignedTable.label,
      specialRequests: specialRequests || undefined,
      status: 'Confirmed',
      createdAt: new Date().toISOString(),
    };

    store.reservations.unshift(reservation);
    pushNotification(store, {
      type: 'reservation',
      severity: 'info',
      title: `Reservation ${reservation.confirmationCode}`,
      message: `${reservation.guestName} · ${reservation.guests} guests on ${reservation.date} at ${reservation.timeSlot}`,
      targetModule: 'ops-reservations',
    });
    saveStore(store);
    res.status(201).json({ reservation });
  });

  // ---------- CUSTOMER AUTH & ACCOUNT ----------
  app.post('/api/auth/register', (req, res) => {
    const store = getStore();
    const name = String(req.body?.name ?? '').trim();
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const phone = String(req.body?.phone ?? '').trim();
    const password = String(req.body?.password ?? '');

    if (name.length < 2) {
      res.status(400).json({ error: 'Please enter your full name.' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters long.' });
      return;
    }
    if (store.users.some((u) => u.email.toLowerCase() === email)) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const newUser: StoredUser = {
      id: `usr-${crypto.randomUUID().slice(0, 8)}`,
      name,
      email,
      phone,
      passwordHash: hashPassword(password),
      createdAt: new Date().toISOString(),
      active: true,
      favorites: [],
      addresses: [],
    };
    store.users.push(newUser);
    saveStore(store);

    const token = signToken({ sub: newUser.id, role: 'customer', email: newUser.email, name: newUser.name });
    res.status(201).json({ token, user: sanitizeUser(newUser, store.orders) });
  });

  app.post('/api/auth/login', (req, res) => {
    const store = getStore();
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');

    const user = store.users.find((u) => u.email.toLowerCase() === email);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    if (!user.active) {
      res.status(403).json({ error: 'This account has been deactivated. Contact concierge.' });
      return;
    }

    const token = signToken({ sub: user.id, role: 'customer', email: user.email, name: user.name });
    res.json({ token, user: sanitizeUser(user, store.orders) });
  });

  app.get('/api/account/summary', requireAuth, (req: AuthedRequest, res) => {
    if (req.auth?.role !== 'customer') {
      res.status(403).json({ error: 'Customer session required.' });
      return;
    }
    const store = getStore();
    const user = store.users.find((u) => u.id === req.auth!.sub);
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    const orders = store.orders.filter(
      (o) => o.userId === user.id || o.customerEmail.toLowerCase() === user.email.toLowerCase()
    );
    const reservations = store.reservations.filter(
      (r) => r.userId === user.id || r.guestEmail.toLowerCase() === user.email.toLowerCase()
    );
    res.json({
      user: sanitizeUser(user, store.orders),
      orders,
      reservations,
    });
  });

  app.patch('/api/account/profile', requireAuth, (req: AuthedRequest, res) => {
    if (req.auth?.role !== 'customer') {
      res.status(403).json({ error: 'Customer session required.' });
      return;
    }
    const store = getStore();
    const user = store.users.find((u) => u.id === req.auth!.sub);
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    if (typeof req.body?.name === 'string' && req.body.name.trim().length >= 2) {
      user.name = req.body.name.trim().slice(0, 80);
    }
    if (typeof req.body?.phone === 'string') {
      user.phone = req.body.phone.trim().slice(0, 30);
    }
    saveStore(store);
    res.json({ user: sanitizeUser(user, store.orders) });
  });

  app.post('/api/account/favorites/toggle', requireAuth, (req: AuthedRequest, res) => {
    if (req.auth?.role !== 'customer') {
      res.status(403).json({ error: 'Customer session required.' });
      return;
    }
    const store = getStore();
    const user = store.users.find((u) => u.id === req.auth!.sub);
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    const dishId = String(req.body?.dishId ?? '');
    if (!store.menu.some((d) => d.id === dishId)) {
      res.status(404).json({ error: 'Dish not found.' });
      return;
    }
    if (user.favorites.includes(dishId)) {
      user.favorites = user.favorites.filter((id) => id !== dishId);
    } else {
      user.favorites.push(dishId);
    }
    saveStore(store);
    res.json({ favorites: user.favorites });
  });

  app.post('/api/account/addresses', requireAuth, (req: AuthedRequest, res) => {
    if (req.auth?.role !== 'customer') {
      res.status(403).json({ error: 'Customer session required.' });
      return;
    }
    const store = getStore();
    const user = store.users.find((u) => u.id === req.auth!.sub);
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    const label = String(req.body?.label ?? 'Home').trim().slice(0, 30);
    const line1 = String(req.body?.line1 ?? '').trim().slice(0, 120);
    const city = String(req.body?.city ?? '').trim().slice(0, 60);
    const postalCode = String(req.body?.postalCode ?? '').trim().slice(0, 20);
    if (!line1 || !city) {
      res.status(400).json({ error: 'Street address and city are required.' });
      return;
    }
    user.addresses.push({
      id: `addr-${crypto.randomUUID().slice(0, 8)}`,
      label,
      line1,
      city,
      postalCode,
    });
    saveStore(store);
    res.status(201).json({ addresses: user.addresses });
  });

  app.delete('/api/account/addresses/:id', requireAuth, (req: AuthedRequest, res) => {
    if (req.auth?.role !== 'customer') {
      res.status(403).json({ error: 'Customer session required.' });
      return;
    }
    const store = getStore();
    const user = store.users.find((u) => u.id === req.auth!.sub);
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    user.addresses = user.addresses.filter((a) => a.id !== req.params.id);
    saveStore(store);
    res.json({ addresses: user.addresses });
  });

  // ---------- ADMIN AUTH (FIRST-RUN SETUP + ENV PASSCODE PRECEDENCE) ----------
  app.get('/api/admin/auth/status', (req, res) => {
    const store = getStore();
    const envPass = process.env.ADMIN_PASSCODE?.trim() ?? '';
    const usingEnvPasscode = envPass.length > 0;
    const configured = usingEnvPasscode || Boolean(store.adminConfig.passcodeHash);
    const token = extractBearer(req);
    const authenticated = Boolean(token && token.role === 'admin');
    res.json({ configured, usingEnvPasscode, authenticated });
  });

  app.post('/api/admin/auth/setup', (req, res) => {
    const store = getStore();
    const envPass = process.env.ADMIN_PASSCODE?.trim() ?? '';
    if (envPass.length > 0) {
      res.status(409).json({
        error: 'An administrator passcode is configured in environment settings. Please sign in.',
      });
      return;
    }
    if (store.adminConfig.passcodeHash) {
      res.status(409).json({
        error: 'Administrator password has already been claimed. Please sign in.',
      });
      return;
    }
    const password = String(req.body?.password ?? '');
    if (password.length < 8) {
      res.status(400).json({ error: 'Choose an administrator password of at least 8 characters.' });
      return;
    }
    store.adminConfig.passcodeHash = hashPassword(password);
    store.adminConfig.claimedAt = new Date().toISOString();
    saveStore(store);

    const token = signToken({
      sub: 'admin',
      role: 'admin',
      roleId: 'super_admin',
      roleName: 'Super Admin',
      permissions: ALL_PERMISSIONS,
      name: 'Director',
    });
    res.status(201).json({ token });
  });

  app.post('/api/admin/auth/login', (req, res) => {
    const store = getStore();
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');
    const envPass = process.env.ADMIN_PASSCODE?.trim() ?? '';

    // 1. Staff member email + password login
    if (email) {
      const staff = store.staffUsers.find((s) => s.email.toLowerCase() === email);
      if (!staff || !verifyPassword(password, staff.passwordHash)) {
        res.status(401).json({ error: 'Invalid staff email or password.' });
        return;
      }
      if (!staff.active) {
        res.status(403).json({ error: 'This staff account has been deactivated.' });
        return;
      }
      const role = store.roles.find((r) => r.id === staff.roleId);
      staff.lastLoginAt = new Date().toISOString();
      appendAudit(store, {
        actorName: staff.name,
        actorRole: role?.name ?? staff.roleId,
        action: 'SIGN_IN',
        module: 'Auth',
        summary: `Staff sign-in: ${staff.email}`,
      });
      saveStore(store);
      const token = signToken({
        sub: staff.id,
        role: 'admin',
        roleId: staff.roleId,
        roleName: role?.name ?? 'Staff',
        permissions: role?.permissions ?? [],
        email: staff.email,
        name: staff.name,
      });
      res.json({ token });
      return;
    }

    // 2. Super Admin passcode login (env override or claimed setup hash)
    let ok = false;
    if (envPass.length > 0) {
      ok = timingSafeStringMatch(password, envPass);
    } else if (store.adminConfig.passcodeHash) {
      ok = verifyPassword(password, store.adminConfig.passcodeHash);
    } else {
      res.status(409).json({
        error: 'No administrator password has been claimed yet. Complete first-time setup.',
      });
      return;
    }

    if (!ok) {
      res.status(401).json({ error: 'Incorrect administrator password.' });
      return;
    }

    const token = signToken({
      sub: 'admin',
      role: 'admin',
      roleId: 'super_admin',
      roleName: 'Super Admin',
      permissions: ALL_PERMISSIONS,
      name: 'Director',
    });
    res.json({ token });
  });

  // Mount enterprise routes (CMS, Design, RBAC, Inventory, Financials, Marketing, Analytics, Backup)
  registerEnterpriseAdminRoutes(app);

  // ---------- PROTECTED ADMIN ROUTES ----------
  app.get('/api/admin/analytics', requirePermission('analytics.view', 'finance.view'), (req, res) => {
    const range = typeof req.query.range === 'string' ? req.query.range : '7d';
    res.json(computeAnalytics(range));
  });

  app.get('/api/admin/overview', requireAdmin, (_req, res) => {
    const store = getStore();
    res.json({
      analytics: computeAnalytics('7d'),
      categories: store.categories,
      menu: store.menu,
      orders: [...store.orders].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      ),
      reservations: [...store.reservations].sort((a, b) => a.date.localeCompare(b.date)),
      tables: store.tables,
      coupons: store.coupons,
      users: store.users.map((u) => sanitizeUser(u, store.orders)),
      settings: store.settings,
    });
  });

  app.post('/api/admin/upload', requirePermission('menu.manage', 'cms.edit', 'design.manage'), (req, res) => {
    const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';
    const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!match) {
      res.status(400).json({ error: 'Only JPEG, PNG, or WebP images are supported.' });
      return;
    }
    const mime = match[1];
    const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
    const buf = Buffer.from(match[2], 'base64');
    if (buf.length > 2.5 * 1024 * 1024) {
      res.status(400).json({ error: 'Image must be smaller than 2.5 MB.' });
      return;
    }
    const filename = `dish-${crypto.randomUUID()}.${ext}`;
    const resolved = path.resolve(UPLOADS_DIR, filename);
    if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid upload destination.' });
      return;
    }
    if (!fs.existsSync(UPLOADS_DIR)) {
      fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    }
    fs.writeFileSync(resolved, buf);
    const store = getStore();
    const asset = {
      id: `med-${crypto.randomUUID().slice(0, 6)}`,
      filename,
      url: `/uploads/${filename}`,
      alt: typeof req.body?.alt === 'string' && req.body.alt.trim() ? req.body.alt.trim().slice(0, 120) : filename,
      category: typeof req.body?.category === 'string' && req.body.category.trim() ? req.body.category.trim().slice(0, 32) : 'Uploads',
      sizeBytes: buf.length,
      uploadedAt: new Date().toISOString(),
    };
    store.mediaLibrary.unshift(asset);
    saveStore(store);
    res.status(201).json({ url: `/uploads/${filename}`, asset });
  });

  app.post('/api/admin/menu', requirePermission('menu.manage'), (req, res) => {
    const store = getStore();
    const b = req.body ?? {};
    const name = String(b.name ?? '').trim();
    const category = String(b.category ?? '').trim();
    const price = Number(b.price);
    if (!name || !category || Number.isNaN(price) || price <= 0) {
      res.status(400).json({ error: 'Dish name, category, and positive price are required.' });
      return;
    }
    const dish: Dish = {
      id: `dish-${crypto.randomUUID().slice(0, 8)}`,
      name: name.slice(0, 90),
      chineseName: String(b.chineseName ?? '特選佳餚').trim().slice(0, 20),
      category,
      description: String(b.description ?? '').trim().slice(0, 400),
      ingredients: Array.isArray(b.ingredients)
        ? b.ingredients.map((i: unknown) => String(i).trim()).filter(Boolean).slice(0, 12)
        : String(b.ingredients ?? '')
            .split(',')
            .map((i) => i.trim())
            .filter(Boolean)
            .slice(0, 12),
      price: roundMoney(price),
      costPrice: b.costPrice ? roundMoney(Number(b.costPrice)) : roundMoney(price * 0.31),
      compareAtPrice: b.compareAtPrice ? roundMoney(Number(b.compareAtPrice)) : undefined,
      image: validateSafeImageUrl(b.image),
      visualTone: ['celadon', 'ink', 'clay', 'plum', 'jade', 'stone'].includes(b.visualTone)
        ? b.visualTone
        : 'celadon',
      spiceLevel: ([0, 1, 2, 3].includes(Number(b.spiceLevel)) ? Number(b.spiceLevel) : 0) as
        | 0
        | 1
        | 2
        | 3,
      dietary: Array.isArray(b.dietary)
        ? b.dietary.map((d: unknown) => String(d).trim()).filter(Boolean)
        : [],
      popular: Boolean(b.popular),
      chefSpecial: Boolean(b.chefSpecial),
      seasonal: Boolean(b.seasonal),
      featured: Boolean(b.featured),
      available: b.available !== false,
      prepMinutes: Math.max(3, Math.min(90, Number(b.prepMinutes ?? 15))),
      servingPeriod:
        Array.isArray(b.servingPeriod) && b.servingPeriod.length > 0
          ? b.servingPeriod
          : ['afternoon', 'evening', 'night'],
      optionGroups: Array.isArray(b.optionGroups) ? b.optionGroups : [],
    };
    if (!store.categories.includes(category)) {
      store.categories.push(category);
    }
    store.menu.unshift(dish);
    bumpConfigVersion(store);
    saveStore(store);
    res.status(201).json({ dish });
  });

  app.put('/api/admin/menu/:id', requirePermission('menu.manage', 'inventory.manage'), (req, res) => {
    const store = getStore();
    const idx = store.menu.findIndex((d) => d.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Dish not found.' });
      return;
    }
    const existing = store.menu[idx];
    const b = req.body ?? {};
    const updated: Dish = {
      ...existing,
      name: typeof b.name === 'string' && b.name.trim() ? b.name.trim().slice(0, 90) : existing.name,
      chineseName:
        typeof b.chineseName === 'string' ? b.chineseName.trim().slice(0, 20) : existing.chineseName,
      category: typeof b.category === 'string' && b.category.trim() ? b.category.trim() : existing.category,
      description: typeof b.description === 'string' ? b.description.trim().slice(0, 400) : existing.description,
      ingredients: Array.isArray(b.ingredients)
        ? b.ingredients.map((i: unknown) => String(i).trim()).filter(Boolean)
        : typeof b.ingredients === 'string'
        ? b.ingredients.split(',').map((i: string) => i.trim()).filter(Boolean)
        : existing.ingredients,
      price: typeof b.price === 'number' && b.price > 0 ? roundMoney(b.price) : existing.price,
      costPrice: typeof b.costPrice === 'number' && b.costPrice >= 0 ? roundMoney(b.costPrice) : existing.costPrice,
      compareAtPrice:
        b.compareAtPrice === null || b.compareAtPrice === ''
          ? undefined
          : typeof b.compareAtPrice === 'number' && b.compareAtPrice > 0
          ? roundMoney(b.compareAtPrice)
          : existing.compareAtPrice,
      image: b.image === null || b.image === '' ? undefined : validateSafeImageUrl(b.image) ?? existing.image,
      visualTone: ['celadon', 'ink', 'clay', 'plum', 'jade', 'stone'].includes(b.visualTone)
        ? b.visualTone
        : existing.visualTone,
      spiceLevel: ([0, 1, 2, 3].includes(Number(b.spiceLevel))
        ? Number(b.spiceLevel)
        : existing.spiceLevel) as 0 | 1 | 2 | 3,
      dietary: Array.isArray(b.dietary) ? b.dietary.map((d: unknown) => String(d)) : existing.dietary,
      popular: typeof b.popular === 'boolean' ? b.popular : existing.popular,
      chefSpecial: typeof b.chefSpecial === 'boolean' ? b.chefSpecial : existing.chefSpecial,
      seasonal: typeof b.seasonal === 'boolean' ? b.seasonal : existing.seasonal,
      featured: typeof b.featured === 'boolean' ? b.featured : existing.featured,
      available: typeof b.available === 'boolean' ? b.available : existing.available,
      prepMinutes:
        typeof b.prepMinutes === 'number'
          ? Math.max(3, Math.min(90, b.prepMinutes))
          : existing.prepMinutes,
    };
    store.menu[idx] = updated;
    saveStore(store);
    res.json({ dish: updated });
  });

  app.delete('/api/admin/menu/:id', requirePermission('menu.manage'), (req, res) => {
    const store = getStore();
    const before = store.menu.length;
    store.menu = store.menu.filter((d) => d.id !== req.params.id);
    if (store.menu.length === before) {
      res.status(404).json({ error: 'Dish not found.' });
      return;
    }
    saveStore(store);
    res.json({ deleted: true });
  });

  app.patch('/api/admin/orders/:id/status', requirePermission('orders.manage', 'kitchen.manage'), (req, res) => {
    const store = getStore();
    const order = store.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    const status = String(req.body?.status ?? '') as OrderStatus;
    if (!VALID_ORDER_STATUSES.includes(status)) {
      res.status(400).json({ error: 'Invalid order status.' });
      return;
    }
    order.status = status;
    order.updatedAt = new Date().toISOString();
    if (status === 'Completed') {
      order.completedAt = order.updatedAt;
      if (order.paymentStatus === 'Due on Arrival') order.paymentStatus = 'Paid';
    }
    if (status === 'Cancelled') {
      pushNotification(store, {
        type: 'cancel',
        severity: 'warning',
        title: `Order cancelled: ${order.orderNumber}`,
        message: `${order.customerName} · $${order.total.toFixed(2)}`,
        targetModule: 'ops-orders',
      });
    }
    saveStore(store);
    res.json({ order });
  });

  app.patch('/api/admin/reservations/:id', requirePermission('tables.manage', 'orders.manage'), (req, res) => {
    const store = getStore();
    const reservation = store.reservations.find((r) => r.id === req.params.id);
    if (!reservation) {
      res.status(404).json({ error: 'Reservation not found.' });
      return;
    }
    if (req.body?.status) {
      const st = String(req.body.status) as ReservationStatus;
      if (!VALID_RESERVATION_STATUSES.includes(st)) {
        res.status(400).json({ error: 'Invalid reservation status.' });
        return;
      }
      reservation.status = st;
    }
    if (req.body?.tableId) {
      const tbl = store.tables.find((t) => t.id === String(req.body.tableId));
      if (tbl) {
        reservation.tableId = tbl.id;
        reservation.tableLabel = tbl.label;
        reservation.seatingPreference = tbl.zone;
      }
    }
    saveStore(store);
    res.json({ reservation });
  });

  app.patch('/api/admin/users/:id/status', requirePermission('customers.manage'), (req, res) => {
    const store = getStore();
    const user = store.users.find((u) => u.id === req.params.id);
    if (!user) {
      res.status(404).json({ error: 'Customer not found.' });
      return;
    }
    user.active = Boolean(req.body?.active);
    saveStore(store);
    res.json({ user: sanitizeUser(user, store.orders) });
  });

  app.post('/api/admin/coupons', requirePermission('marketing.manage'), (req, res) => {
    const store = getStore();
    const b = req.body ?? {};
    const code = String(b.code ?? '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (code.length < 3) {
      res.status(400).json({ error: 'Coupon code must be at least 3 alphanumeric characters.' });
      return;
    }
    if (store.coupons.some((c) => c.code === code)) {
      res.status(409).json({ error: 'A coupon with this code already exists.' });
      return;
    }
    const coupon: Coupon = {
      id: `cpn-${crypto.randomUUID().slice(0, 8)}`,
      code,
      title: String(b.title ?? code).trim().slice(0, 60),
      description: String(b.description ?? '').trim().slice(0, 180),
      type: b.type === 'fixed' ? 'fixed' : 'percent',
      value: Math.max(1, Number(b.value ?? 10)),
      minOrder: Math.max(0, Number(b.minOrder ?? 0)),
      maxDiscount: b.maxDiscount ? Number(b.maxDiscount) : undefined,
      active: b.active !== false,
      usedCount: 0,
      expiresAt: String(b.expiresAt ?? '2027-12-31'),
    };
    store.coupons.unshift(coupon);
    saveStore(store);
    res.status(201).json({ coupon });
  });

  app.patch('/api/admin/coupons/:id', requirePermission('marketing.manage'), (req, res) => {
    const store = getStore();
    const coupon = store.coupons.find((c) => c.id === req.params.id);
    if (!coupon) {
      res.status(404).json({ error: 'Coupon not found.' });
      return;
    }
    if (typeof req.body?.active === 'boolean') {
      coupon.active = req.body.active;
    }
    if (typeof req.body?.title === 'string' && req.body.title.trim()) {
      coupon.title = req.body.title.trim().slice(0, 60);
    }
    if (typeof req.body?.value === 'number' && req.body.value > 0) {
      coupon.value = req.body.value;
    }
    saveStore(store);
    res.json({ coupon });
  });

  app.delete('/api/admin/coupons/:id', requirePermission('marketing.manage'), (req, res) => {
    const store = getStore();
    store.coupons = store.coupons.filter((c) => c.id !== req.params.id);
    saveStore(store);
    res.json({ deleted: true });
  });

  app.put('/api/admin/settings', requirePermission('settings.manage'), (req, res) => {
    const store = getStore();
    const b = req.body as Partial<RestaurantSettings>;
    if (typeof b.name === 'string' && b.name.trim()) store.settings.name = b.name.trim().slice(0, 60);
    if (typeof b.chineseName === 'string') store.settings.chineseName = b.chineseName.trim().slice(0, 12);
    if (typeof b.tagline === 'string') store.settings.tagline = b.tagline.trim().slice(0, 140);
    if (typeof b.phone === 'string') store.settings.phone = b.phone.trim().slice(0, 40);
    if (typeof b.email === 'string') store.settings.email = b.email.trim().slice(0, 80);
    if (typeof b.address === 'string') store.settings.address = b.address.trim().slice(0, 160);
    if (typeof b.currencySymbol === 'string' && b.currencySymbol.trim()) {
      store.settings.currencySymbol = b.currencySymbol.trim().slice(0, 4);
    }
    if (typeof b.taxRate === 'number' && b.taxRate >= 0 && b.taxRate <= 0.3) {
      store.settings.taxRate = b.taxRate;
    }
    if (typeof b.deliveryFee === 'number' && b.deliveryFee >= 0 && b.deliveryFee <= 100) {
      store.settings.deliveryFee = roundMoney(b.deliveryFee);
    }
    if (typeof b.freeDeliveryThreshold === 'number' && b.freeDeliveryThreshold >= 0) {
      store.settings.freeDeliveryThreshold = roundMoney(b.freeDeliveryThreshold);
    }
    if (typeof b.deliveryRadiusKm === 'number' && b.deliveryRadiusKm >= 1 && b.deliveryRadiusKm <= 100) {
      store.settings.deliveryRadiusKm = roundMoney(b.deliveryRadiusKm);
    }
    if (typeof b.avgPrepMinutes === 'number' && b.avgPrepMinutes >= 5 && b.avgPrepMinutes <= 180) {
      store.settings.avgPrepMinutes = Math.round(b.avgPrepMinutes);
    }
    if (typeof b.minDeliveryOrder === 'number' && b.minDeliveryOrder >= 0 && b.minDeliveryOrder <= 500) {
      store.settings.minDeliveryOrder = roundMoney(b.minDeliveryOrder);
    }
    if (b.paymentMethods && typeof b.paymentMethods === 'object') {
      store.settings.paymentMethods = {
        cardOnline: Boolean(b.paymentMethods.cardOnline),
        payAtPickup: Boolean(b.paymentMethods.payAtPickup),
        cashOnDelivery: Boolean(b.paymentMethods.cashOnDelivery),
      };
    }
    if (b.notificationPrefs && typeof b.notificationPrefs === 'object') {
      store.settings.notificationPrefs = {
        newOrders: Boolean(b.notificationPrefs.newOrders),
        cancelledOrders: Boolean(b.notificationPrefs.cancelledOrders),
        newReservations: Boolean(b.notificationPrefs.newReservations),
        lowStock: Boolean(b.notificationPrefs.lowStock),
        newReviews: Boolean(b.notificationPrefs.newReviews),
        refundRequests: Boolean(b.notificationPrefs.refundRequests),
      };
    }
    if (b.securitySettings && typeof b.securitySettings === 'object') {
      store.settings.securitySettings = {
        sessionTimeoutHours: Math.max(1, Math.min(72, Math.round(Number(b.securitySettings.sessionTimeoutHours ?? 12)))),
        requireStrongPasswords: Boolean(b.securitySettings.requireStrongPasswords),
        auditRetentionDays: Math.max(7, Math.min(3650, Math.round(Number(b.securitySettings.auditRetentionDays ?? 90)))),
      };
    }
    if (b.hours) {
      store.settings.hours = { ...store.settings.hours, ...b.hours };
    }
    if (b.banner) {
      store.settings.banner = {
        enabled: Boolean(b.banner.enabled),
        headline: String(b.banner.headline ?? '').trim().slice(0, 120),
        detail: String(b.banner.detail ?? '').trim().slice(0, 180),
        couponCode: b.banner.couponCode ? String(b.banner.couponCode).trim().toUpperCase() : undefined,
      };
    }
    bumpConfigVersion(store);
    saveStore(store);
    res.json({ settings: store.settings });
  });

  return app;
}

export const app = createApp();

export async function startServer() {
  // ---------- VITE DEV MIDDLEWARE / STATIC PROD ----------
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'API route not found.' });
        return;
      }
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Qīng Shī server listening on http://localhost:${PORT}`);
  });
}

const isMainModule =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  Boolean(process.argv[1]) &&
  (process.argv[1].endsWith('server.ts') || process.argv[1].endsWith('server.js'));

if (!IS_VERCEL && isMainModule) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}

export default app;
