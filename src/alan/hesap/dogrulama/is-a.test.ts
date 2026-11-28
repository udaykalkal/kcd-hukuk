import { describe, expect, it } from "vitest";
import type { Kurus } from "../../../cekirdek/para";
import type { Cikti, Hesap } from "../isCezaKit";
import { giydirilmis } from "../is/giydirilmis";
import { ihbar, ihbarHafta, ihbarTanim } from "../is/ihbar";
import { iseIade } from "../is/iseIade";
import { izinTanim, yillikIzin } from "../is/izin";
import { kidem, kidemTanim } from "../is/kidem";
import { ayrimcilik, kotuNiyet, sendikal } from "../is/ozel";
import { ayEkle, sureHesapla } from "../isCezaKit";

// Group is-a: independent check. Every expected figure below was worked by hand (python Fractions, half away from zero, once)
// from the rule, NOT taken from the calculator. Table figures: kıdem tavanı 01.01.2026-30.06.2026 = 64.948,77 TL
// (Hazine ve Maliye Bakanlığı genelgesi 06.01.2026); 01.07.2026-31.12.2026 = 73.729,87 TL (press: Haberturk/AloMaliye 07.2026);
// damga vergisi binde 7,59 (488 s.K. (1) sayılı tablo) = 759 in the program's thousandths-of-percent unit.
const k = (kurus: number): Kurus => kurus as Kurus;
const DAMGA = 759;
const ok = (h: Hesap): Cikti => {
  if (!h.ok) throw new Error(h.metin);
  return h;
};
const dv = (h: Hesap, ad: string): number => ok(h).deger[ad] as number;

describe("is-a tarih kiti", () => {
  it("sureHesapla: artık yıl, 31. gün, iki uç dahil", () => {
    expect(sureHesapla("2019-03-01", "2024-02-29")).toMatchObject({ yil: 5, ay: 0, gun: 0 }); // 1.3.2019 - 29.2.2024
    expect(sureHesapla("2023-01-01", "2024-12-31")).toMatchObject({ yil: 2, ay: 0, gun: 0 });
    expect(sureHesapla("2020-01-31", "2020-03-30")).toMatchObject({ yil: 0, ay: 2, gun: 0 });
    expect(sureHesapla("2021-03-15", "2021-03-15")).toMatchObject({ yil: 0, ay: 0, gun: 1 });
  });
  it("ayEkle: ayın son gününe kırpar", () => {
    expect(ayEkle("2023-08-31", 6)).toBe("2024-02-29");
    expect(ayEkle("2023-08-31", 18)).toBe("2025-02-28");
  });
});

