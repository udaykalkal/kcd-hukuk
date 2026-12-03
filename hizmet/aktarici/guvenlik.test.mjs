// node --test hizmet/aktarici/guvenlik.test.mjs
// Security audit of the relay, end to end: the relay is started with a fake Google and fake clocks; no real Drive or Sheets is touched.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { deflateRawSync } from "node:zlib";
import { aktariciKur, oturumImzala, klasorKokleri, zipOku, udfMetni } from "./aktarici.mjs";
import { ofisli, tohumla } from "./testOfis.mjs";
import { firestoreSahte } from "./firestoreSahte.mjs";
import { beklenenOzeti } from "./tabloDeposu.mjs";

const SIR = "deneme-sirri";
const cerez = (eposta) => ({ cookie: `kcd_o=${oturumImzala(SIR, eposta, Date.now() + 60_000)}` });
const ORIGIN = "http://localhost:0";

const acik = [];
after(() => { for (const s of acik) { s.closeAllConnections?.(); s.close(); } });

export async function kur(ayar, jeton, getir, secenek = {}) {
  const veri = mkdtempSync(join(tmpdir(), "guvenlik-"));
  if (ayar) writeFileSync(join(veri, "ayar.json"), JSON.stringify({ oturumSirri: SIR, dbCanli: true, ...ayar }));
  if (jeton) writeFileSync(join(veri, "jeton.json"), JSON.stringify(jeton));
  const { sunucu } = aktariciKur({ veri, sayfa: join(veri, "yok.html"), port: 0, getir, ...secenek });
  await new Promise((r) => sunucu.listen(0, "127.0.0.1", r));
  acik.push(sunucu);
  return { veri, taban: `http://127.0.0.1:${sunucu.address().port}`, kapat: () => new Promise((r) => sunucu.close(r)) };
}

const KLASORLER = [["ROL", "BÜRO", "KLASÖR ID", "AD BAĞLANDIĞI ANDA", "YAZMA"], ["müvekkil kökü", "KCD", "1MuvekkilKoku0001", "Müvekkiller", "VAR"], ["uygulama şablonları", "KCD", "1SablonKlasoru001", "Şablonlar", "VAR"]];

test("R-03: tablo yollarından silme ve yapı silme istekleri kimseden kabul edilmez; kayıtlar yerinde kalır", async () => {
  const o = await ofisli(async () => new Response("{}"), [[1, "Sayfa1", [["AD"], ["kalır"]]]], "dosya1");
  const a = await kur({ istemciId: "i", istemciSirri: "s", baglanti: "bag", tablolar: ["bag", "dosya1"], yoneticiler: ["sahip@example.test"] }, null, o.getir);
  const gonder = (kim, yol, govde) => fetch(`${a.taban}/aktarici/db/tablo/${yol}`, { method: "POST", headers: { ...cerez(kim), origin: ORIGIN, "content-type": "application/json" }, body: JSON.stringify(govde) });
  for (const kim of ["uye@example.test", "sahip@example.test"]) {
    for (const tur of ["deleteSheet", "deleteDimension", "deleteRange", "deleteNamedRange", "deleteProtectedRange", "cutPaste", "trimWhitespace", "addNamedRange"]) {
      const y = await gonder(kim, "duzenle", { ortam: "canli", dosya: "dosya1", istekler: [{ [tur]: {} }] });
      assert.equal(y.status < 400, false, `${kim} ${tur}`);
      if (/^delete/.test(tur)) assert.equal((await y.json()).kod, "silme_yasak", `${kim} ${tur}`);
    }
    for (const yol of ["sil", "temizle", "clear"]) assert.equal((await gonder(kim, yol, { ortam: "canli", dosya: "dosya1" })).status, 404);
  }
  const kalan = await (await gonder("uye@example.test", "oku", { ortam: "canli", dosya: "dosya1", araliklar: ["'Sayfa1'!A1:A2"] })).json();
  assert.deepEqual(kalan.degerler[0], [["AD"], ["kalır"]]);
  // what the page really sends passes
  assert.equal((await gonder("uye@example.test", "duzenle", { ortam: "canli", dosya: "dosya1", istekler: [{ appendDimension: { sheetId: 1, dimension: "ROWS", length: 5 } }] })).status, 200);
  await a.kapat();
});

test("R-01: tablo deposunda (db/tablo/yaz, duzenle) bağlantı dosyasının denetim sekmelerine üye yazamaz", async () => {
  const f = firestoreSahte();
  const getir = async (adres, init = {}) => {
    const s = String(adres);
    if (s.startsWith("https://oauth2.googleapis.com/token")) return new Response(JSON.stringify({ access_token: "google-jetonu", expires_in: 3600 }));
    const y = await f.getir(adres, init);
    return new Response(await y.text(), { status: y.status });
  };
  const a = await kur({ istemciId: "i", istemciSirri: "s", baglanti: "bag", yoneticiler: ["sahip@example.test"] }, { yenileme: "r" }, getir);
  const h = (kim) => ({ ...cerez(kim), origin: ORIGIN, "content-type": "application/json" });
  const gonder0 = (yol, kim, govde) => fetch(`${a.taban}/aktarici/db/tablo/${yol}`, { method: "POST", headers: h(kim), body: JSON.stringify(govde) });
  // like the page: a save carries the fingerprint of the cells it read (R-21); the walls under test are judged all the same
  const gonder = async (yol, kim, govde) => {
    if (yol !== "yaz" || govde.beklenen) return gonder0(yol, kim, govde);
    const araliklar = govde.yazimlar.map((y) => y.aralik);
    const oku = await (await gonder0("oku", "sahip@example.test", { ortam: govde.ortam, dosya: govde.dosya, araliklar })).json();
    return gonder0(yol, kim, oku.degerler ? { ...govde, beklenen: { r: araliklar, h: beklenenOzeti(oku.degerler) } } : govde);
  };
  await tohumla(f, "bag", [[5, "KLASÖRLER", KLASORLER], [6, "AYARLAR", [["AD"], ["a"]]]]);
  const oku = async () => (await (await gonder("oku", "uye@example.test", { ortam: "canli", dosya: "bag", araliklar: ["'KLASÖRLER'!A1:E3"] })).json()).degerler[0];
  const once = JSON.stringify(await oku());
  const sald = await gonder("yaz", "uye@example.test", { ortam: "canli", dosya: "bag", yazimlar: [{ aralik: "'KLASÖRLER'!C2", degerler: [["1SaldiriKlasoru0001"]] }] });
  assert.deepEqual([sald.status, (await sald.json()).kod], [403, "baglanti_yazma_yasak"]);
  assert.equal(JSON.stringify(await oku()), once);
  // structural change of the connection file: yönetici only
  const yapi = { ortam: "canli", dosya: "bag", istekler: [{ updateSheetProperties: { properties: { sheetId: 5, title: "x" }, fields: "title" } }] };
  assert.equal((await gonder("duzenle", "uye@example.test", yapi)).status, 403);
  // the settings tab stays writable by members; yönetici writes the template row
  assert.equal((await gonder("yaz", "uye@example.test", { ortam: "canli", dosya: "bag", yazimlar: [{ aralik: "'AYARLAR'!A2", degerler: [["x"]] }] })).status, 200);
  assert.equal((await gonder("yaz", "sahip@example.test", { ortam: "canli", dosya: "bag", yazimlar: [{ aralik: "'KLASÖRLER'!C3", degerler: [["1YeniSablonKlasor01"]] }] })).status, 200);
  assert.equal((await gonder("yaz", "sahip@example.test", { ortam: "canli", dosya: "bag", yazimlar: [{ aralik: "'KLASÖRLER'!C2", degerler: [["1SaldiriKlasoru0001"]] }] })).status, 403);
  // a member never writes the team or the calendars; the yönetici writes the team, never the calendars
  for (const aralik of ["'EKİP'!A9:C9", "'TAKVİMLER'!A2:D2", "'NUMARALAR'!B2"]) {
    const y = await gonder("yaz", "uye@example.test", { ortam: "canli", dosya: "bag", yazimlar: [{ aralik, degerler: [["x"]] }] });
    assert.deepEqual([y.status, (await y.json()).kod], [403, "baglanti_yazma_yasak"], aralik);
  }
  assert.equal((await gonder("yaz", "sahip@example.test", { ortam: "canli", dosya: "bag", yazimlar: [{ aralik: "'TAKVİMLER'!A2", degerler: [["x"]] }] })).status, 403);
  await a.kapat();
});

