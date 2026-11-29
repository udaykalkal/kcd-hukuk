import { describe, expect, it } from "vitest";
import { bilirkisiTarifesi } from "./bilirkisiTarife";
const a = { tarih: "2026-01-01", kisi: "gercek", merci: "asliye-hukuk" };
describe("görevlendirme tarihindeki bilirkişi tarifesi", () => {
  it("uses the 2026 court fee or the legal-person amount", () => {
    expect(bilirkisiTarifesi(a, [])).toMatchObject({ ok: true, buyuk: "3.600,00 TL" });
    expect(bilirkisiTarifesi({ ...a, kisi: "tuzel" }, [])).toMatchObject({ ok: true, buyuk: "5.900,00 TL" });
  });
  it("uses only approved periods for later years and refuses overlapping publications", () => {
    const row = { a: "Asliye hukuk mahkemeleri | 2027-02-01 – 2027-12-31 | RG örneği", b: "4.321,00" };
    expect(bilirkisiTarifesi({ ...a, tarih: "2027-02-01" }, [row])).toMatchObject({ buyuk: "4.321,00 TL" });
    expect(bilirkisiTarifesi({ ...a, tarih: "2027-01-31" }, [row]).ok).toBe(false);
    expect(bilirkisiTarifesi({ ...a, tarih: "2027-02-01" }, [row, row]).ok).toBe(false);
  });
  it("distinguishes clarification from genuinely new questions", () => {
    expect(bilirkisiTarifesi({ ...a, rapor: "tamamlama" }, [])).toMatchObject({ buyuk: "0,00 TL" });
    expect(bilirkisiTarifesi({ ...a, rapor: "yeni-soru" }, []).ok).toBe(false);
  });
  it("requires the appointment period and documentary support", () => {
    for (const alan of [{ tarih: "2027-01-01" }, { tarih: "2025-12-26" }, { gider: "100" }, { takdir: "0" }]) {
      expect(bilirkisiTarifesi({ ...a, ...alan }, [])).toMatchObject({ ok: false });
    }
    expect(bilirkisiTarifesi({ ...a, takdir: "2800", karar: "Ara karar 4", gider: "250", belge: "Makbuz 8" }, [])).toMatchObject({ ok: true, buyuk: "3.050,00 TL" });
  });
});
