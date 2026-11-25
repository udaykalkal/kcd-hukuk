import { describe, expect, it } from "vitest";
import { maliOzet, muvekkileGore } from "../alan/mali/sorgular";
import { eslesmemisListesi } from "./eslesmemisVeri";
import { maliGirdisi } from "./maliPano";
import { sahteMaliEkle } from "./sahteOfis";
import { kur } from "./sahteKur";

/** The money layer of the made-up office (`sahteMali.json`): the browser build has it, so Mali, Eşleşmemiş and the automatic ties have something to show. */
describe("the made-up office with its money layer", () => {
  it("has 12 tahsilat and 8 masraf rows beside the old one, and the three lists have the counts the journeys can rely on", async () => {
    const { o } = await kur({}, sahteMaliEkle);
    const m = o.al().magaza;
    if (!m) throw new Error("no store");
    const g = maliGirdisi(m);
    expect(g.tahsilatlar).toHaveLength(12);
    expect(g.masraflar).toHaveLength(9);
    expect(g.muvekkiller.map((x) => x.no)).toEqual(["M-0001", "M-0002", "M-0003", "M-0004", "M-0005", "M-0006"]);
    // the row with no TARİH and AY "Şubat 2026", and the one in dollars
    expect(g.tahsilatlar.find((x) => x.kayitNo === "T-0005")).toMatchObject({ tarih: "", ay: "Şubat 2026" });
    expect(g.tahsilatlar.find((x) => x.kayitNo === "T-0011")).toMatchObject({ paraBirimi: "USD" });

    const l = eslesmemisListesi(m);
    // truly unmatched: a name that fits two clients, the generic word, a name that fits none, a person; the ledger's first row has no name at all
    expect(l?.turler.tahsilat?.gruplar.map((x) => x.etiket).sort()).toEqual(["Arabuluculuk", "Bilinmeyen Müşteri Ltd.", "Mehmet Yılmaz", "Yıldız"]);
    expect(l?.turler.masraf?.gruplar.map((x) => x.etiket).sort()).toEqual(["", "Arabuluculuk", "Mehmet Yılmaz", "Yıldız"]);
    expect(l?.toplamSatir).toBe(8);
    // tied by the program and shown for review: "Borsan" is the first word of one client, "APS" is the pair of likely duplicates (smallest number)
    expect(l?.otomatik.tahsilat?.gruplar.map((x) => [x.etiket, x.muvekkilNo]).sort()).toEqual([["APS", "M-0003"], ["Borsan", "M-0002"]]);
    expect(l?.otomatik.masraf?.gruplar.map((x) => [x.etiket, x.muvekkilNo]).sort()).toEqual([["APS", "M-0003"], ["Borsan", "M-0002"]]);
    expect(l?.otomatikSatir).toBe(4);

    const ozet = maliOzet(g, { simdi: "2026-11-25" });
    expect(ozet.eslesmemis).toMatchObject({ adet: 4, masrafAdet: 4 });
    const kisi = muvekkileGore(g, { simdi: "2026-11-25" }).satirlar;
    expect(kisi.find((x) => x.anahtar === "M-0002")).toBeDefined();
    expect(kisi.find((x) => x.anahtar === "M-0005")).toBeDefined();
  });
});
