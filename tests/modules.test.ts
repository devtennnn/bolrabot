import assert from "node:assert/strict";
import { test } from "node:test";
import { keyboard, normCommand } from "../src/modules/handlers";
import { MODULES, inlineMenu, rows, welcome } from "../src/modules/manifests";
import { fillVariables, sanitizeConfig } from "../src/modules/types";

test("every manifest's defaults survive sanitizing unchanged", () => {
  for (const m of MODULES) assert.deepEqual(sanitizeConfig(m.fields, m.defaults), m.defaults, m.id);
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
