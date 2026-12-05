import { desc, eq } from "drizzle-orm";
import { Badge, Card, PageHeader } from "@/components/ui";
import { f, fmtDate, timeAgo } from "@/i18n";
import { getT } from "@/i18n/server";
import { db } from "@/db";
import { bots, users } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";

export default async function AdminBots() {
  await requireAdmin();
  const { t, locale } = await getT();
  const A = t.admin;
  const statusLabel = (s: string) => (s === "active" ? t.status.live : s === "paused" ? t.status.paused : t.status.error);
  const rows = await db
    .select({ id: bots.id, name: bots.name, username: bots.username, status: bots.status, lastError: bots.lastError, updates: bots.updatesCount, lastUpdateAt: bots.lastUpdateAt, createdAt: bots.createdAt, owner: users.email })
    .from(bots)
    .innerJoin(users, eq(bots.userId, users.id))
    .orderBy(desc(bots.createdAt))
    .limit(300);
  return (
    <>
      <PageHeader title={A.botsTitle} description={f(A.botsCount, { n: rows.length })} />
      <Card className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="border-b border-slate-100 text-left text-xs uppercase tracking-wide text-slate-400">
            <tr><th className="px-5 py-3 font-medium">{A.colBot}</th><th className="px-3 py-3 font-medium">{A.colOwner}</th><th className="px-3 py-3 font-medium">{A.colStatus}</th><th className="px-3 py-3 font-medium">{A.colMessages}</th><th className="px-3 py-3 font-medium">{A.colLastMessage}</th><th className="px-5 py-3 font-medium">{A.colConnected}</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.length === 0 && <tr><td colSpan={6} className="px-5 py-8 text-center text-slate-500">{A.noBots}</td></tr>}
            {rows.map((b) => (
              <tr key={b.id}>
                <td className="px-5 py-3"><div className="font-medium text-slate-900">{b.name}</div><div className="text-xs text-slate-500">@{b.username}</div></td>
                <td className="px-3 py-3 text-slate-600">{b.owner}</td>
                <td className="px-3 py-3">
                  <Badge dot tone={b.status === "active" ? "green" : b.status === "paused" ? "amber" : "red"}>{statusLabel(b.status)}</Badge>
                  {b.lastError && b.status === "error" && <div className="mt-1 max-w-56 truncate text-xs text-rose-600" title={b.lastError}>{b.lastError}</div>}
                </td>
                <td className="px-3 py-3 tabular-nums">{b.updates.toLocaleString()}</td>
                <td className="px-3 py-3 text-slate-500">{timeAgo(b.lastUpdateAt, t)}</td>
                <td className="px-5 py-3 text-slate-500">{fmtDate(b.createdAt, locale)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}
