"use server";
import { revalidatePath } from "next/cache";
import { getT } from "@/i18n/server";
import { requireAdmin, requireUser } from "@/lib/auth";
import { postFromCustomer, replyFromAdmin } from "@/lib/help";

export type HelpSendResult = { ok: boolean; message: string };

/** A customer writes to KHGRAM support from the Help page. */
export async function sendHelpMessage(text: string): Promise<HelpSendResult> {
  const user = await requireUser();
  const { t } = await getT();
  const r = await postFromCustomer(user, String(text ?? ""), "web");
  if (!r.ok) return { ok: false, message: t.help.errors[r.error] };
  revalidatePath("/dashboard/help");
  return { ok: true, message: t.help.sent };
}

/** An admin answers a customer from /admin/support. */
export async function answerHelp(userId: string, text: string): Promise<HelpSendResult> {
  const admin = await requireAdmin();
  const { t } = await getT();
  if (!/^[0-9a-f-]{36}$/i.test(userId)) return { ok: false, message: t.help.errors.not_found };
  const r = await replyFromAdmin(admin, userId, String(text ?? ""), "web");
  if (!r.ok) return { ok: false, message: t.help.errors[r.error] };
  revalidatePath(`/admin/support/${userId}`);
  const A = t.admin;
  return { ok: true, message: r.telegram === "sent" ? A.supportSentTg : r.telegram === "blocked" ? A.supportBlocked : A.supportSentWeb };
}
