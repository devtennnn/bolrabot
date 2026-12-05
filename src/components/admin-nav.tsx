"use client";
import { Activity, ArrowLeft, Bot, CreditCard, LayoutDashboard, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useT } from "@/i18n/client";
import { LocaleSwitcher } from "./locale-switcher";
import { cn, Logo } from "./ui";

const NAV = [
  { href: "/admin", key: "overview", icon: LayoutDashboard, exact: true },
  { href: "/admin/users", key: "users", icon: Users },
  { href: "/admin/bots", key: "bots", icon: Bot },
  { href: "/admin/payments", key: "payments", icon: CreditCard },
  { href: "/admin/activity", key: "activity", icon: Activity },
] as const;

export function AdminNav() {
  const path = usePathname();
  const t = useT().admin;
  return (
    <header className="sticky top-0 z-30 border-b border-slate-800 bg-slate-950 text-slate-300">
      <div className="mx-auto flex h-14 max-w-7xl items-center gap-6 px-5">
        <Link href="/admin" className="flex items-center gap-2 [&_span]:text-white">
          <Logo />
          <span className="rounded-md bg-violet-500/20 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider !text-violet-300">{t.badge}</span>
        </Link>
        <nav className="hidden flex-1 gap-1 md:flex">
          {NAV.map((n) => {
            const on = "exact" in n ? path === n.href : path.startsWith(n.href);
            return (
              <Link key={n.href} href={n.href} className={cn("flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm", on ? "bg-white/10 text-white" : "hover:bg-white/5 hover:text-white")}>
                <n.icon className="size-4" /> {t.nav[n.key]}
              </Link>
            );
          })}
        </nav>
        <div className="ml-auto flex items-center gap-3">
          <LocaleSwitcher dark />
          <Link href="/dashboard" className="flex items-center gap-1 text-sm hover:text-white">
            <ArrowLeft className="size-4" /> {t.nav.app}
          </Link>
        </div>
      </div>
      {/* phone: the same sections as a bottom tab bar */}
      <nav aria-label="Admin" className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-800 bg-slate-950/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg md:hidden">
        <div className="mx-auto grid max-w-md grid-cols-5 px-2 py-1.5">
          {NAV.map((n) => {
            const on = "exact" in n ? path === n.href : path.startsWith(n.href);
            return (
              <Link
                key={n.href}
                href={n.href}
                aria-current={on ? "page" : undefined}
                className={cn("flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-medium active:bg-white/5", on ? "text-white" : "text-slate-400")}
              >
                <span className={cn("grid h-7 w-12 place-items-center rounded-full", on && "bg-violet-500/25 text-violet-200")}>
                  <n.icon className="size-5" />
                </span>
                <span className="max-w-full truncate px-0.5">{t.nav[n.key]}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </header>
  );
}
