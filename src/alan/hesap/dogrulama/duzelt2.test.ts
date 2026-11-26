/**
 * Corrections after the icra-usul verification (26.11.2026, docs/devir/hesap-dogrulama/icra-usul.md): harç başvurma by court,
 * peşin harç 1/20, icra harçları (no cezaevi on the debtor, peşin harç set off), gider avansı formula, tanık range, damga rates,
 * arabuluculuk matrix, ihale (İİK 114 as changed 16.07.2026). Every expected figure is worked by hand in the comment.
 */
import { describe, expect, it } from "vitest";
import { okumaYap, TL } from "../deneme";
import { ihaleHesabi } from "../icra/ihale";
import { icraDosyaHesabi, tahsilHarci, type DosyaGirdisi } from "../icra/dosya";
import { dilimOranAdi, dilimTutarAdi, SON_DILIM, type HesapDonus } from "../ortak";
import { damgaVergisi, giderAvansi, tanikUcreti } from "../usul/diger";
import { harc } from "../usul/harc";
import {
  ARB_ADLARI, ARB_DILIM, ARB_TURLERI, DAMGA, DAMGA_ADLARI, GIDER, GIDER_ADLARI, HARC, HARC_ADLARI, HESAP_TABLOLARI, ICRA_ADLARI, ICRA_HARC, TANIK, TANIK_ADLARI, arbIkiTaraf, arbTopla,
} from "../usul/tablolar";
import { arabuluculukDilimli } from "../usul/vekalet";

const ok = (d: HesapDonus) => {
  if (!d.ok) throw new Error(`beklenen sonuç yok: ${d.metin}`);
  return d.cikti;
};

describe("harç başvurma: the court kind decides (HK (1) sayılı tarife, 2026)", () => {
  const H = okumaYap({ [HARC]: { [HARC_ADLARI.basvurmaSulh]: TL(335.2), [HARC_ADLARI.basvurmaAsliye]: TL(732), [HARC_ADLARI.basvurmaBam]: TL(1_124.5), [HARC_ADLARI.oran]: 6_831, [HARC_ADLARI.maktu]: TL(732), [HARC_ADLARI.istinaf]: TL(2_002), [HARC_ADLARI.temyiz]: TL(3_608.5) } });
  it("sulh hukuk 335,20; asliye 732,00; bölge adliye ve Yargıtay 1.124,50", () => {
    expect(ok(harc("basvurma", null, null, H, "2026", { mahkeme: "sulh" })).buyuk).toBe("335,20 TL");
    expect(ok(harc("basvurma", null, null, H, "2026", { mahkeme: "asliye" })).buyuk).toBe("732,00 TL");
    expect(ok(harc("basvurma", null, null, H, "2026", { mahkeme: "bam" })).buyuk).toBe("1.124,50 TL");
  });
  it("waits until the court is chosen, and names a missing row", () => {
    expect(harc("basvurma", null, null, H, "2026")).toMatchObject({ ok: false, bekle: true });
    const yalniz = okumaYap({ [HARC]: { [HARC_ADLARI.basvurmaAsliye]: TL(732) } });
    expect(harc("basvurma", null, null, yalniz, "2026", { mahkeme: "sulh" })).toMatchObject({ ok: false, eksikTablo: true });
  });
  it("offers three court kinds", () => {
    expect(Object.keys(HARC_ADLARI).filter((a) => a.startsWith("basvurma")).length).toBe(3);
  });
});

