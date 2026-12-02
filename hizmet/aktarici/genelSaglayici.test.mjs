// 2.20.1: "Başka (adresini yazın)" works for a provider the program never heard of. Shapes below are DOCUMENTED, not observed with a real key:
// OpenAI style list `{ object: "list", data: [{ id, object: "model" }] }` and error `{ error: { message, type, code } }`
// (platform.openai.com API reference); Anthropic style list `{ data: [{ type: "model", id, display_name }], has_more, first_id, last_id }` and error
// `{ type: "error", error: { type, message } }` with `x-api-key` + `anthropic-version` (docs.anthropic.com API reference). Detection makes GET calls only.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { aktariciKur, oturumImzala } from "./aktarici.mjs";
import { saglayiciBul, tabanTemizle } from "./saglayiciBul.mjs";
import { denemeler, rolleriCoz } from "./roller.mjs";

const SIR = "deneme-sirri";
const cerez = (e) => ({ cookie: `kcd_o=${oturumImzala(SIR, e, Date.now() + 60_000)}` });
const OAI_LISTE = { object: "list", data: [{ id: "m-bir", object: "model" }, { id: "m-iki", object: "model" }] };
const ANT_LISTE = { data: [{ type: "model", id: "k-bir", display_name: "K Bir" }], has_more: false, first_id: "k-bir", last_id: "k-bir" };
const OAI_RED = { error: { message: "Incorrect API key provided", type: "invalid_request_error", code: "invalid_api_key" } };
const ANT_RED = { type: "error", error: { type: "authentication_error", message: "invalid x-api-key" } };
const AK = "baska-saglayici-anahtari-0000000001";

test("addresses people paste are cut back to the base", () => {
  const t = tabanTemizle;
  assert.equal(t("https://api.ornek.com/v1"), "https://api.ornek.com/v1");
  assert.equal(t("https://api.ornek.com/v1/"), "https://api.ornek.com/v1");
  assert.equal(t("  https://api.ornek.com  "), "https://api.ornek.com");
  assert.equal(t("https://api.ornek.com/v1/chat/completions"), "https://api.ornek.com/v1");
  assert.equal(t("https://api.ornek.com/v1/models?x=1#a"), "https://api.ornek.com/v1");
  assert.equal(t("https://api.ornek.com/anthropic/v1/messages"), "https://api.ornek.com/anthropic/v1");
  assert.equal(t("https://api.ornek.com/api/paas/v4/chat/completions/"), "https://api.ornek.com/api/paas/v4");
  assert.equal(t("api.ornek.com/v1"), "https://api.ornek.com/v1");
  assert.equal(t(""), null);
  assert.equal(t("bu bir adres degil"), null);
});

const yanitlar = (tablo) => {
  const cagrilar = [];
  const getir = async (adres, init = {}) => {
    cagrilar.push({ adres: String(adres), yontem: init.method ?? "GET", baslik: init.headers });
    const r = tablo(String(adres), init.headers ?? {});
    if (r instanceof Error) throw r;
    return r;
  };
  return { getir, cagrilar };
};
const json = (g, durum = 200) => Response.json(g, { status: durum });

test("detection: OpenAI style list at the base, or at /v1 after a 404; GET only", async () => {
  const a = yanitlar((u) => (u === "https://api.ornek.com/models" ? json({ error: { message: "not found" } }, 404) : u === "https://api.ornek.com/v1/models" ? json(OAI_LISTE) : json({}, 404)));
  assert.deepEqual(await saglayiciBul({ taban: "https://api.ornek.com", anahtar: AK, getir: a.getir }), { durum: "bulundu", taban: "https://api.ornek.com/v1", bicim: "openai", modeller: ["m-bir", "m-iki"] });
  assert.ok(a.cagrilar.every((c) => c.yontem === "GET"));
  assert.equal(a.cagrilar[0].baslik.authorization, `Bearer ${AK}`);
});

test("detection: Anthropic style list found by the key header where Bearer is refused; the root is kept without /v1", async () => {
  const a = yanitlar((u, b) => (u === "https://gecit.ornek.com/anthropic/v1/models" ? (b["x-api-key"] === AK ? json(ANT_LISTE) : json(ANT_RED, 401)) : json({}, 404)));
  const s = await saglayiciBul({ taban: "https://gecit.ornek.com/anthropic", anahtar: AK, getir: a.getir });
  assert.deepEqual(s, { durum: "bulundu", taban: "https://gecit.ornek.com/anthropic", bicim: "anthropic", modeller: ["k-bir"] });
  assert.ok(a.cagrilar.every((c) => c.yontem === "GET"));
});

