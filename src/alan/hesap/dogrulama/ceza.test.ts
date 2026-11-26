// Independent verification of the ceza calculators (26.11.2026). Every expected figure below was worked by hand from the statute text
// (mevzuat.gov.tr: TCK 5237 m.31, 35, 39, 43, 49, 50, 51, 52, 58, 62, 63, 66-68, 75; CGTİHK 5275 m.105/A, 106, 107, 108, geçici 6, 9, 10, 11;
// CMK 231) and not taken from the calculator.
import { describe, expect, it } from "vitest";
import type { Kurus } from "../../../cekirdek/para";
import type { Cikti, Hesap } from "../isCezaKit";
import { adliParaCezasi, adliParayiHapseCevir, hapisiAdliParayaCevir } from "../ceza/adliPara";
import { cezaBelirle } from "../ceza/belirleme";
import { ertelemeKosullari } from "../ceza/erteleme";
import { infazTarihleri, mahsup, tekerrur } from "../ceza/infaz";
import { onOdeme } from "../ceza/onOdeme";
import { cezaZamanasimi, davaZamanasimi } from "../ceza/zamanasimi";

const TL = (n: number): Kurus => Math.round(n * 100) as Kurus;
function ok(h: Hesap): Cikti {
  if (!h.ok) throw new Error(h.metin);
  return h;
}
const dv = (h: Hesap, ad: string): number => ok(h).deger[ad] as number;
const gunNo = (iso: string): number => Math.round(Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10))) / 86_400_000);
const s = (yil: number, ay: number, gun: number) => ({ yil, ay, gun });
const metin = (h: Hesap): string => JSON.stringify(ok(h));
const YIL = 360; // TCK m.49: yıl 12 ay, ay 30 gün

