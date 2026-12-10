"use client";
import { ImagePlus, Loader2, Package, Pencil, Plus, Trash2, X } from "lucide-react";
import { useRef, useState, useTransition } from "react";
import { deleteProduct, saveProduct, setProductActive } from "@/app/actions/shop";
import { f } from "@/i18n";
import { useT } from "@/i18n/client";
import type { ProductOption } from "@/db/schema";
import { MAX_CHOICES, MAX_OPTION_GROUPS, optionLines, optionsFromForm, optionsToForm, priceLabel, splitChoiceLabels, type Currency, type OptionForm } from "@/modules/shop";
import { ActionSwitch } from "./controls";
import { resizeImage } from "./resize-image";
import { Button, Card, Input, Label, Textarea } from "./ui";
import { DuoIcon } from "./duo-icon";

export type ShopProductRow = { id: string; name: string; description: string; price: string; options: ProductOption[]; category: string; stock: number | null; imageId: string | null; active: boolean };
type Row = OptionForm["rows"][number];
type Draft = { id?: string; name: string; description: string; price: string; options: OptionForm[]; category: string; stock: string; preview: string | null; image?: string | null };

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
    [P.size, P.size, ["S", "M", "L"]],
    [P.colour, P.colour, [""]],
    [P.sugar, P.sugar, ["100%", "70%", "50%", "0%"]],
    [P.other, "", [""]],
  ];
  const [focus, setFocus] = useState<string | null>(null);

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
        const read = optionsFromForm(draft.price, draft.options);
        if ("error" in read) return setError(S.errors[read.error]);
        start(async () => {
          const r = await saveProduct(botId, { id: draft.id, name: draft.name, description: draft.description, price: read.price, image: draft.image, options: read.options, category: draft.category, stock: draft.stock });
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
            />
            <p className="mt-1 text-xs text-slate-500">{S.priceHint}</p>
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
            const set = (v: OptionForm) => setDraft({ ...draft, options: draft.options.map((x, j) => (j === i ? v : x)) });
            const setRow = (k: number, v: Partial<Row>) => set({ ...o, rows: o.rows.map((r, m) => (m === k ? { ...r, ...v } : r)) });
            /** "S M L" typed in one row becomes three rows with the same price. */
            const split = (k: number) => {
              const labels = splitChoiceLabels(o.rows[k].label);
              if (labels.length < 2) return o.rows;
              const rows = [...o.rows.slice(0, k), ...labels.map((label) => ({ label, price: o.rows[k].price })), ...o.rows.slice(k + 1)].slice(0, MAX_CHOICES);
              set({ ...o, rows });
              return rows;
            };
            const addRow = (rows = o.rows) => {
              if (rows.length >= MAX_CHOICES) return;
              set({ ...o, rows: [...rows, { label: "", price: "" }] });
              setFocus(`${i}-${rows.length}`);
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
                <div className="flex gap-2 px-1 text-xs font-medium text-slate-500">
                  <span className="flex-1">{S.choiceLabel}</span>
                  <span className="w-28 shrink-0">{i === 0 ? f(S.choicePrice, { currency: currency === "KHR" ? "៛" : "$" }) : S.choiceExtra}</span>
                  <span className="w-9 shrink-0" />
                </div>
                {o.rows.map((r, k) => (
                  <div key={k} className="flex items-center gap-2" data-testid="choice-row">
                    <div className="min-w-0 flex-1">
                      <Input
                        aria-label={S.choiceLabel}
                        placeholder={k === 0 ? S.choicePlaceholder : ""}
                        value={r.label}
                        maxLength={120}
                        enterKeyHint="next"
                        autoFocus={focus === `${i}-${k}`}
                        onChange={(e) => setRow(k, { label: e.target.value })}
                        onBlur={() => split(k)}
                        onKeyDown={(e) => {
                          if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
                          e.preventDefault();
                          const rows = split(k);
                          if (k === o.rows.length - 1 && r.label.trim()) addRow(rows);
                        }}
                      />
                    </div>
                    <div className="w-28 shrink-0">
                      <Input
                        aria-label={i === 0 ? S.choicePriceShort : S.choiceExtra}
                        placeholder={i === 0 ? draft.price || "—" : "0"}
                        value={r.price}
                        inputMode="decimal"
                        maxLength={12}
                        onChange={(e) => setRow(k, { price: e.target.value })}
                      />
                    </div>
                    <button
                      type="button"
                      aria-label={f(S.removeChoice, { name: r.label || "…" })}
                      className="grid size-9 shrink-0 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-rose-600"
                      onClick={() => set({ ...o, rows: o.rows.filter((_, m) => m !== k) })}
                    >
                      <X className="size-4" />
                    </button>
                  </div>
                ))}
                {o.rows.length < MAX_CHOICES && (
                  <Button type="button" variant="secondary" size="sm" onClick={() => addRow()}>
                    <Plus className="size-4" /> {S.addChoice}
                  </Button>
                )}
              </div>
            );
          })}
          {draft.options.length < MAX_OPTION_GROUPS && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate-500">{draft.options.length ? S.quickAddMore : S.quickAdd}</span>
              {presets.map(([label, name, choices]) => (
                <Button
                  key={label}
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setDraft({ ...draft, options: [...draft.options, { name, rows: choices.map((c) => ({ label: c, price: "" })) }] });
                    setFocus(name && !choices[0] ? `${draft.options.length}-0` : null);
                  }}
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
          <DuoIcon icon={Package} tone="slate" size="lg" self />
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
                    {priceLabel(p, currency, S.from)}
                    {p.stock !== null && (p.stock === 0 ? <span className="font-medium text-rose-600"> · {S.soldOut}</span> : <> · {f(S.stockLeft, { n: p.stock })}</>)}
                    {p.options.length > 0 && <> · {optionLines(p, currency).join(" · ")}</>}
                    {!p.active && <> · {S.hidden}</>}
                  </div>
                </div>
                <ActionSwitch checked={p.active} action={setProductActive.bind(null, botId, p.id)} label={S.visible} />
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={S.edit}
                  onClick={() =>
                    open({ id: p.id, name: p.name, description: p.description, price: p.price, options: optionsToForm(p.price, p.options), category: p.category, stock: p.stock === null ? "" : String(p.stock), preview: p.imageId ? `/api/img/${p.imageId}` : null })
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