test("detection: a refused key says the provider's own words, in either format", async () => {
  const o = await saglayiciBul({ taban: "https://api.ornek.com/v1", anahtar: AK, getir: yanitlar(() => json(OAI_RED, 401)).getir });
  assert.deepEqual([o.durum, o.bicim, o.ayrinti], ["red", "openai", "Incorrect API key provided"]);
  const n = await saglayiciBul({ taban: "https://api.ornek.com/v1", anahtar: AK, getir: yanitlar(() => json(ANT_RED, 401)).getir });
  assert.deepEqual([n.durum, n.bicim, n.ayrinti], ["red", "anthropic", "invalid x-api-key"]);
});

test("detection: an API without a list, a page that is no API, and an address nobody answers", async () => {
  assert.equal((await saglayiciBul({ taban: "https://api.ornek.com/v1", anahtar: AK, getir: yanitlar(() => json({ error: { message: "no route" } }, 404)).getir })).durum, "liste_yok");
  assert.equal((await saglayiciBul({ taban: "https://www.ornek.com", anahtar: AK, getir: yanitlar(() => new Response("<html>hi</html>", { status: 200, headers: { "content-type": "text/html" } })).getir })).durum, "api_degil");
  assert.equal((await saglayiciBul({ taban: "https://www.ornek.com", anahtar: AK, getir: yanitlar(() => new Response("<html>nope</html>", { status: 404, headers: { "content-type": "text/html" } })).getir })).durum, "api_degil");
  assert.equal((await saglayiciBul({ taban: "https://yok.ornek.com", anahtar: AK, getir: yanitlar(() => new Error("ENOTFOUND")).getir })).durum, "ulasilamadi");
});

async function kur({ tablo, model } = {}) {
  const veri = mkdtempSync(join(tmpdir(), "gs-"));
  writeFileSync(join(veri, "ayar.json"), JSON.stringify({ oturumSirri: SIR, dbCanli: true, istemciId: "i", istemciSirri: "s", yoneticiler: ["sahip@example.test"] }));
  writeFileSync(join(veri, "jeton.json"), JSON.stringify({ yenileme: "r" }));
  const a = yanitlar((u, b) => {
    const r = tablo?.(u, b);
    if (r) return r;
    if (u.endsWith("/chat/completions") || u.endsWith("/messages")) return json({ model: "m", choices: [{ message: { content: "tamam" }, finish_reason: "stop" }] });
    return json({}, 404);
  });
  const ham = a.getir;
  const getir = async (u, i = {}) => { const y = await ham(u, i); a.cagrilar.at(-1).govde = i.body ? JSON.parse(i.body) : null; return y; };
  const modelCagrilari = [];
  const { sunucu } = aktariciKur({ veri, sayfa: join(veri, "yok.html"), port: 0, getir, cozucu: async () => [{ address: "93.184.216.34", family: 4 }], model: model ?? (async (g) => (modelCagrilari.push(g), { text: "tamam", model: g.model, kullanim: { girdi: 1, cikti: 1 } })) });
  await new Promise((r) => sunucu.listen(0, "127.0.0.1", r));
  const taban = `http://127.0.0.1:${sunucu.address().port}`;
  const ist = (yol, yontem, govde) => fetch(taban + yol, { method: yontem, headers: { ...cerez("sahip@example.test"), origin: "http://localhost:0", "content-type": "application/json" }, ...(govde ? { body: JSON.stringify(govde) } : {}) });
  return { ist, cagrilar: a.cagrilar, modelCagrilari, kapat: () => new Promise((r) => sunucu.close(r)) };
}
const ekle = (s, govde) => s.ist("/aktarici/anahtar?kapsam=ofis", "PUT", { ekle: true, ...govde });