describe("infaz: koşullu salıverilme (5275 m.107-108)", () => {
  it("genel 1/2: 6 yıl, 01.03.2024 → koşullu 01.03.2027, denetimli serbestlik 01.03.2026, hak ederek 01.03.2030", () => {
    const h = infazTarihleri({ tur: "sureli", ceza: s(6, 0, 0), baslangic: "2024-03-01", mahsup: 0, grup: "genel", sucTarihi: "2024-01-01", dsYil: 1 });
    expect(dv(h, "kosullu")).toBe(gunNo("2027-03-01"));
    expect(dv(h, "ds")).toBe(gunNo("2026-03-01"));
    expect(dv(h, "hak")).toBe(gunNo("2030-03-01"));
  });
  it("artık yıl, ay sonu: 4 yıl, başlangıç 29.02.2024 → koşullu 28.02.2026 (29 Şubat yok), hak ederek 29.02.2028", () => {
    const h = infazTarihleri({ tur: "sureli", ceza: s(4, 0, 0), baslangic: "2024-02-29", mahsup: 0, grup: "genel", sucTarihi: "2024-01-01", dsYil: 1 });
    expect(dv(h, "kosullu")).toBe(gunNo("2026-02-28"));
    expect(dv(h, "hak")).toBe(gunNo("2028-02-29"));
  });
  it("oranlar: üçte iki (9 yıl → 6 yıl), dörtte üç (8 yıl → 6 yıl), tekerrür 2/3, ikinci tekerrür 3/4, örgüt 2/3 (m.107/4, m.108/1-3, 9)", () => {
    const bas = "2020-01-31";
    const k = (grup: "ucteiki" | "dortteuc" | "tekerrur" | "tekerrur2" | "orgut", yil: number) => dv(infazTarihleri({ tur: "sureli", ceza: s(yil, 0, 0), baslangic: bas, mahsup: 0, grup, sucTarihi: "2026-01-01", dsYil: 1 }), "kosullu");
    expect(k("ucteiki", 9)).toBe(gunNo("2026-01-31"));
    expect(k("dortteuc", 8)).toBe(gunNo("2026-01-31"));
    expect(k("tekerrur", 9)).toBe(gunNo("2026-01-31"));
    expect(k("tekerrur2", 12)).toBe(gunNo("2029-01-31"));
    expect(k("orgut", 12)).toBe(gunNo("2028-01-31"));
  });
  it("suç tarihine göre oran (TCK m.7/3): 2024 suçu ikinci tekerrür → 2/3, koşullu 15.01.2032; 2026 suçu → 3/4, 01.02.2035", () => {
    const eski = infazTarihleri({ tur: "sureli", ceza: s(12, 0, 0), baslangic: "2024-01-15", mahsup: 0, grup: "tekerrur2", sucTarihi: "2024-01-01", dsYil: 1 });
    expect(dv(eski, "kosullu")).toBe(gunNo("2032-01-15"));
    expect(metin(eski)).toContain("04.06.2025");
    const yeni = infazTarihleri({ tur: "sureli", ceza: s(12, 0, 0), baslangic: "2026-02-01", mahsup: 0, grup: "tekerrur2", sucTarihi: "2026-01-10", dsYil: 1 });
    expect(dv(yeni, "kosullu")).toBe(gunNo("2035-02-01"));
    const sinir = (tarih: string) => dv(infazTarihleri({ tur: "sureli", ceza: s(12, 0, 0), baslangic: "2026-02-01", mahsup: 0, grup: "tekerrur2", sucTarihi: tarih, dsYil: 1 }), "kosullu");
    expect(sinir("2025-06-03")).toBe(gunNo("2034-02-01"));
    expect(sinir("2025-06-04")).toBe(gunNo("2035-02-01"));
  });
  it("m.108/9 dörtte üç yalnız 15.04.2020 ve sonrası suçlarda: 2019 suçu (188) yarı oranla, 2020-04-15 suçu 3/4", () => {
    const k = (tarih: string, grup: "dortteuc" | "tekerrur") => dv(infazTarihleri({ tur: "sureli", ceza: s(12, 0, 0), baslangic: "2022-01-01", mahsup: 0, grup, sucTarihi: tarih, dsYil: 1 }), "kosullu");
    expect(k("2019-01-01", "dortteuc")).toBe(gunNo("2028-01-01"));
    expect(k("2019-01-01", "tekerrur")).toBe(gunNo("2030-01-01"));
    expect(k("2020-04-14", "dortteuc")).toBe(gunNo("2028-01-01"));
    expect(k("2020-04-15", "dortteuc")).toBe(gunNo("2031-01-01"));
    expect(metin(infazTarihleri({ tur: "sureli", ceza: s(12, 0, 0), baslangic: "2022-01-01", mahsup: 0, grup: "dortteuc", sucTarihi: "2019-01-01", dsYil: 1 }))).toContain("15.04.2020");
  });
  it("suç tarihi yoksa ikinci tekerrür / dörtte üç için tarih uyarısı çıkar", () => {
    expect(metin(infazTarihleri({ tur: "sureli", ceza: s(12, 0, 0), baslangic: "2022-01-01", mahsup: 0, grup: "tekerrur2", dsYil: 1 }))).toContain("Suç tarihi girilmedi");
  });
  it("31.07.2023 veya öncesi suç: denetimli serbestlik için iki tarih (1 yıl ve geçici m.10/6, 3 yıl) gösterilir; sonrası suçta tek tarih", () => {
    const h = infazTarihleri({ tur: "sureli", ceza: s(10, 0, 0), baslangic: "2024-01-01", mahsup: 0, grup: "genel", sucTarihi: "2023-07-31", dsYil: 1 });
    expect(dv(h, "ds") - dv(h, "ds3")).toBeGreaterThan(700);
    expect(metin(h)).toContain("geçici m.10/6");
    const yeni = infazTarihleri({ tur: "sureli", ceza: s(10, 0, 0), baslangic: "2024-01-01", mahsup: 0, grup: "genel", sucTarihi: "2023-08-01", dsYil: 1 });
    expect(ok(yeni).deger["ds3"]).toBeUndefined();
  });
  it("onda bir: küsurat varsa 'yukarı yuvarlama farkı' notu çıkar (2 yıl: 36,5 gün)", () => {
    const h = infazTarihleri({ tur: "sureli", ceza: s(2, 0, 0), baslangic: "2026-01-01", mahsup: 0, grup: "genel", sucTarihi: "2025-07-01", dsYil: 1 });
    expect(metin(h)).toContain("Yukarı yuvarlama farkı");
    expect(dv(h, "ds")).toBe(gunNo("2026-01-01") + 36);
  });
  it("zamanaşımı, erteleme ve belirleme ekranlarında tartışmalı nokta uyarıları var", () => {
    expect(metin(davaZamanasimi({ baslangic: "2018-03-15", cins: "sureli", ustGun: 5 * 360, yas: "yok", kesilmeler: [], durma: 0 }))).toContain("2021/38");
    expect(metin(cezaZamanasimi({ baslangic: "2020-01-31", cins: "sureli", gun: 3 * 360, yas: "yok" }))).toContain("2021/38");
    expect(metin(ertelemeKosullari({ ceza: 2 * 360, adliPara: false, yas: 65, oncekiMahkumiyet: false, oncekiKasitli: false, kanaat: true, zararGiderildi: true, haricSuc: false }))).toContain("65 yaşını bitirmiş");
    expect(metin(cezaBelirle({ tur: "sureli", temel: s(4, 2, 15), takdiri: { pay: 1, payda: 6 } }))).toContain("infaz hesabında ise yıl 365");
  });
  it("müebbet yılları: genel 24/30, örgüt 30/36, tekerrür 33/39 (m.107/2, 107/4, 108/1)", () => {
    const k = (tur: "muebbet" | "agir", grup: "genel" | "orgut" | "tekerrur") => dv(infazTarihleri({ tur, baslangic: "2000-01-01", mahsup: 0, grup, sucTarihi: "1999-01-01", dsYil: 1 }), "kosullu");
    expect(k("muebbet", "genel")).toBe(gunNo("2024-01-01"));
    expect(k("agir", "genel")).toBe(gunNo("2030-01-01"));
    expect(k("muebbet", "orgut")).toBe(gunNo("2030-01-01"));
    expect(k("agir", "orgut")).toBe(gunNo("2036-01-01"));
    expect(k("muebbet", "tekerrur")).toBe(gunNo("2033-01-01"));
    expect(k("agir", "tekerrur")).toBe(gunNo("2039-01-01"));
  });
  it("m.105/A(1) 2025 şartı: suç 04.06.2025 sonrası, 2 yıl ceza → koşullu 1 yıl; denetimli serbestlik başlangıçtan en az 1/10 (36 gün) sonra", () => {
    const h = infazTarihleri({ tur: "sureli", ceza: s(2, 0, 0), baslangic: "2026-01-01", mahsup: 0, grup: "genel", sucTarihi: "2025-07-01", dsYil: 1 });
    expect(dv(h, "ds")).toBe(gunNo("2026-01-01") + 36);
    const eski = infazTarihleri({ tur: "sureli", ceza: s(2, 0, 0), baslangic: "2026-01-01", mahsup: 0, grup: "genel", sucTarihi: "2025-06-03", dsYil: 1 });
    expect(dv(eski, "ds")).toBe(gunNo("2026-01-01"));
  });
  it("en az 5 gün: 20 günlük ceza, koşullu 10 gün; onda biri 1 gün ama en az 5 gün", () => {
    const h = infazTarihleri({ tur: "sureli", ceza: s(0, 0, 20), baslangic: "2026-01-01", mahsup: 0, grup: "genel", sucTarihi: "2025-07-01", dsYil: 1 });
    expect(dv(h, "ds")).toBe(gunNo("2026-01-01") + 5);
  });
  it("sıfır ve girilmemiş ceza reddedilir", () => {
    expect(infazTarihleri({ tur: "sureli", ceza: s(0, 0, 0), baslangic: "2026-01-01", mahsup: 0, grup: "genel", dsYil: 1 }).ok).toBe(false);
    expect(infazTarihleri({ tur: "sureli", baslangic: "2026-01-01", mahsup: 0, grup: "genel", dsYil: 1 }).ok).toBe(false);
  });
  it("geçici madde 10/6 (31.07.2023 öncesi suç: 3 yıl) ve geçici madde 6 (30.03.2020 öncesi) için ekranda özel uyarı var", () => {
    const h = infazTarihleri({ tur: "sureli", ceza: s(5, 0, 0), baslangic: "2026-01-01", mahsup: 0, grup: "genel", sucTarihi: "2023-01-01", dsYil: 1 });
    expect(metin(h)).toContain("Geçici madde 10");
    const yeni = infazTarihleri({ tur: "sureli", ceza: s(5, 0, 0), baslangic: "2026-01-01", mahsup: 0, grup: "genel", sucTarihi: "2025-08-01", dsYil: 1 });
    expect(metin(yeni)).not.toContain("Geçici madde 10");
  });
});

