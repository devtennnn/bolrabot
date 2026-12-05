import { count, desc, eq, ilike, or } from "drizzle-orm";
import { Search } from "lucide-react";
import { grantDays, setUserRole, setUserStatus } from "@/app/actions/admin";
import { ActionButton } from "@/components/controls";
import { Badge, Card, Input, PageHeader, fmtDate, timeAgo } from "@/components/ui";
import { db } from "@/db";
import { bots, users } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";

export default async function AdminUsers({ searchParams }: PageProps<"/admin/users">) {
  const admin = await requireAdmin();
  const q = String((await searchParams).q ?? "").trim().slice(0, 100);
  const like = `%${q.replace(/[%_\\]/g, "\\$&")}%`;
  const rows = await db
    .select({
      id: users.id, email: users.email, name: users.name, role: users.role, status: users.status,
      planUntil: users.planUntil, createdAt: users.createdAt, lastLoginAt: users.lastLoginAt, bots: count(bots.id),
    })
    .from(users)
    .leftJoin(bots, eq(bots.userId, users.id))
    .where(q ? or(ilike(users.email, like), ilike(users.name, like)) : undefined)
    .groupBy(users.id)
    .orderBy(desc(users.createdAt))
    .limit(200);
  const now = new Date();

  return (
    <>
      <PageHeader title="Users" description={`${rows.length} account${rows.length === 1 ? "" : "s"}${q ? ` matching “${q}”` : ""}`} />
      <form className="relative mb-4 max-w-sm">
        <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
        <Input name="q" defaultValue={q} placeholder="Search by email or name" className="pl-10" />
      </form>
      <Card className="overflow-x-auto">
        <table className="w-full min-w-[900px] text-sm">
          <thead className="border-b border-slate-100 text-left text-xs uppercase tracking-wide text-slate-400">
            <tr>
              <th className="px-5 py-3 font-medium">User</th><th className="px-3 py-3 font-medium">Plan</th><th className="px-3 py-3 font-medium">Bots</th>
              <th className="px-3 py-3 font-medium">Joined</th><th className="px-3 py-3 font-medium">Last sign-in</th><th className="px-5 py-3 text-right font-medium">Actions</th>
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
                      {u.role === "admin" && <Badge tone="violet">admin</Badge>}
                      {u.status === "suspended" && <Badge tone="red">suspended</Badge>}
                    </div>
                    <div className="text-xs text-slate-500">{u.email}</div>
                  </td>
                  <td className="px-3 py-3">
                    <Badge tone={active ? "green" : "slate"}>{active ? `until ${fmtDate(u.planUntil)}` : "inactive"}</Badge>
                  </td>
                  <td className="px-3 py-3 tabular-nums">{u.bots}</td>
                  <td className="px-3 py-3 text-slate-500">{fmtDate(u.createdAt)}</td>
                  <td className="px-3 py-3 text-slate-500">{timeAgo(u.lastLoginAt)}</td>
                  <td className="px-5 py-3">
                    <div className="flex justify-end gap-1.5">
                      <ActionButton action={grantDays.bind(null, u.id, 30)} confirm={`Give ${u.email} 30 free days?`}>+30 days</ActionButton>
                      {!self && (
                        <>
                          <ActionButton
                            action={setUserRole.bind(null, u.id, u.role === "admin" ? "user" : "admin")}
                            confirm={u.role === "admin" ? `Remove admin rights from ${u.email}?` : `Make ${u.email} an admin? They will see this panel.`}
                            variant="ghost"
                          >
                            {u.role === "admin" ? "Remove admin" : "Make admin"}
                          </ActionButton>
                          {u.status === "active" ? (
                            <ActionButton action={setUserStatus.bind(null, u.id, "suspended")} confirm={`Suspend ${u.email}? They will be signed out and their bots stop.`} variant="danger">
                              Suspend
                            </ActionButton>
                          ) : (
                            <ActionButton action={setUserStatus.bind(null, u.id, "active")}>Re-activate</ActionButton>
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
