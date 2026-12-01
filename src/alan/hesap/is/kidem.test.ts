import { describe, expect, it } from "vitest";
import { kidemTanim } from "./kidem";
import { kidemTavaniGunde } from "../../hukuk/kidemTavani";

/** The table as the office stores it: the old single row (no dates) and a row typed later with its period. */
const ESKI = { a: "Kıdem tazminatı tavanı", b: "64.948,77" };
const YENI = { a: "2027-01-01 – 2027-06-30", b: "70.000,00" };

const girdi = { giris: "2015-03-01", aylik: "100.000,00", damga: "0,759" };

describe("kıdem tavanı: dönem tablodan okunur, kodda sabit değil", () => {
  it("the stored single ceiling is read as the 2026-07-01..2026-12-31 row", () => {
    expect(kidemTavaniGunde([ESKI], "2026-10-15")).toMatchObject({ ok: true, b: "64.948,77", bas: "2026-07-01", son: "2026-12-31" });
    expect(kidemTavaniGunde([ESKI], "2027-03-10")).toMatchObject({ ok: false });
  });

  it("termination 2026-10-15 uses the 2026-07-01 row, 2027-03-10 uses the 2027-01-01 row", () => {
    const tablo = [ESKI, YENI];
    const eski = kidemTavaniGunde(tablo, "2026-10-15");
    const yeni = kidemTavaniGunde(tablo, "2027-03-10");
    expect(eski).toMatchObject({ ok: true, b: "64.948,77" });
    expect(yeni).toMatchObject({ ok: true, b: "70.000,00", bas: "2027-01-01" });
    const h = kidemTanim.hesapla({ ...girdi, cikis: "2027-03-10", tavan: yeni.ok ? yeni.b : "" });
    expect(h.ok).toBe(true);
    // the ceiling of that row is what limited the pay
    expect(h.ok ? h.satirlar.some((s) => s.ne.includes("70.000,00")) : false).toBe(true);
  });

  it("a date with no row gives no figure, and the calculator names the date", () => {
    expect(kidemTavaniGunde([ESKI, YENI], "2027-09-01")).toMatchObject({ ok: false, neden: "yok" });
    const h = kidemTanim.hesapla({ ...girdi, cikis: "2027-09-01" });
    expect(h.ok).toBe(false);
    expect(h.ok ? "" : h.metin).toContain("01.09.2027");
  });

  it("a typed ceiling is no longer refused for a date outside a period fixed in the code", () => {
    const h = kidemTanim.hesapla({ ...girdi, cikis: "2027-03-10", tavan: "70.000,00" });
    expect(h.ok).toBe(true);
  });

  it("two rows that both cover the day are not guessed between", () => {
    expect(kidemTavaniGunde([ESKI, { a: "2026-10-01 – 2027-03-31", b: "1,00" }], "2026-11-01")).toMatchObject({ ok: false, neden: "cakisma" });
  });
});
