// node --test hizmet/aktarici/roller.test.mjs
// 19-S-01 roles resolve on the server; 19-S-02 the automatic next choice inside the role's own list; 19-S-03 key health.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { aktariciKur, modelListesi, oturumImzala, MODELLER } from "./aktarici.mjs";
import { rolleriCoz, denemeler } from "./roller.mjs";
import { rolCalistir } from "./rolCalistir.mjs";
import * as sureSabitleri from "./rolCalistir.mjs";
import { ofisli } from "./testOfis.mjs";

const SIR = "deneme-sirri";
const YONETICI = "sahip@example.test";
const cerez = (eposta) => ({ cookie: `kcd_o=${oturumImzala(SIR, eposta, Date.now() + 7 * 86_400_000)}`, origin: "http://localhost:0" });
const acik = [];
after(() => { for (const s of acik) { s.closeAllConnections?.(); s.close(); } });

const ANT_A = { id: "o1", saglayici: "anthropic", anahtar: "sk-ant-ofis-anahtari-0001-AAAA", ad: "Ofis Claude", model: "claude-sonnet-5-5", tarih: "2026-11-24" };
const ANT_B = "sk-ant-ofis-anahtari-0002-BBBB";
const NV = { id: "o2", saglayici: "nvidia", anahtar: "nvapi-deneme-anahtari-000000002-WXYZ", ad: "Nvidia", model: "a-model", tarih: "2026-11-24" };

const ROLLER = { roller: [
  { id: "hizli", ad: "Hızlı", varsayilanEfor: "ise_gore", adaylar: [{ saglayici: "anthropic", model: "claude-sonnet-5-5", ucretli: true }, { saglayici: "nvidia", model: "yedek-model", ucretli: false }] },
  { id: "tek", ad: "Tek", varsayilanEfor: "low", adaylar: [{ saglayici: "anthropic", model: "claude-haiku-5-5", ucretli: true }] },
] };

/** A relay whose office has the roles in its AYARLAR tab, `anahtarlar` as office keys, `model` for Anthropic and `getir` for the rest. */
async function kur({ ayarMetni = JSON.stringify(ROLLER), anahtarlar = [ANT_A, NV], model, getir = async () => new Response("{}"), simdi = () => Date.now() } = {}) {
  const cagrilar = [];
  const o = await ofisli(getir, [[1, "AYARLAR", [["ANAHTAR", "DEĞER"], ...(ayarMetni === null ? [] : [["asistanModelleri", ayarMetni]])]]]);
  const veri = mkdtempSync(join(tmpdir(), "rol-"));
  writeFileSync(join(veri, "ayar.json"), JSON.stringify({ oturumSirri: SIR, dbCanli: true, istemciId: "i", istemciSirri: "s", baglanti: "bag", yoneticiler: [YONETICI] }));
  writeFileSync(join(veri, "anahtarlar.json"), JSON.stringify({ ofis: { anahtarlar } }));
  const varsayilan = async (g) => (cagrilar.push(g), { text: "Yanıt", model: g.model, kullanim: { girdi: 1, cikti: 1 } });
  const { sunucu } = aktariciKur({ veri, sayfa: join(veri, "yok.html"), port: 0, getir: o.getir, simdi, cozucu: async () => [{ address: "93.184.216.34", family: 4 }], model: async (g) => (model ? model(g, cagrilar) : varsayilan(g)) });
  await new Promise((r) => sunucu.listen(0, "127.0.0.1", r));
  acik.push(sunucu);
  const taban = `http://127.0.0.1:${sunucu.address().port}`;
  const iste = (kim, yol, yontem = "GET", govde) => fetch(`${taban}/aktarici${yol}`, { method: yontem, headers: { ...cerez(kim), ...(govde ? { "content-type": "application/json" } : {}) }, body: govde ? JSON.stringify(govde) : undefined });
  const sor = (kim, govde) => iste(kim, "/model", "POST", govde);
  return { cagrilar, iste, sor, o };
}
const satirlar = async (y) => (await y.text()).split("\n").filter(Boolean).map((s) => JSON.parse(s));

// ---------- 19-S-01 ----------

