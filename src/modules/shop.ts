// Shop helpers without database or network access: money, prices, carts, order texts and the bot's own wording.
import type { Cart, OrderItem, OrderStatus } from "@/db/schema";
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

/** Keeps only products that still exist and quantities within limits. */
export function cleanCart(cart: Cart | null | undefined, productIds: Set<string>): Cart {
  const out: Cart = {};
  for (const [id, qty] of Object.entries(cart ?? {})) {
    const q = Math.min(MAX_QTY, Math.floor(Number(qty)));
    if (productIds.has(id) && q > 0 && Object.keys(out).length < MAX_CART_LINES) out[id] = q;
  }
  return out;
}

export const cartCount = (cart: Cart) => Object.values(cart).reduce((a, b) => a + b, 0);

export function cartItems(cart: Cart, products: { id: string; name: string; price: string }[]): OrderItem[] {
  return products.filter((p) => cart[p.id]).map((p) => ({ id: p.id, name: p.name, price: p.price, qty: cart[p.id] }));
}

export const itemsTotal = (items: OrderItem[]) => fromCents(items.reduce((sum, i) => sum + toCents(i.price) * i.qty, 0));

export const itemLines = (items: OrderItem[], currency: Currency) =>
  items.map((i) => `${i.qty} × ${i.name} — ${money(toCents(i.price) * i.qty / 100, currency)}`).join("\n");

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
    keyboardHint: "👇 Tap «🛍 Shop» below any time to see our products.",
    empty: "The shop has no products yet. Please check back soon!",
    addToCart: "🛒 Add to cart",
    added: "✅ Added to cart",
    cart: "🛒 Cart ({n})",
    cartTitle: "🛒 Your cart",
    cartEmpty: "Your cart is empty.",
    total: "Total",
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
      already: "This order was already updated.",
    },
  },
  km: {
    shopButton: "🛍 ហាង",
    keyboardHint: "👇 ចុច «🛍 ហាង» ខាងក្រោម ពេលណាក៏បាន ដើម្បីមើលផលិតផលរបស់យើង។",
    empty: "ហាងមិនទាន់មានផលិតផលនៅឡើយទេ។ សូមត្រឡប់មកវិញឆាប់ៗ!",
    addToCart: "🛒 ដាក់ក្នុងកន្ត្រក",
    added: "✅ បានដាក់ក្នុងកន្ត្រក",
    cart: "🛒 កន្ត្រក ({n})",
    cartTitle: "🛒 កន្ត្រករបស់អ្នក",
    cartEmpty: "កន្ត្រករបស់អ្នកទទេ។",
    total: "សរុប",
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
      already: "ការកម្ម៉ង់នេះត្រូវបានកែប្រែរួចហើយ។",
    },
  },
} as const;

/** Text the "🛍 Shop" keyboard button sends, in either language (the owner may switch languages later). */
export const SHOP_BUTTONS: string[] = [SHOP_TEXT.km.shopButton, SHOP_TEXT.en.shopButton];

export type ShopText = (typeof SHOP_TEXT)[ShopLang];
export const shopText = (lang: unknown): ShopText => SHOP_TEXT[lang === "en" ? "en" : "km"];
export const fill = (s: string, vars: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
