import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const alias = {
  "@": fileURLToPath(new URL("./src", import.meta.url)),
  // `server-only` throws outside React Server Components; tests run in Node.
  "server-only": fileURLToPath(new URL("./tests/support/empty.ts", import.meta.url)),
};

export const TEST_DATABASE_URL = "postgresql://prettywe:prettywe_local_only@127.0.0.1:55433/prettywe_test";

export default defineConfig({
  resolve: { alias },
  test: {
    projects: [
      {
        resolve: { alias },
        test: { name: "unit", include: ["tests/unit/**/*.test.ts"], environment: "node" },
      },
      {
        resolve: { alias },
        test: {
          name: "integration",
          include: ["tests/integration/**/*.test.ts"],
          environment: "node",
          // One shared database: run files one after another.
          fileParallelism: false,
          globalSetup: ["tests/support/global-setup.ts"],
          setupFiles: ["tests/support/setup.ts"],
          env: {
            DATABASE_URL: process.env.TEST_DATABASE_URL ?? TEST_DATABASE_URL,
            SHIPPING_FLAT_FEE_PAISE: "7900",
            FREE_SHIPPING_THRESHOLD_PAISE: "99900",
            SHIP_TO_ALL_PINCODES: "true",
            RESEND_API_KEY: "",
            EMAIL_FROM: "",
          },
          testTimeout: 30_000,
          hookTimeout: 60_000,
        },
      },
    ],
  },
});