test("FOTO: ofiste üye kendi fotoğrafını kaydeder ve görür; başkasınınkini ya da başka alanı kaydedemez", async () => {
  const foto = "data:image/png;base64,iVBORw0KGgo=";
  const ekip = [["KISA AD", "AD", "E-POSTA", "AKTİF", "FOTOĞRAF"], ["UY", "Üye", "uye@example.test", "E", ""], ["AY", "Ayşe", "ayse@example.test", "E", ""]];
  const o = await ofisli(async () => new Response(JSON.stringify({ access_token: "g", expires_in: 3600 })), [[1, "EKİP", ekip]]);
  const a = await kur({ istemciId: "i", istemciSirri: "s", baglanti: "bag", yoneticiler: ["sahip@example.test"] }, { yenileme: "r" }, o.getir);
  const gonder = (yol, kim, govde) => fetch(`${a.taban}/aktarici/db/tablo/${yol}`, { method: "POST", headers: { ...cerez(kim), origin: ORIGIN, "content-type": "application/json" }, body: JSON.stringify(govde) });
  const yaz = async (kim, yazimlar) => {
    const araliklar = yazimlar.map((y) => y.aralik);
    const okunan = await (await gonder("oku", "sahip@example.test", { ortam: "canli", dosya: "bag", araliklar })).json();
    return gonder("yaz", kim, { ortam: "canli", dosya: "bag", yazimlar, ...(okunan.degerler ? { beklenen: { r: araliklar, h: beklenenOzeti(okunan.degerler) } } : {}) }); // like the page: the fingerprint of what it read (R-21)
  };
  const oku = async () => (await (await gonder("oku", "uye@example.test", { ortam: "canli", dosya: "bag", araliklar: ["'EKİP'!A1:E3"] })).json()).degerler[0];
  // the page writes the cell as E2:F2
  assert.equal((await yaz("uye@example.test", [{ aralik: "'EKİP'!E2:F2", degerler: [[foto]] }])).status, 200);
  // 19-S-05: the picture is kept as its own record and the cell holds the reference (this replaces `assert.equal(cell, foto)`)
  assert.match((await oku())[1][4], /^foto:[A-Za-z0-9_-]{8,40}$/);
  // another person's row, another field, two records, svg: refused, nothing changes
  const once = JSON.stringify(await oku());
  for (const y of [
    [{ aralik: "'EKİP'!E3", degerler: [[foto]] }],
    [{ aralik: "'EKİP'!C2", degerler: [["x@example.test"]] }],
    [{ aralik: "'EKİP'!E2", degerler: [[foto]] }, { aralik: "'EKİP'!E3", degerler: [[foto]] }],
    [{ aralik: "'EKİP'!E2", degerler: [["data:image/svg+xml;base64,PHN2Zz48L3N2Zz4="]] }],
  ]) {
    const r = await yaz("uye@example.test", y);
    assert.deepEqual([r.status, (await r.json()).kod], [403, "baglanti_yazma_yasak"]);
  }
  assert.equal(JSON.stringify(await oku()), once);
  // the member clears their own; the yönetici clears anyone's
  assert.equal((await yaz("uye@example.test", [{ aralik: "'EKİP'!E2", degerler: [[""]] }])).status, 200);
  assert.equal((await oku())[1][4] ?? "", "");
  assert.equal((await yaz("ayse@example.test", [{ aralik: "'EKİP'!E3", degerler: [[foto]] }])).status, 200);
  assert.equal((await yaz("sahip@example.test", [{ aralik: "'EKİP'!E3", degerler: [[""]] }])).status, 200);
  assert.equal((await oku())[2][4] ?? "", "");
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
  writeFileSync(join(veri, "ayar.json"), JSON.stringify({ oturumSirri: SIR, dbCanli: true, istemciId: "i", istemciSirri: "s", yoneticiler: ["sahip@example.test"] }));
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
  const buyuk = await m.sor("uye@example.test", { istem: "a".repeat(2_000_002) });
  assert.deepEqual([buyuk.status, (await buyuk.json()).kod], [413, "istem_buyuk"]);
  assert.equal(m.cagrilar.length, 0);
  // a member asks for max: the model gets xhigh; the yönetici gets max; nothing chosen is the job's default, high (16-S-02)
  assert.equal((await m.sor("uye@example.test", { istem: "merhaba", efor: "max" })).status, 200);
  assert.equal((await m.sor("uye@example.test", { istem: "merhaba" })).status, 200);
  assert.equal((await m.sor("sahip@example.test", { istem: "merhaba", efor: "max" })).status, 200);
  assert.deepEqual(m.cagrilar.map((c) => c.efor), ["xhigh", "high", "max"]);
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

// ---------- R-06 and R-07: sign-in flow and sessions ----------

const kimlikJetonu = (eposta) => `x.${Buffer.from(JSON.stringify({ aud: "i", email: eposta, email_verified: true })).toString("base64url")}.y`;
const SAAT = 3600_000;
const EKIP_BASLIK = ["KISA AD", "E-POSTA", "AKTİF"];
const AYSE = ["AY", "ayse@example.test", "Evet"];
const BURAK = ["BK", "burak@example.test", "Evet"];

/** A relay with a fake Google where every sign-in is for `kim.deger`, the team is the EKİP tab in the database (`ekipYaz`), and the clock is `saat.t`. */
async function girisKur(baslangic = Date.UTC(2026, 10, 26, 8, 0, 0), ayar = {}, veri = null, ortakOfis = null) {
  const saat = { t: baslangic };
  const kim = { deger: "ayse@example.test" };
  const getir = async (adres, init = {}) => {
    const s = String(adres);
    if (s.includes("oauth2.googleapis.com")) {
      if (String(init.body).includes("authorization_code")) return new Response(JSON.stringify({ access_token: "kisi", id_token: kimlikJetonu(kim.deger), refresh_token: "yenileme-r" }));
      return new Response(JSON.stringify({ access_token: "ofis", expires_in: 3600 }));
    }
    return new Response("{}");
  };
  // `ortakOfis`: a second instance of the relay over the same database (a restart on a host whose disk is wiped)
  const o = ortakOfis ?? await ofisli(getir, [[1, "EKİP", [EKIP_BASLIK, AYSE, BURAK]]]);
  const ekipYaz = (...kisiler) => tohumla(o.f, "bag", [[1, "EKİP", [EKIP_BASLIK, ...kisiler]]]);
  const dizin = veri ?? mkdtempSync(join(tmpdir(), "guvenlik-"));
  writeFileSync(join(dizin, "ayar.json"), JSON.stringify({ oturumSirri: SIR, dbCanli: true, istemciId: "i", istemciSirri: "s", baglanti: "bag", yoneticiler: ["sahip@example.test"], ...ayar }));
  writeFileSync(join(dizin, "jeton.json"), JSON.stringify({ yenileme: "r" }));
  const { sunucu } = aktariciKur({ veri: dizin, sayfa: join(dizin, "yok.html"), port: 0, getir: o.getir, simdi: () => saat.t });
  await new Promise((r) => sunucu.listen(0, "127.0.0.1", r));
  acik.push(sunucu);
  const taban = `http://127.0.0.1:${sunucu.address().port}`;
  const cerezler = (y) => (y.headers.getSetCookie?.() ?? []).map((c) => c.split(";")[0]).filter((c) => !/=$/.test(c));
  const basla = async () => {
    const y = await fetch(`${taban}/aktarici/oturum/giris`, { redirect: "manual" });
    return { state: new URL(y.headers.get("location")).searchParams.get("state"), cerez: cerezler(y).join("; "), baslik: y.headers.getSetCookie().join(" | ") };
  };
  const don = (b, cookie = b.cerez) => fetch(`${taban}/aktarici/geri?code=k&state=${encodeURIComponent(b.state)}`, { redirect: "manual", headers: cookie ? { cookie } : {} });
  /** A full sign-in: the session cookie ("kcd_o=...") */
  const girisYap = async (eposta = "ayse@example.test") => {
    kim.deger = eposta;
    const y = await don(await basla());
    assert.equal(y.status, 302, `sign-in of ${eposta}`);
    return /(kcd_o=[^;]+)/.exec(y.headers.getSetCookie().join("|"))[1];
  };
  const iste = (cookie, yol = "/aktarici/durum", init = {}) => fetch(`${taban}${yol}`, { ...init, headers: { cookie, origin: ORIGIN, ...(init.headers ?? {}) } });
  return { taban, saat, kim, ekipYaz, basla, don, girisYap, iste, dizin, cerezler, ofis: o };
}

test("R-06: OAuth state: imzalı, 10 dakikalık, tarayıcıya çerezle bağlı, tek kullanımlık, sayısı sınırlı", async () => {
  const g = await girisKur();
  const b = await g.basla();
  assert.match(b.baslik, /kcd_s=[^;]+; Path=\/aktarici; HttpOnly; SameSite=Lax; Max-Age=600/);
  // login CSRF: the callback opened in a browser that did not start the flow (no cookie, or somebody else's) is refused
  assert.equal((await g.don(b, "")).status, 400);
  assert.equal((await g.don(b, "kcd_s=baskasinin-cerezi")).status, 400);
  // a state nobody signed
  const ham = JSON.parse(Buffer.from(b.state.split(".")[0], "base64url").toString("utf8"));
  const uydurma = `${Buffer.from(JSON.stringify({ ...ham, b: ham.b + 3600_000 })).toString("base64url")}.${b.state.split(".")[1]}`;
  assert.equal((await g.don({ ...b, state: uydurma })).status, 400);
  assert.equal((await g.don({ ...b, state: "uydurma" })).status, 400);
  // the right browser: signed in, the flow cookie is cleared, and the state is good once
  const iyi = await g.don(b);
  assert.equal(iyi.status, 302);
  const ayarlar = iyi.headers.getSetCookie().join(" | ");
  assert.match(ayarlar, /kcd_o=.+HttpOnly; SameSite=Lax/);
  assert.match(ayarlar, /kcd_s=; Path=\/aktarici;.*Max-Age=0/);
  assert.equal((await g.don(b)).status, 400);
  // ten minutes and no more
  const eski = await g.basla();
  g.saat.t += 10 * 60_000 + 1000;
  assert.equal((await g.don(eski)).status, 400);
  const taze = await g.basla();
  g.saat.t += 9 * 60_000;
  assert.equal((await g.don(taze)).status, 302);
  // unlimited starts cannot grow the memory: the oldest are dropped past the cap
  const ilk = await g.basla();
  let son;
  for (let i = 0; i < 1100; i++) son = await g.basla();
  assert.equal((await g.don(ilk)).status, 400);
  assert.equal((await g.don(son)).status, 302);
});

test("R-07: oturum: 12 saat mutlak, 2 saat boşta; kaydıran yenileme; mutlak süre uzamaz", async () => {
  const g = await girisKur();
  const c0 = await g.girisYap();
  const t0 = g.saat.t;
  const yeni = (y) => /(kcd_o=[^;]+)/.exec(y.headers.getSetCookie().join("|"))?.[1] ?? null;
  assert.equal((await g.iste(c0)).status, 200);
  // active: 10 minutes later the cookie is renewed (idle time slides), and the renewed one lives on
  g.saat.t = t0 + 10 * 60_000;
  const y1 = await g.iste(c0);
  const c1 = yeni(y1);
  assert.ok(c1, "a renewed cookie is sent");
  // the new cookie is good two hours after its renewal; the old one only until its own idle limit
  g.saat.t = t0 + 10 * 60_000 + 2 * SAAT - 60_000;
  assert.equal((await (await g.iste(c1)).json()).kisi, "ayse@example.test");
  assert.equal((await (await g.iste(c0)).json()).kisi, null);
  // silent for more than two hours: signed out
  g.saat.t = t0 + 10 * 60_000 + 2 * SAAT + 61_000;
  assert.equal((await (await g.iste(c1)).json()).kisi, null);
  // however active, 12 hours from sign-in is the end
  let c = c0;
  for (let k = 1; k <= 11; k++) {
    g.saat.t = t0 + k * SAAT;
    const y = await g.iste(c);
    assert.equal((await y.json()).kisi, "ayse@example.test", `hour ${k}`);
    c = yeni(y) ?? c;
  }
  g.saat.t = t0 + 12 * SAAT + 1000;
  assert.equal((await (await g.iste(c)).json()).kisi, null);
});

test("R-07: çıkış POST'tur ve sunucuda geçersiz kılar; GET zararsızdır; yönetici ve kişi oturumları kapatabilir; çıkarılan üyenin eski çerezi geri gelmez", async () => {
  const g = await girisKur();
  const c1 = await g.girisYap();
  const c2 = await g.girisYap(); // the same person on a second device
  const cb = await g.girisYap("burak@example.test");
  // a link prefetch or an image tag cannot sign anybody out
  const get = await g.iste(c1, "/aktarici/oturum/cikis");
  assert.equal(get.status, 200);
  assert.match(await get.text(), /<form method="post" action="\/aktarici\/oturum\/cikis"/);
  assert.equal((await (await g.iste(c1)).json()).kisi, "ayse@example.test");
  // POST from another site is refused like every write; from the page it signs this session out, and a copy of the cookie is dead too
  assert.equal((await g.iste(c1, "/aktarici/oturum/cikis", { method: "POST", headers: { origin: "https://kotu.example" } })).status, 403);
  const post = await g.iste(c1, "/aktarici/oturum/cikis", { method: "POST", redirect: "manual" });
  assert.equal(post.status, 303);
  assert.match(post.headers.getSetCookie().join("|"), /kcd_o=; .*Max-Age=0/);
  assert.equal((await (await g.iste(c1)).json()).kisi, null);
  // the other device of the same person keeps working
  assert.equal((await (await g.iste(c2)).json()).kisi, "ayse@example.test");
  // sign out everywhere: this person's other sessions end
  const hepsi = await g.iste(c2, "/aktarici/oturum/hepsini-kapat", { method: "POST" });
  assert.equal(hepsi.status, 200);
  g.saat.t += 1000;
  assert.equal((await (await g.iste(c2)).json()).kisi, null);
  const yeniC = await g.girisYap();
  assert.equal((await (await g.iste(yeniC)).json()).kisi, "ayse@example.test");
  // a yönetici ends somebody's sessions at once; a member cannot
  assert.equal((await g.iste(cb, "/aktarici/oturum/iptal", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ eposta: "ayse@example.test" }) })).status, 403);
  const cs = await g.girisYap("sahip@example.test");
  g.saat.t += 1000;
  const iptal = await g.iste(cs, "/aktarici/oturum/iptal", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ eposta: "burak@example.test" }) });
  assert.equal(iptal.status, 200);
  assert.equal((await (await g.iste(cb)).json()).kisi, null);
  assert.equal((await (await g.iste(yeniC)).json()).kisi, "ayse@example.test");
  // removed from the team: signed out, and the old cookie does not come back when the person is added again
  g.saat.t += 1000;
  await g.ekipYaz(BURAK);
  g.saat.t += 61_000;
  assert.equal((await (await g.iste(yeniC)).json()).kisi, null);
  await g.ekipYaz(AYSE, BURAK);
  g.saat.t += 61_000;
  assert.equal((await (await g.iste(yeniC)).json()).kisi, null);
  g.saat.t += 1000;
  assert.equal((await (await g.iste(await g.girisYap())).json()).kisi, "ayse@example.test");
});