test("19-S-01: a role resolves to the office key of its provider, and still does after the key is replaced by another key of the same provider", async () => {
  const m = await kur();
  let y = await m.sor("a@example.test", { rol: "hizli", istem: "x" });
  assert.equal(y.status, 200);
  assert.deepEqual(await y.json(), { text: "Yanıt", model: "claude-sonnet-5-5", rolAdi: "Hızlı", yedek: false });
  assert.equal(m.cagrilar.at(-1).anahtar, ANT_A.anahtar);
  // "Anahtarı yenile": the secret is swapped, the key keeps its id and name
  y = await m.iste(YONETICI, "/anahtar?kapsam=ofis", "PUT", { id: "o1", anahtar: ANT_B, yenile: true });
  assert.equal(y.status, 200);
  const l = (await y.json()).liste.find((k) => k.id === "o1");
  assert.deepEqual([l.ad, l.saglayici, l.model, l.son4], ["Ofis Claude", "anthropic", "claude-sonnet-5-5", "BBBB"]);
  y = await m.sor("b@example.test", { rol: "hizli", istem: "x" });
  assert.equal((await y.json()).model, "claude-sonnet-5-5");
  assert.equal(m.cagrilar.at(-1).anahtar, ANT_B);
  // a key of ANOTHER provider cannot take its place; a member cannot renew an office key
  assert.equal((await m.iste(YONETICI, "/anahtar?kapsam=ofis", "PUT", { id: "o1", anahtar: "nvapi-baska-saglayici-anahtari-0003", yenile: true })).status, 400);
  assert.equal((await m.iste("a@example.test", "/anahtar?kapsam=ofis", "PUT", { id: "o1", anahtar: ANT_B + "x", yenile: true })).status, 403);
  // the old key is gone for good: removing it and adding a different one of the same provider leaves the role working
  await m.iste(YONETICI, "/anahtar?kapsam=ofis&id=o1", "DELETE");
  await m.iste(YONETICI, "/anahtar?kapsam=ofis", "PUT", { ekle: true, anahtar: "sk-ant-ofis-anahtari-0009-ZZZZ" });
  y = await m.sor("c@example.test", { rol: "hizli", istem: "x" });
  assert.equal(y.status, 200);
  assert.equal(m.cagrilar.at(-1).anahtar, "sk-ant-ofis-anahtari-0009-ZZZZ");
});

test("19-S-01: the old setting (an office key and a model for Hızlı and Ayrıntılı) is still read and converted", async () => {
  const eski = JSON.stringify({ hizli: { anahtar: "ofis:o1", model: "claude-haiku-5-5" }, ayrintili: "ofis:o2|b-model" });
  const m = await kur({ ayarMetni: eski });
  const r = (await (await m.iste("a@example.test", "/roller")).json()).roller;
  assert.deepEqual(r.map((x) => [x.id, x.ad, x.adaylar.map((a) => [a.saglayici, a.model])]), [["hizli", "Hızlı", [["anthropic", "claude-haiku-5-5"]]], ["ayrintili", "Ayrıntılı", [["nvidia", "b-model"]]]]);
  const y = await m.sor("a@example.test", { rol: "hizli", istem: "x" });
  assert.equal((await y.json()).model, "claude-haiku-5-5");
  assert.deepEqual(rolleriCoz(eski, (ref) => (ref === "ofis:o1" ? "anthropic" : null)).map((x) => x.id), ["hizli"]);
  assert.deepEqual(rolleriCoz("kırık{", () => "anthropic"), []);
});

test("19-S-01: the role list route and the model route say no like their neighbours: signed out 401, unknown role 404, no key of the provider 409", async () => {
  const m = await kur({ anahtarlar: [NV] });
  const taban = `http://127.0.0.1:${acik.at(-1).address().port}/aktarici`;
  assert.equal((await fetch(`${taban}/roller`, { headers: { origin: "http://localhost:0" } })).status, 401);
  assert.equal((await fetch(`${taban}/model`, { method: "POST", headers: { origin: "http://localhost:0" }, body: "{}" })).status, 401);
  assert.equal((await m.sor("a@example.test", { rol: "yok", istem: "x" })).status, 404);
  // a role whose only candidate has no usable key of its provider is refused as "no key"
  const y = await m.sor("a@example.test", { rol: "tek", istem: "x" });
  assert.equal(y.status, 409);
  assert.equal((await y.json()).kod, "anahtar_yok");
  // the list shows which candidates have a usable key and never a key
  const l = (await (await m.iste("a@example.test", "/roller")).json()).roller.find((r) => r.id === "hizli");
  assert.deepEqual(l.adaylar.map((a) => [a.saglayici, a.kullanilabilir]), [["anthropic", false], ["nvidia", true]]);
  assert.equal(JSON.stringify(l).includes("nvapi"), false);
});

