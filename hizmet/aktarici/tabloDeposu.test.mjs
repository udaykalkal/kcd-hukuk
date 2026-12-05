// node --test hizmet/aktarici/tabloDeposu.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { veritabaniKapisi, degerOku } from "./veritabani.mjs";
import { firestoreSahte } from "./firestoreSahte.mjs";
import { sheetsKitabiOku } from "../../araclar/sheetsKopyasi.mjs";
import { ISTEK_TURLERI, PARCA_SATIR, aralikOku, beklenenOzeti, tabloDeposu, tabloIstegi } from "./tabloDeposu.mjs";

const DOSYA = "dosya-1";
const GUN = new Date("2026-11-25T10:00:00Z");

/** Google's side of the copy-in: the tab list, the batched values, the dressing. Records every request address. */
function googleSahte({ sekmeler, gridSatir = 1000, giris = true, durum = 200 } = {}) {
  const adresler = [];
  const ad = Object.keys(sekmeler);
  const getir = async (adres, init = {}) => {
    adresler.push({ adres, yetki: init.headers?.authorization });
    const cevap = (d, g) => ({ status: d, json: async () => g });
    if (durum !== 200) return cevap(durum, {});
    const u = new URL(adres);
    if (u.pathname.endsWith("/values:batchGet")) return cevap(200, { valueRanges: u.searchParams.getAll("ranges").map((r) => { const a = r.slice(1, -1).replace(/''/g, "'"); return sekmeler[a].length ? { range: r, values: sekmeler[a] } : { range: r }; }) });
    if (u.searchParams.get("includeGridData")) {
      return cevap(200, {
        developerMetadata: [{ metadataKey: "kcd-duzen", metadataValue: '{"v":1}' }],
        sheets: ad.map((x, i) => ({ properties: { sheetId: 10 + i, title: x, gridProperties: { frozenRowCount: 1, columnCount: 26 } }, protectedRanges: [], data: [{ rowData: [{ values: [{ userEnteredFormat: { numberFormat: { pattern: "@" } } }, { dataValidation: { condition: { type: "ONE_OF_LIST" }, strict: true } }] }] }] })),
      });
    }
    return cevap(200, { properties: { title: "Deneme", locale: "tr_TR", timeZone: "Europe/Istanbul" }, sheets: ad.map((x, i) => ({ properties: { sheetId: 10 + i, title: x, gridProperties: { rowCount: gridSatir, columnCount: 26 } } })) });
  };
  return { getir, adresler, giris };
}

/**
 * An ordinary write the way the page makes it: the cells are read first and their fingerprint goes with the write (R-21: a
 * write over a filled cell without one is refused, so these tests, which are about commits and counters, send it).
 */
async function yazG(d, ortam, dosya, kim, aralik, degerler) {
  const o = await d.okuCok(ortam, dosya, [aralik]);
  if (!o.ok) return o;
  return d.yaz(ortam, dosya, kim, aralik, degerler, { r: [aralik], h: beklenenOzeti(o.degerler) });
}

const LISTE = [["no", "AD"], ["D-0001", "Ali"], ["D-0002"]];

/** The workbook of a fake Google, written whole into a store (what the one-time import does). */
async function tohumla(d, g, ortam = "deneme", kim = "yonetici@ofis.test") {
  const o = await sheetsKitabiOku({ getir: g.getir, jeton: "google-jetonu", dosya: DOSYA });
  assert.equal(o.ok, true, o.kod);
  return d.dosyaYaz(ortam, DOSYA, kim, o.kitap);
}

/** A store over a fake Firestore, with one workbook written in. */
async function kur({ sekmeler = { liste: LISTE, "Ali'nin": [["x"]] }, sinir, canli = false, f = firestoreSahte(), ortam = "deneme", eski = true } = {}) {
  const g = googleSahte({ sekmeler });
  const kapi = veritabaniKapisi({ getir: f.getir, saat: () => GUN, canliAcik: () => canli, ...(sinir ? { sinir } : {}) });
  const yeni = () => tabloDeposu({ kapi, getir: g.getir, jeton: async () => "google-jetonu", canliAcik: () => canli, saat: () => GUN });
  const d = yeni();
  const k = await tohumla(d, g, ortam);
  assert.equal(k.ok, true, JSON.stringify(k));
  // 19-S-04: the import is a versioned write now; most tests here are about ORDINARY writes on a store as release 2.17 left it (today's names, no pointer)
  if (eski) eskiDeposuYap(f, ortam);
  return { f, g, d, kapi, yeni, yazilan: k };
}

/** What a store written BEFORE the versioned writer (release 2.17 or earlier) looks like: today's part names, no pointer. Used by the reader tests of 17-S-04. */
function eskiDeposuYap(f, ortam = "deneme") {
  const on = `${f.kok}/ortam/${ortam}/tablo/`;
  for (const [ad, b] of [...f.belgeler.entries()]) {
    const k = ad.startsWith(on) ? ad.slice(on.length).split("~") : [];
    if (k.length === 4 && k[2] === "v1") {
      f.belgeler.delete(ad);
      f.belgeler.set(`${on}${k[0]}~${k[1]}~${k[3]}`, b);
    }
  }
  delete f.belgeler.get(`${f.kok}/ortam/${ortam}/tabloDurum/surum`).fields.parcaSurumu;
}
/** The commits that wrote records (not the removal of old versions). */
const yazanCommitler = (f) => f.commitler().filter((c) => !c.govde.writes.some((w) => w.delete));

test("A1 aralıkları: tablo gibi — sekme adı, açık uçlu satır, tüm sütun, tek hücre, bütün sekme", async () => {
  const { d } = await kur();
  const durumlar = [
    ["'liste'!A1:B3", [["no", "AD"], ["D-0001", "Ali"], ["D-0002"]]],
    ["'liste'!B1:B2", [["AD"], ["Ali"]]],
    ["'liste'!A2:B", [["D-0001", "Ali"], ["D-0002"]]],
    ["'liste'!A2:C", [["D-0001", "Ali"], ["D-0002"]]],
    ["'liste'!A:A", [["no"], ["D-0001"], ["D-0002"]]],
    ["'liste'!B:B", [["AD"], ["Ali"]]],
    ["'liste'!B3", []],
    ["'liste'!A3", [["D-0002"]]],
    ["'liste'!A1", [["no"]]],
    ["'liste'", [["no", "AD"], ["D-0001", "Ali"], ["D-0002"]]],
    ["'liste'!A9:C12", []],
    ["'Ali''nin'!A1", [["x"]]],
  ];
  for (const [aralik, beklenen] of durumlar) {
    const s = await d.oku("deneme", DOSYA, aralik);
    assert.equal(s.ok, true, aralik);
    assert.deepEqual(s.degerler[0], beklenen, aralik);
  }
  assert.equal((await d.oku("deneme", DOSYA, "'yok'!A1")).kod, "sekme_yok");
  for (const kotu of ["liste", "'liste'!", "'liste'!1:2", "'liste'!A1:B2:C3", ""]) assert.equal((await d.oku("deneme", DOSYA, kotu)).kod, "aralik_gecersiz", kotu);
  assert.equal((await d.oku("deneme", "baska-dosya", "'liste'!A1")).kod, "dosya_yok");
  assert.equal((await d.oku("deneme", "../x", "'liste'!A1")).kod, "dosya_bozuk");
  assert.deepEqual(aralikOku("'Ali''nin'!B2:C"), { sekme: "Ali'nin", sutun1: 2, satir1: 2, sutun2: 3, satir2: null });
  const cok = await d.okuCok("deneme", DOSYA, ["'liste'!B1:B2", "'liste'!A2:A3"]);
  assert.deepEqual(cok.degerler, [[["AD"], ["Ali"]], [["D-0001"], ["D-0002"]]]);
  assert.equal((await d.okuCok("deneme", DOSYA, ["'liste'!A1", "'yok'!A1"])).ok, false);
  assert.deepEqual((await d.okuCok("deneme", DOSYA, [])).degerler, []);
});

