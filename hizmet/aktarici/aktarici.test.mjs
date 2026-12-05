// node --test hizmet/aktarici/aktarici.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { deflateRawSync } from "node:zlib";
import { firestoreSahte } from "./firestoreSahte.mjs";
import { ofisli, tohumla } from "./testOfis.mjs";
import { aktariciKur, takvimSatirlari, silmeIstegiMi, uyumluAkis, modelListesi, ekipEpostalari, ekipListesi, klasorKokleri, kurulumEkle, ofisDeposu, udfMetni, uyumluCagir, zipOku, kaynakUygun, oturumImzala, oturumOku } from "./aktarici.mjs";
import { beklenenOzeti, tabloDeposu } from "./tabloDeposu.mjs";
import { veritabaniKapisi } from "./veritabani.mjs";

const EKIP_BASLIK = ["KISA AD", "AD", "E-POSTA", "AKTİF"];
const KLASOR_BASLIK = ["ROL", "BÜRO", "KLASÖR ID", "AD BAĞLANDIĞI ANDA", "YAZMA"];

test("Google'a geçit yoktur: eski geçit ve numara adresleri yöneticiye de 404 verir, hiçbir çağrı çıkmaz", async () => {
  let cagri = 0;
  const a = await kur({ istemciId: "i", istemciSirri: "s", baglanti: "bag", yoneticiler: ["sahip@example.test"] }, { yenileme: "r" }, async (adres) => {
    // the office database (the record of ended sessions, 16-S-06) is not a Google gate: only a call to Google's own APIs counts here
    if (/^https:\/\/firestore\.googleapis\.com\/|^http:\/\/metadata\.google\.internal\//.test(String(adres))) return new Response("{}", { status: 404 });
    cagri++;
    return new Response("{}");
  });
  const h = { ...cerez("sahip@example.test"), origin: "http://localhost:0", "content-type": "application/json" };
  for (const [yontem, yol] of [
    ["GET", "/aktarici/sheets/v4/spreadsheets/bag/values/A1"], ["GET", "/aktarici/sheets/v4/spreadsheets/bag"], ["PUT", "/aktarici/sheets/v4/spreadsheets/bag/values/A1"],
    ["POST", "/aktarici/sheets/v4/spreadsheets/bag:batchUpdate"], ["POST", "/aktarici/numara"], ["GET", "/aktarici/drive/v3/files"], ["GET", "/aktarici/drive/v3/files/abc"],
    ["GET", "/aktarici/drive/v3/files/abc/permissions"], ["POST", "/aktarici/gmail/v1/users/me/messages/send"],
  ]) {
    const y = await fetch(a.taban + yol, { method: yontem, headers: h, ...(yontem === "GET" ? {} : { body: "{}" }) });
    assert.equal(y.status, 404, `${yontem} ${yol}`);
  }
  assert.equal(cagri, 0);
  await a.kapat();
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
  if (ayar) writeFileSync(join(veri, "ayar.json"), JSON.stringify({ oturumSirri: SIR, dbCanli: true, ...ayar }));
  if (jeton) writeFileSync(join(veri, "jeton.json"), JSON.stringify(jeton));
  const { sunucu } = aktariciKur({ veri, sayfa: join(veri, "yok.html"), port: 0, getir });
  await new Promise((r) => sunucu.listen(0, "127.0.0.1", r));
  const port = sunucu.address().port;
  return { veri, taban: `http://127.0.0.1:${port}`, kapat: () => new Promise((r) => sunucu.close(r)) };
}

test("ofis onayı yokken Drive'a gidilmez, 401 döner", async () => {
  let cagri = 0;
  const o = await ofisli(async () => (cagri++, new Response("{}")), [[1, "KLASÖRLER", [KLASOR_BASLIK, ["müvekkil kökü", "KCD", "kokKCD0000000001", "Müvekkiller", "VAR"]]]]);
  const a = await kur({ istemciId: "i", istemciSirri: "s", baglanti: "bag" }, null, o.getir);
  const y = await fetch(`${a.taban}/aktarici/belge/liste?klasor=kokKCD0000000001`, { headers: cerez("uye@example.test") });
  assert.equal(y.status, 401);
  assert.equal(cagri, 0);
  const d = await (await fetch(`${a.taban}/aktarici/durum`)).json();
  assert.deepEqual(d, { aktarici: true, kurulu: true, giris: false, baglanti: null, kisi: null, yonetici: false });
  await a.kapat();
});

test("Drive'a ofis jetonuyla gidilir; sayfanın yetki başlığı kullanılmaz; izinli olmayan kayıt dosyası okunmaz; saklanan onay sayfaya dönmez", async () => {
  const gorulen = [];
  const google = async (adres, init = {}) => {
    const s = String(adres);
    if (s.includes("oauth2.googleapis.com")) return new Response(JSON.stringify({ access_token: "ofis-erisim", expires_in: 3600 }));
    gorulen.push({ adres: s, yetki: init.headers?.authorization });
    return new Response(JSON.stringify(s.includes("/drive/v3/files/") ? { id: "x", name: "Müvekkiller", mimeType: "application/vnd.google-apps.folder", parents: [] } : { files: [] }));
  };
  const o = await ofisli(google, [[1, "KLASÖRLER", [KLASOR_BASLIK, ["müvekkil kökü", "KCD", "kokKCD0000000001", "Müvekkiller", "VAR"]]]]);
  const a = await kur({ istemciId: "i", istemciSirri: "s", baglanti: "bag", tablolar: ["bag"] }, { yenileme: "r" }, o.getir);
  const y = await fetch(`${a.taban}/aktarici/belge/liste?klasor=kokKCD0000000001`, { headers: { authorization: "Bearer sayfadan", ...cerez("uye@example.test") } });
  assert.equal(y.status, 200);
  assert.ok(gorulen.length > 0);
  assert.deepEqual([...new Set(gorulen.map((g) => g.yetki))], ["Bearer ofis-erisim"]);
  assert.equal(gorulen.some((g) => g.adres.includes("sheets.googleapis.com")), false);
  const red = await fetch(`${a.taban}/aktarici/db/tablo/bilgi?ortam=canli&dosya=baska`, { headers: cerez("uye@example.test") });
  assert.deepEqual([red.status, (await red.json()).kod], [403, "tablo_izinli_degil"]);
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
  assert.equal((await fetch(`${a.taban}/aktarici/db/tablo/bilgi?ortam=canli&dosya=abc`)).status, 401);
  assert.equal((await fetch(`${a.taban}/aktarici/giris`, { redirect: "manual" })).status, 403);
  assert.equal((await fetch(`${a.taban}/aktarici/giris`, { redirect: "manual", headers: cerez("uye@example.test") })).status, 403);
  const sahip = await fetch(`${a.taban}/aktarici/giris`, { redirect: "manual", headers: cerez("sahip@example.test") });
  assert.equal(sahip.status, 302);
  const istenen = new URL(sahip.headers.get("location"));
  assert.equal(istenen.hostname, "accounts.google.com");
  // only what the program uses: Drive and the calendar entries; no spreadsheet permission
  assert.deepEqual(istenen.searchParams.get("scope").split(" ").map((x) => x.split("/").at(-1)).filter((x) => !["openid", "email", "profile"].includes(x)).sort(), ["calendar.events", "drive"]);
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
    assert.fail(`beklenmeyen çağrı: ${adres}`);
  };
  const o = await ofisli(getir, [[1, "EKİP", [["KISA AD", "E-POSTA", "AKTİF"], ["AY", "ayse@example.test", "Evet"], ["BK", "burak@example.test", "Hayır"]]]]);
  // no office approval is needed to know the team: the list is the office's own record
  const a = await kur({ istemciId: "i", istemciSirri: "s", baglanti: "bag" }, null, o.getir);
  const dene = async (jeton) => {
    const ilk = await fetch(`${a.taban}/aktarici/oturum/giris`, { redirect: "manual" });
    const konum = new URL(ilk.headers.get("location"));
    assert.equal(konum.searchParams.get("scope"), "openid email");
    sonraki = jeton;
    // the flow cookie ties the callback to the browser that started it (audit R-06)
    return fetch(`${a.taban}/aktarici/geri?code=k&state=${encodeURIComponent(konum.searchParams.get("state"))}`, { redirect: "manual", headers: { cookie: ilk.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ") } });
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
      return new Response(JSON.stringify({ name: "projects/proje-1/secrets/kcd-ofis/versions/1" })); // the answer names the new version
    }
    if (adres.includes("/versions?filter")) return new Response("{}");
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

/** Secret Manager that answers a new version with `ad`, lists `sayfalar` of old versions and destroys with `yokDurumu`. */
function surumKasasi({ ad, sayfalar = [[]], yokDurumu = 200 }) {
  const yokEdilen = [];
  const getir = async (adres, init = {}) => {
    if (adres.includes("metadata.google.internal")) return new Response(adres.endsWith("project-id") ? "p" : JSON.stringify({ access_token: "T" }));
    if (adres.endsWith(":addVersion")) return new Response(JSON.stringify(ad === undefined ? {} : { name: ad }));
    if (adres.includes(":destroy")) {
      yokEdilen.push(adres.split("/versions/")[1].replace(":destroy", ""));
      return new Response("{}", { status: yokDurumu });
    }
    if (adres.includes("/versions?filter")) {
      const jeton = new URL(adres).searchParams.get("pageToken");
      const i = jeton ? Number(jeton) : 0;
      return new Response(JSON.stringify({ versions: (sayfalar[i] ?? []).map((n) => ({ name: `projects/p/secrets/kcd-ofis/versions/${n}` })), ...(i + 1 < sayfalar.length ? { nextPageToken: String(i + 1) } : {}) }));
    }
    return new Response("{}", { status: 500 });
  };
  return { getir, yokEdilen };
}

test("anahtar kasası: yeni sürümün adı yoksa ya da bozuksa hiçbir sürüm yok edilmez ve yazma hata verir", async () => {
  for (const ad of [undefined, "", "versions/2", "projects/p/secrets/kcd-ofis/versions/abc", "projects/p/secrets/kcd-ofis/versions/"]) {
    const k = surumKasasi({ ad, sayfalar: [[1, 2]] });
    const d = ofisDeposu({ jetonYolu: "/yok", gizliAd: "kcd-ofis", getir: k.getir });
    await assert.rejects(d.yaz("yenileme"), (e) => e.kod === "anahtar_kasasi", String(ad));
    assert.deepEqual(k.yokEdilen, [], `nothing destroyed for ${ad}`);
  }
});

test("anahtar kasası: eski sürümlerin hepsi okunur (sayfa sayfa), yenisi kalır", async () => {
  const k = surumKasasi({ ad: "projects/p/secrets/kcd-ofis/versions/7", sayfalar: [[1, 2, 3], [4, 5], [6, 7]] });
  const d = ofisDeposu({ jetonYolu: "/yok", gizliAd: "kcd-ofis", getir: k.getir });
  const s = await d.yaz("yenileme");
  assert.deepEqual(k.yokEdilen.sort(), ["1", "2", "3", "4", "5", "6"]);
  assert.deepEqual(s.yokEdilemeyen, []);
});

test("anahtar kasası: yok edilemeyen sürüm kaydedilir ve bildirilir, yazma yine de tamamlanır", async () => {
  const k = surumKasasi({ ad: "projects/p/secrets/kcd-ofis/versions/3", sayfalar: [[1, 2]], yokDurumu: 403 });
  const d = ofisDeposu({ jetonYolu: "/yok", gizliAd: "kcd-ofis", getir: k.getir });
  const gunluk = [];
  const eski = console.error;
  console.error = (...a) => gunluk.push(a.join(" "));
  try {
    const s = await d.yaz("yenileme");
    assert.equal(s.yokEdilemeyen.length, 2);
  } finally {
    console.error = eski;
  }
  assert.ok(gunluk.some((x) => /2 eski sürüm yok edilemedi/.test(x)));
  assert.ok(!gunluk.some((x) => x.includes("yenileme")), "the key is never written to the log");
});

test("bulut adresi verilince dönüş adresi ve çerez o adrese göredir", async () => {
  const veri = mkdtempSync(join(tmpdir(), "aktarici-"));
  writeFileSync(join(veri, "ayar.json"), JSON.stringify({ oturumSirri: SIR, dbCanli: true, istemciId: "i", istemciSirri: "s" }));
  const { sunucu, yonlendirme } = aktariciKur({ veri, sayfa: join(veri, "yok.html"), port: 0, adres: "https://kcd.example.test/", getir: async () => new Response("{}") });
  assert.equal(yonlendirme, "https://kcd.example.test/aktarici/geri");
  await new Promise((r) => sunucu.listen(0, "127.0.0.1", r));
  // sign-out is a POST from the page itself (audit R-07)
  const y = await fetch(`http://127.0.0.1:${sunucu.address().port}/aktarici/oturum/cikis`, { method: "POST", redirect: "manual", headers: { origin: "https://kcd.example.test" } });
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
  const metin = await g.text();
  assert.match(metin, /yalnız kimliği/);
  // the page says where the records really are
  assert.match(metin, /veritabanı/);
  assert.doesNotMatch(metin, /E-Tablo|Sheets|kopyasını kendi tarafında saklamaz|istekler buradan geçer ve saklanmaz/);
  assert.match(await (await fetch(`${a.taban}/`)).text(), /href="\/gizlilik"/);
  assert.equal((await fetch(`${a.taban}/aktarici/db/tablo/bilgi?ortam=canli&dosya=abc`)).status, 401);
  await a.kapat();
});

test("kurulabilir: bildirim ve simgeler herkese açık, giriş sayfası ve program sayfası onlara bağlanır", async () => {
  const veri = mkdtempSync(join(tmpdir(), "aktarici-"));
  writeFileSync(join(veri, "ayar.json"), JSON.stringify({ oturumSirri: SIR, dbCanli: true, istemciId: "i", istemciSirri: "s" }));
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

test("anahtar kasası: her sağlayıcının anahtarı; kişi kendi anahtarını koyar, geri okuyamaz; ofis anahtarını yalnız yönetici koyar", async () => {
  const cagrilar = [];
  const disari = [];
  const veri = mkdtempSync(join(tmpdir(), "aktarici-"));
  writeFileSync(join(veri, "ayar.json"), JSON.stringify({ oturumSirri: SIR, dbCanli: true, istemciId: "i", istemciSirri: "s", yoneticiler: ["sahip@example.test"] }));
  writeFileSync(join(veri, "jeton.json"), JSON.stringify({ yenileme: "r" }));
  const getir = async (adres, init = {}) => {
    disari.push({ adres, yetki: init.headers?.authorization, govde: init.body ? JSON.parse(init.body) : null });
    if (adres.endsWith("/models")) return new Response(JSON.stringify({ data: [{ id: "z-model" }, { id: "a-model" }] }));
    if (adres.endsWith("/chat/completions")) {
      const g = JSON.parse(init.body);
      if (g.reasoning_effort && g.model === "efor-sevmez") return new Response("{}", { status: 400 });
      return new Response(JSON.stringify({ model: g.model, choices: [{ message: { content: "Uyumlu yanıt" }, finish_reason: "stop" }], usage: { prompt_tokens: 7, completion_tokens: 3 } }));
    }
    return new Response("{}");
  };
  // a stand-in name service: every name resolves to a public address (the real check is in guvenlik.test.mjs, audit R-12)
  const { sunucu } = aktariciKur({ veri, sayfa: join(veri, "yok.html"), port: 0, getir, cozucu: async () => [{ address: "93.184.216.34", family: 4 }], model: async (g) => (cagrilar.push(g), { text: "Yanıt", model: g.model, kullanim: { girdi: 10, cikti: 5 } }) });
  await new Promise((r) => sunucu.listen(0, "127.0.0.1", r));
  const taban = `http://127.0.0.1:${sunucu.address().port}`;
  const ist = (yol, yontem, kim, govde) => fetch(taban + yol, { method: yontem, headers: { ...(kim ? cerez(kim) : {}), origin: "http://localhost:0", "content-type": "application/json" }, ...(govde ? { body: JSON.stringify(govde) } : {}) });
  const A = "sk-ant-deneme-anahtari-0001-ABCD";
  const N = "nvapi-deneme-anahtari-000000002-WXYZ";

  assert.equal((await ist("/aktarici/anahtar", "GET")).status, 401);
  assert.equal((await ist("/aktarici/model", "POST", "uye@example.test", { istem: "Merhaba" })).status, 409); // no key anywhere
  assert.equal((await ist("/aktarici/anahtar", "PUT", "uye@example.test", { anahtar: "kisa" })).status, 400);
  assert.deepEqual(await (await ist("/aktarici/anahtar", "PUT", "uye@example.test", { anahtar: "taninmayan-bir-anahtar-000000000" })).json(), { kod: "saglayici_sec" });
  assert.equal((await ist("/aktarici/anahtar?kapsam=ofis", "PUT", "uye@example.test", { anahtar: N })).status, 403);

  // an Anthropic key is recognised by itself
  const k = await (await ist("/aktarici/anahtar", "PUT", "uye@example.test", { anahtar: A })).json();
  assert.deepEqual([k.ozet.saglayici, k.ozet.son4], ["anthropic", "ABCD"]);
  const g = await (await ist("/aktarici/anahtar", "GET", "uye@example.test")).json();
  assert.equal(g.ofis, null);
  assert.ok(g.saglayicilar.some((x) => x.id === "nvidia") && g.saglayicilar.some((x) => x.id === "openai") && g.saglayicilar.some((x) => x.id === "anthropic"));
  assert.equal(JSON.stringify(g).includes("deneme-anahtari"), false); // the key itself never comes back
  assert.equal((await (await ist("/aktarici/anahtar", "GET", "baska@example.test")).json()).kendi, null); // nor to anyone else

  // the person may name a model with a question (never an effort); an unknown Claude name is refused
  const once = cagrilar.length;
  assert.equal((await (await ist("/aktarici/model", "POST", "uye@example.test", { istem: "Merhaba", model: "uydurma-model", efor: "low" })).json()).kod,"model_yok");
  assert.equal(cagrilar.length, once);
  await ist("/aktarici/model", "POST", "uye@example.test", { istem: "Merhaba", model: "claude-haiku-5-5", efor: "max" });
  // every question is thought through at the same depth, whatever the request names
  assert.deepEqual(cagrilar.at(-1), { anahtar: A, model: "claude-haiku-5-5", istem: "Merhaba", efor: "xhigh" });
  assert.deepEqual((await (await ist("/aktarici/anahtar/modeller", "GET", "uye@example.test")).json()).modeller, ["claude-opus-5-5", "claude-sonnet-5-5", "claude-haiku-5-5", "claude-fable-5-2"]);

  // the office key is NVIDIA's: recognised, its models come from NVIDIA, and questions go to NVIDIA's address
  const o = await (await ist("/aktarici/anahtar?kapsam=ofis", "PUT", "sahip@example.test", { anahtar: N })).json();
  assert.equal(o.ozet.saglayici, "nvidia");
  const m = await (await ist("/aktarici/anahtar/modeller", "GET", "baska@example.test")).json();
  assert.deepEqual([m.saglayici, m.modeller], ["nvidia", ["a-model", "z-model"]]);
  assert.equal(disari.at(-1).adres, "https://integrate.api.nvidia.com/v1/models");
  assert.deepEqual(await (await ist("/aktarici/model", "POST", "baska@example.test", { istem: "Soru" })).json(), { kod: "model_sec" }); // no model chosen yet
  const y = await ist("/aktarici/model", "POST", "baska@example.test", { istem: "Soru", model: "a-model", efor: "xhigh" });
  assert.deepEqual(await y.json(), { text: "Uyumlu yanıt", model: "a-model" });
  assert.deepEqual(disari.at(-1), { adres: "https://integrate.api.nvidia.com/v1/chat/completions", yetki: `Bearer ${N}`, govde: { model: "a-model", messages: [{ role: "user", content: "Soru" }], max_tokens: 8000, reasoning_effort: "high" } });
  // a request that names nothing is asked just as deeply, on both kinds of provider
  await ist("/aktarici/model", "POST", "baska@example.test", { istem: "Soru", model: "a-model" });
  assert.equal(disari.at(-1).govde.reasoning_effort, "high");
  await ist("/aktarici/model", "POST", "uye@example.test", { istem: "Merhaba" });
  assert.equal(cagrilar.at(-1).efor, "xhigh");

  // a model that refuses the effort field is asked again without it
  assert.equal((await ist("/aktarici/model", "POST", "baska@example.test", { istem: "Soru", model: "efor-sevmez", efor: "low" })).status, 200);
  assert.equal(disari.at(-1).govde.reasoning_effort, undefined);
  // "Dene" says whether the key and the chosen model work
  assert.deepEqual(await (await ist("/aktarici/anahtar/dene", "POST", "baska@example.test", { model: "a-model" })).json(), { calisiyor: true, model: "a-model" });

  // another address: owners only, https and a public host only
  const D = "baska-saglayici-anahtari-00000001";
  assert.equal((await ist("/aktarici/anahtar", "PUT", "uye@example.test", { anahtar: D, saglayici: "diger", taban: "https://api.example.test/v1" })).status, 403);
  for (const kotu of ["http://api.example.test/v1", "https://localhost/v1", "https://169.254.169.254/v1", "https://metadata.google.internal/v1", "https://ic-ag/v1"]) {
    assert.equal((await ist("/aktarici/anahtar?kapsam=ofis", "PUT", "sahip@example.test", { anahtar: D, saglayici: "diger", taban: kotu })).status, 400, kotu);
  }
  assert.equal((await ist("/aktarici/anahtar?kapsam=ofis", "PUT", "sahip@example.test", { anahtar: D, saglayici: "diger", taban: "https://api.example.test/v1", model: "ozel" })).status, 200);
  await ist("/aktarici/model", "POST", "baska@example.test", { istem: "Soru" });
  assert.equal(disari.at(-1).adres, "https://api.example.test/v1/chat/completions");

  assert.equal((await ist("/aktarici/kullanim", "GET", "uye@example.test")).status, 403);
  const ku = (await (await ist("/aktarici/kullanim", "GET", "sahip@example.test")).json()).kullanim;
  assert.deepEqual(ku.map((x) => [x.kisi, x.cagri]), [["uye@example.test", 2], ["baska@example.test", 4]]);
  assert.equal(JSON.stringify(ku).includes("Merhaba"), false); // counts only

  assert.equal((await ist("/aktarici/anahtar", "DELETE", "uye@example.test")).status, 200);
  await ist("/aktarici/model", "POST", "uye@example.test", { istem: "Yine" });
  assert.equal(disari.at(-1).yetki, `Bearer ${D}`); // own key gone → the office's
  assert.equal((await fetch(`${taban}/aktarici/anahtar`, { method: "PUT", headers: { ...cerez("uye@example.test"), origin: "https://kotu.example", "content-type": "application/json" }, body: JSON.stringify({ anahtar: A }) })).status, 403);
  await new Promise((r) => sunucu.close(r));
});

test("sağlayıcı sonradan eklendi: eski kayıt anahtarından tanınır", async () => {
  const disari = [];
  const veri = mkdtempSync(join(tmpdir(), "aktarici-"));
  writeFileSync(join(veri, "ayar.json"), JSON.stringify({ oturumSirri: SIR, dbCanli: true, istemciId: "i", istemciSirri: "s" }));
  writeFileSync(join(veri, "anahtarlar.json"), JSON.stringify({ ofis: { anahtar: "nvapi-eski-kayit-000000000000-QQQQ", tarih: "2026-11-24" } }));
  const { sunucu } = aktariciKur({ veri, sayfa: join(veri, "yok.html"), port: 0, getir: async (adres) => (disari.push(adres), new Response(JSON.stringify({ choices: [{ message: { content: "ok" }, finish_reason: "stop" }] }))), model: async () => { throw new Error("Anthropic çağrılmamalı"); } });
  await new Promise((r) => sunucu.listen(0, "127.0.0.1", r));
  const taban = `http://127.0.0.1:${sunucu.address().port}`;
  const h = { ...cerez("uye@example.test"), origin: "http://localhost:0", "content-type": "application/json" };
  assert.equal((await (await fetch(`${taban}/aktarici/anahtar`, { headers: h })).json()).ofis.saglayici, "nvidia");
  assert.equal((await fetch(`${taban}/aktarici/model`, { method: "POST", headers: h, body: JSON.stringify({ istem: "x", model: "m" }) })).status, 200);
  assert.equal(disari.at(-1), "https://integrate.api.nvidia.com/v1/chat/completions");
  await new Promise((r) => sunucu.close(r));
});

test("model hataları sayfaya düz kodla döner", async () => {
  for (const [kod, durum] of [["anahtar_red", 401], ["limit", 429], ["model_reddetti", 422], ["ulasilamadi", 502]]) {
    const veri = mkdtempSync(join(tmpdir(), "aktarici-"));
    writeFileSync(join(veri, "ayar.json"), JSON.stringify({ oturumSirri: SIR, dbCanli: true, istemciId: "i", istemciSirri: "s" }));
    writeFileSync(join(veri, "anahtarlar.json"), JSON.stringify({ "uye@example.test": { saglayici: "anthropic", anahtar: "sk-ant-deneme-anahtari-0001-ABCD", tarih: "2026-11-24" } }));
    const { sunucu } = aktariciKur({ veri, sayfa: join(veri, "yok.html"), port: 0, getir: async () => new Response("{}"), model: async () => { throw { kod }; } });
    await new Promise((r) => sunucu.listen(0, "127.0.0.1", r));
    const y = await fetch(`http://127.0.0.1:${sunucu.address().port}/aktarici/model`, { method: "POST", headers: { ...cerez("uye@example.test"), origin: "http://localhost:0", "content-type": "application/json" }, body: JSON.stringify({ istem: "x" }) });
    assert.equal(y.status, durum);
    // 19-S-08: a refused key also says whose it was (here the person's own, the only key there is); no other answer changes
    assert.deepEqual(await y.json(), kod === "anahtar_red" ? { kod, anahtarSahibi: "kendi" } : { kod });
    await new Promise((r) => sunucu.close(r));
  }
});

// ---------- documents ----------

/** A one-entry zip, stored or deflated, for the UDF reader. */
function zipYap(ad, icerik, sikistir) {
  const veri = Buffer.from(icerik, "utf8");
  const govde = sikistir ? deflateRawSync(veri) : veri;
  const adB = Buffer.from(ad, "utf8");
  const yerel = Buffer.alloc(30);
  yerel.writeUInt32LE(0x04034b50, 0); yerel.writeUInt16LE(sikistir ? 8 : 0, 8); yerel.writeUInt32LE(govde.length, 18); yerel.writeUInt32LE(veri.length, 22); yerel.writeUInt16LE(adB.length, 26);
  const merkez = Buffer.alloc(46);
  merkez.writeUInt32LE(0x02014b50, 0); merkez.writeUInt16LE(sikistir ? 8 : 0, 10); merkez.writeUInt32LE(govde.length, 20); merkez.writeUInt32LE(veri.length, 24); merkez.writeUInt16LE(adB.length, 28); merkez.writeUInt32LE(0, 42);
  const son = Buffer.alloc(22);
  son.writeUInt32LE(0x06054b50, 0); son.writeUInt16LE(1, 8); son.writeUInt16LE(1, 10); son.writeUInt32LE(46 + adB.length, 12); son.writeUInt32LE(30 + adB.length + govde.length, 16);
  return Buffer.concat([yerel, adB, govde, merkez, adB, son]);
}

test("KLASÖRLER: bağlı klasörler rolü ve yazma izniyle okunur; kimliği bozuk satır atlanır", () => {
  const k = klasorKokleri([
    ["ROL", "BÜRO", "KLASÖR ID", "AD BAĞLANDIĞI ANDA", "YAZMA"],
    ["müvekkil kökü", "KCD", "kokKCD0000000001", "Müvekkiller", "VAR"],
    ["müvekkil kökü", "AYH", "kokAYH0000000001", "AYH", "YOK"],
    ["bozuk", "KCD", "kisa", "x", "VAR"],
  ]);
  assert.deepEqual(k, [
    { id: "kokKCD0000000001", rol: "müvekkil kökü", buro: "KCD", ad: "Müvekkiller", yazma: true },
    { id: "kokAYH0000000001", rol: "müvekkil kökü", buro: "AYH", ad: "AYH", yazma: false },
  ]);
  assert.deepEqual(klasorKokleri([["ROL"]]), []);
});

test("UYAP belgesi (.udf): metin, sıkıştırılmış ya da düz zip içinden okunur", () => {
  const xml = '<?xml version="1.0"?><template><content><![CDATA[SAYIN MAHKEMEYE\nDavacı vekili beyanıdır.]]></content><elements><paragraph/></elements></template>';
  for (const sikistir of [true, false]) assert.equal(udfMetni(zipYap("content.xml", xml, sikistir)), "SAYIN MAHKEMEYE\nDavacı vekili beyanıdır.");
  assert.equal(udfMetni(zipYap("baska.xml", xml, true)), "");
  assert.equal(udfMetni(Buffer.from("zip değil")), "");
  assert.equal(zipOku(zipYap("a.txt", "merhaba", true), "a.txt").toString("utf8"), "merhaba");
});

/** The office around the stand-in Drive: its bound folders are rows of the settings workbook in the database. */
async function driveOfisi(getir, { uygulama = true } = {}) {
  // `uygulama`: the office's application folder is bound (the reading copies of converted files are kept there); without it they are refused
  return ofisli(getir, [[1, "KLASÖRLER", [["ROL", "BÜRO", "KLASÖR ID", "AD BAĞLANDIĞI ANDA", "YAZMA"], ["müvekkil kökü", "KCD", "kokKCD0000000001", "Müvekkiller", "VAR"], ["müvekkil kökü", "AYH", "kokAYH0000000001", "AYH", "YOK"], ["mali yeri (D-2)", "KCD", "ozelKlasor0000001", "Gelir (özel)", "VAR"], ["yedekler", "KCD", "yedekKlasor000001", "Yedekler", "VAR"], ...(uygulama ? [["uygulama", "KCD", "uygulamaKlasor001", "KCD Uygulama", "VAR"]] : [])]]]);
}

/** A stand-in Drive: folders and files with parents. The office's KLASÖRLER tab is in the database (`driveOfisi`). */
function sahteDrive() {
  const D = {
    kokKCD0000000001: { name: "Müvekkiller", mimeType: "application/vnd.google-apps.folder", parents: ["hesapKoku"] },
    muvekkilA00000001: { name: "Örnek Tekstil", mimeType: "application/vnd.google-apps.folder", parents: ["kokKCD0000000001"] },
    dosyaKlasor000001: { name: "2026-93 İşçilik", mimeType: "application/vnd.google-apps.folder", parents: ["muvekkilA00000001"] },
    belgeGdoc00000001: { name: "Cevap dilekçesi", mimeType: "application/vnd.google-apps.document", parents: ["dosyaKlasor000001"], metin: "Cevap dilekçesi metni" },
    belgePdf000000001: { name: "Bilirkişi raporu.pdf", mimeType: "application/pdf", parents: ["dosyaKlasor000001"], size: "2048", ocr: "Taranmış rapor metni" },
    belgeUdf000000001: { name: "Tensip.udf", mimeType: "application/octet-stream", parents: ["dosyaKlasor000001"], govde: zipYap("content.xml", "<content><![CDATA[Tensip zaptı]]></content>", true) },
    belgeBos000000001: { name: "Boş tarama.pdf", mimeType: "application/pdf", parents: ["dosyaKlasor000001"], ocr: "" },
    ozelKlasor0000001: { name: "Kişisel", mimeType: "application/vnd.google-apps.folder", parents: ["hesapKoku"] },
    kokAYH0000000001: { name: "AYH", mimeType: "application/vnd.google-apps.folder", parents: ["hesapKoku"] },
    ayhKlasor00000001: { name: "AYH müvekkil", mimeType: "application/vnd.google-apps.folder", parents: ["kokAYH0000000001"] },
    uygulamaKlasor001: { name: "KCD Uygulama", mimeType: "application/vnd.google-apps.folder", parents: ["hesapKoku"] },
    ozelBelge00000001: { name: "Kişisel rapor.pdf", mimeType: "application/pdf", parents: ["ozelKlasor0000001"], ocr: "gizli" },
    sablonDocx0000001: { name: "Örnek şablon.docx", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", parents: ["ayhKlasor00000001"], size: "300", govde: zipYap("word/document.xml", "<w:p><w:r><w:t>Örnek</w:t></w:r></w:p>", true) },
    sablonBuyuk000001: { name: "Büyük.udf", mimeType: "application/octet-stream", parents: ["ayhKlasor00000001"], size: "30000000", govde: "x" },
    ozelUdf0000000001: { name: "Kişisel.udf", mimeType: "application/octet-stream", parents: ["ozelKlasor0000001"], govde: "gizli" },
  };

  const kayit = { kopya: [], silinen: [], istek: [] };
  let n = 0;
  const j = (g, status = 200) => new Response(JSON.stringify(g), { status });
  const getir = async (adres, init = {}) => {
    const u = new URL(adres);
    kayit.istek.push(`${init.method ?? "GET"} ${u.pathname}`);
    if (u.host === "oauth2.googleapis.com") return j({ access_token: "ofis", expires_in: 3600 });
    if (u.pathname === "/upload/drive/v3/files") {
      const govde = Buffer.from(init.body).toString("utf8");
      const meta = JSON.parse(/\r\n\r\n(\{.*?\})\r\n--/s.exec(govde)[1]);
      const id = `yeniBelge0000000${++n}`;
      D[id] = { name: meta.name, mimeType: meta.mimeType ?? "application/x-yeni", parents: meta.parents, govde, ...(meta.mimeType === "application/vnd.google-apps.document" ? { metin: "PDF'den okunan karar metni" } : {}) };
      kayit.yuklenen = [...(kayit.yuklenen ?? []), { id, ad: meta.name, ust: meta.parents[0], tur: init.headers["content-type"].split(";")[0], icerikVar: govde.includes("BELGE İÇERİĞİ") }];
      return j({ id, name: meta.name, mimeType: "application/x-yeni" });
    }
    const p = u.pathname.replace("/drive/v3/files", "").split("/").filter(Boolean);
    if (p.length === 0 && (init.method ?? "GET") === "POST") {
      const meta = JSON.parse(init.body);
      const id = `yeniKlasor000000${++n}`;
      D[id] = { name: meta.name, mimeType: meta.mimeType, parents: meta.parents };
      kayit.acilan = [...(kayit.acilan ?? []), { id, ad: meta.name, ust: meta.parents[0] }];
      return j({ id, name: meta.name });
    }
    if (p.length === 0 && / and name = '/.test(u.searchParams.get("q") ?? "")) {
      const q = u.searchParams.get("q");
      const ebeveyn = /^'([^']+)' in parents/.exec(q)[1];
      const isim = / and name = '((?:[^'\\]|\\.)*)'/.exec(q)[1].replace(/\\(.)/g, "$1");
      const yalnizKlasor = /mimeType = /.test(q);
      return j({ files: Object.entries(D).filter(([, f]) => f.parents[0] === ebeveyn && f.name === isim && (!yalnizKlasor || f.mimeType.endsWith("folder"))).map(([id, f]) => ({ id, name: f.name })) });
    }
    if (p.length === 0) {
      const q = u.searchParams.get("q") ?? "";
      const icinde = /^'([^']+)' in parents/.exec(q)?.[1];
      const ad = /name contains '([^']+)'/.exec(q)?.[1];
      const files = Object.entries(D).filter(([, f]) => (icinde ? f.parents[0] === icinde : ad ? f.name.toLocaleLowerCase("tr").includes(ad.toLocaleLowerCase("tr")) && !f.mimeType.endsWith("folder") : false)).map(([id, f]) => ({ id, name: f.name, mimeType: f.mimeType, size: f.size, parents: f.parents }));
      // long folders come in pages of two here, as Google pages them
      if (icinde && files.length > 2) {
        const bas = Number(u.searchParams.get("pageToken") ?? 0);
        return j({ files: files.slice(bas, bas + 2), ...(bas + 2 < files.length ? { nextPageToken: String(bas + 2) } : {}) });
      }
      return j({ files });
    }
    const f = D[p[0]];
    if (!f) return j({ error: {} }, 404);
    if (p[1] === "copy") {
      const id = `geciciKopya00000${++n}`;
      const istenen = init.body ? JSON.parse(init.body) : {};
      D[id] = { name: istenen.name ?? "gecici", mimeType: "application/vnd.google-apps.document", parents: istenen.parents ?? f.parents, metin: f.ocr ?? "" };
      kayit.kopya.push(id);
      return j({ id });
    }
    if (p[1] === "export") return new Response(f.metin ?? "");
    if ((init.method ?? "GET") === "DELETE") {
      kayit.silinen.push(p[0]);
      delete D[p[0]];
      return new Response(null, { status: 204 });
    }
    if (u.searchParams.get("alt") === "media") return new Response(f.govde ?? f.metin ?? "");
    return j({ id: p[0], name: f.name, mimeType: f.mimeType, parents: f.parents, size: f.size });
  };
  return { getir, kayit };
}

