import { describe, expect, it } from "vitest";
import { bilirkisiTarifesi } from "./bilirkisiTarife";
const a = { tarih: "2026-01-01", kisi: "gercek", merci: "asliye-hukuk" };
// R-17 (2.22): the amounts are read from the table's rows only (the office enters the 2026 rows; no built-in figure)
const R26 = [
  { a: "Asliye hukuk mahkemeleri | 2026-01-01 – 2026-12-31 | RG 26.12.2025 / 33119", b: "3.600,00" },
  { a: "Özel hukuk tüzel kişisi | 2026-01-01 – 2026-12-31 | RG 26.12.2025 / 33119", b: "5.900,00" },
];
describe("görevlendirme tarihindeki bilirkişi tarifesi", () => {
  it("uses the 2026 court fee or the legal-person amount", () => {
    expect(bilirkisiTarifesi(a, R26)).toMatchObject({ ok: true, buyuk: "3.600,00 TL" });
    expect(bilirkisiTarifesi({ ...a, kisi: "tuzel" }, R26)).toMatchObject({ ok: true, buyuk: "5.900,00 TL" });
    // R-17: with no row for that day and category there is no figure (the built-in 2026 amounts are gone)
    expect(bilirkisiTarifesi(a, []).ok).toBe(false);
  });
  it("uses only approved periods for later years and refuses overlapping publications", () => {
    const row = { a: "Asliye hukuk mahkemeleri | 2027-02-01 – 2027-12-31 | RG örneği", b: "4.321,00" };
    expect(bilirkisiTarifesi({ ...a, tarih: "2027-02-01" }, [row])).toMatchObject({ buyuk: "4.321,00 TL" });
    expect(bilirkisiTarifesi({ ...a, tarih: "2027-01-31" }, [row]).ok).toBe(false);
    expect(bilirkisiTarifesi({ ...a, tarih: "2027-02-01" }, [row, row]).ok).toBe(false);
  });
  it("distinguishes clarification from genuinely new questions", () => {
    expect(bilirkisiTarifesi({ ...a, rapor: "tamamlama" }, R26)).toMatchObject({ buyuk: "0,00 TL" });
    expect(bilirkisiTarifesi({ ...a, rapor: "yeni-soru" }, R26).ok).toBe(false);
  });
  it("requires the appointment period and documentary support", () => {
    for (const alan of [{ tarih: "2027-01-01" }, { tarih: "2025-12-26" }, { gider: "100" }, { takdir: "0" }]) {
      expect(bilirkisiTarifesi({ ...a, ...alan }, R26)).toMatchObject({ ok: false });
    }
    expect(bilirkisiTarifesi({ ...a, takdir: "2800", karar: "Ara karar 4", gider: "250", belge: "Makbuz 8" }, R26)).toMatchObject({ ok: true, buyuk: "3.050,00 TL" });
  });
});
