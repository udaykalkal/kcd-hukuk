/**
 * Independent verification (26.11.2026) of: aile (nafaka, miras, saklı pay, katılma, değer artış payı, veraset),
 * kira ve taşınmaz (kira artışı, tespit, ecrimisil, tahliye, tapu harcı, değer artışı kazancı, kamulaştırma),
 * ticaret (nisap, çağrı, yedek akçe, sermaye giderleri, çek/senet, konkordato, marka/patent), vergi (gecikme, VUK 376, İYUK 7).
 * Every expected number below was worked by hand from the rule (arithmetic shown) and cross-checked with a throwaway script;
 * none of it is read from the calculator under test. Table figures are real published figures with the source in the comment.
 */
import { describe, expect, it } from "vitest";
import type { Kurus } from "../../../cekirdek/para";
import { katilmaAlacagi, degerArtisPayi } from "../aile/katilma";
import { mirasPaylari, sakliPayTenkis, yasalPaylar, type MirasGirdi } from "../aile/miras";
import { nafakaArtisi, nafakaTanim } from "../aile/nafaka";
import { verasetTanim, verasetVergisi } from "../aile/veraset";
import type { Cikti, Hesap } from "../isCezaKit";
import { ecrimisil, kiraArtisi, kiraTespiti, tahliyeSureleri } from "../kira/kira";
import { degerArtisKazanci, degerArtisKazanciTanim, kamulastirmaFaizi, tapuHarci } from "../kira/tasinmaz";
import { cagriSureleri, cekSenet, konkordatoSureleri, markaPatent, sermayeArtirimiGiderleri, sermayeGiderTanim, toplantiKararNisabi, yedekAkceKarPayi } from "../ticaret/ticaret";
import { gecikmeTanim, idariDavaSuresi, vergiCezasiIndirimi, vergiGecikme } from "../vergi/vergi";

const k = (tl: number): Kurus => Math.round(tl * 100) as Kurus;
function ok(h: Hesap): Cikti {
  if (!h.ok) throw new Error(h.metin);
  return h;
}
const d = (h: Hesap, ad: string): number => ok(h).deger[ad] as number;
const buyuk = (h: Hesap): string => ok(h).sonuc.buyuk;
const sifir = 0 as Kurus;

// ------------------------------------------------------------------ NAFAKA (TMK m.176/4, m.182/2)
describe("nafaka artışı: elle işlenen örnekler", () => {
  it("12.345,67 × %33,5: artış 1.234.567 × 0,335 = 413.579,945 → 413.580 kuruş; yeni 16.481,47", () => {
    const h = nafakaArtisi({ mevcut: 1_234_567 as Kurus, oran: 33_500, kaynak: "elle" });
    expect(d(h, "artis")).toBe(413_580);
    expect(d(h, "yeni")).toBe(1_648_147);
  });
  it("yarım kuruş yukarı yuvarlanır: 10,01 × %50 = 5,005 → 5,01", () => {
    expect(d(nafakaArtisi({ mevcut: 1001 as Kurus, oran: 50_000, kaynak: "elle" }), "artis")).toBe(501);
  });
  it("borçlunun gelir artışı düşükse artış onunla sınırlanır: 20.000 × %20 = 24.000", () => {
    expect(d(nafakaArtisi({ mevcut: k(20_000), oran: 50_000, kaynak: "elle", gelirOrani: 20_000 }), "yeni")).toBe(k(24_000));
  });
  it("sıfır, eksik oran ve eksik tablo reddedilir; sıfır oran nafakayı değiştirmez", () => {
    expect(nafakaArtisi({ mevcut: sifir, oran: 10_000, kaynak: "elle" }).ok).toBe(false);
    expect(nafakaTanim.hesapla({ mevcut: "10.000,00", artis: "2026-03-01", endeks: "elle" }).ok).toBe(false);
    expect(nafakaTanim.hesapla({ mevcut: "10.000,00", artis: "2026-03-01", endeks: "tufe" })).toMatchObject({ ok: false, eksikTablo: "TÜFE yıllık değişim" });
  });
});

// ------------------------------------------------------------------ MİRAS (TMK m.495-501, m.505-506)
const M0: MirasGirdi = { es: false, altsoy: 0, anne: "olu-yok", baba: "olu-yok", anneAltsoy: 0, babaAltsoy: 0, buyukAnne: 0, buyukBaba: 0 };
const paylar = (g: MirasGirdi): string[] => yasalPaylar(g).paylar.map((p) => `${p.pay.p}/${p.pay.q}`);

describe("yasal miras payları (TMK m.495-499)", () => {
  it("eş + 2 altsoy kolu: eş 1/4, her çocuk 3/4 ÷ 2 = 3/8", () => {
    expect(paylar({ ...M0, es: true, altsoy: 2 })).toEqual(["1/4", "3/8", "3/8"]);
  });
  it("eş + anne sağ + baba ölü, iki kardeş: eş 1/2, anne 1/4, kardeşler 1/4 ÷ 2 = 1/8", () => {
    expect(paylar({ ...M0, es: true, anne: "sag", baba: "olu-altsoy", babaAltsoy: 2 })).toEqual(["1/2", "1/4", "1/8", "1/8"]);
  });
  it("ana-baba zümresinde bir taraf hiç kalmamışsa tüm zümre payı diğerine geçer (m.496/3): eş 1/2 + anne 1/2", () => {
    expect(paylar({ ...M0, es: true, anne: "sag" })).toEqual(["1/2", "1/2"]);
  });
  it("üçüncü zümre + eş: eş 3/4; anne tarafı 2 kişi 1/8 ÷ 2 = 1/16, baba tarafı 1 kişi 1/8", () => {
    expect(paylar({ ...M0, es: true, buyukAnne: 2, buyukBaba: 1 })).toEqual(["3/4", "1/16", "1/16", "1/8"]);
  });
  it("yalnız eş: tamamı; kimse yok: Devlet (red); her durumda paylar toplamı 1", () => {
    expect(paylar({ ...M0, es: true })).toEqual(["1/1"]);
    expect(mirasPaylari(M0).ok).toBe(false);
    for (const g of [{ ...M0, altsoy: 3 }, { ...M0, es: true, anne: "sag" as const, baba: "sag" as const }, { ...M0, buyukAnne: 1, buyukBaba: 2 }]) {
      const t = yasalPaylar(g).paylar.reduce((a, p) => a + p.pay.p / p.pay.q, 0);
      expect(t).toBeCloseTo(1, 12);
    }
  });
});

