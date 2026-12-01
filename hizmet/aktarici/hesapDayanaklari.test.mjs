import assert from "node:assert/strict";
import test from "node:test";
import { hesapDayanaklariniKontrol } from "./hesapDayanaklari.mjs";

test("a PDF change waits for review; a bad download preserves the previous accepted version", async () => {
  const doc = {tablo:"kanun-test",ad:"Örnek kanun",adres:"https://example.gov.tr/law.pdf",gruplar:["Ceza"]};
  const scan = async (previous, response) => (await hesapDayanaklariniKontrol(previous, async url =>
    url === doc.adres ? response : new Response("",{status:404}), 2026, [doc]))[doc.tablo];
  const pdf = data => new Response("%PDF-1.7\n"+data+"\n%%EOF",{headers:{"content-type":"application/pdf","etag":data}});
  const first = await scan({},pdf("a"));
  assert.equal(first.hata,false);
  assert.equal(first.kabul,"");
  const old = {[doc.tablo]:{...first,kabul:first.pasaj}};
  const same = await scan(old,new Response(null,{status:304}));
  assert.equal(same.pasaj,same.kabul);
  const changed = await scan(old,pdf("b"));
  assert.notEqual(changed.pasaj,changed.kabul);
  const broken = await scan(old,new Response("not a PDF",{headers:{"content-type":"application/pdf"}}));
  assert.equal(broken.hata,true);
  assert.equal(broken.surum,first.surum);
});

const TARIFE = (yil, ust = "1.500.000", disi = "1.000.000") => `${yil} Yılı Gelir Vergisi Tarifesi
Ücret gelirleri
190.000 TL'ye kadar %15
400.000 TL'nin 190.000 TL'si için 28.500 TL, fazlası %20
${ust} TL'nin 400.000 TL'si için 70.500 TL, fazlası %27
5.300.000 TL'nin 1.500.000 TL'si için 400.500 TL, fazlası %35
5.300.000 TL'den fazlası %40
Ücret dışı gelirler
190.000 TL'ye kadar %15
400.000 TL'nin 190.000 TL'si için 28.500 TL, fazlası %20
${disi} TL'nin 400.000 TL'si için 70.500 TL, fazlası %27
5.300.000 TL'nin 1.000.000 TL'si için 232.500 TL, fazlası %35
5.300.000 TL'den fazlası %40`;

test("a tariff text of any year is accepted by its structure and dated 1 January of that year", async () => {
  const { gibTarifeOnerileri } = await import("./hesapDayanaklari.mjs");
  const doc = (yil, metin) => ({ tablo: "gib-tarife-" + yil, hata: false, surum: "any-fingerprint-" + yil, adres: "https://cdn.gib.gov.tr", metin });
  const rows = gibTarifeOnerileri(doc(2027, TARIFE(2027)));
  assert.equal(rows.length, 18);
  assert.ok(rows.every(r => r.a === "2027-01-01"));
  assert.deepEqual(rows.filter(r => r.alan === "3. dilim üst sınırı").map(r => [r.tablo, r.b]), [["gelir-vergisi", 1500000], ["gelir-vergisi-ucret-disi", 1000000]]);
  assert.deepEqual(rows.filter(r => r.tablo === "gelir-vergisi" && r.alan.endsWith("oranı")).map(r => r.b), [15, 20, 27, 35, 40]);
  // the year in the heading must be the year of the source, so a 2026 text under the 2027 key is not taken
  assert.deepEqual(gibTarifeOnerileri(doc(2027, TARIFE(2026))), []);
});

test("a malformed or unreadable tariff yields no suggestion", async () => {
  const { gibTarifeOnerileri } = await import("./hesapDayanaklari.mjs");
  const doc = (metin, ek = {}) => ({ tablo: "gib-tarife-2027", hata: false, surum: "x", adres: "https://cdn.gib.gov.tr", metin, ...ek });
  assert.deepEqual(gibTarifeOnerileri(doc(TARIFE(2027, "300.000"))), [], "brackets must ascend");
  assert.deepEqual(gibTarifeOnerileri(doc(TARIFE(2027).replace("%40", "%140"))), [], "a rate above 100 is not a rate");
  assert.deepEqual(gibTarifeOnerileri(doc(TARIFE(2027).replace(/^2027 Yılı Gelir Vergisi Tarifesi\n/, ""))), [], "no year in a heading");
  assert.deepEqual(gibTarifeOnerileri(doc("Ücret gelirleri 190.000 TL %15")), []);
  assert.deepEqual(gibTarifeOnerileri(doc(undefined)), []);
  assert.deepEqual(gibTarifeOnerileri(doc(TARIFE(2027), { hata: true })), []);
  assert.deepEqual(gibTarifeOnerileri(null), []);
});

test("the source list follows the year of today: this year and the next", async () => {
  const gelen = [];
  await hesapDayanaklariniKontrol({}, async url => { gelen.push(url); return new Response("", { status: 404 }); }, 2027, []);
  assert.ok(gelen.some(u => u.endsWith("gelir-vergisi-tarifesi-2027.pdf")));
  assert.ok(gelen.some(u => u.endsWith("gelir-vergisi-tarifesi-2028.pdf")));
});

test("the tariff text is read from a small PDF's text streams and gives proposals for the year", async () => {
  const { gibTarifeOnerileri } = await import("./hesapDayanaklari.mjs");
  const { deflateSync } = await import("node:zlib");
  const satirlar = ["2027 Gelir Vergisi Tarifesi", "Ücret gelirleri", "190.000 TL'ye kadar %15", "400.000 TL'nin 190.000 TL'si için 28.500 TL, fazlası %20", "1.500.000 TL'nin 400.000 TL'si için 70.500 TL, fazlası %27", "5.300.000 TL'nin 1.500.000 TL'si için 400.500 TL, fazlası %35", "5.300.000 TL'den fazlası %40", "Ücret dışı gelirler", "190.000 TL'ye kadar %15", "400.000 TL'nin 190.000 TL'si için 28.500 TL, fazlası %20", "1.000.000 TL'nin 400.000 TL'si için 70.500 TL, fazlası %27", "5.300.000 TL'nin 1.000.000 TL'si için 232.500 TL, fazlası %35", "5.300.000 TL'den fazlası %40"];
  // two-byte glyph codes written as hex strings (UTF-16BE), as many Turkish PDFs do
  const akis = deflateSync(Buffer.from("BT\n" + satirlar.map(x => "<" + Buffer.from(x, "utf16le").swap16().toString("hex") + "> Tj\n").join("") + "ET\n", "latin1"));
  const pdf = Buffer.concat([Buffer.from("%PDF-1.7\n1 0 obj\n<< /Filter /FlateDecode >>\nstream\n"), akis, Buffer.from("\nendstream\nendobj\n%%EOF")]);
  const adres = "https://cdn.gib.gov.tr/api/gibportal-file/file/getFileResources?objectKey=" + encodeURIComponent("arsiv/yardim-kaynaklar/yararli-bilgiler/gelir-vergisi-tarifeleri/gelir-vergisi-tarifesi-2027.pdf");
  const sonuc = await hesapDayanaklariniKontrol({}, async url => url === adres ? new Response(pdf, { headers: { "content-type": "application/pdf" } }) : new Response("", { status: 404 }), 2027, []);
  const doc = sonuc["gib-tarife-2027"];
  assert.equal(doc.hata, false);
  assert.equal(gibTarifeOnerileri(doc).length, 18);
  assert.equal(sonuc["gib-tarife-2028"].hata, true);
});
