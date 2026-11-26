// node --test hizmet/aktarici/guvenlik.test.mjs
// Security audit of the relay, end to end: the relay is started with a fake Google and fake clocks; no real Drive or Sheets is touched.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { deflateRawSync } from "node:zlib";
import { aktariciKur, oturumImzala, klasorKokleri, zipOku, udfMetni } from "./aktarici.mjs";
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

/** A zip with the given entries ({ ad, veri (Buffer), sikistir, bildirilen? }): a real archive, built here, no library. */
function zipKur(girdiler) {
  const parcalar = [];
  const merkez = [];
  let konum = 0;
  for (const g of girdiler) {
    const ad = Buffer.from(g.ad);
    const sik = g.sikistir === false ? g.veri : deflateRawSync(g.veri);
    const yerel = Buffer.alloc(30);
    yerel.writeUInt32LE(0x04034b50, 0);
    yerel.writeUInt16LE(g.sikistir === false ? 0 : 8, 8);
    yerel.writeUInt32LE(sik.length, 18);
    yerel.writeUInt32LE(g.bildirilen ?? g.veri.length, 22);
    yerel.writeUInt16LE(ad.length, 26);
    const m = Buffer.alloc(46);
    m.writeUInt32LE(0x02014b50, 0);
    m.writeUInt16LE(g.sikistir === false ? 0 : 8, 10);
    m.writeUInt32LE(sik.length, 20);
    m.writeUInt32LE(g.bildirilen ?? g.veri.length, 24);
    m.writeUInt16LE(ad.length, 28);
    m.writeUInt32LE(konum, 42);
    parcalar.push(yerel, ad, sik);
    merkez.push(m, ad);
    konum += 30 + ad.length + sik.length;
  }
  const mb = Buffer.concat(merkez);
  const son = Buffer.alloc(22);
  son.writeUInt32LE(0x06054b50, 0);
  son.writeUInt16LE(girdiler.length, 10);
  son.writeUInt32LE(mb.length, 12);
  son.writeUInt32LE(konum, 16);
  return Buffer.concat([...parcalar, mb, son]);
}
const XML = Buffer.from("<content><![CDATA[Karar metni]]></content>");

test("R-02: sıkıştırma bombası (UDF/zip) okunmaz: çıktı sınırı, giriş sayısı sınırı, toplam boyut sınırı, ad denetimi", () => {
  // 80 MB of zeros in 80 KB: the real shape of a zip bomb
  const bomba = zipKur([{ ad: "content.xml", veri: Buffer.alloc(80_000_000) }]);
  assert.ok(bomba.length < 200_000);
  const t0 = Date.now();
  assert.equal(zipOku(bomba, "content.xml"), null);
  assert.equal(udfMetni(bomba), "");
  assert.ok(Date.now() - t0 < 2000, "refused without inflating it all");
  // a header that lies about its size (says 10 bytes, holds 80 MB) is stopped by the output cap itself
  assert.equal(zipOku(zipKur([{ ad: "content.xml", veri: Buffer.alloc(80_000_000), bildirilen: 10 }]), "content.xml"), null);
  // many small entries: the target is never reached
  const cok = zipKur([...Array.from({ length: 3000 }, (_, i) => ({ ad: `x${i}.txt`, veri: Buffer.from("a"), sikistir: false })), { ad: "content.xml", veri: XML }]);
  assert.equal(zipOku(cok, "content.xml"), null);
  // the sum of what the entries declare is capped too
  const toplam = zipKur([{ ad: "a.bin", veri: Buffer.alloc(30_000_000), bildirilen: 30_000_000 }, { ad: "b.bin", veri: Buffer.alloc(30_000_000), bildirilen: 30_000_000 }, { ad: "content.xml", veri: XML }]);
  assert.equal(zipOku(toplam, "content.xml"), null);
  // names that climb out of the folder or hide a path are refused with the whole archive
  for (const kotu of ["../evil.txt", "/etc/passwd", "a\\..\\b", "dizin/../../x", "a\u0000b"]) assert.equal(zipOku(zipKur([{ ad: kotu, veri: Buffer.from("x"), sikistir: false }, { ad: "content.xml", veri: XML }]), "content.xml"), null, kotu);
  // a normal UDF still reads, packed or stored
  for (const sikistir of [true, false]) assert.equal(udfMetni(zipKur([{ ad: "content.xml", veri: XML, sikistir }])), "Karar metni");
  assert.equal(zipOku(zipKur([{ ad: "content.xml", veri: Buffer.alloc(5_000_000, "a") }]), "content.xml").length, 5_000_000);
});

// ---------- R-05 end to end ----------

