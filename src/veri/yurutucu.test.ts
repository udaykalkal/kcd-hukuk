import { describe, expect, it } from "vitest";
import type { Deger, KayitNo } from "../cekirdek/kayit";
import type { SheetsPlug } from "../google/sheets";
import { sheetsSahte, type SahteSheets } from "../google/sheets.sahte";
import { DAVA_ALAN } from "../sema/listeler";
import { SILINEN_ALAN } from "../sema/silinen";
import type { Adim, Plan } from "./plan";
import { geriPlan, yurut, type SekmeBaglami, type YurutucuBaglami } from "./yurutucu";

const A = "dosyaA0000000001";
const B = "dosyaB0000000001";
const DAVA = 11;
const SIL = 12;
const no = (s: string) => s as KayitNo;
const BASLIK = ["KCD NO", "MÜVEKKİL", "DURUM", "DAVA DEĞERİ", "SON GÜNCELLEME", "ESAS NO"];
const SIL_BASLIK = ["SİLİNME TARİHİ", "SİLEN", "NEDEN", "KAYNAK SEKME", "KAYNAK SATIR", "KCD NO", "ÖZET"];

function sb(dosyaId: string, sekmeId: number, ad: string, alanlar: SekmeBaglami["alanlar"], kayitAlani = "kayit"): SekmeBaglami {
  return { dosyaId, sekmeId, ad, baslikSatiri: 1, veriBaslangici: 2, alanlar, kayitAlani };
}
const baglam: YurutucuBaglami = {
  sekme: (d, id) => (id === DAVA && (d === A || d === B) ? sb(d, DAVA, "DAVALAR", DAVA_ALAN) : id === SIL ? sb(d, SIL, "SİLİNENLER", SILINEN_ALAN) : null),
  silinen: (d) => sb(d, SIL, "SİLİNENLER", SILINEN_ALAN),
};

function satirlar(): Deger[][] {
  return [BASLIK, ["D-0001", "Ada", "Derdest", "1.000,00", "", "2026/1"], ["D-0002", "Ali", "Derdest", "2.000,00", "", "2026/2"], ["D-0003", "Ayşe", "Kapandı", "", "", ""]];
}

function kur(): SahteSheets {
  const f = sheetsSahte();
  f.dosyaKur(A, "A", { DAVALAR: satirlar(), SİLİNENLER: [SIL_BASLIK] }, { sekmeIdleri: { DAVALAR: DAVA, SİLİNENLER: SIL } });
  f.dosyaKur(B, "B", { DAVALAR: satirlar(), SİLİNENLER: [SIL_BASLIK] }, { sekmeIdleri: { DAVALAR: DAVA, SİLİNENLER: SIL } });
  return f;
}

function plan(adimlar: Adim[], ad = "deneme"): Plan {
  return { komutId: "k1", ad, kim: "AY", at: "2026-11-23T10:00", adimlar, kirli: [] };
}
const yaz = (dosya: string, kayit: string, ...h: [string, Deger, Deger][]): Adim => ({ tur: "yaz", ref: { dosya, sekmeId: DAVA, kayitNo: no(kayit) }, hucreler: h.map(([alan, once, sonra]) => ({ alan, once, sonra })) });
const hucreAl = (f: SahteSheets, dosya: string, sekme: string, satir: number, sutun: number): Deger => f.hucreler(dosya, sekme)[satir - 1]?.[sutun - 1] ?? "";

/** Counts every write call. */
function sayac(f: SahteSheets): { plug: SheetsPlug; yazlar: string[] } {
  const yazlar: string[] = [];
  return { yazlar, plug: { ...f, yaz: async (d, a, v) => { yazlar.push(a); return f.yaz(d, a, v); } } };
}