describe("saklı pay ve tenkis (TMK m.505-506, m.560)", () => {
  it("eş + 2 çocuk, tereke 1.200.000: saklı = 1/4 + 2 × (3/8 ÷ 2 = 3/16) = 5/8 = 750.000; serbest 450.000; tasarruf 600.000 → tenkis 150.000", () => {
    const h = sakliPayTenkis({ miras: { ...M0, es: true, altsoy: 2 }, tereke: k(1_200_000), tasarruf: k(600_000) });
    expect(d(h, "sakliToplam")).toBe(k(750_000));
    expect(d(h, "serbest")).toBe(k(450_000));
    expect(d(h, "tenkis")).toBe(k(150_000));
  });
  it("eş + ana + baba: eş 1/2 (tamamı saklı) + 2 × (1/4 × 1/4 = 1/16) = 5/8; tereke 800.000 → serbest 300.000", () => {
    const h = sakliPayTenkis({ miras: { ...M0, es: true, anne: "sag", baba: "sag" }, tereke: k(800_000), tasarruf: sifir });
    expect(d(h, "sakliToplam")).toBe(k(500_000));
    expect(d(h, "serbest")).toBe(k(300_000));
  });
  it("yalnız eş: saklı 3/4, serbest 1/4 (tereke 1.000.000 → 250.000)", () => {
    expect(d(sakliPayTenkis({ miras: { ...M0, es: true }, tereke: k(1_000_000), tasarruf: sifir }), "serbest")).toBe(k(250_000));
  });
  it("yalnız ana-baba: her biri 1/2 × 1/4 = 1/8; serbest 3/4", () => {
    expect(d(sakliPayTenkis({ miras: { ...M0, anne: "sag", baba: "sag" }, tereke: k(800_000), tasarruf: sifir }), "serbest")).toBe(k(600_000));
  });
  it("kardeşin saklı payı yok: yalnız kardeşler varsa tüm tereke serbest", () => {
    expect(d(sakliPayTenkis({ miras: { ...M0, anne: "olu-altsoy", anneAltsoy: 2 }, tereke: k(100_000), tasarruf: k(100_000) }), "tenkis")).toBe(0);
  });
  it("sıfır tereke reddedilir", () => {
    expect(sakliPayTenkis({ miras: { ...M0, altsoy: 1 }, tereke: sifir, tasarruf: sifir }).ok).toBe(false);
  });
});

// ------------------------------------------------------------------ KATILMA ALACAĞI (TMK m.218-241)
describe("katılma alacağı ve değer artış payı", () => {
  const es = (e: number, ek: number, b: number) => ({ edinilmis: k(e), eklenecek: k(ek), borc: k(b) });
  it("davacı 800.000 + 100.000 − 200.000 = 700.000; davalı 300.000: 350.000 ile 150.000 takas → 200.000 davalı lehine", () => {
    const h = katilmaAlacagi({ davaci: es(800_000, 100_000, 200_000), davali: es(300_000, 0, 0), kusurlu: "yok", kusurluPay: { pay: 1, payda: 2 } });
    expect([d(h, "davaciArtik"), d(h, "davaliArtik"), d(h, "davaciAlacak"), d(h, "davaliAlacak"), d(h, "net")]).toEqual([k(700_000), k(300_000), k(150_000), k(350_000), k(-200_000)]);
  });
  it("kusurlu davalı payı 1/4: davalı 700.000 × 1/4 = 175.000, davacı 150.000 → net −25.000", () => {
    const h = katilmaAlacagi({ davaci: es(700_000, 0, 0), davali: es(300_000, 0, 0), kusurlu: "davali", kusurluPay: { pay: 1, payda: 4 } });
    expect(d(h, "net")).toBe(k(-25_000));
  });
  it("borç edinilmiş malı aşarsa artık değer sıfırdır; yarım kuruş yukarı: 1.000,01 ÷ 2 = 500,01", () => {
    const h = katilmaAlacagi({ davaci: es(100, 0, 500), davali: es(1000.01, 0, 0), kusurlu: "yok", kusurluPay: { pay: 1, payda: 2 } });
    expect(d(h, "davaciArtik")).toBe(0);
    expect(d(h, "davaciAlacak")).toBe(50_001);
  });
  it("TMK m.227: katkı 250.000 / bedel 1.000.000 × değer 2.400.000 = 600.000; değer 800.000'e düşerse katkı 250.000 kalır; karşılık düşülür", () => {
    expect(d(degerArtisPayi({ bedel: k(1_000_000), katki: k(250_000), karsilik: sifir, deger: k(2_400_000) }), "alacak")).toBe(k(600_000));
    expect(d(degerArtisPayi({ bedel: k(1_000_000), katki: k(250_000), karsilik: sifir, deger: k(800_000) }), "alacak")).toBe(k(250_000));
    expect(d(degerArtisPayi({ bedel: k(1_000_000), katki: k(300_000), karsilik: k(50_000), deger: k(2_400_000) }), "alacak")).toBe(k(600_000));
    expect(degerArtisPayi({ bedel: k(1_000_000), katki: k(50_000), karsilik: k(50_000), deger: k(2_000_000) }).ok).toBe(false);
  });
});

// ------------------------------------------------------------------ VERASET VE İNTİKAL VERGİSİ (VİVK m.4, m.16)
/*
 * Real tariffs: 2026 = VİVK Genel Tebliği Seri No: 57 (RG 31.12.2025, 5. mükerrer, revaluation 25,49 %); 2025 = Seri No: 56 (RG 30.12.2024).
 * 2026, veraset yoluyla: ilk 3.000.000 %1, sonra 7.000.000 %3, sonra 15.000.000 %5, sonra 30.000.000 %7, 55.000.000'u aşan %10.
 * 2026, ivazsız: aynı dilimler %10, %15, %20, %25, %30. 2026 istisnalar: eş ve füruğ 2.907.136; füruğ yoksa eş 5.817.845; ivazsız 66.935.
 * 2025: 2.400.000 / 5.700.000 / 12.000.000 / 24.000.000, aşan 44.100.000; aynı oranlar.
 * The tariff has FIVE rates (four limits). The calculator's table only had four rates.
 */
