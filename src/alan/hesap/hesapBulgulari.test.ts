import { describe, expect, it } from "vitest";
import { donemliSatirAdi } from "../hukuk/tarifeSatiri";
import { sahteGirdi } from "./sahteHesapGirdi";
import { sahteTabloDeposu, sahteTabloSatirlari } from "./sahteTablolar";
import { hesapSonucu } from "./sonuc";
import { hesapKatalogu } from "./sorguKatalog";
import { tabloOkumaci } from "./tabloOkumaci";
import { hesapNotu, hesapNotunuCoz } from "./kayitNotu";
import { artikYilUyarisi } from "./usul/oranSec";
import { bordroAyi, nettenBrute, type BordroTablo } from "./is/bordro";
import { DEGISEN_HESAPLAR, onaylandiMi } from "./ofisOnay";
import { tarifeGunu } from "../hukuk/tarifeGunu";
import { readFileSync } from "node:fs";

/** Denetim (03.12.2026), slice `hesap`. Each test is written to FAIL on `main` for the reason the finding names. */
const KATALOG = (id: string) => {
  const h = hesapKatalogu().find((x) => x.id === id);
  if (!h) throw new Error(`no calculator ${id}`);
  return h;
};
const GUN = "2026-11-23";
const hesapla = (id: string, girdi: { alanlar: Record<string, string>; listeler?: Record<string, string[][]> }, depo = sahteTabloDeposu(), gun = GUN) => hesapSonucu(id, girdi, tabloOkumaci(depo, gun), gun);

describe("R-1: a saved calculation drops its lists", () => {
  /** What the screen hands to `hesapNotu`: the scalar fields the lawyer typed (HesapEkrani.metinYap builds it from `ui`, never from the lists). */
  const ekranGirdisi = (h: ReturnType<typeof KATALOG>, alanlar: Record<string, string>) => Object.fromEntries(h.alanlar.flatMap((x) => { const v = (alanlar[x.ad] ?? "").trim(); return v ? [[x.ad, v]] : []; }));

  it("R-1: an icra cover with a collection, saved and read back, still holds the collection", () => {
    const h = KATALOG("icra-dosya");
    const g = sahteGirdi(h);
    const r = hesapla("icra-dosya", g);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const geri = hesapNotunuCoz(hesapNotu(h, ekranGirdisi(h, g.alanlar), r, { listeler: g.listeler }).metin);
    expect(geri?.listeler?.tahsilat).toEqual([["2025-12-01", "20.000,00", "once"]]);
  });

  it("R-1: the same for the other module lists (faiz-kismi payments, sıra cetveli creditors)", () => {
    const eksik: string[] = [];
    for (const id of ["faiz-kismi", "sira-cetveli"]) {
      const h = KATALOG(id);
      const g = sahteGirdi(h);
      const r = hesapla(id, g);
      if (!r.ok) { eksik.push(`${id}: refused`); continue; }
      const geri = hesapNotunuCoz(hesapNotu(h, ekranGirdisi(h, g.alanlar), r, { listeler: g.listeler }).metin);
      for (const [ad, satirlar] of Object.entries(g.listeler ?? {})) if (JSON.stringify(geri?.listeler?.[ad]) !== JSON.stringify(satirlar)) eksik.push(`${id}.${ad}`);
    }
    expect(eksik).toEqual([]);
  });

  it("R-1 (beyond the report's list): the typed text lists of mahsup, destek, sürekli iş göremezlik and dava zamanaşımı are dropped as well", () => {
    const eksik: string[] = [];
    for (const [id, ad] of [["mahsup", "donemler"], ["destek", "yasam"], ["surekliisgoremezlik", "yasam"], ["davazamanasimi", "kesilmeler"]] as const) {
      const h = KATALOG(id);
      const g = sahteGirdi(h);
      const deger = g.alanlar[ad] ?? "01.07.2025\n01.08.2025";
      const girdi = { ...g.alanlar, [ad]: deger };
      const r = hesapla(id, { alanlar: girdi });
      if (!r.ok) { eksik.push(`${id}: refused (${r.metin})`); continue; }
      const geri = hesapNotunuCoz(hesapNotu(h, ekranGirdisi(h, girdi), r, { listeler: {} }).metin);
      if (geri?.girdi[ad] !== deger) eksik.push(`${id}.${ad}`);
    }
    expect(eksik).toEqual([]);
  });

  it("R-1: a package note opens again (its title is a package, not one of the 74)", () => {
    const h = KATALOG("icra-paketi");
    const g = { alanlar: { ana: "100.000,00", takip: "2025-01-10", hesap: "2026-03-20" }, listeler: {} };
    const r = hesapla("icra-paketi", g);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(hesapNotunuCoz(hesapNotu(h, g.alanlar, r).metin)).not.toBeNull();
  });

  it("R-31: the golden round-trip check (kayitSorunlari) is blind to the lost list, so it cannot catch R-1", () => {
    // the golden round-trip check skips every field of kind "liste" (sahteHesapAltin.ts, kayitSorunlari); a lost list is never compared
    const kaynak = readFileSync("src/servis/sahteHesapAltin.ts", "utf8");
    const govde = kaynak.slice(kaynak.indexOf("export function kayitSorunlari"), kaynak.indexOf("/** The fixed inputs of the two page calculators"));
    expect(govde).not.toMatch(/a\.tur !== "liste"/);
  });
});

