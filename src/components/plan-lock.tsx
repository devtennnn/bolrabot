import { Lock } from "lucide-react";
import type { Dict } from "@/i18n";
import { f } from "@/i18n";
import { planFor } from "@/lib/plans";
import { LinkButton } from "./ui";

/** "Needs Pro": shown on a feature the account's plan does not include. */
export function PlanBadge({ moduleId, P }: { moduleId: string; P: Dict["plans"] }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700 ring-1 ring-amber-200">
      <Lock className="size-3" /> {f(P.requires, { plan: P.names[planFor(moduleId)] })}
    </span>
  );
}

/** Takes the place of an install button for a feature the plan does not include. */
export function UpgradeButton({ P, className, size = "sm" }: { P: Dict["plans"]; className?: string; size?: "sm" | "md" }) {
  return (
    <LinkButton href="/dashboard/billing" variant="secondary" size={size} className={className}>
      <Lock className="size-3.5" /> {P.upgrade}
    </LinkButton>
  );
}