// ---------- 19-S-02 ----------

test("19-S-02: a refused first model (401) hands over to the second of the role; the last stream line says which and that it was the next choice", async () => {
  const m = await kur({
    model: async (g, c) => { c.push(g); throw { kod: "anahtar_red" }; },
    getir: async (adres, init = {}) => {
      if (!String(adres).endsWith("/chat/completions")) return new Response("{}");
      const g = JSON.parse(init.body);
      return new Response(`data: ${JSON.stringify({ model: g.model, choices: [{ delta: { content: "Merhaba" } }] })}\n\ndata: ${JSON.stringify({ choices: [{ delta: {}, finish_reason: "stop" }] })}\n\ndata: [DONE]\n\n`, { headers: { "content-type": "text/event-stream" } });
    },
  });
  const y = await m.sor("a@example.test", { rol: "hizli", istem: "x", akis: true });
  const s = await satirlar(y);
  assert.deepEqual(s.filter((x) => x.p).map((x) => x.p).join(""), "Merhaba");
  assert.deepEqual(s.at(-1), { bitti: true, model: "yedek-model", rolAdi: "Hızlı", yedek: true });
  assert.deepEqual(m.cagrilar.map((c) => c.model), ["claude-sonnet-5-5"]);
});

test("19-S-02: a model that is not in the role is never called, whatever the request says; the whole list failing ends with the last error", async () => {
  const m = await kur({
    model: async (g, c) => { c.push(g); throw { kod: "limit" }; },
    getir: async (adres, init = {}) => {
      if (String(adres).endsWith("/chat/completions")) { m.cagrilar.push({ model: JSON.parse(init.body).model, uyumlu: true }); return new Response("{}", { status: 429 }); }
      return new Response("{}");
    },
  });
  const y = await m.sor("a@example.test", { rol: "hizli", istem: "x", akis: true, model: "claude-opus-5-5", anahtar: "ofis:o2" });
  const s = await satirlar(y);
  assert.deepEqual(s.at(-1), { kod: "limit" });
  assert.deepEqual(m.cagrilar.map((c) => c.model), ["claude-sonnet-5-5", "yedek-model"]);
});

test("19-S-02: nothing is retried once the first piece of text has gone out", async () => {
  const m = await kur({ model: async (g, c) => { c.push(g); g.yaz("Başladı"); throw { kod: "limit" }; } });
  const s = await satirlar(await m.sor("a@example.test", { rol: "hizli", istem: "x", akis: true }));
  assert.deepEqual(s.filter((x) => x.p), [{ p: "Başladı" }]);
  assert.deepEqual(s.at(-1), { kod: "limit" });
  assert.equal(m.cagrilar.length, 1);
});

