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

export type FormState = { error?: string; ok?: string } | undefined;

const SignUp = z.object({
  name: z.string().trim().min(1, "Please enter your name").max(80),
  email: z.string().trim().toLowerCase().email("Please enter a valid email").max(200),
  password: z.string().min(8, "Password must be at least 8 characters").max(200),
});

export async function signUp(_: FormState, form: FormData): Promise<FormState> {
  const p = SignUp.safeParse(Object.fromEntries(form));
  if (!p.success) return { error: p.error.issues[0].message };
  const { name, email, password } = p.data;

  const [exists] = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
  if (exists) return { error: "An account with this email already exists. Sign in instead." };

  const [{ n }] = await db.select({ n: count() }).from(users);
  // Admins come from ADMIN_EMAILS; the very first account of a fresh install becomes admin too.
  const role = config.adminEmails().includes(email) || n === 0 ? "admin" : "user";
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
  await logActivity({ actor: "user", action: "account.signup", userId: u.id, details: { trialDays: trial } });
  await startSession(u.id);
  redirect("/dashboard");
}

const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 10);
const SignIn = z.object({ email: z.string().trim().toLowerCase(), password: z.string() });

export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  const p = SignIn.safeParse(Object.fromEntries(form));
  if (!p.success) return { error: "Please enter your email and password." };
  const [u] = await db.select().from(users).where(eq(users.email, p.data.email)).limit(1);
  // Compare against a dummy hash when the account does not exist, so timing does not reveal registered emails.
  const ok = await bcrypt.compare(p.data.password, u?.passwordHash ?? DUMMY_HASH);
  if (!u || !ok) return { error: "Wrong email or password." };
  if (u.status !== "active") return { error: "This account has been suspended. Please contact support." };
  await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, u.id));
  await logActivity({ actor: "user", action: "account.login", userId: u.id });
  await startSession(u.id);
  redirect(u.role === "admin" && form.get("next") === "/admin" ? "/admin" : "/dashboard");
}

export async function signOut() {
  await endSession();
  redirect("/");
}
