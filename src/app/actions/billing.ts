"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { createCheckout, settleDevPayment } from "@/lib/billing";

export async function startCheckout() {
  const user = await requireUser();
  const r = await createCheckout(user.id);
  if (!r.ok) redirect(`/dashboard/billing?error=${r.error}`);
  redirect(`/dashboard/billing/pay/${r.payment.id}`);
}

export async function simulatePayment(paymentId: string) {
  const user = await requireUser();
  await settleDevPayment(paymentId, user.id);
  revalidatePath("/dashboard", "layout");
}
