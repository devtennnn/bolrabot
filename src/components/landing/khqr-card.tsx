// A KHQR payment card for the landing animation. The code only opens khgram.cloud: it is a picture, not a payment.
const QR = "M0 0.5h7m2 0h1m3 0h1m2 0h1m1 0h7M0 1.5h1m5 0h1m1 0h2m1 0h5m2 0h1m5 0h1M0 2.5h1m1 0h3m1 0h1m2 0h3m2 0h3m1 0h1m1 0h3m1 0h1M0 3.5h1m1 0h3m1 0h1m1 0h2m1 0h1m1 0h2m3 0h1m1 0h3m1 0h1M0 4.5h1m1 0h3m1 0h1m3 0h1m1 0h1m1 0h1m1 0h1m1 0h1m1 0h3m1 0h1M0 5.5h1m5 0h1m1 0h1m1 0h1m3 0h3m1 0h1m5 0h1M0 6.5h7m1 0h1m1 0h1m1 0h1m1 0h1m1 0h1m1 0h7M12 7.5h1m1 0h1M0 8.5h5m1 0h5m1 0h4m1 0h1m1 0h1m1 0h1m1 0h1M0 9.5h3m1 0h2m2 0h2m6 0h1m2 0h1m3 0h1M2 10.5h2m1 0h3m1 0h1m1 0h2m1 0h2m3 0h3m1 0h2M2 11.5h3m2 0h5m4 0h1m1 0h1m1 0h1m3 0h1M1 12.5h1m2 0h1m1 0h4m1 0h1m5 0h2m1 0h1m1 0h3M0 13.5h2m1 0h1m1 0h1m1 0h4m1 0h2m5 0h1m1 0h1m1 0h1M0 14.5h1m1 0h1m3 0h1m2 0h2m2 0h9m1 0h2M0 15.5h1m1 0h4m4 0h1m1 0h2m1 0h3m1 0h2m3 0h1M0 16.5h1m5 0h2m1 0h1m2 0h1m1 0h1m1 0h5m1 0h1M8 17.5h2m5 0h2m3 0h2M0 18.5h7m1 0h1m1 0h3m3 0h1m1 0h1m1 0h1m1 0h3M0 19.5h1m5 0h1m3 0h2m2 0h1m1 0h1m3 0h2m2 0h1M0 20.5h1m1 0h3m1 0h1m1 0h4m3 0h6m1 0h3M0 21.5h1m1 0h3m1 0h1m1 0h1m1 0h1m1 0h3m2 0h2m1 0h5M0 22.5h1m1 0h3m1 0h1m1 0h1m1 0h1m2 0h3m1 0h1m3 0h2m1 0h1M0 23.5h1m5 0h1m1 0h2m2 0h2m1 0h2m1 0h4m2 0h1M0 24.5h7m1 0h3m1 0h1m1 0h1m4 0h6";

export function KhqrCard({ amount, shop }: { amount: string; shop: string }) {
  return (
    <div className="w-48 overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-200">
      <div className="bg-[#e1232e] py-1 text-center text-[10px] font-extrabold tracking-[0.2em] text-white">KHQR</div>
      <div className="flex items-center gap-2.5 p-2">
        <div className="relative size-[72px] shrink-0">
          <svg viewBox="0 0 25 25" shapeRendering="crispEdges" className="size-full" aria-hidden>
            <path stroke="#0f172a" d={QR} />
          </svg>
          <span className="absolute left-1/2 top-1/2 grid size-4 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-[#e1232e] text-[8px] font-bold text-white ring-2 ring-white">៛</span>
        </div>
        <div className="min-w-0 leading-tight">
          <div className="truncate text-[10px] text-slate-500">{shop}</div>
          <div className="mt-0.5 text-[15px] font-bold text-slate-900">{amount}</div>
        </div>
      </div>
    </div>
  );
}