describe("mahsup (TCK m.63)", () => {
  it("iki ucu dahil: 01.01.2024-31.01.2024 = 31 gün; 01.02.2024-01.03.2024 = 30 gün (artık yıl); hapis 1 yıl 2 ay = 420 − 61 = 359 gün = 11 ay 29 gün", () => {
    const h = mahsup({ donemler: [{ bas: "2024-01-01", bit: "2024-01-31" }, { bas: "2024-02-01", bit: "2024-03-01" }], hapisGun: 420 });
    expect(dv(h, "gun")).toBe(61);
    expect(dv(h, "kalan")).toBe(359);
    expect(ok(h).sonuc.buyuk).toBe("11 ay 29 gün");
  });
  it("adli para: 100 gün × 300 TL = 30.000 TL; 31 gün × 500 TL = 15.500 TL; kalan 14.500 TL", () => {
    const h = mahsup({ donemler: [{ bas: "2024-01-01", bit: "2024-01-31" }], adliPara: TL(30_000) });
    expect(dv(h, "kalan")).toBe(TL(14_500));
  });
  it("mahsup cezadan fazlaysa kalan sıfır; çakışan dönemler ve ters tarih reddedilir", () => {
    expect(dv(mahsup({ donemler: [{ bas: "2024-01-01", bit: "2024-12-31" }], hapisGun: 100 }), "kalan")).toBe(0);
    expect(mahsup({ donemler: [{ bas: "2024-01-01", bit: "2024-01-10" }, { bas: "2024-01-10", bit: "2024-01-20" }], hapisGun: 100 }).ok).toBe(false);
    expect(mahsup({ donemler: [{ bas: "2024-01-10", bit: "2024-01-01" }], hapisGun: 100 }).ok).toBe(false);
  });
});

