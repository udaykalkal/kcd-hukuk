import { describe, expect, it } from "vitest";
import type { Kurus } from "../../cekirdek/para";
import { katilmaAlacagi, degerArtisPayi, katilmaTanim } from "./aile/katilma";
import { mirasPaylari, sakliPayTenkis, yasalPaylar, type MirasGirdi } from "./aile/miras";
import { nafakaArtisi, nafakaTanim } from "./aile/nafaka";
import { verasetTanim, verasetVergisi } from "./aile/veraset";
import { DIGER_HESAPLAR, digerHesap } from "./digerIndeks";
import type { Cikti, Hesap } from "./isCezaKit";
import { ecrimisil, kiraArtisi, kiraArtisiTanim, kiraTespiti, tahliyeSureleri } from "./kira/kira";
import { degerArtisKazanci, degerArtisKazanciTanim, kamulastirmaFaizi, kamulastirmaTanim, tapuHarci, tapuHarciTanim } from "./kira/tasinmaz";
import { kesMetni, dilimliVergi, oranSatirlari } from "./ortakDiger";
import { aracDegerKaybi, aracMahrumiyeti, kusuraGorePaylastirma, sigortaLimiti, sigortaLimitiTanim } from "./tazminat/trafik";
import { cagriSureleri, cekSenet, cekSenetTanim, konkordatoSureleri, markaPatent, sermayeArtirimiGiderleri, toplantiKararNisabi, yedekAkceKarPayi } from "./ticaret/ticaret";
import { payDevri } from "./ticaret/payDevri";
import { gecikmeTanim, idariDavaSuresi, vergiCezasiIndirimi, vergiGecikme } from "./vergi/vergi";

const k = (tl: number): Kurus => Math.round(tl * 100) as Kurus;
function ok(h: Hesap): Cikti {
  if (!h.ok) throw new Error(h.metin);
  return h;
}
const d = (h: Hesap, ad: string): number => ok(h).deger[ad] as number;
const sifir = 0 as Kurus;

describe("kayıt", () => {
  it("her hesabın bir kimliği ve açık bir adı var; kimlikler tekrarlanmaz", () => {
    const idler = DIGER_HESAPLAR.map((h) => h.id);
    expect(new Set(idler).size).toBe(idler.length);
    expect(digerHesap("nafaka")?.ad).toBe("Nafaka artışı");
    expect(DIGER_HESAPLAR.length).toBe(33);
  });
  it("dilimli vergi: dilim dilim döngüyle aynı", () => {
    const siniri = [1_000_000, 3_000_000, 6_000_000];
    const oran = [1000, 3000, 5000, 7000];
    for (const m of [0, 500_000, 1_000_000, 2_500_000, 9_000_000]) {
      let beklenen = 0;
      let alt = 0;
      for (let i = 0; i < 4; i++) {
        const ust = i < 3 ? (siniri[i] as number) : Infinity;
        beklenen += (Math.max(0, Math.min(m, ust) - alt) * (oran[i] as number)) / 100_000;
        alt = ust;
      }
      expect(dilimliVergi(m, siniri, oran).vergi).toBe(Math.round(beklenen));
    }
  });
  it("oran satırları okunur; bozuk satır reddedilir", () => {
    expect(oranSatirlari("01.01.2024 24\n01.07.2024 36,5")).toEqual([{ a: "2024-01-01", b: 24000 }, { a: "2024-07-01", b: 36500 }]);
    expect(oranSatirlari("yok")).toBeNull();
  });
});

describe("nafaka artışı", () => {
  it("yüzde otuz: on bin lira on üç bin lira olur", () => {
    const h = nafakaArtisi({ mevcut: k(10_000), oran: 30_000, kaynak: "TÜFE yıllık değişim" });
    expect(d(h, "yeni")).toBe(k(10_000 * 1.3));
    expect(d(h, "artis")).toBe(k(3_000));
  });
  it("kesirli oran bir kez yuvarlanır", () => {
    const h = nafakaArtisi({ mevcut: k(10_000), oran: 33_450, kaynak: "TÜFE yıllık değişim" });
    expect(d(h, "artis")).toBe(Math.round(1_000_000 * 0.3345));
    expect(ok(h).sonuc.buyuk).toBe("13.345,00 TL");
  });
  it("borçlunun gelir artışı düşükse artış onunla sınırlanır", () => {
    const h = nafakaArtisi({ mevcut: k(10_000), oran: 30_000, kaynak: "TÜFE yıllık değişim", gelirOrani: 20_000 });
    expect(d(h, "yeni")).toBe(k(12_000));
    expect(ok(h).uyarilar.length).toBeGreaterThan(1);
  });
  it("endeks tablosu girilmemişse tablonun adıyla durur", () => {
    const h = nafakaTanim.hesapla({ mevcut: "10.000,00", artis: "2025-03-01", endeks: "tufe" });
    expect(h).toMatchObject({ ok: false, eksikTablo: "TÜFE yıllık değişim" });
    expect(nafakaTanim.hesapla({ mevcut: "10.000,00", artis: "2025-03-01", endeks: "elle", elle: "25" })).toMatchObject({ ok: true });
  });
});

