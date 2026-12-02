import { describe, expect, it } from "vitest";
import { SEKME, baglam, eklenen, sahteDepo, type SahteSecenek } from "../dosya/sahteDepo";
import type { KomutSonuc } from "../ortak";
import { aautKarsilastir, tabloDegeri, tabloDegeriAyrinti, resmiTablo, resmiTabloGuncelIsaretle, resmiTabloSatirDuzelt, resmiTabloSatirEkle, tabloListesi } from "./tablolar";

const FAIZ = { v: 1, satirlar: [{ a: "2026-01-01", b: 24000 }], elle: null, gecmis: [] };
const ayar = (ad: string, j: unknown): SahteSecenek => ({ ayar: [{ anahtar: `resmiTablo.${ad}`, deger: typeof j === "string" ? j : JSON.stringify(j) }] });
const g = (s: SahteSecenek = {}) => baglam(s);
const plan = (r: KomutSonuc) => {
  if (r.durum !== "plan") throw new Error(`plan beklenirdi: ${r.kod}`);
  return r;
};
const kod = (r: KomutSonuc) => (r.durum === "reddedildi" ? { kod: r.kod, alanlar: r.alanlar } : { kod: "plan" });
/** The written DEĞER, parsed. */
const yazilan = (r: KomutSonuc): { v: number; satirlar: { a: string; b: unknown }[]; elle: unknown; gecmis: { z: string; kim: string; ne: string }[] } => {
  const a = plan(r).plan.adimlar[0];
  if (a?.tur === "ekle") return JSON.parse(String(a.degerler.deger));
  if (a?.tur === "yaz") return JSON.parse(String(a.hucreler.find((h) => h.alan === "deger")?.sonra));
  throw new Error("adım yok");
};

describe("resmiTabloSatirEkle", () => {
  it("a first row of a dated table is a new AYARLAR row", () => {
    const r = resmiTabloSatirEkle(g(), { komutId: "k", tablo: "yasal-faiz", a: "01.01.2026", b: "24" });
    expect(plan(r).plan.adimlar[0]).toMatchObject({ tur: "ekle", kayitNo: "resmiTablo.yasal-faiz" });
    expect(eklenen(plan(r).plan, SEKME.ayar)?.degerler.anahtar).toBe("resmiTablo.yasal-faiz");
    expect(yazilan(r)).toEqual({ v: 1, satirlar: [{ a: "2026-01-01", b: 24000 }], elle: null, gecmis: [{ z: "23.11.2026 10:00", kim: "AY", ne: "Eklendi: 01.01.2026 · %24,00" }] });
  });
  it("a second row goes after the first and the history entry goes first", () => {
    const r = resmiTabloSatirEkle(g(ayar("yasal-faiz", FAIZ)), { komutId: "k", tablo: "yasal-faiz", a: "01.04.2026", b: "36,5" });
    const j = yazilan(r);
    expect(j.satirlar).toEqual([{ a: "2026-01-01", b: 24000 }, { a: "2026-04-01", b: 36500 }]);
    expect(j.gecmis[0]?.ne).toBe("Eklendi: 01.04.2026 · %36,50");
    expect(plan(r).plan.adimlar[0]).toMatchObject({ tur: "yaz" });
  });
  it("a parameter table takes a named value: money as kuruş, a rate as yüzde binde", () => {
    expect(yazilan(resmiTabloSatirEkle(g(), { komutId: "k", tablo: "aaut", a: "Maktu asgari ücret", b: "20.000,00" })).satirlar).toEqual([{ a: "Maktu asgari ücret", b: 2000000 }]);
    expect(yazilan(resmiTabloSatirEkle(g(), { komutId: "k", tablo: "aaut", a: "Nispi oran", b: "6" })).satirlar).toEqual([{ a: "Nispi oran", b: 6000 }]);
  });
  it.each([
    ["an unknown table", { tablo: "yok" }, "tablo_yok", undefined],
    ["a table of the program's own data", { tablo: "adli-tatil" }, "tablo_salt_okunur", undefined],
    ["a date that is not one", { a: "31.02.2026" }, "gecersiz_tarih", ["a"]],
    ["a rate that is text", { b: "abc" }, "oran_gecersiz", ["b"]],
    ["a rate of zero", { b: "0" }, "oran_gecersiz", ["b"]],
    ["a rate of four decimals", { b: "24,5555" }, "oran_gecersiz", ["b"]],
    ["a blank key", { a: " " }, "zorunlu_alan", ["a"]],
  ])("%s is refused", (_a, ek, beklenen, alanlar) => {
    expect(kod(resmiTabloSatirEkle(g(), { komutId: "k", tablo: "yasal-faiz", a: "01.01.2026", b: "24", ...ek }))).toEqual({ kod: beklenen, alanlar });
  });
  it("parameter refusals and a repeated row", () => {
    expect(kod(resmiTabloSatirEkle(g(), { komutId: "k", tablo: "aaut", a: "Başka", b: "1" })).kod).toBe("deger_adi_yok");
    expect(kod(resmiTabloSatirEkle(g(), { komutId: "k", tablo: "aaut", a: "Maktu asgari ücret", b: "-5" }))).toEqual({ kod: "tutar_gecersiz", alanlar: ["b"] });
    expect(kod(resmiTabloSatirEkle(g(), { komutId: "k", tablo: "aaut", a: "Maktu asgari ücret", b: "10,555" })).kod).toBe("tutar_gecersiz");
    expect(kod(resmiTabloSatirEkle(g(ayar("yasal-faiz", FAIZ)), { komutId: "k", tablo: "yasal-faiz", a: "01.01.2026", b: "30" })).kod).toBe("satir_var");
  });
  it("an unreadable stored value is treated as none: the row replaces it", () => {
    const r = resmiTabloSatirEkle(g(ayar("yasal-faiz", "not json")), { komutId: "k", tablo: "yasal-faiz", a: "01.01.2026", b: "24" });
    const a = plan(r).plan.adimlar[0];
    expect(a).toMatchObject({ tur: "yaz" });
    expect(a?.tur === "yaz" && a.hucreler[0]?.once).toBe("not json");
    expect(yazilan(r).satirlar).toHaveLength(1);
  });
  it("an office whose connection file has no AYARLAR tab says so", () => {
    expect(kod(resmiTabloSatirEkle(g({ ayarYok: true }), { komutId: "k", tablo: "yasal-faiz", a: "01.01.2026", b: "24" })).kod).toBe("sekme_yok");
  });
});

