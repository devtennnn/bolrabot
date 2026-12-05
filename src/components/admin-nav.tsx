"use client";
import { Activity, ArrowLeft, Bot, CreditCard, LayoutDashboard, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn, Logo } from "./ui";

const NAV = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/admin/users", label: "Users", icon: Users },
  { href: "/admin/bots", label: "Bots", icon: Bot },
  { href: "/admin/payments", label: "Payments", icon: CreditCard },
  { href: "/admin/activity", label: "Activity", icon: Activity },
];

export function AdminNav() {
  const path = usePathname();
  return (
    <header className="sticky top-0 z-30 border-b border-slate-800 bg-slate-950 text-slate-300">
      <div className="mx-auto flex h-14 max-w-7xl items-center gap-6 px-5">
        <Link href="/admin" className="flex items-center gap-2 [&_span]:text-white">
          <Logo />
          <span className="rounded-md bg-violet-500/20 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider !text-violet-300">Admin</span>
        </Link>
        <nav className="flex flex-1 gap-1 overflow-x-auto">
          {NAV.map((n) => {
            const on = n.exact ? path === n.href : path.startsWith(n.href);
            return (
              <Link key={n.href} href={n.href} className={cn("flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm", on ? "bg-white/10 text-white" : "hover:bg-white/5 hover:text-white")}>
                <n.icon className="size-4" /> {n.label}
              </Link>
            );
          })}
        </nav>
        <Link href="/dashboard" className="hidden items-center gap-1 text-sm hover:text-white sm:flex">
          <ArrowLeft className="size-4" /> App
        </Link>
      </div>
    </header>
  );
}