test("dosyaYaz: kitabı olduğu gibi saklar, her sekmenin özetini söyler", async () => {
  const { f, yazilan } = await kur({ eski: false });
  assert.deepEqual(yazilan.tablolar.map(({ ozet, ...t }) => t), [
    { ad: "liste", sekmeId: 10, satirSayisi: 1000, sutunSayisi: 26, doluSatir: 3 },
    { ad: "Ali'nin", sekmeId: 11, satirSayisi: 1000, sutunSayisi: 26, doluSatir: 1 },
  ]);
  assert.match(yazilan.tablolar[0].ozet, /^[0-9a-f]{64}$/);
  // 19-S-04: the parts go out under a version number and the pointer names it (it replaces the check of today's names `~10~0`)
  const parca = f.koleksiyon("deneme", "tablo").find(([id]) => id === `${DOSYA}~10~v1~0`)[1];
  assert.equal(degerOku(parca.satirlar), JSON.stringify(LISTE));
  assert.deepEqual(JSON.parse(degerOku(f.koleksiyon("deneme", "tabloDurum")[0][1].parcaSurumu)), { [`${DOSYA}~10`]: 1, [`${DOSYA}~11`]: 1 });
  assert.equal(degerOku(f.koleksiyon("deneme", "tabloDurum")[0][1].n), 1);
  const dosyaBelgesi = degerOku({ mapValue: { fields: f.koleksiyon("deneme", "tabloDosya")[0][1] } });
  assert.equal(dosyaBelgesi.sekmeler[0].parcaSayisi, 1);
  assert.equal(dosyaBelgesi.locale, "tr_TR");
});

test("dosyaYaz: bozuk bir kitap hiçbir şey yazmadan reddedilir", async () => {
  const { f, d } = await kur();
  const onceki = f.commitler().length;
  const sekme = { sekmeId: 1, ad: "a", sira: 0, satir: 1, sutun: 1, hucre: [["x"]], yapi: {} };
  for (const kitap of [null, {}, { ad: "k", sekmeler: [] }, { ad: "k", sekmeler: [{ ...sekme, hucre: "x" }] }, { ad: "k", sekmeler: [sekme, sekme] }, { ad: "k", sekmeler: [{ ...sekme, sekmeId: "1" }] }]) {
    assert.equal((await d.dosyaYaz("deneme", "yeni-dosya", "y", kitap)).kod, "kitap_bozuk", JSON.stringify(kitap));
  }
  assert.equal(f.commitler().length, onceki);
});

test("yaz → oku: bir yazma tek commit, sayaç bir artar, geçmiş satırı hücre değeri taşımaz", async () => {
  const { f, d } = await kur();
  const onceki = f.commitler().length;
  assert.deepEqual(await yazG(d, "deneme", DOSYA, "ali@ofis.test", "'liste'!B3", [["Veli GİZLİ"]]), { ok: true, surum: 2 });
  assert.equal(f.commitler().length - onceki, 1);
  assert.deepEqual((await d.oku("deneme", DOSYA, "'liste'!A3:B3")).degerler[0], [["D-0002", "Veli GİZLİ"]]);
  // a null cell is skipped, a leading apostrophe forces text and is not stored
  await yazG(d, "deneme", DOSYA, "ali@ofis.test", "'liste'!A1:B1", [[null, "'=1+1"]]);
  assert.deepEqual((await d.oku("deneme", DOSYA, "'liste'!A1:B1")).degerler[0], [["no", "=1+1"]]);
  const gecmis = f.koleksiyon("deneme", "gecmis").map(([, a]) => degerOku({ mapValue: { fields: a } }));
  assert.equal(gecmis.length, 3); // the first write of the workbook and the two writes
  const yaz = gecmis.find((x) => x.aralik === "'liste'!B3");
  assert.equal(yaz.kim, "ali@ofis.test");
  assert.equal(yaz.islem, "yaz");
  assert.equal(yaz.sekmeId, "10");
  assert.equal(yaz.hucreSayisi, 1);
  assert.equal(JSON.stringify(gecmis).includes("GİZLİ"), false);
  // the counter in the database moved once per write: the workbook 1, two writes
  assert.equal(degerOku(f.koleksiyon("deneme", "tabloDurum")[0][1].n), 3);
  // grid limits are Google's: beyond the grid fails until the grid is extended
  assert.equal((await yazG(d, "deneme", DOSYA, "a", "'liste'!A1001", [["x"]])).kod, "aralik_gecersiz");
  assert.equal((await yazG(d, "deneme", DOSYA, "a", "'liste'!AA1", [["x"]])).kod, "aralik_gecersiz");
  assert.equal(yazanCommitler(f).length - onceki, 2); // (19-S-04: the second write also removes the oldest version in a commit of its own, which is not counted here)
});

test("yazCok hep ya da hiç: bir aralık bozuksa hiçbir hücre değişmez, commit gitmez", async () => {
  const { f, d } = await kur();
  const onceki = f.commitler().length;
  const s = await d.yazCok("deneme", DOSYA, "a", [{ aralik: "'liste'!A1", degerler: [["DEĞİŞTİ"]] }, { aralik: "'yok'!A1", degerler: [["x"]] }]);
  assert.equal(s.kod, "sekme_yok");
  assert.equal(f.commitler().length, onceki);
  assert.deepEqual((await d.oku("deneme", DOSYA, "'liste'!A1")).degerler[0], [["no"]]);
  const iyi = await d.yazCok("deneme", DOSYA, "a", [{ aralik: "'liste'!A1", degerler: [["N"]] }, { aralik: "'Ali''nin'!A2", degerler: [["y"]] }], { r: ["'liste'!A1", "'Ali''nin'!A1:A2"], h: beklenenOzeti([[["no"]], [["x"]]]) });
  assert.equal(iyi.ok, true);
  assert.equal(f.commitler().length, onceki + 1);
  assert.deepEqual((await d.okuCok("deneme", DOSYA, ["'liste'!A1", "'Ali''nin'!A1:A2"])).degerler, [[["N"]], [["x"], ["y"]]]);
  assert.equal((await d.yazCok("deneme", DOSYA, "a", [])).kod, "istek_bozuk");
  assert.equal((await yazG(d, "deneme", DOSYA, "a", "'liste'!A1", [[{ obje: 1 }]])).kod, "istek_bozuk");
});

test("sekme 250 satırı aşınca ikinci parça yazılır; yalnız değişen parça gider", async () => {
  const { f, d, yeni } = await kur();
  assert.equal((await d.duzenle("deneme", DOSYA, "a", [{ appendDimension: { sheetId: 10, dimension: "ROWS", length: 100 } }])).ok, true);
  const bilgi = (await d.bilgi("deneme", DOSYA)).bilgi;
  assert.equal(bilgi.sekmeler[0].satir, 1100);
  assert.equal(bilgi.locale, "tr_TR");
  const onceki = f.commitler().length;
  assert.equal((await yazG(d, "deneme", DOSYA, "a", "'liste'!A300", [["UZAK"]])).ok, true);
  const yazilan = f.commitler()[onceki].govde.writes.map((w) => (w.update?.name ?? w.transform.document).split("/documents/")[1]);
  // part 0 (the padding rows), part 1 (row 300), the workbook document (a part was added), history line, counter, day's counter
  assert.ok(yazilan.includes(`ortam/deneme/tablo/${DOSYA}~10~0`) && yazilan.includes(`ortam/deneme/tablo/${DOSYA}~10~1`));
  assert.ok(yazilan.includes(`ortam/deneme/tabloDosya/${DOSYA}`));
  assert.equal(yazilan.filter((n) => n.startsWith("ortam/deneme/tablo/")).length, 2);
  assert.equal(degerOku({ mapValue: { fields: f.koleksiyon("deneme", "tabloDosya")[0][1] } }).sekmeler[0].parcaSayisi, 2);
  assert.deepEqual((await d.oku("deneme", DOSYA, "'liste'!A300")).degerler[0], [["UZAK"]]);
  // a write inside part 1 touches only part 1 (and not the workbook document: nothing about its size changed)
  const once2 = f.commitler().length;
  await yazG(d, "deneme", DOSYA, "a", "'liste'!B300", [["bir"]]);
  const adlar = f.commitler()[once2].govde.writes.map((w) => (w.update?.name ?? w.transform.document).split("/documents/")[1]);
  assert.deepEqual(adlar.filter((n) => n.startsWith("ortam/deneme/tablo/")), [`ortam/deneme/tablo/${DOSYA}~10~1`]);
  // a cold reader (another instance) sees the same rows over the part border
  const baska = yeni();
  assert.equal(PARCA_SATIR, 250);
  assert.deepEqual((await baska.oku("deneme", DOSYA, "'liste'!A300:B300")).degerler[0], [["UZAK", "bir"]]);
});

