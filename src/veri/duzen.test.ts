import { describe, expect, it } from "vitest";
import type { Deger } from "../cekirdek/kayit";
import type { SheetsPlug } from "../google/sheets";
import { sheetsSahte, type SahteSheets } from "../google/sheets.sahte";
import { BILINEN_ADIM_IDLERI, DUZEN_ADIMLARI, sonucTuruKurali } from "../sema/duzen";
import { duzenPlanla, duzenUygula, sekmeRolu, type DuzenDosyaGirdi, type DuzenSekmeGirdi } from "./duzen";
import { kaydiOku } from "./duzenIstek";

const F = "dosyaDosyasi0000001";
const DAVA = 11;
let kimlik = 1000;
const yeniKimlik = () => ++kimlik;

const davaSekme = (): DuzenSekmeGirdi => ({ sekmeId: DAVA, baslik: "DAVALAR", tur: "DAVALAR", baslikSatiri: 1, veriBaslangici: 2, kayitBasliklari: ["KCD NO", "KAYIT NO"] });
const girdi = (o: Partial<DuzenDosyaGirdi> = {}): DuzenDosyaGirdi => ({ dosya: "dosya", dosyaId: F, sekmeler: [davaSekme()], anaBuro: "KCD", ekip: ["AY", "SK"], ...o });

function eskiDava(): Deger[][] {
  return [["KCD NO", "MÜVEKKİL", "DURUM", "KAPANIŞ TARİHİ", "KARŞI TARAF"], ["D-0001", "Ada", "Derdest", "", "X"], ["D-0002", "Ali", "Kapandı", "01.02.2026", "Y"]];
}
function kur(dava: Deger[][] = eskiDava()): SahteSheets {
  const f = sheetsSahte();
  f.dosyaKur(F, "Dosya", { DAVALAR: dava, SİLİNENLER: [["SİLİNME TARİHİ"]] }, { sekmeIdleri: { DAVALAR: DAVA } });
  return f;
}
const ids = (p: Awaited<ReturnType<typeof duzenPlanla>>) => (p.ok ? p.deger.birimler.map((b) => `${b.birim}:${b.durum}`) : []);

describe("the table of steps", () => {
  it("has the 78 steps of the contract: numbers 1 to 79 without 42, each id once", () => {
    expect(DUZEN_ADIMLARI).toHaveLength(78);
    expect(new Set(DUZEN_ADIMLARI.map((a) => a.id)).size).toBe(78);
    expect(DUZEN_ADIMLARI.map((a) => a.no)).toEqual([...Array.from({ length: 41 }, (_, i) => i + 1), ...Array.from({ length: 37 }, (_, i) => i + 43)]);
    expect(BILINEN_ADIM_IDLERI.has("dosya.etiketler")).toBe(true);
  });
  it("never adds the Soorgla column", () => {
    expect(DUZEN_ADIMLARI.some((a) => a.tur === "sutunEkle" && /soorgla/i.test(a.baslik))).toBe(false);
  });
  it("puts a dropdown on a program column as strict and every other as a warning", () => {
    for (const a of DUZEN_ADIMLARI) if (a.tur === "sutunEkle" && a.sert) expect(a.id).toBe("kayitlar.sureKaynak");
  });
});

