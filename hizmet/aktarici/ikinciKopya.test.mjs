// node --test hizmet/aktarici/ikinciKopya.test.mjs
// 19-S-06: the second copy of a backup outside Drive. OFF by default (an empty setting: nothing leaves); create-only; the copy is compared
// with what was sent; a failing bucket never fails the Drive backup. Runs on fakes: no bucket, no credential, no network.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { firestoreSahte } from "./firestoreSahte.mjs";
import { tabloDeposu } from "./tabloDeposu.mjs";
import { veritabaniKapisi } from "./veritabani.mjs";
import { YEDEK_KLASORU, driveSahte } from "./driveSahte.mjs";
import { yedekDrive, yedekHizmeti } from "./yedek.mjs";
import { ikinciKopyaKur, kovaIstegiDenetle } from "./ikinciKopya.mjs";

const AN = new Date("2026-12-01T07:00:00Z");
const BAG = "baglantiDosyasi01";
const sek = (id, ad, h) => ({ sekmeId: id, ad, sira: id, satir: 1000, sutun: 26, hucre: h, yapi: { donuk: 1, korumalar: [], dogrulama: {}, bicim: {}, meta: {} } });
const KITAP = { ad: "Büro ayarları", locale: "tr_TR", saatDilimi: "Europe/Istanbul", meta: {}, sekmeler: [sek(11, "EKİP", [["AD", "E-POSTA"], ["Ayşe", "ayse@example.test"]]), sek(12, "KLASÖRLER", [["ROL", "BÜRO", "KLASÖR ID", "AD", "YAZMA"], ["yedekler", "KCD", YEDEK_KLASORU, "YEDEK", "VAR"]]), sek(13, "NUMARALAR", [["TÜR", "TAVAN"], ["D", 10]])] };
const md5 = (b) => createHash("md5").update(b).digest("base64");

/** A fake bucket: records every call that reaches the storage host; `davran` decides what it answers to an upload. */
function kovaSahte({ davran = null } = {}) {
  const cagrilar = [];
  const nesneler = new Map();
  const getir = async (adres, init = {}) => {
    const a = String(adres);
    if (a.startsWith("http://metadata.google.internal/")) return new Response(JSON.stringify({ access_token: "hizmet-jetonu" }));
    cagrilar.push({ adres: a, yontem: init.method ?? "GET", yetki: init.headers?.authorization, govde: init.body });
    if (davran) return davran(a, init, nesneler);
    const u = new URL(a);
    const ad = u.searchParams.get("name");
    if (nesneler.has(ad)) return new Response("{}", { status: 412 });
    nesneler.set(ad, init.body);
    return new Response(JSON.stringify({ name: ad, size: String(init.body.length), md5Hash: md5(init.body) }));
  };
  return { getir, cagrilar, nesneler };
}

async function kur({ kova = "kcd-yedek-belcika", bucket = kovaSahte() } = {}) {
  const f = firestoreSahte();
  const depo = tabloDeposu({ kapi: veritabaniKapisi({ getir: f.getir, saat: () => AN }), saat: () => AN, canliAcik: () => true });
  assert.equal((await depo.dosyaYaz("deneme", BAG, "t", KITAP)).ok, true);
  const drive = driveSahte();
  let ayar = kova;
  const ikinci = ikinciKopyaKur({ getir: bucket.getir, kova: () => ayar, saat: () => AN });
  const hizmet = yedekHizmeti({ depo, drive: yedekDrive({ iste: drive.iste, bekle: async () => {} }), klasor: async () => YEDEK_KLASORU, baglanti: () => BAG, surum: "test", saat: () => AN, ikinci });
  return { hizmet, drive, bucket, depo, ayarla: (v) => { ayar = v; } };
}
const sonDosya = (o) => [...o.drive.dosyalar.values()].at(-1);

test("19-S-06: OFF by default: with an empty or missing setting nothing leaves, and the backup answer has today's shape", async () => {
  for (const bos of ["", null, "   "]) {
    const o = await kur({ kova: bos });
    const r = await o.hizmet.al("deneme", { kim: "ayse@example.test" });
    assert.equal(r.ok, true, JSON.stringify(r));
    assert.equal("ikinciKopya" in r.son, false);
    assert.deepEqual(o.bucket.cagrilar, []);
  }
});

