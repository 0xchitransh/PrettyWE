import { describe, expect, it } from "vitest";
import { discountPercent, formatINR, rupees } from "@/lib/money";

describe("money", () => {
  it("formats whole rupees without decimals using Indian grouping", () => {
    expect(formatINR(149900)).toBe("₹1,499");
    expect(formatINR(12345600)).toBe("₹1,23,456");
  });

  it("keeps paise when present", () => {
    expect(formatINR(49950)).toBe("₹499.50");
  });

  it("rejects non-integer and negative paise", () => {
    expect(() => formatINR(10.5)).toThrow(RangeError);
    expect(() => formatINR(-1)).toThrow(RangeError);
  });

  it("converts rupees to integer paise", () => {
    expect(rupees(19.99)).toBe(1999);
  });

  it("rounds discounts down so they never overstate", () => {
    expect(discountPercent(129900, 179900)).toBe(27); // 27.79%
    expect(discountPercent(1000, 1000)).toBe(0);
    expect(discountPercent(2000, 1000)).toBe(0);
  });
});
