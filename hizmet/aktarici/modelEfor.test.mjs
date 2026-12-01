// node --test hizmet/aktarici/modelEfor.test.mjs
// 16-S-02: the effort of a model request is chosen by the job (`is`) when the person fixed none; a provider failure
// never triggers a hidden second call; a retry keeps the effort it was sent with.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { aktariciKur, modelListesi, oturumImzala, uyumluAkis, uyumluCagir } from "./aktarici.mjs";

const SIR = "deneme-sirri";
const cerez = (eposta) => ({ cookie: `kcd_o=${oturumImzala(SIR, eposta, Date.now() + 60_000)}` });
const acik = [];
after(() => { for (const s of acik) { s.closeAllConnections?.(); s.close(); } });

const ANTHROPIC = { id: "o1", saglayici: "anthropic", anahtar: "sk-ant-ofis-anahtari-0001-ABCD", model: "claude-sonnet-5-5", tarih: "2026-11-24" };
const NVIDIA = { id: "o2", saglayici: "nvidia", anahtar: "nvapi-deneme-anahtari-000000002-WXYZ", model: "a-model", tarih: "2026-11-24" };

/** A relay with one office key; `model` stands in for the Anthropic SDK, `getir` for every other provider. */
async function kur({ anahtar = ANTHROPIC, getir = async () => new Response("{}"), simdi = () => Date.now() } = {}) {
  const cagrilar = [];
  const veri = mkdtempSync(join(tmpdir(), "efor-"));
  writeFileSync(join(veri, "ayar.json"), JSON.stringify({ oturumSirri: SIR, dbCanli: true, istemciId: "i", istemciSirri: "s", yoneticiler: ["sahip@example.test"] }));
  writeFileSync(join(veri, "anahtarlar.json"), JSON.stringify({ ofis: { anahtarlar: [anahtar] } }));
  const { sunucu } = aktariciKur({ veri, sayfa: join(veri, "yok.html"), port: 0, getir, simdi, cozucu: async () => [{ address: "93.184.216.34", family: 4 }], model: async (g) => (cagrilar.push(g), { text: "Yanıt", model: g.model, kullanim: { girdi: 1, cikti: 1 } }) });
  await new Promise((r) => sunucu.listen(0, "127.0.0.1", r));
  acik.push(sunucu);
  const taban = `http://127.0.0.1:${sunucu.address().port}`;
  const sor = (kim, govde) => fetch(`${taban}/aktarici/model`, { method: "POST", headers: { ...cerez(kim), origin: "http://localhost:0", "content-type": "application/json" }, body: JSON.stringify(govde) });
  return { cagrilar, sor, taban };
}

test("16-S-02: without a chosen effort the job decides: short edits medium, anything else or no job high; a chosen effort wins", async () => {
  const m = await kur();
  // one person each: the per-minute limit is per person
  let k = 0;
  const kim = () => `uye${k++}@example.test`;
  for (const is of ["duzenle", "emsal", "takvim", "cevap", "eposta", "arastir"]) await m.sor(kim(), { istem: "x", is });
  assert.deepEqual(m.cagrilar.map((c) => c.efor), Array(6).fill("medium"));
  m.cagrilar.length = 0;
  for (const is of ["yaz", "rapor", "ozet", "eksik", "gozden", "bilinmeyen", undefined, 5]) await m.sor(kim(), { istem: "x", is });
  assert.deepEqual(m.cagrilar.map((c) => c.efor), Array(8).fill("high"));
  m.cagrilar.length = 0;
  await m.sor(kim(), { istem: "x", is: "duzenle", efor: "xhigh" });
  await m.sor(kim(), { istem: "x", is: "yaz", efor: "low" });
  await m.sor("sahip@example.test", { istem: "x", is: "duzenle", efor: "max" });
  await m.sor(kim(), { istem: "x", is: "duzenle", efor: "max" });
  // the chosen one wins; a member is still capped at xhigh (audit R-05); the model is never swapped
  assert.deepEqual(m.cagrilar.map((c) => c.efor), ["xhigh", "low", "max", "xhigh"]);
  assert.ok(m.cagrilar.every((c) => c.model === "claude-sonnet-5-5"));
});

test("16-S-02: the common provider shape gets the job's effort, never max by itself", async () => {
  const govdeler = [];
  const getir = async (adres, init = {}) => {
    if (!String(adres).endsWith("/chat/completions")) return new Response("{}");
    const g = JSON.parse(init.body);
    govdeler.push(g);
    return new Response(JSON.stringify({ model: g.model, choices: [{ message: { content: "Yanıt" }, finish_reason: "stop" }], usage: {} }));
  };
  const m = await kur({ anahtar: NVIDIA, getir });
  await m.sor("a@example.test", { istem: "x", is: "duzenle" });
  await m.sor("b@example.test", { istem: "x", is: "yaz" });
  await m.sor("c@example.test", { istem: "x" });
  await m.sor("d@example.test", { istem: "x", is: "yaz", efor: "low" });
  assert.deepEqual(govdeler.map((g) => g.reasoning_effort), ["medium", "high", "high", "low"]);
});