describe("tekerrür (TCK m.58)", () => {
  const baz = { oncekiKesinlesme: "2018-05-10", oncekiInfaz: "2019-05-10", oncekiGun: 6 * YIL, ayniTur: true, yeniSucYas: 30, yabanci: false };
  it("önceki ceza 5 yıldan fazla: güvenli son gün 09.05.2024 (klasik 10.05.2024); 09.05.2024 var, 10.05.2024 ve sonrası yok", () => {
    expect(dv(tekerrur({ ...baz, yeniSuc: "2024-05-09" }), "tekerrur")).toBe(1);
    expect(dv(tekerrur({ ...baz, yeniSuc: "2024-05-10" }), "tekerrur")).toBe(0);
    expect(dv(tekerrur({ ...baz, yeniSuc: "2024-05-11" }), "tekerrur")).toBe(0);
  });
  it("önceki ceza tam 5 yıl: 3 yıl; güvenli son gün 09.05.2022; 09.05.2022 var, 10.05.2022 ve sonrası yok", () => {
    expect(dv(tekerrur({ ...baz, oncekiGun: 5 * YIL, yeniSuc: "2022-05-09" }), "tekerrur")).toBe(1);
    expect(dv(tekerrur({ ...baz, oncekiGun: 5 * YIL, yeniSuc: "2022-05-10" }), "tekerrur")).toBe(0);
    expect(dv(tekerrur({ ...baz, oncekiGun: 5 * YIL, yeniSuc: "2022-05-11" }), "tekerrur")).toBe(0);
  });
  it("adli para cezası (gün yok): 3 yıl", () => {
    expect(dv(tekerrur({ ...baz, oncekiGun: null, yeniSuc: "2022-05-11" }), "tekerrur")).toBe(0);
  });
  it("kesinleşmeden önce işlenen suç, 18 yaşından küçük, kasıtlı-taksirli: tekerrür yok", () => {
    expect(dv(tekerrur({ ...baz, yeniSuc: "2018-05-10" }), "tekerrur")).toBe(0);
    expect(dv(tekerrur({ ...baz, yeniSuc: "2020-01-01", yeniSucYas: 17 }), "tekerrur")).toBe(0);
    expect(dv(tekerrur({ ...baz, yeniSuc: "2020-01-01", ayniTur: false }), "tekerrur")).toBe(0);
    expect(dv(tekerrur({ ...baz, yeniSuc: "2020-01-01" }), "tekerrur")).toBe(1);
  });
});

describe("erteleme (TCK m.51) ve HAGB (CMK m.231)", () => {
  const baz = { ceza: 2 * YIL, adliPara: false, yas: 30, oncekiMahkumiyet: false, oncekiKasitli: false, kanaat: true, zararGiderildi: true, haricSuc: false };
  it("sınır: 2 yıl ertelenir, 2 yıl 1 gün ertelenmez; HAGB için de 2 yıl", () => {
    expect(dv(ertelemeKosullari(baz), "erteleme")).toBe(1);
    expect(dv(ertelemeKosullari(baz), "hagb")).toBe(1);
    expect(dv(ertelemeKosullari({ ...baz, ceza: 2 * YIL + 1 }), "erteleme")).toBe(0);
    expect(dv(ertelemeKosullari({ ...baz, ceza: 2 * YIL + 1 }), "hagb")).toBe(0);
  });
  it("18 yaşından küçük ya da 65 yaşını bitirmiş: 3 yıl (2 yıl 6 ay ertelenir; 3 yıl 1 gün ertelenmez)", () => {
    expect(dv(ertelemeKosullari({ ...baz, ceza: 2.5 * YIL, yas: 17 }), "erteleme")).toBe(1);
    expect(dv(ertelemeKosullari({ ...baz, ceza: 2.5 * YIL, yas: 65 }), "erteleme")).toBe(1);
    expect(dv(ertelemeKosullari({ ...baz, ceza: 2.5 * YIL, yas: 30 }), "erteleme")).toBe(0);
    expect(dv(ertelemeKosullari({ ...baz, ceza: 3 * YIL + 1, yas: 17 }), "erteleme")).toBe(0);
  });
  it("önceki kasıtlı hapis (3 aydan fazla) engel; kanaat yoksa yok; zarar giderilmediyse HAGB yok ama erteleme var", () => {
    expect(dv(ertelemeKosullari({ ...baz, oncekiMahkumiyet: true }), "erteleme")).toBe(0);
    expect(dv(ertelemeKosullari({ ...baz, kanaat: false }), "erteleme")).toBe(0);
    const z = ertelemeKosullari({ ...baz, zararGiderildi: false });
    expect(dv(z, "erteleme")).toBe(1);
    expect(dv(z, "hagb")).toBe(0);
  });
  it("adli para cezası ertelenmez; HAGB uygulanabilir; işkence/eziyet HAGB dışı", () => {
    const a = ertelemeKosullari({ ...baz, ceza: 0, adliPara: true });
    expect(dv(a, "erteleme")).toBe(0);
    expect(dv(a, "hagb")).toBe(1);
    expect(dv(ertelemeKosullari({ ...baz, haricSuc: true }), "hagb")).toBe(0);
  });
  it("denetim süresi: en az ceza süresi ve 1 yıl (1 yıl 6 ay ceza → en az 1 yıl 6 ay; 6 ay ceza → en az 1 yıl), en çok 3 yıl", () => {
    expect(metin(ertelemeKosullari({ ...baz, ceza: 1.5 * YIL }))).toContain("en az 1 yıl 6 ay");
    expect(metin(ertelemeKosullari({ ...baz, ceza: 180 }))).toContain("en az 1 yıl");
  });
});

