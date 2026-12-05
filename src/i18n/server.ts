import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { DEFAULT_LOCALE, dicts, isLocale, LOCALE_COOKIE, type Locale } from ".";

export const getLocale = cache(async (): Promise<Locale> => {
  const v = (await cookies()).get(LOCALE_COOKIE)?.value;
  return isLocale(v) ? v : DEFAULT_LOCALE;
});

/** The dictionary and locale for the current request. */
export async function getT() {
  const locale = await getLocale();
  return { t: dicts[locale], locale };
}
