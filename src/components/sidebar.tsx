"use client";
import { Activity, CreditCard, LayoutDashboard, LogOut, Plus, Shield, Store } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "@/app/actions/auth";
import { useT } from "@/i18n/client";
import { LocaleSwitcher } from "./locale-switcher";
import { cn, Logo } from "./ui";

type BotLink = { id: string; name: string; username: string; status: string };

type NavItem = { href: string; key: "overview" | "marketplace" | "activity" | "billing"; icon: typeof Store; exact?: boolean };
const NAV: NavItem[] = [
  { href: "/dashboard", key: "overview", icon: LayoutDashboard, exact: true },
  { href: "/dashboard/marketplace", key: "marketplace", icon: Store },
  { href: "/dashboard/activity", key: "activity", icon: Activity },
  { href: "/dashboard/billing", key: "billing", icon: CreditCard },
];

const dot = (s: string) => (s === "active" ? "bg-emerald-500" : s === "paused" ? "bg-amber-400" : "bg-rose-500");

export function Sidebar({ bots, user, isAdmin }: { bots: BotLink[]; user: { name: string; email: string }; isAdmin: boolean }) {
  const path = usePathname();
  const t = useT();
  const active = (href: string, exact?: boolean) => (exact ? path === href : path === href || path.startsWith(href + "/"));
  const item = (on: boolean) =>
    cn(
      "flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors",
      on ? "bg-white text-slate-900 shadow-sm ring-1 ring-slate-200" : "text-slate-600 hover:bg-slate-200/50 hover:text-slate-900",
    );

  return (
    <>
      {/* desktop */}
      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col border-r border-slate-200 bg-slate-100/70 px-4 py-5 lg:flex">
        <Link href="/" className="px-2">
          <Logo />
        </Link>
        <nav className="mt-8 space-y-1">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className={item(active(n.href, n.exact))}>
              <n.icon className="size-4" /> {t.nav[n.key]}
            </Link>
          ))}
        </nav>

        <div className="mt-8 flex items-center justify-between px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          {t.nav.yourBots}
          <Link href="/dashboard/bots/new" className="rounded-md p-0.5 hover:bg-slate-200 hover:text-slate-700" aria-label={t.nav.addBot}>
            <Plus className="size-3.5" />
          </Link>
        </div>
        <div className="mt-2 min-h-0 flex-1 space-y-1 overflow-y-auto">
          {bots.map((b) => (
            <Link key={b.id} href={`/dashboard/bots/${b.id}`} className={item(path.startsWith(`/dashboard/bots/${b.id}`))}>
              <span className="relative grid size-6 shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand-400 to-indigo-500 text-[10px] font-bold text-white">
                {b.name.slice(0, 1).toUpperCase()}
                <span className={cn("absolute -bottom-0.5 -right-0.5 size-2 rounded-full ring-2 ring-slate-100", dot(b.status))} />
              </span>
              <span className="truncate">@{b.username}</span>
            </Link>
          ))}
          {bots.length === 0 && (
            <Link href="/dashboard/bots/new" className="mx-3 block rounded-xl border border-dashed border-slate-300 px-3 py-3 text-center text-xs text-slate-500 hover:border-brand-300 hover:text-brand-600">
              {t.nav.connectFirst}
            </Link>
          )}
        </div>

        {isAdmin && (
          <Link href="/admin" className={cn(item(false), "mb-2 text-violet-700 hover:bg-violet-100/70 hover:text-violet-800")}>
            <Shield className="size-4" /> {t.nav.adminPanel}
          </Link>
        )}
        <LocaleSwitcher className="mb-2 self-start" />
        <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3">
          <div className="grid size-8 shrink-0 place-items-center rounded-full bg-slate-900 text-xs font-semibold text-white">
            {(user.name || user.email).slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1 leading-tight">
            <div className="truncate text-sm font-medium text-slate-900">{user.name || t.nav.account}</div>
            <div className="truncate text-xs text-slate-500">{user.email}</div>
          </div>
          <form action={signOut}>
            <button className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label={t.common.signOut} title={t.common.signOut}>
              <LogOut className="size-4" />
            </button>
          </form>
        </div>
      </aside>

      {/* mobile */}
      <div className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur lg:hidden">
        <div className="flex h-14 items-center justify-between px-4">
          <Link href="/">
            <Logo />
          </Link>
          <div className="flex items-center gap-1">
            <LocaleSwitcher />
            <form action={signOut}>
              <button className="rounded-lg p-2 text-slate-500" aria-label={t.common.signOut}>
                <LogOut className="size-4" />
              </button>
            </form>
          </div>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-2">
          {[...NAV.map((n) => ({ ...n, label: t.nav[n.key] })), ...(isAdmin ? [{ href: "/admin", label: t.nav.admin, icon: Shield, exact: false }] : [])].map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className={cn(
                "flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium",
                active(n.href, n.exact) ? "bg-slate-900 text-white" : "text-slate-600",
              )}
            >
              <n.icon className="size-3.5" /> {n.label}
            </Link>
          ))}
        </nav>
      </div>
    </>
  );
}
