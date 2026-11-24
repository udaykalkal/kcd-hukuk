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
