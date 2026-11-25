// node --test hizmet/aktarici/veritabani.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { GUNLUK_YAZMA_SINIRI, PARTI, aktarimHatasi, alanlarYaz, degerOku, degerYaz, veritabaniKapisi } from "./veritabani.mjs";

/** A stand-in for Google: the identity server and Firestore. Records every request. */
function sahteGoogle({ kimlikVar = true, commitDurum = 200, sayim = 7, kotaVar = null, kotaDurum = 200 } = {}) {
  const istekler = [];
  const getir = async (adres, init = {}) => {
    istekler.push({ adres, yontem: init.method ?? "GET", govde: init.body ? JSON.parse(init.body) : undefined, yetki: init.headers?.authorization });
    const cevap = (durum, govde) => ({ status: durum, text: async () => (typeof govde === "string" ? govde : JSON.stringify(govde)), json: async () => govde });
    if (adres.startsWith("http://metadata.google.internal/")) {
      if (!kimlikVar) throw new Error("ENOTFOUND");
      return adres.endsWith("/token") ? cevap(200, JSON.stringify({ access_token: "hizmet-jetonu" })) : cevap(200, "kcd-proje");
    }
    if (adres.includes("/documents/kota/")) return kotaVar === null ? cevap(404, {}) : cevap(kotaDurum, { fields: { yazilan: { integerValue: String(kotaVar) } } });
    if (adres.endsWith(":commit")) return cevap(commitDurum, {});
    if (adres.endsWith(":runAggregationQuery")) return cevap(200, [{ result: { aggregateFields: { n: { integerValue: String(sayim) } } } }]);
    if (adres.includes("/dosyalar/D-0001")) return cevap(200, { fields: alanlarYaz({ konu: "Kira", tutar: 125050, kapali: false, muvekkiller: ["M-0001"] }) });
    return cevap(404, {});
  };
  return { getir, istekler };
}

const KAYIT = { id: "D-0001", konu: "Kira tespiti", tutar: 125050, kapali: false, muvekkiller: ["M-0001", "M-0002"], adres: { il: "İstanbul" }, bos: undefined };

test("değerler Firestore biçimine ve geriye aynen çevrilir; para tam sayı, tarih yazı kalır", () => {
  assert.deepEqual(degerYaz(125050), { integerValue: "125050" });
  assert.deepEqual(degerYaz(1.5), { doubleValue: 1.5 });
  assert.deepEqual(degerYaz("2026-11-25"), { stringValue: "2026-11-25" });
  assert.deepEqual(degerYaz(false), { booleanValue: false });
  assert.deepEqual(degerYaz(null), { nullValue: null });
  assert.deepEqual(degerYaz(Number.NaN), { nullValue: null });
  const { id, bos, ...alanlar } = KAYIT;
  assert.equal("bos" in alanlarYaz(KAYIT), false);
  assert.deepEqual(degerOku({ mapValue: { fields: alanlarYaz(alanlar) } }), alanlar);
});

test("bozuk aktarım isteği Google'a gitmeden reddedilir", () => {
  const iyi = { ortam: "deneme", koleksiyon: "dosyalar", kayitlar: [KAYIT] };
  assert.equal(aktarimHatasi(iyi), null);
  assert.equal(aktarimHatasi({ ...iyi, ortam: "uretim" }), "ortam_yok");
  assert.equal(aktarimHatasi({ ...iyi, ortam: "canli" }), "canli_kapali");
  assert.equal(aktarimHatasi({ ...iyi, ortam: "canli" }, true), null);
  assert.equal(aktarimHatasi({ ...iyi, koleksiyon: "dosyalar/../kisiler" }), "koleksiyon_yok");
  assert.equal(aktarimHatasi({ ...iyi, koleksiyon: "baskaYer" }), "koleksiyon_yok");
  assert.equal(aktarimHatasi({ ...iyi, kayitlar: [] }), "kayit_yok");
  assert.equal(aktarimHatasi({ ...iyi, kayitlar: "x" }), "kayit_yok");
  assert.equal(aktarimHatasi({ ...iyi, kayitlar: Array.from({ length: PARTI + 1 }, (_, i) => ({ id: `D-${i}` })) }), "parti_buyuk");
  assert.equal(aktarimHatasi({ ...iyi, kayitlar: [["x"]] }), "kayit_bozuk");
  assert.equal(aktarimHatasi({ ...iyi, kayitlar: [{ konu: "kimliksiz" }] }), "kimlik_bozuk");
  for (const kotu of ["", "../x", "a/b", "D 1", ".gizli", "x".repeat(201)]) assert.equal(aktarimHatasi({ ...iyi, kayitlar: [{ id: kotu }] }), "kimlik_bozuk", kotu);
  // the office's short names and keys are ids too: Turkish letters, a dot, an at sign
  for (const iyiKimlik of ["ŞK", "GC", "ayar.büro", "ad@ornek.test", "E-D-0321-2026-11-19-1255", "OZ-D-0118", "masraf:2026"]) assert.equal(aktarimHatasi({ ...iyi, kayitlar: [{ id: iyiKimlik }] }), null, iyiKimlik);
  for (const kotu of ["__ad__", "a b", "a/b", "/x", "..", "-x"]) assert.equal(aktarimHatasi({ ...iyi, kayitlar: [{ id: kotu }] }), "kimlik_bozuk", kotu);
  assert.equal(aktarimHatasi({ ...iyi, kayitlar: [{ id: "D-1" }, { id: "D-1" }] }), "kimlik_cift");
});

