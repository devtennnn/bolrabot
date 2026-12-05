"use client";
import { Loader2 } from "lucide-react";
import { useOptimistic, useTransition, type ReactNode } from "react";
import { Button, cn } from "./ui";

export function Switch({ checked, onChange, disabled, label }: { checked: boolean; onChange: (v: boolean) => void; disabled?: boolean; label?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-200 outline-none focus-visible:ring-4 focus-visible:ring-brand-100 disabled:cursor-not-allowed disabled:opacity-60",
        checked ? "bg-brand-500" : "bg-slate-300",
      )}
    >
      <span className={cn("inline-block size-5 rounded-full bg-white shadow-sm transition-transform duration-200", checked ? "translate-x-[22px]" : "translate-x-0.5")} />
    </button>
  );
}

/** A switch bound to a server action; flips instantly and settles when the server answers. */
export function ActionSwitch({ checked, action, label }: { checked: boolean; action: (v: boolean) => Promise<void>; label?: string }) {
  const [pending, start] = useTransition();
  const [value, setValue] = useOptimistic(checked);
  return (
    <Switch
      checked={value}
      label={label}
      disabled={pending}
      onChange={(v) =>
        start(async () => {
          setValue(v);
          await action(v);
        })
      }
    />
  );
}

/** A button that runs a server action, with an optional confirmation. */
export function ActionButton({
  action,
  confirm,
  children,
  variant = "secondary",
  size = "sm",
  className,
}: {
  action: () => Promise<void>;
  confirm?: string;
  children: ReactNode;
  variant?: "primary" | "secondary" | "ghost" | "danger" | "dark";
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const [pending, start] = useTransition();
  return (
    <Button
      type="button"
      variant={variant}
      size={size}
      className={className}
      disabled={pending}
      onClick={() => {
        if (confirm && !window.confirm(confirm)) return;
        start(() => action());
      }}
    >
      {pending && <Loader2 className="size-3.5 animate-spin" />}
      {children}
    </Button>
  );
}
