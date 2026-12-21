/**
 * Business rules and legal details that only the owner can decide.
 *
 * Every value set to `TODO_OWNER` is unknown. The UI hides features that
 * depend on an unknown value instead of inventing one. Replace each
 * `TODO_OWNER` with a real value (and get policy wording reviewed) before launch.
 */

export const TODO_OWNER = null;
type Owned<T> = T | typeof TODO_OWNER;

export interface BusinessConfig {
  legalEntityName: Owned<string>;
  registeredAddress: Owned<string>;
  gstin: Owned<string>;
  customerCare: {
    email: Owned<string>;
    phone: Owned<string>;
    hours: Owned<string>;
  };
  grievanceOfficer: {
    name: Owned<string>;
    designation: Owned<string>;
    email: Owned<string>;
    phone: Owned<string>;
  };
  shipping: {
    /** Orders at or above this value ship free. In paise. */
    freeShippingThresholdPaise: Owned<number>;
    flatShippingFeePaise: Owned<number>;
    dispatchWithinBusinessDays: Owned<number>;
    /** When false, only pincodes listed in the ServiceArea table are accepted. */
    shipToAllPincodes: boolean;
  };
  cod: {
    enabled: boolean;
    feePaise: Owned<number>;
    maxOrderValuePaise: Owned<number>;
  };
  returns: {
    /** Default return window in days. Per-product eligibility overrides this. */
    windowDays: Owned<number>;
    refundTimelineBusinessDays: Owned<number>;
  };
  /** Welcome offer for first orders. Only shown when a real coupon exists. */
  firstOrderOffer: Owned<{ code: string; description: string }>;
  social: {
    instagram: Owned<string>;
    pinterest: Owned<string>;
  };
  acceptedPaymentMethods: readonly ("UPI" | "Cards" | "Net banking" | "Wallets" | "COD")[];
}

function paiseFromEnv(name: string): number | null {
  const raw = process.env[name];
  if (raw === undefined || raw === "") return TODO_OWNER;
  const n = Number(raw);
  if (!Number.isSafeInteger(n) || n < 0) throw new Error(`${name} must be a non-negative integer number of paise.`);
  return n;
}

export const business: BusinessConfig = {
  legalEntityName: TODO_OWNER,
  registeredAddress: TODO_OWNER,
  gstin: TODO_OWNER,
  customerCare: { email: TODO_OWNER, phone: TODO_OWNER, hours: TODO_OWNER },
  grievanceOfficer: {
    name: TODO_OWNER,
    designation: TODO_OWNER,
    email: TODO_OWNER,
    phone: TODO_OWNER,
  },
  // Shipping amounts can be set per environment (see .env.example) so they can
  // change without a code release. Unset = unknown, and checkout stays closed.
  shipping: {
    freeShippingThresholdPaise: paiseFromEnv("FREE_SHIPPING_THRESHOLD_PAISE"),
    flatShippingFeePaise: paiseFromEnv("SHIPPING_FLAT_FEE_PAISE"),
    dispatchWithinBusinessDays: TODO_OWNER,
    shipToAllPincodes: process.env.SHIP_TO_ALL_PINCODES === "true",
  },
  cod: { enabled: false, feePaise: TODO_OWNER, maxOrderValuePaise: TODO_OWNER },
  returns: { windowDays: TODO_OWNER, refundTimelineBusinessDays: TODO_OWNER },
  firstOrderOffer: TODO_OWNER,
  social: { instagram: TODO_OWNER, pinterest: TODO_OWNER },
  // Razorpay supports these; confirm which ones are enabled on your account.
  acceptedPaymentMethods: ["UPI", "Cards", "Net banking"],
};

/** Shown next to any unresolved value so drafts are never mistaken for final. */
export const PENDING_LABEL = "To be confirmed";
