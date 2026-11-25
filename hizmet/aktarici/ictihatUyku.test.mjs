// node --test hizmet/aktarici/ictihatUyku.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { ictihatUyku } from "./ictihatUyku.mjs";

const VM = "projects/p/zones/z/instances/kcd-ictihat";
const cevap = (durum, govde = {}) => ({ status: durum, json: async () => govde });

function kur({ durum = "RUNNING", canli = cevap(200, { hazir: true }), vm = VM, canliHata = false, simdi = { t: 1_000_000 } } = {}) {
  const istekler = [];
  const getir = async (adres, init = {}) => {
    istekler.push({ adres, yontem: init.method ?? "GET", yetki: init.headers?.authorization });
    if (adres.includes("metadata.google.internal")) return cevap(200, { access_token: "T", expires_in: 3600 });
    if (adres.endsWith("/start")) return cevap(200, {});
    if (adres.endsWith("/canli")) {
      if (canliHata) throw new Error("kapali");
      return canli;
    }
    return cevap(200, { status: durum });
  };
  const u = ictihatUyku({ getir, saat: () => simdi.t, ortam: vm ? { KCD_ICTIHAT_VM: vm } : {} });
  return { u, istekler, simdi };
}
const arg = { taban: "http://vm:8765", anahtar: "k" };
const baslatmalar = (istekler) => istekler.filter((i) => i.adres.endsWith("/start")).length;

test("no machine configured: unknown, nothing is called", async () => {
  const { u, istekler } = kur({ vm: "" });
  assert.deepEqual(await u.uyan(arg), { durum: "bilinmiyor" });
  assert.equal(istekler.length, 0);
});

test("an off machine is started at most once a minute and answered as starting", async () => {
  const { u, istekler, simdi } = kur({ durum: "TERMINATED" });
  assert.deepEqual(await u.uyan(arg), { durum: "baslatiliyor" });
  assert.deepEqual(await u.uyan(arg), { durum: "baslatiliyor" });
  assert.equal(baslatmalar(istekler), 1);
  simdi.t += 61_000;
  await u.uyan(arg);
  assert.equal(baslatmalar(istekler), 2);
  assert.equal(istekler.find((i) => i.adres.endsWith("/start")).yontem, "POST");
});

test("a stopped machine is started; a stopping one is only waited for", async () => {
  const a = kur({ durum: "STOPPED" });
  assert.equal((await a.u.uyan(arg)).durum, "baslatiliyor");
  assert.equal(baslatmalar(a.istekler), 1);
  const b = kur({ durum: "STOPPING" });
  assert.equal((await b.u.uyan(arg)).durum, "baslatiliyor");
  assert.equal(baslatmalar(b.istekler), 0);
});

test("a running machine: its clock is bumped; ready or warming by its own answer", async () => {
  const a = kur();
  assert.deepEqual(await a.u.uyan(arg), { durum: "hazir" });
  const c = a.istekler.find((i) => i.adres === "http://vm:8765/canli");
  assert.equal(c.yontem, "POST");
  assert.equal(c.yetki, "Bearer k");
  assert.deepEqual(await kur({ canli: cevap(200, { hazir: false }) }).u.uyan(arg), { durum: "isiniyor" });
  assert.deepEqual(await kur({ canli: cevap(502) }).u.uyan(arg), { durum: "isiniyor" });
  assert.deepEqual(await kur({ canliHata: true }).u.uyan(arg), { durum: "isiniyor" });
});

test("Compute Engine failing: unknown; the relay never calls stop or delete", async () => {
  const getir = async (adres) => (adres.includes("metadata") ? cevap(500) : cevap(200, {}));
  const u = ictihatUyku({ getir, ortam: { KCD_ICTIHAT_VM: VM } });
  assert.deepEqual(await u.uyan(arg), { durum: "bilinmiyor" });
  const { u: v, istekler } = kur({ durum: "TERMINATED" });
  await v.uyan(arg);
  assert.ok(istekler.every((i) => !/\/(stop|delete|suspend|reset)$/.test(i.adres) && i.yontem !== "DELETE"));
});