test("belgeler: yalnız bağlı klasörlerin altı görünür, listelenir, aranır ve okunur; hesabın geri kalanı görünmez", async () => {
  const d = sahteDrive();
  const a = await kur({ istemciId: "i", istemciSirri: "s", baglanti: "bag" }, { yenileme: "r" }, (await driveOfisi(d.getir)).getir);
  const al = async (yol, kim = "uye@example.test") => {
    const y = await fetch(a.taban + yol, { headers: kim ? cerez(kim) : {} });
    return { durum: y.status, g: await y.json() };
  };
  assert.equal((await al("/aktarici/belge/kokler", null)).durum, 401);
  assert.deepEqual((await al("/aktarici/belge/kokler")).g.kokler.map((k) => [k.ad, k.yazma]), [["Müvekkiller", true], ["AYH", false]]);

  const kok = await al("/aktarici/belge/liste?klasor=kokKCD0000000001");
  assert.deepEqual(kok.g.ogeler.map((o) => [o.ad, o.tur]), [["Örnek Tekstil", "klasor"]]);
  assert.equal(kok.g.klasor.ust, null);
  const ic = await al("/aktarici/belge/liste?klasor=dosyaKlasor000001");
  assert.deepEqual(ic.g.ogeler.map((o) => o.ad).sort(), ["Bilirkişi raporu.pdf", "Boş tarama.pdf", "Cevap dilekçesi", "Tensip.udf"]); // four items, read over two pages
  assert.deepEqual([ic.g.klasor.ad, ic.g.klasor.ust, ic.g.klasor.kok.ad], ["2026-93 İşçilik", "muvekkilA00000001", "Müvekkiller"]);
  // the private income folder and the backups are bound in KLASÖRLER but are not for picking documents: not offered, not listable
  assert.equal((await al("/aktarici/belge/kokler")).g.kokler.some((k) => /Gelir|Yedek/.test(k.ad)), false);
  assert.equal((await al("/aktarici/belge/liste?klasor=yedekKlasor000001")).durum, 403);
  // a folder outside the bound ones, and the account's own root, are refused
  assert.equal((await al("/aktarici/belge/liste?klasor=ozelKlasor0000001")).durum, 403);
  assert.equal((await al("/aktarici/belge/liste?klasor=hesapKoku")).durum, 403);

  // search runs over the whole account at Google but shows only what lies under a bound folder
  const ara = await al("/aktarici/belge/ara?q=rapor");
  assert.deepEqual(ara.g.ogeler.map((o) => [o.ad, o.klasorAd]), [["Bilirkişi raporu.pdf", "2026-93 İşçilik"]]);
  assert.deepEqual((await al("/aktarici/belge/ara?q=r")).g.ogeler, []);

  // reading: a Google Doc directly; a PDF through a converted copy that is KEPT in the reading cache (the program
  // never deletes a file); a UYAP file by itself
  assert.deepEqual((await al("/aktarici/belge/metin?id=belgeGdoc00000001")).g, { id: "belgeGdoc00000001", ad: "Cevap dilekçesi", metin: "Cevap dilekçesi metni", kisaltildi: false });
  assert.equal(d.kayit.kopya.length, 0);
  assert.equal((await al("/aktarici/belge/metin?id=belgePdf000000001")).g.metin, "Taranmış rapor metni");
  assert.equal(d.kayit.kopya.length, 1);
  assert.deepEqual(d.kayit.silinen, []);
  // the same file again: read from the kept copy, no second copy
  assert.equal((await al("/aktarici/belge/metin?id=belgePdf000000001")).g.metin, "Taranmış rapor metni");
  assert.equal(d.kayit.kopya.length, 1);
  assert.equal((await al("/aktarici/belge/metin?id=belgeUdf000000001")).g.metin, "Tensip zaptı");
  // a scan with no text says so; nothing is deleted then either
  const bos = await al("/aktarici/belge/metin?id=belgeBos000000001");
  assert.deepEqual([bos.durum, bos.g], [422, { kod: "okunamadi" }]);
  assert.deepEqual(d.kayit.silinen, []);
  assert.equal(d.kayit.istek.some((x) => x.startsWith("DELETE")), false);
  // a file outside the bound folders cannot be read even by its id; no copy is made of it
  const ozel = await al("/aktarici/belge/metin?id=ozelBelge00000001");
  assert.deepEqual([ozel.durum, ozel.g], [403, { kod: "izin_yok" }]);
  assert.equal(d.kayit.kopya.length, 2);
  // only GET is accepted here, and no DELETE is ever sent to Drive: the program cannot delete a file
  assert.equal((await fetch(`${a.taban}/aktarici/belge/metin?id=belgeGdoc00000001`, { method: "POST", headers: { ...cerez("uye@example.test"), origin: "http://localhost:0" } })).status, 405);
  assert.equal(d.kayit.istek.filter((x) => x.startsWith("DELETE")).length, 0);
  await a.kapat();
});

