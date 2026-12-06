"use client";
import { CheckCircle2, Loader2, Send } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { pollTelegramLogin, startTelegramLogin } from "@/app/actions/tg-login";
import { useT } from "@/i18n/client";
import { cn } from "./ui";

type Phase = { k: "idle" } | { k: "open"; url: string } | { k: "error"; msg: string } | { k: "linked" };

const tgButton = "flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#229ED9] px-4 text-sm font-semibold text-white shadow-sm shadow-sky-500/30 hover:bg-[#1c8cc2] disabled:opacity-60";

/**
 * "Sign in with Telegram": the first tap creates a request, the second opens the sign-in bot in Telegram (a real
 * tap, so phones open the app instead of blocking a pop-up). Meanwhile the page asks the server every two seconds,
 * and right away when the person comes back to the browser, whether it was confirmed.
 */
export function TelegramLogin({ mode = "login", className }: { mode?: "login" | "link"; className?: string }) {
  const T = useT();
  const L = T.tgLogin;
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>({ k: "idle" });
  const [pending, start] = useTransition();
  const busy = useRef(false);

  useEffect(() => {
    if (phase.k !== "open") return;
    let stop = false;
    const check = async () => {
      if (stop || busy.current || document.visibilityState === "hidden") return;
      busy.current = true;
      try {
        const r = await pollTelegramLogin();
        if (stop) return;
        if (r.status === "ok") {
          stop = true;
          window.location.assign(r.to);
        } else if (r.status === "linked") {
          setPhase({ k: "linked" });
          router.refresh();
        } else if (r.status !== "pending") {
          const msg = { expired: L.expired, denied: L.denied, taken: L.taken, suspended: T.auth.errors.suspended }[r.status];
          setPhase({ k: "error", msg });
        }
      } catch {
        /* network hiccup: try again on the next tick */
      } finally {
        busy.current = false;
      }
    };
    const timer = setInterval(check, 2000);
    document.addEventListener("visibilitychange", check);
    window.addEventListener("focus", check);
    return () => {
      stop = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("focus", check);
    };
  }, [phase, L, T.auth.errors.suspended, router]);

  const begin = () =>
    start(async () => {
      const r = await startTelegramLogin(mode);
      setPhase("url" in r ? { k: "open", url: r.url } : { k: "error", msg: r.error });
    });

  if (phase.k === "linked")
    return (
      <p className={cn("flex items-center gap-2 text-sm font-medium text-emerald-700", className)}>
        <CheckCircle2 className="size-4" /> {L.linked}
      </p>
    );

  if (phase.k === "open")
    return (
      <div className={cn("space-y-3 rounded-2xl border border-sky-200 bg-sky-50/70 p-4", className)}>
        <p className="text-sm text-slate-700">{L.step}</p>
        <a href={phase.url} target="_blank" rel="noreferrer" className={tgButton} data-testid="tg-open">
          <Send className="size-4" /> {L.open}
        </a>
        <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
          <span className="flex items-center gap-1.5">
            <Loader2 className="size-3.5 animate-spin" /> {L.waiting}
          </span>
          <button type="button" className="font-medium hover:text-slate-800" onClick={() => setPhase({ k: "idle" })}>
            {L.cancel}
          </button>
        </div>
      </div>
    );

  return (
    <div className={className}>
      <button type="button" onClick={begin} disabled={pending} className={tgButton}>
        {pending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
        {mode === "link" ? L.link : phase.k === "error" ? L.retry : L.button}
      </button>
      {phase.k === "error" && (
        <p className="mt-2 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700" role="alert">
          {phase.msg}
        </p>
      )}
    </div>
  );
}
