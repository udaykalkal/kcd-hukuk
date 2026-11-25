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

/** Google's side: Drive file list and create, Sheets get / batchUpdate / values. Records every call. */
function google({ mevcut = [], durum = 200 } = {}) {
  const cagrilar = [];
  const getir = async (adres, init = {}) => {
    cagrilar.push({ adres, yontem: init.method ?? "GET", govde: init.body ? JSON.parse(init.body) : null });
    const c = (g) => ({ status: durum, json: async () => g });
    if (adres.includes("/drive/v3/files?q=")) return c({ files: mevcut });
    if (adres.includes("/drive/v3/files?")) return c({ id: "yeni-sayfa-id" });
    if (adres.includes("fields=sheets.properties.sheetId")) return c({ sheets: [{ properties: { sheetId: 0 } }] });
    return c({});
  };
  return { getir, cagrilar };
}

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

test("makes a new workbook in the folder, names its tabs, writes the cells as RAW text, and deletes or overwrites nothing", async () => {
  const g = google();
  const r = await yedekYaz({ getir: g.getir, jeton: async () => "t", klasorId: KLASOR, dosyalar: dosyalar(), zaman: GUN });
  assert.deepEqual({ ok: r.ok, zatenVar: r.zatenVar, sekme: r.sekme, id: r.id }, { ok: true, zatenVar: false, sekme: 3, id: "yeni-sayfa-id" });
  const olusan = g.cagrilar.find((c) => c.yontem === "POST" && c.adres.includes("/drive/v3/files?supportsAllDrives"));
  assert.deepEqual(olusan.govde, { name: "KCD Yedek 2026-11-26", mimeType: "application/vnd.google-apps.spreadsheet", parents: [KLASOR] });
  const duzen = g.cagrilar.find((c) => c.adres.endsWith(":batchUpdate"));
  assert.equal(duzen.govde.requests.length, 3);
  const yazilan = g.cagrilar.filter((c) => c.adres.includes("/values:batchUpdate"));
  assert.equal(yazilan.length, 3);
  assert.ok(yazilan.every((c) => c.govde.valueInputOption === "RAW"));
  assert.ok(g.cagrilar.every((c) => c.yontem === "GET" || c.yontem === "POST"));
  assert.ok(g.cagrilar.every((c) => !/deleteSheet|deleteDimension|"trashed":true/.test(JSON.stringify(c))));
});

test("tonight's workbook already in the folder is left alone", async () => {
  const g = google({ mevcut: [{ id: "eski-id", name: "KCD Yedek 2026-11-26" }] });
  const r = await yedekYaz({ getir: g.getir, jeton: async () => "t", klasorId: KLASOR, dosyalar: dosyalar(), zaman: GUN });
  assert.equal(r.zatenVar, true);
  assert.equal(r.id, "eski-id");
  assert.ok(g.cagrilar.every((c) => c.yontem === "GET"));
});

test("refuses without sign-in, without a folder, with nothing to back up, or with too many cells; maps Google's answers", async () => {
  const dene = (o) => yedekYaz({ getir: google().getir, jeton: async () => "t", klasorId: KLASOR, dosyalar: dosyalar(), zaman: GUN, ...o }).then(() => "ok", (e) => e.yedek?.kod ?? e.message);
  assert.equal(await dene({ jeton: async () => null }), "giris_yok");
  assert.equal(await dene({ klasorId: "" }), "yedek_klasoru_yok");
  assert.equal(await dene({ dosyalar: new Map() }), "yedek_bos");
  const cok = new Map([["d", { ad: "x", sekmeler: [{ ad: "b", hucre: Array.from({ length: HUCRE_SINIRI / 100 + 1 }, () => Array(100).fill("a")) }] }]]);
  assert.equal(await dene({ dosyalar: cok }), "yedek_cok_buyuk");
  assert.equal(await dene({ getir: google({ durum: 404 }).getir }), "yedek_klasoru_yok");
  assert.equal(await dene({ getir: google({ durum: 403 }).getir }), "yedek_yazilamadi");
  assert.equal(await dene({ getir: google({ durum: 429 }).getir }), "kota");
});
