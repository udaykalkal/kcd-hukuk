// 2.22.1: web search on the lawyer's own key. Fake provider answers only: no live call, no real key.
// What is proved here: the search tool of each provider (Anthropic web_search, OpenAI Responses web_search, Gemini google_search) is sent from a
// free conversation and from nothing else; at most 3 searches; a provider with no confirmed search is never sent a tool; the sources come back.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { aktariciKur, oturumImzala } from "./aktarici.mjs";
import { modelCagir } from "./modelAdaptor.mjs";
import { WEB_AZAMI, aramaSaglayicisi, kaynakTemizle } from "./webAra.mjs";

const SIR = "deneme-sirri";
const cerez = (e) => ({ cookie: `kcd_o=${oturumImzala(SIR, e, Date.now() + 60_000)}` });
const OPENAI = "sk-proj-deneme-anahtari-000000000001";
const GOOGLE = "AIzaDenemeAnahtari0000000000000001";
const ZAI = "0123456789abcdef0123456789abcdef.AbCdEfGhIjKlMnOp";
const ANT = "sk-ant-deneme-anahtari-0000000000001";

const OPENAI_YANIT = {
  id: "resp_1", model: "gpt-5", status: "completed",
  output: [
    { type: "web_search_call", id: "ws_1", status: "completed", action: { type: "search", query: "x" } },
    { type: "message", role: "assistant", content: [{ type: "output_text", text: "Yanıt metni", annotations: [
      { type: "url_citation", url: "https://www.resmigazete.gov.tr/ilan", title: "Resmî Gazete ilanı", start_index: 0, end_index: 4 },
      { type: "url_citation", url: "https://www.resmigazete.gov.tr/ilan", title: "Resmî Gazete ilanı", start_index: 5, end_index: 9 },
      { type: "url_citation", url: "javascript:alert(1)", title: "kötü" },
    ] }] },
  ],
  usage: { input_tokens: 10, output_tokens: 5 },
};
const GOOGLE_YANIT = {
  candidates: [{ content: { parts: [{ text: "Yanıt metni" }] }, finishReason: "STOP", groundingMetadata: { webSearchQueries: ["x"], groundingChunks: [{ web: { uri: "https://vertexaisearch.cloud.google.com/grounding-api-redirect/abc", title: "yargitay.gov.tr" } }] } }],
  modelVersion: "gemini-2.5-pro", usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 5 },
};
const ZAI_YANIT = { model: "glm-4.7-flash", choices: [{ message: { content: "Yanıt metni" }, finish_reason: "stop" }] };

async function kur(model) {
  const disari = [];
  const veri = mkdtempSync(join(tmpdir(), "web-"));
  writeFileSync(join(veri, "ayar.json"), JSON.stringify({ oturumSirri: SIR, dbCanli: true, istemciId: "i", istemciSirri: "s", yoneticiler: ["sahip@example.test"] }));
  writeFileSync(join(veri, "jeton.json"), JSON.stringify({ yenileme: "r" }));
  const getir = async (adres, init = {}) => {
    const a = String(adres);
    disari.push({ adres: a, govde: init.body ? JSON.parse(init.body) : null, basliklar: init.headers ?? {} });
    if (a === "https://api.openai.com/v1/responses") return new Response(JSON.stringify(OPENAI_YANIT));
    if (a.startsWith("https://generativelanguage.googleapis.com/v1beta/models/")) return new Response(JSON.stringify(GOOGLE_YANIT));
    if (a.startsWith("https://api.z.ai/") || a.endsWith("/chat/completions")) return new Response(JSON.stringify(a.startsWith("https://api.z.ai/") ? ZAI_YANIT : { ...ZAI_YANIT, model: "gpt-x" }));
    return new Response("{}");
  };
  const { sunucu } = aktariciKur({ veri, sayfa: join(veri, "yok.html"), port: 0, getir, cozucu: async () => [{ address: "93.184.216.34", family: 4 }], model: model ?? (async () => { throw { kod: "ulasilamadi" }; }) });
  await new Promise((r) => sunucu.listen(0, "127.0.0.1", r));
  const taban = `http://127.0.0.1:${sunucu.address().port}`;
  const ist = (yol, yontem, govde) => fetch(taban + yol, { method: yontem, headers: { ...cerez("sahip@example.test"), origin: "http://localhost:0", "content-type": "application/json" }, ...(govde ? { body: JSON.stringify(govde) } : {}) });
  const anahtarKoy = async (anahtar, saglayici) => `kendi:${(await (await ist("/aktarici/anahtar", "PUT", { anahtar, saglayici, ekle: true })).json()).id}`;
  const sor = (govde) => ist("/aktarici/model", "POST", { istem: "Bugün yürürlükte olan asgari ücret nedir", is: "cevap", ...govde });
  const modelCagrilari = () => disari.filter((c) => c.govde && (c.adres.endsWith("/responses") || c.adres.includes(":generateContent") || c.adres.endsWith("/chat/completions")));
  return { ist, disari, anahtarKoy, sor, modelCagrilari, kapat: () => new Promise((r) => sunucu.close(r)) };
}