test("19-S-02: a provider silent for the first limit is left for the next one; thinking gives the model its longer wait; the last one is given the longest", async () => {
  const sureler = { ilkYasam: 40, metinBekle: 120, sonIlkYasam: 400 };
  const bekle = (ms, sinyal) => new Promise((coz, red) => { const t = setTimeout(coz, ms); sinyal.addEventListener("abort", () => { clearTimeout(t); red({ kod: "durduruldu" }); }, { once: true }); });
  const d = (adayNo) => ({ adayNo, aday: {}, kayit: {} });
  // silent first: left after the limit, the second answers
  const cagrilan = [];
  let r = await rolCalistir({ denemeler: [d(0), d(1)], sureler, cagir: async (x, { sinyal }) => { cagrilan.push(x.adayNo); if (x.adayNo === 0) await bekle(5000, sinyal); return "tamam"; } });
  assert.deepEqual([r.sonuc, r.yedek, cagrilan], ["tamam", true, [0, 1]]);
  // thinking arrives in time: the first is NOT left at the first limit, it has the longer wait for its text
  r = await rolCalistir({ denemeler: [d(0), d(1)], sureler, cagir: async (x, { sinyal, dusun, yaz }) => { dusun(); await bekle(80, sinyal); yaz("metin"); return `m${x.adayNo}`; } });
  assert.deepEqual([r.sonuc, r.yedek], ["m0", false]);
  // thinking that never turns into text is left after the longer wait
  r = await rolCalistir({ denemeler: [d(0), d(1)], sureler, cagir: async (x, { sinyal, dusun }) => { if (x.adayNo === 0) { dusun(); await bekle(5000, sinyal); } return `m${x.adayNo}`; } });
  assert.deepEqual([r.sonuc, r.yedek], ["m1", true]);
  // the last candidate has nobody to hand over to: it is waited for past the short limit
  r = await rolCalistir({ denemeler: [d(0)], sureler, cagir: async (x, { sinyal }) => { await bekle(150, sinyal); return "gec ama geldi"; } });
  assert.equal(r.sonuc, "gec ama geldi");
  await assert.rejects(() => rolCalistir({ denemeler: [d(0)], sureler: { ...sureler, sonIlkYasam: 30 }, cagir: async (x, { sinyal }) => { await bekle(5000, sinyal); } }), (e) => e.kod === "zaman_asimi");
  // a refusal of the content or a stop by the person is not a reason to try another model
  const kodlar = [];
  await assert.rejects(() => rolCalistir({ denemeler: [d(0), d(1)], sureler, cagir: async (x) => { kodlar.push(x.adayNo); throw { kod: "model_reddetti" }; } }), (e) => e.kod === "model_reddetti");
  assert.deepEqual(kodlar, [0]);
});

test("19-S-02 (05.12.2026): a deeply thinking model is not cut off while it keeps showing signs of life, but it cannot think for ever", async () => {
  const sureler = { ilkYasam: 40, metinBekle: 70, dusunmeAzami: 400, sonIlkYasam: 400 };
  const bekle = (ms, sinyal) => new Promise((coz, red) => { const t = setTimeout(coz, ms); sinyal.addEventListener("abort", () => { clearTimeout(t); red({ kod: "durduruldu" }); }, { once: true }); });
  const d = (adayNo) => ({ adayNo, aday: {}, kayit: {} });
  // a sign every 30 ms for 180 ms: far past the silence limit in all, never silent for that long
  let r = await rolCalistir({ denemeler: [d(0), d(1)], sureler, cagir: async (x, { sinyal, dusun, yaz }) => { for (let i = 0; i < 6; i++) { dusun(); await bekle(30, sinyal); } yaz("metin"); return `m${x.adayNo}`; } });
  assert.deepEqual([r.sonuc, r.yedek], ["m0", false]);
  // signs for ever and never a word: left when the thinking has taken all it may
  const t0 = Date.now();
  r = await rolCalistir({ denemeler: [d(0), d(1)], sureler, cagir: async (x, { sinyal, dusun }) => { if (x.adayNo === 0) for (;;) { dusun(); await bekle(30, sinyal); } return `m${x.adayNo}`; } });
  assert.deepEqual([r.sonuc, r.yedek], ["m1", true]);
  assert.ok(Date.now() - t0 >= 380, "not before the cap");
  // the real limits leave room for deep thought
  assert.ok(sureSabitleri.ILK_YASAM_MS >= 45_000);
  assert.ok(sureSabitleri.SON_ILK_YASAM_MS >= 300_000);
  assert.ok(sureSabitleri.DUSUNME_SESSIZ_MS >= 180_000);
  assert.ok(sureSabitleri.DUSUNME_AZAMI_MS >= 600_000);
});

