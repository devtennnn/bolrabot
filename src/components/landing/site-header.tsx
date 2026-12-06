import { LayoutDashboard } from "lucide-react";
import Link from "next/link";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { LinkButton, Logo } from "@/components/ui";
import { getT } from "@/i18n/server";
import { getCurrentUser } from "@/lib/auth";

/** The public site's top bar, on the home page and the guides. Off the home page, section links lead back to it. */
export async function SiteHeader({ home = false }: { home?: boolean }) {
  const user = await getCurrentUser();
  const { t } = await getT();
  const N = t.landing.nav;
  const at = (id: string) => (home ? `#${id}` : `/#${id}`);
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/60 bg-white/75 backdrop-blur-lg">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
        <Link href="/">
          <Logo />
        </Link>
        <nav className="hidden items-center gap-8 text-sm text-slate-600 md:flex">
          <a href={at("features")} className="hover:text-slate-900">{N.features}</a>
          <a href={at("how")} className="hover:text-slate-900">{N.how}</a>
          <a href={at("pricing")} className="hover:text-slate-900">{N.pricing}</a>
          <Link href="/guides" className="hover:text-slate-900">{N.guides}</Link>
          <a href={at("faq")} className="hover:text-slate-900">{N.faq}</a>
        </nav>
        <div className="flex items-center gap-2">
          <LocaleSwitcher />
          {user ? (
            <LinkButton href="/dashboard" size="sm">
              <LayoutDashboard className="size-4" /> {t.common.dashboard}
            </LinkButton>
          ) : (
            <>
              <LinkButton href="/login" variant="ghost" size="sm">{t.common.signIn}</LinkButton>
              <span className="hidden sm:contents"><LinkButton href="/signup" size="sm">{t.common.startFree}</LinkButton></span>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
