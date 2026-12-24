"use client";
import { Skeleton } from "@/components/ui/primitives";
import { formatINR } from "@/lib/money";
import { useFetch } from "./api";
import { Notice, label } from "./ui";
interface Stats {
  ordersByStatus: Record<string, number>;
  revenuePaise: number;
  today: { orders: number; revenuePaise: number };
  lowStock: { sku: string; name: string; available: number }[];
  newsletterSubscribers: number;
  customers: number;
}
export function Overview({ onOpenOrders }: { onOpenOrders: () => void }) {
  const { data, error } = useFetch<Stats>("/api/admin/stats");
  if (error) return <Notice tone="bad">{error}</Notice>;
  if (!data) return <Skeleton className="h-48" />;
  const todo = (["confirmed", "packed", "return_requested"] as const).map((s) => [s, data.ordersByStatus[s] ?? 0] as const);
  const card = "rounded-card border border-line bg-pearl p-5";
  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className={card}><p className="text-sm text-muted">Paid today</p><p className="text-2xl font-bold">{data.today.orders} · {formatINR(data.today.revenuePaise)}</p></div>
        <div className={card}><p className="text-sm text-muted">Revenue (open and completed orders)</p><p className="text-2xl font-bold">{formatINR(data.revenuePaise)}</p></div>
        <div className={card}><p className="text-sm text-muted">Customers</p><p className="text-2xl font-bold">{data.customers}</p></div>
        <div className={card}><p className="text-sm text-muted">Newsletter subscribers</p><p className="text-2xl font-bold">{data.newsletterSubscribers}</p></div>
      </div>
      <section className={card} aria-labelledby="todo-h">
        <h2 id="todo-h" className="text-h3">Needs action</h2>
        <ul className="mt-3 flex flex-wrap gap-6">
          {todo.map(([s, n]) => (
            <li key={s}><span className="text-2xl font-bold">{n}</span> <span className="text-sm text-muted">{s === "confirmed" ? "to pack" : s === "packed" ? "to ship" : "return requests"}</span></li>
          ))}
        </ul>
        <button type="button" onClick={onOpenOrders} className="mt-3 min-h-11 text-sm font-semibold text-berry underline">Open orders</button>
      </section>
      <section className={card} aria-labelledby="low-h">
        <h2 id="low-h" className="text-h3">Low or sold-out stock</h2>
        {data.lowStock.length === 0 ? <p className="mt-2 text-muted">Nothing is running low.</p> : (
          <ul className="mt-3 divide-y divide-line text-sm">
            {data.lowStock.map((v) => <li key={v.sku} className="flex justify-between gap-3 py-2"><span>{v.name} <span className="text-muted">({v.sku})</span></span><strong>{v.available} left</strong></li>)}
          </ul>
        )}
      </section>
      <p className="text-sm text-muted">Orders by status: {Object.entries(data.ordersByStatus).map(([s, n]) => `${label(s)} ${n}`).join(" · ") || "none yet"}</p>
    </div>
  );
}