describe("peşin harç: one quarter, one twentieth for ölüm ve cismani zarar (HK 28/1-a)", () => {
  const H = okumaYap({ [HARC]: { [HARC_ADLARI.basvurmaAsliye]: TL(732), [HARC_ADLARI.oran]: 6_831, [HARC_ADLARI.maktu]: TL(732), [HARC_ADLARI.istinaf]: TL(2_002), [HARC_ADLARI.temyiz]: TL(3_608.5) } });
  it("200.000 TL: karar harcı 13.662,00; general peşin 13.662 / 4 = 3.415,50; cismani zarar 13.662 / 20 = 683,10", () => {
    expect(ok(harc("pesin", TL(200_000), null, H, "2026")).buyuk).toBe("3.415,50 TL");
    const c = ok(harc("pesin", TL(200_000), null, H, "2026", { bedensel: true }));
    expect(c.buyuk).toBe("683,10 TL");
    expect(c.satirlar.map((s) => s.metin).join(" ")).toContain("/ 20");
    expect(c.uyarilar.join(" ")).toContain("yirmide bir");
  });
  it("under the maktu: 5.000 TL gives nispi 341,55 -> 732; 1/20 = 36,60", () => {
    expect(ok(harc("pesin", TL(5_000), null, H, "2026", { bedensel: true })).buyuk).toBe("36,60 TL");
  });
  it("istinaf of a cismani zarar case: the unpaid part is 13.662,00 - 683,10 = 12.978,90; + 2.002,00 = 14.980,90", () => {
    const c = ok(harc("istinaf", TL(200_000), null, H, "2026", { bedensel: true }));
    expect(c.buyuk).toBe("14.980,90 TL");
    expect(ok(harc("karar", TL(200_000), null, H, "2026", { bedensel: true })).ikinci).toBe("12.978,90 TL");
  });
});

describe("icra: tahsil harcı is the debtor's, the 2 % cezaevi harcı is not (2548 m.1)", () => {
  const I = okumaYap(
    { [ICRA_HARC]: { [ICRA_ADLARI.tahsilOnce]: 4_550, [ICRA_ADLARI.tahsilSonra]: 9_100, [ICRA_ADLARI.tahsilSatis]: 11_380, [ICRA_ADLARI.cezaevi]: 2_000, [ICRA_ADLARI.basvurma]: TL(500), [ICRA_ADLARI.pesin]: 500 } },
    { "yasal-faiz": [{ a: "2025-01-01", b: 24_000 }] },
  );
  const g: DosyaGirdisi = { ana: TL(100_000), faizTuru: "yasal", elleOran: null, faizBaslangic: null, takipGunu: "2026-04-01", hesapGunu: "2026-04-01", masraf: null, vekalet: null, acilisHarci: false, tahsilatlar: [], bugunEvre: "once" };
  it("100.000 TL before haciz: 4,55 % = 4.550,00; the debtor pays 104.550,00 (not 106.550,00)", () => {
    const c = ok(icraDosyaHesabi(g, I, "2026"));
    expect(c.buyuk).toBe("104.550,00 TL");
    expect(c.uyarilar.join(" ")).toContain("borçluya yüklenmez");
  });
  it("the table does not need the cezaevi row at all", () => {
    const sade = okumaYap({ [ICRA_HARC]: { [ICRA_ADLARI.tahsilOnce]: 4_550 } }, { "yasal-faiz": [{ a: "2025-01-01", b: 24_000 }] });
    expect(ok(icraDosyaHesabi(g, sade, "2026")).buyuk).toBe("104.550,00 TL");
  });
  it("başvurma 500 goes to the masraf; peşin harç is binde 5 of the takip amount (100.000 × 0,5 % = 500) and is set off from the tahsil harcı", () => {
    // kalan 100.500; tahsil harcı 100.500 × 4,55 % = 4.572,75; toplam 105.072,75; devlete net 4.572,75 - 500 = 4.072,75
    const c = ok(icraDosyaHesabi({ ...g, acilisHarci: true }, I, "2026"));
    expect(c.buyuk).toBe("105.072,75 TL");
    const m = c.satirlar.map((s) => s.metin).join("\n");
    expect(m).toContain("Peşin harç = 100.000,00 TL × %0,5 = 500,00 TL");
    expect(m).toContain("4.572,75 TL - 500,00 TL = 4.072,75 TL");
  });
  it("peşin harç needs its rate in the table when asked for", () => {
    const eksik = okumaYap({ [ICRA_HARC]: { [ICRA_ADLARI.tahsilOnce]: 4_550, [ICRA_ADLARI.basvurma]: TL(500) } }, { "yasal-faiz": [{ a: "2025-01-01", b: 24_000 }] });
    expect(icraDosyaHesabi({ ...g, acilisHarci: true }, eksik, "2026")).toMatchObject({ ok: false, eksikTablo: true });
  });
  it("a payment of 100.000 at the first stage: 100.000 / 1,0455 = 95.648,02 to the debt, 4.351,98 harç", () => {
    const c = ok(tahsilHarci(TL(100_000), "once", I, "2026"));
    expect(c.ikinci).toBe("95.648,02 TL");
    expect(c.buyuk).toBe("4.351,98 TL");
    expect(c.uyarilar.join(" ")).toContain("borçluya yüklenmez");
  });
});

