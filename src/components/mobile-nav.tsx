"use client";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Activity, ChevronRight, CreditCard, Home, LifeBuoy, LogOut, Menu, Plus, Shield, Store, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { signOut } from "@/app/actions/auth";
import { useT } from "@/i18n/client";
import { LocaleSwitcher } from "./locale-switcher";
import { DuoGlyph, DuoIcon } from "./duo-icon";
import { cn, Logo } from "./ui";

export type BotLink = { id: string; name: string; username: string; status: string };
export const dot = (s: string) => (s === "active" ? "bg-emerald-500" : s === "paused" ? "bg-amber-400" : "bg-rose-500");

/** Phone navigation: a slim top bar, a fixed bottom tab bar, and a "More" sheet for everything else. */
export function MobileNav({ bots, user, isAdmin, helpUnread = 0 }: { bots: BotLink[]; user: { name: string; sub: string }; isAdmin: boolean; helpUnread?: number }) {
  const path = usePathname();
  const t = useT();
  const [open, setOpen] = useState(false);
  const reduce = useReducedMotion();

  // Lock page scroll and allow Escape while the sheet is open.
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const onNew = path === "/dashboard/bots/new";
  const onHome = path === "/dashboard" || (path.startsWith("/dashboard/bots/") && !onNew);
  const onMarket = path.startsWith("/dashboard/marketplace");
  const onBilling = path.startsWith("/dashboard/billing");
  const onMore = open || path.startsWith("/dashboard/activity") || path.startsWith("/dashboard/help");
  const close = () => setOpen(false);

  const tab = (on: boolean) =>
    cn(
      "group flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-medium transition-colors active:bg-slate-100",
      on ? "text-brand-600" : "text-slate-500",
    );
  const pill = (on: boolean) => cn("grid h-7 w-12 place-items-center rounded-full transition-colors", on && "bg-brand-50");

  return (
    <>
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 bg-white/90 px-4 backdrop-blur lg:hidden">
        <Link href="/dashboard" aria-label={t.nav.home}>
          <Logo />
        </Link>
        <LocaleSwitcher />
      </header>

      <nav
        aria-label={t.nav.menu}
        className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg lg:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-5 items-end px-2 pt-1.5 pb-1.5">
          <Link href="/dashboard" className={tab(onHome)} aria-current={onHome ? "page" : undefined}>
            <span className={pill(onHome)}><DuoGlyph icon={Home} className="size-5" /></span>
            {t.nav.home}
          </Link>
          <Link href="/dashboard/marketplace" className={tab(onMarket)} aria-current={onMarket ? "page" : undefined}>
            <span className={pill(onMarket)}><DuoGlyph icon={Store} className="size-5" /></span>
            {t.nav.market}
          </Link>
          <Link href="/dashboard/bots/new" className={cn(tab(onNew), "active:bg-transparent")} aria-current={onNew ? "page" : undefined}>
            <span className="-mt-5 grid size-12 place-items-center rounded-2xl bg-gradient-to-br from-brand-400 to-indigo-500 text-white shadow-lg shadow-brand-500/30 ring-4 ring-white transition active:scale-95">
              <Plus className="size-6 transition-transform duration-300 group-hover:rotate-90 group-active:rotate-90" />
            </span>
            {t.nav.newBot}
          </Link>
          <Link href="/dashboard/billing" className={tab(onBilling)} aria-current={onBilling ? "page" : undefined}>
            <span className={pill(onBilling)}><DuoGlyph icon={CreditCard} className="size-5" /></span>
            {t.nav.billing}
          </Link>
          <button type="button" onClick={() => setOpen(true)} className={tab(onMore)} aria-haspopup="dialog" aria-expanded={open}>
            <span className={pill(onMore)}><DuoGlyph icon={Menu} motion="pop" className="size-5" /></span>
            {t.nav.more}
          </button>
        </div>
      </nav>

      <AnimatePresence>
        {open && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.div
              className="absolute inset-0 bg-slate-900/40"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={close}
            />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={t.nav.menu}
              className="absolute inset-x-0 bottom-0 max-h-[85vh] overflow-y-auto rounded-t-3xl bg-white px-4 pt-2 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-2xl"
              initial={reduce ? { opacity: 0 } : { y: "100%" }}
              animate={reduce ? { opacity: 1 } : { y: 0 }}
              exit={reduce ? { opacity: 0 } : { y: "100%" }}
              transition={{ type: "spring", damping: 32, stiffness: 340 }}
              drag={reduce ? false : "y"}
              dragConstraints={{ top: 0, bottom: 0 }}
              dragElastic={{ top: 0, bottom: 0.6 }}
              onDragEnd={(_, info) => (info.offset.y > 100 || info.velocity.y > 500) && close()}
            >
              <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-200" aria-hidden />
              <div className="flex items-center gap-3 rounded-2xl bg-slate-50 p-3">
                <Link href="/dashboard/account" onClick={close} className="flex min-w-0 flex-1 items-center gap-3">
                  <div className="grid size-10 shrink-0 place-items-center rounded-full bg-slate-900 text-sm font-semibold text-white">
                    {(user.name || user.sub).slice(0, 1).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1 leading-tight">
                    <div className="truncate font-medium text-slate-900">{user.name || t.nav.account}</div>
                    <div className="truncate text-xs text-slate-500">{user.sub}</div>
                  </div>
                  <ChevronRight className="size-4 text-slate-300" />
                </Link>
                <button type="button" onClick={close} className="rounded-full p-2 text-slate-400 active:bg-slate-200" aria-label={t.nav.close}>
                  <X className="size-5" />
                </button>
              </div>

              <div className="mt-5 flex items-center justify-between px-1 text-xs font-semibold text-slate-400">
                {t.nav.yourBots}
                <Link href="/dashboard/bots/new" onClick={close} className="flex items-center gap-1 text-brand-600">
                  <Plus className="size-3.5" /> {t.nav.addBot}
                </Link>
              </div>
              <div className="mt-2 space-y-1">
                {bots.map((b) => (
                  <Link key={b.id} href={`/dashboard/bots/${b.id}`} onClick={close} className={row(path.startsWith(`/dashboard/bots/${b.id}`))}>
                    <span className="relative grid size-8 shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand-400 to-indigo-500 text-xs font-bold text-white">
                      {b.name.slice(0, 1).toUpperCase()}
                      <span className={cn("absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full ring-2 ring-white", dot(b.status))} />
                    </span>
                    <span className="min-w-0 flex-1 truncate">@{b.username}</span>
                    <ChevronRight className="size-4 text-slate-300" />
                  </Link>
                ))}
                {bots.length === 0 && (
                  <Link href="/dashboard/bots/new" onClick={close} className="block rounded-xl border border-dashed border-slate-300 px-3 py-4 text-center text-sm text-slate-500">
                    {t.nav.connectFirst}
                  </Link>
                )}
              </div>

              <div className="mt-5 space-y-1 border-t border-slate-100 pt-4">
                <Link href="/dashboard/help" onClick={close} className={row(path.startsWith("/dashboard/help"))}>
                  <DuoIcon icon={LifeBuoy} tone="rose" size="xs" /> <span className="flex-1">{t.nav.help}</span>
                  {helpUnread > 0 && <span className="grid min-w-5 place-items-center rounded-full bg-brand-500 px-1.5 text-[11px] font-semibold text-white">{helpUnread}</span>}
                  <ChevronRight className="size-4 text-slate-300" />
                </Link>
                <Link href="/dashboard/activity" onClick={close} className={row(path.startsWith("/dashboard/activity"))}>
                  <DuoIcon icon={Activity} tone="violet" size="xs" /> <span className="flex-1">{t.nav.activity}</span>
                  <ChevronRight className="size-4 text-slate-300" />
                </Link>
                {isAdmin && (
                  <Link href="/admin" onClick={close} className={cn(row(false), "text-violet-700")}>
                    <DuoIcon icon={Shield} tone="violet" size="xs" /> <span className="flex-1">{t.nav.adminPanel}</span>
                    <ChevronRight className="size-4 text-violet-300" />
                  </Link>
                )}
                <div className="flex min-h-12 items-center justify-between px-3">
                  <span className="text-sm font-medium text-slate-700">{t.common.language}</span>
                  <LocaleSwitcher />
                </div>
                <form action={signOut}>
                  <button className={cn(row(false), "w-full text-rose-600")}>
                    <LogOut className="size-5" /> {t.common.signOut}
                  </button>
                </form>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}

const row = (on: boolean) =>
  cn(
    "group flex min-h-12 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors active:bg-slate-100",
    on ? "bg-brand-50 text-brand-700" : "text-slate-700",
  );
