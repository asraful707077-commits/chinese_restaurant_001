// server.ts
import "dotenv/config";
import crypto4 from "node:crypto";
import fs2 from "node:fs";
import os2 from "node:os";
import path2 from "node:path";
import express from "express";

// server/adminRoutes.ts
import crypto3 from "node:crypto";

// server/analytics.ts
function roundMoney(n) {
  return Math.round(n * 100) / 100;
}
function getDateWindow(range, startParam, endParam) {
  const now = /* @__PURE__ */ new Date();
  const end = new Date(now);
  end.setHours(23, 59, 59, 999);
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  if (range === "custom" && startParam && endParam) {
    const s = /* @__PURE__ */ new Date(`${startParam}T00:00:00`);
    const e = /* @__PURE__ */ new Date(`${endParam}T23:59:59`);
    if (!Number.isNaN(s.getTime()) && !Number.isNaN(e.getTime()) && s <= e) {
      return { start: s, end: e, days: Math.max(1, Math.round((e.getTime() - s.getTime()) / 864e5)) };
    }
  }
  switch (range) {
    case "today":
      return { start, end, days: 1 };
    case "yesterday": {
      start.setDate(start.getDate() - 1);
      end.setDate(end.getDate() - 1);
      return { start, end, days: 1 };
    }
    case "7d":
      start.setDate(start.getDate() - 6);
      return { start, end, days: 7 };
    case "30d":
      start.setDate(start.getDate() - 29);
      return { start, end, days: 30 };
    case "90d":
      start.setDate(start.getDate() - 89);
      return { start, end, days: 90 };
    case "year":
      start.setMonth(0, 1);
      return { start, end, days: Math.max(1, Math.round((end.getTime() - start.getTime()) / 864e5)) };
    default: {
      start.setFullYear(start.getFullYear() - 5);
      return { start, end, days: 365 };
    }
  }
}
function computeEnterpriseAnalytics(store, range, startParam, endParam) {
  const { start, end, days } = getDateWindow(range, startParam, endParam);
  const startMs = start.getTime();
  const endMs = end.getTime();
  const prevDuration = Math.max(864e5, endMs - startMs);
  const prevStartMs = startMs - prevDuration;
  const prevEndMs = startMs - 1;
  const filteredOrders = store.orders.filter((o) => {
    const t = new Date(o.createdAt).getTime();
    return t >= startMs && t <= endMs;
  });
  const prevOrders = store.orders.filter((o) => {
    const t = new Date(o.createdAt).getTime();
    return t >= prevStartMs && t <= prevEndMs && o.status !== "Cancelled";
  });
  const nonCancelled = filteredOrders.filter((o) => o.status !== "Cancelled");
  const revenue = roundMoney(nonCancelled.reduce((sum, o) => sum + o.total, 0));
  const prevRevenue = roundMoney(prevOrders.reduce((sum, o) => sum + o.total, 0));
  const revenueDeltaPct = prevRevenue > 0 ? roundMoney((revenue - prevRevenue) / prevRevenue * 100) : revenue > 0 ? 100 : 0;
  const ordersDeltaPct = prevOrders.length > 0 ? roundMoney((nonCancelled.length - prevOrders.length) / prevOrders.length * 100) : nonCancelled.length > 0 ? 100 : 0;
  const pendingOrders = filteredOrders.filter(
    (o) => ["Pending", "Preparing", "Ready", "Out for Delivery"].includes(o.status)
  ).length;
  const completedOrders = filteredOrders.filter((o) => o.status === "Completed").length;
  const cancelledOrders = filteredOrders.filter((o) => o.status === "Cancelled").length;
  const cancellationRatePct = filteredOrders.length > 0 ? roundMoney(cancelledOrders / filteredOrders.length * 100) : 0;
  const averageOrderValue = nonCancelled.length > 0 ? roundMoney(revenue / nonCancelled.length) : 0;
  const discountsTotal = roundMoney(nonCancelled.reduce((sum, o) => sum + (o.discount ?? 0), 0));
  const taxesTotal = roundMoney(nonCancelled.reduce((sum, o) => sum + (o.tax ?? 0), 0));
  const deliveryRevenue = roundMoney(nonCancelled.reduce((sum, o) => sum + (o.deliveryFee ?? 0), 0));
  const filteredExpenses = store.expenses.filter((e) => {
    const t = (/* @__PURE__ */ new Date(`${e.date}T12:00:00`)).getTime();
    return t >= startMs && t <= endMs;
  });
  const expensesTotal = roundMoney(filteredExpenses.reduce((sum, e) => sum + e.amount, 0));
  const filteredRefunds = store.refunds.filter((r) => {
    const t = new Date(r.createdAt).getTime();
    return t >= startMs && t <= endMs && (r.status === "Approved" || r.status === "Processed");
  });
  const refundsTotal = roundMoney(filteredRefunds.reduce((sum, r) => sum + r.amount, 0));
  const netRevenue = roundMoney(Math.max(0, revenue - refundsTotal - taxesTotal));
  let estimatedCogs = 0;
  let itemsWithCost = 0;
  let totalItemsCount = 0;
  for (const o of nonCancelled) {
    for (const item of o.items) {
      totalItemsCount += item.quantity;
      const dish = store.menu.find((d) => d.id === item.dishId);
      const unitCost = item.unitCost ?? dish?.costPrice;
      if (typeof unitCost === "number" && unitCost > 0) {
        estimatedCogs += unitCost * item.quantity;
        itemsWithCost += item.quantity;
      }
    }
  }
  estimatedCogs = roundMoney(estimatedCogs);
  const hasFullCostData = totalItemsCount > 0 && itemsWithCost === totalItemsCount;
  const estimatedProfit = roundMoney(netRevenue - estimatedCogs - expensesTotal);
  const orderCountByEmail = /* @__PURE__ */ new Map();
  const customerSpendMap = /* @__PURE__ */ new Map();
  for (const o of store.orders.filter((ord) => ord.status !== "Cancelled")) {
    const key = o.customerEmail.toLowerCase();
    orderCountByEmail.set(key, (orderCountByEmail.get(key) ?? 0) + 1);
  }
  const activeEmailSet = /* @__PURE__ */ new Set();
  for (const u of store.users) {
    if (u.active) activeEmailSet.add(u.email.toLowerCase());
  }
  for (const o of nonCancelled) {
    const key = o.customerEmail.toLowerCase();
    activeEmailSet.add(key);
    const curr = customerSpendMap.get(key) ?? {
      name: o.customerName,
      email: o.customerEmail,
      orders: 0,
      spent: 0
    };
    curr.orders += 1;
    curr.spent = roundMoney(curr.spent + o.total);
    customerSpendMap.set(key, curr);
  }
  let returningCustomers = 0;
  let newCustomers = 0;
  for (const email of customerSpendMap.keys()) {
    if ((orderCountByEmail.get(email) ?? 0) > 1) returningCustomers += 1;
    else newCustomers += 1;
  }
  const activeReservations = store.reservations.filter((r) => r.status !== "Cancelled");
  const activeTablesCount = Math.max(1, store.tables.filter((t) => t.active).length);
  const bookedTablesToday = new Set(
    activeReservations.filter((r) => r.date === (/* @__PURE__ */ new Date()).toISOString().slice(0, 10) && r.tableId).map((r) => r.tableId)
  ).size;
  const tableUtilizationPct = Math.min(100, Math.round(bookedTablesToday / activeTablesCount * 100));
  let prepTotal = 0;
  let prepCount = 0;
  for (const o of nonCancelled) {
    if (o.items.length === 0) continue;
    const maxDishPrep = o.items.reduce((mx, item) => {
      const dish = store.menu.find((d) => d.id === item.dishId);
      return Math.max(mx, dish?.prepMinutes ?? store.settings.avgPrepMinutes ?? 20);
    }, 0);
    prepTotal += maxDishPrep;
    prepCount += 1;
  }
  const avgPrepMinutes = prepCount > 0 ? Math.round(prepTotal / prepCount) : store.settings.avgPrepMinutes ?? 20;
  const trendBuckets = Math.min(days <= 1 ? 1 : days <= 14 ? days : days <= 45 ? 14 : 12, 14);
  const trendMap = /* @__PURE__ */ new Map();
  if (range === "year" || range === "all" || days > 45) {
    for (let i = 5; i >= 0; i--) {
      const d = /* @__PURE__ */ new Date();
      d.setMonth(d.getMonth() - i, 1);
      const key = d.toISOString().slice(0, 7);
      const label = d.toLocaleDateString("en-US", { month: "short", year: "2-digit" });
      trendMap.set(key, { label, revenue: 0, expenses: 0, profit: 0, orders: 0 });
    }
    for (const o of nonCancelled) {
      const bucket = trendMap.get(o.createdAt.slice(0, 7));
      if (bucket) {
        bucket.revenue = roundMoney(bucket.revenue + o.total);
        bucket.orders += 1;
      }
    }
    for (const e of filteredExpenses) {
      const bucket = trendMap.get(e.date.slice(0, 7));
      if (bucket) bucket.expenses = roundMoney(bucket.expenses + e.amount);
    }
  } else {
    const stepDays = Math.max(1, Math.ceil(days / Math.max(1, trendBuckets)));
    for (let i = trendBuckets - 1; i >= 0; i--) {
      const d = new Date(end);
      d.setDate(d.getDate() - i * stepDays);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
      trendMap.set(key, { label, revenue: 0, expenses: 0, profit: 0, orders: 0 });
    }
    for (const o of nonCancelled) {
      const key = o.createdAt.slice(0, 10);
      const bucket = trendMap.get(key);
      if (bucket) {
        bucket.revenue = roundMoney(bucket.revenue + o.total);
        bucket.orders += 1;
      }
    }
    for (const e of filteredExpenses) {
      const bucket = trendMap.get(e.date);
      if (bucket) bucket.expenses = roundMoney(bucket.expenses + e.amount);
    }
  }
  const revenueTrend = Array.from(trendMap.values()).map((b) => ({
    ...b,
    profit: roundMoney(b.revenue - b.expenses)
  }));
  const catMap = /* @__PURE__ */ new Map();
  const dishMap = /* @__PURE__ */ new Map();
  const comboMap = /* @__PURE__ */ new Map();
  const paymentMap = /* @__PURE__ */ new Map();
  const fulfillMap = /* @__PURE__ */ new Map();
  const hourMap = /* @__PURE__ */ new Map();
  const weekdayMap = /* @__PURE__ */ new Map();
  for (const o of nonCancelled) {
    const pmLabel = o.paymentMethod === "card_sandbox" ? "Online Card" : o.paymentMethod === "pay_at_pickup" ? "Pay at Pickup" : "Cash on Delivery";
    const pm = paymentMap.get(pmLabel) ?? { method: pmLabel, revenue: 0, count: 0 };
    pm.revenue = roundMoney(pm.revenue + o.total);
    pm.count += 1;
    paymentMap.set(pmLabel, pm);
    const ffLabel = o.fulfillment === "delivery" ? "Delivery" : "Pickup";
    const ff = fulfillMap.get(ffLabel) ?? { type: ffLabel, revenue: 0, count: 0 };
    ff.revenue = roundMoney(ff.revenue + o.total);
    ff.count += 1;
    fulfillMap.set(ffLabel, ff);
    const dt = new Date(o.createdAt);
    const hr = dt.getHours();
    const hb = hourMap.get(hr) ?? { orders: 0, revenue: 0 };
    hb.orders += 1;
    hb.revenue = roundMoney(hb.revenue + o.total);
    hourMap.set(hr, hb);
    const wd = dt.getDay();
    const wb = weekdayMap.get(wd) ?? { orders: 0, revenue: 0 };
    wb.orders += 1;
    wb.revenue = roundMoney(wb.revenue + o.total);
    weekdayMap.set(wd, wb);
    const dishNames = Array.from(new Set(o.items.map((i) => i.name))).sort();
    for (let i = 0; i < dishNames.length; i++) {
      for (let j = i + 1; j < dishNames.length; j++) {
        const pair = `${dishNames[i]} + ${dishNames[j]}`;
        comboMap.set(pair, (comboMap.get(pair) ?? 0) + 1);
      }
    }
    for (const item of o.items) {
      const dish = store.menu.find((d) => d.id === item.dishId);
      const itemCost = roundMoney((item.unitCost ?? dish?.costPrice ?? 0) * item.quantity);
      const cat = catMap.get(item.category) ?? { category: item.category, revenue: 0, count: 0, cost: 0 };
      cat.revenue = roundMoney(cat.revenue + item.lineTotal);
      cat.cost = roundMoney(cat.cost + itemCost);
      cat.count += item.quantity;
      catMap.set(item.category, cat);
      const dEntry = dishMap.get(item.dishId) ?? {
        dishId: item.dishId,
        name: item.name,
        category: item.category,
        units: 0,
        revenue: 0,
        cost: 0
      };
      dEntry.units += item.quantity;
      dEntry.revenue = roundMoney(dEntry.revenue + item.lineTotal);
      dEntry.cost = roundMoney(dEntry.cost + itemCost);
      dishMap.set(item.dishId, dEntry);
    }
  }
  const statusMap = /* @__PURE__ */ new Map();
  for (const o of filteredOrders) {
    statusMap.set(o.status, (statusMap.get(o.status) ?? 0) + 1);
  }
  const allDishesStats = store.menu.map((d) => {
    const sold = dishMap.get(d.id);
    return {
      dishId: d.id,
      name: d.name,
      category: d.category,
      units: sold?.units ?? 0,
      revenue: sold?.revenue ?? 0
    };
  });
  const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  return {
    range,
    startDate: start.toISOString().slice(0, 10),
    endDate: end.toISOString().slice(0, 10),
    summary: {
      revenue,
      netRevenue,
      revenueDeltaPct,
      totalOrders: filteredOrders.length,
      ordersDeltaPct,
      pendingOrders,
      completedOrders,
      cancelledOrders,
      activeCustomers: activeEmailSet.size,
      newCustomers,
      returningCustomers,
      reservationsCount: activeReservations.length,
      tableUtilizationPct,
      averageOrderValue,
      avgPrepMinutes,
      cancellationRatePct,
      expensesTotal,
      refundsTotal,
      discountsTotal,
      taxesTotal,
      deliveryRevenue,
      estimatedCogs,
      estimatedProfit,
      hasFullCostData
    },
    revenueTrend,
    categoryBreakdown: Array.from(catMap.values()).map((c) => ({
      ...c,
      marginPct: c.revenue > 0 ? roundMoney((c.revenue - c.cost) / c.revenue * 100) : 0
    })).sort((a, b) => b.revenue - a.revenue),
    statusDistribution: Array.from(statusMap.entries()).map(([status, count]) => ({ status, count })),
    paymentDistribution: Array.from(paymentMap.values()).sort((a, b) => b.revenue - a.revenue),
    fulfillmentDistribution: Array.from(fulfillMap.values()),
    peakHours: Array.from(hourMap.entries()).sort((a, b) => a[0] - b[0]).map(([h, v]) => ({
      hour: `${h === 0 ? 12 : h > 12 ? h - 12 : h}${h < 12 ? "a" : "p"}`,
      orders: v.orders,
      revenue: v.revenue
    })),
    weekdayDistribution: WEEKDAYS.map((day, idx) => ({
      day,
      orders: weekdayMap.get(idx)?.orders ?? 0,
      revenue: weekdayMap.get(idx)?.revenue ?? 0
    })),
    bestSellers: Array.from(dishMap.values()).map((d) => ({ ...d, profit: roundMoney(d.revenue - d.cost) })).sort((a, b) => b.revenue - a.revenue).slice(0, 10),
    leastSellers: allDishesStats.sort((a, b) => a.units - b.units).slice(0, 8),
    popularCombos: Array.from(comboMap.entries()).map(([pair, count]) => ({ pair, count })).sort((a, b) => b.count - a.count).slice(0, 6),
    topCustomers: Array.from(customerSpendMap.values()).map((c) => ({ ...c, avgOrder: c.orders > 0 ? roundMoney(c.spent / c.orders) : 0 })).sort((a, b) => b.spent - a.spent).slice(0, 10),
    recentOrders: [...store.orders].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, 8)
  };
}

// server/auth.ts
import crypto from "node:crypto";
var SESSION_SECRET = process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16 ? process.env.SESSION_SECRET.trim() : crypto.randomBytes(32).toString("hex");
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}
function verifyPassword(password, storedHash) {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  try {
    const keyBuf = Buffer.from(keyHex, "hex");
    const derivedBuf = crypto.scryptSync(password, salt, keyBuf.length);
    return crypto.timingSafeEqual(keyBuf, derivedBuf);
  } catch {
    return false;
  }
}
function timingSafeStringMatch(a, b) {
  const hashA = crypto.createHash("sha256").update(a).digest();
  const hashB = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}
function signToken(payload, ttlSeconds = 60 * 60 * 24 * 7) {
  const full = {
    ...payload,
    exp: Math.floor(Date.now() / 1e3) + ttlSeconds
  };
  const body = Buffer.from(JSON.stringify(full)).toString("base64url");
  const sig = crypto.createHmac("sha256", SESSION_SECRET).update(body).digest("base64url");
  return `${body}.${sig}`;
}
function verifyToken(token) {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  if (!body || !sig) return null;
  const expected = crypto.createHmac("sha256", SESSION_SECRET).update(body).digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(body, "base64url").toString("utf-8"));
    if (!parsed || typeof parsed.exp !== "number" || parsed.exp < Math.floor(Date.now() / 1e3)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}
function extractBearer(req) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) return null;
  const token = header.slice(7).trim();
  if (!token) return null;
  return verifyToken(token);
}
function hasPermission(payload, perm) {
  if (!payload || payload.role !== "admin") return false;
  if (payload.roleId === "super_admin") return true;
  if (!Array.isArray(payload.permissions)) return false;
  return payload.permissions.includes(perm);
}
function requireAuth(req, res, next) {
  const payload = extractBearer(req);
  if (!payload) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }
  req.auth = payload;
  next();
}
function requireAdmin(req, res, next) {
  const payload = extractBearer(req);
  if (!payload || payload.role !== "admin") {
    res.status(403).json({ error: "Administrator access required." });
    return;
  }
  req.auth = payload;
  next();
}
function requirePermission(...perms) {
  return (req, res, next) => {
    const payload = extractBearer(req);
    if (!payload || payload.role !== "admin") {
      res.status(403).json({ error: "Staff sign-in required." });
      return;
    }
    const allowed = payload.roleId === "super_admin" || perms.some((p) => hasPermission(payload, p));
    if (!allowed) {
      res.status(403).json({ error: "Your role does not have permission for this action." });
      return;
    }
    req.auth = payload;
    next();
  };
}
function optionalAuth(req, _res, next) {
  const payload = extractBearer(req);
  if (payload) {
    req.auth = payload;
  }
  next();
}

