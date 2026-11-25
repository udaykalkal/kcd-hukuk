import { describe, expect, it } from "vitest";
import { degerOku } from "../../veri/deger";
import { gunEkle } from "../../alan/aktarim/devir";
import { bagTipla, damgaCoz, driveKimligi, listeBol, mantikTipla, paraBirimiTipla, paraTipla, saatTipla, sayiTipla, secimTipla, tarihSaatTipla, tarihTipla } from "../../alan/aktarim/hucre";
import { etiketliKimlik, hedefKoleksiyonlari, kimlikCoz } from "../../alan/aktarim/kimlik";

const hucre = (tur: string, g: string | number) => degerOku(tur, g);

describe("kayıt numarası", () => {
  it("is written letter, dash, four digits", () => {
    expect(kimlikCoz("d-347")?.kanonik).toBe("D-0347");
    expect(kimlikCoz(" M-0289 ")?.kanonik).toBe("M-0289");
  });
  it("drops the device tag and remembers it in lower case", () => {
    const k = kimlikCoz("G-0074-KK");
    expect(k?.kanonik).toBe("G-0074");
    expect(k?.etiket).toBe("kk");
    expect(k && etiketliKimlik(k)).toBe("G-0074-kk");
  });
  it("knows the two-letter series and the özet's number", () => {
    expect(kimlikCoz("em-12")?.kanonik).toBe("EM-0012");
    expect(kimlikCoz("OZ-D-0118")).toMatchObject({ seri: "OZ", kanonik: "OZ-D-0118" });
  });
  it("gives the number part for the counters", () => {
    expect(kimlikCoz("E-0508-k2")?.sayi).toBe(508);
  });
  it("refuses a text that is not a number", () => {
    expect(kimlikCoz("abc")).toBeNull();
    expect(kimlikCoz("D0001")?.kanonik).toBe("D-0001");
  });
  it("tells which collections a prefix points to", () => {
    expect(hedefKoleksiyonlari("E-0001")).toEqual(["durusmalar", "sureler"]);
    expect(hedefKoleksiyonlari("zz")).toEqual([]);
  });
});

