import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const KLASOR = resolve(process.cwd(), "src/ui/gorunum");

/** The text of every place file that screens.css lists, in load order: what the old single screens.css held. For tests that read the screens' rules. */
export function ekranCss(): string {
  const liste = readFileSync(resolve(KLASOR, "screens.css"), "utf8");
  return [...liste.matchAll(/@import "\.\/([^"]+)";/g)].map((m) => readFileSync(resolve(KLASOR, m[1] ?? ""), "utf8")).join("\n");
}
