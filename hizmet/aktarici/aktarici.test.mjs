// node --test hizmet/aktarici/aktarici.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { aktariciKur, ekipEpostalari, kurulumEkle, ofisDeposu, hedefAdres, kaynakUygun, oturumImzala, oturumOku, tabloKimligi } from "./aktarici.mjs";

test("yalnız izinli Google adresleri aktarılır", () => {
  assert.equal(hedefAdres("/aktarici/sheets/v4/spreadsheets/abc_1-2/values/A1%3AB2?x=1"), "https://sheets.googleapis.com/v4/spreadsheets/abc_1-2/values/A1%3AB2?x=1");
  assert.equal(hedefAdres("/aktarici/sheets/v4/spreadsheets/abc/values:batchGet?ranges=A1"), "https://sheets.googleapis.com/v4/spreadsheets/abc/values:batchGet?ranges=A1");
  assert.equal(hedefAdres("/aktarici/sheets/v4/spreadsheets/abc:batchUpdate"), "https://sheets.googleapis.com/v4/spreadsheets/abc:batchUpdate");
  assert.equal(hedefAdres("/aktarici/sheets/v4/spreadsheets/abc"), "https://sheets.googleapis.com/v4/spreadsheets/abc");
  assert.equal(hedefAdres("/aktarici/sheets/v4/spreadsheets/abc/../../../oauth2/token"), null);
  assert.equal(hedefAdres("/aktarici/sheets/v4/spreadsheets/abc/developerMetadata:search"), null);
  assert.equal(hedefAdres("/aktarici/gmail/v1/users/me/messages/send"), null);
  assert.equal(hedefAdres("/aktarici/drive/v3/files/abc/permissions"), null);
  assert.equal(hedefAdres("/baska"), null);
});

test("tablo kimliği yoldan okunur", () => {
  assert.equal(tabloKimligi("/aktarici/sheets/v4/spreadsheets/abc_1-2/values/A1"), "abc_1-2");
  assert.equal(tabloKimligi("/aktarici/drive/v3/files"), null);
});

test("yazma yalnız sayfanın kendi kaynağından kabul edilir", () => {
  const kendi = "http://localhost:8787";
  assert.equal(kaynakUygun("GET", undefined, kendi), true);
  assert.equal(kaynakUygun("GET", "https://kotu.example", kendi), false);
  assert.equal(kaynakUygun("PUT", kendi, kendi), true);
  assert.equal(kaynakUygun("PUT", undefined, kendi), false);
  assert.equal(kaynakUygun("POST", "https://kotu.example", kendi), false);
});

const SIR = "deneme-sirri";
const cerez = (eposta) => ({ cookie: `kcd_o=${oturumImzala(SIR, eposta, Date.now() + 60_000)}` });

async function kur(ayar, jeton, getir) {
  const veri = mkdtempSync(join(tmpdir(), "aktarici-"));
  if (ayar) writeFileSync(join(veri, "ayar.json"), JSON.stringify({ oturumSirri: SIR, ...ayar }));
  if (jeton) writeFileSync(join(veri, "jeton.json"), JSON.stringify(jeton));
  const { sunucu } = aktariciKur({ veri, sayfa: join(veri, "yok.html"), port: 0, getir });
  await new Promise((r) => sunucu.listen(0, "127.0.0.1", r));
  const port = sunucu.address().port;
  return { veri, taban: `http://127.0.0.1:${port}`, kapat: () => new Promise((r) => sunucu.close(r)) };
}

test("giriş yokken Google çağrılmaz, 401 döner", async () => {
  let cagri = 0;
  const a = await kur({ istemciId: "i", istemciSirri: "s" }, null, async () => {
    cagri++;
    return new Response("{}");
  });
  const y = await fetch(`${a.taban}/aktarici/sheets/v4/spreadsheets/abc`, { headers: cerez("uye@example.test") });
  assert.equal(y.status, 401);
  assert.equal(cagri, 0);
  const d = await (await fetch(`${a.taban}/aktarici/durum`)).json();
  assert.deepEqual(d, { aktarici: true, kurulu: true, giris: false, baglanti: null, kisi: null, yonetici: false });
  await a.kapat();
});

