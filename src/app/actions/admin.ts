"use server";
import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { bots, users } from "@/db/schema";
import { logActivity } from "@/lib/activity";
import { accountLabel } from "@/lib/account-label";
import { requireAdmin } from "@/lib/auth";
import { setDemoBot } from "@/lib/demo-bot";
import { isPlanId } from "@/lib/plans";

async function target(adminId: string, userId: string) {
  if (adminId === userId) throw new Error("You cannot change your own account here.");
  const [u] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!u) throw new Error("User not found");
  return u;
}

export async function setUserStatus(userId: string, status: "active" | "suspended") {
  const admin = await requireAdmin();
  const u = await target(admin.id, userId);
  await db.update(users).set({ status }).where(eq(users.id, userId));
  await logActivity({ actor: "admin", action: status === "suspended" ? "admin.suspend" : "admin.activate", userId: admin.id, details: { target: accountLabel(u) } });
  revalidatePath("/admin", "layout");
}

export async function grantDays(userId: string, days: number) {
  const admin = await requireAdmin();
  const n = Math.max(-365, Math.min(365, Math.trunc(days)));
  if (!n) return;
  const [u] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!u) throw new Error("User not found");
  await db
    .update(users)
    .set({ planUntil: sql`greatest(coalesce(${users.planUntil}, now()), now()) + make_interval(days => ${n})` })
    .where(eq(users.id, userId));
  await logActivity({ actor: "admin", action: "admin.grant", userId: admin.id, details: { target: accountLabel(u), days: n } });
  revalidatePath("/admin", "layout");
}

export async function setUserRole(userId: string, role: "user" | "admin") {
  const admin = await requireAdmin();
  const u = await target(admin.id, userId);
  await db.update(users).set({ role }).where(eq(users.id, userId));
  await logActivity({ actor: "admin", action: "admin.role", userId: admin.id, details: { target: accountLabel(u), role } });
  revalidatePath("/admin", "layout");
}

/** Moves an account to another plan without changing its end date (for deals made outside the app). */
export async function setUserPlan(form: FormData) {
  const admin = await requireAdmin();
  const userId = String(form.get("userId") ?? "");
  const plan = form.get("plan");
  if (!isPlanId(plan)) return;
  const [u] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!u || u.plan === plan) return;
  await db.update(users).set({ plan }).where(eq(users.id, userId));
  await logActivity({ actor: "admin", action: "admin.plan", userId: admin.id, details: { target: accountLabel(u), plan } });
  revalidatePath("/admin", "layout");
}

/** Admin: picks one of their own connected bots as the home page's "try it" bot, or clears it with an empty value. */
export async function chooseDemoBot(form: FormData) {
  const admin = await requireAdmin();
  const botId = String(form.get("botId") ?? "");
  if (botId) {
    if (!/^[0-9a-f-]{36}$/i.test(botId)) return;
    const [b] = await db.select({ id: bots.id }).from(bots).where(and(eq(bots.id, botId), eq(bots.userId, admin.id))).limit(1);
    if (!b) return;
  }
  await setDemoBot(botId || null);
  await logActivity({ actor: "admin", action: "admin.demo_bot", userId: admin.id, ...(botId ? { botId } : {}) });
  revalidatePath("/admin");
  revalidatePath("/");
}
