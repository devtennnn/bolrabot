"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { createCheckout, settleDevPayment } from "@/lib/billing";
import { isPlanId } from "@/lib/plans";
import { getLocale } from "@/i18n/server";

export async function startCheckout(form: FormData) {
  const user = await requireUser();
  const plan = form.get("plan");
  const period = form.get("period") === "year" ? "year" : "month";
  if (!isPlanId(plan)) redirect("/dashboard/billing");
  const r = await createCheckout(user.id, plan, period, await getLocale());
  if (!r.ok) redirect(`/dashboard/billing?error=${r.error}`);
  redirect(`/dashboard/billing/pay/${r.payment.id}`);
}

export async function simulatePayment(paymentId: string) {
  const user = await requireUser();
  await settleDevPayment(paymentId, user.id);
  revalidatePath("/dashboard", "layout");
}
