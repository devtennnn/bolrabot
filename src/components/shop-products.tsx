"use client";
import { ImagePlus, Loader2, Package, Pencil, Plus, Trash2, X } from "lucide-react";
import { useRef, useState, useTransition } from "react";
import { deleteProduct, saveProduct, setProductActive } from "@/app/actions/shop";
import { f } from "@/i18n";
import { useT } from "@/i18n/client";
import type { ProductOption } from "@/db/schema";
import { choicesText, MAX_CHOICES, MAX_OPTION_GROUPS, money, parseAmount, parseChoices, type Currency } from "@/modules/shop";
import { ActionSwitch } from "./controls";
import { resizeImage } from "./resize-image";
import { Button, Card, Input, Label, Textarea } from "./ui";

export type ShopProductRow = { id: string; name: string; description: string; price: string; options: ProductOption[]; category: string; stock: number | null; imageId: string | null; active: boolean };
type Choice = ProductOption["choices"][number];
type OptionDraft = { name: string; choices: Choice[]; label: string; extra: string };

/** The choices typed in the "add" row: "M" with "+0.5", or several pasted at once ("S, M, L +1"). Null when the extra price is not a number. */
function typedChoices(o: OptionDraft): Choice[] | null {
  const extraText = o.extra.trim().replace(/^\+/, "");
  const extra = extraText ? parseAmount(extraText) : "0.00";
  if (extra === null) return null;
  return parseChoices(o.label).map((c) => (c.extra === "0.00" ? { ...c, extra } : c));
}

/** Adds what was typed to the group's choices, skipping labels it already has. */
function commitTyped(o: OptionDraft): OptionDraft | null {
  const typed = typedChoices(o);
  if (typed === null) return null;
  const have = new Set(o.choices.map((c) => c.label.toLowerCase()));
  const fresh = typed.filter((c) => !have.has(c.label.toLowerCase()) && have.add(c.label.toLowerCase()));
  return { ...o, choices: [...o.choices, ...fresh].slice(0, MAX_CHOICES), label: "", extra: "" };
}

const showExtra = (extra: string) => (Number(extra) > 0 ? String(Number(extra)) : "");
type Draft = { id?: string; name: string; description: string; price: string; options: OptionDraft[]; category: string; stock: string; preview: string | null; image?: string | null };

const blank: Draft = { name: "", description: "", price: "", options: [], category: "", stock: "", preview: null };

