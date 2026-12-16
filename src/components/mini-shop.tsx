"use client";
/* eslint-disable @next/next/no-img-element -- product photos come from /api/img and are already resized */
import { Loader2, Minus, Plus, Search, ShoppingBag, X } from "lucide-react";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import type { Cart, ProductOption } from "@/db/schema";
import { cartCount, categoriesOf, choiceLabel, fill, fromCents, lineKey, MAX_CART_LINES, MAX_QTY, money, priceLabel, productQty, toCents, type Currency, type ShopText } from "@/modules/shop";

type Product = { id: string; name: string; description: string; price: string; options: ProductOption[]; category: string; stock: number | null; imageId: string | null };

type TgWebApp = {
  initData: string;
  ready: () => void;
  expand: () => void;
  close: () => void;
  HapticFeedback?: { impactOccurred: (s: "light" | "medium") => void; notificationOccurred: (s: "success" | "error") => void };
};
const webApp = (): TgWebApp | undefined => (typeof window === "undefined" ? undefined : (window as unknown as { Telegram?: { WebApp?: TgWebApp } }).Telegram?.WebApp);

/** The price of one unit of a cart line: the product price plus the extras of its choices. */
function unitCents(p: Product, sel: string) {
  return toCents(p.price) + [...sel].reduce((sum, d, g) => sum + toCents(p.options[g]?.choices[Number(d)]?.extra ?? "0"), 0);
}
const selLabel = (p: Product, sel: string) => [...sel].map((d, g) => p.options[g]?.choices[Number(d)]?.label ?? "").join(", ");

