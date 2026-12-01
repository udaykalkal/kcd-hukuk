import { describe, expect, it } from "vitest";
import type { Deger } from "../cekirdek/kayit";
import type { SheetsPlug } from "../google/sheets";
import { sheetsSahte } from "../google/sheets.sahte";
import { DAVA_ALAN } from "../sema/listeler";
import { TUR } from "../sema/tur";
import { A, baglam, DAVA, hucreAl, kur, plan, sayac, yaz } from "./yurutucu.yardim";
import { yurut, type YurutucuBaglami } from "./yurutucu";

/** 17-K-08: the heading of an optional column (today only `sifat` on dava and icra) is added by the first save that needs it. */
const BASLIK_SIFAT = "MÜVEKKİLİN SIFATI";
const baslikSatiri = (f: ReturnType<typeof kur>) => f.hucreler(A, "DAVALAR")[0] ?? [];
const sayiSifat = (f: ReturnType<typeof kur>) => baslikSatiri(f).filter((h) => h === BASLIK_SIFAT).length;

describe("the first save of a side adds the heading as the new last column", () => {
  it("writes the heading and the cell in one request and touches nothing else", async () => {
    const f = kur();
    const once = f.hucreler(A, "DAVALAR").map((r) => [...r]);
    const s = sayac(f);
    const y = await yurut({ plan: plan([yaz(A, "D-0001", ["sifat", "", "Davalı"])]), sheets: s.plug, baglam });
    expect(y.durum).toBe("yazildi");
    expect(s.istekler).toHaveLength(1);
    const sonra = f.hucreler(A, "DAVALAR");
    expect(sonra[0]).toEqual([...(once[0] ?? []), BASLIK_SIFAT]);
    expect(sonra[1]).toEqual([...(once[1] ?? []), "Davalı"]);
    expect(sonra[2]).toEqual(once[2]);
    expect(sonra[3]).toEqual(once[3]);
  });

  it("a second save finds the heading and adds no second one", async () => {
    const f = kur();
    await yurut({ plan: plan([yaz(A, "D-0001", ["sifat", "", "Davalı"])]), sheets: f, baglam });
    const y = await yurut({ plan: plan([yaz(A, "D-0002", ["sifat", "", "Davacı"])]), sheets: f, baglam });
    expect(y.durum).toBe("yazildi");
    expect(sayiSifat(f)).toBe(1);
    expect(hucreAl(f, A, "DAVALAR", 3, 7)).toBe("Davacı");
  });

  it("an EMPTY side into a table without the heading writes nothing", async () => {
    const f = kur();
    const once = JSON.stringify(f.hucreler(A, "DAVALAR"));
    const s = sayac(f);
    const y = await yurut({ plan: plan([yaz(A, "D-0001", ["sifat", "", ""])]), sheets: s.plug, baglam });
    expect(y.durum).toBe("yazildi");
    expect(s.yazlar).toHaveLength(0);
    expect(JSON.stringify(f.hucreler(A, "DAVALAR"))).toBe(once);
  });

  it("any other missing column still refuses with sutun_yok, and nothing is written", async () => {
    const f = kur();
    const once = JSON.stringify(f.hucreler(A, "DAVALAR"));
    const y = await yurut({ plan: plan([yaz(A, "D-0001", ["karsi", "", "Mavi A.Ş."])]), sheets: f, baglam });
    expect(y).toMatchObject({ durum: "reddedildi", kod: "sutun_yok" });
    expect(JSON.stringify(f.hucreler(A, "DAVALAR"))).toBe(once);
  });

  it("a new file with a side adds the heading too; one without a side does not", async () => {
    const f = kur();
    const ekle = (no: string, sifat: string) => plan([{ tur: "ekle", sekme: { dosya: A, sekmeId: DAVA }, kayitNo: no as never, degerler: { kayit: no, muvekkil: "Yeni", ...(sifat ? { sifat } : {}) } }]);
    expect((await yurut({ plan: ekle("D-0010", ""), sheets: f, baglam })).durum).toBe("yazildi");
    expect(sayiSifat(f)).toBe(0);
    expect((await yurut({ plan: ekle("D-0011", "Davalı"), sheets: f, baglam })).durum).toBe("yazildi");
    expect(sayiSifat(f)).toBe(1);
    const satir = f.hucreler(A, "DAVALAR").find((r) => r[0] === "D-0011");
    expect(satir?.[6]).toBe("Davalı");
  });
});