describe("is-a kıdem (1475 m.14)", () => {
  it("11 yıl, tavan uygulanır: 11 x 64.948,77", () => {
    const h = kidem({ giris: "2015-03-01", cikis: "2026-02-28", aylik: k(10_000_000), tavan: k(6_494_877), damga: DAMGA });
    expect(dv(h, "brut")).toBe(71_443_647);
    expect(dv(h, "damga")).toBe(542_257);
    expect(dv(h, "net")).toBe(70_901_390);
  });
  it("7 yıl 8 ay 6 gün, tavanın altında: 7a + 8a/12 + 6a/365", () => {
    const h = kidem({ giris: "2018-01-15", cikis: "2025-09-20", aylik: k(4_000_000), tavan: k(5_391_968), damga: DAMGA });
    expect([dv(h, "yil"), dv(h, "ay"), dv(h, "gun")]).toEqual([7, 8, 6]);
    expect(dv(h, "brut")).toBe(30_732_420);
    expect(dv(h, "damga")).toBe(233_259);
  });
  it("tam bir yıl: bir aylık ücret; 2026 ikinci yarı tavanı ile 2 yıl 5 ay 17 gün", () => {
    expect(dv(kidem({ giris: "2023-01-01", cikis: "2023-12-31", aylik: k(3_000_000), tavan: k(6_494_877), damga: DAMGA }), "brut")).toBe(3_000_000);
    const h = kidem({ giris: "2024-01-10", cikis: "2026-06-26", aylik: k(10_000_000), tavan: k(7_372_987), damga: DAMGA });
    expect([dv(h, "yil"), dv(h, "ay"), dv(h, "gun")]).toEqual([2, 5, 17]);
    expect(dv(h, "brut")).toBe(18_161_451);
    expect(dv(h, "net")).toBe(18_023_606);
  });
  it("kuruş yuvarlaması bir kez: 3 yıl 1 ay 1 gün, 12.345,67", () => {
    const h = kidem({ giris: "2020-01-01", cikis: "2023-02-01", aylik: k(1_234_567), tavan: k(9_999_999), damga: DAMGA });
    expect([dv(h, "yil"), dv(h, "ay"), dv(h, "gun")]).toEqual([3, 1, 1]);
    expect(dv(h, "brut")).toBe(3_809_964);
    expect(dv(h, "damga")).toBe(28_918);
  });
  it("bir yıldan az: doğmaz; çıkış girişten önce: red", () => {
    expect(kidem({ giris: "2025-01-01", cikis: "2025-12-30", aylik: k(1_000_000), tavan: k(6_000_000), damga: DAMGA }).ok).toBe(false);
    expect(kidem({ giris: "2025-01-01", cikis: "2024-12-30", aylik: k(1_000_000), tavan: k(6_000_000), damga: DAMGA }).ok).toBe(false);
  });
  it("sıfır veya eksi ücret kabul edilmez", () => {
    for (const a of [0, -5_000_000]) expect(kidem({ giris: "2015-01-01", cikis: "2020-01-01", aylik: k(a), tavan: k(6_000_000), damga: DAMGA }).ok).toBe(false);
  });
  it("eksik tablo adıyla söylenir, sayı uydurulmaz", () => {
    const h = kidemTanim.hesapla({ giris: "2015-01-01", cikis: "2026-02-28", aylik: "40.000,00", damga: "0,759" });
    expect(h.ok).toBe(false);
    if (!h.ok) expect(h.metin).toContain("Kıdem tazminatı tavanı 28.02.2026 girilmedi");
    const h2 = kidemTanim.hesapla({ giris: "2015-01-01", cikis: "2026-02-28", aylik: "40.000,00", tavan: "64.948,77" });
    expect(h2.ok).toBe(false);
    if (!h2.ok) expect(h2.metin).toContain("Damga vergisi oranı girilmedi");
  });
  it("form yolu: 0,759 yüzde = binde 7,59", () => {
    const h = kidemTanim.hesapla({ giris: "2015-03-01", cikis: "2026-02-28", aylik: "100.000,00", tavan: "64.948,77", damga: "0,759", tavanOnay: "evet" });
    expect(dv(h, "net")).toBe(70_901_390);
  });
});

