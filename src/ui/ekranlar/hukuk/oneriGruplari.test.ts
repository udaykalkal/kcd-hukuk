import { describe, expect, it } from "vitest";
import type { OneriSatiri } from "../../../servis/resmiOran";
import { oneriGrupla } from "./oneriGruplari";

const s = (tablo: string, a: string): OneriSatiri => ({ anahtar: `${tablo}|${a}`, baslik: tablo, alt: "TCMB", fark: "→", komut: "resmiTabloSatirEkle", satirAnahtari: a, girdi: { tablo, a, b: "1", kaynak: "TCMB EVDS" } });

describe("19-UB-10: proposals are grouped by table", () => {
  it("one group per table, in the order they appeared, with the count and the source", () => {
    const g = oneriGrupla([s("ticari-avans", "2026-01-01"), s("tufe", "2026-01"), s("ticari-avans", "2026-07-01")], (t) => (t === "tufe" ? "TÜFE" : "Ticari avans faizi"));
    expect(g.map((x) => [x.baslik, x.satirlar.length, x.kaynak])).toEqual([["Ticari avans faizi", 2, "TCMB EVDS"], ["TÜFE", 1, "TCMB EVDS"]]);
  });
});