describe("katılma alacağı ve değer artış payı", () => {
  const es = (e: number, ek: number, b: number) => ({ edinilmis: k(e), eklenecek: k(ek), borc: k(b) });
  it("artık değerlerin yarısı takas edilir (TMK 231, 236)", () => {
    const h = katilmaAlacagi({ davaci: es(800_000, 0, 100_000), davali: es(2_000_000, 100_000, 400_000), kusurlu: "yok", kusurluPay: { pay: 1, payda: 2 } });
    expect(d(h, "davaciArtik")).toBe(k(700_000));
    expect(d(h, "davaliArtik")).toBe(k(1_700_000));
    expect(d(h, "net")).toBe(k((1_700_000 - 700_000) / 2));
  });
  it("borç edinilmiş malı aşarsa artık değer sıfırdır", () => {
    const h = katilmaAlacagi({ davaci: es(100_000, 0, 300_000), davali: es(600_000, 0, 0), kusurlu: "yok", kusurluPay: { pay: 1, payda: 2 } });
    expect(d(h, "davaciArtik")).toBe(0);
    expect(d(h, "net")).toBe(k(300_000));
  });
  it("kusurlu eşin payı azaltılabilir", () => {
    const h = katilmaAlacagi({ davaci: es(400_000, 0, 0), davali: es(1_000_000, 0, 0), kusurlu: "davaci", kusurluPay: { pay: 1, payda: 4 } });
    expect(d(h, "davaciAlacak")).toBe(k(250_000));
    expect(d(h, "davaliAlacak")).toBe(k(200_000));
    expect(d(h, "net")).toBe(k(50_000));
  });
  it("eşit artık değerde alacak doğmaz; form dizgilerle de çalışır", () => {
    const h = katilmaAlacagi({ davaci: es(500_000, 0, 0), davali: es(500_000, 0, 0), kusurlu: "yok", kusurluPay: { pay: 1, payda: 2 } });
    expect(ok(h).sonuc.buyuk).toBe("Alacak doğmaz");
    const f = katilmaTanim.hesapla({ de: "800.000,00", db: "100.000,00", ve: "2.000.000,00", vk: "100.000,00", vb: "400.000,00" });
    expect(ok(f).deger.net).toBe(k(500_000));
  });
  it("değer artış payı: katkı oranı × tasfiye değeri", () => {
    const h = degerArtisPayi({ bedel: k(1_000_000), katki: k(250_000), karsilik: sifir, deger: k(2_000_000) });
    expect(d(h, "alacak")).toBe(k(250_000 * (2_000_000 / 1_000_000)));
    expect(d(h, "artisKismi")).toBe(k(250_000));
  });
  it("değer kaybında katkının başlangıçtaki değeri esas alınır", () => {
    expect(d(degerArtisPayi({ bedel: k(1_000_000), katki: k(250_000), karsilik: sifir, deger: k(800_000) }), "alacak")).toBe(k(250_000));
  });
  it("karşılığı alınan kısım düşülür; katkı bedeli aşamaz", () => {
    expect(d(degerArtisPayi({ bedel: k(1_000_000), katki: k(250_000), karsilik: k(50_000), deger: k(1_500_000) }), "alacak")).toBe(k(300_000));
    expect(degerArtisPayi({ bedel: k(100), katki: k(200), karsilik: sifir, deger: k(300) }).ok).toBe(false);
  });
});

const M = (p: Partial<MirasGirdi>): MirasGirdi => ({ es: false, altsoy: 0, anne: "olu-yok", baba: "olu-yok", anneAltsoy: 0, babaAltsoy: 0, buyukAnne: 0, buyukBaba: 0, ...p });
const paylar = (g: MirasGirdi): [string, string][] => yasalPaylar(g).paylar.map((p) => [p.ad, kesMetni(p.pay)]);

describe("yasal miras payları (TMK 495–501)", () => {
  it("eş ve iki çocuk: eş 1/4, her çocuk 3/8; toplam bir", () => {
    expect(paylar(M({ es: true, altsoy: 2 }))).toEqual([["Sağ kalan eş", "1/4"], ["Altsoy kolu 1", "3/8"], ["Altsoy kolu 2", "3/8"]]);
    expect(ok(mirasPaylari(M({ es: true, altsoy: 2 }), k(800_000))).sonuc.kalemler?.[1]?.deger).toBe(`3/8 · ${(k(800_000) * 3) / 8 / 100 > 0 ? "300.000,00 TL" : ""}`);
  });
  it("ikinci zümre: eş yarım, ana ve baba dörtte bir", () => {
    expect(paylar(M({ es: true, anne: "sag", baba: "sag" }))).toEqual([["Sağ kalan eş", "1/2"], ["Anne", "1/4"], ["Baba", "1/4"]]);
  });
  it("ölmüş annenin payı kardeş kollarına, altsoyu yoksa babaya geçer", () => {
    expect(paylar(M({ baba: "sag", anne: "olu-altsoy", anneAltsoy: 2 }))).toEqual([["Anne tarafı altsoy kolu 1", "1/4"], ["Anne tarafı altsoy kolu 2", "1/4"], ["Baba", "1/2"]]);
    expect(paylar(M({ baba: "sag" }))).toEqual([["Baba", "1"]]);
  });
  it("üçüncü zümre ve yalnız eş; mirasçı yoksa Devlet", () => {
    expect(paylar(M({ es: true, buyukAnne: 2, buyukBaba: 1 }))).toEqual([["Sağ kalan eş", "3/4"], ["Anne tarafı büyük ana-baba 1", "1/16"], ["Anne tarafı büyük ana-baba 2", "1/16"], ["Baba tarafı büyük ana-baba", "1/8"]]);
    expect(paylar(M({ es: true }))).toEqual([["Sağ kalan eş", "1"]]);
    expect(mirasPaylari(M({})).ok).toBe(false);
  });
  it("her durumda paylar toplamı bire eşittir (kesirsiz kontrol)", () => {
    for (const g of [M({ es: true, altsoy: 3 }), M({ altsoy: 5 }), M({ es: true, anne: "sag", baba: "olu-altsoy", babaAltsoy: 3 }), M({ buyukAnne: 1, buyukBaba: 2 })]) {
      expect(yasalPaylar(g).paylar.reduce((a, p) => a + p.pay.p / p.pay.q, 0)).toBeCloseTo(1, 10);
    }
  });
});

