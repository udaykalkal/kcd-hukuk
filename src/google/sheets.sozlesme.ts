import { describe, expect, it } from "vitest";
import type { DosyaYapisi, SheetsPlug } from "./sheets";

export const DOSYA = "dosya-1";
export const TABLO = { liste: [["no", "AD"], ["D-0001", "Ali"], ["D-0002", ""]] };

/** The service's JSON for a structure read, built from what the fake knows: lets the adapter stubs answer like Google. */
export function yapiJson(y: DosyaYapisi): unknown {
  const kv = (m: Record<string, string>) => Object.entries(m).map(([metadataKey, metadataValue]) => ({ metadataKey, metadataValue }));
  return {
    developerMetadata: kv(y.meta),
    sheets: y.sekmeler.map((t) => {
      const uzun = Math.max(-1, ...t.dogrulamalar.map((x) => x.sutun), ...Object.keys(t.bicimler).map(Number));
      const values = Array.from({ length: uzun + 1 }, (_, c) => {
        const dv = t.dogrulamalar.find((x) => x.sutun === c);
        const bicim = t.bicimler[c];
        return { ...(dv ? { dataValidation: { condition: { type: dv.liste ? "ONE_OF_LIST" : "CUSTOM_FORMULA" }, strict: dv.sert } } : {}), ...(bicim ? { userEnteredFormat: { numberFormat: { type: "TEXT", pattern: bicim } } } : {}) }; // katman: baslik-degil
      });
      return {
        properties: { sheetId: t.sekmeId, title: t.ad, gridProperties: { frozenRowCount: t.donukSatir, columnCount: t.sutunSayisi } },
        protectedRanges: t.korumalar.map((k) => ({ range: { sheetId: t.sekmeId, startColumnIndex: k.baslangicSutun, endColumnIndex: k.bitisSutun }, description: k.aciklama, warningOnly: k.yalnizUyari })),
        developerMetadata: kv(t.meta),
        data: [{ rowData: [{ values }] }],
      };
    }),
  };
}

/** The one contract every sheets plug obeys. Run against the fake, the connector adapter, and a real runtime when present. */
export function sozlesme(ad: string, uret: () => { plug: SheetsPlug; hazir: () => void; hataVer: (k: "kota" | "baglanti_yok") => void }, kotaKodu: "kota" | "db_kota" = "kota") {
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

    it("reports what a batch dressed a tab with: freeze, dropdown, number format, protection and metadata", async () => {
      const { plug, hazir } = uret();
      hazir();
      const b = await plug.bilgi(DOSYA);
      const id = b.ok ? (b.deger.sekmeler[0]?.sekmeId ?? 0) : 0;
      const yaz = await plug.duzenle(DOSYA, [
        { updateSheetProperties: { properties: { sheetId: id, gridProperties: { frozenRowCount: 1 } }, fields: "gridProperties.frozenRowCount" } },
        { setDataValidation: { range: { sheetId: id, startRowIndex: 1, endRowIndex: 1000, startColumnIndex: 1, endColumnIndex: 2 }, rule: { condition: { type: "ONE_OF_LIST", values: [{ userEnteredValue: "a" }, { userEnteredValue: "b" }] }, strict: false } } }, // katman: baslik-degil
        { repeatCell: { range: { sheetId: id, startRowIndex: 1, endRowIndex: 1000, startColumnIndex: 0, endColumnIndex: 1 }, cell: { userEnteredFormat: { numberFormat: { type: "TEXT", pattern: "@" } } }, fields: "userEnteredFormat.numberFormat" } }, // katman: baslik-degil
        { addProtectedRange: { protectedRange: { range: { sheetId: id, startColumnIndex: 0, endColumnIndex: 1 }, description: "kcd-duzen: x", warningOnly: true } } },
        { createDeveloperMetadata: { developerMetadata: { metadataKey: "kcd-duzen", metadataValue: '{"v":1}', location: { spreadsheet: true }, visibility: "DOCUMENT" } } }, // katman: baslik-degil
      ]);
      expect(yaz.ok).toBe(true);
      const y = await plug.yapi(DOSYA);
      expect(y.ok).toBe(true);
      if (!y.ok) return;
      expect(y.deger.meta).toEqual({ "kcd-duzen": '{"v":1}' });
      const t = y.deger.sekmeler.find((x) => x.sekmeId === id);
      expect(t?.donukSatir).toBe(1);
      expect(t?.dogrulamalar).toEqual([{ sutun: 1, liste: true, sert: false }]);
      expect(t?.bicimler[0]).toBe("@");
      expect(t?.korumalar).toEqual([{ aciklama: "kcd-duzen: x", yalnizUyari: true, baslangicSutun: 0, bitisSutun: 1 }]);
    });

    it("updates a metadata entry in place and writes a heading cell through a batch", async () => {
      const { plug, hazir } = uret();
      hazir();
      const b = await plug.bilgi(DOSYA);
      const id = b.ok ? (b.deger.sekmeler[0]?.sekmeId ?? 0) : 0;
      await plug.duzenle(DOSYA, [{ createDeveloperMetadata: { developerMetadata: { metadataKey: "k", metadataValue: "1", location: { spreadsheet: true }, visibility: "DOCUMENT" } } }]); // katman: baslik-degil
      expect((await plug.duzenle(DOSYA, [{ updateDeveloperMetadata: { dataFilters: [{ developerMetadataLookup: { metadataKey: "k", locationType: "SPREADSHEET" } }], developerMetadata: { metadataValue: "2" }, fields: "metadataValue" } }, { updateCells: { start: { sheetId: id, rowIndex: 0, columnIndex: 2 }, rows: [{ values: [{ userEnteredValue: { stringValue: "YENİ" } }] }], fields: "userEnteredValue" } }])).ok).toBe(true); // katman: baslik-degil
      const y = await plug.yapi(DOSYA);
      expect(y.ok && y.deger.meta.k).toBe("2");
      expect(await plug.oku(DOSYA, "'liste'!C1")).toEqual({ ok: true, deger: [["YENİ"]] }); // katman: baslik-degil
    });

    it("applies none of a batch when one request is refused", async () => {
      const { plug, hazir } = uret();
      hazir();
      const b = await plug.bilgi(DOSYA);
      const id = b.ok ? (b.deger.sekmeler[0]?.sekmeId ?? 0) : 0;
      const r = await plug.duzenle(DOSYA, [{ updateSheetProperties: { properties: { sheetId: id, gridProperties: { frozenRowCount: 2 } }, fields: "gridProperties.frozenRowCount" } }, { updateSheetProperties: { properties: { sheetId: 99999, gridProperties: { frozenRowCount: 1 } }, fields: "gridProperties.frozenRowCount" } }]);
      expect(r.ok).toBe(false);
      const y = await plug.yapi(DOSYA);
      expect(y.ok && y.deger.sekmeler.find((x) => x.sekmeId === id)?.donukSatir).toBe(0);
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
      expect(await plug.oku(DOSYA, "'liste'!A1")).toEqual({ ok: false, kod: kotaKodu });
      hataVer("baglanti_yok");
      expect(await plug.oku(DOSYA, "'liste'!A1")).toEqual({ ok: false, kod: "baglanti_yok" });
    });
  });
}