describe("adli para cezası (TCK m.52, 50; 5275 m.106)", () => {
  it("33 gün × 123,45 TL = 4.073,85 TL; 4 taksit: 1.018,46 × 3 ve son 1.018,47 (toplam kuruşu tutar)", () => {
    const h = adliParaCezasi(33, TL(123.45), 4);
    expect(dv(h, "toplam")).toBe(407_385);
    expect(metin(h)).toContain("3 taksit 1.018,46");
    expect(metin(h)).toContain("son taksit 1.018,47");
  });
  it("sınırlar: 5 ve 730 gün, 100 ve 500 TL geçerli; 4, 731, 99,99 ve 500,01 reddedilir; taksit 3 reddedilir", () => {
    expect(adliParaCezasi(5, TL(100)).ok).toBe(true);
    expect(dv(adliParaCezasi(730, TL(500)), "toplam")).toBe(TL(365_000));
    expect(adliParaCezasi(4, TL(100)).ok).toBe(false);
    expect(adliParaCezasi(731, TL(100)).ok).toBe(false);
    expect(adliParaCezasi(10, TL(99.99)).ok).toBe(false);
    expect(adliParaCezasi(10, TL(500.01)).ok).toBe(false);
    expect(adliParaCezasi(10, TL(100), 3).ok).toBe(false);
  });
  it("hapisten çevirme: 8 ay 15 gün = 255 gün × 100 TL = 25.500 TL", () => {
    expect(dv(hapisiAdliParayaCevir(8 * 30 + 15, TL(100)), "toplam")).toBe(TL(25_500));
    expect(hapisiAdliParayaCevir(0, TL(100)).ok).toBe(false);
  });
  it("hapse çevirme: 100 gün × 200 TL = 20.000; ödenen 5.050 → kalan 14.950 ÷ 200 = 74 tam gün, artan 150 TL (6183'e)", () => {
    const h = adliParayiHapseCevir(100, TL(200), TL(5_050));
    expect(dv(h, "gun")).toBe(74);
    expect(dv(h, "artan")).toBe(TL(150));
    expect(adliParayiHapseCevir(100, TL(200), TL(20_001)).ok).toBe(false);
    expect(dv(adliParayiHapseCevir(100, TL(200), TL(20_000)), "gun")).toBe(0);
  });
  it("m.106/4: çocuklara verilen adli para cezası hapse çevrilemez; ekranda uyarı olmalı", () => {
    expect(metin(adliParayiHapseCevir(100, TL(200), TL(0)))).toContain("çocuk");
  });
});