describe("cells typed", () => {
  it("a date in the usual spelling is counted, not listed", () => {
    expect(tarihTipla(hucre("tarih", "17.11.2026"))).toEqual({ durum: "deger", deger: "2026-11-17", donusum: "tarih" });
  });
  it("a date as 17/11/2026 is a line", () => {
    expect(tarihTipla(hucre("tarih", "17/11/2026"))).toMatchObject({ durum: "deger", deger: "2026-11-17", degisiklik: { eski: "17/11/2026", yeni: "2026-11-17", kural: "tarih" } });
  });
  it("a date serial is a date", () => {
    expect(tarihTipla(hucre("tarih", 46000))).toMatchObject({ durum: "deger", donusum: "tarih" });
  });
  it("an impossible date cannot be typed", () => {
    expect(tarihTipla(hucre("tarih", "31.02.2026"))).toMatchObject({ durum: "birakildi", ham: "31.02.2026", tur: "gecersizTarih" });
  });
  it("an empty cell is nothing", () => {
    expect(tarihTipla(hucre("tarih", ""))).toEqual({ durum: "bos" });
    expect(tarihTipla(hucre("tarih", "-"))).toEqual({ durum: "bos" });
  });
  it("an hour is HH:MM", () => {
    expect(saatTipla(hucre("saat", "09:25"))).toMatchObject({ deger: "09:25", donusum: "saat" });
    expect(saatTipla(hucre("saat", "9.30"))).toMatchObject({ deger: "09:30", degisiklik: { kural: "saat" } });
    expect(saatTipla(hucre("saat", "25:00"))).toMatchObject({ durum: "ham" });
  });
  it("a moment is YYYY-MM-DDTHH:MM", () => {
    expect(tarihSaatTipla(hucre("tarihSaat", "17.11.2026 09:25"))).toMatchObject({ deger: "2026-11-17T09:25", donusum: "tarihSaat" });
    expect(tarihSaatTipla(hucre("tarihSaat", "17.11.2026"))).toMatchObject({ deger: "2026-11-17", degisiklik: { kural: "tarih" } });
    expect(tarihSaatTipla(hucre("tarihSaat", "dün"))).toMatchObject({ durum: "ham" });
  });
  it("money is whole kuruş and 1.250,50 TL is a line", () => {
    expect(paraTipla(hucre("para", "1.250,50 TL"))).toMatchObject({ deger: 125050, degisiklik: { eski: "1.250,50 TL", yeni: "125050" } });
    expect(paraTipla(hucre("para", "1.250,50"))).toMatchObject({ deger: 125050, donusum: "para" });
    expect(paraTipla(hucre("para", 1250.5))).toMatchObject({ deger: 125050, donusum: "para" });
    expect(paraTipla(hucre("para", "çok"))).toMatchObject({ durum: "ham" });
  });
  it("a number drops the T of an instalment", () => {
    expect(sayiTipla(hucre("sayi", "T2"))).toMatchObject({ deger: 2 });
    expect(sayiTipla(hucre("sayi", "38,2541"))).toMatchObject({ deger: 38.2541 });
    expect(sayiTipla(hucre("sayi", "x"))).toMatchObject({ durum: "ham" });
  });
  it("yes / no knows Evet, Hayır, Var, Yok", () => {
    expect(mantikTipla(hucre("evetHayir", "Evet"))).toMatchObject({ deger: true });
    expect(mantikTipla(hucre("evetHayir", "Yok"))).toMatchObject({ deger: false });
    expect(mantikTipla(hucre("evetHayir", "var"))).toMatchObject({ deger: true });
  });
  it("another word in a yes / no column is kept as text", () => {
    expect(mantikTipla(hucre("evetHayir", "Kesilmedi"))).toMatchObject({ durum: "ham", ham: "Kesilmedi" });
  });
  it("a choice is written as the list writes it", () => {
    expect(secimTipla("açık", ["Açık", "İptal"])).toMatchObject({ deger: "Açık", degisiklik: { kural: "liste" } });
    expect(secimTipla("Açık", ["Açık", "İptal"])).toMatchObject({ donusum: "secim" });
    expect(secimTipla("tamam", ["Açık", "Tamamlandı"], { tamam: "Tamamlandı" })).toMatchObject({ deger: "Tamamlandı" });
    expect(secimTipla("belki", ["Açık"])).toMatchObject({ durum: "ham" });
  });
  it("links are canonical and a bad number is kept as text", () => {
    expect(bagTipla("m-0001; M-0002-k7z, m-0001")).toMatchObject({ deger: ["M-0001", "M-0002"] });
    expect(bagTipla("Numan Özbey")).toMatchObject({ durum: "ham" });
    expect(bagTipla("")).toEqual({ durum: "bos" });
  });
  it("a Drive folder is its id", () => {
    expect(driveKimligi("https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOp?usp=sharing")).toBe("1AbCdEfGhIjKlMnOp");
    expect(driveKimligi("https://drive.google.com/file/d/1AbCdEfGhIjKlMnOp/view")).toBe("1AbCdEfGhIjKlMnOp");
    expect(driveKimligi("1AbCdEfGhIjKlMnOp")).toBe("1AbCdEfGhIjKlMnOp");
    expect(driveKimligi("klasör yok")).toBeNull();
  });
  it("currency words become codes and empty is the lira", () => {
    expect(paraBirimiTipla("TL")).toMatchObject({ deger: "TRY" });
    expect(paraBirimiTipla("usd")).toMatchObject({ deger: "USD" });
    expect(paraBirimiTipla("")).toMatchObject({ deger: "TRY" });
    expect(paraBirimiTipla("altın")).toMatchObject({ durum: "ham" });
  });
  it("the update stamp gives the moment and who", () => {
    expect(damgaCoz("22.11.2026 14:05 · AY")).toEqual({ zaman: "2026-11-22T14:05", kim: "AY" });
    expect(damgaCoz("dün")).toBeNull();
  });
  it("labels are split and de-duplicated", () => {
    expect(listeBol("a; b, a")).toEqual(["a", "b"]);
  });
  it("day arithmetic has no clock", () => {
    expect(gunEkle("2026-11-25", -14)).toBe("2026-11-11");
    expect(gunEkle("2026-03-01", -1)).toBe("2026-02-28");
  });
});