test("aktarım hizmetin kendi kimliğiyle, yalnız seçilen ortamın içine yazar", async () => {
  const g = sahteGoogle();
  const db = veritabaniKapisi({ getir: g.getir, saat: () => new Date("2026-11-25T10:00:00Z") });
  const s = await db.aktar({ ortam: "deneme", koleksiyon: "dosyalar", kayitlar: [KAYIT] });
  assert.deepEqual(s, { ok: true, yazilan: 1, kalan: GUNLUK_YAZMA_SINIRI - 2 });
  const c = g.istekler.find((i) => i.adres.endsWith(":commit"));
  assert.equal(c.yontem, "POST");
  assert.equal(c.yetki, "Bearer hizmet-jetonu");
  assert.equal(c.govde.writes.length, 2);
  assert.deepEqual(c.govde.writes[1].transform, { document: "projects/kcd-proje/databases/(default)/documents/kota/2026-11-25", fieldTransforms: [{ fieldPath: "yazilan", increment: { integerValue: "2" } }] });
  assert.equal(c.govde.writes[0].update.name, "projects/kcd-proje/databases/(default)/documents/ortam/deneme/dosyalar/D-0001");
  assert.equal(c.govde.writes[0].update.fields.tutar.integerValue, "125050");
  assert.equal(c.govde.writes[0].update.fields._aktarim.stringValue, "2026-11-25T10:00:00.000Z");
  assert.equal("id" in c.govde.writes[0].update.fields, false);
});

test("gerçek ortam, ayar açmadıkça yazılmaz", async () => {
  const g = sahteGoogle();
  const kapali = veritabaniKapisi({ getir: g.getir });
  assert.deepEqual(await kapali.aktar({ ortam: "canli", koleksiyon: "dosyalar", kayitlar: [KAYIT] }), { ok: false, kod: "canli_kapali" });
  assert.equal(g.istekler.length, 0);
  const acik = veritabaniKapisi({ getir: g.getir, canliAcik: () => true });
  assert.equal((await acik.aktar({ ortam: "canli", koleksiyon: "dosyalar", kayitlar: [KAYIT] })).ok, true);
});

test("günlük yazma sınırı aşılmaz; ertesi gün sayaç sıfırlanır", async () => {
  const g = sahteGoogle();
  let an = new Date("2026-11-25T10:00:00Z");
  const db = veritabaniKapisi({ getir: g.getir, saat: () => an, sinir: 6 });
  const uc = { ortam: "deneme", koleksiyon: "gorevler", kayitlar: [{ id: "G-1" }, { id: "G-2" }, { id: "G-3" }] };
  assert.equal((await db.aktar(uc)).ok, true);
  assert.deepEqual(await db.aktar(uc), { ok: false, kod: "gunluk_sinir", kalan: 2 });
  assert.equal(g.istekler.filter((i) => i.adres.endsWith(":commit")).length, 1);
  assert.deepEqual(db.kota(), { gun: "2026-11-25", yazilan: 4, kalan: 2, sinir: 6 });
  an = new Date("2026-11-26T00:00:01Z");
  assert.equal((await db.aktar(uc)).ok, true);
  assert.equal(db.kota().yazilan, 4);
});