describe("gider avansı: 5 × taraf sayısı × PTT tebligat ücreti + diğer iş ve işlemler (HMK Gider Avansı Tarifesi, RG 28.10.2025, 33061, m.4)", () => {
  const G = okumaYap({ [GIDER]: { [GIDER_ADLARI.ptt]: TL(100), [GIDER_ADLARI.diger]: TL(530) } });
  const bos = { bilirkisi: null, kesif: null, tanik: null, diger: null };
  it("2 taraf, PTT 100: 5 × 2 × 100 = 1.000 + 530 = 1.530,00", () => {
    expect(ok(giderAvansi({ taraf: 2, ...bos }, G, "2026")).buyuk).toBe("1.530,00 TL");
  });
  it("3 taraf, PTT 12,34: 5 × 3 × 12,34 = 185,10 + 530 = 715,10; with a bilirkişi 2.000 = 2.715,10", () => {
    const g2 = okumaYap({ [GIDER]: { [GIDER_ADLARI.ptt]: TL(12.34), [GIDER_ADLARI.diger]: TL(530) } });
    expect(ok(giderAvansi({ taraf: 3, ...bos }, g2, "2026")).buyuk).toBe("715,10 TL");
    expect(ok(giderAvansi({ taraf: 3, ...bos, bilirkisi: TL(2_000) }, g2, "2026")).buyuk).toBe("2.715,10 TL");
  });
  it("waits for the taraf sayısı; names the missing table", () => {
    expect(giderAvansi({ taraf: null, ...bos }, G, "2026")).toMatchObject({ ok: false, bekle: true });
    expect(giderAvansi({ taraf: 2, ...bos }, okumaYap(), "2026")).toMatchObject({ ok: false, eksikTablo: true });
  });
});

describe("tanık ücreti: 130 - 200 TL a day, fixed by the judge (HMK 265)", () => {
  const T = okumaYap({ [TANIK]: { [TANIK_ADLARI.alt]: TL(130), [TANIK_ADLARI.ust]: TL(200) } });
  it("3 tanık × 1 gün: 390,00 TL - 600,00 TL", () => {
    const c = ok(tanikUcreti(3, 1, null, T, "2026"));
    expect(c.buyuk).toBe("390,00 TL - 600,00 TL");
    expect(c.satirlar.map((s) => s.kural).join(" ")).toContain("HMK 265");
  });
  it("2 tanık × 2 gün + 250 TL belgeli yol gideri: 520 + 250 = 770,00 TL; 800 + 250 = 1.050,00 TL", () => {
    expect(ok(tanikUcreti(2, 2, TL(250), T, "2026")).buyuk).toBe("770,00 TL - 1.050,00 TL");
  });
  it("refuses zero, waits when blank, names the missing table", () => {
    expect(tanikUcreti(0, 1, null, T, "2026")).toMatchObject({ ok: false });
    expect(tanikUcreti(null, 1, null, T, "2026")).toMatchObject({ ok: false, bekle: true });
    expect(tanikUcreti(1, 1, null, okumaYap(), "2026")).toMatchObject({ eksikTablo: true });
  });
});

describe("damga: karar binde 9,48, ihale kararı binde 5,69, one cap per paper (DVK (1) sayılı tablo)", () => {
  const D = okumaYap({ [DAMGA]: { [DAMGA_ADLARI.sozlesme]: 948, [DAMGA_ADLARI.karar]: 948, [DAMGA_ADLARI.ihale]: 569, [DAMGA_ADLARI.sozlesmeAzami]: TL(29_115_961.1), [DAMGA_ADLARI.kararAzami]: TL(29_115_961.1) } });
  it("600.000 TL: karar 600.000 × 0,00948 = 5.688,00; ihale kararı × 0,00569 = 3.414,00", () => {
    expect(ok(damgaVergisi("karar", TL(600_000), D, "2026")).buyuk).toBe("5.688,00 TL");
    expect(ok(damgaVergisi("ihale", TL(600_000), D, "2026")).buyuk).toBe("3.414,00 TL");
  });
  it("the cap: 4.000.000 TL sözleşme = 37.920,00; above 3.071 million the cap 29.115.961,10 applies", () => {
    expect(ok(damgaVergisi("sozlesme", TL(4_000_000), D, "2026")).buyuk).toBe("37.920,00 TL");
    const c = ok(damgaVergisi("karar", TL(4_000_000_000), D, "2026"));
    expect(c.buyuk).toBe("29.115.961,10 TL");
  });
  it("the ihale rate is its own row", () => {
    const yalniz = okumaYap({ [DAMGA]: { [DAMGA_ADLARI.karar]: 948, [DAMGA_ADLARI.kararAzami]: TL(1_000_000) } });
    expect(damgaVergisi("ihale", TL(1), yalniz, "2026")).toMatchObject({ ok: false, eksikTablo: true });
  });
});

