import { ClipboardList, Hand, Headset, LayoutGrid, Megaphone, MessageSquareReply, Puzzle, ShieldCheck, ShoppingBag, type LucideProps } from "lucide-react";
import { cn } from "./ui";

const ICONS = { ClipboardList, Hand, Headset, LayoutGrid, Megaphone, MessageSquareReply, ShieldCheck, ShoppingBag } as const;

const TINTS: Record<string, string> = {
  welcome: "from-amber-400 to-orange-500 shadow-orange-500/25",
  inline_menu: "from-brand-400 to-indigo-500 shadow-brand-500/25",
  auto_reply: "from-emerald-400 to-teal-500 shadow-emerald-500/25",
  anti_link: "from-rose-400 to-pink-500 shadow-rose-500/25",
  lead_form: "from-sky-400 to-cyan-500 shadow-sky-500/25",
  shop: "from-lime-400 to-green-600 shadow-green-500/25",
  live_chat: "from-pink-400 to-fuchsia-500 shadow-fuchsia-500/25",
  broadcast: "from-violet-400 to-purple-500 shadow-violet-500/25",
};

export function ModuleIcon({ id, icon, size = "md", ...p }: { id: string; icon: string; size?: "sm" | "md" | "lg" } & LucideProps) {
  const Icon = ICONS[icon as keyof typeof ICONS] ?? Puzzle;
  const box = { sm: "size-8 rounded-lg", md: "size-10 rounded-xl", lg: "size-14 rounded-2xl" }[size];
  const ic = { sm: "size-4", md: "size-5", lg: "size-7" }[size];
  return (
    <span className={cn("grid shrink-0 place-items-center bg-gradient-to-br text-white shadow-md", box, TINTS[id] ?? "from-slate-400 to-slate-600")}>
      <Icon className={ic} {...p} />
    </span>
  );
}
