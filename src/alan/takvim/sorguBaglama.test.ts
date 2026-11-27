import { describe, expect, it } from "vitest";
import { baglamaPlani, takvimBaglamasi, type BaglamaSatiri } from "./sorguBaglama";

const s = (satir: number, buro: string, rol: BaglamaSatiri["rol"], takvim: string, yazma = false): BaglamaSatiri => ({ satir, buro, rol, takvim, yazma });
const TABLO = [s(2, "KCD", "durusma", "t", true), s(3, "KCD", "gorev", "t", true), s(4, "AYH", "durusma", "y"), s(5, "AYH", "gorev", "y"), s(6, "ASIL", "durusma", "r1"), s(7, "ASIL", "gorev", "r2")];
const BURO = ["KCD", "AYH"];

describe("What a choice of calendars does to TAKVİMLER", () => {
  it("empties the rows of no office whose calendar was chosen, and names the calendars left nowhere", () => {
    const p = baglamaPlani(TABLO, [{ satir: 2, takvim: "r1", yazma: true }, { satir: 3, takvim: "r2", yazma: true }, { satir: 4, takvim: "y", yazma: true }, { satir: 5, takvim: "y", yazma: true }], BURO);
    expect(p.ok && p.plan.satirlar.map((x) => [x.takvim, x.yazma])).toEqual([["r1", true], ["r2", true], ["y", true], ["y", true], ["", false], ["", false]]);
    expect(p.ok && [p.plan.bosaltilan.map((x) => x.satir), p.plan.kaybolan]).toEqual([[6, 7], ["t"]]);
  });

  it("leaves a row of no office alone when its calendar is not chosen; an empty choice writes nothing", () => {
    const p = baglamaPlani(TABLO, [{ satir: 2, takvim: "", yazma: true }], BURO);
    expect(p.ok && p.plan.satirlar.map((x) => [x.takvim, x.yazma])).toEqual([["", false], ["t", true], ["y", false], ["y", false], ["r1", false], ["r2", false]]);
  });

  it("refuses a row of no office, a row twice, an unbound calendar, and one calendar both written and only read", () => {
    expect(baglamaPlani(TABLO, [{ satir: 6, takvim: "y", yazma: false }], BURO)).toEqual({ ok: false, hata: "satir" });
    expect(baglamaPlani(TABLO, [{ satir: 2, takvim: "y", yazma: false }, { satir: 2, takvim: "t", yazma: false }], BURO)).toEqual({ ok: false, hata: "satir" });
    expect(baglamaPlani(TABLO, [{ satir: 2, takvim: "bilinmeyen", yazma: true }], BURO)).toEqual({ ok: false, hata: "takvim" });
    expect(baglamaPlani(TABLO, [{ satir: 4, takvim: "y", yazma: true }], BURO)).toEqual({ ok: false, hata: "ayni_takvim" });
  });

  it("binds by büro and role; a row without a calendar binds nothing", () => {
    expect(takvimBaglamasi([s(2, "KCD", "durusma", "r1", true), s(3, "KCD", "gorev", "", true), s(4, "AYH", "gorev", "y")])).toEqual({ takvimler: { KCD: { durusma: "r1" }, AYH: { gorev: "y" } }, saltOkunur: ["y"] });
  });
});