describe("arabuluculuk: anlaşma olmadı matrix, floors 9.000 and 13.000", () => {
  const dilim = { [dilimTutarAdi(1)]: TL(600_000), [dilimOranAdi(1)]: 6_000, [SON_DILIM]: 5_000 };
  const matris: Record<string, number> = {
    [arbIkiTaraf("aile")]: TL(1_000), [arbIkiTaraf("ticari")]: TL(1_500), [arbIkiTaraf("isci")]: TL(1_130), [arbIkiTaraf("tuketici")]: TL(1_000),
    [arbIkiTaraf("kira")]: TL(1_170), [arbIkiTaraf("ortaklik")]: TL(1_170), [arbIkiTaraf("diger")]: TL(1_000), [arbTopla(3)]: TL(2_200),
  };
  const R = okumaYap({ [ARB_DILIM]: { ...dilim, ...matris, [ARB_ADLARI.asgariAnlasma]: TL(9_000), [ARB_ADLARI.asgariTicari]: TL(13_000) } });
  it("offers the seven dispute types", () => {
    expect(ARB_TURLERI.map((t) => t.id)).toEqual(["aile", "ticari", "isci", "tuketici", "kira", "ortaklik", "diger"]);
  });
  it("aile, 2 taraf: 2 × 1.000 = 2.000,00, 1.000,00 each; ticari 2 × 1.500 = 3.000,00; kira 2 × 1.170 = 2.340,00", () => {
    const a = ok(arabuluculukDilimli(false, "aile", null, 2, R, "2026"));
    expect([a.buyuk, a.ikinci]).toEqual(["2.000,00 TL", "1.000,00 TL"]);
    expect(ok(arabuluculukDilimli(false, "ticari", null, 2, R, "2026")).buyuk).toBe("3.000,00 TL");
    expect(ok(arabuluculukDilimli(false, "kira", null, 2, R, "2026")).buyuk).toBe("2.340,00 TL");
  });
  it("3 taraf: the tariff's fixed total 2.200,00 shared 733,33 each (1 kuruş left)", () => {
    const c = ok(arabuluculukDilimli(false, "diger", null, 3, R, "2026"));
    expect(c.buyuk).toBe("2.200,00 TL");
    expect(c.ikinci).toBe("733,33 TL");
  });
  it("one taraf, six taraf, no type: refused or waiting; a missing row is named", () => {
    expect(arabuluculukDilimli(false, "aile", null, 1, R, "2026")).toMatchObject({ ok: false });
    expect(arabuluculukDilimli(false, "aile", null, 6, R, "2026")).toMatchObject({ ok: false });
    expect(arabuluculukDilimli(false, "", null, 2, R, "2026")).toMatchObject({ ok: false, bekle: true });
    expect(arabuluculukDilimli(false, "aile", null, 4, R, "2026")).toMatchObject({ ok: false, eksikTablo: true });
  });
  it("anlaşma: the floor is 9.000 (100.000 TL gives nispi 6.000), and 13.000 for ticari and ortaklığın giderilmesi", () => {
    expect(ok(arabuluculukDilimli(true, "diger", TL(100_000), 2, R, "2026")).buyuk).toBe("9.000,00 TL");
    expect(ok(arabuluculukDilimli(true, "ticari", TL(100_000), 2, R, "2026")).buyuk).toBe("13.000,00 TL");
    expect(ok(arabuluculukDilimli(true, "ortaklik", TL(100_000), 2, R, "2026")).buyuk).toBe("13.000,00 TL");
    // 1.000.000 TL: 600.000 × 6 % + 400.000 × 5 % = 56.000, above both floors
    expect(ok(arabuluculukDilimli(true, "ticari", TL(1_000_000), 2, R, "2026")).buyuk).toBe("56.000,00 TL");
  });
});

