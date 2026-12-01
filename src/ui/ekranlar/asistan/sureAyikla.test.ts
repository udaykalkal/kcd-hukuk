import { describe, expect, it } from "vitest";
import { sureSatirlari } from "./sureAyikla";

describe("the dates of a takvim answer", () => {
  it("one row per line with a date, bullets removed, the date as GG.AA.YYYY", () => {
    const r = sureSatirlari("Tarihler:\n- 3.2.2026 · Tebliğ (Dava dilekçesi)\n1) 17.02.2026 · Cevap süresi: tebliğden itibaren 2 hafta\nSüre yok burada\n* 31/12/2026 · Duruşma");
    expect(r.map((x) => x.tarih)).toEqual(["03.02.2026", "17.02.2026", "31.12.2026"]);
    expect(r[0]?.satir).toBe("3.2.2026 · Tebliğ (Dava dilekçesi)");
  });
  it("a text with no date gives nothing; an impossible month is not a date", () => {
    expect(sureSatirlari("Süre ifadesi yok")).toEqual([]);
    expect(sureSatirlari("- 12.15.2026 hatalı")).toEqual([]);
  });
});
