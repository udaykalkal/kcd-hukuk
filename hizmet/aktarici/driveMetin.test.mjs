// 2.22.4: a document longer than the reading limit keeps its beginning AND its end (a ruling stands at the end); what is missing is the middle.
import test from "node:test";
import assert from "node:assert/strict";
import { deflateRawSync } from "node:zlib";
import { docxMetni, METIN_SINIRI, metinSinirla } from "./drive.mjs";

test("a very long document keeps its beginning and its end; the cut is in the middle and is marked", () => {
  const metin = `BAŞLANGIÇ ${"a".repeat(METIN_SINIRI)} ORTA ${"b".repeat(METIN_SINIRI)} HÜKÜM: davanın reddine.`;
  const k = metinSinirla(metin);
  assert.ok(k.length <= METIN_SINIRI);
  assert.ok(k.startsWith("BAŞLANGIÇ"));
  assert.ok(k.endsWith("HÜKÜM: davanın reddine."));
  assert.ok(k.includes("ortasındaki bölüm okunmadı"));
  assert.equal(k.includes(" ORTA "), false);
});

test("a document within the limit is untouched", () => {
  assert.equal(metinSinirla("kısa"), "kısa");
  assert.equal(metinSinirla("x".repeat(METIN_SINIRI)).length, METIN_SINIRI);
});

/** A made-up Word file: a zip of the given parts, each deflated. */
function docxYap(parcalar) {
  const yerel = [], merkez = [];
  let ofset = 0;
  for (const [adMetni, icerik] of Object.entries(parcalar)) {
    const ad = Buffer.from(adMetni, "utf8"), ham = Buffer.from(icerik, "utf8"), sik = deflateRawSync(ham);
    const l = Buffer.alloc(30);
    l.writeUInt32LE(0x04034b50, 0); l.writeUInt16LE(8, 8); l.writeUInt32LE(sik.length, 18); l.writeUInt32LE(ham.length, 22); l.writeUInt16LE(ad.length, 26);
    const m = Buffer.alloc(46);
    m.writeUInt32LE(0x02014b50, 0); m.writeUInt16LE(8, 10); m.writeUInt32LE(sik.length, 20); m.writeUInt32LE(ham.length, 24); m.writeUInt16LE(ad.length, 28); m.writeUInt32LE(ofset, 42);
    yerel.push(l, ad, sik); merkez.push(m, ad);
    ofset += 30 + ad.length + sik.length;
  }
  const md = Buffer.concat(merkez), son = Buffer.alloc(22);
  son.writeUInt32LE(0x06054b50, 0); son.writeUInt16LE(merkez.length / 2, 8); son.writeUInt16LE(merkez.length / 2, 10); son.writeUInt32LE(md.length, 12); son.writeUInt32LE(ofset, 16);
  return Buffer.concat([...yerel, md, son]);
}
const belge = (govde) => `<w:document><w:body>${govde}</w:body></w:document>`;
const p = (ic, pPr = "") => `<w:p>${pPr}<w:r>${ic}</w:r></w:p>`;
const t = (m) => `<w:t xml:space="preserve">${m}</w:t>`;

test("a Word file is read here: paragraphs, tabs, line breaks and entities", () => {
  const x = belge(
    p(t("Birinci paragraf"), '<w:pPr><w:tabs><w:tab w:val="left" w:pos="720"/></w:tabs></w:pPr>') +
    p(`${t("DAVACI")}<w:tab/>${t(": Kurgu &amp; Örnek")}<w:br/>${t("Adres satırı")}`) +
    '<w:p><w:pPr><w:rPr><w:del w:id="1" w:author="x"/></w:rPr></w:pPr><w:r><w:t>Silinme işareti taşıyan paragraf</w:t></w:r></w:p>' +
    '<w:p><w:del w:id="2"><w:r><w:delText>silinmiş sözler</w:delText></w:r></w:del><w:r><w:t>kalan sözler</w:t></w:r></w:p>' +
    '<w:p><w:moveFrom w:id="3"><w:r><w:t>taşınan cümle</w:t></w:r></w:moveFrom></w:p><w:p><w:moveTo w:id="4"><w:r><w:t>taşınan cümle</w:t></w:r></w:moveTo></w:p>' +
    '<w:p><w:r><mc:AlternateContent><mc:Choice><w:txbxContent><w:p><w:r><w:t>Kutu yazısı</w:t></w:r></w:p></w:txbxContent></mc:Choice><mc:Fallback><w:pict><w:txbxContent><w:p><w:r><w:t>Kutu yazısı</w:t></w:r></w:p></w:txbxContent></w:pict></mc:Fallback></mc:AlternateContent></w:r></w:p>',
  );
  assert.equal(docxMetni(docxYap({ "word/document.xml": x })), "Birinci paragraf\nDAVACI\t: Kurgu & Örnek\nAdres satırı\nSilinme işareti taşıyan paragraf\nkalan sözler\ntaşınan cümle\nKutu yazısı");
});

test("footnotes of a Word file are read after its text", () => {
  const dip = '<w:footnotes><w:footnote w:type="separator"><w:p><w:r><w:separator/></w:r></w:p></w:footnote><w:footnote w:id="1"><w:p><w:r><w:t>Yargıtay uygulaması bu yöndedir.</w:t></w:r></w:p></w:footnote></w:footnotes>';
  assert.equal(docxMetni(docxYap({ "word/document.xml": belge(p(t("Metin"))), "word/footnotes.xml": dip })), "Metin\n\nDipnotlar:\nYargıtay uygulaması bu yöndedir.");
});

test("a Word file whose numbers Word itself draws is not read here (its numbering would be lost)", () => {
  assert.equal(docxMetni(docxYap({ "word/document.xml": belge(p(t("Madde"), '<w:pPr><w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr></w:pPr>')) })), "");
  const stil = '<w:styles><w:style w:type="paragraph" w:styleId="Normal"><w:name w:val="Normal"/></w:style><w:style w:type="paragraph" w:styleId="ListNumber"><w:pPr><w:numPr><w:numId w:val="2"/></w:numPr></w:pPr></w:style></w:styles>';
  assert.equal(docxMetni(docxYap({ "word/document.xml": belge(p(t("Madde"), '<w:pPr><w:pStyle w:val="ListNumber"/></w:pPr>')), "word/styles.xml": stil })), "");
  assert.equal(docxMetni(docxYap({ "word/document.xml": belge(p(t("Düz"), '<w:pPr><w:pStyle w:val="Normal"/></w:pPr>')), "word/styles.xml": stil })), "Düz");
  assert.equal(docxMetni(Buffer.from("PK bozuk")), "");
});