test("yanıtı gelmeyen yazma da sayılır (yazılmış olabilir); Google'ın reddi adıyla döner", async () => {
  const red = sahteGoogle({ commitDurum: 403 });
  const db = veritabaniKapisi({ getir: red.getir, sinir: 10 });
  assert.deepEqual(await db.aktar({ ortam: "deneme", koleksiyon: "notlar", kayitlar: [{ id: "N-1" }] }), { ok: false, kod: "db_yetki_yok", durum: 403 });
  assert.equal(db.kota().yazilan, 2);
  const kota = veritabaniKapisi({ getir: sahteGoogle({ commitDurum: 429 }).getir });
  assert.equal((await kota.aktar({ ortam: "deneme", koleksiyon: "notlar", kayitlar: [{ id: "N-1" }] })).kod, "db_kota");
});

test("günün sayacı veritabanında durur: hizmet yeniden başlasa da kota baştan başlamaz; sayaç okunamazsa yazılmaz", async () => {
  const onceki = sahteGoogle({ kotaVar: 17_990 });
  const db = veritabaniKapisi({ getir: onceki.getir, saat: () => new Date("2026-11-25T10:00:00Z") });
  const on = { ortam: "deneme", koleksiyon: "notlar", kayitlar: Array.from({ length: 10 }, (_, i) => ({ id: `N-${i}` })) };
  assert.deepEqual(await db.aktar(on), { ok: false, kod: "gunluk_sinir", kalan: 10 });
  assert.equal(onceki.istekler.some((i) => i.adres.endsWith(":commit")), false);
  assert.equal((await db.kotaTazele()).yazilan, 17_990);
  const okunmuyor = veritabaniKapisi({ getir: sahteGoogle({ kotaVar: 5, kotaDurum: 500 }).getir });
  assert.deepEqual(await okunmuyor.aktar(on), { ok: false, kod: "db_hata" });
});

test("Google Cloud dışında (geliştiricinin bilgisayarı) veritabanı yok denir, hata fırlatılmaz", async () => {
  const db = veritabaniKapisi({ getir: sahteGoogle({ kimlikVar: false }).getir });
  assert.deepEqual(await db.aktar({ ortam: "deneme", koleksiyon: "notlar", kayitlar: [{ id: "N-1" }] }), { ok: false, kod: "db_yok" });
  assert.deepEqual(await db.say("deneme"), { ok: false, kod: "db_yok" });
});

test("sayım her koleksiyon için bir sorgu atar; kayıt geri okunur", async () => {
  const g = sahteGoogle({ sayim: 737 });
  const db = veritabaniKapisi({ getir: g.getir });
  assert.deepEqual(await db.say("deneme", ["dosyalar", "muvekkiller", "olmayan"]), { ok: true, sayilar: { dosyalar: 737, muvekkiller: 737 } });
  assert.equal(g.istekler.filter((i) => i.adres.endsWith(":runAggregationQuery")).length, 2);
  assert.equal((await db.say("uretim")).kod, "ortam_yok");
  const k = await db.oku("deneme", "dosyalar", "D-0001");
  assert.deepEqual(k.kayit, { id: "D-0001", konu: "Kira", tutar: 125050, kapali: false, muvekkiller: ["M-0001"] });
  assert.deepEqual(await db.oku("deneme", "dosyalar", "D-9999"), { ok: true, kayit: null });
  assert.equal((await db.oku("deneme", "dosyalar", "../x")).kod, "kimlik_bozuk");
});

test("GÜVENLİK: veritabanı kapısında silme yoktur", async () => {
  const kaynak = readFileSync(fileURLToPath(new URL("./veritabani.mjs", import.meta.url)), "utf8");
  // no DELETE request, no delete write, no batch delete: a second import replaces a record, nothing is removed
  assert.equal(/method:\s*["']DELETE["']/i.test(kaynak), false);
  assert.equal(/\bdelete\s*:/.test(kaynak), false);
  assert.equal(/:batchDelete|deleteDocument/i.test(kaynak), false);
  const g = sahteGoogle();
  const db = veritabaniKapisi({ getir: g.getir });
  assert.deepEqual(Object.keys(db).sort(), ["aktar", "belge", "kota", "kotaTazele", "oku", "say", "yazdir"]);
  await db.aktar({ ortam: "deneme", koleksiyon: "notlar", kayitlar: [{ id: "N-1" }] });
  assert.equal(g.istekler.some((i) => i.yontem === "DELETE" || JSON.stringify(i.govde ?? {}).includes('"delete"')), false);
});
