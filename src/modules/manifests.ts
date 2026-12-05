import { VARIABLES_HELP, type Config, type Field, type ModuleManifest, type PreviewMessage } from "./types";

type Btn = { text?: string; action?: string; value?: string };

const columnsField: Field = {
  type: "select",
  key: "columns",
  label: "Buttons per row",
  options: [
    { value: "1", label: "1 per row" },
    { value: "2", label: "2 per row" },
    { value: "3", label: "3 per row" },
  ],
};

/** Splits button labels into rows, as the bot will send them. */
export function rows(buttons: Btn[] | undefined, columns: unknown): string[][] {
  const n = Math.max(1, Math.min(3, Number(columns) || 1));
  const labels = (buttons ?? []).map((b) => (b.text ?? "").trim()).filter(Boolean);
  const out: string[][] = [];
  for (let i = 0; i < labels.length; i += n) out.push(labels.slice(i, i + n));
  return out;
}

const sample = { first_name: "Dara", username: "dara_kh", chat_title: "My Group" };
const fill = (t: unknown) =>
  String(t ?? "")
    .replaceAll("{first_name}", sample.first_name)
    .replaceAll("{username}", "@" + sample.username)
    .replaceAll("{chat_title}", sample.chat_title);

export const welcome: ModuleManifest = {
  id: "welcome",
  name: "Welcome Message",
  tagline: "Greet every new user the moment they press Start.",
  description:
    "Sends a friendly greeting with optional buttons when someone starts your bot. Can also welcome new members who join your groups.",
  icon: "Hand",
  category: "Engagement",
  priority: 10,
  fields: [
    { type: "textarea", key: "text", label: "Welcome message", help: VARIABLES_HELP, maxLength: 4000 },
    {
      type: "list",
      key: "buttons",
      label: "Buttons",
      itemLabel: "Button",
      max: 12,
      help: "Link buttons open a website. Menu buttons open a menu from the Inline Keyboard Menus feature.",
      fields: [
        { type: "text", key: "text", label: "Label", placeholder: "🌐 Visit website", maxLength: 64 },
        {
          type: "select",
          key: "action",
          label: "When tapped",
          options: [
            { value: "url", label: "Open a link" },
            { value: "menu", label: "Open a menu" },
          ],
        },
        { type: "text", key: "value", label: "Link or menu command", placeholder: "https://example.com  or  menu", maxLength: 300 },
      ],
    },
    columnsField,
    { type: "toggle", key: "greetGroups", label: "Also welcome new members in groups" },
    {
      type: "textarea",
      key: "groupText",
      label: "Group welcome message",
      help: VARIABLES_HELP,
      maxLength: 1000,
      showIf: { key: "greetGroups", equals: true },
    },
  ],
  defaults: {
    text: "Hi {first_name}! 👋\nWelcome to our bot. How can we help you today?",
    buttons: [
      { text: "📋 Open menu", action: "menu", value: "menu" },
      { text: "🌐 Website", action: "url", value: "https://example.com" },
    ],
    columns: "2",
    greetGroups: false,
    groupText: "Welcome to {chat_title}, {first_name}! 🎉",
  },
  preview: (c) => {
    const out: PreviewMessage[] = [
      { from: "user", text: "/start" },
      { from: "bot", text: fill(c.text), buttons: rows(c.buttons as Btn[], c.columns) },
    ];
    if (c.greetGroups) out.push({ from: "bot", text: fill(c.groupText), note: "In a group, when someone joins" });
    return out;
  },
};

