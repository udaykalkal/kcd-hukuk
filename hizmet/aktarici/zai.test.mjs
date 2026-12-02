// 2.20.1: a second key of another provider (Z.AI beside NVIDIA). The shapes of Z.AI's answers below are DOCUMENTED (docs.z.ai, "Error Codes" and the
// pricing page), not observed with a real key; nobody here has one. Z.AI documents no model-list call, so its key is never tried with a request.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { aktariciKur, oturumImzala, uyumluAkis, uyumluCagir } from "./aktarici.mjs";
import { SAGLAYICILAR, tabani } from "./modelAdaptor.mjs";
import { denemeler, rolleriCoz } from "./roller.mjs";

const SIR = "deneme-sirri";
const cerez = (e) => ({ cookie: `kcd_o=${oturumImzala(SIR, e, Date.now() + 60_000)}` });
const Z = "0123456789abcdef0123456789abcdef.AbCdEfGhIjKlMnOp";
const N = "nvapi-deneme-anahtari-000000002-WXYZ";
const ZTABAN = "https://api.z.ai/api/paas/v4";

async function kur() {
  const disari = [];
  const veri = mkdtempSync(join(tmpdir(), "zai-"));
  writeFileSync(join(veri, "ayar.json"), JSON.stringify({ oturumSirri: SIR, dbCanli: true, istemciId: "i", istemciSirri: "s", yoneticiler: ["sahip@example.test"] }));
  writeFileSync(join(veri, "jeton.json"), JSON.stringify({ yenileme: "r" }));
  const getir = async (adres, init = {}) => {
    disari.push({ adres: String(adres), govde: init.body ? JSON.parse(init.body) : null, yetki: init.headers?.authorization });
    if (String(adres) === "https://integrate.api.nvidia.com/v1/models") return new Response(JSON.stringify({ data: [{ id: "a-model" }] }));
    if (String(adres).startsWith(ZTABAN)) return new Response(JSON.stringify({ model: "glm-4.7-flash", choices: [{ message: { content: "Yanıt" }, finish_reason: "stop" }] }));
    return new Response("{}");
  };
  const { sunucu } = aktariciKur({ veri, sayfa: join(veri, "yok.html"), port: 0, getir, cozucu: async () => [{ address: "93.184.216.34", family: 4 }], model: async () => { throw { kod: "ulasilamadi" }; } });
  await new Promise((r) => sunucu.listen(0, "127.0.0.1", r));
  const taban = `http://127.0.0.1:${sunucu.address().port}`;
  const ist = (yol, yontem, govde) => fetch(taban + yol, { method: yontem, headers: { ...cerez("sahip@example.test"), origin: "http://localhost:0", "content-type": "application/json" }, ...(govde ? { body: JSON.stringify(govde) } : {}) });
  return { ist, disari, kapat: () => new Promise((r) => sunucu.close(r)) };
}

test("Z.AI is a known provider at exactly its documented address", () => {
  assert.equal(SAGLAYICILAR.zai?.taban, ZTABAN);
  assert.equal(tabani({ saglayici: "zai", ekle: true }), ZTABAN);
});

test("a Z.AI key beside an NVIDIA key: both listed, each with its own state, removing one leaves the other; no request is ever made to Z.AI to try the key", async () => {
  const s = await kur();
  assert.equal((await s.ist("/aktarici/anahtar?kapsam=ofis", "PUT", { anahtar: N, ekle: true })).status, 200);
  const z = await s.ist("/aktarici/anahtar?kapsam=ofis", "PUT", { anahtar: Z, saglayici: "zai", ad: "Z.AI", ekle: true });
  assert.equal(z.status, 200);
  const zid = (await z.json()).id;
  const g = await (await s.ist("/aktarici/anahtar", "GET")).json();
  assert.deepEqual(g.ofisListe.map((k) => k.saglayici).sort(), ["nvidia", "zai"]);
  assert.equal(g.ofisListe.find((k) => k.saglayici === "nvidia").saglik.durum, "calisiyor");
  assert.equal(g.ofisListe.find((k) => k.saglayici === "zai").saglik, null);
  assert.ok(g.saglayicilar.some((p) => p.id === "zai"));
  assert.equal(s.disari.some((c) => c.adres.startsWith(ZTABAN)), false);
  assert.equal((await s.ist(`/aktarici/anahtar?kapsam=ofis&id=${zid}`, "DELETE")).status, 200);
  const g2 = await (await s.ist("/aktarici/anahtar", "GET")).json();
  assert.deepEqual(g2.ofisListe.map((k) => [k.saglayici, k.saglik?.durum]), [["nvidia", "calisiyor"]]);
  await s.kapat();
});

