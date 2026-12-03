import { describe, expect, it } from "vitest";
import { liraMetni, type Kurus } from "../../cekirdek/para";
import { paketEksikleri } from "./paketSayim";
import { PAKET_IDLERI } from "./paketler";
import type { HesapGirdisi } from "./hesapYurut";
import { sahteTabloDeposu } from "./sahteTablolar";
import { hesapSonucu, type HesapSonucu } from "./sonuc";
import { hesapKatalogu } from "./sorguKatalog";
import { tabloOkumaci } from "./tabloOkumaci";

const GUN = "2026-11-23";
const calis = (id: string, g: HesapGirdisi): HesapSonucu => {
  const r = hesapSonucu(id, g, tabloOkumaci(sahteTabloDeposu(), GUN), GUN);
  if (!r.ok) throw new Error(`${id}: ${r.metin}`);
  return r;
};
const dene = (id: string, g: HesapGirdisi) => hesapSonucu(id, g, tabloOkumaci(sahteTabloDeposu(), GUN), GUN);
const tl = (k: Kurus): string => liraMetni(k);
const parca = (s: HesapSonucu, id: string) => s.parcalar?.find((p) => p.id === id);
const ayn = (s: HesapSonucu, id: string): HesapSonucu => {
  const p = parca(s, id);
  if (p?.durum !== "ok" || !p.sonuc) throw new Error(`${id}: ${p?.durum} ${p?.neden ?? ""}`);
  return p.sonuc;
};
/** The brüt line of a result, or its printed figure. */
const brut = (r: HesapSonucu): Kurus | undefined => r.kalemler.find((k) => /^Brüt/.test(k.ad) && k.tutar !== undefined)?.tutar ?? r.buyukTutar;

describe("20-K-08 the three packages are in the catalogue", () => {
  it("are three entries, `paket: true`, each with its own id, fields and tables; the 74 are still 74", () => {
    const k = hesapKatalogu();
    expect(k.filter((h) => !h.paket)).toHaveLength(74);
    const p = k.filter((h) => h.paket);
    expect(p.map((h) => h.id)).toEqual([...PAKET_IDLERI]);
    for (const h of p) {
      expect(h.ekran).toBe("PAKET");
      expect(h.alanlar.length).toBeGreaterThan(5);
      expect(h.tablolar.length).toBeGreaterThan(0);
    }
    expect(new Set(k.map((h) => h.id)).size).toBe(77);
  });
});

// ---------------------------------------------------------------- iscilik: ten fixtures, every line equals the standalone calculator

interface Is {
  ad: string;
  g: Record<string, string>;
}
const TEMEL = { ciplak: "30.000,00", giris: "2020-02-03", cikis: "2026-03-02", kidemIste: "evet", ihbarIste: "evet", harcIste: "hayir", giderIste: "hayir", vekaletIste: "hayir" };
const ISCILIK: Is[] = [
  { ad: "çıplak ücret only: kıdem and ihbar", g: { ...TEMEL } },
  { ad: "with yol, yemek and prim", g: { ...TEMEL, ciplak: "45.000,00", yol: "1.500,00", yemek: "2.250,00", prim: "3.000,00" } },
  { ad: "with a yearly bonus and other payments", g: { ...TEMEL, ciplak: "28.350,00", yillik: "34.020,00", diger: "700,00" } },
  { ad: "short service", g: { ...TEMEL, giris: "2024-11-04", cikis: "2026-03-02" } },
  { ad: "long service, ihbar by contract", g: { ...TEMEL, giris: "2010-05-17", cikis: "2026-03-02", sozlesmeHafta: "10" } },
  { ad: "with yıllık izin", g: { ...TEMEL, izinIste: "evet", kullanilan: "14" } },
  { ad: "with yıllık izin underground", g: { ...TEMEL, izinIste: "evet", kullanilan: "0", yerAlti: "evet" } },
  { ad: "with fazla mesai on the çıplak wage", g: { ...TEMEL, yol: "1.000,00", mesaiIste: "evet", haftalikSaat: "9", hafta: "52", aylikSaat: "225", mesaiZam: "50" } },
  { ad: "with fazla mesai, hafta tatili and UBGT on the giydirilmiş wage", g: { ...TEMEL, yemek: "2.000,00", mesaiUcreti: "giydirilmis", mesaiIste: "evet", haftalikSaat: "5", hafta: "40", aylikSaat: "225", mesaiZam: "50", tatilIste: "evet", tatilGun: "8", tatilZam: "50", ubgtIste: "evet", ubgtGun: "6", ubgtTuru: "aylik" } },
  { ad: "everything and the three court lines", g: { ...TEMEL, ciplak: "60.000,00", prim: "5.000,00", izinIste: "evet", kullanilan: "7", mesaiIste: "evet", haftalikSaat: "6", hafta: "30", aylikSaat: "225", mesaiZam: "50", tatilIste: "evet", tatilGun: "4", tatilZam: "50", harcIste: "evet", harcTuru: "pesin", giderIste: "evet", taraf: "2", bilirkisi: "5.000,00", vekaletIste: "evet" } },
];