describe("veraset ve intikal vergisi, gerçek 2026 ve 2025 tarifeleri", () => {
  const t26 = (oran: readonly number[]) => ({ siniri: [k(3e6), k(10e6), k(25e6), k(55e6)] as unknown as readonly [Kurus, Kurus, Kurus], oran: oran as unknown as readonly [number, number, number, number] });
  const MIRAS = [1000, 3000, 5000, 7000, 10000];
  const BAGIS = [10000, 15000, 20000, 25000, 30000];
  it("miras, diğer mirasçı, 12.000.000: 30.000 + 210.000 + 2.000.000 × 5 % = 340.000", () => {
    expect(d(verasetVergisi({ tur: "miras", deger: k(12e6), indirim: sifir, sinif: "diger", tarife: t26(MIRAS), istisna: sifir }), "vergi")).toBe(k(340_000));
  });
  it("eş/altsoy, 20.000.000 − istisna 2.907.136 = 17.092.864: 30.000 + 210.000 + 7.092.864 × 5 % = 594.643,20", () => {
    expect(d(verasetVergisi({ tur: "miras", deger: k(20e6), indirim: sifir, sinif: "es-furu", tarife: t26(MIRAS), istisna: k(2_907_136) }), "vergi")).toBe(59_464_320);
  });
  it("60.000.000: 30.000 + 210.000 + 750.000 + 2.100.000 + 5.000.000 × 10 % = 3.590.000", () => {
    expect(d(verasetVergisi({ tur: "miras", deger: k(60e6), indirim: sifir, sinif: "diger", tarife: t26(MIRAS), istisna: sifir }), "vergi")).toBe(k(3_590_000));
  });
  it("bağış 10.000.000 − 66.935: 3.000.000 × 10 % + 6.933.065 × 15 % = 1.339.959,75", () => {
    expect(d(verasetVergisi({ tur: "bagis", deger: k(10e6), indirim: sifir, sinif: "diger", tarife: t26(BAGIS), istisna: k(66_935) }), "vergi")).toBe(133_995_975);
  });
  it("2025 tarifesi, 50.000.000: 24.000 + 171.000 + 600.000 + 1.680.000 + 5.900.000 × 10 % = 3.065.000", () => {
    const t = { siniri: [k(2.4e6), k(8.1e6), k(20.1e6), k(44.1e6)] as unknown as readonly [Kurus, Kurus, Kurus], oran: MIRAS as unknown as readonly [number, number, number, number] };
    expect(d(verasetVergisi({ tur: "miras", deger: k(50e6), indirim: sifir, sinif: "diger", tarife: t, istisna: sifir }), "vergi")).toBe(k(3_065_000));
  });
  it("borç düşülür, istisna değeri aşarsa vergi doğmaz", () => {
    expect(d(verasetVergisi({ tur: "miras", deger: k(3_000_000), indirim: k(200_000), sinif: "es-furu", tarife: t26(MIRAS), istisna: k(2_907_136) }), "vergi")).toBe(0);
  });
  // The screen (veraset kartı) must read all five rates and the fourth limit from the office table.
  const tablo = { miras1: "3.000.000,00", miras2: "10.000.000,00", miras3: "25.000.000,00", miras4: "55.000.000,00", mo1: "1", mo2: "3", mo3: "5", mo4: "7", mo5: "10", istEs: "2.907.136,00", istEsYalniz: "5.817.845,00", istBagis: "66.935,00" };
  it("kart: 60.000.000 diğer mirasçı, beş oranla 3.590.000 verir (dördüncü sınır ve beşinci oran okunur)", () => {
    const h = verasetTanim.hesapla({ tur: "miras", sinif: "diger", deger: "60.000.000,00", ...tablo });
    expect(d(h, "vergi")).toBe(k(3_590_000));
  });
  it("kart: dördüncü sınır ya da beşinci oran girilmemişse tablonun adıyla durur", () => {
    expect(verasetTanim.hesapla({ tur: "miras", sinif: "diger", deger: "60.000.000,00", ...tablo, mo5: "" })).toMatchObject({ ok: false, eksikTablo: "Veraset ve intikal vergisi tarifesi" });
    expect(verasetTanim.hesapla({ tur: "miras", sinif: "diger", deger: "60.000.000,00", ...tablo, miras4: "" })).toMatchObject({ ok: false, eksikTablo: "Veraset ve intikal vergisi tarifesi" });
  });
  it("kart: ivazsız intikal beş oranla", () => {
    const b = { bagis1: "3.000.000,00", bagis2: "10.000.000,00", bagis3: "25.000.000,00", bagis4: "55.000.000,00", bo1: "10", bo2: "15", bo3: "20", bo4: "25", bo5: "30", istBagis: "66.935,00" };
    const h = verasetTanim.hesapla({ tur: "bagis", yakinlik: "diger", sinif: "diger", deger: "60.000.000,00", ...b });
    // (60.000.000 − 66.935) = 59.933.065: 300.000 + 1.050.000 + 3.000.000 + 7.500.000 + (59.933.065 − 55.000.000) × 30 % = 1.479.919,50
    expect(d(h, "vergi")).toBe(k(300_000 + 1_050_000 + 3_000_000 + 7_500_000) + 147_991_950);
  });
});

describe("veraset: ana, baba, eş, çocuk arasında bağışta yarı oran (VİVK m.16 son fıkra)", () => {
  const t26 = { siniri: [k(3e6), k(10e6), k(25e6), k(55e6)] as unknown as readonly [Kurus, Kurus, Kurus], oran: [10000, 15000, 20000, 25000, 30000] as unknown as readonly [number, number, number, number] };
  const g = { tur: "bagis" as const, deger: k(6e6), indirim: sifir, sinif: "diger" as const, tarife: t26, istisna: k(66_935) };
  it("6.000.000 bağış: tam oranla 739.959,75; yakın akrabaya yarı oranla 369.979,88", () => {
    expect(d(verasetVergisi(g), "vergi")).toBe(73_995_975);
    expect(d(verasetVergisi({ ...g, yakin: true }), "vergi")).toBe(36_997_988);
  });
  it("miras yolunda yakınlık işaretinin etkisi yoktur", () => {
    const m = { ...g, tur: "miras" as const, tarife: { ...t26, oran: [1000, 3000, 5000, 7000, 10000] as unknown as readonly [number, number, number, number] } };
    expect(d(verasetVergisi({ ...m, yakin: true }), "vergi")).toBe(d(verasetVergisi(m), "vergi"));
  });
  const b = { tur: "bagis", sinif: "diger", deger: "6.000.000,00", bagis1: "3.000.000,00", bagis2: "10.000.000,00", bagis3: "25.000.000,00", bagis4: "55.000.000,00", bo1: "10", bo2: "15", bo3: "20", bo4: "25", bo5: "30", istBagis: "66.935,00" };
  it("kart: bağışta ilişki seçilmeden hesap yapılmaz; seçilince yarı oran uygulanır", () => {
    expect(verasetTanim.hesapla(b).ok).toBe(false);
    expect(d(verasetTanim.hesapla({ ...b, yakinlik: "yakin" }), "vergi")).toBe(36_997_988);
    expect(d(verasetTanim.hesapla({ ...b, yakinlik: "diger" }), "vergi")).toBe(73_995_975);
  });
  it("her sonuçta 7582 sayılı Kanun uyarısı görünür", () => {
    expect(ok(verasetVergisi(g)).uyarilar.some((u) => u.includes("7582"))).toBe(true);
  });
});

