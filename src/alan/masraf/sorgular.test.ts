import { describe, expect, it } from "vitest";
import { masrafEkleAcik, masrafSatirlari } from "./sorgular";

describe("masrafEkleAcik", () => {
  it("opens only for a copy", () => {
    expect(masrafEkleAcik("kopya")).toBe(true);
    expect(masrafEkleAcik("canli")).toBe(false);
    expect(masrafEkleAcik(undefined)).toBe(false);
  });
});

describe("masrafSatirlari", () => {
  it("stays unread when the ledger grid is absent", () => {
    expect(masrafSatirlari(undefined)).toEqual({ durum: "okunmadi", satirlar: [] });
  });

  it("reads a ledger row and prefers the gider cell", () => {
    const ok = masrafSatirlari([
      ["KCD NO", "TARİH", "NEVİ", "AÇIKLAMA", "GELİR", "GİDER"],
      ["X-0001", "01.02.2026", "Masraf", "Harç", "", "150,00"],
    ]);
    expect(ok.durum).toBe("okundu");
    expect(ok.satirlar[0]).toEqual({ kayit: "X-0001", tarih: "01.02.2026", nevi: "Masraf", aciklama: "Harç", tutar: "150,00" });
  });
});