// node --test hizmet/aktarici/otomatikKontrol.test.mjs
// 20-S-01 (contract C-oran): POST /aktarici/oran/otomatik-kontrol. Any signed-in member may ask; a check that ran in the last six
// hours is not repeated; two sessions (or two copies of the service) at the same moment make one check; a failed source does not
// start a loop of retries. Costs nothing: no timer, only the relay's fixed .gov.tr sources.
import test from "node:test";
import assert from "node:assert/strict";
import { ALTI_SAAT, kur } from "./oranSahte.mjs";

const bos = async () => new Response("", { status: 404 });
const asgari = (giden) => giden.filter((a) => a.startsWith("https://www.csgb.gov.tr/poco-pages/asgari-ucret"));

test("20-S-01: two sessions at the same moment make one check; a member gets only the counts", async () => {
  const k = kur(bos), a = k.yeni();
  const [x, y] = await Promise.all([a("otomatik-kontrol", "uye"), a("otomatik-kontrol", "uye2")]);
  assert.equal(asgari(k.giden).length, 1, "one pass over the sources");
  for (const r of [x, y]) {
    assert.equal(r.durum, 200);
    assert.deepEqual(Object.keys(r.govde).sort(), ["bekleyen", "sonKontrol"]);
    assert.equal(typeof r.govde.bekleyen, "number");
  }
});

test("20-S-01: two copies of the service race on the stored claim (version precondition): one check", async () => {
  const k = kur(bos), a = k.yeni(), b = k.yeni();
  await Promise.all([a("otomatik-kontrol", "uye"), b("otomatik-kontrol", "uye")]);
  assert.equal(asgari(k.giden).length, 1);
  // and the loser, asking again, still does not check: the winner's claim is in the store
  await b("otomatik-kontrol", "uye");
  assert.equal(asgari(k.giden).length, 1);
});

test("20-S-01: nothing is repeated inside six hours; after six hours the next ask checks again", async () => {
  const k = kur(bos), a = k.yeni();
  await a("otomatik-kontrol", "uye");
  k.saat.an += ALTI_SAAT - 60_000;
  await a("otomatik-kontrol", "uye");
  assert.equal(asgari(k.giden).length, 1);
  k.saat.an += 120_000;
  await a("otomatik-kontrol", "uye");
  assert.equal(asgari(k.giden).length, 2);
});

test("20-S-01: a failed source keeps the lock (retry later, never a loop); a failing store of the claim does not check at all", async () => {
  const k = kur(async () => { throw Error("ag yok"); }), a = k.yeni();
  const r = await a("otomatik-kontrol", "uye");
  assert.equal(r.durum, 200);
  const once = k.giden.length;
  assert.ok(once > 0);
  for (let i = 0; i < 5; i++) await a("otomatik-kontrol", "uye");
  assert.equal(k.giden.length, once, "no retry loop");
  k.saat.an += ALTI_SAAT + 1;
  await a("otomatik-kontrol", "uye");
  assert.ok(k.giden.length > once, "retried later");
});

test("20-S-01: the administrator gets the full status; the route takes no parameter, reads no body and asks only .gov.tr", async () => {
  const k = kur(bos), a = k.yeni();
  const r = await a("otomatik-kontrol", "sahip");
  assert.equal(r.durum, 200);
  assert.equal(r.govde.acik, true);
  assert.ok(Array.isArray(r.govde.oneriler) && "bekleyen" in r.govde && "sonKontrol" in r.govde);
  assert.equal(k.saat.govdeOkundu, false, "the body is never read");
  assert.ok(k.giden.length > 0);
  for (const g of k.giden) assert.ok(new URL(g).hostname.endsWith(".gov.tr"), g);
});

test("20-S-01: sign-in is needed and only POST is allowed", async () => {
  const k = kur(bos), a = k.yeni();
  assert.equal((await a("otomatik-kontrol", null)).durum, 401);
  assert.equal((await a("otomatik-kontrol", "uye", "GET")).durum, 405);
  assert.equal(k.giden.length, 0);
});
