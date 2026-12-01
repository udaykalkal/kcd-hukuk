import { readFileSync } from "node:fs";

/** The text of every place file that screens.css lists, in load order: what the old single screens.css held. For tests that read the screens' rules. */
export function ekranCss(): string {
  const liste = readFileSync(new URL("./screens.css", import.meta.url), "utf8");
  return [...liste.matchAll(/@import "\.\/([^"]+)";/g)].map((m) => readFileSync(new URL(`./${m[1]}`, import.meta.url), "utf8")).join("\n");
}
