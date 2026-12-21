import { createHmac } from "node:crypto";
import type { PaymentGateway, ProviderPayment } from "@/server/payments/gateway";

export const FAKE_SECRET = "test_key_secret";

/** In-memory stand-in for Razorpay, so payment flows can be tested without network access. */
export function fakeGateway() {
  let n = 0;
  const orders = new Map<string, number>();
  const payments = new Map<string, ProviderPayment>();
  const refunds: { paymentId: string; amountPaise: number; reason: string }[] = [];
  let failCreate = false;

  const gateway: PaymentGateway = {
    isConfigured: () => true,
    publicKeyId: () => "rzp_test_fake",
    keySecret: () => FAKE_SECRET,
    async createOrder({ amountPaise }) {
      if (failCreate) throw new Error("provider down");
      const id = `order_fake_${++n}`;
      orders.set(id, amountPaise);
      return { id, amountPaise };
    },
    async fetchPayment(id) {
      const p = payments.get(id);
      if (!p) throw new Error("no such payment");
      return p;
    },
    async capturePayment(id) {
      const p = payments.get(id)!;
      p.status = "captured";
      return p;
    },
    async fetchOrderPayments(orderId) {
      return [...payments.values()].filter((p) => p.orderId === orderId);
    },
    async refundPayment(paymentId, amountPaise, reason) {
      refunds.push({ paymentId, amountPaise, reason });
      return { id: `rfnd_fake_${refunds.length}`, status: "processed" };
    },
  };

  return {
    gateway,
    refunds,
    setFailCreate: (v: boolean) => (failCreate = v),
    /** Simulates the customer paying in Razorpay Checkout. */
    pay(providerOrderId: string, status: ProviderPayment["status"] = "captured", amountPaise?: number): ProviderPayment {
      const p: ProviderPayment = {
        id: `pay_fake_${payments.size + 1}`,
        orderId: providerOrderId,
        status,
        amountPaise: amountPaise ?? orders.get(providerOrderId)!,
        currency: "INR",
        method: "upi",
        errorCode: status === "failed" ? "BAD_REQUEST_ERROR" : null,
        errorDescription: status === "failed" ? "Payment declined by bank" : null,
      };
      payments.set(p.id, p);
      return p;
    },
    sign(providerOrderId: string, paymentId: string) {
      return createHmac("sha256", FAKE_SECRET).update(`${providerOrderId}|${paymentId}`).digest("hex");
    },
  };
}
