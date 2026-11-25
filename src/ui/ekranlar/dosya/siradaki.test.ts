import { describe, expect, it } from "vitest";
import { siradakiler } from "./siradaki";

const D = (tarih: string, saat: string, p: Record<string, string> = {}) => ({ kayit: `E-${saat}`, tarih, saat, mahkeme: "İstanbul 23. İş Mahkemesi", esas: "2025/385", ...p });

describe("siradakiler: the next thing respects the clock", () => {
  it("at 15:00 a 10:35 hearing waits for its result and is listed first, never as the next date", () => {
    const sira = siradakiler([D("25.11.2026", "10:35"), D("30.11.2026", "10:00")], "", [], "2026-11-25T15:00");
    expect(sira.map((r) => [r.bekliyor ?? false, r.ton])).toEqual([[true, "bekliyor"], [false, "yakin"]]);
    expect(sira[0]).toMatchObject({ zaman: "bugün 10:35", ne: "Duruşmanın sonucu bekleniyor", kayit: "E-10:35" });
    expect(sira.find((r) => !r.bekliyor)?.zaman).toBe("30.11.2026 10:00");
  });
  it("a later hearing of today is still next, in the urgent tone", () => {
    const sira = siradakiler([D("25.11.2026", "16:00")], "", [], "2026-11-25T15:00");
    expect(sira[0]).toMatchObject({ ton: "acil" });
    expect(sira[0]?.bekliyor).toBeUndefined();
  });
  it("a hearing with a result is not waiting; with only the day nothing has passed", () => {
    expect(siradakiler([D("25.11.2026", "10:35", { sonuc: "Ertelendi" })], "", [], "2026-11-25T15:00")[0]?.bekliyor).toBeUndefined();
    expect(siradakiler([D("25.11.2026", "10:35")], "", [], "2026-11-25")[0]?.bekliyor).toBeUndefined();
  });
});
