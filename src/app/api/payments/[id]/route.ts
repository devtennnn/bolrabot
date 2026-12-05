import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { payments } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

// Polled by the payment screen to learn when the QR has been paid.
export async function GET(_req: Request, ctx: RouteContext<"/api/payments/[id]">) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return Response.json({ error: "not_found" }, { status: 404 });
  const [p] = await db
    .select({ status: payments.status, expiresAt: payments.expiresAt })
    .from(payments)
    .where(and(eq(payments.id, id), eq(payments.userId, user.id)))
    .limit(1);
  if (!p) return Response.json({ error: "not_found" }, { status: 404 });
  const status = p.status === "pending" && p.expiresAt.getTime() < Date.now() ? "expired" : p.status;
  return Response.json({ status }, { headers: { "Cache-Control": "no-store" } });
}
