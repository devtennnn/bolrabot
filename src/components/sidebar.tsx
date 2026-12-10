"use client";
import { Activity, CreditCard, LayoutDashboard, LifeBuoy, LogOut, Plus, Shield, Store } from "lucide-react";
import { dot, MobileNav, type BotLink } from "./mobile-nav";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "@/app/actions/auth";
import { useT } from "@/i18n/client";
import { LocaleSwitcher } from "./locale-switcher";
import { DuoIcon, type Tone } from "./duo-icon";
import { cn, Logo } from "./ui";


type NavItem = { href: string; key: "overview" | "marketplace" | "activity" | "billing" | "help"; icon: typeof Store; tone: Tone; exact?: boolean };
const NAV: NavItem[] = [
  { href: "/dashboard", key: "overview", icon: LayoutDashboard, tone: "sky", exact: true },
  { href: "/dashboard/marketplace", key: "marketplace", icon: Store, tone: "amber" },
  { href: "/dashboard/activity", key: "activity", icon: Activity, tone: "violet" },
  { href: "/dashboard/billing", key: "billing", icon: CreditCard, tone: "emerald" },
  { href: "/dashboard/help", key: "help", icon: LifeBuoy, tone: "rose" },
];


export function Sidebar({ bots, user, isAdmin, helpUnread = 0 }: { bots: BotLink[]; user: { name: string; sub: string }; isAdmin: boolean; helpUnread?: number }) {
  const path = usePathname();
  const t = useT();
  const active = (href: string, exact?: boolean) => (exact ? path === href : path === href || path.startsWith(href + "/"));
  const item = (on: boolean) =>
    cn(
      "group flex items-center gap-3 rounded-xl px-2.5 py-1.5 text-sm font-medium transition-colors",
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
              <DuoIcon icon={n.icon} tone={n.tone} size="xs" /> <span className="flex-1">{t.nav[n.key]}</span>
              {n.key === "help" && helpUnread > 0 && <span className="grid min-w-5 place-items-center rounded-full bg-brand-500 px-1.5 text-[11px] font-semibold text-white">{helpUnread}</span>}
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
            <DuoIcon icon={Shield} tone="violet" size="xs" /> {t.nav.adminPanel}
          </Link>
        )}
        <LocaleSwitcher className="mb-2 self-start" />
        <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3">
          <Link href="/dashboard/account" className="flex min-w-0 flex-1 items-center gap-3" title={t.nav.account}>
            <div className="grid size-8 shrink-0 place-items-center rounded-full bg-slate-900 text-xs font-semibold text-white">
              {(user.name || user.sub).slice(0, 1).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1 leading-tight">
              <div className="truncate text-sm font-medium text-slate-900 hover:text-brand-600">{user.name || t.nav.account}</div>
              <div className="truncate text-xs text-slate-500">{user.sub}</div>
            </div>
          </Link>
          <form action={signOut}>
            <button className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label={t.common.signOut} title={t.common.signOut}>
              <LogOut className="size-4" />
            </button>
          </form>
        </div>
      </aside>

      {/* mobile: slim header on top, thumb-friendly tab bar at the bottom */}
      <MobileNav bots={bots} user={user} isAdmin={isAdmin} helpUnread={helpUnread} />
    </>
  );
}