test("16-S-02: an empty first answer makes exactly one provider call and returns bos_yanit", async () => {
  const bos = { choices: [{ message: { content: null, reasoning_content: "…" }, finish_reason: "length" }] };
  let n = 0;
  const getir = async () => (n++, new Response(JSON.stringify(bos)));
  await assert.rejects(() => uyumluCagir({ taban: "https://api.example.test/v1", anahtar: "k", model: "m", istem: "x", getir }), (e) => e.kod === "bos_yanit");
  assert.equal(n, 1);
  // the same through the route
  let r = 0;
  const m = await kur({ anahtar: NVIDIA, getir: async (adres) => String(adres).endsWith("/chat/completions") ? (r++, new Response(JSON.stringify(bos))) : new Response("{}") });
  const y = await m.sor("uye@example.test", { istem: "x" });
  assert.equal(r, 1);
  assert.equal((await y.json()).kod, "bos_yanit");
});

test("16-S-02: a retry after a provider 5xx keeps the reasoning effort it was sent with", async () => {
  const govdeler = [];
  const dolu = { choices: [{ message: { content: "taslak" }, finish_reason: "stop" }], model: "m" };
  const sirayla = (...yanitlar) => async (_adres, init) => {
    govdeler.push(JSON.parse(init.body));
    const [durum, g] = yanitlar.shift();
    return new Response(g === "akis" ? `data: ${JSON.stringify({ choices: [{ delta: { content: "taslak" }, finish_reason: "stop" }] })}\n\ndata: [DONE]\n\n` : JSON.stringify(g), { status: durum });
  };
  const ortak = { taban: "https://api.example.test/v1", anahtar: "k", model: "m", istem: "x", efor: "medium" };
  assert.equal((await uyumluCagir({ ...ortak, getir: sirayla([502, {}], [200, dolu]) })).text, "taslak");
  assert.deepEqual(govdeler.map((g) => g.reasoning_effort), ["medium", "medium"]);
  govdeler.length = 0;
  assert.equal((await uyumluAkis({ ...ortak, getir: sirayla([503, {}], [200, "akis"]) })).text, "taslak");
  assert.deepEqual(govdeler.map((g) => g.reasoning_effort), ["medium", "medium"]);
});

test("16-S-03: a 401 from the provider leaves both counters where they were; an answered call counts", async () => {
  let kod = 401;
  const getir = async (adres) => String(adres).endsWith("/chat/completions")
    ? (kod === 401 ? new Response("{}", { status: 401 }) : new Response(JSON.stringify({ model: "a-model", choices: [{ message: { content: "Yanıt" }, finish_reason: "stop" }], usage: {} })))
    : new Response("{}");
  const m = await kur({ anahtar: NVIDIA, getir });
  // the minute limit is 8: ten refused calls in a row never use it up
  for (let i = 0; i < 10; i++) assert.equal((await m.sor("uye@example.test", { istem: "x" })).status, 401, `refused call ${i}`);
  // ... and a streamed one that fails before the first word gives it back too
  for (let i = 0; i < 10; i++) {
    const y = await m.sor("uye@example.test", { istem: "x", akis: true });
    assert.match(await y.text(), /anahtar_red/);
  }
  // answered calls do count
  kod = 200;
  const durumlar = [];
  for (let i = 0; i < 10; i++) durumlar.push((await m.sor("uye@example.test", { istem: "x" })).status);
  assert.deepEqual(durumlar, [200, 200, 200, 200, 200, 200, 200, 200, 429, 429]);
});

test("16-S-04: the model list cannot hang: a provider that never answers gives an empty list within the limit", async () => {
  const asili = (_adres, init) => new Promise((_, reddet) => init?.signal?.addEventListener("abort", () => reddet(init.signal.reason)));
  const t0 = Date.now();
  assert.deepEqual(await modelListesi({ saglayici: "nvidia", anahtar: "k" }, asili, 40), []);
  assert.ok(Date.now() - t0 < 1000);
  // through the route (the real limit): the answer comes, that key's list is empty
  const m = await kur({ anahtar: NVIDIA, getir: async (adres, init) => String(adres).endsWith("/models") ? asili(adres, init) : new Response("{}") });
  const t1 = Date.now();
  const y = await fetch(`${m.taban}/aktarici/anahtar/modeller`, { headers: { ...cerez("uye@example.test"), origin: "http://localhost:0" } });
  assert.equal(y.status, 200);
  const g = await y.json();
  assert.deepEqual(g.modeller, []);
  assert.deepEqual(g.gruplar.map((x) => x.modeller), [[]]);
  assert.ok(Date.now() - t1 < 12_000, "the list came within the 8-second limit");
});