test("the cap is three searches, and only Anthropic, OpenAI and Google are known to search", () => {
  assert.equal(WEB_AZAMI, 3);
  assert.equal(aramaSaglayicisi({ saglayici: "anthropic" }), "anthropic");
  assert.equal(aramaSaglayicisi({ saglayici: "openai" }), "openai");
  assert.equal(aramaSaglayicisi({ saglayici: "google" }), "google");
  for (const s of ["zai", "commandcode", "nvidia", "openrouter", "groq", "mistral", "deepseek"]) assert.equal(aramaSaglayicisi({ saglayici: s }), null, s);
  // another address ("Başka"), even one that speaks the Anthropic style, is not confirmed
  assert.equal(aramaSaglayicisi({ saglayici: "diger", bicim: "anthropic" }), null);
  assert.equal(aramaSaglayicisi({ saglayici: "diger" }), null);
});

test("sources are cleaned: http(s) only, no repeats, a title and a domain each", () => {
  const k = kaynakTemizle([
    { baslik: "  Resmî Gazete  ", adres: "https://www.resmigazete.gov.tr/ilan" },
    { baslik: "Aynısı", adres: "https://www.resmigazete.gov.tr/ilan" },
    { baslik: "kötü", adres: "javascript:alert(1)" },
    { baslik: "", adres: "http://ornek.com/a?b=1" },
    { baslik: "yargitay.gov.tr", adres: "https://vertexaisearch.cloud.google.com/grounding-api-redirect/abc", alan: "yargitay.gov.tr" },
  ]);
  assert.deepEqual(k, [
    { baslik: "Resmî Gazete", adres: "https://www.resmigazete.gov.tr/ilan", alan: "resmigazete.gov.tr" },
    { baslik: "ornek.com", adres: "http://ornek.com/a?b=1", alan: "ornek.com" },
    { baslik: "yargitay.gov.tr", adres: "https://vertexaisearch.cloud.google.com/grounding-api-redirect/abc", alan: "yargitay.gov.tr" },
  ]);
});

test("OpenAI: a free conversation sends the Responses web_search tool (at most 3 calls) on the same key and base; the sources come back", async () => {
  const s = await kur();
  const anahtar = await s.anahtarKoy(OPENAI, "openai");
  const y = await s.sor({ anahtar, model: "gpt-5", web: true });
  assert.equal(y.status, 200);
  const g = await y.json();
  assert.equal(g.text, "Yanıt metni");
  assert.deepEqual(g.web, { arandi: true, kaynaklar: [{ baslik: "Resmî Gazete ilanı", adres: "https://www.resmigazete.gov.tr/ilan", alan: "resmigazete.gov.tr" }] });
  const [c] = s.modelCagrilari();
  assert.equal(c.adres, "https://api.openai.com/v1/responses");
  assert.deepEqual(c.govde.tools, [{ type: "web_search" }]);
  assert.equal(c.govde.max_tool_calls, 3);
  assert.equal(c.basliklar.authorization, `Bearer ${OPENAI}`);
  await s.kapat();
});

test("OpenAI: a conversation tied to a file (or any task but a plain question) sends no search tool and uses the chat route as before", async () => {
  const s = await kur();
  const anahtar = await s.anahtarKoy(OPENAI, "openai");
  for (const ek of [{}, { web: false }, { web: true, is: "yaz" }, { web: true, is: "ozet" }, { web: true, is: "eksik" }]) {
    const y = await s.sor({ anahtar, model: "gpt-5", ...ek });
    assert.equal(y.status, 200);
    assert.equal((await y.json()).web, undefined);
  }
  const cagrilar = s.modelCagrilari();
  assert.equal(cagrilar.length, 5);
  for (const c of cagrilar) {
    assert.equal(c.adres, "https://api.openai.com/v1/chat/completions");
    assert.equal(JSON.stringify(c.govde).includes("web_search"), false);
    assert.equal("tools" in c.govde, false);
  }
  await s.kapat();
});

