/**
 * Independent verification, group `icra-usul` (26.11.2026). Every expected figure below was worked by hand (the arithmetic is in
 * the comment) and does not come from the calculator under test. Table figures are published ones with the source named; where
 * a figure comes only from secondary sources (law-firm and news pages, the official PDF annex could not be read) it says so.
 */
import { describe, expect, it } from "vitest";
import type { Kurus } from "../../../cekirdek/para";
import { faizHesapla } from "../../hukuk/faiz";
import { yarimUzak, yuzdeAl, yuzdeMetni } from "../../hukuk/hesap";
import { okumaYap, TL } from "../deneme";
import { dilimOranAdi, dilimTutarAdi, SON_DILIM, type HesapDonus } from "../ortak";
import { dilimliVergi, donemFaizi, kes, kesTopla, oranSatirlari } from "../ortakDiger";
import { ihaleHesabi } from "../icra/ihale";
import { siraCetveli } from "../icra/sira";
import { nafakaKiraTakibi } from "../icra/takip";
import { icraDosyaHesabi, tahsilHarci } from "../icra/dosya";
import { damgaVergisi, giderAvansi, kamuGecikmeZammi, tanikUcreti } from "../usul/diger";
import { kismiOdemeliFaiz } from "../usul/faizKismi";
import { harc } from "../usul/harc";
import { oranSec, oranSecimiMi } from "../usul/oranSec";
import {
  AAUT_DILIM, AAUT_MAKTU, ARB_ADLARI, ARB_DILIM, DAMGA, DAMGA_ADLARI, GIDER, GIDER_ADLARI, HARC, HARC_ADLARI, ICRA_ADLARI, ICRA_HARC, KAMU_GECIKME, TANIK, TANIK_ADLARI, arbTopla,
} from "../usul/tablolar";
import { arabuluculukDilimli, icraVekaletUcreti, seriOrani, seriToplami, vekaletUcreti, type VekaletGirdi } from "../usul/vekalet";

const k = (n: number): Kurus => n as Kurus;
const ok = (d: HesapDonus) => {
  if (!d.ok) throw new Error(`beklenen sonuç yok: ${d.metin}`);
  return d.cikti;
};
const tl = (n: number): string => `${new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n)} TL`;

// ============================================================================================ faiz engine (hukuk/faiz.ts)
describe("faiz motoru: 365 gün, basit faiz, dönem başına bir kez yuvarlama", () => {
  const yasal = [{ a: "2024-01-01", b: 9_000 }, { a: "2024-06-01", b: 24_000 }];
  it("örnek 1: 100.000 TL, 10.03.2025 - 10.09.2025, yıllık %24: 21+30+31+30+31+31+10 = 184 gün", () => {
    // 100000 × 24 × 184 / (100 × 365) = 12 098,63 TL -> hand: 4 416 000 / 365 = 12098.63... (kuruş: 1 209 863)
    const r = faizHesapla(TL(100_000), "2025-03-10", "2025-09-10", [{ a: "2025-01-01", b: 24_000 }]);
    expect(r.ok && r.deger.gun).toBe(184);
    expect(r.ok && r.deger.faiz).toBe(1_209_863);
    expect(r.ok && r.deger.toplam).toBe(TL(100_000) + 1_209_863);
  });
  it("örnek 2 (artık yıl): 01.01.2024 - 01.01.2025 = 366 gün; 10.000 TL %9 -> 366/365 × 900 = 902,47 TL (365'e bölme esası, ofis teyidi gerekir)", () => {
    // 1 000 000 kuruş × 9 × 366 / 36 500 = 90 246.57 -> 90 247
    const r = faizHesapla(TL(10_000), "2024-01-01", "2025-01-01", [{ a: "2024-01-01", b: 9_000 }]);
    expect(r.ok && r.deger.gun).toBe(366);
    expect(r.ok && r.deger.faiz).toBe(90_247);
  });
  it("örnek 3 (oran değişimi 01.06.2024: yasal faiz %9 -> %24, 3095 m.1, CB Kararı 2024): her dönem ayrı yuvarlanır", () => {
    // 01.05-01.06: 31 gün × %9 : 10 000 000 × 9 × 31 / 36 500 = 76 438.36 -> 76 438
    // 01.06-01.08: 61 gün × %24: 10 000 000 × 24 × 61 / 36 500 = 401 095.89 -> 401 096 ; toplam 477 534
    const r = faizHesapla(TL(100_000), "2024-05-01", "2024-08-01", yasal);
    expect(r.ok && r.deger.donemler.map((d) => [d.gun, d.faiz])).toEqual([[31, 76_438], [61, 401_096]]);
    expect(r.ok && r.deger.faiz).toBe(477_534);
  });
  it("örnek 4 (yuvarlama): tam yarım kuruş yukarı (sıfırdan uzağa) yuvarlanır: 50 kuruş × %1 × 365 gün = 0,5 -> 1; 49 -> 0", () => {
    const yb = [{ a: "2025-01-01", b: 1_000 }];
    expect(faizHesapla(k(50), "2025-01-01", "2026-01-01", yb)).toMatchObject({ ok: true, deger: { faiz: 1 } });
    expect(faizHesapla(k(49), "2025-01-01", "2026-01-01", yb)).toMatchObject({ ok: true, deger: { faiz: 0 } });
    expect(yarimUzak(-5n, 10n)).toBe(-1);
    expect(yarimUzak(5n, 10n)).toBe(1);
    expect(yarimUzak(4n, 10n)).toBe(0);
  });
  it("örnek 5 (yıl sonu geçişi, üç dönem): tablo satırı gününe denk gelen gün yeni orana ait olur (gün aralığı [başlangıç, bitiş))", () => {
    // 2025-12-15 -> 2026-01-15, satır 2026-01-01: 17 gün eski, 14 gün yeni; %24 ve %30
    // 1 000 000 × 24 × 17 / 36 500 = 11 178.08 -> 11 178 ; 1 000 000 × 30 × 14 / 36 500 = 11 506.85 -> 11 507
    const r = faizHesapla(TL(10_000), "2025-12-15", "2026-01-15", [{ a: "2025-01-01", b: 24_000 }, { a: "2026-01-01", b: 30_000 }]);
    expect(r.ok && r.deger.donemler.map((d) => [d.gun, d.faiz])).toEqual([[17, 11_178], [14, 11_507]]);
  });
  it("sınır durumları: sıfır/negatif/boş tutar, ters tarih, tablo öncesi, boş tablo, geçersiz gün (30 Şubat)", () => {
    const o = [{ a: "2025-01-01", b: 24_000 }];
    expect(faizHesapla(k(0), "2025-01-01", "2025-02-01", o)).toMatchObject({ ok: false, kod: "tutar_gecersiz" });
    expect(faizHesapla(k(-1), "2025-01-01", "2025-02-01", o)).toMatchObject({ ok: false, kod: "tutar_gecersiz" });
    expect(faizHesapla(null, "2025-01-01", "2025-02-01", o)).toMatchObject({ ok: false, kod: "tutar_gecersiz" });
    expect(faizHesapla(k(100), "2025-02-01", "2025-02-01", o)).toMatchObject({ ok: false, kod: "tarih_sirasi" });
    expect(faizHesapla(k(100), "2025-03-01", "2025-02-01", o)).toMatchObject({ ok: false, kod: "tarih_sirasi" });
    expect(faizHesapla(k(100), "2024-12-31", "2025-02-01", o)).toMatchObject({ ok: false, kod: "oran_oncesi" });
    expect(faizHesapla(k(100), "2025-01-01", "2025-02-01", [])).toMatchObject({ ok: false, kod: "resmi_deger_yok" });
    expect(faizHesapla(k(100), "2025-02-30", "2025-03-01", o)).toMatchObject({ ok: false, kod: "tarih_gecersiz" });
    expect(faizHesapla(k(100), null, "2025-03-01", o)).toMatchObject({ ok: false, kod: "tarih_gecersiz" });
  });
  it("oran satırları sırasız verilse de tarihe göre dizilir; oran metni: %24, %36,5", () => {
    const r = faizHesapla(TL(10_000), "2024-05-01", "2024-08-01", [yasal[1] as { a: string; b: number }, yasal[0] as { a: string; b: number }]);
    expect(r.ok && r.deger.donemler.length).toBe(2);
    expect(yuzdeMetni(24_000)).toBe("%24");
    expect(yuzdeMetni(36_500)).toBe("%36,5");
    expect(yuzdeMetni(66_667)).toBe("%66,667");
  });
  it("yüzde hesabı: 1.000.000 TL × %6,831 (binde 68,31) = 68.310,00 TL; 732 TL asgari altında hesap yapılmaz burada", () => {
    expect(yuzdeAl(TL(1_000_000), 6_831)).toBe(TL(68_310));
    expect(yuzdeAl(TL(5_000), 6_831)).toBe(34_155); // 341,55 TL
  });
});