export const inlineMenu: ModuleManifest = {
  id: "inline_menu",
  name: "Inline Keyboard Menus",
  tagline: "Clickable menus that guide users anywhere.",
  description:
    "Build menus of buttons that open links, show text, or move to another menu. Users open a menu with its /command, or from a button in another feature.",
  icon: "LayoutGrid",
  category: "Navigation",
  priority: 20,
  fields: [
    {
      type: "list",
      key: "menus",
      label: "Menus",
      itemLabel: "Menu",
      max: 15,
      fields: [
        { type: "text", key: "command", label: "Command", placeholder: "menu", help: "Users type /command to open it. Letters, digits and _ only.", maxLength: 32 },
        { type: "textarea", key: "text", label: "Message", help: VARIABLES_HELP, maxLength: 4000 },
        {
          type: "list",
          key: "buttons",
          label: "Buttons",
          itemLabel: "Button",
          max: 12,
          fields: [
            { type: "text", key: "text", label: "Label", placeholder: "📦 Products", maxLength: 64 },
            {
              type: "select",
              key: "action",
              label: "When tapped",
              options: [
                { value: "menu", label: "Open another menu" },
                { value: "reply", label: "Reply with text" },
                { value: "url", label: "Open a link" },
              ],
            },
            { type: "textarea", key: "value", label: "Menu command, reply text or link", maxLength: 2000 },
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
        text: "What would you like to do? 👇",
        buttons: [
          { text: "📦 Products", action: "menu", value: "products" },
          { text: "💬 Contact", action: "reply", value: "Message us anytime at @yourshop 🙌" },
          { text: "🌐 Website", action: "url", value: "https://example.com" },
        ],
        columns: "2",
      },
      {
        command: "products",
        text: "Here are our best sellers ✨",
        buttons: [
          { text: "☕ Coffee — $2.50", action: "reply", value: "Iced latte, made fresh. Reply 'order' to buy!" },
          { text: "⬅️ Back", action: "menu", value: "menu" },
        ],
        columns: "1",
      },
    ],
  },
  preview: (c) => {
    const menus = (c.menus as Config[] | undefined) ?? [];
    const first = menus[0];
    if (!first) return [{ from: "bot", text: "Add a menu to see the preview." }];
    return [
      { from: "user", text: "/" + String(first.command || "menu") },
      { from: "bot", text: fill(first.text), buttons: rows(first.buttons as Btn[], first.columns) },
    ];
  },
};

export const autoReply: ModuleManifest = {
  id: "auto_reply",
  name: "Auto Reply",
  tagline: "Answer common questions instantly, 24/7.",
  description: "Replies automatically when a message contains (or exactly matches) one of your keywords.",
  icon: "MessageSquareReply",
  category: "Automation",
  priority: 50,
  fields: [
    {
      type: "list",
      key: "rules",
      label: "Rules",
      itemLabel: "Rule",
      max: 50,
      fields: [
        { type: "text", key: "keywords", label: "Keywords", placeholder: "price, cost, how much", help: "Separate keywords with commas.", maxLength: 300 },
        {
          type: "select",
          key: "match",
          label: "Match",
          options: [
            { value: "contains", label: "Message contains a keyword" },
            { value: "exact", label: "Message is exactly a keyword" },
          ],
        },
        { type: "textarea", key: "reply", label: "Reply", help: VARIABLES_HELP, maxLength: 4000 },
      ],
    },
    { type: "toggle", key: "groups", label: "Also reply in groups" },
  ],
  defaults: {
    rules: [
      { keywords: "price, how much", match: "contains", reply: "Our plans start at $5/month 💸" },
      { keywords: "hours, open", match: "contains", reply: "We're open every day, 8am – 8pm ⏰" },
    ],
    groups: false,
  },
  preview: (c) => {
    const r = ((c.rules as Config[] | undefined) ?? [])[0];
    if (!r) return [{ from: "bot", text: "Add a rule to see the preview." }];
    const kw = String(r.keywords ?? "").split(",")[0]?.trim() || "hello";
    return [
      { from: "user", text: r.match === "exact" ? kw : `Hi, what is the ${kw}?` },
      { from: "bot", text: fill(r.reply) },
    ];
  },
};

export const antiLink: ModuleManifest = {
  id: "anti_link",
  name: "Anti-Link Guard",
  tagline: "Keep your groups free of spam links.",
  description:
    "Deletes messages with links from members who are not group admins. Make your bot an admin with the 'Delete messages' permission.",
  icon: "ShieldCheck",
  category: "Moderation",
  priority: 1,
  fields: [
    { type: "toggle", key: "blockMentions", label: "Also block @username mentions" },
    { type: "toggle", key: "warn", label: "Post a warning after deleting" },
    { type: "textarea", key: "warnText", label: "Warning", help: VARIABLES_HELP, maxLength: 500, showIf: { key: "warn", equals: true } },
  ],
  defaults: { blockMentions: false, warn: true, warnText: "{first_name}, links are not allowed in this group 🚫" },
  preview: (c) => {
    const out: PreviewMessage[] = [{ from: "user", text: "Free money 👉 spam.example", note: "Deleted automatically" }];
    if (c.warn) out.push({ from: "bot", text: fill(c.warnText) });
    return out;
  },
};

export const broadcast: ModuleManifest = {
  id: "broadcast",
  name: "Broadcast",
  tagline: "Send one message to all your subscribers.",
  description: "Send announcements, promotions and news to every person who has started your bot.",
  icon: "Megaphone",
  category: "Marketing",
  priority: 100,
  panel: "broadcast",
  fields: [{ type: "text", key: "footer", label: "Footer added to every broadcast (optional)", placeholder: "— Team Bolra", maxLength: 200 }],
  defaults: { footer: "" },
  preview: (c) => [
    { from: "bot", text: "🎉 Big news! Our new menu is live." + (c.footer ? "\n\n" + String(c.footer) : ""), note: "Sent to all subscribers" },
  ],
};

export const MODULES: ModuleManifest[] = [welcome, inlineMenu, autoReply, antiLink, broadcast];
export const getManifest = (id: string) => MODULES.find((m) => m.id === id);