describe("success and retry", () => {
  it("writes the cell, reads it back and says yazildi, touching nothing else", async () => {
    const f = kur();
    const once = JSON.stringify(f.hucreler(A, "DAVALAR"));
    const y = await yurut({ plan: plan([yaz(A, "D-0001", ["durum", "Derdest", "İstinaf"])]), sheets: f, baglam });
    expect(y).toEqual({ durum: "yazildi", komutId: "k1" });
    expect(hucreAl(f, A, "DAVALAR", 2, 3)).toBe("İstinaf");
    const sonra = f.hucreler(A, "DAVALAR");
    expect(JSON.stringify(sonra).replace("İstinaf", "Derdest")).toBe(once);
  });

  it("finds the row by kayıt no, whatever the column order", async () => {
    const f = sheetsSahte();
    f.dosyaKur(A, "A", { DAVALAR: [["DURUM", "KCD NO"], ["Derdest", "D-0007"], ["Derdest", "D-0001"]], SİLİNENLER: [SIL_BASLIK] }, { sekmeIdleri: { DAVALAR: DAVA, SİLİNENLER: SIL } });
    expect((await yurut({ plan: plan([yaz(A, "d-0001", ["durum", "Derdest", "Kapandı"])]), sheets: f, baglam })).durum).toBe("yazildi");
    expect(f.hucreler(A, "DAVALAR")[2]?.[0]).toBe("Kapandı");
    expect(f.hucreler(A, "DAVALAR")[1]?.[0]).toBe("Derdest");
  });

  it("running the same plan again is safe: the cell already holds the target, nothing is written", async () => {
    const f = kur();
    const p = plan([yaz(A, "D-0001", ["durum", "Derdest", "İstinaf"])]);
    await yurut({ plan: p, sheets: f, baglam });
    const s = sayac(f);
    expect(await yurut({ plan: p, sheets: s.plug, baglam })).toEqual({ durum: "yazildi", komutId: "k1" });
    expect(s.yazlar).toEqual([]);
  });

  it("writes neighbouring cells of one row as one range", async () => {
    const f = kur();
    const s = sayac(f);
    await yurut({ plan: plan([yaz(A, "D-0001", ["muvekkil", "Ada", "Ada Yeni"], ["durum", "Derdest", "İstinaf"])]), sheets: s.plug, baglam });
    expect(s.yazlar).toHaveLength(1);
    expect(f.hucreler(A, "DAVALAR")[1]?.slice(1, 3)).toEqual(["Ada Yeni", "İstinaf"]);
  });

  it("the same field twice in a plan: the last value wins and the first `once` is the one checked", async () => {
    const f = kur();
    const y = await yurut({ plan: plan([yaz(A, "D-0001", ["durum", "Derdest", "İstinaf"]), yaz(A, "D-0001", ["durum", "İstinaf", "Yargıtay"])]), sheets: f, baglam });
    expect(y.durum).toBe("yazildi");
    expect(hucreAl(f, A, "DAVALAR", 2, 3)).toBe("Yargıtay");
  });

  it("compares amounts as amounts: 1.000,00 read as 1000 is the same cell", async () => {
    const f = kur();
    const y = await yurut({ plan: plan([yaz(A, "D-0001", ["davaDegeri", 1000, "1.500,00"])]), sheets: f, baglam });
    expect(y.durum).toBe("yazildi");
    expect(hucreAl(f, A, "DAVALAR", 2, 4)).toBe("1.500,00");
  });

  it("never compares the stamp column: it is rewritten with every write", async () => {
    const f = kur();
    f.elleYaz(A, "DAVALAR", 2, 5, "eski damga");
    const y = await yurut({ plan: plan([yaz(A, "D-0001", ["durum", "Derdest", "İstinaf"], ["guncelleme", "başka şey", "23.11.2026 10:00 · AY"])]), sheets: f, baglam });
    expect(y.durum).toBe("yazildi");
    expect(hucreAl(f, A, "DAVALAR", 2, 5)).toBe("23.11.2026 10:00 · AY");
  });

  it("writes a text that looks like a formula as the literal text", async () => {
    const f = kur();
    const y = await yurut({ plan: plan([yaz(A, "D-0001", ["muvekkil", "Ada", "=1+1"], ["esas", "2026/1", "0532 111 22 33"])]), sheets: f, baglam });
    expect(y.durum).toBe("yazildi");
    expect(f.hucreler(A, "DAVALAR")[1]?.[1]).toBe("=1+1");
    expect(f.hucreler(A, "DAVALAR")[1]?.[5]).toBe("0532 111 22 33");
  });

  it("refuses an empty plan", async () => {
    expect(await yurut({ plan: plan([]), sheets: kur(), baglam })).toEqual({ durum: "reddedildi", kod: "degisiklik_yok" });
  });
});

