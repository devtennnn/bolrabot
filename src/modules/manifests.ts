import { dicts, f, type Dict, type Locale } from "@/i18n";
import { splitChoices, type Question } from "./lead";
import { fill as fillT, money, shopText } from "./shop";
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
 * Builds the feature manifests in one language. Only texts differ between languages: keys, options,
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

  const LF = M.leadForm;
  const leadForm: ModuleManifest = {
    id: "lead_form",
    name: LF.name,
    tagline: LF.tagline,
    description: LF.description,
    icon: "ClipboardList",
    category: "Sales",
    // Runs first: while a customer is filling the form, their answers must not trigger auto replies or menus.
    priority: 5,
    panel: "leads",
    fields: [
      { type: "text", key: "command", label: LF.command, placeholder: "order", help: LF.commandHelp, maxLength: 32 },
      { type: "textarea", key: "intro", label: LF.intro, help: M.variablesHelp, maxLength: 1000 },
      {
        type: "list",
        key: "questions",
        label: LF.questions,
        itemLabel: LF.question,
        max: 10,
        fields: [
          { type: "textarea", key: "text", label: LF.question, maxLength: 500 },
          {
            type: "select",
            key: "type",
            label: LF.answerType,
            options: [
              { value: "text", label: LF.typeText },
              { value: "phone", label: LF.typePhone },
              { value: "choice", label: LF.typeChoice },
            ],
          },
          { type: "text", key: "choices", label: LF.choices, help: LF.choicesHelp, maxLength: 300, showIf: { key: "type", equals: "choice" } },
        ],
      },
      { type: "text", key: "phoneButton", label: LF.phoneButton, maxLength: 64 },
      { type: "textarea", key: "retry", label: LF.retry, maxLength: 500 },
      { type: "textarea", key: "done", label: LF.done, help: M.variablesHelp, maxLength: 1000 },
      { type: "textarea", key: "cancelled", label: LF.cancelled, maxLength: 500 },
    ],
    defaults: {
      command: LF.defaults.command,
      intro: LF.defaults.intro,
      questions: [
        { text: LF.defaults.q1, type: "text", choices: "" },
        { text: LF.defaults.q2, type: "phone", choices: "" },
        { text: LF.defaults.q3, type: "choice", choices: LF.defaults.choices3 },
      ],
      phoneButton: LF.defaults.phoneButton,
      retry: LF.defaults.retry,
      done: LF.defaults.done,
      cancelled: LF.defaults.cancelled,
    },
    preview: (c) => {
      const qs = ((c.questions as Question[] | undefined) ?? []).filter((q) => (q.text ?? "").trim());
      if (!qs.length) return [{ from: "bot", text: LF.empty }];
      const out: PreviewMessage[] = [{ from: "user", text: "/" + (String(c.command ?? "").replace(/^\//, "") || "order") }];
      if (String(c.intro ?? "").trim()) out.push({ from: "bot", text: fill(c.intro) });
      for (const q of qs) {
        const choices = splitChoices(q.choices);
        if (q.type === "choice" && choices.length) {
          out.push({ from: "bot", text: String(q.text), buttons: rows(choices.map((x) => ({ text: x })), 2) });
          out.push({ from: "user", text: choices[0] });
        } else if (q.type === "phone") {
          out.push({ from: "bot", text: String(q.text), buttons: [[String(c.phoneButton ?? "📱")]] });
          out.push({ from: "user", text: LF.samplePhone });
        } else {
          out.push({ from: "bot", text: String(q.text) });
          out.push({ from: "user", text: LF.sampleText });
        }
      }
      if (String(c.done ?? "").trim()) out.push({ from: "bot", text: fill(c.done) });
      return out;
    },
  };

  const SH = M.shop;
  const shop: ModuleManifest = {
    id: "shop",
    name: SH.name,
    tagline: SH.tagline,
    description: SH.description,
    icon: "ShoppingBag",
    category: "Sales",
    // Right after the Lead Form: a customer in checkout must not trigger menus or auto replies.
    priority: 6,
    panel: "shop",
    fields: [
      { type: "text", key: "command", label: SH.command, placeholder: "shop", help: SH.commandHelp, maxLength: 32 },
      { type: "textarea", key: "intro", label: SH.intro, maxLength: 1000 },
      { type: "select", key: "currency", label: SH.currency, options: [{ value: "USD", label: "USD ($)" }, { value: "KHR", label: "KHR (៛)" }] },
      { type: "select", key: "lang", label: SH.lang, help: SH.langHelp, options: [{ value: "km", label: "ខ្មែរ" }, { value: "en", label: "English" }] },
      { type: "toggle", key: "keyboardButton", label: SH.keyboardButton, help: SH.keyboardButtonHelp },
      { type: "toggle", key: "miniApp", label: SH.miniApp, help: SH.miniAppHelp },
      { type: "toggle", key: "askAddress", label: SH.askAddress },
      { type: "toggle", key: "payKhqr", label: SH.payKhqr, help: SH.payKhqrHelp },
      { type: "toggle", key: "payCod", label: SH.payCod },
      {
        type: "list",
        key: "deliveryZones",
        label: SH.deliveryZones,
        help: SH.deliveryZonesHelp,
        itemLabel: SH.zone,
        max: 8,
        fields: [
          { type: "text", key: "name", label: SH.zoneName, maxLength: 40 },
          { type: "text", key: "fee", label: SH.zoneFee, placeholder: "1.50", maxLength: 12 },
        ],
      },
      { type: "text", key: "freeOver", label: SH.freeOver, help: SH.freeOverHelp, placeholder: "30", maxLength: 12 },
      {
        type: "list",
        key: "coupons",
        label: SH.coupons,
        help: SH.couponsHelp,
        itemLabel: SH.coupon,
        max: 20,
        fields: [
          { type: "text", key: "code", label: SH.couponCode, placeholder: "NEW10", maxLength: 32 },
          { type: "select", key: "kind", label: SH.couponKind, options: [{ value: "percent", label: SH.couponPercent }, { value: "amount", label: SH.couponAmount }] },
          { type: "text", key: "value", label: SH.couponValue, placeholder: "10", maxLength: 12 },
          { type: "text", key: "minTotal", label: SH.couponMin, maxLength: 12 },
        ],
      },
    ],
    defaults: { command: "shop", intro: SH.defaults.intro, currency: "USD", lang: locale, keyboardButton: true, miniApp: true, askAddress: true, payKhqr: true, payCod: true, deliveryZones: [], freeOver: "", coupons: [] },
    preview: (c) => {
      const L = shopText(c.lang);
      const cur = c.currency === "KHR" ? "KHR" : "USD";
      const [p1, p2] = cur === "KHR" ? [10000, 12000] : [2.5, 3];
      const total = money(p1 * 2, cur);
      const out: PreviewMessage[] = [
        { from: "user", text: "/" + (String(c.command ?? "").replace(/^\//, "") || "shop") },
        { from: "bot", text: String(c.intro ?? "").trim() || "🛍", buttons: [[`${SH.sample1} · ${money(p1, cur)}`], [`${SH.sample2} · ${money(p2, cur)}`]] },
        { from: "bot", text: `${L.cartTitle}\n\n2 × ${SH.sample1} — ${total}\n\n${L.total}: ${total}`, buttons: [[fillT(L.checkout, { total })]] },
      ];
      if (c.payKhqr !== false) out.push({ from: "bot", text: fillT(L.khqrCaption, { n: 1, total }), note: SH.qrNote });
      else if (c.payCod !== false) out.push({ from: "bot", text: fillT(L.codPlaced, { n: 1, total }) });
      return out;
    },
  };

  const LC = M.liveChat;
  const liveChat: ModuleManifest = {
    id: "live_chat",
    name: LC.name,
    tagline: LC.tagline,
    description: LC.description,
    icon: "Headset",
    category: "Support",
    // Runs last: only messages no menu, auto reply or form has answered reach the owner.
    priority: 90,
    panel: "inbox",
    fields: [{ type: "textarea", key: "ack", label: LC.ack, help: LC.ackHelp, maxLength: 1000 }],
    defaults: { ack: LC.defaults.ack },
    preview: (c) => {
      const out: PreviewMessage[] = [{ from: "user", text: LC.sampleQuestion, note: LC.forwarded }];
      if (String(c.ack ?? "").trim()) out.push({ from: "bot", text: fill(c.ack) });
      out.push({ from: "bot", text: LC.sampleAnswer, note: LC.yourReply });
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

  return [welcome, inlineMenu, autoReply, leadForm, shop, liveChat, antiLink, broadcast];
}

const cache: Partial<Record<Locale, ModuleManifest[]>> = {};

/** All features, with texts in the given language. */
export const getModules = (locale: Locale = "en") => (cache[locale] ??= build(dicts[locale], locale));
export const getManifest = (id: string, locale: Locale = "en") => getModules(locale).find((m) => m.id === id);
