export type Ortam = "claude" | "uygulama";

/** Which host is running. Screens never read this themselves (docs/MIMARI.md §1). Returning "uygulama" does not read a cell. */
export function ortam(): Ortam {
  const k = (globalThis as { claude?: { use?: unknown } }).claude;
  return k && typeof k.use === "function" ? "claude" : "uygulama";
}