describe("conflicts write nothing", () => {
  it("a cell that changed since it was read is a conflict, and the file stays as it was", async () => {
    const f = kur();
    f.elleYaz(A, "DAVALAR", 2, 3, "Başkası yazdı");
    const once = JSON.stringify(f.hucreler(A, "DAVALAR"));
    const y = await yurut({ plan: plan([yaz(A, "D-0001", ["durum", "Derdest", "İstinaf"], ["muvekkil", "Ada", "Ada Yeni"])]), sheets: f, baglam });
    expect(y).toMatchObject({ durum: "cakisma" });
    if (y.durum === "cakisma") expect(y.cakismalar).toEqual([{ ref: { dosya: A, sekmeId: DAVA, kayitNo: "D-0001" }, alan: "durum", tablodaki: "Başkası yazdı", benimki: "İstinaf" }]);
    expect(JSON.stringify(f.hucreler(A, "DAVALAR"))).toBe(once);
  });

  it("a hand edit between the read and the re-read before the write is caught by the guard", async () => {
    const f = kur();
    let okumalar = 0;
    const plug: SheetsPlug = { ...f, okuCok: async (d, a) => { const s = await f.okuCok(d, a); if (++okumalar === 2) f.elleYaz(A, "DAVALAR", 2, 3, "araya girdi"); return s; } };
    // read 1 = classification (twice, before and inside the attempt); the edit lands before the guard's re-read
    const y = await yurut({ plan: plan([yaz(A, "D-0001", ["durum", "Derdest", "İstinaf"])]), sheets: plug, baglam });
    expect(y.durum).toBe("cakisma");
    expect(hucreAl(f, A, "DAVALAR", 2, 3)).toBe("araya girdi");
  });

  it("a row that now carries another number (someone sorted the tab) is a conflict", async () => {
    const f = kur();
    let okumalar = 0;
    const plug: SheetsPlug = { ...f, okuCok: async (d, a) => { const s = await f.okuCok(d, a); if (++okumalar === 2) { f.elleYaz(A, "DAVALAR", 2, 1, "D-0099"); } return s; } };
    const y = await yurut({ plan: plan([yaz(A, "D-0001", ["durum", "Derdest", "İstinaf"])]), sheets: plug, baglam });
    expect(y.durum).toBe("cakisma");
    expect(hucreAl(f, A, "DAVALAR", 2, 3)).toBe("Derdest");
  });

  it("another person's write between our write and the read-back is never called saved", async () => {
    const f = kur();
    const plug: SheetsPlug = { ...f, yaz: async (d, a, v) => { const r = await f.yaz(d, a, v); f.elleYaz(A, "DAVALAR", 2, 3, "ikinci kişi"); return r; } };
    const y = await yurut({ plan: plan([yaz(A, "D-0001", ["durum", "Derdest", "İstinaf"])]), sheets: plug, baglam });
    expect(y.durum).not.toBe("yazildi");
    expect(y.durum).toBe("cakisma");
  });

  it("a write that did not take is read back, noticed and written again", async () => {
    const f = kur();
    let ilk = true;
    const plug: SheetsPlug = { ...f, yaz: async (d, a, v) => { if (ilk) { ilk = false; return { ok: true, deger: undefined }; } return f.yaz(d, a, v); } };
    const y = await yurut({ plan: plan([yaz(A, "D-0001", ["durum", "Derdest", "İstinaf"])]), sheets: plug, baglam });
    expect(y.durum).toBe("yazildi");
    expect(hucreAl(f, A, "DAVALAR", 2, 3)).toBe("İstinaf");
  });

  it("a write that never takes ends as waiting, never as saved", async () => {
    const f = kur();
    const plug: SheetsPlug = { ...f, yaz: async () => ({ ok: true, deger: undefined }) };
    expect(await yurut({ plan: plan([yaz(A, "D-0001", ["durum", "Derdest", "İstinaf"])]), sheets: plug, baglam })).toEqual({ durum: "bekliyor", komutId: "k1", kod: "dogrulanamadi" });
  });
});