describe("ön ödeme (TCK m.75)", () => {
  const baz = { seciminlik: false, giderler: TL(0), tekrar: false, taksit: false };
  it("maktu adli para 1.000 TL + gider 150 TL = 1.150 TL", () => {
    expect(dv(onOdeme({ ...baz, tur: "adlipara-maktu", adliPara: TL(1_000), giderler: TL(150) }), "genel")).toBe(TL(1_150));
  });
  it("hapis alt sınır 1 ay (30 gün) × 100 TL = 3.000 TL; tekrarda yarı artırım 4.500 TL; 3 taksit 1.500 TL", () => {
    expect(dv(onOdeme({ ...baz, tur: "hapis", hapisAltGun: 30, hapisUstGun: 180 }), "genel")).toBe(TL(3_000));
    const t = onOdeme({ ...baz, tur: "hapis", hapisAltGun: 30, hapisUstGun: 180, tekrar: true, taksit: true });
    expect(dv(t, "genel")).toBe(TL(4_500));
    expect(metin(t)).toContain("1.500,00");
  });
  it("hapis ve adli para birlikte: 60 gün × 100 + 2.000 = 8.000 TL; seçimlik ise adli para esas (fıkra 4) = 2.000 TL", () => {
    expect(dv(onOdeme({ ...baz, tur: "ikisi", hapisAltGun: 60, hapisUstGun: 180, adliPara: TL(2_000) }), "genel")).toBe(TL(8_000));
    expect(dv(onOdeme({ ...baz, tur: "ikisi", hapisAltGun: 60, hapisUstGun: 180, adliPara: TL(2_000), seciminlik: true }), "genel")).toBe(TL(2_000));
  });
  it("taksit kuruşu tutar: 10.000,01 TL → 3.333,33 + 3.333,33 + 3.333,35", () => {
    const h = onOdeme({ ...baz, tur: "adlipara-maktu", adliPara: TL(10_000.01), taksit: true });
    expect(metin(h)).toContain("3.333,33");
    expect(metin(h)).toContain("3.333,35");
  });
  it("üst sınır 6 ayı (180 gün) geçerse ön ödeme yok; 180 gün geçerli", () => {
    expect(onOdeme({ ...baz, tur: "hapis", hapisAltGun: 30, hapisUstGun: 181 }).ok).toBe(false);
    expect(onOdeme({ ...baz, tur: "hapis", hapisAltGun: 30, hapisUstGun: 180 }).ok).toBe(true);
  });
  it("üst sınır girilmemiş ama alt sınır 6 ayı aşıyorsa ön ödeme yok (alt sınır üst sınırdan büyük olamaz)", () => {
    expect(onOdeme({ ...baz, tur: "hapis", hapisAltGun: 240 }).ok).toBe(false);
  });
  it("eksik girdi: adli para ya da hapis alt sınırı yoksa red", () => {
    expect(onOdeme({ ...baz, tur: "adlipara-maktu" }).ok).toBe(false);
    expect(onOdeme({ ...baz, tur: "hapis" }).ok).toBe(false);
  });
});

describe("dava zamanaşımı (TCK m.66-67)", () => {
  const dz = (g: Partial<Parameters<typeof davaZamanasimi>[0]>) => davaZamanasimi({ baslangic: "2018-03-15", cins: "sureli", ustGun: 5 * YIL, yas: "yok", kesilmeler: [], durma: 0, ...g });
  it("süreler: üst sınır 5 yıl → 8; 5 yıl 1 gün → 15; 19 yıl 11 ay → 15; tam 20 yıl → 20; ağır müebbet 30; müebbet 25; adli para 8", () => {
    const yil = (h: Hesap) => (dv(h, "dolum") - gunNo("2018-03-15") > 0 ? Math.round((dv(h, "dolum") - gunNo("2018-03-15")) / 365.25) : 0);
    expect(yil(dz({}))).toBe(8);
    expect(yil(dz({ ustGun: 5 * YIL + 1 }))).toBe(15);
    expect(yil(dz({ ustGun: 19 * YIL + 330 }))).toBe(15);
    expect(yil(dz({ ustGun: 20 * YIL }))).toBe(20);
    expect(yil(dz({ cins: "agir", ustGun: 0 }))).toBe(30);
    expect(yil(dz({ cins: "muebbet", ustGun: 0 }))).toBe(25);
    expect(yil(dz({ cins: "adlipara", ustGun: 0 }))).toBe(8);
  });
  it("tarih: 15.03.2018 + 8 yıl = 15.03.2026 (klasik); güvenli son gün 14.03.2026; kontrol 14.03.2026 dolmamış, 15.03.2026 dolmuş", () => {
    expect(dv(dz({}), "dolum")).toBe(gunNo("2026-03-15") - 1);
    expect(dv(dz({ kontrol: "2026-03-14" }), "doldu")).toBe(0);
    expect(dv(dz({ kontrol: "2026-03-15" }), "doldu")).toBe(1);
  });
  it("artık yıl: 29.02.2016 + 8 yıl = 29.02.2024; + 15 yıl = 28.02.2031", () => {
    expect(dv(dz({ baslangic: "2016-02-29" }), "dolum")).toBe(gunNo("2024-02-29") - 1);
    expect(dv(dz({ baslangic: "2016-02-29", ustGun: 6 * YIL }), "dolum")).toBe(gunNo("2031-02-28") - 1);
  });
  it("kesilme: 10.01.2010, 8 yıl; kesilme 01.06.2012 → 01.06.2020; son kesilme 01.02.2014 → 01.02.2022 ama azami 12 yıl = 10.01.2022 (m.67/4)", () => {
    expect(dv(dz({ baslangic: "2010-01-10", kesilmeler: ["2012-06-01"] }), "dolum")).toBe(gunNo("2020-06-01") - 1);
    expect(dv(dz({ baslangic: "2010-01-10", kesilmeler: ["2012-06-01", "2014-02-01"] }), "dolum")).toBe(gunNo("2022-01-10") - 1);
  });
  it("durma: 100 gün eklenir (m.67/1)", () => {
    expect(dv(dz({ durma: 100 }), "dolum")).toBe(gunNo("2026-03-15") + 100 - 1);
  });
  it("çocuk: 12-15 yaş 4 yıl; 15-18 yaş 5 yıl 4 ay (8 yıl × 2/3), ekranda 5,333 yazmaz", () => {
    expect(dv(dz({ yas: "12" }), "dolum")).toBe(gunNo("2022-03-15") - 1);
    const h = dz({ yas: "15" });
    expect(dv(h, "dolum")).toBe(gunNo("2023-07-15") - 1);
    expect(metin(h)).not.toMatch(/5\.3333/);
    expect(metin(h)).toContain("5 yıl 4 ay");
  });
  it("kesilme başlangıçtan önceyse red", () => {
    expect(dz({ kesilmeler: ["2017-01-01"] }).ok).toBe(false);
  });
});

