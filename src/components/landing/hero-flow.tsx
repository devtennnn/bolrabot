"use client";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check, KeyRound, Sparkles, Zap } from "lucide-react";
import { useEffect, useState } from "react";
import { ModuleIcon } from "../module-icon";
import { TelegramChat, type ChatMessage } from "../telegram-chat";
import { cn } from "../ui";

const TOKEN = "7351290846:AAHk3-zQx9mVb2LwR8pTqY";

const FEATURES = [
  { id: "welcome", icon: "Hand", name: "Welcome Message", on: 3 },
  { id: "inline_menu", icon: "LayoutGrid", name: "Inline Keyboard", on: 4 },
  { id: "auto_reply", icon: "MessageSquareReply", name: "Auto Reply", on: 5 },
];

// The story, one phase at a time: paste the token → switch features on → the bot answers in Telegram.
const PHASE_MS = [1700, 700, 900, 650, 650, 900, 900, 1300, 900, 1500, 1000, 2800];
const LAST = PHASE_MS.length - 1;

function chatFor(phase: number): ChatMessage[] {
  const m: ChatMessage[] = [];
  if (phase >= 6) m.push({ id: "u1", from: "user", text: "/start" });
  if (phase >= 7 && phase < 9)
    m.push({ id: "b1", from: "bot", text: "Hi Dara! 👋\nWelcome to Brew & Co. How can we help?", buttons: [["📋 Menu", "🌐 Website"]] });
  if (phase >= 9)
    m.push({ id: "b2", from: "bot", text: "Here are our best sellers ✨", buttons: [["☕ Iced Latte $2.5", "🍵 Matcha $3"], ["⬅️ Back"]] });
  if (phase >= 10) m.push({ id: "u2", from: "user", text: "what time do you open?" });
  if (phase >= 11) m.push({ id: "b3", from: "bot", text: "We're open every day, 7am – 9pm ⏰" });
  return m;
}

const STEPS = [
  { label: "Paste token", icon: KeyRound, at: 0 },
  { label: "Pick features", icon: Sparkles, at: 3 },
  { label: "Bot is live", icon: Zap, at: 6 },
];

