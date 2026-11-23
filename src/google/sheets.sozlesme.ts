import { describe, expect, it } from "vitest";
import type { SheetsPlug } from "./sheets";

export const DOSYA = "dosya-1";
export const TABLO = { liste: [["no", "AD"], ["D-0001", "Ali"], ["D-0002", ""]] };

/** The one contract every sheets plug obeys. Run against the fake, the connector adapter, and a real runtime when present. */
export function sozlesme(ad: string, uret: () => { plug: SheetsPlug; hazir: () => void; hataVer: (k: "kota" | "baglanti_yok") => void }) {
  describe(`sheets contract: ${ad}`, () => {
    it("reads a range and keeps what the sheet holds", async () => {
      const { plug, hazir } = uret();
      hazir();
      const s = await plug.oku(DOSYA, "'liste'!A1:B3");
      expect(s).toEqual({ ok: true, deger: [["no", "AD"], ["D-0001", "Ali"], ["D-0002"]] });
    });

    it("reads several ranges in the order asked, in one answer", async () => {
      const { plug, hazir } = uret();
      hazir();
      const s = await plug.okuCok(DOSYA, ["'liste'!B1:B2", "'liste'!A2:A3"]);
      expect(s).toEqual({ ok: true, deger: [[["AD"], ["Ali"]], [["D-0001"], ["D-0002"]]] });
      expect(await plug.okuCok(DOSYA, [])).toEqual({ ok: true, deger: [] });
    });

    it("fails the whole batch when one range fails", async () => {
      const { plug, hazir } = uret();
      hazir();
      const s = await plug.okuCok(DOSYA, ["'liste'!A1", "'yok'!A1"]);
      expect(s.ok).toBe(false);
    });

    it("says the file's locale and time zone", async () => {
      const { plug, hazir } = uret();
      hazir();
      const s = await plug.bilgi(DOSYA);
      expect(s.ok && [s.deger.locale, s.deger.saatDilimi]).toEqual(["tr_TR", "Europe/Istanbul"]);
    });

    it("reads an open range down to the last filled row", async () => {
      const { plug, hazir } = uret();
      hazir();
      const s = await plug.oku(DOSYA, "'liste'!A2:B");
      expect(s).toEqual({ ok: true, deger: [["D-0001", "Ali"], ["D-0002"]] });
    });

    it("writes cells and reads them back", async () => {
      const { plug, hazir } = uret();
      hazir();
      expect(await plug.yaz(DOSYA, "'liste'!B3", [["Veli"]])).toEqual({ ok: true, deger: undefined });
      expect(await plug.oku(DOSYA, "'liste'!B3")).toEqual({ ok: true, deger: [["Veli"]] });
    });

    it("refuses a write beyond the grid until the grid is extended, like Google", async () => {
      const { plug, hazir } = uret();
      hazir();
      const b = await plug.bilgi(DOSYA);
      if (!b.ok) throw new Error("beklenmedik");
      const sekme = b.deger.sekmeler[0];
      if (!sekme) throw new Error("beklenmedik");
      const asan = `'liste'!A${sekme.satir + 1}`;
      expect((await plug.yaz(DOSYA, asan, [["x"]])).ok).toBe(false);
      expect((await plug.duzenle(DOSYA, [{ appendDimension: { sheetId: sekme.sekmeId, dimension: "ROWS", length: 5 } }])).ok).toBe(true); // katman: baslik-degil
      expect((await plug.yaz(DOSYA, asan, [["x"]])).ok).toBe(true);
      const b2 = await plug.bilgi(DOSYA);
      expect(b2.ok && b2.deger.sekmeler[0]?.satir).toBe(sekme.satir + 5);
    });

    it("stores a leading apostrophe as plain text without the apostrophe", async () => {
      const { plug, hazir } = uret();
      hazir();
      await plug.yaz(DOSYA, "'liste'!B2", [["'=1+1"]]);
      expect(await plug.oku(DOSYA, "'liste'!B2")).toEqual({ ok: true, deger: [["=1+1"]] });
    });

    it("lists the tabs with their numeric ids", async () => {
      const { plug, hazir } = uret();
      hazir();
      const s = await plug.bilgi(DOSYA);
      expect(s.ok).toBe(true);
      if (s.ok) {
        expect(s.deger.ad).toBe("Deneme");
        expect(s.deger.sekmeler.map((x) => x.ad)).toEqual(["liste"]);
        expect(typeof s.deger.sekmeler[0]?.sekmeId).toBe("number");
      }
    });

    it("adds a tab through a structure request", async () => {
      const { plug, hazir } = uret();
      hazir();
      expect((await plug.duzenle(DOSYA, [{ addSheet: { properties: { title: "yeni" } } }])).ok).toBe(true);
      const s = await plug.bilgi(DOSYA);
      expect(s.ok && s.deger.sekmeler.map((x) => x.ad)).toEqual(["liste", "yeni"]);
    });

    it("maps a quota failure to kota and a network failure to baglanti_yok", async () => {
      const { plug, hazir, hataVer } = uret();
      hazir();
      hataVer("kota");
      expect(await plug.oku(DOSYA, "'liste'!A1")).toEqual({ ok: false, kod: "kota" });
      hataVer("baglanti_yok");
      expect(await plug.oku(DOSYA, "'liste'!A1")).toEqual({ ok: false, kod: "baglanti_yok" });
    });
  });
}

