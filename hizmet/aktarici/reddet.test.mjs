// node --test hizmet/aktarici/reddet.test.mjs
// 20-S-03 (contract C-oran): a rejection belongs to the office. POST oran/reddet { anahtar, neden? } and oran/red-geri-al { anahtar }
// (administrator); the status carries `reddedilenler` (who, when, why). A different day or figure is a new proposal.
import test from "node:test";
import assert from "node:assert/strict";
import { oranDeposu } from "./oranDeposu.mjs";
import { kur } from "./oranSahte.mjs";
import { oneriAnahtari } from "./resmiOran.mjs";

const P1 = { tablo: "yasal-faiz", a: "2026-07-01", b: 37.5, kaynak: "TCMB" };
const P2 = { tablo: "yasal-faiz", a: "2026-07-01", b: 38, kaynak: "TCMB" };
const P3 = { tablo: "tufe", a: "2026-10-01", b: 3150, kaynak: "TCMB EVDS" };
async function hazir(oneriler = [P1, P3]) {
  const k = kur(async () => new Response("", { status: 404 }));
  await oranDeposu(k.db, "deneme").yaz({ surum: 3, oneriler, sonKontrol: new Date(k.saat.an).toISOString(), yayinlar: {}, eksikKaynaklar: [] }, null);
  return k;
}
const reddet = (c, kim, govde) => c("reddet", kim, "POST", govde);

test("20-S-03: an administrator's rejection is stored for the office: another session and another copy of the service see it, with who, when, why", async () => {
  const k = await hazir(), a = k.yeni(), b = k.yeni();
  const r = await reddet(a, "sahip", { anahtar: oneriAnahtari(P1), neden: "Yanlış dönem" });
  assert.equal(r.durum, 200);
  assert.equal(r.govde.reddedilenler.length, 1);
  assert.deepEqual(Object.keys(r.govde.reddedilenler[0]).sort(), ["a", "anahtar", "b", "kaynak", "kim", "neden", "tablo", "tarih"]);
  assert.equal(r.govde.reddedilenler[0].kim, "sahip");
  assert.equal(r.govde.reddedilenler[0].neden, "Yanlış dönem");
  assert.match(r.govde.reddedilenler[0].tarih, /^\d{4}-\d{2}-\d{2}T/);
  // the other copy reads it from the store; the other session of the same copy sees it too
  const d = await b("durum", "sahip", "GET");
  assert.deepEqual(d.govde.reddedilenler.map((x) => x.anahtar), [oneriAnahtari(P1)]);
  assert.deepEqual((await a("durum", "sahip", "GET")).govde.reddedilenler.map((x) => x.anahtar), [oneriAnahtari(P1)]);
});

test("20-S-03: undo works; the rejected proposal is counted again", async () => {
  const k = await hazir(), a = k.yeni();
  await reddet(a, "sahip", { anahtar: oneriAnahtari(P1) });
  assert.equal((await a("otomatik-kontrol", "uye")).govde.bekleyen, 1, "rejected ones are not pending");
  const g = await a("red-geri-al", "sahip", "POST", { anahtar: oneriAnahtari(P1) });
  assert.equal(g.durum, 200);
  assert.deepEqual(g.govde.reddedilenler, []);
  assert.equal((await a("otomatik-kontrol", "uye")).govde.bekleyen, 2);
  const yok = await a("red-geri-al", "sahip", "POST", { anahtar: oneriAnahtari(P1) });
  assert.deepEqual([yok.durum, yok.govde.kod], [404, "red_yok"]);
});

test("20-S-03: another day or another figure for the same table is a new proposal", async () => {
  const k = await hazir([P1, P2]), a = k.yeni();
  await reddet(a, "sahip", { anahtar: oneriAnahtari(P1) });
  const d = await a("durum", "sahip", "GET");
  assert.equal(d.govde.reddedilenler.length, 1);
  const bekleyen = d.govde.oneriler.filter((o) => !d.govde.reddedilenler.some((r) => r.anahtar === oneriAnahtari(o)));
  assert.deepEqual(bekleyen.map((o) => o.b), [38]);
  // a key that no proposal has cannot be rejected (a rejection is always of a real proposal)
  const yok = await reddet(a, "sahip", { anahtar: oneriAnahtari({ ...P1, b: 99 }) });
  assert.deepEqual([yok.durum, yok.govde.kod], [404, "oneri_yok"]);
});

test("20-S-03: members cannot reject or undo; sign-in and POST are needed; the body is checked", async () => {
  const k = await hazir(), a = k.yeni();
  const anahtar = oneriAnahtari(P1);
  assert.equal((await reddet(a, null, { anahtar })).durum, 401);
  const uye = await reddet(a, "uye", { anahtar });
  assert.deepEqual([uye.durum, uye.govde.kod], [403, "yonetici_degil"]);
  assert.equal((await a("red-geri-al", "uye", "POST", { anahtar })).durum, 403);
  assert.equal((await a("reddet", "sahip", "GET")).durum, 405);
  for (const govde of [{}, { anahtar: 5 }, { anahtar: "" }, { anahtar, neden: "x".repeat(501) }, { anahtar, neden: 7 }, "{kirik"]) {
    const y = await reddet(a, "sahip", govde);
    assert.deepEqual([y.durum, y.govde.kod], [400, "red_bilgisi"], JSON.stringify(govde));
  }
  assert.deepEqual((await a("durum", "sahip", "GET")).govde.reddedilenler, []);
});

test("20-S-03: a member's summary and the status of a member never show who rejected what", async () => {
  const k = await hazir(), a = k.yeni();
  await reddet(a, "sahip", { anahtar: oneriAnahtari(P1), neden: "gizli neden" });
  const d = await a("durum", "uye", "GET");
  assert.equal(JSON.stringify(d.govde).includes("gizli neden"), false);
  assert.deepEqual(d.govde.ozet.tablolar, [{ ad: "tufe", bekleyen: 1 }]);
});
