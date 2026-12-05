// node --test hizmet/aktarici/modelEfor.test.mjs
// 05.12.2026 (owner): every question is thought through deeply; no screen and no job chooses less. A provider failure
// never triggers a hidden second call; a retry keeps the effort it was sent with.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { aktariciKur, modelListesi, oturumImzala, uyumluAkis, uyumluCagir } from "./aktarici.mjs";
import { modelCagir } from "./modelAdaptor.mjs";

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

test("every question is asked with the deepest everyday effort, whatever the job, and whatever an old page still sends", async () => {
  const m = await kur();
  let k = 0;
  const kim = () => `uye${k++}@example.test`; // one person each: the per-minute limit is per person
  for (const is of ["duzenle", "cevap", "yaz", "ozet", undefined]) await m.sor(kim(), { istem: "x", is });
  await m.sor(kim(), { istem: "x", efor: "low" });
  await m.sor(kim(), { istem: "x", eforOnerisi: "medium" });
  await m.sor("sahip@example.test", { istem: "x", efor: "max" });
  assert.deepEqual(m.cagrilar.map((c) => c.efor), Array(8).fill("xhigh"));
  assert.ok(m.cagrilar.every((c) => c.model === "claude-sonnet-5-5"), "the model is never swapped");
});

test("the common provider shape is asked for its highest reasoning effort", async () => {
  const govdeler = [];
  const getir = async (adres, init = {}) => {
    if (!String(adres).endsWith("/chat/completions")) return new Response("{}");
    const g = JSON.parse(init.body);
    govdeler.push(g);
    return new Response(JSON.stringify({ model: g.model, choices: [{ message: { content: "Yanıt" }, finish_reason: "stop" }], usage: {} }));
  };
  const m = await kur({ anahtar: NVIDIA, getir });
  await m.sor("a@example.test", { istem: "x", is: "duzenle" });
  await m.sor("b@example.test", { istem: "x", efor: "low" });
  assert.deepEqual(govdeler.map((g) => g.reasoning_effort), ["high", "high"]);
});

/** A stand-in SDK whose first `ret` calls answer 400, as a model does that does not know the effort or the room asked for. */
function secenSdk(ret, kayit) {
  class Hata extends Error { constructor(m, status) { super(m); this.status = status; } }
  return class {
    static AuthenticationError = class {};
    static PermissionDeniedError = class {};
    static RateLimitError = class {};
    static APIError = Hata;
    constructor() {
      this.beta = { messages: { stream: (g) => (kayit.push(g), { on() {}, finalMessage: async () => { if (kayit.length <= ret) throw new Hata("400 output_config.effort: not supported", 400); return { model: g.model, stop_reason: "end_turn", usage: {}, content: [{ type: "text", text: "Yanıt" }] }; } }) } };
    }
  };
}
const sekli = (g) => [g.output_config?.effort ?? "-", g.max_tokens, g.thinking?.display ?? "-"];

test("Claude is asked deeply with room to think; a model that refuses it is asked again with less, never refused to the lawyer", async () => {
  const sira = [["xhigh", 64000, "summarized"], ["high", 32000, "summarized"], ["high", 32000, "-"], ["-", 32000, "-"]];
  for (let ret = 0; ret < sira.length; ret++) {
    const kayit = [];
    assert.equal((await modelCagir({ sdk: secenSdk(ret, kayit), anahtar: "k", model: "m", istem: "x" })).text, "Yanıt");
    assert.deepEqual(kayit.map(sekli), sira.slice(0, ret + 1));
  }
  const kayit = [];
  await assert.rejects(() => modelCagir({ sdk: secenSdk(9, kayit), anahtar: "k", model: "m", istem: "x" }), (e) => e.kod === "ulasilamadi");
  assert.equal(kayit.length, sira.length);
  assert.deepEqual(kayit[0].thinking, { type: "adaptive", display: "summarized" });
});

test("the search digest, the key test and a model with an office's own budget are not asked to think aloud", async () => {
  for (const g of [{ efor: "low" }, { profil: { ciktiToken: 900 } }, { eforYok: true }]) {
    const kayit = [];
    await modelCagir({ sdk: secenSdk(0, kayit), anahtar: "k", model: "m", istem: "x", ...g });
    assert.equal(kayit[0].thinking, undefined);
  }
});

test("a long thought is never mistaken for silence: the start of a thinking block and every piece of it are signs of life", async () => {
  const olaylar = [
    { type: "message_start" },
    { type: "content_block_start", content_block: { type: "thinking" } },
    { type: "content_block_delta", delta: { type: "thinking_delta", thinking: "…" } },
    { type: "content_block_delta", delta: { type: "signature_delta" } },
    { type: "content_block_start", content_block: { type: "server_tool_use" } },
    { type: "content_block_start", content_block: { type: "text" } },
    { type: "content_block_delta", delta: { type: "text_delta", text: "Yanıt" } },
  ];
  const sdk = class {
    static AuthenticationError = class {};
    static PermissionDeniedError = class {};
    static RateLimitError = class {};
    static APIError = class extends Error {};
    constructor() {
      this.beta = { messages: { stream: (g) => { const dinleyen = {}; return { on: (ad, f) => (dinleyen[ad] = f), finalMessage: async () => { for (const o of olaylar) dinleyen.streamEvent?.(o); return { model: g.model, stop_reason: "end_turn", usage: {}, content: [{ type: "text", text: "Yanıt" }] }; } }; } } };
    }
  };
  let yasam = 0;
  await modelCagir({ sdk, anahtar: "k", model: "m", istem: "x", dusun: () => (yasam += 1) });
  assert.equal(yasam, 4);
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
  const ortak = { taban: "https://api.example.test/v1", anahtar: "k", model: "m", istem: "x", efor: "low" };
  assert.equal((await uyumluCagir({ ...ortak, getir: sirayla([502, {}], [200, dolu]) })).text, "taslak");
  assert.deepEqual(govdeler.map((g) => g.reasoning_effort), ["low", "low"]);
  govdeler.length = 0;
  assert.equal((await uyumluAkis({ ...ortak, getir: sirayla([503, {}], [200, "akis"]) })).text, "taslak");
  assert.deepEqual(govdeler.map((g) => g.reasoning_effort), ["low", "low"]);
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
