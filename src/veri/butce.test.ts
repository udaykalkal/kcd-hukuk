import { describe, expect, it } from "vitest";
import { sheetsSahte } from "../google/sheets.sahte";
import { sheetsDb } from "../google/sheetsDb";
import { aktifCihazSayisi, beklemeSuresi, butceKur, butceliPlug, istekSirasi, kalpleriGuncelle, kotaPayi } from "./butce";

describe("share", () => {
  it("is 48 divided by the active devices, never below one", () => {
    expect([1, 2, 3, 4, 6, 8, 48, 100].map(kotaPayi)).toEqual([48, 24, 16, 12, 8, 6, 1, 1]);
    expect(kotaPayi(0)).toBe(48);
    expect(kotaPayi(2.9)).toBe(24);
  });
});

describe("order", () => {
  it("serves saves, then refreshes, then background reads, first come first served inside a kind", () => {
    const q = [{ id: "a", oncelik: "arka" as const }, { id: "b", oncelik: "yenile" as const }, { id: "c", oncelik: "kayit" as const }, { id: "d", oncelik: "arka" as const }, { id: "e", oncelik: "kayit" as const }];
    expect(istekSirasi(q).map((x) => x.id)).toEqual(["c", "e", "b", "a", "d"]);
  });
});

describe("back-off", () => {
  it("doubles from 2 seconds to a minute", () => {
    expect([1, 2, 3, 4, 5, 6, 7, 20].map((n) => beklemeSuresi(n))).toEqual([2, 4, 8, 16, 32, 60, 60, 60]);
  });
  it("takes Google's own number when it gives one, rounded up", () => {
    expect(beklemeSuresi(1, 40)).toBe(40);
    expect(beklemeSuresi(3, 1.2)).toBe(2);
    expect(beklemeSuresi(3, 0)).toBe(8);
    expect(beklemeSuresi(3, Number.NaN)).toBe(8);
  });
});

describe("budget", () => {
  it("lets a save use the whole share and then says how long to wait", () => {
    const b = butceKur(() => 4); // share 12
    for (let i = 0; i < 12; i++) expect(b.dene("kayit", 1000 + i)).toEqual({ izin: true });
    expect(b.dene("kayit", 1100)).toEqual({ izin: false, sn: 60 });
    expect(b.kullanilan(1100)).toBe(12);
  });

  it("frees a place as the oldest request leaves the minute", () => {
    const b = butceKur(() => 4);
    for (let i = 0; i < 12; i++) b.dene("kayit", i * 1000);
    expect(b.dene("kayit", 30_000)).toEqual({ izin: false, sn: 30 });
    expect(b.dene("kayit", 60_000)).toEqual({ izin: true });
  });

  it("keeps room for saves: a refresh stops at three quarters, background reads at half", () => {
    const b = butceKur(() => 4); // share 12 → refresh 9, background 6
    for (let i = 0; i < 6; i++) expect(b.dene("arka", i).izin).toBe(true);
    expect(b.dene("arka", 10).izin).toBe(false);
    for (let i = 0; i < 3; i++) expect(b.dene("yenile", 20 + i).izin).toBe(true);
    expect(b.dene("yenile", 30).izin).toBe(false);
    expect(b.dene("kayit", 40).izin).toBe(true);
  });

  it("shrinks the share when more devices become active, at once", () => {
    let n = 1;
    const b = butceKur(() => n);
    for (let i = 0; i < 10; i++) b.dene("kayit", i);
    n = 6; // share 8
    expect(b.dene("kayit", 100).izin).toBe(false);
  });

  it("always allows at least one request", () => {
    const b = butceKur(() => 100);
    expect(b.dene("arka", 0).izin).toBe(true);
  });
});