test("three keys, one known and two 'Başka' at different addresses, stay apart: each question goes to its own address with its own key", async () => {
  const N = "nvapi-deneme-anahtari-000000002-WXYZ";
  const s = await kur({ tablo: (u) => (u === "https://integrate.api.nvidia.com/v1/models" ? json(OAI_LISTE) : u.startsWith("https://bir.ornek.com/") && u.endsWith("/models") ? json(OAI_LISTE) : u.startsWith("https://iki.ornek.com/") && u.endsWith("/models") ? json(OAI_LISTE) : null) });
  try {
    const n = await (await ekle(s, { anahtar: N })).json();
    const b1 = await (await ekle(s, { anahtar: "bir-anahtari-0000000000000001", saglayici: "diger", taban: "https://bir.ornek.com/v1/chat/completions" })).json();
    const b2 = await (await ekle(s, { anahtar: "iki-anahtari-0000000000000002", saglayici: "diger", taban: "https://iki.ornek.com/v1/" })).json();
    // the answer to an add names the NEW key, not the first one
    assert.deepEqual([b1.ozet.id, b2.ozet.id, n.ozet.id].map(Boolean), [true, true, true]);
    assert.equal(b1.ozet.id, b1.id);
    assert.equal(b2.ozet.id, b2.id);
    assert.deepEqual(b2.bulgu, { durum: "bulundu", modelSayisi: 2 });
    s.cagrilar.length = 0;
    await s.ist("/aktarici/model", "POST", { istem: "Soru", anahtar: `ofis:${b1.id}`, model: "m-bir" });
    await s.ist("/aktarici/model", "POST", { istem: "Soru", anahtar: `ofis:${b2.id}`, model: "m-bir" });
    assert.deepEqual(s.cagrilar.map((c) => [c.adres, c.baslik.authorization]), [["https://bir.ornek.com/v1/chat/completions", "Bearer bir-anahtari-0000000000000001"], ["https://iki.ornek.com/v1/chat/completions", "Bearer iki-anahtari-0000000000000002"]]);
    const m = await (await s.ist("/aktarici/anahtar/modeller", "GET")).json();
    assert.deepEqual(m.gruplar.map((x) => x.saglayici).sort(), ["diger", "diger", "nvidia"]);
    // roles: a candidate of "Başka" names its key, so the right one is used even with the same model name
    const rol = rolleriCoz(JSON.stringify({ roller: [{ id: "r", ad: "R", varsayilanEfor: "ise_gore", adaylar: [{ saglayici: "diger", model: "m-bir", ucretli: true, anahtar: `ofis:${b2.id}` }, { saglayici: "nvidia", model: "x" }] }] }))[0];
    const tam = [{ id: n.id, saglayici: "nvidia", anahtar: N }, { id: b1.id, saglayici: "diger", taban: "https://bir.ornek.com/v1", anahtar: "1" }, { id: b2.id, saglayici: "diger", taban: "https://iki.ornek.com/v1", anahtar: "2" }];
    assert.deepEqual(denemeler(rol, tam).map((d) => d.kayit.id), [b2.id, n.id]);
    // the old Hızlı/Ayrıntılı form names a key too: converted, it keeps it
    const eski = rolleriCoz(JSON.stringify({ hizli: { anahtar: `ofis:${b1.id}`, model: "m-bir" } }), () => "diger")[0];
    assert.equal(eski.adaylar[0].anahtar, `ofis:${b1.id}`);
  } finally {
    await s.kapat();
  }
});

test("an Anthropic style address is stored with its format and questions go through the Anthropic interface at that root", async () => {
  const s = await kur({ tablo: (u, b) => (u === "https://gecit.ornek.com/anthropic/v1/models" ? (b["x-api-key"] ? json(ANT_LISTE) : json(ANT_RED, 401)) : null) });
  try {
    const k = await (await ekle(s, { anahtar: AK, saglayici: "diger", taban: "https://gecit.ornek.com/anthropic" })).json();
    assert.equal(k.bulgu.durum, "bulundu");
    await s.ist("/aktarici/model", "POST", { istem: "Soru", anahtar: `ofis:${k.id}`, model: "k-bir" });
    assert.deepEqual([s.modelCagrilari.at(-1).taban, s.modelCagrilari.at(-1).model, s.modelCagrilari.at(-1).anahtar], ["https://gecit.ornek.com/anthropic", "k-bir", AK]);
    assert.ok(s.cagrilar.every((c) => c.yontem === "GET"));
  } finally {
    await s.kapat();
  }
});

