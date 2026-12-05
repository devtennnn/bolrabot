import en, { type Dict } from "./en";
import km from "./km";

export const LOCALES = ["km", "en"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "km";
export const LOCALE_COOKIE = "lang";
export const LOCALE_NAMES: Record<Locale, string> = { km: "ខ្មែរ", en: "English" };

export const dicts: Record<Locale, Dict> = { en, km };
export const isLocale = (v: unknown): v is Locale => LOCALES.includes(v as Locale);
export type { Dict };

/** Fills {name} placeholders. */
export function f(s: string, vars: Record<string, string | number>) {
  return s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
}

const intl = (l: Locale) => (l === "km" ? "km-KH" : "en-GB");

export const fmtDate = (d: Date | null | undefined, l: Locale) =>
  d ? new Intl.DateTimeFormat(intl(l), { day: "numeric", month: "short", year: "numeric" }).format(d) : "—";
export const fmtDateTime = (d: Date | null | undefined, l: Locale) =>
  d ? new Intl.DateTimeFormat(intl(l), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(d) : "—";

export function timeAgo(d: Date | null | undefined, t: Dict) {
  if (!d) return t.time.never;
  const s = Math.round((Date.now() - d.getTime()) / 1000);
  if (s < 60) return t.time.justNow;
  const m = Math.round(s / 60);
  if (m < 60) return f(t.time.m, { n: m });
  const h = Math.round(m / 60);
  if (h < 24) return f(t.time.h, { n: h });
  return f(t.time.d, { n: Math.round(h / 24) });
}
