import type { Metadata } from "next";
import { AdminNav } from "@/components/admin-nav";
import { SessionKeeper } from "@/components/session-keeper";
import { requireAdmin } from "@/lib/auth";
import { unreadForAdmins } from "@/lib/help";

export const metadata: Metadata = { title: "Admin", robots: { index: false, follow: false } };


// Everyone who is not an admin gets a 404 from requireAdmin(), so the panel's existence is not revealed.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  const supportUnread = await unreadForAdmins();
  return (
    <div className="min-h-screen bg-slate-50">
      <SessionKeeper />
      <AdminNav supportUnread={supportUnread} />
      <main className="mx-auto max-w-7xl px-5 pt-6 pb-32 md:py-8">{children}</main>
    </div>
  );
}