describe("plan: reads, never writes", () => {
  it("lists what each tab needs, and holds back the probe-dependent step", async () => {
    const f = kur();
    const p = await duzenPlanla(f, girdi());
    expect(p.ok).toBe(true);
    const l = ids(p);
    expect(l).toContain("dosya.etiketler@davalar:uygulanacak");
    expect(l).toContain("dosya.davaDegeri@davalar:uygulanacak");
    expect(l).toContain("dosya.gizliKimlik@davalar:kosullu");
    expect(l).toContain("dosya.durumListe@davalar:uygulanacak");
    expect(l.some((x) => x.startsWith("dosya.alacak"))).toBe(false); // İCRA only
    expect(l.some((x) => x.startsWith("durusma."))).toBe(false); // another file
  });

  it("an effect that is already there is only to be recorded", async () => {
    const f = kur([["KCD NO", "MÜVEKKİL", "DURUM", "ETİKETLER"], ["D-0001", "Ada", "Derdest", "acil"]]);
    expect(ids(await duzenPlanla(f, girdi()))).toContain("dosya.etiketler@davalar:kaydedilecek");
  });

  it("a heading that appears twice is for a person to look at", async () => {
    const f = kur([["KCD NO", "ETİKETLER", "ETİKETLER"], ["D-0001", "a", "b"]]);
    const p = await duzenPlanla(f, girdi());
    expect(p.ok && p.deger.birimler.find((b) => b.birim === "dosya.etiketler@davalar")).toMatchObject({ durum: "elle", neden: "Başlık iki kez geçiyor: ETİKETLER" });
  });

  it("reads a heading by its folded form: case, spaces and the Turkish letters do not matter", async () => {
    const f = kur([["KCD NO", " Etiketler ", "karşı  vekil"], ["D-0001", "a", "b"]]);
    const l = ids(await duzenPlanla(f, girdi()));
    expect(l).toContain("dosya.etiketler@davalar:kaydedilecek");
    expect(l).toContain("dosya.karsiVekil@davalar:kaydedilecek");
  });

  it("does nothing in a file of the wrong language, and nothing in a file a newer version wrote", async () => {
    const f = sheetsSahte();
    f.dosyaKur(F, "D", { DAVALAR: eskiDava() }, { sekmeIdleri: { DAVALAR: DAVA }, locale: "en_US" });
    const p = await duzenPlanla(f, girdi());
    expect(p.ok && p.deger.dilYanlis).toBe(true);
    const g = kur();
    g.metaKoy(F, "kcd-duzen", JSON.stringify({ v: 1, adim: ["gelecek.adim@davalar", "dosya.etiketler@davalar"] }));
    const q = await duzenPlanla(g, girdi());
    expect(q.ok && q.deger.yeniSurum).toEqual(["gelecek.adim@davalar"]);
  });
});

