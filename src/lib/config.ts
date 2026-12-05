import "server-only";

const env = (k: string, d = "") => (process.env[k] ?? d).trim();

export const config = {
  appUrl: () => env("APP_URL", "http://localhost:3000").replace(/\/+$/, ""),
  authSecret: () => {
    const s = env("AUTH_SECRET");
    if (s.length < 32) throw new Error("AUTH_SECRET must be set to at least 32 characters");
    return s;
  },
  encryptionKey: () => {
    const s = env("ENCRYPTION_KEY");
    if (s.length < 32) throw new Error("ENCRYPTION_KEY must be set to at least 32 characters");
    return s;
  },
  adminEmails: () =>
    env("ADMIN_EMAILS")
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean),
  planPrice: () => Number(env("PLAN_PRICE", "20")),
  planDays: () => Number(env("PLAN_DAYS", "30")),
  trialDays: () => Number(env("TRIAL_DAYS", "3")),
  telegramApiBase: () => env("TELEGRAM_API_BASE", "https://api.telegram.org").replace(/\/+$/, ""),
  khqrpayKey: () => env("KHQRPAY_SECRET_KEY"),
  khqrpayWebhookSecret: () => env("KHQRPAY_WEBHOOK_SECRET"),
  khqrpayBase: () => env("KHQRPAY_API_BASE", "https://khqrpay.dev").replace(/\/+$/, ""),
  /** Without a KHQRPay key, development builds use a simulated payment so the flow can be tried end to end. */
  devPayments: () => !env("KHQRPAY_SECRET_KEY") && process.env.NODE_ENV !== "production",
};
