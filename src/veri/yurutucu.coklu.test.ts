import { describe, expect, it } from "vitest";
import type { SheetsPlug } from "../google/sheets";
import type { SahteSheets } from "../google/sheets.sahte";
import type { Plan } from "./plan";
import { A, B, DAVA, baglam, hucreAl, kur, no, plan, satirlar, yaz } from "./yurutucu.yardim";
import { geriPlan, yurut } from "./yurutucu";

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

  it("a conflict found before the first write stops every file: nothing is written anywhere", async () => {
    const f = kur();
    f.elleYaz(B, "DAVALAR", 2, 3, "başkası");
    const p = plan([yaz(A, "D-0001", ["durum", "Derdest", "İstinaf"]), yaz(B, "D-0001", ["durum", "Derdest", "İstinaf"])]);
    const y = await yurut({ plan: p, sheets: f, baglam });
    expect(y.durum).toBe("cakisma");
    expect(hucreAl(f, A, "DAVALAR", 2, 3)).toBe("Derdest");
    expect(hucreAl(f, B, "DAVALAR", 2, 3)).toBe("başkası");
    f.elleYaz(B, "DAVALAR", 2, 3, "Derdest");
    expect(await yurut({ plan: p, sheets: f, baglam })).toEqual({ durum: "yazildi", komutId: "k1" });
    expect(hucreAl(f, B, "DAVALAR", 2, 3)).toBe("İstinaf");
  });

  it("a read that fails before the first write stops every file too", async () => {
    const f = kur();
    let n = 0;
    const sar: SahteSheets = { ...f, okuCok: async (d, a) => (d === B && ++n === 1 ? { ok: false, kod: "kota" } : f.okuCok(d, a)) };
    const p = plan([yaz(A, "D-0001", ["durum", "Derdest", "İstinaf"]), yaz(B, "D-0001", ["durum", "Derdest", "İstinaf"])]);
    expect(await yurut({ plan: p, sheets: sar, baglam })).toEqual({ durum: "bekliyor", komutId: "k1", kod: "kota" });
    expect(hucreAl(f, A, "DAVALAR", 2, 3)).toBe("Derdest");
  });

  it("a conflict that appears after the other file was written: partly written, and running again finishes it", async () => {
    const f = kur();
    let n = 0;
    // the second read of B is the one right before its write: someone edits the cell in between
    const sar: SahteSheets = { ...f, okuCok: async (d, a) => { if (d === B && ++n === 2) f.elleYaz(B, "DAVALAR", 2, 3, "başkası"); return f.okuCok(d, a); } };
    const p = plan([yaz(A, "D-0001", ["durum", "Derdest", "İstinaf"]), yaz(B, "D-0001", ["durum", "Derdest", "İstinaf"])]);
    expect(await yurut({ plan: p, sheets: sar, baglam })).toEqual({ durum: "kismen", komutId: "k1", kod: "cakisma", yazilanDosyalar: [A] });
    expect(hucreAl(f, A, "DAVALAR", 2, 3)).toBe("İstinaf");
    expect(hucreAl(f, B, "DAVALAR", 2, 3)).toBe("başkası");
    f.elleYaz(B, "DAVALAR", 2, 3, "Derdest");
    expect(await yurut({ plan: p, sheets: f, baglam })).toEqual({ durum: "yazildi", komutId: "k1" });
    expect(hucreAl(f, B, "DAVALAR", 2, 3)).toBe("İstinaf");
  });

  it("a conflict that appears in the first file leaves the second untouched", async () => {
    const f = kur();
    let n = 0;
    const sar: SahteSheets = { ...f, okuCok: async (d, a) => { if (d === A && ++n === 2) f.elleYaz(A, "DAVALAR", 2, 3, "başkası"); return f.okuCok(d, a); } };
    const p = plan([yaz(A, "D-0001", ["durum", "Derdest", "İstinaf"]), yaz(B, "D-0001", ["durum", "Derdest", "İstinaf"])]);
    expect((await yurut({ plan: p, sheets: sar, baglam })).durum).toBe("cakisma");
    expect(hucreAl(f, B, "DAVALAR", 2, 3)).toBe("Derdest");
  });

  it("the file with a new row is written first, so a taken number leaves the other file untouched", async () => {
    const f = kur();
    let n = 0;
    // the plan lists the counts file (A) first; the new row goes to B and its number is taken at the last moment
    const sar: SahteSheets = { ...f, okuCok: async (d, a) => { if (d === B && ++n === 2) f.elleYaz(B, "DAVALAR", 5, 1, "D-0004"); return f.okuCok(d, a); } };
    const p = plan([yaz(A, "D-0001", ["durum", "Derdest", "İstinaf"]), { tur: "ekle", sekme: { dosya: B, sekmeId: DAVA }, kayitNo: no("D-0004"), degerler: { muvekkil: "Yeni" } }]);
    const y = await yurut({ plan: p, sheets: sar, baglam });
    expect(y.durum).toBe("cakisma");
    expect(hucreAl(f, A, "DAVALAR", 2, 3)).toBe("Derdest");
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

  it("empties again a cell that held nothing before (V-3: the database skips a null)", async () => {
    const f = kur();
    // `once: null` is how a planner names an empty cell; the inverse then asks for null
    const p = plan([yaz(A, "D-0003", ["davaDegeri", null, "500,00"], ["durum", "Kapandı", "Derdest"])]);
    expect((await yurut({ plan: p, sheets: f, baglam })).durum).toBe("yazildi");
    expect((await yurut({ plan: geriPlan(p, "2026-11-23T11:00") as Plan, sheets: f, baglam })).durum).toBe("yazildi");
    expect(hucreAl(f, A, "DAVALAR", 4, 4)).toBe("");
    expect(hucreAl(f, A, "DAVALAR", 4, 3)).toBe("Kapandı");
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
