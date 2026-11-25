import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/**/*.test.{ts,tsx}", "araclar/**/*.test.mjs"],
    environment: "node",
    // the default pool (separate processes): the threads pool was a tenth faster but crashed the runner now and then
    // ("Abort trap", "Bus error", exit 134/139) with no test at fault
  },
});