describe("ihale: İİK 114 as changed 16.07.2026 (7589/1)", () => {
  const D = okumaYap({ [DAMGA]: { [DAMGA_ADLARI.karar]: 948, [DAMGA_ADLARI.ihale]: 569, [DAMGA_ADLARI.kararAzami]: TL(29_115_961.1) } });
  const temel = { muhammen: TL(1_000_000), rucanli: TL(600_000), masraf: TL(20_000), teklif: null, kdv: null, artirma: "ilk" as const, ortaklik: false };
  it("first artırma: the offer must pass half the muhammen, 500.000; rüçhanlı and masraf do not enter; teminat 100.000", () => {
    const c = ok(ihaleHesabi(temel, D, "2026"));
    expect([c.buyuk, c.ikinci]).toEqual(["100.000,00 TL", "500.000,00 TL"]);
    expect(ok(ihaleHesabi({ ...temel, teklif: TL(500_000) }, D, "2026")).alt).toContain("teklif yetersiz");
  });
  it("first artırma in the sale among all heirs: the whole muhammen, 1.000.000", () => {
    expect(ok(ihaleHesabi({ ...temel, ortaklik: true }, D, "2026")).ikinci).toBe("1.000.000,00 TL");
  });
  it("second artırma: the greater of half and the rüçhanlı alacaklar, plus masraf: 600.000 + 20.000 = 620.000; with rüçhanlı 300.000: 500.000 + 20.000 = 520.000", () => {
    expect(ok(ihaleHesabi({ ...temel, artirma: "ikinci" }, D, "2026")).ikinci).toBe("620.000,00 TL");
    expect(ok(ihaleHesabi({ ...temel, artirma: "ikinci", rucanli: TL(300_000) }, D, "2026")).ikinci).toBe("520.000,00 TL");
  });
  it("offer 600.000 at the first artırma: pays 600.000 - 100.000 + damga 3.414,00 (binde 5,69 ihale kararı) = 503.414,00; idari para cezası 5 % = 30.000,00", () => {
    const c = ok(ihaleHesabi({ ...temel, teklif: TL(600_000) }, D, "2026"));
    expect(c.buyuk).toBe("600.000,00 TL");
    expect(c.ikinci).toBe("503.414,00 TL");
    const m = c.satirlar.map((s) => s.metin).join("\n") + c.uyarilar.join("\n");
    expect(m).toContain("30.000,00 TL");
    expect(m).not.toContain("133");
    expect(c.uyarilar.join(" ")).toContain("İİK 114");
  });
});

describe("Resmî tablolar: every figure of these tables carries a unit hint", () => {
  const tablolar = HESAP_TABLOLARI.filter((t) => t.tur === "parametre");
  it("every value has a hint; a rate hint says how to type it", () => {
    for (const t of tablolar) {
      for (const v of t.degerler ?? []) {
        expect(v.ipucu, `${t.ad} · ${v.ad}`).toBeTruthy();
        if (v.tur === "yuzde") expect(v.ipucu, `${t.ad} · ${v.ad}`).toMatch(/yüzde|%/i);
      }
    }
  });
  it("the binde rates say plainly how to type them: binde 9,48 is 0,948, binde 68,31 is 6,831, binde 5 is 0,5", () => {
    const ipucu = (tablo: string, ad: string): string => HESAP_TABLOLARI.find((t) => t.ad === tablo)?.degerler?.find((v) => v.ad === ad)?.ipucu ?? "";
    expect(ipucu(DAMGA, DAMGA_ADLARI.sozlesme)).toContain("binde 9,48 = 0,948");
    expect(ipucu(DAMGA, DAMGA_ADLARI.ihale)).toContain("binde 5,69 = 0,569");
    expect(ipucu(HARC, HARC_ADLARI.oran)).toContain("binde 68,31 = 6,831");
    expect(ipucu(ICRA_HARC, ICRA_ADLARI.pesin)).toContain("binde 5 = 0,5");
  });
});