/** The owner's product list, with an inline form to add or edit a product (name, price, description, photo). */
export function ShopProducts({ botId, products, currency }: { botId: string; products: ShopProductRow[]; currency: Currency }) {
  const S = useT().shop;
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const file = useRef<HTMLInputElement>(null);
  const categories = [...new Set(products.map((p) => p.category).filter(Boolean))];
  const P = S.presets;
  const presets: [string, string, string[]][] = [
    [P.size, P.size, ["S", "M", "L", "XL"]],
    [P.colour, P.colour, []],
    [P.sugar, P.sugar, ["100%", "70%", "50%", "0%"]],
    [P.other, "", []],
  ];

  const open = (d: Draft) => {
    setError(null);
    setDraft(d);
  };

  const editor = draft && (
    <form
      className="space-y-4 border-b border-slate-100 bg-slate-50/60 p-5"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        const options: { name: string; choices: Choice[] }[] = [];
        for (const o of draft.options) {
          const done = commitTyped(o);
          if (!done) return setError(S.errors.optionExtra);
          if (!done.name.trim() && !done.choices.length) continue;
          if (!done.name.trim() || !done.choices.length) return setError(S.errors.option);
          options.push({ name: done.name, choices: done.choices });
        }
        start(async () => {
          const r = await saveProduct(botId, { id: draft.id, name: draft.name, description: draft.description, price: draft.price, image: draft.image, options, category: draft.category, stock: draft.stock });
          if (r.ok) setDraft(null);
          else setError(r.error ?? null);
        });
      }}
    >
      <div className="flex flex-col gap-4 sm:flex-row">
        <div className="shrink-0">
          <Label>{S.photo}</Label>
          <button
            type="button"
            onClick={() => file.current?.click()}
            className="mt-1.5 grid size-28 place-items-center overflow-hidden rounded-2xl border border-dashed border-slate-300 bg-white text-slate-400 hover:border-brand-400 hover:text-brand-500"
          >
            {draft.preview ? (
              // eslint-disable-next-line @next/next/no-img-element -- local preview or our own image route
              <img src={draft.preview} alt="" className="size-full object-cover" />
            ) : (
              <span className="flex flex-col items-center gap-1 text-xs">
                <ImagePlus className="size-6" />
                {S.choosePhoto}
              </span>
            )}
          </button>
          {draft.preview && (
            <button type="button" className="mt-1 block text-xs text-slate-500 hover:text-rose-600" onClick={() => setDraft({ ...draft, preview: null, image: null })}>
              {S.removePhoto}
            </button>
          )}
          <input
            ref={file}
            type="file"
            accept="image/*"
            className="hidden"
            data-testid="product-photo"
            onChange={async (e) => {
              const picked = e.target.files?.[0];
              e.target.value = "";
              if (!picked) return;
              try {
                const url = await resizeImage(picked);
                setDraft((d) => d && { ...d, preview: url, image: url });
              } catch {
                setError(S.errors.image);
              }
            }}
          />
        </div>
        <div className="min-w-0 flex-1 space-y-3">
          <div>
            <Label htmlFor="p-name">{S.name}</Label>
            <Input id="p-name" value={draft.name} maxLength={80} onChange={(e) => setDraft({ ...draft, name: e.target.value })} required />
          </div>
          <div>
            <Label htmlFor="p-price">{f(S.price, { currency: currency === "KHR" ? "៛" : "$" })}</Label>
            <Input
              id="p-price"
              inputMode="decimal"
              value={draft.price}
              placeholder={currency === "KHR" ? "10000" : S.pricePlaceholder}
              onChange={(e) => setDraft({ ...draft, price: e.target.value })}
              required
            />
          </div>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor="p-cat">{S.category}</Label>
          <Input id="p-cat" list="p-cats" value={draft.category} maxLength={30} placeholder={S.categoryPlaceholder} onChange={(e) => setDraft({ ...draft, category: e.target.value })} />
          <datalist id="p-cats">
            {categories.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </div>
        <div>
          <Label htmlFor="p-stock">{S.stock}</Label>
          <Input id="p-stock" inputMode="numeric" value={draft.stock} maxLength={5} placeholder={S.stockPlaceholder} onChange={(e) => setDraft({ ...draft, stock: e.target.value })} />
        </div>
      </div>
      <div>
        <Label htmlFor="p-desc">{S.description}</Label>
        <Textarea id="p-desc" value={draft.description} maxLength={700} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
      </div>
      <div>
        <Label>{S.options}</Label>
        <p className="mb-2 text-xs text-slate-500">{S.optionsHelp}</p>
        <div className="space-y-3">
          {draft.options.map((o, i) => {
            const set = (v: OptionDraft) => setDraft({ ...draft, options: draft.options.map((x, j) => (j === i ? v : x)) });
            const add = () => {
              if (!o.label.trim()) return;
              const next = commitTyped(o);
              if (!next) return setError(S.errors.optionExtra);
              setError(null);
              set(next);
            };
            return (
              <div key={i} className="space-y-2 rounded-xl border border-slate-200 bg-white p-3" data-testid="option-row">
                <div className="flex items-center gap-2">
                  <div className="min-w-0 flex-1">
                    <Input aria-label={S.optionName} placeholder={S.optionName} value={o.name} maxLength={24} className="font-medium" onChange={(e) => set({ ...o, name: e.target.value })} />
                  </div>
                  <Button type="button" variant="ghost" size="sm" aria-label={S.removeOption} onClick={() => setDraft({ ...draft, options: draft.options.filter((_, j) => j !== i) })}>
                    <Trash2 className="size-4" />
                  </Button>
                </div>
                <div className="flex flex-wrap gap-1.5" data-testid="option-choices">
                  {o.choices.length === 0 && <span className="text-xs text-slate-400">{S.noChoices}</span>}
                  {o.choices.map((c, k) => (
                    <span key={`${k}-${c.label}`} className="inline-flex items-center gap-1 rounded-full bg-brand-50 py-1 pl-3 pr-1 text-sm text-brand-700 ring-1 ring-brand-200" data-testid="option-chip">
                      {c.label}
                      {showExtra(c.extra) && <span className="text-xs text-brand-500">+{showExtra(c.extra)}</span>}
                      <button
                        type="button"
                        aria-label={f(S.removeChoice, { name: c.label })}
                        className="grid size-6 place-items-center rounded-full text-brand-400 hover:bg-brand-100 hover:text-rose-600"
                        onClick={() => set({ ...o, choices: o.choices.filter((_, m) => m !== k) })}
                      >
                        <X className="size-3.5" />
                      </button>
                    </span>
                  ))}
                </div>
                {o.choices.length < MAX_CHOICES && (
                  <div className="flex gap-2">
                    <div className="min-w-0 flex-1">
                      <Input
                        aria-label={S.choiceLabel}
                        placeholder={S.choiceLabel}
                        value={o.label}
                        maxLength={300}
                        enterKeyHint="done"
                        onChange={(e) => set({ ...o, label: e.target.value })}
                        onKeyDown={(e) => {
                          if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
                          e.preventDefault();
                          add();
                        }}
                      />
                    </div>
                    <div className="w-20 shrink-0">
                      <Input
                        aria-label={S.choiceExtra}
                        placeholder={S.choiceExtra}
                        value={o.extra}
                        inputMode="decimal"
                        maxLength={10}
                        onChange={(e) => set({ ...o, extra: e.target.value })}
                        onKeyDown={(e) => {
                          if (e.key !== "Enter") return;
                          e.preventDefault();
                          add();
                        }}
                      />
                    </div>
                    <Button type="button" variant="secondary" aria-label={S.addChoice} disabled={!o.label.trim()} onClick={add}>
                      <Plus className="size-4" />
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
          {draft.options.length < MAX_OPTION_GROUPS && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate-500">{S.quickAdd}</span>
              {presets.map(([label, name, choices]) => (
                <Button
                  key={label}
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setDraft({ ...draft, options: [...draft.options, { name, choices: choices.map((c) => ({ label: c, extra: "0.00" })), label: "", extra: "" }] })}
                >
                  <Plus className="size-4" /> {label}
                </Button>
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" disabled={pending}>
          {pending && <Loader2 className="size-4 animate-spin" />} {S.save}
        </Button>
        <Button type="button" variant="ghost" onClick={() => setDraft(null)}>
          <X className="size-4" /> {S.cancel}
        </Button>
        {error && <span className="text-sm text-rose-600">{error}</span>}
      </div>
    </form>
  );

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
        <div>
          <h2 className="font-semibold text-slate-900">{S.productsTitle}</h2>
          <p className="text-sm text-slate-500">{f(S.productsCount, { n: products.length })}</p>
        </div>
        {draft === null && (
          <Button size="sm" onClick={() => open(blank)}>
            <Plus className="size-4" /> {S.add}
          </Button>
        )}
      </div>
      {draft && !draft.id && editor}
      {products.length === 0 && !draft ? (
        <div className="flex flex-col items-center px-6 py-12 text-center">
          <Package className="size-8 text-slate-300" />
          <p className="mt-3 max-w-sm text-sm text-slate-500">{S.productsEmpty}</p>
        </div>
      ) : (
        <ul className="divide-y divide-slate-100">
          {products.map((p) =>
            draft?.id === p.id ? (
              <li key={p.id}>{editor}</li>
            ) : (
              <li key={p.id} className="flex items-center gap-3 px-5 py-3">
                <span className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-slate-100 text-slate-300">
                  {p.imageId ? (
                    // eslint-disable-next-line @next/next/no-img-element -- our own image route
                    <img src={`/api/img/${p.imageId}`} alt="" className="size-full object-cover" />
                  ) : (
                    <Package className="size-5" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <div className={p.active ? "truncate font-medium text-slate-900" : "truncate font-medium text-slate-400 line-through"}>{p.name}</div>
                  <div className="text-sm text-slate-500">
                    {p.category && <span className="mr-1.5 rounded-md bg-slate-100 px-1.5 py-0.5 text-xs text-slate-600">{p.category}</span>}
                    {money(p.price, currency)}
                    {p.stock !== null && (p.stock === 0 ? <span className="font-medium text-rose-600"> · {S.soldOut}</span> : <> · {f(S.stockLeft, { n: p.stock })}</>)}
                    {p.options.length > 0 && <> · {p.options.map((o) => `${o.name}: ${choicesText(o.choices)}`).join(" · ")}</>}
                    {!p.active && <> · {S.hidden}</>}
                  </div>
                </div>
                <ActionSwitch checked={p.active} action={setProductActive.bind(null, botId, p.id)} label={S.visible} />
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={S.edit}
                  onClick={() =>
                    open({ id: p.id, name: p.name, description: p.description, price: p.price, options: p.options.map((o) => ({ name: o.name, choices: o.choices, label: "", extra: "" })), category: p.category, stock: p.stock === null ? "" : String(p.stock), preview: p.imageId ? `/api/img/${p.imageId}` : null })
                  }
                >
                  <Pencil className="size-4" />
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={S.delete}
                  disabled={pending}
                  onClick={() => window.confirm(f(S.deleteConfirm, { name: p.name })) && start(() => deleteProduct(botId, p.id))}
                >
                  <Trash2 className="size-4" />
                </Button>
              </li>
            ),
          )}
        </ul>
      )}
    </Card>
  );
}
