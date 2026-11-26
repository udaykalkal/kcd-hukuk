/**
 * KDV, serbest meslek makbuzu / stopaj, yıllık gelir vergisi (26.11.2026). Every expected number is worked by hand below.
 * Figures used as table input are the real 2026 ones, checked with the soorgla MCP (legal_calculate_tax):
 *  - KDV 20 % genel, 10 % indirimli (3065 m.28): fatura_kirilim 10.000 → KDV 2.000; 12.000 KDV dahil @10 % → matrah 10.909,09, KDV 1.090,91.
 *  - Serbest meslek stopaj 20 % (GVK 94/2-b): fatura_kirilim 10.000 → stopaj 2.000, net ödenecek 10.000.
 *  - Gelir vergisi 2026 tarifesi (GVK 103, 332 Seri No'lu Tebliğ): 190.000 %15, 400.000 %20, 1.500.000 %27, 5.300.000 %35, üstü %40;
 *    MCP: 400.000 matrah → 70.500; 6.000.000 matrah → 1.977.500.
 */
import { describe, expect, it } from "vitest";
import type { Kurus } from "../../../cekirdek/para";
import type { Cikti, Hesap } from "../isCezaKit";
import { gelirVergisiHesapla, gelirVergisiTanim, kdvHesapla, kdvTanim, serbestMeslekMakbuzu, serbestMeslekTanim } from "../vergi/vergiHesap";

const k = (tl: number): Kurus => Math.round(tl * 100) as Kurus;
function ok(h: Hesap): Cikti {
  if (!h.ok) throw new Error(h.metin);
  return h;
}
const d = (h: Hesap, ad: string): number => ok(h).deger[ad] as number;
const G20 = 20_000;
const G10 = 10_000;

describe("KDV", () => {
  it("1) 10.000 KDV hariç %20: KDV 2.000, dahil 12.000", () => {
    const h = kdvHesapla({ yon: "haric", kalemler: [{ tutar: k(10_000), oran: G20 }] });
    expect(d(h, "kdv")).toBe(k(2000));
    expect(d(h, "dahil")).toBe(k(12_000));
  });
  it("2) 12.000 KDV dahil %10: matrah 12.000/1,1 = 10.909,0909 → 10.909,09; KDV 1.090,91", () => {
    const h = kdvHesapla({ yon: "dahil", kalemler: [{ tutar: k(12_000), oran: G10 }] });
    expect(d(h, "matrah")).toBe(k(10_909.09));
    expect(d(h, "kdv")).toBe(k(1090.91));
  });
  it("3) karışık oran: 10.000 @%20 + 5.000 @%10 = KDV 2.000 + 500 = 2.500, toplam 17.500", () => {
    const h = kdvHesapla({ yon: "haric", kalemler: [{ tutar: k(10_000), oran: G20 }, { tutar: k(5000), oran: G10 }] });
    expect(d(h, "kdv")).toBe(k(2500));
    expect(d(h, "dahil")).toBe(k(17_500));
  });
  it("4) tevkifat 5/10: KDV 2.000 → 1.000 alıcı; satıcıya 12.000 − 1.000 = 11.000", () => {
    const h = kdvHesapla({ yon: "haric", kalemler: [{ tutar: k(10_000), oran: G20 }], tevkifat: { pay: 5, payda: 10 } });
    expect(d(h, "tevkif")).toBe(k(1000));
    expect(ok(h).sonuc.kalemler?.find((x) => x.ad === "Satıcıya ödenecek")?.deger).toContain("11.000,00");
  });
  it("5) yarım kuruş yukarı: 0,25 × %20 = 0,05 ; 0,10 × %10 = 0,01 ; 0,05 × %10 = 0,005 → 0,01", () => {
    expect(d(kdvHesapla({ yon: "haric", kalemler: [{ tutar: 5 as Kurus, oran: G10 }] }), "kdv")).toBe(1);
  });
  it("sıfır tutar, bozuk tevkifat reddedilir", () => {
    expect(kdvHesapla({ yon: "haric", kalemler: [{ tutar: 0 as Kurus, oran: G20 }] }).ok).toBe(false);
    expect(kdvHesapla({ yon: "haric", kalemler: [{ tutar: k(1), oran: G20 }], tevkifat: { pay: 11, payda: 10 } }).ok).toBe(false);
  });
  it("form: oran tablosu girilmediyse tablonun adıyla durur; girilince hesaplar", () => {
    expect(kdvTanim.hesapla({ yon: "haric", t1: "10.000,00" })).toMatchObject({ ok: false, eksikTablo: "KDV oranları" });
    const h = kdvTanim.hesapla({ yon: "haric", t1: "10.000,00", o1: "20" });
    expect(d(h, "kdv")).toBe(k(2000));
  });
});

