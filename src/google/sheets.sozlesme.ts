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