test("belge baytları: bağlı klasördeki Word ya da UYAP dosyası aslıyla gelir; başka hiçbir şey gelmez, Drive'da hiçbir şey değişmez", async () => {
  const d = sahteDrive();
  const a = await kur({ istemciId: "i", istemciSirri: "s", baglanti: "bag" }, { yenileme: "r" }, (await driveOfisi(d.getir)).getir);
  const al = (id, kim = "uye@example.test", ek = {}) => fetch(`${a.taban}/aktarici/belge/bayt?id=${id}`, { headers: kim ? cerez(kim) : {}, ...ek });
  const red = async (id, kim) => { const y = await al(id, kim); return [y.status, await y.json()]; };

  for (const id of ["belgeUdf000000001", "sablonDocx0000001"]) {
    const y = await al(id);
    assert.equal(y.status, 200, id);
    assert.deepEqual([y.headers.get("content-type"), y.headers.get("cache-control"), y.headers.get("x-content-type-options"), y.headers.get("content-disposition")], ["application/octet-stream", "no-store", "nosniff", "attachment"]);
    const bayt = Buffer.from(await y.arrayBuffer());
    assert.equal(bayt.subarray(0, 2).toString("latin1"), "PK", "the file itself, not its text");
  }
  assert.equal((await al("belgeUdf000000001", null)).status, 401);
  // outside the bound folders, also by its id
  assert.deepEqual(await red("ozelUdf0000000001"), [403, { kod: "izin_yok" }]);
  assert.deepEqual(await red("ozelBelge00000001"), [403, { kod: "izin_yok" }]);
  // only a Word or UYAP file is handed over as it is: not a PDF, not a Google Doc, not a folder
  for (const id of ["belgePdf000000001", "belgeGdoc00000001", "dosyaKlasor000001"]) assert.deepEqual(await red(id), [422, { kod: "okunamadi" }], id);
  assert.deepEqual(await red("sablonBuyuk000001"), [422, { kod: "buyuk" }]);
  assert.deepEqual(await red("kisa"), [400, { kod: "izin_yok" }]);
  assert.equal((await al("belgeUdf000000001", "uye@example.test", { method: "POST", headers: { ...cerez("uye@example.test"), origin: "http://localhost:0" } })).status, 405);
  // reading only: no copy, no new file, no change, no removal
  assert.equal(d.kayit.kopya.length, 0);
  assert.deepEqual(d.kayit.silinen, []);
  assert.equal(d.kayit.istek.some((x) => /^(POST|PATCH|PUT|DELETE)/.test(x) && x !== "POST /token"), false);
  await a.kapat();
});

test("okuma kopyası: aynı belgenin aynı anda iki okunuşu tek önbellek klasörü ve tek kopya bırakır (program silmediği için fazlası kalıcıdır)", async () => {
  const d = sahteDrive();
  // Drive answers after a moment, so the three reads really overlap
  const gec = async (adres, init) => (await new Promise((r) => setTimeout(r, 25)), d.getir(adres, init));
  const a = await kur({ istemciId: "i", istemciSirri: "s", baglanti: "bag" }, { yenileme: "r" }, (await driveOfisi(gec)).getir);
  const al = async () => (await fetch(`${a.taban}/aktarici/belge/metin?id=belgePdf000000001`, { headers: cerez("uye@example.test") })).json();
  const [bir, iki, uc] = await Promise.all([al(), al(), al()]);
  assert.deepEqual([bir.metin, iki.metin, uc.metin], ["Taranmış rapor metni", "Taranmış rapor metni", "Taranmış rapor metni"]);
  assert.equal(d.kayit.kopya.length, 1, "one converted copy");
  assert.equal((d.kayit.acilan ?? []).filter((k) => /okuma önbelleği/.test(k.ad)).length, 1, "one reading-cache folder");
  // a later read, after all of those ended, finds the kept copy
  assert.equal((await al()).metin, "Taranmış rapor metni");
  assert.equal(d.kayit.kopya.length, 1);
  await a.kapat();
});