test("19-S-02: a plain (not streamed) answer also moves on to the role's next model and reports it", async () => {
  const m = await kur({ model: async (g, c) => { c.push(g); throw { kod: "saglayici_hata" }; }, getir: async (adres, init = {}) => String(adres).endsWith("/chat/completions") ? new Response(JSON.stringify({ model: "yedek-model", choices: [{ message: { content: "Selam" }, finish_reason: "stop" }], usage: {} })) : new Response("{}") });
  const y = await m.sor("a@example.test", { rol: "hizli", istem: "x" });
  assert.deepEqual(await y.json(), { text: "Selam", model: "yedek-model", rolAdi: "Hızlı", yedek: true });
});

test("a role never lowers the effort: an old setting's own effort is not looked at", async () => {
  const m = await kur();
  await m.sor("a@example.test", { rol: "tek", istem: "x" });
  await m.sor("b@example.test", { rol: "hizli", istem: "x", is: "duzenle", eforOnerisi: "medium" });
  assert.deepEqual(m.cagrilar.map((c) => c.efor), ["xhigh", "xhigh"]);
});

// ---------- 19-S-03 ----------

/** Providers' free list call for the health tests; answers by the key; records every address that is called. */
function listeGetir(durumlar, kayit) {
  return async (adres, init = {}) => {
    kayit.push(String(adres));
    const anahtar = init.headers?.["x-api-key"] ?? String(init.headers?.authorization ?? "").replace("Bearer ", "");
    const d = durumlar[anahtar] ?? 200;
    return new Response(d === 200 ? JSON.stringify({ data: [{ id: "claude-sonnet-5-5" }] }) : "{}", { status: d });
  };
}
const URETIM = /chat\/completions|\/v1\/messages/;

test("19-S-03: an office key is tried when it is added with the provider's FREE list call only; the verdict (reddedildi, limit_dolu, çalışıyor) and its time come back with the key list", async () => {
  const adresler = [];
  const m = await kur({ anahtarlar: [], getir: listeGetir({ "sk-ant-yeni-anahtar-red-0000-RRRR": 401, "sk-ant-yeni-anahtar-limit-000-LLLL": 429 }, adresler), model: async (g, c) => { c.push(g); return { text: "x", model: g.model }; } });
  const ekle = async (anahtar) => (await (await m.iste(YONETICI, "/anahtar?kapsam=ofis", "PUT", { ekle: true, anahtar })).json()).liste.find((k) => k.son4 === anahtar.slice(-4));
  assert.equal((await ekle("sk-ant-ofis-anahtari-0001-AAAA")).saglik.durum, "calisiyor");
  assert.equal((await ekle("sk-ant-yeni-anahtar-red-0000-RRRR")).saglik.durum, "reddedildi");
  const l = await ekle("sk-ant-yeni-anahtar-limit-000-LLLL");
  assert.equal(l.saglik.durum, "limit_dolu");
  assert.match(l.saglik.zaman, /^\d{4}-\d\d-\d\dT/);
  assert.equal(JSON.stringify(l).includes("sk-ant"), false);
  // no question to any model was sent: the model function never ran, and no generation address was called
  assert.equal(m.cagrilar.length, 0);
  assert.equal(adresler.some((a) => URETIM.test(a)), false);
  assert.ok(adresler.length >= 3 && adresler.every((a) => /\/models/.test(a)));
  // a rejected key is not used by a role; the working one is
  const y = await m.sor("a@example.test", { rol: "tek", istem: "x" });
  assert.equal(y.status, 200);
  assert.deepEqual(m.cagrilar.map((c) => c.anahtar), ["sk-ant-ofis-anahtari-0001-AAAA"]);
});

test("19-S-03: once a day, on the first administrator visit, every office key is tried again with the free call only; a member's visit tries nothing; the daily check never reaches a generation address", async () => {
  let an = Date.parse("2026-12-01T09:00:00Z");
  const adresler = [];
  const m = await kur({ anahtarlar: [ANT_A, NV], simdi: () => an, getir: listeGetir({}, adresler), model: async (g, c) => { c.push(g); return { text: "x", model: g.model }; } });
  await m.iste("uye@example.test", "/anahtar");
  assert.equal(adresler.length, 0);
  let l = (await (await m.iste(YONETICI, "/anahtar")).json()).ofisListe;
  assert.equal(l.every((k) => k.saglik?.durum === "calisiyor"), true);
  const ilk = adresler.length;
  assert.equal(ilk, 2);
  await m.iste(YONETICI, "/anahtar");
  assert.equal(adresler.length, ilk, "the same day: no second try");
  an += 24 * 3600 * 1000;
  l = (await (await m.iste(YONETICI, "/anahtar")).json()).ofisListe;
  assert.equal(adresler.length, ilk * 2);
  assert.equal(l[0].saglik.zaman.slice(0, 10), "2026-12-02");
  assert.equal(adresler.some((a) => URETIM.test(a)), false, "no chat or generation address was called");
  assert.equal(m.cagrilar.length, 0, "no question was put to any model");
});

