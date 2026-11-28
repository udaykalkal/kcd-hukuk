// node --test hizmet/aktarici/veritabani.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { GUNLUK_YAZMA_SINIRI, alanlarYaz, degerOku, degerYaz, veritabaniKapisi } from "./veritabani.mjs";

/** A stand-in for Google: the identity server and Firestore. Records every request. */
function sahteGoogle({ kimlikVar = true, commitDurum = 200, kotaVar = null, kotaDurum = 200 } = {}) {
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
    return cevap(404, {});
  };
  return { getir, istekler };
}

const KAYIT = { id: "D-0001", konu: "Kira tespiti", tutar: 125050, kapali: false, muvekkiller: ["M-0001", "M-0002"], adres: { il: "İstanbul" }, bos: undefined };

/** One commit of `n` records, as the tab store sends them. */
const yazma = (db, n) => db.yazdir((kok) => Array.from({ length: n }, (_, i) => ({ update: { name: `${kok}/ortam/deneme/notlar/N-${i}`, fields: alanlarYaz({ metin: "x" }) } })));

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

test("yazma hizmetin kendi kimliğiyle gider ve günün sayacı aynı işlemde artar", async () => {
  const g = sahteGoogle();
  const db = veritabaniKapisi({ getir: g.getir, saat: () => new Date("2026-11-25T10:00:00Z") });
  const s = await yazma(db, 1);
  assert.deepEqual({ ok: s.ok, yazilan: s.yazilan, kalan: s.kalan }, { ok: true, yazilan: 1, kalan: GUNLUK_YAZMA_SINIRI - 2 });
  const c = g.istekler.find((i) => i.adres.endsWith(":commit"));
  assert.equal(c.yontem, "POST");
  assert.equal(c.yetki, "Bearer hizmet-jetonu");
  assert.equal(c.govde.writes.length, 2);
  assert.deepEqual(c.govde.writes[1].transform, { document: "projects/kcd-proje/databases/(default)/documents/kota/2026-11-25", fieldTransforms: [{ fieldPath: "yazilan", increment: { integerValue: "2" } }] });
});

test("günlük yazma sınırı aşılmaz; ertesi gün sayaç sıfırlanır", async () => {
  const g = sahteGoogle();
  let an = new Date("2026-11-25T10:00:00Z");
  const db = veritabaniKapisi({ getir: g.getir, saat: () => an, sinir: 6 });
  assert.equal((await yazma(db, 3)).ok, true);
  assert.deepEqual(await yazma(db, 3), { ok: false, kod: "gunluk_sinir", kalan: 2 });
  assert.equal(g.istekler.filter((i) => i.adres.endsWith(":commit")).length, 1);
  assert.deepEqual(db.kota(), { gun: "2026-11-25", yazilan: 4, kalan: 2, sinir: 6 });
  an = new Date("2026-11-26T00:00:01Z");
  assert.equal((await yazma(db, 3)).ok, true);
  assert.equal(db.kota().yazilan, 4);
});

test("yanıtı gelmeyen yazma da sayılır (yazılmış olabilir); Google'ın reddi adıyla döner", async () => {
  const red = sahteGoogle({ commitDurum: 403 });
  const db = veritabaniKapisi({ getir: red.getir, sinir: 10 });
  assert.deepEqual(await yazma(db, 1), { ok: false, kod: "db_yetki_yok", durum: 403 });
  assert.equal(db.kota().yazilan, 2);
  const kota = veritabaniKapisi({ getir: sahteGoogle({ commitDurum: 429 }).getir });
  assert.equal((await yazma(kota, 1)).kod, "db_kota");
});

test("günün sayacı veritabanında durur: hizmet yeniden başlasa da kota baştan başlamaz; sayaç okunamazsa yazılmaz", async () => {
  const onceki = sahteGoogle({ kotaVar: 17_990 });
  const db = veritabaniKapisi({ getir: onceki.getir, saat: () => new Date("2026-11-25T10:00:00Z") });
  assert.deepEqual(await yazma(db, 10), { ok: false, kod: "gunluk_sinir", kalan: 10 });
  assert.equal(onceki.istekler.some((i) => i.adres.endsWith(":commit")), false);
  assert.equal((await db.kotaTazele()).yazilan, 17_990);
  const okunmuyor = veritabaniKapisi({ getir: sahteGoogle({ kotaVar: 5, kotaDurum: 500 }).getir });
  assert.deepEqual(await yazma(okunmuyor, 10), { ok: false, kod: "db_hata" });
});

test("Google Cloud dışında (geliştiricinin bilgisayarı) veritabanı yok denir, hata fırlatılmaz", async () => {
  const db = veritabaniKapisi({ getir: sahteGoogle({ kimlikVar: false }).getir });
  assert.deepEqual(await yazma(db, 1), { ok: false, kod: "db_yok" });
});

test("GÜVENLİK: veritabanı kapısında silme yoktur", async () => {
  const kaynak = readFileSync(fileURLToPath(new URL("./veritabani.mjs", import.meta.url)), "utf8");
  // no DELETE request, no delete write, no batch delete: nothing is ever removed
  assert.equal(/method:\s*["']DELETE["']/i.test(kaynak), false);
  assert.equal(/\bdelete\s*:/.test(kaynak), false);
  assert.equal(/:batchDelete|deleteDocument/i.test(kaynak), false);
  const g = sahteGoogle();
  const db = veritabaniKapisi({ getir: g.getir });
  assert.deepEqual(Object.keys(db).sort(), ["belge", "kota", "kotaTazele", "yazdir"]);
  await yazma(db, 1);
  assert.equal(g.istekler.some((i) => i.yontem === "DELETE" || JSON.stringify(i.govde ?? {}).includes('"delete"')), false);
});
