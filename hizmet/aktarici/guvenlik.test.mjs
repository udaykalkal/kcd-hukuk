// node --test hizmet/aktarici/guvenlik.test.mjs
// Security audit of the relay, end to end: the relay is started with a fake Google and fake clocks; no real Drive or Sheets is touched.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { aktariciKur, oturumImzala, klasorKokleri } from "./aktarici.mjs";
import { firestoreSahte } from "./firestoreSahte.mjs";

const SIR = "deneme-sirri";
const cerez = (eposta) => ({ cookie: `kcd_o=${oturumImzala(SIR, eposta, Date.now() + 60_000)}` });
const ORIGIN = "http://localhost:0";

const acik = [];
after(() => { for (const s of acik) { s.closeAllConnections?.(); s.close(); } });

export async function kur(ayar, jeton, getir, secenek = {}) {
  const veri = mkdtempSync(join(tmpdir(), "guvenlik-"));
  if (ayar) writeFileSync(join(veri, "ayar.json"), JSON.stringify({ oturumSirri: SIR, ...ayar }));
  if (jeton) writeFileSync(join(veri, "jeton.json"), JSON.stringify(jeton));
  const { sunucu } = aktariciKur({ veri, sayfa: join(veri, "yok.html"), port: 0, getir, ...secenek });
  await new Promise((r) => sunucu.listen(0, "127.0.0.1", r));
  acik.push(sunucu);
  return { veri, taban: `http://127.0.0.1:${sunucu.address().port}`, kapat: () => new Promise((r) => sunucu.close(r)) };
}

const KLASORLER = [["ROL", "BÜRO", "KLASÖR ID", "AD BAĞLANDIĞI ANDA", "YAZMA"], ["müvekkil kökü", "KCD", "1MuvekkilKoku0001", "Müvekkiller", "VAR"], ["uygulama şablonları", "KCD", "1SablonKlasoru001", "Şablonlar", "VAR"]];

test("R-01: bağlantı dosyasına üye yazamaz (Sheets geçidi); yönetici yalnız şablon satırını ve EKİP'i yazar; okuma açık", async () => {
  const giden = [];
  const getir = async (adres, init = {}) => {
    const s = String(adres);
    if (s.startsWith("https://oauth2.googleapis.com/")) return new Response(JSON.stringify({ access_token: "ofis", expires_in: 3600 }));
    giden.push({ yontem: init.method ?? "GET", adres: s });
    if (s.includes("/values/") && (init.method ?? "GET") === "GET") return new Response(JSON.stringify({ values: s.includes("EKİP") || s.includes("EK%C4%B0P") ? [["KISA AD", "E-POSTA", "AKTİF"], ["UY", "uye@example.test", "E"]] : KLASORLER }));
    return new Response(JSON.stringify({ updatedCells: 1 }));
  };
  const a = await kur({ istemciId: "i", istemciSirri: "s", baglanti: "bag", yoneticiler: ["sahip@example.test"] }, { yenileme: "r" }, getir);
  const yaz = (kim, aralik, degerler) => fetch(`${a.taban}/aktarici/sheets/v4/spreadsheets/bag/values/${encodeURIComponent(aralik)}?valueInputOption=RAW`, { method: "PUT", headers: { ...cerez(kim), origin: ORIGIN, "content-type": "application/json" }, body: JSON.stringify({ values: degerler }) });
  const yazilanlar = () => giden.filter((g) => g.yontem === "PUT").length;
  // the attack of R-01: a team member rewrites KLASÖRLER / TAKVİMLER / EKİP
  for (const aralik of ["KLASÖRLER!A9:E9", "TAKVİMLER!A2:D2", "EKİP!A9:H9"]) {
    const y = await yaz("uye@example.test", aralik, [["x", "KCD", "1BaskaKlasorId0001", "x", ""]]);
    assert.deepEqual([y.status, (await y.json()).kod], [403, "baglanti_yazma_yasak"], aralik);
  }
  assert.equal(yazilanlar(), 0);
  assert.equal((await yaz("uye@example.test", "AYARLAR!B2", [["x"]])).status, 200);
  assert.equal(yazilanlar(), 1);
  // yönetici: the template row and the team yes, anything else of KLASÖRLER no
  assert.equal((await yaz("sahip@example.test", "KLASÖRLER!C3", [["1YeniSablonKlasor01"]])).status, 200);
  assert.equal((await yaz("sahip@example.test", "EKİP!A3:C3", [["AY", "a@example.test", "E"]])).status, 200);
  assert.equal((await yaz("sahip@example.test", "KLASÖRLER!C2", [["1BaskaKlasorId0001"]])).status, 403);
  assert.equal((await yaz("sahip@example.test", "TAKVİMLER!A2", [["x"]])).status, 403);
  // reading stays open to members
  assert.equal((await fetch(`${a.taban}/aktarici/sheets/v4/spreadsheets/bag/values/${encodeURIComponent("KLASÖRLER!A1:Z200")}`, { headers: cerez("uye@example.test") })).status, 200);
  await a.kapat();
});

