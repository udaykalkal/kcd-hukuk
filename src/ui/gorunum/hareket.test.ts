import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/** 2.33: a movement explains a change and takes one of the two speeds (`--t-fast`, `--t-mid`); only a wait goes on and on. */
const BEKLEYEN = /(?:ds-don|yt-nabiz|as2-nefes) [\d.]+s[^;}]*infinite/;

describe("movement in the style sheets", () => {
  it("uses the two speeds; its own timing belongs only to a wait that is still going", () => {
    const kok = "src/ui/gorunum";
    const bulunan: string[] = [];
    for (const ad of readdirSync(kok).filter((a) => a.endsWith(".css") && a !== "tokens.css")) {
      for (const m of readFileSync(join(kok, ad), "utf8").matchAll(/(?<![\w-])(?:transition|animation)(?:-duration)?\s*:\s*([^;}]+)/g)) {
        const deger = m[1] as string;
        if (/(?<![\w.-])\d*\.?\d+m?s(?![\w-])/.test(deger) && !BEKLEYEN.test(deger)) bulunan.push(`${ad}: ${deger.trim()}`);
      }
    }
    expect(bulunan).toEqual([]);
  });
});
