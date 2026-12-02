import { describe, expect, it } from "vitest";
// @ts-expect-error: the relay's own module, plain JavaScript without types
import { TABLO_IZLEME } from "./hesapDayanaklari.mjs";
import { RESMI_TABLOLAR } from "../../src/alan/hukuk/tablolar";

/** 20-S-02: completeness by the whole list. Every official table of the program is either watched by a named source or says "manual". */
describe("every official table is named as watched or manual", () => {
  it("the list and the program's tables are the same set", () => {
    expect(Object.keys(TABLO_IZLEME).sort()).toEqual(RESMI_TABLOLAR.map((t) => t.ad).sort());
  });
  it.each(RESMI_TABLOLAR.map((t) => [t.ad] as const))("%s has a source or an explicit manual mark", (ad) => {
    const k = (TABLO_IZLEME as Record<string, { kaynak: string | null; ne: string }>)[ad];
    expect(k, ad).toBeTruthy();
    expect(k.kaynak === null || /^[a-z0-9-]+$/.test(k.kaynak)).toBe(true);
    expect(k.ne.length).toBeGreaterThan(5);
  });
});
