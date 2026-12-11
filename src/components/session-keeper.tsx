"use client";
import { useEffect } from "react";

const RENEW_MS = 2 * 60_000;

/**
 * Keeps the 10-minute session alive while this page is on screen. When the tab is hidden, closed or the phone is
 * locked, nothing renews it, so after 10 minutes away the account is signed out; coming back then opens sign-in.
 */
export function SessionKeeper() {
  useEffect(() => {
    let busy = false;
    const renew = async () => {
      if (busy || document.visibilityState !== "visible") return;
      busy = true;
      try {
        const r = await fetch("/api/session", { method: "POST", cache: "no-store" });
        if (r.status === 401) window.location.replace("/login?expired=1");
      } catch {
        // Offline for a moment: try again on the next tick.
      } finally {
        busy = false;
      }
    };
    renew();
    const timer = setInterval(renew, RENEW_MS);
    const onVisible = () => void renew();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, []);
  return null;
}
