import { describe, expect, it } from "vitest";
import { alanYaz, esasNo, tara, tarafAdi, taraflar, tarihYaz, telefon, type TaramaSatiri } from "./index";

/** docs/VERITABANI.md §8.2c: one test per row of the table, with the examples the table gives. */

describe("§8.2c · several parties in one name", () => {
  it.each([
    ["1- SERHAT ATEŞCİDİR 2- ORHAN CERTEL", ["Serhat Ateşcidir", "Orhan Certel"]],
    ["1) Ali Veli 2) Ayşe Fatma", ["Ali Veli", "Ayşe Fatma"]],
    ["Ali Veli; Ayşe Fatma", ["Ali Veli", "Ayşe Fatma"]],
    ["Ali Veli / Ayşe Fatma", ["Ali Veli", "Ayşe Fatma"]],
    ["2. Matbaacılar", ["Matbaacılar"]],
  ])("%j", (g, adlar) => {
    const t = taraflar(g);
    expect(t.adlar).toEqual(adlar);
    expect(t.deger).toBe(adlar.join("; "));
    expect(taraflar(t.deger).deger).toBe(t.deger);
  });
  it("ve diğerleri is a mark, in lower case, not a name", () => {
    const t = taraflar("ALİ VELİ; AYŞE FATMA VE DİĞERLERİ");
    expect(t).toMatchObject({ adlar: ["Ali Veli", "Ayşe Fatma"], veDigerleri: true, deger: "Ali Veli; Ayşe Fatma ve diğerleri" });
    expect(taraflar(t.deger)).toMatchObject({ deger: t.deger, veDigerleri: true });
  });
  it("a hyphen with a space on either side between two names or a name and a company is two parties", () => {
    expect(taraflar("BFM Metal - Furkan Dügen").adlar).toEqual(["BFM Metal", "Furkan Dügen"]);
    expect(taraflar("Egeos Spa- Berrak Akkoç").adlar).toEqual(["Egeos Spa", "Berrak Akkoç"]);
    expect(taraflar("Haksan - Zorkaya").adlar).toEqual(["Haksan", "Zorkaya"]);
  });
  it.each([
    ["Muscan-Gül Kentsel", "Muscan-Gül Kentsel"],
    ["Paribu-Kriptomeda", "Paribu-Kriptomeda"],
    ["KU-TEM", "Ku-Tem"],
    ["SERVİ-USA", "Servi-Usa"],
  ])("a hyphen with no spaces inside one name stays one name: %j", (g, b) => {
    expect(taraflar(g).adlar).toEqual([b]);
    expect(tarafAdi(g).soru).toBeUndefined();
  });
  it("the cell rule gives the joined form and asks nothing", () => {
    expect(tarafAdi("1- ALİ KAYA 2- AYŞE HANIM")).toMatchObject({ deger: "Ali Kaya; Ayşe Hanım", parcalar: ["Ali Kaya", "Ayşe Hanım"] });
    expect(alanYaz("muvekkil", "ad", "1- ALİ VELİ 2- AYŞE FATMA", { ekip: [] })).toMatchObject({ deger: "Ali Veli; Ayşe Fatma", degisti: true });
  });
});

