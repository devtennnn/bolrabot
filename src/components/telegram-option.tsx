import { getT } from "@/i18n/server";
import { getLoginBot } from "@/lib/tg-login";
import { TelegramLogin } from "./telegram-login";

/** Sign-in and sign-up pages: "Sign in with Telegram" above the email form, when an admin set up the sign-in bot. */
export async function TelegramOption() {
  if (!(await getLoginBot())) return null;
  const { t } = await getT();
  return (
    <>
      <TelegramLogin />
      <div className="my-5 flex items-center gap-3 text-xs uppercase tracking-wider text-slate-400">
        <span className="h-px flex-1 bg-slate-200" /> {t.tgLogin.or} <span className="h-px flex-1 bg-slate-200" />
      </div>
    </>
  );
}
