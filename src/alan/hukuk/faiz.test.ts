import { describe, expect, it } from "vitest";
import { faizHesapla, type FaizSatiri } from "./faiz";
import type { Kurus } from "../../cekirdek/para";

const k = (n: number) => n as Kurus;
const tek = (a: string, b: number): FaizSatiri[] => [{ a, b }];

const ikinci = faizHesapla(k(36_500_000), "2026-01-01", "2026-07-01", [
  { a: "2026-01-01", b: 24_000 },
  { a: "2026-04-01", b: 36_500 },
]);

describe("faizHesapla", () => {
  it("computes one period and rounds 1.190.136,986 kuruş once", () => {
    expect(faizHesapla(k(10_000_000), "2026-01-01", "2026-07-01", tek("2026-01-01", 24_000))).toEqual({
      ok: true,
      deger: {
        donemler: [{ baslangic: "2026-01-01", bitis: "2026-07-01", gun: 181, oran: 24_000, faiz: 1_190_137 }],
        gun: 181,
        faiz: 1_190_137,
        toplam: 11_190_137,
      },
      adimlar: [
        "01.01.2026 - 01.07.2026: 181 gün × %24 = 11.901,37 TL.",
        "181 gün. Faiz 11.901,37 TL. Toplam 111.901,37 TL.",
      ],
    });
  });

  it("sums the rounded periods", () => {
    expect(ikinci).toEqual({
      ok: true,
      deger: {
        donemler: [
          { baslangic: "2026-01-01", bitis: "2026-04-01", gun: 90, oran: 24_000, faiz: 2_160_000 },
          { baslangic: "2026-04-01", bitis: "2026-07-01", gun: 91, oran: 36_500, faiz: 3_321_500 },
        ],
        gun: 181,
        faiz: 5_481_500,
        toplam: 41_981_500,
      },
      adimlar: [
        "01.01.2026 - 01.04.2026: 90 gün × %24 = 21.600,00 TL.",
        "01.04.2026 - 01.07.2026: 91 gün × %36,5 = 33.215,00 TL.",
        "181 gün. Faiz 54.815,00 TL. Toplam 419.815,00 TL.",
      ],
    });
  });

  it("sorts rows and drops a row that starts on the end day", () => {
    const karisik = faizHesapla(k(36_500_000), "2026-01-01", "2026-07-01", [
      { a: "2026-07-01", b: 50_000 },
      { a: "2026-04-01", b: 36_500 },
      { a: "2026-01-01", b: 24_000 },
    ]);
    expect(karisik).toEqual(ikinci);
  });

  it("reads a typed Turkish date as the same period", () => {
    const tr = faizHesapla(k(10_000_000), "01.01.2026", "01.07.2026", tek("01.01.2026", 24_000));
    const iso = faizHesapla(k(10_000_000), "2026-01-01", "2026-07-01", tek("2026-01-01", 24_000));
    expect(tr).toEqual(iso);
  });

  it("counts the leap day and applies the rate already in force", () => {
    const sonuc = faizHesapla(k(36_500_000), "2026-02-01", "2026-04-01", [
      { a: "2026-01-01", b: 24_000 },
      { a: "2026-03-01", b: 36_500 },
    ]);
    expect(sonuc.ok).toBe(true);
    if (!sonuc.ok) return;
    expect(sonuc.deger.donemler.map((d) => [d.gun, d.faiz])).toEqual([
      [28, 672_000],
      [31, 1_131_500],
    ]);
    expect(sonuc.deger.faiz).toBe(1_803_500);
    expect(faizHesapla(k(36_500_000), "2024-01-01", "2024-07-01", tek("2024-01-01", 1_000)).ok).toBe(true);
    const artik = faizHesapla(k(36_500_000), "2024-01-01", "2024-07-01", tek("2024-01-01", 1_000));
    if (!artik.ok) return;
    expect(artik.deger.gun).toBe(182);
    expect(artik.deger.faiz).toBe(182_000);
  });

  it("refuses in the spec order", () => {
    expect(faizHesapla(k(0), "2026-01-01", "2026-01-01", [])).toEqual({ ok: false, kod: "tutar_gecersiz" });
    expect(faizHesapla(null, null, "2026-07-01", tek("2026-01-01", 24_000))).toEqual({ ok: false, kod: "tutar_gecersiz" });
    expect(faizHesapla(k(10_000_000), "2026-01-01", null, tek("2026-01-01", 24_000))).toEqual({
      ok: false,
      kod: "tarih_gecersiz",
    });
    expect(faizHesapla(k(10_000_000), " ", "2026-07-01", [])).toEqual({ ok: false, kod: "tarih_gecersiz" });
    expect(faizHesapla(k(10_000_000), "31.02.2026", "2026-07-01", [])).toEqual({ ok: false, kod: "tarih_gecersiz" });
    expect(faizHesapla(k(10_000_000), "2026-07-01", "2026-07-01", [])).toEqual({ ok: false, kod: "tarih_sirasi" });
    expect(faizHesapla(k(10_000_000), "2026-07-01", "2026-01-01", tek("2026-01-01", 24_000))).toEqual({
      ok: false,
      kod: "tarih_sirasi",
    });
    expect(faizHesapla(k(10_000_000), "2026-01-01", "2026-07-01", [])).toEqual({
      ok: false,
      kod: "resmi_deger_yok",
      p: { tablo: "Elle oran" },
    });
    expect(faizHesapla(k(10_000_000), "2026-01-01", "2026-07-01", [], "Yasal faiz")).toEqual({
      ok: false,
      kod: "resmi_deger_yok",
      p: { tablo: "Yasal faiz" },
    });
    expect(faizHesapla(k(36_500_000), "2026-01-01", "2026-07-01", tek("2026-03-01", 24_000))).toEqual({
      ok: false,
      kod: "oran_oncesi",
      p: { tarih: "2026-03-01" },
    });
  });

  it("does not round a fractional typed rate", () => {
    expect(faizHesapla(k(10_000_000), "2026-01-01", "2026-07-01", tek("2026-01-01", 24_000.4))).toEqual({
      ok: false,
      kod: "oran_gecersiz",
    });
  });
});