describe("apply", () => {
  it("adds each column at the far right, with its format, in order, and proves it by reading back", async () => {
    const f = kur();
    const plan = await duzenPlanla(f, girdi());
    if (!plan.ok) throw new Error("beklenmedik");
    const r = await duzenUygula(f, plan.deger, yeniKimlik);
    expect(r.red).toBeUndefined();
    expect(r.sonuclar.filter((x) => x.sonuc === "hata")).toEqual([]);
    const baslik = f.hucreler(F, "DAVALAR")[0] ?? [];
    expect(baslik.slice(0, 5)).toEqual(["KCD NO", "MÜVEKKİL", "DURUM", "KAPANIŞ TARİHİ", "KARŞI TARAF"]);
    expect(baslik.slice(5, 9)).toEqual(["ETİKETLER", "KARŞI VEKİL", "ÇATIŞMA KONTROLÜ", "KAPANIŞ NEDENİ"]);
    expect(baslik).toContain("DAVA DEĞERİ");
    const y = f.yapiOku(F).sekmeler.find((s) => s.sekmeId === DAVA);
    const col = (b: string) => baslik.indexOf(b);
    expect(y?.bicimler[col("DAVA DEĞERİ")]).toBe("#,##0.00");
    expect(y?.bicimler[col("BİLDİRİM GEREKMİYOR")]).toBe("dd.mm.yyyy");
    expect(y?.bicimler[col("ETİKETLER")]).toBe("@");
  });

  it("puts a warning dropdown on DURUM, warning protection on the program columns and freezes the heading row", async () => {
    const f = kur();
    const plan = await duzenPlanla(f, girdi());
    if (!plan.ok) throw new Error("beklenmedik");
    await duzenUygula(f, plan.deger, yeniKimlik);
    const y = f.yapiOku(F).sekmeler.find((s) => s.sekmeId === DAVA);
    expect(y?.dogrulamalar.find((d) => d.sutun === 2)).toEqual({ sutun: 2, liste: true, sert: false });
    expect(y?.donukSatir).toBe(1);
    const baslik = f.hucreler(F, "DAVALAR")[0] ?? [];
    const korunan = new Set(y?.korumalar.filter((k) => k.yalnizUyari && k.aciklama.startsWith("kcd-duzen: ")).map((k) => baslik[k.baslangicSutun]));
    expect(korunan).toEqual(new Set(["KCD NO", "KAYNAK"]));
  });

  it("records every unit in kcd-duzen, and never changes an existing cell or moves a heading", async () => {
    const f = kur();
    const once = JSON.stringify(f.hucreler(F, "DAVALAR").map((r) => r.slice(0, 5)));
    const plan = await duzenPlanla(f, girdi());
    if (!plan.ok) throw new Error("beklenmedik");
    await duzenUygula(f, plan.deger, yeniKimlik);
    expect(JSON.stringify(f.hucreler(F, "DAVALAR").map((r) => r.slice(0, 5)))).toBe(once);
    const kayit = kaydiOku(f.yapiOku(F).meta["kcd-duzen"]);
    expect(kayit).toContain("dosya.etiketler@davalar");
    expect(kayit).toContain("dosya.baslikSabit@davalar");
    expect(kayit.some((k) => k.startsWith("dosya.gizliKimlik"))).toBe(false);
  });

  it("run again: everything is already there, nothing is written", async () => {
    const f = kur();
    const p1 = await duzenPlanla(f, girdi());
    if (!p1.ok) throw new Error("beklenmedik");
    await duzenUygula(f, p1.deger, yeniKimlik);
    const yazlar: number[] = [];
    const izle: SheetsPlug = { ...f, duzenle: async (d, i) => { yazlar.push(i.length); return f.duzenle(d, i); } };
    const p2 = await duzenPlanla(izle, girdi());
    expect(p2.ok && p2.deger.birimler.filter((b) => b.durum === "uygulanacak")).toEqual([]);
    if (!p2.ok) throw new Error("beklenmedik");
    await duzenUygula(izle, p2.deger, yeniKimlik);
    expect(yazlar).toEqual([]);
  });

  it("an effect that exists but is not recorded is recorded without writing a second column", async () => {
    const f = kur([["KCD NO", "MÜVEKKİL", "DURUM", "ETİKETLER"], ["D-0001", "Ada", "Derdest", "acil"]]);
    const p = await duzenPlanla(f, girdi());
    if (!p.ok) throw new Error("beklenmedik");
    const r = await duzenUygula(f, p.deger, yeniKimlik);
    expect(r.sonuclar.find((x) => x.birim === "dosya.etiketler@davalar")?.sonuc).toBe("kaydedildi");
    expect((f.hucreler(F, "DAVALAR")[0] ?? []).filter((h) => h === "ETİKETLER")).toHaveLength(1);
    expect(f.hucreler(F, "DAVALAR")[1]?.[3]).toBe("acil");
  });

  it("a step that cannot be applied blocks only itself", async () => {
    const f = kur([["KCD NO", "ETİKETLER", "ETİKETLER", "DURUM"], ["D-0001", "a", "b", "Derdest"]]);
    const p = await duzenPlanla(f, girdi());
    if (!p.ok) throw new Error("beklenmedik");
    const r = await duzenUygula(f, p.deger, yeniKimlik);
    expect(r.sonuclar.find((x) => x.birim === "dosya.etiketler@davalar")?.sonuc).toBe("elle");
    expect(r.sonuclar.find((x) => x.birim === "dosya.karsiVekil@davalar")?.sonuc).toBe("uygulandi");
  });

  it("a batch the service refuses is one failed step, and the run goes on", async () => {
    const f = kur();
    let n = 0;
    const plug: SheetsPlug = { ...f, duzenle: async (d, i) => (++n === 1 ? { ok: false, kod: "baglanti_yok" } : f.duzenle(d, i)) };
    const p = await duzenPlanla(plug, girdi());
    if (!p.ok) throw new Error("beklenmedik");
    const r = await duzenUygula(plug, p.deger, yeniKimlik);
    expect(r.sonuclar.filter((x) => x.sonuc === "hata")).toHaveLength(1);
    expect(r.sonuclar.filter((x) => x.sonuc === "uygulandi").length).toBeGreaterThan(5);
  });

  it("a batch the service accepts but does not apply is not called done", async () => {
    const f = kur();
    const plug: SheetsPlug = { ...f, duzenle: async () => ({ ok: true, deger: undefined }) };
    const p = await duzenPlanla(plug, girdi());
    if (!p.ok) throw new Error("beklenmedik");
    const r = await duzenUygula(plug, p.deger, yeniKimlik);
    expect(r.sonuclar.length).toBeGreaterThan(5);
    expect(r.sonuclar.every((x) => x.sonuc === "hata" && x.neden === "Etki okunamadı")).toBe(true);
    expect((f.hucreler(F, "DAVALAR")[0] ?? []).length).toBe(5);
  });

  it("a cell that changes during a step makes the read-back refuse to call it done", async () => {
    const f = kur();
    const plug: SheetsPlug = { ...f, duzenle: async (d, i) => { const r = await f.duzenle(d, i); f.elleYaz(F, "DAVALAR", 2, 2, "birisi değiştirdi"); return r; } };
    const p = await duzenPlanla(plug, girdi());
    if (!p.ok) throw new Error("beklenmedik");
    const r = await duzenUygula(plug, p.deger, yeniKimlik);
    expect(r.sonuclar[0]).toMatchObject({ sonuc: "hata", neden: "Var olan bir hücre ya da başlık değişti" });
  });

  it("refuses everything in a file of the wrong language or one a newer version wrote", async () => {
    const f = kur();
    f.metaKoy(F, "kcd-duzen", JSON.stringify({ v: 1, adim: ["gelecek.adim@davalar"] }));
    const p = await duzenPlanla(f, girdi());
    if (!p.ok) throw new Error("beklenmedik");
    const r = await duzenUygula(f, p.deger, yeniKimlik);
    expect(r.sonuclar.every((x) => x.sonuc === "elle")).toBe(true);
    expect((f.hucreler(F, "DAVALAR")[0] ?? []).length).toBe(5);
  });

  it("protects only the columns that are not yet protected", async () => {
    const f = kur();
    f.metaKoy(F, "x", "y");
    await f.duzenle(F, [{ addProtectedRange: { protectedRange: { range: { sheetId: DAVA, startColumnIndex: 0, endColumnIndex: 1 }, description: "kcd-duzen: eski", warningOnly: true } } }]);
    const p = await duzenPlanla(f, girdi());
    if (!p.ok) throw new Error("beklenmedik");
    await duzenUygula(f, p.deger, yeniKimlik);
    const k = f.yapiOku(F).sekmeler.find((s) => s.sekmeId === DAVA)?.korumalar ?? [];
    expect(k.filter((x) => x.baslangicSutun === 0)).toHaveLength(1);
  });
});