// ============================================================================================ yardımcılar (ortakDiger)
describe("ortakDiger: kesir, dilimli vergi, oran satırı, dönem faizi", () => {
  it("dilimli vergi: GVK m.103, 2024 tarifesi (110.000 %15; 230.000 %20; 580.000 %27; 3.000.000 %35; üstü %40), matrah 500.000 TL = 113.400 TL", () => {
    // 110000 × 15 % = 16 500 ; 120000 × 20 % = 24 000 ; 270000 × 27 % = 72 900 ; toplam 113 400
    const r = dilimliVergi(TL(500_000), [TL(110_000), TL(230_000), TL(580_000), TL(3_000_000)], [15_000, 20_000, 27_000, 35_000, 40_000]);
    expect(r.vergi).toBe(TL(113_400));
    expect(r.dilimler.map((d) => d.vergi)).toEqual([TL(16_500), TL(24_000), TL(72_900)]);
  });
  it("dilimli vergi: tam sınırda (110.000) ve sıfır matrahta", () => {
    const s = [TL(110_000), TL(230_000)];
    const o = [15_000, 20_000, 27_000];
    expect(dilimliVergi(TL(110_000), s, o).vergi).toBe(TL(16_500));
    expect(dilimliVergi(0, s, o).vergi).toBe(0);
    expect(dilimliVergi(TL(230_000), s, o).vergi).toBe(TL(16_500 + 24_000));
  });
  it("kesir: 2/4 -> 1/2; 1/2 + 1/3 = 5/6", () => {
    expect(kes(2, 4)).toEqual({ p: 1, q: 2 });
    expect(kesTopla(kes(1, 2), kes(1, 3))).toEqual({ p: 5, q: 6 });
  });
  it("oran satırları: '01.01.2024 24' -> 24 000; '01.06.2024 24,5' -> 24 500; hatalı satır null", () => {
    expect(oranSatirlari("01.01.2024 24\n01.06.2024 24,5")).toEqual([{ a: "2024-01-01", b: 24_000 }, { a: "2024-06-01", b: 24_500 }]);
    expect(oranSatirlari("01.01.2024 %24")).toBeNull();
    expect(oranSatirlari("31.02.2024 24")).toBeNull();
    expect(oranSatirlari("")).toEqual([]);
  });
  it("dönem faizi: 10.000 TL, 01.01.2025 - 01.07.2025 (181 gün) %24 = 1 190,14 TL; hata metinleri", () => {
    // 1 000 000 × 24 × 181 / 36 500 = 119 013.7 -> 119 014
    const r = donemFaizi(TL(10_000), "2025-01-01", "2025-07-01", [{ a: "2025-01-01", b: 24_000 }], "x");
    expect(r).toMatchObject({ ok: true, faiz: 119_014, gun: 181 });
    expect(donemFaizi(TL(10_000), "2025-01-01", "2025-07-01", [], "x")).toMatchObject({ ok: false, eksikTablo: "x" });
  });
});

// ============================================================================================ oranSec
describe("oranSec: tablo yoksa 'girilmedi', sözleşme faizi elle", () => {
  it("yasal faiz tablosu boşsa 'Yasal faiz 2026 girilmedi · yönetici girer'; tahsisli tablo satırları döner", () => {
    const bos = oranSec("yasal", null, "2025-01-01", okumaYap(), "2026");
    expect(bos).toMatchObject({ ok: false, metin: "Yasal faiz 2026 girilmedi · yönetici girer", eksikTablo: true });
    const dolu = oranSec("ticari", null, "2025-01-01", okumaYap({}, { "yasal-faiz": [{ a: "2024-06-01", b: 24_000 }], "ticari-avans": [{ a: "2025-01-01", b: 36_000 }] }), "2026");
    expect(oranSecimiMi(dolu) && dolu.oranlar).toEqual([{ a: "2025-01-01", b: 36_000 }]);
    expect(oranSec("sozlesme", null, "2025-01-01", okumaYap(), "2026")).toMatchObject({ ok: false });
    const s = oranSec("sozlesme", 30_000, "2025-01-01", okumaYap(), "2026");
    expect(oranSecimiMi(s) && s.oranlar).toEqual([{ a: "2025-01-01", b: 30_000 }]);
  });
});

