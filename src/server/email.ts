import "server-only";

import { site } from "@/config/site";
import { formatINR } from "@/lib/money";

/**
 * Transactional email through Resend's HTTP API. Without RESEND_API_KEY and
 * EMAIL_FROM nothing is sent, and the result says so; we never report an
 * email as delivered when it wasn't.
 */

export type EmailResult = { sent: true; id: string } | { sent: false; reason: string };

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

async function send(to: string, subject: string, html: string, text: string): Promise<EmailResult> {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!key || !from) return { sent: false, reason: "Email provider not configured (RESEND_API_KEY, EMAIL_FROM)." };
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [to], subject, html, text }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return { sent: false, reason: `Email provider returned ${res.status}.` };
    const body = (await res.json()) as { id?: string };
    return { sent: true, id: body.id ?? "" };
  } catch (e) {
    return { sent: false, reason: e instanceof Error ? e.message : "Email request failed." };
  }
}

export interface OrderEmail {
  to: string;
  fullName: string;
  number: string;
  orderUrl: string;
  items: { productName: string; variantLabel: string; quantity: number; lineTotalPaise: number }[];
  subtotalPaise: number;
  discountPaise: number;
  shippingPaise: number;
  totalPaise: number;
}

/** Brand header for emails. PNG, because Gmail and Outlook block SVG. */
const logoHeader = () =>
  `<p style="margin:0 0 20px"><a href="${site.url}"><img src="${site.url}/brand/logo/logo-email.png" alt="${site.name}" width="240" style="display:block;border:0;height:auto;max-width:240px"></a></p>`;

export function sendOrderConfirmation(o: OrderEmail): Promise<EmailResult> {
  const rows = o.items
    .map((i) => `<tr><td>${escapeHtml(i.productName)}<br><small>${escapeHtml(i.variantLabel)} × ${i.quantity}</small></td><td align="right">${formatINR(i.lineTotalPaise)}</td></tr>`)
    .join("");
  const html = `<div style="font-family:Arial,sans-serif;color:#34302F;max-width:560px">
${logoHeader()}
<h1 style="color:#762D43;font-family:Georgia,serif">Thank you, ${escapeHtml(o.fullName)}!</h1>
<p>Your ${site.name} order <strong>${o.number}</strong> is confirmed.</p>
<table width="100%" cellpadding="6" style="border-collapse:collapse">${rows}
<tr><td>Subtotal</td><td align="right">${formatINR(o.subtotalPaise)}</td></tr>
${o.discountPaise ? `<tr><td>Discount</td><td align="right">−${formatINR(o.discountPaise)}</td></tr>` : ""}
<tr><td>Shipping</td><td align="right">${o.shippingPaise ? formatINR(o.shippingPaise) : "Free"}</td></tr>
<tr><td><strong>Total paid</strong></td><td align="right"><strong>${formatINR(o.totalPaise)}</strong></td></tr></table>
<p><a href="${o.orderUrl}" style="color:#762D43">View your order</a></p></div>`;
  const text = `Thank you, ${o.fullName}! Your ${site.name} order ${o.number} is confirmed. Total paid: ${formatINR(o.totalPaise)}. View it at ${o.orderUrl}`;
  return send(o.to, `Your ${site.name} order ${o.number} is confirmed`, html, text);
}

export function sendPasswordReset(to: string, name: string, resetUrl: string): Promise<EmailResult> {
  const html = `<div style="font-family:Arial,sans-serif;color:#34302F;max-width:560px">
${logoHeader()}
<h1 style="color:#762D43;font-family:Georgia,serif">Reset your password</h1>
<p>Hi ${escapeHtml(name)}, we got a request to reset your ${site.name} password.</p>
<p><a href="${resetUrl}" style="color:#762D43">Choose a new password</a>. This link works once and expires in 1 hour.</p>
<p>If you didn't ask for this, you can ignore this email. Your password won't change.</p></div>`;
  const text = `Hi ${name}, reset your ${site.name} password here (valid for 1 hour, one use): ${resetUrl}\nIf you didn't ask for this, ignore this email.`;
  return send(to, `Reset your ${site.name} password`, html, text);
}
