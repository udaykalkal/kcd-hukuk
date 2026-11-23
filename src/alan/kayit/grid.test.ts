import { describe, expect, it } from "vitest";
import { dosyaGorevleri, dosyaNotlari, gorevSatirlari } from "./sorgular";

const GOREV = ["KCD NO", "DURUM", "GÖREV", "DOSYA NO"];
const NOT = ["KCD NO", "TARİH", "KİM", "KAYIT", "NOT", "TÜR"];

describe("görev ve not ızgarası", () => {
  it("does not invent a row when the cache has no grid", () => {
    expect(dosyaGorevleri(undefined, "D-0118")).toEqual([]);
    expect(dosyaNotlari(undefined, "D-0118")).toEqual([]);
  });

  it("reads only the case rows and hides a retired kayıt", () => {
    const gorev = [GOREV, ["G-0001", "Açık", "Dilekçe", "D-0118"], ["G-0002", "Açık", "Başka", "D-0199"], ["G-0024", "Açık", "Eski", "D-0118"]];
    expect(dosyaGorevleri(gorev, "D-0118", ["G-0024"]).map((s) => s.kayit)).toEqual(["G-0001"]);
    const notlar = [NOT, ["N-0001", "22.11.2026", "AY", "D-0118", "Kısa not", "not"], ["N-0009", "22.11.2026", "AY", "D-0118", "Eski", "not"]];
    expect(dosyaNotlari(notlar, "D-0118", ["N-0009"]).map((s) => s.kayit)).toEqual(["N-0001"]);
    expect(gorevSatirlari(gorev, ["G-0024"]).map((s) => s.kayit)).toEqual(["G-0001", "G-0002"]);
    expect(gorevSatirlari(undefined)).toEqual([]);
  });
});
