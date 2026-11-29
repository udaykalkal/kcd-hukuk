import { test } from "node:test";
import assert from "node:assert/strict";
import { degisimHesapla, oranlariGetir, sayfalariGetir, yeniOneriler, endeksSerileri, tarihCoz } from "./resmiOran.mjs";

process.env.KCD_EVDS_TUFE_SERISI = "TP.FG.J0";
process.env.KCD_EVDS_YIUFE_SERISI = "TP.TUFE1YI";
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
  assert.equal(cagrilar.length, endeksSerileri().length);
  assert.equal(cagrilar[0].init.headers.key, "ABC");
  assert.match(cagrilar[0].url, /type=json/);
  assert.match(cagrilar[0].url, /endDate=26-11-2026/);
  assert.deepEqual(s.oranlar.filter((x) => x.tablo === "ticari-avans"), []);
  assert.ok(!cagrilar.some(x => x.url.includes("APIFON4")));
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
  assert.equal(tarihCoz("31-02-2026"), null);
  assert.equal(tarihCoz("2026-13"), null);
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

// 24 months, 2024-11 .. 2026-10; the index of the k-th month (k = 0 is 2024-11) is 100 + k
const aylar = Array.from({ length: 24 }, (_, k) => {
  const t = 2024 * 12 + 10 + k;
  return { a: `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}-01`, b: 100 + k };
});

test("degisimHesapla: yıllık and on iki aylık ortalama, worked by hand, dated the month after", () => {
  // yıllık for 2026-10: 123 / 111 - 1 = 10.81% (2025-10 is k = 11, index 111)
  assert.deepEqual(degisimHesapla(aylar, "yillik").pop(), { a: "2026-11-01", b: 10.81 });
  // ortalama for 2026-10: last 12 are 112..123 (mean 117.5), the 12 before 100..111 (mean 105.5): 117.5 / 105.5 - 1 = 11.37%
  assert.deepEqual(degisimHesapla(aylar, "ortalama"), [{ a: "2026-11-01", b: 11.37 }]);
  // a missing month leaves its result out; too little history gives nothing
  assert.deepEqual(degisimHesapla(aylar.filter((x) => x.a !== "2025-10-01"), "yillik").map((x) => x.a), ["2026-09-01", "2026-10-01"]);
  assert.deepEqual(degisimHesapla(aylar.slice(-12), "ortalama"), []);
});

test("the feed also proposes the calculated change tables, sourced 'hesaplandı'", async () => {
  const govde = (seri) => govdeYap(seri, aylar.map((x) => [x.a.slice(0, 7), String(x.b)]));
  const { getir } = sahte((u) => (u.includes("TP.FG.J0") ? yanit(200, govde("TP.FG.J0")) : u.includes("TP.TUFE1YI") ? yanit(200, govde("TP.TUFE1YI")) : normal(u)));
  const s = await oranlariGetir({ anahtar: "x", getir, simdi });
  const al = (t) => s.oranlar.filter((x) => x.tablo === t);
  assert.deepEqual(al("tufe-ortalama"), [{ tablo: "tufe-ortalama", a: "2026-11-01", b: 11.37, kaynak: "TCMB EVDS · hesaplandı" }]);
  assert.equal(al("tufe-yillik").at(-1).b, 10.81);
  assert.equal(al("ufe-yillik").at(-1).kaynak, "TCMB EVDS · hesaplandı");
});

