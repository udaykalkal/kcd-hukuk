import { describe, expect, it } from "vitest";
import type { BugunVeri } from "../bugun/sorgular";
import { durusmaBasligi, gunKisaMetni, haftaKisaMetni, ogeDurumMetni, ogeIpucu, ogeSatirlari } from "./gosterim";
import { takvimOgeleri } from "./ogeler";

const BOS: BugunVeri = { kim: "AY", ad: "Ayşe", dosyalar: [], durusmalar: [], sureler: [], gorevler: [], muvekkiller: [], etkinlikler: [], sonGiden: {}, bildirimGerekmiyor: {}, bekleyenler: [], sorunlar: [], pasifler: [] };
const D1 = { kayitNo: "D-0412", tur: "dava", sorumlu: "AY", durum: "Derdest", muvekkilNo: "M-1", mahkeme: "", konu: "", esas: "2026/10 E.", buro: "Konya", karsi: "AHMET AKKUŞ" };
const ARB = { ...D1, kayitNo: "D-0500", tur: "arabuluculuk", karsi: "" };
const veri = (p: Partial<BugunVeri> = {}): BugunVeri => ({ ...BOS, dosyalar: [D1, ARB], muvekkiller: [{ kayitNo: "M-1", ad: "TAŞ KASAP ET VE ET ÜRÜNLERİ TİCARET VE SANAYİ LİMİTED ŞİRKETİ", aktif: true, farkli: [] }], ...p });
const an = (iso: string) => new Date(new Date(`${iso}:00Z`).getTime() - 3 * 3_600_000);
const durusma = (no: string, tarih: string, saat: string, p: object = {}) => ({ kayitNo: no, dosya: "D-0412", tarih, saat, mahkeme: "İSTANBUL 39. İŞ MAHKEMESİ", sonuclu: false, ...p });
const S = { bas: "2026-11-23", son: "2026-11-29", simdi: an("2026-11-25T12:00") };

describe("an entry in the grid", () => {
  it("a hearing reads in two lines: hour and short court, then the client and the other side", () => {
    const [o] = takvimOgeleri(veri({ durusmalar: [durusma("E-1", "2026-11-26", "11:00")] }), S);
    expect(o && ogeSatirlari(o)).toEqual({ ust: "11:00 İst. 39. İş", alt: "Taş Kasap Et ve Et Ürünleri – Ahmet Akkuş" });
  });
  it("a record with no court uses its title; no parties fall back to the dosya number", () => {
    const [o] = takvimOgeleri(veri({ dosyalar: [{ ...D1, muvekkilNo: "", karsi: "" }], gorevler: [{ kayitNo: "G-1", is: "Dilekçe", son: "2026-11-24", saat: "", dosya: "D-0412", durum: "Açık", sorumlu: "AY", tur: "" }] }), S);
    expect(o && ogeSatirlari(o)).toEqual({ ust: "Dilekçe", alt: "D-0412" });
  });
  it("the hover text has the kind, the full court, the parties, esas, sorumlu and the result state", () => {
    const [o] = takvimOgeleri(veri({ durusmalar: [durusma("E-1", "2026-11-25", "10:00")] }), S);
    expect(o && ogeIpucu(o, ["Aynı saatte: 10:00 X"]).split("\n")).toEqual(["Duruşma · İstanbul 39. İş Mahkemesi", "Taş Kasap Et ve Et Ürünleri Tic. ve San. Ltd. Şti. – Ahmet Akkuş", "Esas: 2026/10 E.", "Sorumlu: AY", "Sonuç bekleniyor", "Aynı saatte: 10:00 X"]);
  });
  it("a hearing whose hour has passed waits for its result; a coming one is coming; a done one has its result", () => {
    const [bekleyen, gelen] = takvimOgeleri(veri({ durusmalar: [durusma("E-1", "2026-11-25", "10:00"), durusma("E-2", "2026-11-26", "10:00")] }), S);
    expect(bekleyen && ogeDurumMetni(bekleyen)).toBe("Sonuç bekleniyor");
    expect(gelen && ogeDurumMetni(gelen)).toBe("Yaklaşıyor");
    const [bitti] = takvimOgeleri(veri({ durusmalar: [durusma("E-3", "2026-11-25", "10:00", { sonuclu: true })] }), S);
    expect(bitti && ogeDurumMetni(bitti)).toBe("Sonuç girildi");
  });
});

describe("the arabuluculuk kind", () => {
  it("a hearing of an arabuluculuk dosya is drawn as arabuluculuk but stays a hearing record", () => {
    const d = veri({ durusmalar: [durusma("E-9", "2026-11-26", "10:00", { dosya: "D-0500" })] });
    expect(takvimOgeleri(d, S)[0]).toMatchObject({ tur: "arabuluculuk", kayitTur: "durusma" });
    expect(takvimOgeleri(d, { ...S, turler: ["durusma"] })).toEqual([]);
  });
  it("a toplantı of an arabuluculuk dosya is arabuluculuk; of any other dosya a toplantı", () => {
    const toplanti = (no: string, dosya: string) => ({ kayitNo: no, is: "Görüşme", son: "2026-11-24", saat: "15:00", dosya, durum: "Açık", sorumlu: "AY", tur: "Toplantı" });
    const o = takvimOgeleri(veri({ gorevler: [toplanti("G-1", "D-0500"), toplanti("G-2", "D-0412")] }), S);
    expect(o.map((x) => [x.kayitNo, x.tur, x.kayitTur])).toEqual([["G-2", "toplanti", "toplanti"], ["G-1", "arabuluculuk", "toplanti"]]);
  });
});

describe("the title of a hearing in a list", () => {
  it("day, hour, short court and dosya number; the record number is never in it", () => {
    expect(durusmaBasligi({ gun: "2026-11-19", saat: "11:15", mahkeme: "KÜÇÜKÇEKMECE 4. İCRA CEZA MAHKEMESİ", dosyaNo: "D-0412" }, "2026")).toBe("19 Kas 11:15 · Küçükçekmece 4. İcra Ceza · D-0412");
  });
  it("leaves out what is missing, and writes the year of another year", () => {
    expect(durusmaBasligi({ gun: "2025-03-04", mahkeme: "", dosyaNo: "D-0412" }, "2026")).toBe("4 Mar 2025 · D-0412");
    expect(gunKisaMetni("2026-01-02", "2026")).toBe("2 Oca");
  });
});

describe("haftaKisaMetni", () => {
  it("is the short week of a phone", () => {
    expect(haftaKisaMetni("2026-11-25", "2026")).toBe("23–29 Kas");
    expect(haftaKisaMetni("2026-11-30", "2026")).toBe("30 Kas – 6 Ara");
    expect(haftaKisaMetni("2026-12-30", "2026")).toBe("28 Ara – 3 Oca 2027");
  });
});
