// node --test hizmet/aktarici/yedek.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { HUCRE_SINIRI, yedekAdi, yedekSekmeleri, yedekYaz } from "./yedek.mjs";

const KLASOR = "klasor-yedekler-123456";
const GUN = new Date("2026-11-25T21:30:00Z");
const dosyalar = () => new Map([
  ["d1", { ad: "Dosyalar", sekmeler: [{ ad: "DAVALAR", hucre: [["KCD NO", "DURUM"], ["D-0001", "Derdest"], ["=1+1", ""], ["", ""]] }, { ad: "İCRA", hucre: [["KCD NO"]] }] }],
  ["d2", { ad: "Dosyalar", sekmeler: [{ ad: "DAVALAR", hucre: [["x"]] }] }],
]);

/**
 * Google's side as a small stateful model: Drive search and create, Sheets get / batchUpdate / values:batchUpdate / values:batchGet.
 * Records every call. `sirayla(adres, yontem, n)` may answer a status for a call before the model does (n counts calls so far).
 */
function google({ mevcut = [], durum = 200, sheets = null, isaret = false, sirayla = null, basliklar = {} } = {}) {
  const cagrilar = [];
  const m = { sheets: sheets ?? [{ id: 0, ad: "Sheet1" }], deger: new Map(), isaret, sonId: 100 };
  for (const s of m.sheets) if (s.satirlar) m.deger.set(s.ad, s.satirlar);
  const getir = async (adres, init = {}) => {
    const govde = init.body ? JSON.parse(init.body) : null;
    const yontem = init.method ?? "GET";
    cagrilar.push({ adres, yontem, govde });
    const hata = sirayla?.(adres, yontem, cagrilar.length);
    const c = (g, st = durum) => ({ status: st, headers: { get: (k) => basliklar[k.toLowerCase()] ?? null }, json: async () => g });
    if (hata) return c({}, hata);
    if (durum !== 200) return c({});
    if (adres.includes("/drive/v3/files?q=")) return c({ files: mevcut });
    if (adres.includes("/drive/v3/files?")) return c({ id: "yeni-sayfa-id" });
    if (yontem === "GET" && adres.includes("values:batchGet")) {
      const araliklar = [...new URL(adres).searchParams.getAll("ranges")];
      return c({ valueRanges: araliklar.map((r) => { const ad = r.match(/^'(.*)'!/)[1].replace(/''/g, "'"); const v = m.deger.get(ad); return v ? { range: r, values: v } : { range: r }; }) });
    }
    if (yontem === "GET") {
      return c({ sheets: m.sheets.map((s) => ({ properties: { sheetId: s.id, title: s.ad } })), ...(m.isaret ? { developerMetadata: [{ metadataKey: "kcdYedekTamam", metadataValue: "x" }] } : {}) });
    }
    if (adres.endsWith(":batchUpdate") && !adres.endsWith("/values:batchUpdate")) {
      for (const r of govde.requests) {
        if (r.updateSheetProperties) { const s = m.sheets.find((x) => x.id === r.updateSheetProperties.properties.sheetId); if (r.updateSheetProperties.properties.title) s.ad = r.updateSheetProperties.properties.title; }
        if (r.addSheet) m.sheets.push({ id: ++m.sonId, ad: r.addSheet.properties.title });
        if (r.createDeveloperMetadata) m.isaret = true;
      }
      return c({});
    }
    if (adres.endsWith("/values:batchUpdate")) {
      for (const d of govde.data) m.deger.set(d.range.match(/^'(.*)'!/)[1].replace(/''/g, "'"), d.values);
      return c({});
    }
    return c({});
  };
  return { getir, cagrilar, m };
}
const yaz = (g, o = {}) => yedekYaz({ getir: g.getir, jeton: async () => "t", klasorId: KLASOR, dosyalar: dosyalar(), zaman: GUN, bekle: async () => {}, ...o });
const yazimlar = (g) => g.cagrilar.filter((c) => c.adres.endsWith("/values:batchUpdate"));
const isaretler = (g) => g.cagrilar.filter((c) => c.govde?.requests?.some((r) => r.createDeveloperMetadata));

test("the name is one per night, by the day in Istanbul", () => {
  assert.equal(yedekAdi(GUN), "KCD Yedek 2026-11-26");
  assert.equal(yedekAdi(new Date("2026-11-25T10:00:00Z")), "KCD Yedek 2026-11-25");
});