// server/cmsDefaults.ts
function createDefaultCmsConfig() {
  const now = (/* @__PURE__ */ new Date()).toISOString();
  return {
    homepageSections: [
      {
        id: "sec-hero",
        type: "hero",
        label: "Campaign Hero",
        kicker: "Contemporary Jiangnan Dining",
        title: "Dim Sum & Morning Tea",
        subtitle: "Architectural Chinese Dining in West SoHo, guided by light, tea, and stone.",
        ctaText: "Explore Menu",
        ctaTarget: "menu",
        secondaryCtaText: "Reserve Table",
        secondaryCtaTarget: "reservations",
        imageUrl: "/src/assets/images/hero_qing_shi_courtyard_1797610726848.jpg",
        bgVariant: "default",
        layout: "split",
        visible: true
      },
      {
        id: "sec-chapters",
        type: "chapters",
        label: "4-Chapter Service Strip",
        kicker: "Daily Rhythm",
        title: "Four dining atmospheres across the clock",
        subtitle: "Switch manually or let the courtyard adapt to your local hour.",
        bgVariant: "surface",
        layout: "compact",
        visible: true
      },
      {
        id: "sec-signatures",
        type: "signature_collection",
        label: "Signature Collection",
        kicker: "House Classics",
        title: "Crafted with quiet precision",
        subtitle: "Flagship plates from our dry-aging chamber, bamboo steamers, and high-flame woks.",
        ctaText: "View complete menu",
        ctaTarget: "menu",
        bgVariant: "default",
        layout: "standard",
        visible: true
      },
      {
        id: "sec-menu",
        type: "food_categories",
        label: "Menu & Category Explorer",
        kicker: "Seasonal Menu",
        title: "Explore by craft & course",
        subtitle: "Filter twelve curated categories by dietary preference, search, or chef selections.",
        bgVariant: "surface",
        layout: "standard",
        visible: true
      },
      {
        id: "sec-story",
        type: "story_philosophy",
        label: "Culinary Philosophy",
        kicker: "Our Philosophy",
        title: "Six pillars of the courtyard",
        subtitle: "Select any pillar arranged around the central plate to explore our craft.",
        bgVariant: "default",
        layout: "centered",
        visible: true
      },
      {
        id: "sec-experiences",
        type: "experiences",
        label: "Dining Experiences",
        kicker: "Ways to Dine",
        title: "Spaces & dining experiences",
        subtitle: "From quiet pool tables for two to private ten-seat salons and Manhattan catering.",
        bgVariant: "alt",
        layout: "standard",
        visible: true
      },
      {
        id: "sec-chefs",
        type: "chef_intro",
        label: "Chef Leadership",
        kicker: "Culinary Leadership",
        title: "The hands behind the flame",
        subtitle: "Fifteen years bridging Suzhou water-gardens, Hong Kong roast houses, and Kyoto counters.",
        bgVariant: "default",
        layout: "split",
        visible: true
      },
      {
        id: "sec-offers",
        type: "promo_banner",
        label: "Promotional Offers",
        kicker: "Seasonal Privileges",
        title: "Seasonal dining privileges",
        subtitle: "Copy any active privilege code and apply it directly inside your order bag.",
        bgVariant: "alt",
        layout: "standard",
        visible: true
      },
      {
        id: "sec-gallery",
        type: "gallery",
        label: "Atmosphere Gallery",
        kicker: "Atmosphere Gallery",
        title: "Four moods of the dining room",
        subtitle: "Select any photograph to preview that hour\u2019s palette across the entire site.",
        bgVariant: "default",
        layout: "standard",
        visible: true
      },
      {
        id: "sec-testimonials",
        type: "testimonials",
        label: "Guest Reviews",
        kicker: "Guest Impressions",
        title: "Voices from the courtyard",
        subtitle: "Verified dining reflections from guests, critics, and architects.",
        bgVariant: "surface",
        layout: "standard",
        visible: true
      },
      {
        id: "sec-reservations",
        type: "reservations",
        label: "Table Reservations",
        kicker: "Table Reservations",
        title: "Reserve a quiet seat",
        subtitle: "Real-time availability across our Courtyard Pool, Main Salon, and Private Room.",
        bgVariant: "default",
        layout: "split",
        visible: true
      },
      {
        id: "sec-faq",
        type: "faq",
        label: "FAQ & Hospitality Notes",
        kicker: "Common Questions",
        title: "Hospitality & dietary notes",
        subtitle: "Answers for first-time guests, private salons, and delivery packaging.",
        bgVariant: "default",
        layout: "split",
        visible: true
      }
    ],
    pages: [
      {
        id: "pg-home",
        slug: "home",
        title: "Q\u012Bng Sh\u012B \u2014 Home",
        navLabel: "Home",
        metaTitle: "Q\u012Bng Sh\u012B \u9752\u77F3 \u2014 Contemporary Jiangnan Dining",
        metaDescription: "Architectural Chinese dining in West SoHo shifting gracefully across four hours of the day.",
        heroHeadline: "Dim Sum & Morning Tea",
        heroSubheadline: "Clarity before ornament, smoke without heaviness.",
        content: "Managed dynamically through the Homepage Builder.",
        layout: "editorial",
        visible: true,
        published: true,
        updatedAt: now
      },
      {
        id: "pg-about",
        slug: "about",
        title: "Our Story",
        navLabel: "Story",
        metaTitle: "Our Story \u2014 Q\u012Bng Sh\u012B \u9752\u77F3",
        metaDescription: "Discover Chef Kenjiro Lin\u2019s Jiangnan and Cantonese kitchen philosophy.",
        heroHeadline: "Stone, steam, and silence",
        heroSubheadline: "Born between Suzhou water-gardens, Hong Kong roast rooms, and West SoHo.",
        content: "Q\u012Bng Sh\u012B brings architectural calm to traditional Jiangnan banqueting. Every service opens with first-flush mountain tea infusions, 48-hour dry-aged duck, and hand-rolled eighteen-fold dumplings plated on custom ash-jade stoneware.",
        imageUrl: "/src/assets/images/chef_lin_portrait_1797610729878.jpg",
        layout: "split",
        visible: true,
        published: true,
        updatedAt: now
      },
      {
        id: "pg-menu",
        slug: "menu",
        title: "Seasonal Menu",
        navLabel: "Menu",
        metaTitle: "Menu \u2014 Q\u012Bng Sh\u012B \u9752\u77F3",
        metaDescription: "Explore twelve curated Chinese dining categories crafted daily.",
        heroHeadline: "Explore the seasonal ledger",
        heroSubheadline: "From dawn dim sum baskets to slow-braised late-night short rib.",
        content: "Live dishes are pulled directly from the Menu Manager and auto-update when inventory runs low.",
        layout: "editorial",
        visible: true,
        published: true,
        updatedAt: now
      },
      {
        id: "pg-dish-details",
        slug: "food-details",
        title: "Dish Details Template",
        navLabel: "Dishes",
        metaTitle: "Dish Details \u2014 Q\u012Bng Sh\u012B \u9752\u77F3",
        metaDescription: "Ingredients, spice level, preparation notes, and customization.",
        heroHeadline: "Crafted to order",
        heroSubheadline: "Full transparency into provenance, broth bases, and dietary notes.",
        content: "Displays dish photography, technique, flavor profile, spice indicator, and custom options.",
        layout: "split",
        visible: true,
        published: true,
        updatedAt: now
      },
      {
        id: "pg-gallery",
        slug: "gallery",
        title: "Atmosphere Gallery",
        navLabel: "Gallery",
        metaTitle: "Gallery \u2014 Q\u012Bng Sh\u012B \u9752\u77F3",
        metaDescription: "Preview all four time-based lighting moods of the courtyard.",
        heroHeadline: "Four hours of light",
        heroSubheadline: "Celadon Mist, Courtyard Kiln, Lantern Plum, and Jade Nocturne.",
        content: "Photography paired directly with the four dynamic theme palettes.",
        imageUrl: "/src/assets/images/hero_qing_shi_courtyard_1797610726848.jpg",
        layout: "centered",
        visible: true,
        published: true,
        updatedAt: now
      },
      {
        id: "pg-reservations",
        slug: "reservations",
        title: "Reservations",
        navLabel: "Reserve",
        metaTitle: "Reservations \u2014 Q\u012Bng Sh\u012B \u9752\u77F3",
        metaDescription: "Book a table beside our indoor reflection pool or private salon.",
        heroHeadline: "Reserve a quiet seat",
        heroSubheadline: "Live seating across five architectural dining zones.",
        content: "Choose your date, guest count, preferred zone, and special dietary requests.",
        layout: "split",
        visible: true,
        published: true,
        updatedAt: now
      },
      {
        id: "pg-offers",
        slug: "offers",
        title: "Special Offers",
        navLabel: "Offers",
        metaTitle: "Seasonal Offers \u2014 Q\u012Bng Sh\u012B \u9752\u77F3",
        metaDescription: "Seasonal privileges, welcome codes, and evening pairing benefits.",
        heroHeadline: "Seasonal dining privileges",
        heroSubheadline: "Apply privilege codes directly inside your bag at checkout.",
        content: "All active coupon cards sync automatically from Marketing & Coupons.",
        layout: "centered",
        visible: true,
        published: true,
        updatedAt: now
      },
      {
        id: "pg-faq",
        slug: "faq",
        title: "FAQ",
        navLabel: "FAQ",
        metaTitle: "FAQ \u2014 Q\u012Bng Sh\u012B \u9752\u77F3",
        metaDescription: "Dietary options, delivery packaging, and private dining guidelines.",
        heroHeadline: "Hospitality notes",
        heroSubheadline: "Everything to know prior to visiting or ordering.",
        content: "Manage Q&A entries directly inside the Website CMS module.",
        layout: "editorial",
        visible: true,
        published: true,
        updatedAt: now
      },
      {
        id: "pg-contact",
        slug: "contact",
        title: "Contact & Hours",
        navLabel: "Contact",
        metaTitle: "Contact \u2014 Q\u012Bng Sh\u012B \u9752\u77F3",
        metaDescription: "Visit us in West SoHo or reach our concierge team.",
        heroHeadline: "Visit the courtyard",
        heroSubheadline: "148 Mercer Row, West SoHo, New York.",
        content: "For private dining salons, wine pairings, or press inquiries, write to our concierge desk.",
        layout: "split",
        visible: true,
        published: true,
        updatedAt: now
      }
    ],
    header: {
      brandName: "Q\u012Bng Sh\u012B",
      brandSubtitle: "\u9752\u77F3 \xB7 West SoHo",
      ctaLabel: "Reserve",
      ctaTarget: "reservations",
      sticky: true,
      autoHideOnScroll: true,
      showSearch: true,
      showLanguageToggle: true,
      showThemeToggle: true,
      visible: true,
      navItems: [
        { id: "nav-home", label: "Home", target: "hero", visible: true },
        { id: "nav-signatures", label: "Signatures", target: "signatures", visible: true },
        { id: "nav-menu", label: "Menu", target: "menu", visible: true, isMega: true },
        { id: "nav-story", label: "Story", target: "story", visible: true },
        { id: "nav-offers", label: "Offers", target: "offers", visible: true },
        { id: "nav-gallery", label: "Gallery", target: "gallery", visible: true },
        { id: "nav-contact", label: "Contact", target: "contact", visible: true }
      ]
    },
    footer: {
      description: "Contemporary Jiangnan & architectural Cantonese dining guided by tea, stoneware, and light.",
      copyright: "\xA9 2026 Q\u012Bng Sh\u012B Dining Group",
      newsletterEnabled: true,
      newsletterTitle: "Join the Courtyard Ledger",
      newsletterSubtitle: "Seasonal menu releases, tasting salon invitations, and tea harvest notes.",
      socialLinks: [
        { platform: "Instagram", url: "https://instagram.com" },
        { platform: "Journal", url: "#story" }
      ],
      paymentMethods: ["Visa", "Mastercard", "Amex", "Apple Pay"],
      columns: [
        {
          id: "fc-explore",
          heading: "Explore",
          links: [
            { label: "Seasonal Menu", target: "menu" },
            { label: "Signature Collection", target: "signatures" },
            { label: "Atmosphere Gallery", target: "gallery" },
            { label: "Special Offers", target: "offers" }
          ]
        },
        {
          id: "fc-visit",
          heading: "Hospitality",
          links: [
            { label: "Table Reservations", target: "reservations" },
            { label: "Our Philosophy", target: "story" },
            { label: "Dietary FAQ", target: "faq" },
            { label: "Contact Concierge", target: "contact" }
          ]
        }
      ]
    },
    popup: {
      enabled: false,
      title: "Welcome to Morning Tea Service",
      message: "Enjoy 15% off your first online order with code FIRSTSTONE at checkout.",
      ctaText: "Browse Menu",
      ctaTarget: "menu",
      couponCode: "FIRSTSTONE",
      delaySeconds: 4
    },
    seo: {
      siteTitle: "Q\u012Bng Sh\u012B \u9752\u77F3 \u2014 Contemporary Jiangnan Dining",
      metaDescription: "Architectural Chinese dining in West SoHo with dynamic time-based moods, online ordering, and table reservations.",
      ogTitle: "Q\u012Bng Sh\u012B \u9752\u77F3 \u2014 Contemporary Jiangnan Dining",
      ogDescription: "Tea-smoked duck, emerald jade soup dumplings, and serene courtyard dining.",
      keywords: "chinese fine dining, soho restaurant, dim sum, tea smoked duck, jiangnan cuisine"
    },
    faqItems: [
      {
        id: "faq-1",
        q: "How does the courtyard atmosphere shift across the day?",
        a: "Our dining room and digital menu adapt automatically to your local hour \u2014 brightening for Morning Tea House service, warming for midday wok dining, deepening into plum twilight at 5 PM, and darkening into our Night Supper Club after 8 PM. You may also preview any period manually."
      },
      {
        id: "faq-2",
        q: "Can you accommodate vegan, vegetarian, and gluten-free guests?",
        a: "Yes. Every dish lists dietary indicators in the menu, and you may filter directly by Vegan, Vegetarian, or Gluten-Free. Please include severe allergies in the kitchen preference box when ordering or reserving."
      },
      {
        id: "faq-3",
        q: "How far in advance should we book the Courtyard Pool or Private Room?",
        a: "Courtyard Pool tables for weekend evenings typically fill 7 to 10 days ahead. The ten-seat Private Room can be requested directly through our reservation studio."
      },
      {
        id: "faq-4",
        q: "How are delivery dishes packaged to preserve wok-hei and crispness?",
        a: "Roast duck skins, crispy shallots, and broths are packed separately in compostable stoneware-lined vessels with brief table-finishing notes from Chef Kenjiro Lin."
      }
    ],
    updatedAt: now,
    publishedAt: now,
    updatedBy: "System"
  };
}
function createDefaultDesignConfig() {
  const now = (/* @__PURE__ */ new Date()).toISOString();
  return {
    forcedTheme: "auto",
    autoSchedule: {
      morningStart: 5,
      afternoonStart: 12,
      eveningStart: 17,
      nightStart: 20
    },
    themes: {
      morning: {
        id: "morning",
        label: "Morning",
        chapter: "Celadon Mist",
        hoursLabel: "5:00 AM \u2013 11:59 AM",
        editorialNote: "Morning Tea House",
        serviceTitle: "Dim Sum & Morning Tea",
        moodLine: "First steam, pale jade, and high-mountain oolong",
        isDark: false,
        bg: "#f4f6f3",
        surface: "#ffffff",
        surfaceAlt: "#e7eee8",
        primary: "#2b4c43",
        secondary: "#687f74",
        accent: "#b56a4a",
        text: "#17221e",
        muted: "#53635c",
        border: "#d2ddd5",
        cta: "#2b4c43",
        ctaText: "#f6f8f5",
        ctaHover: "#1e3831",
        photoBrightness: 1.05,
        photoSaturate: 0.96
      },
      afternoon: {
        id: "afternoon",
        label: "Afternoon",
        chapter: "Courtyard Kiln",
        hoursLabel: "12:00 PM \u2013 4:59 PM",
        editorialNote: "Midday Courtyard Service",
        serviceTitle: "Hand-Pulled Noodles & Roast Craft",
        moodLine: "Sunlit travertine, brisk wok flame, and charred scallions",
        isDark: false,
        bg: "#faf6f0",
        surface: "#fffdf9",
        surfaceAlt: "#f0e6d8",
        primary: "#264653",
        secondary: "#5e6b55",
        accent: "#c85a32",
        text: "#1d1814",
        muted: "#62564b",
        border: "#e0d4c3",
        cta: "#c85a32",
        ctaText: "#fffdf9",
        ctaHover: "#a74623",
        photoBrightness: 1.02,
        photoSaturate: 1.08
      },
      evening: {
        id: "evening",
        label: "Evening",
        chapter: "Lantern Plum",
        hoursLabel: "5:00 PM \u2013 7:59 PM",
        editorialNote: "Twilight Tasting Salon",
        serviceTitle: "Evening Tasting & Tea-Smoked Duck",
        moodLine: "Warm amber reflection, aged plum lacquer, and quiet conversation",
        isDark: true,
        bg: "#1f171d",
        surface: "#2a2027",
        surfaceAlt: "#352932",
        primary: "#e8c9a1",
        secondary: "#b08291",
        accent: "#d4845a",
        text: "#f5ede4",
        muted: "#bba9ac",
        border: "#463541",
        cta: "#d4845a",
        ctaText: "#1f171d",
        ctaHover: "#e39a73",
        photoBrightness: 0.92,
        photoSaturate: 1.05
      },
      night: {
        id: "night",
        label: "Night",
        chapter: "Jade Nocturne",
        hoursLabel: "8:00 PM \u2013 4:59 AM",
        editorialNote: "Late-Night Supper Club",
        serviceTitle: "Nocturne Supper & Baijiu Salon",
        moodLine: "Midnight obsidian, slow-braised short rib, and smoked plum pours",
        isDark: true,
        bg: "#0b1211",
        surface: "#131e1c",
        surfaceAlt: "#1a2825",
        primary: "#dfc79c",
        secondary: "#4e7d73",
        accent: "#7baea3",
        text: "#f1eee7",
        muted: "#98a9a3",
        border: "#263834",
        cta: "#dfc79c",
        ctaText: "#0b1211",
        ctaHover: "#ebd6b0",
        photoBrightness: 0.84,
        photoSaturate: 0.94
      }
    },
    typography: {
      displayFont: "Cormorant Garamond",
      bodyFont: "Manrope",
      headingScale: 1,
      bodySizePx: 15
    },
    appearance: {
      cardRadiusPx: 32,
      buttonStyle: "pill",
      circularScale: "standard",
      decorativeRings: true,
      cardShadow: "subtle",
      animationLevel: "rich",
      sectionSpacing: "comfortable"
    },
    updatedAt: now,
    publishedAt: now
  };
}
var INITIAL_MEDIA_ASSETS = [
  {
    id: "med-hero",
    filename: "hero_qing_shi_courtyard.jpg",
    url: "/src/assets/images/hero_qing_shi_courtyard_1797610726848.jpg",
    alt: "Q\u012Bng Sh\u012B architectural bluestone courtyard dining room",
    category: "Interior",
    sizeBytes: 420800,
    uploadedAt: "2026-12-01T10:00:00.000Z"
  },
  {
    id: "med-duck",
    filename: "dish_peking_duck.jpg",
    url: "/src/assets/images/dish_peking_duck_1797610728329.jpg",
    alt: "Jasmine tea-smoked duck plated on stoneware",
    category: "Dishes",
    sizeBytes: 318400,
    uploadedAt: "2026-12-01T10:05:00.000Z"
  },
  {
    id: "med-xlb",
    filename: "dish_soup_dumplings.jpg",
    url: "/src/assets/images/dish_soup_dumplings_1797610728337.jpg",
    alt: "Emerald jade soup dumplings in bamboo steamer",
    category: "Dishes",
    sizeBytes: 289200,
    uploadedAt: "2026-12-01T10:08:00.000Z"
  },
  {
    id: "med-noodles",
    filename: "dish_scallion_noodles.jpg",
    url: "/src/assets/images/dish_scallion_noodles_1797610728887.jpg",
    alt: "Hand-pulled charred scallion oil noodles",
    category: "Dishes",
    sizeBytes: 304100,
    uploadedAt: "2026-12-01T10:12:00.000Z"
  },
  {
    id: "med-beef",
    filename: "dish_braised_beef.jpg",
    url: "/src/assets/images/dish_braised_beef_1797610727336.jpg",
    alt: "Black vinegar braised short rib",
    category: "Dishes",
    sizeBytes: 332900,
    uploadedAt: "2026-12-01T10:15:00.000Z"
  },
  {
    id: "med-chef",
    filename: "chef_lin_portrait.jpg",
    url: "/src/assets/images/chef_lin_portrait_1797610729878.jpg",
    alt: "Executive Chef Kenjiro Lin portrait",
    category: "Team",
    sizeBytes: 274600,
    uploadedAt: "2026-12-01T10:20:00.000Z"
  }
];

