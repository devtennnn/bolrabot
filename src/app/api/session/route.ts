import { endSession, getCurrentUser, startSession } from "@/lib/auth";

/**
 * Called by SessionKeeper while a signed-in page is open on screen: renews the 10-minute session.
 * 401 once it has expired (or the account was suspended), and the page then goes to the sign-in screen.
 */
export async function POST() {
  const user = await getCurrentUser();
  if (!user) {
    await endSession();
    return Response.json({ ok: false }, { status: 401, headers: { "Cache-Control": "no-store" } });
  }
  await startSession(user.id);
  return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
