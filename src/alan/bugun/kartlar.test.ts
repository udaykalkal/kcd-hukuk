import { describe, expect, it } from "vitest";
import { bugunKartlari, gunOzeti, nounlar } from "./kartlar";
import { ikiHafta, type BugunVeri, type Parametre } from "./sorgular";

const an = (iso: string) => new Date(new Date(`${iso}:00Z`).getTime() - 3 * 3_600_000);
const BOS: BugunVeri = { kim: "AY", ad: "Ayşe", dosyalar: [], durusmalar: [], sureler: [], gorevler: [], muvekkiller: [], etkinlikler: [], sonGiden: {}, bildirimGerekmiyor: {}, bekleyenler: [], sorunlar: [], pasifler: [] };
const D1 = { kayitNo: "D-0276", tur: "dava", sorumlu: "AY", durum: "Derdest", muvekkilNo: "M-1", mahkeme: "", konu: "Alacak (işçi–işveren)", esas: "2025/385", karsi: "ÖZER" };
const M1 = { kayitNo: "M-1", ad: "KOCABAŞ", aktif: true, farkli: [] };
const veri = (p: Partial<BugunVeri> = {}): BugunVeri => ({ ...BOS, dosyalar: [D1], muvekkiller: [M1], ...p });
const P = (simdi: string): Parametre => ({ simdi: an(simdi), filtre: "herkes" });
const durusma = (no: string, tarih: string, saat: string) => ({ kayitNo: no, dosya: "D-0276", tarih, saat, mahkeme: "İSTANBUL 23. İŞ MAHKEMESİ", sonuclu: false });
const sure = (no: string, guvenli: string, p: object = {}) => ({ kayitNo: no, baslik: "HMK istinaf", dosya: "D-0276", sonGun: guvenli, guvenli, durum: "Onaylandı", sorumlu: "AY", sureKaynagi: "", kim: "AY", neZaman: "", ...p });
const gorev = (no: string, son: string, p: object = {}) => ({ kayitNo: no, is: `Görev ${no}`, son, saat: "", dosya: "D-0276", durum: "Açık", sorumlu: "AY", tur: "", ...p });
const S = "2026-11-25T15:00"; // a Wednesday
const kartlar = (v: BugunVeri) => bugunKartlari(ikiHafta(v, P(S)));
const kart = (v: BugunVeri, id: string) => kartlar(v).find((k) => k.id === id);

