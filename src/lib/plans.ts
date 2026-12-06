/**
 * The subscription plans. Prices are in US dollars per month; paying for a year costs YEAR_PRICE_MONTHS months.
 * Shared by the server (limits, checkout) and the pages that show prices.
 */
export const PLAN_IDS = ["starter", "pro", "business"] as const;
export type PlanId = (typeof PLAN_IDS)[number];
export type Period = "month" | "year";

type Plan = { price: number; bots: number; modules: readonly string[] | "all" };

export const PLANS: Record<PlanId, Plan> = {
  starter: { price: 5, bots: 1, modules: ["welcome", "inline_menu", "auto_reply", "anti_link"] },
  pro: { price: 12, bots: 3, modules: "all" },
  business: { price: 25, bots: 10, modules: "all" },
};

/** A year costs 10 months: two months free. */
export const YEAR_PRICE_MONTHS = 10;
/** Approximate riel rate, only to show prices in riel next to the dollar price. */
const KHR_PER_USD = 4000;

export const isPlanId = (v: unknown): v is PlanId => PLAN_IDS.includes(v as PlanId);
/** Accounts from before plans existed, and trials, are on Pro. */
export const planOf = (u: { plan?: string | null }): PlanId => (isPlanId(u.plan) ? u.plan : "pro");
export const priceFor = (plan: PlanId, period: Period) => PLANS[plan].price * (period === "year" ? YEAR_PRICE_MONTHS : 1);
export const daysFor = (period: Period) => (period === "year" ? 365 : 30);
export const periodOf = (days: number): Period => (days >= 365 ? "year" : "month");
export const toKhr = (usd: number) => Math.round(usd * KHR_PER_USD);

export const allowsModule = (plan: PlanId, moduleId: string) => {
  const m = PLANS[plan].modules;
  return m === "all" || m.includes(moduleId);
};
/** The cheapest plan that includes a feature. */
export const planFor = (moduleId: string): PlanId => PLAN_IDS.find((p) => allowsModule(p, moduleId)) ?? "business";