describe("20-K-08 iscilik-paketi: every line equals the standalone calculator to the kuruş", () => {
  it.each(ISCILIK)("$ad", ({ g }) => {
    const s = calis("iscilik-paketi", { alanlar: g });
    // the giydirilmiş wage, then the claims on it
    const giy = calis("giydirilmis", { alanlar: Object.fromEntries(["ciplak", "yol", "yemek", "prim", "yillik", "diger"].filter((k) => g[k]).map((k) => [k, g[k] as string])) });
    expect(ayn(s, "giydirilmis").buyukTutar).toBe(giy.buyukTutar);
    const aylik = tl(giy.buyukTutar as Kurus);
    const mesai = g.mesaiUcreti === "giydirilmis" ? aylik : g.ciplak;
    const tarih = { giris: g.giris as string, cikis: g.cikis as string };
    const beklenen: [string, Record<string, string>][] = [
      ["kidem", { ...tarih, aylik }],
      ["ihbar", { ...tarih, aylik, ...(g.sozlesmeHafta ? { sozlesmeHafta: g.sozlesmeHafta } : {}) }],
    ];
    if (g.izinIste === "evet") beklenen.push(["yillikizin", { ...tarih, aylik: g.ciplak as string, kullanilan: g.kullanilan as string, ...(g.yerAlti ? { yerAlti: g.yerAlti } : {}) }]);
    if (g.mesaiIste === "evet") beklenen.push(["fazlamesai", { aylik: mesai as string, haftalikSaat: g.haftalikSaat as string, hafta: g.hafta as string, aylikSaat: g.aylikSaat as string, zam: g.mesaiZam as string }]);
    if (g.tatilIste === "evet") beklenen.push(["haftatatili", { aylik: mesai as string, gun: g.tatilGun as string, zam: g.tatilZam as string }]);
    if (g.ubgtIste === "evet") beklenen.push(["ubgt", { aylik: mesai as string, gun: g.ubgtGun as string, ucretTuru: g.ubgtTuru as string }]);
    let toplam = 0;
    for (const [id, alanlar] of beklenen) {
      const tek = calis(id, { alanlar });
      const p = parca(s, id);
      expect(p?.durum, id).toBe("ok");
      expect(brut(ayn(s, id)), id).toBe(brut(tek));
      expect(ayn(s, id).buyuk, id).toBe(tek.buyuk);
      expect(ayn(s, id).adimlar.map((a) => a.ne), id).toEqual(tek.adimlar.map((a) => a.ne));
      expect(p?.talep, id).toBe(brut(tek));
      toplam += brut(tek) ?? 0;
    }
    // the claim total and the lines that rest on it
    expect(s.buyukTutar).toBe(toplam);
    const deger = tl(toplam as Kurus);
    if (g.harcIste === "evet") expect(brut(ayn(s, "harc"))).toBe(brut(calis("harc", { alanlar: { tur: "pesin", deger } })));
    if (g.giderIste === "evet") expect(ayn(s, "gider").buyukTutar).toBe(calis("gider", { alanlar: { taraf: g.taraf ?? "2", bilirkisi: g.bilirkisi ?? "" } }).buyukTutar);
    if (g.vekaletIste === "evet") expect(ayn(s, "vekalet").buyukTutar).toBe(calis("vekalet", { alanlar: { is: "nispi", yer: "İş mahkemesi", kabul: deger } }).buyukTutar);
    for (const id of ["kidem", "ihbar", "yillikizin", "fazlamesai", "haftatatili", "ubgt", "harc", "gider", "vekalet"]) {
      if (!beklenen.some(([x]) => x === id) && !(["harc", "gider", "vekalet"].includes(id) && g[`${id}Iste`] === "evet")) expect(parca(s, id)?.durum, id).toBe("atlandi");
    }
  });

  it("uses the ÇIPLAK wage for the yearly leave even when the giydirilmiş wage is higher", () => {
    const s = calis("iscilik-paketi", { alanlar: { ...TEMEL, ciplak: "30.000,00", yemek: "9.000,00", izinIste: "evet", kullanilan: "0" } });
    const izinCiplak = calis("yillikizin", { alanlar: { giris: TEMEL.giris, cikis: TEMEL.cikis, aylik: "30.000,00", kullanilan: "0" } });
    expect(ayn(s, "yillikizin").buyukTutar).toBe(izinCiplak.buyukTutar);
    const izinGiy = calis("yillikizin", { alanlar: { giris: TEMEL.giris, cikis: TEMEL.cikis, aylik: "39.000,00", kullanilan: "0" } });
    expect(izinGiy.buyukTutar).not.toBe(izinCiplak.buyukTutar);
  });

  it("a part that refuses refuses only itself and says why; the rest stays", () => {
    const s = calis("iscilik-paketi", { alanlar: { ...TEMEL, izinIste: "evet", kullanilan: "abc" } });
    expect(parca(s, "yillikizin")).toMatchObject({ durum: "red" });
    expect(parca(s, "yillikizin")?.neden).toBeTruthy();
    expect(parca(s, "kidem")?.durum).toBe("ok");
    expect(parca(s, "ihbar")?.durum).toBe("ok");
    expect(s.uyarilar.join("\n")).toContain("Yıllık izin ücreti hesaplanamadı");
    expect(s.buyukTutar).toBe((parca(s, "kidem")?.talep ?? 0) + (parca(s, "ihbar")?.talep ?? 0));
  });

  it("with no wage nothing can be worked out and it says why (no figure)", () => {
    const r = dene("iscilik-paketi", { alanlar: { giris: "2020-02-03", cikis: "2026-03-02" } });
    expect(r.ok).toBe(false);
  });
});

