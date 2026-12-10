import assert from "node:assert/strict";
import { test } from "node:test";
import { localDay, periodRange, salesReport, type ReportOrder } from "../src/modules/report";

test("periods are Cambodia days", () => {
  const now = new Date("2026-12-10T18:30:00Z"); // 01:30 on 11 Dec in Phnom Penh
  assert.equal(localDay(now), "2026-12-11");
  const today = periodRange("today", now);
  assert.deepEqual(today.days, ["2026-12-11"]);
  assert.equal(today.from.toISOString(), "2026-12-10T17:00:00.000Z");
  const week = periodRange("7d", now);
  assert.equal(week.days.length, 7);
  assert.equal(week.days[0], "2026-12-05");
  assert.equal(periodRange("30d", now).days.length, 30);
  const month = periodRange("month", now);
  assert.equal(month.days[0], "2026-12-01");
  assert.equal(month.days.at(-1), "2026-12-11");
  assert.equal(month.from.toISOString(), "2026-11-30T17:00:00.000Z");
});

test("sales report: totals, days, best sellers with sizes, payments", () => {
  const at = (s: string) => new Date(s);
  const item = (id: string, name: string, price: string, qty: number, options?: string) => ({ id, name, price, qty, ...(options ? { options } : {}) });
  const orders: ReportOrder[] = [
    { total: "12000.00", status: "done", payment: "khqr", createdAt: at("2026-12-09T03:00:00Z"), items: [item("a~1", "Ice Latte", "7000.00", 1, "M"), item("a~0", "Ice Latte", "5000.00", 1, "S")] },
    { total: "14000.00", status: "confirmed", payment: "cod", createdAt: at("2026-12-10T16:59:00Z"), items: [item("a~1", "Ice Latte", "7000.00", 2, "M")] },
    { total: "6000.00", status: "awaiting_payment", payment: "khqr", createdAt: at("2026-12-10T05:00:00Z"), items: [item("b", "Hot Latte", "6000.00", 1)] },
    { total: "6000.00", status: "cancelled", payment: "cod", createdAt: at("2026-12-10T05:00:00Z"), items: [item("b", "Hot Latte", "6000.00", 1)] },
    { total: "9000.00", status: "done", payment: "cod", createdAt: at("2026-12-10T08:00:00Z"), items: [item("b", "Hot Latte", "4500.00", 2)] },
  ];
  const r = salesReport(orders, ["2026-12-09", "2026-12-10", "2026-12-11"]);
  assert.equal(r.sales, 3500000);
  assert.equal(r.orders, 3);
  assert.equal(r.average, Math.round(3500000 / 3));
  assert.equal(r.itemsSold, 6);
  assert.deepEqual(r.pending, { orders: 1, cents: 600000 });
  assert.equal(r.cancelled, 1);
  // 16:59 UTC on the 10th is 23:59 on the 10th in Phnom Penh.
  assert.deepEqual(r.days.map((d) => [d.day, d.cents, d.orders]), [["2026-12-09", 1200000, 1], ["2026-12-10", 2300000, 2], ["2026-12-11", 0, 0]]);
  assert.equal(r.top[0].name, "Ice Latte");
  assert.equal(r.top[0].qty, 4);
  assert.equal(r.top[0].cents, 2600000);
  assert.deepEqual(r.top[0].options, [{ label: "M", qty: 3 }, { label: "S", qty: 1 }]);
  assert.deepEqual(r.top[1], { name: "Hot Latte", qty: 2, cents: 900000, options: [] });
  assert.deepEqual(r.payments, { khqr: { orders: 1, cents: 1200000 }, cod: { orders: 2, cents: 2300000 } });
  const none = salesReport([], ["2026-12-11"]);
  assert.equal(none.average, 0);
  assert.equal(none.top.length, 0);
});