test("okuma kopyası: uygulama klasörü bağlı değilse dönüştürme 400 klasor_yok verir ve hiçbir şey oluşturmaz (kişisel kök kullanılmaz)", async () => {
  const d = sahteDrive();
  const a = await kur({ istemciId: "i", istemciSirri: "s", baglanti: "bag" }, { yenileme: "r" }, (await driveOfisi(d.getir, { uygulama: false })).getir);
  const al = async (yol) => {
    const y = await fetch(a.taban + yol, { headers: cerez("uye@example.test") });
    return { durum: y.status, g: await y.json() };
  };
  // a converted file (PDF) needs the reading cache: refused, nothing created, nothing sent to the root
  const pdf = await al("/aktarici/belge/metin?id=belgePdf000000001");
  assert.deepEqual([pdf.durum, pdf.g], [400, { kod: "klasor_yok" }]);
  assert.equal(d.kayit.kopya.length, 0);
  assert.equal(d.kayit.istek.some((x) => x.startsWith("POST /drive/v3/files")), false, "no folder or copy request is sent");
  assert.equal(d.kayit.istek.some((x) => /^(POST|PATCH|PUT|DELETE)/.test(x) && x !== "POST /token"), false, "only the sign-in token is asked for");
  // a Google Doc needs no copy and still reads
  assert.equal((await al("/aktarici/belge/metin?id=belgeGdoc00000001")).g.metin, "Cevap dilekçesi metni");
  await a.kapat();
});

