import { and, asc, eq, isNull } from "drizzle-orm";
import { BookOpen, Mail, Send, Star } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { HelpComposer } from "@/components/help-composer";
import { HelpThread } from "@/components/help-thread";
import { Card, PageHeader, buttonClass } from "@/components/ui";
import { db } from "@/db";
import { helpMessages } from "@/db/schema";
import { getT } from "@/i18n/server";
import { requireUser } from "@/lib/auth";
import { helpBotLink } from "@/lib/help";
import { planOf } from "@/lib/plans";
import { SUPPORT_EMAIL } from "@/lib/receipt";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).t.help.title };
}

export default async function HelpPage() {
  const user = await requireUser();
  const { t, locale } = await getT();
  const H = t.help;
  const messages = await db.select().from(helpMessages).where(eq(helpMessages.userId, user.id)).orderBy(asc(helpMessages.createdAt)).limit(200);
  // Opening the page reads support's answers.
  await db
    .update(helpMessages)
    .set({ readAt: new Date() })
    .where(and(eq(helpMessages.userId, user.id), eq(helpMessages.direction, "out"), isNull(helpMessages.readAt)));
  const botLink = await helpBotLink();
  const business = planOf(user) === "business";

  const tile = "flex flex-col gap-3 p-5";
  const icon = "grid size-10 place-items-center rounded-xl";
  return (
    <>
      <PageHeader title={H.title} description={H.description} />

      {business && (
        <div className="mb-6 flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <Star className="size-5 shrink-0 fill-amber-400 text-amber-500" />
          <span><b>{H.priority}</b> · {H.priorityText}</span>
        </div>
      )}

      <div className="mb-8 grid gap-4 md:grid-cols-3">
        {botLink && (
          <Card className={tile}>
            <span className={`${icon} bg-sky-50 text-sky-600`}><Send className="size-5" /></span>
            <div>
              <h2 className="font-semibold text-slate-900">{H.telegramTitle}</h2>
              <p className="text-sm text-slate-500">{H.telegramText}</p>
            </div>
            <a href={botLink} target="_blank" rel="noreferrer" className={buttonClass("primary", "md", "mt-auto self-start")}>
              <Send className="size-4" /> {H.telegramButton}
            </a>
          </Card>
        )}
        <Card className={tile}>
          <span className={`${icon} bg-violet-50 text-violet-600`}><Mail className="size-5" /></span>
          <div>
            <h2 className="font-semibold text-slate-900">{H.emailTitle}</h2>
            <p className="text-sm text-slate-500">{SUPPORT_EMAIL}</p>
          </div>
          <a href={`mailto:${SUPPORT_EMAIL}`} className={buttonClass("secondary", "md", "mt-auto self-start")}>
            <Mail className="size-4" /> {SUPPORT_EMAIL}
          </a>
        </Card>
        <Card className={tile}>
          <span className={`${icon} bg-emerald-50 text-emerald-600`}><BookOpen className="size-5" /></span>
          <div>
            <h2 className="font-semibold text-slate-900">{H.guidesTitle}</h2>
            <p className="text-sm text-slate-500">{H.guidesText}</p>
          </div>
          <Link href="/guides" className={buttonClass("secondary", "md", "mt-auto self-start")}>
            <BookOpen className="size-4" /> {H.guidesButton}
          </Link>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <h2 className="font-semibold text-slate-900">{H.thread}</h2>
          {!user.telegramId && botLink && (
            <p className="text-sm text-slate-500">
              {H.linkNote}{" "}
              <Link href="/dashboard/account" className="font-medium text-brand-600 hover:underline">{H.linkButton}</Link>
            </p>
          )}
        </div>
        <HelpThread messages={messages} side="customer" locale={locale} names={{ in: H.you, out: H.support }} fileNote={H.file} empty={H.empty} />
        <HelpComposer placeholder={H.placeholder} send={H.send} />
      </Card>
    </>
  );
}
