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

// ---- 17-S-03: the severance ceiling is proposed from the published list, with the exact quoted line (sample texts are made up in this shape) ----

const KIDEM_METNI = `Kıdem Tazminatı Tavanı (TL)
01.01.2025 - 30.06.2025   40.000,00
01.07.2025 - 31.12.2025   41.500,50
01.01.2026 - 30.06.2026   43.000,00 TL
01.07.2026 - 31.12.2026   44.250,25`;

test("17-S-03: the severance ceiling reader proposes each recent period with the quoted line, as a row of the dated table; nothing else", async () => {
  const { kidemOnerileri } = await import("./hesapDayanaklari.mjs");
  const adres = "https://example.gov.tr/kidem.pdf";
  const satirlar = kidemOnerileri(KIDEM_METNI, adres, 2026);
  // this year and last year's periods: the older history is already in the table
  assert.deepEqual(satirlar.map((s) => [s.tablo, s.satir.a, s.satir.b]), [
    ["kidem-tavani", "2025-01-01 – 2025-06-30", 40000],
    ["kidem-tavani", "2025-07-01 – 2025-12-31", 41500.5],
    ["kidem-tavani", "2026-01-01 – 2026-06-30", 43000],
    ["kidem-tavani", "2026-07-01 – 2026-12-31", 44250.25],
  ]);
  assert.deepEqual(satirlar[2], { tablo: "kidem-tavani", satir: { a: "2026-01-01 – 2026-06-30", b: 43000 }, kaynakMetni: "01.01.2026 - 30.06.2026 43.000,00 TL", kaynakAdresi: adres });
  assert.ok(satirlar.every((s) => typeof s.satir.a === "string" && typeof s.satir.b === "number" && KIDEM_METNI.replace(/\s+/g, " ").includes(s.kaynakMetni)));
  // only the years asked for
  assert.deepEqual(kidemOnerileri(KIDEM_METNI, adres, 2027).map((s) => s.satir.a), ["2026-01-01 – 2026-06-30", "2026-07-01 – 2026-12-31"]);
});

test("17-S-03: the severance ceiling reader withholds everything it is not sure of (wrong document, impossible dates, a period twice with two amounts, overlap, no amount)", async () => {
  const { kidemOnerileri } = await import("./hesapDayanaklari.mjs");
  const oku = (metin) => kidemOnerileri(metin, "https://example.gov.tr/k.pdf", 2026);
  assert.deepEqual(oku(""), []);
  assert.deepEqual(oku("01.01.2026 - 30.06.2026 43.000,00"), [], "a text that does not speak of the severance ceiling is not read");
  assert.deepEqual(oku("Kıdem tazminatı tavanı\n31.02.2026 - 30.06.2026 43.000,00"), [], "a day that does not exist");
  assert.deepEqual(oku("Kıdem tazminatı tavanı\n30.06.2026 - 01.01.2026 43.000,00"), [], "an end before its start");
  assert.deepEqual(oku("Kıdem tazminatı tavanı\n01.01.2026 - 30.06.2026 43.000,00\n01.01.2026 - 30.06.2026 43.500,00"), [], "the same period with two amounts");
  assert.deepEqual(oku("Kıdem tazminatı tavanı\n01.01.2026 - 30.06.2026 43.000,00\n01.06.2026 - 31.12.2026 44.000,00"), [], "periods that overlap");
  assert.deepEqual(oku("Kıdem tazminatı tavanı\n01.01.2026 - 30.06.2026 yaklaşık 43 bin"), [], "no amount in the figure's form");
  assert.deepEqual(oku("Kıdem tazminatı tavanı\n01.01.2026 - 30.06.2026 0,00"), [], "an amount of nothing");
  // the same period twice with the same amount is one proposal
  assert.equal(oku("Kıdem tazminatı tavanı\n01.01.2026 - 30.06.2026 43.000,00\n01.01.2026 - 30.06.2026 43.000,00").length, 1);
});

test("17-S-03: the proposals of a source are read from its PDF text on request; an unknown source, a bad download or a source with no reader gives none", async () => {
  const { metindenOneriler, DAYANAKLAR } = await import("./hesapDayanaklari.mjs");
  const { deflateSync } = await import("node:zlib");
  const kidem = DAYANAKLAR.find((d) => d.tablo === "belge-kidem-2026");
  const akis = deflateSync(Buffer.from("BT\n" + KIDEM_METNI.split("\n").map((x) => "<" + Buffer.from(x, "utf16le").swap16().toString("hex") + "> Tj\n").join("") + "ET\n", "latin1"));
  const pdf = Buffer.concat([Buffer.from("%PDF-1.7\n1 0 obj\n<< /Filter /FlateDecode >>\nstream\n"), akis, Buffer.from("\nendstream\nendobj\n%%EOF")]);
  const gidenler = [];
  const getir = async (url, init) => { gidenler.push([url, init?.redirect]); return url === kidem.adres ? new Response(pdf, { headers: { "content-type": "application/pdf" } }) : new Response("", { status: 404 }); };
  const r = await metindenOneriler("belge-kidem-2026", getir, 2026);
  assert.equal(r.ok, true);
  assert.deepEqual(r.satirlar.map((s) => s.satir.b), [40000, 41500.5, 43000, 44250.25]);
  assert.ok(r.satirlar.every((s) => s.kaynakAdresi === kidem.adres));
  // only the stored address is asked, and a redirect is never followed
  assert.deepEqual(gidenler, [[kidem.adres, "error"]]);
  // unknown source: refused, nothing asked
  assert.deepEqual(await metindenOneriler("belge-yok", getir, 2026), { ok: false, kod: "kaynak_yok" });
  assert.equal(gidenler.length, 1);
  // a source that exists but has no reader (yet): no rows, and the page is not even fetched
  assert.deepEqual(await metindenOneriler("belge-damga-2026", getir, 2026), { ok: true, satirlar: [] }); // 19-S-07: bilirkişi now has a reader; damga has none (replaces the source named here)
  assert.equal(gidenler.length, 1);
  // a bad download is an error, not an empty answer
  assert.deepEqual(await metindenOneriler("belge-kidem-2026", async () => new Response("not a PDF", { headers: { "content-type": "application/pdf" } }), 2026), { ok: false, kod: "ulasilamadi" });
});