// ------------------------------------------------------------------ KİRA (TBK m.344, 347-352, 315)
describe("kira artışı (TBK m.344)", () => {
  it("17.500 × %64,27 = 11.247,25 → 28.747,25", () => {
    const h = kiraArtisi({ mevcut: k(17_500), yenileme: "2025-03-01", tufe: 64_270 });
    expect(d(h, "artis")).toBe(1_124_725);
    expect(d(h, "yeni")).toBe(2_874_725);
  });
  it("sözleşme oranı TÜFE sınırının altındaysa o, üstündeyse sınır", () => {
    expect(d(kiraArtisi({ mevcut: k(20_000), yenileme: "2025-03-01", tufe: 40_000, sozlesme: 15_000 }), "yeni")).toBe(k(23_000));
    expect(d(kiraArtisi({ mevcut: k(20_000), yenileme: "2025-03-01", tufe: 40_000, sozlesme: 60_000 }), "yeni")).toBe(k(28_000));
  });
  it("sıfır kira reddedilir; bir kuruşun yarısı yukarı: 0,01 × %50 → 0,02", () => {
    expect(kiraArtisi({ mevcut: sifir, yenileme: "2025-03-01", tufe: 40_000 }).ok).toBe(false);
    expect(d(kiraArtisi({ mevcut: 1 as Kurus, yenileme: "2025-03-01", tufe: 50_000 }), "yeni")).toBe(2);
  });
  it("geçici konut sınırını iki dönemin başlangıç ve bitiş günleri dahil uygular", () => {
    for (const gun of ["2022-06-11", "2023-07-01", "2023-07-02", "2024-07-01"]) {
      const g = { mevcut: k(10_000), yenileme: gun, tufe: 60_000, kiraTuru: "konut" };
      expect(d(kiraArtisi(g), "yeni")).toBe(k(12_500));
      expect(d(kiraArtisi({ ...g, sozlesme: 15_000 }), "yeni")).toBe(k(11_500));
      expect(d(kiraArtisi({ ...g, tufe: 10_000 }), "yeni")).toBe(k(11_000));
      expect(d(kiraArtisi({ ...g, kiraTuru: "diger" }), "yeni")).toBe(k(16_000));
    }
  });
  it("sınırın dışındaki yenilemede %25 uyarısı çıkmaz (01.07.2024 sonrası genel kural; 10.06.2022 öncesi sınır yok)", () => {
    for (const gun of ["2022-06-10", "2024-07-02", "2025-03-01"]) {
      const u = ok(kiraArtisi({ mevcut: k(10_000), yenileme: gun, tufe: 60_000 })).uyarilar.join(" ");
      expect(u, gun).not.toContain("%25");
    }
  });
});

describe("kira tespiti (TBK m.344/3, beş yıl)", () => {
  it("tam beş yıl dolduğu gün: emsal esas; bir gün önce TÜFE sınırı", () => {
    const g = { baslangic: "2019-03-01", mevcut: k(10_000), emsal: k(20_000), tufe: 50_000 };
    expect(d(kiraTespiti({ ...g, yenileme: "2024-03-01" }), "talep")).toBe(k(20_000));
    expect(d(kiraTespiti({ ...g, yenileme: "2024-02-29" }), "talep")).toBe(k(15_000));
  });
  it("emsal TÜFE'li bedelin altındaysa beş yıldan önce emsal alınır", () => {
    expect(d(kiraTespiti({ baslangic: "2022-01-01", yenileme: "2023-01-01", mevcut: k(10_000), emsal: k(12_000), tufe: 50_000 }), "talep")).toBe(k(12_000));
  });
});

describe("ecrimisil", () => {
  it("üç tam ay: 01.01-31.03.2024, 10.000 → 30.000", () => {
    expect(d(ecrimisil({ baslangic: "2024-01-01", bitis: "2024-03-31", aylik: k(10_000) }), "toplam")).toBe(k(30_000));
  });
  it("artık yıl şubat tam aydır: 01-29.02.2024, 30.000 → 30.000; 1 ay 10 gün: 9.000 + 9.000 × 10/30 = 12.000", () => {
    expect(d(ecrimisil({ baslangic: "2024-02-01", bitis: "2024-02-29", aylik: k(30_000) }), "toplam")).toBe(k(30_000));
    expect(d(ecrimisil({ baslangic: "2024-01-01", bitis: "2024-02-10", aylik: k(9_000) }), "toplam")).toBe(k(12_000));
  });
  it("yıllık artış: 13 ay %25 → 12 × 10.000 + 12.500 = 132.500; 25 ay → 120.000 + 150.000 + 15.625 = 285.625", () => {
    expect(d(ecrimisil({ baslangic: "2024-01-01", bitis: "2025-01-31", aylik: k(10_000), artis: 25_000 }), "toplam")).toBe(k(132_500));
    expect(d(ecrimisil({ baslangic: "2024-01-01", bitis: "2026-01-31", aylik: k(10_000), artis: 25_000 }), "toplam")).toBe(k(285_625));
  });
  it("dava tarihinden beş yıl öncesi düşülür: dava 15.06.2025, işgal 01.01.2019-31.12.2020 → 15.06.2020-31.12.2020 = 6 ay 17 gün: 18.000 + 1.700", () => {
    expect(d(ecrimisil({ baslangic: "2019-01-01", bitis: "2020-12-31", aylik: k(3_000), dava: "2025-06-15" }), "toplam")).toBe(k(19_700));
  });
  it("bitiş başlangıçtan önceyse ve tamamı zamanaşımındaysa reddedilir", () => {
    expect(ecrimisil({ baslangic: "2024-02-01", bitis: "2024-01-01", aylik: k(1_000) }).ok).toBe(false);
    expect(ecrimisil({ baslangic: "2015-01-01", bitis: "2016-01-01", aylik: k(1_000), dava: "2025-01-01" }).ok).toBe(false);
  });
});