describe("saklı pay ve tenkis (TMK 506, 560)", () => {
  it("eş ve iki çocuk: saklı paylar toplamı 5/8, tasarruf edilebilir kısım 3/8", () => {
    const h = sakliPayTenkis({ miras: M({ es: true, altsoy: 2 }), tereke: k(1_200_000), tasarruf: k(600_000) });
    expect(d(h, "sakliToplam")).toBe(k(1_200_000 * (1 / 4 + 2 * (3 / 16))));
    expect(d(h, "serbest")).toBe(k(450_000));
    expect(d(h, "tenkis")).toBe(k(150_000));
  });
  it("eş ve ana-baba: eşin saklı payı yasal payının tamamı", () => {
    const h = sakliPayTenkis({ miras: M({ es: true, anne: "sag", baba: "sag" }), tereke: k(1_600_000), tasarruf: sifir });
    expect(d(h, "sakliToplam")).toBe(k(1_600_000 * (1 / 2 + 1 / 16 + 1 / 16)));
  });
  it("yalnız eş: dörtte üç; tasarruf sınırın içindeyse tenkis yok", () => {
    const h = sakliPayTenkis({ miras: M({ es: true }), tereke: k(1_000_000), tasarruf: k(200_000) });
    expect(d(h, "serbest")).toBe(k(250_000));
    expect(d(h, "tenkis")).toBe(0);
    expect(ok(h).sonuc.buyuk).toBe("Tenkis gerekmez");
  });
  it("kardeş kollarının saklı payı yoktur", () => {
    const h = sakliPayTenkis({ miras: M({ anne: "olu-altsoy", anneAltsoy: 2, baba: "olu-altsoy", babaAltsoy: 1 }), tereke: k(900_000), tasarruf: k(900_000) });
    expect(d(h, "serbest")).toBe(k(900_000));
    expect(d(h, "tenkis")).toBe(0);
  });
});

describe("veraset ve intikal vergisi", () => {
  // Deneme tarifesi: yalnız testin aritmetiği içindir, kanundaki tutarlar değildir.
  const tarife = { siniri: [k(1_000_000), k(3_000_000), k(6_000_000)] as const, oran: [1000, 3000, 5000, 7000] as const };
  it("matrah istisnadan sonra dilim dilim vergilenir", () => {
    const h = verasetVergisi({ tur: "miras", deger: k(5_000_000), indirim: sifir, sinif: "es-furu", tarife, istisna: k(500_000) });
    expect(d(h, "matrah")).toBe(k(4_500_000));
    expect(d(h, "vergi")).toBe(k(1_000_000 * 0.01 + 2_000_000 * 0.03 + 1_500_000 * 0.05));
  });
  it("istisna değerden büyükse vergi doğmaz", () => {
    const h = verasetVergisi({ tur: "bagis", deger: k(400_000), indirim: sifir, sinif: "diger", tarife, istisna: k(500_000) });
    expect(d(h, "vergi")).toBe(0);
    expect(ok(h).sonuc.alt).toContain("vergi doğmaz");
  });
  it("borçlar düşülür ve üst dilime geçilir", () => {
    const h = verasetVergisi({ tur: "miras", deger: k(10_000_000), indirim: k(1_000_000), sinif: "diger", tarife, istisna: sifir });
    expect(d(h, "vergi")).toBe(k(10_000 + 60_000 + 150_000 + 3_000_000 * 0.07));
  });
  it("tablo girilmemişse tablonun adıyla durur", () => {
    expect(verasetTanim.hesapla({ tur: "miras", sinif: "diger", deger: "1.000.000,00" })).toMatchObject({ ok: false, eksikTablo: "Veraset ve intikal vergisi tarifesi" });
  });
});

describe("kira artışı, tespiti, ecrimisil", () => {
  it("TÜFE sınırı: yüzde kırk ile 10.000 TL 14.000 TL olur", () => {
    expect(d(kiraArtisi({ mevcut: k(10_000), yenileme: "2025-03-01", tufe: 40_000 }), "yeni")).toBe(k(14_000));
  });
  it("sözleşme oranı sınırın altındaysa o uygulanır, üstündeyse sınır", () => {
    expect(d(kiraArtisi({ mevcut: k(10_000), yenileme: "2025-03-01", tufe: 40_000, sozlesme: 25_000 }), "yeni")).toBe(k(12_500));
    expect(d(kiraArtisi({ mevcut: k(10_000), yenileme: "2025-03-01", tufe: 40_000, sozlesme: 60_000 }), "yeni")).toBe(k(14_000));
  });
  it("kesirli oran ve eksik tablo", () => {
    expect(d(kiraArtisi({ mevcut: k(10_000), yenileme: "2025-03-01", tufe: 33_450 }), "yeni")).toBe(1_000_000 + Math.round(1_000_000 * 0.3345));
    expect(kiraArtisiTanim.hesapla({ mevcut: "10.000,00", yenileme: "2025-03-01" })).toMatchObject({ ok: false, eksikTablo: "TÜFE on iki aylık ortalama değişimi" });
  });
  it("beş yıl geçtiyse emsal kira, geçmediyse TÜFE sınırı", () => {
    const g = { baslangic: "2018-03-01", mevcut: k(10_000), emsal: k(20_000), tufe: 30_000 };
    expect(d(kiraTespiti({ ...g, yenileme: "2023-03-01" }), "talep")).toBe(k(20_000));
    expect(d(kiraTespiti({ ...g, yenileme: "2022-03-01" }), "talep")).toBe(k(13_000));
    expect(d(kiraTespiti({ ...g, yenileme: "2023-03-01", emsal: k(11_000) }), "talep")).toBe(k(11_000));
  });
  it("ecrimisil: on iki tam ay, kesirli ay otuzda bir, yıllık artış", () => {
    expect(d(ecrimisil({ baslangic: "2024-01-01", bitis: "2024-12-31", aylik: k(5_000) }), "toplam")).toBe(k(60_000));
    expect(d(ecrimisil({ baslangic: "2024-01-01", bitis: "2024-02-15", aylik: k(3_000) }), "toplam")).toBe(k(3_000 + (3_000 * 15) / 30));
    const h = ecrimisil({ baslangic: "2024-01-01", bitis: "2025-12-31", aylik: k(1_000), artis: 50_000 });
    let ay = 0;
    let rate = 1_000;
    for (let i = 0; i < 24; i++) {
      if (i === 12) rate *= 1.5;
      ay += rate;
    }
    expect(d(h, "toplam")).toBe(k(ay));
  });
  it("ecrimisil: beş yıldan eski dönem zamanaşımıdır", () => {
    const h = ecrimisil({ baslangic: "2019-01-01", bitis: "2021-06-14", aylik: k(2_000), dava: "2025-06-15" });
    expect(d(h, "toplam")).toBe(k(24_000));
    expect(ecrimisil({ baslangic: "2010-01-01", bitis: "2012-01-01", aylik: k(2_000), dava: "2025-06-15" }).ok).toBe(false);
  });
});