describe("serbest meslek makbuzu", () => {
  it("1) brüt 10.000, stopaj %20, KDV %20: stopaj 2.000, KDV 2.000, makbuz 12.000, ödenecek 10.000", () => {
    const h = serbestMeslekMakbuzu({ yon: "brut", tutar: k(10_000), stopaj: G20, kdv: G20 });
    expect(d(h, "stopaj")).toBe(k(2000));
    expect(d(h, "kdv")).toBe(k(2000));
    expect(d(h, "makbuz")).toBe(k(12_000));
    expect(d(h, "odenecek")).toBe(k(10_000));
  });
  it("2) net 8.000 (stopaj sonrası) %20: brüt 8.000/0,8 = 10.000, stopaj 2.000", () => {
    const h = serbestMeslekMakbuzu({ yon: "net", tutar: k(8000), stopaj: G20, kdv: G20 });
    expect(d(h, "brut")).toBe(k(10_000));
    expect(d(h, "stopaj")).toBe(k(2000));
    expect(d(h, "net")).toBe(k(8000));
  });
  it("3) makbuz toplamı 12.000 KDV dahil %20: brüt 10.000", () => {
    const h = serbestMeslekMakbuzu({ yon: "kdvdahil", tutar: k(12_000), stopaj: G20, kdv: G20 });
    expect(d(h, "brut")).toBe(k(10_000));
    expect(d(h, "odenecek")).toBe(k(10_000));
  });
  it("4) KDV'siz makbuz: brüt 5.000, stopaj 1.000, ödenecek 4.000", () => {
    const h = serbestMeslekMakbuzu({ yon: "brut", tutar: k(5000), stopaj: G20 });
    expect(d(h, "odenecek")).toBe(k(4000));
    expect(d(h, "kdv")).toBe(0);
  });
  it("5) tevkifat 5/10: brüt 10.000 → KDV 2.000, tevkif 1.000, ödenecek 10.000 + 2.000 − 2.000 − 1.000 = 9.000", () => {
    const h = serbestMeslekMakbuzu({ yon: "brut", tutar: k(10_000), stopaj: G20, kdv: G20, tevkifat: { pay: 5, payda: 10 } });
    expect(d(h, "odenecek")).toBe(k(9000));
  });
  it("bozuk girdi reddedilir; form oran tablosu yoksa durur", () => {
    expect(serbestMeslekMakbuzu({ yon: "brut", tutar: 0 as Kurus, stopaj: G20 }).ok).toBe(false);
    expect(serbestMeslekMakbuzu({ yon: "kdvdahil", tutar: k(1), stopaj: G20 }).ok).toBe(false);
    expect(serbestMeslekTanim.hesapla({ yon: "brut", tutar: "10.000,00", kdvVar: "hayir" })).toMatchObject({ ok: false, eksikTablo: "Stopaj oranları" });
    expect(serbestMeslekTanim.hesapla({ yon: "brut", tutar: "10.000,00", kdvVar: "evet", stopaj: "20" })).toMatchObject({ ok: false, eksikTablo: "KDV oranları" });
    expect(d(serbestMeslekTanim.hesapla({ yon: "brut", tutar: "10.000,00", kdvVar: "evet", stopaj: "20", kdv: "20" }), "odenecek")).toBe(k(10_000));
  });
});

