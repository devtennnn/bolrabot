"use client";
import { ImageUp, Loader2, QrCode, Trash2 } from "lucide-react";
import { useRef, useState, useTransition } from "react";
import { removeQr, uploadQr } from "@/app/actions/shop";
import { useT } from "@/i18n/client";
import { resizeImage } from "./resize-image";
import { Button, Card } from "./ui";

/** Upload, show and remove the owner's bank KHQR picture. */
export function QrCard({ botId, qrId }: { botId: string; qrId: string | null }) {
  const S = useT().shop;
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <Card className="flex flex-col gap-5 p-5 sm:flex-row">
      <div className="grid size-36 shrink-0 place-items-center self-center overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 sm:self-start">
        {qrId ? (
          // eslint-disable-next-line @next/next/no-img-element -- a stored picture served by our own route
          <img src={`/api/img/${qrId}`} alt="KHQR" className="size-full object-contain" />
        ) : (
          <QrCode className="size-10 text-slate-300" />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <h2 className="font-semibold text-slate-900">{S.qrTitle}</h2>
        <p className="mt-1 text-sm text-slate-500">{S.qrText}</p>
        {!qrId && <p className="mt-2 text-sm font-medium text-amber-700">{S.qrMissing}</p>}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <input
            ref={input}
            type="file"
            accept="image/*"
            className="hidden"
            data-testid="qr-input"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              setError(null);
              start(async () => {
                try {
                  const r = await uploadQr(botId, await resizeImage(file, 1000, 0.92));
                  if (!r.ok) setError(r.error ?? S.errors.image);
                } catch {
                  setError(S.errors.image);
                }
              });
            }}
          />
          <Button size="sm" variant={qrId ? "secondary" : "primary"} disabled={pending} onClick={() => input.current?.click()}>
            {pending ? <Loader2 className="size-4 animate-spin" /> : <ImageUp className="size-4" />} {qrId ? S.qrReplace : S.qrUpload}
          </Button>
          {qrId && (
            <Button size="sm" variant="ghost" disabled={pending} onClick={() => start(() => removeQr(botId))}>
              <Trash2 className="size-4" /> {S.qrRemove}
            </Button>
          )}
          {error && <span className="text-sm text-rose-600">{error}</span>}
        </div>
      </div>
    </Card>
  );
}
