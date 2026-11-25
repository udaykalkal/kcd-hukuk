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
    const { yerli } = gunYerlesimi([oge("a", "09:00"), oge("b", "11:00")]);
    expect(yerli.map((x) => [x.oge.id, x.serit, x.seritSayisi])).toEqual([["a", 0, 1], ["b", 0, 1]]);
  });
  it("overlapping items stand side by side; the next group starts afresh", () => {
    const { yerli, tasan } = gunYerlesimi([oge("a", "09:00"), oge("b", "09:30"), oge("c", "12:00")]);
    expect(yerli.map((x) => [x.oge.id, x.serit, x.seritSayisi])).toEqual([["a", 0, 2], ["b", 1, 2], ["c", 0, 1]]);
    expect(tasan).toEqual([]);
  });
  it("at most two lanes: a third and further overlapping item is folded into one +N group at its hour", () => {
    const { yerli, tasan } = gunYerlesimi([oge("a", "09:00"), oge("b", "09:15"), oge("c", "09:30"), oge("d", "09:45"), oge("e", "13:00")]);
    expect(yerli.map((x) => [x.oge.id, x.serit, x.seritSayisi, x.tasmali])).toEqual([["a", 0, 2, true], ["b", 1, 2, true], ["e", 0, 1, false]]);
    expect(tasan).toHaveLength(1);
    expect(tasan[0]?.baslangicDk).toBe(9 * 60 + 30);
    expect(tasan[0]?.ogeler.map((x) => x.id)).toEqual(["c", "d"]);
  });
  it("a short item is drawn at least 30 minutes; timeless items are not placed", () => {
    const { yerli } = gunYerlesimi([oge("a", "09:00", 0), oge("b", undefined)]);
    expect(yerli).toHaveLength(1);
    expect(yerli[0]?.uzunlukDk).toBe(30);
  });
});
