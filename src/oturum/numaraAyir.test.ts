import { describe, expect, it } from "vitest";
import { kur } from "./sahteKur";
import { SAHTE_DOSYA } from "./sahteOfis";

const UYG = SAHTE_DOSYA.uygulama as string;
const gorevNolari = (h: string[][]): string[] => h.slice(1).map((r) => String(r[0]));

/** A stand-in for the relay's counter: one number per call, in turn, the way the lock hands them out. */
function sayac(baslangic: number) {
  let son = baslangic;
  const istekler: { onek: string; adet: number; en: number }[] = [];
  return { istekler, numaraAyir: async (_d: string, onek: string, _e: string, adet: number, en: number) => (istekler.push({ onek, adet, en }), (son = Math.max(son, en) + adet)) };
}

describe("new record numbers from the relay (PLAN 4a.3)", () => {
  it("the görev and its activity line take their numbers from the relay's counter, one request per series", async () => {
    const r = sayac(40);
    const { o, sheets } = await kur({}, undefined, { numaraAyir: r.numaraAyir });
    expect((await o.komut("gorevEkle", { komutId: "g1", is: "Birinci", dosya: "D-0118", son: "2026-11-27" })).yanit.durum).toBe("yazildi");
    expect(r.istekler.map((x) => x.onek).sort()).toEqual(["G", "H"]);
    expect(gorevNolari(sheets.hucreler(UYG, "GÖREVLER") as string[][])).toHaveLength(1);
    expect(gorevNolari(sheets.hucreler(UYG, "GÖREVLER") as string[][])[0]).toMatch(/^G-0041-/);
  });

  it("while another device takes numbers from the same counter, twenty commands still get twenty different numbers", async () => {
    const r = sayac(0);
    const { o, sheets } = await kur({}, undefined, { numaraAyir: async (...a) => (await r.numaraAyir(...a)) });
    for (let i = 0; i < 20; i++) {
      // the other device takes a number of each series between two commands
      await r.numaraAyir("", "G", "", 1, 0);
      await r.numaraAyir("", "H", "", 1, 0);
      expect((await o.komut("gorevEkle", { komutId: `g${i}`, is: `İş ${i}`, dosya: "D-0118", son: "2026-11-27" })).yanit.durum).toBe("yazildi");
    }
    const no = gorevNolari(sheets.hucreler(UYG, "GÖREVLER") as string[][]);
    expect(new Set(no).size).toBe(20);
  });

  it("offline (the relay does not answer) the local numbering is used and the command still lands", async () => {
    const { o, sheets } = await kur({}, undefined, { numaraAyir: async () => null });
    expect((await o.komut("gorevEkle", { komutId: "g1", is: "Birinci", dosya: "D-0118", son: "2026-11-27" })).yanit.durum).toBe("yazildi");
    expect(gorevNolari(sheets.hucreler(UYG, "GÖREVLER") as string[][])[0]).toMatch(/^G-0001-/);
  });
});
