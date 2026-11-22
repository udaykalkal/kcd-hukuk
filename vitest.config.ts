import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/**/*.test.{ts,tsx}", "araclar/**/*.test.mjs"],
    environment: "node",
  },
});
