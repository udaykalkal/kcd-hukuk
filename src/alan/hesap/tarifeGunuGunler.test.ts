import { describe, expect, it } from "vitest";
import { tarifeGunu } from "../hukuk/tarifeGunu";
import { donemliSatirAdi, yillikSatirAdi } from "../hukuk/tarifeSatiri";
import { genelHam } from "./hesapYurut";
import { sahteGirdi } from "./sahteHesapGirdi";
import { sahteTabloDeposu, sahteTabloSatirlari } from "./sahteTablolar";
import { hesapSonucu } from "./sonuc";
import { hesapKatalogu } from "./sorguKatalog";
import { tabloOkumaci } from "./tabloOkumaci";
import { kidemTanim } from "./is/kidem";

/**
 * Denetim (03.12.2026), slice `hesap`: which DAY a tariff is read on. Every test here is written to FAIL on `main` for the reason
 * the finding names. Figures are invented; none is a tariff.
 */
const KATALOG = (id: string) => {
  const h = hesapKatalogu().find((x) => x.id === id);
  if (!h) throw new Error(`no calculator ${id}`);
  return h;
};
const TL = (n: number) => Math.round(n * 100);

/** The made-up SGK table with a 2026 row and a 2027 row that differ in every value. */
function sgkIkiYil() {
  const adlar = ["İşçi SGK payı", "İşsizlik sigortası işçi payı", "Damga vergisi oranı", "SGK aylık prim tavanı"];
  const v26 = [14_000, 1_000, 759, TL(195_000)];
  const v27 = [14_000, 1_000, 1_239, TL(250_000)];
  return [...adlar.map((a, i) => ({ a: yillikSatirAdi("2026", a), b: v26[i] as number })), ...adlar.map((a, i) => ({ a: yillikSatirAdi("2027", a), b: v27[i] as number }))];
}

describe("R-4: kıdem damga follows the wage period, not the button day", () => {
  it("R-4: the same kıdem (exit 2026-03-20) calculated on 2026-11-23 and on 2027-03-10 prints the same net", () => {
    const girdi = sahteGirdi(KATALOG("kidem"));
    const depo = () => sahteTabloDeposu({ "sgk-parametreleri": sgkIkiYil() });
    const a = hesapSonucu("kidem", girdi, tabloOkumaci(depo(), "2026-11-23"), "2026-11-23");
    const b = hesapSonucu("kidem", girdi, tabloOkumaci(depo(), "2027-03-10"), "2027-03-10");
    expect(a.ok && b.ok).toBe(true);
    if (!a.ok || !b.ok) return;
    expect(b.buyuk).toBe(a.buyuk);
  });

  it("R-4 (afternoon): giving DAMGA_ALANI a `donem` would not reach the reader: genelHam still reads damga on the button day", () => {
    const girdi = sahteGirdi(KATALOG("kidem")).alanlar;
    const gun = "2027-03-10";
    const okuma = tabloOkumaci(sahteTabloDeposu({ "sgk-parametreleri": sgkIkiYil() }), gun);
    okuma.tarifeBagla((tablo, alan) => tarifeGunu("kidem", girdi, tablo, gun, alan, {}));
    // the morning report's fix: the stamp field names the exit day as its period
    const duzeltilmis = { ...kidemTanim, alanlar: kidemTanim.alanlar.map((a) => (a.ad === "damga" && a.tablo ? { ...a, tablo: { ...a.tablo, donem: "cikis" } } : a)) };
    const { ham } = genelHam(duzeltilmis, girdi, okuma, gun);
    // exit 2026-03-20: the 2026 row says 0,759
    expect(ham.damga).toBe("0,759");
  });

  it("R-4 (afternoon): tarifeGunu names no wage period for sgk-parametreleri on a kıdem form", () => {
    const g = tarifeGunu("kidem", { giris: "2023-03-15", cikis: "2026-03-20" }, "sgk-parametreleri", "2027-03-10", "Damga vergisi oranı", {});
    expect(g.gun).toBe("2026-03-20");
  });

  it("R-4 (morning): a July SGK ceiling cannot be stored as its own row: sgk-parametreleri is a one-row-per-calendar-year table", () => {
    const ad = "SGK aylık prim tavanı";
    const depo = sahteTabloDeposu({ "sgk-parametreleri": [{ a: yillikSatirAdi("2026", ad), b: TL(195_000) }, { a: donemliSatirAdi("2026-07-01", "2026-12-31", ad), b: TL(220_000) }] });
    // the office enters the July ceiling as a dated row; a September day must see it
    expect(tabloOkumaci(depo, "2026-09-01").oku("sgk-parametreleri", "2026-09-01", ad)?.deger).toBe(TL(220_000));
  });

  it("R-4: İhbar, işe iade, kötü niyet, ayrımcılık and sendikal (the same DAMGA_ALANI) move with the button day too", () => {
    const sorunlar: string[] = [];
    for (const id of ["ihbar", "iseiade", "kotuniyet", "ayrimcilik", "sendikal"]) {
      const girdi = sahteGirdi(KATALOG(id));
      const a = hesapSonucu(id, girdi, tabloOkumaci(sahteTabloDeposu({ "sgk-parametreleri": sgkIkiYil() }), "2026-11-23"), "2026-11-23");
      const b = hesapSonucu(id, girdi, tabloOkumaci(sahteTabloDeposu({ "sgk-parametreleri": sgkIkiYil() }), "2027-03-10"), "2027-03-10");
      if (!a.ok || !b.ok) { sorunlar.push(`${id}: refused (${a.ok ? "" : a.metin} ${b.ok ? "" : b.metin})`); continue; }
      const imza = (x: typeof a) => (x.ok ? `${x.buyuk} | ${x.kalemler.map((k) => `${k.ad}=${k.deger}`).join("; ")}` : "");
      if (imza(a) !== imza(b)) sorunlar.push(`${id}: ${a.buyuk} -> ${b.buyuk}`);
    }
    expect(sorunlar).toEqual([]);
  });
});