test("'Dene' tries a key with the free list only; a provider with none says it could not be tried; no question is sent", async () => {
  const s = await kur();
  const n = await (await s.ist("/aktarici/anahtar?kapsam=ofis", "PUT", { anahtar: N, ekle: true })).json();
  const z = await (await s.ist("/aktarici/anahtar?kapsam=ofis", "PUT", { anahtar: Z, saglayici: "zai", ekle: true })).json();
  s.disari.length = 0;
  assert.deepEqual(await (await s.ist("/aktarici/anahtar/dene", "POST", { anahtar: `ofis:${z.id}`, ucretsiz: true })).json(), { denenemedi: true });
  assert.deepEqual(await (await s.ist("/aktarici/anahtar/dene", "POST", { anahtar: `ofis:${n.id}`, ucretsiz: true })).json(), { calisiyor: true, model: "" });
  assert.deepEqual(s.disari.map((c) => c.adres), ["https://integrate.api.nvidia.com/v1/models"]);
  await s.kapat();
});

test("Z.AI's models come from the program's documented list, the free ones named; nothing is asked of Z.AI", async () => {
  const s = await kur();
  const z = await (await s.ist("/aktarici/anahtar?kapsam=ofis", "PUT", { anahtar: Z, saglayici: "zai", ekle: true })).json();
  s.disari.length = 0;
  const m = await (await s.ist("/aktarici/anahtar/modeller", "GET")).json();
  const grup = m.gruplar.find((x) => x.anahtar === `ofis:${z.id}`);
  assert.ok(grup.modeller.includes("glm-4.7-flash") && grup.modeller.includes("glm-5.4"));
  assert.deepEqual(grup.ucretsiz.sort(), ["glm-4.5-flash", "glm-4.7-flash"]);
  assert.equal(s.disari.some((c) => c.adres.startsWith(ZTABAN)), false);
  await s.kapat();
});

test("a question to a Z.AI model goes to its address with its key and without an effort field", async () => {
  const s = await kur();
  await s.ist("/aktarici/anahtar?kapsam=ofis", "PUT", { anahtar: N, ekle: true });
  const z = await (await s.ist("/aktarici/anahtar?kapsam=ofis", "PUT", { anahtar: Z, saglayici: "zai", ekle: true })).json();
  s.disari.length = 0;
  const y = await s.ist("/aktarici/model", "POST", { istem: "Soru", anahtar: `ofis:${z.id}`, model: "glm-4.7-flash" });
  assert.equal(y.status, 200);
  assert.deepEqual(s.disari.map((c) => [c.adres, c.yetki]), [[`${ZTABAN}/chat/completions`, `Bearer ${Z}`]]);
  assert.equal("reasoning_effort" in s.disari[0].govde, false);
  await s.kapat();
});

test("a role's candidates go to the provider that owns the model, with that provider's key, across providers", () => {
  const rol = rolleriCoz(JSON.stringify({ roller: [{ id: "hizli", ad: "Hızlı", varsayilanEfor: "ise_gore", adaylar: [{ saglayici: "zai", model: "glm-4.7-flash", ucretli: false }, { saglayici: "nvidia", model: "a-model" }] }] }))[0];
  assert.deepEqual(rol.adaylar.map((a) => a.saglayici), ["zai", "nvidia"]);
  const anahtarlar = [{ id: "n1", saglayici: "nvidia", anahtar: N }, { id: "z1", saglayici: "zai", anahtar: Z }];
  assert.deepEqual(denemeler(rol, anahtarlar).map((d) => [d.adayNo, d.kayit.id]), [[0, "z1"], [1, "n1"]]);
  assert.deepEqual(denemeler(rol, anahtarlar, (id) => (id === "z1" ? "reddedildi" : "bilinmiyor")).map((d) => d.kayit.id), ["n1"]);
});

test("two keys of 'another address' are told apart by the key a role candidate names", () => {
  const rol = rolleriCoz(JSON.stringify({ roller: [{ id: "r", ad: "R", varsayilanEfor: "ise_gore", adaylar: [{ saglayici: "diger", model: "m", ucretli: true, anahtar: "ofis:b2" }] }] }))[0];
  const anahtarlar = [{ id: "b1", saglayici: "diger", taban: "https://bir.example.test/v1", anahtar: "x1" }, { id: "b2", saglayici: "diger", taban: "https://iki.example.test/v1", anahtar: "x2" }];
  assert.deepEqual(denemeler(rol, anahtarlar).map((d) => d.kayit.id), ["b2"]);
});

test("a refused key carries the provider's own message, without key material; an empty balance is not called a rate limit", async () => {
  const args = { taban: ZTABAN, anahtar: Z, model: "glm-4.6", istem: "x" };
  for (const cagir of [uyumluCagir, uyumluAkis]) {
    await assert.rejects(cagir({ ...args, getir: async () => Response.json({ error: { code: "1003", message: `Authentication Token expired ${Z}` } }, { status: 401 }) }), (e) => e.kod === "anahtar_red" && /expired/.test(e.ayrinti) && !e.ayrinti.includes(Z.slice(0, 20)));
    await assert.rejects(cagir({ ...args, getir: async () => Response.json({ error: { code: "1113", message: "Insufficient balance or no resource package. Please recharge." } }, { status: 429 }) }), (e) => e.kod === "bakiye_yok" && /Insufficient balance/.test(e.ayrinti));
    await assert.rejects(cagir({ ...args, getir: async () => Response.json({ error: { code: "1302", message: "Rate limit reached" } }, { status: 429 }) }), (e) => e.kod === "limit");
  }
});