test("R-03: Sheets geçidinden silme, temizleme ve yapı silme istekleri hiçbir dosyada Google'a gitmez", async () => {
  const giden = [];
  const getir = async (adres, init = {}) => {
    if (String(adres).startsWith("https://oauth2.googleapis.com/")) return new Response(JSON.stringify({ access_token: "ofis", expires_in: 3600 }));
    giden.push({ yontem: init.method ?? "GET", adres: String(adres) });
    return new Response("{}");
  };
  const a = await kur({ istemciId: "i", istemciSirri: "s", baglanti: "bag", tablolar: ["bag", "dosya1"], yoneticiler: ["sahip@example.test"] }, { yenileme: "r" }, getir);
  const gonder = (kim, yol, yontem, govde) => fetch(`${a.taban}/aktarici/sheets/v4/spreadsheets/${yol}`, { method: yontem, headers: { ...cerez(kim), origin: ORIGIN, "content-type": "application/json" }, body: JSON.stringify(govde ?? {}) });
  for (const kim of ["uye@example.test", "sahip@example.test"]) {
    for (const tur of ["deleteSheet", "deleteDimension", "deleteRange", "deleteNamedRange", "deleteProtectedRange", "cutPaste", "trimWhitespace"]) {
      const y = await gonder(kim, "dosya1:batchUpdate", "POST", { requests: [{ [tur]: {} }] });
      assert.deepEqual([y.status, (await y.json()).kod], [403, "silme_yasak"], `${kim} ${tur}`);
    }
    const temiz = await gonder(kim, "dosya1/values/Sayfa1!A1:Z999:clear", "POST", {});
    assert.deepEqual([temiz.status, (await temiz.json()).kod], [403, "silme_yasak"], `${kim} :clear`);
    // batchClear has no route at all (404 before the check), and nothing is sent either way
    assert.ok([403, 404].includes((await gonder(kim, "dosya1/values:batchClear", "POST", { ranges: ["A1:Z9"] })).status));
  }
  assert.equal(giden.filter((g) => g.yontem !== "GET").length, 0);
  // what the page really sends passes
  assert.equal((await gonder("uye@example.test", "dosya1/values:batchUpdate", "POST", { valueInputOption: "USER_ENTERED", data: [{ range: "Sayfa1!A1", values: [["x"]] }] })).status, 200);
  assert.equal((await gonder("uye@example.test", "dosya1:batchUpdate", "POST", { requests: [{ appendDimension: { sheetId: 1, dimension: "ROWS", length: 5 } }] })).status, 200);
  await a.kapat();
});