test("19-S-06: ON: after the Drive backup is proved, the same zip is written to the bucket under the same name and compared with what was sent", async () => {
  const o = await kur();
  const r = await o.hizmet.al("deneme", { kim: "ayse@example.test" });
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(r.son.durum, "tamam");
  assert.deepEqual([r.son.ikinciKopya.durum, r.son.ikinciKopya.ad, r.son.ikinciKopya.ileti], ["tamam", r.son.ad, undefined]);
  assert.equal(o.bucket.cagrilar.length, 1);
  const c = o.bucket.cagrilar[0];
  assert.equal(c.yontem, "POST");
  assert.equal(c.adres, `https://storage.googleapis.com/upload/storage/v1/b/kcd-yedek-belcika/o?uploadType=media&name=${encodeURIComponent(r.son.ad)}&ifGenerationMatch=0`);
  assert.equal(c.yetki, "Bearer hizmet-jetonu", "the service's own identity, no key of any kind");
  // the very bytes of the Drive copy
  assert.deepEqual(Buffer.from(c.govde), Buffer.from(sonDosya(o).icerik));
  assert.deepEqual(Buffer.from(o.bucket.nesneler.get(r.son.ad)), Buffer.from(sonDosya(o).icerik));
});

test("19-S-06: a failing bucket never fails or changes the Drive backup; the card is told 'ikinci kopya alınamadı'", async () => {
  const durumlar = [
    ["a refusal of the identity", () => new Response("{}", { status: 403 }), "yetki"],
    ["a server error", () => new Response("{}", { status: 500 }), "kova_hata"],
    ["an object of that name already there", () => new Response("{}", { status: 412 }), "zaten_var"],
    ["a lost connection", () => { throw new Error("ag"); }, "baglanti"],
    ["a stored copy that is not the zip sent (wrong size)", (a, init) => new Response(JSON.stringify({ size: "1", md5Hash: md5(init.body) })), "karsilastirma"],
    ["a stored copy that is not the zip sent (wrong checksum)", (a, init) => new Response(JSON.stringify({ size: String(init.body.length), md5Hash: md5(Buffer.from("başka")) })), "karsilastirma"],
    ["an answer that cannot be read", () => new Response("bozuk"), "karsilastirma"],
  ];
  for (const [ad, davran, neden] of durumlar) {
    const o = await kur({ bucket: kovaSahte({ davran }) });
    const r = await o.hizmet.al("deneme", { kim: "ayse@example.test" });
    assert.equal(r.ok, true, ad);
    assert.equal(r.son.durum, "tamam", ad);
    assert.deepEqual([r.son.ikinciKopya.durum, r.son.ikinciKopya.ileti, r.son.ikinciKopya.neden], ["alinamadi", "ikinci kopya alınamadı", neden], ad);
    // the Drive copy is whole and can be listed and opened as ever
    assert.equal((await o.hizmet.liste("deneme")).yedekler.length, 1, ad);
    assert.equal((await o.hizmet.durum("deneme")).sonBasarili.ikinciKopya.durum, "alinamadi", ad);
  }
});

test("19-S-06: a Drive backup that could not be proved is not copied on; a bad bucket name sends nothing", async () => {
  const o = await kur();
  // the Drive copy is damaged on its way: its read-back differs
  const asil = o.drive.iste;
  const bozuk = yedekHizmeti({ depo: o.depo, drive: yedekDrive({ iste: async (a, i = {}) => { const y = await asil(a, i); return String(a).includes("alt=media") ? new Response(Buffer.from("bozuk zip")) : y; }, bekle: async () => {} }), klasor: async () => YEDEK_KLASORU, baglanti: () => BAG, surum: "test", saat: () => AN, ikinci: ikinciKopyaKur({ getir: o.bucket.getir, kova: () => "kcd-yedek-belcika" }) });
  const r = await bozuk.al("deneme", { kim: "ayse@example.test" });
  assert.equal(r.ok, false);
  assert.deepEqual(o.bucket.cagrilar, []);
  for (const kotu of ["A", "büyük-harf", "a/b", "../x", "x".repeat(70), "-baslangic-"]) {
    const p = await kur({ kova: kotu });
    const g = await p.hizmet.al("deneme", { kim: "ayse@example.test" });
    assert.equal(g.son.ikinciKopya.neden, "kova_adi", kotu);
    assert.deepEqual(p.bucket.cagrilar, [], kotu);
  }
});