describe("new tabs", () => {
  const G = "gelirDosyasi00000001";
  function gelir(ek: Record<string, Deger[][]> = {}): SahteSheets {
    const f = sheetsSahte();
    f.dosyaKur(G, "Gelir", { "KCD Tahsilatlar": [["KCD NO"]], ...ek }, { sekmeIdleri: { "KCD Tahsilatlar": 21 } });
    return f;
  }
  const g = (bagli: DuzenSekmeGirdi[]): DuzenDosyaGirdi => ({ dosya: "gelir", dosyaId: G, sekmeler: bagli, anaBuro: "KCD", ekip: [] });
  const tahsilat: DuzenSekmeGirdi = { sekmeId: 21, baslik: "KCD Tahsilatlar", tur: "TAHSILAT", baslikSatiri: 1, veriBaslangici: 2, kayitBasliklari: ["KCD NO"] };

  it("adds the missing TAKSİTLER tab with its headings and its kcd-sekme mark", async () => {
    const f = gelir();
    const p = await duzenPlanla(f, g([tahsilat]));
    if (!p.ok) throw new Error("beklenmedik");
    expect(p.deger.birimler.find((b) => b.adim.id === "gelir.taksitler")?.durum).toBe("uygulanacak");
    await duzenUygula(f, p.deger, yeniKimlik);
    const y = f.yapiOku(G).sekmeler.find((s) => s.ad === "TAKSİTLER");
    expect(y?.meta["kcd-sekme"]).toBe('{"rol":"taksitler"}');
    expect(f.hucreler(G, "TAKSİTLER")[0]).toEqual(["ANLAŞMA NO", "TAKSİT NO", "VADE", "TUTAR", "DURUM", "TAHSİLAT NO"]);
    expect(y?.donukSatir).toBe(1);
  });

  it("recognises a tab by its mark or its binding, and sends an unmarked same-name tab to a person", async () => {
    const f = gelir();
    const p1 = await duzenPlanla(f, g([tahsilat]));
    if (!p1.ok) throw new Error("beklenmedik");
    await duzenUygula(f, p1.deger, yeniKimlik);
    expect(ids(await duzenPlanla(f, g([tahsilat])))).toContain("gelir.taksitler@taksitler:uygulanmis");
    const ayni = gelir({ TAKSİTLER: [["ANLAŞMA NO"]] });
    const p2 = await duzenPlanla(ayni, g([tahsilat]));
    expect(p2.ok && p2.deger.birimler.find((b) => b.adim.id === "gelir.taksitler")?.durum).toBe("elle");
    const bagli = await duzenPlanla(ayni, g([tahsilat, { sekmeId: 99, baslik: "TAKSİTLER", tur: "TAKSITLER", baslikSatiri: 1, veriBaslangici: 2, kayitBasliklari: [] }]));
    expect(bagli.ok && bagli.deger.birimler.find((b) => b.adim.id === "gelir.taksitler")?.durum).toBe("kaydedilecek");
  });
});