test("Google: a free conversation sends google_search grounding on the same key; the sources come back with their domain", async () => {
  const s = await kur();
  const anahtar = await s.anahtarKoy(GOOGLE, "google");
  const y = await s.sor({ anahtar, model: "models/gemini-2.5-pro", web: true });
  assert.equal(y.status, 200);
  const g = await y.json();
  assert.equal(g.text, "Yanıt metni");
  assert.deepEqual(g.web, { arandi: true, kaynaklar: [{ baslik: "yargitay.gov.tr", adres: "https://vertexaisearch.cloud.google.com/grounding-api-redirect/abc", alan: "yargitay.gov.tr" }] });
  const [c] = s.modelCagrilari();
  assert.equal(c.adres, "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-pro:generateContent");
  assert.deepEqual(c.govde.tools, [{ google_search: {} }]);
  assert.equal(c.basliklar["x-goog-api-key"], GOOGLE);
  assert.equal(JSON.stringify(c.basliklar).includes("Bearer"), false);
  await s.kapat();
});

test("Google: a file conversation sends no google_search", async () => {
  const s = await kur();
  const anahtar = await s.anahtarKoy(GOOGLE, "google");
  for (const ek of [{}, { web: true, is: "yaz" }]) assert.equal((await s.sor({ anahtar, model: "gemini-2.5-pro", ...ek })).status, 200);
  for (const c of s.modelCagrilari()) {
    assert.ok(c.adres.endsWith("/v1beta/openai/chat/completions"), c.adres);
    assert.equal(JSON.stringify(c.govde).includes("google_search"), false);
  }
  await s.kapat();
});

test("Z.AI: no search is confirmed, so no search tool is sent; the answer says search is not available with that key", async () => {
  const s = await kur();
  const anahtar = await s.anahtarKoy(ZAI, "zai");
  const y = await s.sor({ anahtar, model: "glm-4.7-flash", web: true });
  assert.equal(y.status, 200);
  const g = await y.json();
  assert.equal(g.text, "Yanıt metni");
  assert.deepEqual(g.web, { arandi: false, yok: true, kaynaklar: [] });
  const [c] = s.modelCagrilari();
  assert.equal(JSON.stringify(c.govde).includes("search"), false);
  assert.equal("tools" in c.govde, false);
  await s.kapat();
});

test("Anthropic: the relay hands the search switch to the model call only for a plain question, and says the answer used it", async () => {
  const gelen = [];
  const s = await kur(async (a) => { gelen.push(a); return { text: "Yanıt", model: "claude-sonnet-5-5", kullanim: { girdi: 1, cikti: 1 }, ...(a.web ? { web: { arandi: true, kaynaklar: [{ baslik: "Kaynak", adres: "https://ornek.com/x", alan: "ornek.com" }] } } : {}) }; });
  const anahtar = await s.anahtarKoy(ANT, "anthropic");
  const a = await (await s.sor({ anahtar, web: true })).json();
  assert.deepEqual(a.web, { arandi: true, kaynaklar: [{ baslik: "Kaynak", adres: "https://ornek.com/x", alan: "ornek.com" }] });
  assert.equal(gelen[0].web, true);
  await s.sor({ anahtar, web: true, is: "yaz" });
  await s.sor({ anahtar });
  assert.equal("web" in gelen[1], false);
  assert.equal("web" in gelen[2], false);
  await s.kapat();
});

test("Anthropic: a streamed answer ends with the sources in its last line", async () => {
  const s = await kur(async (a) => { a.yaz?.("Yanıt"); return { text: "Yanıt", model: "claude-sonnet-5-5", kullanim: { girdi: 1, cikti: 1 }, web: { arandi: true, kaynaklar: [{ baslik: "Kaynak", adres: "https://ornek.com/x", alan: "ornek.com" }] } }; });
  const anahtar = await s.anahtarKoy(ANT, "anthropic");
  const y = await s.sor({ anahtar, web: true, akis: true });
  const satirlar = (await y.text()).split("\n").filter(Boolean).map((l) => JSON.parse(l));
  const son = satirlar.at(-1);
  assert.equal(son.bitti, true);
  assert.deepEqual(son.web, { arandi: true, kaynaklar: [{ baslik: "Kaynak", adres: "https://ornek.com/x", alan: "ornek.com" }] });
  await s.kapat();
});