describe("two people at once end with one heading", () => {
  it("the relay refuses the second write (cakisma): the retry sees the first heading and adds none", async () => {
    const f = kur();
    let ilk = true;
    const plug: SheetsPlug = {
      ...f,
      yazCok: async (d, l, b) => {
        if (ilk) {
          ilk = false;
          await yurut({ plan: plan([yaz(A, "D-0002", ["sifat", "", "Davacı"])]), sheets: f, baglam });
          return { ok: false, kod: "cakisma" };
        }
        return f.yazCok(d, l, b);
      },
    };
    const y = await yurut({ plan: plan([yaz(A, "D-0001", ["sifat", "", "Davalı"])]), sheets: plug, baglam });
    expect(y.durum).toBe("yazildi");
    expect(sayiSifat(f)).toBe(1);
    expect(hucreAl(f, A, "DAVALAR", 2, 7)).toBe("Davalı");
    expect(hucreAl(f, A, "DAVALAR", 3, 7)).toBe("Davacı");
  });

  it("the guard read finds the heading already there: a conflict, not a second heading; run again it lands", async () => {
    const f = kur();
    let okumalar = 0;
    const plug: SheetsPlug = {
      ...f,
      okuCok: async (d, l) => {
        okumalar++;
        if (okumalar === 2) await yurut({ plan: plan([yaz(A, "D-0002", ["sifat", "", "Davacı"])]), sheets: f, baglam });
        return f.okuCok(d, l);
      },
    };
    const p = plan([yaz(A, "D-0001", ["sifat", "", "Davalı"])]);
    const y = await yurut({ plan: p, sheets: plug, baglam });
    expect(["cakisma", "yazildi"]).toContain(y.durum);
    expect(sayiSifat(f)).toBe(1);
    if (y.durum !== "yazildi") expect((await yurut({ plan: p, sheets: f, baglam })).durum).toBe("yazildi");
    expect(sayiSifat(f)).toBe(1);
    expect(hucreAl(f, A, "DAVALAR", 2, 7)).toBe("Davalı");
  });
});

describe("rollback safety: code that does not know the field keeps the column (docs/MIMARI.md §6)", () => {
  it("an unknown last column and its cells survive the next write of another field", async () => {
    const f = sheetsSahte();
    const eskiAlanlar = DAVA_ALAN.filter((a) => a.alan !== "sifat");
    const grid: Deger[][] = [
      ["KCD NO", "MÜVEKKİL", "DURUM", BASLIK_SIFAT],
      ["D-0001", "Ada", "Derdest", "Davalı"],
      ["D-0002", "Ali", "Derdest", "Davacı"],
    ];
    f.dosyaKur(A, "A", { [TUR.dava]: grid.map((r) => [...r]) }, { sekmeIdleri: { [TUR.dava]: DAVA } });
    const eski: YurutucuBaglami = {
      sekme: (d, id) => (id === DAVA ? { dosyaId: d, sekmeId: DAVA, ad: TUR.dava, baslikSatiri: 1, veriBaslangici: 2, alanlar: eskiAlanlar, kayitAlani: "kayit" } : null),
      silinen: () => null,
      silinenYok: () => true,
    };
    const y = await yurut({ plan: plan([yaz(A, "D-0001", ["muvekkil", "Ada", "Ada Yeni"])]), sheets: f, baglam: eski });
    expect(y.durum).toBe("yazildi");
    const sonra = f.hucreler(A, "DAVALAR");
    expect(sonra[0]).toEqual(grid[0]);
    expect(sonra[1]).toEqual(["D-0001", "Ada Yeni", "Derdest", "Davalı"]);
    expect(sonra[2]).toEqual(grid[2]);
  });
});
