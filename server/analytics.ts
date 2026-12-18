import type { AnalyticsPayload } from '../src/types.ts';
import type { StoreSchema } from './store.ts';

function roundMoney(n: number): number {
  return Math.round(n * 100) / 100;
}

function getDateWindow(range: string, startParam?: string, endParam?: string) {
  const now = new Date();
  const end = new Date(now);
  end.setHours(23, 59, 59, 999);
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);

  if (range === 'custom' && startParam && endParam) {
    const s = new Date(`${startParam}T00:00:00`);
    const e = new Date(`${endParam}T23:59:59`);
    if (!Number.isNaN(s.getTime()) && !Number.isNaN(e.getTime()) && s <= e) {
      return { start: s, end: e, days: Math.max(1, Math.round((e.getTime() - s.getTime()) / 86400000)) };
    }
  }

  switch (range) {
    case 'today':
      return { start, end, days: 1 };
    case 'yesterday': {
      start.setDate(start.getDate() - 1);
      end.setDate(end.getDate() - 1);
      return { start, end, days: 1 };
    }
    case '7d':
      start.setDate(start.getDate() - 6);
      return { start, end, days: 7 };
    case '30d':
      start.setDate(start.getDate() - 29);
      return { start, end, days: 30 };
    case '90d':
      start.setDate(start.getDate() - 89);
      return { start, end, days: 90 };
    case 'year':
      start.setMonth(0, 1);
      return { start, end, days: Math.max(1, Math.round((end.getTime() - start.getTime()) / 86400000)) };
    default: {
      start.setFullYear(start.getFullYear() - 5);
      return { start, end, days: 365 };
    }
  }
}