describe("tahliye süreleri", () => {
  it("yeni malik davasında altı ayın başlangıcı için karar notu görünür; kural edinme tarihinden saymaya devam eder", () => {
    const h = ok(tahliyeSureleri({ tur: "yeni-malik", tarih: "2026-01-15", bildirim: "2026-02-01" }));
    expect(h.sonuc.buyuk).toBe("15.07.2026");
    expect(h.uyarilar.some((u) => u.startsWith("Karar (olgulara göre") && u.includes("altı ayın nereden"))).toBe(true);
  });
  it("tapu harcı atfı: m.57, (4) sayılı tarife, matrah m.63/2", () => {
    const h = ok(tapuHarci({ satis: k(3e6), deger: k(4e6), alici: 2_000, satici: 2_000 }));
    expect(h.dayanak.join(" ")).toContain("m.57");
    expect(h.dayanak.join(" ")).toContain("(4) sayılı");
    expect(h.dayanak.join(" ")).not.toContain("(2) sayılı");
    expect(h.satirlar.some((s) => (s.kural ?? "").includes("m.63/2"))).toBe(true);
  });
  it("TBK m.351/1: altı ay EDİNME tarihinden işler (Yargıtay 3. HD, E.2017/3079 K.2017/7359; E.2019/1642): edinme 10.03.2024, bildirim 05.04.2024 → dava 10.09.2024", () => {
    const h = tahliyeSureleri({ tur: "yeni-malik", tarih: "2024-03-10", bildirim: "2024-04-05" });
    expect(buyuk(h)).toBe("10.09.2024");
    expect(ok(h).sonuc.kalemler?.[0]?.deger).toBe("10.04.2024");
  });
  it("TBK m.350: sözleşme 31.01.2024 (artık yıl) bitiyor → bir ay sonra 29.02.2024; m.315: ihtar 28.02.2024 + 30 gün = 29.03.2024", () => {
    expect(buyuk(tahliyeSureleri({ tur: "gereksinim", tarih: "2024-01-31" }))).toBe("29.02.2024");
    expect(buyuk(tahliyeSureleri({ tur: "temerrut", tarih: "2024-02-28" }))).toBe("29.03.2024");
  });
  it("TBK m.347: 2010 başlangıç, ilk süre 1 yıl: on yıllık uzama 01.01.2021'de biter; bildirim 01.10.2021 (≥ 3 ay) → fesih 01.01.2022; bildirim 02.10.2021 → 01.01.2023", () => {
    expect(buyuk(tahliyeSureleri({ tur: "on-yil", tarih: "2024-01-01", kiraBaslangic: "2010-01-01", ilkSure: 1, bildirim: "2021-10-01" }))).toBe("01.01.2022");
    expect(buyuk(tahliyeSureleri({ tur: "on-yil", tarih: "2024-01-01", kiraBaslangic: "2010-01-01", ilkSure: 1, bildirim: "2021-10-02" }))).toBe("01.01.2023");
  });
});

// ------------------------------------------------------------------ TAŞINMAZ
describe("tapu harcı (formül; oran ofis tablosundan)", () => {
  it("satış 5.000.000, emlak değeri 6.000.000, hisse 1/2: matrah 3.000.000; binde 20 (%2) alıcı 60.000 + satıcı 60.000", () => {
    const h = tapuHarci({ satis: k(5e6), deger: k(6e6), hisse: { pay: 1, payda: 2 }, alici: 2_000, satici: 2_000 });
    expect(d(h, "matrah")).toBe(k(3e6));
    expect(d(h, "toplam")).toBe(k(120_000));
  });
  it("değer satıştan düşükse satış bedeli esas; sıfır satış reddedilir", () => {
    expect(d(tapuHarci({ satis: k(5e6), deger: k(4e6), alici: 2_000, satici: 2_000 }), "matrah")).toBe(k(5e6));
    expect(tapuHarci({ satis: sifir, alici: 2_000, satici: 2_000 }).ok).toBe(false);
  });
});

describe("değer artışı kazancı (GVK mük. m.80-81, m.103)", () => {
  // 2026 gelir vergisi tarifesi (diğer gelirler; GVK m.103 / 332 sıra no'lu veya 2025 yeniden değerleme sonrası): 190.000 / 400.000 / 1.000.000 / 5.300.000; %15 %20 %27 %35 %40.
  // 2026 değer artışı istisnası (GVK mük. m.80/3): 150.000 TL. (Yİ-ÜFE değerleri bu testte elle girilen örnek sayılardır.)
  const GV = { siniri: [k(190_000), k(400_000), k(1_000_000), k(5_300_000)], oran: [15_000, 20_000, 27_000, 35_000, 40_000] };
  const temel = { edinme: "2024-03-15", satis: "2026-09-20", edinmeBedeli: k(3e6), satisBedeli: k(4.5e6), gider: k(50_000), endeksEdinme: 2000, endeksSatis: 2500, istisna: k(150_000), diger: sifir, ...GV };
  it("endeks %25 ≥ %10: maliyet 3.000.000 × 2500/2000 = 3.750.000; kazanç 4.500.000 − 3.750.000 − 50.000 = 700.000; −150.000 = 550.000 → 28.500 + 42.000 + 150.000 × %27 = 111.000", () => {
    const h = degerArtisKazanci(temel);
    expect(d(h, "maliyet")).toBe(k(3_750_000));
    expect(d(h, "kazanc")).toBe(k(700_000));
    expect(d(h, "vergi")).toBe(k(111_000));
  });
  it("endeks %7,5 < %10: endeksleme yok; kazanç 1.450.000 − 150.000 = 1.300.000 → 28.500 + 42.000 + 162.000 + 105.000 = 337.500", () => {
    expect(d(degerArtisKazanci({ ...temel, endeksSatis: 2150 }), "vergi")).toBe(k(337_500));
  });
  it("aynı yılın diğer geliri 300.000: vergi(850.000) − vergi(300.000) = 192.000 − 50.500 = 141.500", () => {
    expect(d(degerArtisKazanci({ ...temel, diger: k(300_000) }), "vergi")).toBe(k(141_500));
  });
  it("beş yıldan sonra vergi doğmaz; satış edinmeden önceyse ve zarar durumunda sonuç", () => {
    expect(d(degerArtisKazanci({ ...temel, edinme: "2020-03-15", satis: "2025-03-16" }), "vergi")).toBe(0);
    expect(degerArtisKazanci({ ...temel, satis: "2024-01-01" }).ok).toBe(false);
    expect(buyuk(degerArtisKazanci({ ...temel, satisBedeli: k(3_000_000) }))).toBe("Kazanç yok");
  });
});

