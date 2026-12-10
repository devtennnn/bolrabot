import clsx from "clsx";
import Link from "next/link";
import { useId, type ComponentProps, type ReactNode } from "react";

export const cn = clsx;

type Variant = "primary" | "secondary" | "ghost" | "danger" | "dark";
type Size = "sm" | "md" | "lg";

const variants: Record<Variant, string> = {
  primary: "bg-brand-500 text-white shadow-sm shadow-brand-500/30 hover:bg-brand-600 focus-visible:ring-brand-300",
  secondary: "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50 hover:text-slate-900 focus-visible:ring-brand-300",
  ghost: "text-slate-600 hover:bg-slate-100 hover:text-slate-900 focus-visible:ring-slate-300",
  danger: "bg-white text-rose-600 ring-1 ring-rose-200 hover:bg-rose-50 focus-visible:ring-rose-300",
  dark: "bg-slate-900 text-white hover:bg-slate-800 focus-visible:ring-slate-400",
};
const sizes: Record<Size, string> = {
  sm: "h-8 px-3 text-xs gap-1.5",
  md: "h-10 px-4 text-sm gap-2",
  lg: "h-12 px-6 text-base gap-2",
};

export function buttonClass(variant: Variant = "primary", size: Size = "md", className?: string) {
  return cn(
    "inline-flex items-center justify-center rounded-xl font-medium transition-all duration-150 outline-none focus-visible:ring-4 disabled:opacity-50 disabled:pointer-events-none active:scale-[0.98] whitespace-nowrap",
    variants[variant],
    sizes[size],
    className,
  );
}

export function Button({ variant, size, className, ...p }: ComponentProps<"button"> & { variant?: Variant; size?: Size }) {
  return <button className={buttonClass(variant, size, className)} {...p} />;
}

export function LinkButton({ variant, size, className, ...p }: ComponentProps<typeof Link> & { variant?: Variant; size?: Size }) {
  return <Link className={buttonClass(variant, size, className)} {...p} />;
}

export function Card({ className, ...p }: ComponentProps<"div">) {
  return <div className={cn("rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-200/40", className)} {...p} />;
}

const tones = {
  slate: "bg-slate-100 text-slate-600",
  green: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/60",
  amber: "bg-amber-50 text-amber-700 ring-1 ring-amber-200/60",
  red: "bg-rose-50 text-rose-700 ring-1 ring-rose-200/60",
  blue: "bg-brand-50 text-brand-700 ring-1 ring-brand-200/60",
  violet: "bg-violet-50 text-violet-700 ring-1 ring-violet-200/60",
};

export function Badge({ tone = "slate", className, children, dot }: { tone?: keyof typeof tones; className?: string; children: ReactNode; dot?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium", tones[tone], className)}>
      {dot && <span className="size-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}

const field =
  "w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 shadow-xs outline-none transition focus:border-brand-400 focus:ring-4 focus:ring-brand-100";

export function Input({ className, ...p }: ComponentProps<"input">) {
  return <input className={cn(field, "h-10", className)} {...p} />;
}
export function Textarea({ className, ...p }: ComponentProps<"textarea">) {
  return <textarea className={cn(field, "min-h-24 py-2.5 leading-relaxed", className)} {...p} />;
}
export function Select({ className, ...p }: ComponentProps<"select">) {
  return <select className={cn(field, "h-10 pr-8", className)} {...p} />;
}
export function Label({ className, ...p }: ComponentProps<"label">) {
  return <label className={cn("mb-1.5 block text-sm font-medium text-slate-700", className)} {...p} />;
}

export function PageHeader({ title, description, actions }: { title: ReactNode; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{title}</h1>
        {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}

export function EmptyState({ icon, title, text, action }: { icon: ReactNode; title: string; text: string; action?: ReactNode }) {
  return (
    <div className="bg-grid group flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 px-6 py-16 text-center">
      <div className="duo ic-hop mb-4 grid size-14 place-items-center rounded-2xl bg-white text-brand-500 shadow-sm ring-1 ring-slate-200 [&_svg]:size-7">{icon}</div>
      <h3 className="font-semibold text-slate-900">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-slate-500">{text}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

const STAT_TONES = {
  brand: "bg-brand-50 text-brand-600 ring-brand-100",
  indigo: "bg-indigo-50 text-indigo-600 ring-indigo-100",
  violet: "bg-violet-50 text-violet-600 ring-violet-100",
  emerald: "bg-emerald-50 text-emerald-600 ring-emerald-100",
  amber: "bg-amber-50 text-amber-600 ring-amber-100",
  rose: "bg-rose-50 text-rose-600 ring-rose-100",
  teal: "bg-teal-50 text-teal-600 ring-teal-100",
} as const;

/** A headline number. Its icon sits on a soft two-tone tile and pops when the card is hovered or tapped. */
export function Stat({ label, value, hint, icon, tone = "brand" }: { label: string; value: ReactNode; hint?: ReactNode; icon?: ReactNode; tone?: keyof typeof STAT_TONES }) {
  return (
    <Card className="group p-5">
      <div className="flex items-center justify-between gap-2 text-sm text-slate-500">
        {label}
        {icon && <span className={cn("duo duo-tile ic-pop grid size-9 shrink-0 place-items-center rounded-xl ring-1 [&_svg]:size-[18px]", STAT_TONES[tone])}>{icon}</span>}
      </div>
      <div className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">{value}</div>
      {hint && <div className="mt-1 text-xs text-slate-500">{hint}</div>}
    </Card>
  );
}

/** The KHGRAM mark: a friendly bot wearing a crown of Angkor's three towers (same artwork as app/icon.svg). */
export function LogoMark({ className }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 64 64" className={cn("size-8 shrink-0", className)} aria-hidden>
      <defs>
        <linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#818cf8" />
          <stop offset="1" stopColor="#0ea5e9" />
        </linearGradient>
      </defs>
      <g transform="translate(0 3)">
        <path d="M32 0c-2.4 2.8-3.3 5.6-3.3 9h6.6C35.3 5.6 34.4 2.8 32 0z" fill="#facc15" />
        <path d="M23 4c-1.9 2.2-2.6 4.4-2.6 7h5.2c0-2.6-.7-4.8-2.6-7zM41 4c-1.9 2.2-2.6 4.4-2.6 7h5.2c0-2.6-.7-4.8-2.6-7z" fill="#fbbf24" />
        <rect x="18" y="10" width="28" height="3.5" rx="1.75" fill="#facc15" />
        <rect x="6" y="13" width="52" height="45" rx="18" fill={`url(#${id}g)`} />
        <rect x="14" y="22" width="36" height="21" rx="10.5" fill="#fff" />
        <circle cx="25" cy="32.5" r="4.5" fill="#1e1b4b" />
        <circle cx="39" cy="32.5" r="4.5" fill="#1e1b4b" />
        <circle cx="26.6" cy="31" r="1.5" fill="#fff" />
        <circle cx="40.6" cy="31" r="1.5" fill="#fff" />
        <path d="M24 49q8 6 16 0" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" />
        <path d="M9 45h3v3H9zM12 48h3v3h-3zM49 48h3v3h-3zM52 45h3v3h-3z" fill="#f472b6" opacity=".95" />
      </g>
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 font-bold tracking-tight text-slate-900", className)}>
      <LogoMark className="drop-shadow-md drop-shadow-sky-500/30" />
      KHGRAM
    </span>
  );
}
