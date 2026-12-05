// node --test hizmet/aktarici/pdfYap.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { inflateSync } from "node:zlib";
import { aktariciKur, oturumImzala } from "./aktarici.mjs";
import { PDF_HARF_AZAMI, pdfSatirlariOku, pdfYap } from "./pdfYap.mjs";

const satir = (metin, ek = {}) => ({ parcalar: [{ metin }], hiza: "both", kalin: false, sol: 0, asili: 0, once: 0, sonra: 6, no: "", birlikte: false, ...ek });

/** The objects of a PDF by number, its streams opened. */
function nesneler(pdf) {
  const ham = pdf.toString("latin1");
  const cikti = new Map();
  for (const m of ham.matchAll(/\n(\d+) 0 obj\n/g)) {
    const bas = m.index + m[0].length;
    const akis = /^<< \/Length (\d+) \/Filter \/FlateDecode[^>]*>>\nstream\n/.exec(ham.slice(bas, bas + 200));
    if (akis) cikti.set(Number(m[1]), { akis: inflateSync(pdf.subarray(bas + akis[0].length, bas + akis[0].length + Number(akis[1]))) });
    else cikti.set(Number(m[1]), { sozluk: ham.slice(bas, ham.indexOf("\nendobj", bas)) });
  }
  return cikti;
}

/** The text of each page, read the way a viewer reads it: every glyph through its font's own letter table. */
function sayfaMetinleri(pdf) {
  const n = nesneler(pdf);
  const sayfalar = [...n.values()].filter((x) => /\/Type \/Page\b/.test(x.sozluk ?? ""));
  return sayfalar.map((s) => {
    const fontlar = new Map();
    for (const m of s.sozluk.matchAll(/\/(F\d+) (\d+) 0 R/g)) {
      const harita = new Map();
      const toUnicode = Number(/\/ToUnicode (\d+) 0 R/.exec(n.get(Number(m[2])).sozluk)[1]);
      for (const b of n.get(toUnicode).akis.toString("latin1").matchAll(/<([0-9A-F]{4})> <([0-9A-F]+)>/g)) harita.set(b[1], Buffer.from(b[2], "hex").swap16().toString("utf16le"));
      fontlar.set(m[1], harita);
    }
    const icerik = n.get(Number(/\/Contents (\d+) 0 R/.exec(s.sozluk)[1])).akis.toString("latin1");
    const parcalar = [...icerik.matchAll(/BT \/(F\d+) [\d.]+ Tf ([\d.-]+) ([\d.-]+) Td <([0-9A-F]*)> Tj ET/g)].map((m) => ({ x: Number(m[2]), y: Number(m[3]), metin: m[4].match(/.{4}/g)?.map((g) => fontlar.get(m[1]).get(g)).join("") ?? "" }));
    const satirlar = new Map();
    for (const p of parcalar) satirlar.set(p.y, [...(satirlar.get(p.y) ?? []), p]);
    return [...satirlar].sort((a, b) => b[0] - a[0]).map(([, l]) => l.sort((a, b) => a.x - b.x).map((p) => p.metin).join("").trimEnd());
  });
}

test("the Turkish letters of a paper come back out of the file as they went in, spaces included", () => {
  const metin = "Şişli’de ığdır çöğür ÜĞİŞÇÖ: ₺1.000,00 — “tırnak” … § hâkim";
  const [sayfa] = sayfaMetinleri(pdfYap([satir(metin, { hiza: "left" })]));
  assert.deepEqual(sayfa, [metin, "1 / 1"]);
});

test("bold, italic and underlined runs, a list number and a tab keep every word", () => {
  const s = { ...satir(""), hiza: "left", parcalar: [{ metin: "kalın ", k: true }, { metin: "eğik ", i: true }, { metin: "çizili", a: true }] };
  const [sayfa] = sayfaMetinleri(pdfYap([s, satir("madde", { no: "12.", sol: 1, asili: 0.6 }), satir("DAVACI\t: Deneme", { hiza: "left" })]));
  assert.deepEqual(sayfa.slice(0, 3), ["kalın eğik çizili", "12. madde", "DAVACI : Deneme"]);
});

test("a long paper runs over pages, each numbered; no word is lost or doubled", () => {
  const soz = Array.from({ length: 4000 }, (_, i) => `söz${i}`);
  const parcalar = Array.from({ length: 40 }, (_, i) => satir(soz.slice(i * 100, i * 100 + 100).join(" ")));
  const sayfalar = sayfaMetinleri(pdfYap(parcalar));
  assert.ok(sayfalar.length > 3);
  sayfalar.forEach((s, i) => assert.equal(s.at(-1), `${i + 1} / ${sayfalar.length}`));
  assert.deepEqual(sayfalar.flatMap((s) => s.slice(0, -1)).join(" ").split(/ +/), soz);
});

test("a word longer than a line is cut across lines, not lost", () => {
  const uzun = "a".repeat(400);
  const [sayfa] = sayfaMetinleri(pdfYap([satir(uzun, { sol: 9, asili: 3 })]));
  assert.equal(sayfa.slice(0, -1).join(""), uzun);
});

