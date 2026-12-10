import assert from "node:assert/strict";
import { test } from "node:test";
import {
  cartItems, categoriesOf, choicesText, productQty, qtyByProduct, cleanCart, couponsOf, findCoupon, itemLines, itemsTotal, money, nextActions, orderTotals, optionLines, optionsFromForm, optionsToForm, parseChoices, parsePrice, priceLabel, splitChoiceLabels, sanitizeOptions, shopText, SHOP_TEXT, zonesOf,
} from "../src/modules/shop";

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
  const ids = [{ id: "a", name: "A", price: "1" }, { id: "b", name: "B", price: "1" }];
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

test("option choices are read with their extra price", () => {
  assert.deepEqual(parseChoices("S, M, L +1, XL +$2.50"), [
    { label: "S", extra: "0.00" },
    { label: "M", extra: "0.00" },
    { label: "L", extra: "1.00" },
    { label: "XL", extra: "2.50" },
  ]);
  assert.deepEqual(parseChoices("តូច, ធំ +១០០០"), [{ label: "តូច", extra: "0.00" }, { label: "ធំ", extra: "1000.00" }]);
  assert.equal(choicesText(parseChoices("S, L +1")), "S, L +1");
  const groups = sanitizeOptions([{ name: "Size", choices: "S, M" }, { name: "", choices: "x" }, { name: "Sugar", choices: "" }, { name: "Ice", choices: "Yes, No" }, { name: "More", choices: "a" }]);
  assert.deepEqual(groups.map((g) => g.name), ["Size", "Ice"]);
});

test("cart lines carry the chosen options and their price", () => {
  const tea = { id: "t", name: "Tea", price: "2.00", options: sanitizeOptions([{ name: "Size", choices: "M, L +0.5" }, { name: "Sugar", choices: "100%, 50%" }]) };
  const cart = cleanCart({ "t~11": 2, "t~01": 1, "t~21": 1, t: 1, "t~1": 1 }, [tea]);
  assert.deepEqual(cart, { "t~11": 2, "t~01": 1 });
  const items = cartItems(cart, [tea]);
  assert.deepEqual(items.map((i) => [i.id, i.price, i.options]), [["t~11", "2.50", "L, 50%"], ["t~01", "2.00", "M, 50%"]]);
  assert.equal(itemsTotal(items), "7.00");
  assert.equal(itemLines(items.slice(0, 1), "USD"), "2 × Tea (L, 50%) — $5.00");
});

test("delivery zones, free delivery and promo codes", () => {
  const config = {
    deliveryZones: [{ name: "Phnom Penh", fee: "1.5" }, { name: "Pickup", fee: "0" }, { name: "", fee: "2" }],
    freeOver: "20",
    coupons: [{ code: " new 10 ", kind: "percent", value: "10", minTotal: "" }, { code: "BIG", kind: "amount", value: "5", minTotal: "30" }, { code: "BAD", kind: "percent", value: "0" }],
  };
  const zones = zonesOf(config);
  assert.deepEqual(zones, [{ name: "Phnom Penh", fee: 150 }, { name: "Pickup", fee: 0 }]);
  assert.deepEqual(couponsOf(config).map((c) => c.code), ["NEW10", "BIG"]);
  assert.equal(findCoupon(config, "new10")?.value, 10);
  assert.equal(findCoupon(config, "nope"), undefined);
  const items = [{ id: "a", name: "A", price: "10.00", qty: 1 }];
  assert.deepEqual(orderTotals(items, { zone: zones[0], freeOver: 2000, coupon: findCoupon(config, "NEW10") }), { subtotal: 1000, discount: 100, delivery: 150, total: 1050 });
  assert.deepEqual(orderTotals(items, { coupon: findCoupon(config, "BIG") }), { subtotal: 1000, discount: 0, delivery: 0, total: 1000 }, "under the minimum");
  const big = [{ id: "a", name: "A", price: "25.00", qty: 2 }];
  assert.deepEqual(orderTotals(big, { zone: zones[0], freeOver: 2000, coupon: findCoupon(config, "BIG") }), { subtotal: 5000, discount: 500, delivery: 0, total: 4500 });
});

test("categories keep the shop's order, with uncategorised products last", () => {
  assert.deepEqual(categoriesOf([{ category: "Drinks" }, { category: " Food " }, { category: "Drinks" }]), ["Drinks", "Food"]);
  assert.deepEqual(categoriesOf([{ category: "Drinks" }, { category: "" }]), ["Drinks", ""]);
  assert.deepEqual(categoriesOf([{ category: "" }, { category: null }]), []);
});

