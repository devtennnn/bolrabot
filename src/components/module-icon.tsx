import { ClipboardList, Hand, Headset, LayoutGrid, Megaphone, MessageSquareReply, Puzzle, ShieldCheck, ShoppingBag } from "lucide-react";
import { DuoIcon, type Tone } from "./duo-icon";

const ICONS = { ClipboardList, Hand, Headset, LayoutGrid, Megaphone, MessageSquareReply, ShieldCheck, ShoppingBag } as const;

const TONE: Record<string, Tone> = {
  welcome: "orange",
  inline_menu: "indigo",
  auto_reply: "teal",
  anti_link: "rose",
  lead_form: "sky",
  shop: "green",
  live_chat: "fuchsia",
  broadcast: "violet",
};

/** A feature's icon: two-tone, on a soft tile of the feature's own colour, moving when its card is hovered or tapped. */
export function ModuleIcon({ id, icon, size = "md", self, className }: { id: string; icon: string; size?: "sm" | "md" | "lg"; self?: boolean; className?: string }) {
  return <DuoIcon icon={ICONS[icon as keyof typeof ICONS] ?? Puzzle} tone={TONE[id] ?? "slate"} size={size} self={self} className={className} />;
}