describe("değer artışı kazancı kartı ücret dışı tarifeyi okur", () => {
  it("üç dilim sınırı, oran ve istisna alanları 'gelir-vergisi-ucret-disi' tablosundan gelir; ücret tablosu kullanılmaz", () => {
    const tablolar = degerArtisKazanciTanim.alanlar.filter((a) => a.tablo && /^[so][1-5]$/.test(a.ad)).map((a) => a.tablo?.ad);
    expect(tablolar.length).toBe(9);
    expect(new Set(tablolar)).toEqual(new Set(["gelir-vergisi-ucret-disi"]));
  });
});

describe("kamulaştırma faizi (yalnız hesap: 365 gün, tek oran)", () => {
  it("100.000, 01.01-11.04.2025 (100 gün), %24: 100.000 × 0,24 × 100/365 = 6.575,34", () => {
    const h = kamulastirmaFaizi({ bedel: k(100_000), baslangic: "2025-01-01", bitis: "2025-04-11", oranlar: [{ a: "2024-01-01", b: 24_000 }], tablo: "Yasal faiz" });
    expect(d(h, "faiz")).toBe(657_534);
  });
  it("tablo yoksa tablonun adıyla durur", () => {
    expect(kamulastirmaFaizi({ bedel: k(1), baslangic: "2025-01-01", bitis: "2025-02-01", oranlar: [], tablo: "Yasal faiz" })).toMatchObject({ ok: false, eksikTablo: "Yasal faiz" });
  });
});

// ------------------------------------------------------------------ TİCARET
describe("toplantı ve karar nisapları", () => {
  it("A.Ş. esas sözleşme değişikliği: toplantı sermayenin yarısı; 500.000.00 / 1.000.000 yeter, 499.999,99 yetmez", () => {
    expect(ok(toplantiKararNisabi({ konu: "as-esas", sermaye: k(1e6), hazir: k(500_000) })).sonuc.alt).toContain("sağlanıyor");
    expect(ok(toplantiKararNisabi({ konu: "as-esas", sermaye: k(1e6), hazir: k(499_999.99) })).sonuc.alt).toContain("sağlanmıyor");
  });
  it("çoğunluk 'yarıdan fazla'dır: hazır 500.000, olumlu tam 250.000 çoğunluk değildir; 250.000,01 çoğunluktur", () => {
    expect(ok(toplantiKararNisabi({ konu: "as-esas", sermaye: k(1e6), hazir: k(500_000), olumlu: k(250_000) })).satirlar.some((s) => s.ne.includes("karar nisabı sağlanmıyor"))).toBe(true);
    expect(ok(toplantiKararNisabi({ konu: "as-esas", sermaye: k(1e6), hazir: k(500_000), olumlu: k(250_000.01) })).satirlar.some((s) => s.ne.includes("karar nisabı sağlanıyor"))).toBe(true);
  });
  it("Ltd. önemli karar: temsil edilen oyların 2/3'ü ve sermayenin salt çoğunluğu: hazır 900, olumlu 600 ve 500+ → evet; olumlu 599,99 → hayır", () => {
    expect(ok(toplantiKararNisabi({ konu: "ltd-onemli", sermaye: k(1000), hazir: k(900), olumlu: k(600) })).satirlar.some((s) => s.ne.includes("karar nisabı sağlanıyor"))).toBe(true);
    expect(ok(toplantiKararNisabi({ konu: "ltd-onemli", sermaye: k(1000), hazir: k(900), olumlu: k(599.99) })).satirlar.some((s) => s.ne.includes("karar nisabı sağlanmıyor"))).toBe(true);
  });
});

describe("genel kurul çağrı süreleri (TTK m.414, m.409, m.445)", () => {
  it("toplantı 20.03.2025: çağrı en geç 05.03.2025 (ilan ve toplantı günü hariç 14 gün); iptal davası 20.06.2025", () => {
    const h = cagriSureleri({ sirket: "as", yon: "toplanti", tarih: "2025-03-20" });
    expect(buyuk(h)).toBe("05.03.2025");
    expect(ok(h).sonuc.kalemler?.some((x) => x.deger === "20.06.2025")).toBe(true);
  });
  it("yıl başı: toplantı 10.01.2025 → çağrı 26.12.2024; çağrı 26.12.2024 → toplantı en erken 10.01.2025; dönem sonu 31.12.2024 → 31.03.2025", () => {
    expect(buyuk(cagriSureleri({ sirket: "as", yon: "toplanti", tarih: "2025-01-10" }))).toBe("26.12.2024");
    expect(buyuk(cagriSureleri({ sirket: "as", yon: "cagri", tarih: "2024-12-26" }))).toBe("10.01.2025");
    expect(ok(cagriSureleri({ sirket: "as", yon: "toplanti", tarih: "2025-03-20", donemSonu: "2024-12-31" })).sonuc.kalemler?.some((x) => x.deger === "31.03.2025")).toBe(true);
  });
});

describe("yedek akçe ve kâr payı (TTK m.519)", () => {
  it("SPK Kâr Payı Rehberi, ABC AŞ, satır 11: 1.140 TL kaynaktan 1.059,09 TL dağıtılabilir", () => {
    const g = { kar: k(1200), gecmisZarar: sifir, sermaye: k(5000), mevcutYedek: k(200) };
    const h = yedekAkceKarPayi({ ...g, dagitim: k(1059.09) });
    expect([d(h, "birinci"), d(h, "ikinci"), d(h, "pay"), d(h, "olaganustu")]).toEqual([k(60), k(80.91), k(1059.09), 0]);
    for (const tutar of [1059.10, 1140, 1500]) expect(yedekAkceKarPayi({ ...g, dagitim: k(tutar) }).ok).toBe(false);
  });
  it("yedek akçe sermayenin %20'sine tamamlanınca durur: mevcut 190.000 → ayrılabilecek 10.000", () => {
    expect(d(yedekAkceKarPayi({ kar: k(400_000), gecmisZarar: sifir, sermaye: k(1e6), mevcutYedek: k(190_000), dagitim: k(100_000) }), "birinci")).toBe(k(10_000));
  });
  it("geçmiş zarar düşülür; kâr payı %5'i aşmıyorsa ikinci tertip yok; zarar kârı aşarsa red; dağıtım kalanı aşarsa red", () => {
    const h = yedekAkceKarPayi({ kar: k(300_000), gecmisZarar: k(100_000), sermaye: k(1e6), mevcutYedek: sifir, dagitim: k(40_000) });
    expect([d(h, "net"), d(h, "birinci"), d(h, "ikinci"), d(h, "pay")]).toEqual([k(200_000), k(10_000), 0, k(40_000)]);
    expect(yedekAkceKarPayi({ kar: k(100), gecmisZarar: k(200), sermaye: k(1e6), mevcutYedek: sifir, dagitim: sifir }).ok).toBe(false);
    expect(yedekAkceKarPayi({ kar: k(100_000), gecmisZarar: sifir, sermaye: k(1e6), mevcutYedek: sifir, dagitim: k(95_001) }).ok).toBe(false);
  });
  it("kuruş yuvarlama: 333.333,33 × %5 = 16.666,6665 → 16.666,67", () => {
    expect(d(yedekAkceKarPayi({ kar: 33_333_333 as Kurus, gecmisZarar: sifir, sermaye: k(1e9), mevcutYedek: sifir, dagitim: sifir }), "birinci")).toBe(1_666_667);
  });
});

