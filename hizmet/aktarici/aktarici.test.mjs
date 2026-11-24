// node --test hizmet/aktarici/aktarici.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { aktariciKur, hedefAdres, kaynakUygun, tabloKimligi } from "./aktarici.mjs";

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

async function kur(ayar, jeton, getir) {
  const veri = mkdtempSync(join(tmpdir(), "aktarici-"));
  if (ayar) writeFileSync(join(veri, "ayar.json"), JSON.stringify(ayar));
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
  const y = await fetch(`${a.taban}/aktarici/sheets/v4/spreadsheets/abc`);
  assert.equal(y.status, 401);
  assert.equal(cagri, 0);
  const d = await (await fetch(`${a.taban}/aktarici/durum`)).json();
  assert.deepEqual(d, { aktarici: true, kurulu: true, giris: false, baglanti: null });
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
  const y = await fetch(`${a.taban}/aktarici/sheets/v4/spreadsheets/abc/values/A1`, { headers: { authorization: "Bearer sayfadan" } });
  assert.equal(y.status, 200);
  assert.deepEqual(await y.json(), { values: [["a"]] });
  assert.equal(gorulen.at(-1).adres, "https://sheets.googleapis.com/v4/spreadsheets/abc/values/A1");
  assert.equal(gorulen.at(-1).yetki, "Bearer ofis-erisim");
  const red = await fetch(`${a.taban}/aktarici/sheets/v4/spreadsheets/baska/values/A1`);
  assert.equal(red.status, 403);
  // the stored sign-in is never sent back to the page
  assert.equal(JSON.stringify(await (await fetch(`${a.taban}/aktarici/durum`)).json()).includes("yenileme"), false);
  assert.equal(JSON.parse(readFileSync(join(a.veri, "jeton.json"), "utf8")).yenileme, "r");
  await a.kapat();
});
