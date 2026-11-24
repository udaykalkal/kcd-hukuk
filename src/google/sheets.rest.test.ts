import { describe, expect, it } from "vitest";
import type { Getir, GetirYanit } from "./oauth";
import { sheetsRest } from "./sheets.rest";
import { sheetsSahte } from "./sheets.sahte";
import { DOSYA, TABLO, sozlesme, yapiJson } from "./sheets.sozlesme";

function yanit(status: number, govde: unknown): GetirYanit {
  return { status, json: async () => govde };
}

/** A stand-in for Google's server over the in-memory sheet. It also records every request. */
function sahteSunucu() {
  const f = sheetsSahte();
  const istekler: { yontem: string; adres: string; yetki: string; govde?: unknown }[] = [];
  let hata: number | "ag" | null = null;
  const getir: Getir = async (adres, init) => {
    istekler.push({ yontem: init.method, adres, yetki: init.headers.authorization ?? "", ...(init.body ? { govde: JSON.parse(init.body) } : {}) });
    if (hata === "ag") {
      hata = null;
      throw new Error("fetch failed");
    }
    if (hata) {
      const k = hata;
      hata = null;
      return yanit(k, { error: { code: k, message: k === 429 ? "Quota exceeded" : "bad", status: k === 429 ? "RESOURCE_EXHAUSTED" : "X" } });
    }
    const u = new URL(adres);
    const parca = u.pathname.split("/");
    const dosya = decodeURIComponent((parca[3] ?? "").replace(/:batchUpdate$/, ""));
    if (parca[4] === "values:batchUpdate") {
      const g = JSON.parse(init.body ?? "{}") as { data: { range: string; values: never }[] };
      const y = await f.yazCok(decodeURIComponent(parca[3] ?? ""), g.data.map((x) => ({ aralik: x.range, degerler: x.values })));
      return y.ok ? yanit(200, { totalUpdatedCells: 1 }) : yanit(400, { error: { message: "Unable to parse range" } });
    }
    if (u.pathname.endsWith(":batchUpdate")) {
      const r = await f.duzenle(dosya, (init.body ? (JSON.parse(init.body) as { requests: object[] }).requests : []) as never);
      return r.ok ? yanit(200, {}) : yanit(400, { error: { message: "Invalid requests" } });
    }
    if (parca[4] === "values:batchGet") {
      const aralar = u.searchParams.getAll("ranges");
      const valueRanges: { range: string; values?: unknown[][] }[] = [];
      for (const a of aralar) {
        const o = await f.oku(dosya, a);
        if (!o.ok) return yanit(400, { error: { message: "Unable to parse range" } });
        valueRanges.push(o.deger.length ? { range: a, values: o.deger } : { range: a });
      }
      return yanit(200, { valueRanges });
    }
    if (parca[4] === "values") {
      const aralik = decodeURIComponent(parca.slice(5).join("/"));
      if (init.method === "get") {
        const s = await f.oku(dosya, aralik);
        return s.ok ? yanit(200, s.deger.length ? { range: aralik, values: s.deger } : { range: aralik }) : yanit(400, { error: { message: "Unable to parse range" } });
      }
      const y = await f.yaz(dosya, aralik, (JSON.parse(init.body ?? "{}") as { values: never }).values);
      return y.ok ? yanit(200, { updatedCells: 1 }) : yanit(400, { error: { message: "Range exceeds grid limits" } });
    }
    if (u.searchParams.get("includeGridData") === "true") return yanit(200, yapiJson(f.yapiOku(dosya)));
    const b = await f.bilgi(dosya);
    if (!b.ok) return yanit(404, { error: { message: "not found" } });
    return yanit(200, {
      properties: { title: b.deger.ad, locale: b.deger.locale, timeZone: b.deger.saatDilimi },
      sheets: b.deger.sekmeler.map((x) => ({ properties: { sheetId: x.sekmeId, title: x.ad, gridProperties: { rowCount: x.satir, columnCount: x.sutun } } })),
    });
  };
  return { f, getir, istekler, hataVer: (k: number | "ag") => (hata = k) };
}

