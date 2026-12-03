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