test("yazma çakışması: ikinci yazan cakisma alır, yeniden yükler, bir kez daha dener; yine olmazsa yeniden_dene", async () => {
  const { f, d, yeni } = await kur();
  const diger = yeni(); // another instance of the relay, sharing the database
  await diger.oku("deneme", DOSYA, "'liste'!A1"); // loads its memory at the current counter
  // the other writer slips in between this one's read of the counter and its commit
  f.hook.once = async () => {
    assert.equal((await yazG(diger, "deneme", DOSYA, "obur", "'liste'!A1", [["DİĞERİ"]])).ok, true);
  };
  const s = await yazG(d, "deneme", DOSYA, "biz", "'liste'!B1", [["BİZ"]]);
  assert.equal(s.ok, true);
  assert.deepEqual((await d.oku("deneme", DOSYA, "'liste'!A1:B1")).degerler[0], [["DİĞERİ", "BİZ"]]); // nobody's write was lost
  assert.deepEqual((await diger.oku("deneme", DOSYA, "'liste'!A1:B1")).degerler[0], [["DİĞERİ", "BİZ"]]);
  // the other keeps getting in: after one retry the caller is told to try again
  let kez = 0;
  const arada = async () => {
    kez++;
    await yazG(diger, "deneme", DOSYA, "obur", "'liste'!C1", [[`k${kez}`]]);
    f.hook.once = kez < 2 ? arada : null;
  };
  f.hook.once = arada;
  const onceki = yazanCommitler(f).length;
  const kotu = await yazG(d, "deneme", DOSYA, "biz", "'liste'!B2", [["KAYBOLMAZ"]]);
  assert.deepEqual(kotu, { ok: false, kod: "yeniden_dene" });
  assert.equal(kez, 2);
  assert.equal(yazanCommitler(f).length - onceki, 4); // two of the other's, two refused (the removals of old versions are commits of their own and not counted)
  assert.notEqual((await d.oku("deneme", DOSYA, "'liste'!B2")).degerler[0][0]?.[0], "KAYBOLMAZ");
  const sonra = await yazG(d, "deneme", DOSYA, "biz", "'liste'!B2", [["ŞİMDİ"]]);
  assert.equal(sonra.ok, true);
  assert.equal(tabloIstegiDurumu(kotu), 409);
});

const tabloIstegiDurumu = (s) => (s.kod === "yeniden_dene" ? 409 : 200);

test("başka biri yazınca sayaç ilerler ve bellek baştan yüklenir; sayaç aynıysa tek okuma yeter", async () => {
  const { f, d, yeni } = await kur();
  const diger = yeni();
  await d.oku("deneme", DOSYA, "'liste'!A1");
  const okuma = () => f.istekler.filter((i) => i.yontem === "GET" && i.adres.includes("/documents/ortam/")).length;
  const once = okuma();
  await d.oku("deneme", DOSYA, "'liste'!A1");
  assert.equal(okuma() - once, 1); // only the counter
  await yazG(diger, "deneme", DOSYA, "obur", "'liste'!A1", [["YENİ"]]);
  assert.deepEqual((await d.oku("deneme", DOSYA, "'liste'!A1")).degerler[0], [["YENİ"]]);
  const ofis = await d.ofis("deneme", [DOSYA, "yok-dosya"]);
  assert.equal(ofis.ok, true);
  assert.deepEqual(ofis.yok, ["yok-dosya"]);
  assert.equal(ofis.dosyalar[DOSYA].sekmeler.length, 2);
  assert.deepEqual(ofis.dosyalar[DOSYA].sekmeler[0].degerler[0], ["YENİ", "AD"]);
  assert.deepEqual(await d.ofis("deneme", [DOSYA], ofis.surum), { ok: true, degismedi: true, surum: ofis.surum });
  assert.deepEqual(await d.okuCok("deneme", DOSYA, ["'liste'!A1"], ofis.surum), { ok: true, degismedi: true, surum: ofis.surum });
});

test("günlük yazma sınırı dolunca yazma reddedilir (kapının sayacı)", async () => {
  const { d, kapi, f } = await kur({ sinir: 12 });
  const kalan = kapi.kota().kalan;
  assert.ok(kalan < 12);
  let son;
  for (let i = 0; i < 6; i++) son = await yazG(d, "deneme", DOSYA, "a", "'liste'!A1", [[`v${i}`]]);
  assert.equal(son.ok, false);
  assert.equal(son.kod, "gunluk_sinir");
  const commitler = f.commitler().length;
  assert.equal((await yazG(d, "deneme", DOSYA, "a", "'liste'!A1", [["x"]])).kod, "gunluk_sinir");
  assert.equal(f.commitler().length, commitler);
});

test("gerçek ortam kapalıyken reddedilir; olmayan ortam da", async () => {
  const { d } = await kur();
  assert.equal((await d.oku("canli", DOSYA, "'liste'!A1")).kod, "canli_kapali");
  assert.equal((await yazG(d, "canli", DOSYA, "a", "'liste'!A1", [["x"]])).kod, "canli_kapali");
  assert.equal((await d.dosyaYaz("canli", DOSYA, "a", {})).kod, "canli_kapali");
  assert.equal((await d.oku("uretim", DOSYA, "'liste'!A1")).kod, "ortam_yok");
  const acik = await kur({ canli: true, ortam: "canli" });
  assert.equal((await acik.d.oku("canli", DOSYA, "'liste'!A1")).ok, true);
});