test("stock counts every line of a product", () => {
  const cart = { a: 1, "a~01": 2, ab: 5, "b~0": 1 };
  assert.equal(productQty(cart, "a"), 3);
  assert.deepEqual([...qtyByProduct([{ id: "a~01", qty: 2 }, { id: "a", qty: 1 }, { id: "b~0", qty: 4 }])], [["a", 3], ["b", 4]]);
});

test("choices typed in one box are split when they look like a list", () => {
  assert.deepEqual(splitChoiceLabels("S M L"), ["S", "M", "L"]);
  assert.deepEqual(splitChoiceLabels("S, M,L"), ["S", "M", "L"]);
  assert.deepEqual(splitChoiceLabels("100% 70% 50%"), ["100%", "70%", "50%"]);
  assert.deepEqual(splitChoiceLabels("38 39 40"), ["38", "39", "40"]);
  assert.deepEqual(splitChoiceLabels("Hot/Iced"), ["Hot", "Iced"]);
  assert.deepEqual(splitChoiceLabels("Light blue"), ["Light blue"]);
  assert.deepEqual(splitChoiceLabels("ធំ"), ["ធំ"]);
  assert.deepEqual(splitChoiceLabels("  "), []);
});

test("the product form reads a price per size", () => {
  // S 5000, M 7000, with the product's own price left at 6000: the cheapest size becomes the price.
  const r = optionsFromForm("6000", [{ name: "ទំហំ", rows: [{ label: "S", price: "5000" }, { label: "M", price: "៧០០០" }, { label: "L", price: "" }] }]);
  assert.ok(!("error" in r));
  assert.equal(r.price, "5000.00");
  assert.deepEqual(r.options[0].choices, [{ label: "S", extra: "0.00" }, { label: "M", extra: "2000.00" }, { label: "L", extra: "1000.00" }]);
  // Back into the form, then out again: the same.
  const form = optionsToForm(r.price, r.options);
  assert.deepEqual(form[0].rows.map((x) => x.price), ["5000", "7000", "6000"]);
  assert.deepEqual(optionsFromForm(r.price, form), r);
  // Shown to customers.
  const p = { price: r.price, options: r.options };
  assert.equal(priceLabel(p, "KHR", "ចាប់ពី {price}"), "ចាប់ពី 5,000៛");
  assert.deepEqual(optionLines(p, "KHR"), ["ទំហំ: S · 5,000៛, M · 7,000៛, L · 6,000៛"]);
});

test("the product form: no prices on choices, a second option with extras, and mistakes", () => {
  const r = optionsFromForm("2", [
    { name: "Size", rows: [{ label: "S M", price: "" }] },
    { name: "Topping", rows: [{ label: "Pearl", price: "+0.5" }, { label: "None", price: "" }] },
    { name: "", rows: [{ label: "", price: "" }] },
  ]);
  assert.ok(!("error" in r));
  assert.equal(r.price, "2.00");
  assert.deepEqual(r.options.map((o) => o.choices.map((c) => `${c.label}:${c.extra}`)), [["S:0.00", "M:0.00"], ["Pearl:0.50", "None:0.00"]]);
  assert.deepEqual(optionsToForm(r.price, r.options)[1].rows.map((x) => x.price), ["0.5", ""]);
  assert.equal(priceLabel(r, "USD", "from {price}"), "from $2.00");
  // The price as the option's name (what one owner did): refused with a hint.
  assert.deepEqual(optionsFromForm("5000", [{ name: "7000", rows: [{ label: "M", price: "" }] }]), { error: "optionName" });
  assert.deepEqual(optionsFromForm("5000", [{ name: "Size", rows: [{ label: "", price: "" }] }]), { error: "option" });
  assert.deepEqual(optionsFromForm("5000", [{ name: "Size", rows: [{ label: "M", price: "abc" }] }]), { error: "optionPrice" });
  // No product price: fine when every size has one, refused when one is missing.
  assert.equal((optionsFromForm("", [{ name: "Size", rows: [{ label: "S", price: "1.5" }, { label: "M", price: "2" }] }]) as { price: string }).price, "1.50");
  assert.deepEqual(optionsFromForm("", [{ name: "Size", rows: [{ label: "S", price: "1.5" }, { label: "M", price: "" }] }]), { error: "price" });
  assert.deepEqual(optionsFromForm("", []), { error: "price" });
});