describe("resmiTabloSatirDuzelt", () => {
  const D = (ek: object) => ({ komutId: "k", tablo: "yasal-faiz", eskiA: "2026-01-01", a: "01.01.2026", b: "25", ...ek });
  it("a rate is corrected and the history says from what to what", () => {
    const j = yazilan(resmiTabloSatirDuzelt(g(ayar("yasal-faiz", FAIZ)), D({})));
    expect(j.satirlar).toEqual([{ a: "2026-01-01", b: 25000 }]);
    expect(j.gecmis[0]?.ne).toBe("Düzeltildi: 01.01.2026 · %24,00 → 01.01.2026 · %25,00");
  });
  it("the date is the key: a row moves to another date", () => {
    expect(yazilan(resmiTabloSatirDuzelt(g(ayar("yasal-faiz", FAIZ)), D({ a: "15.01.2026", b: "24" }))).satirlar).toEqual([{ a: "2026-01-15", b: 24000 }]);
  });
  it("refusals", () => {
    const iki = { ...FAIZ, satirlar: [...FAIZ.satirlar, { a: "2026-04-01", b: 30000 }] };
    expect(kod(resmiTabloSatirDuzelt(g(ayar("yasal-faiz", iki)), D({ eskiA: "2026-04-01", b: "30" }))).kod).toBe("satir_var");
    expect(kod(resmiTabloSatirDuzelt(g(ayar("yasal-faiz", FAIZ)), D({ eskiA: "2027-01-01", a: "01.01.2027" }))).kod).toBe("satir_yok");
    expect(kod(resmiTabloSatirDuzelt(g(ayar("yasal-faiz", FAIZ)), D({ b: "24" }))).kod).toBe("degisiklik_yok");
    expect(kod(resmiTabloSatirDuzelt(g(), D({ tablo: "adli-tatil" }))).kod).toBe("tablo_salt_okunur");
  });
});

