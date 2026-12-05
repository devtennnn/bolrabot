"use client";
import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronDown, Loader2, Plus, RotateCcw, Trash2 } from "lucide-react";
import { useId, useMemo, useState, useTransition } from "react";
import { saveModuleConfig } from "@/app/actions/modules";
import { getManifest } from "@/modules/manifests";
import { f } from "@/i18n";
import { useLocale, useT } from "@/i18n/client";
import { isShown, type Config, type Field } from "@/modules/types";
import { Switch } from "./controls";
import { TelegramChat } from "./telegram-chat";
import { Button, Card, Input, Label, Select, Textarea, cn } from "./ui";

function defaultFor(fields: Field[]): Config {
  const o: Config = {};
  for (const f of fields) o[f.key] = f.type === "toggle" ? false : f.type === "list" ? [] : f.type === "select" ? f.options[0]?.value : "";
  return o;
}

function FieldEditor({ field, value, onChange, values }: { field: Field; value: unknown; onChange: (v: unknown) => void; values: Config }) {
  const id = useId();
  if (!isShown(field, values)) return null;
  switch (field.type) {
    case "text":
      return (
        <div>
          <Label htmlFor={id}>{field.label}</Label>
          <Input id={id} value={String(value ?? "")} placeholder={field.placeholder} maxLength={field.maxLength} onChange={(e) => onChange(e.target.value)} />
          {field.help && <p className="mt-1.5 text-xs text-slate-500">{field.help}</p>}
        </div>
      );
    case "textarea":
      return (
        <div>
          <Label htmlFor={id}>{field.label}</Label>
          <Textarea id={id} value={String(value ?? "")} placeholder={field.placeholder} maxLength={field.maxLength} onChange={(e) => onChange(e.target.value)} />
          {field.help && <p className="mt-1.5 text-xs text-slate-500">{field.help}</p>}
        </div>
      );
    case "select":
      return (
        <div>
          <Label htmlFor={id}>{field.label}</Label>
          <Select id={id} value={String(value ?? field.options[0]?.value)} onChange={(e) => onChange(e.target.value)}>
            {field.options.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </Select>
          {field.help && <p className="mt-1.5 text-xs text-slate-500">{field.help}</p>}
        </div>
      );
    case "toggle":
      return (
        <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-3">
          <div>
            <div className="text-sm font-medium text-slate-700">{field.label}</div>
            {field.help && <p className="mt-0.5 text-xs text-slate-500">{field.help}</p>}
          </div>
          <Switch checked={value === true} onChange={onChange} label={field.label} />
        </div>
      );
    case "list":
      return <ListEditor field={field} value={Array.isArray(value) ? (value as Config[]) : []} onChange={onChange} />;
  }
}

function summary(item: Config) {
  return String(item.text ?? item.command ?? item.keywords ?? "").split("\n")[0].slice(0, 48);
}

function ListEditor({ field, value, onChange }: { field: Extract<Field, { type: "list" }>; value: Config[]; onChange: (v: Config[]) => void }) {
  const t = useT().form;
  const [open, setOpen] = useState<number | null>(value.length ? 0 : null);
  const update = (i: number, item: Config) => onChange(value.map((v, j) => (j === i ? item : v)));
  const remove = (i: number) => {
    onChange(value.filter((_, j) => j !== i));
    setOpen(null);
  };
  const add = () => {
    onChange([...value, defaultFor(field.fields)]);
    setOpen(value.length);
  };
  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <Label className="mb-0">{field.label}</Label>
        <span className="text-xs text-slate-400">{value.length}/{field.max}</span>
      </div>
      {field.help && <p className="-mt-1 mb-2 text-xs text-slate-500">{field.help}</p>}
      <div className="space-y-2">
        {value.map((item, i) => (
          <div key={i} className={cn("rounded-xl border bg-white transition-shadow", open === i ? "border-brand-200 shadow-sm ring-4 ring-brand-50" : "border-slate-200")}>
            <div className="flex items-center gap-2 px-3 py-2">
              <button type="button" onClick={() => setOpen(open === i ? null : i)} className="flex min-w-0 flex-1 items-center gap-2 text-left">
                <ChevronDown className={cn("size-4 shrink-0 text-slate-400 transition-transform", open === i ? "" : "-rotate-90")} />
                <span className="text-xs font-semibold text-slate-400">{field.itemLabel} {i + 1}</span>
                <span className="truncate text-sm text-slate-700">{summary(item)}</span>
              </button>
              <button type="button" onClick={() => remove(i)} className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600" aria-label={f(t.remove, { item: field.itemLabel })}>
                <Trash2 className="size-3.5" />
              </button>
            </div>
            <AnimatePresence initial={false}>
              {open === i && (
                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                  <div className="space-y-4 border-t border-slate-100 p-4">
                    {field.fields.map((sub) => (
                      <FieldEditor key={sub.key} field={sub} value={item[sub.key]} values={item} onChange={(v) => update(i, { ...item, [sub.key]: v })} />
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        ))}
      </div>
      {value.length < field.max && (
        <button
          type="button"
          onClick={add}
          className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 py-2.5 text-sm font-medium text-slate-500 transition hover:border-brand-300 hover:bg-brand-50/40 hover:text-brand-600"
        >
          <Plus className="size-4" /> {f(t.add, { item: field.itemLabel.toLowerCase() })}
        </button>
      )}
    </div>
  );
}

export function ModuleConfigForm({
  botId,
  moduleId,
  initial,
  botName,
  username,
}: {
  botId: string;
  moduleId: string;
  initial: Config;
  botName: string;
  username: string;
}) {
  const t = useT().form;
  const manifest = getManifest(moduleId, useLocale())!;
  const [config, setConfig] = useState<Config>(initial);
  const [saved, setSaved] = useState(JSON.stringify(initial));
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const dirty = JSON.stringify(config) !== saved;

  const preview = useMemo(() => manifest.preview(config).map((m, i) => ({ ...m, id: `${i}-${m.from}` })), [manifest, config]);

  const save = () =>
    start(async () => {
      const r = await saveModuleConfig(botId, moduleId, JSON.stringify(config));
      if (r.ok) {
        setSaved(JSON.stringify(config));
        setStatus({ ok: true, text: t.saved });
      } else setStatus({ ok: false, text: r.error ?? t.couldNotSave });
      setTimeout(() => setStatus(null), 3500);
    });

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <Card className="p-6">
        <div className="space-y-6">
          {manifest.fields.map((f) => (
            <FieldEditor key={f.key} field={f} value={config[f.key]} values={config} onChange={(v) => setConfig((c) => ({ ...c, [f.key]: v }))} />
          ))}
        </div>
        <div className="sticky bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-10 mt-8 lg:bottom-4 flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white/90 p-3 shadow-lg shadow-slate-200/50 backdrop-blur">
          <Button onClick={save} disabled={pending || !dirty} className="flex-1 sm:flex-none">
            {pending ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />} {t.save}
          </Button>
          <Button variant="ghost" onClick={() => setConfig(manifest.defaults)} disabled={pending} aria-label={t.reset} title={t.reset}>
            <RotateCcw className="size-4" /> <span className="hidden sm:inline">{t.reset}</span>
          </Button>
          <AnimatePresence>
            {status ? (
              <motion.span initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} className={cn("basis-full text-sm sm:basis-auto", status.ok ? "text-emerald-600" : "text-rose-600")}>
                {status.text}
              </motion.span>
            ) : (
              dirty && <span className="basis-full text-sm text-amber-600 sm:basis-auto">{t.unsaved}</span>
            )}
          </AnimatePresence>
        </div>
      </Card>

      <div className="lg:sticky lg:top-8 lg:self-start">
        <div className="mb-3 flex items-center justify-between text-xs font-medium text-slate-500">
          <span>{t.preview}</span>
          <span className="inline-flex items-center gap-1.5"><span className="size-1.5 animate-pulse rounded-full bg-emerald-500" /> {t.previewLive}</span>
        </div>
        <TelegramChat botName={botName} username={username} messages={preview} className="h-[520px]" />
      </div>
    </div>
  );
}
