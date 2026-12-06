import { desc, eq } from "drizzle-orm";
import { Badge, Card, PageHeader } from "@/components/ui";
import { fmtDateTime } from "@/i18n";
import { getT } from "@/i18n/server";
import { db } from "@/db";
import { payments, users } from "@/db/schema";
import { accountLabel } from "@/lib/account-label";
import { requireAdmin } from "@/lib/auth";

export default async function AdminPayments() {
  await requireAdmin();
  const { t, locale } = await getT();
  const A = t.admin;
  const rows = await db
    .select({ p: payments, email: users.email, tgUser: users.telegramUsername })
    .from(payments)
    .innerJoin(users, eq(payments.userId, users.id))
    .orderBy(desc(payments.createdAt))
    .limit(300);
  const now = new Date();
  return (
    <>
      <PageHeader title={A.paymentsTitle} description={A.paymentsText} />
      <Card className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="border-b border-slate-100 text-left text-xs uppercase tracking-wide text-slate-400">
            <tr><th className="px-5 py-3 font-medium">{A.colCreated}</th><th className="px-3 py-3 font-medium">{A.colUser}</th><th className="px-3 py-3 font-medium">{A.colReference}</th><th className="px-3 py-3 font-medium">{A.colAmount}</th><th className="px-3 py-3 font-medium">{A.colStatus}</th><th className="px-5 py-3 font-medium">{A.colPaid}</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.length === 0 && <tr><td colSpan={6} className="px-5 py-8 text-center text-slate-500">{A.noPayments}</td></tr>}
            {rows.map(({ p, email, tgUser }) => {
              const status = p.status === "pending" && p.expiresAt < now ? "expired" : p.status;
              return (
                <tr key={p.id}>
                  <td className="px-5 py-3 text-slate-600">{fmtDateTime(p.createdAt, locale)}</td>
                  <td className="px-3 py-3">{accountLabel({ email, telegramUsername: tgUser })}</td>
                  <td className="px-3 py-3 font-mono text-xs text-slate-500">{p.reference}{p.provider === "dev" && <Badge className="ml-2" tone="amber">dev</Badge>}</td>
                  <td className="px-3 py-3 font-medium">${Number(p.amount).toFixed(2)}</td>
                  <td className="px-3 py-3"><Badge tone={status === "paid" ? "green" : status === "pending" ? "amber" : "slate"}>{t.billing.statuses[status] ?? status}</Badge></td>
                  <td className="px-5 py-3 text-slate-500">{fmtDateTime(p.paidAt, locale)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>
    </>
  );
}
