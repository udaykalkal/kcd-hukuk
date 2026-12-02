// node --test hizmet/aktarici/islendi.test.mjs
// 2.20.1 (contract C-oran): a proposal a person has DECIDED (approved, corrected and saved, or the table row entered by hand)
// is marked done for the office: POST oran/islendi { anahtarlar } (administrator). The status carries `islenenler`; the pending
// number counts neither them nor the rows that only fill past periods; the next daily check does not bring them back unless the
// source publishes another day or figure.
import test from "node:test";
import assert from "node:assert/strict";
import { oranDeposu } from "./oranDeposu.mjs";
import { kur } from "./oranSahte.mjs";
import { oneriAnahtari } from "./resmiOran.mjs";

const P1 = { tablo: "yasal-faiz", a: "2026-07-01", b: 37.5, kaynak: "TCMB" };
const P3 = { tablo: "tufe", a: "2026-10-01", b: 3150, kaynak: "TCMB EVDS" };
const ESKI = { tablo: "ticari-avans", a: "2023-01-01", b: 21.5, kaynak: "TCMB" };
const SON = { tablo: "ticari-avans", a: "2026-07-01", b: 39.75, kaynak: "TCMB" };
async function hazir(oneriler = [P1, P3, ESKI, SON]) {
  const k = kur(async () => new Response("", { status: 404 }));
  await oranDeposu(k.db, "deneme").yaz({ surum: 3, oneriler, sonKontrol: new Date(k.saat.an).toISOString(), yayinlar: {}, eksikKaynaklar: [] }, null);
  return k;
}
const islendi = (c, kim, govde) => c("islendi", kim, "POST", govde);

test("2.20.1: a decided proposal is stored for the office, leaves the pending number, and the other copy of the service sees it", async () => {
  const k = await hazir(), a = k.yeni(), b = k.yeni();
  const once = (await a("otomatik-kontrol", "uye")).govde.bekleyen;
  const r = await islendi(a, "sahip", { anahtarlar: [oneriAnahtari(P1)] });
  assert.equal(r.durum, 200);
  assert.deepEqual(r.govde.islenenler.map((x) => x.anahtar), [oneriAnahtari(P1)]);
  assert.deepEqual(Object.keys(r.govde.islenenler[0]).sort(), ["a", "anahtar", "b", "kim", "tablo", "tarih"]);
  assert.equal(r.govde.islenenler[0].kim, "sahip");
  assert.equal((await b("otomatik-kontrol", "uye")).govde.bekleyen, once - 1);
  assert.deepEqual((await b("durum", "sahip", "GET")).govde.islenenler.map((x) => x.anahtar), [oneriAnahtari(P1)]);
});

test("2.20.1: the pending number never counts the rows that only fill past periods (a member and the shell read the same number)", async () => {
  const k = await hazir(), a = k.yeni();
  // P1, P3 and SON wait; ESKI is a past period of ticari-avans (SON is in force) and is a group of its own
  const uye = await a("otomatik-kontrol", "uye");
  assert.equal(uye.govde.bekleyen, 3);
  assert.equal((await a("otomatik-kontrol", "sahip")).govde.bekleyen, 3);
  const ozet = (await a("durum", "uye", "GET")).govde.ozet.tablolar;
  assert.deepEqual(ozet.map((t) => t.ad).sort(), ["tufe", "ticari-avans", "yasal-faiz"].sort());
  assert.equal(ozet.find((t) => t.ad === "ticari-avans").bekleyen, 1);
});

test("2.20.1: a decided past-period row leaves its group too", async () => {
  const k = await hazir(), a = k.yeni();
  const once = (await a("durum", "sahip", "GET")).govde.gecmisDonemler;
  assert.equal(once[0].adet, 1);
  await islendi(a, "sahip", { anahtarlar: [oneriAnahtari(ESKI)] });
  assert.deepEqual((await a("durum", "sahip", "GET")).govde.gecmisDonemler, []);
});

test("2.20.1: the next check does not bring a decided proposal back; another figure for the same day is a new proposal", async () => {
  const k = await hazir([P1]), a = k.yeni();
  await islendi(a, "sahip", { anahtarlar: [oneriAnahtari(P1)] });
  const d = await a("durum", "sahip", "GET");
  assert.equal(d.govde.islenenler.length, 1);
  // the key is the proposal's own: a different figure is not covered
  assert.notEqual(oneriAnahtari(P1), oneriAnahtari({ ...P1, b: 38 }));
  // an unknown key is ignored (nothing is stored for a proposal that does not exist); the call is repeatable
  const yok = await islendi(a, "sahip", { anahtarlar: [oneriAnahtari({ ...P1, b: 99 }), oneriAnahtari(P1)] });
  assert.equal(yok.durum, 200);
  assert.equal(yok.govde.islenenler.length, 1);
});

test("2.20.1: only an administrator, signed in, by POST, with a list of keys", async () => {
  const k = await hazir(), a = k.yeni();
  const anahtarlar = [oneriAnahtari(P1)];
  assert.equal((await islendi(a, null, { anahtarlar })).durum, 401);
  assert.deepEqual([(await islendi(a, "uye", { anahtarlar })).durum, (await islendi(a, "uye", { anahtarlar })).govde.kod], [403, "yonetici_degil"]);
  assert.equal((await a("islendi", "sahip", "GET")).durum, 405);
  for (const govde of [{}, { anahtarlar: "x" }, { anahtarlar: [5] }, { anahtarlar: [] }, { anahtarlar: Array(201).fill("x") }]) {
    const y = await islendi(a, "sahip", govde);
    assert.deepEqual([y.durum, y.govde.kod], [400, "islendi_bilgisi"], JSON.stringify(govde));
  }
});