describe("R-2: tariff tables whose rule names a transaction day cannot be pointed at that day", () => {
  /** One calculator per rule that names a day other than the calculation day (tarifeGunu.ts, TARIFE_GUNU_KURALLARI). */
  const ISTENEN: [string, string][] = [
    ["harc", "harclar"],
    ["gider", "gider-avansi"],
    ["damga", "damga-vergisi"],
    ["tanik", "tanik-ucreti"],
    ["arabuluculuk-dilimli", "arabuluculuk-dilim"],
    ["veraset", "veraset-tarifesi"],
    ["tapuharci", "tapu-harci"],
    ["kdv", "kdv-oranlari"],
    ["serbestmeslek", "stopaj-oranlari"],
    ["sigortalimiti", "trafik-sigorta-limitleri"],
    ["sermayegider", "sermaye-giderleri"],
    ["tahsil-harci", "icra-harclari"],
  ];
  it("R-2: for each, a day typed into ANY of the form's date fields (or a `tarifeGunu` field) decides the tariff day", () => {
    const sorunlar: string[] = [];
    for (const [id, tablo] of ISTENEN) {
      const h = KATALOG(id);
      const tarihAlanlari = h.alanlar.filter((a) => a.tur === "tarih").map((a) => a.ad);
      const formda = tarihAlanlari.length > 0 || h.alanlar.some((a) => a.ad === "tarifeGunu");
      // only what the lawyer can actually type: the form's own date fields, and `tarifeGunu` if the form has such a field
      const girdi: Record<string, string> = Object.fromEntries([...tarihAlanlari, ...(h.alanlar.some((a) => a.ad === "tarifeGunu") ? ["tarifeGunu"] : [])].map((ad) => [ad, "2025-06-01"]));
      const gun = tarifeGunu(id, girdi, tablo, "2026-12-03", undefined, {}).gun;
      if (!formda || gun !== "2025-06-01") sorunlar.push(`${id}/${tablo}: date fields [${tarihAlanlari.join(",")}], read on ${gun}`);
    }
    expect(sorunlar).toEqual([]);
  });

  it("R-2: the harç of a judgment given on one day does not move when the lawyer presses Hesapla in the next tariff year", () => {
    const h = KATALOG("harc");
    // 2.22: the form now has the day (kararGunu); the fixture leaves it empty (= today), so the test types it as a lawyer would
    const girdi = { ...sahteGirdi(h), alanlar: { ...sahteGirdi(h).alanlar, kararGunu: "2026-06-01" } };
    const yeni = (): ReturnType<typeof sahteTabloSatirlari> => {
      const eski = sahteTabloSatirlari().harclar ?? [];
      return { harclar: [...eski, ...eski.map((x) => ({ a: yillikSatirAdi("2027", x.a), b: Math.round(x.b * 1.5) + 100 }))] };
    };
    const a = hesapSonucu("harc", girdi, tabloOkumaci(sahteTabloDeposu(yeni()), "2026-11-23"), "2026-11-23");
    const b = hesapSonucu("harc", girdi, tabloOkumaci(sahteTabloDeposu(yeni()), "2027-03-10"), "2027-03-10");
    expect(a.ok && b.ok).toBe(true);
    if (a.ok && b.ok) expect(b.buyuk).toBe(a.buyuk);
    // and with the day empty the tariff of the pressing day is read (labelled), which is what D1 says
    const bos = hesapSonucu("harc", sahteGirdi(h), tabloOkumaci(sahteTabloDeposu(yeni()), "2027-03-10"), "2027-03-10");
    expect(bos.ok && bos.tarifeGunleri.join(" ")).toContain("10.03.2027 (hesap günü)");
  });
});