export function computeEnterpriseAnalytics(
  store: StoreSchema,
  range: string,
  startParam?: string,
  endParam?: string
): AnalyticsPayload {
  const { start, end, days } = getDateWindow(range, startParam, endParam);
  const startMs = start.getTime();
  const endMs = end.getTime();
  const prevDuration = Math.max(86400000, endMs - startMs);
  const prevStartMs = startMs - prevDuration;
  const prevEndMs = startMs - 1;

  const filteredOrders = store.orders.filter((o) => {
    const t = new Date(o.createdAt).getTime();
    return t >= startMs && t <= endMs;
  });
  const prevOrders = store.orders.filter((o) => {
    const t = new Date(o.createdAt).getTime();
    return t >= prevStartMs && t <= prevEndMs && o.status !== 'Cancelled';
  });

  const nonCancelled = filteredOrders.filter((o) => o.status !== 'Cancelled');
  const revenue = roundMoney(nonCancelled.reduce((sum, o) => sum + o.total, 0));
  const prevRevenue = roundMoney(prevOrders.reduce((sum, o) => sum + o.total, 0));
  const revenueDeltaPct =
    prevRevenue > 0 ? roundMoney(((revenue - prevRevenue) / prevRevenue) * 100) : revenue > 0 ? 100 : 0;

  const ordersDeltaPct =
    prevOrders.length > 0
      ? roundMoney(((nonCancelled.length - prevOrders.length) / prevOrders.length) * 100)
      : nonCancelled.length > 0
      ? 100
      : 0;

  const pendingOrders = filteredOrders.filter((o) =>
    ['Pending', 'Preparing', 'Ready', 'Out for Delivery'].includes(o.status)
  ).length;
  const completedOrders = filteredOrders.filter((o) => o.status === 'Completed').length;
  const cancelledOrders = filteredOrders.filter((o) => o.status === 'Cancelled').length;
  const cancellationRatePct =
    filteredOrders.length > 0 ? roundMoney((cancelledOrders / filteredOrders.length) * 100) : 0;
  const averageOrderValue = nonCancelled.length > 0 ? roundMoney(revenue / nonCancelled.length) : 0;

  const discountsTotal = roundMoney(nonCancelled.reduce((sum, o) => sum + (o.discount ?? 0), 0));
  const taxesTotal = roundMoney(nonCancelled.reduce((sum, o) => sum + (o.tax ?? 0), 0));
  const deliveryRevenue = roundMoney(nonCancelled.reduce((sum, o) => sum + (o.deliveryFee ?? 0), 0));

  const filteredExpenses = store.expenses.filter((e) => {
    const t = new Date(`${e.date}T12:00:00`).getTime();
    return t >= startMs && t <= endMs;
  });
  const expensesTotal = roundMoney(filteredExpenses.reduce((sum, e) => sum + e.amount, 0));

  const filteredRefunds = store.refunds.filter((r) => {
    const t = new Date(r.createdAt).getTime();
    return t >= startMs && t <= endMs && (r.status === 'Approved' || r.status === 'Processed');
  });
  const refundsTotal = roundMoney(filteredRefunds.reduce((sum, r) => sum + r.amount, 0));

  const netRevenue = roundMoney(Math.max(0, revenue - refundsTotal - taxesTotal));

  // COGS from actual dish costPrice or stored unitCost
  let estimatedCogs = 0;
  let itemsWithCost = 0;
  let totalItemsCount = 0;
  for (const o of nonCancelled) {
    for (const item of o.items) {
      totalItemsCount += item.quantity;
      const dish = store.menu.find((d) => d.id === item.dishId);
      const unitCost = item.unitCost ?? dish?.costPrice;
      if (typeof unitCost === 'number' && unitCost > 0) {
        estimatedCogs += unitCost * item.quantity;
        itemsWithCost += item.quantity;
      }
    }
  }
  estimatedCogs = roundMoney(estimatedCogs);
  const hasFullCostData = totalItemsCount > 0 && itemsWithCost === totalItemsCount;
  const estimatedProfit = roundMoney(netRevenue - estimatedCogs - expensesTotal);

  // Customers (new vs returning across all orders)
  const orderCountByEmail = new Map<string, number>();
  const customerSpendMap = new Map<string, { name: string; email: string; orders: number; spent: number }>();
  for (const o of store.orders.filter((ord) => ord.status !== 'Cancelled')) {
    const key = o.customerEmail.toLowerCase();
    orderCountByEmail.set(key, (orderCountByEmail.get(key) ?? 0) + 1);
  }
  const activeEmailSet = new Set<string>();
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
      spent: 0,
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

  // Reservations & table utilization
  const activeReservations = store.reservations.filter((r) => r.status !== 'Cancelled');
  const activeTablesCount = Math.max(1, store.tables.filter((t) => t.active).length);
  const bookedTablesToday = new Set(
    activeReservations
      .filter((r) => r.date === new Date().toISOString().slice(0, 10) && r.tableId)
      .map((r) => r.tableId as string)
  ).size;
  const tableUtilizationPct = Math.min(100, Math.round((bookedTablesToday / activeTablesCount) * 100));

  // Prep time estimate from actual menu items ordered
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

  // Trend buckets
  const trendBuckets = Math.min(days <= 1 ? 1 : days <= 14 ? days : days <= 45 ? 14 : 12, 14);
  const trendMap = new Map<string, { label: string; revenue: number; expenses: number; profit: number; orders: number }>();
  if (range === 'year' || range === 'all' || days > 45) {
    for (let i = 5; i >= 0; i--) {
      const d = new Date();
      d.setMonth(d.getMonth() - i, 1);
      const key = d.toISOString().slice(0, 7);
      const label = d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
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
      const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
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
    profit: roundMoney(b.revenue - b.expenses),
  }));

  // Category, dish, combo, payment, fulfillment, hour, weekday breakdowns
  const catMap = new Map<string, { category: string; revenue: number; count: number; cost: number }>();
  const dishMap = new Map<
    string,
    { dishId: string; name: string; category: string; units: number; revenue: number; cost: number }
  >();
  const comboMap = new Map<string, number>();
  const paymentMap = new Map<string, { method: string; revenue: number; count: number }>();
  const fulfillMap = new Map<string, { type: string; revenue: number; count: number }>();
  const hourMap = new Map<number, { orders: number; revenue: number }>();
  const weekdayMap = new Map<number, { orders: number; revenue: number }>();

  for (const o of nonCancelled) {
    const pmLabel =
      o.paymentMethod === 'card_sandbox'
        ? 'Online Card'
        : o.paymentMethod === 'pay_at_pickup'
        ? 'Pay at Pickup'
        : 'Cash on Delivery';
    const pm = paymentMap.get(pmLabel) ?? { method: pmLabel, revenue: 0, count: 0 };
    pm.revenue = roundMoney(pm.revenue + o.total);
    pm.count += 1;
    paymentMap.set(pmLabel, pm);

    const ffLabel = o.fulfillment === 'delivery' ? 'Delivery' : 'Pickup';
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
        cost: 0,
      };
      dEntry.units += item.quantity;
      dEntry.revenue = roundMoney(dEntry.revenue + item.lineTotal);
      dEntry.cost = roundMoney(dEntry.cost + itemCost);
      dishMap.set(item.dishId, dEntry);
    }
  }

  // Status counts (all orders in window including cancelled)
  const statusMap = new Map<string, number>();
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
      revenue: sold?.revenue ?? 0,
    };
  });

  const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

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
      hasFullCostData,
    },
    revenueTrend,
    categoryBreakdown: Array.from(catMap.values())
      .map((c) => ({
        ...c,
        marginPct: c.revenue > 0 ? roundMoney(((c.revenue - c.cost) / c.revenue) * 100) : 0,
      }))
      .sort((a, b) => b.revenue - a.revenue),
    statusDistribution: Array.from(statusMap.entries()).map(([status, count]) => ({ status, count })),
    paymentDistribution: Array.from(paymentMap.values()).sort((a, b) => b.revenue - a.revenue),
    fulfillmentDistribution: Array.from(fulfillMap.values()),
    peakHours: Array.from(hourMap.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([h, v]) => ({
        hour: `${h === 0 ? 12 : h > 12 ? h - 12 : h}${h < 12 ? 'a' : 'p'}`,
        orders: v.orders,
        revenue: v.revenue,
      })),
    weekdayDistribution: WEEKDAYS.map((day, idx) => ({
      day,
      orders: weekdayMap.get(idx)?.orders ?? 0,
      revenue: weekdayMap.get(idx)?.revenue ?? 0,
    })),
    bestSellers: Array.from(dishMap.values())
      .map((d) => ({ ...d, profit: roundMoney(d.revenue - d.cost) }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 10),
    leastSellers: allDishesStats.sort((a, b) => a.units - b.units).slice(0, 8),
    popularCombos: Array.from(comboMap.entries())
      .map(([pair, count]) => ({ pair, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6),
    topCustomers: Array.from(customerSpendMap.values())
      .map((c) => ({ ...c, avgOrder: c.orders > 0 ? roundMoney(c.spent / c.orders) : 0 }))
      .sort((a, b) => b.spent - a.spent)
      .slice(0, 10),
    recentOrders: [...store.orders]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 8),
  };
}