describe("R-1 / R-35 (2.22): the note format", () => {
  it("R-1: a note written before 2.22 (no machine line) of a calculator with a list opens marked 'eksik', never as a clean replay", () => {
    const h = KATALOG("icra-dosya");
    const g = sahteGirdi(h);
    const r = hesapla("icra-dosya", g);
    if (!r.ok) throw new Error(r.metin);
    const yeni = hesapNotu(h, g.alanlar, r, { listeler: g.listeler }).metin;
    const eski = yeni.split("\n").filter((s) => !s.startsWith("Kayıt verisi")).join("\n");
    expect(hesapNotunuCoz(eski)?.eksik).toBe("eksik: liste satırları kaydedilmemiş");
    expect(hesapNotunuCoz(yeni)?.eksik).toBeUndefined();
    // a calculator with no list is a complete replay without the line
    const k = KATALOG("harc");
    const hr = hesapla("harc", sahteGirdi(k));
    if (!hr.ok) throw new Error(hr.metin);
    expect(hesapNotunuCoz(hesapNotu(k, sahteGirdi(k).alanlar, hr).metin)?.eksik).toBeUndefined();
  });
  it("R-1: the icra package keeps its collections, and the copied paragraph (no machine line) stays free of them", () => {
    const h = KATALOG("icra-paketi");
    const g = { alanlar: { ana: "100.000,00", takip: "2025-01-10", hesap: "2026-03-20" }, listeler: { tahsilat: [["2025-12-01", "20.000,00", "once"]] } };
    const r = hesapla("icra-paketi", g);
    if (!r.ok) throw new Error(r.metin);
    const geri = hesapNotunuCoz(hesapNotu(h, g.alanlar, r, { listeler: g.listeler }).metin);
    expect(geri?.id).toBe("icra-paketi");
    expect(geri?.listeler?.tahsilat).toEqual(g.listeler.tahsilat);
    expect(hesapNotu(h, g.alanlar, r, { listeler: g.listeler }, false).metin).not.toContain("Kayıt verisi");
  });
  it("R-35: a payroll note carries 'Bordro yılı' and reads it back; the title is not doubled", () => {
    const h = KATALOG("bruttennete");
    const g = sahteGirdi(h);
    const r = hesapla("bruttennete", { alanlar: { ...g.alanlar, bordroYili: "2026" } });
    if (!r.ok) throw new Error(r.metin);
    const n = hesapNotu(h, g.alanlar, r, { bordroYili: "2026" }).metin;
    expect(n).toContain("Bordro yılı = 2026");
    expect(hesapNotunuCoz(n)?.girdi.bordroYili).toBe("2026");
    const icra = KATALOG("icra-dosya");
    expect(hesapNotu(icra, {}, r).metin.split("\n")[0]).toBe("İcra dosya hesabı");
    expect(hesapNotu(h, {}, r).metin).not.toContain("hesabı hesabı");
  });
});

describe("R-6: a package prints a component as its headline", () => {
  it("R-6: icra package with the cover unable to run (no takip day) but the fee computable: the headline is not the fee", () => {
    const r = hesapla("icra-paketi", { alanlar: { ana: "100.000,00" }, listeler: {} });
    if (!r.ok) return; // refusing the whole package is the other correct answer
    const parca = r.parcalar?.find((p) => p.id === "icra-dosya");
    expect(parca?.durum).toBe("red");
    const vekalet = r.parcalar?.find((p) => p.id === "icra-vekalet")?.sonuc?.buyuk;
    expect(r.buyuk).not.toBe(vekalet);
  });

  it("R-6: kira package with the rent difference unable to run: the headline is not the new rent", () => {
    const g = sahteGirdi(KATALOG("kiraartisi"));
    const r = hesapla("kira-paketi", { alanlar: { ...g.alanlar }, listeler: {} });
    if (!r.ok) return;
    const fark = r.parcalar?.find((p) => p.id === "kirafarki");
    expect(fark?.durum).toBe("red");
    const yeniKira = r.parcalar?.find((p) => p.id === "kiraartisi")?.sonuc?.buyuk;
    expect(r.buyuk).not.toBe(yeniKira);
  });
});