test("one tab per database tab, titles unique and short, trailing empty rows dropped", () => {
  const s = yedekSekmeleri(dosyalar());
  assert.deepEqual(s.map((x) => x.ad), ["Dosyalar · DAVALAR", "Dosyalar · İCRA", "Dosyalar · DAVALAR~2"]);
  assert.deepEqual(s[0].satirlar, [["KCD NO", "DURUM"], ["D-0001", "Derdest"], ["=1+1", ""]]);
  const uzun = yedekSekmeleri(new Map([["d", { ad: "A".repeat(150), sekmeler: [{ ad: "B", hucre: [["x"]] }] }]]));
  assert.ok(uzun[0].ad.length <= 100);
});

test("makes a new workbook in the folder, all tabs in one batch sized to their data, cells as RAW text, marker last, nothing deleted or overwritten", async () => {
  const g = google();
  const r = await yaz(g);
  assert.deepEqual(r, { ok: true, ad: "KCD Yedek 2026-11-26", dosyaId: "yeni-sayfa-id", tamamlandi: true, sekme: 3, satir: 5, istek: r.istek });
  const olusan = g.cagrilar.find((c) => c.yontem === "POST" && c.adres.includes("/drive/v3/files?supportsAllDrives"));
  assert.deepEqual(olusan.govde, { name: "KCD Yedek 2026-11-26", mimeType: "application/vnd.google-apps.spreadsheet", parents: [KLASOR] });
  const duzen = g.cagrilar.filter((c) => c.govde?.requests && c.govde.requests.some((q) => q.addSheet || q.updateSheetProperties));
  assert.equal(duzen.length, 1);
  assert.equal(duzen[0].govde.requests.length, 3);
  const ilk = duzen[0].govde.requests[0].updateSheetProperties;
  assert.deepEqual(ilk.properties.gridProperties, { rowCount: 3, columnCount: 2 });
  assert.deepEqual(duzen[0].govde.requests[1].addSheet.properties.gridProperties, { rowCount: 1, columnCount: 1 });
  const yazilan = yazimlar(g);
  assert.equal(yazilan.length, 1);
  assert.equal(yazilan[0].govde.valueInputOption, "RAW");
  assert.equal(yazilan[0].govde.data.length, 3);
  assert.deepEqual(g.m.deger.get("Dosyalar · DAVALAR")[2], ["=1+1", ""]);
  assert.equal(isaretler(g).length, 1);
  assert.equal(g.cagrilar.at(-1), isaretler(g)[0]);
  assert.equal(isaretler(g)[0].govde.requests[0].createDeveloperMetadata.developerMetadata.metadataKey, "kcdYedekTamam");
  assert.ok(g.cagrilar.every((c) => c.yontem === "GET" || c.yontem === "POST"));
  assert.ok(g.cagrilar.every((c) => !/deleteSheet|deleteDimension|"trashed":true/.test(JSON.stringify(c))));
});

test("88 tabs of data: at most 5 Google requests after the Drive search", async () => {
  const buyuk = new Map([["d", { ad: "Ofis", sekmeler: Array.from({ length: 88 }, (_, i) => ({ ad: `T${i}`, hucre: Array.from({ length: 40 }, (_, k) => [`a${k}`, "b", "c", "d", "e", "f", "g", "h"]) })) }]]);
  const g = google();
  const r = await yaz(g, { dosyalar: buyuk });
  assert.equal(r.tamamlandi, true);
  assert.equal(r.sekme, 88);
  assert.ok(g.cagrilar.length - 1 <= 5, `requests after search: ${g.cagrilar.length - 1}`);
  assert.equal(r.istek, g.cagrilar.length);
  assert.equal(g.m.sheets.length, 88);
});

test("a very large backup is split only by size: no request carries over 200 ranges", async () => {
  const buyuk = new Map([["d", { ad: "Ofis", sekmeler: Array.from({ length: 450 }, (_, i) => ({ ad: `T${i}`, hucre: [["x"]] })) }]]);
  const g = google();
  const r = await yaz(g, { dosyalar: buyuk });
  assert.equal(r.tamamlandi, true);
  assert.deepEqual(yazimlar(g).map((c) => c.govde.data.length), [200, 200, 50]);
});

test("tonight's finished workbook (with the marker) is left alone: zero writes", async () => {
  const g = google({ mevcut: [{ id: "eski-id", name: "KCD Yedek 2026-11-26" }], isaret: true });
  const r = await yaz(g);
  assert.deepEqual([r.ok, r.dosyaId, r.tamamlandi], [true, "eski-id", true]);
  assert.ok(g.cagrilar.every((c) => c.yontem === "GET"));
});