describe("sermaye artırımı giderleri (çarpma; oranlar ofis tablosundan)", () => {
  it("5.000.000 × binde 9,48 = 47.400 ve × onbinde 4 (%0,04) = 2.000; sabit kalemler eklenir", () => {
    const h = sermayeArtirimiGiderleri({ artirim: k(5e6), damga: 948, rekabet: 40, sicil: k(1_000), ilan: k(500), diger: k(250) });
    expect(d(h, "damga")).toBe(4_740_000);
    expect(d(h, "rekabet")).toBe(200_000);
    expect(d(h, "toplam")).toBe(4_740_000 + 200_000 + k(1_750));
  });
  it("Rekabet payı onbinde 4 = 0,04: binde 4 (0,4) yazılırsa 10 kat fazla çıkacağından hesap yapılmaz", () => {
    const g = { artirim: k(10e6), damga: 948, sicil: k(0), ilan: k(0), diger: k(0) };
    expect(d(sermayeArtirimiGiderleri({ ...g, rekabet: 40 }), "toplam")).toBe(k(94_800 + 4_000));
    const yanlis = sermayeArtirimiGiderleri({ ...g, rekabet: 400 });
    expect(yanlis.ok).toBe(false);
    expect(!yanlis.ok && yanlis.metin).toContain("0,04");
    expect(sermayeGiderTanim.hesapla({ artirim: "10.000.000,00", damga: "0,948", rekabet: "0,4", sicil: "0", ilan: "0", diger: "0" }).ok).toBe(false);
    // with a stamp duty rate the form shows no result (F34); with the exemption entered as 0 it does
    expect(d(sermayeGiderTanim.hesapla({ artirim: "10.000.000,00", damga: "0", rekabet: "0,04", sicil: "0", ilan: "0", diger: "0" }), "toplam")).toBe(k(4_000));
  });
});

describe("çek ve senet zamanaşımı (TTK m.749, m.814)", () => {
  const son = (tur: Parameters<typeof cekSenet>[0]["tur"], tarih: string): string => buyuk(cekSenet({ tur, tarih }));
  it("bono: borçluya karşı vade + 3 yıl; ciranta + 1 yıl; ciranta-ciranta + 6 ay (ay sonu kısalır)", () => {
    expect(son("bono-borclu", "2023-02-28")).toBe("28.02.2026");
    expect(son("bono-ciranta", "2025-03-15")).toBe("15.03.2026");
    expect(son("bono-ciranta-ciranta", "2025-08-31")).toBe("28.02.2026");
  });
  it("çek: ibraz süresi sonu + 3 yıl (altı ay eski düzenlemedir)", () => {
    expect(son("cek-hamil", "2023-04-10")).toBe("10.04.2026");
    expect(son("cek-borclu", "2024-02-29")).toBe("28.02.2027");
  });
  it("faiz: 100.000, 01.01-11.04.2025 (100 gün) %36 ticari avans → 100.000 × 0,36 × 100/365 = 9.863,01", () => {
    const h = cekSenet({ tur: "cek-hamil", tarih: "2025-01-01", ana: k(100_000), baslangic: "2025-01-01", bitis: "2025-04-11", oranlar: [{ a: "2025-01-01", b: 36_000 }], yasalOranlar: [{ a: "2024-06-01", b: 24_000 }], oranTablo: "Ticari avans faizi" });
    expect(d(h, "faiz")).toBe(986_301);
  });
});

describe("konkordato mühletleri (İİK m.287, m.289)", () => {
  it("geçici 31.01.2025: 3 ay = 30.04.2025; en çok 5 ay = 30.06.2025; kesin 15.03.2025: 1 yıl = 15.03.2026; 18 ay = 15.09.2026", () => {
    const h = konkordatoSureleri({ gecici: "2025-01-31", kesin: "2025-03-15" });
    const kalemler = Object.fromEntries((ok(h).sonuc.kalemler ?? []).map((x) => [x.ad, x.deger]));
    expect(kalemler["Geçici mühlet sonu"]).toBe("30.04.2025");
    expect(kalemler["Geçici mühlet en çok"]).toBe("30.06.2025");
    expect(kalemler["Kesin mühlet sonu"]).toBe("15.03.2026");
    expect(kalemler["Kesin mühlet en çok"]).toBe("15.09.2026");
  });
  it("artık gün: kesin 29.02.2024 → 28.02.2025 ve 29.08.2025", () => {
    const kalemler = Object.fromEntries((ok(konkordatoSureleri({ gecici: "2024-01-01", kesin: "2024-02-29" })).sonuc.kalemler ?? []).map((x) => [x.ad, x.deger]));
    expect(kalemler["Kesin mühlet sonu"]).toBe("28.02.2025");
    expect(kalemler["Kesin mühlet en çok"]).toBe("29.08.2025");
  });
});

describe("marka ve patent süreleri (SMK m.23, m.101)", () => {
  it("marka 10.05.2016: koruma 10.05.2026, yenileme penceresi 10.11.2025, ek süre 10.11.2026; ücret 3 sınıf", () => {
    const h = markaPatent({ tur: "marka", basvuru: "2016-05-10", sinif: 3, yenileme: k(1_000.5), ek: k(250) });
    const kalemler = Object.fromEntries((ok(h).sonuc.kalemler ?? []).map((x) => [x.ad, x.deger]));
    expect([kalemler["Koruma süresinin sonu"], kalemler["Yenileme için ilk gün"], kalemler["Ek ücretle son gün"]]).toEqual(["10.05.2026", "10.11.2025", "10.11.2026"]);
    expect(kalemler["Yenileme ücreti"]).toBe("3.001,50 TL");
    expect(kalemler["Ek ücretle yenileme"]).toBe("3.751,50 TL");
  });
  it("patent 29.02.2020: 20 yıl → 29.02.2040 (2040 artık yıl); faydalı model 10 yıl → 28.02.2030; ilk yıllık ücret 28.02.2022", () => {
    expect(buyuk(markaPatent({ tur: "patent", basvuru: "2020-02-29", sinif: 1 }))).toBe("29.02.2040");
    expect(buyuk(markaPatent({ tur: "faydali", basvuru: "2020-02-29", sinif: 1 }))).toBe("28.02.2030");
    expect(ok(markaPatent({ tur: "patent", basvuru: "2020-02-29", sinif: 1 })).sonuc.kalemler?.find((x) => x.ad === "İlk yıllık ücret vadesi")?.deger).toBe("28.02.2022");
  });
});