sozlesme("REST adapter over a stub Google", () => {
  const s = sahteSunucu();
  const plug = sheetsRest(async () => ({ ok: true, deger: "belirteç" }), s.getir);
  return { plug, hazir: () => s.f.dosyaKur(DOSYA, "Deneme", TABLO), hataVer: (k) => s.hataVer(k === "kota" ? 429 : "ag") };
});

describe("REST adapter details", () => {
  it("writes several ranges in one request, typed like the screen, and none of them when one is wrong", async () => {
    const s = sahteSunucu();
    s.f.dosyaKur(DOSYA, "Deneme", TABLO);
    const plug = sheetsRest(async () => ({ ok: true, deger: "belirteç" }), s.getir);
    expect(await plug.yazCok(DOSYA, [{ aralik: "'liste'!B2", degerler: [["Veli"]] }, { aralik: "'liste'!B3", degerler: [["Can"]] }])).toEqual({ ok: true, deger: undefined });
    const son = s.istekler[s.istekler.length - 1];
    expect(son?.yontem).toBe("post");
    expect(son?.adres.endsWith(`/${DOSYA}/values:batchUpdate`)).toBe(true);
    expect(son?.govde).toEqual({ valueInputOption: "USER_ENTERED", data: [{ range: "'liste'!B2", values: [["Veli"]] }, { range: "'liste'!B3", values: [["Can"]] }] });
    expect(s.istekler).toHaveLength(1);
    expect((await plug.yazCok(DOSYA, [{ aralik: "'liste'!B2", degerler: [["Bir"]] }, { aralik: "'yok'!A1", degerler: [["İki"]] }])).ok).toBe(false);
    expect(s.f.hucreler(DOSYA, "liste")[1]?.[1]).toBe("Veli");
    expect(await plug.yazCok(DOSYA, [])).toEqual({ ok: true, deger: undefined });
    expect(s.istekler).toHaveLength(2);
  });

  it("sends the token and writes typed text so the sheet parses it like the screen", async () => {
    const s = sahteSunucu();
    s.f.dosyaKur(DOSYA, "D", { T: [["a"]] });
    const plug = sheetsRest(async () => ({ ok: true, deger: "abc" }), s.getir);
    await plug.yaz(DOSYA, "'T'!A1", [["250.000,00"]]);
    const i = s.istekler[0];
    expect(i?.yontem).toBe("put");
    expect(i?.yetki).toBe("Bearer abc");
    expect(i?.adres).toContain("valueInputOption=USER_ENTERED");
    expect(i?.govde).toEqual({ range: "'T'!A1", values: [["250.000,00"]] });
  });

  it("encodes a tab name with a quote, a space and a Turkish letter", async () => {
    const s = sahteSunucu();
    s.f.dosyaKur(DOSYA, "D", { "Ali'nin ŞİRKET": [["x"]] });
    const plug = sheetsRest(async () => ({ ok: true, deger: "t" }), s.getir);
    expect(await plug.oku(DOSYA, "'Ali''nin ŞİRKET'!A1")).toEqual({ ok: true, deger: [["x"]] });
  });

  it("returns an empty rectangle when the range holds nothing", async () => {
    const s = sahteSunucu();
    s.f.dosyaKur(DOSYA, "D", { T: [] });
    const plug = sheetsRest(async () => ({ ok: true, deger: "t" }), s.getir);
    expect(await plug.oku(DOSYA, "T!A1:B2")).toEqual({ ok: true, deger: [] });
  });

  it("does not call Google when there is no sign-in, and passes the reason on", async () => {
    const s = sahteSunucu();
    const plug = sheetsRest(async () => ({ ok: false, kod: "giris_yok" }), s.getir);
    expect(await plug.oku(DOSYA, "T!A1")).toEqual({ ok: false, kod: "giris_yok" });
    expect(s.istekler).toEqual([]);
  });

  it("maps a 401 to giris_yok and a 500 to baglanti_yok", async () => {
    const s = sahteSunucu();
    s.f.dosyaKur(DOSYA, "D", { T: [["a"]] });
    const plug = sheetsRest(async () => ({ ok: true, deger: "t" }), s.getir);
    s.hataVer(401);
    expect(await plug.oku(DOSYA, "T!A1")).toEqual({ ok: false, kod: "giris_yok" });
    s.hataVer(500);
    expect(await plug.oku(DOSYA, "T!A1")).toEqual({ ok: false, kod: "baglanti_yok" });
  });
});