test("giriş varken istek ofis jetonuyla aktarılır; sayfanın gönderdiği yetki başlığı kullanılmaz", async () => {
  const gorulen = [];
  const getir = async (adres, init) => {
    gorulen.push({ adres, yetki: init.headers.authorization });
    if (adres.includes("oauth2.googleapis.com")) return new Response(JSON.stringify({ access_token: "ofis-erisim", expires_in: 3600 }));
    return new Response(JSON.stringify({ values: [["a"]] }), { headers: { "content-type": "application/json" } });
  };
  const a = await kur({ istemciId: "i", istemciSirri: "s", tablolar: ["abc"] }, { yenileme: "r" }, getir);
  const y = await fetch(`${a.taban}/aktarici/sheets/v4/spreadsheets/abc/values/A1`, { headers: { authorization: "Bearer sayfadan", ...cerez("uye@example.test") } });
  assert.equal(y.status, 200);
  assert.deepEqual(await y.json(), { values: [["a"]] });
  assert.equal(gorulen.at(-1).adres, "https://sheets.googleapis.com/v4/spreadsheets/abc/values/A1");
  assert.equal(gorulen.at(-1).yetki, "Bearer ofis-erisim");
  const red = await fetch(`${a.taban}/aktarici/sheets/v4/spreadsheets/baska/values/A1`, { headers: cerez("uye@example.test") });
  assert.equal(red.status, 403);
  // the stored sign-in is never sent back to the page
  assert.equal(JSON.stringify(await (await fetch(`${a.taban}/aktarici/durum`)).json()).includes("yenileme"), false);
  assert.equal(JSON.parse(readFileSync(join(a.veri, "jeton.json"), "utf8")).yenileme, "r");
  await a.kapat();
});

test("giriş çerezi: imzasız, değiştirilmiş ya da süresi geçmiş çerez kimse değildir", () => {
  const c = oturumImzala(SIR, "uye@example.test", 2000);
  assert.equal(oturumOku(SIR, c, 1000), "uye@example.test");
  assert.equal(oturumOku(SIR, c, 3000), null);
  assert.equal(oturumOku("baska-sir", c, 1000), null);
  const [govde, imza] = c.split(".");
  const sahte = Buffer.from(JSON.stringify({ e: "yabanci@example.test", b: 9e15 })).toString("base64url");
  assert.equal(oturumOku(SIR, `${sahte}.${imza}`, 1000), null);
  assert.equal(oturumOku(SIR, govde, 1000), null);
  assert.equal(oturumOku(SIR, "", 1000), null);
});

test("EKİP: yalnız aktif üyelerin e-postaları", () => {
  const satirlar = [
    ["KISA AD", "AD", "E-POSTA", "AKTİF"],
    ["AY", "Ayşe", "Ayse@Example.test ", "Evet"],
    ["BK", "Burak", "burak@example.test", "Hayır"],
    ["CD", "Can", "", "Evet"],
    ["EF", "Elif", "elif@example.test"],
  ];
  assert.deepEqual(ekipEpostalari(satirlar), ["ayse@example.test", "elif@example.test"]);
  assert.deepEqual(ekipEpostalari([["KISA AD", "AD"]]), []);
});

test("girişsiz: program sayfası verilmez, tablo isteği 401, ofis onayı başlatılamaz", async () => {
  let cagri = 0;
  const a = await kur({ istemciId: "i", istemciSirri: "s", yoneticiler: ["sahip@example.test"] }, { yenileme: "r" }, async () => {
    cagri++;
    return new Response("{}");
  });
  const sayfa = await (await fetch(`${a.taban}/`)).text();
  assert.match(sayfa, /Google ile giriş yap/);
  assert.equal((await fetch(`${a.taban}/aktarici/sheets/v4/spreadsheets/abc`)).status, 401);
  assert.equal((await fetch(`${a.taban}/aktarici/giris`, { redirect: "manual" })).status, 403);
  assert.equal((await fetch(`${a.taban}/aktarici/giris`, { redirect: "manual", headers: cerez("uye@example.test") })).status, 403);
  const sahip = await fetch(`${a.taban}/aktarici/giris`, { redirect: "manual", headers: cerez("sahip@example.test") });
  assert.equal(sahip.status, 302);
  assert.match(sahip.headers.get("location"), /accounts\.google\.com.*spreadsheets/);
  assert.equal(cagri, 0);
  await a.kapat();
});

