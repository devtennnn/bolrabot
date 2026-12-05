"use client";
import { motion } from "framer-motion";
import { CheckCircle2, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { simulatePayment } from "@/app/actions/billing";
import { f } from "@/i18n";
import { useT } from "@/i18n/client";
import { Button } from "./ui";

/** Polls the payment until it is paid or expires, with a countdown. */
export function PaymentWatcher({ paymentId, expiresAt, dev }: { paymentId: string; expiresAt: string; dev: boolean }) {
  const router = useRouter();
  const B = useT().billing;
  const [status, setStatus] = useState("pending");
  const [left, setLeft] = useState(() => Math.max(0, Math.round((new Date(expiresAt).getTime() - Date.now()) / 1000)));
  const [pending, start] = useTransition();

  useEffect(() => {
    if (status !== "pending") return;
    const poll = setInterval(async () => {
      try {
        const r = await fetch(`/api/payments/${paymentId}`, { cache: "no-store" });
        const j = await r.json();
        if (j.status && j.status !== "pending") setStatus(j.status);
      } catch {
        /* keep polling */
      }
    }, 3000);
    const tick = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    return () => {
      clearInterval(poll);
      clearInterval(tick);
    };
  }, [paymentId, status]);

  useEffect(() => {
    if (status === "paid") {
      const t = setTimeout(() => router.push("/dashboard/billing?paid=1"), 1800);
      return () => clearTimeout(t);
    }
  }, [status, router]);

  if (status === "paid")
    return (
      <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="flex flex-col items-center gap-2 text-emerald-600">
        <CheckCircle2 className="size-10" />
        <span className="font-semibold">{B.received}</span>
      </motion.div>
    );
  if (status !== "pending" || left === 0)
    return (
      <div className="text-center text-sm text-slate-500">
        {B.expired}{" "}
        <a href="/dashboard/billing" className="font-medium text-brand-600 hover:underline">{B.createNew}</a>
      </div>
    );
  return (
    <div className="flex flex-col items-center gap-3">
      <div className="flex items-center gap-2 text-sm text-slate-500">
        <Loader2 className="size-4 animate-spin text-brand-500" /> {f(B.waiting, { t: `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` })}
      </div>
      {dev && (
        <Button size="sm" variant="secondary" disabled={pending} onClick={() => start(async () => { await simulatePayment(paymentId); setStatus("paid"); })}>
          {B.simulate}
        </Button>
      )}
    </div>
  );
}
