import { describe, expect, it } from "vitest";
import type { Deger, KayitNo } from "../cekirdek/kayit";
import { sheetsSahte, type SahteSheets } from "../google/sheets.sahte";
import { TAKSIT_ALAN } from "../sema/gelir";
import { SILINEN_ALAN } from "../sema/silinen";
import type { Adim } from "./plan";
import { yurut, type SekmeBaglami, type YurutucuBaglami } from "./yurutucu";
import { SIL, SIL_BASLIK } from "./yurutucu.yardim";

const F = "gelirDosyasi00000001";
const TAKSIT = 21;
const IZGARA = 22;
const no = (s: string) => s as KayitNo;
const bas = TAKSIT_ALAN.map((a) => a.basliklar[0] ?? "");
const sb = (id: number, ad: string, ek: Partial<SekmeBaglami>): SekmeBaglami => ({ dosyaId: F, sekmeId: id, ad, baslikSatiri: 1, veriBaslangici: 2, alanlar: [], kayitAlani: "", ...ek });
const baglam: YurutucuBaglami = {
  sekme: (_d, id) => (id === TAKSIT ? sb(TAKSIT, "TAKSİTLER", { alanlar: TAKSIT_ALAN, kayitAlani: "anlasma", bilesik: ["anlasma", "taksit"] }) : id === IZGARA ? sb(IZGARA, "2026", { izgara: true }) : id === SIL ? sb(SIL, "SİLİNENLER", { alanlar: SILINEN_ALAN, kayitAlani: "kayit" }) : null),
  silinen: () => sb(SIL, "SİLİNENLER", { alanlar: SILINEN_ALAN, kayitAlani: "kayit" }),
};

function kur(): SahteSheets {
  const f = sheetsSahte();
  const grid: Deger[][] = Array.from({ length: 15 }, () => []);
  grid[1] = ["", "", "OCAK"];
  f.dosyaKur(F, "G", {
    "TAKSİTLER": [bas, ["A-0201-k1", "1", "05.10.2026", "10.000,00", "Ödendi", "T-0650-k1"], ["A-0201-k1", "2", "05.11.2026", "10.000,00", "Bekliyor", ""], ["A-0300", "2", "05.11.2026", "500,00", "Bekliyor", ""]],
    "2026": grid,
    "SİLİNENLER": [SIL_BASLIK],
  }, { sekmeIdleri: { "TAKSİTLER": TAKSIT, "2026": IZGARA, "SİLİNENLER": SIL } });
  return f;
}
const plan = (adimlar: Adim[]) => ({ komutId: "k1", ad: "x", kim: "AY", at: "2026-11-23T10:00", adimlar, kirli: [] });
const yaz = (kayit: string, ...h: [string, Deger, Deger][]): Adim => ({ tur: "yaz", ref: { dosya: F, sekmeId: TAKSIT, kayitNo: no(kayit) }, hucreler: h.map(([alan, once, sonra]) => ({ alan, once, sonra })) });
const hucre = (f: SahteSheets, sekme: string, r: number, c: number): Deger => f.hucreler(F, sekme)[r - 1]?.[c - 1] ?? "";

describe("rows with a composite key (TAKSİTLER)", () => {
  it("a row is found by anlaşma and instalment number, so another anlaşma's /2 is not touched", async () => {
    const f = kur();
    const y = await yurut({ plan: plan([yaz("A-0201-k1/2", ["durum", "Bekliyor", "Ödendi"], ["tahsilat", "", "T-0700-k1"])]), sheets: f, baglam });
    expect(y.durum).toBe("yazildi");
    expect([hucre(f, "TAKSİTLER", 3, 5), hucre(f, "TAKSİTLER", 3, 6)]).toEqual(["Ödendi", "T-0700-k1"]);
    expect(hucre(f, "TAKSİTLER", 4, 5)).toBe("Bekliyor");
  });

  it("the number with a leading t is the same instalment", async () => {
    const f = kur();
    expect((await yurut({ plan: plan([yaz("A-0201-k1/t2", ["durum", "Bekliyor", "Ödendi"])]), sheets: f, baglam })).durum).toBe("yazildi");
    expect(hucre(f, "TAKSİTLER", 3, 5)).toBe("Ödendi");
  });

  it("a new instalment goes after the last row with both identity cells and its values", async () => {
    const f = kur();
    const ekle: Adim = { tur: "ekle", sekme: { dosya: F, sekmeId: TAKSIT }, kayitNo: no("A-0201-k1/4"), degerler: { vade: "20.01.2027", tutar: "5.000,00", durum: "Bekliyor" } };
    expect((await yurut({ plan: plan([ekle]), sheets: f, baglam })).durum).toBe("yazildi");
    expect(f.hucreler(F, "TAKSİTLER")[4]).toEqual(["A-0201-k1", "4", "20.01.2027", "5.000,00", "Bekliyor"]);
    const once = JSON.stringify(f.hucreler(F, "TAKSİTLER"));
    expect((await yurut({ plan: plan([ekle]), sheets: f, baglam })).durum).toBe("yazildi");
    expect(JSON.stringify(f.hucreler(F, "TAKSİTLER"))).toBe(once);
  });

  it("an instalment number that is already there with other values is a clash, not a second row", async () => {
    const f = kur();
    const ekle: Adim = { tur: "ekle", sekme: { dosya: F, sekmeId: TAKSIT }, kayitNo: no("A-0201-k1/2"), degerler: { vade: "20.01.2027", tutar: "5.000,00" } };
    expect((await yurut({ plan: plan([ekle]), sheets: f, baglam })).durum).toBe("cakisma");
    expect(f.hucreler(F, "TAKSİTLER")).toHaveLength(4);
  });

  it("a stale value is a conflict on this row only", async () => {
    const f = kur();
    f.elleYaz(F, "TAKSİTLER", 3, 5, "Gecikti");
    expect((await yurut({ plan: plan([yaz("A-0201-k1/2", ["durum", "Bekliyor", "Ödendi"])]), sheets: f, baglam })).durum).toBe("cakisma");
  });
});

