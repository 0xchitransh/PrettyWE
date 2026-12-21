import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { PageIntro } from "@/components/catalog/catalog-view";
import { Skeleton } from "@/components/ui/primitives";
import { razorpayConfig } from "@/server/payments/razorpay";
import { CheckoutClient } from "./checkout-client";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

async function CheckoutWithConfig() {
  await connection(); // read payment configuration at request time, not build time
  const cfg = razorpayConfig();
  return <CheckoutClient paymentsReady={cfg.configured} testMode={cfg.testMode} />;
}

export default function CheckoutPage() {
  return (
    <div className="container-pw py-8">
      <PageIntro eyebrow="Secure checkout" title="Checkout" />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <CheckoutWithConfig />
      </Suspense>
    </div>
  );
}