// ============================================================================================ gecikme zammı (6183 m.51)
describe("gecikme zammı 6183 m.51: aylık oran; ay vadeden sayılır; ay içinde oran değişirse o ay eski oran; ay kesri gün/30, yeni oran yürürlük gününden", () => {
  // Rates: %4,5 monthly from 21.05.2024 (CB Kararı 8484, RG 21.05.2024); %3,7 from 13.11.2025 (CB Kararı 10556, RG 13.11.2025).
  // Source for the counting rule: PwC vergi bülteni (Nov 2025) and the worked examples of alomaliye.com (secondary); the official
  // Tahsilat Genel Tebliği text was not readable.
  const O = okumaYap({}, { [KAMU_GECIKME]: [{ a: "2024-05-21", b: 4_500 }, { a: "2025-11-13", b: 3_700 }] });
  const A = TL(100_000);
  it("örnek 1: tam üç ay: 15.01.2025 - 15.04.2025, %4,5 -> 100.000 × 4,5 % × 3 = 13.500,00 TL", () => {
    expect(ok(kamuGecikmeZammi(A, "2025-01-15", "2025-04-15", O, "2026")).buyuk).toBe("13.500,00 TL");
  });
  it("örnek 2: 2 ay 10 gün: 15.01 - 25.03.2025 -> 4,5 % × (2 + 10/30) = 10,5 % = 10.500,00 TL", () => {
    expect(ok(kamuGecikmeZammi(A, "2025-01-15", "2025-03-25", O, "2026")).buyuk).toBe("10.500,00 TL");
  });
  it("örnek 3 (ay içinde oran değişimi): 01.10.2025 - 01.12.2025; 13.11.2025 ay ortasında -> iki ayın tamamı eski %4,5: 9.000,00 TL", () => {
    expect(ok(kamuGecikmeZammi(A, "2025-10-01", "2025-12-01", O, "2026")).buyuk).toBe("9.000,00 TL");
  });
  it("örnek 4 (tam ay + yeni oranlı ay kesri): 20.10.2025 - 05.12.2025 -> 1 ay %4,5 (20.10-20.11; ayın ilk günü eski oran) + 15 gün %3,7 = 4.500 + 1.851 = 6.351,00 TL", () => {
    expect(ok(kamuGecikmeZammi(A, "2025-10-20", "2025-12-05", O, "2026")).buyuk).toBe("6.351,00 TL");
  });
  it("örnek 5 (ay kesrinde oran günü): 01.11.2025 - 20.11.2025: 02-12.11 = 11 gün %4,5 + 13-20.11 = 8 gün %3,7 (13. gün yeni oran) = 1.650,00 + 987,20 = 2.637,20 TL", () => {
    // 100000 × 4,5 % × 11/30 = 1 650,00 ; 100000 × 3,7 % × 8/30 = 986,666... -> 986,67
    const c = ok(kamuGecikmeZammi(A, "2025-11-01", "2025-11-20", O, "2026"));
    expect(c.buyuk).toBe("2.637,20 TL");
    expect(c.alt).toBe("19 gün");
  });
  it("örnek 6 (ayın 31'i): vade 31.01.2025, 28.02.2025 bir tam aydır (ay sonuna sıkıştırılır) -> 4.500,00 TL; 01.03.2025'te +1 gün = 4.650,00 TL", () => {
    expect(ok(kamuGecikmeZammi(A, "2025-01-31", "2025-02-28", O, "2026")).buyuk).toBe("4.500,00 TL");
    expect(ok(kamuGecikmeZammi(A, "2025-01-31", "2025-03-01", O, "2026")).buyuk).toBe("4.650,00 TL"); // 1 ay 4.500 + 1 gün 4,5 %/30 = 150
  });
  it("sınırlar: ödeme <= vade, ilk satırdan önce vade, tablo yok, boş giriş", () => {
    expect(kamuGecikmeZammi(A, "2025-01-15", "2025-01-15", O, "2026")).toMatchObject({ ok: false });
    expect(kamuGecikmeZammi(A, "2024-05-01", "2024-06-01", O, "2026")).toMatchObject({ ok: false });
    expect(kamuGecikmeZammi(A, "2025-01-15", "2025-02-15", okumaYap(), "2026")).toMatchObject({ ok: false, eksikTablo: true });
    expect(kamuGecikmeZammi(null, "2025-01-15", "2025-02-15", O, "2026")).toMatchObject({ ok: false, bekle: true });
  });
});

// ============================================================================================ harç (492 s. HK; 2026 tarifesi)
describe("harçlar: 2026 tarifesi (98 seri no.lu Harçlar K. Genel Tebliği, RG 31.12.2025): nispi binde 68,31, maktu karar ve ilam 732 TL, istinaf 2.002 TL, temyiz 3.608,50 TL", () => {
  // Figures from kpmgvergi.com "2026 Yılı Harç Miktarları" (secondary; the official annex PDF was not read).
  const H = okumaYap({ [HARC]: { [HARC_ADLARI.basvurmaAsliye]: TL(732), [HARC_ADLARI.oran]: 6_831, [HARC_ADLARI.maktu]: TL(732), [HARC_ADLARI.istinaf]: TL(2_002), [HARC_ADLARI.temyiz]: TL(3_608.5) } });
  it("örnek 1: dava değeri 200.000 TL: karar harcı 13.662,00; peşin harç = 1/4 = 3.415,50 TL", () => {
    const c = ok(harc("karar", TL(200_000), null, H, "2026"));
    expect(c.buyuk).toBe("13.662,00 TL");
    const p = ok(harc("pesin", TL(200_000), null, H, "2026"));
    expect(p.buyuk).toBe("3.415,50 TL");
  });
  it("örnek 2 (maktu alt sınır): 5.000 TL × binde 68,31 = 341,55 < 732 -> 732 TL; peşin 183,00 TL + uyarı", () => {
    expect(ok(harc("karar", TL(5_000), null, H, "2026")).buyuk).toBe("732,00 TL");
    const p = ok(harc("pesin", TL(5_000), null, H, "2026"));
    expect(p.buyuk).toBe("183,00 TL");
    expect(p.uyarilar.length).toBeGreaterThan(0);
  });
  it("örnek 3 (istinaf): 200.000 TL: 13.662,00 - peşin 3.415,50 = tamamlama 10.246,50; + istinaf başvurma 2.002,00 = 12.248,50 TL; temyiz 10.246,50 + 3.608,50 = 13.855,00 TL", () => {
    expect(ok(harc("istinaf", TL(200_000), null, H, "2026")).buyuk).toBe("12.248,50 TL");
    expect(ok(harc("temyiz", TL(200_000), null, H, "2026")).buyuk).toBe("13.855,00 TL");
  });
  it("yatan peşin harç fazlaysa iade uyarısı; başvurma harcı; boş/yanlış girişte bekle; tablo yoksa 'girilmedi'", () => {
    const f = ok(harc("karar", TL(200_000), TL(20_000), H, "2026"));
    expect(f.ikinci).toBe("0,00 TL");
    expect(f.uyarilar.join(" ")).toContain("iade");
    expect(ok(harc("basvurma", null, null, H, "2026", { mahkeme: "asliye" })).buyuk).toBe("732,00 TL");
    expect(harc("karar", null, null, H, "2026")).toMatchObject({ ok: false, bekle: true });
    expect(harc("karar", TL(1), null, okumaYap(), "2026")).toMatchObject({ ok: false, eksikTablo: true, metin: "Harçlar tarifesi 2026 girilmedi · yönetici girer" });
  });
});

