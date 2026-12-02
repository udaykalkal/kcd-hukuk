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

// ---- the NEXT daily check after a decision (2.20.1, part two) ----
import { ALTI_SAAT } from "./oranSahte.mjs";

const tufeSayfasi = (satirlar) => `<table><tr><th>Ay-Yıl</th><th>TÜFE (Yıllık % Değişim)</th></tr>${satirlar.map(([ay, b]) => `<tr><td>${ay}</td><td>${b}</td></tr>`).join("")}</table>`;
const kaynak = (sayfa) => async (adres) => (String(adres).includes("Tuketici+Fiyatlari") ? new Response(sayfa.html, { status: 200 }) : new Response("", { status: 404 }));
const tufeBekleyen = (govde) => govde.oneriler.filter((o) => o.tablo === "tufe-yillik" && !govde.reddedilenler.some((r) => r.anahtar === oneriAnahtari(o)) && !govde.islenenler.some((r) => r.anahtar === oneriAnahtari(o)));

for (const nasil of ["islendi", "reddet"]) {
  test(`2.20.1: after a decision (${nasil}) the next daily check brings the same published value back as nothing, a different value once as new`, async () => {
    const sayfa = { html: tufeSayfasi([["08-2026", "29,9"], ["09-2026", "30,5"], ["10-2026", "31,4"]]) };
    const k = kur(kaynak(sayfa)), a = k.yeni();
    const ilk = await a("otomatik-kontrol", "sahip");
    const bekleyen0 = tufeBekleyen(ilk.govde);
    assert.ok(bekleyen0.length >= 1, JSON.stringify(ilk.govde.oneriler));
    const p = bekleyen0[0];
    const r = nasil === "islendi" ? await a("islendi", "sahip", "POST", { anahtarlar: [oneriAnahtari(p)] }) : await a("reddet", "sahip", "POST", { anahtar: oneriAnahtari(p) });
    assert.equal(r.durum, 200);
    // the next day's check: the source still publishes the same figures
    k.saat.an += ALTI_SAAT + 1;
    const ikinci = await a("otomatik-kontrol", "sahip");
    assert.ok(ikinci.govde.oneriler.some((o) => oneriAnahtari(o) === oneriAnahtari(p)), "the check rebuilt its list, as it does");
    assert.deepEqual(tufeBekleyen(ikinci.govde).map(oneriAnahtari), bekleyen0.slice(1).map(oneriAnahtari), "the decided one stays gone");
    assert.equal(ikinci.govde.bekleyen, ilk.govde.bekleyen - 1);
    assert.equal((await a("otomatik-kontrol", "uye")).govde.bekleyen, ikinci.govde.bekleyen);
    // the source publishes ANOTHER value for the same day: a new proposal, once
    const gun = p.a;
    const ay = `${String(Number(gun.slice(5, 7)) - 1).padStart(2, "0")}-${gun.slice(0, 4)}`; // the page names the month BEFORE the day it is in force from
    sayfa.html = tufeSayfasi([["08-2026", "29,9"], ["09-2026", "30,5"], ["10-2026", "31,4"]].map(([m, b]) => [m, m === ay ? "33,3" : b]));
    k.saat.an += ALTI_SAAT + 1;
    const ucuncu = await a("otomatik-kontrol", "sahip");
    const yeni = tufeBekleyen(ucuncu.govde).filter((o) => o.b === 33.3);
    assert.equal(yeni.length, 1);
    assert.notEqual(oneriAnahtari(yeni[0]), oneriAnahtari(p));
  });
}
