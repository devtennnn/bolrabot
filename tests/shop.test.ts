import assert from "node:assert/strict";
import { test } from "node:test";
import { cartItems, cleanCart, itemsTotal, money, nextActions, parsePrice, shopText, SHOP_TEXT } from "../src/modules/shop";

test("prices typed by the owner are read in any usual form", () => {
  assert.equal(parsePrice("2.5"), "2.50");
  assert.equal(parsePrice("$ 2.50"), "2.50");
  assert.equal(parsePrice("10,000៛"), "10000.00");
  assert.equal(parsePrice("១២.៥"), "12.50");
  for (const bad of ["", "0", "-1", "abc", "1.234", "1e5", "12345678901"]) assert.equal(parsePrice(bad), null, bad);
});

test("money is formatted per currency", () => {
  assert.equal(money("2.5", "USD"), "$2.50");
  assert.equal(money("1234.5", "USD"), "$1,234.50");
  assert.equal(money("10000.00", "KHR"), "10,000៛");
});

test("carts drop removed products and keep quantities in range", () => {
  const ids = new Set(["a", "b"]);
  assert.deepEqual(cleanCart({ a: 2, b: 0, gone: 3 }, ids), { a: 2 });
  assert.deepEqual(cleanCart({ a: 500 }, ids), { a: 99 });
  assert.deepEqual(cleanCart(null, ids), {});
});

test("totals are exact in cents", () => {
  const items = cartItems({ a: 3, b: 1 }, [
    { id: "a", name: "A", price: "0.10" },
    { id: "b", name: "B", price: "0.20" },
    { id: "c", name: "C", price: "9.99" },
  ]);
  assert.equal(items.length, 2);
  assert.equal(itemsTotal(items), "0.50");
});

test("orders move forward only", () => {
  assert.deepEqual(nextActions("awaiting_payment"), ["confirm", "cancel"]);
  assert.deepEqual(nextActions("confirmed"), ["done", "cancel"]);
  assert.deepEqual(nextActions("done"), []);
  assert.deepEqual(nextActions("cancelled"), []);
});

test("bot texts exist in both languages with the same keys", () => {
  const keys = (o: object): string[] => Object.entries(o).flatMap(([k, v]) => (typeof v === "object" ? keys(v).map((x) => `${k}.${x}`) : [k])).sort();
  assert.deepEqual(keys(SHOP_TEXT.km), keys(SHOP_TEXT.en));
  assert.equal(shopText("xx"), SHOP_TEXT.km);
});
