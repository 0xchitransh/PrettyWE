"use client";
import clsx from "clsx";
import { useState } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/primitives";
import { useFetch } from "./api";
import { Coupons } from "./coupons";
import { Orders } from "./orders";
import { Overview } from "./overview";
import { Products } from "./products";
const TABS = [
  { id: "overview", label: "Overview" },
  { id: "orders", label: "Orders" },
  { id: "products", label: "Products & stock" },
  { id: "coupons", label: "Coupons" },
] as const;
type Tab = (typeof TABS)[number]["id"];
export function AdminClient() {
  const me = useFetch<{ user: { name: string; role: string } | null }>("/api/auth/me");
  const [tab, setTab] = useState<Tab>("overview");
  if (me.loading) return <Skeleton className="h-72" />;
  if (me.data?.user?.role !== "ADMIN") {
    return (
      <div className="rounded-card border border-line bg-pearl p-6">
        <p>{me.data?.user ? "This account doesn't have admin access." : "Please sign in with your admin account."}</p>
        <ButtonLink href="/account" className="mt-4">
          Go to sign in
        </ButtonLink>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-6">
      <div role="tablist" aria-label="Admin sections" className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <Button key={t.id} role="tab" aria-selected={tab === t.id} size="sm" variant={tab === t.id ? "primary" : "secondary"} onClick={() => setTab(t.id)}>
            {t.label}
          </Button>
        ))}
      </div>
      <div role="tabpanel" className={clsx("min-w-0")}>
        {tab === "overview" && <Overview onOpenOrders={() => setTab("orders")} />}
        {tab === "orders" && <Orders />}
        {tab === "products" && <Products />}
        {tab === "coupons" && <Coupons />}
      </div>
    </div>
  );
}
