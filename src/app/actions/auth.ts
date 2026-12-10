"use server";
import bcrypt from "bcryptjs";
import { count, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import { logActivity } from "@/lib/activity";
import { endSession, startSession } from "@/lib/auth";
import { config } from "@/lib/config";
import { attempts, clearAttempts, clientIp, recordAttempt } from "@/lib/rate-limit";
import { getT } from "@/i18n/server";

export type FormState = { error?: string; ok?: string } | undefined;

// Limits against password guessing and mass sign-ups.
const SIGNIN_WINDOW_MS = 15 * 60_000;
const SIGNIN_MAX_PER_EMAIL = 5; // failed attempts
const SIGNIN_MAX_PER_IP = 30; // failed attempts
const SIGNUP_WINDOW_MS = 60 * 60_000;
const SIGNUP_MAX_PER_IP = 5;

// Messages are keys into t.auth.errors.
const SignUp = z.object({
  name: z.string().trim().min(1, "name").max(80, "name"),
  email: z.string().trim().toLowerCase().email("email").max(200, "email"),
  password: z.string().min(8, "password").max(200, "password"),
});

export async function signUp(_: FormState, form: FormData): Promise<FormState> {
  const { t } = await getT();
  const p = SignUp.safeParse(Object.fromEntries(form));
  if (!p.success) return { error: t.auth.errors[p.error.issues[0].message as keyof typeof t.auth.errors] ?? t.auth.errors.email };
  const { name, email, password } = p.data;
  const ip = await clientIp();
  if (ip && (await attempts(`signup:ip:${ip}`, SIGNUP_WINDOW_MS)) >= SIGNUP_MAX_PER_IP) return { error: t.auth.errors.tooMany };

  const [exists] = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
  if (exists) return { error: t.auth.errors.exists };

  // Only while there is no admin yet (a fresh install): the first account, or one listed in ADMIN_EMAILS, becomes admin.
  // Sign-up does not prove the email, so once an admin exists, more admins are made from the admin panel only.
  const [{ n }] = await db.select({ n: count() }).from(users).where(eq(users.role, "admin"));
  const [{ all }] = await db.select({ all: count() }).from(users);
  const role = n === 0 && (all === 0 || config.adminEmails().includes(email)) ? "admin" : "user";
  const trial = config.trialDays();
  const [u] = await db
    .insert(users)
    .values({
      name, email, role,
      passwordHash: await bcrypt.hash(password, 10),
      planUntil: trial > 0 ? new Date(Date.now() + trial * 86_400_000) : null,
      lastLoginAt: new Date(),
    })
    .returning();
  if (ip) await recordAttempt(`signup:ip:${ip}`);
  await logActivity({ actor: "user", action: "account.signup", userId: u.id, details: { trialDays: trial } });
  await startSession(u.id);
  redirect("/dashboard");
}

const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 10);
const SignIn = z.object({ email: z.string().trim().toLowerCase(), password: z.string() });

export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  const { t } = await getT();
  const p = SignIn.safeParse(Object.fromEntries(form));
  if (!p.success) return { error: t.auth.errors.missing };
  const ip = await clientIp();
  const emailKey = `signin:email:${p.data.email.slice(0, 200)}`;
  const ipKey = ip ? `signin:ip:${ip}` : null;
  if (
    (await attempts(emailKey, SIGNIN_WINDOW_MS)) >= SIGNIN_MAX_PER_EMAIL ||
    (ipKey && (await attempts(ipKey, SIGNIN_WINDOW_MS)) >= SIGNIN_MAX_PER_IP)
  )
    return { error: t.auth.errors.tooMany };
  const [u] = await db.select().from(users).where(eq(users.email, p.data.email)).limit(1);
  // Compare against a dummy hash when the account does not exist, so timing does not reveal registered emails.
  const ok = await bcrypt.compare(p.data.password, u?.passwordHash ?? DUMMY_HASH);
  if (!u || !ok) {
    await recordAttempt(emailKey, ...(ipKey ? [ipKey] : []));
    return { error: t.auth.errors.wrong };
  }
  await clearAttempts(emailKey);
  if (u.status !== "active") return { error: t.auth.errors.suspended };
  await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, u.id));
  await logActivity({ actor: "user", action: "account.login", userId: u.id });
  await startSession(u.id);
  redirect(u.role === "admin" && form.get("next") === "/admin" ? "/admin" : "/dashboard");
}

export async function signOut() {
  await endSession();
  redirect("/");
}
