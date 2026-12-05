import assert from "node:assert/strict";
import { test } from "node:test";
import "./test-env";
import { keyboard, normCommand } from "../src/modules/handlers";
import { getModules, rows } from "../src/modules/manifests";
import { fillVariables, sanitizeConfig } from "../src/modules/types";

const MODULES = getModules("en");
const welcome = MODULES.find((m) => m.id === "welcome")!;
const inlineMenu = MODULES.find((m) => m.id === "inline_menu")!;

test("every manifest's defaults survive sanitizing unchanged, in every language", () => {
  for (const locale of ["en", "km"] as const)
    for (const m of getModules(locale)) assert.deepEqual(sanitizeConfig(m.fields, m.defaults), m.defaults, `${locale}:${m.id}`);
});

test("manifests have the same structure in every language", () => {
  const shape = (fields: unknown): unknown =>
    (fields as { key: string; type: string; max?: number; options?: { value: string }[]; fields?: unknown }[]).map((f) => ({
      key: f.key, type: f.type, max: f.max, options: f.options?.map((o) => o.value), fields: f.fields && shape(f.fields),
    }));
  const en = getModules("en"), km = getModules("km");
  assert.deepEqual(km.map((m) => [m.id, m.priority, m.category]), en.map((m) => [m.id, m.priority, m.category]));
  en.forEach((m, i) => assert.deepEqual(shape(km[i].fields), shape(m.fields), m.id));
});

test("sanitizeConfig drops unknown keys, caps strings and lists, coerces types", () => {
  const raw = {
    text: "x".repeat(5000),
    evil: "<script>",
    greetGroups: "yes",
    columns: "9",
    buttons: Array.from({ length: 40 }, () => ({ text: "a", action: "url", value: "https://e.com", extra: 1 })),
  };
  const c = sanitizeConfig(welcome.fields, raw);
  assert.equal((c.text as string).length, 4000);
  assert.equal("evil" in c, false);
  assert.equal(c.greetGroups, false);
  assert.equal(c.columns, "1");
  assert.equal((c.buttons as unknown[]).length, 12);
  assert.equal("extra" in (c.buttons as Record<string, unknown>[])[0], false);
});

test("sanitizeConfig handles garbage input", () => {
  assert.deepEqual(sanitizeConfig(inlineMenu.fields, null), { menus: [] });
  assert.deepEqual(sanitizeConfig(inlineMenu.fields, "str"), { menus: [] });
});

test("keyboard: rows, skipped invalid buttons, callback formats", () => {
  const kb = keyboard(
    [
      { text: "Site", action: "url", value: "https://example.com" },
      { text: "Bad", action: "url", value: "javascript:alert(1)" },
      { text: "Menu", action: "menu", value: "/Products!" },
      { text: "Reply", action: "reply", value: "hi" },
      { text: "", action: "url", value: "https://x.com" },
    ],
    "2",
    3,
  )!;
  assert.deepEqual(kb, [
    [{ text: "Site", url: "https://example.com/" }, { text: "Menu", callback_data: "n:products" }],
    [{ text: "Reply", callback_data: "r:3:3" }],
  ]);
  // Outside a menu, menu buttons open a new message and reply buttons are not allowed.
  assert.deepEqual(keyboard([{ text: "M", action: "menu", value: "menu" }, { text: "R", action: "reply", value: "x" }], "1"), [[{ text: "M", callback_data: "m:menu" }]]);
  assert.equal(keyboard([], "1"), undefined);
});

test("callback data always fits Telegram's 64-byte limit", () => {
  const kb = keyboard([{ text: "x", action: "menu", value: "a".repeat(500) }], "1", 14)!;
  assert.ok(Buffer.byteLength(kb[0][0].callback_data!) <= 64);
});

test("helpers", () => {
  assert.equal(normCommand(" /Start@x "), "startx");
  assert.deepEqual(rows([{ text: "a" }, { text: "b" }, { text: "c" }], "2"), [["a", "b"], ["c"]]);
  assert.equal(fillVariables("Hi {first_name} {username}", { first_name: "Dara", username: "dk" }), "Hi Dara @dk");
});
