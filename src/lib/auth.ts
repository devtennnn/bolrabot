import "server-only";
import { eq } from "drizzle-orm";
import { jwtVerify, SignJWT } from "jose";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { db } from "@/db";
import { users, type User } from "@/db/schema";
import { config } from "./config";

const COOKIE = "bolra_session";
/**
 * Idle sign-out: a session lasts 10 minutes. An open dashboard tab that is on screen renews it every couple of
 * minutes (SessionKeeper → /api/session); once the person leaves (tab closed or hidden, phone locked), it expires.
 */
export const IDLE_S = 10 * 60;
const secret = () => new TextEncoder().encode(config.authSecret());

export async function startSession(userId: string) {
  const token = await new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(`${IDLE_S}s`)
    .sign(secret());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: IDLE_S,
  });
}

export async function endSession() {
  (await cookies()).delete(COOKIE);
}

/**
 * The signed-in user, read fresh from the database on every request, so a suspension or a role change
 * takes effect at once. Suspended accounts are treated as signed out.
 */
export const getCurrentUser = cache(async (): Promise<User | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"] });
    // Tokens from before idle sign-out lasted 30 days: refuse anything that was issued for longer than the idle window.
    if (!payload.sub || !payload.iat || !payload.exp || payload.exp - payload.iat > IDLE_S) return null;
    const [u] = await db.select().from(users).where(eq(users.id, payload.sub)).limit(1);
    if (!u || u.status !== "active") return null;
    return u;
  } catch {
    return null;
  }
});

export async function requireUser(): Promise<User> {
  const u = await getCurrentUser();
  if (!u) redirect("/login");
  return u;
}

/** Admin pages answer 404 to everyone else, so their existence is not revealed. */
export async function requireAdmin(): Promise<User> {
  const u = await getCurrentUser();
  if (!u || u.role !== "admin") notFound();
  return u;
}

export const hasActivePlan = (u: Pick<User, "planUntil">) => !!u.planUntil && u.planUntil.getTime() > Date.now();

/** Whole days from now until the date (0 when it has passed or is not set). */
export const daysUntil = (d: Date | null) => (d ? Math.max(0, Math.ceil((d.getTime() - Date.now()) / 86_400_000)) : 0);

/** The moment `days` days ago. */
export const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000);
