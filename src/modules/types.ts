// Client-safe module definitions: the settings form schema, defaults and the chat preview.
// Server-side behaviour lives in ./handlers.ts.

export type ShowIf = { key: string; equals: unknown };

export type Field =
  | { type: "text"; key: string; label: string; placeholder?: string; help?: string; maxLength?: number; showIf?: ShowIf }
  | { type: "textarea"; key: string; label: string; placeholder?: string; help?: string; maxLength?: number; showIf?: ShowIf }
  | { type: "toggle"; key: string; label: string; help?: string; showIf?: ShowIf }
  | { type: "select"; key: string; label: string; options: { value: string; label: string }[]; help?: string; showIf?: ShowIf }
  | { type: "list"; key: string; label: string; itemLabel: string; fields: Field[]; max: number; help?: string; showIf?: ShowIf };

export type Config = Record<string, unknown>;

export type PreviewMessage = { from: "user" | "bot"; text: string; buttons?: string[][]; note?: string };

export type ModuleManifest = {
  id: string;
  name: string;
  tagline: string;
  description: string;
  /** lucide-react icon name */
  icon: string;
  category: "Engagement" | "Navigation" | "Automation" | "Moderation" | "Marketing";
  /** Lower runs first when a message arrives. */
  priority: number;
  fields: Field[];
  defaults: Config;
  /** A custom panel shown on the feature page in addition to the settings form. */
  panel?: "broadcast";
  preview: (config: Config) => PreviewMessage[];
};

export const VARIABLES_HELP = "You can use {first_name}, {username} and {chat_title}.";

export function fillVariables(text: string, vars: { first_name?: string; username?: string; chat_title?: string }) {
  return text
    .replaceAll("{first_name}", vars.first_name ?? "")
    .replaceAll("{username}", vars.username ? `@${vars.username}` : "")
    .replaceAll("{chat_title}", vars.chat_title ?? "");
}

/**
 * Coerces untrusted settings (from the browser) into the shape the schema describes: unknown keys are dropped,
 * strings are trimmed to their maximum length and lists to their maximum size.
 */
export function sanitizeConfig(fields: Field[], raw: unknown): Config {
  const src = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Config) : {};
  const out: Config = {};
  for (const f of fields) {
    const v = src[f.key];
    switch (f.type) {
      case "text":
      case "textarea":
        out[f.key] = String(v ?? "").slice(0, f.maxLength ?? (f.type === "text" ? 200 : 4000));
        break;
      case "toggle":
        out[f.key] = v === true;
        break;
      case "select":
        out[f.key] = f.options.some((o) => o.value === v) ? v : f.options[0]?.value;
        break;
      case "list":
        out[f.key] = (Array.isArray(v) ? v : []).slice(0, f.max).map((item) => sanitizeConfig(f.fields, item));
        break;
    }
  }
  return out;
}

/** Whether a field is visible, given the other values of the same form (or list item). */
export const isShown = (f: Field, values: Config) => !f.showIf || values[f.showIf.key] === f.showIf.equals;
