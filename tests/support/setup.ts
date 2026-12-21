import { vi } from "vitest";

// Next.js cache APIs only work inside a Next.js server; they are no-ops in tests.
vi.mock("next/cache", () => ({
  cacheTag: () => {},
  cacheLife: () => {},
  revalidateTag: () => {},
  updateTag: () => {},
}));