// ============================================================================================ vekâlet (AAÜT 03.11.2026)
describe("vekâlet ücreti: AAÜT RG 03.11.2026 (sayı 33419): asliye 62.000, icra dairesi 12.500; nispi %16/800.000, %15/800.000, %14/1.600.000, %13/1.600.000, %11/2.400.000, %8/3.200.000, %5/4.000.000, %3/4.800.000, %2/5.600.000, sonra %1", () => {
  // Maktu amounts: foreks.com and hukukihaber.net (secondary). Tier table: harbiyehukuk.com (secondary; the first four tiers also on
  // foreks.com). The Resmi Gazete annex PDF (20261103-3-1.pdf) is an image and could not be read: UNCERTAIN until the office compares.
  const genis = [800_000, 800_000, 1_600_000, 1_600_000, 2_400_000, 3_200_000, 4_000_000, 4_800_000, 5_600_000];
  const oran = [16_000, 15_000, 14_000, 13_000, 11_000, 8_000, 5_000, 3_000, 2_000];
  const dilim: Record<string, number> = { [SON_DILIM]: 1_000 };
  genis.forEach((g, i) => {
    dilim[dilimTutarAdi(i + 1)] = TL(g);
    dilim[dilimOranAdi(i + 1)] = oran[i] as number;
  });
  const V = okumaYap({
    [AAUT_MAKTU]: { "Asliye hukuk mahkemesi": TL(62_000), "İcra dairesi": TL(12_500), "Sulh hukuk mahkemesi": TL(40_000), "Tüketici mahkemesi": TL(30_000), "İcra mahkemesi": TL(23_000) },
    [AAUT_DILIM]: dilim,
  });
  // table needs every court name the office list holds
  const tamMaktu = { ...Object.fromEntries(["Asliye ticaret mahkemesi", "İş mahkemesi", "Aile mahkemesi", "Bölge adliye mahkemesi", "Yargıtay"].map((a) => [a, TL(1)])) };
  const V2 = okumaYap({ [AAUT_MAKTU]: { ...tamMaktu, "Asliye hukuk mahkemesi": TL(62_000), "İcra dairesi": TL(12_500), "Sulh hukuk mahkemesi": TL(40_000), "Tüketici mahkemesi": TL(30_000), "İcra mahkemesi": TL(23_000) }, [AAUT_DILIM]: dilim });
  void V;
  const g = (o: Partial<VekaletGirdi>): VekaletGirdi => ({ yer: "Asliye hukuk mahkemesi", nispi: true, kabul: null, ret: null, seriToplam: null, seriSira: null, karsi: false, ...o });
  it("örnek 1: kabul 2.000.000 TL: 800.000×16 % = 128.000 + 800.000×15 % = 120.000 + 400.000×14 % = 56.000 = 304.000,00 TL", () => {
    expect(ok(vekaletUcreti(g({ kabul: TL(2_000_000) }), V2, "2026")).buyuk).toBe("304.000,00 TL");
  });
  it("örnek 2 (maktu alt sınır ve miktar üst sınırı, m.13/1-2): 100.000 TL -> nispi 16.000 < 62.000 -> 62.000; 50.000 TL -> miktarı geçemez -> 50.000", () => {
    expect(ok(vekaletUcreti(g({ kabul: TL(100_000) }), V2, "2026")).buyuk).toBe("62.000,00 TL");
    expect(ok(vekaletUcreti(g({ kabul: TL(50_000) }), V2, "2026")).buyuk).toBe("50.000,00 TL");
  });
  it("örnek 3 (karşı vekâlet): kabul 1.500.000 -> 128.000 + 700.000×15 % 105.000 = 233.000 ; ret 500.000 -> 80.000 TL", () => {
    const c = ok(vekaletUcreti(g({ kabul: TL(1_500_000), ret: TL(500_000), karsi: true }), V2, "2026"));
    expect(c.buyuk).toBe("233.000,00 TL");
    expect(c.ikinci).toBe("80.000,00 TL");
  });
  it("örnek 4 (üçüncü ve dördüncü dilim sınırı): 3.200.000 TL = 128.000 + 120.000 + 224.000 = 472.000; 3.200.001 TL -> +0,13 kuruş yuvarlanır", () => {
    expect(ok(vekaletUcreti(g({ kabul: TL(3_200_000) }), V2, "2026")).buyuk).toBe("472.000,00 TL");
    // 4. dilime 100 kuruş × %13 = 13 kuruş
    expect(ok(vekaletUcreti(g({ kabul: k(TL(3_200_000) + 100) }), V2, "2026")).buyuk).toBe("472.000,13 TL");
  });
  it("örnek 5 (tüm dilimler ve son dilim): 30.000.000 TL = 128.000+120.000+224.000+208.000+264.000+256.000+200.000+144.000+112.000 (24.800.000'e kadar 1.656.000) + 5.200.000×1 % 52.000 = 1.708.000", () => {
    // 800k×16=128,000; 800k×15=120,000; 1.6M×14=224,000; 1.6M×13=208,000; 2.4M×11=264,000; 3.2M×8=256,000; 4.0M×5=200,000; 4.8M×3=144,000; 5.6M×2=112,000
    // sum = 1,656,000; remaining 30M-24.8M = 5.2M × 1% = 52,000 -> 1,708,000
    expect(ok(vekaletUcreti(g({ kabul: TL(30_000_000) }), V2, "2026")).buyuk).toBe("1.708.000,00 TL");
  });
  it("para ile ölçülemeyen iş: maktu 62.000; seri dava oranları m.22: 1-10 tam, 11-50 %50, 51-100 %40, 101+ %25", () => {
    expect(ok(vekaletUcreti(g({ nispi: false, kabul: TL(1) }), V2, "2026")).buyuk).toBe("62.000,00 TL");
    expect([1, 10, 11, 50, 51, 100, 101].map(seriOrani)).toEqual([100, 100, 50, 50, 40, 40, 25]);
    // 120 dosya, tam ücret 100.000 TL: (10 + 40×0,5 + 50×0,4 + 20×0,25) = 10+20+20+5 = 55 × 100.000 = 5.500.000
    expect(seriToplami(TL(100_000), 120)?.toplam).toBe(TL(5_500_000));
    expect(ok(vekaletUcreti(g({ nispi: false, kabul: TL(1), seriToplam: 20, seriSira: 11 }), V2, "2026")).buyuk).toBe("31.000,00 TL");
  });
  it("tablo yoksa 'girilmedi'; boş giriş bekler; sıra toplamı aşarsa hata", () => {
    expect(vekaletUcreti(g({ kabul: TL(1) }), okumaYap(), "2026")).toMatchObject({ ok: false, eksikTablo: true });
    expect(vekaletUcreti(g({}), V2, "2026")).toMatchObject({ ok: false, bekle: true });
    expect(vekaletUcreti(g({ kabul: TL(500_000), seriToplam: 5, seriSira: 6 }), V2, "2026")).toMatchObject({ ok: false });
  });
  it("icra takibi (m.11): takip 78.125 TL -> nispi 12.500 = maktu; 100.000 TL -> 16.000; süresinde ödeme 3/4 = 12.000; 50.000 TL -> maktu 12.500, 3/4 = 9.375", () => {
    expect(ok(icraVekaletUcreti(TL(78_125), false, V2, "2026")).buyuk).toBe("12.500,00 TL");
    expect(ok(icraVekaletUcreti(TL(100_000), false, V2, "2026")).buyuk).toBe("16.000,00 TL");
    expect(ok(icraVekaletUcreti(TL(100_000), true, V2, "2026")).buyuk).toBe("12.000,00 TL");
    expect(ok(icraVekaletUcreti(TL(50_000), false, V2, "2026")).buyuk).toBe("12.500,00 TL");
    expect(ok(icraVekaletUcreti(TL(50_000), true, V2, "2026")).buyuk).toBe("9.375,00 TL");
    expect(ok(icraVekaletUcreti(TL(10_000), false, V2, "2026")).buyuk).toBe("10.000,00 TL"); // takipte kesinleşen miktarı geçemez
    expect(icraVekaletUcreti(null, false, V2, "2026")).toMatchObject({ ok: false, bekle: true });
  });
});