describe("tahliye süreleri (TBK 315, 347–352)", () => {
  const son = (h: Hesap): string => ok(h).sonuc.buyuk;
  it("temerrüt: konut ve çatılı işyerinde otuz, diğer kiralarda on gün (TBK 315/2)", () => {
    expect(son(tahliyeSureleri({ tur: "temerrut", tarih: "2026-11-02" }))).toBe("02.12.2026");
    expect(son(tahliyeSureleri({ tur: "temerrut", tarih: "2026-11-02", kiraTuru: "diger" }))).toBe("12.11.2026");
  });
  it("gereksinim, iki ihtar ve taahhüt bir ay içinde", () => {
    expect(son(tahliyeSureleri({ tur: "gereksinim", tarih: "2024-08-31" }))).toBe("30.09.2024");
    expect(son(tahliyeSureleri({ tur: "iki-ihtar", tarih: "2023-12-31" }))).toBe("31.01.2024");
    expect(son(tahliyeSureleri({ tur: "taahhut", tarih: "2024-01-15" }))).toBe("15.02.2024");
  });
  it("yeni malik: bir ay içinde bildirim, edinmeden altı ay sonra dava (TBK m.351/1; düzeltildi 26.11.2026)", () => {
    const h = tahliyeSureleri({ tur: "yeni-malik", tarih: "2024-03-10", bildirim: "2024-04-05" });
    expect(son(h)).toBe("10.09.2024");
    expect(ok(h).sonuc.kalemler?.[0]?.deger).toBe("10.04.2024");
    expect(ok(tahliyeSureleri({ tur: "yeni-malik", tarih: "2024-03-10", bildirim: "2024-05-01" })).uyarilar.join(" ")).toContain("aşmışsa");
    expect(tahliyeSureleri({ tur: "yeni-malik", tarih: "2024-03-10" }).ok).toBe(false);
  });
  it("on yıllık uzama sonrası ilk uygun fesih tarihi", () => {
    expect(son(tahliyeSureleri({ tur: "on-yil", tarih: "2024-01-01", kiraBaslangic: "2010-01-01", ilkSure: 1, bildirim: "2022-02-15" }))).toBe("01.01.2023");
    expect(son(tahliyeSureleri({ tur: "on-yil", tarih: "2024-01-01", kiraBaslangic: "2010-01-01", ilkSure: 1, bildirim: "2021-10-01" }))).toBe("01.01.2022");
  });
  it("kira ödememe: otuz gün", () => {
    expect(son(tahliyeSureleri({ tur: "temerrut", tarih: "2024-01-10" }))).toBe("09.02.2024");
  });
});