describe("is-a ihbar (4857 m.17)", () => {
  it("süre sınırları", () => {
    expect(ihbarHafta("2025-01-01", "2025-06-29")).toBe(2); // 5 ay 29 gün: altı aydan az
    expect(ihbarHafta("2025-01-01", "2025-07-01")).toBe(4); // tam 6 ay 1 gün
    expect(ihbarHafta("2025-01-01", "2025-06-30")).toBe(4); // tam 6 ay: "altı aydan az" değil
    expect(ihbarHafta("2023-01-01", "2024-06-29")).toBe(4); // 1,5 yıldan az
    expect(ihbarHafta("2023-01-01", "2024-12-31")).toBe(6); // 2 yıl
    expect(ihbarHafta("2023-01-01", "2026-01-01")).toBe(8); // 3 yıl 1 gün: üç yıldan fazla
    expect(ihbarHafta("2022-01-01", "2024-12-31")).toBe(6); // TAM 3 yıl: "üç yıldan fazla" değil -> 6 hafta
    expect(ihbarHafta("2020-02-29", "2023-02-28")).toBe(8); // 3 yıl 1 gün (kırpma kuralı)
  });
  it("2 hafta, 25.000", () => {
    const h = ihbar({ giris: "2025-01-01", cikis: "2025-03-31", aylik: k(2_500_000), damga: DAMGA });
    expect([dv(h, "hafta"), dv(h, "gun"), dv(h, "brut"), dv(h, "damga"), dv(h, "net")]).toEqual([2, 14, 1_166_667, 8_855, 1_157_812]);
  });
  it("4 hafta, 33.333,33 (kuruş yuvarlama)", () => {
    const h = ihbar({ giris: "2024-01-01", cikis: "2025-03-31", aylik: k(3_333_333), damga: DAMGA });
    expect([dv(h, "hafta"), dv(h, "brut"), dv(h, "damga"), dv(h, "net")]).toEqual([4, 3_111_111, 23_613, 3_087_498]);
  });
  it("6 hafta ve 8 hafta", () => {
    expect(dv(ihbar({ giris: "2022-01-01", cikis: "2024-12-31", aylik: k(4_500_000), damga: DAMGA }), "net")).toBe(6_252_183);
    const h = ihbar({ giris: "2015-01-01", cikis: "2024-12-31", aylik: k(5_000_001), damga: DAMGA });
    expect([dv(h, "hafta"), dv(h, "brut"), dv(h, "net")]).toEqual([8, 9_333_335, 9_262_495]);
  });
  it("gelir vergisi %15 ve sözleşmedeki uzun süre", () => {
    const h = ihbar({ giris: "2015-01-01", cikis: "2024-12-31", aylik: k(5_000_000), damga: DAMGA, gv: 15_000 });
    expect([dv(h, "brut"), dv(h, "damga"), dv(h, "gv"), dv(h, "net")]).toEqual([9_333_333, 70_840, 1_400_000, 7_862_493]);
    const s = ihbar({ giris: "2025-01-01", cikis: "2025-03-31", aylik: k(3_000_000), damga: DAMGA, sozlesmeHafta: 6 });
    expect([dv(s, "hafta"), dv(s, "brut")]).toEqual([6, 4_200_000]);
    expect(dv(ihbar({ giris: "2025-01-01", cikis: "2025-03-31", aylik: k(3_000_000), damga: DAMGA, sozlesmeHafta: 1 }), "hafta")).toBe(2);
  });
  it("sıfır / eksi ücret, ters tarih, eksik damga tablosu", () => {
    expect(ihbar({ giris: "2025-01-01", cikis: "2025-03-31", aylik: k(0), damga: DAMGA }).ok).toBe(false);
    expect(ihbar({ giris: "2025-01-01", cikis: "2025-03-31", aylik: k(-100), damga: DAMGA }).ok).toBe(false);
    expect(ihbar({ giris: "2025-04-01", cikis: "2025-03-31", aylik: k(100), damga: DAMGA }).ok).toBe(false);
    const h = ihbarTanim.hesapla({ giris: "2025-01-01", cikis: "2025-03-31", aylik: "25.000,00" });
    expect(h.ok).toBe(false);
  });
});