test("R-07: iptal listesi yeniden başlatmadan sonra da geçerlidir", async () => {
  const g = await girisKur();
  const c = await g.girisYap();
  const cs = await g.girisYap("sahip@example.test");
  g.saat.t += 1000;
  assert.equal((await g.iste(cs, "/aktarici/oturum/iptal", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ eposta: "ayse@example.test" }) })).status, 200);
  const g2 = await girisKur(g.saat.t, {}, g.dizin);
  assert.equal((await (await g2.iste(c)).json()).kisi, null);
});

test("16-S-06: sign-outs live in the database: a new instance on an empty disk still refuses the ended sessions", async () => {
  const g = await girisKur();
  const c1 = await g.girisYap();
  const c2 = await g.girisYap();
  const cb = await g.girisYap("burak@example.test");
  const cs = await g.girisYap("sahip@example.test");
  const post = (c, yol, govde) => g.iste(c, yol, { method: "POST", ...(govde ? { headers: { "content-type": "application/json" }, body: JSON.stringify(govde) } : {}), redirect: "manual" });
  g.saat.t += 1000;
  assert.equal((await post(c1, "/aktarici/oturum/cikis")).status, 303); // one session ended
  assert.equal((await post(cs, "/aktarici/oturum/iptal", { eposta: "burak@example.test" })).status, 200); // somebody else's sessions ended
  // the service restarts on a host whose disk was wiped: a new data folder, the same database
  const g2 = await girisKur(g.saat.t + 1000, {}, null, g.ofis);
  assert.equal((await (await g2.iste(c1)).json()).kisi, null, "the signed-out session stays dead");
  assert.equal((await (await g2.iste(cb)).json()).kisi, null, "the ended sessions of a person stay dead");
  assert.equal((await (await g2.iste(c2)).json()).kisi, "ayse@example.test", "another session of the same person is untouched");
  // sign out everywhere, then restart again
  g2.saat.t += 1000;
  assert.equal((await post(c2, "/aktarici/oturum/hepsini-kapat")).status, 200);
  const g3 = await girisKur(g2.saat.t + 1000, {}, null, g.ofis);
  assert.equal((await (await g3.iste(c2)).json()).kisi, null);
  // a new sign-in after the end is new and works
  g3.saat.t += 1000;
  g.kim.deger = "ayse@example.test"; // the stand-in for Google is the first instance's
  const y = await g3.don(await g3.basla());
  const yeni = /(kcd_o=[^;]+)/.exec(y.headers.getSetCookie().join("|"))[1];
  assert.equal((await (await g3.iste(yeni)).json()).kisi, "ayse@example.test");
});