describe("§8.2c · esas", () => {
  it.each([
    ["2023/23587 Sor No", { deger: "2023/23587", tur: "Soruşturma" }],
    ["2023/23587 Sor. No", { deger: "2023/23587", tur: "Soruşturma" }],
    ["2023/23587 Soruşturma", { deger: "2023/23587", tur: "Soruşturma" }],
    ["2026/41 D.İş", { deger: "2026/41", tur: "Değişik iş" }],
    ["2026/41 D. İş", { deger: "2026/41", tur: "Değişik iş" }],
    ["2026/41 Değişik İş", { deger: "2026/41", tur: "Değişik iş" }],
    ["2025/14 İflas", { deger: "2025/14", tur: "İflas" }],
    ["2013/26205 Eski 2025/18866 ESAS", { deger: "2025/18866", eski: "2013/26205" }],
    ["2025/385 E.", { deger: "2025/385" }],
    ["K. 2026/12", { deger: "2026/12" }],
  ])("%j", (g, beklenen) => {
    const r = esasNo(g);
    expect(r).toMatchObject(beklenen);
    expect(r.soru).toBeUndefined();
    expect(esasNo(r.deger).deger).toBe(r.deger);
  });
  it("3015/250151001988 is not a court esas: kept as typed", () => {
    expect(esasNo("3015/250151001988")).toMatchObject({ deger: "3015/250151001988", birakildi: "esasDegil", degisti: false });
  });
  it("in a table cell the kind goes to the row's note, once", () => {
    const satir = (not: string): TaramaSatiri => ({ tur: "durusma", kayitNo: "E-0001", alanlar: { esas: "2023/23587 Sor No", not } });
    const a = tara([satir("")], { ekip: [] });
    expect(a.duzeltmeler).toContainEqual({ tur: "durusma", kayitNo: "E-0001", alan: "esas", eski: "2023/23587 Sor No", yeni: "2023/23587" });
    expect(a.duzeltmeler).toContainEqual({ tur: "durusma", kayitNo: "E-0001", alan: "not", eski: "", yeni: "Esas türü: Soruşturma" });
    const b = tara([satir("Esas türü: Soruşturma")], { ekip: [] });
    expect(b.duzeltmeler.some((d) => d.alan === "not")).toBe(false);
    const c = tara([{ tur: "dosya", kayitNo: "D-0001", dosyaTuru: "dava", alanlar: { esas: "2013/26205 Eski 2025/18866 ESAS", not: "x" } }], { ekip: [] });
    expect(c.duzeltmeler.find((d) => d.alan === "not")?.yeni).toBe("x; Eski esas: 2013/26205");
  });
});

describe("§8.2c · dates", () => {
  it.each([
    ["15.11.2026 10:55", "15.11.2026", "2026-11-15", "10:55"],
    ["2026-11-24T22:06:00+03:00", "24.11.2026", "2026-11-24", "22:06"],
    ["2026-11-24T22:30:00Z", "25.11.2026", "2026-11-25", "01:30"],
    ["22/072025", "22.07.2025", "2025-07-22", undefined],
    ["17/11/2026", "17.11.2026", "2026-11-17", undefined],
  ])("%j", (g, deger, iso, saat) => {
    const r = tarihYaz(g);
    expect(r).toMatchObject({ deger, iso });
    expect(r.saat).toBe(saat);
    expect(tarihYaz(r.deger).deger).toBe(r.deger);
  });
  it.each(["13/20/2025", "31/09/2024"])("no such day %j is kept as typed, the date empty", (g) => {
    expect(tarihYaz(g)).toMatchObject({ deger: g, birakildi: "gecersizTarih", degisti: false });
  });
  it("a date cell holding an hour gives the hour to the row's hour field when it is empty", () => {
    const satir = (saat: string): TaramaSatiri => ({ tur: "durusma", kayitNo: "E-0001", alanlar: { tarih: "15.11.2026 10:55", saat } });
    const a = tara([satir("")], { ekip: [] });
    expect(a.duzeltmeler).toContainEqual({ tur: "durusma", kayitNo: "E-0001", alan: "tarih", eski: "15.11.2026 10:55", yeni: "15.11.2026" });
    expect(a.duzeltmeler).toContainEqual({ tur: "durusma", kayitNo: "E-0001", alan: "saat", eski: "", yeni: "10:55" });
    expect(tara([satir("09:00")], { ekip: [] }).duzeltmeler.some((d) => d.alan === "saat")).toBe(false);
  });
});

