import { test } from "node:test";
import assert from "node:assert/strict";
import { oranlariGetir, yeniOneriler, SERILER, tarihCoz } from "./resmiOran.mjs";

const simdi = new Date("2026-11-26T09:00:00Z");
const yanit = (durum, govde) => ({ status: durum, json: async () => govde });
const sahte = (f) => {
  const cagrilar = [];
  const getir = async (url, init) => (cagrilar.push({ url, init }), f(url, init));
  return { getir, cagrilar };
};
const govdeYap = (seri, satirlar) => ({ totalCount: satirlar.length, items: satirlar.map(([t, v]) => ({ Tarih: t, [seri.replace(/\./g, "_")]: v, UNIXTIME: {} })) });
const normal = (url) => {
  if (url.includes("TP.FG.J0")) return yanit(200, govdeYap("TP.FG.J0", [["2026-7", "3000.5"], ["2026-8", "3050"], ["2026-9", "3100,25"], ["2026-10", "3150.1"]]));
  if (url.includes("TP.TUFE1YI")) return yanit(200, govdeYap("TP.TUFE1YI", [["2026-10", "4000"], ["2026-9", "3900"]]));
  return yanit(200, govdeYap("TP.APIFON4", [["01-01-2026", "45"], ["02-01-2026", "45"], ["03-06-2026", "48.25"], ["04-06-2026", "48.25"]]));
};

test("ok: values come back dated, the key goes in the header, dates are dd-mm-yyyy", async () => {
  const { getir, cagrilar } = sahte(normal);
  const s = await oranlariGetir({ anahtar: "ABC", getir, simdi });
  assert.equal(s.hata, undefined);
  assert.equal(cagrilar.length, SERILER.length);
  assert.equal(cagrilar[0].init.headers.key, "ABC");
  assert.match(cagrilar[0].url, /type=json/);
  assert.match(cagrilar[0].url, /endDate=26-11-2026/);
  assert.deepEqual(s.oranlar.filter((x) => x.tablo === "ticari-avans"), [{ tablo: "ticari-avans", a: "2026-06-03", b: 48.25, kaynak: "TCMB EVDS · TP.APIFON4" }]);
  assert.deepEqual(s.oranlar.filter((x) => x.tablo === "tufe").map((x) => [x.a, x.b]), [["2026-08-01", 3050], ["2026-09-01", 3100.25], ["2026-10-01", 3150.1]]);
  assert.deepEqual(s.oranlar.filter((x) => x.tablo === "yi-ufe").map((x) => x.a), ["2026-09-01", "2026-10-01"]);
});

test("403 is anahtar_red and stops at once", async () => {
  const { getir, cagrilar } = sahte(() => yanit(403, {}));
  assert.deepEqual(await oranlariGetir({ anahtar: "x", getir, simdi }), { oranlar: [], hata: "anahtar_red" });
  assert.equal(cagrilar.length, 1);
});

test("other statuses and a network error are ulasilamadi", async () => {
  assert.deepEqual(await oranlariGetir({ anahtar: "x", getir: sahte(() => yanit(500, {})).getir, simdi }), { oranlar: [], hata: "ulasilamadi" });
  const s = await oranlariGetir({ anahtar: "x", getir: async () => { throw new Error("ag"); }, simdi });
  assert.equal(s.hata, "ulasilamadi");
});

test("timeout: the request carries a signal and an abort is ulasilamadi", async () => {
  const { getir, cagrilar } = sahte(() => { throw Object.assign(new Error("zaman"), { name: "TimeoutError" }); });
  const s = await oranlariGetir({ anahtar: "x", getir, simdi });
  assert.equal(s.hata, "ulasilamadi");
  assert.ok(cagrilar[0].init.signal instanceof AbortSignal);
});

test("malformed JSON or a wrong shape is ulasilamadi, never a throw", async () => {
  const bozuk = { status: 200, json: async () => { throw new SyntaxError("json"); } };
  assert.equal((await oranlariGetir({ anahtar: "x", getir: async () => bozuk, simdi })).hata, "ulasilamadi");
  assert.equal((await oranlariGetir({ anahtar: "x", getir: sahte(() => yanit(200, { x: 1 })).getir, simdi })).hata, "ulasilamadi");
});

test("one series failing keeps the others", async () => {
  const s = await oranlariGetir({ anahtar: "x", getir: sahte((u) => (u.includes("TP.FG.J0") ? yanit(500, {}) : normal(u))).getir, simdi });
  assert.equal(s.hata, undefined);
  assert.ok(s.oranlar.some((x) => x.tablo === "yi-ufe"));
  assert.ok(!s.oranlar.some((x) => x.tablo === "tufe"));
});

test("tarihCoz", () => {
  assert.equal(tarihCoz("26-11-2026"), "2026-11-26");
  assert.equal(tarihCoz("2026-9"), "2026-09-01");
  assert.equal(tarihCoz("2026-Q1"), null);
});

test("yeniOneriler: newer day, or a different value for the same day; nothing else", () => {
  const mevcut = { tufe: [{ a: "2026-08-01", b: 3050 }, { a: "2026-09-01", b: 3100 }], "ticari-avans": [] };
  const gelen = [
    { tablo: "tufe", a: "2026-08-01", b: 3050, kaynak: "k" },
    { tablo: "tufe", a: "2026-09-01", b: 3100.25, kaynak: "k" },
    { tablo: "tufe", a: "2026-10-01", b: 3150, kaynak: "k" },
    { tablo: "tufe", a: "2026-07-01", b: 1, kaynak: "k" },
    { tablo: "ticari-avans", a: "2026-06-03", b: 48.25, kaynak: "k" },
    { tablo: "yi-ufe", a: "2026-10-01", b: 4000, kaynak: "k" },
  ];
  assert.deepEqual(yeniOneriler(mevcut, gelen).map((x) => `${x.tablo}|${x.a}`), ["tufe|2026-09-01", "tufe|2026-10-01", "ticari-avans|2026-06-03", "yi-ufe|2026-10-01"]);
  assert.deepEqual(yeniOneriler({}, []), []);
});