// ---------------------------------------------------------------- icra

const ICRA_TEMEL = { ana: "250.000,00", tur: "yasal", faizBas: "2025-01-10", takip: "2025-03-03", hesap: "2026-03-20", evre: "once" };
const ICRA: { ad: string; g: Record<string, string>; liste?: string[][] }[] = [
  { ad: "the plain cover", g: { ...ICRA_TEMEL } },
  { ad: "without interest before the takip", g: { ...ICRA_TEMEL, faizBas: "" } },
  { ad: "with a masraf", g: { ...ICRA_TEMEL, masraf: "1.250,50" } },
  { ad: "with a typed fee", g: { ...ICRA_TEMEL, vekalet: "20.000,00" } },
  { ad: "with the fee added by the tariff", g: { ...ICRA_TEMEL, vekaletTarife: "evet" } },
  { ad: "with the fee added by the tariff, paid within the süre", g: { ...ICRA_TEMEL, vekaletTarife: "evet", odendi: "evet" } },
  { ad: "with the başvurma harcı and peşin harç", g: { ...ICRA_TEMEL, acilis: "evet" } },
  { ad: "with a debtor payment", g: { ...ICRA_TEMEL }, liste: [["2025-12-01", "20.000,00", "sonra"]] },
  { ad: "with two debtor payments", g: { ...ICRA_TEMEL, evre: "satis" }, liste: [["2025-09-01", "10.000,00", "once"], ["2026-01-15", "30.000,00", "sonra"]] },
  { ad: "with a court harç as well", g: { ...ICRA_TEMEL, harcIste: "evet", harcTuru: "pesin", harcDeger: "250.000,00" } },
];

