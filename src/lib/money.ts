/** All money is stored and computed as integer paise (1 INR = 100 paise). */
export type Paise = number;

const inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
  minimumFractionDigits: 0,
});

const inrFormatterPrecise = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function assertPaise(value: number): asserts value is Paise {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`Invalid paise amount: ${value}`);
  }
}

/** Formats paise as INR. Whole rupees drop the decimals: ₹1,499. */
export function formatINR(paise: Paise): string {
  assertPaise(paise);
  return paise % 100 === 0
    ? inrFormatter.format(paise / 100)
    : inrFormatterPrecise.format(paise / 100);
}

export function rupees(amount: number): Paise {
  const paise = Math.round(amount * 100);
  assertPaise(paise);
  return paise;
}

/** Whole-number discount percentage, rounded down so it never overstates. */
export function discountPercent(pricePaise: Paise, mrpPaise: Paise): number {
  if (mrpPaise <= 0 || pricePaise >= mrpPaise) return 0;
  return Math.floor(((mrpPaise - pricePaise) / mrpPaise) * 100);
}