test("Google ile giriş: EKİP'te aktif olan girer, olmayan giremez; yalnız kimlik istenir", async () => {
  const kimlik = (eposta, dogru = true, aud = "i") => `x.${Buffer.from(JSON.stringify({ aud, email: eposta, email_verified: dogru })).toString("base64url")}.y`;
  let sonraki = "";
  const getir = async (adres, init) => {
    if (adres.includes("oauth2.googleapis.com")) {
      if (String(init.body).includes("authorization_code")) return new Response(JSON.stringify({ access_token: "kisi", id_token: sonraki }));
      return new Response(JSON.stringify({ access_token: "ofis", expires_in: 3600 }));
    }
    return new Response(JSON.stringify({ values: [["KISA AD", "E-POSTA", "AKTİF"], ["AY", "ayse@example.test", "Evet"], ["BK", "burak@example.test", "Hayır"]] }));
  };
  const a = await kur({ istemciId: "i", istemciSirri: "s", baglanti: "bag" }, { yenileme: "r" }, getir);
  const dene = async (jeton) => {
    const ilk = await fetch(`${a.taban}/aktarici/oturum/giris`, { redirect: "manual" });
    const konum = new URL(ilk.headers.get("location"));
    assert.equal(konum.searchParams.get("scope"), "openid email");
    sonraki = jeton;
    return fetch(`${a.taban}/aktarici/geri?code=k&state=${konum.searchParams.get("state")}`, { redirect: "manual" });
  };
  const giren = await dene(kimlik("Ayse@example.test"));
  assert.equal(giren.status, 302);
  const c = giren.headers.get("set-cookie");
  assert.match(c, /kcd_o=.+HttpOnly; SameSite=Lax/);
  assert.equal(oturumOku(SIR, /kcd_o=([^;]+)/.exec(c)[1], Date.now()), "ayse@example.test");
  for (const j of [kimlik("burak@example.test"), kimlik("yabanci@example.test"), kimlik("ayse@example.test", false), kimlik("ayse@example.test", true, "baska-istemci"), "bozuk"]) {
    const y = await dene(j);
    assert.equal(y.status, 403);
    assert.equal(y.headers.get("set-cookie"), null);
  }
  // a state is good for one use
  assert.equal((await fetch(`${a.taban}/aktarici/geri?code=k&state=uydurma`, { redirect: "manual" })).status, 400);
  await a.kapat();
});

test("bulutta ofis onayı gizli kasada durur: hizmetin kendi kimliğiyle okunur ve yazılır", async () => {
  const istekler = [];
  let kasa = null;
  const getir = async (adres, init = {}) => {
    istekler.push({ adres, yontem: init.method ?? "GET", yetki: init.headers?.authorization });
    if (adres.includes("metadata.google.internal")) return new Response(adres.endsWith("project-id") ? "proje-1" : JSON.stringify({ access_token: "hizmet-jetonu" }));
    if (adres.endsWith("/versions/latest:access")) return kasa === null ? new Response("{}", { status: 404 }) : new Response(JSON.stringify({ payload: { data: Buffer.from(kasa).toString("base64") } }));
    if (adres.endsWith(":addVersion")) {
      kasa = Buffer.from(JSON.parse(init.body).payload.data, "base64").toString("utf8");
      return new Response("{}");
    }
    return new Response("{}", { status: 500 });
  };
  const d = ofisDeposu({ jetonYolu: "/yok/jeton.json", gizliAd: "kcd-ofis", getir });
  assert.equal(await d.oku(), null);
  await d.yaz("yenileme-1");
  assert.equal(kasa, "yenileme-1");
  assert.equal(await ofisDeposu({ jetonYolu: "/yok", gizliAd: "kcd-ofis", getir }).oku(), "yenileme-1");
  const gizli = istekler.filter((x) => x.adres.includes("secretmanager"));
  assert.ok(gizli.every((x) => x.adres.startsWith("https://secretmanager.googleapis.com/v1/projects/proje-1/secrets/kcd-ofis") && x.yetki === "Bearer hizmet-jetonu"));
});

test("bulut adresi verilince dönüş adresi ve çerez o adrese göredir", async () => {
  const veri = mkdtempSync(join(tmpdir(), "aktarici-"));
  writeFileSync(join(veri, "ayar.json"), JSON.stringify({ oturumSirri: SIR, istemciId: "i", istemciSirri: "s" }));
  const { sunucu, yonlendirme } = aktariciKur({ veri, sayfa: join(veri, "yok.html"), port: 0, adres: "https://kcd.example.test/", getir: async () => new Response("{}") });
  assert.equal(yonlendirme, "https://kcd.example.test/aktarici/geri");
  await new Promise((r) => sunucu.listen(0, "127.0.0.1", r));
  const y = await fetch(`http://127.0.0.1:${sunucu.address().port}/aktarici/oturum/cikis`, { redirect: "manual" });
  assert.match(y.headers.get("set-cookie"), /; Secure$/);
  await new Promise((r) => sunucu.close(r));
});