describe("tapu harcı, değer artışı kazancı, kamulaştırma faizi", () => {
  it("alıcı ve satıcı oranı, yüksek değer ve hisse", () => {
    // Oranlar yalnız deneme değeridir.
    const h = tapuHarci({ satis: k(1_000_000), deger: k(1_200_000), alici: 2000, satici: 2000 });
    expect(d(h, "toplam")).toBe(k(1_200_000 * 0.02 * 2));
    expect(d(tapuHarci({ satis: k(1_000_000), deger: k(1_200_000), alici: 2000, satici: 2000, hisse: { pay: 1, payda: 2 } }), "alici")).toBe(k(12_000));
    expect(d(tapuHarci({ satis: k(1_000_000), alici: 4000, satici: 0 }), "satici")).toBe(0);
  });
  it("tapu harcı tablosu girilmemişse durur", () => {
    expect(tapuHarciTanim.hesapla({ satis: "1.000.000,00" })).toMatchObject({ ok: false, eksikTablo: "Tapu harcı oranları" });
  });
  // Deneme tarifesi ve istisnası: yalnız aritmetiği sınamak için.
  const t = { siniri: [k(100_000), k(300_000), k(800_000), k(2_000_000)], oran: [15_000, 20_000, 27_000, 35_000, 40_000], istisna: k(100_000), diger: sifir };
  const g = { edinme: "2022-01-10", satis: "2024-06-20", edinmeBedeli: k(1_000_000), satisBedeli: k(2_000_000), gider: k(20_000), endeksEdinme: 1_000_000, endeksSatis: 1_500_000, ...t };
  it("on yüzde ve üzeri Yİ-ÜFE artışında maliyet endekslenir; tarife dilim dilim", () => {
    const h = degerArtisKazanci(g);
    expect(d(h, "maliyet")).toBe(k(1_500_000));
    expect(d(h, "kazanc")).toBe(k(480_000));
    expect(d(h, "matrah")).toBe(k(380_000));
    expect(d(h, "vergi")).toBe(k(100_000 * 0.15 + 200_000 * 0.2 + 80_000 * 0.27));
  });
  it("2.21 the ratio is compared with ten percent before any rounding: 9,9999 % is not ten percent", () => {
    const h = degerArtisKazanci({ ...g, endeksSatis: 1_099_999 });
    expect(d(h, "maliyet")).toBe(k(1_000_000));
    expect(d(degerArtisKazanci({ ...g, endeksSatis: 1_100_000 }), "maliyet")).toBe(k(1_100_000));
  });
  it("artış on yüzden azsa endeksleme yok", () => {
    const h = degerArtisKazanci({ ...g, endeksSatis: 1_050_000 });
    expect(d(h, "maliyet")).toBe(k(1_000_000));
    expect(d(h, "kazanc")).toBe(k(980_000));
  });
  it("beş yıl geçmişse vergi doğmaz; zararda kazanç yok; diğer gelir üst dilimi belirler", () => {
    expect(ok(degerArtisKazanci({ ...g, edinme: "2018-01-10" })).sonuc.buyuk).toBe("Vergi doğmaz");
    expect(ok(degerArtisKazanci({ ...g, satisBedeli: k(900_000), endeksSatis: 1_000_000 })).sonuc.buyuk).toBe("Kazanç yok");
    const e = degerArtisKazanci({ ...g, diger: k(500_000) });
    expect(d(e, "vergi")).toBe(k(300_000 * 0.27 + 80_000 * 0.35));
  });
  it("kamulaştırma faizi: tek oran ve iki dönem", () => {
    const tek = kamulastirmaFaizi({ bedel: k(1_000_000), baslangic: "2024-01-01", bitis: "2024-12-31", oranlar: [{ a: "2024-01-01", b: 24_000 }], tablo: "Yasal faiz" });
    expect(d(tek, "faiz")).toBe(Math.round((100_000_000 * 24_000 * 365) / 36_500_000));
    const iki = kamulastirmaFaizi({ bedel: k(1_000_000), baslangic: "2024-01-01", bitis: "2024-12-31", oranlar: [{ a: "2024-01-01", b: 24_000 }, { a: "2024-07-01", b: 48_000 }], tablo: "Yasal faiz" });
    expect(d(iki, "faiz")).toBe(Math.round((1e8 * 24_000 * 182) / 36_500_000) + Math.round((1e8 * 48_000 * 183) / 36_500_000));
  });
  it("kamulaştırma faizi formdan okunur; oran tablosu yoksa durur", () => {
    const h = kamulastirmaTanim.hesapla({ bedel: "1.000.000,00", baslangic: "2024-01-01", bitis: "2024-12-31", faiz: "yasal", yasal: "01.01.2024 24" });
    expect(ok(h).deger.faiz).toBe(k(240_000));
    expect(kamulastirmaTanim.hesapla({ bedel: "1.000.000,00", baslangic: "2024-01-01", bitis: "2024-12-31", faiz: "mevduat" })).toMatchObject({ ok: false, eksikTablo: "Kamu bankaları bir yıllık mevduat faizi" });
  });
});

describe("tazminat, trafik, sigorta", () => {
  it("değer kaybı: piyasa farkı × karşı kusur", () => {
    expect(d(aracDegerKaybi({ hasarsiz: k(1_000_000), onarilmis: k(900_000), karsiKusur: 100_000 }), "alacak")).toBe(k(100_000));
    expect(d(aracDegerKaybi({ hasarsiz: k(1_000_000), onarilmis: k(900_000), karsiKusur: 75_000 }), "alacak")).toBe(k(75_000));
    expect(aracDegerKaybi({ hasarsiz: k(900_000), onarilmis: k(1_000_000), karsiKusur: 100_000 }).ok).toBe(false);
  });
  it("mahrumiyet: günlük net × (süre − gecikme) × kusur", () => {
    const g = { kalem: "ozel" as const, gunluk: k(1_000), tasarruf: k(200), gun: 10, gecikme: 2, karsiKusur: 100_000 };
    expect(d(aracMahrumiyeti(g), "alacak")).toBe(k((1_000 - 200) * 8));
    expect(d(aracMahrumiyeti({ ...g, karsiKusur: 50_000 }), "alacak")).toBe(k(3_200));
    expect(aracMahrumiyeti({ ...g, gecikme: 10 }).ok).toBe(false);
  });
  it("kusura göre paylaştırma: indirim ve iç paylar", () => {
    const h = kusuraGorePaylastirma({ zarar: k(100_000), zararGoren: 25_000, taraflar: [{ ad: "1. taraf", kusur: 50_000 }, { ad: "2. taraf", kusur: 25_000 }], odenen: sifir });
    expect(d(h, "talep")).toBe(k(75_000));
    expect(ok(h).satirlar.map((s) => s.ne).join("|")).toContain("50.000,00 TL");
    expect(kusuraGorePaylastirma({ zarar: k(100_000), zararGoren: 25_000, taraflar: [{ ad: "1. taraf", kusur: 50_000 }], odenen: sifir }).ok).toBe(false);
    expect(d(kusuraGorePaylastirma({ zarar: k(100_000), zararGoren: 25_000, taraflar: [], odenen: k(20_000) }), "kalan")).toBe(k(55_000));
  });
  it("sigorta limiti: limit aşan zarar sürücü ve işletene kalır", () => {
    // Limit yalnız deneme değeridir.
    const g = { zarar: k(500_000), karsiKusur: 100_000, limit: k(300_000), limitAdi: "Araç başına maddi hasar limiti", onceki: sifir };
    expect(d(sigortaLimiti(g), "sigorta")).toBe(k(300_000));
    expect(d(sigortaLimiti(g), "asan")).toBe(k(200_000));
    expect(d(sigortaLimiti({ ...g, zarar: k(100_000) }), "asan")).toBe(0);
    expect(d(sigortaLimiti({ ...g, onceki: k(100_000) }), "sigorta")).toBe(k(200_000));
    expect(sigortaLimitiTanim.hesapla({ limit: "arac", zarar: "500.000,00", kusur: "100" })).toMatchObject({ ok: false, eksikTablo: "Trafik sigortası limitleri" });
  });
});