describe("gelir vergisi yıllık tarife (2026)", () => {
  const siniri: [Kurus, Kurus, Kurus, Kurus] = [k(190_000), k(400_000), k(1_500_000), k(5_300_000)];
  const oran: [number, number, number, number, number] = [15_000, 20_000, 27_000, 35_000, 40_000];
  const gv = (m: number): Hesap => gelirVergisiHesapla({ yil: 2026, matrah: k(m), siniri, oran, tur: "ucret" });
  it("1) 100.000 → %15 = 15.000", () => expect(d(gv(100_000), "vergi")).toBe(k(15_000)));
  it("2) 400.000 → 28.500 + 210.000 × %20 = 42.000 → 70.500", () => expect(d(gv(400_000), "vergi")).toBe(k(70_500)));
  it("3) 6.000.000 → 70.500 + 1.100.000×%27 (297.000) + 3.800.000×%35 (1.330.000) + 700.000×%40 (280.000) = 1.977.500", () => expect(d(gv(6_000_000), "vergi")).toBe(k(1_977_500)));
  it("4) 190.000,01 → 28.500,00 (0,01 × %20 = 0,002 → 0)", () => expect(d(gelirVergisiHesapla({ yil: 2026, matrah: k(190_000.01), siniri, oran }), "vergi")).toBe(k(28_500)));
  it("sıfır matrah, sınırlar sıra dışı reddedilir", () => {
    expect(gv(0).ok).toBe(false);
    expect(gelirVergisiHesapla({ yil: 2026, matrah: k(1), siniri: [k(2), k(1), k(3), k(4)], oran }).ok).toBe(false);
  });
  it("ücret dışı tarife (3. sınır 1.000.000): 400.000 → 70.500; 6.000.000 → 2.017.500 (GVK m.103)", () => {
    const dis: [Kurus, Kurus, Kurus, Kurus] = [k(190_000), k(400_000), k(1_000_000), k(5_300_000)];
    expect(d(gelirVergisiHesapla({ yil: 2026, matrah: k(400_000), siniri: dis, oran, tur: "ucret-disi" }), "vergi")).toBe(k(70_500));
    expect(d(gelirVergisiHesapla({ yil: 2026, matrah: k(6_000_000), siniri: dis, oran, tur: "ucret-disi" }), "vergi")).toBe(k(2_017_500));
    expect(d(gelirVergisiHesapla({ yil: 2026, matrah: k(1_200_000), siniri: dis, oran, tur: "ucret-disi" }), "vergi")).toBe(k(302_500));
  });
  it("form: seçilen tarife tablosu girilmediyse o tablonun adıyla durur", () => {
    expect(gelirVergisiTanim.hesapla({ yil: "2026", matrah: "100.000,00" })).toMatchObject({ ok: false, eksikTablo: "Gelir vergisi tarifesi (ücret dışı)" });
    expect(gelirVergisiTanim.hesapla({ yil: "2026", matrah: "100.000,00", gelirTuru: "ucret" })).toMatchObject({ ok: false, eksikTablo: "Gelir vergisi tarifesi (ücret)" });
  });
  it("form: iki tarife yan yana; Gelir türü hangisinin kullanılacağını belirler", () => {
    const o = { o1: "15", o2: "20", o3: "27", o4: "35", o5: "40" };
    const t = { yil: "2026", matrah: "6.000.000,00", s1: "190.000,00", s2: "400.000,00", s3: "1.000.000,00", s4: "5.300.000,00", ...o,
      us1: "190.000,00", us2: "400.000,00", us3: "1.500.000,00", us4: "5.300.000,00", uo1: "15", uo2: "20", uo3: "27", uo4: "35", uo5: "40" };
    expect(d(gelirVergisiTanim.hesapla({ ...t, gelirTuru: "ucret-disi" }), "vergi")).toBe(k(2_017_500));
    expect(d(gelirVergisiTanim.hesapla({ ...t, gelirTuru: "ucret" }), "vergi")).toBe(k(1_977_500));
    expect(d(gelirVergisiTanim.hesapla({ ...t, matrah: "400.000,00" }), "vergi")).toBe(k(70_500));
    expect(d(gelirVergisiTanim.hesapla({ ...t, matrah: "400.000,00", gelirTuru: "ucret" }), "vergi")).toBe(k(70_500));
  });
  it("sonuç hangi tarifeyle yapıldığını söyler", () => {
    expect(ok(gelirVergisiHesapla({ yil: 2026, matrah: k(400_000), siniri, oran })).uyarilar.some((u) => u.includes("ÜCRET DIŞI"))).toBe(true);
    expect(ok(gelirVergisiHesapla({ yil: 2026, matrah: k(400_000), siniri, oran, tur: "ucret" })).uyarilar.some((u) => u.includes("ÜCRET tarifesiyle"))).toBe(true);
  });
});