const tablo = (satirlar) => `<html><table>${satirlar.map((r) => `<tr>${r.map((c) => `<td> ${c} </td>`).join("")}</tr>`).join("")}</table></html>`;
const SAYFALAR = {
  Reeskont: tablo([["Yürürlük Tarihi", "Reeskont İşlemlerinde Uygulanan İskonto Oranı (%)", "Avans İşlemlerinde Uygulanan Faiz Oranı (%)"], ["17.09.2025", "41,25", "42,25"], ["20.12.2025", "38,75", "&nbsp;&nbsp;39,75"]]),
  Tuketici: tablo([["Ay-Yıl", "TÜFE (Yıllık % Değişim)", "TÜFE (Aylık % Değişim)"], ...["10-2026", "09-2026", "08-2026", "07-2026", "06-2026", "05-2026", "04-2026", "12-2025"].map((a, i) => [a, `${30 + i}.5`, "1.00"])]),
  Uretici: tablo([["Ay-Yıl", "Yıllık Değişim", "Aylık Değişim"], [" ", "ÜFE", "Yİ-ÜFE", "ÜFE", "Yİ-ÜFE"], ["10-2026", "&nbsp;", "27.41", "&nbsp;", "1.65"], ["04-2003", "", "", "-0.82", ""]]),
};
const sayfaGetir = (sayfalar) => async (adres) => {
  const ad = Object.keys(sayfalar).find((k) => String(adres).includes(k));
  return ad ? { status: 200, text: async () => sayfalar[ad] } : { status: 404, text: async () => "" };
};

test("anahtarsız: TCMB'nin açık sayfalarından avans faizi ile yıllık TÜFE ve Yİ-ÜFE okunur", async () => {
  const s = await sayfalariGetir({ getir: sayfaGetir(SAYFALAR), simdi: new Date("2026-03-31T12:00:00Z") });
  assert.equal(s.hata, undefined);
  const al = (t) => s.oranlar.filter((o) => o.tablo === t).map((o) => [o.a, o.b]);
  assert.deepEqual(al("ticari-avans"), [["2026-01-01", 39.75]]);
  // the last six index months, each dated the first of the month after
  assert.deepEqual(al("tufe-yillik"), [["2026-06-01", 35.5], ["2026-07-01", 34.5], ["2026-08-01", 33.5], ["2026-09-01", 32.5], ["2026-10-01", 31.5], ["2026-11-01", 30.5]]);
  assert.deepEqual(al("ufe-yillik"), [["2026-11-01", 27.41]]);
  assert.ok(s.oranlar.every((o) => o.kaynak.startsWith("TCMB internet sayfası")));
});

test("anahtarsız: değişmiş ya da okunamayan sayfadan değer alınmaz", async () => {
  const bozuk = { ...SAYFALAR, Reeskont: tablo([["Tarih", "Başka"], ["20.12.2025", "1", "2"]]), Tuketici: "<html>bakım</html>" };
  const s = await sayfalariGetir({ getir: sayfaGetir(bozuk) });
  assert.deepEqual([...new Set(s.oranlar.map((o) => o.tablo))], ["ufe-yillik"]);
  assert.equal((await sayfalariGetir({ getir: sayfaGetir({}) })).hata, "ulasilamadi");
});


test("3095 commercial advances change on legal reference dates, including exactly five points", async () => {
  const { referansDonemleri } = await import("./resmiOran.mjs");
  const proposals = referansDonemleri([
    { a: "2024-12-28", b: 49.25 }, { a: "2025-03-08", b: 44.25 },
    { a: "2025-12-20", b: 39.75 }, { a: "2026-03-01", b: 43.5 },
  ], "2026-07-01");
  assert.deepEqual(proposals.map(p => [p.a,p.b]), [
    ["2025-01-01",49.25], ["2025-07-01",44.25], ["2026-01-01",39.75], ["2026-07-01",39.75]
  ]);
  assert.equal(yeniOneriler({"ticari-avans":[{a:"2025-03-08",b:44.25}]},proposals)[0].a, "2025-01-01");
});

test("published discount rate becomes statutory interest only from 31 July 2026", async () => {
  const { referansDonemleri } = await import("./resmiOran.mjs");
  const rows = [{a:"2025-12-20",b:38.75}, {a:"2026-05-05",b:40}];
  assert.deepEqual(referansDonemleri(rows, "2026-07-30", "yasal-faiz"), []);
  const [rate] = referansDonemleri(rows, "2026-07-31", "yasal-faiz");
  assert.deepEqual([rate.a,rate.b],["2026-07-31",31]);
});
