/** How an account is shown where an email used to be: the email, else the Telegram @username, else "Telegram". */
export const accountLabel = (u: { email: string | null; telegramUsername?: string | null }) =>
  u.email ?? (u.telegramUsername ? `@${u.telegramUsername}` : "Telegram");