describe("is-a yıllık izin (4857 m.53, m.59)", () => {
  it("8 hizmet yılı: 5x14 + 3x20 = 130 gün, 40 kullanıldı, 90 gün x 30.000/30", () => {
    const h = yillikIzin({ giris: "2018-01-01", cikis: "2026-03-10", aylik: k(3_000_000), kullanilan: 40 });
    expect([dv(h, "hak"), dv(h, "kalan"), dv(h, "brut")]).toEqual([130, 90, 9_000_000]);
  });
  it("15. yıl 26 gün: 5x14 + 9x20 + 26 = 276", () => {
    expect(dv(yillikIzin({ giris: "2010-01-01", cikis: "2025-06-01", aylik: k(3_000_000), kullanilan: 0 }), "hak")).toBe(276);
    expect(dv(yillikIzin({ giris: "2010-01-01", cikis: "2024-12-30", aylik: k(3_000_000), kullanilan: 0 }), "hak")).toBe(250); // 14 yıl: 5x14 + 9x20
  });
  it("kuruşlu ücret: 17 gün x 25.000,55 / 30", () => {
    const h = yillikIzin({ giris: "2020-01-01", cikis: "2023-12-31", aylik: k(2_500_055), kullanilan: 39 });
    expect([dv(h, "hak"), dv(h, "kalan"), dv(h, "brut")]).toEqual([56, 17, 1_416_698]); // 4 yıl: 4x14
  });
  it("18 yaş ve altı (18 dahil) ile 50 yaş ve üstü en az 20 gün (m.53 son fıkra)", () => {
    // doğum 15.06.2000: 1. yıl sonunda (01.01.2019 gibi) 18 yaşını doldurmuş; 1. hak yılı 18 yaşında -> 20 gün
    const h18 = yillikIzin({ giris: "2018-01-01", cikis: "2019-06-01", aylik: k(3_000_000), kullanilan: 0, dogum: "2000-06-15" });
    expect(dv(h18, "hak")).toBe(20); // izin hakkı 01.01.2019: yaş 18 (18 dahil)
    const h50 = yillikIzin({ giris: "2000-01-01", cikis: "2003-01-01", aylik: k(3_000_000), kullanilan: 0, dogum: "1950-01-01" });
    expect(dv(h50, "hak")).toBe(60); // her yıl 50 üstü
    const h19 = yillikIzin({ giris: "2019-01-01", cikis: "2020-06-01", aylik: k(3_000_000), kullanilan: 0, dogum: "2000-01-01" });
    expect(dv(h19, "hak")).toBe(14); // 20 yaş
  });
  it("bir yıldan az: hak yok; sıfır/eksi ücret red; doğum tarihi girişten sonra red", () => {
    expect(yillikIzin({ giris: "2025-06-01", cikis: "2026-05-30", aylik: k(3_000_000), kullanilan: 0 }).ok).toBe(false);
    expect(yillikIzin({ giris: "2020-01-01", cikis: "2023-12-31", aylik: k(0), kullanilan: 0 }).ok).toBe(false);
    expect(yillikIzin({ giris: "2020-01-01", cikis: "2023-12-31", aylik: k(3_000_000), kullanilan: 0, dogum: "2021-01-01" }).ok).toBe(false);
  });
  it("kullanılan hakkı aşarsa sıfır", () => {
    const h = yillikIzin({ giris: "2020-01-01", cikis: "2022-01-01", aylik: k(3_000_000), kullanilan: 99 });
    expect([dv(h, "kalan"), dv(h, "brut")]).toEqual([0, 0]);
  });
  it("form: doğum tarihi bozuksa red", () => {
    expect(izinTanim.hesapla({ giris: "2020-01-01", cikis: "2023-12-31", aylik: "30.000,00", dogum: "2000-02-31" }).ok).toBe(false);
  });
});