test("outcomes of adding: refused key, not an API, unreachable, bad address; nothing is stored for any of them", async () => {
  const kotu = [
    [(u) => json(OAI_RED, 401), 400, { kod: "anahtar_red", ayrinti: "Incorrect API key provided" }],
    [() => new Response("<html></html>", { headers: { "content-type": "text/html" } }), 400, { kod: "adres_api_degil" }],
    [() => new Error("ENOTFOUND"), 400, { kod: "adres_ulasilamadi" }],
  ];
  for (const [tablo, durum, govde] of kotu) {
    const s = await kur({ tablo });
    try {
      const y = await ekle(s, { anahtar: AK, saglayici: "diger", taban: "https://api.ornek.com/v1" });
      assert.equal(y.status, durum);
      assert.deepEqual(await y.json(), govde);
      assert.deepEqual((await (await s.ist("/aktarici/anahtar", "GET")).json()).ofisListe, []);
    } finally {
      await s.kapat();
    }
  }
  const s = await kur();
  try {
    for (const a of ["http://api.ornek.com/v1", "https://localhost/v1", "https://169.254.169.254/v1"]) assert.equal((await ekle(s, { anahtar: AK, saglayici: "diger", taban: a })).status, 400, a);
  } finally {
    await s.kapat();
  }
});

test("an address with no model list asks for a model name, keeps 'not tried yet', and only the explicit short question sends one real request of at most 5 tokens", async () => {
  const s = await kur({ tablo: (u) => (u.endsWith("/models") ? json({ error: { message: "no route" } }, 404) : null) });
  try {
    const bos = await ekle(s, { anahtar: AK, saglayici: "diger", taban: "https://api.ornek.com/v1" });
    assert.deepEqual([bos.status, (await bos.json()).kod], [400, "model_gerek"]);
    const k = await (await ekle(s, { anahtar: AK, saglayici: "diger", taban: "https://api.ornek.com/v1", model: "yazilan-model" })).json();
    assert.equal(k.bulgu.durum, "liste_yok");
    const g = await (await s.ist("/aktarici/anahtar", "GET")).json();
    assert.equal(g.ofisListe[0].saglik, null);
    assert.equal(g.ofisListe[0].denemeYok, true);
    assert.ok(s.cagrilar.every((c) => c.yontem === "GET")); // adding and the free "Dene" never send a question
    assert.deepEqual(await (await s.ist("/aktarici/anahtar/dene", "POST", { anahtar: `ofis:${k.id}`, ucretsiz: true })).json(), { denenemedi: true });
    assert.ok(s.cagrilar.every((c) => c.yontem === "GET"));
    s.cagrilar.length = 0;
    const y = await (await s.ist("/aktarici/anahtar/dene", "POST", { anahtar: `ofis:${k.id}`, kisa: true })).json();
    assert.equal(y.calisiyor, true);
    const posts = s.cagrilar.filter((c) => c.yontem === "POST");
    assert.equal(posts.length, 1);
    assert.deepEqual([posts[0].govde.model, posts[0].govde.max_tokens], ["yazilan-model", 5]);
    assert.equal((await (await s.ist("/aktarici/anahtar", "GET")).json()).ofisListe[0].saglik.durum, "calisiyor");
  } finally {
    await s.kapat();
  }
});

test("Z.AI: the short question is offered the same way, uses a documented free model, one request of at most 5 tokens, never automatic", async () => {
  const s = await kur();
  try {
    const z = await (await ekle(s, { anahtar: "0123456789abcdef0123456789abcdef.AbCdEfGh", saglayici: "zai" })).json();
    assert.equal(s.cagrilar.length, 0);
    assert.equal((await (await s.ist("/aktarici/anahtar", "GET")).json()).ofisListe[0].denemeYok, true);
    await s.ist("/aktarici/anahtar/dene", "POST", { anahtar: `ofis:${z.id}`, kisa: true });
    const posts = s.cagrilar.filter((c) => c.yontem === "POST");
    assert.equal(posts.length, 1);
    assert.deepEqual([posts[0].adres, posts[0].govde.model, posts[0].govde.max_tokens], ["https://api.z.ai/api/paas/v4/chat/completions", "glm-4.7-flash", 5]);
  } finally {
    await s.kapat();
  }
});

test("the short question: an answer cut at 5 tokens (finish_reason length) still means the key and model work", async () => {
  const s = await kur({ tablo: (u) => (u.endsWith("/models") ? json({ error: { message: "no route" } }, 404) : u.endsWith("/chat/completions") ? json({ model: "m", choices: [{ message: { content: "tam" }, finish_reason: "length" }] }) : null) });
  try {
    const k = await (await ekle(s, { anahtar: AK, saglayici: "diger", taban: "https://api.ornek.com/v1", model: "yazilan-model" })).json();
    const y = await (await s.ist("/aktarici/anahtar/dene", "POST", { anahtar: `ofis:${k.id}`, kisa: true })).json();
    assert.equal(y.calisiyor, true);
  } finally {
    await s.kapat();
  }
});
