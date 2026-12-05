import { handlePaymentEvent } from "@/lib/billing";
import { config } from "@/lib/config";
import { verifySignature } from "@/lib/khqrpay";

// KHQRPay webhook. Set its URL in the KHQRPay dashboard to <APP_URL>/api/payments/khqrpay.
export async function POST(req: Request) {
  const rawBody = await req.text(); // raw text first: the signature covers these exact bytes
  const v = verifySignature(rawBody, req.headers.get("x-khqrpay-signature"), config.khqrpayWebhookSecret());
  if (!v.ok) return Response.json({ error: v.error }, { status: v.status });

  let ev: { id?: unknown; type?: unknown; livemode?: unknown; test?: unknown; data?: { payment?: Record<string, unknown> } };
  try {
    ev = JSON.parse(rawBody);
  } catch {
    return Response.json({ error: "invalid_json" }, { status: 400 });
  }
  if (!ev || typeof ev.id !== "string" || !ev.id || typeof ev.type !== "string") return Response.json({ error: "invalid_event" }, { status: 400 });

  // Test events are fulfilled only while the app itself uses a test key.
  const testKey = config.khqrpayKey().startsWith("kp_test_");
  if ((ev.livemode !== true || ev.test === true) && !testKey) return Response.json({ received: true, ignored: "test_event" });

  const payment = ev.data?.payment;
  if (!payment || typeof payment.id !== "string") return Response.json({ error: "invalid_event" }, { status: 400 });
  if (typeof payment.reference_id !== "string" || payment.reference_id.startsWith("link:"))
    return Response.json({ received: true, ignored: "not_our_order" });

  try {
    const result = await handlePaymentEvent(ev.id, ev.type, payment as never);
    return Response.json({ received: true, result });
  } catch (e) {
    console.error("khqrpay webhook", (e as Error).message);
    return Response.json({ error: "server_error" }, { status: 500 }); // KHQRPay retries; the event id was rolled back
  }
}
