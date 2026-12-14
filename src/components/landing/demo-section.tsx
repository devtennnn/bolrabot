import { Send, ShoppingBag } from "lucide-react";
import QRCode from "qrcode";
import type { DemoBot } from "@/lib/demo-bot";
import { getT } from "@/i18n/server";

/** Home page: a live demo shop bot that visitors open in Telegram (phones tap, computers scan the QR code). */
export async function DemoSection({ bot }: { bot: DemoBot }) {
  const D = (await getT()).t.landing.demo;
  const link = `https://t.me/${bot.username}`;
  // The link is a fixed t.me URL built from a Telegram username (letters, digits, underscores), so the SVG is safe to inline.
  const svg = await QRCode.toString(link, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#0f172a", light: "#ffffff" } });
  return (
    <section id="demo" className="border-t border-slate-100 py-20" data-testid="demo-section">
      <div className="mx-auto max-w-5xl px-5">
        <div className="group relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-600 via-sky-600 to-indigo-600 p-8 text-white shadow-xl shadow-brand-600/20 sm:p-10">
          <div className="absolute -right-16 -top-16 size-64 rounded-full bg-white/10 blur-2xl" />
          <div className="relative grid items-center gap-8 md:grid-cols-[1fr_auto]">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium ring-1 ring-white/25">
                <ShoppingBag className="size-3.5" /> {D.badge}
              </span>
              <h2 className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl">{D.title}</h2>
              <p className="mt-3 max-w-xl text-white/85">{D.text}</p>
              <ol className="mt-5 space-y-2 text-sm">
                {D.steps.map((s, i) => (
                  <li key={s} className="flex items-center gap-2.5">
                    <span className="grid size-6 shrink-0 place-items-center rounded-full bg-white/20 text-xs font-semibold">{i + 1}</span>
                    {s}
                  </li>
                ))}
              </ol>
              <a
                href={link}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-7 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-brand-700 shadow-sm transition hover:bg-brand-50 sm:w-auto"
              >
                <Send className="size-4" /> {D.open}
              </a>
              <p className="mt-3 text-xs text-white/70">{D.note}</p>
            </div>
            <div className="hidden flex-col items-center gap-2 md:flex">
              <div className="rounded-2xl bg-white p-4 shadow-lg">
                <div className="size-40 [&_svg]:h-full [&_svg]:w-full" aria-label={`QR @${bot.username}`} role="img" dangerouslySetInnerHTML={{ __html: svg }} />
              </div>
              <p className="text-xs text-white/80">{D.scan}</p>
              <p className="text-sm font-semibold">@{bot.username}</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
