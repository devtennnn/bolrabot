import { ReceiptText } from "lucide-react";
import { updateOrder } from "@/app/actions/shop";
import type { Order, OrderStatus } from "@/db/schema";
import { f, fmtDateTime, type Locale } from "@/i18n";
import type { Dict } from "@/i18n/en";
import { itemName, itemsTotal, money, nextActions, type Currency } from "@/modules/shop";
import { ActionButton } from "./controls";
import { NotifyCard } from "./notify-card";
import { SalesReportCard } from "./sales-report";
import type { ReportPeriod, SalesReport } from "@/modules/report";
import { QrCard } from "./qr-card";
import { ShopProducts, type ShopProductRow } from "./shop-products";
import { Badge, Card } from "./ui";
import { DuoIcon } from "./duo-icon";

const TONE: Record<OrderStatus, "slate" | "green" | "amber" | "red" | "blue" | "violet"> = {
  new: "blue",
  awaiting_payment: "amber",
  verifying: "violet",
  confirmed: "green",
  done: "slate",
  cancelled: "red",
};

/** Shop page: notifications, the bank KHQR, products and orders. */
export function ShopPanel({
  t,
  locale,
  botId,
  connectLink,
  notifyConnected,
  qrId,
  products,
  orders,
  orderCount,
  revenue,
  report,
  period,
  currency,
  command,
}: {
  t: Dict;
  locale: Locale;
  botId: string;
  connectLink: string;
  notifyConnected: boolean;
  qrId: string | null;
  products: ShopProductRow[];
  orders: Order[];
  orderCount: number;
  revenue: string;
  report: SalesReport;
  period: ReportPeriod;
  currency: Currency;
  command: string;
}) {
  const S = t.shop;
  return (
    <div className="mb-6 space-y-4">
      <NotifyCard
        botId={botId}
        connectLink={connectLink}
        connected={notifyConnected}
        title={S.notifyTitle}
        text={S.notifyText}
        onText={S.notifyOn}
        button={t.leads.notifyButton}
        off={t.leads.notifyOff}
      />
      <QrCard botId={botId} qrId={qrId} />
      <ShopProducts botId={botId} products={products} currency={currency} />
      <SalesReportCard t={t} report={report} period={period} currency={currency} />

      <Card className="overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="font-semibold text-slate-900">{S.ordersTitle}</h2>
          <p className="text-sm text-slate-500">
            {f(S.ordersCount, { n: orderCount })} · {f(S.revenue, { total: money(revenue, currency) })}
          </p>
        </div>
        {orders.length === 0 ? (
          <div className="flex flex-col items-center px-6 py-12 text-center">
            <DuoIcon icon={ReceiptText} tone="slate" size="lg" self />
            <p className="mt-3 max-w-sm text-sm text-slate-500">{f(S.ordersEmpty, { cmd: command })}</p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {orders.map((o) => {
              const cur = o.currency as Currency;
              const label = { confirm: o.payment === "khqr" ? S.actions.confirmKhqr : S.actions.confirmCod, done: S.actions.done, cancel: S.actions.cancel };
              return (
                <li key={o.id} className="px-5 py-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-slate-900">{f(S.order, { n: o.number })}</span>
                      <Badge tone={TONE[o.status]} dot>
                        {S.status[o.status]}
                      </Badge>
                      <span className="text-xs text-slate-500">{S.pay[o.payment]}</span>
                    </div>
                    <time className="text-xs text-slate-400" dateTime={o.createdAt.toISOString()}>
                      {fmtDateTime(o.createdAt, locale)}
                    </time>
                  </div>
                  <div className="mt-1 text-sm text-slate-700">
                    {o.name}
                    {o.username && (
                      <a href={`https://t.me/${o.username}`} target="_blank" rel="noreferrer" className="ml-1.5 text-brand-600 hover:underline">
                        @{o.username}
                      </a>
                    )}
                    {o.phone && <span className="text-slate-500"> · {o.phone}</span>}
                  </div>
                  {o.address && (
                    <div className="mt-0.5 text-sm break-words text-slate-500">
                      📍{" "}
                      {/^https:\/\/maps\.google\.com\//.test(o.address) ? (
                        <a href={o.address} target="_blank" rel="noreferrer" className="text-brand-600 hover:underline">
                          {o.address.replace("https://", "")}
                        </a>
                      ) : (
                        o.address
                      )}
                    </div>
                  )}
                  <ul className="mt-2 space-y-0.5 text-sm text-slate-700">
                    {o.items.map((i) => (
                      <li key={i.id} className="flex justify-between gap-3">
                        <span className="min-w-0 truncate">
                          {i.qty} × {itemName(i)}
                        </span>
                        <span className="shrink-0 tabular-nums">{money(itemsTotal([i]), cur)}</span>
                      </li>
                    ))}
                    {o.extras && (
                      <li className="flex justify-between gap-3 border-t border-slate-100 pt-1 text-slate-500">
                        <span>{S.subtotal}</span>
                        <span className="tabular-nums">{money(o.extras.subtotal, cur)}</span>
                      </li>
                    )}
                    {o.extras?.discount && (
                      <li className="flex justify-between gap-3 text-emerald-700">
                        <span>
                          🏷 {S.discount} ({o.extras.discount.code})
                        </span>
                        <span className="tabular-nums">−{money(o.extras.discount.amount, cur)}</span>
                      </li>
                    )}
                    {o.extras?.delivery && (
                      <li className="flex justify-between gap-3 text-slate-500">
                        <span>
                          🚚 {S.delivery} ({o.extras.delivery.zone})
                        </span>
                        <span className="tabular-nums">{Number(o.extras.delivery.fee) ? money(o.extras.delivery.fee, cur) : S.free}</span>
                      </li>
                    )}
                    <li className="flex justify-between gap-3 border-t border-slate-100 pt-1 font-semibold text-slate-900">
                      <span>{S.total}</span>
                      <span className="tabular-nums">{money(o.total, cur)}</span>
                    </li>
                  </ul>
                  {nextActions(o.status).length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {nextActions(o.status).map((a) => (
                        <ActionButton key={a} action={updateOrder.bind(null, botId, o.id, a)} variant={a === "cancel" ? "ghost" : "primary"} size="sm">
                          {label[a]}
                        </ActionButton>
                      ))}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
