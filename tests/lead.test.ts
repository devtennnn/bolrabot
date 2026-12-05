import assert from "node:assert/strict";
import { test } from "node:test";
import { acceptAnswer, splitChoices, toAsciiDigits } from "../src/modules/lead";

test("splitChoices trims, drops empties and caps at 12", () => {
  assert.deepEqual(splitChoices(" Latte, ,Matcha ,"), ["Latte", "Matcha"]);
  assert.equal(splitChoices(Array.from({ length: 20 }, (_, i) => `c${i}`).join(",")).length, 12);
});

test("phone answers: shared contact, typed numbers, Khmer digits", () => {
  const q = { type: "phone" };
  assert.equal(acceptAnswer(q, { contact: { phone_number: "85512345678" } }), "85512345678");
  assert.equal(acceptAnswer(q, { text: "+855 12 345 678" }), "+855 12 345 678");
  assert.equal(acceptAnswer(q, { text: "012-345-678" }), "012-345-678");
  assert.equal(acceptAnswer(q, { text: "០១២ ៣៤៥ ៦៧៨" }), "012 345 678");
  assert.equal(acceptAnswer(q, { text: "call me" }), null);
  assert.equal(acceptAnswer(q, { text: "123" }), null);
  assert.equal(toAsciiDigits("០៩"), "09");
});

test("choice answers must be one of the choices (any letter case)", () => {
  const q = { type: "choice", choices: "Iced Latte, Matcha" };
  assert.equal(acceptAnswer(q, { text: "matcha" }), "Matcha");
  assert.equal(acceptAnswer(q, { text: "Tea" }), null);
  // A choice question with no choices accepts any text.
  assert.equal(acceptAnswer({ type: "choice", choices: "" }, { text: "Tea" }), "Tea");
});

test("text answers are trimmed, capped, and never empty", () => {
  assert.equal(acceptAnswer({ type: "text" }, { text: "  Dara " }), "Dara");
  assert.equal(acceptAnswer({ type: "text" }, { text: "   " }), null);
  assert.equal(acceptAnswer({ type: "text" }, {}), null);
  assert.equal(acceptAnswer({ type: "text" }, { text: "x".repeat(900) })!.length, 500);
});