describe("resmiTabloGuncelIsaretle", () => {
  it("stamps the table as current by hand; an earlier stamp is replaced and both are in the history", () => {
    const j = yazilan(resmiTabloGuncelIsaretle(g(ayar("aaut", { v: 1, satirlar: [{ a: "Maktu asgari ücret", b: 2000000 }], elle: { kim: "SK", z: "22.11.2026 09:00" }, gecmis: [{ z: "22.11.2026 09:00", kim: "SK", ne: "Elle güncel olarak işaretlendi" }] })), { komutId: "k", tablo: "aaut" }));
    expect(j.elle).toEqual({ kim: "AY", z: "23.11.2026 10:00" });
    expect(j.gecmis.map((x) => x.ne)).toEqual(["Elle güncel olarak işaretlendi", "Elle güncel olarak işaretlendi"]);
  });
  it("an empty table cannot be called current; an unknown table is refused", () => {
    expect(kod(resmiTabloGuncelIsaretle(g(), { komutId: "k", tablo: "aaut" })).kod).toBe("tablo_bos");
    expect(kod(resmiTabloGuncelIsaretle(g(), { komutId: "k", tablo: "yok" })).kod).toBe("tablo_yok");
  });
});

describe("queries", () => {
  it("resmiTablo: no row, a stored value in reading order, a broken value", () => {
    expect(resmiTablo(sahteDepo(), "aaut")).toMatchObject({ satirlar: [], elle: null, gecmis: [], kayitli: false, bozuk: false });
    const t = resmiTablo(sahteDepo(ayar("yasal-faiz", { v: 1, satirlar: [{ a: "2026-04-01", b: 36500 }, { a: "2026-01-01", b: 24000 }], elle: null, gecmis: [] })), "yasal-faiz");
    expect(t?.kayitli).toBe(true);
    expect(t?.satirlar.map((s) => s.a)).toEqual(["2026-01-01", "2026-04-01"]);
    expect(resmiTablo(sahteDepo(ayar("yasal-faiz", "not json")), "yasal-faiz")).toMatchObject({ kayitli: false, bozuk: true, satirlar: [] });
    expect(resmiTablo(sahteDepo(ayar("yasal-faiz", { v: 2, satirlar: [], gecmis: [] })), "yasal-faiz")).toMatchObject({ kayitli: false, bozuk: true });
    expect(resmiTablo(sahteDepo(), "bilinmeyen")).toBeNull();
  });
  it("aautKarsilastir: below, equal, no table, no amount, the newest history day", () => {
    const aaut = (elle: object | null, gecmis: object[] = []) => resmiTablo(sahteDepo(ayar("aaut", { v: 1, satirlar: [{ a: "Maktu asgari ücret", b: 2000000 }], elle, gecmis })), "aaut");
    expect(aautKarsilastir(1500000, aaut({ kim: "AY", z: "23.11.2026 10:00" }))).toEqual({ tur: "alti", asgari: 2000000, tarih: "2026-11-23" });
    expect(aautKarsilastir(2000000, aaut({ kim: "AY", z: "23.11.2026 10:00" }))).toMatchObject({ tur: "ustunde" });
    expect(aautKarsilastir(1500000, resmiTablo(sahteDepo(), "aaut"))).toEqual({ tur: "yok" });
    expect(aautKarsilastir(null, aaut({ kim: "AY", z: "23.11.2026 10:00" }))).toEqual({ tur: "yok" });
    expect(aautKarsilastir(2500000, aaut(null, [{ z: "20.11.2026 07:00", kim: "AY", ne: "x" }]))).toEqual({ tur: "ustunde", asgari: 2000000, tarih: "2026-11-20" });
  });
  it("tabloListesi: values missing, stored, an empty stored list, the read-only tables", () => {
    const l = tabloListesi(sahteDepo(ayar("aaut", { v: 1, satirlar: [{ a: "Nispi oran", b: 6000 }], elle: null, gecmis: [{ z: "23.11.2026 10:00", kim: "AY", ne: "x" }] })));
    expect(l.find((x) => x.ad === "aaut")).toMatchObject({ durum: "Kayıtlı", son: "23.11.2026 10:00" });
    expect(l.find((x) => x.ad === "yasal-faiz")).toMatchObject({ durum: "Değer yok" });
    expect(l.find((x) => x.ad === "adli-tatil")).toMatchObject({ salt: true, durum: "Kayıtlı" });
    expect(tabloListesi(sahteDepo(ayar("aaut", { v: 1, satirlar: [], elle: null, gecmis: [] }))).find((x) => x.ad === "aaut")?.durum).toBe("Değer yok");
  });
});

