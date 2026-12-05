import { desc, eq } from "drizzle-orm";
import { Badge, Card, PageHeader, fmtDate, timeAgo } from "@/components/ui";
import { db } from "@/db";
import { bots, users } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";

export default async function AdminBots() {
  await requireAdmin();
  const rows = await db
    .select({ id: bots.id, name: bots.name, username: bots.username, status: bots.status, lastError: bots.lastError, updates: bots.updatesCount, lastUpdateAt: bots.lastUpdateAt, createdAt: bots.createdAt, owner: users.email })
    .from(bots)
    .innerJoin(users, eq(bots.userId, users.id))
    .orderBy(desc(bots.createdAt))
    .limit(300);
  return (
    <>
      <PageHeader title="Bots" description={`${rows.length} connected bot${rows.length === 1 ? "" : "s"}`} />
      <Card className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="border-b border-slate-100 text-left text-xs uppercase tracking-wide text-slate-400">
            <tr><th className="px-5 py-3 font-medium">Bot</th><th className="px-3 py-3 font-medium">Owner</th><th className="px-3 py-3 font-medium">Status</th><th className="px-3 py-3 font-medium">Messages</th><th className="px-3 py-3 font-medium">Last message</th><th className="px-5 py-3 font-medium">Connected</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.length === 0 && <tr><td colSpan={6} className="px-5 py-8 text-center text-slate-500">No bots yet.</td></tr>}
            {rows.map((b) => (
              <tr key={b.id}>
                <td className="px-5 py-3"><div className="font-medium text-slate-900">{b.name}</div><div className="text-xs text-slate-500">@{b.username}</div></td>
                <td className="px-3 py-3 text-slate-600">{b.owner}</td>
                <td className="px-3 py-3">
                  <Badge dot tone={b.status === "active" ? "green" : b.status === "paused" ? "amber" : "red"}>{b.status}</Badge>
                  {b.lastError && b.status === "error" && <div className="mt-1 max-w-56 truncate text-xs text-rose-600" title={b.lastError}>{b.lastError}</div>}
                </td>
                <td className="px-3 py-3 tabular-nums">{b.updates.toLocaleString()}</td>
                <td className="px-3 py-3 text-slate-500">{timeAgo(b.lastUpdateAt)}</td>
                <td className="px-5 py-3 text-slate-500">{fmtDate(b.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}