test("içtihat karar ekleme: üye ekler (yapıştırılan metin, Drive'daki ya da bilgisayardaki dosya), kim kaydedilir; geri çekme ve güncelleme yalnız yönetici; hiçbir şey silinmez", async () => {
  const d = sahteDrive();
  const giden = [];
  const getir = async (adres, init = {}) => {
    if (!String(adres).startsWith("http://ictihat.ic")) return d.getir(adres, init);
    giden.push({ adres: String(adres), yontem: init.method ?? "GET", govde: init.body ? JSON.parse(Buffer.from(init.body).toString("utf8")) : null });
    if (String(adres).includes("onizle=1")) return new Response(JSON.stringify({ onizleme: { kunye: { esas: "2022/5678" }, ozet: "özet" } }));
    return new Response(JSON.stringify({ id: "ofis:1" }));
  };
  const a = await kur({ istemciId: "i", istemciSirri: "s", baglanti: "bag", yoneticiler: ["sahip@example.test"], ictihatAdres: "http://ictihat.ic:8765", ictihatAnahtari: "gizli" }, { yenileme: "r" }, (await driveOfisi(getir)).getir);
  const h = (kim) => ({ ...cerez(kim), origin: "http://localhost:0", "content-type": "application/json" });
  const gonder = async (yol, govde, kim = "uye@example.test") => {
    const y = await fetch(a.taban + yol, { method: "POST", headers: kim ? h(kim) : { origin: "http://localhost:0" }, body: JSON.stringify(govde) });
    return { durum: y.status, g: await y.json() };
  };
  assert.equal((await gonder("/aktarici/ictihat/karar", {}, null)).durum, 401);
  // pasted text: the relay says who sent it, whatever the page claims
  const yapistirilan = await gonder("/aktarici/ictihat/karar?onizle=1", { metin: "Yargıtay 3. Hukuk Dairesi 2022/5678 E.", dosyaNo: "K-1", kim: "baskasi@example.test" });
  assert.equal(yapistirilan.durum, 200);
  assert.deepEqual(giden.at(-1).govde, { metin: "Yargıtay 3. Hukuk Dairesi 2022/5678 E.", kunye: {}, dosyaNo: "K-1", kim: "uye@example.test" });
  assert.equal(giden.at(-1).adres, "http://ictihat.ic:8765/karar?onizle=1");
  assert.equal("metin" in yapistirilan.g, false);
  // a file already in the office's Drive (read the way documents are read); the text is handed back for the page to add
  const drivedan = await gonder("/aktarici/ictihat/karar?onizle=1", { dosyaId: "belgeGdoc00000001" });
  assert.equal(giden.at(-1).govde.metin, "Cevap dilekçesi metni");
  assert.equal(drivedan.g.metin, "Cevap dilekçesi metni");
  assert.deepEqual((await gonder("/aktarici/ictihat/karar?onizle=1", { dosyaId: "ozelBelge00000001" })).g, { kod: "izin_yok" });
  assert.deepEqual((await gonder("/aktarici/ictihat/karar?onizle=1", { dosyaId: "belgeBos000000001" })).g, { kod: "okunamadi" });
  // a .udf from the computer is read here; a PDF is converted by Drive once and the copy is kept
  const udf = zipYap("content.xml", "<content><![CDATA[Tensip zaptı]]></content>", true);
  await gonder("/aktarici/ictihat/karar?onizle=1", { dosya: { ad: "karar.udf", mime: "application/octet-stream", icerik: udf.toString("base64") } });
  assert.equal(giden.at(-1).govde.metin, "Tensip zaptı");
  const pdf = { ad: "karar.pdf", mime: "application/pdf", icerik: Buffer.from("%PDF-1.4 sahte").toString("base64") };
  const birinci = await gonder("/aktarici/ictihat/karar?onizle=1", { dosya: pdf });
  assert.equal(birinci.g.metin, "PDF'den okunan karar metni");
  await gonder("/aktarici/ictihat/karar", { dosya: pdf, kunye: { esas: "2022/5678" } });
  assert.equal(d.kayit.yuklenen.length, 1);
  assert.deepEqual(giden.at(-1).govde.kunye, { esas: "2022/5678" });
  // a Word file from the computer is read here: no copy of it is made in Drive
  const word = zipYap("word/document.xml", "<w:document><w:body><w:p><w:r><w:t>Word karar metni</w:t></w:r></w:p></w:body></w:document>", true);
  await gonder("/aktarici/ictihat/karar?onizle=1", { dosya: { ad: "karar.docx", mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", icerik: word.toString("base64") } });
  assert.equal(giden.at(-1).govde.metin, "Word karar metni");
  assert.equal(d.kayit.yuklenen.length, 1);
  // "düzelt" (the yönetici's): the id of the replaced decision reaches the machine; it archives the old one, so a member may not send it
  const duzeltme = { metin: "Düzeltilmiş karar metni", kunye: { esas: "2022/5678" }, yerine: "ofis:7" };
  const once = giden.length;
  assert.deepEqual(await gonder("/aktarici/ictihat/karar", duzeltme), { durum: 403, g: { kod: "yonetici_degil" } });
  assert.deepEqual(await gonder("/aktarici/ictihat/karar", { ...duzeltme, yerine: "ofis:7/../x" }, "sahip@example.test"), { durum: 400, g: { kod: "istek_bozuk" } });
  assert.equal(giden.length, once);
  assert.equal((await gonder("/aktarici/ictihat/karar", duzeltme, "sahip@example.test")).durum, 200);
  assert.equal(giden.at(-1).govde.yerine, "ofis:7");
  // withdrawing a decision and updating a source are the yönetici's
  assert.equal((await gonder("/aktarici/ictihat/karar/ofis:1/arsivle", { kim: "x" })).durum, 403);
  assert.equal((await gonder("/aktarici/ictihat/guncelle?kaynak=yargitay", {})).durum, 403);
  assert.equal((await gonder("/aktarici/ictihat/karar/ofis:1/arsivle", {}, "sahip@example.test")).durum, 200);
  assert.equal(giden.at(-1).adres, "http://ictihat.ic:8765/karar/ofis:1/arsivle");
  assert.equal((await gonder("/aktarici/ictihat/guncelle?kaynak=yargitay", {}, "sahip@example.test")).durum, 200);
  assert.equal(giden.at(-1).adres, "http://ictihat.ic:8765/guncelle?kaynak=yargitay");
  const k = await fetch(a.taban + "/aktarici/ictihat/kaynaklar", { headers: cerez("uye@example.test") });
  assert.equal(k.status, 200);
  assert.equal(giden.at(-1).adres, "http://ictihat.ic:8765/kaynaklar");
  assert.equal((await fetch(a.taban + "/aktarici/ictihat/karar/ofis:1/sil", { method: "POST", headers: h("sahip@example.test"), body: "{}" })).status, 404);
  assert.equal(d.kayit.istek.some((x) => x.startsWith("DELETE")), false);
  assert.deepEqual(d.kayit.silinen, []);
  await a.kapat();
});

test("içtihat: üye arar ve okur, kaynakları yalnız yönetici yönetir; hizmetin anahtarı ve adresi sayfaya gitmez", async () => {
  const giden = [];
  const getir = async (adres, init = {}) => {
    giden.push({ adres, yontem: init.method ?? "GET", yetki: init.headers?.authorization });
    if (String(adres).includes("/ara")) return new Response(JSON.stringify({ donen: 1, sonuclar: [{ kimlik: "aym:1", mahkeme: "AYM" }] }));
    return new Response(JSON.stringify({ tamam: true }));
  };
  const yok = await kur({ istemciId: "i", istemciSirri: "s" }, { yenileme: "r" }, getir);
  assert.equal((await fetch(`${yok.taban}/aktarici/ictihat/ara?q=kira`, { headers: cerez("uye@example.test") })).status, 503);
  await yok.kapat();
  const a = await kur({ istemciId: "i", istemciSirri: "s", yoneticiler: ["sahip@example.test"], ictihatAdres: "http://ictihat.ic:8765/", ictihatAnahtari: "gizli-ictihat-anahtari" }, { yenileme: "r" }, getir);
  const h = (kim) => ({ ...cerez(kim), origin: "http://localhost:0", "content-type": "application/json" });
  assert.equal((await fetch(`${a.taban}/aktarici/ictihat/ara?q=kira`)).status, 401);
  const y = await fetch(`${a.taban}/aktarici/ictihat/ara?q=kira%20tespiti&kaynak=aym_norm`, { headers: h("uye@example.test") });
  assert.equal(y.status, 200);
  const metin = await y.text();
  assert.match(metin, /aym:1/);
  assert.deepEqual(giden.at(-1), { adres: "http://ictihat.ic:8765/ara?q=kira%20tespiti&kaynak=aym_norm", yontem: "GET", yetki: "Bearer gizli-ictihat-anahtari" });
  assert.equal(metin.includes("gizli-ictihat-anahtari") || metin.includes("ictihat.ic"), false);
  assert.equal((await fetch(`${a.taban}/aktarici/ictihat/indir`, { method: "POST", headers: h("uye@example.test"), body: JSON.stringify({ kaynak: "aym_norm" }) })).status, 403);
  assert.equal((await fetch(`${a.taban}/aktarici/ictihat/indir`, { method: "POST", headers: h("sahip@example.test"), body: JSON.stringify({ kaynak: "aym_norm" }) })).status, 200);
  assert.equal(giden.at(-1).adres, "http://ictihat.ic:8765/indir");
  // anything else on that machine is not reachable through the relay
  assert.equal((await fetch(`${a.taban}/aktarici/ictihat/anahtar`, { headers: h("sahip@example.test") })).status, 404);
  assert.equal((await fetch(`${a.taban}/aktarici/ictihat/ara`, { method: "POST", headers: h("sahip@example.test"), body: "{}" })).status, 404);
  await a.kapat();
});

test("belge kaydet: yalnız büronun yazabildiği klasöre YENİ dosya; AYH'ye, bağlı olmayan klasöre ve başka siteden yazılmaz", async () => {
  const d = sahteDrive();
  const a = await kur({ istemciId: "i", istemciSirri: "s", baglanti: "bag" }, { yenileme: "r" }, (await driveOfisi(d.getir)).getir);
  const yaz = (govde, kim = "uye@example.test", origin = "http://localhost:0") => fetch(`${a.taban}/aktarici/belge/kaydet`, { method: "POST", headers: { ...(kim ? cerez(kim) : {}), origin, "content-type": "application/json" }, body: JSON.stringify(govde) });
  const icerik = Buffer.from("BELGE İÇERİĞİ", "utf8").toString("base64");
  // the dosya's folder is given as the sheet holds it: a Drive link
  const y = await yaz({ klasor: "https://drive.google.com/drive/folders/dosyaKlasor000001", ad: "2026-11-24 Cevap dilekçesi v1.docx", mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", icerik });
  assert.equal(y.status, 200);
  const g = await y.json();
  assert.equal(g.name, "2026-11-24 Cevap dilekçesi v1.docx");
  assert.match(g.webViewLink, /drive\.google\.com\/file\/d\/yeniBelge/);
  assert.deepEqual(d.kayit.yuklenen, [{ id: g.id, ad: "2026-11-24 Cevap dilekçesi v1.docx", ust: "dosyaKlasor000001", tur: "multipart/related", icerikVar: true }]);
  // the same name again is a second file, never a replace
  assert.equal((await yaz({ klasor: "dosyaKlasor000001", ad: "2026-11-24 Cevap dilekçesi v1.docx", icerik })).status, 200);
  assert.equal(d.kayit.yuklenen.length, 2);
  for (const [govde, durum, kod] of [
    [{ klasor: "ayhKlasor00000001", ad: "x.docx", icerik }, 403, "salt_okunur"],
    [{ klasor: "ozelKlasor0000001", ad: "x.docx", icerik }, 403, "izin_yok"],
    [{ klasor: "", ad: "x.docx", icerik }, 400, "klasor_yok"],
    [{ klasor: "dosyaKlasor000001", ad: "", icerik }, 400, "belge_bos"],
    [{ klasor: "dosyaKlasor000001", ad: "x.docx", icerik: "" }, 400, "belge_bos"],
  ]) {
    const r = await yaz(govde);
    assert.deepEqual([r.status, (await r.json()).kod], [durum, kod]);
  }
  assert.equal((await yaz({ klasor: "dosyaKlasor000001", ad: "x.docx", icerik }, null)).status, 401);
  assert.equal((await yaz({ klasor: "dosyaKlasor000001", ad: "x.docx", icerik }, "uye@example.test", "https://kotu.example")).status, 403);
  assert.equal(d.kayit.yuklenen.length, 2);
  await a.kapat();
});

test("2.24: bilgisayardan gelen PDF okunur: okuma kopyası büronun uygulama klasöründe kalır, aynı dosya ikinci kez yüklenmez; PDF olmayan, girişsiz ve başka siteden gelen istek reddedilir", async () => {
  const d = sahteDrive();
  const a = await kur({ istemciId: "i", istemciSirri: "s", baglanti: "bag" }, { yenileme: "r" }, (await driveOfisi(d.getir)).getir);
  const oku = (govde, kim = "uye@example.test", origin = "http://localhost:0") => fetch(`${a.taban}/aktarici/belge/oku`, { method: "POST", headers: { ...(kim ? cerez(kim) : {}), origin, "content-type": "application/json" }, body: JSON.stringify(govde) });
  const icerik = Buffer.from("%PDF- taranmış sayfa").toString("base64");
  const y = await oku({ ad: "tarama.pdf", icerik });
  assert.equal(y.status, 200);
  assert.deepEqual(await y.json(), { metin: "PDF'den okunan karar metni" });
  assert.equal(d.kayit.yuklenen.length, 1);
  assert.match(d.kayit.yuklenen[0].ad, /^okuma yukleme [0-9a-f]{64}$/);
  assert.equal((await oku({ ad: "tarama.pdf", icerik })).status, 200);
  assert.equal(d.kayit.yuklenen.length, 1);
  for (const govde of [{ ad: "program.exe", icerik }, { ad: "bos.pdf", icerik: "" }, null]) {
    const r = await oku(govde);
    assert.deepEqual([r.status, (await r.json()).kod], [400, "belge_bos"]);
  }
  assert.equal((await oku({ ad: "tarama.pdf", icerik }, null)).status, 401);
  assert.equal((await oku({ ad: "tarama.pdf", icerik }, "uye@example.test", "https://kotu.example")).status, 403);
  assert.equal(d.kayit.yuklenen.length, 1);
  assert.equal(d.kayit.silinen.length, 0);
  await a.kapat();
});

test("yanıt vermeyen model süre dolunca kesilir ve bunu söyler", async () => {
  const asili = (_adres, init) => new Promise((_, reddet) => init.signal.addEventListener("abort", () => reddet(init.signal.reason)));
  await assert.rejects(() => uyumluCagir({ taban: "https://api.example.test/v1", anahtar: "k", model: "m", istem: "x", getir: asili, sure: 30 }), (e) => e.kod === "zaman_asimi");
  await assert.rejects(() => uyumluCagir({ taban: "https://api.example.test/v1", anahtar: "k", model: "m", istem: "x", getir: async () => { throw new Error("ağ"); }, sure: 30 }), (e) => e.kod === "ulasilamadi");
});

test("düşünen model boş yanıt verirse tek çağrıyla bos_yanit döner (16-S-02: gizli ikinci çağrı yok); sağlayıcı hatası ve boş yanıt adıyla söylenir", async () => {
  const govdeler = [];
  const bos = { choices: [{ message: { content: null, reasoning_content: "…" }, finish_reason: "length" }] };
  const dolu = { choices: [{ message: { content: "taslak" }, finish_reason: "stop" }], model: "m" };
  const sirayla = (...yanitlar) => async (_adres, init) => {
    govdeler.push(JSON.parse(init.body));
    const [durum, g] = yanitlar.shift();
    return new Response(JSON.stringify(g), { status: durum });
  };
  const ortak = { taban: "https://api.example.test/v1", anahtar: "k", model: "m", istem: "x", sure: 1000 };
  await assert.rejects(() => uyumluCagir({ ...ortak, getir: sirayla([200, bos], [200, dolu]) }), (e) => e.kod === "bos_yanit");
  assert.equal(govdeler.length, 1);
  await assert.rejects(() => uyumluCagir({ ...ortak, getir: sirayla([500, {}], [503, {}]) }), (e) => e.kod === "saglayici_hata");
  // one stumble of the provider is tried again
  assert.equal((await uyumluCagir({ ...ortak, getir: sirayla([502, {}], [200, dolu]) })).text, "taslak");
});

test("model listesinde yalnız yazı yazan modeller kalır", async () => {
  const getir = async () => new Response(JSON.stringify({ data: ["meta/llama-4-70b-instruct", "nvidia/embed-qa-4", "nvidia/ai-synthetic-video-detector", "fastino/gliner2-pii", "nvidia/rerank-qa-mistral-4b", "openai/whisper-large-v3", "mistralai/mistral-large-4"].map((id) => ({ id })) }), { status: 200 });
  assert.deepEqual(await modelListesi({ saglayici: "nvidia", anahtar: "k" }, getir), ["meta/llama-4-70b-instruct", "mistralai/mistral-large-4"]);
});

test("yeniden denemeler tek bir süreyi paylaşır", async () => {
  let n = 0;
  const yavas = (_adres, init) => new Promise((coz, reddet) => {
    n += 1;
    init.signal.addEventListener("abort", () => reddet(init.signal.reason));
    if (n === 1) setTimeout(() => coz(new Response("{}", { status: 500 })), 60);
  });
  const t = Date.now();
  await assert.rejects(() => uyumluCagir({ taban: "https://api.example.test/v1", anahtar: "k", model: "m", istem: "x", getir: yavas, sure: 100 }), (e) => e.kod === "zaman_asimi");
  assert.ok(Date.now() - t < 180, "the second attempt got only what was left of the limit");
});

const sseAkisi = (parcalar, { sonraSus = false } = {}) => (_adres, init) => {
  const kod = new TextEncoder();
  const body = new ReadableStream({
    start(c) {
      for (const p of parcalar) c.enqueue(kod.encode(p));
      if (sonraSus) init.signal.addEventListener("abort", () => c.error(init.signal.reason));
      else c.close();
    },
  });
  return Promise.resolve(new Response(body, { status: 200 }));
};
const veri = (o) => `data: ${JSON.stringify(o)}\n\n`;

test("akan yanıt parça parça verilir; satır ortasından bölünmüş parça da okunur", async () => {
  const gelen = [];
  const a = veri({ model: "m-1", choices: [{ delta: { content: "Sayın " } }] });
  const b = veri({ choices: [{ delta: { reasoning_content: "düşünüyor" } }] }) + veri({ choices: [{ delta: { content: "Mahkeme" } }], usage: { prompt_tokens: 7, completion_tokens: 2 } }) + "data: [DONE]\n\n";
  const r = await uyumluAkis({ taban: "https://api.example.test/v1", anahtar: "k", model: "m", istem: "x", yaz: (p) => gelen.push(p), getir: sseAkisi([a.slice(0, 20), a.slice(20) + b]) });
  assert.deepEqual(gelen, ["Sayın ", "Mahkeme"]);
  assert.deepEqual([r.text, r.model, r.kullanim], ["Sayın Mahkeme", "m-1", { girdi: 7, cikti: 2 }]);
});

test("akan yanıt susarsa kesilir, dışarıdan durdurulabilir, boş biterse söylenir", async () => {
  const ortak = { taban: "https://api.example.test/v1", anahtar: "k", model: "m", istem: "x" };
  const yarim = [veri({ choices: [{ delta: { content: "ya" } }] })];
  await assert.rejects(() => uyumluAkis({ ...ortak, getir: sseAkisi(yarim, { sonraSus: true }), bosluk: 40 }), (e) => e.kod === "zaman_asimi");
  const kes = new AbortController();
  setTimeout(() => kes.abort(), 20);
  await assert.rejects(() => uyumluAkis({ ...ortak, getir: sseAkisi(yarim, { sonraSus: true }), sinyal: kes.signal, bosluk: 5000 }), (e) => e.kod === "durduruldu");
  await assert.rejects(() => uyumluAkis({ ...ortak, getir: sseAkisi(["data: [DONE]\n\n"]) }), (e) => e.kod === "bos_yanit");
  await assert.rejects(() => uyumluAkis({ ...ortak, getir: async () => new Response("{}", { status: 401 }) }), (e) => e.kod === "anahtar_red");
});

test("düşünen model canlı sayılır ve bildirilir; hiç yazmaya başlamayan yanıt bırakılır", async () => {
  const ortak = { taban: "https://api.example.test/v1", anahtar: "k", model: "m", istem: "x" };
  let dusundu = 0;
  const dusunce = veri({ choices: [{ delta: { reasoning_content: "…" } }] });
  const r = await uyumluAkis({ ...ortak, dusun: () => (dusundu += 1), getir: sseAkisi([dusunce, dusunce, veri({ choices: [{ delta: { content: "tamam" }, finish_reason: "stop" }] })]) });
  assert.deepEqual([r.text, dusundu], ["tamam", 2]);
  // thinking forever without a word: given up at the first-text limit, not kept alive by the thinking
  const surekli = (_adres, init) => {
    const kod = new TextEncoder();
    let t;
    const body = new ReadableStream({
      start(c) {
        t = setInterval(() => c.enqueue(kod.encode(dusunce)), 5);
        init.signal.addEventListener("abort", () => { clearInterval(t); c.error(init.signal.reason); });
      },
    });
    return Promise.resolve(new Response(body, { status: 200 }));
  };
  await assert.rejects(() => uyumluAkis({ ...ortak, getir: surekli, bosluk: 1000, ilkMetin: 60 }), (e) => e.kod === "zaman_asimi");
  // a provider's empty keep-alive lines are not life
  const bosSatir = (_adres, init) => {
    const kod = new TextEncoder();
    let t;
    const body = new ReadableStream({
      start(c) {
        c.enqueue(kod.encode(veri({ choices: [{ delta: { content: "a" } }] })));
        t = setInterval(() => c.enqueue(kod.encode(": keep-alive\n\n")), 5);
        init.signal.addEventListener("abort", () => { clearInterval(t); c.error(init.signal.reason); });
      },
    });
    return Promise.resolve(new Response(body, { status: 200 }));
  };
  await assert.rejects(() => uyumluAkis({ ...ortak, getir: bosSatir, bosluk: 50, ilkMetin: 5000 }), (e) => e.kod === "zaman_asimi");
});

test("birden çok anahtar: yan yana eklenir, tek tek kaldırılır, soru hangi anahtarla gideceğini söyler; başkasının anahtarı seçilemez", async () => {
  const cagrilar = [];
  const disari = [];
  const veri = mkdtempSync(join(tmpdir(), "aktarici-"));
  writeFileSync(join(veri, "ayar.json"), JSON.stringify({ oturumSirri: SIR, dbCanli: true, istemciId: "i", istemciSirri: "s", yoneticiler: ["sahip@example.test"] }));
  writeFileSync(join(veri, "jeton.json"), JSON.stringify({ yenileme: "r" }));
  // a key saved before lists existed: one record, no id
  writeFileSync(join(veri, "anahtarlar.json"), JSON.stringify({ "uye@example.test": { saglayici: "nvidia", anahtar: "nvapi-eski-tek-anahtar-0000000001-EEEE", model: "a-model", tarih: "2026-11-01" } }));
  const getir = async (adres, init = {}) => {
    disari.push({ adres, yetki: init.headers?.authorization });
    if (adres.endsWith("/models")) return new Response(JSON.stringify({ data: [{ id: "a-model" }] }));
    if (adres.endsWith("/chat/completions")) return new Response(JSON.stringify({ model: JSON.parse(init.body).model, choices: [{ message: { content: "Uyumlu yanıt" }, finish_reason: "stop" }] }));
    return new Response("{}");
  };
  const { sunucu } = aktariciKur({ veri, sayfa: join(veri, "yok.html"), port: 0, getir, model: async (g) => (cagrilar.push(g), { text: "Yanıt", model: g.model, kullanim: { girdi: 1, cikti: 1 } }) });
  await new Promise((r) => sunucu.listen(0, "127.0.0.1", r));
  const taban = `http://127.0.0.1:${sunucu.address().port}`;
  const ist = (yol, yontem, kim, govde) => fetch(taban + yol, { method: yontem, headers: { ...(kim ? cerez(kim) : {}), origin: "http://localhost:0", "content-type": "application/json" }, ...(govde ? { body: JSON.stringify(govde) } : {}) });
  const A = "sk-ant-deneme-anahtari-0001-ABCD";

  // the old single key is the first of the list
  let d = await (await ist("/aktarici/anahtar", "GET", "uye@example.test")).json();
  assert.deepEqual(d.kendiListe.map((k) => [k.id, k.saglayici, k.son4]), [["k1", "nvidia", "EEEE"]]);

  // a second key beside it, with a name; the same key twice is refused; the key itself never comes back
  const e = await (await ist("/aktarici/anahtar", "PUT", "uye@example.test", { anahtar: A, ad: "Claude (benim)", ekle: true })).json();
  assert.equal(e.liste.length, 2);
  assert.deepEqual([e.liste[1].ad, e.liste[1].saglayici, e.liste[1].son4], ["Claude (benim)", "anthropic", "ABCD"]);
  assert.equal(JSON.stringify(e).includes(A), false);
  assert.deepEqual(await (await ist("/aktarici/anahtar", "PUT", "uye@example.test", { anahtar: A, ekle: true })).json(), { kod: "anahtar_var" });

  // the model list comes grouped by key; a question names its key
  const m = await (await ist("/aktarici/anahtar/modeller", "GET", "uye@example.test")).json();
  assert.deepEqual(m.gruplar.map((g) => [g.anahtar, g.saglayici, g.modeller.length]), [["kendi:k1", "nvidia", 1], [`kendi:${e.id}`, "anthropic", 4]]);
  await ist("/aktarici/model", "POST", "uye@example.test", { istem: "Soru", anahtar: `kendi:${e.id}`, model: "claude-haiku-5-5" });
  assert.equal(cagrilar.at(-1).anahtar, A);
  await ist("/aktarici/model", "POST", "uye@example.test", { istem: "Soru", anahtar: "kendi:k1", model: "a-model" });
  assert.equal(disari.at(-1).yetki, "Bearer nvapi-eski-tek-anahtar-0000000001-EEEE");
  // no key named: the first one
  await ist("/aktarici/model", "POST", "uye@example.test", { istem: "Soru", model: "a-model" });
  assert.equal(disari.at(-1).adres, "https://integrate.api.nvidia.com/v1/chat/completions");

  // another person cannot use it, by any name; a malformed name is refused, not ignored
  assert.equal((await ist("/aktarici/model", "POST", "baska@example.test", { istem: "Soru", anahtar: `kendi:${e.id}`, model: "x" })).status, 409);
  assert.equal((await ist("/aktarici/model", "POST", "uye@example.test", { istem: "Soru", anahtar: "uye@example.test:k1", model: "x" })).status, 409);

  // the office's list is the yönetici's to change; everyone may use an office key
  assert.equal((await ist("/aktarici/anahtar?kapsam=ofis", "PUT", "uye@example.test", { anahtar: A, ekle: true })).status, 403);
  const o = await (await ist("/aktarici/anahtar?kapsam=ofis", "PUT", "sahip@example.test", { anahtar: "nvapi-ofis-anahtari-00000000002-OOOO", ad: "Ofis NVIDIA", ekle: true })).json();
  assert.equal((await ist("/aktarici/model", "POST", "baska@example.test", { istem: "Soru", anahtar: `ofis:${o.id}`, model: "a-model" })).status, 200);
  assert.equal(disari.at(-1).yetki, "Bearer nvapi-ofis-anahtari-00000000002-OOOO");

  // one key removed, the other stays; an unknown id says so
  assert.equal((await ist("/aktarici/anahtar?id=yok1", "DELETE", "uye@example.test")).status, 404);
  const s = await (await ist("/aktarici/anahtar?id=k1", "DELETE", "uye@example.test")).json();
  assert.deepEqual(s.liste.map((k) => k.id), [e.id]);
  assert.equal((await ist("/aktarici/model", "POST", "uye@example.test", { istem: "Soru", anahtar: "kendi:k1", model: "a-model" })).status, 409);
  await new Promise((r) => sunucu.close(r));
});

test("Resmî Gazete: günün sayfası bir kez alınır; hafta sonu bir önceki sayıya gider; giriş ister", async () => {
  const veri = mkdtempSync(join(tmpdir(), "aktarici-"));
  writeFileSync(join(veri, "ayar.json"), JSON.stringify({ oturumSirri: SIR, dbCanli: true, istemciId: "i", istemciSirri: "s", yoneticiler: [] }));
  writeFileSync(join(veri, "jeton.json"), JSON.stringify({ yenileme: "r" }));
  const istenen = [];
  const getir = async (adres) => {
    istenen.push(adres);
    return adres.endsWith("/2026/11/20261120.htm") ? new Response("<html>cuma</html>") : new Response("yok", { status: 404 });
  };
  // the clock is the test's own: the Gündem looks two weeks back, so fixed days would fall out of it as real time passes
  const { sunucu } = aktariciKur({ veri, sayfa: join(veri, "yok.html"), port: 0, getir, simdi: () => Date.parse("2026-11-24T09:00:00Z") });
  await new Promise((r) => sunucu.listen(0, "127.0.0.1", r));
  const taban = `http://127.0.0.1:${sunucu.address().port}`;
  const al = (gun, kim = "uye@example.test") => fetch(`${taban}/aktarici/gazete?gun=${gun}`, { headers: kim ? cerez(kim) : {} });
  assert.equal((await al("2026-11-22", null)).status, 401);
  assert.equal((await al("22.11.2026")).status, 400);
  const y = await (await al("2026-11-22")).json(); // a Sunday: Saturday has none, Friday has
  assert.deepEqual([y.tarih, Buffer.from(y.govde, "base64").toString()], ["2026-11-20", "<html>cuma</html>"]);
  assert.deepEqual(istenen.map((a) => a.slice(-12)), ["20261122.htm", "20261121.htm", "20261120.htm"]);
  await al("2026-11-22");
  assert.equal(istenen.length, 3); // kept, not fetched again
  await new Promise((r) => sunucu.close(r));
});

test("klasör aç: müvekkil ya da dosya klasörü yazılabilen kökün altında açılır, alt klasörleriyle; aynı adla ikinci kez açılmaz", async () => {
  const d = sahteDrive();
  const a = await kur({ istemciId: "i", istemciSirri: "s", baglanti: "bag" }, { yenileme: "r" }, (await driveOfisi(d.getir)).getir);
  const ac = (govde, kim = "uye@example.test", origin = "http://localhost:0") => fetch(`${a.taban}/aktarici/belge/klasor`, { method: "POST", headers: { ...(kim ? cerez(kim) : {}), origin, "content-type": "application/json" }, body: JSON.stringify(govde) });
  const y = await ac({ ust: "https://drive.google.com/drive/folders/muvekkilA00000001", ad: "D-0500 · Kira tespiti / 2026-12", alt: ["1- Dilekçelerimiz", "2- Duruşma Tutanakları"] });
  assert.equal(y.status, 200);
  const g = await y.json();
  // a slash cannot be in a folder name; everything else stays as typed
  assert.deepEqual([g.ad, g.yeni, g.adres, g.alt.map((x) => [x.ad, x.yeni])], ["D-0500 · Kira tespiti 2026-12", true, `https://drive.google.com/drive/folders/${g.id}`, [["1- Dilekçelerimiz", true], ["2- Duruşma Tutanakları", true]]]);
  assert.deepEqual(d.kayit.acilan.map((x) => [x.ad, x.ust]), [["D-0500 · Kira tespiti 2026-12", "muvekkilA00000001"], ["1- Dilekçelerimiz", g.id], ["2- Duruşma Tutanakları", g.id]]);
  // asked again: the same folder, nothing new
  const g2 = await (await ac({ ust: "muvekkilA00000001", ad: "D-0500 · Kira tespiti / 2026-12", alt: ["1- Dilekçelerimiz"] })).json();
  assert.deepEqual([g2.id, g2.yeni, g2.alt[0].yeni, d.kayit.acilan.length], [g.id, false, false, 3]);
  // the new folder lies under a bound root, so a document can be saved into it at once
  const kayitY = await fetch(`${a.taban}/aktarici/belge/kaydet`, { method: "POST", headers: { ...cerez("uye@example.test"), origin: "http://localhost:0", "content-type": "application/json" }, body: JSON.stringify({ klasor: g.id, ad: "x.docx", icerik: Buffer.from("BELGE İÇERİĞİ").toString("base64") }) });
  assert.equal(kayitY.status, 200);
  for (const [govde, durum, kod] of [
    [{ ust: "ayhKlasor00000001", ad: "x" }, 403, "salt_okunur"],
    [{ ust: "ozelKlasor0000001", ad: "x" }, 403, "izin_yok"],
    [{ ust: "", ad: "x" }, 400, "klasor_yok"],
    [{ ust: "muvekkilA00000001", ad: " / " }, 400, "belge_bos"],
  ]) {
    const r = await ac(govde);
    assert.deepEqual([r.status, (await r.json()).kod], [durum, kod]);
  }
  assert.equal((await ac({ ust: "muvekkilA00000001", ad: "x" }, null)).status, 401);
  assert.equal((await ac({ ust: "muvekkilA00000001", ad: "x" }, "uye@example.test", "https://kotu.example")).status, 403);
  assert.equal(d.kayit.acilan.length, 3);
  await a.kapat();
});

test("GÜVENLİK KURALI: program hiçbir dosyayı silemez; silen ya da çöpe atan hiçbir istek aktarıcıdan çıkmaz", () => {
  const D = "https://www.googleapis.com/drive/v3/files";
  for (const [adres, init] of [
    [`${D}/abc`, { method: "DELETE" }],
    [`${D}/abc`, { method: "delete" }],
    [`${D}/abc`, { method: "PATCH", body: JSON.stringify({ trashed: true }) }],
    [`${D}/abc`, { method: "PATCH", body: '{ "name": "x", "trashed" : true }' }],
    [`${D}/abc`, { method: "PATCH", body: Buffer.from('{"trashed":true}') }],
    [`${D}/trash`, { method: "POST" }],
    ["https://www.googleapis.com/drive/v2/files/abc/trash", { method: "POST" }],
    ["https://www.googleapis.com/drive/v3/files/emptyTrash", {}],
  ]) assert.equal(silmeIstegiMi(adres, init), true, `${init.method} ${adres}`);
  for (const [adres, init] of [
    [`${D}?q=${encodeURIComponent("'x' in parents and trashed = false")}`, {}],
    [`${D}/abc?fields=id,name,trashed`, {}],
    [`${D}/abc/copy`, { method: "POST", body: JSON.stringify({ name: "okuma", parents: ["k"] }) }],
    [D, { method: "POST", body: JSON.stringify({ name: "Yeni klasör", mimeType: "application/vnd.google-apps.folder" }) }],
    [`${D}/abc`, { method: "PATCH", body: JSON.stringify({ trashed: false, name: "x" }) }],
  ]) assert.equal(silmeIstegiMi(adres, init), false, `${init.method ?? "GET"} ${adres}`);
});

test("takvim: yalnız büronun bağladığı takvimler; yazma yalnız YAZMA=VAR olana; kaldırma 'iptal' olarak gider, DELETE gitmez", async () => {
  assert.deepEqual(takvimSatirlari([["BÜRO", "ROL", "TAKVİM ID", "YAZMA"], ["KCD", "duruşma", "kcd@example.test", "VAR"], ["AYH", "duruşma", "ayh@group.calendar.google.com", "YOK"], ["KCD", "görev", "x", "VAR"]]), [
    { id: "kcd@example.test", buro: "KCD", rol: "duruşma", yazma: true },
    { id: "ayh@group.calendar.google.com", buro: "AYH", rol: "duruşma", yazma: false },
  ]);
  const giden = [];
  const getir = async (adres, init = {}) => {
    const u = new URL(adres);
    if (u.host === "oauth2.googleapis.com") return new Response(JSON.stringify({ access_token: "ofis", expires_in: 3600 }));
    giden.push({ yontem: init.method ?? "GET", adres: `${u.pathname}${u.search}`, govde: init.body ? JSON.parse(Buffer.from(init.body).toString("utf8")) : null, yetki: init.headers?.authorization });
    return new Response(JSON.stringify({ id: "olay1", items: [] }));
  };
  const o = await ofisli(getir, [[1, "TAKVİMLER", [["BÜRO", "ROL", "TAKVİM ID", "YAZMA"], ["KCD", "duruşma", "kcd@example.test", "VAR"], ["AYH", "duruşma", "ayh@group.calendar.google.com", "YOK"]]]]);
  const a = await kur({ istemciId: "i", istemciSirri: "s", baglanti: "bag" }, { yenileme: "r" }, o.getir);
  const ist = (yol, yontem = "GET", govde, kim = "uye@example.test", origin = "http://localhost:0") => fetch(a.taban + yol, { method: yontem, headers: { ...(kim ? cerez(kim) : {}), origin, "content-type": "application/json" }, ...(govde ? { body: JSON.stringify(govde) } : {}) });
  const K = "/aktarici/takvim/v3/calendars/kcd%40example.test/events";
  const A = "/aktarici/takvim/v3/calendars/ayh%40group.calendar.google.com/events";

  assert.equal((await ist(K, "GET", null, null)).status, 401);
  assert.deepEqual((await (await ist("/aktarici/takvim")).json()).takvimler.map((t) => [t.id, t.yazma]), [["kcd@example.test", true], ["ayh@group.calendar.google.com", false]]);
  // reading a bound calendar, with the page's own query passed on and the office's token (never the page's)
  assert.equal((await ist(`${K}?timeMin=2026-11-24T00%3A00%3A00Z&singleEvents=true`)).status, 200);
  assert.deepEqual([giden.at(-1).yontem, giden.at(-1).adres, giden.at(-1).yetki], ["GET", "/calendar/v3/calendars/kcd%40example.test/events?timeMin=2026-11-24T00%3A00%3A00Z&singleEvents=true", "Bearer ofis"]);
  // a calendar the office did not bind: refused before Google is asked
  const once = giden.length;
  assert.deepEqual([(await ist("/aktarici/takvim/v3/calendars/baskasi%40example.test/events")).status, giden.length], [403, once]);
  // writing where it is allowed
  assert.equal((await ist(K, "POST", { summary: "Duruşma" })).status, 200);
  assert.deepEqual([giden.at(-1).yontem, giden.at(-1).govde], ["POST", { summary: "Duruşma" }]);
  assert.equal((await ist(`${K}/olay1`, "PATCH", { summary: "Yeni saat" })).status, 200);
  // removing: the entry is cancelled (it stays in the calendar's bin); no DELETE ever leaves the relay
  assert.equal((await ist(`${K}/olay1`, "DELETE")).status, 200);
  assert.deepEqual([giden.at(-1).yontem, giden.at(-1).adres, giden.at(-1).govde], ["PATCH", "/calendar/v3/calendars/kcd%40example.test/events/olay1?sendUpdates=none", { status: "cancelled" }]);
  assert.equal(giden.some((g) => g.yontem === "DELETE"), false);
  // a read-only calendar can be read, never written
  assert.equal((await ist(A)).status, 200);
  for (const [yol, yontem] of [[A, "POST"], [`${A}/olay1`, "PATCH"], [`${A}/olay1`, "DELETE"]]) assert.deepEqual([(await ist(yol, yontem, { summary: "x" })).status], [403]);
  // shapes that are not an event call, and another site
  assert.equal((await ist(`${K}/olay1`, "POST", { summary: "x" })).status, 405);
  assert.equal((await ist(K, "PATCH", { summary: "x" })).status, 405);
  assert.equal((await ist("/aktarici/takvim/v3/calendars/kcd%40example.test/acl")).status, 404);
  assert.equal((await ist(K, "POST", { summary: "x" }, "uye@example.test", "https://kotu.example")).status, 403);
  await a.kapat();
});

test("eski içe aktarım kapıları yoktur: yönetici de olsa adres bulunmaz ve veritabanına hiçbir şey gitmez", async () => {
  const giden = [];
  const getir = async (adres) => (giden.push(String(adres)), new Response("{}"));
  const a = await kur({ istemciId: "i", istemciSirri: "s", yoneticiler: ["sahip@example.test"] }, { yenileme: "r" }, getir);
  const h = { ...cerez("sahip@example.test"), origin: "http://localhost:0", "content-type": "application/json" };
  const govde = JSON.stringify({ ortam: "canli", koleksiyon: "dosyalar", kayitlar: [{ id: "D-0001" }] });
  for (const [yol, init] of [["db/aktar", { method: "POST", headers: h, body: govde }], ["db/durum?ortam=deneme", { headers: h }], ["db/kayit?koleksiyon=dosyalar&id=D-0001", { headers: h }]]) {
    assert.equal((await fetch(`${a.taban}/aktarici/${yol}`, init)).status, 404, yol);
  }
  assert.equal(giden.some((g) => g.includes("firestore")), false);
  await a.kapat();
});

test("gerçek ortam: KCD_DB_CANLI=1 olmadan tablo yollarında kapalı, ile açık (anahtar ortam değişkenidir)", async () => {
  const getir = async (adres) => {
    if (String(adres).startsWith("http://metadata.google.internal/")) return new Response(String(adres).endsWith("/token") ? JSON.stringify({ access_token: "hizmet" }) : "kcd-proje");
    return new Response("{}", { status: 404 });
  };
  const oku = async () => {
    const a = await kur({ dbCanli: false, istemciId: "i", istemciSirri: "s", yoneticiler: ["sahip@example.test"] }, { yenileme: "r" }, getir);
    const r = await fetch(`${a.taban}/aktarici/db/tablo/bilgi?ortam=canli&dosya=x`, { headers: cerez("sahip@example.test") });
    const kod = (await r.json()).kod;
    await a.kapat();
    return kod;
  };
  delete process.env.KCD_DB_CANLI;
  assert.equal(await oku(), "canli_kapali");
  process.env.KCD_DB_CANLI = "1";
  try {
    assert.notEqual(await oku(), "canli_kapali");
  } finally {
    delete process.env.KCD_DB_CANLI;
  }
});

test("the relay works in its own folder only: a page left open from before the move is told to reload, and the copy step is gone", async () => {
  const f = firestoreSahte();
  await tohumla(f, "dosya-1", [[5, "liste", [["no", "AD"], ["D-0001", "Ali"]]]]);
  const getir = async (adres, init = {}) => {
    const s = String(adres);
    if (s.startsWith("https://oauth2.googleapis.com/token")) return new Response(JSON.stringify({ access_token: "google-jetonu", expires_in: 3600 }));
    const y = await f.getir(adres, init);
    return new Response(await y.text(), { status: y.status });
  };
  process.env.KCD_DB_ORTAM = "canli";
  process.env.KCD_DB_CANLI = "1";
  let a;
  try {
    a = await kur({ istemciId: "i", istemciSirri: "s", yoneticiler: ["sahip@example.test"] }, { yenileme: "r" }, getir);
    const json = { ...cerez("sahip@example.test"), origin: "http://localhost:0", "content-type": "application/json" };
    const once = f.commitler().length;
    const eski = await fetch(`${a.taban}/aktarici/db/tablo/oku`, { method: "POST", headers: json, body: JSON.stringify({ ortam: "deneme", dosya: "dosya-1", araliklar: ["'liste'!A1"] }) });
    assert.deepEqual([eski.status, (await eski.json()).kod], [409, "sayfa_eski"]);
    const yaz = await fetch(`${a.taban}/aktarici/db/tablo/yaz`, { method: "POST", headers: json, body: JSON.stringify({ ortam: "deneme", dosya: "dosya-1", yazimlar: [{ aralik: "'liste'!B2", degerler: [["Veli"]] }] }) });
    assert.equal(yaz.status, 409);
    assert.equal((await fetch(`${a.taban}/aktarici/db/tablo/bilgi?ortam=deneme&dosya=dosya-1`, { headers: json })).status, 409);
    assert.equal(f.commitler().length, once);
    const tasima = await fetch(`${a.taban}/aktarici/tasima`, { method: "POST", headers: { ...json, "content-type": "application/x-www-form-urlencoded" } });
    assert.equal(tasima.status, 404);
    assert.equal(f.commitler().length, once);
  } finally {
    await a?.kapat();
    delete process.env.KCD_DB_ORTAM;
    delete process.env.KCD_DB_CANLI;
  }
});

test("the folder page is the yönetici's alone and writes nothing when opened", async () => {
  const f = firestoreSahte();
  await tohumla(f, "bag", [[5, "KLASÖRLER", [["ROL", "BÜRO", "KLASÖR ID", "AD BAĞLANDIĞI ANDA", "YAZMA"], ["uygulama", "KCD", "uygulamaKlasoru0001", "KCDAI", "VAR"]]]]);
  const getir = async (adres, init = {}) => {
    const s = String(adres);
    if (s.startsWith("https://oauth2.googleapis.com/token")) return new Response(JSON.stringify({ access_token: "google-jetonu", expires_in: 3600 }));
    if (s.startsWith("https://www.googleapis.com/drive/")) return new Response("{}", { status: 404 });
    const y = await f.getir(adres, init);
    return new Response(await y.text(), { status: y.status });
  };
  process.env.KCD_DB_ORTAM = "canli";
  process.env.KCD_DB_CANLI = "1";
  let a;
  try {
    a = await kur({ istemciId: "i", istemciSirri: "s", baglanti: "bag", yoneticiler: ["sahip@example.test"] }, { yenileme: "r" }, getir);
    const h = (kim) => ({ ...cerez(kim), origin: "http://localhost:0", "content-type": "application/x-www-form-urlencoded" });
    const adres = `${a.taban}/aktarici/klasorler`;
    assert.equal((await fetch(adres)).status, 401);
    assert.equal((await fetch(adres, { method: "POST", headers: h("uye@example.test"), body: "rol=yedekler&klasor=abcdefghijklmnop" })).status, 403);
    assert.equal((await fetch(adres, { method: "POST", headers: { ...h("sahip@example.test"), origin: "https://kotu.example" } })).status, 403);
    const once = f.commitler().length;
    const sayfa = await (await fetch(adres, { headers: h("sahip@example.test") })).text();
    assert.match(sayfa, /name="klasor"/);
    const yanitSayfasi = await (await fetch(adres, { method: "POST", headers: h("sahip@example.test"), body: "rol=yedekler&klasor=abcdefghijklmnop" })).text();
    assert.match(yanitSayfasi, /Klasör bulunamadı/);
    assert.equal(f.commitler().length, once);
  } finally {
    await a?.kapat();
    delete process.env.KCD_DB_ORTAM;
    delete process.env.KCD_DB_CANLI;
  }
});

test("tablo deposu yolları: girişsiz 401, kitap yazma yolu yok, üye okur ve yazar, silme istekleri reddedilir, ofis gzip", async () => {
  const f = firestoreSahte();
  const giden = [];
  const getir = async (adres, init = {}) => {
    const s = String(adres);
    giden.push({ adres: s, yontem: init.method ?? "GET" });
    if (s.startsWith("https://oauth2.googleapis.com/token")) return new Response(JSON.stringify({ access_token: "google-jetonu", expires_in: 3600 }));
    const y = await f.getir(adres, init);
    return new Response(await y.text(), { status: y.status });
  };
  const a = await kur({ istemciId: "i", istemciSirri: "s", yoneticiler: ["sahip@example.test"] }, { yenileme: "r" }, getir);
  const h = (kim) => ({ ...cerez(kim), origin: "http://localhost:0", "content-type": "application/json" });
  const gonder = (yol, kim, govde, ek = {}) => fetch(`${a.taban}/aktarici/db/tablo/${yol}`, { method: "POST", headers: { ...(kim ? h(kim) : { origin: "http://localhost:0", "content-type": "application/json" }), ...ek }, body: JSON.stringify(govde) });
  const oku = { ortam: "canli", dosya: "dosya-1", araliklar: ["'liste'!A1:B2"] };
  assert.equal((await gonder("oku", null, oku)).status, 401);
  assert.equal((await fetch(`${a.taban}/aktarici/db/tablo/bilgi?dosya=dosya-1`)).status, 401);
  // a whole workbook cannot be written over the web, not even by a yönetici: the old copy route is gone
  const kopya = await gonder("kopyala", "sahip@example.test", { ortam: "canli", dosya: "dosya-1" });
  assert.equal(kopya.status, 404);
  assert.equal(giden.some((g) => g.adres.includes("firestore") || g.adres.includes("sheets.googleapis.com")), false);
  await tohumla(f, "dosya-1", [[5, "liste", [["no", "AD"], ["D-0001", "Ali"]]]]);
  const okunan = await gonder("oku", "uye@example.test", oku);
  assert.deepEqual([okunan.status, (await okunan.json()).degerler], [200, [[["no", "AD"], ["D-0001", "Ali"]]]]);
  // R-21: B2 holds "Ali", so the save carries the fingerprint of what was read (the page's guard does the same); without it the relay refuses
  const bos = await gonder("yaz", "uye@example.test", { ortam: "canli", dosya: "dosya-1", yazimlar: [{ aralik: "'liste'!B2", degerler: [["Veli"]] }] });
  assert.equal(bos.status, 400);
  const yazilan = await gonder("yaz", "uye@example.test", { ortam: "canli", dosya: "dosya-1", yazimlar: [{ aralik: "'liste'!B2", degerler: [["Veli"]] }], beklenen: { r: ["'liste'!B2"], h: beklenenOzeti([[["Ali"]]]) } });
  assert.equal(yazilan.status, 200);
  assert.deepEqual((await (await gonder("oku", "uye@example.test", { ...oku, araliklar: ["'liste'!B2"] })).json()).degerler, [[["Veli"]]]);
  // record numbers: only from the connection file this relay is set up for (here none is set)
  const numara = await gonder("numara", "uye@example.test", { ortam: "canli", dosya: "dosya-1", onek: "G", adet: 1 });
  assert.deepEqual([numara.status, (await numara.json()).kod], [400, "numara_istegi_gecersiz"]);
  // a request from another site is refused like every other write
  assert.equal((await gonder("yaz", "uye@example.test", {}, { origin: "https://kotu.example" })).status, 403);
  // nothing that removes is passed
  const sil = await gonder("duzenle", "sahip@example.test", { ortam: "canli", dosya: "dosya-1", istekler: [{ deleteDimension: { range: { sheetId: 5 } } }] });
  assert.deepEqual([sil.status, (await sil.json()).kod], [403, "silme_yasak"]);
  assert.equal(giden.some((g) => g.yontem === "DELETE"), false);
  // the start-up read: one answer, compressed when the client accepts it
  const ofis = await fetch(`${a.taban}/aktarici/db/tablo/ofis`, { method: "POST", headers: { ...h("uye@example.test"), "accept-encoding": "gzip" }, body: JSON.stringify({ ortam: "canli", dosyalar: ["dosya-1"] }) });
  assert.equal(ofis.status, 200);
  const o = await ofis.json();
  assert.deepEqual(o.dosyalar["dosya-1"].sekmeler[0].degerler, [["no", "AD"], ["D-0001", "Veli"]]);
  const ayni = await gonder("ofis", "uye@example.test", { ortam: "canli", dosyalar: ["dosya-1"], surum: o.surum });
  assert.deepEqual(await ayni.json(), { degismedi: true, surum: o.surum });
  await a.kapat();
});

test("ekipListesi: who may sign in is read from the database only; a database that cannot answer says nothing", async () => {
  const EKIP = [["KISA AD", "E-POSTA", "AKTİF"], ["AY", "Ayse@Example.test", "E"], ["XX", "eski@example.test", "H"]];
  const cagrilar = [];
  const depo = (r) => ({ okuCok: async (...a) => (cagrilar.push(a), r) });
  assert.deepEqual(await ekipListesi({ baglanti: "bag-1", depo: depo({ ok: true, degerler: [EKIP] }) }), ["ayse@example.test"]);
  assert.deepEqual(cagrilar[0], ["canli", "bag-1", ["'EKİP'!A1:Z300"]]);
  assert.equal(await ekipListesi({ baglanti: "bag-1", depo: depo({ ok: false, kod: "dosya_yok" }) }), null);
  assert.equal(await ekipListesi({ baglanti: "bag-1", depo: { okuCok: async () => { throw new Error("x"); } } }), null);
});

test("içtihat makinesi: elle açılır ve kapanır; durum gerçek; arama kapalıyken 'uyuyor' der ama makineyi başlatmaz; silme yolu yok", async () => {
  const eski = process.env.KCD_ICTIHAT_VM;
  process.env.KCD_ICTIHAT_VM = "projects/p/zones/z/instances/kcd-ictihat";
  const giden = [];
  let makine = "TERMINATED";
  const getir = async (adres, init = {}) => {
    const a = String(adres);
    giden.push({ adres: a, yontem: init.method ?? "GET" });
    if (a.includes("metadata.google.internal")) return new Response(JSON.stringify({ access_token: "T", expires_in: 3600 }));
    if (a.endsWith("/start")) {
      makine = "RUNNING";
      return new Response("{}");
    }
    if (a.endsWith("/stop")) {
      makine = "STOPPING";
      return new Response("{}");
    }
    if (a.startsWith("https://compute.googleapis.com")) return new Response(JSON.stringify({ status: makine }));
    if (a.endsWith("/canli")) return new Response(JSON.stringify({ hazir: true }));
    if (a.includes("/ara") && makine !== "RUNNING") throw new Error("kapali");
    return new Response(JSON.stringify({ sonuclar: [] }));
  };
  const say = (son) => giden.filter((x) => x.adres.endsWith(son)).length;
  try {
    const a = await kur({ istemciId: "i", istemciSirri: "s", ictihatAdres: "http://ictihat.ic:8765/", ictihatAnahtari: "k", yoneticiler: ["sahip@example.test"] }, { yenileme: "r" }, getir);
    const h = { ...cerez("uye@example.test"), origin: "http://localhost:0", "content-type": "application/json" };
    const hSahip = { ...cerez("sahip@example.test"), origin: "http://localhost:0", "content-type": "application/json" };
    const yol = (u) => `${a.taban}/aktarici/ictihat/${u}`;
    for (const u of ["uyan", "makine/ac", "makine/kapat"]) assert.equal((await fetch(yol(u), { method: "POST", headers: { origin: "http://localhost:0" } })).status, 401);
    assert.equal((await fetch(yol("makine"), { headers: { origin: "http://localhost:0" } })).status, 401);
    assert.equal((await fetch(yol("uyan"), { headers: h })).status, 405);
    assert.equal((await fetch(yol("makine"), { method: "POST", headers: h })).status, 405);
    assert.equal((await fetch(yol("makine/ac"), { headers: h })).status, 405);
    assert.equal((await fetch(yol("makine/kapat"), { headers: h })).status, 405);
    // off: the status says so, the heartbeat and the search never start it
    assert.deepEqual(await (await fetch(yol("makine"), { headers: h })).json(), { durum: "kapali" });
    assert.deepEqual(await (await fetch(yol("uyan"), { method: "POST", headers: h })).json(), { durum: "kapali" });
    const ara = await fetch(yol("ara?q=kira"), { headers: h });
    assert.equal(ara.status, 503);
    assert.deepEqual(await ara.json(), { kod: "ictihat_uyuyor" });
    assert.equal(say("/start"), 0);
    // a press on Aç starts it
    assert.deepEqual(await (await fetch(yol("makine/ac"), { method: "POST", headers: h })).json(), { durum: "baslatiliyor" });
    assert.equal(say("/start"), 1);
    assert.deepEqual(await (await fetch(yol("makine"), { headers: h })).json(), { durum: "hazir" });
    assert.ok(giden.some((x) => x.adres === "http://ictihat.ic:8765/canli"));
    // a press on Kapat stops it, once (audit R-05: only the yönetici may)
    assert.equal((await fetch(yol("makine/kapat"), { method: "POST", headers: h })).status, 403);
    assert.equal(say("/stop"), 0);
    assert.deepEqual(await (await fetch(yol("makine/kapat"), { method: "POST", headers: hSahip })).json(), { durum: "kapaniyor" });
    assert.equal(say("/stop"), 1);
    assert.deepEqual(await (await fetch(yol("makine"), { headers: h })).json(), { durum: "kapaniyor" });
    assert.ok(giden.every((x) => !/\/(delete|reset|suspend)$/.test(x.adres) && x.yontem !== "DELETE"));
    await a.kapat();
  } finally {
    if (eski === undefined) delete process.env.KCD_ICTIHAT_VM;
    else process.env.KCD_ICTIHAT_VM = eski;
  }
});

test("ekipten çıkarılan kişi açık oturumuyla da giremez (en geç bir dakika); liste okunamazsa kimse dışarı atılmaz", async () => {
  const o = await ofisli(async () => new Response(JSON.stringify({ access_token: "ofis", expires_in: 3600 })), [[1, "EKİP", [["KISA AD", "E-POSTA", "AKTİF"], ["AY", "ayse@example.test", "Evet"]]]]);
  const a = await kur({ istemciId: "i", istemciSirri: "s", baglanti: "bag" }, { yenileme: "r" }, o.getir);
  const iste = () => fetch(`${a.taban}/aktarici/db/tablo/bilgi?ortam=canli&dosya=bag`, { headers: cerez("ayse@example.test") });
  assert.equal((await iste()).status, 200);
  // another device takes her off the team; the list cannot be read just now: a passing database error never signs the team out
  await tohumla(o.f, "bag", [[1, "EKİP", [["KISA AD", "E-POSTA", "AKTİF"], ["BK", "burak@example.test", "Evet"]]]]);
  o.durum.kapali = true;
  const zaman = Date.now;
  Date.now = () => zaman() + 61_000;
  try {
    const ara = await iste();
    assert.notEqual(ara.status, 401);
    assert.equal(ara.headers.get("set-cookie"), null);
    // the list is read again and she is no longer on it: the next request is refused and the cookie cleared
    o.durum.kapali = false;
    Date.now = () => zaman() + 122_000;
    const y = await iste();
    assert.equal(y.status, 401);
    assert.match(y.headers.get("set-cookie") ?? "", /kcd_o=;/);
  } finally {
    Date.now = zaman;
  }
  await a.kapat();
});

test("resmî oranlar: anahtarı yalnız yönetici koyar, sayfa yalnız son 4 haneyi görür, öneriler tabloya yazılmaz", async (t) => {
  const eskiSeri = process.env.KCD_EVDS_TUFE_SERISI;
  process.env.KCD_EVDS_TUFE_SERISI = "TP.FG.J0";
  t.after(() => { if (eskiSeri === undefined) delete process.env.KCD_EVDS_TUFE_SERISI; else process.env.KCD_EVDS_TUFE_SERISI = eskiSeri; });
  const giden = [];
  const getir = async (adres, init = {}) => {
    giden.push({ adres: String(adres), anahtar: init.headers?.key });
    if (String(adres).includes("evds2.tcmb.gov.tr")) return new Response(JSON.stringify({ items: [{ Tarih: "2026-10", TP_FG_J0: "3150.1" }] }));
    return new Response("{}");
  };
  const a = await kur({ istemciId: "i", istemciSirri: "s", yoneticiler: ["sahip@example.test"] }, { yenileme: "r" }, getir);
  const h = (kim) => ({ ...cerez(kim), origin: "http://localhost:0", "content-type": "application/json" });
  const gonder = (yol, kim, govde) => fetch(`${a.taban}/aktarici/oran/${yol}`, { method: "POST", headers: h(kim), body: JSON.stringify(govde ?? {}) });
  // 16-S-01: a member may read the summary of pending figures (replaces the old 403 on this one route); every other route stays administrator-only
  assert.equal((await fetch(`${a.taban}/aktarici/oran/durum`, { headers: h("uye@example.test") })).status, 200);
  assert.equal((await gonder("anahtar", "uye@example.test", { anahtar: "ABCDEFGH1234" })).status, 403);
  assert.equal((await gonder("kontrol", "uye@example.test")).status, 403);
  assert.equal((await gonder("durum", "uye@example.test")).status, 403);
  // without a key the central bank's public pages are read
  const acik = await (await gonder("kontrol", "sahip@example.test")).json();
  assert.deepEqual([acik.acik, acik.anahtarli, acik.okunan], [true, false, []]);
  assert.ok(giden.some((g) => g.adres.startsWith("https://www.tcmb.gov.tr/") && !g.anahtar));
  assert.equal((await gonder("anahtar", "sahip@example.test", { anahtar: "kisa" })).status, 400);
  const k = await (await gonder("anahtar", "sahip@example.test", { anahtar: "ABCDEFGH1234" })).json();
  assert.deepEqual([k.acik, k.son4, k.oneriler], [true, "1234", []]);
  assert.equal(JSON.stringify(k).includes("ABCDEFGH"), false);
  const c = await (await gonder("kontrol", "sahip@example.test")).json();
  assert.equal(giden.find((g) => g.adres.includes("evds2")).anahtar, "ABCDEFGH1234");
  assert.ok(c.sonKontrol);
  assert.deepEqual(c.oneriler.filter((o) => o.tablo === "tufe").map((o) => o.a), ["2026-10-01"]);
  const c2 = await (await gonder("kontrol", "sahip@example.test", { mevcut: { tufe: [{ a: "2026-10-01", b: 3150.1 }] } })).json();
  assert.deepEqual(c2.oneriler.filter((o) => o.tablo === "tufe"), []);
  assert.equal(giden.some((g) => g.adres.includes("sheets.googleapis")), false);
  await a.kapat();
});

test("only the manual check fetches sources; status, heartbeat and publication review cannot activate figures", async (t) => {
  const calls=[];
  const getir=async url=>{
    const u=String(url);calls.push(u);
    if(u.includes("resmigazete.gov.tr/eskiler/"))return new Response('<a href="'+u.slice(-12,-4)+'-1.pdf">Asgari Ücret Tespit Komisyonu Kararı</a><a href="'+u.slice(-12,-4)+'-2.pdf">2030 YILI AVUKATLIK ASGARİ ÜCRET TARİFESİ</a>'); // 20-S-06: the review item is the announced tariff; the raw index is no longer served
    if(u.includes("csgb.gov.tr"))return new Response('<p>01/01/2030 - 31/12/2030</p><h4>ASGARİ ÜCRETİN NETİNİN HESABI (TL / AY)</h4><table><tr><td>ASGARİ ÜCRET</td><td>12.345,67</td></tr></table>');
    if(u.includes("Tuketici"))return new Response('<table><tr><td>Ay-Yıl</td><td>TÜFE (Yıllık % Değişim)</td></tr><tr><td>10-2029</td><td>18,05</td></tr></table>');
    if(u.includes("Uretici"))return new Response('<table><tr><td>Ay-Yıl</td><td>Yıllık Değişim</td></tr><tr><td></td><td>ÜFE</td><td>Yİ-ÜFE</td></tr><tr><td>10-2029</td><td></td><td>14,75</td></tr></table>');
    if(u.includes("Reeskont"))return new Response('<table><tr><td>Yürürlük Tarihi</td><td>Reeskont Oranı</td><td>Avans Oranı</td></tr><tr><td>01.01.2030</td><td>15,0</td><td>17,0</td></tr></table>');
    return new Response("{}",{status:404});
  };
  const a=await kur({istemciId:"i",istemciSirri:"s",yoneticiler:["sahip@example.test"]},{yenileme:"r"},getir);
  t.after(a.kapat);
  const kok = a.taban + "/aktarici/oran/";
  const h={...cerez("sahip@example.test"),origin:"http://localhost:0","content-type":"application/json"};
  for (const url of [kok+"durum", kok+"durum?kesin=1", a.taban+"/aktarici/ictihat/uyan"]) {
    await fetch(url,{headers:h});
  }
  assert.notEqual((await fetch(kok+"zamanli",{method:"POST",headers:h})).status,200);
  assert.equal(calls.length,0);
  assert.equal((await fetch(kok+"kontrol",{method:"POST",headers:h,body:"{}"})).status,200);
  const afterCheck = calls.length;
  assert.ok(afterCheck>0);
  const durum=await (await fetch(kok+"durum",{headers:h})).json();
  assert.ok(durum.oneriler.some(s=>s.tablo==="asgari-ucret" && s.b===12345.67));
  assert.equal(durum.yayinlar.some(x=>x.tablo.startsWith("rg-")),false,"20-S-06: a day's whole index is never served");
  const y=durum.yayinlar.find(x=>x.tablo.startsWith("ilan-"));
  assert.match(y.ad,/Avukatlık Asgari Ücret Tarifesi yayımlandı/);
  const incele=surum=>fetch(kok+"yayin-incele",{method:"POST",headers:h,body:JSON.stringify({tablo:y.tablo,surum})});
  assert.equal((await incele("eski")).status,409);
  const kayit=await (await incele(y.surum)).json();
  assert.equal(kayit.yayinlar.find(x=>x.tablo===y.tablo).kabul,y.pasaj);
  const takip = (eylem,not) => fetch(kok+"yayin-incele",{method:"POST",headers:h,body:JSON.stringify({tablo:y.tablo,surum:y.surum,eylem,not})});
  assert.equal((await takip("kural","")).status,400);
  const opened = await (await takip("kural","Ücret hesaplama yöntemi değişti")).json();
  assert.ok(opened.yayinlar.find(x=>x.tablo===y.tablo).acikIs);
  assert.equal((await incele(y.surum)).status,409);
  const closed = await (await takip("coz","Testli kural sürümü 2")).json();
  assert.ok(closed.yayinlar.find(x=>x.tablo===y.tablo).sonCozum);
  assert.equal(calls.length,afterCheck);
  assert.ok(!calls.some(url=>url.includes("sheets.googleapis")));
});

test("Resmî Gazete (2.20): a sayı kendi tarihi altında saklanır; bugünün sayısı çıkmadıysa önceki gösterilir ve bugün sonra yeniden denenir", async () => {
  const veri = mkdtempSync(join(tmpdir(), "aktarici-"));
  writeFileSync(join(veri, "ayar.json"), JSON.stringify({ oturumSirri: SIR, dbCanli: true, istemciId: "i", istemciSirri: "s", yoneticiler: [] }));
  writeFileSync(join(veri, "jeton.json"), JSON.stringify({ yenileme: "r" }));
  const istenen = [];
  let bugunCikti = false;
  const getir = async (adres) => {
    istenen.push(adres.slice(-12, -4));
    if (adres.endsWith("/20261125.htm") && bugunCikti) return new Response("<html>bugun</html>");
    return adres.endsWith("/20261124.htm") ? new Response("<html>dun</html>") : new Response("yok", { status: 404 });
  };
  let an = Date.now();
  const { sunucu } = aktariciKur({ veri, sayfa: join(veri, "yok.html"), port: 0, getir, simdi: () => an });
  await new Promise((r) => sunucu.listen(0, "127.0.0.1", r));
  const taban = `http://127.0.0.1:${sunucu.address().port}`;
  const cookie = `kcd_o=${oturumImzala(SIR, "uye@example.test", Date.now() + 3_600_000)}`;
  const al = async (gun) => { const y = await (await fetch(`${taban}/aktarici/gazete?gun=${gun}`, { headers: { cookie } })).json(); return [y.tarih, Buffer.from(y.govde, "base64").toString()]; };
  assert.deepEqual(await al("2026-11-25"), ["2026-11-24", "<html>dun</html>"]);
  assert.deepEqual(istenen, ["20261125", "20261124"]);
  // asked again at once: nothing is fetched, and yesterday's issue is not stored under today's date
  assert.deepEqual(await al("2026-11-25"), ["2026-11-24", "<html>dun</html>"]);
  assert.deepEqual(istenen, ["20261125", "20261124"]);
  // yesterday's own date is a cache hit: it was stored under its own date
  assert.deepEqual(await al("2026-11-24"), ["2026-11-24", "<html>dun</html>"]);
  assert.equal(istenen.length, 2);
  // today's issue comes out; ten minutes later the page tries today again
  bugunCikti = true;
  an += 11 * 60_000;
  assert.deepEqual(await al("2026-11-25"), ["2026-11-25", "<html>bugun</html>"]);
  await new Promise((r) => sunucu.close(r));
});

test("16-S-01: a member reads only the summary of pending official rates; the administrator's answer keeps its shape", async (t) => {
  const eskiSeri = process.env.KCD_EVDS_TUFE_SERISI;
  process.env.KCD_EVDS_TUFE_SERISI = "TP.FG.J0";
  t.after(() => { if (eskiSeri === undefined) delete process.env.KCD_EVDS_TUFE_SERISI; else process.env.KCD_EVDS_TUFE_SERISI = eskiSeri; });
  const getir = async (adres) => String(adres).includes("evds2.tcmb.gov.tr")
    ? new Response(JSON.stringify({ items: [{ Tarih: "2026-10", TP_FG_J0: "3150.1" }] }))
    : new Response("{}");
  const a = await kur({ istemciId: "i", istemciSirri: "s", yoneticiler: ["sahip@example.test"] }, { yenileme: "r" }, getir);
  t.after(a.kapat);
  const h = (kim) => ({ ...cerez(kim), origin: "http://localhost:0", "content-type": "application/json" });
  const durum = (kim, ek = "") => fetch(`${a.taban}/aktarici/oran/durum${ek}`, { headers: h(kim) });
  await fetch(`${a.taban}/aktarici/oran/anahtar`, { method: "POST", headers: h("sahip@example.test"), body: JSON.stringify({ anahtar: "ABCDEFGH1234" }) });
  await fetch(`${a.taban}/aktarici/oran/kontrol`, { method: "POST", headers: h("sahip@example.test"), body: "{}" });
  const yonetici = await (await durum("sahip@example.test")).json();
  assert.ok(yonetici.acik && Array.isArray(yonetici.oneriler) && "son4" in yonetici, "administrator answer unchanged");
  const y = await durum("uye@example.test");
  assert.equal(y.status, 200);
  const g = await y.json();
  assert.deepEqual(Object.keys(g), ["ozet"]);
  assert.deepEqual(Object.keys(g.ozet).sort(), ["sonKontrol", "tablolar"]);
  const tufe = g.ozet.tablolar.find((x) => x.ad === "tufe");
  assert.ok(tufe && tufe.bekleyen >= 1 && Object.keys(tufe).sort().join() === "ad,bekleyen");
  assert.equal(g.ozet.sonKontrol, yonetici.sonKontrol);
  const metin = JSON.stringify(g);
  assert.equal(/ABCDEFGH|1234|son4|anahtar|oneriler|yayinlar/.test(metin), false);
  // "kesin=1" is an administrator's switch: for a member it changes nothing
  assert.equal((await durum("uye@example.test", "?kesin=1")).status, 200);
});

test("17-S-02: an archived decision is still read by its number (flagged, text intact) and is never changed by a read; adding needs sign-in, archiving needs the administrator", async () => {
  const giden = [];
  const getir = async (adres, init = {}) => {
    giden.push({ adres: String(adres), yontem: init.method ?? "GET", govde: init.body ? Buffer.from(init.body).toString("utf8") : null });
    if (String(adres).includes("/karar?kimlik=ofis%3A1") || String(adres).includes("/karar?kimlik=ofis:1")) return new Response(JSON.stringify({ kimlik: "ofis:1", metin: "karar metni", arsivde: true }));
    if (String(adres).includes("/karar?kimlik=ofis:99")) return new Response(JSON.stringify({ hata: "karar yok" }), { status: 404 });
    return new Response(JSON.stringify({ tamam: true }));
  };
  const a = await kur({ istemciId: "i", istemciSirri: "s", yoneticiler: ["sahip@example.test"], ictihatAdres: "http://ictihat.ic:8765", ictihatAnahtari: "gizli" }, { yenileme: "r" }, getir);
  const h = (kim) => ({ ...cerez(kim), origin: "http://localhost:0", "content-type": "application/json" });
  // reading by number: a signed-in member gets the stored record with its "arsivde" flag; a stranger gets nothing and nothing is asked of the machine
  assert.equal((await fetch(`${a.taban}/aktarici/ictihat/karar?kimlik=ofis:1`)).status, 401);
  assert.equal(giden.length, 0);
  const oku = await fetch(`${a.taban}/aktarici/ictihat/karar?kimlik=ofis:1`, { headers: h("uye@example.test") });
  assert.deepEqual([oku.status, await oku.json()], [200, { kimlik: "ofis:1", metin: "karar metni", arsivde: true }]);
  assert.equal(giden.at(-1).yontem, "GET");
  assert.equal((await fetch(`${a.taban}/aktarici/ictihat/karar?kimlik=ofis:99`, { headers: h("uye@example.test") })).status, 404);
  // the archive door is a POST only: a GET on it, or on any other path below /karar, is not a route
  const once = giden.length;
  assert.equal((await fetch(`${a.taban}/aktarici/ictihat/karar/ofis:1/arsivle`, { headers: h("sahip@example.test") })).status, 404);
  assert.equal((await fetch(`${a.taban}/aktarici/ictihat/karar/ofis:1`, { headers: h("sahip@example.test") })).status, 404);
  assert.equal(giden.length, once, "nothing reached the machine");
  // who may do what: any signed-in member adds, only the administrator archives, and the archiver is the signed-in person
  assert.equal((await fetch(`${a.taban}/aktarici/ictihat/karar`, { method: "POST", headers: { origin: "http://localhost:0" }, body: "{}" })).status, 401);
  assert.equal((await fetch(`${a.taban}/aktarici/ictihat/karar/ofis:1/arsivle`, { method: "POST", headers: h("uye@example.test"), body: "{}" })).status, 403);
  assert.equal((await fetch(`${a.taban}/aktarici/ictihat/karar/ofis:1/arsivle`, { method: "POST", headers: h("sahip@example.test"), body: JSON.stringify({ kim: "baska@example.test" }) })).status, 200);
  assert.deepEqual(JSON.parse(giden.at(-1).govde), { kim: "sahip@example.test" });
  await a.kapat();
});

// 05.12.2026: requests that arrive together renew the office's Drive access once, and a failed renewal is asked again
test("requests that arrive together share one renewal of the office access", async () => {
  let yenileme = 0;
  let olsun = true;
  const google = async (adres) => {
    if (String(adres).includes("oauth2.googleapis.com")) {
      yenileme++;
      await new Promise((r) => setTimeout(r, 150));
      return olsun ? new Response(JSON.stringify({ access_token: "ofis-erisim", expires_in: 3600 })) : new Response("{}", { status: 500 });
    }
    return new Response(JSON.stringify(String(adres).includes("/drive/v3/files/") ? { id: "x", name: "Müvekkiller", mimeType: "application/vnd.google-apps.folder", parents: [] } : { files: [] }));
  };
  const o = await ofisli(google, [[1, "KLASÖRLER", [KLASOR_BASLIK, ["müvekkil kökü", "KCD", "kokKCD0000000001", "Müvekkiller", "VAR"]]]]);
  const a = await kur({ istemciId: "i", istemciSirri: "s", baglanti: "bag", tablolar: ["bag"] }, { yenileme: "r" }, o.getir);
  const liste = () => fetch(`${a.taban}/aktarici/belge/liste?klasor=kokKCD0000000001`, { headers: cerez("uye@example.test") }).then((y) => y.status);
  olsun = false;
  assert.deepEqual(await Promise.all([liste(), liste(), liste()]), [401, 401, 401]);
  assert.equal(yenileme, 1);
  olsun = true;
  assert.deepEqual(await Promise.all([liste(), liste(), liste()]), [200, 200, 200]);
  assert.equal(yenileme, 2);
  await a.kapat();
});
