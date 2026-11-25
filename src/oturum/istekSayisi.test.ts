import { describe, expect, it } from "vitest";
import type { Sonuc } from "../cekirdek/yanit";
import { bilgiOnbellekli, type BilgiDeposu } from "../google/bilgiOnbellek";
import type { DosyaBilgi, SheetsPlug } from "../google/sheets";
import { sheetsSahte } from "../google/sheets.sahte";
import { SAHTE_DOSYA } from "./sahteOfis";
import { kur } from "./sahteKur";

/** docs/MIMARI.md §10: a save costs few requests, because a minute holds about 48 of them for every device. */
async function sayacli() {
  const say = { oku: 0, yaz: 0, bilgi: 0 };
  const k = await kur({}, (f) => ({
    ...f,
    oku: async (d, a) => (say.oku++, f.oku(d, a)),
    okuCok: async (d, a) => (say.oku++, f.okuCok(d, a)),
    bilgi: async (d) => (say.bilgi++, f.bilgi(d)),
    yazCok: async (d, l) => (say.yaz++, f.yazCok(d, l)),
  }));
  const sifirla = () => Object.assign(say, { oku: 0, yaz: 0, bilgi: 0 });
  sifirla();
  return { ...k, say, sifirla };
}

describe("requests per save (Sheets mode)", () => {
  it("a görev in one workbook: first look at the two files, the guard, one write, the read-back: 4 reads + 1 write, no tab-list request", async () => {
    const { o, say, sheets } = await sayacli();
    const y = await o.komut("gorevEkle", { komutId: "g1", is: "Bilirkişi raporunu oku", dosya: "D-0118", son: "2026-11-27" });
    expect(y.yanit.durum).toBe("yazildi");
    expect(say).toEqual({ oku: 4, yaz: 1, bilgi: 0 });
    expect(say.oku + say.yaz).toBeLessThanOrEqual(6);
    // the screen shows what the sheet holds: the new görev and its activity line are in the store without a final reload
    const gorevler = o.al().magaza?.dosyalar.uygulama?.tablolar.find((t) => t.sekme.tur === "GOREVLER")?.okuma?.kayitlar ?? [];
    expect(gorevler).toHaveLength(1);
    expect(String(gorevler[0]?.alanlar.is?.ham ?? gorevler[0]?.kayitNo)).not.toBe("");
    expect(sheets.hucreler(SAHTE_DOSYA.uygulama as string, "ETKİNLİK")).toHaveLength(2);
  });

  it("a second save in a row costs the same", async () => {
    const { o, say, sifirla } = await sayacli();
    await o.komut("gorevEkle", { komutId: "g1", is: "Birinci", dosya: "D-0118", son: "2026-11-27" });
    sifirla();
    const y = await o.komut("gorevEkle", { komutId: "g2", is: "İkinci", dosya: "D-0118", son: "2026-11-27" });
    expect(y.yanit.durum).toBe("yazildi");
    expect(say).toEqual({ oku: 4, yaz: 1, bilgi: 0 });
    const gorevler = o.al().magaza?.dosyalar.uygulama?.tablolar.find((t) => t.sekme.tur === "GOREVLER")?.okuma?.kayitlar ?? [];
    expect(gorevler).toHaveLength(2);
  });

  it("the guard before the write still catches a cell somebody changed after the first look (the first look is reused, the guard is not)", async () => {
    let dokundu = false;
    const k = await kur({}, (f) => ({
      ...f,
      okuCok: async (d, a) => {
        // the guard reads single cells; the hand edit lands right before it
        if (!dokundu && d === SAHTE_DOSYA.uygulama && !a.some((x) => x.includes(":BZ"))) {
          dokundu = true;
          f.elleYaz(d, "GÖREVLER", 2, 1, "G-0001-test");
        }
        return f.okuCok(d, a);
      },
    }));
    const y = await k.o.komut("gorevEkle", { komutId: "g1", is: "X", dosya: "D-0118", son: "2026-11-27" });
    // the new row's cells were taken between the first look and the write: nothing is written over them; the command is planned again
    expect(dokundu).toBe(true);
    expect(k.sheets.hucreler(SAHTE_DOSYA.uygulama as string, "GÖREVLER")[1]?.[0]).toBe("G-0001-test");
    expect(y.yanit.durum === "yazildi" ? k.sheets.hucreler(SAHTE_DOSYA.uygulama as string, "GÖREVLER").length : 3).toBeGreaterThanOrEqual(3);
  });
});

describe("bilgiOnbellekli: the tab list is kept for a minute", () => {
  const sahte = (): { plug: SheetsPlug; cagri: () => number; zaman: { t: number } } => {
    const f = sheetsSahte();
    f.dosyaKur("d1", "Dosya", { A: [["x"]] }, { sekmeIdleri: { A: 1 } });
    let n = 0;
    const plug: SheetsPlug = { ...f, bilgi: async (d): Promise<Sonuc<DosyaBilgi>> => (n++, f.bilgi(d)) };
    return { plug, cagri: () => n, zaman: { t: 0 } };
  };

  it("serves the second ask from memory, asks again after a minute, and forgets at once when a read of that file fails or the structure changes", async () => {
    const { plug, cagri, zaman } = sahte();
    const depo: BilgiDeposu = new Map();
    const p = bilgiOnbellekli(plug, depo, () => zaman.t);
    await p.bilgi("d1");
    await p.bilgi("d1");
    expect(cagri()).toBe(1);
    zaman.t = 61_000;
    await p.bilgi("d1");
    expect(cagri()).toBe(2);
    await p.okuCok("d1", ["'YOK'!A1:BZ"]); // a renamed or missing tab fails the read
    await p.bilgi("d1");
    expect(cagri()).toBe(3);
    await p.duzenle("d1", []);
    await p.bilgi("d1");
    expect(cagri()).toBe(4);
  });

  it("taze: always asks and refills the memory (the connect and the refresh)", async () => {
    const { plug, cagri, zaman } = sahte();
    const depo: BilgiDeposu = new Map();
    const taze = bilgiOnbellekli(plug, depo, () => zaman.t, true);
    await taze.bilgi("d1");
    await taze.bilgi("d1");
    expect(cagri()).toBe(2);
    await bilgiOnbellekli(plug, depo, () => zaman.t).bilgi("d1");
    expect(cagri()).toBe(2);
  });
});