test("duzenle: programın gönderdiği her istek türü işlenir; sekme eklenir, sabitleme ve bicim okunur", async () => {
  const { d } = await kur();
  const r = await d.duzenle("deneme", DOSYA, "a", [
    { addSheet: { properties: { sheetId: 77, title: "yeni", gridProperties: { frozenRowCount: 1 } } } },
    { appendDimension: { sheetId: 77, dimension: "COLUMNS", length: 4 } },
    { repeatCell: { range: { sheetId: 10, startRowIndex: 1, startColumnIndex: 0, endColumnIndex: 1 }, cell: { userEnteredFormat: { numberFormat: { type: "TEXT", pattern: "@" } } }, fields: "x" } },
    { setDataValidation: { range: { sheetId: 10, startRowIndex: 1, startColumnIndex: 1, endColumnIndex: 2 }, rule: { condition: { type: "ONE_OF_LIST", values: [{ userEnteredValue: "a" }] }, strict: true } } },
    { addProtectedRange: { protectedRange: { range: { sheetId: 10, startColumnIndex: 0, endColumnIndex: 1 }, description: "kcd-duzen: x", warningOnly: true } } },
    { updateSheetProperties: { properties: { sheetId: 10, gridProperties: { frozenRowCount: 2 } }, fields: "gridProperties.frozenRowCount" } },
    { createDeveloperMetadata: { developerMetadata: { metadataKey: "k", metadataValue: "1", location: { spreadsheet: true }, visibility: "DOCUMENT" } } },
    { updateDeveloperMetadata: { dataFilters: [{ developerMetadataLookup: { metadataKey: "kcd-duzen", locationType: "SPREADSHEET" } }], developerMetadata: { metadataValue: "{\"v\":2}" }, fields: "metadataValue" } },
  ]);
  assert.equal(r.ok, true, JSON.stringify(r));
  const y = (await d.yapi("deneme", DOSYA)).yapi;
  assert.deepEqual(y.meta, { "kcd-duzen": '{"v":2}', k: "1" });
  const liste = y.sekmeler.find((x) => x.sekmeId === 10);
  assert.equal(liste.donukSatir, 2);
  assert.deepEqual(liste.dogrulamalar, [{ sutun: 1, liste: true, sert: true }]);
  assert.equal(liste.bicimler[0], "@");
  assert.deepEqual(liste.korumalar, [{ aciklama: "kcd-duzen: x", yalnizUyari: true, baslangicSutun: 0, bitisSutun: 1 }]);
  assert.equal(y.sekmeler.find((x) => x.sekmeId === 77).sutunSayisi, 30);
  // the dressing that was written in is there too
  assert.equal(y.sekmeler.find((x) => x.sekmeId === 11).bicimler[0], "@");
  assert.deepEqual(ISTEK_TURLERI.length, 8);
});

test("duzenle: bir istek geçersizse hiçbiri uygulanmaz; satır, sütun, sekme silen her istek silme_yasak ile reddedilir", async () => {
  const { f, d } = await kur();
  const onceki = f.commitler().length;
  const r = await d.duzenle("deneme", DOSYA, "a", [{ updateSheetProperties: { properties: { sheetId: 10, gridProperties: { frozenRowCount: 2 } }, fields: "x" } }, { updateSheetProperties: { properties: { sheetId: 99999, gridProperties: { frozenRowCount: 1 } }, fields: "x" } }]);
  assert.deepEqual([r.ok, r.kod], [false, "istek_gecersiz"]);
  assert.equal((await d.yapi("deneme", DOSYA)).yapi.sekmeler[0].donukSatir, 1); // as it was written in, not 2
  for (const tur of ["deleteDimension", "deleteSheet", "deleteRange", "deleteDeveloperMetadata", "deleteProtectedRange", "deleteConditionalFormatRule", "deleteNamedRange"]) {
    const s = await d.duzenle("deneme", DOSYA, "a", [{ appendDimension: { sheetId: 10, dimension: "ROWS", length: 1 } }, { [tur]: { range: { sheetId: 10 } } }]);
    assert.deepEqual([s.ok, s.kod], [false, "silme_yasak"], tur);
  }
  assert.equal((await d.duzenle("deneme", DOSYA, "a", [{ insertDimension: { range: { sheetId: 10 } } }])).kod, "istek_yok");
  assert.equal((await d.duzenle("deneme", DOSYA, "a", [{ addSheet: { properties: { title: "liste" } } }])).kod, "istek_gecersiz");
  assert.equal((await d.duzenle("deneme", DOSYA, "a", [])).kod, "istek_bozuk");
  assert.equal(f.commitler().length, onceki);
  assert.equal((await d.bilgi("deneme", DOSYA)).bilgi.sekmeler[0].satir, 1000);
});

test("dosyaYaz yeniden (19-S-04, replaces 'küçülen sekmenin fazla parçaları boş işaretlenir'): a smaller copy is a new version; the old one stays as the previous; only the version before that is removed", async () => {
  const f = firestoreSahte();
  const buyuk = Array.from({ length: 300 }, (_, i) => [`r${i}`]);
  await kur({ f, sekmeler: { liste: buyuk }, eski: false });
  const adlar = () => f.koleksiyon("deneme", "tablo").map(([id]) => id).sort();
  assert.deepEqual(adlar(), [`${DOSYA}~10~v1~0`, `${DOSYA}~10~v1~1`]);
  const d = tabloDeposu({ kapi: veritabaniKapisi({ getir: f.getir, saat: () => GUN }), saat: () => GUN });
  assert.equal((await tohumla(d, googleSahte({ sekmeler: { liste: [["tek"]] } }))).ok, true);
  // version 2 is whole (one part); version 1 is still there, untouched, as the previous version
  assert.deepEqual(adlar(), [`${DOSYA}~10~v1~0`, `${DOSYA}~10~v1~1`, `${DOSYA}~10~v2~0`]);
  assert.deepEqual((await d.oku("deneme", DOSYA, "'liste'")).degerler[0], [["tek"]]);
  assert.equal(degerOku(f.koleksiyon("deneme", "tablo").find(([id]) => id.endsWith("~v1~1"))[1].satirlar).length > 0, true);
  // the next copy: version 3 written, the pointer moved, and only then version 1 (neither current nor previous) is removed
  assert.equal((await tohumla(d, googleSahte({ sekmeler: { liste: [["uc"]] } }))).ok, true);
  assert.deepEqual(adlar(), [`${DOSYA}~10~v2~0`, `${DOSYA}~10~v3~0`]);
  assert.deepEqual((await d.oku("deneme", DOSYA, "'liste'")).degerler[0], [["uc"]]);
});

test("eksik bir parça asla boş satır diye sunulmaz; Google okumasının hataları adıyla söylenir", async () => {
  const { f, yeni } = await kur({ sekmeler: { liste: Array.from({ length: 300 }, (_, i) => [`r${i}`]) } });
  for (const ad of [...f.belgeler.keys()]) if (ad.endsWith("~10~1")) f.belgeler.delete(ad); // a test-only break of the fake store
  const taze = yeni();
  assert.equal((await taze.oku("deneme", DOSYA, "'liste'!A1")).kod, "tablo_bozuk");
  for (const [durum, kod] of [[401, "giris_yok"], [403, "kopya_okunamadi"], [404, "kopya_okunamadi"], [429, "kota"], [500, "baglanti_yok"]]) {
    const g = googleSahte({ sekmeler: { liste: [] }, durum });
    assert.equal((await sheetsKitabiOku({ getir: g.getir, jeton: "j", dosya: DOSYA })).kod, kod, String(durum));
  }
});

test("Firestore yoksa (geliştirici bilgisayarı) db_yok denir, hata fırlatılmaz", async () => {
  const kapi = veritabaniKapisi({ getir: firestoreSahte({ kimlikVar: false }).getir });
  const d = tabloDeposu({ kapi });
  assert.equal((await d.oku("deneme", DOSYA, "'liste'!A1")).kod, "db_yok");
});

