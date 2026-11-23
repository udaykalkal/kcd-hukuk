import { describe, expect, it } from "vitest";
import { araligiOku, araligiYaz, sutunAd, sutunNo } from "./a1";
import { hataKodu, sheetsBaglayici, sheetsClaude, type AracCagir } from "./sheets";
import { sheetsSahte } from "./sheets.sahte";
import { DOSYA, TABLO, sozlesme, yapiJson } from "./sheets.sozlesme";

sozlesme("fake", () => {
  const f = sheetsSahte();
  return { plug: f, hazir: () => f.dosyaKur(DOSYA, "Deneme", TABLO), hataVer: (k) => f.hataVer(k) };
});

/** A stub connector that answers like the real tools do (one wrapper level on some of them). */
function sahteBaglayici() {
  const f = sheetsSahte();
  let hata: "kota" | "baglanti_yok" | null = null;
  const cagir: AracCagir = async (arac, girdi) => {
    if (hata) {
      const k = hata;
      hata = null;
      throw new Error(k === "kota" ? "429 RESOURCE_EXHAUSTED" : "fetch failed");
    }
    const id = girdi.spreadsheetId as string;
    if (arac === "get_values") {
      const s = await f.oku(id, girdi.range as string);
      if (!s.ok) throw new Error("hata");
      return { range: girdi.range, values: s.deger };
    }
    if (arac === "update_values") {
      const y = await f.yaz(id, girdi.range as string, girdi.values as never);
      if (!y.ok) throw new Error("Range exceeds grid limits");
      return { updatedCells: 1 };
    }
    if (arac === "get_spreadsheet" && girdi.includeGridData === true) return { content: yapiJson(f.yapiOku(id)) };
    if (arac === "get_spreadsheet") {
      const b = await f.bilgi(id);
      if (!b.ok) throw new Error("hata");
      return {
        content: {
          properties: { title: b.deger.ad, locale: b.deger.locale, timeZone: b.deger.saatDilimi },
          sheets: b.deger.sekmeler.map((x) => ({ properties: { sheetId: x.sekmeId, title: x.ad, gridProperties: { rowCount: x.satir, columnCount: x.sutun } } })),
        },
      };
    }
    if (arac === "update_spreadsheet") {
      const r = await f.duzenle(id, girdi.requests as never);
      if (!r.ok) throw new Error("Invalid requests");
      return {};
    }
    throw new Error(`unknown tool ${arac}`);
  };
  return { plug: sheetsBaglayici(cagir), hazir: () => f.dosyaKur(DOSYA, "Deneme", TABLO), hataVer: (k: "kota" | "baglanti_yok") => (hata = k) };
}
sozlesme("connector adapter over a stub", sahteBaglayici);

describe("connector adapter", () => {
  it("names only the four Sheets tools and passes the file id", async () => {
    const cagrilar: string[] = [];
    const plug = sheetsBaglayici(async (arac, girdi) => {
      cagrilar.push(`${arac}:${String(girdi.spreadsheetId)}`);
      return arac === "get_spreadsheet" ? { sheets: [] } : { values: [] };
    });
    await plug.oku("x", "A1");
    await plug.yaz("x", "A1", [["a"]]);
    await plug.bilgi("x");
    await plug.duzenle("x", []);
    expect(cagrilar).toEqual(["get_values:x", "update_values:x", "get_spreadsheet:x", "update_spreadsheet:x"]);
  });

  it("treats a payload wrapper and a null cell like the service does", async () => {
    const plug = sheetsBaglayici(async () => ({ payload: { content: { values: [["a", null]] } } }));
    expect(await plug.oku("x", "A1:B1")).toEqual({ ok: true, deger: [["a", ""]] });
  });

  it("answers baglanti_yok for a malformed file description", async () => {
    const plug = sheetsBaglayici(async () => ({}));
    expect(await plug.bilgi("x")).toEqual({ ok: false, kod: "baglanti_yok" });
  });

  it("fails closed when no Claude host exists", async () => {
    expect(await sheetsClaude().oku("x", "A1")).toEqual({ ok: false, kod: "baglanti_yok" });
  });

  it("recognises quota by status and by words", () => {
    expect(hataKodu(Object.assign(new Error("x"), { status: 429 }))).toBe("kota");
    expect(hataKodu(new Error("Quota exceeded for metric"))).toBe("kota");
    expect(hataKodu(new Error("socket hang up"))).toBe("baglanti_yok");
    expect(hataKodu("rate limit")).toBe("kota");
  });
});

describe("fake behaviour the planners rely on", () => {
  it("skips null cells on write, as the service does", async () => {
    const f = sheetsSahte();
    f.dosyaKur(DOSYA, "D", { T: [["a", "b"]] });
    await f.yaz(DOSYA, "T!A1:B1", [[null, "z"]]);
    expect(f.hucreler(DOSYA, "T")).toEqual([["a", "z"]]);
  });

  it("refuses an unknown tab and a malformed range", async () => {
    const f = sheetsSahte();
    f.dosyaKur(DOSYA, "D", { T: [] });
    expect(await f.oku(DOSYA, "Yok!A1")).toEqual({ ok: false, kod: "sekme_yok", p: { sekme: "Yok" } });
    expect(await f.oku(DOSYA, "T!??")).toEqual({ ok: false, kod: "aralik_gecersiz", p: { aralik: "T!??" } });
  });

  it("lets a test make a hand edit between two reads", async () => {
    const f = sheetsSahte();
    f.dosyaKur(DOSYA, "D", { T: [["a"]] });
    f.elleYaz(DOSYA, "T", 1, 1, "b");
    expect(await f.oku(DOSYA, "T!A1")).toEqual({ ok: true, deger: [["b"]] });
  });
});

describe("A1 helpers", () => {
  it("converts column letters both ways", () => {
    expect(sutunNo("A")).toBe(1);
    expect(sutunNo("AA")).toBe(27);
    expect(sutunAd(26)).toBe("Z");
    expect(sutunAd(28)).toBe("AB");
  });

  it("reads quoted tab names with an apostrophe", () => {
    expect(araligiOku("'Ali''nin'!B2:D")).toEqual({ sekme: "Ali'nin", sutun1: 2, satir1: 2, sutun2: 4, satir2: null });
    expect(araligiOku("A:C")).toEqual({ sekme: null, sutun1: 1, satir1: 1, sutun2: 3, satir2: null });
    expect(araligiOku("??")).toBeNull();
  });

  it("writes a range with a quoted tab", () => {
    expect(araligiYaz({ sekme: "Ali'nin", sutun1: 1, satir1: 2, sutun2: 3, satir2: 5 })).toBe("'Ali''nin'!A2:C5");
  });
});