describe("R-3: an icra cover prices every past collection at the hesap günü's tahsil harcı", () => {
  const TAHSIL = "Tahsil harcı · haciz öncesi";
  /** two tariff years of the icra harç table that differ in the tahsil rate */
  const icraHarc = () => {
    const eski = sahteTabloSatirlari()["icra-harclari"] ?? [];
    return { "icra-harclari": [...eski.filter((x) => x.a !== TAHSIL), { a: yillikSatirAdi("2025", TAHSIL), b: 4_550 }, { a: yillikSatirAdi("2026", TAHSIL), b: 9_100 }, ...eski.filter((x) => x.a !== TAHSIL).flatMap((x) => [{ a: yillikSatirAdi("2025", x.a), b: x.b }, { a: yillikSatirAdi("2026", x.a), b: x.b }])] };
  };
  it("R-3: a 01.12.2025 collection is charged the 2025 rate (4,55), not the 2026 hesap günü's rate", () => {
    const girdi = sahteGirdi(KATALOG("icra-dosya"));
    const gun = "2026-11-23";
    const r = hesapSonucu("icra-dosya", girdi, tabloOkumaci(sahteTabloDeposu(icraHarc()), gun), gun);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const satir = r.adimlar.find((s) => /tahsilat/.test(s.ne))?.ne ?? "";
    expect(satir).toContain("%4,55");
  });
});