test("R-22: an open e-mail address or card number is still refused when web search is asked for; nothing leaves the relay", async () => {
  const s = await kur();
  const anahtar = await s.anahtarKoy(OPENAI, "openai");
  for (const istem of ["Şu kişi hakkında ara: ayse.yilmaz@example.com", "Kart 4111 1111 1111 1111 ile ilgili ara"]) {
    const y = await s.sor({ anahtar, model: "gpt-5", web: true, istem });
    assert.equal(y.status, 400);
    assert.equal((await y.json()).kod, "gizlenmemis_numara");
  }
  assert.equal(s.modelCagrilari().length, 0);
  await s.kapat();
});

// ---- the Anthropic call itself, through a stand-in SDK
function sahteSdk(cevaplar, kayit) {
  return class SahteSdk {
    static AuthenticationError = class {};
    static PermissionDeniedError = class {};
    static RateLimitError = class {};
    static APIError = class {};
    constructor() {
      this.beta = { messages: { stream: (govde) => { kayit.push(govde); const ileti = cevaplar[Math.min(kayit.length - 1, cevaplar.length - 1)]; return { on() {}, finalMessage: async () => ileti }; } } };
    }
  };
}
const ANT_YANIT = {
  model: "claude-sonnet-5-5", stop_reason: "end_turn", usage: { input_tokens: 5, output_tokens: 7 },
  content: [
    { type: "server_tool_use", id: "s1", name: "web_search", input: { query: "asgari ücret" } },
    { type: "web_search_tool_result", tool_use_id: "s1", content: [{ type: "web_search_result", url: "https://www.csgb.gov.tr/a", title: "Çalışma Bakanlığı", encrypted_content: "x" }, { type: "web_search_result", url: "https://www.resmigazete.gov.tr/b", title: "Resmî Gazete" }] },
    { type: "text", text: "Asgari ücret şudur.", citations: [{ type: "web_search_result_location", url: "https://www.csgb.gov.tr/a", title: "Çalışma Bakanlığı" }] },
  ],
};

test("Anthropic call: with web the Messages web_search server tool is sent (max_uses 3) and the sources are read from the answer", async () => {
  const kayit = [];
  const y = await modelCagir({ sdk: sahteSdk([ANT_YANIT], kayit), anahtar: "k", model: "claude-sonnet-5-5", istem: "x", web: true });
  assert.deepEqual(kayit[0].tools, [{ type: "web_search_20250305", name: "web_search", max_uses: 3 }]);
  assert.equal(y.text, "Asgari ücret şudur.");
  assert.deepEqual(y.web, { arandi: true, kaynaklar: [
    { baslik: "Çalışma Bakanlığı", adres: "https://www.csgb.gov.tr/a", alan: "csgb.gov.tr" },
    { baslik: "Resmî Gazete", adres: "https://www.resmigazete.gov.tr/b", alan: "resmigazete.gov.tr" },
  ] });
});

test("Anthropic call: without web no tool is sent and no web answer comes back", async () => {
  const kayit = [];
  const y = await modelCagir({ sdk: sahteSdk([{ ...ANT_YANIT, content: [{ type: "text", text: "Yanıt" }] }], kayit), anahtar: "k", model: "claude-sonnet-5-5", istem: "x" });
  assert.equal("tools" in kayit[0], false);
  assert.equal(y.web, undefined);
});

test("Anthropic call: asked to search but the model did not: the answer is plain, with no sources and no search line", async () => {
  const kayit = [];
  const y = await modelCagir({ sdk: sahteSdk([{ ...ANT_YANIT, content: [{ type: "text", text: "Yanıt" }] }], kayit), anahtar: "k", model: "claude-sonnet-5-5", istem: "x", web: true });
  assert.deepEqual(y.web, { arandi: false, kaynaklar: [] });
});

test("Anthropic call: a paused turn (the provider's long search) is continued, never cut", async () => {
  const kayit = [];
  const durdu = { model: "claude-sonnet-5-5", stop_reason: "pause_turn", usage: { input_tokens: 1, output_tokens: 1 }, content: [ANT_YANIT.content[0], ANT_YANIT.content[1]] };
  const y = await modelCagir({ sdk: sahteSdk([durdu, { ...ANT_YANIT, content: [ANT_YANIT.content[2]] }], kayit), anahtar: "k", model: "claude-sonnet-5-5", istem: "x", web: true });
  assert.equal(kayit.length, 2);
  assert.equal(kayit[1].messages.at(-1).role, "assistant");
  assert.equal(y.text, "Asgari ücret şudur.");
  assert.equal(y.web.arandi, true);
  assert.equal(y.web.kaynaklar.length, 2);
});