test("a workbook of tonight's name WITHOUT the marker is completed in place: missing tabs added, empty tabs filled, marker last", async () => {
  const g = google({
    mevcut: [{ id: "yarim-id", name: "KCD Yedek 2026-11-26" }],
    sheets: [{ id: 0, ad: "Dosyalar · DAVALAR" }, { id: 7, ad: "Dosyalar · İCRA" }],
  });
  const r = await yaz(g);
  assert.deepEqual([r.ok, r.dosyaId, r.tamamlandi, r.sekme], [true, "yarim-id", true, 3]);
  const duzen = g.cagrilar.filter((c) => c.govde?.requests && c.govde.requests.some((q) => q.addSheet));
  assert.equal(duzen.length, 1);
  assert.deepEqual(duzen[0].govde.requests.filter((q) => q.addSheet).map((q) => q.addSheet.properties.title), ["Dosyalar · DAVALAR~2"]);
  assert.equal(g.m.deger.size, 3);
  assert.equal(g.cagrilar.at(-1), isaretler(g)[0]);
  assert.equal(g.m.isaret, true);
});

test("a tab that already holds data is never written over", async () => {
  const g = google({
    mevcut: [{ id: "yarim-id", name: "KCD Yedek 2026-11-26" }],
    sheets: [{ id: 0, ad: "Dosyalar · DAVALAR", satirlar: [["eski", "veri"]] }, { id: 7, ad: "Dosyalar · İCRA" }, { id: 8, ad: "Dosyalar · DAVALAR~2" }],
  });
  const r = await yaz(g);
  assert.equal(r.tamamlandi, true);
  assert.deepEqual(g.m.deger.get("Dosyalar · DAVALAR"), [["eski", "veri"]]);
  const yazildi = yazimlar(g).flatMap((c) => c.govde.data.map((d) => d.range));
  assert.deepEqual(yazildi.sort(), ["'Dosyalar · DAVALAR~2'!A1", "'Dosyalar · İCRA'!A1"]);
});

test("429 and 5xx are waited out (Retry-After first, else 15 s, 30 s, 60 s) and the same request retried", async () => {
  const bekledi = [];
  let n429 = 0;
  const g = google({ basliklar: { "retry-after": "7" }, sirayla: (adres, yontem) => (adres.endsWith("/values:batchUpdate") && n429++ < 2 ? 429 : 0) });
  const r = await yaz(g, { bekle: async (ms) => bekledi.push(ms) });
  assert.equal(r.tamamlandi, true);
  assert.deepEqual(bekledi, [7000, 7000]);
  assert.equal(yazimlar(g).length, 3);
  const bekledi2 = [];
  let n5 = 0;
  const g2 = google({ sirayla: (adres, yontem) => (yontem === "POST" && adres.endsWith(":batchUpdate") && n5++ < 3 ? 503 : 0) });
  const r2 = await yaz(g2, { bekle: async (ms) => bekledi2.push(ms) });
  assert.equal(r2.tamamlandi, true);
  assert.deepEqual(bekledi2, [15000, 30000, 60000]);
});

test("after about four minutes of 429 it answers kota with how many tabs were written", async () => {
  const bekledi = [];
  const g = google({ sirayla: (adres) => (adres.endsWith("/values:batchUpdate") ? 429 : 0) });
  const e = await yaz(g, { bekle: async (ms) => bekledi.push(ms) }).then(() => null, (x) => x);
  assert.equal(e.yedek.kod, "kota");
  assert.equal(e.yedek.sekme, 0);
  assert.ok(bekledi.reduce((a, b) => a + b, 0) <= 240000 && bekledi.length >= 3);
  assert.equal(g.m.isaret, false);
});

test("refuses without sign-in, without a folder, with nothing to back up, or with too many cells; maps Google's answers", async () => {
  const dene = (o) => yedekYaz({ getir: google().getir, jeton: async () => "t", klasorId: KLASOR, dosyalar: dosyalar(), zaman: GUN, bekle: async () => {}, ...o }).then(() => "ok", (e) => e.yedek?.kod ?? e.message);
  assert.equal(await dene({ jeton: async () => null }), "giris_yok");
  assert.equal(await dene({ klasorId: "" }), "yedek_klasoru_yok");
  assert.equal(await dene({ dosyalar: new Map() }), "yedek_bos");
  const cok = new Map([["d", { ad: "x", sekmeler: [{ ad: "b", hucre: Array.from({ length: HUCRE_SINIRI / 100 + 1 }, () => Array(100).fill("a")) }] }]]);
  assert.equal(await dene({ dosyalar: cok }), "yedek_cok_buyuk");
  assert.equal(await dene({ getir: google({ durum: 404 }).getir }), "yedek_klasoru_yok");
  assert.equal(await dene({ getir: google({ durum: 403 }).getir }), "yedek_yazilamadi");
  assert.equal(await dene({ getir: google({ durum: 429 }).getir }), "kota");
});