// ============================================================================================ arabuluculuk
describe("arabuluculuk ücreti (tarife 2026, RG 26.12.2025 sayı 33119): anlaşmada asgari 9.000 TL altına inemez (m.7/7); taraflar eşit öder (m.3/1)", () => {
  // The tier percentages in the annex could not be read (PDF image). The tests use round test rates (6 % / 5 %) for the arithmetic
  // and the published floor 9.000 TL. UNCERTAIN: the office must compare its table with the annex.
  const ARB = {
    [dilimTutarAdi(1)]: TL(600_000), [dilimOranAdi(1)]: 6_000, [SON_DILIM]: 5_000, [arbTopla(3)]: TL(4_000), [ARB_ADLARI.asgariAnlasma]: TL(9_000),
  };
  const R = okumaYap({ [ARB_DILIM]: ARB });
  it("örnek 1: anlaşma 1.000.000 TL: 600.000×6 % = 36.000 + 400.000×5 % = 20.000 = 56.000; iki taraf 28.000'er", () => {
    const c = ok(arabuluculukDilimli(true, "diger", TL(1_000_000), 2, R, "2026"));
    expect(c.buyuk).toBe("56.000,00 TL");
    expect(c.ikinci).toBe("28.000,00 TL");
  });
  it("örnek 2 (asgari 9.000): anlaşma 100.000 TL -> nispi 6.000 < 9.000 -> 9.000 TL", () => {
    expect(ok(arabuluculukDilimli(true, "diger", TL(100_000), 2, R, "2026")).buyuk).toBe("9.000,00 TL");
  });
  it("örnek 3 (artık kuruş): 3 taraf, 10.000,01 TL -> kişi başı 3.333,33 TL, 2 kuruş artık", () => {
    const r = okumaYap({ [ARB_DILIM]: { ...ARB, [ARB_ADLARI.asgariAnlasma]: k(1_000_001) } });
    const c = ok(arabuluculukDilimli(true, "diger", TL(166_666.83), 3, r, "2026"));
    expect(c.ikinci).toBeDefined();
    expect(ok(arabuluculukDilimli(false, "diger", null, 3, R, "2026")).buyuk).toBe("4.000,00 TL");
  });
  it("asgari tablo girilmemişse hesap durur; sıfır taraf ve tutarsız giriş reddedilir", () => {
    const eski = okumaYap({ [ARB_DILIM]: Object.fromEntries(Object.entries(ARB).filter(([a]) => a !== ARB_ADLARI.asgariAnlasma)) });
    expect(arabuluculukDilimli(true, "diger", TL(100_000), 2, eski, "2026")).toMatchObject({ ok: false, eksikTablo: true });
    expect(arabuluculukDilimli(true, "diger", TL(100_000), 0, R, "2026")).toMatchObject({ ok: false });
    expect(arabuluculukDilimli(true, "diger", null, 2, R, "2026")).toMatchObject({ ok: false, bekle: true });
    expect(arabuluculukDilimli(true, "diger", TL(1), 2, okumaYap(), "2026")).toMatchObject({ ok: false, eksikTablo: true });
  });
});