describe("ticaret ve şirketler", () => {
  it("anonim şirket olağan karar: dörtte bir toplantı, hazır oyların çoğunluğu", () => {
    const ok1 = toplantiKararNisabi({ konu: "as-olagan", sermaye: k(1_000_000), hazir: k(250_000), olumlu: k(130_000) });
    expect(ok(ok1).sonuc.alt).toBe("Toplantı ve karar nisabı sağlanıyor");
    expect(ok(toplantiKararNisabi({ konu: "as-olagan", sermaye: k(1_000_000), hazir: k(200_000) })).sonuc.alt).toBe("Toplantı nisabı sağlanmıyor");
  });
  it("esas sözleşme değişikliği 1/2 ve 1/3; ağır nisap 3/4", () => {
    const h = toplantiKararNisabi({ konu: "as-esas" });
    expect(ok(h).sonuc.kalemler).toEqual([{ ad: "Toplantı nisabı", deger: "Sermayenin 1/2'ü" }, { ad: "İkinci toplantı", deger: "Sermayenin 1/3'ü" }]);
    expect(ok(toplantiKararNisabi({ konu: "as-agir", sermaye: k(1_000_000), hazir: k(1_000_000), olumlu: k(750_000) })).satirlar.some((s) => s.ne.includes("karar nisabı sağlanıyor"))).toBe(true);
    expect(ok(toplantiKararNisabi({ konu: "as-agir", sermaye: k(1_000_000), hazir: k(1_000_000), olumlu: k(749_999) })).satirlar.some((s) => s.ne.includes("karar nisabı sağlanmıyor"))).toBe(true);
  });
  it("limited şirket önemli karar: üçte iki ve sermayenin salt çoğunluğu bir arada", () => {
    const uygun = (hazir: number, olumlu: number) => ok(toplantiKararNisabi({ konu: "ltd-onemli", sermaye: k(1_000_000), hazir: k(hazir), olumlu: k(olumlu) })).satirlar.at(-1)?.ne ?? "";
    expect(uygun(800_000, 600_000)).toContain("sağlanıyor");
    expect(uygun(800_000, 400_000)).toContain("sağlanmıyor");
    expect(uygun(1_000_000, 500_000)).toContain("sağlanmıyor");
  });
  it("çağrı süresi: anonim iki hafta, limited on beş gün; iptal davası üç ay", () => {
    const a = cagriSureleri({ sirket: "as", yon: "toplanti", tarih: "2025-05-30", donemSonu: "2024-12-31" });
    expect(ok(a).sonuc.buyuk).toBe("15.05.2025");
    expect(ok(a).sonuc.kalemler?.map((x) => x.deger)).toEqual(["15.05.2025", "30.08.2025", "31.03.2025"]);
    expect(ok(cagriSureleri({ sirket: "ltd", yon: "cagri", tarih: "2025-01-10" })).sonuc.buyuk).toBe("25.01.2025");
  });
  it("yedek akçe: birinci tertip kârın yüzde beşi, ikinci tertip aşan dağıtımın yüzde onu", () => {
    const h = yedekAkceKarPayi({ kar: k(1_000_000), gecmisZarar: sifir, sermaye: k(2_000_000), mevcutYedek: sifir, dagitim: k(400_000) });
    expect(d(h, "birinci")).toBe(k(50_000));
    expect(d(h, "ikinci")).toBe(k((400_000 - 2_000_000 * 0.05) * 0.1));
    expect(d(h, "pay")).toBe(k(400_000));
    expect(d(h, "olaganustu")).toBe(k(520_000));
  });
  it("yedek akçe: sermayenin beşte biri sınırı; zarar kârı yutarsa ve dağıtım aşarsa durur", () => {
    expect(d(yedekAkceKarPayi({ kar: k(1_000_000), gecmisZarar: sifir, sermaye: k(1_000_000), mevcutYedek: k(190_000), dagitim: sifir }), "birinci")).toBe(k(10_000));
    expect(yedekAkceKarPayi({ kar: k(100_000), gecmisZarar: k(100_000), sermaye: k(1_000_000), mevcutYedek: sifir, dagitim: sifir }).ok).toBe(false);
    expect(yedekAkceKarPayi({ kar: k(100_000), gecmisZarar: sifir, sermaye: k(1_000_000), mevcutYedek: sifir, dagitim: k(99_000) }).ok).toBe(false);
  });
  it("sermaye artırımı giderleri: oranlar ve maktu kalemler toplanır", () => {
    // Oranlar ve maktu tutarlar deneme değeridir.
    const h = sermayeArtirimiGiderleri({ artirim: k(1_000_000), damga: 948, rekabet: 40, sicil: k(1_000), ilan: k(2_000), diger: k(500) });
    expect(d(h, "damga")).toBe(k(9_480));
    expect(d(h, "toplam")).toBe(k(9_480 + 400 + 1_000 + 2_000 + 500));
  });
  it("çek ve senet zamanaşımı: bono üç yıl, ciranta altı ay, çek ibrazdan üç yıl", () => {
    expect(ok(cekSenet({ tur: "bono-borclu", tarih: "2023-02-28" })).sonuc.buyuk).toBe("28.02.2026");
    expect(ok(cekSenet({ tur: "bono-ciranta-ciranta", tarih: "2024-08-31" })).sonuc.buyuk).toBe("28.02.2025");
    expect(ok(cekSenet({ tur: "cek-hamil", tarih: "2022-05-10" })).sonuc.buyuk).toBe("10.05.2025");
    expect(ok(cekSenet({ tur: "bono-ciranta", tarih: "2024-01-31" })).sonuc.buyuk).toBe("31.01.2025");
  });
  it("çek ve senet faizi formdan: ticari avans oranıyla", () => {
    const h = cekSenetTanim.hesapla({ tur: "bono-borclu", tarih: "2023-02-28", ana: "100.000,00", baslangic: "2024-01-01", bitis: "2024-12-31", faiz: "avans", avans: "01.01.2024 24\n01.07.2024 24", yasal: "01.01.2024 9" });
    expect(ok(h).deger.faiz).toBe(k(24_000));
    expect(cekSenetTanim.hesapla({ tur: "bono-borclu", tarih: "2023-02-28", ana: "100.000,00", baslangic: "2024-01-01", bitis: "2024-12-31", faiz: "avans" })).toMatchObject({ ok: false, eksikTablo: "Ticari avans faizi" });
  });
  it("konkordato: geçici üç ay (en çok beş), kesin bir yıl (en çok on sekiz ay)", () => {
    const h = konkordatoSureleri({ gecici: "2024-03-15", kesin: "2024-05-20" });
    expect(ok(h).sonuc.kalemler?.map((x) => x.deger)).toEqual(["15.06.2024", "15.08.2024", "20.05.2025", "20.11.2025"]);
    expect(ok(konkordatoSureleri({ gecici: "2024-03-15", kesin: "2024-09-01" })).uyarilar.join(" ")).toContain("geçici mühlet içinde");
    expect(ok(konkordatoSureleri({ gecici: "2024-03-15" })).sonuc.buyuk).toBe("15.06.2024");
  });
  it("marka on yıl ve yenileme penceresi; patent yirmi yıl ve yıllık ücret vadeleri", () => {
    const m = markaPatent({ tur: "marka", basvuru: "2015-03-05", sinif: 2, yenileme: k(1_000), ek: k(500) });
    expect(ok(m).sonuc.kalemler?.map((x) => x.deger)).toEqual(["05.03.2025", "05.09.2024", "05.09.2025", "2.000,00 TL", "3.000,00 TL"]);
    const p = markaPatent({ tur: "patent", basvuru: "2015-03-05", sinif: 1 });
    expect(ok(p).sonuc.kalemler?.map((x) => x.deger)).toEqual(["05.03.2035", "05.03.2017", "05.03.2034"]);
    expect(ok(markaPatent({ tur: "faydali", basvuru: "2020-01-01", sinif: 1 })).sonuc.buyuk).toBe("01.01.2030");
  });
});

