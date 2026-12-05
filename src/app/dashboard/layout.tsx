import { and, asc, eq } from "drizzle-orm";
import { AlertTriangle, Clock } from "lucide-react";
import Link from "next/link";
import { Sidebar } from "@/components/sidebar";
import { db } from "@/db";
import { bots, payments } from "@/db/schema";
import { daysUntil, hasActivePlan, requireUser } from "@/lib/auth";
import { config } from "@/lib/config";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const myBots = await db
    .select({ id: bots.id, name: bots.name, username: bots.username, status: bots.status })
    .from(bots)
    .where(eq(bots.userId, user.id))
    .orderBy(asc(bots.createdAt));
  const active = hasActivePlan(user);
  const [paid] = await db.select({ id: payments.id }).from(payments).where(and(eq(payments.userId, user.id), eq(payments.status, "paid"))).limit(1);
  const onTrial = active && !paid;
  const daysLeft = daysUntil(user.planUntil);

  return (
    <div className="min-h-screen">
      <Sidebar bots={myBots} user={{ name: user.name, email: user.email }} isAdmin={user.role === "admin"} />
      <div className="lg:pl-64">
        {!active && (
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-b border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-800">
            <AlertTriangle className="size-4" />
            Your subscription is not active, so your bots are not replying.
            <Link href="/dashboard/billing" className="font-semibold underline underline-offset-2">Renew now</Link>
          </div>
        )}
        {onTrial && (
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-b border-brand-200 bg-brand-50 px-4 py-2.5 text-sm text-brand-800">
            <Clock className="size-4" />
            Free trial · {daysLeft} day{daysLeft === 1 ? "" : "s"} left.
            <Link href="/dashboard/billing" className="font-semibold underline underline-offset-2">Subscribe for ${config.planPrice()}/month</Link>
          </div>
        )}
        {active && !onTrial && daysLeft <= 3 && (
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-800">
            <Clock className="size-4" />
            Your plan ends in {daysLeft} day{daysLeft === 1 ? "" : "s"}.
            <Link href="/dashboard/billing" className="font-semibold underline underline-offset-2">Extend it</Link>
          </div>
        )}
        <main className="mx-auto max-w-6xl px-5 py-8 lg:px-10 lg:py-10">{children}</main>
      </div>
    </div>
  );
}
