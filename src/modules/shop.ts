// Shop helpers without database or network access: money, prices, carts, order texts and the bot's own wording.
import type { Cart, OrderExtras, OrderItem, OrderStatus, ProductOption } from "@/db/schema";
import { toAsciiDigits } from "./lead";

export type Currency = "USD" | "KHR";
export type ShopLang = "km" | "en";

export const MAX_PRODUCTS = 50;
export const MAX_CART_LINES = 20;
export const MAX_QTY = 99;

export const toCents = (price: string | number) => Math.round(Number(price) * 100);
export const fromCents = (cents: number) => (cents / 100).toFixed(2);

/** "$2.50" or "10,000៛". Riel has no cents. */
export function money(price: string | number, currency: Currency): string {
  const n = Number(price);
  if (currency === "KHR") return `${Math.round(n).toLocaleString("en-US")}៛`;
  return `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** Reads a price typed by the owner ("2.5", "$2.50", "10,000៛", Khmer digits) into "2.50". Null when not a valid price. */
export function parsePrice(input: string): string | null {
  const s = toAsciiDigits(String(input ?? ""))
    .replace(/[\s$៛,]|usd|khr|riel/gi, "")
    .trim();
  if (!/^\d{1,9}(\.\d{1,2})?$/.test(s)) return null;
  const n = Number(s);
  return n > 0 ? n.toFixed(2) : null;
}

/* ---------- Product options (size, colour, sugar…) ---------- */

export const MAX_OPTION_GROUPS = 2;
export const MAX_CHOICES = 10;

/** Reads "S, M, L +1, XL +$2" (Khmer digits too) into choices; an extra after "+" is added to the price. */
export function parseChoices(text: string): ProductOption["choices"] {
  return String(text ?? "")
    .split(/[,،\n]/)
    .map((part) => {
      const m = /^(.*?)\s*\+\s*([$៛]?\s*[\d០-៩.,]+\s*[$៛]?)\s*$/.exec(part.trim());
      const label = (m ? m[1] : part).trim().slice(0, 24);
      const extra = m ? parseAmount(m[2]) : "0.00";
      return { label, extra: extra ?? "0.00" };
    })
    .filter((c) => c.label)
    .slice(0, MAX_CHOICES);
}

/** The choices back as the owner types them: "S, M, L +1". */
export const choicesText = (choices: ProductOption["choices"]) =>
  choices.map((c) => (Number(c.extra) > 0 ? `${c.label} +${Number(c.extra)}` : c.label)).join(", ");

/**
 * Splits what the owner typed into choice labels: "S, M, L", "S/M/L", or "S M L" when every word is short, like a
 * size or a percentage ("100% 50%"). Longer words separated by spaces ("Light blue") stay one choice.
 */
export function splitChoiceLabels(text: string): string[] {
  const s = String(text ?? "").trim();
  let parts = s.split(/[,،;|/\n]+/);
  if (parts.length === 1) {
    const words = s.split(/\s+/);
    if (words.length > 1 && words.every((w) => /^[A-Za-z0-9០-៩.%]{1,4}$/.test(w))) parts = words;
  }
  return parts.map((x) => x.trim().slice(0, 24)).filter(Boolean);
}

type Priced = { price: string; options?: ProductOption[] | null };
const minExtra = (g: ProductOption) => Math.min(...g.choices.map((c) => toCents(c.extra)));

/** Whether some choice changes the price (then the product sells "from" its lowest price). */
export const hasPricedChoices = (p: Priced) => (p.options ?? []).some((g) => g.choices.some((c) => toCents(c.extra) > 0));

/** The lowest price a product sells for: its price with the cheapest choice of each option. */
export const lowestPrice = (p: Priced) => fromCents(toCents(p.price) + (p.options ?? []).reduce((sum, g) => sum + minExtra(g), 0));

/** "5,000៛", or "from 5,000៛" when choices change the price. */
export const priceLabel = (p: Priced, cur: Currency, from: string) =>
  hasPricedChoices(p) ? fill(from, { price: money(lowestPrice(p), cur) }) : money(p.price, cur);

/**
 * A choice as a customer sees it. In the first option the full price is shown ("M · 7,000៛") when its choices differ
 * in price; in a later one only what it adds ("Large +500៛").
 */
export function choiceLabel(p: Priced, group: number, choice: ProductOption["choices"][number], cur: Currency) {
  const groups = p.options ?? [];
  if (group === 0 && groups[0]?.choices.some((c) => toCents(c.extra) > 0)) {
    const rest = groups.slice(1).reduce((sum, g) => sum + minExtra(g), 0);
    return `${choice.label} · ${money(fromCents(toCents(p.price) + toCents(choice.extra) + rest), cur)}`;
  }
  return toCents(choice.extra) > 0 ? `${choice.label} +${money(choice.extra, cur)}` : choice.label;
}

/** One line per option, for the product card and the owner's list: "Size: S · 5,000៛, M · 7,000៛". */
export const optionLines = (p: Priced, cur: Currency) =>
  (p.options ?? []).map((g, i) => `${g.name}: ${g.choices.map((c) => choiceLabel(p, i, c, cur)).join(", ")}`);

/** An option as the product form edits it: rows of a choice and a price. */
export type OptionForm = { name: string; rows: { label: string; price: string }[] };
export type OptionFormError = "price" | "option" | "optionName" | "optionPrice";

const plain = (amount: string) => String(Number(amount));

/**
 * Reads the product form into a price and options. In the first option each row may carry the choice's full price
 * (blank: the product's price); the product's price becomes the cheapest of them and the others become extras. In a
 * later option a row's price is what it adds. "S M L" typed in one row becomes three choices.
 */
export function optionsFromForm(price: string, groups: OptionForm[]): { price: string; options: ProductOption[] } | { error: OptionFormError } {
  const kept: { name: string; rows: { label: string; amount: string | null }[] }[] = [];
  for (const g of groups.slice(0, MAX_OPTION_GROUPS)) {
    const seen = new Set<string>();
    const rows = g.rows
      .flatMap((r) => splitChoiceLabels(r.label).map((label) => ({ label, price: r.price.trim().replace(/^\+/, "") })))
      .filter((r) => !seen.has(r.label.toLowerCase()) && seen.add(r.label.toLowerCase()))
      .slice(0, MAX_CHOICES);
    const name = g.name.trim().slice(0, 24);
    if (!name && !rows.length) continue;
    if (!name || !rows.length) return { error: "option" };
    if (parseAmount(name) !== null) return { error: "optionName" };
    const parsed = rows.map((r) => ({ label: r.label, amount: r.price ? parseAmount(r.price) : null }));
    if (rows.some((r, i) => r.price && parsed[i].amount === null)) return { error: "optionPrice" };
    kept.push({ name, rows: parsed });
  }
  const typed = parsePrice(price);
  let base = typed === null ? null : toCents(typed);
  const options: ProductOption[] = kept.map((g, i) => {
    if (i > 0 || !g.rows.some((r) => r.amount !== null)) return { name: g.name, choices: g.rows.map((r) => ({ label: r.label, extra: r.amount && i > 0 ? r.amount : "0.00" })) };
    const full = g.rows.map((r) => (r.amount !== null ? toCents(r.amount) : base));
    if (full.some((c) => c === null || c <= 0)) return { name: "", choices: [] };
    base = Math.min(...(full as number[]));
    return { name: g.name, choices: g.rows.map((r, k) => ({ label: r.label, extra: fromCents(full[k]! - base!) })) };
  });
  if (base === null || base <= 0 || options.some((o) => !o.name)) return { error: "price" };
  return { price: fromCents(base), options };
}

/** A product's options back into form rows: full prices in the first option when they differ, extras in later ones. */
export function optionsToForm(price: string, options: ProductOption[]): OptionForm[] {
  return options.map((g, i) => {
    const priced = i === 0 && g.choices.some((c) => toCents(c.extra) > 0);
    return {
      name: g.name,
      rows: g.choices.map((c) => ({
        label: c.label,
        price: priced ? plain(fromCents(toCents(price) + toCents(c.extra))) : i > 0 && toCents(c.extra) > 0 ? plain(c.extra) : "",
      })),
    };
  });
}

/** Option groups sent from the browser ({ name, choices: "S, M, L +1" }), cleaned. Groups without a name or choices are dropped. */
export function sanitizeOptions(raw: unknown): ProductOption[] {
  return (Array.isArray(raw) ? raw : [])
    .map((g) => {
      const o = (g && typeof g === "object" ? g : {}) as { name?: unknown; choices?: unknown };
      const choices = Array.isArray(o.choices)
        ? (o.choices as { label?: unknown; extra?: unknown }[]).map((c) => ({ label: String(c?.label ?? "").trim().slice(0, 24), extra: parseAmount(String(c?.extra ?? "0")) ?? "0.00" })).filter((c) => c.label).slice(0, MAX_CHOICES)
        : parseChoices(String(o.choices ?? ""));
      return { name: String(o.name ?? "").trim().slice(0, 24), choices };
    })
    .filter((g) => g.name && g.choices.length)
    .slice(0, MAX_OPTION_GROUPS);
}

/** What the cart needs to know about a product. */
export type CartProduct = { id: string; name: string; price: string; options?: ProductOption[] | null };

/** A cart line: the product id, then "~" and one digit per option group for the chosen choices. */
export const lineKey = (productId: string, sel = "") => (sel ? `${productId}~${sel}` : productId);

/** The product, unit price (in cents) and chosen labels of a cart line, or null when it no longer matches the product. */
export function resolveLine(key: string, byId: Map<string, CartProduct>) {
  const [id, sel = ""] = key.split("~");
  const product = byId.get(id);
  if (!product) return null;
  const groups = product.options ?? [];
  if (sel.length !== groups.length || !/^\d*$/.test(sel)) return null;
  let cents = toCents(product.price);
  const labels: string[] = [];
  for (let g = 0; g < groups.length; g++) {
    const choice = groups[g].choices[Number(sel[g])];
    if (!choice) return null;
    cents += toCents(choice.extra);
    labels.push(choice.label);
  }
  return { product, cents, options: labels.join(", ") };
}

/** Keeps only lines that still match a product (and its options) and quantities within limits. */
export function cleanCart(cart: Cart | null | undefined, products: CartProduct[]): Cart {
  const byId = new Map(products.map((p) => [p.id, p]));
  const out: Cart = {};
  for (const [key, qty] of Object.entries(cart ?? {})) {
    const q = Math.min(MAX_QTY, Math.floor(Number(qty)));
    if (q > 0 && resolveLine(key, byId) && Object.keys(out).length < MAX_CART_LINES) out[key] = q;
  }
  return out;
}

export const cartCount = (cart: Cart) => Object.values(cart).reduce((a, b) => a + b, 0);

/** How many of a product are in the cart, over all its lines (options). */
export const productQty = (cart: Cart, productId: string) =>
  Object.entries(cart).reduce((n, [key, q]) => (key === productId || key.startsWith(productId + "~") ? n + q : n), 0);

/** Quantity per product of order items (whose ids are cart lines). */
export function qtyByProduct(items: { id: string; qty: number }[]) {
  const out = new Map<string, number>();
  for (const i of items) {
    const id = i.id.split("~")[0];
    out.set(id, (out.get(id) ?? 0) + i.qty);
  }
  return out;
}

/** The shop's categories in the order of their first product. "" (products without one) comes last, only when others exist. */
export function categoriesOf(products: { category?: string | null }[]): string[] {
  const named = [...new Set(products.map((p) => (p.category ?? "").trim()).filter(Boolean))];
  if (named.length && products.some((p) => !(p.category ?? "").trim())) named.push("");
  return named;
}

/** The cart's lines in the shop's product order. Each item's id is its cart line. */
export function cartItems(cart: Cart, products: CartProduct[]): OrderItem[] {
  const byId = new Map(products.map((p) => [p.id, p]));
  const order = new Map(products.map((p, i) => [p.id, i]));
  return Object.keys(cart)
    .map((key) => ({ key, line: resolveLine(key, byId) }))
    .filter((x) => x.line && cart[x.key] > 0)
    .sort((a, b) => order.get(a.line!.product.id)! - order.get(b.line!.product.id)!)
    .map(({ key, line }) => ({ id: key, name: line!.product.name, price: fromCents(line!.cents), qty: cart[key], ...(line!.options ? { options: line!.options } : {}) }));
}

export const itemsTotal = (items: OrderItem[]) => fromCents(items.reduce((sum, i) => sum + toCents(i.price) * i.qty, 0));

export const itemName = (i: OrderItem) => (i.options ? `${i.name} (${i.options})` : i.name);

export const itemLines = (items: OrderItem[], currency: Currency) =>
  items.map((i) => `${i.qty} × ${itemName(i)} — ${money(toCents(i.price) * i.qty / 100, currency)}`).join("\n");

/* ---------- Delivery and promo codes ---------- */

/** Like parsePrice, but 0 is allowed ("free"). */
export function parseAmount(input: string): string | null {
  const s = toAsciiDigits(String(input ?? "")).replace(/[\s$៛,]|usd|khr|riel/gi, "").trim();
  return /^\d{1,9}(\.\d{1,2})?$/.test(s) ? Number(s).toFixed(2) : null;
}

export type Zone = { name: string; fee: number };
/** Delivery areas set in the shop's settings, with fees in cents. */
export function zonesOf(config: Record<string, unknown>): Zone[] {
  const list = Array.isArray(config.deliveryZones) ? (config.deliveryZones as { name?: unknown; fee?: unknown }[]) : [];
  return list
    .map((z) => ({ name: String(z?.name ?? "").trim(), fee: parseAmount(String(z?.fee ?? "")) }))
    .filter((z): z is { name: string; fee: string } => !!z.name && z.fee !== null)
    .map((z) => ({ name: z.name, fee: toCents(z.fee) }));
}
/** The order total (in cents) from which delivery is free, or null. */
export const freeOverOf = (config: Record<string, unknown>) => {
  const v = parseAmount(String(config.freeOver ?? ""));
  return v && Number(v) > 0 ? toCents(v) : null;
};

export type Coupon = { code: string; kind: "percent" | "amount"; value: number; minTotal: number };
export const normCode = (s: string) => toAsciiDigits(String(s ?? "")).replace(/\s+/g, "").toUpperCase().slice(0, 32);
/** Promo codes set in the shop's settings. value: percent (1–100) or an amount in cents; minTotal in cents. */
export function couponsOf(config: Record<string, unknown>): Coupon[] {
  const list = Array.isArray(config.coupons) ? (config.coupons as Record<string, unknown>[]) : [];
  const out: Coupon[] = [];
  for (const c of list) {
    const code = normCode(String(c?.code ?? ""));
    const kind = c?.kind === "amount" ? "amount" : "percent";
    const v = parseAmount(String(c?.value ?? ""));
    if (!code || !v || Number(v) <= 0) continue;
    const value = kind === "percent" ? Math.min(100, Number(v)) : toCents(v);
    out.push({ code, kind, value, minTotal: toCents(parseAmount(String(c?.minTotal ?? "")) ?? "0") });
  }
  return out;
}
export const findCoupon = (config: Record<string, unknown>, code: string | null | undefined) =>
  code ? couponsOf(config).find((c) => c.code === normCode(code)) : undefined;

/** The discount a code gives on a subtotal (cents); 0 when the subtotal is under the code's minimum. */
export function discountCents(coupon: Coupon | undefined, subtotal: number): number {
  if (!coupon || subtotal < coupon.minTotal) return 0;
  const d = coupon.kind === "percent" ? Math.round((subtotal * coupon.value) / 100) : coupon.value;
  return Math.min(subtotal, d);
}

/** Subtotal, delivery fee, discount and total of a cart, in cents. */
export function orderTotals(items: OrderItem[], opts: { zone?: Zone; freeOver?: number | null; coupon?: Coupon }) {
  const subtotal = toCents(itemsTotal(items));
  const discount = discountCents(opts.coupon, subtotal);
  const delivery = opts.zone ? (opts.freeOver != null && subtotal - discount >= opts.freeOver ? 0 : opts.zone.fee) : 0;
  return { subtotal, discount, delivery, total: subtotal - discount + delivery };
}

/** The lines under the items: subtotal, discount and delivery (only those that apply), then the total. */
export function totalLines(t: ReturnType<typeof orderTotals>, L: ShopText, cur: Currency, info: { zone?: string; code?: string }) {
  const lines: string[] = [];
  if (t.discount || info.zone) lines.push(`${L.subtotal}: ${money(fromCents(t.subtotal), cur)}`);
  if (t.discount) lines.push(`🏷 ${L.discount} (${info.code}): −${money(fromCents(t.discount), cur)}`);
  if (info.zone) lines.push(`🚚 ${L.delivery} (${info.zone}): ${t.delivery ? money(fromCents(t.delivery), cur) : L.free}`);
  lines.push(`${L.total}: ${money(fromCents(t.total), cur)}`);
  return lines.join("\n");
}

/** The total lines of a saved order. */
export function orderTotalLines(o: { total: string; extras?: OrderExtras | null }, L: ShopText, cur: Currency) {
  const x = o.extras;
  if (!x) return `${L.total}: ${money(o.total, cur)}`;
  const t = { subtotal: toCents(x.subtotal), discount: x.discount ? toCents(x.discount.amount) : 0, delivery: x.delivery ? toCents(x.delivery.fee) : 0, total: toCents(o.total) };
  return totalLines(t, L, cur, { zone: x.delivery?.zone, code: x.discount?.code });
}

/** What the owner can do next with an order in each status (Telegram buttons and dashboard). */
export function nextActions(status: OrderStatus): ("confirm" | "done" | "cancel")[] {
  switch (status) {
    case "new":
    case "awaiting_payment":
    case "verifying":
      return ["confirm", "cancel"];
    case "confirmed":
      return ["done", "cancel"];
    default:
      return [];
  }
}
export const ACTION_STATUS = { confirm: "confirmed", done: "done", cancel: "cancelled" } as const;

/** The bot's own wording, in the language the owner chose for the shop. Owner-facing texts are here too. */
export const SHOP_TEXT = {
  en: {
    shopButton: "🛍 Shop",
    openApp: "🛍 Open the shop",
    appCartSent: "🛒 Your cart from the shop. Check it, then tap “✅ Checkout” to finish.",
    app: {
      search: "Search products",
      all: "All",
      add: "Add",
      soldOut: "Sold out",
      left: "{n} left",
      choose: "Choose {name}",
      addToCart: "Add to cart · {price}",
      cart: "Cart",
      items: "{n} items",
      total: "Total",
      checkout: "Continue to order · {total}",
      sending: "Sending…",
      empty: "No products yet.",
      noMatch: "No products match.",
      cartEmpty: "Your cart is empty.",
      outside: "Open this shop in Telegram to order.",
      openTelegram: "Open in Telegram",
      failed: "Could not send. Please try again.",
      remove: "Remove",
    },
    keyboardHint: "👇 Tap «🛍 Shop» below any time to see our products.",
    empty: "The shop has no products yet. Please check back soon!",
    categories: "📂 Pick a category:",
    backCategories: "⬅️ Categories",
    other: "Other",
    soldOut: "😔 Sold out",
    soldOutTag: "sold out",
    onlyLeft: "Only {n} left",
    stockChanged: "😔 Sorry, only {n} × {name} left. Please change your cart and check out again.",
    addToCart: "🛒 Add to cart",
    added: "✅ Added to cart",
    cart: "🛒 Cart ({n})",
    cartTitle: "🛒 Your cart",
    cartEmpty: "Your cart is empty.",
    total: "Total",
    subtotal: "Subtotal",
    discount: "Discount",
    delivery: "Delivery",
    free: "Free",
    choose: "👇 Choose {name}:",
    picked: "✅ {choices} · 👇 {name}:",
    from: "from {price}",
    addedItem: "✅ Added {item} · tap to see cart",
    options: "Options",
    promo: "🏷 Promo code",
    removePromo: "✖️ Remove code {code}",
    askPromo: "🏷 Type your promo code:",
    promoApplied: "✅ Code {code} applied: −{amount}",
    promoMin: "ℹ️ Code {code} works on orders of {min} or more. Add a little more to your cart to use it.",
    promoBad: "❌ Sorry, this code is not valid.",
    askZone: "🚚 Where should we deliver?",
    freeOver: "🎁 Free delivery for orders of {min} or more",
    checkout: "✅ Checkout · {total}",
    clear: "🗑 Empty cart",
    menu: "⬅️ Products",
    unavailable: "This product is no longer available.",
    askPhone: "📱 Please share your phone number so we can contact you about your order.",
    phoneButton: "📱 Share my phone number",
    badPhone: "That doesn't look like a phone number. Please try again or use the button below.",
    askAddress: "📍 Where should we deliver? Type the address, or share your location.",
    locationButton: "📍 Share my location",
    summary: "🧾 Your order",
    phone: "Phone",
    address: "Address",
    askPay: "How would you like to pay?",
    payKhqr: "🏦 KHQR (bank app)",
    payCod: "💵 Cash on delivery",
    khqrCaption: "Order #{n} · {total}\n\nScan this QR with your bank app (ABA, ACLEDA, Wing…) and pay {total}. Then send a screenshot of the payment here 📸",
    noQr: "Sorry, online payment is not available right now. Please contact us.",
    askReceipt: "📸 Please send a screenshot (photo) of your payment for order #{n}. Type /cancel if you want to pay later.",
    receiptThanks: "🙏 Thank you! We received your payment screenshot for order #{n} and will confirm it shortly.",
    codPlaced: "✅ Order #{n} received! Total {total}, paid on delivery. We'll contact you soon 🙏",
    cancelledCheckout: "OK, checkout stopped. Your cart is still saved: type /{cmd} to continue.",
    toCustomer: {
      confirmedKhqr: "✅ Payment received for order #{n}. Thank you! We're preparing your order.",
      confirmedCod: "✅ Order #{n} confirmed. We're preparing it!",
      done: "📦 Order #{n} is complete. Thank you for shopping with us! 🙏",
      cancelled: "❌ Order #{n} was cancelled. Please contact us if you have any questions.",
    },
    owner: {
      newOrder: "🛒 New order #{n}",
      receipt: "🧾 Payment screenshot for order #{n} ({total})",
      pay: { khqr: "🏦 KHQR", cod: "💵 Cash on delivery" },
      status: {
        new: "🆕 New",
        awaiting_payment: "⏳ Waiting for payment",
        verifying: "🧾 Screenshot sent, please check your bank",
        confirmed: "✅ Confirmed",
        done: "📦 Completed",
        cancelled: "❌ Cancelled",
      },
      actions: { confirmKhqr: "✅ Payment received", confirmCod: "✅ Confirm", done: "📦 Completed", cancel: "❌ Cancel" },
      updated: "Order #{n}: {status}",
      soldOut: "⚠️ {name} is now sold out. Add stock on the Shop page when you have more.",
      already: "This order was already updated.",
    },
  },
  km: {
    shopButton: "🛍 ហាង",
    openApp: "🛍 បើកហាង",
    appCartSent: "🛒 កន្ត្រករបស់អ្នកពីហាង។ សូមពិនិត្យ រួចចុច «✅ បញ្ជាទិញ» ដើម្បីបញ្ចប់។",
    app: {
      search: "ស្វែងរកផលិតផល",
      all: "ទាំងអស់",
      add: "ដាក់",
      soldOut: "អស់ស្តុក",
      left: "នៅសល់ {n}",
      choose: "ជ្រើស {name}",
      addToCart: "ដាក់ក្នុងកន្ត្រក · {price}",
      cart: "កន្ត្រក",
      items: "{n} មុខ",
      total: "សរុប",
      checkout: "បន្តកម្ម៉ង់ · {total}",
      sending: "កំពុងផ្ញើ…",
      empty: "មិនទាន់មានផលិតផលទេ។",
      noMatch: "រកមិនឃើញផលិតផលទេ។",
      cartEmpty: "កន្ត្រកនៅទទេ។",
      outside: "សូមបើកហាងនេះក្នុង Telegram ដើម្បីកម្ម៉ង់។",
      openTelegram: "បើកក្នុង Telegram",
      failed: "ផ្ញើមិនបានទេ។ សូមព្យាយាមម្តងទៀត។",
      remove: "ដកចេញ",
    },
    keyboardHint: "👇 ចុច «🛍 ហាង» ខាងក្រោម ពេលណាក៏បាន ដើម្បីមើលផលិតផលរបស់យើង។",
    empty: "ហាងមិនទាន់មានផលិតផលនៅឡើយទេ។ សូមត្រឡប់មកវិញឆាប់ៗ!",
    categories: "📂 ជ្រើសប្រភេទទំនិញ៖",
    backCategories: "⬅️ ប្រភេទ",
    other: "ផ្សេងៗ",
    soldOut: "😔 អស់ស្តុក",
    soldOutTag: "អស់ស្តុក",
    onlyLeft: "សល់តែ {n} ទៀតប៉ុណ្ណោះ",
    stockChanged: "😔 សូមទោស {name} សល់តែ {n} ទៀតប៉ុណ្ណោះ។ សូមកែកន្ត្រក ហើយបញ្ជាទិញម្តងទៀត។",
    addToCart: "🛒 ដាក់ក្នុងកន្ត្រក",
    added: "✅ បានដាក់ក្នុងកន្ត្រក",
    cart: "🛒 កន្ត្រក ({n})",
    cartTitle: "🛒 កន្ត្រករបស់អ្នក",
    cartEmpty: "កន្ត្រករបស់អ្នកទទេ។",
    total: "សរុប",
    subtotal: "សរុបទំនិញ",
    discount: "បញ្ចុះតម្លៃ",
    delivery: "ដឹកជញ្ជូន",
    free: "ឥតគិតថ្លៃ",
    choose: "👇 ជ្រើស{name}៖",
    picked: "✅ {choices} · 👇 {name}៖",
    from: "ចាប់ពី {price}",
    addedItem: "✅ បានដាក់ {item} · ចុចមើលកន្ត្រក",
    options: "ជម្រើស",
    promo: "🏷 កូដបញ្ចុះតម្លៃ",
    removePromo: "✖️ ដកកូដ {code}",
    askPromo: "🏷 វាយកូដបញ្ចុះតម្លៃរបស់អ្នក៖",
    promoApplied: "✅ បានប្រើកូដ {code}៖ −{amount}",
    promoMin: "ℹ️ កូដ {code} ប្រើបានពេលទិញចាប់ពី {min} ឡើងទៅ។ បន្ថែមទំនិញបន្តិចទៀតដើម្បីប្រើវា។",
    promoBad: "❌ សូមទោស កូដនេះមិនត្រឹមត្រូវទេ។",
    askZone: "🚚 តើត្រូវដឹកទៅតំបន់ណា?",
    freeOver: "🎁 ដឹកឥតគិតថ្លៃ ពេលទិញចាប់ពី {min} ឡើងទៅ",
    checkout: "✅ បញ្ជាទិញ · {total}",
    clear: "🗑 សម្អាតកន្ត្រក",
    menu: "⬅️ ផលិតផល",
    unavailable: "ផលិតផលនេះលែងមានហើយ។",
    askPhone: "📱 សូមចែករំលែកលេខទូរស័ព្ទរបស់អ្នក ដើម្បីយើងទាក់ទងអំពីការកម្ម៉ង់។",
    phoneButton: "📱 ចែករំលែកលេខទូរស័ព្ទរបស់ខ្ញុំ",
    badPhone: "នេះមិនមែនជាលេខទូរស័ព្ទទេ។ សូមព្យាយាមម្តងទៀត ឬប្រើប៊ូតុងខាងក្រោម។",
    askAddress: "📍 តើត្រូវដឹកជញ្ជូនទៅណា? វាយអាសយដ្ឋាន ឬចែករំលែកទីតាំងរបស់អ្នក។",
    locationButton: "📍 ចែករំលែកទីតាំងរបស់ខ្ញុំ",
    summary: "🧾 ការកម្ម៉ង់របស់អ្នក",
    phone: "ទូរស័ព្ទ",
    address: "អាសយដ្ឋាន",
    askPay: "តើអ្នកចង់បង់ប្រាក់ដោយរបៀបណា?",
    payKhqr: "🏦 KHQR (កម្មវិធីធនាគារ)",
    payCod: "💵 បង់ពេលទទួលទំនិញ",
    khqrCaption: "ការកម្ម៉ង់ #{n} · {total}\n\nស្កេន QR នេះជាមួយកម្មវិធីធនាគាររបស់អ្នក (ABA, ACLEDA, Wing…) ហើយបង់ {total}។ បន្ទាប់មក ផ្ញើរូបថតអេក្រង់នៃការបង់ប្រាក់មកទីនេះ 📸",
    noQr: "សូមទោស ការបង់ប្រាក់តាម QR មិនទាន់អាចប្រើបានទេ។ សូមទាក់ទងមកយើង។",
    askReceipt: "📸 សូមផ្ញើរូបថតអេក្រង់ (រូបភាព) នៃការបង់ប្រាក់សម្រាប់ការកម្ម៉ង់ #{n}។ វាយ /cancel បើចង់បង់ពេលក្រោយ។",
    receiptThanks: "🙏 អរគុណ! យើងបានទទួលរូបថតការបង់ប្រាក់សម្រាប់ការកម្ម៉ង់ #{n} ហើយនឹងបញ្ជាក់ឆាប់ៗ។",
    codPlaced: "✅ បានទទួលការកម្ម៉ង់ #{n}! សរុប {total} បង់ពេលទទួលទំនិញ។ យើងនឹងទាក់ទងអ្នកឆាប់ៗ 🙏",
    cancelledCheckout: "មិនអីទេ ការបញ្ជាទិញត្រូវបានបញ្ឈប់។ កន្ត្រករបស់អ្នកនៅដដែល៖ វាយ /{cmd} ដើម្បីបន្ត។",
    toCustomer: {
      confirmedKhqr: "✅ បានទទួលប្រាក់សម្រាប់ការកម្ម៉ង់ #{n}។ អរគុណ! យើងកំពុងរៀបចំការកម្ម៉ង់របស់អ្នក។",
      confirmedCod: "✅ ការកម្ម៉ង់ #{n} ត្រូវបានបញ្ជាក់។ យើងកំពុងរៀបចំ!",
      done: "📦 ការកម្ម៉ង់ #{n} បានបញ្ចប់។ អរគុណដែលបានទិញជាមួយយើង! 🙏",
      cancelled: "❌ ការកម្ម៉ង់ #{n} ត្រូវបានលុបចោល។ សូមទាក់ទងមកយើងបើមានសំណួរ។",
    },
    owner: {
      newOrder: "🛒 ការកម្ម៉ង់ថ្មី #{n}",
      receipt: "🧾 រូបថតការបង់ប្រាក់សម្រាប់ការកម្ម៉ង់ #{n} ({total})",
      pay: { khqr: "🏦 KHQR", cod: "💵 បង់ពេលទទួលទំនិញ" },
      status: {
        new: "🆕 ថ្មី",
        awaiting_payment: "⏳ កំពុងរង់ចាំការបង់ប្រាក់",
        verifying: "🧾 បានផ្ញើរូបថត សូមពិនិត្យគណនីធនាគាររបស់អ្នក",
        confirmed: "✅ បានបញ្ជាក់",
        done: "📦 បានបញ្ចប់",
        cancelled: "❌ បានលុបចោល",
      },
      actions: { confirmKhqr: "✅ បានទទួលប្រាក់", confirmCod: "✅ បញ្ជាក់", done: "📦 បានបញ្ចប់", cancel: "❌ លុបចោល" },
      updated: "ការកម្ម៉ង់ #{n}៖ {status}",
      soldOut: "⚠️ {name} អស់ស្តុកហើយ។ បន្ថែមស្តុកនៅទំព័រ ហាង ពេលអ្នកមានទំនិញថ្មី។",
      already: "ការកម្ម៉ង់នេះត្រូវបានកែប្រែរួចហើយ។",
    },
  },
} as const;

/** Text the "🛍 Shop" keyboard button sends, in either language (the owner may switch languages later). */
export const SHOP_BUTTONS: string[] = [SHOP_TEXT.km.shopButton, SHOP_TEXT.en.shopButton];

export type ShopText = (typeof SHOP_TEXT)[ShopLang];
export const shopText = (lang: unknown): ShopText => SHOP_TEXT[lang === "en" ? "en" : "km"];
export const fill = (s: string, vars: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