describe("R-13: the inverse payroll", () => {
  const TL = (n: number) => Math.round(n * 100) as never;
  const t: BordroTablo = { dilimSiniri: [TL(158000), TL(330000), TL(800000), TL(4300000)], dilimOrani: [15000, 20000, 27000, 35000, 40000], sgk: 14000, issizlik: 1000, damga: 759, sgkTavan: TL(195000), asgari: TL(28075.5), istisna: false };
  it("R-13: returns the SMALLEST gross that reaches the target net (net 502,51 in December: 702,89 reaches it, 702,91 was returned)", () => {
    const net = 50251;
    const donen = nettenBrute(net as never, 12, 0 as never, t)[0]!.brut;
    let enKucuk = -1;
    for (let b = donen - 20; b <= donen; b++) if (bordroAyi(b as never, 12, 0 as never, t).net >= net) { enKucuk = b; break; }
    expect(donen).toBe(enKucuk);
  });
  it("R-13: an unreachable target is refused, not returned as a payroll that misses it", () => {
    const g = sahteGirdi(KATALOG("nettenbrute"));
    // absurd rates a lawyer can type into the SGK fields: 95 % + 6 % of the gross is deducted, so no gross can reach any net
    const r = hesapla("nettenbrute", { alanlar: { ...g.alanlar, sgk: "95", issizlik: "6", net: "10.000,00" } });
    expect(r.ok).toBe(false);
  });
});

describe("R-17: a 2026 expert fee with no table row", () => {
  it("R-17: resmî mode, assignment in 2026, the expert table empty: the program refuses, it does not print the built-in figure", () => {
    const r = hesapla("bilirkisi", { alanlar: { mod: "resmi", kisi: "gercek", merci: "asliye-hukuk", tarih: "2026-05-05" } }, sahteTabloDeposu({ bilirkisi: [] }));
    expect(r.ok).toBe(false);
  });
  it("R-17: a gap inside 2026 (only a July row entered) is not filled from the built-in amounts either", () => {
    const tur = "Asliye hukuk mahkemeleri";
    const r = hesapla("bilirkisi", { alanlar: { mod: "resmi", kisi: "gercek", merci: "asliye-hukuk", tarih: "2026-03-05" } }, sahteTabloDeposu({ bilirkisi: [{ a: `${tur} | 2026-07-01 – 2026-12-31 | deneme`, b: 250000 }] }));
    expect(r.ok).toBe(false);
  });
});

describe("R-19: the missing-tariff sentence names the year that was looked up", () => {
  it("R-19: a 2025 judgment day with no 2025 AAÜT row says 2025, not the year of the button", () => {
    const eski = sahteTabloSatirlari();
    const yalnizIkibinYirmiAlti = (ad: string) => (eski[ad] ?? []).map((x) => ({ a: donemliSatirAdi("2026-01-01", "2026-12-31", x.a), b: x.b }));
    const depo = sahteTabloDeposu({ "aaut-maktu": yalnizIkibinYirmiAlti("aaut-maktu"), "aaut-dilim": yalnizIkibinYirmiAlti("aaut-dilim") });
    const g = sahteGirdi(KATALOG("vekalet"));
    const r = hesapla("vekalet", { alanlar: { ...g.alanlar, yardimGunu: "2025-06-10" } }, depo, GUN);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.metin).toMatch(/girilmedi/);
    expect(r.metin).toContain("2025");
    expect(r.metin).not.toContain("2026");
  });
});

describe("R-20: sermaye artırımı and the dayanak line", () => {
  it("R-20 (rewritten: no hard 0,1 % ceiling for a table value): a Rekabet Kurumu rate that comes from the TABLE is used, with a warning that names the table; a TYPED one above the ceiling still asks for 0,04", () => {
    const eski = sahteTabloSatirlari()["sermaye-giderleri"] ?? [];
    const depo = sahteTabloDeposu({ "sermaye-giderleri": eski.map((x) => (x.a === "Rekabet Kurumu payı oranı" ? { ...x, b: 160 } : x)) });
    const g = sahteGirdi(KATALOG("sermayegider"));
    const r = hesapla("sermayegider", g, depo);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.uyarilar.join("\n")).toContain("Tablodaki Rekabet Kurumu payı oranı %0,16");
    expect(r.uyarilar.join("\n")).not.toMatch(/Alana 0,04 yazın/);
    const yazilan = hesapla("sermayegider", { alanlar: { ...g.alanlar, rekabet: "0,4" } }, depo);
    expect(yazilan.ok).toBe(false);
    if (!yazilan.ok) expect(yazilan.metin).toMatch(/Alana 0,04 yazın/);
  });

  it("R-20: the Dayanak line of a 2027 calculation names the 2027 period it read, not only the review stamp", () => {
    const eski = sahteTabloSatirlari().harclar ?? [];
    const depo = sahteTabloDeposu({ harclar: [...eski, ...eski.map((x) => ({ a: `2027 · ${x.a}`, b: x.b + 100 }))] });
    const g = sahteGirdi(KATALOG("harc"));
    const r = hesapla("harc", g, depo, "2027-03-10");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.dayanak.join("\n")).toMatch(/2027/);
  });
});

