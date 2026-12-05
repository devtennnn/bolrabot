import "server-only";
import { createHmac } from "node:crypto";
import { config } from "./config";
import { safeEqual } from "./crypto";

// KHQRPay (https://khqrpay.dev): creates a KHQR payment and confirms it with a signed webhook.
// Same protocol as the tradingjourney project: reference_id = our payment reference = Idempotency-Key.

export type KpPayment = {
  id: string;
  amount: string;
  currency: string;
  qr_string: string;
  checkout_url?: string | null;
  expires_at: string;
  livemode?: boolean;
  reference_id?: string;
};

export type KpResult<T> = { ok: true; data: T } | { ok: false; status: number; code: string; retryAfter: number };

async function kpRequest<T>(method: "GET" | "POST", path: string, body?: unknown, idempotencyKey?: string): Promise<KpResult<T>> {
  const headers: Record<string, string> = { Authorization: `Bearer ${config.khqrpayKey()}`, Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (idempotencyKey) headers["Idempotency-Key"] = idempotencyKey;
  let res: Response;
  try {
    // redirect: manual — many clients drop Authorization on redirects, so always call the exact origin.
    res = await fetch(config.khqrpayBase() + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      redirect: "manual",
      signal: AbortSignal.timeout(15000),
    });
  } catch (e) {
    console.error("KHQRPay request failed", method, path, (e as Error).message);
    return { ok: false, status: 0, code: "network_error", retryAfter: 0 };
  }
  const retryAfter = Number(res.headers.get("retry-after") ?? 0) || 0;
  let j: { error?: unknown } | null = null;
  try {
    j = await res.json();
  } catch {
    j = null;
  }
  if (res.ok) return { ok: true, data: j as T };
  const code = j && typeof j.error === "string" ? j.error : `http_${res.status}`;
  console.error("KHQRPay error", method, path, res.status, code);
  return { ok: false, status: res.status, code, retryAfter };
}

/** Creates one payment. A 5xx or network error is retried once with the same Idempotency-Key. */
export async function createKpPayment(reference: string, amount: number, metadata: Record<string, string>) {
  const body = { amount: amount.toFixed(2), currency: "USD", reference_id: reference, metadata };
  let r = await kpRequest<KpPayment>("POST", "/v1/payments", body, reference);
  if (!r.ok && [0, 500, 502, 503].includes(r.status) && r.retryAfter <= 3) {
    await new Promise((res) => setTimeout(res, Math.max(500, (r as { retryAfter: number }).retryAfter * 1000)));
    r = await kpRequest<KpPayment>("POST", "/v1/payments", body, reference);
  }
  return r;
}

/* ---------------- Webhook signature ---------------- */
// X-KHQRPay-Signature: "t=<unix seconds>,v1=<hex>"; v1 = hex HMAC-SHA256 of "<t>.<raw body>" keyed with the whole signing secret.

export const TOLERANCE_S = 300;

export function parseSignature(header: string | null): { t: number; v1: string[] } | null {
  if (typeof header !== "string" || header.length === 0 || header.length > 1000) return null;
  let t: number | null = null;
  const v1: string[] = [];
  for (const part of header.split(",")) {
    const i = part.indexOf("=");
    if (i < 1) return null;
    const k = part.slice(0, i).trim(), v = part.slice(i + 1).trim();
    if (k === "t") {
      if (!/^\d{1,12}$/.test(v)) return null;
      t = Number(v);
    } else if (k === "v1") {
      if (!/^[0-9a-fA-F]{64}$/.test(v)) return null;
      v1.push(v.toLowerCase());
    }
  }
  if (t === null || v1.length === 0) return null;
  return { t, v1 };
}

export function signPayload(secret: string, t: number, rawBody: string) {
  return createHmac("sha256", secret).update(`${t}.${rawBody}`).digest("hex");
}

export function verifySignature(rawBody: string, header: string | null, secret: string, nowS = Math.floor(Date.now() / 1000)) {
  // HMAC accepts an empty key, so anyone could sign with it: refuse everything until the secret is configured.
  if (!secret.trim()) return { ok: false as const, status: 500, error: "webhook_secret_not_configured" };
  const sig = parseSignature(header);
  if (!sig) return { ok: false as const, status: 400, error: header ? "malformed_signature" : "missing_signature" };
  if (Math.abs(nowS - sig.t) > TOLERANCE_S) return { ok: false as const, status: 400, error: "timestamp_out_of_range" };
  const expected = signPayload(secret, sig.t, rawBody);
  let match = false;
  for (const v of sig.v1) if (safeEqual(v, expected)) match = true; // check every v1 without stopping early
  return match ? { ok: true as const } : { ok: false as const, status: 400, error: "bad_signature" };
}