describe("bugunKartlari", () => {
  const v = veri({
    durusmalar: [durusma("E1", "2026-11-25", "10:35"), durusma("E2", "2026-11-25", "12:00"), durusma("E3", "2026-11-27", "10:00"), durusma("E4", "2026-11-26", "10:00"), durusma("E5", "2026-11-28", "10:00")],
    gorevler: [gorev("G1", "2026-11-25", { tur: "Toplantı", saat: "16:00", dosya: "" }), gorev("G2", "2026-11-26")],
    sureler: [sure("S1", "2026-12-09")],
  });
  it("Bugün: the first kind is the figure with its noun, the rest is the line under it", () => {
    expect(kart(v, "bugun")).toMatchObject({ ad: "Bugün", sayi: 2, birim: "duruşma", alt: "1 toplantı" });
  });
  it("Bu hafta: all work up to Sunday as 'iş', split by kind", () => {
    expect(kart(v, "hafta")).toMatchObject({ ad: "Bu hafta", sayi: 7, birim: "iş", alt: "5 duruşma · 1 toplantı · 1 görev" });
  });
  it("Süre · 14 gün: the count, the last day and the rule", () => {
    expect(kart(v, "sure")).toMatchObject({ ad: "Süre · 14 gün", sayi: 1, birim: "", alt: "son gün 9 Aralık · HMK istinaf" });
  });
  it("the last day shown is the süre's own last day, not the safe day it sits on", () => {
    expect(kart(veri({ sureler: [sure("S1", "2026-12-08", { sonGun: "2026-12-09" })] }), "sure")?.alt).toBe("son gün 9 Aralık · HMK istinaf");
  });
  it("more than one süre names the nearest one", () => {
    expect(kart(veri({ sureler: [sure("S1", "2026-12-09"), sure("S2", "2026-12-04", { baslik: "Cevap" })] }), "sure")).toMatchObject({ sayi: 2, alt: "en yakını 4 Aralık · Cevap" });
  });
  it("a card with no value is not drawn", () => {
    expect(kartlar(veri())).toEqual([]);
    expect(kartlar(veri({ gorevler: [gorev("G2", "2026-11-26")] })).map((k) => k.id)).toEqual(["hafta"]);
  });
  it("Gecikmiş iş: all overdue work, the stale ones counted as 'gözden geçir'; the word 'kayıt' is on no card", () => {
    const g = veri({ gorevler: [gorev("G1", "2026-11-17", { is: "17.11.2026 11:15 duruşmasına katılım" }), gorev("G2", "2026-11-18", { is: "Rapor", dosya: "" })], sureler: [sure("S1", "2026-12-09")] });
    expect(kart(g, "geciken")).toMatchObject({ ad: "Gecikmiş iş", sayi: 2, birim: "", alt: "1 gözden geçir" });
    for (const k of kartlar(g)) expect(`${k.ad} ${k.birim} ${k.alt}`).not.toMatch(/kayıt/);
    expect(kart(veri({ gorevler: [gorev("G1", "2026-11-17", { is: "17.11.2026 11:15 duruşmasına katılım" })] }), "geciken")).toMatchObject({ sayi: 1, alt: "gözden geçir" });
  });
  it("each card says which block it scrolls to", () => {
    expect(kart(v, "bugun")?.git).toBe("bg-gun-2026-11-25");
    expect(kart(v, "hafta")?.git).toBe("bg-ajanda");
    expect(kart(v, "sure")?.git).toBe("bg-gun-2026-12-09");
    expect(kart(veri({ gorevler: [gorev("G2", "2026-11-18", { dosya: "" })] }), "geciken")).toMatchObject({ git: "bg-geciken", alt: "en eskisi 7 gün" });
    expect(kart(veri({ gorevler: [gorev("G1", "2026-11-17", { is: "duruşmasına katılım" })] }), "geciken")?.git).toBe("bg-gozden");
  });
  it("only an overdue süre makes the overdue card red", () => {
    expect(kart(veri({ sureler: [sure("S1", "2026-11-20")] }), "geciken")?.acil).toBe(true);
    expect(kart(veri({ gorevler: [gorev("G2", "2026-11-18", { dosya: "" })] }), "geciken")?.acil).toBe(false);
  });
});

describe("nounlar and gunOzeti", () => {
  it("the lawyer's nouns, in the order a lawyer reads them; a G- arabuluculuk row is a meeting", () => {
    const x = (kayitNo: string, tur: "durusma" | "gorev" | "sure" | "arabuluculuk") => ({ tur, saat: "", baslik: "", alt: "", sorumlu: "", acil: "" as const, kayitNo });
    expect(nounlar([x("G-1", "gorev"), x("S-1", "sure"), x("G-2", "arabuluculuk"), x("E-1", "durusma"), x("E-2", "durusma")])).toEqual(["2 duruşma", "1 toplantı", "1 süre", "1 görev"]);
  });
  it("the line under the greeting: weekday, day, month · what today holds · süre coming", () => {
    const h = ikiHafta(veri({ durusmalar: [durusma("E1", "2026-11-25", "10:35"), durusma("E2", "2026-11-25", "12:00")], sureler: [sure("S1", "2026-12-09")] }), P(S));
    expect(gunOzeti(h)).toBe("Çarşamba 25 Kasım · 2 duruşma bugün, 1 süre yaklaşıyor");
    expect(gunOzeti(ikiHafta(veri(), P(S)))).toBe("Çarşamba 25 Kasım");
  });
});