describe("2.22 goldens: collections in two tariff years, a July SGK ceiling, the exit day", () => {
  const TAHSIL_ADLARI = ["Tahsil harcı · haciz öncesi", "Tahsil harcı · haciz sonrası", "Tahsil harcı · satış sonrası"];
  /** icra-harclari with 2025 and 2026 rows that differ in the tahsil rate (haciz öncesi 4,55 then 9,10) and in nothing else */
  const iki = (yillar: string[] = ["2025", "2026"]) => {
    const eski = (sahteTabloSatirlari()["icra-harclari"] ?? []).filter((x) => !TAHSIL_ADLARI.includes(x.a));
    const oran = (y: string) => (y === "2025" ? 4_550 : 9_100);
    return { "icra-harclari": [...eski.flatMap((x) => yillar.map((y) => ({ a: yillikSatirAdi(y, x.a), b: x.b }))), ...yillar.flatMap((y) => TAHSIL_ADLARI.map((a) => ({ a: yillikSatirAdi(y, a), b: oran(y) })))] };
  };
  const calis = (tahsilat: string[][], satirlar = iki()) => {
    const girdi = sahteGirdi(KATALOG("icra-dosya"));
    const gun = "2026-11-23";
    return hesapSonucu("icra-dosya", { ...girdi, listeler: { tahsilat } }, tabloOkumaci(sahteTabloDeposu(satirlar), gun), gun);
  };

  it("R-3 golden: one collection in 2025 and one in 2026 are each charged the rate of their own year (4,55 and 9,10)", () => {
    const r = calis([["2025-06-10", "10.000,00", "once"], ["2026-02-10", "10.000,00", "once"]]);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const satirlar = r.adimlar.filter((s) => /tahsilat/.test(s.ne)).map((s) => s.ne);
    expect(satirlar[0]).toContain("harç 435,20 TL (%4,55)"); // 10.000,00 − 10.000,00 / 1,0455
    expect(satirlar[1]).toContain("harç 834,10 TL (%9,1)"); // 10.000,00 − 10.000,00 / 1,091
  });

  it("R-3: a collection in a year the table says nothing for refuses by name; it never becomes 0 %", () => {
    const r = calis([["2025-06-10", "10.000,00", "once"]], iki(["2026"]));
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.metin).toMatch(/İcra harçları 2025 girilmedi/);
  });

  it("R-3: the tahsil harcı calculator reads the day the money was paid (odemeGunu), and empty means today's rate (labelled)", () => {
    const g = sahteGirdi(KATALOG("tahsil-harci"));
    const gun = "2026-11-23";
    const eski = calisTahsil(g, "2025-06-10", gun);
    const bos = calisTahsil(g, "", gun);
    expect(eski.ok && bos.ok).toBe(true);
    if (!eski.ok || !bos.ok) return;
    expect(eski.adimlar[0]?.ne).toContain("%4,55");
    expect(bos.adimlar[0]?.ne).toContain("%9,1");
    expect(bos.tarifeGunleri.join(" ")).toContain("23.11.2026 (hesap günü)");
    expect(eski.tarifeGunleri.join(" ")).toContain("10.06.2025 (ödeme günü)");
    function calisTahsil(girdi: ReturnType<typeof sahteGirdi>, odeme: string, g2: string) {
      return hesapSonucu("tahsil-harci", { ...girdi, alanlar: { ...girdi.alanlar, ...(odeme ? { odemeGunu: odeme } : {}) } }, tabloOkumaci(sahteTabloDeposu(iki()), g2), g2);
    }
  });

  it("R-4 golden: a July SGK ceiling (195.000 until June, 220.000 from July) reaches the payroll month by month", () => {
    const ad = "SGK aylık prim tavanı";
    const satirlar = [...sgkIkiYil().filter((x) => !x.a.startsWith("2027")), { a: donemliSatirAdi("2026-07-01", "2026-12-31", ad), b: TL(220_000) }];
    const girdi = sahteGirdi(KATALOG("bruttennete"));
    const gun = "2026-11-23";
    const r = hesapSonucu("bruttennete", { alanlar: { ...girdi.alanlar, brut: "250.000,00", bordroYili: "2026", ilkAy: "1", istisna: "hayir" } }, tabloOkumaci(sahteTabloDeposu({ "sgk-parametreleri": satirlar, "gelir-vergisi": sahteTabloSatirlari()["gelir-vergisi"] ?? [], "asgari-ucret": sahteTabloSatirlari()["asgari-ucret"] ?? [] }), gun), gun);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const metin = r.adimlar.map((s) => s.ne).join("\n");
    expect(metin).toContain("aylık prim tavanı 195.000,00 TL");
    expect(metin).toContain("Temmuz ayından itibaren aylık prim tavanı 220.000,00 TL");
    // January's SGK is 14 % of 195.000 = 27.300; July's is 14 % of 220.000 = 30.800
    expect(metin).toMatch(/Ocak: brüt 250\.000,00 TL − SGK 27\.300,00 TL/);
    expect(metin).toMatch(/Temmuz: brüt 250\.000,00 TL − SGK 30\.800,00 TL/);
  });

  it("R-4 golden (D2): severance keeps the stamp rate of its exit day when pressed on another day, and a July stamp row is read for a July exit", () => {
    const girdi = sahteGirdi(KATALOG("kidem"));
    const temmuz = [...sgkIkiYil(), { a: donemliSatirAdi("2026-07-01", "2026-12-31", "Damga vergisi oranı"), b: 1_000 }];
    const oku = (cikis: string, gun: string) => {
      const r = hesapSonucu("kidem", { alanlar: { ...girdi.alanlar, cikis } }, tabloOkumaci(sahteTabloDeposu({ "sgk-parametreleri": temmuz }), gun), gun);
      if (!r.ok) throw new Error(r.metin);
      return r;
    };
    expect(oku("2026-03-20", "2027-03-10").buyuk).toBe(oku("2026-03-20", "2026-11-23").buyuk);
    expect(oku("2026-08-15", "2027-03-10").buyuk).toBe(oku("2026-08-15", "2026-11-23").buyuk);
    expect(oku("2026-08-15", "2026-11-23").tarifeGunleri.join(" ")).toContain("15.08.2026 (ücretin ait olduğu dönem (işten çıkış günü))");
    expect(oku("2026-08-15", "2026-11-23").buyuk).not.toBe(oku("2026-03-20", "2026-11-23").buyuk);
  });
});
