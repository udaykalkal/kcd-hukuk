import { describe, expect, it } from "vitest";
import { kur } from "../oturum/sahteKur";
import { hesapOkumaciKur } from "./hesapModul";

describe("20-K-03: the reader of a connected office", () => {
  it("reads a table the office entered through the session, by the day asked", async () => {
    const { o } = await kur();
    expect(hesapOkumaciKur(null, "2026-11-23")).toBeNull();
    await o.komut("resmiTabloSatirEkle", { komutId: "r1", tablo: "yasal-faiz", a: "01.01.2026", b: "24" });
    const m = o.al().magaza;
    const okuma = hesapOkumaciKur(m, "2026-11-23");
    expect(okuma?.oranlar("yasal-faiz")).toEqual([{ a: "2026-01-01", b: 24000 }]);
    expect(okuma?.metin("yasal-faiz", "2026-05-01")).toBe("24");
    expect(okuma?.metin("yasal-faiz", "2025-05-01")).toBeUndefined();
  });

  it("a whole tariff goes into the office in one command (20-K-10), and a calculation of its year reads it", async () => {
    const { o } = await kur();
    const y = await o.komut("resmiTabloTopluYaz", { komutId: "t1", tablo: "kdv-oranlari", satirlar: [{ a: "2027 · Genel KDV oranı", b: "20" }, { a: "2027 · 1. indirimli KDV oranı", b: "10" }] });
    expect(y.yanit).toMatchObject({ durum: "yazildi" });
    const okuma = hesapOkumaciKur(o.al().magaza, "2027-05-05");
    expect(okuma?.metin("kdv-oranlari", "2027-05-05", "Genel KDV oranı")).toBe("20");
    const kotu = await o.komut("resmiTabloTopluYaz", { komutId: "t2", tablo: "kdv-oranlari", satirlar: [{ a: "2027 · 2. indirimli KDV oranı", b: "1" }, { a: "2027 · Genel KDV oranı", b: "18" }] });
    expect(kotu.yanit).toMatchObject({ durum: "reddedildi", kod: "satir_var" });
    expect(hesapOkumaciKur(o.al().magaza, "2027-05-05")?.metin("kdv-oranlari", "2027-05-05", "2. indirimli KDV oranı")).toBeUndefined();
  });
});