test("R-01: tablo deposunda (db/tablo/yaz, duzenle) bağlantı dosyasının denetim sekmelerine üye yazamaz", async () => {
  const f = firestoreSahte();
  const getir = async (adres, init = {}) => {
    const s = String(adres);
    if (s.startsWith("https://oauth2.googleapis.com/token")) return new Response(JSON.stringify({ access_token: "google-jetonu", expires_in: 3600 }));
    if (s.startsWith("https://sheets.googleapis.com/")) {
      const u = new URL(s);
      if (u.pathname.endsWith("/values:batchGet")) return new Response(JSON.stringify({ valueRanges: [{ range: "x", values: KLASORLER }, { range: "y", values: [["AD"], ["a"]] }] }));
      if (u.searchParams.get("includeGridData")) return new Response(JSON.stringify({ sheets: [{ properties: { sheetId: 5, title: "KLASÖRLER" } }, { properties: { sheetId: 6, title: "AYARLAR" } }] }));
      return new Response(JSON.stringify({ properties: { title: "Bağlantı", locale: "tr_TR", timeZone: "Europe/Istanbul" }, sheets: [{ properties: { sheetId: 5, title: "KLASÖRLER", gridProperties: { rowCount: 100, columnCount: 26 } } }, { properties: { sheetId: 6, title: "AYARLAR", gridProperties: { rowCount: 100, columnCount: 26 } } }] }));
    }
    const y = await f.getir(adres, init);
    return new Response(await y.text(), { status: y.status });
  };
  const a = await kur({ istemciId: "i", istemciSirri: "s", baglanti: "bag", yoneticiler: ["sahip@example.test"] }, { yenileme: "r" }, getir);
  const h = (kim) => ({ ...cerez(kim), origin: ORIGIN, "content-type": "application/json" });
  const gonder = (yol, kim, govde) => fetch(`${a.taban}/aktarici/db/tablo/${yol}`, { method: "POST", headers: h(kim), body: JSON.stringify(govde) });
  assert.equal((await gonder("kopyala", "sahip@example.test", { ortam: "deneme", dosya: "bag" })).status, 200);
  const oku = async () => (await (await gonder("oku", "uye@example.test", { ortam: "deneme", dosya: "bag", araliklar: ["'KLASÖRLER'!A1:E3"] })).json()).degerler[0];
  const once = JSON.stringify(await oku());
  const sald = await gonder("yaz", "uye@example.test", { ortam: "deneme", dosya: "bag", yazimlar: [{ aralik: "'KLASÖRLER'!C2", degerler: [["1SaldiriKlasoru0001"]] }] });
  assert.deepEqual([sald.status, (await sald.json()).kod], [403, "baglanti_yazma_yasak"]);
  assert.equal(JSON.stringify(await oku()), once);
  // structural change of the connection file: yönetici only
  const yapi = { ortam: "deneme", dosya: "bag", istekler: [{ updateSheetProperties: { properties: { sheetId: 5, title: "x" }, fields: "title" } }] };
  assert.equal((await gonder("duzenle", "uye@example.test", yapi)).status, 403);
  // the settings tab stays writable by members; yönetici writes the template row
  assert.equal((await gonder("yaz", "uye@example.test", { ortam: "deneme", dosya: "bag", yazimlar: [{ aralik: "'AYARLAR'!A2", degerler: [["x"]] }] })).status, 200);
  assert.equal((await gonder("yaz", "sahip@example.test", { ortam: "deneme", dosya: "bag", yazimlar: [{ aralik: "'KLASÖRLER'!C3", degerler: [["1YeniSablonKlasor01"]] }] })).status, 200);
  assert.equal((await gonder("yaz", "sahip@example.test", { ortam: "deneme", dosya: "bag", yazimlar: [{ aralik: "'KLASÖRLER'!C2", degerler: [["1SaldiriKlasoru0001"]] }] })).status, 403);
  await a.kapat();
});

test("R-01: KLASÖRLER'de YAZMA boşsa ya da anlaşılmıyorsa klasör salt okunur sayılır (kapalı varsayılan)", () => {
  const satirlar = [["ROL", "BÜRO", "KLASÖR ID", "YAZMA"], ["müvekkil kökü", "KCD", "1AbCdEfGhIjKlM", ""], ["müvekkil kökü", "KCD", "1AbCdEfGhIjKlN", "VAR"], ["müvekkil kökü", "KCD", "1AbCdEfGhIjKlO", "evet"], ["müvekkil kökü", "KCD", "1AbCdEfGhIjKlP", "YOK"], ["arabuluculuk kökü", "KCD", "1AbCdEfGhIjKlQ", "belki"]];
  assert.deepEqual(klasorKokleri(satirlar).map((k) => [k.id.slice(-1), k.yazma]), [["M", false], ["N", true], ["O", true], ["P", false], ["Q", false]]);
  // no YAZMA column at all: everything is read only
  assert.deepEqual(klasorKokleri([["ROL", "KLASÖR ID"], ["müvekkil kökü", "1AbCdEfGhIjKlM"]]).map((k) => k.yazma), [false]);
});
