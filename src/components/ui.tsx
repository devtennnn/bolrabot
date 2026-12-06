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
    <div className="bg-grid flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 px-6 py-16 text-center">
      <div className="mb-4 grid size-12 place-items-center rounded-2xl bg-white text-brand-500 shadow-sm ring-1 ring-slate-200">{icon}</div>
      <h3 className="font-semibold text-slate-900">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-slate-500">{text}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function Stat({ label, value, hint, icon }: { label: string; value: ReactNode; hint?: ReactNode; icon?: ReactNode }) {
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between text-sm text-slate-500">
        {label}
        {icon && <span className="text-slate-400">{icon}</span>}
      </div>
      <div className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">{value}</div>
      {hint && <div className="mt-1 text-xs text-slate-500">{hint}</div>}
    </Card>
  );
}

const LOGO_SHAPE = "M11 44C11 36.35 13.7 31.25 17 27C20.3 31.25 23 36.35 23 44Z M41 44C41 36.35 43.7 31.25 47 27C50.3 31.25 53 36.35 53 44Z M23.5 44C23.5 31.4 27.32 23 32 16C36.67 23 40.5 31.4 40.5 44Z M10 44h44a2 2 0 0 1 0 4H10a2 2 0 0 1 0-4Z";
const LOGO_BANDS = "M11.3 40.26h11.4v1.6h-11.4Z M12.2 36.35h9.6v1.6h-9.6Z M13.7 32.44h6.6v1.6h-6.6Z M41.3 40.26h11.4v1.6h-11.4Z M42.2 36.35h9.6v1.6h-9.6Z M43.7 32.44h6.6v1.6h-6.6Z M23.93 37.84h16.15v1.6h-16.15Z M25.2 31.4h13.6v1.6h-13.6Z M27.32 24.96h9.35v1.6h-9.35Z";

/** The KHGRAM mark: Angkor's three towers on a blue tile, with a paper plane overhead (same artwork as app/icon.svg). */
export function LogoMark({ className }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 64 64" className={cn("size-8 shrink-0", className)} aria-hidden>
      <defs>
        <linearGradient id={`${id}g`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0ea5e9" />
          <stop offset="1" stopColor="#1d4ed8" />
        </linearGradient>
        <mask id={`${id}m`}>
          <rect width="64" height="64" fill="#fff" />
          <path d={LOGO_BANDS} fill="#000" />
        </mask>
      </defs>
      <rect width="64" height="64" rx="16" fill={`url(#${id}g)`} />
      <path d={LOGO_SHAPE} fill="#fff" mask={`url(#${id}m)`} />
      <path d="M54 9 42 14l5 1.4Z" fill="#fde68a" />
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