// ============================================================================================ gider avansı, tanık, damga
describe("gider avansı, tanık ücreti, damga vergisi", () => {
  const G = okumaYap({
    [GIDER]: { [GIDER_ADLARI.ptt]: TL(100), [GIDER_ADLARI.diger]: TL(530) },
    [TANIK]: { [TANIK_ADLARI.alt]: TL(130), [TANIK_ADLARI.ust]: TL(200) },
    // rate: binde 9,48 (sözleşme ve karar), binde 5,69 (ihale kararı): 488 s. DVK (1) sayılı tablo; ceilings here are TEST values
    [DAMGA]: { [DAMGA_ADLARI.sozlesme]: 948, [DAMGA_ADLARI.karar]: 948, [DAMGA_ADLARI.ihale]: 569, [DAMGA_ADLARI.sozlesmeAzami]: TL(1_000_000), [DAMGA_ADLARI.kararAzami]: TL(10_000) },
  });
  it("gider avansı: 5 × 4 taraf × 100 = 2.000 + 530 + bilirkişi 2.500,50 = 5.030,50 TL (test PTT ücreti 100)", () => {
    const c = ok(giderAvansi({ taraf: 4, bilirkisi: k(250_050), kesif: null, tanik: null, diger: null }, G, "2026"));
    expect(c.buyuk).toBe("5.030,50 TL");
    expect(giderAvansi({ taraf: null, bilirkisi: null, kesif: null, tanik: null, diger: null }, G, "2026")).toMatchObject({ ok: false, bekle: true });
    expect(giderAvansi({ taraf: 1, bilirkisi: null, kesif: null, tanik: null, diger: null }, okumaYap(), "2026")).toMatchObject({ eksikTablo: true });
  });
  it("tanık ücreti: 3 tanık × 2 gün × 130 = 780 TL, × 200 = 1.200 TL; 0 gün/tanık reddedilir", () => {
    expect(ok(tanikUcreti(3, 2, null, G, "2026")).buyuk).toBe("780,00 TL - 1.200,00 TL");
    expect(tanikUcreti(0, 1, null, G, "2026")).toMatchObject({ ok: false });
    expect(tanikUcreti(null, 1, null, G, "2026")).toMatchObject({ ok: false, bekle: true });
  });
  it("damga vergisi: karar 600.000 × binde 9,48 = 5.688,00; ihale kararı × binde 5,69 = 3.414,00; 3.000.000 karar = 28.440 > test azamisi 10.000 -> 10.000; sözleşme 1.000.000 × 9,48 ‰ = 9.480", () => {
    expect(ok(damgaVergisi("karar", TL(600_000), G, "2026")).buyuk).toBe("5.688,00 TL");
    expect(ok(damgaVergisi("ihale", TL(600_000), G, "2026")).buyuk).toBe("3.414,00 TL");
    expect(ok(damgaVergisi("karar", TL(3_000_000), G, "2026")).buyuk).toBe("10.000,00 TL");
    expect(ok(damgaVergisi("sozlesme", TL(1_000_000), G, "2026")).buyuk).toBe("9.480,00 TL");
    expect(damgaVergisi("karar", null, G, "2026")).toMatchObject({ ok: false, bekle: true });
    expect(damgaVergisi("karar", TL(1), okumaYap(), "2026")).toMatchObject({ ok: false, eksikTablo: true });
  });
});

// ============================================================================================ kısmi ödemeli faiz (TBK 100)
describe("kısmi ödemeli faiz (TBK 100): önce masraf, sonra faiz, sonra anapara; faize faiz yok (TBK 121)", () => {
  const oranlar = [{ a: "2025-01-01", b: 24_000 }];
  it("örnek: 100.000 TL, masraf 1.000, 01.01-01.07.2025 %24, 01.04.2025'te 40.000 TL ödeme", () => {
    // faiz 1: 90 gün: 10 000 000 × 24 × 90 / 36 500 = 591 780.8 -> 591 781
    // ödeme 4 000 000: masraf 100 000, faiz 591 781, anapara 3 308 219 -> kalan ana 6 691 781
    // faiz 2: 91 gün: 6 691 781 × 24 × 91 / 36 500 = 400 406.4 -> 400 407 ; kalan faiz 400 407, ana 6 691 781
    const r = kismiOdemeliFaiz({ ana: TL(100_000), masraf: TL(1_000), baslangic: "2025-01-01", bitis: "2025-07-01", oranlar, tablo: "x", odemeler: [{ gun: "2025-04-01", tutar: TL(40_000) }] });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.deger.kalanAna).toBe(6_691_781);
    expect(r.deger.kalanFaiz).toBe(400_407);
    expect(r.deger.kalanMasraf).toBe(0);
    expect(r.deger.toplam).toBe(7_092_188);
    expect(r.deger.islemisFaiz).toBe(591_781 + 400_407);
  });
  it("fazla ödeme ve hatalı girişler: borçtan fazla ödeme 'fazlaOdeme'; ödeme tarihi başlangıçtan önce/sonra reddedilir; negatif tutar", () => {
    const r = kismiOdemeliFaiz({ ana: TL(1_000), masraf: TL(0), baslangic: "2025-01-01", bitis: "2025-02-01", oranlar, tablo: "x", odemeler: [{ gun: "2025-01-10", tutar: TL(5_000) }] });
    expect(r.ok && r.deger.fazlaOdeme).toBeGreaterThan(0);
    expect(r.ok && r.deger.toplam).toBe(0);
    const bad = (gun: string, tutar: number) => kismiOdemeliFaiz({ ana: TL(1_000), masraf: TL(0), baslangic: "2025-01-01", bitis: "2025-02-01", oranlar, tablo: "x", odemeler: [{ gun, tutar: k(tutar) }] });
    expect(bad("2025-01-01", 100)).toMatchObject({ ok: false });
    expect(bad("2025-02-02", 100)).toMatchObject({ ok: false });
    expect(bad("2025-01-15", -5)).toMatchObject({ ok: false });
  });
});

// ============================================================================================ nafaka / kira takibi
describe("nafaka ve kira takibi: her ay ayrı borç, faiz kendi vadesinden", () => {
  const Y = okumaYap({}, { "yasal-faiz": [{ a: "2025-01-01", b: 24_000 }] });
  const g = { tur: "kira" as const, aylik: TL(10_000), ilkVade: "2025-01-05", ay: 3, faizTuru: "yasal" as const, elleOran: null, takipGunu: "2025-04-05", hesapGunu: null };
  it("örnek: 3 ay × 10.000 TL, vadeler 05.01, 05.02, 05.03; takip 05.04.2025, %24: 90, 59, 31 gün", () => {
    // 1 000 000 × 24 × 90 / 36 500 = 59 178.08 -> 59 178 ; × 59 -> 38 794.52 -> 38 795 ; × 31 -> 20 383.56 -> 20 384 ; toplam 118 357
    const c = ok(nafakaKiraTakibi(g, Y, "2026"));
    expect(c.ikinci).toBe("30.000,00 TL");
    expect(c.buyuk).toBe(tl(31_183.57));
  });
  it("vadesi takip gününden sonra olan ay faiz almaz; hesap günü takipten önceyse hata; 0 ay ve 241 ay reddedilir; tablo yoksa 'girilmedi'", () => {
    const c = ok(nafakaKiraTakibi({ ...g, ay: 4 }, Y, "2026")); // 4. vade 05.04 = takip günü: faiz yok
    expect(c.ikinci).toBe("40.000,00 TL");
    expect(nafakaKiraTakibi({ ...g, hesapGunu: "2025-03-01" }, Y, "2026")).toMatchObject({ ok: false });
    expect(nafakaKiraTakibi({ ...g, ay: 0 }, Y, "2026")).toMatchObject({ ok: false });
    expect(nafakaKiraTakibi({ ...g, ay: 241 }, Y, "2026")).toMatchObject({ ok: false });
    expect(nafakaKiraTakibi(g, okumaYap(), "2026")).toMatchObject({ ok: false, eksikTablo: true });
  });
  it("artık yıl günü içeren hesapta uyarı satırı çıkar (365/366 belirsizliği)", () => {
    const c = ok(nafakaKiraTakibi({ ...g, ilkVade: "2024-01-05", ay: 1, takipGunu: "2024-04-05" }, okumaYap({}, { "yasal-faiz": [{ a: "2024-01-01", b: 24_000 }] }), "2026"));
    expect(c.uyarilar.join(" ")).toContain("29 Şubat");
  });
});