test("19-S-03: a provider with no free call gets no verdict from a check (henüz denenmedi); a REFUSED real request marks the key reddedildi", async () => {
  const m = await kur({
    anahtarlar: [ANT_A],
    getir: async (a) => new Response("{}", { status: String(a).includes("api.anthropic.com") ? 404 : 200 }),
    model: async (g, c) => { c.push(g); if (c.length === 1) throw { kod: "anahtar_red" }; return { text: "Yanıt", model: g.model }; },
  });
  let l = (await (await m.iste(YONETICI, "/anahtar")).json()).ofisListe;
  assert.equal(l[0].saglik, null, "no free call: no verdict");
  const y = await m.sor("a@example.test", { rol: "tek", istem: "x" });
  assert.equal(y.status, 401, "the only key was refused: no other key to hand over to");
  l = (await (await m.iste(YONETICI, "/anahtar")).json()).ofisListe;
  assert.equal(l[0].saglik.durum, "reddedildi");
});

test("19-S-03: an Anthropic key lists its models from the provider, with the built-in list as the fallback", async () => {
  const getir = async (adres, init = {}) => {
    assert.equal(String(adres), "https://api.anthropic.com/v1/models?limit=100");
    assert.equal(init.headers["x-api-key"], "sk-ant-x");
    return new Response(JSON.stringify({ data: [{ id: "claude-yeni-9" }, { id: "claude-sonnet-5-5" }, { id: "baska-bir-sey" }] }));
  };
  assert.deepEqual(await modelListesi({ saglayici: "anthropic", anahtar: "sk-ant-x" }, getir), ["claude-sonnet-5-5", "claude-yeni-9"]);
  for (const kotu of [async () => new Response("{}", { status: 401 }), async () => { throw new Error("ag"); }, async () => new Response(JSON.stringify({ data: [] })), async () => new Response("bozuk")]) {
    assert.deepEqual(await modelListesi({ saglayici: "anthropic", anahtar: "sk-ant-x" }, kotu), MODELLER);
  }
});

test("19-S-03: the roles module keeps to its own lane: it names no key and writes nothing", async () => {
  const r = rolleriCoz(JSON.stringify(ROLLER))[0];
  const dn = denemeler(r, [{ id: "a", saglayici: "anthropic" }, { id: "b", saglayici: "anthropic" }, { id: "c", saglayici: "nvidia" }], (id) => (id === "a" ? "reddedildi" : "bilinmiyor"));
  assert.deepEqual(dn.map((x) => [x.adayNo, x.kayit.id]), [[0, "b"], [1, "c"]]);
});

// ---------- 19-S-08 ----------

const reddeden = () => kur({ model: async (g, c) => { c.push(g); throw { kod: "anahtar_red" }; }, getir: async () => new Response("{}", { status: 401 }) });

test("19-S-08: a refused office key says whose it was, in the 401 answer and in the stream's last line; no key material in it", async () => {
  // a role uses office keys only (each try on a fresh relay: a refused key is marked and is not tried again)
  let y = await (await reddeden()).sor("a@example.test", { rol: "tek", istem: "x" });
  assert.equal(y.status, 401);
  assert.deepEqual(await y.json(), { kod: "anahtar_red", anahtarSahibi: "ofis" });
  y = await (await reddeden()).sor("a@example.test", { rol: "tek", istem: "x", akis: true });
  assert.deepEqual((await satirlar(y)).at(-1), { kod: "anahtar_red", anahtarSahibi: "ofis" });
  // a named office key
  y = await (await reddeden()).sor("a@example.test", { anahtar: "ofis:o1", istem: "x" });
  assert.equal(y.status, 401);
  const govde = await y.text();
  assert.deepEqual(JSON.parse(govde), { kod: "anahtar_red", anahtarSahibi: "ofis" });
  assert.equal(govde.includes("sk-ant") || govde.includes("o1") || govde.includes("Ofis Claude"), false);
  y = await (await reddeden()).sor("a@example.test", { anahtar: "ofis:o1", istem: "x", akis: true });
  assert.deepEqual((await satirlar(y)).at(-1), { kod: "anahtar_red", anahtarSahibi: "ofis" });
});

