"use server";
import { eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { users } from "@/db/schema";
import { logActivity } from "@/lib/activity";
import { requireAdmin } from "@/lib/auth";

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
  await logActivity({ actor: "admin", action: status === "suspended" ? "admin.suspend" : "admin.activate", userId: admin.id, details: { target: u.email } });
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
  await logActivity({ actor: "admin", action: "admin.grant", userId: admin.id, details: { target: u.email, days: n } });
  revalidatePath("/admin", "layout");
}

export async function setUserRole(userId: string, role: "user" | "admin") {
  const admin = await requireAdmin();
  const u = await target(admin.id, userId);
  await db.update(users).set({ role }).where(eq(users.id, userId));
  await logActivity({ actor: "admin", action: "admin.role", userId: admin.id, details: { target: u.email, role } });
  revalidatePath("/admin", "layout");
}
