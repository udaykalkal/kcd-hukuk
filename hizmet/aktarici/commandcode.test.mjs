// 2.20.1: Command Code (commandcode.ai). Shapes below are DOCUMENTED (commandcode.ai/docs/provider: base URL, GET /models, Bearer auth, 401 authentication_error,
// 403 upgrade_required "Go plan with no credits"), NOT observed with a real key. The exact body of /models is not documented: an OpenAI-style `{ data: [{ id }] }` is assumed.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { aktariciKur, oturumImzala, uyumluAkis, uyumluCagir, ucretsizDene } from "./aktarici.mjs";
import { SAGLAYICILAR, tabani } from "./modelAdaptor.mjs";

const SIR = "deneme-sirri";
const cerez = (e) => ({ cookie: `kcd_o=${oturumImzala(SIR, e, Date.now() + 60_000)}` });
const C = "user_0123456789abcdef0123456789abcdef";
const TABAN = "https://api.commandcode.ai/provider/v1";

test("Command Code is a known provider at exactly its documented address", () => {
  assert.equal(SAGLAYICILAR.commandcode?.taban, TABAN);
  assert.equal(tabani({ saglayici: "commandcode" }), TABAN);
  assert.equal(SAGLAYICILAR.commandcode.listeYok, undefined);
});

test("its key is tried with the free models list only; its models come from that list", async () => {
  const veri = mkdtempSync(join(tmpdir(), "cc-"));
  writeFileSync(join(veri, "ayar.json"), JSON.stringify({ oturumSirri: SIR, dbCanli: true, istemciId: "i", istemciSirri: "s", yoneticiler: ["sahip@example.test"] }));
  writeFileSync(join(veri, "jeton.json"), JSON.stringify({ yenileme: "r" }));
  const disari = [];
  const getir = async (adres, init = {}) => {
    disari.push({ adres: String(adres), yontem: init.method ?? "GET", yetki: init.headers?.authorization });
    if (String(adres) === `${TABAN}/models`) return new Response(JSON.stringify({ data: [{ id: "deepseek/deepseek-v4-flash" }] }));
    return new Response("{}");
  };
  const { sunucu } = aktariciKur({ veri, sayfa: join(veri, "yok.html"), port: 0, getir, cozucu: async () => [{ address: "93.184.216.34", family: 4 }], model: async () => { throw { kod: "ulasilamadi" }; } });
  await new Promise((r) => sunucu.listen(0, "127.0.0.1", r));
  try {
    const taban = `http://127.0.0.1:${sunucu.address().port}`;
    const ist = (yol, yontem, govde) => fetch(taban + yol, { method: yontem, headers: { ...cerez("sahip@example.test"), origin: "http://localhost:0", "content-type": "application/json" }, ...(govde ? { body: JSON.stringify(govde) } : {}) });
    const k = await (await ist("/aktarici/anahtar?kapsam=ofis", "PUT", { anahtar: C, saglayici: "commandcode", ekle: true })).json();
    const g = await (await ist("/aktarici/anahtar", "GET")).json();
    assert.equal(g.ofisListe[0].saglayici, "commandcode");
    assert.equal(g.ofisListe[0].saglik.durum, "calisiyor");
    assert.ok(g.saglayicilar.some((p) => p.id === "commandcode"));
    const m = await (await ist("/aktarici/anahtar/modeller", "GET")).json();
    assert.deepEqual(m.gruplar.find((x) => x.anahtar === `ofis:${k.id}`).modeller, ["deepseek/deepseek-v4-flash"]);
    assert.equal(m.gruplar[0].ucretsiz, undefined); // no claim about price
    assert.ok(disari.every((c) => c.adres === `${TABAN}/models` && c.yontem === "GET" && c.yetki === `Bearer ${C}`));
  } finally {
    await new Promise((r) => sunucu.close(r));
  }
});

test("a model list names only models that answer chat/completions when the list says which endpoints each serves", async () => {
  const { modelListesi } = await import("./modelAdaptor.mjs");
  const liste = await modelListesi({ saglayici: "commandcode", anahtar: C }, async () => Response.json({ data: [{ id: "deepseek/deepseek-v4-flash", supported_endpoints: ["/chat/completions", "/responses"] }, { id: "claude-sonnet-4-6", supported_endpoints: ["/messages"] }] }));
  assert.deepEqual(liste, ["deepseek/deepseek-v4-flash"]);
});

test("401 authentication_error is a refused key with the provider's words; 403 upgrade_required is NOT a refused key but missing credit", async () => {
  const args = { taban: TABAN, anahtar: C, model: "deepseek/deepseek-v4-flash", istem: "x" };
  const red = (durum, tur, mesaj) => async () => Response.json({ error: { message: mesaj, type: tur, code: tur, param: null } }, { status: durum });
  for (const cagir of [uyumluCagir, uyumluAkis]) {
    await assert.rejects(cagir({ ...args, getir: red(401, "authentication_error", "Invalid API key") }), (e) => e.kod === "anahtar_red" && e.ayrinti === "Invalid API key");
    await assert.rejects(cagir({ ...args, getir: red(403, "upgrade_required", "Go plan has no credits") }), (e) => e.kod === "kredi_yok" && /no credits/.test(e.ayrinti));
    await assert.rejects(cagir({ ...args, getir: red(403, "model_region_unavailable", "not served") }), (e) => e.kod === "anahtar_red" || e.kod === "model_yok");
  }
  // the free try: missing credit says nothing about the key
  await assert.rejects(ucretsizDene({ saglayici: "commandcode", anahtar: C }, red(403, "upgrade_required", "Go plan has no credits")), (e) => e.kod === "kredi_yok");
});
