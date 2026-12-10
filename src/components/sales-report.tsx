import { BarChart3 } from "lucide-react";
import Link from "next/link";
import { f } from "@/i18n";
import type { Dict } from "@/i18n/en";
import { REPORT_PERIODS, type ReportPeriod, type SalesReport } from "@/modules/report";
import { fromCents, money, type Currency } from "@/modules/shop";
import { Card, cn } from "./ui";
import { DuoIcon } from "./duo-icon";

/** "10/12" from "2026-12-10". */
const shortDay = (day: string) => `${Number(day.slice(8))}/${Number(day.slice(5, 7))}`;

/** Sales of a shop over a period: headline numbers, sales per day, best sellers and payment methods. */
export function SalesReportCard({ t, report, period, currency }: { t: Dict; report: SalesReport; period: ReportPeriod; currency: Currency }) {
  const R = t.shop.report;
  const m = (cents: number) => money(fromCents(cents), currency);
  const max = Math.max(...report.days.map((d) => d.cents), 0);
  const tiles = [
    { label: R.sales, value: m(report.sales) },
    { label: R.orders, value: String(report.orders) },
    { label: R.average, value: report.orders ? m(report.average) : "—" },
    { label: R.itemsSold, value: String(report.itemsSold) },
  ];
  const ticks = report.days.length > 1 ? [0, Math.floor((report.days.length - 1) / 2), report.days.length - 1] : [];

  return (
    <Card className="overflow-hidden" id="report">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
        <div className="group flex items-center gap-3">
          <DuoIcon icon={BarChart3} tone="brand" size="sm" self />
          <h2 className="font-semibold text-slate-900">{R.title}</h2>
        </div>
        <nav className="flex rounded-xl bg-slate-100 p-1 text-sm" aria-label={R.title}>
          {REPORT_PERIODS.map((p) => (
            <Link
              key={p}
              href={`?r=${p}#report`}
              scroll={false}
              aria-current={p === period ? "page" : undefined}
              className={cn("rounded-lg px-3 py-1.5 font-medium", p === period ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800")}
            >
              {R.periods[p]}
            </Link>
          ))}
        </nav>
      </div>

      <div className="grid grid-cols-2 gap-px bg-slate-100 sm:grid-cols-4" data-testid="report-tiles">
        {tiles.map((x) => (
          <div key={x.label} className="bg-white px-5 py-4">
            <div className="text-xs text-slate-500">{x.label}</div>
            <div className="mt-1 text-xl font-semibold tabular-nums text-slate-900">{x.value}</div>
          </div>
        ))}
      </div>

      <div className="space-y-6 px-5 py-5">
        {(report.pending.orders > 0 || report.cancelled > 0) && (
          <p className="text-sm text-slate-600">
            {report.pending.orders > 0 && <>⏳ {f(R.pending, { n: report.pending.orders, total: m(report.pending.cents) })}</>}
            {report.pending.orders > 0 && report.cancelled > 0 && " · "}
            {report.cancelled > 0 && f(R.cancelled, { n: report.cancelled })}
          </p>
        )}

        {report.days.length > 1 && (
          <section>
            <h3 className="mb-3 text-sm font-medium text-slate-700">{R.daily}</h3>
            <div className="relative">
              <div className="pointer-events-none absolute inset-x-0 top-0 border-t border-dashed border-slate-200" />
              <span className="absolute -top-2 right-0 bg-white pl-1 text-[11px] tabular-nums text-slate-400">{m(max)}</span>
              <div className="flex h-36 items-end gap-0.5 border-b border-slate-300 pt-3" data-testid="report-bars">
                {report.days.map((d) => {
                  const tip = f(R.barTip, { day: shortDay(d.day), total: m(d.cents), n: d.orders });
                  return (
                    <div key={d.day} className="group relative flex h-full flex-1 items-end" tabIndex={0} aria-label={tip}>
                      <div
                        className="mx-auto w-full max-w-10 rounded-t bg-brand-500 transition-colors group-hover:bg-brand-700 group-focus:bg-brand-700"
                        style={{ height: max && d.cents ? `${Math.max(3, (d.cents / max) * 100)}%` : "0" }}
                      />
                      <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 whitespace-nowrap rounded-lg bg-slate-900 px-2 py-1 text-xs text-white shadow group-hover:block group-focus:block">
                        {tip}
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="relative mt-1 h-4 text-[11px] text-slate-400">
                {ticks.map((i) => (
                  <span
                    key={i}
                    className="absolute -translate-x-1/2 tabular-nums first:translate-x-0 last:-translate-x-full"
                    style={{ left: `${((i + 0.5) / report.days.length) * 100}%` }}
                  >
                    {shortDay(report.days[i].day)}
                  </span>
                ))}
              </div>
            </div>
          </section>
        )}

        <section>
          <h3 className="mb-2 text-sm font-medium text-slate-700">{R.top}</h3>
          {report.top.length === 0 ? (
            <p className="text-sm text-slate-500">{R.empty}</p>
          ) : (
            <table className="w-full text-sm" data-testid="report-top">
              <thead>
                <tr className="text-left text-xs text-slate-500">
                  <th className="pb-1 font-medium">{R.product}</th>
                  <th className="pb-1 text-right font-medium">{R.qty}</th>
                  <th className="pb-1 text-right font-medium">{R.amount}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {report.top.map((p, i) => (
                  <tr key={i}>
                    <td className="py-2 pr-3">
                      <div className="font-medium text-slate-900">{p.name}</div>
                      {p.options.length > 0 && <div className="text-xs text-slate-500">{p.options.map((o) => `${o.label} ×${o.qty}`).join(" · ")}</div>}
                    </td>
                    <td className="py-2 text-right align-top tabular-nums text-slate-700">{p.qty}</td>
                    <td className="py-2 pl-3 text-right align-top tabular-nums text-slate-700">{m(p.cents)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        {report.orders > 0 && (
          <section>
            <h3 className="mb-2 text-sm font-medium text-slate-700">{R.payments}</h3>
            <ul className="space-y-1 text-sm text-slate-700">
              {(["khqr", "cod"] as const).map((k) => (
                <li key={k} className="flex justify-between gap-3">
                  <span>{t.shop.pay[k]}</span>
                  <span className="tabular-nums">
                    {f(R.payLine, { n: report.payments[k].orders })} · {m(report.payments[k].cents)}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <p className="text-xs text-slate-400">{R.note}</p>
      </div>
    </Card>
  );
}
