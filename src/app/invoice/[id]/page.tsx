import { eq } from "drizzle-orm";
import { ChevronLeft } from "lucide-react";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PrintButton } from "@/components/print-button";
import { db } from "@/db";
import { payments, users } from "@/db/schema";
import { dicts, f, isLocale, LOCALE_COOKIE, type Locale } from "@/i18n";
import { getCurrentUser } from "@/lib/auth";
import { isPlanId } from "@/lib/plans";
import { checkInvoiceKey, receiptDate, SUPPORT_EMAIL } from "@/lib/receipt";

export const metadata: Metadata = { title: "Invoice", robots: { index: false, follow: false } };

/**
 * A paid payment's invoice. Opens for its owner or an admin, or for anyone holding the signed link the Telegram
 * receipt carries (Telegram's browser has no session).
 */
export default async function InvoicePage({ params, searchParams }: PageProps<"/invoice/[id]">) {
  const { id } = await params;
  const { k } = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [row] = await db.select({ p: payments, u: users }).from(payments).innerJoin(users, eq(users.id, payments.userId)).where(eq(payments.id, id)).limit(1);
  if (!row || row.p.status !== "paid") notFound();
  const me = await getCurrentUser();
  const mine = !!me && (me.id === row.p.userId || me.role === "admin");
  if (!mine && !checkInvoiceKey(id, k)) notFound();

  const { p, u } = row;
  const c = (await cookies()).get(LOCALE_COOKIE)?.value;
  const l: Locale = isLocale(c) ? c : isLocale(p.locale) ? p.locale : "km";
  const t = dicts[l];
  const I = t.invoice;
  const planName = isPlanId(p.plan) ? t.plans.names[p.plan] : p.plan;
  const amount = `$${Number(p.amount).toFixed(2)}`;
  const contact = [u.email, u.telegramUsername ? `@${u.telegramUsername}` : null].filter((x): x is string => !!x);
  const label = "text-xs font-medium uppercase tracking-wide text-slate-400";

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 print:bg-white print:p-0">
      <div className="mx-auto max-w-2xl">
        <div className="mb-4 flex items-center justify-between gap-3 print:hidden">
          {mine ? (
            <Link href="/dashboard/billing" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-900">
              <ChevronLeft className="size-4" /> {I.back}
            </Link>
          ) : (
            <span />
          )}
          <PrintButton label={I.print} />
        </div>

        <article className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-200 sm:p-10 print:rounded-none print:shadow-none print:ring-0">
          <header className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/brand/khgram-icon.svg" alt="" className="size-11" />
              <div>
                <div className="text-lg font-bold tracking-tight text-slate-900">KHGRAM</div>
                <div className="text-xs text-slate-500">khgram.cloud</div>
              </div>
            </div>
            <div className="text-right">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">{I.title}</h1>
              <span className="mt-1 inline-block rounded-full bg-emerald-50 px-3 py-0.5 text-xs font-semibold uppercase tracking-wide text-emerald-700 ring-1 ring-emerald-200">
                {I.paid}
              </span>
            </div>
          </header>

          <dl className="mt-8 grid gap-6 text-sm sm:grid-cols-2">
            <div>
              <dt className={label}>{I.billedTo}</dt>
              <dd className="mt-1 font-medium text-slate-900">{u.name || "—"}</dd>
              {contact.map((x) => (
                <dd key={x} className="text-slate-500">{x}</dd>
              ))}
            </div>
            <div className="sm:text-right">
              <dt className={label}>{I.number}</dt>
              <dd className="mt-1 font-mono font-medium text-slate-900">{p.reference}</dd>
              <dt className={`mt-3 ${label}`}>{I.date}</dt>
              <dd className="mt-1 text-slate-700">{receiptDate(p.paidAt, l, true)}</dd>
            </div>
          </dl>

          <table className="mt-8 w-full text-sm">
            <thead>
              <tr className={`border-b border-slate-200 text-left ${label}`}>
                <th className="py-2 font-medium">{I.description}</th>
                <th className="py-2 font-medium">{I.period}</th>
                <th className="py-2 text-right font-medium">{I.amount}</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-slate-100">
                <td className="py-4 pr-3 font-medium text-slate-900">{f(I.item, { plan: planName })}</td>
                <td className="py-4 pr-3 text-slate-600">
                  {p.days >= 365 ? t.plans.yearly : t.plans.monthly} · {f(I.days, { n: p.days })}
                </td>
                <td className="py-4 text-right text-slate-900">{amount}</td>
              </tr>
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={2} className="pt-4 text-right font-semibold text-slate-900">{I.total}</td>
                <td className="pt-4 text-right text-lg font-bold text-slate-900">{amount}</td>
              </tr>
            </tfoot>
          </table>

          <dl className="mt-8 grid gap-x-6 gap-y-3 rounded-2xl bg-slate-50 p-5 text-sm sm:grid-cols-2 print:bg-white print:ring-1 print:ring-slate-200">
            <div>
              <dt className="text-xs text-slate-400">{I.method}</dt>
              <dd className="font-medium text-slate-800">{I.khqr}</dd>
            </div>
            {p.kpPaymentId && (
              <div>
                <dt className="text-xs text-slate-400">{I.paymentId}</dt>
                <dd className="break-all font-mono text-xs text-slate-700">{p.kpPaymentId}</dd>
              </div>
            )}
            {p.validUntil && <div className="font-medium text-emerald-700 sm:col-span-2">✅ {f(I.validUntil, { d: receiptDate(p.validUntil, l) })}</div>}
          </dl>

          <footer className="mt-10 border-t border-slate-100 pt-6 text-center text-sm text-slate-500">
            <p className="font-medium text-slate-800">{I.thanks}</p>
            <p className="mt-1">{f(I.questions, { email: SUPPORT_EMAIL })}</p>
          </footer>
        </article>
      </div>
    </main>
  );
}
