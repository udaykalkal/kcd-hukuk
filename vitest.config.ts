import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/**/*.test.{ts,tsx}", "araclar/**/*.test.mjs"],
    environment: "node",
    // threads start faster than forked processes; measured about a tenth off the whole run
    pool: "threads",
  },
});