test("16-S-06: the database being unreachable never signs anybody out, and the disk copy still works", async () => {
  const g = await girisKur();
  const c = await g.girisYap();
  g.ofis.durum.kapali = true;
  g.saat.t += 40_000;
  assert.equal((await (await g.iste(c)).json()).kisi, "ayse@example.test");
});

// ---------- R-08 / C-03 end to end ----------

const GEREKLI_BASLIKLAR = {
  "strict-transport-security": /^max-age=31536000; includeSubDomains$/,
  "x-content-type-options": /^nosniff$/,
  "x-frame-options": /^DENY$/,
  "referrer-policy": /^strict-origin-when-cross-origin$/,
  "permissions-policy": /camera=\(\).*microphone=\(\).*geolocation=\(\).*payment=\(\).*usb=\(\)/,
  "cross-origin-opener-policy": /^same-origin$/,
  "cross-origin-resource-policy": /^same-origin$/,
  "content-security-policy": /default-src 'none'.*frame-ancestors 'none'/,
};
const baslikDenetle = (y, ne) => {
  for (const [ad, desen] of Object.entries(GEREKLI_BASLIKLAR)) assert.match(y.headers.get(ad) ?? "(yok)", desen, `${ne}: ${ad}`);
};

test("R-08: güvenlik başlıkları HER yanıtta: sayfa, 401, 403, 404, 503, 502, yönlendirmeler, indirme/akış, simge, bildirim", async () => {
  const dizin = mkdtempSync(join(tmpdir(), "guvenlik-"));
  const sayfa = join(dizin, "index.html");
  writeFileSync(sayfa, '<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>T</title><script type="module">console.log(1)</script><style>a{}</style></head><body><div id="kok"></div></body></html>');
  const getir = async (adres, init = {}) => {
    const s = String(adres);
    if (s.includes("oauth2.googleapis.com")) return new Response(JSON.stringify({ access_token: "ofis", expires_in: 3600 }));
    if (s.includes("/boom")) throw new Error("ag");
    return new Response(JSON.stringify({ values: [["x"]] }), { headers: { "content-type": "application/json" } });
  };
  writeFileSync(join(dizin, "ayar.json"), JSON.stringify({ oturumSirri: SIR, dbCanli: true, istemciId: "i", istemciSirri: "s", baglanti: "bag", tablolar: ["bag"], yoneticiler: ["sahip@example.test"] }));
  writeFileSync(join(dizin, "jeton.json"), JSON.stringify({ yenileme: "r" }));
  writeFileSync(join(dizin, "anahtarlar.json"), JSON.stringify({ ofis: { anahtarlar: [{ id: "o1", saglayici: "anthropic", anahtar: "sk-ant-ofis-anahtari-0001-ABCD", model: "claude-sonnet-5-5", tarih: "2026-11-24" }] } }));
  const o = await ofisli(getir, [[1, "EKİP", [["KISA AD", "E-POSTA", "AKTİF"], ["UY", "uye@example.test", "E"]]], [2, "TAKVİMLER", [["BÜRO", "ROL", "TAKVİM ID", "YAZMA"], ["KCD", "duruşma", "boom@example.test", "VAR"]]]]);
  const { sunucu } = aktariciKur({ veri: dizin, sayfa, port: 0, getir: o.getir, model: async () => ({ text: "Y", model: "m", kullanim: { girdi: 1, cikti: 1 } }) });
  await new Promise((r) => sunucu.listen(0, "127.0.0.1", r));
  acik.push(sunucu);
  const taban = `http://127.0.0.1:${sunucu.address().port}`;
  const h = { ...cerez("uye@example.test"), origin: ORIGIN };
  const yol = [
    ["page 200", "/", { headers: h }, 200],
    ["page 304", "/", null, 304],
    ["login page for a stranger", "/", {}, 200],
    ["privacy", "/gizlilik", {}, 200],
    ["manifest", "/kurulum.webmanifest", {}, 200],
    ["icon 404 or 200", "/simge-192.png", {}, null],
    ["status json", "/aktarici/durum", {}, 200],
    ["401 data route", "/aktarici/gazete?gun=2026-11-25", {}, 401],
    ["401 tables", "/aktarici/db/tablo/bilgi?ortam=canli&dosya=bag", {}, 401],
    ["403 other site", "/aktarici/db/tablo/yaz", { method: "POST", headers: { ...h, origin: "https://kotu.example" }, body: "{}" }, 403],
    ["403 workbook not allowed", "/aktarici/db/tablo/bilgi?ortam=canli&dosya=baska", { headers: h }, 403],
    ["404 unknown", "/aktarici/yok/yok", { headers: h }, 404],
    ["404 unknown top", "/baska", { headers: h }, null],
    ["200 tables", "/aktarici/db/tablo/bilgi?ortam=canli&dosya=bag", { headers: h }, 200],
    ["302 login", "/aktarici/oturum/giris", { redirect: "manual" }, 302],
    ["303 logout", "/aktarici/oturum/cikis", { method: "POST", redirect: "manual", headers: h }, 303],
    ["logout page", "/aktarici/oturum/cikis", {}, 200],
    ["model json", "/aktarici/model", { method: "POST", headers: { ...h, "content-type": "application/json" }, body: JSON.stringify({ istem: "a" }) }, 200],
    ["model stream", "/aktarici/model", { method: "POST", headers: { ...h, "content-type": "application/json" }, body: JSON.stringify({ istem: "a", akis: true }) }, 200],
    ["quota refusal", "/aktarici/model", { method: "POST", headers: { ...h, "content-type": "application/json" }, body: JSON.stringify({ istem: "a".repeat(2_000_001) }) }, 413],
    ["gzip tab store", "/aktarici/db/tablo/ofis", { method: "POST", headers: { ...h, "content-type": "application/json", "accept-encoding": "gzip" }, body: "{}" }, null],
    ["calendar", "/aktarici/takvim", { headers: h }, 200],
    ["502 handler failure", "/aktarici/takvim/v3/calendars/boom%40example.test/events", { headers: h }, 502],
  ];
  let etag = null;
  for (const [ne, p, init, beklenen] of yol) {
    let i = init;
    if (ne === "page 304") i = { headers: { ...h, "if-none-match": etag } };
    const y = await fetch(`${taban}${p}`, { redirect: "manual", ...(i ?? {}) });
    await y.arrayBuffer();
    if (ne === "page 200") {
      assert.equal(y.status, 200);
      etag = y.headers.get("etag");
    }
    if (beklenen !== null) assert.equal(y.status, beklenen, ne);
    baslikDenetle(y, `${ne} (${y.status})`);
    // answers with data are never kept by a browser or a proxy (the page itself is revalidated; icons and the manifest are public)
    if (!/^page|icon|manifest/.test(ne)) assert.match(y.headers.get("cache-control") ?? "", /no-store/, ne);
  }
});