describe("ceza zamanaşımı (TCK m.68)", () => {
  const cz = (g: Partial<Parameters<typeof cezaZamanasimi>[0]>) => cezaZamanasimi({ baslangic: "2020-01-31", cins: "sureli", gun: 3 * YIL, yas: "yok", ...g });
  it("3 yıl → 10 yıl: 31.01.2030; 5 yıl → 10; 5 yıl 1 gün → 20; 20 yıl → 24; müebbet 30; ağır 40; adli para 10", () => {
    expect(dv(cz({}), "dolum")).toBe(gunNo("2030-01-31") - 1);
    expect(dv(cz({ gun: 5 * YIL }), "dolum")).toBe(gunNo("2030-01-31") - 1);
    expect(dv(cz({ gun: 5 * YIL + 1 }), "dolum")).toBe(gunNo("2040-01-31") - 1);
    expect(dv(cz({ gun: 20 * YIL }), "dolum")).toBe(gunNo("2044-01-31") - 1);
    expect(dv(cz({ cins: "muebbet", gun: 0 }), "dolum")).toBe(gunNo("2050-01-31") - 1);
    expect(dv(cz({ cins: "agir", gun: 0 }), "dolum")).toBe(gunNo("2060-01-31") - 1);
    expect(dv(cz({ cins: "adlipara", gun: 0 }), "dolum")).toBe(gunNo("2030-01-31") - 1);
  });
  it("artık yıl ay sonu: 29.02.2016 + 10 yıl = 28.02.2026", () => {
    expect(dv(cz({ baslangic: "2016-02-29" }), "dolum")).toBe(gunNo("2026-02-28") - 1);
  });
  it("çocuk: 12-15 → 5 yıl; 15-18 → 6 yıl 8 ay (10 × 2/3), ekranda 6,666 yazmaz", () => {
    expect(dv(cz({ yas: "12" }), "dolum")).toBe(gunNo("2025-01-31") - 1);
    const h = cz({ yas: "15" });
    expect(dv(h, "dolum")).toBe(gunNo("2026-09-30") - 1);
    expect(metin(h)).not.toMatch(/6\.6666/);
  });
});