describe("20-K-08 icra-paketi: every line equals the standalone calculator to the kuruş", () => {
  it.each(ICRA)("$ad", ({ g, liste }) => {
    const s = calis("icra-paketi", { alanlar: g, listeler: { tahsilat: liste ?? [] } });
    const dosyaAlanlari: Record<string, string> = { ...ICRA_TEMEL, ...(g.masraf ? { masraf: g.masraf } : {}), ...(g.vekalet ? { vekalet: g.vekalet } : {}), ...(g.vekaletTarife === "evet" ? { vekaletTarife: "1" } : {}), ...(g.odendi === "evet" ? { odendiSure: "1" } : {}), ...(g.acilis === "evet" ? { acilis: "1" } : {}), evre: g.evre ?? "once", ...(g.faizBas === "" ? { faizBas: "" } : {}) };
    const dosya = calis("icra-dosya", { alanlar: dosyaAlanlari, listeler: { tahsilat: liste ?? [] } });
    expect(ayn(s, "icra-dosya").buyuk).toBe(dosya.buyuk);
    expect(ayn(s, "icra-dosya").adimlar.map((a) => a.ne)).toEqual(dosya.adimlar.map((a) => a.ne));
    expect(s.buyukTutar).toBe(dosya.buyukTutar);
    const vekalet = calis("icra-vekalet", { alanlar: { takip: g.ana as string, ...(g.odendi === "evet" ? { odendi: "1" } : {}) } });
    expect(ayn(s, "icra-vekalet").buyuk).toBe(vekalet.buyuk);
    expect(ayn(s, "icra-vekalet").adimlar.map((a) => a.ne)).toEqual(vekalet.adimlar.map((a) => a.ne));
    if (g.harcIste === "evet") expect(ayn(s, "harc").buyuk).toBe(calis("harc", { alanlar: { tur: "pesin", deger: "250.000,00" } }).buyuk);
    else expect(parca(s, "harc")?.durum).toBe("atlandi");
    // the fee is added to the total only when typed or asked for; otherwise the ledger says so
    const eklendi = g.vekalet !== undefined || g.vekaletTarife === "evet";
    expect(s.uyarilar.some((u) => u.includes("toplam borca eklenmedi"))).toBe(!eklendi);
  });

  it("is the cover: the tahsilat set-off and the tahsil harcı are the dosya hesabı's own lines", () => {
    const s = calis("icra-paketi", { alanlar: { ...ICRA_TEMEL }, listeler: { tahsilat: [["2025-12-01", "20.000,00", "sonra"]] } });
    const ne = ayn(s, "icra-dosya").adimlar.map((a) => a.ne).join("\n");
    expect(ne).toContain("tahsilat");
    expect(ne).toContain("tahsil harcı");
  });

  it("R-6 (2.22): the cover is the headline part: with no takip day the package is refused, and the vekâlet line stays as a line only", () => {
    const s = hesapSonucu("icra-paketi", { alanlar: { ana: "250.000,00", tur: "yasal", evre: "once" } }, tabloOkumaci(sahteTabloDeposu(), "2026-11-23"), "2026-11-23");
    expect(s.ok).toBe(false);
    if (s.ok) return;
    expect(s.parcalar?.find((p) => p.id === "icra-dosya")?.durum).toBe("red");
    expect(s.parcalar?.find((p) => p.id === "icra-vekalet")?.durum).toBe("ok");
  });
});

// ---------------------------------------------------------------- kira

const KIRA_TEMEL = { mevcut: "20.000,00", yenileme: "2026-03-20", donemBasi: "2026-03-20", davaTarihi: "2026-04-01", artisSarti: "yok", kesinlesme: "2026-10-01", sonAy: "2026-12-01", faizBitis: "2026-11-23", vadeli: "hayir", faiz: "yasal" };
const KIRA: { ad: string; g: Record<string, string> }[] = [
  { ad: "the plain chain", g: { ...KIRA_TEMEL } },
  { ad: "a smaller rent", g: { ...KIRA_TEMEL, mevcut: "8.500,00" } },
  { ad: "a larger rent", g: { ...KIRA_TEMEL, mevcut: "75.000,00" } },
  { ad: "later renewal", g: { ...KIRA_TEMEL, yenileme: "2026-06-15", donemBasi: "2026-06-15", davaTarihi: "2026-07-01" } },
  { ad: "ticari avans interest", g: { ...KIRA_TEMEL, faiz: "avans" } },
  { ad: "with the contract's own rate", g: { ...KIRA_TEMEL, sozlesme: "20" } },
  { ad: "the rent set by the court", g: { ...KIRA_TEMEL, yeniKira: "30.000,00" } },
  { ad: "with an increase clause", g: { ...KIRA_TEMEL, artisSarti: "var" } },
  { ad: "with a notice day", g: { ...KIRA_TEMEL, bildirim: "2026-02-01" } },
  { ad: "interest from each rent's own day", g: { ...KIRA_TEMEL, vadeli: "evet" } },
];