test("yollar: giriş yoksa 401, dosya yazma yolu yoktur; okuma ve yazma üyeye açık", async () => {
  const { d } = await kur();
  const istek = (o) => tabloIstegi(d, { yontem: "POST", kisi: "uye@ofis.test", yonetici: false, govde: { ortam: "deneme", dosya: DOSYA }, ...o });
  assert.equal((await istek({ alt: "oku", kisi: null, govde: { ortam: "deneme", dosya: DOSYA, araliklar: ["'liste'!A1"] } })).durum, 401);
  // a whole workbook cannot be written over the web, by anybody
  for (const alt of ["kopyala", "dosyaYaz"]) assert.equal((await istek({ alt, yonetici: true })).durum, 404, alt);
  const oku = await istek({ alt: "oku", govde: { ortam: "deneme", dosya: DOSYA, araliklar: ["'liste'!A1:B1"] } });
  assert.deepEqual([oku.durum, oku.govde.degerler], [200, [[["no", "AD"]]]]);
  const a1 = { r: ["'liste'!A1"], h: beklenenOzeti([[["no"]]]) };
  assert.equal((await istek({ alt: "yaz", govde: { ortam: "deneme", dosya: DOSYA, yazimlar: [{ aralik: "'liste'!A1", degerler: [["N"]] }], beklenen: a1 } })).durum, 200);
  assert.equal((await istek({ alt: "yaz", govde: { ortam: "canli", dosya: DOSYA, yazimlar: [{ aralik: "'liste'!A1", degerler: [["N"]] }], beklenen: a1 } })).govde.kod, "canli_kapali");
  assert.equal((await istek({ alt: "duzenle", govde: { ortam: "deneme", dosya: DOSYA, istekler: [{ deleteSheet: { sheetId: 10 } }] } })).durum, 403);
  const gb = await tabloIstegi(d, { alt: "bilgi", yontem: "GET", kisi: "uye@ofis.test", sorgu: new URLSearchParams({ ortam: "deneme", dosya: DOSYA }) });
  assert.equal(gb.govde.bilgi.ad, "Deneme");
  assert.equal((await tabloIstegi(d, { alt: "yapi", yontem: "GET", kisi: "u", sorgu: new URLSearchParams({ ortam: "deneme", dosya: DOSYA }) })).durum, 200);
  assert.equal((await tabloIstegi(d, { alt: "bilgi", yontem: "GET", kisi: "u", sorgu: new URLSearchParams({ ortam: "deneme", dosya: "yok" }) })).durum, 404);
  assert.equal((await istek({ alt: "bilinmez" })).durum, 404);
  assert.equal((await tabloIstegi(d, { alt: "oku", yontem: "PUT", kisi: "u" })).durum, 405);
});

test("tablolar izin listesi: listede olmayan dosya 403 alır (Sheets yolundaki kural)", async () => {
  const f = firestoreSahte();
  const kapi = veritabaniKapisi({ getir: f.getir });
  const d = tabloDeposu({ kapi, tablolar: () => ["baska"] });
  assert.equal((await d.oku("deneme", DOSYA, "'liste'!A1")).kod, "tablo_izinli_degil");
  assert.equal((await tabloIstegi(d, { alt: "oku", yontem: "POST", kisi: "u", govde: { ortam: "deneme", dosya: DOSYA, araliklar: [] } })).durum, 403);
});