test("19-S-06: create-only: the one request that may leave is 'create this object if it does not exist'; delete, overwrite, copy, listing and other buckets are refused", () => {
  const iyi = "https://storage.googleapis.com/upload/storage/v1/b/kcd-yedek-belcika/o?uploadType=media&name=yedek.zip&ifGenerationMatch=0";
  assert.deepEqual(kovaIstegiDenetle(iyi, { method: "POST" }, "kcd-yedek-belcika"), { ok: true });
  const kotu = [
    [iyi, { method: "DELETE" }],
    [iyi, { method: "PUT" }],
    [iyi, { method: "PATCH" }],
    [iyi, { method: "GET" }],
    [iyi, {}],
    [iyi.replace("&ifGenerationMatch=0", ""), { method: "POST" }], // could overwrite
    [iyi.replace("ifGenerationMatch=0", "ifGenerationMatch=5"), { method: "POST" }],
    [iyi.replace("uploadType=media", "uploadType=resumable"), { method: "POST" }],
    [iyi + "&predefinedAcl=publicRead", { method: "POST" }],
    [iyi.replace("kcd-yedek-belcika", "baska-kova"), { method: "POST" }],
    [iyi.replace("/upload/storage/v1/b/", "/storage/v1/b/"), { method: "POST" }],
    ["https://storage.googleapis.com/storage/v1/b/kcd-yedek-belcika/o/yedek.zip", { method: "DELETE" }],
    ["https://storage.googleapis.com/storage/v1/b/kcd-yedek-belcika/o/yedek.zip/rewriteTo/b/x/o/y", { method: "POST" }],
    ["https://storage.googleapis.com/storage/v1/b/kcd-yedek-belcika/o/yedek.zip/compose", { method: "POST" }],
    ["https://storage.googleapis.com.kotu.example/upload/storage/v1/b/kcd-yedek-belcika/o?uploadType=media&name=a&ifGenerationMatch=0", { method: "POST" }],
    ["https://x@storage.googleapis.com/upload/storage/v1/b/kcd-yedek-belcika/o?uploadType=media&name=a&ifGenerationMatch=0", { method: "POST" }],
    [iyi.replace("name=yedek.zip", "name=../yedek.zip"), { method: "POST" }],
    ["bu bir adres değil", { method: "POST" }],
  ];
  for (const [adres, init] of kotu) assert.deepEqual(kovaIstegiDenetle(adres, init, "kcd-yedek-belcika"), { ok: false, kod: "kova_yasak" }, `${init.method} ${adres}`);
  // and the file itself holds no way to remove or overwrite
  const kaynak = readFileSync(fileURLToPath(new URL("./ikinciKopya.mjs", import.meta.url)), "utf8").replace(/\/\/.*$/gm, "");
  assert.equal(/["']DELETE["']|["']PUT["']|["']PATCH["']|\.delete\(|rewriteTo|compose|\/storage\/v1\/b\/[^"'`]*\/o\/\$/i.test(kaynak), false);
  assert.equal((kaynak.match(/method:\s*["'](\w+)["']/g) ?? []).join(",").replace(/\s+/g, " "), 'method: "POST"');
});

test("19-S-06: every request of a run, whatever happens, is the create-only upload", async () => {
  const o = await kur();
  for (let i = 0; i < 2; i++) await o.hizmet.al("deneme", { kim: "ayse@example.test" });
  assert.ok(o.bucket.cagrilar.length >= 1);
  for (const c of o.bucket.cagrilar) assert.deepEqual(kovaIstegiDenetle(c.adres, { method: c.yontem }, "kcd-yedek-belcika"), { ok: true });
});
