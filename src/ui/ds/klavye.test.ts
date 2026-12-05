import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { enterMi } from "./klavye";

const olay = (key: string, isComposing: boolean, keyCode: number) => ({ key, keyCode, nativeEvent: { isComposing } }) as unknown as Parameters<typeof enterMi>[0];

describe("Enter while a character is still being composed", () => {
  it("is not an Enter: neither while composing nor on the key that ends it", () => {
    expect(enterMi(olay("Enter", false, 13))).toBe(true);
    expect(enterMi(olay("Enter", true, 13))).toBe(false);
    // Safari reports the key that closes a composition with 229 and no flag
    expect(enterMi(olay("Enter", false, 229))).toBe(false);
    expect(enterMi(olay("a", false, 65))).toBe(false);
  });

  it("every box that acts on Enter asks the one helper", () => {
    // rows of a table are no text boxes: nothing is composed on them
    const satirlar = new Set(["Tablo.tsx", "MuvekkilMali.tsx", "AraPenceresi.tsx"]);
    const kok = resolve(process.cwd(), "src/ui");
    const kacanlar: string[] = [];
    const gez = (d: string) => {
      for (const g of readdirSync(d, { withFileTypes: true })) {
        const yol = join(d, g.name);
        if (g.isDirectory()) gez(yol);
        else if (/\.tsx$/.test(g.name) && !/\.test\./.test(g.name) && !satirlar.has(g.name)) {
          readFileSync(yol, "utf8").split("\n").forEach((s, i) => {
            if (/key\s*(===|!==)\s*"Enter"/.test(s)) kacanlar.push(`${g.name}:${i + 1}`);
          });
        }
      }
    };
    gez(kok);
    expect(kacanlar).toEqual([]);
  });
});
