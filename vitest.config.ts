import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // the page-side plug is also proven against the relay's own store code (hizmet/aktarici/tabloSayfa.test.ts)
    include: ["src/**/*.test.{ts,tsx}", "araclar/**/*.test.mjs", "hizmet/aktarici/*.test.ts"],
    environment: "node",
    // the default pool (separate processes): the threads pool was a tenth faster but crashed the runner now and then
    // ("Abort trap", "Bus error", exit 134/139) with no test at fault
  },
});