describe("a removal that keeps the row (sil, mod durum)", () => {
  const sil = (k: string): Adim => ({ tur: "sil", ref: { dosya: F, sekmeId: TAKSIT, kayitNo: no(k) }, mod: "durum" });
  it("DURUM becomes Silindi, the row and its other cells stay, nothing is copied, a rerun is a no-op", async () => {
    const f = kur();
    expect((await yurut({ plan: plan([sil("A-0300/2")]), sheets: f, baglam })).durum).toBe("yazildi");
    expect(f.hucreler(F, "TAKSİTLER")[3]?.slice(0, 5)).toEqual(["A-0300", "2", "05.11.2026", "500,00", "Silindi"]);
    expect(f.hucreler(F, "SİLİNENLER")).toHaveLength(1);
    expect((await yurut({ plan: plan([sil("A-0300/2")]), sheets: f, baglam })).durum).toBe("yazildi");
  });
  it("a row that is not there is refused", async () => {
    expect((await yurut({ plan: plan([sil("A-9999/1")]), sheets: kur(), baglam })).durum).toBe("reddedildi");
  });
});

describe("one cell of a year grid (hucre)", () => {
  const h = (adres: string, once: Deger, sonra: Deger, turu?: string): Adim => ({ tur: "hucre", dosya: F, sekmeId: IZGARA, adres, once, sonra, ...(turu ? { turu } : {}) });
  it("an empty cell is filled and read back; the cells around it are untouched", async () => {
    const f = kur();
    const y = await yurut({ plan: plan([h("W7", "", "AYŞE YILMAZ"), h("X7", "", "10.000,00", "para")]), sheets: f, baglam });
    expect(y.durum).toBe("yazildi");
    expect([hucre(f, "2026", 7, 23), hucre(f, "2026", 7, 24)]).toEqual(["AYŞE YILMAZ", "10.000,00"]);
    expect(hucre(f, "2026", 2, 3)).toBe("OCAK");
  });
  it("a cell someone typed into meanwhile is a conflict and nothing is written", async () => {
    const f = kur();
    f.elleYaz(F, "2026", 7, 23, "CAN DEMİR");
    const y = await yurut({ plan: plan([h("W7", "", "AYŞE YILMAZ"), h("X7", "", "10.000,00")]), sheets: f, baglam });
    expect(y.durum).toBe("cakisma");
    expect(hucre(f, "2026", 7, 24)).toBe("");
  });
  it("a cell already at the target is left alone; an amount compares as an amount", async () => {
    const f = kur();
    f.elleYaz(F, "2026", 7, 24, 10000);
    expect((await yurut({ plan: plan([h("X7", "", "10.000,00", "para")]), sheets: f, baglam })).durum).toBe("yazildi");
    expect(hucre(f, "2026", 7, 24)).toBe(10000);
  });
  it("a cell can be cleared when it still holds what the app wrote", async () => {
    const f = kur();
    f.elleYaz(F, "2026", 7, 23, "AYŞE YILMAZ");
    expect((await yurut({ plan: plan([h("W7", "AYŞE YILMAZ", "")]), sheets: f, baglam })).durum).toBe("yazildi");
    expect(hucre(f, "2026", 7, 23)).toBe("");
  });
  it("an address that is not a cell is refused", async () => {
    expect((await yurut({ plan: plan([h("7W", "", "x")]), sheets: kur(), baglam })).durum).toBe("reddedildi");
  });
});
