// Sales report for a shop: totals, sales per day, best-selling products and how customers paid.
// Days are Cambodia days (UTC+7, no daylight saving).

import type { Order, OrderStatus } from "@/db/schema";
import { toCents } from "./shop";

export const REPORT_PERIODS = ["today", "7d", "30d", "month"] as const;
export type ReportPeriod = (typeof REPORT_PERIODS)[number];
export const isReportPeriod = (v: unknown): v is ReportPeriod => REPORT_PERIODS.includes(v as ReportPeriod);

const OFFSET = 7 * 3600_000;
const DAY = 24 * 3600_000;

/** The Cambodia date of a moment: "2026-12-10". */
export const localDay = (d: Date) => new Date(d.getTime() + OFFSET).toISOString().slice(0, 10);

/** Where a period starts (as a UTC moment) and its days, oldest first. */
export function periodRange(period: ReportPeriod, now = new Date()): { from: Date; days: string[] } {
  const local = now.getTime() + OFFSET;
  const todayStart = local - (local % DAY); // midnight today, Cambodia time, shifted
  let start = todayStart;
  if (period === "7d") start -= 6 * DAY;
  else if (period === "30d") start -= 29 * DAY;
  else if (period === "month") start = Date.UTC(new Date(local).getUTCFullYear(), new Date(local).getUTCMonth(), 1);
  const days: string[] = [];
  for (let t = start; t <= todayStart; t += DAY) days.push(new Date(t).toISOString().slice(0, 10));
  return { from: new Date(start - OFFSET), days };
}

export type ReportOrder = Pick<Order, "total" | "status" | "items" | "payment" | "createdAt">;
export type ProductSales = { name: string; qty: number; cents: number; options: { label: string; qty: number }[] };

const SOLD: OrderStatus[] = ["confirmed", "done"];
const PENDING: OrderStatus[] = ["new", "awaiting_payment", "verifying"];

/**
 * Sales are confirmed and completed orders; orders still waiting are counted apart, cancelled ones only counted.
 * Totals use what customers paid (after discounts, with delivery); product amounts use item prices.
 */
export function salesReport(orders: ReportOrder[], days: string[]) {
  const sold = orders.filter((o) => SOLD.includes(o.status));
  const pending = orders.filter((o) => PENDING.includes(o.status));
  const sales = sold.reduce((sum, o) => sum + toCents(o.total), 0);

  const byDay = new Map(days.map((d) => [d, { day: d, cents: 0, orders: 0 }]));
  for (const o of sold) {
    const d = byDay.get(localDay(o.createdAt));
    if (!d) continue;
    d.cents += toCents(o.total);
    d.orders += 1;
  }

  const products = new Map<string, { name: string; qty: number; cents: number; options: Map<string, number> }>();
  for (const o of sold)
    for (const i of o.items) {
      const id = i.id.split("~")[0];
      const p = products.get(id) ?? { name: i.name, qty: 0, cents: 0, options: new Map<string, number>() };
      p.qty += i.qty;
      p.cents += toCents(i.price) * i.qty;
      if (i.options) p.options.set(i.options, (p.options.get(i.options) ?? 0) + i.qty);
      products.set(id, p);
    }
  const top: ProductSales[] = [...products.values()]
    .sort((a, b) => b.qty - a.qty || b.cents - a.cents)
    .slice(0, 10)
    .map((p) => ({ ...p, options: [...p.options].map(([label, qty]) => ({ label, qty })).sort((a, b) => b.qty - a.qty) }));

  const payments = { khqr: { orders: 0, cents: 0 }, cod: { orders: 0, cents: 0 } };
  for (const o of sold) {
    payments[o.payment].orders += 1;
    payments[o.payment].cents += toCents(o.total);
  }

  return {
    sales,
    orders: sold.length,
    average: sold.length ? Math.round(sales / sold.length) : 0,
    itemsSold: sold.reduce((n, o) => n + o.items.reduce((m, i) => m + i.qty, 0), 0),
    pending: { orders: pending.length, cents: pending.reduce((sum, o) => sum + toCents(o.total), 0) },
    cancelled: orders.filter((o) => o.status === "cancelled").length,
    days: [...byDay.values()],
    top,
    payments,
  };
}

export type SalesReport = ReturnType<typeof salesReport>;
