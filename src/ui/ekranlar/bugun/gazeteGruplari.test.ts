import { describe, expect, it } from "vitest";
import type { GazeteMadde } from "../../../servis/gazete";
import { gazeteGrupla } from "./gazeteGruplari";

const m = (id: string, tur: string, bolum: GazeteMadde["bolum"] = "Yargı"): GazeteMadde => ({ id, tarih: "2026-12-01", baslik: id, bolum, tur, konular: [] });

describe("19-UB-02: the gazette column groups a court's decisions of one day", () => {
  it("two or more of one court become one group in the place of the first; others stay rows, in the order of the day", () => {
    const g = gazeteGrupla([m("a", "Kanun", "Yürütme ve idare"), m("b", "AYM kararı"), m("c", "Yargıtay"), m("d", "AYM kararı"), m("e", "AYM kararı")]);
    expect(g.map((x) => (x.tur === "grup" ? `${x.ad} · ${x.sayi}` : x.madde.id))).toEqual(["a", "Anayasa Mahkemesi · 3", "c"]);
  });
  it("a single decision stays a row; the executive section is never grouped", () => {
    expect(gazeteGrupla([m("a", "AYM kararı")]).every((x) => x.tur === "madde")).toBe(true);
    expect(gazeteGrupla([m("a", "Yönetmelik", "Yürütme ve idare"), m("b", "Yönetmelik", "Yürütme ve idare")]).every((x) => x.tur === "madde")).toBe(true);
  });
});
