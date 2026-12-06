import { count, desc, eq, ilike, or } from "drizzle-orm";
import { Search } from "lucide-react";
import { grantDays, setUserPlan, setUserRole, setUserStatus } from "@/app/actions/admin";
import { PLAN_IDS } from "@/lib/plans";
import { ActionButton } from "@/components/controls";
import { Badge, Card, Input, PageHeader } from "@/components/ui";
import { f, fmtDate, timeAgo } from "@/i18n";
import { getT } from "@/i18n/server";
import { db } from "@/db";
import { bots, users } from "@/db/schema";
import { accountLabel } from "@/lib/account-label";
import { requireAdmin } from "@/lib/auth";

export default async function AdminUsers({ searchParams }: PageProps<"/admin/users">) {
  const admin = await requireAdmin();
  const { t, locale } = await getT();
  const A = t.admin;
  const q = String((await searchParams).q ?? "").trim().slice(0, 100);
  const like = `%${q.replace(/[%_\\]/g, "\\$&")}%`;
  const rows = await db
    .select({
      id: users.id, email: users.email, telegramUsername: users.telegramUsername, name: users.name, role: users.role, status: users.status,
      plan: users.plan, planUntil: users.planUntil, createdAt: users.createdAt, lastLoginAt: users.lastLoginAt, bots: count(bots.id),
    })
    .from(users)
    .leftJoin(bots, eq(bots.userId, users.id))
    .where(q ? or(ilike(users.email, like), ilike(users.name, like), ilike(users.telegramUsername, like.replace(/^%@/, "%"))) : undefined)
    .groupBy(users.id)
    .orderBy(desc(users.createdAt))
    .limit(200);
  const now = new Date();

  return (
    <>
      <PageHeader title={A.usersTitle} description={f(A.accounts, { n: rows.length }) + (q ? f(A.matching, { q }) : "")} />
      <form className="relative mb-4 max-w-sm">
        <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
        <Input name="q" defaultValue={q} placeholder={A.search} className="pl-10" />
      </form>
      <Card className="overflow-x-auto">
        <table className="w-full min-w-[900px] text-sm">
          <thead className="border-b border-slate-100 text-left text-xs uppercase tracking-wide text-slate-400">
            <tr>
              <th className="px-5 py-3 font-medium">{A.colUser}</th><th className="px-3 py-3 font-medium">{A.colPlan}</th><th className="px-3 py-3 font-medium">{A.colBots}</th>
              <th className="px-3 py-3 font-medium">{A.colJoined}</th><th className="px-3 py-3 font-medium">{A.colLastLogin}</th><th className="px-5 py-3 text-right font-medium">{A.colActions}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((u) => {
              const active = !!u.planUntil && u.planUntil > now;
              const self = u.id === admin.id;
              return (
                <tr key={u.id} className={u.status === "suspended" ? "bg-rose-50/40" : ""}>
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-2 font-medium text-slate-900">
                      {u.name || "—"}
                      {u.role === "admin" && <Badge tone="violet">{A.roleAdmin}</Badge>}
                      {u.status === "suspended" && <Badge tone="red">{A.suspended}</Badge>}
                    </div>
                    <div className="text-xs text-slate-500">{accountLabel(u)}</div>
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex flex-col items-start gap-1.5">
                      <Badge tone={active ? "green" : "slate"}>{active ? f(A.until, { d: fmtDate(u.planUntil, locale) }) : A.inactive}</Badge>
                      <form action={setUserPlan} className="flex items-center gap-1">
                        <input type="hidden" name="userId" value={u.id} />
                        <select name="plan" defaultValue={u.plan} aria-label={t.billing.title} className="h-7 rounded-lg border border-slate-200 bg-white px-1.5 text-xs">
                          {PLAN_IDS.map((p) => <option key={p} value={p}>{t.plans.names[p]}</option>)}
                        </select>
                        <button className="h-7 rounded-lg px-2 text-xs font-medium text-brand-700 hover:bg-brand-50">OK</button>
                      </form>
                    </div>
                  </td>
                  <td className="px-3 py-3 tabular-nums">{u.bots}</td>
                  <td className="px-3 py-3 text-slate-500">{fmtDate(u.createdAt, locale)}</td>
                  <td className="px-3 py-3 text-slate-500">{timeAgo(u.lastLoginAt, t)}</td>
                  <td className="px-5 py-3">
                    <div className="flex justify-end gap-1.5">
                      <ActionButton action={grantDays.bind(null, u.id, 30)} confirm={f(A.grantConfirm, { e: accountLabel(u) })}>{A.plus30}</ActionButton>
                      {!self && (
                        <>
                          <ActionButton
                            action={setUserRole.bind(null, u.id, u.role === "admin" ? "user" : "admin")}
                            confirm={f(u.role === "admin" ? A.removeAdminConfirm : A.makeAdminConfirm, { e: accountLabel(u) })}
                            variant="ghost"
                          >
                            {u.role === "admin" ? A.removeAdmin : A.makeAdmin}
                          </ActionButton>
                          {u.status === "active" ? (
                            <ActionButton action={setUserStatus.bind(null, u.id, "suspended")} confirm={f(A.suspendConfirm, { e: accountLabel(u) })} variant="danger">
                              {A.suspend}
                            </ActionButton>
                          ) : (
                            <ActionButton action={setUserStatus.bind(null, u.id, "active")}>{A.reactivate}</ActionButton>
                          )}
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>
    </>
  );
}