test("GÜVENLİK: tablo deposunda silme yoktur", async () => {
  const kaynak = readFileSync(fileURLToPath(new URL("./tabloDeposu.mjs", import.meta.url)), "utf8");
  assert.equal(/method:\s*["']DELETE["']/i.test(kaynak), false);
  assert.equal(/\bdelete\s*:/.test(kaynak), false);
  assert.equal(/:batchDelete|deleteDocument/i.test(kaynak), false);
  // not even JavaScript's own delete operator or Map.delete: nothing in this file removes anything
  assert.equal(/\.delete\(|\bdelete\s+[\w$]/.test(kaynak.replace(/\/\/.*$/gm, "")), false);
  const { f, d } = await kur();
  await yazG(d, "deneme", DOSYA, "a", "'liste'!A1", [["x"]]);
  await d.duzenle("deneme", DOSYA, "a", [{ addSheet: { properties: { title: "z" } } }]);
  assert.equal(f.istekler.some((i) => i.yontem === "DELETE" || JSON.stringify(i.govde ?? {}).includes('"delete"')), false);
  assert.deepEqual(Object.keys(d).sort(), ["anlik", "bakimAyarla", "bakimOku", "bilgi", "dosyaYaz", "durumOku", "durumYaz", "duzenle", "fotoOku", "fotoYaz", "fotolariOku", "fotolariYaz", "geriYaz", "izinliListe", "masrafDefteriAc", "numaraAl", "ofis", "oku", "okuCok", "ozet", "taslakListe", "taslakOku", "taslakYaz", "taslaklariEkle", "taslaklariOku", "yapi", "yaz", "yazCok", "yerVarMi"]);
});

// ---------- the write guard and the numbers (the database is the only route: two lawyers must not overwrite each other) ----------

const gorulen = async (d, araliklar) => ({ r: araliklar, h: beklenenOzeti((await d.okuCok("deneme", DOSYA, araliklar)).degerler) });

test("yazma koruması: okunan hücreler hâlâ aynıysa yazılır; arada biri yazdıysa cakisma ve hiçbir hücre değişmez", async () => {
  const { d, yeni } = await kur();
  const b = await gorulen(d, ["'liste'!A4:B4"]);
  // the other lawyer fills the same empty row first (through another running copy of the relay)
  assert.equal((await yeni().yazCok("deneme", DOSYA, "b", [{ aralik: "'liste'!A4:B4", degerler: [["D-0003", "Veli"]] }], b)).ok, true);
  const s = await d.yazCok("deneme", DOSYA, "a", [{ aralik: "'liste'!A4:B4", degerler: [["D-0003", "Ayşe"]] }], b);
  assert.deepEqual([s.ok, s.kod], [false, "cakisma"]);
  assert.deepEqual((await d.oku("deneme", DOSYA, "'liste'!A4:B4")).degerler[0], [["D-0003", "Veli"]]);
  const y = await d.yazCok("deneme", DOSYA, "a", [{ aralik: "'liste'!A5", degerler: [["D-0004"]] }], await gorulen(d, ["'liste'!A5"]));
  assert.equal(y.ok, true);
});

test("yazma koruması: iki yazma aynı anda gelirse biri yazılır, öteki cakisma alır; araya başka bir sunucu girerse yeniden bakılır", async () => {
  const { d, f, yeni } = await kur();
  const b = await gorulen(d, ["'liste'!B2"]);
  const yaz = (deger) => d.yazCok("deneme", DOSYA, "a", [{ aralik: "'liste'!B2", degerler: [[deger]] }], b);
  const iki = await Promise.all([yaz("bir"), yaz("iki")]);
  assert.deepEqual(iki.map((x) => x.ok || x.kod), [true, "cakisma"]);
  // another instance writes between this one's read and its commit: the retry looks at the cells again
  const baska = yeni();
  await baska.oku("deneme", DOSYA, "'liste'!B2");
  const g = await gorulen(d, ["'liste'!B3"]);
  f.hook.once = async () => {
    await yazG(baska, "deneme", DOSYA, "b", "'liste'!B3", [["araya giren"]]);
  };
  const s = await d.yazCok("deneme", DOSYA, "a", [{ aralik: "'liste'!B3", degerler: [["benim"]] }], g);
  assert.equal(s.kod, "cakisma");
  assert.deepEqual((await d.oku("deneme", DOSYA, "'liste'!B3")).degerler[0], [["araya giren"]]);
});

test("yazma koruması: bozuk koruma bilgisi reddedilir; yol 409 döner", async () => {
  const { d } = await kur();
  const y = [{ aralik: "'liste'!B2", degerler: [["x"]] }];
  for (const b of [{}, { r: [], h: "a" }, { r: ["'liste'!B2"] }, { r: [1], h: "a" }, "x"]) assert.equal((await d.yazCok("deneme", DOSYA, "a", y, b)).kod, "istek_bozuk", JSON.stringify(b));
  const s = await tabloIstegi(d, { alt: "yaz", yontem: "POST", kisi: "a@ofis.test", yonetici: false, govde: { ortam: "deneme", dosya: DOSYA, yazimlar: y, beklenen: { r: ["'liste'!B2"], h: "yanlis" } } });
  assert.deepEqual([s.durum, s.govde.kod], [409, "cakisma"]);
});

const NUMARALAR = { NUMARALAR: [["TÜR", "TAVAN"], ["G", "5"]] };

test("numara: 20 eşzamanlı istek 20 ayrı numara alır; sayfanın gördüğü en yüksek sayının altına inmez; yeni seri satırı açılır", async () => {
  const { d } = await kur({ sekmeler: NUMARALAR });
  const iste = (onek, adet = 1, en = 0) => d.numaraAl("deneme", DOSYA, "a", onek, adet, en);
  const hepsi = await Promise.all(Array.from({ length: 20 }, () => iste("G")));
  assert.deepEqual(hepsi.map((x) => x.son), Array.from({ length: 20 }, (_, i) => 6 + i));
  assert.equal((await iste("N", 3, 40)).son, 43);
  assert.deepEqual((await d.oku("deneme", DOSYA, "'NUMARALAR'!A1:B5")).degerler[0], [["TÜR", "TAVAN"], ["G", 25], ["N", 43]]);
});

test("numara: geçersiz istek ve eksik sekme reddedilir; dolu sekme büyütülür", async () => {
  const { d } = await kur({ sekmeler: NUMARALAR });
  for (const [onek, adet] of [["../", 1], ["G", 0], ["G", 51], ["", 1]]) assert.equal((await d.numaraAl("deneme", DOSYA, "a", onek, adet, 0)).kod, "numara_istegi_gecersiz", `${onek} ${adet}`);
  const { d: bos } = await kur();
  assert.equal((await bos.numaraAl("deneme", DOSYA, "a", "G", 1, 0)).kod, "numara_sekmesi_yok");
  const g = googleSahte({ sekmeler: NUMARALAR, gridSatir: 2 });
  const f = firestoreSahte();
  const dar = tabloDeposu({ kapi: veritabaniKapisi({ getir: f.getir, saat: () => GUN }), getir: g.getir, jeton: async () => "j", saat: () => GUN });
  await tohumla(dar, g);
  assert.equal((await dar.numaraAl("deneme", DOSYA, "a", "M", 1, 0)).son, 1);
  assert.deepEqual((await dar.oku("deneme", DOSYA, "'NUMARALAR'!A3:B3")).degerler[0], [["M", 1]]);
});

test("bakım: açıkken sayfanın hiçbir yazımı kabul edilmez, okumalar bunu söyler; başka çalışan kopya da görür; kapanınca yazılır", async () => {
  const { d, yeni } = await kur({ sekmeler: { liste: LISTE, NUMARALAR: [["TÜR", "TAVAN"], ["D", 3]] } });
  const diger = yeni();
  await diger.okuCok("deneme", DOSYA, ["'liste'!A1"]);
  assert.equal((await d.bakimAyarla("deneme", "ayse@ofis.test", true, "elle")).ok, true);
  for (const depo of [d, diger]) {
    assert.equal((await yazG(depo, "deneme", DOSYA, "a", "'liste'!A2", [["x"]])).kod, "bakimda");
    assert.equal((await depo.yazCok("deneme", DOSYA, "a", [{ aralik: "'liste'!A2", degerler: [["x"]] }])).kod, "bakimda");
    assert.equal((await depo.numaraAl("deneme", DOSYA, "a", "D", 1, 0)).kod, "bakimda");
    assert.equal((await depo.duzenle("deneme", DOSYA, "a", [{ addSheet: { properties: { title: "z" } } }])).kod, "bakimda");
    const o = await depo.okuCok("deneme", DOSYA, ["'liste'!A2"]);
    assert.deepEqual([o.bakim, o.degerler[0]], [true, [["D-0001"]]]);
    assert.equal((await depo.ofis("deneme", [DOSYA])).bakim, true);
    assert.equal((await depo.ofis("deneme", [DOSYA], o.surum)).bakim, true);
  }
  const istek = await tabloIstegi(d, { alt: "yaz", yontem: "POST", kisi: "u", govde: { ortam: "deneme", dosya: DOSYA, yazimlar: [{ aralik: "'liste'!A2", degerler: [["x"]] }] } });
  assert.deepEqual([istek.durum, istek.govde.kod], [423, "bakimda"]);
  assert.equal((await d.bakimAyarla("deneme", "ayse@ofis.test", false)).ok, true);
  assert.equal((await yazG(diger, "deneme", DOSYA, "a", "'liste'!A2", [["x"]])).ok, true);
  assert.equal((await d.okuCok("deneme", DOSYA, ["'liste'!A2"])).bakim, undefined);
});

test("bir kopya yazarken yarıda kalırsa depo yine okunur ve kopya yeniden yapılabilir (parçalar önce, liste en son)", async () => {
  const uzun = [["no"], ...Array.from({ length: 700 }, (_, i) => [`D-${i}`])];
  const f = firestoreSahte();
  const kapi = veritabaniKapisi({ getir: f.getir, saat: () => GUN });
  const d = tabloDeposu({ kapi, saat: () => GUN, parti: { yazma: 2 } });
  const kitap = (hucre) => ({ ad: "K", locale: "tr_TR", saatDilimi: "Europe/Istanbul", meta: {}, sekmeler: [{ sekmeId: 1, ad: "liste", sira: 0, satir: 1000, sutun: 5, hucre, yapi: { donuk: 0, korumalar: [], dogrulama: {}, bicim: {}, meta: {} } }] });
  assert.equal((await d.dosyaYaz("deneme", DOSYA, "a", kitap(uzun))).ok, true);
  const asil = kapi.yazdir.bind(kapi);
  let n = 0;
  kapi.yazdir = async (yap) => (++n === 1 ? asil(yap) : { ok: false, kod: "baglanti_yok" });
  assert.equal((await d.dosyaYaz("deneme", DOSYA, "a", kitap([["no"], ["kısa"]]))).kod, "baglanti_yok");
  kapi.yazdir = asil;
  assert.equal((await d.oku("deneme", DOSYA, "'liste'!A1:A2")).ok, true);
  assert.equal((await d.dosyaYaz("deneme", DOSYA, "a", kitap([["no"], ["kısa"]]))).ok, true);
  assert.deepEqual((await tabloDeposu({ kapi }).oku("deneme", DOSYA, "'liste'!A1:A800")).degerler[0], [["no"], ["kısa"]]);
});

test("16-S-05: a reload that overlaps another writer's commit never serves parts of two versions; it reads again and gets one whole version", async () => {
  const f = firestoreSahte();
  const { d: yazar } = await kur({ f, sekmeler: { liste: Array.from({ length: 250 }, (_, i) => [`r${i + 1}`]) } });
  // a cold reader whose reads of the part collection finish just before the other writer's commit (the tab grows into a second part)
  let tetik = false;
  const getir = async (adres, init) => {
    const y = await f.getir(adres, init);
    if (!tetik && /\/ortam\/deneme\/tablo\?pageSize/.test(adres)) {
      tetik = true;
      assert.equal((await yazG(yazar, "deneme", DOSYA, "b", "'liste'!A251", [["YENİ"]])).ok, true);
    }
    return y;
  };
  const okuyucu = tabloDeposu({ kapi: veritabaniKapisi({ getir, saat: () => GUN }), saat: () => GUN });
  const o = await okuyucu.oku("deneme", DOSYA, "'liste'!A250:A251");
  assert.equal(tetik, true);
  assert.equal(o.ok, true, JSON.stringify(o)); // before: tablo_bozuk, the old parts met the new workbook document
  assert.deepEqual(o.degerler[0], [["r250"], ["YENİ"]]); // the new version, whole
  // the next read finds the counter unchanged and reads nothing again
  const once = f.istekler.length;
  assert.equal((await okuyucu.oku("deneme", DOSYA, "'liste'!A1")).ok, true);
  assert.equal(f.istekler.length - once, 1);
});

test("16-S-05: a reload that keeps overlapping commits ends in yeniden_dene, never in a mixed answer", async () => {
  const f = firestoreSahte();
  const { d: yazar } = await kur({ f, sekmeler: { liste: [["a"], ["b"]] } });
  let n = 0;
  const getir = async (adres, init) => {
    const y = await f.getir(adres, init);
    if (/\/ortam\/deneme\/tablo\?pageSize/.test(adres)) await yazG(yazar, "deneme", DOSYA, "b", "'liste'!B1", [[`k${++n}`]]);
    return y;
  };
  const okuyucu = tabloDeposu({ kapi: veritabaniKapisi({ getir, saat: () => GUN }), saat: () => GUN });
  const o = await okuyucu.oku("deneme", DOSYA, "'liste'!A1:B1");
  assert.deepEqual([o.ok, o.kod], [false, "yeniden_dene"]);
  assert.equal(n, 3);
});

test("16-S-05: a whole-workbook rewrite that fits is ONE commit with the counter last, so a reader sees the old version whole or the new one whole", async () => {
  const f = firestoreSahte();
  const eski = Array.from({ length: 600 }, (_, i) => [`eski${i}`]);
  const { d } = await kur({ f, sekmeler: { liste: eski } });
  const gecerli = () => f.commitler().length;
  const once = gecerli();
  const g = googleSahte({ sekmeler: { liste: Array.from({ length: 40 }, (_, i) => [`yeni${i}`]) } });
  assert.equal((await tohumla(d, g)).ok, true);
  assert.equal(gecerli() - once, 1);
  const yazmalar = f.commitler().at(-1).govde.writes;
  const sira = (ek) => yazmalar.findIndex((w) => (w.update?.name ?? w.transform?.document ?? "").includes(ek));
  const sayac = sira("/tabloDurum/surum");
  assert.ok(sayac > sira("/tabloDosya/") && sayac > yazmalar.map((w) => w.update?.name ?? "").lastIndexOf(yazmalar.map((w) => w.update?.name ?? "").filter((n) => n.includes("/tablo/")).at(-1)), "the counter moves after every part and the workbook document");
  const adlar = yazmalar.filter((w) => w.update).map((w) => w.update.name.split("/documents/")[1]);
  assert.ok(adlar.some((n) => n.startsWith("ortam/deneme/tablo/")) && adlar.some((n) => n.startsWith("ortam/deneme/tabloDosya/")));
  // a cold reader afterwards sees the new version whole (the parts no longer needed are marked empty and not read)
  const taze = tabloDeposu({ kapi: veritabaniKapisi({ getir: f.getir, saat: () => GUN }), saat: () => GUN });
  const o = await taze.oku("deneme", DOSYA, "'liste'!A1:A41");
  assert.deepEqual([o.degerler[0].length, o.degerler[0][0], o.degerler[0][39]], [40, ["yeni0"], ["yeni39"]]);
});

// ---- 17-S-04: versioned table parts, step 1 of 2 (the reader only; nothing writes this form yet) ----
const SURUM_BELGESI = (f, ortam = "deneme") => `${f.kok}/ortam/${ortam}/tabloDurum/surum`;
const PARCALAR = (f, ortam = "deneme") => [...f.belgeler.entries()].filter(([n]) => n.startsWith(`${f.kok}/ortam/${ortam}/tablo/`));
const metinAlani = (s) => ({ stringValue: s });
/** Plants a copy of one tab's parts under the versioned names, with `deger` in the first cell of the first row. */
function surumluParcaKoy(f, sekmeId, surum, deger, ortam = "deneme") {
  for (const [ad, b] of PARCALAR(f, ortam)) {
    const kimlik = ad.slice(ad.lastIndexOf("/") + 1).split("~");
    if (kimlik.length !== 3 || kimlik[1] !== String(sekmeId)) continue;
    const satirlar = JSON.parse(b.fields.satirlar.stringValue);
    satirlar[0] = [deger, ...satirlar[0].slice(1)];
    f.belgeler.set(`${f.kok}/ortam/${ortam}/tablo/${kimlik[0]}~${kimlik[1]}~v${surum}~${kimlik[2]}`, { fields: { ...b.fields, satirlar: metinAlani(JSON.stringify(satirlar)) }, updateTime: b.updateTime });
  }
}
function isaretKoy(f, isaret, ortam = "deneme", zaman = "2099-01-01T00:00:00Z") {
  const b = f.belgeler.get(SURUM_BELGESI(f, ortam));
  b.fields.parcaSurumu = metinAlani(typeof isaret === "string" ? isaret : JSON.stringify(isaret));
  b.updateTime = zaman; // the counter document changed: a reader that remembered the old state reads again
}
const ilkHucre = async (d, aralik = "'liste'!A1") => (await d.okuCok("deneme", DOSYA, [aralik])).degerler?.[0]?.[0]?.[0];

test("17-S-04: a store with today's part names and no pointer reads exactly as before, even when versioned parts of a dead write lie beside them", async () => {
  const { f, yeni } = await kur();
  eskiDeposuYap(f); // a store written by release 2.17 or earlier: today's names, no pointer
  const sekmeId = (await yeni().bilgi("deneme", DOSYA)).bilgi.sekmeler.find((s) => s.ad === "liste").sekmeId;
  assert.equal(await ilkHucre(yeni()), "no");
  // a bigger write died half-way: its new parts exist, the pointer never moved
  surumluParcaKoy(f, sekmeId, 3, "YARIM-KALAN");
  assert.equal(await ilkHucre(yeni()), "no");
});

test("17-S-04: a store with a pointer reads the pointed version whole, for that tab only; the other tabs keep today's names", async () => {
  const { f, yeni } = await kur();
  eskiDeposuYap(f); // a store written by release 2.17 or earlier: today's names, no pointer
  const sekmeler = (await yeni().bilgi("deneme", DOSYA)).bilgi.sekmeler;
  const liste = sekmeler.find((s) => s.ad === "liste").sekmeId;
  const ali = sekmeler.find((s) => s.ad === "Ali'nin").sekmeId;
  surumluParcaKoy(f, liste, 2, "YENİ-v2");
  surumluParcaKoy(f, ali, 2, "OTHER-v2"); // present, but the pointer does not name this tab
  isaretKoy(f, { [`${DOSYA}~${liste}`]: 2 });
  const d = yeni();
  assert.equal(await ilkHucre(d), "YENİ-v2");
  assert.equal(await ilkHucre(d, "'Ali''nin'!A1"), "x");
  // today's parts of the pointed tab are still there and are simply not read (both forms in one store)
  assert.equal(PARCALAR(f).some(([n]) => n.endsWith(`~${liste}~0`)), true);
});

test("2.18.1: a pointer that names a tab with a real ten-digit sheet id is read, not refused (Google's sheet ids go up to ten digits)", async () => {
  const { f, yeni } = await kur();
  const liste = (await yeni().bilgi("deneme", DOSYA)).bilgi.sekmeler.find((s) => s.ad === "liste").sekmeId;
  surumluParcaKoy(f, liste, 2, "YENİ-v2");
  // the pointer of a later release also names a tab of another file whose id has ten digits: this reader must still read the store
  isaretKoy(f, { [`${DOSYA}~${liste}`]: 2, "baskaDosyaKimligi0001~1494518873": 4 });
  assert.equal(await ilkHucre(yeni()), "YENİ-v2");
});

test("17-S-04: a pointer to a version whose parts are all there works with the old names gone", async () => {
  const { f, yeni } = await kur();
  eskiDeposuYap(f); // a store written by release 2.17 or earlier: today's names, no pointer
  const liste = (await yeni().bilgi("deneme", DOSYA)).bilgi.sekmeler.find((s) => s.ad === "liste").sekmeId;
  surumluParcaKoy(f, liste, 7, "SADECE-v7");
  for (const [ad] of PARCALAR(f)) if (ad.endsWith(`~${liste}~0`)) f.belgeler.delete(ad);
  isaretKoy(f, { [`${DOSYA}~${liste}`]: 7 });
  assert.equal(await ilkHucre(yeni()), "SADECE-v7");
});

test("17-S-04: a missing pointed part is an error (tablo_bozuk), never today's names and never a silent mix", async () => {
  const { f, yeni } = await kur();
  eskiDeposuYap(f); // a store written by release 2.17 or earlier: today's names, no pointer
  const liste = (await yeni().bilgi("deneme", DOSYA)).bilgi.sekmeler.find((s) => s.ad === "liste").sekmeId;
  isaretKoy(f, { [`${DOSYA}~${liste}`]: 4 }); // no version-4 part exists at all
  const o = await yeni().okuCok("deneme", DOSYA, ["'liste'!A1"]);
  assert.deepEqual([o.ok, o.kod], [false, "tablo_bozuk"]);
  // a pointer that cannot be understood is the same: refused, not guessed
  isaretKoy(f, "{kirik");
  assert.equal((await yeni().okuCok("deneme", DOSYA, ["'liste'!A1"])).kod, "tablo_bozuk");
  isaretKoy(f, { [`${DOSYA}~${liste}`]: "v2" });
  assert.equal((await yeni().okuCok("deneme", DOSYA, ["'liste'!A1"])).kod, "tablo_bozuk");
});

// ---- 17-S-07: an ordinary write follows the pointer (never creates a version, never moves the pointer) ----
const YAZILAN_ADLAR = (f, n = 1) => f.commitler().slice(-n).flatMap((c) => c.govde.writes.map((w) => w.update?.name ?? w.transform?.document)).filter(Boolean).map((a) => a.slice(a.indexOf("/ortam/") + 7));
const parcaAdlari = (f) => PARCALAR(f).map(([n]) => n.slice(n.indexOf("/ortam/") + 7)).sort();
const sekmeNo = async (d, ad = "liste") => (await d.bilgi("deneme", DOSYA)).bilgi.sekmeler.find((s) => s.ad === ad).sekmeId;

test("17-S-07: with no pointer an ordinary write names exactly the documents it always did", async () => {
  const { f, yeni } = await kur();
  const d = yeni();
  const liste = await sekmeNo(d);
  assert.equal((await yazG(d, "deneme", DOSYA, "a", "'liste'!A2", [["D-9999"]])).ok, true);
  const adlar = YAZILAN_ADLAR(f);
  assert.ok(adlar.includes(`deneme/tablo/${DOSYA}~${liste}~0`));
  assert.equal(adlar.some((a) => a.includes("~v")), false);
});

test("17-S-07: on a pointed tab an edit, a new part and a growth all land in the pointed version's names; today's names of that tab stay as they were", async () => {
  const f = firestoreSahte();
  const { d: tohum } = await kur({ f, sekmeler: { liste: Array.from({ length: 250 }, (_, i) => [`r${i + 1}`]) } });
  const liste = await sekmeNo(tohum);
  surumluParcaKoy(f, liste, 2, "r1");
  isaretKoy(f, { [`${DOSYA}~${liste}`]: 2 });
  const eskiler = JSON.stringify(PARCALAR(f).filter(([n]) => n.endsWith(`~${liste}~0`)).map(([n, b]) => [n, b.fields]));
  const d = tabloDeposu({ kapi: veritabaniKapisi({ getir: f.getir, saat: () => GUN }), saat: () => GUN });
  // an edit
  assert.equal((await yazG(d, "deneme", DOSYA, "a", "'liste'!A2", [["DEĞİŞTİ"]])).ok, true);
  assert.ok(YAZILAN_ADLAR(f).includes(`deneme/tablo/${DOSYA}~${liste}~v2~0`));
  assert.equal(YAZILAN_ADLAR(f).some((a) => a.includes(`tablo/${DOSYA}~${liste}~0`)), false);
  // an added row that makes a second part
  assert.equal((await yazG(d, "deneme", DOSYA, "a", "'liste'!A251", [["YENİ"]])).ok, true);
  assert.ok(YAZILAN_ADLAR(f).includes(`deneme/tablo/${DOSYA}~${liste}~v2~1`));
  // a growth of the grid
  assert.equal((await d.duzenle("deneme", DOSYA, "a", [{ appendDimension: { sheetId: liste, dimension: "COLUMNS", length: 2 } }])).ok, true);
  assert.equal(YAZILAN_ADLAR(f).some((a) => /tablo\/[^/]*~\d+~\d+$/.test(a) && a.includes(`~${liste}~`) && !a.includes("~v")), false);
  // read back by a fresh reader (the pointed version), today's names untouched, no version made, pointer unmoved
  const taze = tabloDeposu({ kapi: veritabaniKapisi({ getir: f.getir, saat: () => GUN }), saat: () => GUN });
  assert.deepEqual((await taze.okuCok("deneme", DOSYA, ["'liste'!A1:A2", "'liste'!A251"])).degerler, [[["r1"], ["DEĞİŞTİ"]], [["YENİ"]]]);
  assert.equal(JSON.stringify(PARCALAR(f).filter(([n]) => n.endsWith(`~${liste}~0`)).map(([n, b]) => [n, b.fields])), eskiler);
  assert.deepEqual(parcaAdlari(f).filter((a) => a.includes("~v")).map((a) => a.replace(/^.*tablo\//, "")), [`${DOSYA}~${liste}~v2~0`, `${DOSYA}~${liste}~v2~1`]);
  assert.equal(JSON.parse(f.belgeler.get(SURUM_BELGESI(f)).fields.parcaSurumu.stringValue)[`${DOSYA}~${liste}`], 2);
});

test("17-S-07: a pointer that moves between the read and the write never mixes: the write is refused whole and tried again from the new pointer", async () => {
  const { f, yeni } = await kur();
  const liste = await sekmeNo(yeni());
  surumluParcaKoy(f, liste, 2, "no");
  surumluParcaKoy(f, liste, 3, "no");
  isaretKoy(f, { [`${DOSYA}~${liste}`]: 2 });
  const d = yeni();
  assert.equal(await ilkHucre(d), "no"); // read: pointer says 2
  const v2 = JSON.stringify([...f.belgeler].filter(([n]) => n.includes("~v2~")));
  f.hook.once = async () => isaretKoy(f, { [`${DOSYA}~${liste}`]: 3 }, "deneme", "2099-02-02T00:00:00Z"); // somebody moves the pointer just before our commit
  assert.equal((await yazG(d, "deneme", DOSYA, "a", "'liste'!A1", [["SON"]])).ok, true);
  assert.equal(JSON.stringify([...f.belgeler].filter(([n]) => n.includes("~v2~"))), v2, "nothing written into the version the pointer left");
  assert.equal(await ilkHucre(yeni()), "SON"); // landed in v3
  // moved to a version that does not exist: refused, nothing written
  isaretKoy(f, { [`${DOSYA}~${liste}`]: 9 }, "deneme", "2099-03-03T00:00:00Z");
  const once = f.commitler().length;
  assert.equal((await yazG(yeni(), "deneme", DOSYA, "a", "'liste'!A1", [["X"]])).kod, "tablo_bozuk");
  assert.equal(f.commitler().length, once);
});

test("17-S-07: a pointer that cannot be understood refuses the write", async () => {
  const { f, yeni } = await kur();
  isaretKoy(f, "{kirik");
  const once = f.commitler().length;
  assert.equal((await yazG(yeni(), "deneme", DOSYA, "a", "'liste'!A1", [["X"]])).kod, "tablo_bozuk");
  assert.equal(f.commitler().length, once);
});

test("17-S-07: a backup of a store with a pointed tab holds that tab's current rows", async () => {
  const { paketKur } = await import("./yedek.mjs");
  const { f, yeni } = await kur();
  const liste = await sekmeNo(yeni());
  surumluParcaKoy(f, liste, 2, "no");
  isaretKoy(f, { [`${DOSYA}~${liste}`]: 2 });
  const d = yeni();
  assert.equal((await yazG(d, "deneme", DOSYA, "a", "'liste'!A2", [["PAKETE-GİRER"]])).ok, true);
  const p = paketKur(await yeni().anlik("deneme"), { zaman: GUN, surum: "t", ortam: "deneme" });
  const { zipAc } = await import("./zip.mjs");
  const hepsi = [...zipAc(p.zip)].map(([a, v]) => v.toString("utf8")).join("\n");
  assert.ok(hepsi.includes("PAKETE-GİRER"));
});