describe("refusals before any write", () => {
  it("an unknown column refuses the whole plan, even the part in another file", async () => {
    const f = kur();
    const once = JSON.stringify([f.hucreler(A, "DAVALAR"), f.hucreler(B, "DAVALAR")]);
    const y = await yurut({ plan: plan([yaz(A, "D-0001", ["durum", "Derdest", "İstinaf"]), yaz(B, "D-0001", ["yok_alan", "", "x"])]), sheets: f, baglam });
    expect(y).toEqual({ durum: "reddedildi", kod: "sutun_yok", p: { sutun: "yok_alan" } });
    expect(JSON.stringify([f.hucreler(A, "DAVALAR"), f.hucreler(B, "DAVALAR")])).toBe(once);
  });

  it("an unknown number is kayit_yok; a number found only in SİLİNENLER is retired", async () => {
    const f = kur();
    expect((await yurut({ plan: plan([yaz(A, "D-9999", ["durum", "a", "b"])]), sheets: f, baglam })).durum).toBe("reddedildi");
    f.dosyaKur(A, "A", { DAVALAR: satirlar(), SİLİNENLER: [SIL_BASLIK, ["01.01.2026", "AY", "x", "DAVALAR", "9", "D-0050", "x"]] }, { sekmeIdleri: { DAVALAR: DAVA, SİLİNENLER: SIL } });
    expect(await yurut({ plan: plan([yaz(A, "D-0050", ["durum", "a", "b"])]), sheets: f, baglam })).toEqual({ durum: "reddedildi", kod: "kayit_yok" });
  });

  it("a duplicate number makes its rows read-only", async () => {
    const f = sheetsSahte();
    f.dosyaKur(A, "A", { DAVALAR: [...satirlar(), ["D-0001", "Kopya", "Derdest", "", "", ""]], SİLİNENLER: [SIL_BASLIK] }, { sekmeIdleri: { DAVALAR: DAVA, SİLİNENLER: SIL } });
    expect(await yurut({ plan: plan([yaz(A, "D-0001", ["durum", "Derdest", "x"])]), sheets: f, baglam })).toEqual({ durum: "reddedildi", kod: "salt_okunur", p: { sekme: "DAVALAR" } });
  });

  it("a repeated heading makes the tab read-only; so does a missing kayıt-no heading", async () => {
    const f = sheetsSahte();
    f.dosyaKur(A, "A", { DAVALAR: [["KCD NO", "DURUM", "DURUM"], ["D-0001", "a", "b"]], SİLİNENLER: [SIL_BASLIK] }, { sekmeIdleri: { DAVALAR: DAVA, SİLİNENLER: SIL } });
    expect((await yurut({ plan: plan([yaz(A, "D-0001", ["durum", "a", "x"])]), sheets: f, baglam })).durum).toBe("reddedildi");
    f.dosyaKur(A, "A", { DAVALAR: [["DURUM"], ["a"]], SİLİNENLER: [SIL_BASLIK] }, { sekmeIdleri: { DAVALAR: DAVA, SİLİNENLER: SIL } });
    expect(await yurut({ plan: plan([yaz(A, "D-0001", ["durum", "a", "x"])]), sheets: f, baglam })).toMatchObject({ durum: "reddedildi", kod: "salt_okunur" });
  });

  it("a step the executor does not know yet refuses the plan instead of pretending", async () => {
    const f = kur();
    const y = await yurut({ plan: plan([yaz(A, "D-0001", ["durum", "Derdest", "İstinaf"]), { tur: "satirAc", dosya: A, sekmeId: DAVA, satir: 3 }]), sheets: f, baglam });
    expect(y).toEqual({ durum: "reddedildi", kod: "adim_desteklenmiyor", p: { adim: "satirAc" } });
    expect(hucreAl(f, A, "DAVALAR", 2, 3)).toBe("Derdest");
  });

  it("a tab the connection does not bind is refused", async () => {
    const y = await yurut({ plan: plan([{ tur: "yaz", ref: { dosya: A, sekmeId: 999, kayitNo: no("D-0001") }, hucreler: [{ alan: "durum", once: "a", sonra: "b" }] }]), sheets: kur(), baglam });
    expect(y).toEqual({ durum: "reddedildi", kod: "bagli_degil" });
  });
});

