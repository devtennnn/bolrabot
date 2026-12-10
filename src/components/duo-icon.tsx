import type { LucideIcon } from "lucide-react";
import { cn } from "./ui";

/** Colour families for duotone tiles: a soft background, the icon in a deeper shade of the same hue. */
export const TONES = {
  brand: "bg-brand-50 text-brand-600 ring-brand-100",
  sky: "bg-sky-50 text-sky-600 ring-sky-100",
  indigo: "bg-indigo-50 text-indigo-600 ring-indigo-100",
  violet: "bg-violet-50 text-violet-600 ring-violet-100",
  fuchsia: "bg-fuchsia-50 text-fuchsia-600 ring-fuchsia-100",
  rose: "bg-rose-50 text-rose-600 ring-rose-100",
  orange: "bg-orange-50 text-orange-600 ring-orange-100",
  amber: "bg-amber-50 text-amber-600 ring-amber-100",
  green: "bg-green-50 text-green-600 ring-green-100",
  emerald: "bg-emerald-50 text-emerald-600 ring-emerald-100",
  teal: "bg-teal-50 text-teal-600 ring-teal-100",
  slate: "bg-slate-100 text-slate-500 ring-slate-200",
} as const;
export type Tone = keyof typeof TONES;

export type IconMotion = "hop" | "swing" | "slide" | "spin" | "nod" | "wiggle" | "shout" | "pop" | "wave" | "tilt" | "pulse";

/** The motion that suits an icon, by its name; a small "pop" for the rest. */
const MOTIONS: Record<string, IconMotion> = {
  House: "hop", Home: "hop", LayoutDashboard: "hop", Users: "hop", UsersRound: "hop", UserCheck: "hop", Package: "hop", Zap: "hop",
  Store: "swing", BellRing: "swing", Lightbulb: "swing",
  CreditCard: "slide", Send: "slide", Mail: "slide", ReceiptText: "slide", DollarSign: "slide",
  LifeBuoy: "spin", Settings2: "spin", RefreshCw: "spin", Sparkles: "spin",
  Bot: "nod", KeyRound: "tilt", QrCode: "pop",
  ShoppingBag: "wiggle", ClipboardList: "wiggle", Puzzle: "wiggle", LayoutGrid: "wiggle",
  Megaphone: "shout", Hand: "wave", Headset: "tilt", Clock: "tilt", CalendarClock: "tilt", BookOpen: "tilt",
  Activity: "pulse", BarChart3: "pulse", ChartColumn: "pulse", ShieldCheck: "pop", Shield: "pop",
};
export const motionOf = (icon: LucideIcon): IconMotion => MOTIONS[icon.displayName ?? ""] ?? "pop";

const SIZES = {
  xs: ["size-7 rounded-lg", "size-4"],
  sm: ["size-9 rounded-xl", "size-[18px]"],
  md: ["size-10 rounded-xl", "size-5"],
  lg: ["size-14 rounded-2xl", "size-7"],
} as const;

/**
 * A two-tone icon on a soft tile of its colour. It plays a short motion when a surrounding `group` (a card, link or
 * button) is hovered or tapped; pass `self` when there is no such parent.
 */
export function DuoIcon({ icon: Icon, tone = "brand", size = "md", motion, self, className }: { icon: LucideIcon; tone?: Tone; size?: keyof typeof SIZES; motion?: IconMotion; self?: boolean; className?: string }) {
  const [box, ic] = SIZES[size];
  return (
    <span className={cn("duo duo-tile grid shrink-0 place-items-center ring-1", box, TONES[tone], `ic-${motion ?? motionOf(Icon)}`, self && "ic-self", className)} aria-hidden>
      <Icon className={ic} />
    </span>
  );
}

/** A bare two-tone icon (no tile) with the same motion, for navigation. */
export function DuoGlyph({ icon: Icon, className, motion }: { icon: LucideIcon; className?: string; motion?: IconMotion }) {
  return (
    <span className={cn("duo inline-grid place-items-center", `ic-${motion ?? motionOf(Icon)}`)} aria-hidden>
      <Icon className={className} />
    </span>
  );
}
