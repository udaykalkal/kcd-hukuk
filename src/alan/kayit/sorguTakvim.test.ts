import { describe, expect, it } from "vitest";
import type { TakvimTanimi } from "../takvimOrtak";
import { takvimBaglantisi } from "./sorguTakvim";

const T = (ek: Partial<TakvimTanimi> = {}): TakvimTanimi => ({ takvimler: { KCD: { durusma: "c1", gorev: "c2" } }, saltOkunur: [], anaBuro: "KCD", burolar: [{ kod: "KCD", ad: "KCD" }], ...ek });

describe("takvimBaglantisi", () => {
  it("nothing bound: not connected", () => {
    expect(takvimBaglantisi(null)).toEqual({ durum: "yok" });
    expect(takvimBaglantisi(T({ takvimler: {} }))).toEqual({ durum: "yok" });
  });
  it("a writable calendar: writable, with the büro's name", () => {
    expect(takvimBaglantisi(T())).toEqual({ durum: "yazilir", ad: "KCD" });
  });
  it("only read-only calendars: read only", () => {
    expect(takvimBaglantisi(T({ saltOkunur: ["c1", "c2"] }))).toEqual({ durum: "okunur", ad: "KCD" });
  });
});
