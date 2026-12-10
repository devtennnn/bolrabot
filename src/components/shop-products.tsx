"use client";
import { ImagePlus, Loader2, Package, Pencil, Plus, Trash2, X } from "lucide-react";
import { useRef, useState, useTransition } from "react";
import { deleteProduct, saveProduct, setProductActive } from "@/app/actions/shop";
import { f } from "@/i18n";
import { useT } from "@/i18n/client";
import type { ProductOption } from "@/db/schema";
import { choicesText, MAX_OPTION_GROUPS, money, type Currency } from "@/modules/shop";
import { ActionSwitch } from "./controls";
import { resizeImage } from "./resize-image";
import { Button, Card, Input, Label, Textarea } from "./ui";

export type ShopProductRow = { id: string; name: string; description: string; price: string; options: ProductOption[]; category: string; stock: number | null; imageId: string | null; active: boolean };
type OptionDraft = { name: string; choices: string };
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
        start(async () => {
          const r = await saveProduct(botId, { id: draft.id, name: draft.name, description: draft.description, price: draft.price, image: draft.image, options: draft.options, category: draft.category, stock: draft.stock });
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
        <div className="space-y-2">
          {draft.options.map((o, i) => {
            const set = (v: Partial<OptionDraft>) => setDraft({ ...draft, options: draft.options.map((x, j) => (j === i ? { ...x, ...v } : x)) });
            return (
              <div key={i} className="flex flex-col gap-2 sm:flex-row" data-testid="option-row">
                <Input aria-label={S.optionName} placeholder={S.optionName} value={o.name} maxLength={24} className="sm:w-44" onChange={(e) => set({ name: e.target.value })} />
                <Input aria-label={S.optionChoices} placeholder={S.optionChoices} value={o.choices} maxLength={300} className="flex-1" onChange={(e) => set({ choices: e.target.value })} />
                <Button type="button" variant="ghost" size="sm" aria-label={S.removeOption} onClick={() => setDraft({ ...draft, options: draft.options.filter((_, j) => j !== i) })}>
                  <X className="size-4" />
                </Button>
              </div>
            );
          })}
          {draft.options.length < MAX_OPTION_GROUPS && (
            <Button type="button" variant="secondary" size="sm" onClick={() => setDraft({ ...draft, options: [...draft.options, { name: "", choices: "" }] })}>
              <Plus className="size-4" /> {S.addOption}
            </Button>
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
                    open({ id: p.id, name: p.name, description: p.description, price: p.price, options: p.options.map((o) => ({ name: o.name, choices: choicesText(o.choices) })), category: p.category, stock: p.stock === null ? "" : String(p.stock), preview: p.imageId ? `/api/img/${p.imageId}` : null })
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
