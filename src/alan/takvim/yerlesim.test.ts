import { describe, expect, it } from "vitest";
import type { TakvimOgesi } from "./ogeler";
import { gunYerlesimi, saatAraligi } from "./yerlesim";

const oge = (id: string, saat: string | undefined, sureDk = 60): TakvimOgesi => ({ id, tur: "durusma", kayitTur: "durusma", kayitNo: id, gun: "2026-11-26", ...(saat ? { saat } : {}), sureDk, baslik: id, altBaslik: "", dosyaNo: "", esas: "", muvekkil: "", karsi: "", buro: "", yer: "", kisiler: [], durum: "acik" });

describe("saatAraligi", () => {
  it("is 08 to 20 when everything is inside, and timeless items change nothing", () => {
    expect(saatAraligi([oge("a", "09:00"), oge("b", undefined)])).toEqual({ bas: 8, son: 20 });
    expect(saatAraligi([])).toEqual({ bas: 8, son: 20 });
  });
  it("grows for an early and a late item", () => {
    expect(saatAraligi([oge("a", "06:30"), oge("b", "20:15")])).toEqual({ bas: 6, son: 22 });
  });
});

describe("gunYerlesimi", () => {
  it("separate items each take the whole width", () => {
    const y = gunYerlesimi([oge("a", "09:00"), oge("b", "11:00")]);
    expect(y.map((x) => [x.oge.id, x.serit, x.seritSayisi])).toEqual([["a", 0, 1], ["b", 0, 1]]);
  });
  it("overlapping items stand side by side; the next group starts afresh", () => {
    const y = gunYerlesimi([oge("a", "09:00"), oge("b", "09:30"), oge("c", "12:00")]);
    expect(y.map((x) => [x.oge.id, x.serit, x.seritSayisi])).toEqual([["a", 0, 2], ["b", 1, 2], ["c", 0, 1]]);
  });
  it("a short item is drawn at least 30 minutes; timeless items are not placed", () => {
    const y = gunYerlesimi([oge("a", "09:00", 0), oge("b", undefined)]);
    expect(y).toHaveLength(1);
    expect(y[0]?.uzunlukDk).toBe(30);
  });
});
