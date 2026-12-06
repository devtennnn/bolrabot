import { and, eq } from "drizzle-orm";
import { ChevronLeft, ExternalLink, Smartphone } from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import QRCode from "qrcode";
import { PaymentWatcher } from "@/components/payment-watcher";
import { Card } from "@/components/ui";
import { db } from "@/db";
import { payments } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { f } from "@/i18n";
import { getT } from "@/i18n/server";
import type { Metadata } from "next";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).t.meta.pay };
}

export default async function PayPage({ params }: PageProps<"/dashboard/billing/pay/[id]">) {
  const user = await requireUser();
  const { t } = await getT();
  const B = t.billing;
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [p] = await db.select().from(payments).where(and(eq(payments.id, id), eq(payments.userId, user.id))).limit(1);
  if (!p) notFound();
  if (p.status === "paid") redirect("/dashboard/billing?paid=1");

  const svg = p.qrString ? await QRCode.toString(p.qrString, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#0f172a", light: "#ffffff" } }) : null;

  return (
    <div className="mx-auto max-w-md">
      <Link href="/dashboard/billing" className="mb-6 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-900">
        <ChevronLeft className="size-4" /> {B.back}
      </Link>
      <Card className="overflow-hidden">
        <div className="relative bg-[#e1232e] px-6 py-4 text-white">
          <div className="text-lg font-black tracking-wide">KHQR</div>
          <div className="absolute bottom-0 right-0 h-6 w-10 translate-y-1/2 bg-white [clip-path:polygon(100%_0,0_50%,100%_100%)]" />
        </div>
        <div className="px-8 pb-8 pt-6">
          <div className="text-sm text-slate-500">{f(B.planLine, { n: p.days, plan: t.plans.names[p.plan] ?? p.plan })}</div>
          <div className="mt-1 text-3xl font-bold tracking-tight">
            {Number(p.amount).toFixed(2)} <span className="text-base font-medium text-slate-500">{p.currency}</span>
          </div>
          <div className="my-6 border-t border-dashed border-slate-200" />
          {svg ? (
            <div className="mx-auto aspect-square w-full max-w-64 [&_svg]:h-full [&_svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} />
          ) : (
            <p className="text-center text-sm text-slate-500">{B.qrUnavailable}</p>
          )}
          <p className="mt-6 flex items-center justify-center gap-2 text-center text-sm text-slate-600">
            <Smartphone className="size-4 shrink-0" /> {B.scan}
          </p>
          {p.checkoutUrl && (
            <a href={p.checkoutUrl} target="_blank" rel="noreferrer" className="mt-2 flex items-center justify-center gap-1 text-xs font-medium text-brand-600 hover:underline">
              {B.openPage} <ExternalLink className="size-3" />
            </a>
          )}
          <div className="mt-6">
            <PaymentWatcher paymentId={p.id} expiresAt={p.expiresAt.toISOString()} dev={p.provider === "dev"} />
          </div>
        </div>
      </Card>
      <p className="mt-4 text-center text-xs text-slate-400">{f(B.ref, { r: p.reference })}</p>
    </div>
  );
}