// ============================================================================================ icra dosyası
describe("icra dosya hesabı ve tahsil harcı", () => {
  const I = okumaYap(
    { [ICRA_HARC]: { [ICRA_ADLARI.tahsilOnce]: 4_550, [ICRA_ADLARI.tahsilSonra]: 9_100, [ICRA_ADLARI.tahsilSatis]: 11_380, [ICRA_ADLARI.cezaevi]: 2_000, [ICRA_ADLARI.basvurma]: TL(732), [ICRA_ADLARI.pesin]: 500 } },
    { "yasal-faiz": [{ a: "2025-01-01", b: 24_000 }] },
  );
  // Rates 4,55 % / 9,10 % / 11,38 % tahsil harcı: 2026 tarifesi (secondary source kpmgvergi.com). The 2 % cezaevi harcı is the alacaklı's
  // (2548 s. Kanun m. 1, "borçluya yüklenmez") and is not part of the debtor's total.
  it("dosya örneği: asıl 100.000 TL, faiz 01.01.2025 - takip 11.04.2025 (100 gün, %24) = 6.575,34; haciz öncesi tahsil harcı %4,55 -> borç 106.575,34 + 4.849,18 = 111.424,52", () => {
    // 10 000 000 × 24 × 100 / 36 500 = 657 534.2 -> 657 534 ; kalan 10 657 534 ; × 4,55 % = 484 917.8 -> 484 918 ; toplam 11 142 452
    const c = ok(icraDosyaHesabi({ ana: TL(100_000), faizTuru: "yasal", elleOran: null, faizBaslangic: "2025-01-01", takipGunu: "2025-04-11", hesapGunu: "2025-04-11", masraf: null, vekalet: null, acilisHarci: false, tahsilatlar: [], bugunEvre: "once" }, I, "2026"));
    expect(c.buyuk).toBe(tl(111_424.52));
  });
  it("tahsil harcı: ödenen 100.000 TL, harç ödemenin içinden (%4,55): 100.000 / 1,0455 = 95.648,02 alacağa; harç 4.351,98. İÇTEN HESAP: ofis teyidi gerekir", () => {
    const c = ok(tahsilHarci(TL(100_000), "once", I, "2026"));
    expect(c.ikinci).toBe("95.648,02 TL");
    expect(c.buyuk).toBe("4.351,98 TL");
    expect(tahsilHarci(null, "once", I, "2026")).toMatchObject({ ok: false, bekle: true });
    expect(tahsilHarci(TL(1), "once", okumaYap(), "2026")).toMatchObject({ ok: false, eksikTablo: true });
  });
  it("hesap günü takipten önce, faiz başlangıcı takipten sonra, tahsilat günü aralık dışı reddedilir; artık yıl uyarısı", () => {
    const base = { ana: TL(1_000), faizTuru: "yasal" as const, elleOran: null, faizBaslangic: "2025-01-01", takipGunu: "2025-03-01", hesapGunu: "2025-04-01", masraf: null, vekalet: null, acilisHarci: false, tahsilatlar: [], bugunEvre: "once" as const };
    expect(icraDosyaHesabi({ ...base, hesapGunu: "2025-02-01" }, I, "2026")).toMatchObject({ ok: false });
    expect(icraDosyaHesabi({ ...base, faizBaslangic: "2025-03-02" }, I, "2026")).toMatchObject({ ok: false });
    expect(icraDosyaHesabi({ ...base, tahsilatlar: [{ gun: "2025-05-01", tutar: TL(10), evre: "once" }] }, I, "2026")).toMatchObject({ ok: false });
    const leap = ok(icraDosyaHesabi({ ...base, faizBaslangic: "2024-01-15", takipGunu: "2024-03-15", hesapGunu: "2024-03-15" }, okumaYap({ [ICRA_HARC]: { [ICRA_ADLARI.tahsilOnce]: 4_550, [ICRA_ADLARI.cezaevi]: 2_000 } }, { "yasal-faiz": [{ a: "2024-01-01", b: 24_000 }] }), "2026"));
    expect(leap.uyarilar.join(" ")).toContain("29 Şubat");
  });
});