test("19-S-08: other failures and a missing key keep their old answers; a role with no usable office key says whose key is missing", async () => {
  const m = await kur({ model: async (g, c) => { c.push(g); throw { kod: "limit" }; }, getir: async () => new Response("{}", { status: 429 }) });
  const y = await m.sor("a@example.test", { anahtar: "ofis:o1", istem: "x" });
  assert.equal(y.status, 429);
  assert.deepEqual(await y.json(), { kod: "limit" });
  const yok = await kur({ anahtarlar: [] });
  const z = await yok.sor("a@example.test", { rol: "tek", istem: "x" });
  assert.equal(z.status, 409);
  assert.deepEqual(await z.json(), { kod: "anahtar_yok", anahtarSahibi: "ofis" });
  const bos = await yok.sor("a@example.test", { istem: "x" });
  assert.equal(bos.status, 409);
  assert.deepEqual(await bos.json(), { kod: "anahtar_yok", anahtarSahibi: "ofis" });
});

test("2.22.3: a role that hands over to its next model searches Tavily once, not once per model", async () => {
  let arama = 0;
  const getir = async (a) => {
    if (String(a) === "https://api.tavily.com/search") { arama++; return new Response(JSON.stringify({ results: [{ title: "Bakanlık", url: "https://www.csgb.gov.tr/t", content: "metin" }] })); }
    return new Response(JSON.stringify({ model: "yedek-model", choices: [{ message: { content: "Yanıt" }, finish_reason: "stop" }] }));
  };
  const m = await kur({ getir, model: async () => { throw { kod: "limit" }; } });
  assert.equal((await m.iste(YONETICI, "/anahtar?kapsam=ofis", "PUT", { anahtar: "tvly-ofis-deneme-anahtari-0000001", saglayici: "tavily", ekle: true })).status, 200);
  const g = await (await m.sor("a@example.test", { rol: "hizli", is: "cevap", web: true, istem: "GÖREV\nSoru\n\nSORU\nasgari ücret\n\nHatırlatma." })).json();
  assert.equal(g.yedek, true);
  assert.equal(arama, 1);
});

// 05.12.2026: the settings tab is read whole, however long it has grown
test("the role setting is found below the first 500 settings rows", async () => {
  const dolgu = Array.from({ length: 620 }, (_, i) => [`deneme.${i}`, "x"]);
  const o = await ofisli(async () => new Response("{}"), [[1, "AYARLAR", [["ANAHTAR", "DEĞER"], ...dolgu, ["asistanModelleri", JSON.stringify(ROLLER)]]]]);
  const veri = mkdtempSync(join(tmpdir(), "rol-uzun-"));
  writeFileSync(join(veri, "ayar.json"), JSON.stringify({ oturumSirri: SIR, dbCanli: true, istemciId: "i", istemciSirri: "s", baglanti: "bag", yoneticiler: [YONETICI] }));
  writeFileSync(join(veri, "anahtarlar.json"), JSON.stringify({ ofis: { anahtarlar: [ANT_A] } }));
  const { sunucu } = aktariciKur({ veri, sayfa: join(veri, "yok.html"), port: 0, getir: o.getir, model: async (g) => ({ text: "Yanıt", model: g.model, kullanim: { girdi: 1, cikti: 1 } }) });
  await new Promise((r) => sunucu.listen(0, "127.0.0.1", r));
  acik.push(sunucu);
  const y = await fetch(`http://127.0.0.1:${sunucu.address().port}/aktarici/roller`, { headers: cerez(YONETICI) });
  assert.deepEqual((await y.json()).roller.map((r) => r.id), ["hizli", "tek"]);
});