describe("index tables (TÜFE, Yİ-ÜFE) and rows approved from an official source", () => {
  it("an index is a plain number with two decimals, never a percent", () => {
    const r = resmiTabloSatirEkle(g(), { komutId: "k", tablo: "tufe", a: "01.10.2026", b: "3150,1" });
    expect(yazilan(r)).toMatchObject({ satirlar: [{ a: "2026-10-01", b: 3150100 }] });
    expect(yazilan(r).gecmis[0]?.ne).toBe("Eklendi: 01.10.2026 · 3150,10");
    expect(kod(resmiTabloSatirEkle(g(), { komutId: "k", tablo: "tufe", a: "01.10.2026", b: "3150,123" }))).toEqual({ kod: "oran_gecersiz", alanlar: ["b"] });
  });
  it("the history says where the value came from and who approved it", () => {
    const r = resmiTabloSatirEkle(g(), { komutId: "k", tablo: "ticari-avans", a: "01.01.2027", b: "48,25", kaynak: "TCMB EVDS · TP.APIFON4" });
    expect(yazilan(r).gecmis[0]?.ne).toBe("Eklendi: 01.01.2027 · %48,25 · kaynak TCMB EVDS · TP.APIFON4 · onaylayan AY");
  });
  it("a different value for a day the table has is a correction with the same note", () => {
    const j = { v: 1, satirlar: [{ a: "2026-10-01", b: 3100000 }], elle: null, gecmis: [] };
    const r = resmiTabloSatirDuzelt(g(ayar("tufe", j)), { komutId: "k", tablo: "tufe", eskiA: "2026-10-01", a: "01.10.2026", b: "3150,10", kaynak: "TCMB EVDS" });
    expect(yazilan(r).gecmis[0]?.ne).toBe("Düzeltildi: 01.10.2026 · 3100,00 → 01.10.2026 · 3150,10 · kaynak TCMB EVDS · onaylayan AY");
  });
});

describe("dated gross wages",()=>{
  const ad="2030-01-01 – 2030-06-30";
  const veri={v:1,satirlar:[{a:ad,b:10000}],elle:null,gecmis:[]};
  it("prevents an overlapping approval, accepts an adjacent half-year and leaves the original intact",()=>{
    const ek=(a:string)=>resmiTabloSatirEkle(g(ayar("asgari-ucret",veri)),{komutId:"k",tablo:"asgari-ucret",a,b:"200",kaynak:"Örnek yayın"});
    expect(kod(ek("2030-06-30 – 2030-12-31")).kod).toBe("satir_var");
    expect(yazilan(ek("2030-07-01 – 2030-12-31")).satirlar).toEqual([...veri.satirlar,{a:"2030-07-01 – 2030-12-31",b:20000}]);
  });
  it("rejects a correction if the value reviewed has changed",()=>{
    const r=resmiTabloSatirDuzelt(g(ayar("asgari-ucret",veri)),{komutId:"k",tablo:"asgari-ucret",a:ad,eskiA:ad,b:"200",beklenenB:"90"});
    expect(kod(r).kod).toBe("cakisma");
  });
});

describe("manuel bilirkişilik tarifesi", () => {
  const aa = "Asliye hukuk mahkemeleri | 2030-01-01 – 2030-06-30 | RG örneği";
  const veri = { v: 1, satirlar: [{ a: aa, b: 123400 }], elle: null, gecmis: [] };
  const ek = (a: string) => resmiTabloSatirEkle(g(ayar("bilirkisi", veri)), { komutId: "k", tablo: "bilirkisi", a, b: "2.000", kaynak: "RG örneği" });
  it("retains the previous tariff and blocks concurrent date coverage for the same court", () => {
    expect(kod(ek("Asliye hukuk mahkemeleri | 2030-06-30 – 2030-12-31 | RG ek")).kod).toBe("satir_var");
    expect(yazilan(ek("Asliye hukuk mahkemeleri | 2030-07-01 – 2030-12-31 | RG ek")).satirlar).toHaveLength(2);
    expect(yazilan(ek("Ağır ceza mahkemeleri | 2030-01-01 – 2030-06-30 | RG örneği")).satirlar).toHaveLength(2);
  });
});