// server/opsSeed.ts
var ALL_PERMISSIONS = [
  "dashboard.view",
  "analytics.view",
  "orders.manage",
  "kitchen.manage",
  "tables.manage",
  "menu.manage",
  "inventory.manage",
  "customers.manage",
  "marketing.manage",
  "cms.edit",
  "cms.publish",
  "design.manage",
  "finance.view",
  "finance.manage",
  "staff.manage",
  "settings.manage",
  "backup.manage",
  "audit.view"
];
var DEFAULT_ROLES = [
  {
    id: "super_admin",
    name: "Super Admin",
    description: "Complete unrestricted access across operations, CMS, design, finance, security, and backups.",
    permissions: [...ALL_PERMISSIONS],
    system: true
  },
  {
    id: "restaurant_manager",
    name: "Restaurant Manager",
    description: "Oversees orders, kitchen queue, tables, reservations, menu availability, inventory, and staff reports.",
    permissions: [
      "dashboard.view",
      "analytics.view",
      "orders.manage",
      "kitchen.manage",
      "tables.manage",
      "menu.manage",
      "inventory.manage",
      "customers.manage",
      "audit.view"
    ],
    system: true
  },
  {
    id: "order_manager",
    name: "Order Manager",
    description: "Accepts live orders, assigns couriers, monitors fulfillment status, and assists guests.",
    permissions: ["dashboard.view", "orders.manage", "tables.manage", "customers.manage"],
    system: true
  },
  {
    id: "kitchen_staff",
    name: "Kitchen Staff",
    description: "Operates the Kitchen Display System (KDS), updates preparation status, and checks ingredient stock.",
    permissions: ["dashboard.view", "kitchen.manage", "inventory.manage"],
    system: true
  },
  {
    id: "marketing_manager",
    name: "Marketing Manager",
    description: "Manages coupons, campaigns, newsletters, loyalty tiers, featured dishes, and guest feedback.",
    permissions: ["dashboard.view", "analytics.view", "marketing.manage", "customers.manage", "cms.edit"],
    system: true
  },
  {
    id: "content_editor",
    name: "Content Editor",
    description: "Edits website pages, homepage sections, media library, and visual appearance without finance access.",
    permissions: ["dashboard.view", "cms.edit", "cms.publish", "design.manage"],
    system: true
  },
  {
    id: "financial_manager",
    name: "Financial Manager",
    description: "Accesses revenue, expenses, refunds, tax summaries, and downloadable financial reports.",
    permissions: ["dashboard.view", "analytics.view", "finance.view", "finance.manage", "audit.view"],
    system: true
  }
];
var INITIAL_SUPPLIERS = [
  {
    id: "sup-hudson",
    name: "Hudson Heritage Poultry",
    contactName: "David Park",
    email: "orders@hudsonpoultry.example",
    phone: "(212) 555-0148",
    category: "Proteins & Poultry",
    leadTimeDays: 2
  },
  {
    id: "sup-alishan",
    name: "Alishan Direct Tea Co.",
    contactName: "Lin Wei",
    email: "trade@alishantea.example",
    phone: "(646) 555-0182",
    category: "Teas & Botanicals",
    leadTimeDays: 5
  },
  {
    id: "sup-jiangnan",
    name: "Jiangnan Pantry Imports",
    contactName: "Grace Wu",
    email: "wholesale@jiangnanpantry.example",
    phone: "(718) 555-0194",
    category: "Vinegars, Flours & Spices",
    leadTimeDays: 3
  },
  {
    id: "sup-catskill",
    name: "Catskill Creek Greens",
    contactName: "Hannah Ross",
    email: "farm@catskillgreens.example",
    phone: "(845) 555-0126",
    category: "Produce & Mushrooms",
    leadTimeDays: 1
  }
];
var INITIAL_INGREDIENTS = [
  {
    id: "ing-duck",
    sku: "PRT-101",
    name: "Heritage Whole Duck",
    category: "Proteins",
    unit: "birds",
    stockQty: 18,
    reorderLevel: 10,
    unitCost: 22.5,
    supplierId: "sup-hudson",
    linkedDishIds: ["dish-tea-duck"],
    autoDisableDish: true,
    lastRestockedAt: "2026-12-16T08:00:00.000Z"
  },
  {
    id: "ing-short-rib",
    sku: "PRT-102",
    name: "Prime Beef Short Rib",
    category: "Proteins",
    unit: "kg",
    stockQty: 14.5,
    reorderLevel: 8,
    unitCost: 19,
    supplierId: "sup-hudson",
    linkedDishIds: ["dish-short-rib"],
    autoDisableDish: true,
    lastRestockedAt: "2026-12-15T09:00:00.000Z"
  },
  {
    id: "ing-jasmine",
    sku: "TEA-201",
    name: "First-Flush Jasmine Buds",
    category: "Tea & Dry Goods",
    unit: "kg",
    stockQty: 1.4,
    reorderLevel: 2,
    unitCost: 48,
    supplierId: "sup-alishan",
    linkedDishIds: ["dish-tea-duck"],
    autoDisableDish: false,
    lastRestockedAt: "2026-12-08T10:00:00.000Z"
  },
  {
    id: "ing-oolong",
    sku: "TEA-202",
    name: "Alishan Charcoal Oolong",
    category: "Tea & Dry Goods",
    unit: "kg",
    stockQty: 3.8,
    reorderLevel: 1.5,
    unitCost: 54,
    supplierId: "sup-alishan",
    linkedDishIds: ["dish-oolong-tea"],
    autoDisableDish: true,
    lastRestockedAt: "2026-12-12T10:00:00.000Z"
  },
  {
    id: "ing-vinegar",
    sku: "PAN-301",
    name: "10-Year Zhenjiang Black Vinegar",
    category: "Pantry",
    unit: "L",
    stockQty: 4.2,
    reorderLevel: 5,
    unitCost: 16.5,
    supplierId: "sup-jiangnan",
    linkedDishIds: ["dish-short-rib"],
    autoDisableDish: false,
    lastRestockedAt: "2026-12-06T12:00:00.000Z"
  },
  {
    id: "ing-flour",
    sku: "PAN-302",
    name: "Stone-Milled Dumpling Flour",
    category: "Pantry",
    unit: "kg",
    stockQty: 32,
    reorderLevel: 15,
    unitCost: 3.4,
    supplierId: "sup-jiangnan",
    linkedDishIds: ["dish-jade-xlb"],
    autoDisableDish: true,
    lastRestockedAt: "2026-12-14T08:00:00.000Z"
  },
  {
    id: "ing-spinach",
    sku: "PRD-401",
    name: "Baby Organic Spinach",
    category: "Produce",
    unit: "kg",
    stockQty: 6.5,
    reorderLevel: 4,
    unitCost: 7.2,
    supplierId: "sup-catskill",
    linkedDishIds: ["dish-jade-xlb"],
    autoDisableDish: false,
    lastRestockedAt: "2026-12-17T06:00:00.000Z"
  },
  {
    id: "ing-scallion",
    sku: "PRD-402",
    name: "Heirloom Spring Scallions",
    category: "Produce",
    unit: "bunches",
    stockQty: 26,
    reorderLevel: 20,
    unitCost: 2.1,
    supplierId: "sup-catskill",
    linkedDishIds: ["dish-scallion-noodles"],
    autoDisableDish: false,
    lastRestockedAt: "2026-12-17T06:00:00.000Z"
  }
];
var INITIAL_STOCK_MOVEMENTS = [
  {
    id: "mov-1",
    ingredientId: "ing-duck",
    ingredientName: "Heritage Whole Duck",
    type: "restock",
    qtyDelta: 20,
    costTotal: 450,
    note: "Morning dry-aging delivery",
    actor: "System Seed",
    createdAt: "2026-12-16T08:15:00.000Z"
  },
  {
    id: "mov-2",
    ingredientId: "ing-spinach",
    ingredientName: "Baby Organic Spinach",
    type: "restock",
    qtyDelta: 8,
    costTotal: 57.6,
    note: "Daily farm crate",
    actor: "System Seed",
    createdAt: "2026-12-17T06:30:00.000Z"
  }
];
function buildInitialExpenses() {
  const daysAgo = (n) => {
    const d = /* @__PURE__ */ new Date();
    d.setDate(d.getDate() - n);
    return d.toISOString().slice(0, 10);
  };
  return [
    {
      id: "exp-1",
      date: daysAgo(1),
      category: "Ingredients",
      vendor: "Hudson Heritage Poultry",
      description: "Weekly heritage duck & short rib replenishment",
      amount: 642.5,
      paymentMethod: "Bank Transfer",
      createdAt: new Date(Date.now() - 864e5).toISOString()
    },
    {
      id: "exp-2",
      date: daysAgo(2),
      category: "Ingredients",
      vendor: "Catskill Creek Greens",
      description: "Organic produce, mushrooms & scallions",
      amount: 184,
      paymentMethod: "Corporate Card",
      createdAt: new Date(Date.now() - 2 * 864e5).toISOString()
    },
    {
      id: "exp-3",
      date: daysAgo(4),
      category: "Packaging",
      vendor: "Atelier Eco Vessel",
      description: "Stoneware-lined compostable delivery boxes",
      amount: 215,
      paymentMethod: "Corporate Card",
      createdAt: new Date(Date.now() - 4 * 864e5).toISOString()
    },
    {
      id: "exp-4",
      date: daysAgo(5),
      category: "Labor",
      vendor: "Courtyard Payroll",
      description: "Part-time dim sum & evening floor shift",
      amount: 1420,
      paymentMethod: "Bank Transfer",
      recurring: true,
      createdAt: new Date(Date.now() - 5 * 864e5).toISOString()
    },
    {
      id: "exp-5",
      date: daysAgo(10),
      category: "Rent & Utilities",
      vendor: "Mercer Property Group",
      description: "Monthly gas, water & courtyard lighting",
      amount: 580,
      paymentMethod: "Bank Transfer",
      recurring: true,
      createdAt: new Date(Date.now() - 10 * 864e5).toISOString()
    },
    {
      id: "exp-6",
      date: daysAgo(12),
      category: "Marketing",
      vendor: "SoHo Culinary Digest",
      description: "Winter tasting salon print feature",
      amount: 320,
      paymentMethod: "Corporate Card",
      createdAt: new Date(Date.now() - 12 * 864e5).toISOString()
    }
  ];
}
var INITIAL_REFUNDS = [];
var INITIAL_CAMPAIGNS = [
  {
    id: "cmp-winter",
    title: "Winter Tea & Roast Duck Pairing",
    channel: "Homepage Banner",
    status: "Active",
    targetSegment: "All Guests",
    couponCode: "FIRSTSTONE",
    budget: 450,
    startDate: "2026-12-01",
    endDate: "2027-01-31",
    subject: "Experience first-flush tea pairings at twilight",
    message: "Enjoy 15% off your opening online feast featuring our 48-hour Jasmine Tea-Smoked Duck.",
    impressions: 0,
    clicks: 0,
    createdAt: "2026-12-01T09:00:00.000Z"
  },
  {
    id: "cmp-nocturne",
    title: "Late-Night Supper Club Invite",
    channel: "Email",
    status: "Scheduled",
    targetSegment: "VIP",
    couponCode: "MOONLIGHT",
    budget: 280,
    startDate: "2026-12-20",
    endDate: "2027-02-28",
    subject: "After 8 PM: Baijiu flights & 12-hour short rib",
    message: "Reserve an evening seat in the Jade Nocturne salon for complimentary roasted oolong service.",
    impressions: 0,
    clicks: 0,
    createdAt: "2026-12-10T11:00:00.000Z"
  }
];
var INITIAL_REVIEWS = [
  {
    id: "rev-1",
    author: "Elena Vance",
    role: "Chief Dining Critic \xB7 Architectural Table",
    rating: 5,
    dishId: "dish-tea-duck",
    dishName: "Jasmine Tea-Smoked Duck",
    quote: "Q\u012Bng Sh\u012B treats silence, stoneware, and steam as equal ingredients. The jasmine tea-smoked duck redefines quiet Cantonese precision in New York.",
    status: "Approved",
    verified: true,
    createdAt: "2026-12-05T19:00:00.000Z"
  },
  {
    id: "rev-2",
    author: "Kenji Watanabe",
    role: "Principal Architect \xB7 Atelier K.W.",
    rating: 5,
    dishId: "dish-short-rib",
    dishName: "Black Vinegar Braised Short Rib",
    quote: "Returning after dusk feels like entering a sister sanctuary. Twelve hours in Zhenjiang vinegar gave the short rib effortless depth.",
    status: "Approved",
    verified: true,
    createdAt: "2026-11-28T20:15:00.000Z"
  },
  {
    id: "rev-3",
    author: "Miriam Goldstein",
    role: "Editorial Director \xB7 Savor & Ink",
    rating: 5,
    dishId: "dish-jade-xlb",
    dishName: "Emerald Jade Soup Dumplings",
    quote: "Eighteen-fold spinach wrappers bursting with clean aromatic broth rather than heaviness \u2014 every course balances discipline with warmth.",
    status: "Approved",
    verified: true,
    createdAt: "2026-11-21T13:45:00.000Z"
  }
];
var INITIAL_SUBSCRIBERS = [
  {
    id: "sub-1",
    email: "elena.vance@example.com",
    name: "Elena Vance",
    source: "Footer Ledger",
    status: "Active",
    subscribedAt: "2026-12-02T14:20:00.000Z"
  },
  {
    id: "sub-2",
    email: "kwatanabe@example.com",
    name: "Kenji Watanabe",
    source: "Reservation Opt-in",
    status: "Active",
    subscribedAt: "2026-12-06T18:10:00.000Z"
  }
];
var INITIAL_LOYALTY = {
  enabled: true,
  pointsPerDollar: 10,
  pointRedemptionValue: 0.05,
  welcomeBonus: 150,
  tiers: [
    { name: "Celadon", minPoints: 0, perk: "Complimentary morning oolong refill" },
    { name: "Stoneware", minPoints: 1e3, perk: "Priority Courtyard Pool booking window" },
    { name: "Obsidian", minPoints: 3500, perk: "Seasonal tasting preview invitation & 10% dining credit" }
  ]
};
var INITIAL_DASHBOARD_WIDGETS = [
  { id: "revenue_overview", title: "Gross Revenue", visible: true, span: 1 },
  { id: "today_orders", title: "Orders Volume", visible: true, span: 1 },
  { id: "pending_orders", title: "Active Kitchen Queue", visible: true, span: 1 },
  { id: "active_reservations", title: "Reservations", visible: true, span: 1 },
  { id: "sales_chart", title: "Revenue vs Expenses Trend", visible: true, span: 2 },
  { id: "order_status", title: "Order Status Breakdown", visible: true, span: 1 },
  { id: "popular_dishes", title: "Best-Selling Dishes", visible: true, span: 2 },
  { id: "low_stock", title: "Low-Stock Alerts", visible: true, span: 1 },
  { id: "recent_transactions", title: "Recent Transactions", visible: true, span: 2 },
  { id: "recent_reviews", title: "Recent Guest Reviews", visible: true, span: 1 },
  { id: "business_performance", title: "Unit Economics & Profit", visible: true, span: 2 },
  { id: "customer_activity", title: "Customer Growth Snapshot", visible: true, span: 1 }
];
var INITIAL_NOTIFICATIONS = [
  {
    id: "ntf-1",
    type: "inventory",
    severity: "warning",
    title: "Low stock: First-Flush Jasmine Buds",
    message: "1.4 kg remaining (reorder threshold 2.0 kg).",
    targetModule: "menu-inventory",
    read: false,
    createdAt: new Date(Date.now() - 18e5).toISOString()
  },
  {
    id: "ntf-2",
    type: "inventory",
    severity: "warning",
    title: "Low stock: 10-Year Zhenjiang Black Vinegar",
    message: "4.2 L remaining (reorder threshold 5.0 L).",
    targetModule: "menu-inventory",
    read: false,
    createdAt: new Date(Date.now() - 36e5).toISOString()
  },
  {
    id: "ntf-3",
    type: "system",
    severity: "info",
    title: "Dynamic CMS & Theme Engine ready",
    message: "All storefront sections and 4 time-based palettes are live-connected.",
    targetModule: "cms-homepage",
    read: true,
    createdAt: new Date(Date.now() - 72e5).toISOString()
  }
];
var INITIAL_AUDIT_LOGS = [
  {
    id: "aud-init",
    actorName: "System",
    actorRole: "Super Admin",
    action: "BOOTSTRAP",
    module: "System",
    summary: "Initialized Q\u012Bng Sh\u012B enterprise database, 7 RBAC roles, CMS configuration, and theme palettes.",
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  }
];