describe("§8.2c · durum, people, phones, Turkish capitals", () => {
  it("Aday is a state of a müvekkil", () => {
    expect(alanYaz("muvekkil", "durum", "aday", { ekip: [] })).toMatchObject({ deger: "Aday", degisti: true });
    expect(alanYaz("muvekkil", "durum", "Aday", { ekip: [] })?.birakildi).toBeUndefined();
  });
  it.each(["ALİ YÜCEAKTAŞ", "MÖ"])("sorumlu %j is not in the team: kept as typed, counted", (g) => {
    const r = alanYaz("dosya", "sorumlu", g, { ekip: [{ kisa: "AD", ad: "Asena Doğan" }] });
    expect(r).toMatchObject({ deger: g, degisti: false, birakildi: "ekipDisi" });
    expect(r?.soru).toBeUndefined();
  });
  it("a number abroad is stored in international form; two numbers are first and second", () => {
    expect(telefon("+1 (310) 710-8662")).toMatchObject({ deger: "+1 310 710 8662" });
    expect(telefon("0532 123 45 67 / +44 20 7946 0958")).toMatchObject({ deger: "+90 532 123 45 67; +44 20 7946 0958", parcalar: ["+90 532 123 45 67", "+44 20 7946 0958"] });
    expect(telefon("+1 (310) 710-8662").soru).toBeUndefined();
  });
  it("a capital word with I in a Turkish name follows Turkish capitals", () => {
    expect(tarafAdi("TASARRUF MEVDUATI SİGORTA FONU").deger).toBe("Tasarruf Mevduatı Sigorta Fonu");
    expect(tarafAdi("TASARRUF MEVDUATI SİGORTA FONU")).toMatchObject({ degisti: true });
    expect(tarafAdi("Tasarruf Mevduatı Sigorta Fonu").degisti).toBe(false);
  });
  it("a word with q, w or x is not made Turkish", () => {
    expect(tarafAdi("WILLIAM ŞAHİN").deger).toBe("William Şahin");
  });
});

describe("§8.2c · a scan of every example asks nothing", () => {
  const satirlar: TaramaSatiri[] = [
    { tur: "muvekkil", kayitNo: "M-0001", alanlar: { ad: "1- SERHAT ATEŞCİDİR 2- ORHAN CERTEL", telefon: "+1 (310) 710-8662", sorumlu: "MÖ", durum: "aday" } },
    { tur: "muvekkil", kayitNo: "M-0002", alanlar: { ad: "BFM Metal - Furkan Dügen", telefon: "0532 123 45 67 / 0212 555 11 22", sorumlu: "ALİ YÜCEAKTAŞ" } },
    { tur: "muvekkil", kayitNo: "M-0003", alanlar: { ad: "TASARRUF MEVDUATI SİGORTA FONU" } },
    { tur: "dosya", kayitNo: "D-0001", dosyaTuru: "dava", alanlar: { esas: "3015/250151001988", karsi: "Muscan-Gül Kentsel", acilis: "22/072025", kapanis: "13/20/2025" } },
    { tur: "dosya", kayitNo: "D-0002", dosyaTuru: "dava", alanlar: { esas: "2013/26205 Eski 2025/18866 ESAS", karsi: "2. Matbaacılar", not: "" } },
    { tur: "durusma", kayitNo: "E-0001", alanlar: { esas: "2026/41 D.İş", tarih: "2026-11-24T22:06:00+03:00", saat: "", davali: "Egeos Spa- Berrak Akkoç ve diğerleri" } },
  ];
  const s = tara(satirlar, { ekip: [{ kisa: "AD", ad: "Asena Doğan" }] });
  it("has no question, and what is kept as typed is counted by kind", () => {
    expect(s.sorular).toEqual([]);
    expect(s.birakilanlar.map((b) => `${b.kayitNo}.${b.alan}:${b.birakildi}`).sort()).toEqual(["D-0001.esas:esasDegil", "D-0001.kapanis:gecersizTarih", "M-0001.sorumlu:ekipDisi", "M-0002.sorumlu:ekipDisi"]);
  });
  it("applying the corrections and scanning again changes nothing", () => {
    const duzgun = satirlar.map((r) => ({ ...r, alanlar: { ...r.alanlar, ...Object.fromEntries(s.duzeltmeler.filter((d) => d.kayitNo === r.kayitNo).map((d) => [d.alan, d.yeni])) } }));
    expect(tara(duzgun, { ekip: [{ kisa: "AD", ad: "Asena Doğan" }] }).duzeltmeler).toEqual([]);
  });
});
