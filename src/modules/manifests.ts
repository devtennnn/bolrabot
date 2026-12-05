import { dicts, f, type Dict, type Locale } from "@/i18n";
import type { Config, Field, ModuleManifest, PreviewMessage } from "./types";

type Btn = { text?: string; action?: string; value?: string };

/** Splits button labels into rows, as the bot will send them. */
export function rows(buttons: Btn[] | undefined, columns: unknown): string[][] {
  const n = Math.max(1, Math.min(3, Number(columns) || 1));
  const labels = (buttons ?? []).map((b) => (b.text ?? "").trim()).filter(Boolean);
  const out: string[][] = [];
  for (let i = 0; i < labels.length; i += n) out.push(labels.slice(i, i + n));
  return out;
}

/**
 * Builds the five feature manifests in one language. Only texts differ between languages: keys, options,
 * limits and priorities are identical, so settings saved in one language work in every other.
 */
function build(t: Dict, locale: Locale): ModuleManifest[] {
  const M = t.modules;
  const sample = locale === "km" ? { first_name: "ដារ៉ា", username: "dara_kh", chat_title: "ក្រុមរបស់ខ្ញុំ" } : { first_name: "Dara", username: "dara_kh", chat_title: "My Group" };
  const fill = (s: unknown) =>
    String(s ?? "")
      .replaceAll("{first_name}", sample.first_name)
      .replaceAll("{username}", "@" + sample.username)
      .replaceAll("{chat_title}", sample.chat_title);
  const columnsField: Field = {
    type: "select",
    key: "columns",
    label: M.columns,
    options: ["1", "2", "3"].map((n) => ({ value: n, label: f(M.perRow, { n }) })),
  };

  const W = M.welcome;
  const welcome: ModuleManifest = {
    id: "welcome",
    name: W.name,
    tagline: W.tagline,
    description: W.description,
    icon: "Hand",
    category: "Engagement",
    priority: 10,
    fields: [
      { type: "textarea", key: "text", label: W.text, help: M.variablesHelp, maxLength: 4000 },
      {
        type: "list",
        key: "buttons",
        label: W.buttons,
        itemLabel: W.button,
        max: 12,
        help: W.buttonsHelp,
        fields: [
          { type: "text", key: "text", label: W.label, placeholder: W.labelPlaceholder, maxLength: 64 },
          { type: "select", key: "action", label: W.whenTapped, options: [{ value: "url", label: W.openLink }, { value: "menu", label: W.openMenu }] },
          { type: "text", key: "value", label: W.value, placeholder: W.valuePlaceholder, maxLength: 300 },
        ],
      },
      columnsField,
      { type: "toggle", key: "greetGroups", label: W.greetGroups },
      { type: "textarea", key: "groupText", label: W.groupText, help: M.variablesHelp, maxLength: 1000, showIf: { key: "greetGroups", equals: true } },
    ],
    defaults: {
      text: W.defaults.text,
      buttons: [
        { text: W.defaults.menuButton, action: "menu", value: "menu" },
        { text: W.defaults.siteButton, action: "url", value: "https://example.com" },
      ],
      columns: "2",
      greetGroups: false,
      groupText: W.defaults.groupText,
    },
    preview: (c) => {
      const out: PreviewMessage[] = [
        { from: "user", text: "/start" },
        { from: "bot", text: fill(c.text), buttons: rows(c.buttons as Btn[], c.columns) },
      ];
      if (c.greetGroups) out.push({ from: "bot", text: fill(c.groupText), note: W.groupNote });
      return out;
    },
  };

  const I = M.inlineMenu;
  const inlineMenu: ModuleManifest = {
    id: "inline_menu",
    name: I.name,
    tagline: I.tagline,
    description: I.description,
    icon: "LayoutGrid",
    category: "Navigation",
    priority: 20,
    fields: [
      {
        type: "list",
        key: "menus",
        label: I.menus,
        itemLabel: I.menu,
        max: 15,
        fields: [
          { type: "text", key: "command", label: I.command, placeholder: "menu", help: I.commandHelp, maxLength: 32 },
          { type: "textarea", key: "text", label: I.text, help: M.variablesHelp, maxLength: 4000 },
          {
            type: "list",
            key: "buttons",
            label: I.buttons,
            itemLabel: I.button,
            max: 12,
            fields: [
              { type: "text", key: "text", label: I.label, placeholder: I.labelPlaceholder, maxLength: 64 },
              {
                type: "select",
                key: "action",
                label: I.whenTapped,
                options: [
                  { value: "menu", label: I.openMenu },
                  { value: "reply", label: I.reply },
                  { value: "url", label: I.openLink },
                ],
              },
              { type: "textarea", key: "value", label: I.value, maxLength: 2000 },
            ],
          },
          columnsField,
        ],
      },
    ],
    defaults: {
      menus: [
        {
          command: "menu",
          text: I.defaults.mainText,
          buttons: [
            { text: I.defaults.products, action: "menu", value: "products" },
            { text: I.defaults.contact, action: "reply", value: I.defaults.contactReply },
            { text: I.defaults.website, action: "url", value: "https://example.com" },
          ],
          columns: "2",
        },
        {
          command: "products",
          text: I.defaults.productsText,
          buttons: [
            { text: I.defaults.coffee, action: "reply", value: I.defaults.coffeeReply },
            { text: I.defaults.back, action: "menu", value: "menu" },
          ],
          columns: "1",
        },
      ],
    },
    preview: (c) => {
      const first = ((c.menus as Config[] | undefined) ?? [])[0];
      if (!first) return [{ from: "bot", text: I.empty }];
      return [
        { from: "user", text: "/" + String(first.command || "menu") },
        { from: "bot", text: fill(first.text), buttons: rows(first.buttons as Btn[], first.columns) },
      ];
    },
  };

  const A = M.autoReply;
  const autoReply: ModuleManifest = {
    id: "auto_reply",
    name: A.name,
    tagline: A.tagline,
    description: A.description,
    icon: "MessageSquareReply",
    category: "Automation",
    priority: 50,
    fields: [
      {
        type: "list",
        key: "rules",
        label: A.rules,
        itemLabel: A.rule,
        max: 50,
        fields: [
          { type: "text", key: "keywords", label: A.keywords, placeholder: A.keywordsPlaceholder, help: A.keywordsHelp, maxLength: 300 },
          { type: "select", key: "match", label: A.match, options: [{ value: "contains", label: A.contains }, { value: "exact", label: A.exact }] },
          { type: "textarea", key: "reply", label: A.reply, help: M.variablesHelp, maxLength: 4000 },
        ],
      },
      { type: "toggle", key: "groups", label: A.groups },
    ],
    defaults: {
      rules: [
        { keywords: A.defaults.kw1, match: "contains", reply: A.defaults.reply1 },
        { keywords: A.defaults.kw2, match: "contains", reply: A.defaults.reply2 },
      ],
      groups: false,
    },
    preview: (c) => {
      const r = ((c.rules as Config[] | undefined) ?? [])[0];
      if (!r) return [{ from: "bot", text: A.empty }];
      const kw = String(r.keywords ?? "").split(",")[0]?.trim() || "hello";
      return [
        { from: "user", text: r.match === "exact" ? kw : f(A.sampleQuestion, { kw }) },
        { from: "bot", text: fill(r.reply) },
      ];
    },
  };

  const L = M.antiLink;
  const antiLink: ModuleManifest = {
    id: "anti_link",
    name: L.name,
    tagline: L.tagline,
    description: L.description,
    icon: "ShieldCheck",
    category: "Moderation",
    priority: 1,
    fields: [
      { type: "toggle", key: "blockMentions", label: L.blockMentions },
      { type: "toggle", key: "warn", label: L.warn },
      { type: "textarea", key: "warnText", label: L.warnText, help: M.variablesHelp, maxLength: 500, showIf: { key: "warn", equals: true } },
    ],
    defaults: { blockMentions: false, warn: true, warnText: L.defaults.warnText },
    preview: (c) => {
      const out: PreviewMessage[] = [{ from: "user", text: L.sample, note: L.deleted }];
      if (c.warn) out.push({ from: "bot", text: fill(c.warnText) });
      return out;
    },
  };

  const B = M.broadcast;
  const broadcast: ModuleManifest = {
    id: "broadcast",
    name: B.name,
    tagline: B.tagline,
    description: B.description,
    icon: "Megaphone",
    category: "Marketing",
    priority: 100,
    panel: "broadcast",
    fields: [{ type: "text", key: "footer", label: B.footer, placeholder: B.footerPlaceholder, maxLength: 200 }],
    defaults: { footer: "" },
    preview: (c) => [{ from: "bot", text: B.sample + (c.footer ? "\n\n" + String(c.footer) : ""), note: B.note }],
  };

  return [welcome, inlineMenu, autoReply, antiLink, broadcast];
}

const cache: Partial<Record<Locale, ModuleManifest[]>> = {};

/** All features, with texts in the given language. */
export const getModules = (locale: Locale = "en") => (cache[locale] ??= build(dicts[locale], locale));
export const getManifest = (id: string, locale: Locale = "en") => getModules(locale).find((m) => m.id === id);