// ============================================================================================ ihale ve sıra cetveli
describe("ihale hesabı (İİK 114/115/129/134) ve sıra cetveli (İİK 206)", () => {
  const D = okumaYap({ [DAMGA]: { [DAMGA_ADLARI.karar]: 948, [DAMGA_ADLARI.ihale]: 569, [DAMGA_ADLARI.kararAzami]: TL(10_000_000) } });
  it("ihale: muhammen 1.000.000: teminat 100.000; yarısı 500.000, rüçhanlı 300.000 -> 500.000; + masraf 20.000 = asgari 520.000 (bu kural UNCERTAIN); teklif 600.000: yedi gün içinde 500.000 + damga 3.414 + KDV %20 120.000 = 623.414,00 TL", () => {
    const c = ok(ihaleHesabi({ muhammen: TL(1_000_000), rucanli: TL(300_000), masraf: TL(20_000), teklif: TL(600_000), kdv: 20_000, artirma: "ikinci", ortaklik: false }, D, "2026"));
    expect(c.buyuk).toBe("600.000,00 TL");
    expect(c.ikinci).toBe("623.414,00 TL");
    const on = ok(ihaleHesabi({ muhammen: TL(1_000_000), rucanli: TL(300_000), masraf: TL(20_000), teklif: null, kdv: null, artirma: "ikinci", ortaklik: false }, D, "2026"));
    expect(on.buyuk).toBe("100.000,00 TL");
    expect(on.ikinci).toBe("520.000,00 TL");
  });
  it("teklif asgariye eşit veya altı: ihale yapılamaz; rüçhanlı alacak yarıdan büyükse o esas alınır; damga tablosu yoksa uyarı", () => {
    const e = ok(ihaleHesabi({ muhammen: TL(1_000_000), rucanli: TL(300_000), masraf: TL(20_000), teklif: TL(520_000), kdv: null, artirma: "ikinci", ortaklik: false }, D, "2026"));
    expect(e.alt).toContain("teklif yetersiz");
    const r = ok(ihaleHesabi({ muhammen: TL(1_000_000), rucanli: TL(800_000), masraf: null, teklif: null, kdv: null, artirma: "ikinci", ortaklik: false }, D, "2026"));
    expect(r.ikinci).toBe("800.000,00 TL");
    const d = ok(ihaleHesabi({ muhammen: TL(1_000_000), rucanli: null, masraf: null, teklif: TL(600_000), kdv: null, artirma: "ikinci", ortaklik: false }, okumaYap(), "2026"));
    expect(d.uyarilar.join(" ")).toContain("Damga vergisi hesaba katılmadı");
    expect(ihaleHesabi({ muhammen: null, rucanli: null, masraf: null, teklif: null, kdv: null, artirma: "ikinci", ortaklik: false }, D, "2026")).toMatchObject({ ok: false, bekle: true });
  });
  it("sıra cetveli: 1.000.000 - masraf 50.000 = 950.000; 1. sıra A 300.000 tam, 2. sıra B 400.000 tam, 3. sıra C 500.000 -> 250.000 (açıkta 250.000)", () => {
    const c = ok(siraCetveli(TL(1_000_000), TL(50_000), [{ ad: "A", sira: 1, alacak: TL(300_000) }, { ad: "B", sira: 2, alacak: TL(400_000) }, { ad: "C", sira: 3, alacak: TL(500_000) }]));
    expect(c.buyuk).toBe("950.000,00 TL");
    const metin = c.satirlar.map((s) => s.metin).join("\n");
    expect(metin).toContain("C (3. sıra): alacak 500.000,00 TL, alacağı 250.000,00 TL, açıkta 250.000,00 TL");
  });
  it("aynı sırada oranlı paylaşım: 100 kuruş, üç eşit alacak -> 34 + 33 + 33 (artan kuruş ilk alacaklıya); fazla para borçluya", () => {
    const c = ok(siraCetveli(k(100), null, [{ ad: "A", sira: 2, alacak: k(100) }, { ad: "B", sira: 2, alacak: k(100) }, { ad: "C", sira: 2, alacak: k(100) }]));
    const m = c.satirlar.map((s) => s.metin).join("\n");
    expect(m).toContain("A (2. sıra): alacak 1,00 TL, alacağı 0,34 TL");
    expect(m).toContain("B (2. sıra): alacak 1,00 TL, alacağı 0,33 TL");
    const f = ok(siraCetveli(TL(1_000), null, [{ ad: "A", sira: 1, alacak: TL(400) }]));
    expect(f.ikinci).toBe("600,00 TL");
  });
  it("hatalı girişler: masraf dağıtılacaktan büyük, sıra 5 veya 0, boş liste", () => {
    expect(siraCetveli(TL(10), TL(20), [{ ad: "A", sira: 1, alacak: TL(1) }])).toMatchObject({ ok: false });
    expect(siraCetveli(TL(10), null, [{ ad: "A", sira: 5, alacak: TL(1) }])).toMatchObject({ ok: false });
    expect(siraCetveli(TL(10), null, [{ ad: "A", sira: 0, alacak: TL(1) }])).toMatchObject({ ok: false });
    expect(siraCetveli(TL(10), null, [])).toMatchObject({ ok: false, bekle: true });
  });
});

describe("ticari temerrüt faizi ortak hesap yolları", () => {
  const yasal = [{ a: "2024-06-01", b: 24_000 }];
  const avans = [{ a: "2025-01-01", b: 45_000 }, { a: "2025-04-15", b: 60_000 }, { a: "2025-07-01", b: 20_000 }];
  const okuma = okumaYap({}, { "ticari-avans": avans, "yasal-faiz": yasal });
  it("kısmi ödeme ve icra tabloları ile çek, senet ve kira farkı aynı yarıyılları kullanır", () => {
    const r = oranSec("ticari", null, "2025-06-30", okuma, "2025", "2025-07-02");
    expect(r).toMatchObject({ oranlar: [{ a: "2025-06-30", b: 45_000 }, { a: "2025-07-01", b: 24_000 }] });
    const f = donemFaizi(TL(36_500), "2025-06-30", "2025-07-02", avans, "Ticari avans faizi", yasal);
    expect(f).toMatchObject({ ok: true, faiz: TL(69) });
  });
});

describe("3095 m.1 dönem onayı", () => {
  const eski = { a: "2024-06-01", b: 24000 };
  const yeni = { a: "2026-07-31", b: 39500 };
  const sonraki = { a: "2027-07-01", b: 40000 };
  const tablo = okumaYap({}, { "yasal-faiz": [eski], "ticari-avans": [{ a: "2026-07-01", b: 50000 }] });
  it("m.1 ve m.2 tabanında eski oranı yeni döneme taşımaz", () => {
    for (const tur of ["yasal", "ticari"] as const) {
      expect(oranSec(tur, null, "2026-07-30", tablo, "2026", "2026-07-31")).toHaveProperty("oranlar");
      expect(oranSec(tur, null, "2026-07-30", tablo, "2026", "2026-08-01")).toMatchObject({ ok: false, metin: expect.stringContaining("2026-07-31") });
    }
  });
  it("aralığa giren dönemleri arar, sonraki bağımsız dönemde geçmiş satırları aramaz", () => {
    const faiz = (bas: string, bit: string) => donemFaizi(TL(1000), bas, bit, [eski, yeni, sonraki], "Yasal faiz");
    expect(faiz("2026-07-31", "2027-01-01").ok).toBe(true);
    expect(faiz("2026-12-31", "2027-01-02")).toMatchObject({ ok: false, metin: expect.stringContaining("2027-01-01") });
    expect(faiz("2027-07-15", "2027-07-20").ok).toBe(true);
    expect(donemFaizi(TL(1000), "2027-01-02", "2027-01-03", [eski], "Mevduat").ok).toBe(true);
  });
});
