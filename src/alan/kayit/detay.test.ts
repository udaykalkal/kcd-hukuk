import { describe, expect, it } from "vitest";
import { dosyaGorevleri, dosyaNotlari, kayitDetayi, sureNolulari } from "./sorgular";

const GOREV = [
  ["KCD NO", "DURUM", "SON TARİH", "SAAT", "GÖREV", "DOSYA NO", "TÜR", "TAMAMLANMA"],
  ["G-0001-ab", "Açık", "25.11.2026", "10:00", "Harç yatır", "D-0001", "", ""],
  ["G-0002-ab", "Tamamlandı", "2026-11-20", "", "Eski iş", "D-0001", "Toplantı", "21.11.2026"],
];
const NOT = [["KCD NO", "NOT", "KAYIT"], ["N-0001-ab", "Aradı", "D-0001"]];
const SURE = [["KCD NO", "DOSYA NO", "SÜRE TÜRÜ", "SON GÜN", "GÜVENLİ SON GÜN", "DURUM"], ["E-0007-ab", "D-0001", "Cevap", "2026-12-17", "2026-12-16", "Onaylandı"]];

describe("kayitDetayi", () => {
  it("bir satırı alan adlarıyla verir; günler YYYY-AA-GG olur", () => {
    expect(kayitDetayi(GOREV, "gorev", "G-0001-ab")).toMatchObject({ gorev: "Harç yatır", son: "2026-11-25", saat: "10:00", durum: "Açık" });
    expect(kayitDetayi(SURE, "sure", "E-0007-ab")).toMatchObject({ tur: "Cevap", son: "2026-12-17", guvenli: "2026-12-16" });
    expect(kayitDetayi(NOT, "not", "N-0001-ab")).toMatchObject({ not: "Aradı" });
  });

  it("olmayan ve SİLİNENLER'deki numara için undefined verir (büyük küçük harf fark etmez)", () => {
    expect(kayitDetayi(GOREV, "gorev", "G-0999-ab")).toBeUndefined();
    expect(kayitDetayi(GOREV, "gorev", "G-0001-ab", ["G-0001-AB"])).toBeUndefined();
  });
});

describe("dosya listeleri", () => {
  it("SİLİNENLER'deki görev ve not, numaranın harf büyüklüğü farklı olsa da listeden çıkar", () => {
    expect(dosyaGorevleri(GOREV, "D-0001", ["G-0001-AB"]).map((g) => g.kayit)).toEqual(["G-0002-ab"]);
    expect(dosyaGorevleri(GOREV, "D-0001")[1]).toMatchObject({ tur: "Toplantı", tamamlanma: "21.11.2026" });
    expect(dosyaNotlari(NOT, "D-0001", ["N-0001-AB"])).toEqual([]);
  });
});

describe("sureNolulari", () => {
  it("numarasız açık süreye SÜRELER satırından numarasını koyar", () => {
    const acik = [{ kayitNo: "", baslik: "Cevap", sonGun: "2026-12-17" }, { kayitNo: "E-1", baslik: "Başka", sonGun: "2026-12-20" }];
    expect(sureNolulari(acik, SURE, "D-0001").map((a) => a.kayitNo)).toEqual(["E-0007-ab", "E-1"]);
    expect(sureNolulari(acik, SURE, "D-0002")[0]?.kayitNo).toBe("");
  });
});
