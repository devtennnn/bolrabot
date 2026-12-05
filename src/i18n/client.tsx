"use client";
import { createContext, useContext } from "react";
import { DEFAULT_LOCALE, dicts, type Locale } from ".";

const Ctx = createContext<Locale>(DEFAULT_LOCALE);

export function LocaleProvider({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  return <Ctx.Provider value={locale}>{children}</Ctx.Provider>;
}

export const useLocale = () => useContext(Ctx);
export const useT = () => dicts[useContext(Ctx)];
