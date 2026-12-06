import { Lock } from "lucide-react";
import Link from "next/link";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { Logo } from "@/components/ui";
import { getT } from "@/i18n/server";

export async function SiteFooter() {
  const { t } = await getT();
  const L = t.landing;
  return (
    <footer className="border-t border-slate-100 py-10">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-5 text-sm text-slate-500 sm:flex-row">
        <div className="flex items-center gap-4">
          <Logo className="text-sm" />
          <LocaleSwitcher />
        </div>
        <Link href="/guides" className="hover:text-slate-900">{L.nav.guides}</Link>
        <p className="flex items-center gap-1.5">
          <Lock className="size-3.5" /> {L.footer} · © {new Date().getFullYear()} KHGRAM
        </p>
      </div>
    </footer>
  );
}