test("05.12.2026: a line may be larger, spaced, coloured, ruled or boxed, as the office's report is; plain papers are unchanged", () => {
  const ham = (pdf) => [...nesneler(pdf).values()].filter((x) => x.akis).map((x) => x.akis.toString("latin1")).join("\n");
  const duz = ham(pdfYap([satir("Sade satır")]));
  assert.equal(/ rg\b| RG\b| re f\b| Tc\b/.test(duz), false);
  const pdf = pdfYap(pdfSatirlariOku([satir("KOLAN", { boy: 20, ton: "gri", aralik: 1, cizgi: true }), satir("Sıradaki önemli tarih", { zemin: true, ton: "vurgu", boy: 8 })]));
  const c = ham(pdf);
  assert.match(c, / 20 Tf /);
  assert.match(c, / 8 Tf /);
  assert.match(c, /1 Tc/);
  assert.match(c, / rg\b/);
  assert.match(c, / re f\b/);
  assert.match(c, / RG\b/);
  assert.deepEqual(sayfaMetinleri(pdf)[0].filter((x) => /KOLAN|tarih/.test(x)), ["KOLAN", "Sıradaki önemli tarih"]);
  const [asiri] = pdfSatirlariOku([satir("x", { boy: 500, ton: "kirmizi", aralik: 90, cizgi: "evet" })]);
  assert.deepEqual([asiri.boy, asiri.ton, asiri.aralik, asiri.cizgi, asiri.zemin], [24, undefined, 3, undefined, undefined]);
});

test("the table at the end points at every object", () => {
  const ham = pdfYap([satir("deneme")]).toString("latin1");
  const basla = Number(/startxref\n(\d+)\n%%EOF\n$/.exec(ham)[1]);
  assert.ok(ham.slice(basla).startsWith("xref\n0 "));
  const yerler = [...ham.slice(basla).matchAll(/(\d{10}) 00000 n /g)].map((m) => Number(m[1]));
  yerler.forEach((y, i) => assert.ok(ham.slice(y).startsWith(`${i + 1} 0 obj\n`), `nesne ${i + 1}`));
});

test("a letter the fonts do not have refuses the whole file and is named; harmless stand-ins are written", () => {
  assert.throws(() => pdfYap([satir("Davacı Ивано ve 张伟")]), (e) => e.kod === "pdf_harf" && e.harfler.includes("И") && e.harfler.includes("张"));
  const [sayfa] = sayfaMetinleri(pdfYap([satir("☐ evet ☒ hayır → a\u200bb\u00ad", { hiza: "left" })]));
  assert.equal(sayfa[0], "[ ] evet [x] hayır -> ab");
});

test("a request that is not a paper is turned away; wild measures are held within the sheet", () => {
  for (const x of [null, {}, [], [1], [{ parcalar: "a" }], [{ parcalar: [{ metin: 3 }] }], [satir("a".repeat(PDF_HARF_AZAMI + 1))]]) assert.equal(pdfSatirlariOku(x), null);
  const [s] = pdfSatirlariOku([{ parcalar: [{ metin: "x", k: "evet" }], hiza: "yukari", sol: 1e9, asili: -4, once: "a", sonra: Infinity, no: "123456789" }]);
  assert.deepEqual(s, { parcalar: [{ metin: "x", k: false, i: false, a: false }], hiza: "left", kalin: false, sol: 9, asili: 0, once: 0, sonra: 72, no: "", birlikte: false });
});

test("the page asks the server for the PDF: signed-in members only, by POST, nothing leaves the server", async () => {
  const SIR = "deneme-sirri";
  const veri = mkdtempSync(join(tmpdir(), "aktarici-pdf-"));
  writeFileSync(join(veri, "ayar.json"), JSON.stringify({ oturumSirri: SIR, dbCanli: true, istemciId: "i", istemciSirri: "s" }));
  let disari = 0;
  const { sunucu } = aktariciKur({ veri, sayfa: join(veri, "yok.html"), port: 0, getir: async () => (disari++, new Response("{}")) });
  await new Promise((r) => sunucu.listen(0, "127.0.0.1", r));
  const taban = `http://127.0.0.1:${sunucu.address().port}`;
  const ist = (govde, { yontem = "POST", giris = true } = {}) => fetch(`${taban}/aktarici/belge/pdf`, { method: yontem, headers: { origin: "http://localhost:0", "content-type": "application/json", ...(giris ? { cookie: `kcd_o=${oturumImzala(SIR, "uye@example.test", Date.now() + 60_000)}` } : {}) }, ...(yontem === "POST" ? { body: govde } : {}) });
  try {
    const iyi = JSON.stringify({ satirlar: [satir("Deneme yazısı")] });
    assert.equal((await ist(iyi, { giris: false })).status, 401);
    assert.equal((await ist(iyi, { yontem: "GET" })).status, 405);
    assert.equal((await ist("{")).status, 400);
    assert.equal((await ist(JSON.stringify({ satirlar: [] }))).status, 400);
    const harf = await ist(JSON.stringify({ satirlar: [satir("张")] }));
    assert.equal(harf.status, 422);
    assert.deepEqual(await harf.json(), { kod: "pdf_harf", harfler: "张" });
    const y = await ist(iyi);
    assert.equal(y.status, 200);
    assert.equal(y.headers.get("content-type"), "application/pdf");
    assert.equal(Buffer.from(await y.arrayBuffer()).toString("latin1", 0, 8), "%PDF-1.7");
    assert.equal(disari, 0);
  } finally {
    await new Promise((r) => sunucu.close(r));
  }
});