describe("is-a işe iade (4857 m.21)", () => {
  it("40.000: boşta 4 ay + 6 aylık başlatmama tazminatı, damga ayrı ayrı", () => {
    const h = iseIade({ aylik: k(4_000_000), bosta: 4000, baslatilmadi: true, baslatmamaAy: 6000, damga: DAMGA });
    expect([dv(h, "bosta"), dv(h, "tazminat"), dv(h, "toplam")]).toEqual([16_000_000, 24_000_000, 40_000_000]);
  });
  it("boşta 2,5 ay; boşta 7 ay 4 aya iner; digerAylik eklenir", () => {
    expect(dv(iseIade({ aylik: k(4_000_000), bosta: 2500, baslatilmadi: false, baslatmamaAy: 0 }), "bosta")).toBe(10_000_000);
    expect(dv(iseIade({ aylik: k(4_000_000), bosta: 7000, baslatilmadi: false, baslatmamaAy: 0 }), "bosta")).toBe(16_000_000);
    expect(dv(iseIade({ aylik: k(4_000_000), bosta: 4000, digerAylik: k(500_000), baslatilmadi: false, baslatmamaAy: 0 }), "bosta")).toBe(18_000_000);
  });
  it("başlatmama ayı 4..8 dışında red; 8 ay serbest; eksi boşta red", () => {
    expect(iseIade({ aylik: k(1_000_000), bosta: 1000, baslatilmadi: true, baslatmamaAy: 3999 }).ok).toBe(false);
    expect(iseIade({ aylik: k(1_000_000), bosta: 1000, baslatilmadi: true, baslatmamaAy: 8001 }).ok).toBe(false);
    expect(dv(iseIade({ aylik: k(1_000_000), bosta: 0, baslatilmadi: true, baslatmamaAy: 8000 }), "tazminat")).toBe(8_000_000);
    expect(iseIade({ aylik: k(1_000_000), bosta: -1, baslatilmadi: false, baslatmamaAy: 0 }).ok).toBe(false);
  });
  it("sıfır / eksi ücret red", () => {
    expect(iseIade({ aylik: k(0), bosta: 1000, baslatilmadi: false, baslatmamaAy: 0 }).ok).toBe(false);
    expect(iseIade({ aylik: k(-1), bosta: 1000, baslatilmadi: false, baslatmamaAy: 0 }).ok).toBe(false);
  });
});

describe("is-a özel tazminatlar", () => {
  it("kötü niyet: 4 hafta ihbar x 3 (30.000)", () => {
    const h = kotuNiyet({ giris: "2024-01-01", cikis: "2025-03-31", aylik: k(3_000_000), damga: DAMGA });
    expect([dv(h, "hafta"), dv(h, "brut"), dv(h, "damga"), dv(h, "net")]).toEqual([4, 8_400_000, 63_756, 8_336_244]);
  });
  it("ayrımcılık: 3,5 ay x 30.000; 4 ay üst sınır; 0 ve 4,001 red", () => {
    const h = ayrimcilik({ aylik: k(3_000_000), ay: 3500, damga: DAMGA });
    expect([dv(h, "tazminat"), dv(h, "damga")]).toEqual([10_500_000, 79_695]);
    expect(ayrimcilik({ aylik: k(3_000_000), ay: 4000, damga: DAMGA }).ok).toBe(true);
    expect(ayrimcilik({ aylik: k(3_000_000), ay: 4001, damga: DAMGA }).ok).toBe(false);
    expect(ayrimcilik({ aylik: k(3_000_000), ay: 0, damga: DAMGA }).ok).toBe(false);
    expect(ayrimcilik({ aylik: k(0), ay: 1000, damga: DAMGA }).ok).toBe(false);
  });
  it("sendikal: en az 12 ay; 33.333,33 x 12", () => {
    const h = sendikal({ aylik: k(3_333_333), ay: 12_000, damga: DAMGA });
    expect([dv(h, "tazminat"), dv(h, "damga"), dv(h, "net")]).toEqual([39_999_996, 303_600, 39_696_396]);
    expect(sendikal({ aylik: k(3_333_333), ay: 11_999, damga: DAMGA }).ok).toBe(false);
    expect(sendikal({ aylik: k(0), ay: 12_000, damga: DAMGA }).ok).toBe(false);
  });
});

describe("is-a giydirilmiş ücret", () => {
  it("30.000 + 1.500 + 2.400 + 36.000/12 = 36.900; günlük 1.230", () => {
    const h = giydirilmis({ ciplak: k(3_000_000), yol: k(150_000), yemek: k(240_000), yillik: k(3_600_000) });
    expect([dv(h, "aylik"), dv(h, "gunluk")]).toEqual([3_690_000, 123_000]);
  });
  it("yıllık 1.000/12 = 83,33 bir kez yuvarlanır", () => {
    expect(dv(giydirilmis({ ciplak: k(1_000_000), yillik: k(100_000) }), "aylik")).toBe(1_008_333);
  });
});
