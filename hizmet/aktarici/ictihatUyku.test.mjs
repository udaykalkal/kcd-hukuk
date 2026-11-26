// node --test hizmet/aktarici/ictihatUyku.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ictihatUyku } from "./ictihatUyku.mjs";

const VM = "projects/p/zones/z/instances/kcd-ictihat";
const cevap = (durum, govde = {}) => ({ status: durum, json: async () => govde });

function kur({ durum = "RUNNING", canli = cevap(200, { hazir: true }), vm = VM, canliHata = false, simdi = { t: 1_000_000 } } = {}) {
  const istekler = [];
  const getir = async (adres, init = {}) => {
    istekler.push({ adres, yontem: init.method ?? "GET", yetki: init.headers?.authorization });
    if (adres.includes("metadata.google.internal")) return cevap(200, { access_token: "T", expires_in: 3600 });
    if (adres.endsWith("/start") || adres.endsWith("/stop")) return cevap(200, {});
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

const durdurmalar = (istekler) => istekler.filter((i) => i.adres.endsWith("/stop")).length;

test("the heartbeat only reports: an off machine is NOT started by it", async () => {
  const { u, istekler } = kur({ durum: "TERMINATED" });
  assert.deepEqual(await u.uyan(arg), { durum: "kapali" });
  assert.equal(baslatmalar(istekler), 0);
  assert.equal(durdurmalar(istekler), 0);
});

test("durum maps every Compute Engine state", async () => {
  for (const [ce, ben] of [["TERMINATED", "kapali"], ["STOPPED", "kapali"], ["SUSPENDED", "kapali"], ["STOPPING", "kapaniyor"], ["SUSPENDING", "kapaniyor"], ["PROVISIONING", "baslatiliyor"], ["STAGING", "baslatiliyor"], ["REPAIRING", "bilinmiyor"]]) {
    assert.equal((await kur({ durum: ce }).u.durum(arg)).durum, ben, ce);
  }
  assert.equal((await kur().u.durum(arg)).durum, "hazir");
  assert.equal((await kur({ canli: cevap(200, { hazir: false }) }).u.durum(arg)).durum, "isiniyor");
  assert.equal((await kur({ canliHata: true }).u.durum(arg)).durum, "isiniyor");
  assert.equal((await kur().u.durum({})).durum, "isiniyor");
});

test("ac starts an off machine at most once a minute; a running one is left alone", async () => {
  const { u, istekler, simdi } = kur({ durum: "TERMINATED" });
  assert.deepEqual(await u.ac(arg), { durum: "baslatiliyor" });
  assert.deepEqual(await u.ac(arg), { durum: "baslatiliyor" });
  assert.equal(baslatmalar(istekler), 1);
  assert.equal(istekler.find((i) => i.adres.endsWith("/start")).yontem, "POST");
  simdi.t += 61_000;
  await u.ac(arg);
  assert.equal(baslatmalar(istekler), 2);
  const b = kur({ durum: "STOPPING" });
  assert.equal((await b.u.ac(arg)).durum, "kapaniyor");
  assert.equal(baslatmalar(b.istekler), 0);
  const c = kur();
  assert.equal((await c.u.ac(arg)).durum, "hazir");
  assert.equal(baslatmalar(c.istekler), 0);
});

test("durdur stops a running machine at most once a minute; an off one is left alone; nothing else is called", async () => {
  const { u, istekler, simdi } = kur();
  assert.deepEqual(await u.durdur(arg), { durum: "kapaniyor" });
  await u.durdur(arg);
  assert.equal(durdurmalar(istekler), 1);
  assert.equal(istekler.find((i) => i.adres.endsWith("/stop")).yontem, "POST");
  simdi.t += 61_000;
  await u.durdur(arg);
  assert.equal(durdurmalar(istekler), 2);
  const b = kur({ durum: "TERMINATED" });
  assert.equal((await b.u.durdur(arg)).durum, "kapali");
  assert.equal(durdurmalar(b.istekler), 0);
  assert.ok(istekler.every((i) => !/\/(delete|suspend|reset)$/.test(i.adres) && i.yontem !== "DELETE"));
});

test("no machine configured: unknown for every call, nothing is called", async () => {
  const { u, istekler } = kur({ vm: "" });
  for (const f of [u.durum, u.ac, u.durdur]) assert.deepEqual(await f(arg), { durum: "bilinmiyor" });
  assert.equal(istekler.length, 0);
});

test("Compute Engine failing: unknown", async () => {
  const getir = async (adres) => (adres.includes("metadata") ? cevap(500) : cevap(200, {}));
  const u = ictihatUyku({ getir, ortam: { KCD_ICTIHAT_VM: VM } });
  assert.deepEqual(await u.uyan(arg), { durum: "bilinmiyor" });
  assert.deepEqual(await u.durdur(arg), { durum: "bilinmiyor" });
});

test("safety: the file has no delete, trash, reset or DELETE call (stop is the only way off)", () => {
  const kod = readFileSync(new URL("./ictihatUyku.mjs", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").split("\n").filter((l) => !l.trim().startsWith("//")).join("\n");
  assert.ok(!/delete|trash|reset|DELETE/i.test(kod));
  const komutlar = [...kod.matchAll(/komut\("(\w+)"/g)].map((m) => m[1]).sort();
  assert.deepEqual(komutlar, ["start", "stop"]);
});

test("right after Aç the state stays 'baslatiliyor' even while Compute Engine still says TERMINATED (45 s), then tells the truth", async () => {
  const { u, simdi } = kur({ durum: "TERMINATED" });
  await u.ac(arg);
  assert.equal((await u.durum(arg)).durum, "baslatiliyor");
  simdi.t += 44_000;
  assert.equal((await u.durum(arg)).durum, "baslatiliyor");
  simdi.t += 2_000;
  assert.equal((await u.durum(arg)).durum, "kapali");
});

test("right after Kapat the state stays 'kapaniyor' even while Compute Engine still says RUNNING (45 s), then tells the truth", async () => {
  const { u, simdi } = kur({ durum: "RUNNING" });
  await u.durdur(arg);
  assert.equal((await u.durum(arg)).durum, "kapaniyor");
  simdi.t += 44_000;
  assert.equal((await u.durum(arg)).durum, "kapaniyor");
  simdi.t += 2_000;
  assert.equal((await u.durum(arg)).durum, "hazir");
});