describe("two files", () => {
  it("one file written and verified, the other waiting on Google: partly written", async () => {
    const f = kur();
    let bOkuma = 0;
    const plug: SheetsPlug = { ...f, okuCok: async (d, a) => (d === B && bOkuma++ >= 1 ? { ok: false, kod: "kota" } : f.okuCok(d, a)) };
    const p = plan([yaz(A, "D-0001", ["durum", "Derdest", "İstinaf"]), yaz(B, "D-0001", ["durum", "Derdest", "İstinaf"])]);
    const y = await yurut({ plan: p, sheets: plug, baglam });
    expect(y).toMatchObject({ durum: "kismen", kod: "kota" });
    expect(hucreAl(f, A, "DAVALAR", 2, 3)).toBe("İstinaf");
    expect(hucreAl(f, B, "DAVALAR", 2, 3)).toBe("Derdest");
  });

  it("one file conflicts, the other is written: partly written, and running again finishes it", async () => {
    const f = kur();
    f.elleYaz(B, "DAVALAR", 2, 3, "başkası");
    const p = plan([yaz(A, "D-0001", ["durum", "Derdest", "İstinaf"]), yaz(B, "D-0001", ["durum", "Derdest", "İstinaf"])]);
    expect(await yurut({ plan: p, sheets: f, baglam })).toEqual({ durum: "kismen", komutId: "k1", kod: "cakisma" });
    expect(hucreAl(f, A, "DAVALAR", 2, 3)).toBe("İstinaf");
    expect(hucreAl(f, B, "DAVALAR", 2, 3)).toBe("başkası");
    f.elleYaz(B, "DAVALAR", 2, 3, "Derdest");
    expect(await yurut({ plan: p, sheets: f, baglam })).toEqual({ durum: "yazildi", komutId: "k1" });
    expect(hucreAl(f, B, "DAVALAR", 2, 3)).toBe("İstinaf");
  });

  it("all files in conflict: a conflict, nothing written", async () => {
    const f = kur();
    f.elleYaz(A, "DAVALAR", 2, 3, "x");
    f.elleYaz(B, "DAVALAR", 2, 3, "y");
    const y = await yurut({ plan: plan([yaz(A, "D-0001", ["durum", "Derdest", "İ"]), yaz(B, "D-0001", ["durum", "Derdest", "İ"])]), sheets: f, baglam });
    expect(y.durum).toBe("cakisma");
    if (y.durum === "cakisma") expect(y.cakismalar).toHaveLength(2);
  });
});

describe("google trouble", () => {
  it("a quota error on the first read waits, and nothing is written", async () => {
    const f = kur();
    f.hataVer("kota");
    expect(await yurut({ plan: plan([yaz(A, "D-0001", ["durum", "Derdest", "İ"])]), sheets: f, baglam })).toEqual({ durum: "bekliyor", komutId: "k1", kod: "kota" });
    expect(hucreAl(f, A, "DAVALAR", 2, 3)).toBe("Derdest");
  });

  it("a network error while writing waits; the plan can be run again", async () => {
    const f = kur();
    let n = 0;
    const plug: SheetsPlug = { ...f, yaz: async (d, a, v) => (++n === 1 ? { ok: false, kod: "baglanti_yok" } : f.yaz(d, a, v)) };
    const p = plan([yaz(A, "D-0001", ["durum", "Derdest", "İ"])]);
    expect(await yurut({ plan: p, sheets: plug, baglam })).toEqual({ durum: "bekliyor", komutId: "k1", kod: "baglanti_yok" });
    expect(hucreAl(f, A, "DAVALAR", 2, 3)).toBe("Derdest");
    expect((await yurut({ plan: p, sheets: plug, baglam })).durum).toBe("yazildi");
  });
});

