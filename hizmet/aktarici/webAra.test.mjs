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
import { WEB_AZAMI, aramaDeneme, aramaSaglayicisi, kaynakTemizle } from "./webAra.mjs";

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

async function kur(model, secenek = {}) {
  const disari = [];
  const veri = mkdtempSync(join(tmpdir(), "web-"));
  writeFileSync(join(veri, "ayar.json"), JSON.stringify({ oturumSirri: SIR, dbCanli: true, istemciId: "i", istemciSirri: "s", yoneticiler: ["sahip@example.test"] }));
  writeFileSync(join(veri, "jeton.json"), JSON.stringify({ yenileme: "r" }));
  const getir = async (adres, init = {}) => {
    const a = String(adres);
    disari.push({ adres: a, govde: init.body ? JSON.parse(init.body) : null, basliklar: init.headers ?? {} });
    if (a === "https://api.tavily.com/search") {
      if (secenek.tavilyDurum) return new Response(JSON.stringify({ detail: { error: "x" } }), { status: secenek.tavilyDurum });
      if (secenek.tavilyBos) return new Response(JSON.stringify({ results: [] }));
      return new Response(JSON.stringify({ results: [{ title: "Bakanlık duyurusu", url: "https://www.csgb.gov.tr/t", content: "TAVILY BULGUSU" }] }));
    }
    if (a === "https://api.openai.com/v1/responses") return new Response(JSON.stringify(OPENAI_YANIT));
    if (a.startsWith("https://generativelanguage.googleapis.com/v1beta/models/")) return new Response(JSON.stringify(GOOGLE_YANIT));
    if (a.startsWith("https://api.z.ai/") && init.body && JSON.parse(init.body).tools) {
      if (secenek.zaiAracRed) return new Response(JSON.stringify({ error: { code: "1210", message: "bad tool" } }), { status: 400 });
      return new Response(JSON.stringify({ ...ZAI_YANIT, web_search: [{ title: "Resmî Gazete", link: "https://www.resmigazete.gov.tr/x", content: "metin" }, { title: "Bakanlık", link: "https://www.csgb.gov.tr/y" }] }));
    }
    if (!a.startsWith("https://api.z.ai/") && a.endsWith("/chat/completions") && init.body && JSON.parse(init.body).tools) {
      // a provider of the OpenAI shape is offered the tool: it refuses (400) or takes it and cites its pages
      if (secenek.araRed) return new Response(JSON.stringify({ error: { message: "unknown tool web_search" } }), { status: 400 });
      // 2.22.2: Command Code takes the tool (200) and answers from memory: no citation, no search
      if (secenek.araYoksay) return new Response(JSON.stringify({ model: "cc-model", choices: [{ message: { content: "Bu talep hukuki yardım kapsamında değildir; güncel veriye erişimim yok." }, finish_reason: "stop" }] }));
      return new Response(JSON.stringify({ model: "cc-model", choices: [{ message: { content: "Yanıt metni", annotations: [{ type: "url_citation", url_citation: { url: "https://www.csgb.gov.tr/a", title: "Bakanlık duyurusu" } }] }, finish_reason: "stop" }] }));
    }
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

test("the cap is three searches, and only Anthropic, OpenAI, Gemini and Z.AI have a confirmed search; every other provider is offered the tool of its API shape", () => {
  assert.equal(WEB_AZAMI, 3);
  assert.equal(aramaSaglayicisi({ saglayici: "anthropic" }), "anthropic");
  assert.equal(aramaSaglayicisi({ saglayici: "openai" }), "openai");
  assert.equal(aramaSaglayicisi({ saglayici: "google" }), "google");
  // Z.AI documents a native web_search tool of its chat completions (2.22.1)
  assert.equal(aramaSaglayicisi({ saglayici: "zai" }), "zai");
  for (const s of ["commandcode", "nvidia", "openrouter", "groq", "mistral", "deepseek"]) assert.equal(aramaSaglayicisi({ saglayici: s }), null, s);
  // another address ("Başka"), even one that speaks the Anthropic style, is not confirmed
  assert.equal(aramaSaglayicisi({ saglayici: "diger", bicim: "anthropic" }), null);
  assert.equal(aramaSaglayicisi({ saglayici: "diger" }), null);
  assert.equal(aramaDeneme({ saglayici: "diger", bicim: "anthropic" }), "anthropicBicim");
  assert.equal(aramaDeneme({ saglayici: "commandcode" }), "uyumlu");
  assert.equal(aramaDeneme({ saglayici: "diger" }), "uyumlu");
  assert.equal(aramaDeneme({ saglayici: "openai" }), "openai");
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

test("Z.AI natively: its own web_search tool goes with the chat request on the same key, and the sources are read from the answer's web_search field", async () => {
  const s = await kur();
  const anahtar = await s.anahtarKoy(ZAI, "zai");
  const y = await s.sor({ anahtar, model: "glm-4.7-flash", web: true });
  assert.equal(y.status, 200);
  const g = await y.json();
  assert.equal(g.text, "Yanıt metni");
  assert.deepEqual(g.web, { arandi: true, kaynaklar: [{ baslik: "Resmî Gazete", adres: "https://www.resmigazete.gov.tr/x", alan: "resmigazete.gov.tr" }, { baslik: "Bakanlık", adres: "https://www.csgb.gov.tr/y", alan: "csgb.gov.tr" }] });
  const [c] = s.modelCagrilari();
  assert.equal(c.adres, "https://api.z.ai/api/paas/v4/chat/completions");
  assert.deepEqual(c.govde.tools, [{ type: "web_search", web_search: { enable: true, search_engine: "search-prime", search_result: true } }]);
  assert.equal(c.basliklar.authorization, `Bearer ${ZAI}`);
  await s.kapat();
});

test("Z.AI refuses the tool (400): it is dropped, the answer is made without it, and with no other key that can search the page is told to add one", async () => {
  const s = await kur(undefined, { zaiAracRed: true });
  const anahtar = await s.anahtarKoy(ZAI, "zai");
  const y = await s.sor({ anahtar, model: "glm-4.7-flash", web: true });
  assert.equal(y.status, 200);
  const g = await y.json();
  assert.equal(g.text, "Yanıt metni");
  assert.deepEqual(g.web, { arandi: false, yok: true, aramaYok: true, kaynaklar: [] });
  const c = s.modelCagrilari();
  assert.equal(c.length, 2);
  assert.ok(c[0].govde.tools);
  assert.equal("tools" in c[1].govde, false);
  await s.kapat();
});

test("Command Code (no search of its own) searches first through a Claude key, then answers with its own key from those results; the lawyer is told whose key searched", async () => {
  const gelen = [];
  const s = await kur(async (a) => { gelen.push(a); return { text: "Asgari ücret 28.075 TL olarak açıklandı.", model: "claude-haiku-5-5", kullanim: { girdi: 1, cikti: 1 }, web: { arandi: true, kaynaklar: [{ baslik: "Resmî Gazete", adres: "https://www.resmigazete.gov.tr/x", alan: "resmigazete.gov.tr" }] } }; }, { araRed: true });
  const cc = await s.anahtarKoy("cc-deneme-anahtari-000000000000001", "commandcode");
  await s.anahtarKoy(ANT, "anthropic");
  const y = await s.sor({ anahtar: cc, model: "model-a", istem: "Bugün yürürlükte olan asgari ücret nedir", web: true });
  assert.equal(y.status, 200);
  const g = await y.json();
  assert.equal(g.text, "Yanıt metni");
  assert.deepEqual(g.web, { arandi: true, anahtarAdi: "Claude", kaynaklar: [{ baslik: "Resmî Gazete", adres: "https://www.resmigazete.gov.tr/x", alan: "resmigazete.gov.tr" }] });
  // the search ran on the Claude key with the search tool; the answer went to Command Code with the results as source text
  assert.equal(gelen.length, 1);
  assert.equal(gelen[0].web, true);
  // its own search was tried first and refused; the last request is the answer with the results as source text, no tool
  const cagrilar = s.modelCagrilari();
  assert.equal(cagrilar.length, 2);
  assert.deepEqual(cagrilar[0].govde.tools, [{ type: "web_search" }]);
  const c = cagrilar[1];
  assert.equal(c.adres, "https://api.commandcode.ai/provider/v1/chat/completions");
  assert.equal("tools" in c.govde, false);
  const istem = c.govde.messages[0].content;
  assert.ok(istem.startsWith("Bugün yürürlükte olan asgari ücret nedir"));
  assert.ok(istem.includes("28.075 TL"));
  assert.ok(istem.includes("https://www.resmigazete.gov.tr/x"));
  await s.kapat();
});

test("a Command Code-shaped key that takes the tool searches by itself: no other key is asked, the sources are read from its citations", async () => {
  const gelen = [];
  const s = await kur(async (a) => { gelen.push(a); return { text: "x", model: "m", kullanim: { girdi: 1, cikti: 1 } }; });
  const cc = await s.anahtarKoy("cc-deneme-anahtari-000000000000001", "commandcode");
  await s.anahtarKoy(ANT, "anthropic");
  const g = await (await s.sor({ anahtar: cc, model: "model-a", web: true })).json();
  assert.equal(g.text, "Yanıt metni");
  assert.deepEqual(g.web, { arandi: true, kaynaklar: [{ baslik: "Bakanlık duyurusu", adres: "https://www.csgb.gov.tr/a", alan: "csgb.gov.tr" }] });
  assert.equal(gelen.length, 0);
  assert.equal(s.modelCagrilari().length, 1);
  assert.deepEqual(s.modelCagrilari()[0].govde.tools, [{ type: "web_search" }]);
  await s.kapat();
});

test("a provider that refused the tool is not asked again for 24 hours: the next question goes straight to the search key", async () => {
  const s = await kur(async () => ({ text: "Arama özeti", model: "m", kullanim: { girdi: 1, cikti: 1 }, web: { arandi: true, kaynaklar: [{ baslik: "K", adres: "https://ornek.com/k", alan: "ornek.com" }] } }), { araRed: true });
  const cc = await s.anahtarKoy("cc-deneme-anahtari-000000000000001", "commandcode");
  await s.anahtarKoy(ANT, "anthropic");
  await s.sor({ anahtar: cc, model: "model-a", web: true });
  await s.sor({ anahtar: cc, model: "model-a", web: true });
  const araclilar = s.modelCagrilari().filter((c) => c.govde.tools);
  assert.equal(araclilar.length, 1, "the failed attempt was paid once");
  assert.equal(s.modelCagrilari().length, 3);
  await s.kapat();
});

// 2.22.2 item 4 (c): Command Code (api.commandcode.ai/provider/v1, chat/completions, Bearer) takes the tool and never searches
test("2.22.2: a Command Code key that takes the tool but answers with no citation did not search: the question goes to the search key, and the lawyer is told whose key searched", async () => {
  const gelen = [];
  const s = await kur(async (a) => { gelen.push(a); return { text: "İstanbul'da bugün 11 derece.", model: "claude-haiku-5-5", kullanim: { girdi: 1, cikti: 1 }, web: { arandi: true, kaynaklar: [{ baslik: "MGM", adres: "https://www.mgm.gov.tr/x", alan: "mgm.gov.tr" }] } }; }, { araYoksay: true });
  const cc = await s.anahtarKoy("cc-deneme-anahtari-000000000000001", "commandcode");
  await s.anahtarKoy(ANT, "anthropic");
  const g = await (await s.sor({ anahtar: cc, model: "model-a", istem: "whats the temperature today ın istanbul", web: true })).json();
  assert.equal(g.web.arandi, true);
  assert.equal(g.web.anahtarAdi, "Claude");
  assert.deepEqual(g.web.kaynaklar.map((k) => k.alan), ["mgm.gov.tr"]);
  assert.equal(gelen.length, 1, "the Claude key searched once");
  const c = s.modelCagrilari();
  assert.equal(c.length, 2);
  assert.deepEqual(c[0].govde.tools, [{ type: "web_search" }]);
  assert.equal("tools" in c[1].govde, false);
  assert.ok(c[1].govde.messages[0].content.includes("MGM") || c[1].govde.messages[0].content.includes("mgm.gov.tr"));
  await s.kapat();
});

test("2.22.2: the same with no key that can search: the answer is kept (one call), and it carries the add-a-key notice", async () => {
  const s = await kur(undefined, { araYoksay: true });
  const cc = await s.anahtarKoy("cc-deneme-anahtari-000000000000001", "commandcode");
  const g = await (await s.sor({ anahtar: cc, model: "model-a", istem: "whats the temperature today ın istanbul", web: true })).json();
  assert.deepEqual(g.web, { arandi: false, yok: true, aramaYok: true, kaynaklar: [] });
  assert.equal(s.modelCagrilari().length, 1);
  await s.kapat();
});

test("2.22.2: a streamed Command Code answer that did not search is sent once, after the search key's results (no first answer streams before)", async () => {
  const s = await kur(async (a) => ({ text: "Arama özeti", model: "m", kullanim: { girdi: 1, cikti: 1 }, web: { arandi: true, kaynaklar: [{ baslik: "K", adres: "https://ornek.com/k", alan: "ornek.com" }] } }), { araYoksay: true });
  const cc = await s.anahtarKoy("cc-deneme-anahtari-000000000000001", "commandcode");
  await s.anahtarKoy(ANT, "anthropic");
  const y = await s.sor({ anahtar: cc, model: "model-a", web: true, akis: true });
  const metin = await y.text();
  assert.equal(metin.includes("hukuki yardım kapsamında değildir"), false, "the unsearched answer never reached the page");
  await s.kapat();
});

test("the search key is looked for in the order Claude, OpenAI, Gemini, Z.AI; one that fails hands over to the next", async () => {
  const s = await kur(async () => { throw { kod: "limit" }; }, { araRed: true });
  const cc = await s.anahtarKoy("cc-deneme-anahtari-000000000000001", "commandcode");
  await s.anahtarKoy(ZAI, "zai");
  await s.anahtarKoy(GOOGLE, "google");
  await s.anahtarKoy(OPENAI, "openai");
  await s.anahtarKoy(ANT, "anthropic");
  const g = await (await s.sor({ anahtar: cc, model: "model-a", web: true })).json();
  assert.equal(g.web.arandi, true);
  // Claude failed (limit), so OpenAI searched; Gemini and Z.AI were never asked
  const adresler = s.disari.filter((c) => c.govde).map((c) => c.adres);
  assert.ok(adresler.includes("https://api.openai.com/v1/responses"));
  assert.equal(adresler.some((a) => a.includes("generativelanguage") || a.startsWith("https://api.z.ai/")), false);
  assert.equal(g.web.anahtarAdi, "OpenAI");
  await s.kapat();
});

test("a key that cannot search and no other key that can: the answer comes without a search and says to add a key (the same for every provider without native search, \"Başka\" included)", async () => {
  const s = await kur(undefined, { araRed: true });
  const cc = await s.anahtarKoy("cc-deneme-anahtari-000000000000001", "commandcode");
  const nv = await s.anahtarKoy("nvapi-deneme-anahtari-000000002-WXYZ", "nvidia");
  for (const anahtar of [cc, nv]) {
    const g = await (await s.sor({ anahtar, model: "model-a", web: true })).json();
    assert.equal(g.text, "Yanıt metni");
    assert.deepEqual(g.web, { arandi: false, yok: true, aramaYok: true, kaynaklar: [] });
  }
  // each was offered the tool once (refused); the answers themselves carry none
  const c = s.modelCagrilari();
  assert.equal(c.length, 4);
  assert.deepEqual(c.map((x) => "tools" in x.govde), [true, false, true, false]);
  await s.kapat();
});

test("a conversation tied to a file never searches and never falls back to another key, whatever the provider", async () => {
  const gelen = [];
  const s = await kur(async (a) => { gelen.push(a); return { text: "Yanıt", model: "m", kullanim: { girdi: 1, cikti: 1 } }; });
  const cc = await s.anahtarKoy("cc-deneme-anahtari-000000000000001", "commandcode");
  await s.anahtarKoy(ANT, "anthropic");
  for (const ek of [{}, { web: false }, { web: true, is: "yaz" }, { web: true, is: "ozet" }]) {
    const g = await (await s.sor({ anahtar: cc, model: "model-a", ...ek })).json();
    assert.equal(g.web, undefined);
  }
  assert.equal(gelen.length, 0, "the Claude key was never asked");
  assert.equal(s.modelCagrilari().length, 4);
  for (const c of s.modelCagrilari()) assert.equal(c.govde.messages[0].content, "Bugün yürürlükte olan asgari ücret nedir");
  await s.kapat();
});

test("Gemini: the prompt asks for at most 3 searches (the API has no hard cap)", async () => {
  const s = await kur();
  const anahtar = await s.anahtarKoy(GOOGLE, "google");
  await s.sor({ anahtar, model: "gemini-2.5-pro", web: true });
  const [c] = s.modelCagrilari();
  assert.ok(c.govde.contents[0].parts[0].text.includes("En fazla 3 web araması"));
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

test("an address of the Anthropic style is offered the Messages web_search tool (max_uses 3); a 400 from it means 'no such tool' and hands the question to a search key", async () => {
  const kayit = [];
  class Hata extends Error { constructor(m, status) { super(m); this.status = status; } }
  class Sdk {
    static AuthenticationError = class {};
    static PermissionDeniedError = class {};
    static RateLimitError = class {};
    static APIError = Hata;
    constructor() { this.beta = { messages: { stream: (g) => { kayit.push(g); return { on() {}, finalMessage: async () => { throw new Hata("unknown tool", 400); } }; } } }; }
  }
  await assert.rejects(() => modelCagir({ sdk: Sdk, anahtar: "k", model: "m", istem: "x", taban: "https://api.ornek.com", eforYok: true, web: true }), (e) => e.kod === "arama_araci_yok");
  assert.deepEqual(kayit[0].tools, [{ type: "web_search_20250305", name: "web_search", max_uses: 3 }]);
  // the same refusal without a tool is an ordinary failure
  await assert.rejects(() => modelCagir({ sdk: Sdk, anahtar: "k", model: "m", istem: "x", taban: "https://api.ornek.com", eforYok: true }), (e) => e.kod === "ulasilamadi");
});

// ---------- 2.22.3: a search-only key (Tavily) beside the model keys ----------
const TAVILY = "tvly-deneme-anahtari-000000000000001";
const DEEPSEEK = "sk-deneme-deepseek-anahtari-0000000001";
const SORU = "Bugün yürürlükte olan asgari ücret nedir? [TELEFON-1]";
const SAYFA_ISTEMI = `GÖREV\nSoru\n\nKURALLAR\n- kural\n\nDOSYA BİLGİLERİ\nGİZLİ DOSYA METNİ\n\nÖNCEKİ KONUŞMA\nESKİ KONUŞMA\n\nSORU\n${SORU}\n\nHatırlatma satırı.`;
const ikiAnahtar = async (secenek) => {
  const s = await kur(undefined, secenek);
  const ds = await s.anahtarKoy(DEEPSEEK, "deepseek");
  const t = await s.ist("/aktarici/anahtar", "PUT", { anahtar: TAVILY, saglayici: "tavily", ekle: true });
  assert.equal(t.status, 200);
  const tavilyCagrilari = () => s.disari.filter((c) => c.adres === "https://api.tavily.com/search");
  return { ...s, ds, tavilyCagrilari };
};

test("2.22.3: DeepSeek with a Tavily key: only the question is searched, DeepSeek writes the answer from the results, once", async () => {
  const s = await ikiAnahtar();
  const g = await (await s.sor({ anahtar: s.ds, model: "model-a", istem: SAYFA_ISTEMI, web: true })).json();
  assert.equal(g.text, "Yanıt metni");
  assert.deepEqual(g.web, { arandi: true, anahtarAdi: "Tavily", kaynaklar: [{ baslik: "Bakanlık duyurusu", adres: "https://www.csgb.gov.tr/t", alan: "csgb.gov.tr" }] });
  const t = s.tavilyCagrilari();
  assert.equal(t.length, 1);
  assert.deepEqual(t[0].govde, { query: "Bugün yürürlükte olan asgari ücret nedir?", search_depth: "basic", max_results: 5 });
  assert.equal(t[0].basliklar.authorization, `Bearer ${TAVILY}`);
  const c = s.modelCagrilari();
  assert.equal(c.length, 1);
  assert.equal("tools" in c[0].govde, false);
  assert.ok(c[0].govde.messages[0].content.includes("TAVILY BULGUSU"));
  await s.kapat();
});

test("2.22.3: the Tavily key is never a model key: not listed with them, no models, and alone it answers nothing", async () => {
  const s = await ikiAnahtar();
  const d = await (await s.ist("/aktarici/anahtar", "GET")).json();
  assert.equal(d.kendiListe.length, 1);
  assert.deepEqual(d.arama.map((x) => [x.kapsam, x.son4]), [["kendi", TAVILY.slice(-4)]]);
  assert.equal(JSON.stringify(d).includes(TAVILY), false);
  const m = await (await s.ist("/aktarici/anahtar/modeller", "GET")).json();
  assert.equal(m.gruplar.length, 1);
  assert.equal((await s.ist(`/aktarici/anahtar?id=${s.ds.split(":")[1]}`, "DELETE")).status, 200);
  assert.equal((await (await s.sor({ web: true, istem: SAYFA_ISTEMI })).json()).kod, "anahtar_yok");
  assert.equal((await s.ist("/aktarici/anahtar?id=tavily", "DELETE")).status, 200);
  assert.deepEqual((await (await s.ist("/aktarici/anahtar", "GET")).json()).arama, []);
  await s.kapat();
});

test("2.22.3: a refused, used-up or empty Tavily search is said; the answer still comes, and nothing else searches", async () => {
  for (const [secenek, neden] of [[{ tavilyDurum: 401 }, "anahtar_red"], [{ tavilyDurum: 432 }, "limit"], [{ tavilyDurum: 500 }, "ulasilamadi"], [{ tavilyBos: true }, "bos"]]) {
    const s = await ikiAnahtar(secenek);
    const g = await (await s.sor({ anahtar: s.ds, model: "model-a", istem: SAYFA_ISTEMI, web: true })).json();
    assert.equal(g.text, "Yanıt metni");
    assert.deepEqual(g.web, { arandi: false, yok: true, aramaYok: true, kaynaklar: [], neden });
    assert.deepEqual(s.modelCagrilari().map((c) => "tools" in c.govde), [false]);
    await s.kapat();
  }
});

test("2.22.3: Tavily is never asked from a file conversation, a task, or a request without a question block", async () => {
  const s = await ikiAnahtar();
  for (const govde of [{ web: false, istem: SAYFA_ISTEMI }, { web: true, is: "yaz", istem: SAYFA_ISTEMI }, { web: true, istem: "soru bloğu olmayan metin" }]) await s.sor({ anahtar: s.ds, model: "model-a", ...govde });
  assert.equal(s.tavilyCagrilari().length, 0);
  await s.kapat();
});

test("2.22.3: with a Tavily key even a provider with its own search is not given the tool; a key that is not Tavily's is refused as one", async () => {
  const s = await ikiAnahtar();
  const oa = await s.anahtarKoy(OPENAI, "openai");
  const g = await (await s.sor({ anahtar: oa, model: "gpt-5", istem: SAYFA_ISTEMI, web: true })).json();
  assert.equal(g.web.anahtarAdi, "Tavily");
  assert.equal(s.tavilyCagrilari().length, 1);
  assert.equal(s.disari.filter((c) => c.adres.endsWith("/responses")).length, 0);
  const y = await s.ist("/aktarici/anahtar", "PUT", { anahtar: DEEPSEEK, saglayici: "tavily", ekle: true });
  assert.equal(y.status, 400);
  assert.equal((await y.json()).kod, "tavily_anahtari");
  await s.kapat();
});

test("2.22.3: without a Tavily key, another key that searches for the chosen one is given only the question, never the history or the file block", async () => {
  const gelen = [];
  const s = await kur(async (a) => { gelen.push(a); return { text: "bulgu", model: "claude-haiku-5-5", kullanim: { girdi: 1, cikti: 1 }, web: { arandi: true, kaynaklar: [] } }; }, { araRed: true });
  const cc = await s.anahtarKoy("cc-deneme-anahtari-000000000000001", "commandcode");
  await s.anahtarKoy(ANT, "anthropic");
  await s.sor({ anahtar: cc, model: "model-a", istem: SAYFA_ISTEMI, web: true });
  assert.equal(gelen.length, 1);
  assert.ok(gelen[0].istem.includes("asgari ücret"));
  for (const yok of ["GİZLİ DOSYA METNİ", "ESKİ KONUŞMA", "KURALLAR"]) assert.equal(gelen[0].istem.includes(yok), false, yok);
  await s.kapat();
});

test("2.22.3: a question with nothing left to search is not searched, and says that rather than “nothing found”", async () => {
  const s = await ikiAnahtar();
  const g = await (await s.sor({ anahtar: s.ds, model: "model-a", istem: "GÖREV\nSoru\n\nSORU\n[TELEFON-1]\n\nHatırlatma satırı.", web: true })).json();
  assert.equal(g.web.neden, "soz_yok");
  assert.equal(s.tavilyCagrilari().length, 0);
  await s.kapat();
});