// server/store.ts
import crypto2 from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// server/seedData.ts
var IMG_DUCK = "/src/assets/images/dish_peking_duck_1797610728329.jpg";
var IMG_DUMPLINGS = "/src/assets/images/dish_soup_dumplings_1797610728337.jpg";
var IMG_NOODLES = "/src/assets/images/dish_scallion_noodles_1797610728887.jpg";
var IMG_BEEF = "/src/assets/images/dish_braised_beef_1797610727336.jpg";
var MENU_CATEGORIES = [
  "Signature Starters",
  "Traditional Soups",
  "Handmade Dumplings",
  "Wok-Fried Noodles",
  "Signature Fried Rice",
  "Chinese Chicken",
  "Premium Beef",
  "Seafood Selection",
  "Vegetarian Collection",
  "Chef's Signature",
  "Desserts",
  "Beverages"
];
var INITIAL_MENU = [
  {
    id: "dish-tea-duck",
    name: "Jasmine Tea-Smoked Roast Duck",
    chineseName: "\u8309\u8389\u8336\u718F\u70E4\u9D28",
    category: "Chef's Signature",
    description: "Forty-eight-hour air-dried heritage duck lacquered in wildflower maltose and smoked over Hangzhou jasmine pearls, served with aged plum jus and shaved spring onion.",
    ingredients: ["Heritage duck breast", "Hangzhou jasmine tea", "Wildflower maltose", "Dark plum reduction", "Spring scallion"],
    price: 48,
    compareAtPrice: 56,
    image: IMG_DUCK,
    visualTone: "celadon",
    spiceLevel: 0,
    dietary: ["Dairy-Free"],
    popular: true,
    chefSpecial: true,
    featured: true,
    available: true,
    prepMinutes: 28,
    rating: 4.9,
    reviewCount: 184,
    technique: "48-hour air-dried & Hangzhou jasmine-pearl cold-smoked",
    flavorProfile: "Smoky \xB7 Floral \xB7 Rich Umami",
    servingPeriod: ["afternoon", "evening", "night"],
    optionGroups: [
      {
        id: "portion",
        name: "Cut",
        required: true,
        options: [
          { id: "half", label: "Half Bird (Plated)", priceDelta: 0 },
          { id: "whole", label: "Whole Bird with Steamed Pancakes", priceDelta: 38 }
        ]
      },
      {
        id: "accompaniment",
        name: "Accompaniments",
        multi: true,
        options: [
          { id: "caviar", label: "Osetra Caviar Service", priceDelta: 26 },
          { id: "lotus-buns", label: "Extra Steamed Lotus Buns (4)", priceDelta: 8 }
        ]
      }
    ]
  },
  {
    id: "dish-jade-xlb",
    name: "Emerald Jade Soup Dumplings",
    chineseName: "\u7FE1\u7FE0\u5C0F\u7C60\u5305",
    category: "Handmade Dumplings",
    description: "Hand-pleated eighteen-fold translucent wrappers tinted with cold-pressed spinach juice, holding slow-simmered golden pork and Shaoxing aromatic broth.",
    ingredients: ["Heritage pork shoulder", "Spinach emulsion", "Shaoxing reserve", "Aged Zhenjiang vinegar", "Young ginger"],
    price: 19,
    compareAtPrice: 22,
    image: IMG_DUMPLINGS,
    visualTone: "jade",
    spiceLevel: 0,
    dietary: ["Dairy-Free"],
    popular: true,
    chefSpecial: true,
    featured: true,
    available: true,
    prepMinutes: 14,
    rating: 4.9,
    reviewCount: 246,
    technique: "18-fold hand-pleated wrapper over slow-simmered Shaoxing aspic",
    flavorProfile: "Delicate \xB7 Savory \xB7 Aromatic",
    servingPeriod: ["morning", "afternoon", "evening", "night"],
    optionGroups: [
      {
        id: "count",
        name: "Basket Size",
        required: true,
        options: [
          { id: "six", label: "6 Pieces", priceDelta: 0 },
          { id: "ten", label: "10 Pieces", priceDelta: 11 }
        ]
      },
      {
        id: "filling",
        name: "Broth Pairing",
        required: true,
        options: [
          { id: "pork", label: "Classic Berkshire Pork", priceDelta: 0 },
          { id: "crab", label: "Dungeness Crab & Roe", priceDelta: 9 }
        ]
      }
    ]
  },
  {
    id: "dish-scallion-noodles",
    name: "Charred Scallion & King Oyster Noodles",
    chineseName: "\u8525\u6CB9\u674F\u9B91\u83C7\u62CC\u9EB5",
    category: "Wok-Fried Noodles",
    description: "Silky hand-pulled wheat noodles tossed over high flame in slow-infused scallion oil, topped with blistered king oyster medallions and crisp golden shallot lace.",
    ingredients: ["Hand-pulled noodles", "King oyster mushroom", "Charred scallions", "Double-fermented soy", "Crispy shallots"],
    price: 24,
    image: IMG_NOODLES,
    visualTone: "stone",
    spiceLevel: 1,
    dietary: ["Vegetarian", "Dairy-Free"],
    popular: true,
    featured: true,
    available: true,
    prepMinutes: 15,
    rating: 4.8,
    reviewCount: 132,
    technique: "High-flame carbon-steel wok tossed in slow-charred scallion oil",
    flavorProfile: "Toasted \xB7 Earthy \xB7 Silky",
    servingPeriod: ["morning", "afternoon", "evening", "night"],
    optionGroups: [
      {
        id: "heat",
        name: "Oil Finish",
        required: true,
        options: [
          { id: "classic", label: "Aromatic Scallion Oil", priceDelta: 0 },
          { id: "chili", label: "Sichuan Chili Crisp", priceDelta: 2 }
        ]
      },
      {
        id: "addon",
        name: "Additions",
        multi: true,
        options: [
          { id: "egg", label: "Tea-Smoked Soft Egg", priceDelta: 4 },
          { id: "truffle", label: "Shaved Black Truffle", priceDelta: 14 }
        ]
      }
    ]
  },
  {
    id: "dish-short-rib",
    name: "Black Vinegar Braised Short Rib",
    chineseName: "\u9673\u918B\u6162\u71C9\u725B\u808B",
    category: "Premium Beef",
    description: "Twelve-hour braised prime beef short rib glazed in mahogany aged Zhenjiang vinegar and star anise lacquer over silky white lotus puree and charred bok choy.",
    ingredients: ["Prime beef short rib", "Aged Zhenjiang vinegar", "White lotus root", "Baby bok choy", "Crispy ginger"],
    price: 54,
    compareAtPrice: 62,
    image: IMG_BEEF,
    visualTone: "plum",
    spiceLevel: 0,
    dietary: ["Gluten-Free", "Dairy-Free"],
    chefSpecial: true,
    seasonal: true,
    featured: true,
    available: true,
    prepMinutes: 25,
    rating: 4.9,
    reviewCount: 163,
    technique: "12-hour clay-pot braise finished in aged Zhenjiang vinegar glaze",
    flavorProfile: "Velvety \xB7 Tangy \xB7 Deep Spice",
    servingPeriod: ["evening", "night"],
    optionGroups: [
      {
        id: "pairing",
        name: "Side",
        required: true,
        options: [
          { id: "lotus", label: "Lotus Root Puree", priceDelta: 0 },
          { id: "rice", label: "Wuchang Jasmine Rice", priceDelta: 3 }
        ]
      }
    ]
  },
  {
    id: "dish-drunken-celtuce",
    name: "Chilled Celtuce & White Lotus Ribbon",
    chineseName: "\u6DBC\u62CC\u8435\u7B4D\u85D5\u5E36",
    category: "Signature Starters",
    description: "Crisp ribbons of heirloom celtuce dressed in cold-pressed mountain sesame oil, white balsamic rice vinegar, and toasted Sichuan peppercorn mist.",
    ingredients: ["Heirloom celtuce", "Lotus stems", "Toasted sesame oil", "Pickled chili thread"],
    price: 16,
    visualTone: "celadon",
    spiceLevel: 1,
    dietary: ["Vegan", "Gluten-Free", "Dairy-Free"],
    available: true,
    prepMinutes: 8,
    servingPeriod: ["morning", "afternoon", "evening", "night"],
    optionGroups: []
  },
  {
    id: "dish-osmanthus-turnip",
    name: "Crisp Osmanthus Turnip Mille-Feuille",
    chineseName: "\u6842\u82B1\u5343\u5C64\u863F\u8514\u9165",
    category: "Signature Starters",
    description: "Delicate concentric pastry layers filled with sweet winter daikon, aged Jinhua ham essence, and fragrant golden osmanthus glaze.",
    ingredients: ["Winter daikon", "Layered lard-free pastry", "Sweet osmanthus", "Scallion ash"],
    price: 18,
    visualTone: "clay",
    spiceLevel: 0,
    dietary: ["Vegetarian"],
    popular: true,
    available: true,
    prepMinutes: 12,
    servingPeriod: ["morning", "afternoon", "evening"],
    optionGroups: []
  },
  {
    id: "dish-matsutake-soup",
    name: "Double-Boiled Matsutake Consomm\xE9",
    chineseName: "\u677E\u8338\u6E05\u96DE\u6E6F",
    category: "Traditional Soups",
    description: "Clarified six-hour capon and wild mountain matsutake broth poured tableside from a celadon teapot over bamboo pith and goji berries.",
    ingredients: ["Wild matsutake", "Free-range capon", "Bamboo pith", "Ningxia goji berry"],
    price: 22,
    visualTone: "stone",
    spiceLevel: 0,
    dietary: ["Gluten-Free", "Dairy-Free"],
    seasonal: true,
    available: true,
    prepMinutes: 10,
    servingPeriod: ["morning", "afternoon", "evening", "night"],
    optionGroups: []
  },
  {
    id: "dish-lobster-hot-sour",
    name: "River Lobster Hot & Sour Broth",
    chineseName: "\u9178\u8FA3\u9F8D\u8766\u7FB9",
    category: "Traditional Soups",
    description: "Silky peppered broth balanced with white Zhejiang vinegar, wood-ear mushrooms, golden lily buds, and sweet poached lobster tail.",
    ingredients: ["Poached lobster tail", "White rice vinegar", "Wood-ear mushroom", "Aged white pepper"],
    price: 28,
    visualTone: "plum",
    spiceLevel: 2,
    dietary: ["Dairy-Free"],
    available: true,
    prepMinutes: 16,
    servingPeriod: ["evening", "night"],
    optionGroups: []
  },
  {
    id: "dish-truffle-har-gow",
    name: "Crystal Scallop & Black Truffle Dumpling",
    chineseName: "\u9ED1\u677E\u9732\u9BAE\u5E36\u9903",
    category: "Handmade Dumplings",
    description: "Paper-thin wheat starch wrapper cradling sweet Hokkaido scallop, bamboo shoots, and aromatic black winter truffle oil.",
    ingredients: ["Hokkaido scallop", "Bamboo shoots", "Black truffle oil", "Chive blossom"],
    price: 23,
    visualTone: "jade",
    spiceLevel: 0,
    dietary: ["Dairy-Free"],
    seasonal: true,
    available: true,
    prepMinutes: 12,
    servingPeriod: ["morning", "afternoon", "evening"],
    optionGroups: []
  },
  {
    id: "dish-uni-fried-rice",
    name: "Sea Urchin & Heirloom Egg Fried Rice",
    chineseName: "\u6D77\u81BD\u91D1\u6C99\u7092\u98EF",
    category: "Signature Fried Rice",
    description: "Each grain of aged Wuchang rice individually wok-coated in rich golden yolk, finished with chilled Santa Barbara uni and micro shiso.",
    ingredients: ["Wuchang pearl rice", "Sea urchin", "Pasture egg yolk", "Chive baton", "White soy"],
    price: 36,
    visualTone: "clay",
    spiceLevel: 0,
    dietary: ["Dairy-Free"],
    popular: true,
    chefSpecial: true,
    available: true,
    prepMinutes: 16,
    servingPeriod: ["afternoon", "evening", "night"],
    optionGroups: [
      {
        id: "uni-size",
        name: "Sea Urchin Finish",
        required: true,
        options: [
          { id: "standard", label: "Standard Crown", priceDelta: 0 },
          { id: "double", label: "Double Uni Reserve", priceDelta: 18 }
        ]
      }
    ]
  },
  {
    id: "dish-olive-fried-rice",
    name: "Preserved Olive Leaf & Pine Nut Rice",
    chineseName: "\u6A44\u6B16\u83DC\u677E\u5B50\u7092\u98EF",
    category: "Signature Fried Rice",
    description: "Fragrant wok-hei jasmine rice tossed with savory Teochew olive leaf, toasted Manchurian pine nuts, and crisp lotus root dice.",
    ingredients: ["Jasmine rice", "Preserved olive leaf", "Toasted pine nuts", "Lotus root"],
    price: 21,
    visualTone: "celadon",
    spiceLevel: 0,
    dietary: ["Vegan", "Gluten-Free", "Dairy-Free"],
    available: true,
    prepMinutes: 12,
    servingPeriod: ["morning", "afternoon", "evening"],
    optionGroups: []
  },
  {
    id: "dish-crispy-chicken",
    name: "Sand-Ginger Crispy Three-Yellow Chicken",
    chineseName: "\u6C99\u8591\u8106\u76AE\u4E09\u9EC3\u96DE",
    category: "Chinese Chicken",
    description: "Glass-skinned heritage chicken basted in aromatic sand ginger oil and toasted sea salt, carved tableside with preserved lemon dip.",
    ingredients: ["Three-yellow chicken", "Aromatic sand ginger", "Preserved lemon", "Sichuan salt"],
    price: 34,
    visualTone: "clay",
    spiceLevel: 1,
    dietary: ["Gluten-Free", "Dairy-Free"],
    popular: true,
    available: true,
    prepMinutes: 26,
    servingPeriod: ["afternoon", "evening", "night"],
    optionGroups: []
  },
  {
    id: "dish-mapo-wagyu",
    name: "A5 Wagyu & Smoked Tofu Mapo",
    chineseName: "\u548C\u725B\u718F\u8C46\u8150\u9EBB\u5A46",
    category: "Premium Beef",
    description: "Three-year aged Pixian chili bean paste infused with seared A5 Kagoshima beef trimmings, silken cedar-smoked tofu, and green Hanyuan peppercorns.",
    ingredients: ["A5 Wagyu beef", "Silken smoked tofu", "Pixian bean paste", "Hanyuan peppercorn"],
    price: 39,
    visualTone: "ink",
    spiceLevel: 3,
    dietary: ["Dairy-Free"],
    popular: true,
    available: true,
    prepMinutes: 18,
    servingPeriod: ["evening", "night"],
    optionGroups: [
      {
        id: "spice",
        name: "Heat Level",
        required: true,
        options: [
          { id: "mild", label: "Balanced Numbing", priceDelta: 0 },
          { id: "authentic", label: "Chef Authentic Heat", priceDelta: 0 }
        ]
      }
    ]
  },
  {
    id: "dish-seabass",
    name: "Steamed East Sea Bass in Aged Rice Wine",
    chineseName: "\u9673\u5E74\u82B1\u96D5\u84B8\u6D77\u9C78",
    category: "Seafood Selection",
    description: "Line-caught sea bass delicately steamed over Huadiao rice wine custard with fine ginger needles, spring onion oil, and silky fermented black bean glaze.",
    ingredients: ["Line-caught sea bass", "Ten-year Huadiao wine", "Ginger needles", "Sweet soy broth"],
    price: 46,
    visualTone: "celadon",
    spiceLevel: 0,
    dietary: ["Gluten-Free", "Dairy-Free"],
    chefSpecial: true,
    available: true,
    prepMinutes: 22,
    servingPeriod: ["evening", "night"],
    optionGroups: []
  },
  {
    id: "dish-prawns",
    name: "Longjing Tea River Prawns",
    chineseName: "\u9F8D\u4E95\u8766\u4EC1",
    category: "Seafood Selection",
    description: "West Lake classic reimagined with sweet crystal river prawns swiftly glazed in first-flush Longjing green tea infusion and delicate rice wine.",
    ingredients: ["Crystal river prawns", "First-flush Longjing tea", "Rice wine", "Egg white veil"],
    price: 38,
    visualTone: "jade",
    spiceLevel: 0,
    dietary: ["Gluten-Free", "Dairy-Free"],
    seasonal: true,
    available: true,
    prepMinutes: 14,
    servingPeriod: ["morning", "afternoon", "evening"],
    optionGroups: []
  },
  {
    id: "dish-lotus-tofu",
    name: "Braised Morels & House Stone Tofu",
    chineseName: "\u7F8A\u809A\u83CC\u71D2\u77F3\u78E8\u8C46\u8150",
    category: "Vegetarian Collection",
    description: "Warm organic soybean tofu ground in-house each dawn, gently braised with wild Yunnan morels in golden vegetable demi-glace.",
    ingredients: ["Stone-ground tofu", "Yunnan morel mushrooms", "Winter bamboo shoot", "Golden vegetable jus"],
    price: 29,
    visualTone: "stone",
    spiceLevel: 0,
    dietary: ["Vegan", "Gluten-Free", "Dairy-Free"],
    available: true,
    prepMinutes: 16,
    servingPeriod: ["afternoon", "evening", "night"],
    optionGroups: []
  },
  {
    id: "dish-black-sesame",
    name: "Warm Black Sesame & Yuzu Custard",
    chineseName: "\u9ED1\u829D\u9EBB\u67DA\u5B50\u5E03\u4E01",
    category: "Desserts",
    description: "Velvety stone-milled sesame panna cotta layered with candied pomelo peel, toasted buckwheat crunch, and cool mountain honey syrup.",
    ingredients: ["Roasted black sesame", "Yuzu zest", "Toasted buckwheat", "Mountain honey"],
    price: 15,
    visualTone: "ink",
    spiceLevel: 0,
    dietary: ["Vegetarian", "Gluten-Free"],
    popular: true,
    available: true,
    prepMinutes: 8,
    servingPeriod: ["morning", "afternoon", "evening", "night"],
    optionGroups: []
  },
  {
    id: "dish-osmanthus-jelly",
    name: "Snow Pear & Osmanthus Raindrop Terrine",
    chineseName: "\u6842\u82B1\u96EA\u68A8\u51CD",
    category: "Desserts",
    description: "Translucent floral gel\xE9e suspending poached Asian snow pear ribbons, sweet osmanthus blossoms, and chilled almond milk foam.",
    ingredients: ["Snow pear", "Dried osmanthus", "Sweet apricot kernel", "Raw cane sugar"],
    price: 14,
    visualTone: "celadon",
    spiceLevel: 0,
    dietary: ["Vegan", "Gluten-Free", "Dairy-Free"],
    seasonal: true,
    available: true,
    prepMinutes: 5,
    servingPeriod: ["morning", "afternoon", "evening", "night"],
    optionGroups: []
  },
  {
    id: "dish-oolong-tea",
    name: "High-Mountain Roasted Oolong Flight",
    chineseName: "\u9AD8\u5C71\u78B3\u7119\u70CF\u9F8D\u54C1\u98F2",
    category: "Beverages",
    description: "Three consecutive gongfu infusions of Alishan charcoal-roasted oolong served in handmade Yixing clayware with chilled mountain spring water.",
    ingredients: ["Whole-leaf Alishan oolong", "Filtered spring water"],
    price: 18,
    visualTone: "jade",
    spiceLevel: 0,
    dietary: ["Vegan", "Gluten-Free", "Dairy-Free"],
    available: true,
    prepMinutes: 6,
    servingPeriod: ["morning", "afternoon", "evening", "night"],
    optionGroups: []
  },
  {
    id: "dish-baijiu-highball",
    name: "Smoked Plum & Aged Oolong Highball",
    chineseName: "\u70CF\u6885\u70CF\u9F8D\u6C23\u6CE1\u98F2",
    category: "Beverages",
    description: "Zero-proof or baijiu-spiked botanical spritz crafted with house-smoked dark plum infusion, toasted barley tea, and fine mountain soda.",
    ingredients: ["Smoked dark plum", "Toasted oolong", "Bergamot peel", "Sparkling water"],
    price: 16,
    visualTone: "plum",
    spiceLevel: 0,
    dietary: ["Vegan", "Gluten-Free", "Dairy-Free"],
    available: true,
    prepMinutes: 4,
    servingPeriod: ["afternoon", "evening", "night"],
    optionGroups: [
      {
        id: "spirit",
        name: "Pour",
        required: true,
        options: [
          { id: "zero", label: "Zero-Proof Botanical", priceDelta: 0 },
          { id: "baijiu", label: "Craft Baijiu Infusion", priceDelta: 8 }
        ]
      }
    ]
  }
];
var INITIAL_TABLES = [
  { id: "tbl-01", label: "C1", zone: "Courtyard Pool", capacity: 2, active: true },
  { id: "tbl-02", label: "C2", zone: "Courtyard Pool", capacity: 4, active: true },
  { id: "tbl-03", label: "C3", zone: "Courtyard Pool", capacity: 4, active: true },
  { id: "tbl-04", label: "M1", zone: "Main Salon", capacity: 2, active: true },
  { id: "tbl-05", label: "M2", zone: "Main Salon", capacity: 4, active: true },
  { id: "tbl-06", label: "M3", zone: "Main Salon", capacity: 6, active: true },
  { id: "tbl-07", label: "G1", zone: "Moon Gate Alcove", capacity: 4, active: true },
  { id: "tbl-08", label: "T1", zone: "Tea Counter", capacity: 2, active: true },
  { id: "tbl-09", label: "T2", zone: "Tea Counter", capacity: 2, active: true },
  { id: "tbl-10", label: "P1", zone: "Private Room", capacity: 10, active: true }
];
var INITIAL_COUPONS = [
  {
    id: "cpn-first",
    code: "BLUESTONE15",
    title: "First Courtyard Order",
    description: "15% courtesy reduction on online pickup or delivery orders above $60.",
    type: "percent",
    value: 15,
    minOrder: 60,
    maxDiscount: 35,
    active: true,
    usedCount: 14,
    expiresAt: "2027-06-30"
  },
  {
    id: "cpn-tea",
    code: "MORNINGTEA",
    title: "Dim Sum & Tea Morning Privilege",
    description: "$12 off morning baskets and oolong flights on orders over $45.",
    type: "fixed",
    value: 12,
    minOrder: 45,
    active: true,
    usedCount: 8,
    expiresAt: "2027-03-31"
  },
  {
    id: "cpn-autumn",
    code: "CELADON20",
    title: "Chef Tasting Table Credit",
    description: "$20 off evening supper orders above $120.",
    type: "fixed",
    value: 20,
    minOrder: 120,
    active: true,
    usedCount: 5,
    expiresAt: "2027-12-31"
  }
];
var INITIAL_SETTINGS = {
  name: "Q\u012Bng Sh\u012B",
  chineseName: "\u9752\u77F3",
  tagline: "Contemporary Jiangnan & Architectural Cantonese Dining",
  phone: "+1 (212) 555-0184",
  email: "concierge@qingshi.dining",
  address: "418 Mercer Courtyard, West SoHo, New York, NY 10012",
  hours: {
    morning: "7:30 AM \u2013 11:30 AM",
    afternoon: "12:00 PM \u2013 4:30 PM",
    evening: "5:00 PM \u2013 8:00 PM",
    night: "8:00 PM \u2013 11:30 PM"
  },
  currencySymbol: "$",
  taxRate: 0.08875,
  deliveryFee: 8,
  freeDeliveryThreshold: 85,
  banner: {
    enabled: true,
    headline: "Winter Solstice Tea-Smoked Duck Tasting Now Available",
    detail: "Complimentary delivery on orders over $85 \xB7 Use code BLUESTONE15 for 15% off.",
    couponCode: "BLUESTONE15"
  }
};
function daysAgoIso(days, hour) {
  const d = /* @__PURE__ */ new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hour, 18, 0, 0);
  return d.toISOString();
}
function buildInitialOrders() {
  return [
    {
      id: "ord-1001",
      orderNumber: "QS-2601",
      customerName: "Claire Takahashi",
      customerEmail: "claire.t@example.com",
      customerPhone: "212-555-0121",
      fulfillment: "delivery",
      address: "82 Crosby St, Apt 4B, New York",
      items: [
        {
          dishId: "dish-tea-duck",
          name: "Jasmine Tea-Smoked Roast Duck",
          category: "Chef's Signature",
          unitPrice: 48,
          quantity: 1,
          selections: [{ groupId: "portion", groupName: "Cut", optionId: "half", label: "Half Bird (Plated)", priceDelta: 0 }],
          lineTotal: 48
        },
        {
          dishId: "dish-jade-xlb",
          name: "Emerald Jade Soup Dumplings",
          category: "Handmade Dumplings",
          unitPrice: 19,
          quantity: 2,
          selections: [],
          lineTotal: 38
        }
      ],
      subtotal: 86,
      discount: 0,
      tax: 7.63,
      deliveryFee: 0,
      total: 93.63,
      paymentMethod: "card_sandbox",
      paymentStatus: "Paid",
      status: "Completed",
      createdAt: daysAgoIso(6, 19),
      updatedAt: daysAgoIso(6, 20)
    },
    {
      id: "ord-1002",
      orderNumber: "QS-2602",
      customerName: "Daniel Okafor",
      customerEmail: "daniel.o@example.com",
      customerPhone: "212-555-0144",
      fulfillment: "pickup",
      items: [
        {
          dishId: "dish-short-rib",
          name: "Black Vinegar Braised Short Rib",
          category: "Premium Beef",
          unitPrice: 54,
          quantity: 2,
          selections: [],
          lineTotal: 108
        },
        {
          dishId: "dish-scallion-noodles",
          name: "Charred Scallion & King Oyster Noodles",
          category: "Wok-Fried Noodles",
          unitPrice: 24,
          quantity: 1,
          selections: [],
          lineTotal: 24
        }
      ],
      subtotal: 132,
      discount: 20,
      couponCode: "CELADON20",
      tax: 9.94,
      deliveryFee: 0,
      total: 121.94,
      paymentMethod: "card_sandbox",
      paymentStatus: "Paid",
      status: "Completed",
      createdAt: daysAgoIso(5, 20),
      updatedAt: daysAgoIso(5, 21)
    },
    {
      id: "ord-1003",
      orderNumber: "QS-2603",
      customerName: "Hannah Park",
      customerEmail: "hannah.p@example.com",
      customerPhone: "212-555-0168",
      fulfillment: "delivery",
      address: "115 Mercer St, Suite 7, New York",
      items: [
        {
          dishId: "dish-uni-fried-rice",
          name: "Sea Urchin & Heirloom Egg Fried Rice",
          category: "Signature Fried Rice",
          unitPrice: 36,
          quantity: 2,
          selections: [],
          lineTotal: 72
        },
        {
          dishId: "dish-seabass",
          name: "Steamed East Sea Bass in Aged Rice Wine",
          category: "Seafood Selection",
          unitPrice: 46,
          quantity: 1,
          selections: [],
          lineTotal: 46
        },
        {
          dishId: "dish-black-sesame",
          name: "Warm Black Sesame & Yuzu Custard",
          category: "Desserts",
          unitPrice: 15,
          quantity: 2,
          selections: [],
          lineTotal: 30
        }
      ],
      subtotal: 148,
      discount: 0,
      tax: 13.14,
      deliveryFee: 0,
      total: 161.14,
      paymentMethod: "card_sandbox",
      paymentStatus: "Paid",
      status: "Completed",
      createdAt: daysAgoIso(4, 18),
      updatedAt: daysAgoIso(4, 19)
    },
    {
      id: "ord-1004",
      orderNumber: "QS-2604",
      customerName: "Marcus Bellamy",
      customerEmail: "marcus.b@example.com",
      customerPhone: "212-555-0193",
      fulfillment: "pickup",
      items: [
        {
          dishId: "dish-crispy-chicken",
          name: "Sand-Ginger Crispy Three-Yellow Chicken",
          category: "Chinese Chicken",
          unitPrice: 34,
          quantity: 1,
          selections: [],
          lineTotal: 34
        },
        {
          dishId: "dish-prawns",
          name: "Longjing Tea River Prawns",
          category: "Seafood Selection",
          unitPrice: 38,
          quantity: 1,
          selections: [],
          lineTotal: 38
        }
      ],
      subtotal: 72,
      discount: 10.8,
      couponCode: "BLUESTONE15",
      tax: 5.43,
      deliveryFee: 0,
      total: 66.63,
      paymentMethod: "pay_at_pickup",
      paymentStatus: "Paid",
      status: "Completed",
      createdAt: daysAgoIso(3, 13),
      updatedAt: daysAgoIso(3, 14)
    },
    {
      id: "ord-1005",
      orderNumber: "QS-2605",
      customerName: "Sophia Chen",
      customerEmail: "sophia.c@example.com",
      customerPhone: "212-555-0155",
      fulfillment: "delivery",
      address: "29 Greene St, Fl 3, New York",
      items: [
        {
          dishId: "dish-tea-duck",
          name: "Jasmine Tea-Smoked Roast Duck",
          category: "Chef's Signature",
          unitPrice: 86,
          quantity: 1,
          selections: [{ groupId: "portion", groupName: "Cut", optionId: "whole", label: "Whole Bird with Steamed Pancakes", priceDelta: 38 }],
          lineTotal: 86
        },
        {
          dishId: "dish-mapo-wagyu",
          name: "A5 Wagyu & Smoked Tofu Mapo",
          category: "Premium Beef",
          unitPrice: 39,
          quantity: 1,
          selections: [],
          lineTotal: 39
        },
        {
          dishId: "dish-oolong-tea",
          name: "High-Mountain Roasted Oolong Flight",
          category: "Beverages",
          unitPrice: 18,
          quantity: 1,
          selections: [],
          lineTotal: 18
        }
      ],
      subtotal: 143,
      discount: 0,
      tax: 12.69,
      deliveryFee: 0,
      total: 155.69,
      paymentMethod: "card_sandbox",
      paymentStatus: "Paid",
      status: "Completed",
      createdAt: daysAgoIso(2, 19),
      updatedAt: daysAgoIso(2, 20)
    },
    {
      id: "ord-1006",
      orderNumber: "QS-2606",
      customerName: "Ethan Lindholm",
      customerEmail: "ethan.l@example.com",
      customerPhone: "212-555-0177",
      fulfillment: "pickup",
      items: [
        {
          dishId: "dish-jade-xlb",
          name: "Emerald Jade Soup Dumplings",
          category: "Handmade Dumplings",
          unitPrice: 30,
          quantity: 1,
          selections: [{ groupId: "count", groupName: "Basket Size", optionId: "ten", label: "10 Pieces", priceDelta: 11 }],
          lineTotal: 30
        },
        {
          dishId: "dish-scallion-noodles",
          name: "Charred Scallion & King Oyster Noodles",
          category: "Wok-Fried Noodles",
          unitPrice: 24,
          quantity: 2,
          selections: [],
          lineTotal: 48
        },
        {
          dishId: "dish-matsutake-soup",
          name: "Double-Boiled Matsutake Consomm\xE9",
          category: "Traditional Soups",
          unitPrice: 22,
          quantity: 1,
          selections: [],
          lineTotal: 22
        }
      ],
      subtotal: 100,
      discount: 0,
      tax: 8.88,
      deliveryFee: 0,
      total: 108.88,
      paymentMethod: "card_sandbox",
      paymentStatus: "Paid",
      status: "Preparing",
      createdAt: daysAgoIso(0, 12),
      updatedAt: daysAgoIso(0, 12)
    },
    {
      id: "ord-1007",
      orderNumber: "QS-2607",
      customerName: "Nadia Al-Mansoor",
      customerEmail: "nadia.m@example.com",
      customerPhone: "212-555-0132",
      fulfillment: "delivery",
      address: "45 Wooster St, Apt 2C, New York",
      items: [
        {
          dishId: "dish-short-rib",
          name: "Black Vinegar Braised Short Rib",
          category: "Premium Beef",
          unitPrice: 54,
          quantity: 1,
          selections: [],
          lineTotal: 54
        },
        {
          dishId: "dish-lotus-tofu",
          name: "Braised Morels & House Stone Tofu",
          category: "Vegetarian Collection",
          unitPrice: 29,
          quantity: 1,
          selections: [],
          lineTotal: 29
        }
      ],
      subtotal: 83,
      discount: 0,
      tax: 7.37,
      deliveryFee: 8,
      total: 98.37,
      paymentMethod: "card_sandbox",
      paymentStatus: "Paid",
      status: "Pending",
      createdAt: daysAgoIso(0, 18),
      updatedAt: daysAgoIso(0, 18)
    }
  ];
}
function buildInitialReservations() {
  const today = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  const tomorrow = new Date(Date.now() + 864e5).toISOString().slice(0, 10);
  return [
    {
      id: "rsv-101",
      confirmationCode: "RSV-4821",
      guestName: "Victoria Sterling",
      guestEmail: "victoria.s@example.com",
      guestPhone: "212-555-0118",
      date: today,
      timeSlot: "7:00 PM",
      guests: 4,
      seatingPreference: "Courtyard Pool",
      tableId: "tbl-02",
      tableLabel: "C2",
      specialRequests: "Anniversary celebration \u2014 low lighting near the reflection pool.",
      status: "Confirmed",
      createdAt: daysAgoIso(2, 14)
    },
    {
      id: "rsv-102",
      confirmationCode: "RSV-4829",
      guestName: "Julian Mercer",
      guestEmail: "julian.m@example.com",
      guestPhone: "212-555-0199",
      date: today,
      timeSlot: "8:00 PM",
      guests: 2,
      seatingPreference: "Tea Counter",
      tableId: "tbl-08",
      tableLabel: "T1",
      specialRequests: "Interested in the oolong tea pairing.",
      status: "Seated",
      createdAt: daysAgoIso(1, 10)
    },
    {
      id: "rsv-103",
      confirmationCode: "RSV-4842",
      guestName: "Mei-Ling Zhou",
      guestEmail: "meiling.z@example.com",
      guestPhone: "212-555-0162",
      date: tomorrow,
      timeSlot: "6:30 PM",
      guests: 6,
      seatingPreference: "Main Salon",
      tableId: "tbl-06",
      tableLabel: "M3",
      specialRequests: "Two guests vegetarian.",
      status: "Confirmed",
      createdAt: daysAgoIso(0, 9)
    }
  ];
}

