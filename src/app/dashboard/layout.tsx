import { and, asc, eq } from "drizzle-orm";
import { AlertTriangle, Clock } from "lucide-react";
import Link from "next/link";
import { Sidebar } from "@/components/sidebar";
import { db } from "@/db";
import { bots, payments } from "@/db/schema";
import { daysUntil, hasActivePlan, requireUser } from "@/lib/auth";
import { accountLabel } from "@/lib/account-label";
import { PLANS } from "@/lib/plans";
import { unreadForCustomer } from "@/lib/help";
import { f } from "@/i18n";
import { getT } from "@/i18n/server";
import { AngkorBackdrop } from "@/components/angkor-backdrop";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const { t } = await getT();
  const B = t.banner;
  const myBots = await db
    .select({ id: bots.id, name: bots.name, username: bots.username, status: bots.status })
    .from(bots)
    .where(eq(bots.userId, user.id))
    .orderBy(asc(bots.createdAt));
  const active = hasActivePlan(user);
  const [paid] = await db.select({ id: payments.id }).from(payments).where(and(eq(payments.userId, user.id), eq(payments.status, "paid"))).limit(1);
  const onTrial = active && !paid;
  const daysLeft = daysUntil(user.planUntil);
  const helpUnread = await unreadForCustomer(user.id);

  return (
    <div className="min-h-screen">
      <AngkorBackdrop className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] -z-10 lg:bottom-0 lg:left-64" />
      <Sidebar bots={myBots} user={{ name: user.name, sub: accountLabel(user) }} isAdmin={user.role === "admin"} helpUnread={helpUnread} />
      <div className="lg:pl-64">
        {!active && (
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-b border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-800">
            <AlertTriangle className="size-4" />
            {B.inactive}
            <Link href="/dashboard/billing" className="font-semibold underline underline-offset-2">{B.renew}</Link>
          </div>
        )}
        {onTrial && (
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-b border-brand-200 bg-brand-50 px-4 py-2.5 text-sm text-brand-800">
            <Clock className="size-4" />
            {f(B.trial, { n: daysLeft })}
            <Link href="/dashboard/billing" className="font-semibold underline underline-offset-2">{f(B.subscribe, { p: PLANS.starter.price })}</Link>
          </div>
        )}
        {active && !onTrial && daysLeft <= 3 && (
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-800">
            <Clock className="size-4" />
            {f(B.endsSoon, { n: daysLeft })}
            <Link href="/dashboard/billing" className="font-semibold underline underline-offset-2">{B.extend}</Link>
          </div>
        )}
        <main className="mx-auto max-w-6xl px-5 pt-6 pb-32 lg:px-10 lg:py-10">{children}</main>
      </div>
    </div>
  );
}
