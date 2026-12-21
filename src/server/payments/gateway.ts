import "server-only";

import * as razorpay from "./razorpay";
import type { ProviderPayment } from "./razorpay";

export type { ProviderPayment };

/** The payment operations checkout needs. Tests swap in a fake implementation. */
export interface PaymentGateway {
  isConfigured(): boolean;
  publicKeyId(): string;
  keySecret(): string;
  createOrder(input: { amountPaise: number; receipt: string; orderId: string }): Promise<{ id: string; amountPaise: number }>;
  fetchPayment(paymentId: string): Promise<ProviderPayment>;
  capturePayment(paymentId: string, amountPaise: number): Promise<ProviderPayment>;
  fetchOrderPayments(providerOrderId: string): Promise<ProviderPayment[]>;
  refundPayment(paymentId: string, amountPaise: number, reason: string): Promise<{ id: string; status: string }>;
}

export const razorpayGateway: PaymentGateway = {
  isConfigured: () => razorpay.razorpayConfig().configured,
  publicKeyId: () => razorpay.razorpayConfig().keyId,
  keySecret: () => razorpay.razorpayConfig().keySecret,
  createOrder: razorpay.createProviderOrder,
  fetchPayment: razorpay.fetchPayment,
  capturePayment: razorpay.capturePayment,
  fetchOrderPayments: razorpay.fetchOrderPayments,
  refundPayment: razorpay.refundPayment,
};