it("stores the GİB year and preserves distinct money and percentage units", () => {
  const field = (a:string,b:string) => yazilan(resmiTabloSatirEkle(g(),{komutId:"k",tablo:"gelir-vergisi",a,b,kaynak:"2026 GİB, GVK m.103"})).satirlar[0];
  expect(field("2026 · 1. dilim oranı","15")).toEqual({a:"2026 · 1. dilim oranı",b:15000});
  expect(field("2026 · 1. dilim üst sınırı","190000")).toEqual({a:"2026 · 1. dilim üst sınırı",b:19000000});
});

describe("tabloDegeri · the dated lookup (C-3.5)", () => {
  const depo = (ad: string, satirlar: { a: string; b: number | string }[], gecmis: { z: string; kim: string; ne: string }[] = []) => g(ayar(ad, { v: 1, satirlar, elle: null, gecmis })).depo;

  it("a rate row holds from its day until the day before the next row; the last row has no end and is not 'after'", () => {
    const d = depo("yasal-faiz", [{ a: "2026-01-01", b: 24000 }, { a: "2026-04-01", b: 36500 }]);
    expect(tabloDegeri(d, "yasal-faiz", "2026-02-10")).toMatchObject({ deger: 24000, donem: { bas: "2026-01-01", bit: "2026-03-31" }, sonrasi: false });
    const son = tabloDegeri(d, "yasal-faiz", "2026-12-01");
    expect(son).toMatchObject({ deger: 36500, donem: { bas: "2026-04-01" }, sonrasi: false });
    expect(son?.donem.bit).toBeUndefined();
    expect(tabloDegeri(d, "yasal-faiz", "2025-12-31")).toBeNull();
  });

  it("an index row is one month; a day after the last month gives the last row marked sonrasi, a gap or an earlier day gives nothing", () => {
    const d = depo("tufe", [{ a: "2026-08-01", b: 3000000 }, { a: "2026-10-01", b: 3050000 }]);
    expect(tabloDegeri(d, "tufe", "2026-08-15")).toMatchObject({ deger: 3000000, donem: { bas: "2026-08-01", bit: "2026-08-31" }, sonrasi: false });
    expect(tabloDegeri(d, "tufe", "2026-12-01")).toMatchObject({ deger: 3050000, donem: { bas: "2026-10-01", bit: "2026-10-31" }, sonrasi: true });
    expect(tabloDegeri(d, "tufe", "2026-09-10")).toBeNull();
    expect(tabloDegeri(d, "tufe", "2026-07-15")).toBeNull();
  });

  it("a period-named row (severance ceiling, minimum wage) answers inside its period and says sonrasi after the last", () => {
    const d = depo("kidem-tavani", [{ a: "2026-01-01 – 2026-06-30", b: 4000000 }, { a: "2026-07-01 – 2026-12-31", b: 5000000 }]);
    expect(tabloDegeri(d, "kidem-tavani", "2026-03-01")).toMatchObject({ deger: 4000000, donem: { bas: "2026-01-01", bit: "2026-06-30" }, sonrasi: false });
    expect(tabloDegeri(d, "kidem-tavani", "2026-12-31")).toMatchObject({ deger: 5000000, sonrasi: false });
    expect(tabloDegeri(d, "kidem-tavani", "2027-02-01")).toMatchObject({ deger: 5000000, donem: { bas: "2026-07-01", bit: "2026-12-31" }, sonrasi: true });
    expect(tabloDegeri(d, "kidem-tavani", "2025-06-01")).toBeNull();
    expect(tabloDegeri(depo("asgari-ucret", [{ a: "2026-01-01 – 2026-12-31", b: 2000000 }]), "asgari-ucret", "2026-05-05")).toMatchObject({ deger: 2000000 });
  });

  it("the one undated severance row stored before the table was dated reads as its half-year", () => {
    const d = depo("kidem-tavani", [{ a: "Kıdem tazminatı tavanı", b: 5000000 }]);
    expect(tabloDegeri(d, "kidem-tavani", "2026-09-01")).toMatchObject({ deger: 5000000, donem: { bas: "2026-07-01", bit: "2026-12-31" }, sonrasi: false });
  });

  it("two rows holding the same day give nothing (never a guess)", () => {
    const d = depo("asgari-ucret", [{ a: "2026-01-01 – 2026-12-31", b: 2000000 }, { a: "2026-07-01 – 2026-12-31", b: 2500000 }]);
    expect(tabloDegeri(d, "asgari-ucret", "2026-08-01")).toBeNull();
  });

  it("a yearly tariff row is found by its year and the value's name", () => {
    const d = depo("gelir-vergisi", [{ a: "2025 · 1. dilim oranı", b: 15000 }, { a: "2026 · 1. dilim oranı", b: 15000 }, { a: "2026 · 2. dilim oranı", b: 20000 }]);
    expect(tabloDegeri(d, "gelir-vergisi", "2026-05-05", "2. dilim oranı")).toMatchObject({ deger: 20000, donem: { bas: "2026-01-01", bit: "2026-12-31" }, sonrasi: false });
    expect(tabloDegeri(d, "gelir-vergisi", "2027-03-01", "2. dilim oranı")).toMatchObject({ deger: 20000, sonrasi: true });
    expect(tabloDegeri(d, "gelir-vergisi", "2026-05-05")).toBeNull();
    expect(tabloDegeri(d, "gelir-vergisi", "2024-05-05", "1. dilim oranı")).toBeNull();
  });

  it("the source comes from the approval line of the history, else the table's title", () => {
    const d = depo("yasal-faiz", [{ a: "2026-01-01", b: 24000 }], [{ z: "01.12.2026 10:00", kim: "AY", ne: "Eklendi: 01.01.2026 · %24,00 · kaynak TCMB · onaylayan AY" }]);
    expect(tabloDegeri(d, "yasal-faiz", "2026-02-01")?.kaynak).toBe("TCMB");
    const e = depo("yasal-faiz", [{ a: "2026-01-01", b: 24000 }]);
    expect(tabloDegeri(e, "yasal-faiz", "2026-02-01")?.kaynak).toBe("Yasal faiz");
  });

  it("gives nothing for an unknown table, an empty table, a value name the table does not hold, or a bad day", () => {
    expect(tabloDegeri(g().depo, "yok", "2026-01-01")).toBeNull();
    expect(tabloDegeri(g().depo, "yasal-faiz", "2026-01-01")).toBeNull();
    expect(tabloDegeri(depo("kdv-oranlari", [{ a: "Genel KDV oranı", b: 20000 }]), "kdv-oranlari", "2026-01-01", "1. indirimli KDV oranı")).toBeNull();
    expect(tabloDegeri(depo("kdv-oranlari", [{ a: "Genel KDV oranı", b: 20000 }]), "kdv-oranlari", "2026-01-01")).toBeNull();
    expect(tabloDegeri(depo("yasal-faiz", [{ a: "2026-01-01", b: 24000 }]), "yasal-faiz", "31.02.2026")).toBeNull();
  });

  // 20-K-03 (replaces the old "an undated table gives nothing"): C-tablo says an undated row is the fallback for every day
  it("an undated row (a single value) answers every day, with a period that has no start", () => {
    const d = depo("kdv-oranlari", [{ a: "Genel KDV oranı", b: 20000 }]);
    for (const gun of ["1999-01-01", "2026-01-01", "2031-12-31"]) {
      expect(tabloDegeri(d, "kdv-oranlari", gun, "Genel KDV oranı")).toMatchObject({ deger: 20000, donem: { bas: "0001-01-01" }, sonrasi: false });
    }
    // a table with one value name answers without being asked for it
    expect(tabloDegeri(depo("stopaj-oranlari", [{ a: "Serbest meslek stopaj oranı", b: 20000 }]), "stopaj-oranlari", "2026-05-05")?.deger).toBe(20000);
  });

  it("a yearly table never falls back to an undated cell (no evidence of its tax year)", () => {
    expect(tabloDegeri(depo("gelir-vergisi", [{ a: "1. dilim oranı", b: 15000 }]), "gelir-vergisi", "2026-05-01", "1. dilim oranı")).toBeNull();
  });

  it("the detail says a clash apart from a missing row", () => {
    const d = depo("kidem-tavani", [{ a: "2026-01-01 – 2026-06-30", b: 1 }, { a: "2026-03-01 – 2026-12-31", b: 2 }]);
    expect(tabloDegeriAyrinti(d, "kidem-tavani", "2026-04-01").durum).toBe("cakisma");
    expect(tabloDegeriAyrinti(d, "kidem-tavani", "2025-04-01").durum).toBe("yok");
    expect(tabloDegeriAyrinti(d, "kidem-tavani", "2026-02-01")).toMatchObject({ durum: "var", anahtar: "2026-01-01 – 2026-06-30" });
  });
});