test("R-08: derlenmiş sayfa röle üzerinden gelir; her satır içi betik ilkede özetiyle izinlidir; harici betik, olay yöneticisi, harici adres yok", async () => {
  const { existsSync, readFileSync } = await import("node:fs");
  const { createHash } = await import("node:crypto");
  const burasi = new URL(".", import.meta.url).pathname;
  const gercek = join(burasi, "..", "..", "dist", "index.html");
  const kaynak = existsSync(gercek) ? gercek : null;
  const dizin = mkdtempSync(join(tmpdir(), "guvenlik-"));
  const sayfa = kaynak ?? join(dizin, "index.html");
  if (!kaynak) writeFileSync(sayfa, '<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>T</title><script type="module" crossorigin>var a="<script>"</script><style>a{}</style></head><body><div id="kok"></div></body></html>');
  writeFileSync(join(dizin, "ayar.json"), JSON.stringify({ oturumSirri: SIR, dbCanli: true, istemciId: "i", istemciSirri: "s" }));
  writeFileSync(join(dizin, "jeton.json"), JSON.stringify({ yenileme: "r" }));
  const { sunucu } = aktariciKur({ veri: dizin, sayfa, port: 0, getir: async () => new Response("{}") });
  await new Promise((r) => sunucu.listen(0, "127.0.0.1", r));
  acik.push(sunucu);
  const y = await fetch(`http://127.0.0.1:${sunucu.address().port}/`, { headers: { ...cerez("uye@example.test"), "accept-encoding": "identity" } });
  assert.equal(y.status, 200);
  const html = await y.text();
  const ilke = y.headers.get("content-security-policy");
  assert.ok(html.length > 200);
  // every inline script is allowed by its hash, and nothing else can run
  const gercekler = [];
  let konum = 0;
  for (;;) {
    const m = /<script\b([^>]*)>/gi;
    m.lastIndex = konum;
    const a = m.exec(html);
    if (!a) break;
    const bitis = html.indexOf("</script", a.index + a[0].length);
    gercekler.push({ nitelik: a[1], metin: html.slice(a.index + a[0].length, bitis) });
    konum = bitis + 8;
  }
  assert.ok(gercekler.length >= 1);
  for (const b of gercekler) {
    assert.doesNotMatch(b.nitelik, /\bsrc\s*=/i, "an external script cannot run under this policy");
    const ozet = `'sha256-${createHash("sha256").update(b.metin, "utf8").digest("base64")}'`;
    assert.ok(ilke.includes(ozet), `inline script (${b.metin.length} bytes) is allowed by hash`);
  }
  assert.doesNotMatch(ilke.match(/script-src[^;]*/)[0], /unsafe-inline|unsafe-eval|\*/);
  assert.doesNotMatch(html, /<[a-z][^>]*\son(click|load|error|submit|change)\s*=/i, "no inline event handlers in the markup");
  assert.doesNotMatch(html, /<(link|img|iframe|object|embed|source)\b[^>]*\b(src|href)\s*=\s*["']https?:\/\/(?!drive\.google\.com|docs\.google\.com)/i, "no external resource tags");
});

test("R-09: takvim yazması dış katılımcıya davet göndermez, konferans/organizatör alanı taşımaz", async () => {
  const giden = [];
  const getir = async (adres, init = {}) => {
    const u = new URL(adres);
    if (u.host === "oauth2.googleapis.com") return new Response(JSON.stringify({ access_token: "ofis", expires_in: 3600 }));
    giden.push({ yontem: init.method ?? "GET", adres: `${u.pathname}${u.search}`, govde: init.body ? JSON.parse(Buffer.from(init.body).toString("utf8")) : null });
    return new Response(JSON.stringify({ id: "olay1" }));
  };
  const o = await ofisli(getir, [
    [1, "EKİP", [["KISA AD", "E-POSTA", "AKTİF"], ["UY", "uye@example.test", "E"], ["AY", "ayse@example.test", "E"]]],
    [2, "TAKVİMLER", [["BÜRO", "ROL", "TAKVİM ID", "YAZMA"], ["KCD", "duruşma", "kcd@example.test", "VAR"]]],
  ]);
  const a = await kur({ istemciId: "i", istemciSirri: "s", baglanti: "bag" }, { yenileme: "r" }, o.getir);
  const ist = (yol, yontem, govde) => fetch(a.taban + yol, { method: yontem, headers: { ...cerez("uye@example.test"), origin: ORIGIN, "content-type": "application/json" }, ...(govde ? { body: JSON.stringify(govde) } : {}) });
  const K = "/aktarici/takvim/v3/calendars/kcd%40example.test/events";
  const y = await ist(`${K}?sendUpdates=all&conferenceDataVersion=1`, "POST", { summary: "Toplantı", attendees: [{ email: "ayse@example.test" }, { email: "dis@gmail.com" }], conferenceData: { createRequest: { requestId: "z" } }, guestsCanModify: true, organizer: { email: "x@y.z" } });
  assert.equal(y.status, 200);
  assert.deepEqual(giden.at(-1), { yontem: "POST", adres: "/calendar/v3/calendars/kcd%40example.test/events?sendUpdates=none", govde: { summary: "Toplantı", attendees: [{ email: "ayse@example.test" }] } });
  assert.equal((await ist(`${K}/olay1?sendUpdates=externalOnly`, "PATCH", { description: "x", conferenceData: {} })).status, 200);
  assert.deepEqual(giden.at(-1), { yontem: "PATCH", adres: "/calendar/v3/calendars/kcd%40example.test/events/olay1?sendUpdates=none", govde: { description: "x" } });
  assert.equal((await ist(`${K}?timeMin=2026-11-24T00%3A00%3A00Z&showDeleted=true&sendUpdates=all`, "GET")).status, 200);
  assert.equal(giden.at(-1).adres, "/calendar/v3/calendars/kcd%40example.test/events?timeMin=2026-11-24T00%3A00%3A00Z&showDeleted=true");
  assert.equal((await ist(K, "POST", undefined)).status, 200);
  assert.equal((await fetch(a.taban + K, { method: "POST", headers: { ...cerez("uye@example.test"), origin: ORIGIN }, body: "{bozuk" })).status, 400);
  await a.kapat();
});

// ---------- R-10 secrets at rest ----------

test("R-10: anahtar kasası: aynı anda iki kişi anahtar koyarsa ikisi de kalır; dosyalar yalnız sahibine açık", async () => {
  const { statSync } = await import("node:fs");
  const { anahtarDeposu, ofisDeposu } = await import("./aktarici.mjs");
  // hosted: one secret read and written over the network, slowly; two saves at the same moment must both survive
  let deger = null;
  const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
  const getir = async (adres, init = {}) => {
    const s = String(adres);
    if (s.includes("service-accounts/default/token")) return new Response(JSON.stringify({ access_token: "T" }));
    if (s.endsWith("/project/project-id")) return new Response("proje");
    await bekle(15);
    if (s.includes("/versions/latest:access")) return deger === null ? new Response("{}", { status: 404 }) : new Response(JSON.stringify({ payload: { data: Buffer.from(deger).toString("base64") } }));
    if (s.includes(":addVersion")) {
      deger = Buffer.from(JSON.parse(init.body).payload.data, "base64").toString("utf8");
      return new Response(JSON.stringify({ name: "projects/p/secrets/s/versions/1" }));
    }
    return new Response(JSON.stringify({ versions: [] }));
  };
  const d = anahtarDeposu({ gizliAd: "kasa", getir });
  await Promise.all([
    d.ekle("ayse@example.test", { saglayici: "anthropic", anahtar: "sk-ant-ayse-0000000000000000", model: "", tarih: "2026-11-26" }),
    d.ekle("burak@example.test", { saglayici: "anthropic", anahtar: "sk-ant-burak-000000000000000", model: "", tarih: "2026-11-26" }),
    d.ekle("can@example.test", { saglayici: "anthropic", anahtar: "sk-ant-can-00000000000000000", model: "", tarih: "2026-11-26" }),
  ]);
  assert.deepEqual(Object.keys(JSON.parse(deger)).sort(), ["ayse@example.test", "burak@example.test", "can@example.test"]);
  // a developer's computer: the files are private
  const veri = mkdtempSync(join(tmpdir(), "guvenlik-"));
  const yerel = anahtarDeposu({ yol: join(veri, "anahtarlar.json") });
  await yerel.ekle("a@example.test", { saglayici: "anthropic", anahtar: "sk-ant-a-000000000000000000", model: "", tarih: "2026-11-26" });
  assert.equal(statSync(join(veri, "anahtarlar.json")).mode & 0o777, 0o600);
  const ofis = ofisDeposu({ jetonYolu: join(veri, "jeton.json") });
  await ofis.yaz("yenileme-jetonu");
  assert.equal(statSync(join(veri, "jeton.json")).mode & 0o777, 0o600);
});

test("R-10: anahtar sayfaya en çok son dört karakter olarak gider (kayıtlı anahtarın kendisi dönmez)", async () => {
  const m = await modelKur(() => Date.now());
  const ay = await fetch(`${m.taban}/aktarici/anahtar`, { headers: cerez("uye@example.test") });
  const metin = await ay.text();
  assert.equal(metin.includes("sk-ant-ofis-anahtari-0001-ABCD"), false);
  assert.match(metin, /"son4":"ABCD"/);
});

// ---------- R-11: the office consent belongs to the office account ----------

test("R-11: ofis onayı yalnız büronun Google hesabıyla kaydedilir; başka hesap reddedilir ve hiçbir şey saklanmaz", async () => {
  const { existsSync, readFileSync } = await import("node:fs");
  let donen = { email: "ofis@example.test", email_verified: true, aud: "i" };
  const getir = async (adres, init = {}) => {
    if (String(adres).includes("oauth2.googleapis.com")) {
      if (String(init.body).includes("authorization_code")) return new Response(JSON.stringify({ access_token: "ofis-erisim", refresh_token: "YENI-YENILEME", expires_in: 3600, ...(donen ? { id_token: `x.${Buffer.from(JSON.stringify(donen)).toString("base64url")}.y` } : {}) }));
      return new Response(JSON.stringify({ access_token: "ofis", expires_in: 3600 }));
    }
    return new Response("{}");
  };
  const a = await kur({ istemciId: "i", istemciSirri: "s", yoneticiler: ["sahip@example.test"], ofisHesabi: "Ofis@Example.test" }, null, getir);
  const jeton = () => (existsSync(join(a.veri, "jeton.json")) ? JSON.parse(readFileSync(join(a.veri, "jeton.json"), "utf8")).yenileme : null);
  const dene = async () => {
    const ilk = await fetch(`${a.taban}/aktarici/giris`, { redirect: "manual", headers: cerez("sahip@example.test") });
    const konum = new URL(ilk.headers.get("location"));
    assert.deepEqual(konum.searchParams.get("scope").split(" ").sort(), ["email", "https://www.googleapis.com/auth/calendar.events", "https://www.googleapis.com/auth/drive", "openid"]);
    const flow = ilk.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
    return fetch(`${a.taban}/aktarici/geri?code=k&state=${encodeURIComponent(konum.searchParams.get("state"))}`, { redirect: "manual", headers: { cookie: `${cerez("sahip@example.test").cookie}; ${flow}` } });
  };
  // a personal account is refused, nothing is stored
  for (const kotu of [{ email: "kisisel@gmail.com", email_verified: true, aud: "i" }, { email: "ofis@example.test", email_verified: false, aud: "i" }, { email: "ofis@example.test", email_verified: true, aud: "baska" }, null]) {
    donen = kotu;
    const y = await dene();
    assert.equal(y.status, 403, JSON.stringify(kotu));
    assert.equal(jeton(), null, "nothing stored");
  }
  // the office account (case does not matter) is stored
  donen = { email: "ofis@example.test", email_verified: true, aud: "i" };
  const iyi = await dene();
  assert.equal(iyi.status, 302);
  assert.equal(jeton(), "YENI-YENILEME");
  await a.kapat();
});

test("R-11: ofis hesabı tanımlı değilse onay eskisi gibi kaydedilir (canlıyı kırmamak için) ve bu günlüğe yazılır", async () => {
  const { readFileSync } = await import("node:fs");
  const getir = async (adres, init = {}) => {
    if (String(adres).includes("oauth2.googleapis.com")) return new Response(JSON.stringify({ access_token: "e", refresh_token: "R2", expires_in: 3600, ...(String(init.body).includes("authorization_code") ? { id_token: `x.${Buffer.from(JSON.stringify({ email: "herhangi@gmail.com", email_verified: true, aud: "i" })).toString("base64url")}.y` } : {}) }));
    return new Response("{}");
  };
  const a = await kur({ istemciId: "i", istemciSirri: "s", yoneticiler: ["sahip@example.test"] }, null, getir);
  const ilk = await fetch(`${a.taban}/aktarici/giris`, { redirect: "manual", headers: cerez("sahip@example.test") });
  const konum = new URL(ilk.headers.get("location"));
  const flow = ilk.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
  const y = await fetch(`${a.taban}/aktarici/geri?code=k&state=${encodeURIComponent(konum.searchParams.get("state"))}`, { redirect: "manual", headers: { cookie: `${cerez("sahip@example.test").cookie}; ${flow}` } });
  assert.equal(y.status, 302);
  assert.equal(JSON.parse(readFileSync(join(a.veri, "jeton.json"), "utf8")).yenileme, "R2");
  await a.kapat();
});

// ---------- R-12 end to end ----------

test("R-12: 'başka sağlayıcı' adresi: ad çözümü özel adres verirse kayıt ve her çağrı reddedilir; yönlendirme izlenmez", async () => {
  const cozum = { "model.ornek.com": ["93.184.216.34"] };
  const cozucu = async (ad) => {
    if (!(ad in cozum)) throw new Error("ENOTFOUND");
    return cozum[ad].map((address) => ({ address, family: 4 }));
  };
  const giden = [];
  const getir = async (adres, init = {}) => {
    giden.push({ adres: String(adres), redirect: init.redirect });
    if (String(adres).endsWith("/models")) return new Response(JSON.stringify({ data: [{ id: "m1" }] }));
    return new Response(JSON.stringify({ model: "m1", choices: [{ message: { content: "Yanıt" }, finish_reason: "stop" }], usage: {} }));
  };
  const veri = mkdtempSync(join(tmpdir(), "guvenlik-"));
  writeFileSync(join(veri, "ayar.json"), JSON.stringify({ oturumSirri: SIR, dbCanli: true, istemciId: "i", istemciSirri: "s", yoneticiler: ["sahip@example.test"] }));
  const { sunucu } = aktariciKur({ veri, sayfa: join(veri, "yok.html"), port: 0, getir, cozucu });
  await new Promise((r) => sunucu.listen(0, "127.0.0.1", r));
  acik.push(sunucu);
  const taban = `http://127.0.0.1:${sunucu.address().port}`;
  const ist = (yol, yontem, kim, govde) => fetch(taban + yol, { method: yontem, headers: { ...cerez(kim), origin: ORIGIN, "content-type": "application/json" }, ...(govde ? { body: JSON.stringify(govde) } : {}) });
  const anahtar = "diger-anahtar-0000000000000000";
  // a name that resolves into the private network is refused when saved
  cozum["ic.ornek.com"] = ["10.132.0.2"];
  const red = await ist("/aktarici/anahtar?kapsam=ofis", "PUT", "sahip@example.test", { anahtar, saglayici: "diger", taban: "https://ic.ornek.com/v1", model: "m1" });
  assert.deepEqual([red.status, (await red.json()).kod], [400, "adres_gecersiz"]);
  // a public one is saved; its calls never follow a redirect
  const iyi = await ist("/aktarici/anahtar?kapsam=ofis", "PUT", "sahip@example.test", { anahtar, saglayici: "diger", taban: "https://model.ornek.com/v1", model: "m1" });
  assert.equal(iyi.status, 200);
  assert.equal((await ist("/aktarici/model", "POST", "uye@example.test", { istem: "x", model: "m1" })).status, 200);
  assert.equal((await ist("/aktarici/anahtar/modeller", "GET", "uye@example.test")).status, 200);
  assert.ok(giden.length >= 2 && giden.every((g) => g.redirect === "error"), `redirects refused: ${JSON.stringify(giden)}`);
  // the name is moved into the private network after it was saved (DNS rebinding): the call is refused BEFORE anything is sent
  cozum["model.ornek.com"] = ["169.254.169.254"];
  const once = giden.length;
  const model = await ist("/aktarici/model", "POST", "uye@example.test", { istem: "x", model: "m1" });
  assert.equal(model.status, 502);
  assert.equal(giden.length, once);
  const modeller = await (await ist("/aktarici/anahtar/modeller", "GET", "uye@example.test")).json();
  assert.equal(giden.length, once);
  assert.deepEqual(modeller.gruplar.map((g) => g.modeller), [[]]);
  const dene = await ist("/aktarici/anahtar/dene", "POST", "uye@example.test", {});
  assert.notEqual(dene.status, 200);
  assert.equal(giden.length, once);
});

// ---------- LOW findings that are one-liners: R-14, R-15, R-16 ----------

test("R-14: karar arşivleme: kim her zaman oturumdaki kişidir, tarayıcının gönderdiği değil", async () => {
  const giden = [];
  const getir = async (adres, init = {}) => {
    const s = String(adres);
    if (s.includes("oauth2.googleapis.com")) return new Response(JSON.stringify({ access_token: "o", expires_in: 3600 }));
    giden.push({ adres: s, govde: init.body ? Buffer.from(init.body).toString("utf8") : "" });
    return new Response("{}");
  };
  const a = await kur({ istemciId: "i", istemciSirri: "s", ictihatAdres: "http://ictihat.ic:8765/", ictihatAnahtari: "k", yoneticiler: ["sahip@example.test"] }, { yenileme: "r" }, getir);
  const y = await fetch(`${a.taban}/aktarici/ictihat/karar/ofis:abc123/arsivle`, { method: "POST", headers: { ...cerez("sahip@example.test"), origin: ORIGIN, "content-type": "application/json" }, body: JSON.stringify({ kim: "baskasi@example.test", fazla: 1 }) });
  assert.equal(y.status, 200);
  assert.deepEqual(JSON.parse(giden.at(-1).govde), { kim: "sahip@example.test" });
  await a.kapat();
});

test("R-15: Google'a giden Drive çağrılarının süre sınırı vardır", async () => {
  const sinyaller = [];
  const getir = async (adres, init = {}) => {
    const s = String(adres);
    if (s.includes("oauth2.googleapis.com")) return new Response(JSON.stringify({ access_token: "o", expires_in: 3600 }));
    sinyaller.push({ adres: s, sinyal: init.signal instanceof AbortSignal });
    if (s.includes("/drive/v3/files/")) return new Response(JSON.stringify({ id: "x", name: "k", mimeType: "application/vnd.google-apps.folder", parents: ["1MuvekkilKoku0001"] }));
    return new Response(JSON.stringify({ files: [] }));
  };
  const o = await ofisli(getir, [[1, "KLASÖRLER", KLASORLER]]);
  const a = await kur({ istemciId: "i", istemciSirri: "s", baglanti: "bag" }, { yenileme: "r" }, o.getir);
  const h = { ...cerez("uye@example.test"), origin: ORIGIN };
  assert.equal((await fetch(`${a.taban}/aktarici/belge/liste?klasor=1AltKlasor0000001`, { headers: h })).status, 200);
  const google = sinyaller.filter((x) => /googleapis\.com/.test(x.adres));
  assert.ok(google.length >= 2);
  assert.deepEqual(google.filter((x) => !x.sinyal).map((x) => x.adres), [], "every call to Google carries a time limit");
  await a.kapat();
});

// R-16 (the backup folder) is tested with the backup routes: yedekYollari.test.mjs

// ---------- R-17 / R-18 ----------

test("R-17: oturum ve yönetim olayları günlüğe tek satır JSON olarak yazılır; kod, anahtar ve gövde yazılmaz", async () => {
  const satirlar = [];
  const eskiLog = console.log;
  console.log = (...x) => satirlar.push(x.join(" "));
  try {
    const g = await girisKur();
    const c = await g.girisYap();
    await g.iste(c, "/aktarici/oturum/cikis", { method: "POST", redirect: "manual" });
    g.kim.deger = "yabanci@example.test";
    await g.don(await g.basla());
    const olaylar = satirlar.map((s) => { try { return JSON.parse(s); } catch { return null; } }).filter((x) => x?.olay);
    assert.deepEqual(olaylar.map((o) => o.olay), ["giris", "cikis", "giris_red"]);
    assert.deepEqual(olaylar.map((o) => o.kisi), ["ayse@example.test", "ayse@example.test", "yabanci@example.test"]);
    assert.equal(satirlar.join("\n").includes("code=k"), false);
    assert.equal(satirlar.join("\n").includes("yenileme-r"), false);
  } finally {
    console.log = eskiLog;
  }
});

test("R-18: KCD_ADRES verilmişse https olmalı (yerel geliştirme adresi hariç); aksi halde hizmet açılmaz", async () => {
  const { adresDenetle } = await import("./aktarici.mjs");
  assert.equal(adresDenetle(undefined).ok, true);
  assert.equal(adresDenetle("https://kcd-hukuk.example.run.app").ok, true);
  assert.equal(adresDenetle("http://localhost:8787").ok, true);
  assert.equal(adresDenetle("http://127.0.0.1:8787/").ok, true);
  for (const kotu of ["http://kcd.example.com", "kcd.example.com", "ftp://x", "http://localhost.evil.com"]) assert.equal(adresDenetle(kotu).ok, false, kotu);
});

// ---------- R-19 a store that cannot be read is never overwritten ----------

/** Secret Manager with one secret. `durum.okuma` = the status of a read; `yazilan` = new versions; `yokEdilen` = destroyed ones. */
function kasaSahte(icerik) {
  const durum = { okuma: 200, yazma: 200, icerik, yazilan: [], yokEdilen: [] };
  const getir = async (adres, init = {}) => {
    const s = String(adres);
    if (s.includes("service-accounts/default/token")) return new Response(JSON.stringify({ access_token: "T" }));
    if (s.endsWith("/project/project-id")) return new Response("proje");
    if (s.includes("/versions/latest:access")) {
      if (durum.okuma === "kopuk") throw new Error("ECONNRESET");
      if (durum.okuma !== 200) return new Response("{}", { status: durum.okuma });
      return new Response(JSON.stringify({ payload: { data: Buffer.from(durum.icerik).toString("base64") } }));
    }
    if (s.includes(":addVersion")) {
      if (durum.yazma !== 200) return new Response("{}", { status: durum.yazma });
      durum.icerik = Buffer.from(JSON.parse(init.body).payload.data, "base64").toString("utf8");
      durum.yazilan.push(durum.icerik);
      return new Response(JSON.stringify({ name: "projects/p/secrets/s/versions/2" }));
    }
    if (s.includes(":destroy")) {
      durum.yokEdilen.push(s);
      return new Response("{}");
    }
    return new Response(JSON.stringify({ versions: [{ name: "projects/p/secrets/s/versions/1" }, { name: "projects/p/secrets/s/versions/2" }] }));
  };
  return { durum, getir };
}
const IKI_ANAHTAR = JSON.stringify({ ofis: { anahtarlar: [{ id: "o1", ad: "", saglayici: "anthropic", anahtar: "sk-ant-ofis-000000000000-OFIS", model: "" }] }, "ayse@example.test": { anahtarlar: [{ id: "a1", ad: "", saglayici: "anthropic", anahtar: "sk-ant-ayse-000000000000-AYSE", model: "" }] } });
const YENI_KAYIT = { saglayici: "anthropic", anahtar: "sk-ant-burak-00000000000-BURAK", model: "", tarih: "2026-11-26" };

test("R-19: anahtar kasası okunamıyorsa hiçbir değişiklik yazılmaz ve eski sürüm yok edilmez", async () => {
  const { anahtarDeposu } = await import("./aktarici.mjs");
  const durumlar = [[503, IKI_ANAHTAR], [403, IKI_ANAHTAR], [429, IKI_ANAHTAR], ["kopuk", IKI_ANAHTAR], [200, "{yarim"], [200, "[1,2]"], [200, "null"]];
  for (const [okuma, icerik] of durumlar) {
    const k = kasaSahte(icerik);
    k.durum.okuma = okuma;
    const d = anahtarDeposu({ gizliAd: "kasa", getir: k.getir });
    const ne = `${okuma} ${icerik.slice(0, 8)}`;
    for (const is of [() => d.ekle("burak@example.test", YENI_KAYIT), () => d.koy("burak@example.test", YENI_KAYIT), () => d.modelSec("ofis", "m", "o1"), () => d.sil("ofis", "o1"), () => d.sil("ofis")]) {
      await assert.rejects(is(), (e) => e.kod === "anahtar_kasasi", ne);
    }
    assert.deepEqual([k.durum.yazilan.length, k.durum.yokEdilen.length], [0, 0], ne);
    // reading for use stays quiet: no key is found, nothing breaks
    assert.equal(await d.al("ofis"), null, ne);
    assert.equal(await d.ozet("ofis"), null, ne);
  }
});

test("R-19: okuma bir kez aksarsa sonraki değişiklik bütün anahtarları korur; yazılamazsa kasa hatası döner", async () => {
  const { anahtarDeposu } = await import("./aktarici.mjs");
  const k = kasaSahte(IKI_ANAHTAR);
  k.durum.okuma = 503;
  const d = anahtarDeposu({ gizliAd: "kasa", getir: k.getir });
  await assert.rejects(d.ekle("burak@example.test", YENI_KAYIT));
  k.durum.okuma = 200;
  await d.ekle("burak@example.test", YENI_KAYIT);
  assert.deepEqual(Object.keys(JSON.parse(k.durum.icerik)).sort(), ["ayse@example.test", "burak@example.test", "ofis"]);
  k.durum.yazma = 500;
  await assert.rejects(d.sil("ofis", "o1"), (e) => e.kod === "anahtar_kasasi");
  assert.equal((await d.al("ofis")).id, "o1");
});

test("R-19: kasa okunamıyorsa liste bunu söyler ve yöneticilik kaybolmaz; kaydetme 503 anahtar_kasasi döner", async () => {
  const k = kasaSahte(IKI_ANAHTAR);
  k.durum.okuma = 503;
  const a = await kur({ istemciId: "i", istemciSirri: "s", yoneticiler: ["sahip@example.test"] }, null, k.getir, { anahtarGizlisi: "kasa" });
  const basliklar = { ...cerez("sahip@example.test"), origin: ORIGIN, "content-type": "application/json" };
  const liste = await fetch(`${a.taban}/aktarici/anahtar`, { headers: basliklar });
  // the answer still says who is a yönetici (the screens decide their cards by it), and that the store could not be read
  const g = await liste.json();
  assert.deepEqual([liste.status, g.yonetici, g.kasaOkunamadi, g.ofisListe], [200, true, true, []]);
  const koy = await fetch(`${a.taban}/aktarici/anahtar?kapsam=ofis`, { method: "PUT", headers: basliklar, body: JSON.stringify({ anahtar: "sk-ant-yeni-0000000000000000000", ekle: true }) });
  assert.deepEqual([koy.status, (await koy.json()).kod], [503, "anahtar_kasasi"]);
  assert.equal(k.durum.yazilan.length, 0);
  await a.kapat();
});

test("17-S-06: a member adds the optional heading MÜVEKKİLİN SIFATI as a new last column of a dava file table in the ordinary write; a second write with the stale expectation is a conflict", async () => {
  const { beklenenOzeti } = await import("./aktarici.mjs");
  const DAVALAR = [["KCD NO", "KONU", "ÜCRET"], ["D-0001", "Alacak", "125"], ["D-0002", "Kira", ""], ["D-0003", "Tahliye", "7"]];
  const o = await ofisli(async () => new Response("{}"), [[1, "DAVALAR", DAVALAR]], "dosya1");
  const a = await kur({ istemciId: "i", istemciSirri: "s", baglanti: "bag", tablolar: ["bag", "dosya1"], yoneticiler: ["sahip@example.test"] }, null, o.getir);
  const gonder = (yol, govde) => fetch(`${a.taban}/aktarici/db/tablo/${yol}`, { method: "POST", headers: { ...cerez("uye@example.test"), origin: ORIGIN, "content-type": "application/json" }, body: JSON.stringify(govde) });
  const oku = async () => (await (await gonder("oku", { ortam: "canli", dosya: "dosya1", araliklar: ["'DAVALAR'!A1:F10"] })).json()).degerler[0];
  const once = await oku();
  // what the page reads right before the write: the heading cell of the new column and the record's cell
  const okunan = [["'DAVALAR'!D1:D1"], ["'DAVALAR'!D3:D3"]].flat();
  const gorulen = (await Promise.all(okunan.map(async (r) => (await (await gonder("oku", { ortam: "canli", dosya: "dosya1", araliklar: [r] })).json()).degerler[0])));
  const beklenen = { r: okunan, h: beklenenOzeti(gorulen) };
  // the page first grows the tab by one column, exactly as src/veri/izgara.ts does
  const buyut = await gonder("duzenle", { ortam: "canli", dosya: "dosya1", istekler: [{ appendDimension: { sheetId: 1, dimension: "COLUMNS", length: 1 } }] });
  assert.equal(buyut.status, 200);
  const yazimlar = [{ aralik: "'DAVALAR'!D1", degerler: [["MÜVEKKİLİN SIFATI"]] }, { aralik: "'DAVALAR'!D3", degerler: [["Davacı"]] }];
  const y = await gonder("yaz", { ortam: "canli", dosya: "dosya1", yazimlar, beklenen });
  assert.deepEqual([y.status], [200]);
  const sonra = await oku();
  assert.deepEqual(sonra[0], ["KCD NO", "KONU", "ÜCRET", "MÜVEKKİLİN SIFATI"]);
  assert.deepEqual(sonra[2], ["D-0002", "Kira", "", "Davacı"]);
  assert.deepEqual(sonra[1], once[1]);
  assert.deepEqual(sonra[3], once[3]);
  // the same write again with what was read before the first one: someone wrote in between, so it is refused and nothing changes
  const ikinci = await gonder("yaz", { ortam: "canli", dosya: "dosya1", yazimlar, beklenen });
  assert.deepEqual([ikinci.status, (await ikinci.json()).kod], [409, "cakisma"]);
  assert.deepEqual(await oku(), sonra);
  await a.kapat();
});