describe("back-fill", () => {
  const R = "durusmaDosyasi0000001";
  const sekme: DuzenSekmeGirdi = { sekmeId: 31, baslik: "DURUŞMALAR", tur: "DURUSMALAR", baslikSatiri: 1, veriBaslangici: 2, kayitBasliklari: ["KCD NO"] };
  const girdiD: DuzenDosyaGirdi = { dosya: "durusma", dosyaId: R, sekmeler: [sekme], anaBuro: "KCD", ekip: ["AY"] };

  it("reads the rule", () => {
    expect([sonucTuruKurali("Duruşma ertelendi"), sonucTuruKurali("Karar verildi"), sonucTuruKurali("Yapılmadı, hakim izinli"), sonucTuruKurali("Tanık dinlendi"), sonucTuruKurali("")]).toEqual(["Ertelendi", "Karar", "Yapılamadı", "", ""]);
  });

  it("fills only blank cells where the sentence is clear, and touches nothing else", async () => {
    const f = sheetsSahte();
    f.dosyaKur(R, "Duruşma", { DURUŞMALAR: [["KCD NO", "SONUÇ", "SONUÇ TÜRÜ"], ["E-1", "ertelendi", ""], ["E-2", "tanık dinlendi", ""], ["E-3", "karar", "Ara karar"], ["E-4", "", ""]] }, { sekmeIdleri: { DURUŞMALAR: 31 } });
    const p = await duzenPlanla(f, girdiD);
    if (!p.ok) throw new Error("beklenmedik");
    expect(p.deger.birimler.find((b) => b.adim.id === "durusma.sonucTuruDoldur")?.durum).toBe("uygulanacak");
    const r = await duzenUygula(f, p.deger, yeniKimlik);
    expect(r.sonuclar.find((x) => x.birim === "durusma.sonucTuruDoldur@durusmalar")?.sonuc).toBe("uygulandi");
    expect(f.hucreler(R, "DURUŞMALAR").slice(1).map((x) => x[2])).toEqual(["Ertelendi", "", "Ara karar", ""]);
  });
});

describe("a year tab has its own unit", () => {
  it("names the unit with the year", () => {
    expect(sekmeRolu({ sekmeId: 1, baslik: "BİTEN 2026", tur: "BITEN", baslikSatiri: 1, veriBaslangici: 2, kayitBasliklari: [] })).toBe("biten:2026");
    expect(sekmeRolu(davaSekme())).toBe("davalar");
  });
});
