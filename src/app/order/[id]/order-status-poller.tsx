"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

/** Re-checks the order every few seconds while the payment is being confirmed. */
export function OrderStatusPoller() {
  const router = useRouter();
  const [gaveUp, setGaveUp] = useState(false);
  useEffect(() => {
    let n = 0;
    const id = window.setInterval(() => {
      n++;
      if (n > 20) {
        window.clearInterval(id);
        setGaveUp(true);
        return;
      }
      router.refresh();
    }, 3000);
    return () => window.clearInterval(id);
  }, [router]);
  return (
    <p className="mt-4 text-sm text-muted" role="status">
      {gaveUp ? "Still waiting on the bank. If money left your account, your order will be confirmed automatically, or refunded." : "Checking with the bank…"}
    </p>
  );
}