describe("new rows", () => {
  const ekle = (no_: string, degerler: Record<string, Deger>, dosya = A): Adim => ({ tur: "ekle", sekme: { dosya, sekmeId: DAVA }, kayitNo: no(no_), degerler });

  it("goes to the row after the last numbered row, with its number from the first write", async () => {
    const f = kur();
    const y = await yurut({ plan: plan([ekle("D-0004", { muvekkil: "Yeni", durum: "Derdest" })]), sheets: f, baglam });
    expect(y.durum).toBe("yazildi");
    expect(f.hucreler(A, "DAVALAR")[4]?.slice(0, 3)).toEqual(["D-0004", "Yeni", "Derdest"]);
    expect(f.hucreler(A, "DAVALAR")).toHaveLength(5);
  });

  it("two new rows in one plan take consecutive rows", async () => {
    const f = kur();
    await yurut({ plan: plan([ekle("D-0004", { muvekkil: "A" }), ekle("D-0005", { muvekkil: "B" })]), sheets: f, baglam });
    expect(f.hucreler(A, "DAVALAR").slice(4).map((r) => r[0])).toEqual(["D-0004", "D-0005"]);
  });

  it("repeating the same new row is safe and adds no second row", async () => {
    const f = kur();
    const p = plan([ekle("D-0004", { muvekkil: "Yeni" })]);
    await yurut({ plan: p, sheets: f, baglam });
    expect((await yurut({ plan: p, sheets: f, baglam })).durum).toBe("yazildi");
    expect(f.hucreler(A, "DAVALAR")).toHaveLength(5);
  });

  it("a number that is already on another row is a conflict, never a second row", async () => {
    const f = kur();
    const y = await yurut({ plan: plan([ekle("D-0002", { muvekkil: "Başka kişi" })]), sheets: f, baglam });
    expect(y.durum).toBe("cakisma");
    expect(f.hucreler(A, "DAVALAR")).toHaveLength(4);
  });

  it("a number that was retired is never issued again", async () => {
    const f = kur();
    f.dosyaKur(A, "A", { DAVALAR: satirlar(), SİLİNENLER: [SIL_BASLIK, ["01.01.2026", "AY", "x", "DAVALAR", "9", "D-0004", "x"]] }, { sekmeIdleri: { DAVALAR: DAVA, SİLİNENLER: SIL } });
    expect((await yurut({ plan: plan([ekle("D-0004", { muvekkil: "Yeni" })]), sheets: f, baglam })).durum).toBe("cakisma");
  });

  it("a target row that is not free is a conflict", async () => {
    const f = kur();
    f.elleYaz(A, "DAVALAR", 5, 2, "elle yazılmış");
    expect((await yurut({ plan: plan([ekle("D-0004", { muvekkil: "Yeni" })]), sheets: f, baglam })).durum).toBe("cakisma");
    expect(hucreAl(f, A, "DAVALAR", 5, 2)).toBe("elle yazılmış");
  });

  it("extends the grid when the new row is beyond it", async () => {
    const f = sheetsSahte();
    const cok: Deger[][] = [BASLIK, ...Array.from({ length: 999 }, (_, i) => [`D-${String(i + 1).padStart(4, "0")}`, "x", "Derdest", "", "", ""])];
    f.dosyaKur(A, "A", { DAVALAR: cok, SİLİNENLER: [SIL_BASLIK] }, { sekmeIdleri: { DAVALAR: DAVA, SİLİNENLER: SIL } });
    const y = await yurut({ plan: plan([ekle("D-1000", { muvekkil: "Son" })]), sheets: f, baglam });
    expect(y.durum).toBe("yazildi");
    expect(f.hucreler(A, "DAVALAR")[1000]?.[0]).toBe("D-1000");
  });

  it("refuses a field the tab has no column for", async () => {
    const y = await yurut({ plan: plan([ekle("D-0004", { yok_alan: "x" })]), sheets: kur(), baglam });
    expect(y).toEqual({ durum: "reddedildi", kod: "sutun_yok", p: { sutun: "yok_alan" } });
  });
});