// ------------------------------------------------------------------ VERGİ
describe("gecikme zammı ve faizi (6183 m.51, VUK m.112; Tahsilat Genel Tebliği Seri No: 430, RG 15.01.2004)", () => {
  // Official worked examples (alomaliye 17.11.2023, from the Tahsilat Genel Tebliği method; rate 3,5 % = 14.11.2023-20.05.2024):
  //  Örnek 1: 100.000, vade 31.07.2024, ödeme 05.10.2024 → 2 ay + 5 gün = 3.500 + 3.500 + 0,001167 × 5 × 100.000 = 7.583,50
  //  Örnek 2: 10.000, vade 28.11.2023, ödeme 13.12.2023 → 0,001167 × 15 × 10.000 = 175,05
  // The daily rate is (monthly rate ÷ 30) cut to six decimals, the sixth digit rounded UP when anything follows (3,5 % → 0,001167).
  it("resmî örnek 1: 7.583,50", () => {
    expect(d(vergiGecikme({ tur: "zam", ana: k(100_000), vade: "2024-07-31", odeme: "2024-10-05", oran: 3_500 }), "tutar")).toBe(758_350);
  });
  it("resmî örnek 2: 175,05", () => {
    expect(d(vergiGecikme({ tur: "zam", ana: k(10_000), vade: "2023-11-28", odeme: "2023-12-13", oran: 3_500 }), "tutar")).toBe(17_505);
  });
  it("%4,5 ile 3 ay 5 gün (vade 15.03.2025, ödeme 20.06.2025): 100.000 × 0,045 × 3 = 13.500 + 0,001500 × 5 × 100.000 = 750 → 14.250", () => {
    expect(d(vergiGecikme({ tur: "zam", ana: k(100_000), vade: "2025-03-15", odeme: "2025-06-20", oran: 4_500 }), "tutar")).toBe(1_425_000);
  });
  it("otuz günlük ay kesri tam aydır (Seri No: 430): vade 31.01.2024, ödeme 30.03.2024 → 2 ay × %3,7 × 10.000 = 740,00", () => {
    expect(d(vergiGecikme({ tur: "zam", ana: k(10_000), vade: "2024-01-31", odeme: "2024-03-30", oran: 3_700 }), "tutar")).toBe(74_000);
  });
  it("mahkeme cezası: oranın yarısı %1,85: 10.000, 2 ay 10 gün → 370 + 0,000617 × 10 × 10.000 = 61,70 → 431,70", () => {
    expect(d(vergiGecikme({ tur: "zam-yari", ana: k(10_000), vade: "2024-01-15", odeme: "2024-03-25", oran: 3_700 }), "tutar")).toBe(43_170);
  });
  it("gecikme faizi yalnız tam ay: 10.000, 2 ay 20 gün, %3,7 → 740,00", () => {
    expect(d(vergiGecikme({ tur: "faiz", ana: k(10_000), vade: "2024-01-15", odeme: "2024-04-04", oran: 3_700 }), "tutar")).toBe(74_000);
  });
  it("ödeme vadeden önce ya da aynı gün reddedilir; tablo yoksa 'Gecikme zammı' adıyla durur", () => {
    expect(vergiGecikme({ tur: "zam", ana: k(1_000), vade: "2024-01-15", odeme: "2024-01-15", oran: 3_700 }).ok).toBe(false);
    expect(gecikmeTanim.hesapla({ tur: "zam", ana: "10.000,00", vade: "2024-01-15", odeme: "2024-04-20" })).toMatchObject({ ok: false, eksikTablo: "Gecikme zammı" });
  });
});

describe("vergi cezasında indirim (VUK m.376)", () => {
  it("ceza 100.000: yarısı 50.000 indirilir; vergi 40.000 + ceza 50.000 = 90.000; tebliğ 02.05.2024 → 01.06.2024 (Cumartesi) → 03.06.2024; vade 31.08.2024 + 3 ay = 30.11.2024 (Cumartesi) → 02.12.2024 (VUK m.18)", () => {
    const h = vergiCezasiIndirimi({ vergi: k(40_000), ceza: k(100_000), tebligat: "2024-05-02", vade: "2024-08-31" });
    expect([d(h, "indirim"), d(h, "odenecekCeza"), d(h, "toplam")]).toEqual([k(50_000), k(50_000), k(90_000)]);
    expect(ok(h).satirlar.map((s) => s.ne).join(" ")).toContain("03.06.2024");
    expect(ok(h).satirlar.map((s) => s.ne).join(" ")).toContain("02.12.2024");
  });
  it("sıfır ceza reddedilir", () => {
    expect(vergiCezasiIndirimi({ vergi: k(1), ceza: sifir, tebligat: "2024-05-02" }).ok).toBe(false);
  });
});

describe("idari dava süresi (İYUK m.7)", () => {
  it("idare mahkemesi, tebliğ 03.03.2025: 60 gün → 02.05.2025 (cuma)", () => {
    expect(buyuk(idariDavaSuresi({ tur: "idare", tebligat: "2025-03-03", uets: false, bugun: "1900-01-01" }))).toBe("02.05.2025");
  });
  it("vergi mahkemesi, tebliğ 03.03.2025: 30 gün → 02.04.2025 (çarşamba)", () => {
    expect(buyuk(idariDavaSuresi({ tur: "vergi", tebligat: "2025-03-03", uets: false, bugun: "1900-01-01" }))).toBe("02.04.2025");
  });
  it("son gün tatile denk gelirse ilk iş günü: tebliğ 18.02.2026 + 30 = 20.03.2026 (Ramazan Bayramı 20-22 Mart 2026, cuma-pazar) → pazartesi 23.03.2026", () => {
    expect(buyuk(idariDavaSuresi({ tur: "vergi", tebligat: "2026-02-18", uets: false, bugun: "1900-01-01" }))).toBe("23.03.2026");
  });
});