export function HeroFlow() {
  const reduce = useReducedMotion();
  const [state, setState] = useState({ phase: 0, cycle: 0 });
  const [typing, setTyping] = useState({ cycle: -1, n: 0 });

  // Advance the story one phase at a time, looping forever (a still final frame when motion is reduced).
  useEffect(() => {
    if (reduce) return;
    const t = setTimeout(
      () => setState((s) => (s.phase >= LAST ? { phase: 0, cycle: s.cycle + 1 } : { ...s, phase: s.phase + 1 })),
      PHASE_MS[state.phase],
    );
    return () => clearTimeout(t);
  }, [state, reduce]);

  // Type the token during the first phase of each cycle.
  useEffect(() => {
    if (reduce || state.phase !== 0) return;
    let n = 0;
    const i = setInterval(() => {
      n = Math.min(TOKEN.length, n + 1);
      setTyping({ cycle: state.cycle, n });
    }, 1500 / TOKEN.length);
    return () => clearInterval(i);
  }, [state, reduce]);

  const phase = reduce ? LAST : state.phase;
  const typed = phase === 0 ? (typing.cycle === state.cycle ? typing.n : 0) : TOKEN.length;

  const step = STEPS.filter((s) => phase >= s.at).length - 1;
  const connected = phase >= 2;

  return (
    <div className="relative mx-auto w-full max-w-xl">
      {/* step rail */}
      <div className="mb-5 flex items-center justify-center gap-1.5 sm:gap-2">
        {STEPS.map((s, i) => (
          <div key={s.label} className="flex items-center gap-1.5 sm:gap-2">
            <motion.div
              animate={{ scale: i === step ? 1.04 : 1 }}
              className={cn(
                "flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1.5 text-[11px] font-medium ring-1 transition-colors duration-300 sm:px-3 sm:text-xs",
                i < step && "bg-emerald-50 text-emerald-700 ring-emerald-200",
                i === step && "bg-white text-brand-700 shadow-md shadow-brand-500/15 ring-brand-200",
                i > step && "bg-white/60 text-slate-400 ring-slate-200",
              )}
            >
              {i < step ? <Check className="size-3.5" /> : <s.icon className="size-3.5" />}
              {s.label}
            </motion.div>
            {i < STEPS.length - 1 && (
              <div className="relative h-px w-3 overflow-hidden bg-slate-200 sm:w-10">
                <motion.div className="absolute inset-y-0 left-0 bg-brand-400" animate={{ width: i < step ? "100%" : "0%" }} transition={{ duration: 0.5 }} />
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="relative grid grid-cols-1 items-center gap-4 sm:grid-cols-[1fr_1.05fr]">
        {/* builder card */}
        <motion.div layout className="relative z-10 rounded-3xl bg-white/90 p-4 shadow-xl shadow-slate-900/10 ring-1 ring-slate-900/5 backdrop-blur">
          <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Bot token</div>
          <div
            className={cn(
              "flex h-10 items-center gap-2 overflow-hidden rounded-xl border px-3 font-mono text-[11px] transition-colors duration-300",
              connected ? "border-emerald-300 bg-emerald-50/60 text-emerald-800" : "border-brand-300 bg-white text-slate-700 ring-4 ring-brand-100",
            )}
          >
            <KeyRound className="size-3.5 shrink-0 text-slate-400" />
            <span className="truncate">{TOKEN.slice(0, typed)}</span>
            {!connected && <span className="-ml-1.5 h-4 w-px animate-pulse bg-slate-700" />}
            {connected && <Check className="ml-auto size-4 shrink-0 text-emerald-600" />}
          </div>

          <AnimatePresence>
            {connected && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div className="mt-3 flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs">
                  <span className="grid size-6 place-items-center rounded-full bg-gradient-to-br from-brand-400 to-indigo-500 text-[10px] font-bold text-white">B</span>
                  <span className="font-medium text-slate-800">@BrewCoBot</span>
                  <span className="ml-auto rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">Connected</span>
                </div>
                <div className="mb-2 mt-4 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Features</div>
                <div className="space-y-2">
                  {FEATURES.map((f) => {
                    const on = phase >= f.on;
                    return (
                      <motion.div
                        key={f.id}
                        animate={{ borderColor: on ? "rgb(182 225 250)" : "rgb(226 232 240)" }}
                        className="flex items-center gap-2.5 rounded-xl border bg-white px-2.5 py-2"
                      >
                        <ModuleIcon id={f.id} icon={f.icon} size="sm" />
                        <span className="flex-1 text-xs font-medium text-slate-700">{f.name}</span>
                        <span className={cn("relative h-5 w-9 rounded-full transition-colors duration-300", on ? "bg-brand-500" : "bg-slate-200")}>
                          <motion.span
                            className="absolute top-0.5 size-4 rounded-full bg-white shadow"
                            animate={{ left: on ? 18 : 2 }}
                            transition={{ type: "spring", stiffness: 500, damping: 30 }}
                          />
                        </span>
                      </motion.div>
                    );
                  })}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence>
            {phase >= 6 && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="mt-3 flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 py-2 text-xs font-semibold text-white shadow-lg shadow-emerald-500/25"
              >
                <span className="relative flex size-2">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-white opacity-75" />
                  <span className="relative inline-flex size-2 rounded-full bg-white" />
                </span>
                Your bot is live
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>

        {/* phone */}
        <div className="relative">
          <div className="absolute -inset-6 -z-10 rounded-[3rem] bg-gradient-to-br from-brand-300/40 via-sky-200/30 to-indigo-300/40 blur-2xl" />
          <TelegramChat
            botName="Brew & Co."
            username="BrewCoBot"
            messages={chatFor(phase)}
            pressed={phase === 8 ? "📋 Menu" : undefined}
            className="mx-auto h-[400px] w-full max-w-[290px] sm:animate-float"
          />
        </div>
      </div>
    </div>
  );
}