describe("cezanın belirlenmesi (TCK m.61, 62, 31, 35, 39, 43)", () => {
  const g = (h: Hesap) => dv(h, "gun");
  it("temel 4 yıl 2 ay 15 gün (1.515 gün): iyi hal 1/6 → 1.515 × 5/6 = 1.262,5 → 1.262 gün = 3 yıl 6 ay 2 gün", () => {
    const h = cezaBelirle({ tur: "sureli", temel: s(4, 2, 15), takdiri: { pay: 1, payda: 6 } });
    expect(g(h)).toBe(1262);
    expect(ok(h).sonuc.buyuk).toBe("3 yıl 6 ay 2 gün hapis");
  });
  it("1 yıl temel (360), artırım 1/3 → 480; teşebbüs 1/2 → 240; 1/6 → 200", () => {
    expect(g(cezaBelirle({ tur: "sureli", temel: s(1, 0, 0), artirim: { pay: 1, payda: 3 }, tesebbus: true, tesebbusOran: { pay: 1, payda: 2 }, takdiri: { pay: 1, payda: 6 } }))).toBe(200);
  });
  it("teşebbüs sınırları: 1/4 ve 3/4 geçerli; 1/5 ve 4/5 reddedilir (m.35/2)", () => {
    const t = (pay: number, payda: number) => cezaBelirle({ tur: "sureli", temel: s(4, 0, 0), tesebbus: true, tesebbusOran: { pay, payda } });
    expect(g(t(1, 4))).toBe(1080);
    expect(g(t(3, 4))).toBe(360);
    expect(t(1, 5).ok).toBe(false);
    expect(t(4, 5).ok).toBe(false);
  });
  it("zincirleme 1/4 – 3/4 (m.43/1): 2 yıl × 1/4 → 900; 7/8 reddedilir; 43/3 istisnası ekranda uyarılır", () => {
    const h = cezaBelirle({ tur: "sureli", temel: s(2, 0, 0), zincirleme: { pay: 1, payda: 4 } });
    expect(g(h)).toBe(900);
    expect(cezaBelirle({ tur: "sureli", temel: s(2, 0, 0), zincirleme: { pay: 7, payda: 8 } }).ok).toBe(false);
    expect(metin(h)).toContain("kasten öldürme");
  });
  it("yardım eden: 10 yıl → 5 yıl; 20 yıl → en çok 8 yıl; müebbet → 10-15; ağır müebbet → 15-20 (m.39/1)", () => {
    expect(g(cezaBelirle({ tur: "sureli", temel: s(10, 0, 0), istirak: true }))).toBe(5 * YIL);
    expect(g(cezaBelirle({ tur: "sureli", temel: s(20, 0, 0), istirak: true }))).toBe(8 * YIL);
    expect(cezaBelirle({ tur: "muebbet", istirak: true, istirakSure: s(9, 11, 0) }).ok).toBe(false);
    expect(cezaBelirle({ tur: "agir", istirak: true, istirakSure: s(15, 0, 0) }).ok).toBe(true);
    expect(cezaBelirle({ tur: "agir", istirak: true, istirakSure: s(20, 1, 0) }).ok).toBe(false);
  });
  it("yaş (m.31): 12-15 yarısı, en çok 9 yıl; 15-18 üçte bir indirim, en çok 15 yıl; 1.000 günlük ceza 15-18 → 667 (1000 × 2/3 = 666,67 → 666)", () => {
    expect(g(cezaBelirle({ tur: "sureli", temel: s(30, 0, 0), yas: "12" }))).toBe(9 * YIL);
    expect(g(cezaBelirle({ tur: "sureli", temel: s(30, 0, 0), yas: "15" }))).toBe(15 * YIL);
    expect(g(cezaBelirle({ tur: "sureli", temel: s(2, 9, 10), yas: "15" }))).toBe(666);
  });
  it("müebbet/ağır müebbet: m.35 teşebbüs 10-18 / 14-21; m.31 12-15: 10-12 / 13-18; 15-18: 15-18 / 19-27; m.62 → müebbet / 25 yıl", () => {
    expect(cezaBelirle({ tur: "agir", tesebbus: true, tesebbusSure: s(14, 0, 0) }).ok).toBe(true);
    expect(cezaBelirle({ tur: "agir", tesebbus: true, tesebbusSure: s(21, 0, 1) }).ok).toBe(false);
    expect(cezaBelirle({ tur: "muebbet", yas: "12", yasSure: s(12, 0, 0) }).ok).toBe(true);
    expect(cezaBelirle({ tur: "muebbet", yas: "12", yasSure: s(12, 0, 1) }).ok).toBe(false);
    expect(cezaBelirle({ tur: "agir", yas: "15", yasSure: s(27, 0, 0) }).ok).toBe(true);
    expect(g(cezaBelirle({ tur: "muebbet", takdiri: { pay: 1, payda: 6 } }))).toBe(25 * YIL);
  });
  it("m.62: 1/6'dan büyük reddedilir; sıfır sonuç reddedilir; kanuni sınır dışı temel reddedilir", () => {
    expect(cezaBelirle({ tur: "sureli", temel: s(3, 0, 0), takdiri: { pay: 1, payda: 5 } }).ok).toBe(false);
    expect(cezaBelirle({ tur: "sureli", temel: s(0, 0, 0) }).ok).toBe(false);
    expect(cezaBelirle({ tur: "sureli", alt: s(2, 0, 0), ust: s(5, 0, 0), temel: s(1, 11, 29) }).ok).toBe(false);
  });
  it("birden fazla adım varsa sıra uyarısı (31, 43, 62 sırası hâkimin takdirine ve içtihada göre değişebilir) ekranda yer alır", () => {
    const h = cezaBelirle({ tur: "sureli", temel: s(3, 0, 0), zincirleme: { pay: 1, payda: 2 }, takdiri: { pay: 1, payda: 6 } });
    expect(metin(h)).toContain("Adımların sırası");
  });
});
