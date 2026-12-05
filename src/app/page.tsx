import { ArrowRight, Bot, Check, KeyRound, LayoutDashboard, Lock, QrCode, Sparkles, Zap } from "lucide-react";
import Link from "next/link";
import { HeroFlow } from "@/components/landing/hero-flow";
import { ModuleIcon } from "@/components/module-icon";
import { Card, LinkButton, Logo } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";
import { MODULES } from "@/modules/manifests";

const PRICE = Number(process.env.PLAN_PRICE ?? 20);
const TRIAL = Number(process.env.TRIAL_DAYS ?? 3);

export default async function Home() {
  const user = await getCurrentUser();

  return (
    <div className="overflow-x-hidden bg-white">
      {/* nav */}
      <header className="sticky top-0 z-40 border-b border-slate-200/60 bg-white/75 backdrop-blur-lg">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
          <Link href="/">
            <Logo />
          </Link>
          <nav className="hidden items-center gap-8 text-sm text-slate-600 md:flex">
            <a href="#features" className="hover:text-slate-900">Features</a>
            <a href="#how" className="hover:text-slate-900">How it works</a>
            <a href="#pricing" className="hover:text-slate-900">Pricing</a>
            <a href="#faq" className="hover:text-slate-900">FAQ</a>
          </nav>
          <div className="flex items-center gap-2">
            {user ? (
              <LinkButton href="/dashboard" size="sm">
                <LayoutDashboard className="size-4" /> Dashboard
              </LinkButton>
            ) : (
              <>
                <LinkButton href="/login" variant="ghost" size="sm">Sign in</LinkButton>
                <LinkButton href="/signup" size="sm">Start free</LinkButton>
              </>
            )}
          </div>
        </div>
      </header>

      {/* hero */}
      <section className="relative">
        <div className="bg-grid absolute inset-0 [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_70%)]" />
        <div className="absolute left-1/2 top-0 -z-0 h-[500px] w-[900px] -translate-x-1/2 rounded-full bg-gradient-to-br from-brand-200/50 via-sky-100/40 to-indigo-200/40 blur-3xl" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-14 px-5 pb-20 pt-16 lg:grid-cols-[1fr_1.1fr] lg:pt-24">
          <div className="text-center lg:text-left">
            <span className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-xs font-medium text-brand-700 shadow-sm ring-1 ring-brand-200">
              <Sparkles className="size-3.5" /> No code. Just your bot token.
            </span>
            <h1 className="mt-6 text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl lg:text-[3.4rem] lg:leading-[1.08]">
              Build your <span className="text-gradient">Telegram bot</span> in minutes — without code
            </h1>
            <p className="mt-4 font-khmer text-lg text-slate-600">បង្កើត Telegram Bot ផ្ទាល់ខ្លួន ដោយមិនចាំបាច់សរសេរកូដ</p>
            <p className="mx-auto mt-4 max-w-lg text-base leading-relaxed text-slate-500 lg:mx-0">
              Paste the token from @BotFather, switch on the features you need from the marketplace, and your bot starts answering customers right away.
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row lg:justify-start">
              <LinkButton href={user ? "/dashboard/bots/new" : "/signup"} size="lg" className="w-full sm:w-auto">
                Create my bot <ArrowRight className="size-4" />
              </LinkButton>
              <LinkButton href="#how" variant="secondary" size="lg" className="w-full sm:w-auto">
                See how it works
              </LinkButton>
            </div>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-slate-500 lg:justify-start">
              {TRIAL > 0 && <span className="inline-flex items-center gap-1.5"><Check className="size-3.5 text-emerald-500" /> {TRIAL}-day free trial</span>}
              <span className="inline-flex items-center gap-1.5"><Check className="size-3.5 text-emerald-500" /> Pay with KHQR</span>
              <span className="inline-flex items-center gap-1.5"><Check className="size-3.5 text-emerald-500" /> Cancel anytime</span>
            </div>
          </div>
          <HeroFlow />
        </div>
      </section>

      {/* features */}
      <section id="features" className="border-t border-slate-100 bg-slate-50/60 py-24">
        <div className="mx-auto max-w-6xl px-5">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-semibold text-brand-600">Feature marketplace</p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">Add features like apps on your phone</h2>
            <p className="mt-4 text-slate-500">Install, enable, disable or uninstall any feature with one click. Every change is live instantly — no redeploys.</p>
          </div>
          <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {MODULES.map((m) => (
              <Card key={m.id} className="group p-6 transition hover:-translate-y-0.5 hover:shadow-lg hover:shadow-slate-200/70">
                <ModuleIcon id={m.id} icon={m.icon} />
                <h3 className="mt-4 font-semibold text-slate-900">{m.name}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-500">{m.tagline}</p>
                <span className="mt-4 inline-block text-xs font-medium text-slate-400">{m.category}</span>
              </Card>
            ))}
            <Card className="flex flex-col items-start justify-center border-dashed bg-transparent p-6 shadow-none">
              <span className="grid size-10 place-items-center rounded-xl bg-slate-100 text-slate-400">
                <Sparkles className="size-5" />
              </span>
              <h3 className="mt-4 font-semibold text-slate-900">More every month</h3>
              <p className="mt-1.5 text-sm text-slate-500">Forms, shop catalog, scheduled posts and more are on the way.</p>
            </Card>
          </div>
        </div>
      </section>

      {/* how */}
      <section id="how" className="py-24">
        <div className="mx-auto max-w-6xl px-5">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-semibold text-brand-600">How it works</p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">Three steps. About two minutes.</h2>
          </div>
          <div className="relative mt-14 grid gap-6 md:grid-cols-3">
            <div className="absolute left-[16%] right-[16%] top-7 hidden h-px bg-gradient-to-r from-brand-200 via-indigo-200 to-emerald-200 md:block" />
            {[
              { icon: Bot, t: "Create a bot with @BotFather", d: "Open @BotFather in Telegram, send /newbot and copy the token it gives you." },
              { icon: KeyRound, t: "Paste the token here", d: "We check it with Telegram and connect your bot securely. Your token is stored encrypted." },
              { icon: Zap, t: "Turn on features", d: "Pick from the marketplace, edit the texts and buttons, and watch the live preview. Done!" },
            ].map((s, i) => (
              <div key={s.t} className="relative text-center">
                <div className="relative mx-auto grid size-14 place-items-center rounded-2xl bg-white text-brand-600 shadow-lg shadow-slate-200 ring-1 ring-slate-200">
                  <s.icon className="size-6" />
                  <span className="absolute -right-2 -top-2 grid size-6 place-items-center rounded-full bg-slate-900 text-[11px] font-bold text-white">{i + 1}</span>
                </div>
                <h3 className="mt-5 font-semibold text-slate-900">{s.t}</h3>
                <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-slate-500">{s.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* pricing */}
      <section id="pricing" className="border-t border-slate-100 bg-slate-50/60 py-24">
        <div className="mx-auto max-w-6xl px-5">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-semibold text-brand-600">Pricing</p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">One simple plan</h2>
            <p className="mt-4 text-slate-500">Everything included. Pay monthly with any Cambodian bank app through KHQR.</p>
          </div>
          <div className="mx-auto mt-12 max-w-md">
            <div className="relative rounded-3xl bg-gradient-to-b from-brand-400 to-indigo-500 p-px shadow-2xl shadow-brand-500/20">
              <div className="rounded-[calc(1.5rem-1px)] bg-white p-8">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-slate-900">Pro</h3>
                  <span className="rounded-full bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-700">Most popular</span>
                </div>
                <div className="mt-5 flex items-end gap-1">
                  <span className="text-5xl font-bold tracking-tight text-slate-900">${PRICE}</span>
                  <span className="mb-1.5 text-slate-500">/ month</span>
                </div>
                <ul className="mt-7 space-y-3 text-sm text-slate-600">
                  {[
                    "Up to 5 Telegram bots",
                    "Every feature in the marketplace",
                    "Unlimited messages & subscribers",
                    "Broadcasts to all your users",
                    "Activity logs & statistics",
                    "Encrypted token storage",
                  ].map((f) => (
                    <li key={f} className="flex items-center gap-2.5">
                      <span className="grid size-5 place-items-center rounded-full bg-emerald-50 text-emerald-600">
                        <Check className="size-3.5" />
                      </span>
                      {f}
                    </li>
                  ))}
                </ul>
                <LinkButton href={user ? "/dashboard/billing" : "/signup"} size="lg" className="mt-8 w-full">
                  {TRIAL > 0 ? `Start ${TRIAL}-day free trial` : "Get started"}
                </LinkButton>
                <p className="mt-4 flex items-center justify-center gap-1.5 text-xs text-slate-400">
                  <QrCode className="size-3.5" /> Secure payment with KHQR · ABA, ACLEDA, Wing & more
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* faq */}
      <section id="faq" className="py-24">
        <div className="mx-auto max-w-3xl px-5">
          <h2 className="text-center text-3xl font-bold tracking-tight text-slate-900">Questions</h2>
          <div className="mt-10 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
            {[
              ["Do I need to know how to code?", "No. Everything is done with forms and switches in the dashboard, and you see a live preview of what your bot will send."],
              ["Where do I get a bot token?", "Open @BotFather in Telegram, send /newbot, choose a name, and it replies with your token. Paste that token into BolraBot."],
              ["Is my token safe?", "Your token is encrypted before it is saved, and every message Telegram sends us is checked with a secret only your bot knows."],
              ["What happens when my subscription ends?", "Your settings are kept, but your bot stops replying until you renew. Renew any time and it continues where it left off."],
              ["How do I pay?", "Scan a KHQR code with any Cambodian bank app (ABA, ACLEDA, Wing and others). Your plan is extended the moment the payment is confirmed."],
            ].map(([q, a]) => (
              <details key={q} className="group px-6 py-5 [&_summary::-webkit-details-marker]:hidden">
                <summary className="flex cursor-pointer list-none items-center justify-between font-medium text-slate-900">
                  {q}
                  <span className="ml-4 text-slate-400 transition group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-slate-500">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* cta */}
      <section className="px-5 pb-24">
        <div className="relative mx-auto max-w-5xl overflow-hidden rounded-3xl bg-slate-900 px-8 py-16 text-center">
          <div className="absolute -right-20 -top-20 size-72 rounded-full bg-brand-500/30 blur-3xl" />
          <div className="absolute -bottom-24 -left-10 size-72 rounded-full bg-indigo-500/30 blur-3xl" />
          <h2 className="relative text-3xl font-bold tracking-tight text-white sm:text-4xl">Your customers are on Telegram.</h2>
          <p className="relative mt-3 text-slate-300">Give them a bot that answers instantly — tonight.</p>
          <LinkButton href={user ? "/dashboard/bots/new" : "/signup"} size="lg" className="relative mt-8">
            Create my bot <ArrowRight className="size-4" />
          </LinkButton>
        </div>
      </section>

      <footer className="border-t border-slate-100 py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-5 text-sm text-slate-500 sm:flex-row">
          <Logo className="text-sm" />
          <p className="flex items-center gap-1.5">
            <Lock className="size-3.5" /> Tokens encrypted at rest · © {new Date().getFullYear()} BolraBot
          </p>
        </div>
      </footer>
    </div>
  );
}