// server/store.ts
var IS_VERCEL = Boolean(process.env.VERCEL || process.env.VERCEL_ENV);
var SEED_STORE_PATH = path.resolve(process.cwd(), "data", "store.json");
var DATA_DIR = IS_VERCEL ? path.join(os.tmpdir(), "qingshi-data") : path.resolve(process.cwd(), "data");
var STORE_PATH = path.resolve(DATA_DIR, "store.json");
function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}
function createDefaultStore() {
  const cms = createDefaultCmsConfig();
  const design = createDefaultDesignConfig();
  return {
    adminConfig: {
      passcodeHash: null,
      claimedAt: null
    },
    configVersion: 1,
    categories: [...MENU_CATEGORIES],
    menu: structuredClone(INITIAL_MENU).map((d) => ({
      ...d,
      costPrice: d.costPrice ?? Math.round(d.price * 0.31 * 100) / 100
    })),
    tables: structuredClone(INITIAL_TABLES).map((t) => ({ ...t, status: t.status ?? "Available" })),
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
        refundRequests: true
      },
      securitySettings: {
        sessionTimeoutHours: 168,
        requireStrongPasswords: true,
        auditRetentionDays: 180
      }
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
        id: "ver-cms-init",
        kind: "cms",
        label: "Initial Published Configuration",
        actorName: "System",
        createdAt: (/* @__PURE__ */ new Date()).toISOString(),
        snapshot: structuredClone(cms)
      },
      {
        id: "ver-design-init",
        kind: "design",
        label: "Initial 4-Period Theme Palette",
        actorName: "System",
        createdAt: (/* @__PURE__ */ new Date()).toISOString(),
        snapshot: structuredClone(design)
      }
    ]
  };
}
function hydrateLegacyStore(parsed) {
  if (!parsed.adminConfig) parsed.adminConfig = { passcodeHash: null, claimedAt: null };
  if (typeof parsed.configVersion !== "number") parsed.configVersion = 1;
  if (!Array.isArray(parsed.categories) || parsed.categories.length === 0) {
    parsed.categories = [...MENU_CATEGORIES];
  }
  for (const dish of parsed.menu) {
    const seed = INITIAL_MENU.find((s) => s.id === dish.id);
    if (seed) {
      if (dish.rating === void 0 && seed.rating !== void 0) dish.rating = seed.rating;
      if (dish.reviewCount === void 0 && seed.reviewCount !== void 0) dish.reviewCount = seed.reviewCount;
      if (!dish.technique && seed.technique) dish.technique = seed.technique;
      if (!dish.flavorProfile && seed.flavorProfile) dish.flavorProfile = seed.flavorProfile;
      if (dish.compareAtPrice === void 0 && seed.compareAtPrice !== void 0) {
        dish.compareAtPrice = seed.compareAtPrice;
      }
    }
    if (dish.costPrice === void 0) {
      dish.costPrice = Math.round(dish.price * 0.31 * 100) / 100;
    }
  }
  for (const t of parsed.tables) {
    if (!t.status) t.status = "Available";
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
      refundRequests: true
    };
  }
  if (!parsed.settings.securitySettings) {
    parsed.settings.securitySettings = {
      sessionTimeoutHours: 168,
      requireStrongPasswords: true,
      auditRetentionDays: 180
    };
  }
  if (parsed.settings.deliveryRadiusKm === void 0) parsed.settings.deliveryRadiusKm = 8;
  if (parsed.settings.avgPrepMinutes === void 0) parsed.settings.avgPrepMinutes = 22;
  if (parsed.settings.minDeliveryOrder === void 0) parsed.settings.minDeliveryOrder = 25;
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
var cachedStore = null;
function getStore() {
  if (cachedStore) return cachedStore;
  const sourcePath = fs.existsSync(STORE_PATH) ? STORE_PATH : IS_VERCEL && fs.existsSync(SEED_STORE_PATH) ? SEED_STORE_PATH : null;
  if (sourcePath) {
    try {
      const raw = fs.readFileSync(sourcePath, "utf-8");
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.menu) && parsed.settings) {
        cachedStore = hydrateLegacyStore(parsed);
        if (sourcePath !== STORE_PATH) saveStore(cachedStore);
        return cachedStore;
      }
    } catch (err) {
      console.error("Failed to read store.json, initializing fresh store:", err);
    }
  }
  cachedStore = createDefaultStore();
  saveStore(cachedStore);
  return cachedStore;
}
function saveStore(store) {
  cachedStore = store;
  try {
    ensureDir();
    const tmpPath = `${STORE_PATH}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), "utf-8");
    fs.renameSync(tmpPath, STORE_PATH);
  } catch (err) {
    console.error("Failed to persist store.json:", err);
  }
}
function bumpConfigVersion(store) {
  store.configVersion = (store.configVersion ?? 0) + 1;
}
function appendAudit(store, entry) {
  const item = {
    id: `aud-${crypto2.randomUUID().slice(0, 8)}`,
    ...entry,
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  store.auditLogs.unshift(item);
  if (store.auditLogs.length > 400) {
    store.auditLogs = store.auditLogs.slice(0, 400);
  }
}
function pushNotification(store, notif) {
  const item = {
    id: `ntf-${crypto2.randomUUID().slice(0, 8)}`,
    ...notif,
    read: false,
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  store.notifications.unshift(item);
  if (store.notifications.length > 150) {
    store.notifications = store.notifications.slice(0, 150);
  }
}
function syncDishAvailabilityFromInventory(store) {
  const changed = [];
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
        type: "inventory",
        severity: "critical",
        title: `Dish auto-paused: ${dish.name}`,
        message: `Linked ingredient depleted. Restock to restore ordering.`,
        targetModule: "menu-inventory"
      });
    } else if (!anyOut && !dish.available) {
      dish.available = true;
      changed.push(`${dish.name} restored to available`);
    }
  }
  return changed;
}

// server/adminRoutes.ts
function roundMoney2(n) {
  return Math.round(n * 100) / 100;
}
function isValidEmail(v) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
}
function sanitizeSafeUrl(val) {
  if (typeof val !== "string" || !val.trim()) return void 0;
  const trimmed = val.trim();
  if (trimmed.startsWith("/") || trimmed.startsWith("#")) return trimmed;
  try {
    const u = new URL(trimmed);
    if (u.protocol === "https:" || u.protocol === "http:") return trimmed;
  } catch {
    return void 0;
  }
  return void 0;
}
function actorInfo(req) {
  return {
    actorName: req.auth?.name ?? "Director",
    actorRole: req.auth?.roleName ?? "Super Admin"
  };
}
function registerEnterpriseAdminRoutes(app2) {
  app2.get("/api/admin/workspace", requireAdmin, (req, res) => {
    const store = getStore();
    const role = store.roles.find((r) => r.id === req.auth?.roleId) ?? store.roles[0];
    res.json({
      me: {
        id: req.auth?.sub ?? "admin",
        name: req.auth?.name ?? "Director",
        email: req.auth?.email ?? "",
        roleId: req.auth?.roleId ?? "super_admin",
        roleName: req.auth?.roleName ?? role?.name ?? "Super Admin",
        permissions: req.auth?.roleId === "super_admin" || !req.auth?.roleId ? ALL_PERMISSIONS : req.auth?.permissions ?? []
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
      auditLogs: store.auditLogs.slice(0, 120)
    });
  });
  app2.put("/api/admin/dashboard-widgets", requirePermission("dashboard.view"), (req, res) => {
    const store = getStore();
    if (!Array.isArray(req.body?.widgets)) {
      res.status(400).json({ error: "Widgets array is required." });
      return;
    }
    const sanitized = req.body.widgets.filter((w) => w && typeof w.id === "string").map((w) => ({
      id: w.id,
      title: String(w.title ?? w.id).slice(0, 60),
      visible: Boolean(w.visible),
      span: [1, 2, 3].includes(Number(w.span)) ? Number(w.span) : 1
    }));
    store.dashboardWidgets = sanitized;
    saveStore(store);
    res.json({ dashboardWidgets: store.dashboardWidgets });
  });
  app2.get("/api/admin/analytics/enterprise", requirePermission("analytics.view", "finance.view"), (req, res) => {
    const store = getStore();
    const range = typeof req.query.range === "string" ? req.query.range : "30d";
    const startDate = typeof req.query.start === "string" ? req.query.start : void 0;
    const endDate = typeof req.query.end === "string" ? req.query.end : void 0;
    res.json(computeEnterpriseAnalytics(store, range, startDate, endDate));
  });
  app2.post("/api/admin/categories", requirePermission("menu.manage"), (req, res) => {
    const store = getStore();
    const name = String(req.body?.name ?? "").trim().slice(0, 40);
    if (name.length < 2) {
      res.status(400).json({ error: "Category name is required." });
      return;
    }
    if (!store.categories.includes(name)) {
      store.categories.push(name);
      bumpConfigVersion(store);
      appendAudit(store, { ...actorInfo(req), action: "CREATE", module: "Menu", summary: `Added category "${name}"` });
      saveStore(store);
    }
    res.status(201).json({ categories: store.categories });
  });
  app2.delete("/api/admin/categories/:name", requirePermission("menu.manage"), (req, res) => {
    const store = getStore();
    const target = decodeURIComponent(req.params.name);
    store.categories = store.categories.filter((c) => c !== target);
    bumpConfigVersion(store);
    appendAudit(store, { ...actorInfo(req), action: "DELETE", module: "Menu", summary: `Removed category "${target}"` });
    saveStore(store);
    res.json({ categories: store.categories });
  });
  app2.post("/api/admin/tables", requirePermission("tables.manage"), (req, res) => {
    const store = getStore();
    const b = req.body ?? {};
    const label = String(b.label ?? "").trim().slice(0, 24);
    const capacity = Math.max(1, Math.min(20, Math.floor(Number(b.capacity ?? 4))));
    const validZones = [
      "Courtyard Pool",
      "Main Salon",
      "Moon Gate Alcove",
      "Tea Counter",
      "Private Room"
    ];
    const zone = validZones.includes(b.zone) ? b.zone : "Main Salon";
    if (!label) {
      res.status(400).json({ error: "Table label is required." });
      return;
    }
    const table = {
      id: `tbl-${crypto3.randomUUID().slice(0, 6)}`,
      label,
      zone,
      capacity,
      status: "Available",
      active: b.active !== false
    };
    store.tables.push(table);
    appendAudit(store, { ...actorInfo(req), action: "CREATE", module: "Tables", summary: `Created table ${label} (${zone}, ${capacity} seats)` });
    saveStore(store);
    res.status(201).json({ table, tables: store.tables });
  });
  app2.patch("/api/admin/tables/:id", requirePermission("tables.manage"), (req, res) => {
    const store = getStore();
    const tbl = store.tables.find((t) => t.id === req.params.id);
    if (!tbl) {
      res.status(404).json({ error: "Table not found." });
      return;
    }
    const b = req.body ?? {};
    if (typeof b.label === "string" && b.label.trim()) tbl.label = b.label.trim().slice(0, 24);
    if (typeof b.capacity === "number") tbl.capacity = Math.max(1, Math.min(20, Math.floor(b.capacity)));
    if (typeof b.active === "boolean") tbl.active = b.active;
    if (["Available", "Occupied", "Reserved", "Cleaning"].includes(b.status)) {
      tbl.status = b.status;
    }
    if (["Courtyard Pool", "Main Salon", "Moon Gate Alcove", "Tea Counter", "Private Room"].includes(b.zone)) {
      tbl.zone = b.zone;
    }
    saveStore(store);
    res.json({ table: tbl });
  });
  app2.delete("/api/admin/tables/:id", requirePermission("tables.manage"), (req, res) => {
    const store = getStore();
    store.tables = store.tables.filter((t) => t.id !== req.params.id);
    appendAudit(store, { ...actorInfo(req), action: "DELETE", module: "Tables", summary: `Deleted table ${req.params.id}` });
    saveStore(store);
    res.json({ deleted: true });
  });
  app2.patch("/api/admin/orders/:id/ops", requirePermission("orders.manage", "kitchen.manage"), (req, res) => {
    const store = getStore();
    const order = store.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: "Order not found." });
      return;
    }
    if (typeof req.body?.courierName === "string") {
      order.courierName = req.body.courierName.trim().slice(0, 60) || void 0;
    }
    if (["normal", "high", "rush"].includes(req.body?.priority)) {
      order.priority = req.body.priority;
    }
    order.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    appendAudit(store, { ...actorInfo(req), action: "UPDATE", module: "Orders", summary: `Updated operations metadata on ${order.orderNumber}` });
    saveStore(store);
    res.json({ order });
  });
  app2.post("/api/admin/suppliers", requirePermission("inventory.manage"), (req, res) => {
    const store = getStore();
    const b = req.body ?? {};
    const name = String(b.name ?? "").trim();
    if (!name) {
      res.status(400).json({ error: "Supplier name is required." });
      return;
    }
    const supplier = {
      id: `sup-${crypto3.randomUUID().slice(0, 6)}`,
      name: name.slice(0, 80),
      contactName: String(b.contactName ?? "").trim().slice(0, 60),
      email: String(b.email ?? "").trim().slice(0, 80),
      phone: String(b.phone ?? "").trim().slice(0, 30),
      category: String(b.category ?? "General").trim().slice(0, 40),
      leadTimeDays: Math.max(1, Math.min(60, Number(b.leadTimeDays ?? 2)))
    };
    store.suppliers.push(supplier);
    appendAudit(store, { ...actorInfo(req), action: "CREATE", module: "Inventory", summary: `Added supplier ${supplier.name}` });
    saveStore(store);
    res.status(201).json({ supplier });
  });
  app2.post("/api/admin/ingredients", requirePermission("inventory.manage"), (req, res) => {
    const store = getStore();
    const b = req.body ?? {};
    const name = String(b.name ?? "").trim();
    if (!name) {
      res.status(400).json({ error: "Ingredient name is required." });
      return;
    }
    const ing = {
      id: `ing-${crypto3.randomUUID().slice(0, 6)}`,
      sku: String(b.sku ?? `SKU-${Math.floor(100 + Math.random() * 900)}`).trim().slice(0, 20),
      name: name.slice(0, 80),
      category: String(b.category ?? "Pantry").trim().slice(0, 40),
      unit: String(b.unit ?? "kg").trim().slice(0, 16),
      stockQty: Math.max(0, Number(b.stockQty ?? 0)),
      reorderLevel: Math.max(0, Number(b.reorderLevel ?? 5)),
      unitCost: Math.max(0, roundMoney2(Number(b.unitCost ?? 0))),
      supplierId: typeof b.supplierId === "string" && b.supplierId ? b.supplierId : void 0,
      linkedDishIds: Array.isArray(b.linkedDishIds) ? b.linkedDishIds.map(String) : [],
      autoDisableDish: Boolean(b.autoDisableDish),
      lastRestockedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    store.ingredients.unshift(ing);
    syncDishAvailabilityFromInventory(store);
    bumpConfigVersion(store);
    appendAudit(store, { ...actorInfo(req), action: "CREATE", module: "Inventory", summary: `Added ingredient ${ing.name}` });
    saveStore(store);
    res.status(201).json({ ingredient: ing, menu: store.menu });
  });
  app2.post("/api/admin/ingredients/:id/adjust", requirePermission("inventory.manage"), (req, res) => {
    const store = getStore();
    const ing = store.ingredients.find((i) => i.id === req.params.id);
    if (!ing) {
      res.status(404).json({ error: "Ingredient not found." });
      return;
    }
    const type = ["restock", "usage", "adjustment", "waste"].includes(req.body?.type) ? req.body.type : "adjustment";
    const rawDelta = Number(req.body?.qtyDelta ?? 0);
    if (Number.isNaN(rawDelta) || rawDelta === 0) {
      res.status(400).json({ error: "Non-zero quantity adjustment required." });
      return;
    }
    const signedDelta = type === "restock" ? Math.abs(rawDelta) : type === "usage" || type === "waste" ? -Math.abs(rawDelta) : rawDelta;
    ing.stockQty = Math.max(0, roundMoney2(ing.stockQty + signedDelta));
    if (type === "restock") ing.lastRestockedAt = (/* @__PURE__ */ new Date()).toISOString();
    const movement = {
      id: `mov-${crypto3.randomUUID().slice(0, 8)}`,
      ingredientId: ing.id,
      ingredientName: ing.name,
      type,
      qtyDelta: signedDelta,
      costTotal: roundMoney2(Math.abs(signedDelta) * ing.unitCost),
      note: String(req.body?.note ?? "").trim().slice(0, 140) || `Manual ${type}`,
      actor: req.auth?.name ?? "Director",
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    store.stockMovements.unshift(movement);
    if (ing.stockQty <= ing.reorderLevel && ing.stockQty > 0) {
      pushNotification(store, {
        type: "inventory",
        severity: "warning",
        title: `Low stock: ${ing.name}`,
        message: `${ing.stockQty} ${ing.unit} left (reorder at ${ing.reorderLevel} ${ing.unit}).`,
        targetModule: "menu-inventory"
      });
    }
    const dishChanges = syncDishAvailabilityFromInventory(store);
    bumpConfigVersion(store);
    appendAudit(store, {
      ...actorInfo(req),
      action: "STOCK_ADJUST",
      module: "Inventory",
      summary: `${type.toUpperCase()} ${ing.name} by ${signedDelta} ${ing.unit} (now ${ing.stockQty})`
    });
    saveStore(store);
    res.json({ ingredient: ing, movement, dishChanges, menu: store.menu });
  });
  app2.patch("/api/admin/ingredients/:id", requirePermission("inventory.manage"), (req, res) => {
    const store = getStore();
    const ing = store.ingredients.find((i) => i.id === req.params.id);
    if (!ing) {
      res.status(404).json({ error: "Ingredient not found." });
      return;
    }
    const b = req.body ?? {};
    if (typeof b.autoDisableDish === "boolean") ing.autoDisableDish = b.autoDisableDish;
    if (typeof b.reorderLevel === "number") ing.reorderLevel = Math.max(0, b.reorderLevel);
    if (typeof b.unitCost === "number") ing.unitCost = Math.max(0, roundMoney2(b.unitCost));
    if (Array.isArray(b.linkedDishIds)) ing.linkedDishIds = b.linkedDishIds.map(String);
    syncDishAvailabilityFromInventory(store);
    bumpConfigVersion(store);
    saveStore(store);
    res.json({ ingredient: ing, menu: store.menu });
  });
  app2.post("/api/admin/expenses", requirePermission("finance.manage"), (req, res) => {
    const store = getStore();
    const b = req.body ?? {};
    const amount = Number(b.amount);
    if (Number.isNaN(amount) || amount <= 0) {
      res.status(400).json({ error: "Positive expense amount required." });
      return;
    }
    const validCats = [
      "Ingredients",
      "Labor",
      "Rent & Utilities",
      "Marketing",
      "Equipment",
      "Packaging",
      "Other"
    ];
    const validPm = ["Bank Transfer", "Corporate Card", "Cash", "Check"];
    const exp = {
      id: `exp-${crypto3.randomUUID().slice(0, 8)}`,
      date: /^\d{4}-\d{2}-\d{2}$/.test(String(b.date ?? "")) ? String(b.date) : (/* @__PURE__ */ new Date()).toISOString().slice(0, 10),
      category: validCats.includes(b.category) ? b.category : "Other",
      vendor: String(b.vendor ?? "Vendor").trim().slice(0, 80),
      description: String(b.description ?? "").trim().slice(0, 180),
      amount: roundMoney2(amount),
      paymentMethod: validPm.includes(b.paymentMethod) ? b.paymentMethod : "Corporate Card",
      recurring: Boolean(b.recurring),
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    store.expenses.unshift(exp);
    appendAudit(store, {
      ...actorInfo(req),
      action: "CREATE",
      module: "Finance",
      summary: `Logged expense $${exp.amount.toFixed(2)} (${exp.category} \xB7 ${exp.vendor})`
    });
    saveStore(store);
    res.status(201).json({ expense: exp });
  });
  app2.delete("/api/admin/expenses/:id", requirePermission("finance.manage"), (req, res) => {
    const store = getStore();
    store.expenses = store.expenses.filter((e) => e.id !== req.params.id);
    appendAudit(store, { ...actorInfo(req), action: "DELETE", module: "Finance", summary: `Deleted expense ${req.params.id}` });
    saveStore(store);
    res.json({ deleted: true });
  });
  app2.post("/api/admin/refunds", requirePermission("finance.manage"), (req, res) => {
    const store = getStore();
    const b = req.body ?? {};
    const order = store.orders.find((o) => o.id === String(b.orderId ?? "") || o.orderNumber === String(b.orderId ?? ""));
    if (!order) {
      res.status(404).json({ error: "Order not found." });
      return;
    }
    const amount = roundMoney2(Number(b.amount ?? order.total));
    if (Number.isNaN(amount) || amount <= 0 || amount > order.total) {
      res.status(400).json({ error: `Refund must be between $0.01 and $${order.total.toFixed(2)}.` });
      return;
    }
    const refund = {
      id: `rfd-${crypto3.randomUUID().slice(0, 8)}`,
      orderId: order.id,
      orderNumber: order.orderNumber,
      customerName: order.customerName,
      amount,
      reason: String(b.reason ?? "Customer request").trim().slice(0, 200),
      status: "Processed",
      processedBy: req.auth?.name ?? "Director",
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    store.refunds.unshift(refund);
    order.paymentStatus = amount >= order.total ? "Refunded" : "Partial Refund";
    order.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    pushNotification(store, {
      type: "refund",
      severity: "warning",
      title: `Refund processed: ${order.orderNumber}`,
      message: `$${amount.toFixed(2)} refunded to ${order.customerName}.`,
      targetModule: "finance-refunds"
    });
    appendAudit(store, {
      ...actorInfo(req),
      action: "REFUND",
      module: "Finance",
      summary: `Refunded $${amount.toFixed(2)} on ${order.orderNumber}`
    });
    saveStore(store);
    res.status(201).json({ refund, order });
  });
  app2.post("/api/admin/campaigns", requirePermission("marketing.manage"), (req, res) => {
    const store = getStore();
    const b = req.body ?? {};
    const title = String(b.title ?? "").trim();
    if (!title) {
      res.status(400).json({ error: "Campaign title is required." });
      return;
    }
    const cmp = {
      id: `cmp-${crypto3.randomUUID().slice(0, 8)}`,
      title: title.slice(0, 90),
      channel: ["Email", "Homepage Banner", "Social", "In-Store", "Popup"].includes(b.channel) ? b.channel : "Email",
      status: ["Draft", "Scheduled", "Active", "Ended"].includes(b.status) ? b.status : "Draft",
      targetSegment: ["All Guests", "VIP", "Returning", "New"].includes(b.targetSegment) ? b.targetSegment : "All Guests",
      couponCode: b.couponCode ? String(b.couponCode).trim().toUpperCase() : void 0,
      budget: Math.max(0, roundMoney2(Number(b.budget ?? 0))),
      startDate: String(b.startDate ?? (/* @__PURE__ */ new Date()).toISOString().slice(0, 10)),
      endDate: String(b.endDate ?? "2027-03-31"),
      subject: b.subject ? String(b.subject).trim().slice(0, 120) : void 0,
      message: String(b.message ?? "").trim().slice(0, 400),
      impressions: 0,
      clicks: 0,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    store.campaigns.unshift(cmp);
    appendAudit(store, { ...actorInfo(req), action: "CREATE", module: "Marketing", summary: `Created campaign "${cmp.title}"` });
    saveStore(store);
    res.status(201).json({ campaign: cmp });
  });
  app2.patch("/api/admin/campaigns/:id", requirePermission("marketing.manage"), (req, res) => {
    const store = getStore();
    const cmp = store.campaigns.find((c) => c.id === req.params.id);
    if (!cmp) {
      res.status(404).json({ error: "Campaign not found." });
      return;
    }
    if (["Draft", "Scheduled", "Active", "Ended"].includes(req.body?.status)) cmp.status = req.body.status;
    if (typeof req.body?.title === "string" && req.body.title.trim()) cmp.title = req.body.title.trim().slice(0, 90);
    if (typeof req.body?.budget === "number") cmp.budget = Math.max(0, roundMoney2(req.body.budget));
    saveStore(store);
    res.json({ campaign: cmp });
  });
  app2.delete("/api/admin/campaigns/:id", requirePermission("marketing.manage"), (req, res) => {
    const store = getStore();
    store.campaigns = store.campaigns.filter((c) => c.id !== req.params.id);
    saveStore(store);
    res.json({ deleted: true });
  });
  app2.post("/api/admin/reviews", requirePermission("customers.manage", "marketing.manage"), (req, res) => {
    const store = getStore();
    const b = req.body ?? {};
    const rev = {
      id: `rev-${crypto3.randomUUID().slice(0, 8)}`,
      author: String(b.author ?? "Guest").trim().slice(0, 60),
      role: String(b.role ?? "Verified Diner").trim().slice(0, 80),
      rating: Math.max(1, Math.min(5, Number(b.rating ?? 5))),
      dishId: typeof b.dishId === "string" ? b.dishId : void 0,
      dishName: typeof b.dishName === "string" ? b.dishName : void 0,
      quote: String(b.quote ?? "").trim().slice(0, 420),
      status: ["Approved", "Pending", "Hidden"].includes(b.status) ? b.status : "Approved",
      verified: Boolean(b.verified),
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    store.reviews.unshift(rev);
    bumpConfigVersion(store);
    saveStore(store);
    res.status(201).json({ review: rev });
  });
  app2.patch("/api/admin/reviews/:id", requirePermission("customers.manage", "marketing.manage"), (req, res) => {
    const store = getStore();
    const rev = store.reviews.find((r) => r.id === req.params.id);
    if (!rev) {
      res.status(404).json({ error: "Review not found." });
      return;
    }
    if (["Approved", "Pending", "Hidden"].includes(req.body?.status)) rev.status = req.body.status;
    if (typeof req.body?.verified === "boolean") rev.verified = req.body.verified;
    bumpConfigVersion(store);
    saveStore(store);
    res.json({ review: rev });
  });
  app2.delete("/api/admin/reviews/:id", requirePermission("customers.manage", "marketing.manage"), (req, res) => {
    const store = getStore();
    store.reviews = store.reviews.filter((r) => r.id !== req.params.id);
    bumpConfigVersion(store);
    saveStore(store);
    res.json({ deleted: true });
  });
  app2.put("/api/admin/loyalty", requirePermission("marketing.manage"), (req, res) => {
    const store = getStore();
    const b = req.body ?? {};
    store.loyaltyConfig = {
      enabled: Boolean(b.enabled),
      pointsPerDollar: Math.max(1, Number(b.pointsPerDollar ?? 10)),
      pointRedemptionValue: Math.max(0.01, Number(b.pointRedemptionValue ?? 0.05)),
      welcomeBonus: Math.max(0, Number(b.welcomeBonus ?? 150)),
      tiers: Array.isArray(b.tiers) ? b.tiers : store.loyaltyConfig.tiers
    };
    appendAudit(store, { ...actorInfo(req), action: "UPDATE", module: "Marketing", summary: "Updated loyalty program configuration" });
    saveStore(store);
    res.json({ loyaltyConfig: store.loyaltyConfig });
  });
  app2.delete("/api/admin/subscribers/:id", requirePermission("marketing.manage"), (req, res) => {
    const store = getStore();
    store.subscribers = store.subscribers.filter((s) => s.id !== req.params.id);
    saveStore(store);
    res.json({ deleted: true });
  });
  app2.post("/api/newsletter/subscribe", (req, res) => {
    const store = getStore();
    const email = String(req.body?.email ?? "").trim().toLowerCase();
    const name = String(req.body?.name ?? "").trim().slice(0, 60);
    if (!isValidEmail(email)) {
      res.status(400).json({ error: "Please enter a valid email address." });
      return;
    }
    const existing = store.subscribers.find((s) => s.email.toLowerCase() === email);
    if (existing) {
      existing.status = "Active";
      saveStore(store);
      res.json({ subscribed: true, message: "You are subscribed to the Courtyard Ledger." });
      return;
    }
    store.subscribers.unshift({
      id: `sub-${crypto3.randomUUID().slice(0, 8)}`,
      email,
      name: name || "Guest",
      source: String(req.body?.source ?? "Website Footer").slice(0, 40),
      status: "Active",
      subscribedAt: (/* @__PURE__ */ new Date()).toISOString()
    });
    saveStore(store);
    res.status(201).json({ subscribed: true, message: "Welcome to the Courtyard Ledger." });
  });
  app2.post("/api/campaigns/:id/track", (req, res) => {
    const store = getStore();
    const cmp = store.campaigns.find((c) => c.id === req.params.id);
    if (!cmp) {
      res.status(404).json({ error: "Campaign not found." });
      return;
    }
    if (req.body?.event === "click") cmp.clicks += 1;
    else cmp.impressions += 1;
    saveStore(store);
    res.json({ ok: true });
  });
  app2.put("/api/admin/cms/draft", requirePermission("cms.edit"), (req, res) => {
    const store = getStore();
    const incoming = req.body?.cms;
    if (!incoming) {
      res.status(400).json({ error: "CMS payload required." });
      return;
    }
    const next = {
      ...store.cmsDraft,
      homepageSections: Array.isArray(incoming.homepageSections) ? incoming.homepageSections.map((s) => ({
        ...s,
        ctaTarget: s.ctaTarget ? sanitizeSafeUrl(s.ctaTarget) ?? s.ctaTarget : void 0,
        imageUrl: s.imageUrl ? sanitizeSafeUrl(s.imageUrl) : void 0
      })) : store.cmsDraft.homepageSections,
      pages: Array.isArray(incoming.pages) ? incoming.pages.map((p) => ({
        ...p,
        imageUrl: p.imageUrl ? sanitizeSafeUrl(p.imageUrl) : void 0
      })) : store.cmsDraft.pages,
      header: incoming.header ? {
        ...store.cmsDraft.header,
        ...incoming.header,
        logoUrl: incoming.header.logoUrl ? sanitizeSafeUrl(incoming.header.logoUrl) : void 0
      } : store.cmsDraft.header,
      footer: incoming.footer ? { ...store.cmsDraft.footer, ...incoming.footer } : store.cmsDraft.footer,
      popup: incoming.popup ? { ...store.cmsDraft.popup, ...incoming.popup } : store.cmsDraft.popup,
      seo: incoming.seo ? { ...store.cmsDraft.seo, ...incoming.seo } : store.cmsDraft.seo,
      faqItems: Array.isArray(incoming.faqItems) ? incoming.faqItems : store.cmsDraft.faqItems,
      updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
      updatedBy: req.auth?.name ?? "Director"
    };
    store.cmsDraft = next;
    appendAudit(store, { ...actorInfo(req), action: "CMS_DRAFT", module: "Website CMS", summary: "Saved CMS draft changes" });
    saveStore(store);
    res.json({ cmsDraft: store.cmsDraft });
  });
  app2.post("/api/admin/cms/publish", requirePermission("cms.publish"), (req, res) => {
    const store = getStore();
    const label = String(req.body?.label ?? "Manual CMS Publish").trim().slice(0, 80);
    const now = (/* @__PURE__ */ new Date()).toISOString();
    store.cmsDraft.publishedAt = now;
    store.cmsDraft.updatedAt = now;
    store.cmsDraft.updatedBy = req.auth?.name ?? "Director";
    store.cmsPublished = structuredClone(store.cmsDraft);
    const version = {
      id: `ver-cms-${crypto3.randomUUID().slice(0, 6)}`,
      kind: "cms",
      label,
      actorName: req.auth?.name ?? "Director",
      createdAt: now,
      snapshot: structuredClone(store.cmsPublished)
    };
    store.configVersions.unshift(version);
    if (store.configVersions.length > 40) store.configVersions = store.configVersions.slice(0, 40);
    bumpConfigVersion(store);
    pushNotification(store, {
      type: "cms",
      severity: "success",
      title: "Website CMS Published",
      message: `"${label}" is now live on the storefront.`,
      targetModule: "cms-homepage"
    });
    appendAudit(store, { ...actorInfo(req), action: "CMS_PUBLISH", module: "Website CMS", summary: `Published CMS: "${label}"` });
    saveStore(store);
    res.json({ cmsPublished: store.cmsPublished, cmsDraft: store.cmsDraft, configVersions: store.configVersions.slice(0, 30), configVersion: store.configVersion });
  });
  app2.post("/api/admin/cms/reset", requirePermission("cms.publish"), (req, res) => {
    const store = getStore();
    const fresh = createDefaultCmsConfig();
    store.cmsDraft = structuredClone(fresh);
    appendAudit(store, { ...actorInfo(req), action: "CMS_RESET", module: "Website CMS", summary: "Reset CMS draft to defaults" });
    saveStore(store);
    res.json({ cmsDraft: store.cmsDraft });
  });
  app2.put("/api/admin/design/draft", requirePermission("design.manage"), (req, res) => {
    const store = getStore();
    const incoming = req.body?.design;
    if (!incoming) {
      res.status(400).json({ error: "Design payload required." });
      return;
    }
    store.designDraft = {
      ...store.designDraft,
      ...incoming,
      themes: incoming.themes ? { ...store.designDraft.themes, ...incoming.themes } : store.designDraft.themes,
      autoSchedule: incoming.autoSchedule ? { ...store.designDraft.autoSchedule, ...incoming.autoSchedule } : store.designDraft.autoSchedule,
      typography: incoming.typography ? { ...store.designDraft.typography, ...incoming.typography } : store.designDraft.typography,
      appearance: incoming.appearance ? { ...store.designDraft.appearance, ...incoming.appearance } : store.designDraft.appearance,
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    appendAudit(store, { ...actorInfo(req), action: "DESIGN_DRAFT", module: "Design", summary: "Saved theme & appearance draft" });
    saveStore(store);
    res.json({ designDraft: store.designDraft });
  });
  app2.post("/api/admin/design/publish", requirePermission("design.manage"), (req, res) => {
    const store = getStore();
    const label = String(req.body?.label ?? "Theme & Appearance Publish").trim().slice(0, 80);
    const now = (/* @__PURE__ */ new Date()).toISOString();
    store.designDraft.publishedAt = now;
    store.designDraft.updatedAt = now;
    store.designPublished = structuredClone(store.designDraft);
    const version = {
      id: `ver-des-${crypto3.randomUUID().slice(0, 6)}`,
      kind: "design",
      label,
      actorName: req.auth?.name ?? "Director",
      createdAt: now,
      snapshot: structuredClone(store.designPublished)
    };
    store.configVersions.unshift(version);
    bumpConfigVersion(store);
    pushNotification(store, {
      type: "cms",
      severity: "success",
      title: "Design Theme Published",
      message: `"${label}" is live across the storefront.`,
      targetModule: "design-themes"
    });
    appendAudit(store, { ...actorInfo(req), action: "DESIGN_PUBLISH", module: "Design", summary: `Published design: "${label}"` });
    saveStore(store);
    res.json({ designPublished: store.designPublished, designDraft: store.designDraft, configVersions: store.configVersions.slice(0, 30), configVersion: store.configVersion });
  });
  app2.post("/api/admin/design/reset", requirePermission("design.manage"), (req, res) => {
    const store = getStore();
    store.designDraft = createDefaultDesignConfig();
    saveStore(store);
    res.json({ designDraft: store.designDraft });
  });
  app2.post("/api/admin/versions/:id/restore", requirePermission("cms.publish", "design.manage"), (req, res) => {
    const store = getStore();
    const ver = store.configVersions.find((v) => v.id === req.params.id);
    if (!ver) {
      res.status(404).json({ error: "Version snapshot not found." });
      return;
    }
    if (ver.kind === "cms") {
      store.cmsDraft = structuredClone(ver.snapshot);
      store.cmsPublished = structuredClone(ver.snapshot);
    } else {
      store.designDraft = structuredClone(ver.snapshot);
      store.designPublished = structuredClone(ver.snapshot);
    }
    bumpConfigVersion(store);
    appendAudit(store, { ...actorInfo(req), action: "RESTORE_VERSION", module: ver.kind.toUpperCase(), summary: `Restored "${ver.label}"` });
    saveStore(store);
    res.json({
      cmsDraft: store.cmsDraft,
      cmsPublished: store.cmsPublished,
      designDraft: store.designDraft,
      designPublished: store.designPublished,
      configVersion: store.configVersion
    });
  });
  app2.patch("/api/admin/notifications/read-all", requireAdmin, (_req, res) => {
    const store = getStore();
    for (const n of store.notifications) n.read = true;
    saveStore(store);
    res.json({ ok: true });
  });
  app2.patch("/api/admin/notifications/:id", requireAdmin, (req, res) => {
    const store = getStore();
    const n = store.notifications.find((item) => item.id === req.params.id);
    if (n) {
      n.read = req.body?.read !== false;
      saveStore(store);
    }
    res.json({ ok: true });
  });
  app2.post("/api/admin/staff", requirePermission("staff.manage"), (req, res) => {
    const store = getStore();
    const b = req.body ?? {};
    const name = String(b.name ?? "").trim();
    const email = String(b.email ?? "").trim().toLowerCase();
    const password = String(b.password ?? "");
    const roleId = String(b.roleId ?? "kitchen_staff");
    if (name.length < 2 || !isValidEmail(email) || password.length < 8) {
      res.status(400).json({ error: "Name, valid email, and 8+ character password are required." });
      return;
    }
    if (store.staffUsers.some((s) => s.email.toLowerCase() === email)) {
      res.status(409).json({ error: "A staff account with that email already exists." });
      return;
    }
    if (!store.roles.some((r) => r.id === roleId)) {
      res.status(400).json({ error: "Invalid role selected." });
      return;
    }
    const staff = {
      id: `stf-${crypto3.randomUUID().slice(0, 8)}`,
      name: name.slice(0, 60),
      email,
      roleId,
      title: String(b.title ?? "Team Member").trim().slice(0, 50),
      active: true,
      passwordHash: hashPassword(password),
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    store.staffUsers.push(staff);
    appendAudit(store, { ...actorInfo(req), action: "CREATE", module: "Staff", summary: `Created staff account ${staff.email} (${roleId})` });
    saveStore(store);
    const { passwordHash: _ph, ...safe } = staff;
    res.status(201).json({ staff: safe });
  });
  app2.patch("/api/admin/staff/:id", requirePermission("staff.manage"), (req, res) => {
    const store = getStore();
    const staff = store.staffUsers.find((s) => s.id === req.params.id);
    if (!staff) {
      res.status(404).json({ error: "Staff member not found." });
      return;
    }
    if (typeof req.body?.active === "boolean") staff.active = req.body.active;
    if (typeof req.body?.roleId === "string" && store.roles.some((r) => r.id === req.body.roleId)) {
      staff.roleId = req.body.roleId;
    }
    if (typeof req.body?.title === "string") staff.title = req.body.title.trim().slice(0, 50);
    if (typeof req.body?.password === "string" && req.body.password.length >= 8) {
      staff.passwordHash = hashPassword(req.body.password);
    }
    appendAudit(store, { ...actorInfo(req), action: "UPDATE", module: "Staff", summary: `Updated staff account ${staff.email}` });
    saveStore(store);
    const { passwordHash: _ph, ...safe } = staff;
    res.json({ staff: safe });
  });
  app2.put("/api/admin/roles/:id", requirePermission("staff.manage"), (req, res) => {
    const store = getStore();
    const role = store.roles.find((r) => r.id === req.params.id);
    if (!role) {
      res.status(404).json({ error: "Role not found." });
      return;
    }
    if (role.id === "super_admin") {
      res.status(400).json({ error: "Super Admin retains full permissions." });
      return;
    }
    const incomingPerms = Array.isArray(req.body?.permissions) ? req.body.permissions.filter((p) => ALL_PERMISSIONS.includes(p)) : role.permissions;
    role.permissions = incomingPerms;
    if (typeof req.body?.description === "string") role.description = req.body.description.slice(0, 180);
    appendAudit(store, { ...actorInfo(req), action: "UPDATE_ROLE", module: "Staff", summary: `Updated permissions for ${role.name}` });
    saveStore(store);
    res.json({ role });
  });
  app2.get("/api/admin/backup/export", requirePermission("backup.manage"), (_req, res) => {
    const store = getStore();
    const safeBackup = {
      exportedAt: (/* @__PURE__ */ new Date()).toISOString(),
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
      dashboardWidgets: store.dashboardWidgets
    };
    res.setHeader("Content-Type", "application/json");
    res.setHeader("Content-Disposition", `attachment; filename="qingshi-backup-${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.json"`);
    res.send(JSON.stringify(safeBackup, null, 2));
  });
  app2.post("/api/admin/backup/restore", requirePermission("backup.manage"), (req, res) => {
    const store = getStore();
    const b = req.body?.backup;
    if (!b || typeof b !== "object" || !Array.isArray(b.menu) || !b.settings) {
      res.status(400).json({ error: "Invalid backup archive structure." });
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
    appendAudit(store, { ...actorInfo(req), action: "BACKUP_RESTORE", module: "System", summary: "Restored database from backup JSON archive" });
    saveStore(store);
    res.json({ restored: true, configVersion: store.configVersion });
  });
}

// server.ts
var IS_VERCEL2 = Boolean(process.env.VERCEL || process.env.VERCEL_ENV);
var PORT = Number(process.env.PORT) || 3e3;
var IS_PROD = process.env.NODE_ENV === "production";
var UPLOADS_DIR = IS_VERCEL2 ? path2.join(os2.tmpdir(), "qingshi-uploads") : path2.resolve(process.cwd(), "uploads");
var VALID_ORDER_STATUSES = [
  "Pending",
  "Preparing",
  "Ready",
  "Out for Delivery",
  "Completed",
  "Cancelled"
];
var VALID_RESERVATION_STATUSES = [
  "Confirmed",
  "Seated",
  "Completed",
  "Cancelled"
];
var TIME_SLOTS = [
  "8:00 AM",
  "9:30 AM",
  "11:00 AM",
  "12:30 PM",
  "2:00 PM",
  "5:30 PM",
  "6:30 PM",
  "7:00 PM",
  "7:30 PM",
  "8:00 PM",
  "8:30 PM",
  "9:30 PM"
];
function sanitizeUser(u, orders) {
  const userOrders = orders ? orders.filter((o) => o.userId === u.id || o.customerEmail.toLowerCase() === u.email.toLowerCase()) : [];
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    phone: u.phone,
    createdAt: u.createdAt,
    active: u.active,
    favorites: u.favorites,
    addresses: u.addresses,
    orderCount: orders ? userOrders.length : void 0,
    totalSpent: orders ? Number(
      userOrders.filter((o) => o.status !== "Cancelled").reduce((acc, o) => acc + o.total, 0).toFixed(2)
    ) : void 0
  };
}
function roundMoney3(n) {
  return Math.round(n * 100) / 100;
}
function isValidEmail2(v) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
}
function validateSafeImageUrl(url) {
  if (typeof url !== "string" || !url.trim()) return void 0;
  const trimmed = url.trim();
  if (trimmed.startsWith("/src/assets/") || trimmed.startsWith("/uploads/")) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") return trimmed;
  } catch {
    return void 0;
  }
  return void 0;
}
function evaluateCoupon(coupon, subtotal) {
  if (!coupon || !coupon.active) {
    return { valid: false, discount: 0, error: "Coupon code is not active." };
  }
  if (coupon.expiresAt && (/* @__PURE__ */ new Date(`${coupon.expiresAt}T23:59:59Z`)).getTime() < Date.now()) {
    return { valid: false, discount: 0, error: "This coupon has expired." };
  }
  if (subtotal < coupon.minOrder) {
    return {
      valid: false,
      discount: 0,
      error: `Minimum order of $${coupon.minOrder.toFixed(2)} required for ${coupon.code}.`
    };
  }
  let discount = coupon.type === "percent" ? subtotal * (coupon.value / 100) : coupon.value;
  if (coupon.maxDiscount && discount > coupon.maxDiscount) {
    discount = coupon.maxDiscount;
  }
  discount = Math.min(roundMoney3(discount), roundMoney3(subtotal));
  return { valid: true, discount };
}
function computeAnalytics(range) {
  return computeEnterpriseAnalytics(getStore(), range);
}
function createApp() {
  const app2 = express();
  app2.set("trust proxy", 1);
  app2.use(express.json({ limit: "4mb" }));
  app2.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "same-origin");
    next();
  });
  try {
    if (!fs2.existsSync(UPLOADS_DIR)) {
      fs2.mkdirSync(UPLOADS_DIR, { recursive: true });
    }
  } catch (err) {
    console.error("Could not initialize uploads directory:", err);
  }
  app2.use("/uploads", express.static(UPLOADS_DIR, { fallthrough: true }));
  app2.get("/api/bootstrap", optionalAuth, (req, res) => {
    const store = getStore();
    const wantsDraft = req.query.preview === "draft" && req.auth?.role === "admin";
    res.setHeader("Cache-Control", "no-cache");
    res.json({
      settings: store.settings,
      categories: store.categories,
      menu: store.menu,
      tables: store.tables.filter((t) => t.active),
      activePromos: store.coupons.filter((c) => c.active),
      reviews: store.reviews.filter((r) => r.status === "Approved"),
      cms: wantsDraft ? store.cmsDraft : store.cmsPublished,
      design: wantsDraft ? store.designDraft : store.designPublished,
      configVersion: store.configVersion,
      timeSlots: TIME_SLOTS
    });
  });
  app2.get("/api/menu", (_req, res) => {
    const store = getStore();
    res.json({
      categories: store.categories,
      menu: store.menu
    });
  });
  app2.post("/api/coupons/validate", (req, res) => {
    const store = getStore();
    const code = typeof req.body?.code === "string" ? req.body.code.trim().toUpperCase() : "";
    const subtotal = Number(req.body?.subtotal ?? 0);
    if (!code) {
      res.status(400).json({ error: "Please enter a coupon code." });
      return;
    }
    const found = store.coupons.find((c) => c.code.toUpperCase() === code);
    const result = evaluateCoupon(found, subtotal);
    if (!result.valid || !found) {
      res.status(400).json({ error: result.error ?? "Invalid coupon code." });
      return;
    }
    res.json({
      code: found.code,
      title: found.title,
      type: found.type,
      value: found.value,
      discount: result.discount
    });
  });
  app2.post("/api/orders", optionalAuth, (req, res) => {
    const store = getStore();
    const body = req.body ?? {};
    const customerName = String(body.customerName ?? "").trim();
    const customerEmail = String(body.customerEmail ?? "").trim().toLowerCase();
    const customerPhone = String(body.customerPhone ?? "").trim();
    const fulfillment = body.fulfillment === "pickup" ? "pickup" : "delivery";
    const address = String(body.address ?? "").trim();
    const deliveryNotes = String(body.deliveryNotes ?? "").trim().slice(0, 300);
    const paymentMethod = body.paymentMethod === "pay_at_pickup" || body.paymentMethod === "cash_on_delivery" ? body.paymentMethod : "card_sandbox";
    const couponCode = typeof body.couponCode === "string" && body.couponCode.trim() ? body.couponCode.trim().toUpperCase() : void 0;
    const rawItems = Array.isArray(body.items) ? body.items : [];
    if (customerName.length < 2) {
      res.status(400).json({ error: "Please provide your full name." });
      return;
    }
    if (!isValidEmail2(customerEmail)) {
      res.status(400).json({ error: "Please provide a valid email address." });
      return;
    }
    if (customerPhone.length < 7) {
      res.status(400).json({ error: "Please provide a reachable phone number." });
      return;
    }
    if (fulfillment === "delivery" && address.length < 6) {
      res.status(400).json({ error: "Please enter a delivery address." });
      return;
    }
    if (rawItems.length === 0) {
      res.status(400).json({ error: "Your order bag is empty." });
      return;
    }
    const orderItems = [];
    for (const raw of rawItems) {
      const dishId = String(raw?.dishId ?? "");
      const quantity = Math.max(1, Math.min(25, Math.floor(Number(raw?.quantity ?? 1))));
      const dish = store.menu.find((d) => d.id === dishId);
      if (!dish || !dish.available) {
        res.status(400).json({ error: "One or more dishes in your bag are currently unavailable." });
        return;
      }
      const rawSelections = Array.isArray(raw?.selections) ? raw.selections : [];
      const validatedSelections = [];
      let deltaSum = 0;
      for (const sel of rawSelections) {
        const group = dish.optionGroups.find((g) => g.id === String(sel?.groupId ?? ""));
        if (!group) continue;
        const opt = group.options.find((o) => o.id === String(sel?.optionId ?? ""));
        if (!opt) continue;
        deltaSum += opt.priceDelta;
        validatedSelections.push({
          groupId: group.id,
          groupName: group.name,
          optionId: opt.id,
          label: opt.label,
          priceDelta: opt.priceDelta
        });
      }
      const unitPrice = roundMoney3(dish.price + deltaSum);
      orderItems.push({
        dishId: dish.id,
        name: dish.name,
        category: dish.category,
        unitPrice,
        unitCost: dish.costPrice,
        quantity,
        selections: validatedSelections,
        note: typeof raw?.note === "string" ? raw.note.trim().slice(0, 180) : void 0,
        lineTotal: roundMoney3(unitPrice * quantity)
      });
    }
    const subtotal = roundMoney3(orderItems.reduce((sum, i) => sum + i.lineTotal, 0));
    let discount = 0;
    let appliedCoupon;
    if (couponCode) {
      const found = store.coupons.find((c) => c.code.toUpperCase() === couponCode);
      const result = evaluateCoupon(found, subtotal);
      if (!result.valid || !found) {
        res.status(400).json({ error: result.error ?? "Coupon could not be applied." });
        return;
      }
      discount = result.discount;
      appliedCoupon = found;
    }
    const taxable = Math.max(0, subtotal - discount);
    const tax = roundMoney3(taxable * store.settings.taxRate);
    const deliveryFee = fulfillment === "delivery" && subtotal < store.settings.freeDeliveryThreshold ? store.settings.deliveryFee : 0;
    const total = roundMoney3(taxable + tax + deliveryFee);
    const nextSeq = 2600 + store.orders.length + 1;
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const order = {
      id: `ord-${crypto4.randomUUID().slice(0, 8)}`,
      orderNumber: `QS-${nextSeq}`,
      userId: req.auth?.role === "customer" ? req.auth.sub : void 0,
      customerName,
      customerEmail,
      customerPhone,
      fulfillment,
      address: fulfillment === "delivery" ? address : void 0,
      deliveryNotes: deliveryNotes || void 0,
      items: orderItems,
      subtotal,
      discount,
      couponCode: appliedCoupon?.code,
      tax,
      deliveryFee,
      total,
      paymentMethod,
      paymentStatus: paymentMethod === "card_sandbox" ? "Paid" : "Due on Arrival",
      status: "Pending",
      createdAt: nowIso,
      updatedAt: nowIso
    };
    store.orders.unshift(order);
    if (appliedCoupon) {
      appliedCoupon.usedCount += 1;
    }
    pushNotification(store, {
      type: "order",
      severity: "info",
      title: `New order ${order.orderNumber}`,
      message: `${order.customerName} \xB7 ${order.items.length} items \xB7 $${order.total.toFixed(2)} (${order.fulfillment})`,
      targetModule: "ops-live"
    });
    if (req.auth?.role === "customer") {
      const cust = store.users.find((u) => u.id === req.auth.sub);
      if (cust && store.loyaltyConfig.enabled) {
        cust.loyaltyPoints = (cust.loyaltyPoints ?? 0) + Math.floor(order.total * store.loyaltyConfig.pointsPerDollar);
      }
    }
    saveStore(store);
    res.status(201).json({ order });
  });
  app2.get("/api/reservations/availability", (req, res) => {
    const store = getStore();
    const date = String(req.query.date ?? (/* @__PURE__ */ new Date()).toISOString().slice(0, 10));
    const guests = Math.max(1, Math.min(12, Number(req.query.guests ?? 2)));
    const suitableTables = store.tables.filter((t) => t.active && t.capacity >= guests);
    const booked = store.reservations.filter(
      (r) => r.date === date && r.status !== "Cancelled"
    );
    const slots = TIME_SLOTS.map((timeSlot) => {
      const takenIds = new Set(
        booked.filter((r) => r.timeSlot === timeSlot && r.tableId).map((r) => r.tableId)
      );
      const openTables = suitableTables.filter((t) => !takenIds.has(t.id));
      return {
        timeSlot,
        available: openTables.length > 0,
        openCount: openTables.length,
        zones: Array.from(new Set(openTables.map((t) => t.zone)))
      };
    });
    res.json({ date, guests, slots });
  });
  app2.post("/api/reservations", optionalAuth, (req, res) => {
    const store = getStore();
    const body = req.body ?? {};
    const guestName = String(body.guestName ?? "").trim();
    const guestEmail = String(body.guestEmail ?? "").trim().toLowerCase();
    const guestPhone = String(body.guestPhone ?? "").trim();
    const date = String(body.date ?? "").trim();
    const timeSlot = String(body.timeSlot ?? "").trim();
    const guests = Math.max(1, Math.min(10, Math.floor(Number(body.guests ?? 2))));
    const seatingPreference = String(body.seatingPreference ?? "Main Salon").trim();
    const specialRequests = String(body.specialRequests ?? "").trim().slice(0, 350);
    if (guestName.length < 2) {
      res.status(400).json({ error: "Please provide the guest name." });
      return;
    }
    if (!isValidEmail2(guestEmail)) {
      res.status(400).json({ error: "Please provide a valid email address." });
      return;
    }
    if (guestPhone.length < 7) {
      res.status(400).json({ error: "Please provide a contact phone number." });
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      res.status(400).json({ error: "Please choose a valid reservation date." });
      return;
    }
    if (!TIME_SLOTS.includes(timeSlot)) {
      res.status(400).json({ error: "Please choose an available seating time." });
      return;
    }
    const takenIds = new Set(
      store.reservations.filter((r) => r.date === date && r.timeSlot === timeSlot && r.status !== "Cancelled" && r.tableId).map((r) => r.tableId)
    );
    const candidateTables = store.tables.filter((t) => t.active && t.capacity >= guests && !takenIds.has(t.id)).sort((a, b) => a.capacity - b.capacity);
    const assignedTable = candidateTables.find((t) => t.zone === seatingPreference) ?? candidateTables[0];
    if (!assignedTable) {
      res.status(409).json({
        error: `No tables remain open at ${timeSlot} for ${guests} guests. Please select another time.`
      });
      return;
    }
    const confirmationCode = `RSV-${Math.floor(1e3 + Math.random() * 9e3)}`;
    const reservation = {
      id: `rsv-${crypto4.randomUUID().slice(0, 8)}`,
      confirmationCode,
      userId: req.auth?.role === "customer" ? req.auth.sub : void 0,
      guestName,
      guestEmail,
      guestPhone,
      date,
      timeSlot,
      guests,
      seatingPreference: assignedTable.zone,
      tableId: assignedTable.id,
      tableLabel: assignedTable.label,
      specialRequests: specialRequests || void 0,
      status: "Confirmed",
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    store.reservations.unshift(reservation);
    pushNotification(store, {
      type: "reservation",
      severity: "info",
      title: `Reservation ${reservation.confirmationCode}`,
      message: `${reservation.guestName} \xB7 ${reservation.guests} guests on ${reservation.date} at ${reservation.timeSlot}`,
      targetModule: "ops-reservations"
    });
    saveStore(store);
    res.status(201).json({ reservation });
  });
  app2.post("/api/auth/register", (req, res) => {
    const store = getStore();
    const name = String(req.body?.name ?? "").trim();
    const email = String(req.body?.email ?? "").trim().toLowerCase();
    const phone = String(req.body?.phone ?? "").trim();
    const password = String(req.body?.password ?? "");
    if (name.length < 2) {
      res.status(400).json({ error: "Please enter your full name." });
      return;
    }
    if (!isValidEmail2(email)) {
      res.status(400).json({ error: "Please enter a valid email address." });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: "Password must be at least 8 characters long." });
      return;
    }
    if (store.users.some((u) => u.email.toLowerCase() === email)) {
      res.status(409).json({ error: "An account with this email already exists." });
      return;
    }
    const newUser = {
      id: `usr-${crypto4.randomUUID().slice(0, 8)}`,
      name,
      email,
      phone,
      passwordHash: hashPassword(password),
      createdAt: (/* @__PURE__ */ new Date()).toISOString(),
      active: true,
      favorites: [],
      addresses: []
    };
    store.users.push(newUser);
    saveStore(store);
    const token = signToken({ sub: newUser.id, role: "customer", email: newUser.email, name: newUser.name });
    res.status(201).json({ token, user: sanitizeUser(newUser, store.orders) });
  });
  app2.post("/api/auth/login", (req, res) => {
    const store = getStore();
    const email = String(req.body?.email ?? "").trim().toLowerCase();
    const password = String(req.body?.password ?? "");
    const user = store.users.find((u) => u.email.toLowerCase() === email);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: "Invalid email or password." });
      return;
    }
    if (!user.active) {
      res.status(403).json({ error: "This account has been deactivated. Contact concierge." });
      return;
    }
    const token = signToken({ sub: user.id, role: "customer", email: user.email, name: user.name });
    res.json({ token, user: sanitizeUser(user, store.orders) });
  });
  app2.get("/api/account/summary", requireAuth, (req, res) => {
    if (req.auth?.role !== "customer") {
      res.status(403).json({ error: "Customer session required." });
      return;
    }
    const store = getStore();
    const user = store.users.find((u) => u.id === req.auth.sub);
    if (!user) {
      res.status(404).json({ error: "Account not found." });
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
      reservations
    });
  });
  app2.patch("/api/account/profile", requireAuth, (req, res) => {
    if (req.auth?.role !== "customer") {
      res.status(403).json({ error: "Customer session required." });
      return;
    }
    const store = getStore();
    const user = store.users.find((u) => u.id === req.auth.sub);
    if (!user) {
      res.status(404).json({ error: "Account not found." });
      return;
    }
    if (typeof req.body?.name === "string" && req.body.name.trim().length >= 2) {
      user.name = req.body.name.trim().slice(0, 80);
    }
    if (typeof req.body?.phone === "string") {
      user.phone = req.body.phone.trim().slice(0, 30);
    }
    saveStore(store);
    res.json({ user: sanitizeUser(user, store.orders) });
  });
  app2.post("/api/account/favorites/toggle", requireAuth, (req, res) => {
    if (req.auth?.role !== "customer") {
      res.status(403).json({ error: "Customer session required." });
      return;
    }
    const store = getStore();
    const user = store.users.find((u) => u.id === req.auth.sub);
    if (!user) {
      res.status(404).json({ error: "Account not found." });
      return;
    }
    const dishId = String(req.body?.dishId ?? "");
    if (!store.menu.some((d) => d.id === dishId)) {
      res.status(404).json({ error: "Dish not found." });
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
  app2.post("/api/account/addresses", requireAuth, (req, res) => {
    if (req.auth?.role !== "customer") {
      res.status(403).json({ error: "Customer session required." });
      return;
    }
    const store = getStore();
    const user = store.users.find((u) => u.id === req.auth.sub);
    if (!user) {
      res.status(404).json({ error: "Account not found." });
      return;
    }
    const label = String(req.body?.label ?? "Home").trim().slice(0, 30);
    const line1 = String(req.body?.line1 ?? "").trim().slice(0, 120);
    const city = String(req.body?.city ?? "").trim().slice(0, 60);
    const postalCode = String(req.body?.postalCode ?? "").trim().slice(0, 20);
    if (!line1 || !city) {
      res.status(400).json({ error: "Street address and city are required." });
      return;
    }
    user.addresses.push({
      id: `addr-${crypto4.randomUUID().slice(0, 8)}`,
      label,
      line1,
      city,
      postalCode
    });
    saveStore(store);
    res.status(201).json({ addresses: user.addresses });
  });
  app2.delete("/api/account/addresses/:id", requireAuth, (req, res) => {
    if (req.auth?.role !== "customer") {
      res.status(403).json({ error: "Customer session required." });
      return;
    }
    const store = getStore();
    const user = store.users.find((u) => u.id === req.auth.sub);
    if (!user) {
      res.status(404).json({ error: "Account not found." });
      return;
    }
    user.addresses = user.addresses.filter((a) => a.id !== req.params.id);
    saveStore(store);
    res.json({ addresses: user.addresses });
  });
  app2.get("/api/admin/auth/status", (req, res) => {
    const store = getStore();
    const envPass = process.env.ADMIN_PASSCODE?.trim() ?? "";
    const usingEnvPasscode = envPass.length > 0;
    const configured = usingEnvPasscode || Boolean(store.adminConfig.passcodeHash);
    const token = extractBearer(req);
    const authenticated = Boolean(token && token.role === "admin");
    res.json({ configured, usingEnvPasscode, authenticated });
  });
  app2.post("/api/admin/auth/setup", (req, res) => {
    const store = getStore();
    const envPass = process.env.ADMIN_PASSCODE?.trim() ?? "";
    if (envPass.length > 0) {
      res.status(409).json({
        error: "An administrator passcode is configured in environment settings. Please sign in."
      });
      return;
    }
    if (store.adminConfig.passcodeHash) {
      res.status(409).json({
        error: "Administrator password has already been claimed. Please sign in."
      });
      return;
    }
    const password = String(req.body?.password ?? "");
    if (password.length < 8) {
      res.status(400).json({ error: "Choose an administrator password of at least 8 characters." });
      return;
    }
    store.adminConfig.passcodeHash = hashPassword(password);
    store.adminConfig.claimedAt = (/* @__PURE__ */ new Date()).toISOString();
    saveStore(store);
    const token = signToken({
      sub: "admin",
      role: "admin",
      roleId: "super_admin",
      roleName: "Super Admin",
      permissions: ALL_PERMISSIONS,
      name: "Director"
    });
    res.status(201).json({ token });
  });
  app2.post("/api/admin/auth/login", (req, res) => {
    const store = getStore();
    const email = String(req.body?.email ?? "").trim().toLowerCase();
    const password = String(req.body?.password ?? "");
    const envPass = process.env.ADMIN_PASSCODE?.trim() ?? "";
    if (email) {
      const staff = store.staffUsers.find((s) => s.email.toLowerCase() === email);
      if (!staff || !verifyPassword(password, staff.passwordHash)) {
        res.status(401).json({ error: "Invalid staff email or password." });
        return;
      }
      if (!staff.active) {
        res.status(403).json({ error: "This staff account has been deactivated." });
        return;
      }
      const role = store.roles.find((r) => r.id === staff.roleId);
      staff.lastLoginAt = (/* @__PURE__ */ new Date()).toISOString();
      appendAudit(store, {
        actorName: staff.name,
        actorRole: role?.name ?? staff.roleId,
        action: "SIGN_IN",
        module: "Auth",
        summary: `Staff sign-in: ${staff.email}`
      });
      saveStore(store);
      const token2 = signToken({
        sub: staff.id,
        role: "admin",
        roleId: staff.roleId,
        roleName: role?.name ?? "Staff",
        permissions: role?.permissions ?? [],
        email: staff.email,
        name: staff.name
      });
      res.json({ token: token2 });
      return;
    }
    let ok = false;
    if (envPass.length > 0) {
      ok = timingSafeStringMatch(password, envPass);
    } else if (store.adminConfig.passcodeHash) {
      ok = verifyPassword(password, store.adminConfig.passcodeHash);
    } else {
      res.status(409).json({
        error: "No administrator password has been claimed yet. Complete first-time setup."
      });
      return;
    }
    if (!ok) {
      res.status(401).json({ error: "Incorrect administrator password." });
      return;
    }
    const token = signToken({
      sub: "admin",
      role: "admin",
      roleId: "super_admin",
      roleName: "Super Admin",
      permissions: ALL_PERMISSIONS,
      name: "Director"
    });
    res.json({ token });
  });
  registerEnterpriseAdminRoutes(app2);
  app2.get("/api/admin/analytics", requirePermission("analytics.view", "finance.view"), (req, res) => {
    const range = typeof req.query.range === "string" ? req.query.range : "7d";
    res.json(computeAnalytics(range));
  });
  app2.get("/api/admin/overview", requireAdmin, (_req, res) => {
    const store = getStore();
    res.json({
      analytics: computeAnalytics("7d"),
      categories: store.categories,
      menu: store.menu,
      orders: [...store.orders].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      ),
      reservations: [...store.reservations].sort((a, b) => a.date.localeCompare(b.date)),
      tables: store.tables,
      coupons: store.coupons,
      users: store.users.map((u) => sanitizeUser(u, store.orders)),
      settings: store.settings
    });
  });
  app2.post("/api/admin/upload", requirePermission("menu.manage", "cms.edit", "design.manage"), (req, res) => {
    const dataUrl = typeof req.body?.dataUrl === "string" ? req.body.dataUrl : "";
    const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!match) {
      res.status(400).json({ error: "Only JPEG, PNG, or WebP images are supported." });
      return;
    }
    const mime = match[1];
    const ext = mime === "image/png" ? "png" : mime === "image/webp" ? "webp" : "jpg";
    const buf = Buffer.from(match[2], "base64");
    if (buf.length > 2.5 * 1024 * 1024) {
      res.status(400).json({ error: "Image must be smaller than 2.5 MB." });
      return;
    }
    const filename = `dish-${crypto4.randomUUID()}.${ext}`;
    const resolved = path2.resolve(UPLOADS_DIR, filename);
    if (!resolved.startsWith(UPLOADS_DIR + path2.sep)) {
      res.status(400).json({ error: "Invalid upload destination." });
      return;
    }
    if (!fs2.existsSync(UPLOADS_DIR)) {
      fs2.mkdirSync(UPLOADS_DIR, { recursive: true });
    }
    fs2.writeFileSync(resolved, buf);
    const store = getStore();
    const asset = {
      id: `med-${crypto4.randomUUID().slice(0, 6)}`,
      filename,
      url: `/uploads/${filename}`,
      alt: typeof req.body?.alt === "string" && req.body.alt.trim() ? req.body.alt.trim().slice(0, 120) : filename,
      category: typeof req.body?.category === "string" && req.body.category.trim() ? req.body.category.trim().slice(0, 32) : "Uploads",
      sizeBytes: buf.length,
      uploadedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    store.mediaLibrary.unshift(asset);
    saveStore(store);
    res.status(201).json({ url: `/uploads/${filename}`, asset });
  });
  app2.post("/api/admin/menu", requirePermission("menu.manage"), (req, res) => {
    const store = getStore();
    const b = req.body ?? {};
    const name = String(b.name ?? "").trim();
    const category = String(b.category ?? "").trim();
    const price = Number(b.price);
    if (!name || !category || Number.isNaN(price) || price <= 0) {
      res.status(400).json({ error: "Dish name, category, and positive price are required." });
      return;
    }
    const dish = {
      id: `dish-${crypto4.randomUUID().slice(0, 8)}`,
      name: name.slice(0, 90),
      chineseName: String(b.chineseName ?? "\u7279\u9078\u4F73\u991A").trim().slice(0, 20),
      category,
      description: String(b.description ?? "").trim().slice(0, 400),
      ingredients: Array.isArray(b.ingredients) ? b.ingredients.map((i) => String(i).trim()).filter(Boolean).slice(0, 12) : String(b.ingredients ?? "").split(",").map((i) => i.trim()).filter(Boolean).slice(0, 12),
      price: roundMoney3(price),
      costPrice: b.costPrice ? roundMoney3(Number(b.costPrice)) : roundMoney3(price * 0.31),
      compareAtPrice: b.compareAtPrice ? roundMoney3(Number(b.compareAtPrice)) : void 0,
      image: validateSafeImageUrl(b.image),
      visualTone: ["celadon", "ink", "clay", "plum", "jade", "stone"].includes(b.visualTone) ? b.visualTone : "celadon",
      spiceLevel: [0, 1, 2, 3].includes(Number(b.spiceLevel)) ? Number(b.spiceLevel) : 0,
      dietary: Array.isArray(b.dietary) ? b.dietary.map((d) => String(d).trim()).filter(Boolean) : [],
      popular: Boolean(b.popular),
      chefSpecial: Boolean(b.chefSpecial),
      seasonal: Boolean(b.seasonal),
      featured: Boolean(b.featured),
      available: b.available !== false,
      prepMinutes: Math.max(3, Math.min(90, Number(b.prepMinutes ?? 15))),
      servingPeriod: Array.isArray(b.servingPeriod) && b.servingPeriod.length > 0 ? b.servingPeriod : ["afternoon", "evening", "night"],
      optionGroups: Array.isArray(b.optionGroups) ? b.optionGroups : []
    };
    if (!store.categories.includes(category)) {
      store.categories.push(category);
    }
    store.menu.unshift(dish);
    bumpConfigVersion(store);
    saveStore(store);
    res.status(201).json({ dish });
  });
  app2.put("/api/admin/menu/:id", requirePermission("menu.manage", "inventory.manage"), (req, res) => {
    const store = getStore();
    const idx = store.menu.findIndex((d) => d.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: "Dish not found." });
      return;
    }
    const existing = store.menu[idx];
    const b = req.body ?? {};
    const updated = {
      ...existing,
      name: typeof b.name === "string" && b.name.trim() ? b.name.trim().slice(0, 90) : existing.name,
      chineseName: typeof b.chineseName === "string" ? b.chineseName.trim().slice(0, 20) : existing.chineseName,
      category: typeof b.category === "string" && b.category.trim() ? b.category.trim() : existing.category,
      description: typeof b.description === "string" ? b.description.trim().slice(0, 400) : existing.description,
      ingredients: Array.isArray(b.ingredients) ? b.ingredients.map((i) => String(i).trim()).filter(Boolean) : typeof b.ingredients === "string" ? b.ingredients.split(",").map((i) => i.trim()).filter(Boolean) : existing.ingredients,
      price: typeof b.price === "number" && b.price > 0 ? roundMoney3(b.price) : existing.price,
      costPrice: typeof b.costPrice === "number" && b.costPrice >= 0 ? roundMoney3(b.costPrice) : existing.costPrice,
      compareAtPrice: b.compareAtPrice === null || b.compareAtPrice === "" ? void 0 : typeof b.compareAtPrice === "number" && b.compareAtPrice > 0 ? roundMoney3(b.compareAtPrice) : existing.compareAtPrice,
      image: b.image === null || b.image === "" ? void 0 : validateSafeImageUrl(b.image) ?? existing.image,
      visualTone: ["celadon", "ink", "clay", "plum", "jade", "stone"].includes(b.visualTone) ? b.visualTone : existing.visualTone,
      spiceLevel: [0, 1, 2, 3].includes(Number(b.spiceLevel)) ? Number(b.spiceLevel) : existing.spiceLevel,
      dietary: Array.isArray(b.dietary) ? b.dietary.map((d) => String(d)) : existing.dietary,
      popular: typeof b.popular === "boolean" ? b.popular : existing.popular,
      chefSpecial: typeof b.chefSpecial === "boolean" ? b.chefSpecial : existing.chefSpecial,
      seasonal: typeof b.seasonal === "boolean" ? b.seasonal : existing.seasonal,
      featured: typeof b.featured === "boolean" ? b.featured : existing.featured,
      available: typeof b.available === "boolean" ? b.available : existing.available,
      prepMinutes: typeof b.prepMinutes === "number" ? Math.max(3, Math.min(90, b.prepMinutes)) : existing.prepMinutes
    };
    store.menu[idx] = updated;
    saveStore(store);
    res.json({ dish: updated });
  });
  app2.delete("/api/admin/menu/:id", requirePermission("menu.manage"), (req, res) => {
    const store = getStore();
    const before = store.menu.length;
    store.menu = store.menu.filter((d) => d.id !== req.params.id);
    if (store.menu.length === before) {
      res.status(404).json({ error: "Dish not found." });
      return;
    }
    saveStore(store);
    res.json({ deleted: true });
  });
  app2.patch("/api/admin/orders/:id/status", requirePermission("orders.manage", "kitchen.manage"), (req, res) => {
    const store = getStore();
    const order = store.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: "Order not found." });
      return;
    }
    const status = String(req.body?.status ?? "");
    if (!VALID_ORDER_STATUSES.includes(status)) {
      res.status(400).json({ error: "Invalid order status." });
      return;
    }
    order.status = status;
    order.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    if (status === "Completed") {
      order.completedAt = order.updatedAt;
      if (order.paymentStatus === "Due on Arrival") order.paymentStatus = "Paid";
    }
    if (status === "Cancelled") {
      pushNotification(store, {
        type: "cancel",
        severity: "warning",
        title: `Order cancelled: ${order.orderNumber}`,
        message: `${order.customerName} \xB7 $${order.total.toFixed(2)}`,
        targetModule: "ops-orders"
      });
    }
    saveStore(store);
    res.json({ order });
  });
  app2.patch("/api/admin/reservations/:id", requirePermission("tables.manage", "orders.manage"), (req, res) => {
    const store = getStore();
    const reservation = store.reservations.find((r) => r.id === req.params.id);
    if (!reservation) {
      res.status(404).json({ error: "Reservation not found." });
      return;
    }
    if (req.body?.status) {
      const st = String(req.body.status);
      if (!VALID_RESERVATION_STATUSES.includes(st)) {
        res.status(400).json({ error: "Invalid reservation status." });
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
  app2.patch("/api/admin/users/:id/status", requirePermission("customers.manage"), (req, res) => {
    const store = getStore();
    const user = store.users.find((u) => u.id === req.params.id);
    if (!user) {
      res.status(404).json({ error: "Customer not found." });
      return;
    }
    user.active = Boolean(req.body?.active);
    saveStore(store);
    res.json({ user: sanitizeUser(user, store.orders) });
  });
  app2.post("/api/admin/coupons", requirePermission("marketing.manage"), (req, res) => {
    const store = getStore();
    const b = req.body ?? {};
    const code = String(b.code ?? "").trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
    if (code.length < 3) {
      res.status(400).json({ error: "Coupon code must be at least 3 alphanumeric characters." });
      return;
    }
    if (store.coupons.some((c) => c.code === code)) {
      res.status(409).json({ error: "A coupon with this code already exists." });
      return;
    }
    const coupon = {
      id: `cpn-${crypto4.randomUUID().slice(0, 8)}`,
      code,
      title: String(b.title ?? code).trim().slice(0, 60),
      description: String(b.description ?? "").trim().slice(0, 180),
      type: b.type === "fixed" ? "fixed" : "percent",
      value: Math.max(1, Number(b.value ?? 10)),
      minOrder: Math.max(0, Number(b.minOrder ?? 0)),
      maxDiscount: b.maxDiscount ? Number(b.maxDiscount) : void 0,
      active: b.active !== false,
      usedCount: 0,
      expiresAt: String(b.expiresAt ?? "2027-12-31")
    };
    store.coupons.unshift(coupon);
    saveStore(store);
    res.status(201).json({ coupon });
  });
  app2.patch("/api/admin/coupons/:id", requirePermission("marketing.manage"), (req, res) => {
    const store = getStore();
    const coupon = store.coupons.find((c) => c.id === req.params.id);
    if (!coupon) {
      res.status(404).json({ error: "Coupon not found." });
      return;
    }
    if (typeof req.body?.active === "boolean") {
      coupon.active = req.body.active;
    }
    if (typeof req.body?.title === "string" && req.body.title.trim()) {
      coupon.title = req.body.title.trim().slice(0, 60);
    }
    if (typeof req.body?.value === "number" && req.body.value > 0) {
      coupon.value = req.body.value;
    }
    saveStore(store);
    res.json({ coupon });
  });
  app2.delete("/api/admin/coupons/:id", requirePermission("marketing.manage"), (req, res) => {
    const store = getStore();
    store.coupons = store.coupons.filter((c) => c.id !== req.params.id);
    saveStore(store);
    res.json({ deleted: true });
  });
  app2.put("/api/admin/settings", requirePermission("settings.manage"), (req, res) => {
    const store = getStore();
    const b = req.body;
    if (typeof b.name === "string" && b.name.trim()) store.settings.name = b.name.trim().slice(0, 60);
    if (typeof b.chineseName === "string") store.settings.chineseName = b.chineseName.trim().slice(0, 12);
    if (typeof b.tagline === "string") store.settings.tagline = b.tagline.trim().slice(0, 140);
    if (typeof b.phone === "string") store.settings.phone = b.phone.trim().slice(0, 40);
    if (typeof b.email === "string") store.settings.email = b.email.trim().slice(0, 80);
    if (typeof b.address === "string") store.settings.address = b.address.trim().slice(0, 160);
    if (typeof b.currencySymbol === "string" && b.currencySymbol.trim()) {
      store.settings.currencySymbol = b.currencySymbol.trim().slice(0, 4);
    }
    if (typeof b.taxRate === "number" && b.taxRate >= 0 && b.taxRate <= 0.3) {
      store.settings.taxRate = b.taxRate;
    }
    if (typeof b.deliveryFee === "number" && b.deliveryFee >= 0 && b.deliveryFee <= 100) {
      store.settings.deliveryFee = roundMoney3(b.deliveryFee);
    }
    if (typeof b.freeDeliveryThreshold === "number" && b.freeDeliveryThreshold >= 0) {
      store.settings.freeDeliveryThreshold = roundMoney3(b.freeDeliveryThreshold);
    }
    if (typeof b.deliveryRadiusKm === "number" && b.deliveryRadiusKm >= 1 && b.deliveryRadiusKm <= 100) {
      store.settings.deliveryRadiusKm = roundMoney3(b.deliveryRadiusKm);
    }
    if (typeof b.avgPrepMinutes === "number" && b.avgPrepMinutes >= 5 && b.avgPrepMinutes <= 180) {
      store.settings.avgPrepMinutes = Math.round(b.avgPrepMinutes);
    }
    if (typeof b.minDeliveryOrder === "number" && b.minDeliveryOrder >= 0 && b.minDeliveryOrder <= 500) {
      store.settings.minDeliveryOrder = roundMoney3(b.minDeliveryOrder);
    }
    if (b.paymentMethods && typeof b.paymentMethods === "object") {
      store.settings.paymentMethods = {
        cardOnline: Boolean(b.paymentMethods.cardOnline),
        payAtPickup: Boolean(b.paymentMethods.payAtPickup),
        cashOnDelivery: Boolean(b.paymentMethods.cashOnDelivery)
      };
    }
    if (b.notificationPrefs && typeof b.notificationPrefs === "object") {
      store.settings.notificationPrefs = {
        newOrders: Boolean(b.notificationPrefs.newOrders),
        cancelledOrders: Boolean(b.notificationPrefs.cancelledOrders),
        newReservations: Boolean(b.notificationPrefs.newReservations),
        lowStock: Boolean(b.notificationPrefs.lowStock),
        newReviews: Boolean(b.notificationPrefs.newReviews),
        refundRequests: Boolean(b.notificationPrefs.refundRequests)
      };
    }
    if (b.securitySettings && typeof b.securitySettings === "object") {
      store.settings.securitySettings = {
        sessionTimeoutHours: Math.max(1, Math.min(72, Math.round(Number(b.securitySettings.sessionTimeoutHours ?? 12)))),
        requireStrongPasswords: Boolean(b.securitySettings.requireStrongPasswords),
        auditRetentionDays: Math.max(7, Math.min(3650, Math.round(Number(b.securitySettings.auditRetentionDays ?? 90))))
      };
    }
    if (b.hours) {
      store.settings.hours = { ...store.settings.hours, ...b.hours };
    }
    if (b.banner) {
      store.settings.banner = {
        enabled: Boolean(b.banner.enabled),
        headline: String(b.banner.headline ?? "").trim().slice(0, 120),
        detail: String(b.banner.detail ?? "").trim().slice(0, 180),
        couponCode: b.banner.couponCode ? String(b.banner.couponCode).trim().toUpperCase() : void 0
      };
    }
    bumpConfigVersion(store);
    saveStore(store);
    res.json({ settings: store.settings });
  });
  return app2;
}
var app = createApp();
async function startServer() {
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path2.resolve(process.cwd(), "dist");
    app.use(express.static(distDir));
    app.get("*", (req, res) => {
      if (req.path.startsWith("/api/")) {
        res.status(404).json({ error: "API route not found." });
        return;
      }
      res.sendFile(path2.resolve(distDir, "index.html"));
    });
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Q\u012Bng Sh\u012B server listening on http://localhost:${PORT}`);
  });
}
var isMainModule = typeof process !== "undefined" && Array.isArray(process.argv) && Boolean(process.argv[1]) && (process.argv[1].endsWith("server.ts") || process.argv[1].endsWith("server.js"));
if (!IS_VERCEL2 && isMainModule) {
  startServer().catch((err) => {
    console.error("Failed to start server:", err);
    process.exit(1);
  });
}
var server_default = app;
export {
  app,
  server_default as default,
  startServer
};