async function modelKur(simdi) {
  const cagrilar = [];
  const veri = mkdtempSync(join(tmpdir(), "guvenlik-"));
  writeFileSync(join(veri, "ayar.json"), JSON.stringify({ oturumSirri: SIR, istemciId: "i", istemciSirri: "s", yoneticiler: ["sahip@example.test"] }));
  writeFileSync(join(veri, "anahtarlar.json"), JSON.stringify({ ofis: { anahtarlar: [{ id: "o1", saglayici: "anthropic", anahtar: "sk-ant-ofis-anahtari-0001-ABCD", model: "claude-sonnet-5-5", tarih: "2026-11-24" }] } }));
  const { sunucu } = aktariciKur({ veri, sayfa: join(veri, "yok.html"), port: 0, getir: async () => new Response("{}"), simdi, model: async (g) => (cagrilar.push(g), { text: "Yanıt", model: g.model, kullanim: { girdi: 1, cikti: 1 } }) });
  await new Promise((r) => sunucu.listen(0, "127.0.0.1", r));
  acik.push(sunucu);
  const taban = `http://127.0.0.1:${sunucu.address().port}`;
  const sor = (kim, govde) => fetch(`${taban}/aktarici/model`, { method: "POST", headers: { ...cerez(kim), origin: ORIGIN, "content-type": "application/json" }, body: JSON.stringify(govde) });
  return { cagrilar, sor, taban, veri };
}

test("R-05: /model: dakika sınırı, istem boyu, üye eforu sınırlanır; ofis anahtarı boşa yakılamaz", async () => {
  let t = Date.UTC(2026, 10, 26, 10, 0, 0);
  const m = await modelKur(() => t);
  // the size limit refuses before any model call
  const buyuk = await m.sor("uye@example.test", { istem: "a".repeat(450_000) });
  assert.deepEqual([buyuk.status, (await buyuk.json()).kod], [413, "istem_buyuk"]);
  assert.equal(m.cagrilar.length, 0);
  // a member asks for max: the model gets xhigh; the yönetici gets max
  assert.equal((await m.sor("uye@example.test", { istem: "merhaba", efor: "max" })).status, 200);
  assert.equal((await m.sor("uye@example.test", { istem: "merhaba" })).status, 200);
  assert.equal((await m.sor("sahip@example.test", { istem: "merhaba", efor: "max" })).status, 200);
  assert.deepEqual(m.cagrilar.map((c) => c.efor), ["xhigh", "xhigh", "max"]);
  // a burst: the minute limit stops it with a plain code and a wait time
  let son;
  for (let i = 0; i < 12; i++) son = await m.sor("hizli@example.test", { istem: "x" });
  assert.equal(son.status, 429);
  const g = await son.json();
  assert.equal(g.kod, "kota_dakika");
  assert.ok(g.bekle > 0);
  const cagriSayisi = m.cagrilar.length;
  assert.equal((await m.sor("hizli@example.test", { istem: "x" })).status, 429);
  assert.equal(m.cagrilar.length, cagriSayisi);
  // a minute later it works again
  t += 61_000;
  assert.equal((await m.sor("hizli@example.test", { istem: "x" })).status, 200);
});

test("R-05: içtihat makinesi: kapatmak yalnız yönetici; açmak üyede de var ama kişi başına sınırlı", async () => {
  const eski = process.env.KCD_ICTIHAT_VM;
  process.env.KCD_ICTIHAT_VM = "projects/p/zones/z/instances/kcd-ictihat";
  let t = Date.UTC(2026, 10, 26, 10, 0, 0);
  const giden = [];
  let makine = "TERMINATED";
  const getir = async (adres, init = {}) => {
    const s = String(adres);
    giden.push(`${init.method ?? "GET"} ${s}`);
    if (s.includes("metadata.google.internal")) return new Response(JSON.stringify({ access_token: "T", expires_in: 3600 }));
    if (s.endsWith("/start")) return new Response("{}");
    if (s.endsWith("/stop")) return new Response("{}");
    if (s.startsWith("https://compute.googleapis.com")) return new Response(JSON.stringify({ status: makine }));
    return new Response("{}");
  };
  try {
    const a = await kur({ istemciId: "i", istemciSirri: "s", ictihatAdres: "http://ictihat.ic:8765/", ictihatAnahtari: "k", yoneticiler: ["sahip@example.test"] }, { yenileme: "r" }, getir, { simdi: () => t });
    const ist = (kim, yol) => fetch(`${a.taban}/aktarici/ictihat/makine/${yol}`, { method: "POST", headers: { ...cerez(kim), origin: ORIGIN } });
    const kapat = await ist("uye@example.test", "kapat");
    assert.deepEqual([kapat.status, (await kapat.json()).kod], [403, "yonetici_degil"]);
    assert.equal(giden.some((x) => x.endsWith("/stop")), false);
    makine = "RUNNING";
    assert.equal((await ist("sahip@example.test", "kapat")).status, 200);
    makine = "TERMINATED";
    assert.equal(giden.filter((x) => x.endsWith("/stop")).length, 1);
    // opening: three presses in ten minutes, the fourth is refused for that person only
    const acDurumlari = [];
    for (let i = 0; i < 4; i++) acDurumlari.push((await ist("uye@example.test", "ac")).status);
    assert.deepEqual(acDurumlari, [200, 200, 200, 429]);
    assert.equal((await ist("baska@example.test", "ac")).status, 200);
    t += 601_000;
    assert.equal((await ist("uye@example.test", "ac")).status, 200);
  } finally {
    if (eski === undefined) delete process.env.KCD_ICTIHAT_VM;
    else process.env.KCD_ICTIHAT_VM = eski;
  }
});