describe("plug behind the budget", () => {
  it("answers kota instead of sending, and remembers how long to wait", async () => {
    const f = sheetsSahte();
    f.dosyaKur("d", "D", { T: [["a"]] });
    const p = butceliPlug(f, butceKur(() => 48), () => 1); // 48 devices: a share of one request a minute
    expect(p.sonBekleme()).toBeNull();
    expect((await p.oku("d", "T!A1")).ok).toBe(true);
    expect(await p.oku("d", "T!A1")).toEqual({ ok: false, kod: "kota" });
    expect(p.sonBekleme()).toBe(60);
    expect(f.cagriSayisi()).toBe(1);
  });

  it("passes every method through when there is room", async () => {
    const f = sheetsSahte();
    f.dosyaKur("d", "D", { T: [["a"]] });
    const p = butceliPlug(f, butceKur(() => 1), () => 0);
    expect((await p.bilgi("d")).ok).toBe(true);
    expect((await p.yaz("d", "T!A2", [["b"]])).ok).toBe(true);
    expect((await p.okuCok("d", ["T!A1:A2"])).ok).toBe(true);
  });

  it("counts a refresh against the lower limit when asked", async () => {
    const f = sheetsSahte();
    f.dosyaKur("d", "D", { T: [["a"]] });
    const p = butceliPlug(f, butceKur(() => 24), () => 0, () => "arka"); // share 2 → background 1
    expect((await p.oku("d", "T!A1")).ok).toBe(true);
    expect((await p.oku("d", "T!A1")).ok).toBe(false);
  });
});

describe("active devices from heartbeats, not from their clocks", () => {
  it("counts a device while its heartbeat number keeps moving, by this device's own time", () => {
    let g = kalpleriGuncelle(new Map(), [{ cihaz: "ben", sayac: 1 }, { cihaz: "x", sayac: 5 }], 0);
    expect(aktifCihazSayisi(g, "ben", 0)).toBe(2);
    g = kalpleriGuncelle(g, [{ cihaz: "ben", sayac: 2 }, { cihaz: "x", sayac: 5 }], 60_000);
    expect(aktifCihazSayisi(g, "ben", 60_000)).toBe(2);
    g = kalpleriGuncelle(g, [{ cihaz: "ben", sayac: 3 }, { cihaz: "x", sayac: 5 }], 120_000);
    expect(aktifCihazSayisi(g, "ben", 120_000)).toBe(1); // x's number has not moved for 120 s of MY time
    g = kalpleriGuncelle(g, [{ cihaz: "ben", sayac: 4 }, { cihaz: "x", sayac: 6 }], 130_000);
    expect(aktifCihazSayisi(g, "ben", 130_000)).toBe(2);
  });

  it("counts this device even before it has written a heartbeat", () => {
    expect(aktifCihazSayisi(new Map(), "ben", 0)).toBe(1);
    expect(aktifCihazSayisi(kalpleriGuncelle(new Map(), [{ cihaz: "x", sayac: 1 }], 0), "ben", 0)).toBe(2);
  });

  it("a device whose own clock is a day wrong is judged the same", () => {
    const g = kalpleriGuncelle(new Map(), [{ cihaz: "x", sayac: 7 }], 1000);
    expect(aktifCihazSayisi(g, "ben", 2000)).toBe(2);
  });
});

describe("the database plug is not metered", () => {
  it("a budget that refuses everything lets a plug that says `butcesiz` through, and never asks for a wait", async () => {
    const kapali = { ...butceKur(() => 1), dene: () => ({ izin: false as const, sn: 30 }) };
    const getir = async () => ({ status: 200, json: async () => ({ surum: 1, degerler: [[["v"]]] }) });
    const bp = butceliPlug(sheetsDb(getir), kapali, () => 0);
    expect(await bp.oku("d", "'a'!A1")).toEqual({ ok: true, deger: [["v"]] });
    expect(bp.sonBekleme()).toBeNull();
    // the Sheets plug stays metered by the same budget
    const metreli = butceliPlug(sheetsSahte(), kapali, () => 0);
    expect(await metreli.oku("d", "'a'!A1")).toEqual({ ok: false, kod: "kota" });
    expect(metreli.sonBekleme()).toBe(30);
  });
});
