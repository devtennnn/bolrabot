"use client";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, MoreVertical } from "lucide-react";
import type { ReactNode } from "react";
import type { PreviewMessage } from "@/modules/types";
import { useT } from "@/i18n/client";
import { cn } from "./ui";

/** extra: shown under the text inside the bubble, such as a KHQR card in the landing animation. */
export type ChatMessage = PreviewMessage & { id: string; extra?: ReactNode };

/** A Telegram-style chat window. Used by the landing animation and the live preview next to every settings form. */
export function TelegramChat({
  botName,
  username,
  messages,
  pressed,
  className,
  bodyClassName,
}: {
  botName: string;
  username?: string;
  messages: ChatMessage[];
  /** Label of a button to show as being tapped. */
  pressed?: string;
  className?: string;
  bodyClassName?: string;
}) {
  const t = useT();
  return (
    <div className={cn("flex flex-col overflow-hidden rounded-[1.75rem] bg-white shadow-2xl shadow-slate-900/15 ring-1 ring-slate-900/10", className)}>
      <div className="flex items-center gap-3 border-b border-slate-200/70 bg-white px-4 py-3">
        <ChevronLeft className="size-5 text-brand-500" />
        <div className="grid size-9 place-items-center rounded-full bg-gradient-to-br from-brand-400 to-indigo-500 text-sm font-semibold text-white">
          {botName.slice(0, 1).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1 leading-tight">
          <div className="truncate text-sm font-semibold text-slate-900">{botName}</div>
          <div className="truncate text-xs text-slate-500">{username ? `@${username} · ${t.common.bot}` : t.common.bot}</div>
        </div>
        <MoreVertical className="size-4 text-slate-400" />
      </div>
      <div className={cn("tg-wallpaper flex flex-1 flex-col justify-end gap-2 overflow-hidden p-3", bodyClassName)}>
        <AnimatePresence initial={false} mode="popLayout">
          {messages.map((m) => (
            <motion.div
              key={m.id}
              layout
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ type: "spring", stiffness: 380, damping: 30 }}
              className={cn("flex max-w-[85%] flex-col gap-1", m.from === "user" ? "self-end items-end" : "self-start items-stretch")}
            >
              {m.note && <span className="self-center rounded-full bg-black/20 px-2 py-0.5 text-[10px] font-medium text-white">{m.note}</span>}
              <div
                className={cn(
                  "whitespace-pre-wrap break-words rounded-2xl px-3 py-2 text-[13px] leading-snug shadow-sm",
                  m.from === "user" ? "rounded-br-md bg-tg-bubble text-slate-900" : "rounded-bl-md bg-white text-slate-900",
                )}
              >
                {m.text || <span className="text-slate-400">{t.common.emptyMessage}</span>}
                {m.extra && <div className="mt-2">{m.extra}</div>}
              </div>
              {m.buttons && m.buttons.length > 0 && (
                <div className="flex flex-col gap-1">
                  {m.buttons.map((row, i) => (
                    <div key={i} className="flex gap-1">
                      {row.map((b, j) => (
                        <motion.div
                          key={j}
                          animate={pressed === b ? { scale: [1, 0.92, 1], backgroundColor: ["rgba(0,0,0,0.18)", "rgba(0,0,0,0.32)", "rgba(0,0,0,0.18)"] } : {}}
                          transition={{ duration: 0.5 }}
                          className="min-w-0 flex-1 truncate rounded-lg bg-slate-900/25 px-2 py-1.5 text-center text-[12px] font-medium text-white backdrop-blur-sm"
                        >
                          {b}
                        </motion.div>
                      ))}
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
      <div className="flex items-center gap-2 border-t border-slate-200/70 bg-white px-3 py-2.5">
        <div className="h-8 flex-1 rounded-full bg-slate-100 px-3 text-xs leading-8 text-slate-400">{t.common.message}</div>
        <div className="grid size-8 place-items-center rounded-full bg-brand-500 text-white">
          <svg viewBox="0 0 24 24" className="size-4" fill="currentColor" aria-hidden>
            <path d="M3.4 20.4 21 12 3.4 3.6 3.3 10l12.5 2-12.5 2z" />
          </svg>
        </div>
      </div>
    </div>
  );
}