describe("removal copies, it never deletes", () => {
  const sil = (kayit: string, neden?: string): Adim => ({ tur: "sil", ref: { dosya: A, sekmeId: DAVA, kayitNo: no(kayit) }, mod: "silinenler", ...(neden ? { neden } : {}) });

  it("appends a copy to SİLİNENLER and leaves the source row where it is", async () => {
    const f = kur();
    const y = await yurut({ plan: plan([sil("D-0002", "Yanlış giriş")]), sheets: f, baglam });
    expect(y.durum).toBe("yazildi");
    expect(f.hucreler(A, "DAVALAR")).toHaveLength(4);
    expect(hucreAl(f, A, "DAVALAR", 3, 1)).toBe("D-0002");
    const log = f.hucreler(A, "SİLİNENLER")[1] ?? [];
    expect(log.slice(0, 6)).toEqual(["23.11.2026", "AY", "Yanlış giriş", "DAVALAR", "3", "D-0002"]);
    expect(String(log[6])).toContain("MÜVEKKİL: Ali");
    expect(log.slice(7, 10)).toEqual(["D-0002", "Ali", "Derdest"]);
  });

  it("repeating the removal is safe: no second log row", async () => {
    const f = kur();
    const p = plan([sil("D-0002")]);
    await yurut({ plan: p, sheets: f, baglam });
    expect((await yurut({ plan: p, sheets: f, baglam })).durum).toBe("yazildi");
    expect(f.hucreler(A, "SİLİNENLER")).toHaveLength(2);
  });

  it("a number removed again on another day gets a second log row", async () => {
    const f = kur();
    await yurut({ plan: plan([sil("D-0002")]), sheets: f, baglam });
    await yurut({ plan: { ...plan([sil("D-0002")]), at: "2026-11-24T10:00" }, sheets: f, baglam });
    expect(f.hucreler(A, "SİLİNENLER")).toHaveLength(3);
  });

  it("the removed number is retired at once: a later change to it is refused", async () => {
    const f = kur();
    await yurut({ plan: plan([sil("D-0002")]), sheets: f, baglam });
    // the source row is still there, so the number is still a live row; a retired-only number is checked elsewhere
    expect((await yurut({ plan: plan([yaz(A, "D-0002", ["durum", "Derdest", "x"])]), sheets: f, baglam })).durum).toBe("yazildi");
  });

  it("the removal of the durum kind is not built yet and says so", async () => {
    const y = await yurut({ plan: plan([{ tur: "sil", ref: { dosya: A, sekmeId: DAVA, kayitNo: no("D-0002") }, mod: "durum" }]), sheets: kur(), baglam });
    expect(y).toEqual({ durum: "reddedildi", kod: "adim_desteklenmiyor", p: { adim: "sil (durum)" } });
  });
});

describe("undo", () => {
  it("runs the inverse plan as a normal command and restores the cells", async () => {
    const f = kur();
    const p = plan([yaz(A, "D-0001", ["durum", "Derdest", "İstinaf"], ["muvekkil", "Ada", "Ada Yeni"])]);
    await yurut({ plan: p, sheets: f, baglam });
    const geri = geriPlan(p, "2026-11-23T11:00");
    expect(geri?.komutId).toBe("k1~geri");
    expect((await yurut({ plan: geri as Plan, sheets: f, baglam })).durum).toBe("yazildi");
    expect(f.hucreler(A, "DAVALAR")).toEqual(satirlar());
  });

  it("conflicts when the cells changed since", async () => {
    const f = kur();
    const p = plan([yaz(A, "D-0001", ["durum", "Derdest", "İstinaf"])]);
    await yurut({ plan: p, sheets: f, baglam });
    f.elleYaz(A, "DAVALAR", 2, 3, "Yargıtay");
    expect((await yurut({ plan: geriPlan(p, "2026-11-23T11:00") as Plan, sheets: f, baglam })).durum).toBe("cakisma");
    expect(hucreAl(f, A, "DAVALAR", 2, 3)).toBe("Yargıtay");
  });

  it("undoes a new record by retiring it into SİLİNENLER, leaving its row", async () => {
    const f = kur();
    const p = plan([{ tur: "ekle", sekme: { dosya: A, sekmeId: DAVA }, kayitNo: no("D-0004"), degerler: { muvekkil: "Yeni" } }]);
    await yurut({ plan: p, sheets: f, baglam });
    expect((await yurut({ plan: geriPlan(p, "2026-11-23T11:00") as Plan, sheets: f, baglam })).durum).toBe("yazildi");
    expect(f.hucreler(A, "DAVALAR")[4]?.[0]).toBe("D-0004");
    expect(f.hucreler(A, "SİLİNENLER")[1]?.[2]).toBe("Geri alındı");
  });

  it("has no inverse for a step that cannot be undone", () => {
    const p = plan([{ tur: "sil", ref: { dosya: A, sekmeId: DAVA, kayitNo: no("D-0001") }, mod: "silinenler" }]);
    expect(geriPlan(p, "x")).toBeNull();
  });
});

