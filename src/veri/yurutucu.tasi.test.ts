import { describe, expect, it } from "vitest";
import type { Deger } from "../cekirdek/kayit";
import { sheetsSahte, type SahteSheets } from "../google/sheets.sahte";
import { SILINEN_SEKME_AD } from "../sema/silinen";
import { TUR } from "../sema/tur";
import type { Adim } from "./plan";
import { A, DAVA, SIL, SIL_BASLIK, BASLIK, baglam, hucreAl, no, plan, satirlar } from "./yurutucu.yardim";
import { yurut } from "./yurutucu";

/** The same file with two tabs of the same shape: DAVALAR (id 11) and a second tab (id 13) the row moves to. */
const HEDEF = 13;
function kur(): SahteSheets {
  const f = sheetsSahte();
  f.dosyaKur(A, "A", { [TUR.dava]: satirlar(), BITEN: [BASLIK], [SILINEN_SEKME_AD]: [SIL_BASLIK] }, { sekmeIdleri: { [TUR.dava]: DAVA, BITEN: HEDEF, [SILINEN_SEKME_AD]: SIL } });
  return f;
}
const bag = { ...baglam, sekme: (d: string, id: number) => (id === HEDEF ? baglam.sekme(d, DAVA) && { ...baglam.sekme(d, DAVA)!, sekmeId: HEDEF, ad: "BITEN" } : baglam.sekme(d, id)) };
const tasi = (kayit: string): Adim[] => [
  { tur: "ekle", sekme: { dosya: A, sekmeId: HEDEF }, kayitNo: no(kayit), degerler: { kayit, muvekkil: "Ali", durum: "Derdest", davaDegeri: "2.000,00", esas: "2026/2" } },
  { tur: "sil", ref: { dosya: A, sekmeId: DAVA, kayitNo: no(kayit) }, mod: "temizle" },
];
const satir = (f: SahteSheets, sekme: string, n: number): Deger[] => f.hucreler(A, sekme)[n - 1] ?? [];

describe("a move: ekle into the other tab, then the source row is emptied", () => {
  it("writes the new row, empties the old one, logs nothing, and the reader sees the row only once", async () => {
    const f = kur();
    const y = await yurut({ plan: plan(tasi("D-0002")), sheets: f, baglam: bag });
    expect(y.durum).toBe("yazildi");
    expect(satir(f, "BITEN", 2)[0]).toBe("D-0002");
    expect(satir(f, TUR.dava, 3).filter((h) => h !== "")).toEqual([]);
    expect(satir(f, TUR.dava, 2)[0]).toBe("D-0001");
    expect(f.hucreler(A, SILINEN_SEKME_AD)).toHaveLength(1);
  });

  it("running it again changes nothing", async () => {
    const f = kur();
    await yurut({ plan: plan(tasi("D-0002")), sheets: f, baglam: bag });
    const once = JSON.stringify([f.hucreler(A, TUR.dava), f.hucreler(A, "BITEN")]);
    expect((await yurut({ plan: plan(tasi("D-0002")), sheets: f, baglam: bag })).durum).toBe("yazildi");
    expect(JSON.stringify([f.hucreler(A, TUR.dava), f.hucreler(A, "BITEN")])).toBe(once);
  });

  it("a stop after the new row was written leaves the row in both tabs, and a rerun finishes the move", async () => {
    const f = kur();
    let yazma = 0;
    const kesik: SahteSheets = { ...f, yaz: async (d, a, v) => (++yazma === 2 ? { ok: false, kod: "baglanti_yok" } : f.yaz(d, a, v)) };
    const y = await yurut({ plan: plan(tasi("D-0002")), sheets: kesik, baglam: bag });
    expect(y.durum).toBe("bekliyor");
    expect(satir(f, "BITEN", 2)[0]).toBe("D-0002");
    expect(satir(f, TUR.dava, 3)[0]).toBe("D-0002");
    expect((await yurut({ plan: plan(tasi("D-0002")), sheets: f, baglam: bag })).durum).toBe("yazildi");
    expect(satir(f, TUR.dava, 3).filter((h) => h !== "")).toEqual([]);
  });

  it("a cell of the source row someone changed since the read is a conflict and nothing is written", async () => {
    const f = kur();
    let okuma = 0;
    const sar: SahteSheets = { ...f, okuCok: async (d, a) => { if (++okuma === 2) f.elleYaz(A, TUR.dava, 3, 2, "Başkası"); return f.okuCok(d, a); } };
    const y = await yurut({ plan: plan(tasi("D-0002")), sheets: sar, baglam: bag });
    expect(y.durum).toBe("cakisma");
    expect(hucreAl(f, A, "BITEN", 2, 1)).toBe("");
    expect(hucreAl(f, A, TUR.dava, 3, 1)).toBe("D-0002");
  });

  it("has no inverse (Geri al is not offered)", async () => {
    const { geriPlan } = await import("./yurutucu");
    expect(geriPlan(plan(tasi("D-0002")), "t")).toBeNull();
  });
});