test("giriş var, ofis onayı yok: yönetici onay düğmesini, üye bekleme iletisini görür; program verilmez", async () => {
  const a = await kur({ istemciId: "i", istemciSirri: "s", yoneticiler: ["sahip@example.test"] }, null, async () => new Response("{}"));
  const sahip = await (await fetch(`${a.taban}/`, { headers: cerez("sahip@example.test") })).text();
  assert.match(sahip, /Ofis bağlantısını onayla/);
  assert.match(sahip, /href="\/aktarici\/giris"/);
  const uye = await (await fetch(`${a.taban}/`, { headers: cerez("uye@example.test") })).text();
  assert.match(uye, /henüz kurulmadı/);
  assert.doesNotMatch(uye, /aktarici\/giris"/);
  await a.kapat();
});

test("gizlilik sayfası herkese açıktır ve giriş sayfasından bağlanır; başka hiçbir şey açılmaz", async () => {
  const a = await kur({ istemciId: "i", istemciSirri: "s" }, { yenileme: "r" }, async () => new Response("{}"));
  const g = await fetch(`${a.taban}/gizlilik`);
  assert.equal(g.status, 200);
  assert.match(await g.text(), /yalnız kimliği/);
  assert.match(await (await fetch(`${a.taban}/`)).text(), /href="\/gizlilik"/);
  assert.equal((await fetch(`${a.taban}/aktarici/sheets/v4/spreadsheets/abc`)).status, 401);
  await a.kapat();
});

test("kurulabilir: bildirim ve simgeler herkese açık, giriş sayfası ve program sayfası onlara bağlanır", async () => {
  const veri = mkdtempSync(join(tmpdir(), "aktarici-"));
  writeFileSync(join(veri, "ayar.json"), JSON.stringify({ oturumSirri: SIR, istemciId: "i", istemciSirri: "s" }));
  writeFileSync(join(veri, "jeton.json"), JSON.stringify({ yenileme: "r" }));
  writeFileSync(join(veri, "sayfa.html"), "<!doctype html><html><head><title>KCD Hukuk</title></head><body>program</body></html>");
  const { sunucu } = aktariciKur({ veri, sayfa: join(veri, "sayfa.html"), port: 0, getir: async () => new Response("{}") });
  await new Promise((r) => sunucu.listen(0, "127.0.0.1", r));
  const taban = `http://127.0.0.1:${sunucu.address().port}`;
  const b = await fetch(`${taban}/kurulum.webmanifest`);
  assert.equal(b.status, 200);
  const j = await b.json();
  assert.equal(j.display, "standalone");
  assert.equal(j.name, "KCD Hukuk");
  for (const i of [...j.icons.map((x) => x.src), "/simge-180.png"]) {
    const y = await fetch(taban + i);
    assert.equal(y.status, 200, i);
    assert.equal(y.headers.get("content-type"), "image/png");
    assert.deepEqual([...new Uint8Array(await y.arrayBuffer()).slice(0, 4)], [0x89, 0x50, 0x4e, 0x47]);
  }
  assert.equal((await fetch(`${taban}/simge-999.png`)).status, 404);
  assert.match(await (await fetch(`${taban}/`)).text(), /rel="manifest" href="\/kurulum\.webmanifest"/);
  const program = await (await fetch(`${taban}/`, { headers: cerez("uye@example.test") })).text();
  assert.match(program, /rel="manifest"[^]*<\/head><body>program/);
  assert.equal(kurulumEkle("<p>x</p>"), "<p>x</p>");
  await new Promise((r) => sunucu.close(r));
});

test("anahtar kasası: kişi kendi anahtarını koyar, geri okuyamaz; ofis anahtarını yalnız yönetici koyar", async () => {
  const cagrilar = [];
  const veri = mkdtempSync(join(tmpdir(), "aktarici-"));
  writeFileSync(join(veri, "ayar.json"), JSON.stringify({ oturumSirri: SIR, istemciId: "i", istemciSirri: "s", yoneticiler: ["sahip@example.test"] }));
  writeFileSync(join(veri, "jeton.json"), JSON.stringify({ yenileme: "r" }));
  const { sunucu } = aktariciKur({ veri, sayfa: join(veri, "yok.html"), port: 0, getir: async () => new Response("{}"), model: async (g) => (cagrilar.push(g), { text: "Yanıt", model: g.model, kullanim: { girdi: 10, cikti: 5 } }) });
  await new Promise((r) => sunucu.listen(0, "127.0.0.1", r));
  const taban = `http://127.0.0.1:${sunucu.address().port}`;
  const kendi = `http://localhost:0`;
  const ist = (yol, yontem, kim, govde) => fetch(taban + yol, { method: yontem, headers: { ...(kim ? cerez(kim) : {}), origin: kendi, "content-type": "application/json" }, ...(govde ? { body: JSON.stringify(govde) } : {}) });
  const A = "sk-ant-deneme-anahtari-0001-ABCD";
  const O = "sk-ant-ofis-anahtari-000002-WXYZ";

  assert.equal((await ist("/aktarici/anahtar", "GET")).status, 401);
  assert.equal((await ist("/aktarici/model", "POST", "uye@example.test", { istem: "Merhaba" })).status, 409); // no key anywhere
  assert.equal((await ist("/aktarici/anahtar", "PUT", "uye@example.test", { anahtar: "kisa" })).status, 400);
  assert.equal((await ist("/aktarici/anahtar?kapsam=ofis", "PUT", "uye@example.test", { anahtar: O })).status, 403);

  const k = await ist("/aktarici/anahtar", "PUT", "uye@example.test", { anahtar: A });
  assert.equal(k.status, 200);
  const g = await (await ist("/aktarici/anahtar", "GET", "uye@example.test")).json();
  assert.equal(g.kendi.son4, "ABCD");
  assert.equal(g.ofis, null);
  assert.equal(JSON.stringify(g).includes("deneme-anahtari"), false); // the key itself never comes back
  assert.equal((await (await ist("/aktarici/anahtar", "GET", "baska@example.test")).json()).kendi, null); // nor to anyone else

  const y = await ist("/aktarici/model", "POST", "uye@example.test", { istem: "Merhaba", model: "uydurma-model" });
  assert.deepEqual(await y.json(), { text: "Yanıt", model: "claude-opus-5-5" });
  assert.deepEqual(cagrilar.at(-1), { anahtar: A, model: "claude-opus-5-5", istem: "Merhaba" });

  assert.equal((await ist("/aktarici/anahtar?kapsam=ofis", "PUT", "sahip@example.test", { anahtar: O })).status, 200);
  await ist("/aktarici/model", "POST", "baska@example.test", { istem: "Soru", model: "claude-haiku-5-5" });
  assert.deepEqual(cagrilar.at(-1), { anahtar: O, model: "claude-haiku-5-5", istem: "Soru" }); // no own key → the office's

  assert.equal((await ist("/aktarici/kullanim", "GET", "uye@example.test")).status, 403);
  const ku = (await (await ist("/aktarici/kullanim", "GET", "sahip@example.test")).json()).kullanim;
  assert.deepEqual(ku.map((x) => [x.kisi, x.cagri, x.girdi, x.cikti]), [["uye@example.test", 1, 10, 5], ["baska@example.test", 1, 10, 5]]);
  assert.equal(JSON.stringify(ku).includes("Merhaba"), false); // counts only

  assert.equal((await ist("/aktarici/anahtar", "DELETE", "uye@example.test")).status, 200);
  await ist("/aktarici/model", "POST", "uye@example.test", { istem: "Yine" });
  assert.equal(cagrilar.at(-1).anahtar, O);
  // a write from another site is refused before anything is stored
  assert.equal((await fetch(`${taban}/aktarici/anahtar`, { method: "PUT", headers: { ...cerez("uye@example.test"), origin: "https://kotu.example", "content-type": "application/json" }, body: JSON.stringify({ anahtar: A }) })).status, 403);
  await new Promise((r) => sunucu.close(r));
});

test("model hataları sayfaya düz kodla döner", async () => {
  for (const [kod, durum] of [["anahtar_red", 401], ["limit", 429], ["model_reddetti", 422], ["ulasilamadi", 502]]) {
    const veri = mkdtempSync(join(tmpdir(), "aktarici-"));
    writeFileSync(join(veri, "ayar.json"), JSON.stringify({ oturumSirri: SIR, istemciId: "i", istemciSirri: "s" }));
    writeFileSync(join(veri, "anahtarlar.json"), JSON.stringify({ "uye@example.test": { anahtar: "sk-ant-deneme-anahtari-0001-ABCD", tarih: "2026-11-24" } }));
    const { sunucu } = aktariciKur({ veri, sayfa: join(veri, "yok.html"), port: 0, getir: async () => new Response("{}"), model: async () => { throw { kod }; } });
    await new Promise((r) => sunucu.listen(0, "127.0.0.1", r));
    const y = await fetch(`http://127.0.0.1:${sunucu.address().port}/aktarici/model`, { method: "POST", headers: { ...cerez("uye@example.test"), origin: "http://localhost:0", "content-type": "application/json" }, body: JSON.stringify({ istem: "x" }) });
    assert.equal(y.status, durum);
    assert.deepEqual(await y.json(), { kod });
    await new Promise((r) => sunucu.close(r));
  }
});