describe("vergi ve idare", () => {
  it("gecikme zammı ay ve gün, gecikme faizi yalnız tam ay", () => {
    const g = { ana: k(100_000), vade: "2024-01-15", odeme: "2024-04-20", oran: 3_700 };
    // Tahsilat Genel Tebliği Seri No: 430: günlük oran altı basamağa yukarı yuvarlanır (%3,7 ÷ 30 → 0,001234; yarısı %1,85 ÷ 30 → 0,000617).
    expect(d(vergiGecikme({ ...g, tur: "zam" }), "tutar")).toBe(k(100_000 * 0.037 * 3) + Math.round(1e7 * 0.001234 * 5));
    expect(d(vergiGecikme({ ...g, tur: "faiz" }), "tutar")).toBe(k(100_000 * 0.037 * 3));
    expect(d(vergiGecikme({ ...g, tur: "zam-yari" }), "tutar")).toBe(k(100_000 * 0.0185 * 3) + Math.round(1e7 * 0.000617 * 5));
  });
  it("gecikme zammı: ay sonu kısalan aylar ve oran tablosu", () => {
    expect(d(vergiGecikme({ ana: k(10_000), vade: "2024-01-31", odeme: "2024-03-30", oran: 3_700, tur: "zam" }), "ay")).toBe(1);
    expect(vergiGecikme({ ana: k(10_000), vade: "2024-03-01", odeme: "2024-03-01", oran: 3_700, tur: "zam" }).ok).toBe(false);
    expect(gecikmeTanim.hesapla({ tur: "zam", ana: "10.000,00", vade: "2024-01-15", odeme: "2024-04-20" })).toMatchObject({ ok: false, eksikTablo: "Gecikme zammı" });
  });
  it("VUK 376: cezanın yarısı indirilir, otuz gün ve teminatlı üç ay", () => {
    const h = vergiCezasiIndirimi({ vergi: k(100_000), ceza: k(100_000), tebligat: "2024-05-02", vade: "2024-06-02" });
    expect(d(h, "indirim")).toBe(k(50_000));
    expect(d(h, "toplam")).toBe(k(150_000));
    expect(ok(h).sonuc.kalemler?.map((x) => x.deger)).toEqual(["100.000,00 TL", "50.000,00 TL", "50.000,00 TL", "150.000,00 TL", "02.09.2024"]);
    // 02.05.2024 + 30 days is Saturday 01.06.2024: VUK m.18 moves it to Monday 03.06.2024 (2.21)
    expect(ok(h).satirlar[0]?.ne).toContain("03.06.2024");
  });
  it("2.21 VUK m.18: a last day on a weekend or a holiday moves to the next working day", () => {
    // 5 Nov 2026 + 30 days = Saturday 5 Dec -> Monday 7 Dec
    const hs = vergiCezasiIndirimi({ vergi: k(100_000), ceza: k(100_000), tebligat: "2026-11-05" });
    expect(ok(hs).satirlar[0]?.ne).toContain("son gün 07.12.2026");
    // 29 Sep 2026 + 30 days = Thursday 29 Oct (Cumhuriyet Bayramı) -> Friday 30 Oct
    const tatil = vergiCezasiIndirimi({ vergi: k(100_000), ceza: k(100_000), tebligat: "2026-09-29" });
    expect(ok(tatil).satirlar[0]?.ne).toContain("son gün 30.10.2026");
    // a working day stays as it is, and the three-month guaranteed-payment day moves the same way
    expect(ok(vergiCezasiIndirimi({ vergi: k(1), ceza: k(100_000), tebligat: "2026-11-07" })).satirlar[0]?.ne).toContain("son gün 07.12.2026");
    expect(ok(vergiCezasiIndirimi({ vergi: k(1), ceza: k(100_000), tebligat: "2026-11-07", vade: "2026-09-05" })).sonuc.kalemler?.at(-1)?.deger).toBe("07.12.2026");
  });
  it("2.21b VUK m.18 move kept, and the cautious day is shown when the nominal last day is a day off", () => {
    const metin = (t: string, vade?: string) => ok(vergiCezasiIndirimi({ vergi: k(1), ceza: k(100_000), tebligat: t, ...(vade ? { vade } : {}) })).satirlar.map((s) => s.ne).join("\n");
    // 5 Nov 2026 + 30 days = Saturday 05.12.2026: nominal, moved Monday 07.12 (VUK m.18) and the safe Friday 04.12
    const cumartesi = metin("2026-11-05");
    expect(cumartesi).toContain("05.12.2026");
    expect(cumartesi).toContain("son gün 07.12.2026");
    expect(cumartesi).toContain("VUK m.18");
    expect(cumartesi).toContain("Güvenli gün: 04.12.2026");
    expect(cumartesi).toContain("Cumartesi resmî tatil sayılmayabilir; işlemi güvenli güne kadar yapın.");
    // the three-month day moves and shows the cautious day the same way: 05.09.2026 + 3 months = Saturday 05.12.2026
    expect(metin("2026-11-07", "2026-09-05")).toContain("Güvenli gün: 04.12.2026");
    // a working day shows nothing extra
    const isGunu = metin("2026-11-02");
    expect(isGunu).not.toContain("Güvenli gün");
    expect(isGunu).not.toContain("VUK m.18");
  });
  it("2.23 the sale-side Yİ-ÜFE label is one wording in both calculators, and the result names the rule (GVK mük. m.81)", () => {
    const SATIS = "Satıştan önceki ayın Yİ-ÜFE endeksi";
    expect(degerArtisKazanciTanim.alanlar.find((a) => a.ad === "endeksSatis")?.etiket).toBe(SATIS);
    expect(payDevri.alanlar.find((a) => a.ad === "sonEndeks")?.etiket).toBe(SATIS);
    const g = { edinme: "2022-01-10", satis: "2024-06-20", edinmeBedeli: k(1_000_000), satisBedeli: k(2_000_000), gider: k(20_000), endeksEdinme: 1_000_000, endeksSatis: 1_500_000, siniri: [k(100_000), k(300_000), k(800_000), k(2_000_000)], oran: [15_000, 20_000, 27_000, 35_000, 40_000], istisna: k(100_000), diger: sifir };
    expect(ok(degerArtisKazanci(g)).satirlar.map((x) => x.ne).join(" ")).toContain("satış ayından önceki ayın endeksi (GVK mük. m.81, elden çıkarıldığı ay hariç)");
  });
  it("2.23b both Yİ-ÜFE labels and the note are the same in both calculators (the month before the acquisition, the month before the sale)", () => {
    const EDINME = "Edinmeden önceki ayın Yİ-ÜFE endeksi";
    const SATIS = "Satıştan önceki ayın Yİ-ÜFE endeksi";
    const NOT = "Her iki endeks de bir önceki ayındır: satıştan önceki ay ve edinmeden önceki ay (GVK mük. m.81; Gelir İdaresi değer artışı kazancı rehberi). Endeksler TÜİK yayımıdır.";
    const tas = (ad: string) => degerArtisKazanciTanim.alanlar.find((a) => a.ad === ad);
    const pay = (ad: string) => payDevri.alanlar.find((a) => a.ad === ad);
    expect(tas("endeksEdinme")?.etiket).toBe(EDINME);
    expect(pay("onceEndeks")?.etiket).toBe(EDINME);
    expect(tas("endeksSatis")?.etiket).toBe(SATIS);
    expect(pay("sonEndeks")?.etiket).toBe(SATIS);
    expect(tas("endeksEdinme")?.not).toBe(NOT);
    expect(pay("onceEndeks")?.not).toBe(NOT);
    const g = { edinme: "2022-01-10", satis: "2024-06-20", edinmeBedeli: k(1_000_000), satisBedeli: k(2_000_000), gider: k(20_000), endeksEdinme: 1_000_000, endeksSatis: 1_500_000, siniri: [k(100_000), k(300_000), k(800_000), k(2_000_000)], oran: [15_000, 20_000, 27_000, 35_000, 40_000], istisna: k(100_000), diger: sifir };
    const uyari = ok(degerArtisKazanci(g)).uyarilar.join(" ");
    expect(uyari).toContain(NOT);
    expect(uyari).not.toContain("mali müşavirle teyit");
  });
  it("İYUK m.7: vergi mahkemesi otuz gün, hafta sonuna denk gelirse pazartesi", () => {
    expect(ok(idariDavaSuresi({ tur: "vergi", tebligat: "2024-03-01", uets: false, bugun: "2024-03-02" })).sonuc.buyuk).toBe("01.04.2024");
  });
  it("İYUK m.7: idare mahkemesi altmış gün; adli tatile denk gelen süre uzar", () => {
    expect(ok(idariDavaSuresi({ tur: "idare", tebligat: "2024-03-01", uets: false, bugun: "2024-03-02" })).sonuc.buyuk).toBe("30.04.2024");
    expect(ok(idariDavaSuresi({ tur: "idare", tebligat: "2024-06-10", uets: false, bugun: "2024-06-11" })).sonuc.buyuk).toBe("09.09.2024");
  });
});
