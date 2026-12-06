import "./test-env";
import assert from "node:assert/strict";
import { test } from "node:test";
import { restingKeyboard } from "../src/modules/handlers";

test("the Shop button rests under the message box only when the shop offers it", () => {
  assert.deepEqual(restingKeyboard(new Map()), { remove_keyboard: true });
  assert.deepEqual(restingKeyboard(new Map([["shop", { keyboardButton: false }]])), { remove_keyboard: true });
  const kb = restingKeyboard(new Map([["shop", { lang: "en" }]])) as { keyboard: { text: string }[][]; is_persistent: boolean };
  assert.equal(kb.keyboard[0][0].text, "🛍 Shop");
  assert.equal(kb.is_persistent, true);
});