describe("R-33 and R-34: the icra cover's fee controls", () => {
  const cover = () => KATALOG("icra-dosya");
  it("R-33: with the flag set, the engine already gives three quarters of the fee", () => {
    const g = sahteGirdi(cover());
    const temel = { ...g.alanlar, vekalet: "", vekaletTarife: "1" }; // the fee box empty, the tariff box ticked
    const tam = hesapla("icra-dosya", { alanlar: temel, listeler: g.listeler });
    const dortteUc = hesapla("icra-dosya", { alanlar: { ...temel, odendiSure: "1" }, listeler: g.listeler });
    expect(tam.ok && dortteUc.ok).toBe(true);
    if (tam.ok && dortteUc.ok) expect(dortteUc.buyuk).not.toBe(tam.buyuk); // passes today: the engine side is fine
  });

  it("R-34 (rewritten: the signed rule stays): an empty help-date reads TODAY's tariff, not the form's 'Hesap günü'; the 'Hesap günü' is the interest day, not the day the help was completed", () => {
    expect(tarifeGunu("icra-dosya", { hesap: "2025-06-01" }, "aaut-maktu", "2026-12-03").gun).toBe("2026-12-03");
    expect(tarifeGunu("icra-dosya", { hesap: "2025-06-01", yardimGunu: "2025-02-01" }, "aaut-maktu", "2026-12-03").gun).toBe("2025-02-01");
  });
  it("R-34: the note on the field and on the package say 'Boşsa bugünün tarifesi', never 'hesap günü'", () => {
    for (const id of ["icra-dosya", "icra-vekalet", "vekalet", "karsi-vekalet", "icra-paketi"]) {
      const not = KATALOG(id).alanlar.find((a) => a.ad === "yardimGunu")?.not ?? "";
      expect(not, id).toContain("Boşsa bugünün tarifesi");
      expect(not, id).not.toContain("hesap günü");
    }
  });
});

describe("R-36: the office-approval badge and the stamp-day defect", () => {
  it("R-36: every calculator that reads the stamp from sgk-parametreleri through DAMGA_ALANI is in DEGISEN_HESAPLAR", () => {
    const damgaOkuyanlar = hesapKatalogu().filter((h) => !h.paket && h.alanlar.some((a) => a.ad === "damga" && a.tablo?.ad === "sgk-parametreleri" && a.tablo.deger === "Damga vergisi oranı")).map((h) => h.id);
    const eksik = damgaOkuyanlar.filter((id) => !DEGISEN_HESAPLAR[id]);
    expect(eksik).toEqual([]);
  });
  it("R-36 (inverted: the fix is in): an approval of ayrımcılık or a bordro given before the 2.22 gate day no longer counts; one given on or after it does", () => {
    for (const id of ["ayrimcilik", "sendikal", "bruttennete", "nettenbrute", "kidem", "ihbar", "iseiade", "kotuniyet"]) {
      expect(onaylandiMi({ [id]: { kim: "AY", zaman: "2026-12-03T10:00:00Z" } } as never, id), id).toBe(false);
      expect(onaylandiMi({ [id]: { kim: "AY", zaman: `${DEGISEN_HESAPLAR[id]!.gun}T10:00:00Z` } } as never, id), id).toBe(true);
    }
  });
  it("R-36: the gate compares the ISTANBUL day: 21:30 UTC on the day before the gate is already the gate day in Istanbul", () => {
    const gun = DEGISEN_HESAPLAR.ayrimcilik!.gun;
    const onceki = new Date(Date.parse(`${gun}T00:00:00Z`) - 3 * 3_600_000).toISOString(); // 21:00 UTC the day before = 00:00 Istanbul on the gate day
    expect(onaylandiMi({ ayrimcilik: { kim: "AY", zaman: onceki } } as never, "ayrimcilik")).toBe(true);
    expect(onaylandiMi({ ayrimcilik: { kim: "AY", zaman: new Date(Date.parse(onceki) - 60_000).toISOString() } } as never, "ayrimcilik")).toBe(false);
  });
});

describe("R-47: the leap-year warning counts the same days as the interest", () => {
  it("R-47: a period that ENDS on 29 February does not warn (the end day is not charged)", () => {
    expect(artikYilUyarisi("2027-03-01", "2028-02-29")).toBeNull();
  });
  it("R-47: a period that ends on 1 March warns", () => {
    expect(artikYilUyarisi("2027-03-01", "2028-03-01")).not.toBeNull();
  });
});
