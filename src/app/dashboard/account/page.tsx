import { CheckCircle2, Mail, Send } from "lucide-react";
import type { Metadata } from "next";
import { unlinkTelegram } from "@/app/actions/tg-login";
import { ActionButton } from "@/components/controls";
import { TelegramLogin } from "@/components/telegram-login";
import { Card, PageHeader } from "@/components/ui";
import { f } from "@/i18n";
import { getT } from "@/i18n/server";
import { requireUser } from "@/lib/auth";
import { getLoginBot } from "@/lib/tg-login";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).t.tgLogin.accountTitle };
}

export default async function AccountPage() {
  const user = await requireUser();
  const { t } = await getT();
  const L = t.tgLogin;
  const botReady = !!(await getLoginBot());
  const who = user.telegramUsername ? `@${user.telegramUsername}` : "Telegram";
  return (
    <>
      <PageHeader title={L.accountTitle} description={L.accountText} />
      <div className="max-w-xl space-y-4">
        <Card className="flex items-center gap-4 p-5">
          <div className="grid size-12 shrink-0 place-items-center rounded-full bg-slate-900 text-lg font-semibold text-white">
            {(user.name || who).slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0">
            <div className="truncate font-semibold text-slate-900">{user.name || t.nav.account}</div>
            <div className="mt-0.5 flex items-center gap-1.5 truncate text-sm text-slate-500">
              <Mail className="size-3.5 shrink-0" /> {user.email ?? L.noEmail}
            </div>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-sky-50 text-[#229ED9]">
              <Send className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="font-semibold text-slate-900">{L.telegramTitle}</h2>
              {user.telegramId ? (
                <p className="mt-1 flex items-start gap-1.5 text-sm text-emerald-700">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0" /> {f(L.telegramOn, { who })}
                </p>
              ) : (
                <p className="mt-1 text-sm text-slate-500">{botReady ? L.telegramOff : L.unavailable}</p>
              )}
            </div>
          </div>
          {user.telegramId ? (
            user.email && user.passwordHash ? (
              <div className="mt-4">
                <ActionButton action={unlinkTelegram} confirm={L.unlinkConfirm} variant="danger">
                  {L.unlink}
                </ActionButton>
              </div>
            ) : (
              <p className="mt-3 text-xs text-slate-400">{L.onlyTelegram}</p>
            )
          ) : (
            botReady && <TelegramLogin mode="link" className="mt-4" />
          )}
        </Card>
      </div>
    </>
  );
}