function MiniShop({ botId, name, username, intro, currency, lang, L, products }: { botId: string; name: string; username: string; intro: string; currency: Currency; lang: "km" | "en"; L: ShopText; products: Product[] }) {
  const A = L.app;
  const storeKey = `khgram-cart-${botId}`;
  // Runs in the browser only (see MiniShopApp), so the saved cart and Telegram can be read right away.
  const [cart, setCart] = useState<Cart>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storeKey) ?? "{}") as Cart;
      const ids = new Set(products.map((p) => p.id));
      return Object.fromEntries(Object.entries(saved).filter(([k, q]) => ids.has(k.split("~")[0]) && q > 0));
    } catch {
      return {};
    }
  });
  const [inTelegram] = useState(() => !!webApp()?.initData);
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState<string | null>(null);
  const [open, setOpen] = useState<Product | null>(null);
  const [sel, setSel] = useState("");
  const [qty, setQty] = useState(1);
  const [showCart, setShowCart] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    webApp()?.ready();
    webApp()?.expand();
  }, []);
  useEffect(() => {
    try {
      localStorage.setItem(storeKey, JSON.stringify(cart));
    } catch {}
  }, [cart, storeKey]);

  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const cats = useMemo(() => categoriesOf(products), [products]);
  const shown = products.filter((p) => (cat === null || p.category.trim() === cat) && (!query.trim() || `${p.name} ${p.description}`.toLowerCase().includes(query.trim().toLowerCase())));
  const lines = Object.entries(cart).flatMap(([key, q]) => {
    const [id, s = ""] = key.split("~");
    const p = byId.get(id);
    return p ? [{ key, p, sel: s, qty: q, cents: unitCents(p, s) }] : [];
  });
  const totalCents = lines.reduce((sum, l) => sum + l.cents * l.qty, 0);
  const count = cartCount(cart);
  const fmt = (cents: number) => money(fromCents(cents), currency);

  /** How many more of a product fit its stock and the quantity limit. */
  const room = (p: Product) => (p.stock === null ? MAX_QTY : Math.max(0, p.stock - productQty(cart, p.id)));

  const addLine = (p: Product, s: string, n: number) => {
    const key = lineKey(p.id, s);
    const take = Math.min(n, room(p), MAX_QTY - (cart[key] ?? 0));
    if (take <= 0 || (!(key in cart) && Object.keys(cart).length >= MAX_CART_LINES)) return false;
    setCart((c) => ({ ...c, [key]: (c[key] ?? 0) + take }));
    webApp()?.HapticFeedback?.impactOccurred("light");
    return true;
  };
  const changeLine = (key: string, d: number) => {
    const p = byId.get(key.split("~")[0]);
    if (!p) return;
    if (d > 0) addLine(p, key.split("~")[1] ?? "", d);
    else
      setCart((c) => {
        const next = { ...c, [key]: (c[key] ?? 0) + d };
        if (next[key] <= 0) delete next[key];
        return next;
      });
  };

  const openProduct = (p: Product) => {
    setOpen(p);
    setSel(p.options.map(() => "0").join(""));
    setQty(1);
  };

  const send = async () => {
    const tg = webApp();
    if (!tg?.initData) return;
    setSending(true);
    setError("");
    try {
      const r = await fetch(`/api/shop/${botId}/cart`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ initData: tg.initData, cart }) });
      if (!r.ok) throw new Error(String(r.status));
      tg.HapticFeedback?.notificationOccurred("success");
      setCart({});
      localStorage.removeItem(storeKey);
      tg.close();
    } catch {
      tg.HapticFeedback?.notificationOccurred("error");
      setError(A.failed);
    } finally {
      setSending(false);
    }
  };

  return (
    <div lang={lang} className="min-h-screen bg-slate-50 pb-28 text-slate-900" data-testid="mini-shop">
      <header className="bg-gradient-to-br from-brand-600 to-indigo-600 px-4 pb-14 pt-5 text-white">
        <p className="text-lg font-bold">{name}</p>
        {intro.trim() && <p className="mt-1 line-clamp-2 text-sm text-white/85">{intro}</p>}
      </header>

      <div className="sticky top-0 z-20 -mt-10 space-y-3 px-4 pb-3 pt-1">
        <label className="flex h-11 items-center gap-2 rounded-2xl bg-white px-3.5 shadow-md ring-1 ring-slate-200">
          <Search className="size-4 text-slate-400" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={A.search} className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-slate-400" />
          {query && (
            <button type="button" onClick={() => setQuery("")} aria-label="Clear" className="text-slate-400">
              <X className="size-4" />
            </button>
          )}
        </label>
        {cats.length > 0 && (
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]" data-testid="mini-cats">
            {[null, ...cats].map((c) => (
              <button
                key={c ?? "*"}
                type="button"
                onClick={() => setCat(c)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium ring-1 transition ${cat === c ? "bg-slate-900 text-white ring-slate-900" : "bg-white text-slate-600 ring-slate-200"}`}
              >
                {c === null ? A.all : c || L.other}
              </button>
            ))}
          </div>
        )}
      </div>

      {!inTelegram && (
        <div className="mx-4 mb-3 flex items-center justify-between gap-3 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200" data-testid="mini-outside">
          <span>{A.outside}</span>
          <a href={`https://t.me/${username}`} className="shrink-0 font-semibold underline">{A.openTelegram}</a>
        </div>
      )}

      {products.length === 0 ? (
        <p className="px-4 py-16 text-center text-sm text-slate-500">{A.empty}</p>
      ) : shown.length === 0 ? (
        <p className="px-4 py-16 text-center text-sm text-slate-500">{A.noMatch}</p>
      ) : (
        <div className="grid grid-cols-2 gap-3 px-4" data-testid="mini-grid">
          {shown.map((p) => {
            const soldOut = p.stock === 0;
            const inCart = productQty(cart, p.id);
            return (
              <div key={p.id} className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200/70" data-testid="mini-product">
                <button type="button" onClick={() => openProduct(p)} className="block w-full text-left">
                  <div className="relative aspect-square bg-gradient-to-br from-sky-100 to-indigo-100">
                    {p.imageId ? (
                      <img src={`/api/img/${p.imageId}`} alt="" loading="lazy" className="size-full object-cover" />
                    ) : (
                      <span className="grid size-full place-items-center text-4xl font-bold text-brand-600/40">{p.name.slice(0, 1)}</span>
                    )}
                    {soldOut && <span className="absolute inset-x-0 bottom-0 bg-slate-900/70 py-1 text-center text-xs font-semibold text-white">{A.soldOut}</span>}
                    {!soldOut && p.stock !== null && p.stock <= 5 && <span className="absolute left-2 top-2 rounded-full bg-amber-500 px-2 py-0.5 text-[11px] font-semibold text-white">{fill(A.left, { n: p.stock })}</span>}
                    {inCart > 0 && <span className="absolute right-2 top-2 grid size-6 place-items-center rounded-full bg-brand-600 text-xs font-bold text-white">{inCart}</span>}
                  </div>
                  <div className="px-3 pt-2.5">
                    <p className="line-clamp-2 text-sm font-semibold leading-snug">{p.name}</p>
                  </div>
                </button>
                <div className="flex items-center justify-between gap-2 px-3 pb-3 pt-1.5">
                  <span className="text-sm font-bold text-brand-700">{priceLabel(p, currency, L.from)}</span>
                  <button
                    type="button"
                    disabled={soldOut}
                    onClick={() => (p.options.length ? openProduct(p) : addLine(p, "", 1))}
                    aria-label={A.add}
                    className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-600 text-white shadow-sm transition active:scale-90 disabled:bg-slate-300"
                  >
                    <Plus className="size-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* cart bar */}
      {count > 0 && !open && !showCart && (
        <div className="fixed inset-x-0 bottom-0 z-30 px-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          <button type="button" onClick={() => setShowCart(true)} className="flex w-full items-center gap-3 rounded-2xl bg-slate-900 px-4 py-3.5 text-white shadow-xl" data-testid="mini-cart-bar">
            <span className="relative">
              <ShoppingBag className="size-5" />
              <span className="absolute -right-2 -top-2 grid size-5 place-items-center rounded-full bg-brand-500 text-[11px] font-bold">{count}</span>
            </span>
            <span className="flex-1 text-left text-sm font-semibold">{A.cart}</span>
            <span className="text-sm font-bold">{fmt(totalCents)}</span>
          </button>
        </div>
      )}

      {/* product sheet */}
      {open && (
        <Sheet onClose={() => setOpen(null)} testId="mini-sheet">
          {open.imageId && <img src={`/api/img/${open.imageId}`} alt="" className="-mx-5 -mt-5 mb-4 aspect-[4/3] w-[calc(100%+2.5rem)] max-w-none object-cover" />}
          <h2 className="text-lg font-bold">{open.name}</h2>
          {open.description.trim() && <p className="mt-1 whitespace-pre-line text-sm text-slate-500">{open.description}</p>}
          {open.options.map((g, gi) => (
            <div key={gi} className="mt-4">
              <p className="mb-2 text-sm font-semibold">{fill(A.choose, { name: g.name })}</p>
              <div className="flex flex-wrap gap-2">
                {g.choices.map((c, ci) => {
                  const on = sel[gi] === String(ci);
                  return (
                    <button
                      key={ci}
                      type="button"
                      onClick={() => setSel((s) => s.slice(0, gi) + ci + s.slice(gi + 1))}
                      aria-pressed={on}
                      className={`rounded-xl px-3.5 py-2 text-sm font-medium ring-1 transition ${on ? "bg-brand-600 text-white ring-brand-600" : "bg-white text-slate-700 ring-slate-200"}`}
                    >
                      {choiceLabel(open, gi, c, currency)}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
          <div className="mt-5 flex items-center justify-between">
            <Stepper value={qty} onMinus={() => setQty((q) => Math.max(1, q - 1))} onPlus={() => setQty((q) => Math.min(Math.max(1, room(open)), q + 1))} />
            {open.stock !== null && open.stock > 0 && <span className="text-xs text-slate-500">{fill(A.left, { n: Math.max(0, room(open)) })}</span>}
          </div>
          <button
            type="button"
            disabled={open.stock === 0 || room(open) === 0}
            onClick={() => addLine(open, sel, qty) && setOpen(null)}
            className="mt-5 w-full rounded-2xl bg-brand-600 py-3.5 text-sm font-semibold text-white shadow-sm transition active:scale-[0.98] disabled:bg-slate-300"
            data-testid="mini-add"
          >
            {open.stock === 0 ? A.soldOut : fill(A.addToCart, { price: fmt(unitCents(open, sel) * qty) })}
          </button>
        </Sheet>
      )}

      {/* cart sheet */}
      {showCart && (
        <Sheet onClose={() => setShowCart(false)} testId="mini-cart">
          <h2 className="text-lg font-bold">{A.cart}</h2>
          {lines.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">{A.cartEmpty}</p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100">
              {lines.map((l) => (
                <li key={l.key} className="flex items-center gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{l.p.name}</p>
                    {l.sel && <p className="text-xs text-slate-500">{selLabel(l.p, l.sel)}</p>}
                    <p className="text-sm font-bold text-brand-700">{fmt(l.cents * l.qty)}</p>
                  </div>
                  <Stepper value={l.qty} onMinus={() => changeLine(l.key, -1)} onPlus={() => changeLine(l.key, 1)} />
                </li>
              ))}
            </ul>
          )}
          <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-sm">
            <span className="text-slate-500">{A.total} · {fill(A.items, { n: count })}</span>
            <span className="text-base font-bold">{fmt(totalCents)}</span>
          </div>
          {error && <p className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700" role="alert">{error}</p>}
          {inTelegram ? (
            <button
              type="button"
              disabled={!count || sending}
              onClick={send}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-brand-600 py-3.5 text-sm font-semibold text-white shadow-sm disabled:bg-slate-300"
              data-testid="mini-checkout"
            >
              {sending ? (
                <>
                  <Loader2 className="size-4 animate-spin" /> {A.sending}
                </>
              ) : (
                fill(A.checkout, { total: fmt(totalCents) })
              )}
            </button>
          ) : (
            <a href={`https://t.me/${username}`} className="mt-4 block w-full rounded-2xl bg-brand-600 py-3.5 text-center text-sm font-semibold text-white">
              {A.openTelegram}
            </a>
          )}
        </Sheet>
      )}
    </div>
  );
}

/** The shop needs the browser (Telegram's WebApp object, the saved cart), so it is not rendered on the server. */
export const MiniShopApp = dynamic(() => Promise.resolve(MiniShop), { ssr: false });

function Stepper({ value, onMinus, onPlus }: { value: number; onMinus: () => void; onPlus: () => void }) {
  return (
    <div className="flex items-center gap-1 rounded-full bg-slate-100 p-1">
      <button type="button" onClick={onMinus} aria-label="−" className="grid size-8 place-items-center rounded-full bg-white shadow-sm active:scale-90">
        <Minus className="size-4" />
      </button>
      <span className="w-7 text-center text-sm font-semibold tabular-nums">{value}</span>
      <button type="button" onClick={onPlus} aria-label="+" className="grid size-8 place-items-center rounded-full bg-white shadow-sm active:scale-90">
        <Plus className="size-4" />
      </button>
    </div>
  );
}

function Sheet({ children, onClose, testId }: { children: React.ReactNode; onClose: () => void; testId: string }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-40 flex items-end bg-slate-900/40" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        data-testid={testId}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[88vh] w-full overflow-y-auto overflow-x-hidden rounded-t-3xl bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-2xl"
      >
        <button type="button" onClick={onClose} aria-label="Close" className="float-right -mr-1 -mt-1 grid size-8 place-items-center rounded-full bg-slate-100 text-slate-500 relative z-10">
          <X className="size-4" />
        </button>
        {children}
      </div>
    </div>
  );
}