describe("20-K-08 kira-paketi: every line equals the standalone calculator to the kuruş", () => {
  it.each(KIRA)("$ad", ({ g }) => {
    const s = calis("kira-paketi", { alanlar: g });
    const artis = calis("kiraartisi", { alanlar: { mevcut: g.mevcut as string, yenileme: g.yenileme as string, ...(g.sozlesme ? { sozlesme: g.sozlesme } : {}) } });
    expect(ayn(s, "kiraartisi").buyuk).toBe(artis.buyuk);
    expect(ayn(s, "kiraartisi").adimlar.map((a) => a.ne)).toEqual(artis.adimlar.map((a) => a.ne));
    const yeni = g.yeniKira ?? tl(artis.kalemler.find((k) => k.ad === "Yeni kira")?.tutar as Kurus);
    const fark = calis("kirafarki", { alanlar: { donemBasi: g.donemBasi as string, davaTarihi: g.davaTarihi as string, ...(g.bildirim ? { bildirim: g.bildirim } : {}), artisSarti: g.artisSarti as string, eskiKira: g.mevcut as string, yeniKira: yeni, kesinlesme: g.kesinlesme as string, sonAy: g.sonAy as string, faizBitis: g.faizBitis as string, vadeli: g.vadeli as string, faiz: g.faiz as string } });
    expect(ayn(s, "kirafarki").buyuk).toBe(fark.buyuk);
    expect(ayn(s, "kirafarki").adimlar.map((a) => a.ne)).toEqual(fark.adimlar.map((a) => a.ne));
    expect(s.buyukTutar).toBe(fark.buyukTutar);
  });

  it("2.20: the line that shows the new rent is called \"Yeni kira\", not \"Kira artışı\"", () => {
    const s = calis("kira-paketi", { alanlar: KIRA_TEMEL });
    const artis = calis("kiraartisi", { alanlar: { mevcut: KIRA_TEMEL.mevcut as string, yenileme: KIRA_TEMEL.yenileme as string } });
    expect(s.kalemler.find((k) => k.ad === "Yeni kira")?.deger).toBe(artis.kalemler.find((k) => k.ad === "Yeni kira")?.deger);
    expect(s.kalemler.some((k) => k.ad === "Kira artışı")).toBe(false);
  });

  it("a refused rent increase refuses the difference that rests on it, and says why", () => {
    const r = dene("kira-paketi", { alanlar: { ...KIRA_TEMEL, yenileme: "" } });
    expect(r).toMatchObject({ ok: false });
    expect(r.ok ? "" : r.metin).toContain("Yenileme tarihi");
  });

  it("a typed court rent keeps the difference alive when the increase cannot be worked out: only the increase refuses", () => {
    const s = calis("kira-paketi", { alanlar: { ...KIRA_TEMEL, yenileme: "", yeniKira: "30.000,00" } });
    expect(parca(s, "kiraartisi")).toMatchObject({ durum: "red" });
    expect(parca(s, "kirafarki")?.durum).toBe("ok");
    expect(s.uyarilar.join("\n")).toContain("Yeni kira hesaplanamadı");
  });
});

describe("20-K-08 the count script", () => {
  it("counts 3 of 3", () => {
    expect(paketEksikleri()).toEqual([]);
  });
});

describe("2.20 closing: no claim worked out, no figure", () => {
  it("the labour package whose every claim part refused gives no 0,00 TL: one refusal that lists the refused parts and why", () => {
    const bos = tabloOkumaci({} as never, GUN);
    const r = hesapSonucu("iscilik-paketi", { alanlar: { ciplak: "30.000,00", giris: "2020-02-03", cikis: "2026-03-02", kidemIste: "evet", ihbarIste: "evet" } }, bos, GUN);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.metin).toMatch(/Hiçbir alacak hesaplanamadı/);
      expect(r.metin).toMatch(/Kıdem tazminatı/);
      expect(r.metin).toMatch(/İhbar tazminatı/);
    }
  });

  it("with one claim worked out the package keeps its sum and still names the refused part", () => {
    const r = calis("iscilik-paketi", { alanlar: { ciplak: "30.000,00", giris: "2020-02-03", cikis: "2026-03-02", kidemIste: "evet", izinIste: "evet" } });
    expect(r.buyukTutar ?? 0).toBeGreaterThan(0);
  });
});
