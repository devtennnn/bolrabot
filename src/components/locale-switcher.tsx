"use client";
import { Languages } from "lucide-react";
import { useTransition } from "react";
import { setLocale } from "@/app/actions/locale";
import { LOCALE_NAMES, LOCALES } from "@/i18n";
import { useLocale, useT } from "@/i18n/client";
import { cn } from "./ui";

/** Two-option language toggle: ខ្មែរ | English. */
export function LocaleSwitcher({ className, dark }: { className?: string; dark?: boolean }) {
  const locale = useLocale();
  const t = useT();
  const [pending, start] = useTransition();
  return (
    <div
      role="group"
      aria-label={t.common.language}
      className={cn(
        "inline-flex items-center gap-0.5 rounded-xl p-0.5 text-xs font-medium",
        dark ? "bg-white/10 text-slate-300" : "bg-slate-100 text-slate-500 ring-1 ring-slate-200/70",
        pending && "opacity-60",
        className,
      )}
    >
      <Languages className="mx-1 size-3.5 opacity-70" aria-hidden />
      {LOCALES.map((l) => (
        <button
          key={l}
          type="button"
          lang={l}
          aria-pressed={l === locale}
          disabled={pending}
          onClick={() => l !== locale && start(() => setLocale(l))}
          className={cn(
            "rounded-lg px-2 py-1 transition",
            l === locale ? (dark ? "bg-white text-slate-900" : "bg-white text-slate-900 shadow-sm") : dark ? "hover:text-white" : "hover:text-slate-800",
          )}
        >
          {LOCALE_NAMES[l]}
        </button>
      ))}
    </div>
  );
}
