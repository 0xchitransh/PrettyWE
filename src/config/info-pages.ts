import { business, PENDING_LABEL } from "./business";
import { formatINR } from "@/lib/money";

/**
 * Information and policy pages. These are DRAFT STRUCTURES, not final policy
 * text. Every page marked `legalReview` must be written or approved by a
 * qualified lawyer before launch. Unknown values come from business.ts.
 */

export interface InfoSection {
  heading: string;
  body: string[];
}

export interface InfoPage {
  slug: string;
  title: string;
  description: string;
  legalReview: boolean;
  sections: InfoSection[];
}

const v = (value: string | number | null, format?: (x: number) => string) =>
  value == null ? `[${PENDING_LABEL}]` : typeof value === "number" && format ? format(value) : String(value);

const days = (n: number) => `${n} days`;

export function getInfoPages(): InfoPage[] {
  const s = business.shipping;
  const r = business.returns;
  const g = business.grievanceOfficer;
  const care = business.customerCare;
  return [
    {
      slug: "about",
      title: "About PRETTYWE",
      description: "The story behind PRETTYWE, a feminine fashion and lifestyle boutique.",
      legalReview: false,
      sections: [
        {
          heading: "A little magic in every detail",
          body: [
            "PRETTYWE is a fashion and lifestyle boutique for girls and women in India: clothing, bags, jewellery, hair accessories, footwear, watches, sunglasses, beauty and gifts.",
            "We are getting ready to launch. The products you see today are demonstration items so we can test the shopping experience.",
          ],
        },
      ],
    },
    {
      slug: "contact",
      title: "Contact Us",
      description: "How to reach PRETTYWE customer care.",
      legalReview: false,
      sections: [
        {
          heading: "Customer care",
          body: [`Email: ${v(care.email)}`, `Phone: ${v(care.phone)}`, `Hours: ${v(care.hours)}`],
        },
        {
          heading: "Registered business",
          body: [`${v(business.legalEntityName)}`, `${v(business.registeredAddress)}`, `GSTIN: ${v(business.gstin)}`],
        },
        { heading: "Grievances", body: ["For complaints, please see our Grievance Redressal page."] },
      ],
    },
    {
      slug: "faqs",
      title: "FAQs",
      description: "Answers to common questions about orders, payments, delivery and returns.",
      legalReview: false,
      sections: [
        { heading: "Which payment methods will you accept?", body: ["UPI and cards through Razorpay. Cash on delivery only where it is enabled for your pincode and order."] },
        { heading: "Do you store my card details?", body: ["No. Card details are entered on Razorpay's secure checkout and never reach our servers."] },
        { heading: "How do I find my size?", body: ["Every clothing, footwear and ring listing has a size guide with measurements next to the size selector."] },
        { heading: "When will my order arrive?", body: [`Delivery estimates will be shown for your pincode at checkout. Dispatch time: ${v(s.dispatchWithinBusinessDays, (n) => `within ${n} business days`)}.`] },
      ],
    },
    {
      slug: "shipping",
      title: "Shipping Policy",
      description: "Delivery areas, charges and timelines for PRETTYWE orders.",
      legalReview: true,
      sections: [
        {
          heading: "Charges",
          body: [
            `Standard shipping fee: ${v(s.flatShippingFeePaise, formatINR)}.`,
            `Free shipping on orders above: ${v(s.freeShippingThresholdPaise, formatINR)}.`,
            `Cash on delivery fee: ${business.cod.enabled ? v(business.cod.feePaise, formatINR) : "Cash on delivery is not currently offered."}`,
          ],
        },
        { heading: "Timelines", body: [`Orders are dispatched ${v(s.dispatchWithinBusinessDays, (n) => `within ${n} business days`)}. Estimated delivery dates are shown at checkout once courier data is connected.`] },
      ],
    },
    {
      slug: "returns",
      title: "Return & Refund Policy",
      description: "How returns, exchanges and refunds work at PRETTYWE.",
      legalReview: true,
      sections: [
        { heading: "Return window", body: [`Eligible items can be returned within ${v(r.windowDays, days)} of delivery. Each product page states whether that item is eligible.`] },
        { heading: "Refunds", body: [`Approved refunds are issued to the original payment method within ${v(r.refundTimelineBusinessDays, (n) => `${n} business days`)}.`] },
        { heading: "Conditions", body: [`[${PENDING_LABEL}: condition of returned items, non-returnable categories, damaged or incorrect items, exchanges and cancellations.]`] },
      ],
    },
    {
      slug: "privacy",
      title: "Privacy Policy",
      description: "How PRETTYWE collects, uses and protects your personal data.",
      legalReview: true,
      sections: [
        {
          heading: "What this policy will cover",
          body: [
            "The personal data we collect (such as name, phone, email and delivery address), why we collect it, how long we keep it, who we share it with (payment, delivery and email providers), and how to access, correct or delete it.",
            "It will be written to meet the Digital Personal Data Protection Act, 2023 and the DPDP Rules, 2025.",
          ],
        },
        { heading: "Today", body: ["Your bag, wishlist and motion setting are stored only in your own browser. We do not collect personal data on this site yet."] },
        { heading: "Contact", body: [`Questions about your data: ${v(g.email)}`] },
      ],
    },
    {
      slug: "terms",
      title: "Terms & Conditions",
      description: "The terms that apply when you use PRETTYWE and place an order.",
      legalReview: true,
      sections: [
        {
          heading: "Status",
          body: [`These terms are being prepared and will be published before PRETTYWE accepts orders. Seller: ${v(business.legalEntityName)}.`],
        },
      ],
    },
    {
      slug: "grievance",
      title: "Grievance Redressal",
      description: "How to raise a complaint with PRETTYWE's Grievance Officer.",
      legalReview: true,
      sections: [
        {
          heading: "Grievance Officer",
          body: [`Name: ${v(g.name)}`, `Designation: ${v(g.designation)}`, `Email: ${v(g.email)}`, `Phone: ${v(g.phone)}`],
        },
        { heading: "How complaints are handled", body: [`[${PENDING_LABEL}: acknowledgement and resolution timelines, as required by the Consumer Protection (E-Commerce) Rules, 2020.]`] },
      ],
    },
  ];
}

export function getInfoPage(slug: string): InfoPage | undefined {
  return getInfoPages().find((p) => p.slug === slug);
}
