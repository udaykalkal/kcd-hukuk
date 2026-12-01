import { describe, expect, it } from "vitest";
import { baglam } from "../dosya/sahteDepo";
import { HESAP_TUR_ONEKI, hesapDonemiEskidiMi, hesapDonemiOku, hesapOkumasi, hesapTuru } from "./hesapDonemi";

const depo = (ad: string, satirlar: { a: string; b: number }[]) => baglam({ ayar: [{ anahtar: `resmiTablo.${ad}`, deger: JSON.stringify({ v: 1, satirlar, elle: null, gecmis: [] }) }] }).depo;
const TAVAN = [{ a: "2026-01-01 – 2026-06-30", b: 4000000 }, { a: "2026-07-01 – 2026-12-31", b: 5000000 }];

describe("19-K-05: a saved calculation remembers its period", () => {
  it("round-trips: what was read when saving is what is read back from the note", () => {
    const d = depo("kidem-tavani", TAVAN);
    const o = hesapOkumasi(d, "kidem-tavani", "2026-03-01");
    expect(o).toEqual({ tablo: "kidem-tavani", gun: "2026-03-01", bas: "2026-01-01", bit: "2026-06-30" });
    const tur = hesapTuru([o!]);
    expect(tur.startsWith(HESAP_TUR_ONEKI)).toBe(true);
    expect(hesapDonemiOku({ tur })).toEqual([o]);
  });

  it("a reading with an alan (yearly tariff) keeps it", () => {
    const d = depo("gelir-vergisi", [{ a: "2026 · 1. dilim oranı", b: 15000 }]);
    const o = hesapOkumasi(d, "gelir-vergisi", "2026-05-01", "1. dilim oranı");
    expect(o?.alan).toBe("1. dilim oranı");
    expect(hesapDonemiOku({ tur: hesapTuru([o!]) })?.[0]?.alan).toBe("1. dilim oranı");
  });

  it("no reading when the table says nothing for the day", () => {
    expect(hesapOkumasi(depo("kidem-tavani", TAVAN), "kidem-tavani", "2020-01-01")).toBeNull();
  });

  it("an old note without a stored period reads as unknown (null), never as stale", () => {
    expect(hesapDonemiOku({ tur: "not" })).toBeNull();
    expect(hesapDonemiOku({ tur: "Müvekkil aradı" })).toBeNull();
    expect(hesapDonemiOku({ tur: HESAP_TUR_ONEKI + "{bozuk" })).toBeNull();
    expect(hesapDonemiEskidiMi(depo("kidem-tavani", TAVAN), { tur: "not" })).toBeNull();
  });

  it("the same table now: not stale", () => {
    const d = depo("kidem-tavani", TAVAN);
    const tur = hesapTuru([hesapOkumasi(d, "kidem-tavani", "2026-03-01")!]);
    expect(hesapDonemiEskidiMi(d, { tur })).toBeNull();
  });

  it("the table's period for that day was replaced: stale, with the old and the new period", () => {
    const eski = depo("kidem-tavani", TAVAN);
    const tur = hesapTuru([hesapOkumasi(eski, "kidem-tavani", "2026-03-01")!]);
    const yeni = depo("kidem-tavani", [{ a: "2026-01-01 – 2026-03-31", b: 4100000 }, { a: "2026-04-01 – 2026-06-30", b: 4200000 }]);
    expect(hesapDonemiEskidiMi(yeni, { tur })).toEqual({ tablo: "kidem-tavani", eskiDonem: { bas: "2026-01-01", bit: "2026-06-30" }, yeniDonem: { bas: "2026-01-01", bit: "2026-03-31" } });
  });

  it("a rate row that gained a next row has an end now: stale", () => {
    const eski = depo("yasal-faiz", [{ a: "2026-01-01", b: 24000 }]);
    const tur = hesapTuru([hesapOkumasi(eski, "yasal-faiz", "2026-05-01")!]);
    const yeni = depo("yasal-faiz", [{ a: "2026-01-01", b: 24000 }, { a: "2026-04-01", b: 36500 }]);
    expect(hesapDonemiEskidiMi(yeni, { tur })?.yeniDonem).toEqual({ bas: "2026-04-01" });
  });

  it("when the table cannot answer any more, nothing is claimed (null)", () => {
    const eski = depo("kidem-tavani", TAVAN);
    const tur = hesapTuru([hesapOkumasi(eski, "kidem-tavani", "2026-03-01")!]);
    expect(hesapDonemiEskidiMi(depo("kidem-tavani", []), { tur })).toBeNull();
  });
});
