import { describe, expect, it } from "vitest";
import { asilAlanlar, asilKopya } from "./asilKopya";
import { zipYap } from "./disaAktar";
import { zipAdlari, zipGirdisi } from "./uyapOku";

/** Publish 1.3 and 1.5: a copy of the original file with only the asked places changed. Everything here is made up. */
const b = (s: string) => new TextEncoder().encode(s);
const oku = async (z: Uint8Array, ad: string) => new TextDecoder().decode((await zipGirdisi(z, ad)) as Uint8Array);

const metin = "DAVACI\t: Eski Kişi\nKONU\t: Kira\nSon satır.\n";
const udf = zipYap([
  ["content.xml", b(`<?xml version="1.0" encoding="UTF-8" ?><template format_id="1.8" ><content><![CDATA[${metin}]]></content><properties><pageFormat leftMargin="70.875"/></properties><elements><paragraph Alignment="3"><content bold="true" startOffset="0" length="9" /><content startOffset="9" length="3" /><content italic="true" startOffset="12" length="7" /></paragraph><paragraph><content startOffset="19" length="12" /></paragraph><paragraph><content startOffset="31" length="11" /></paragraph></elements></template>`)],
  ["sign.sgn", b("imza")],
]);

const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
const belge = `<?xml version="1.0"?><w:document ${W}><w:body><w:p><w:pPr><w:jc w:val="both"/></w:pPr><w:commentRangeStart w:id="1"/><w:r><w:rPr><w:b/></w:rPr><w:t xml:space="preserve">Müvekkil: Eski </w:t></w:r><w:r><w:rPr><w:highlight w:val="yellow"/></w:rPr><w:t>Kişi &amp; Ortağı</w:t></w:r><w:commentRangeEnd w:id="1"/><w:r><w:commentReference w:id="1"/></w:r></w:p><w:p><w:del w:id="2" w:author="Eski Avukat"><w:r><w:delText>silinen</w:delText></w:r></w:del><w:ins w:id="3" w:author="Eski Avukat"><w:r><w:t>eklenen</w:t></w:r></w:ins><w:r><w:rPr><w:rPrChange w:id="4" w:author="x"><w:rPr/></w:rPrChange></w:rPr><w:t> kalan</w:t></w:r></w:p></w:body></w:document>`;
const docx = zipYap([
  ["[Content_Types].xml", b('<Types><Override PartName="/word/comments.xml" ContentType="c"/><Override PartName="/word/document.xml" ContentType="d"/></Types>')],
  ["word/_rels/document.xml.rels", b('<Relationships><Relationship Id="r1" Type="t" Target="comments.xml"/><Relationship Id="r2" Type="s" Target="styles.xml"/></Relationships>')],
  ["word/document.xml", b(belge)],
  ["word/comments.xml", b("<w:comments>Eski Kişi hakkında not</w:comments>")],
  ["docProps/core.xml", b('<cp:coreProperties><dc:creator>Eski Avukat</dc:creator><dc:title>Eski Kişi sözleşmesi</dc:title></cp:coreProperties>')],
  ["docProps/thumbnail.emf", b("Eski Kişi")],
]);

describe("asilKopya · UDF", () => {
  it("changes the words, keeps every format and the offsets, and leaves the signature out", async () => {
    const s = await asilKopya(udf, "udf", [{ eski: "Eski Kişi", yeni: "Yeni Müvekkil A.Ş." }]);
    if (!s.ok) throw new Error(s.neden);
    expect(s.sayilar).toEqual([1]);
    expect(zipAdlari(s.veri)).toEqual(["content.xml"]);
    const x = await oku(s.veri, "content.xml");
    const t = /CDATA\[([\s\S]*?)\]\]>/.exec(x)?.[1] ?? "";
    expect(t).toBe(metin.replace("Eski Kişi", "Yeni Müvekkil A.Ş."));
    expect(x).toContain('<pageFormat leftMargin="70.875"/>');
    const parca = [...x.matchAll(/<content([^>]*?)startOffset="(\d+)" length="(\d+)"/g)].map((m) => [m[1]?.trim(), t.slice(Number(m[2]), Number(m[2]) + Number(m[3]))]);
    expect(parca[0]).toEqual(['bold="true"', "DAVACI\t: "]);
    expect(parca.map((p) => p[1]).join("")).toBe(t);
  });
});

describe("asilKopya · Word", () => {
  it("fills across runs, accepts tracked changes, and drops comments, authors, title and preview", async () => {
    const s = await asilKopya(docx, "docx", [{ eski: "Eski Kişi & Ortağı", yeni: "Yeni <Müvekkil>" }]);
    if (!s.ok) throw new Error(`${s.neden} ${s.kalan?.join()}`);
    const adlar = zipAdlari(s.veri);
    expect(adlar).not.toContain("word/comments.xml");
    expect(adlar).not.toContain("docProps/thumbnail.emf");
    const x = await oku(s.veri, "word/document.xml");
    expect(x).toContain("Yeni &lt;Müvekkil&gt;");
    expect(x).toContain('<w:jc w:val="both"/>');
    expect(x).toContain("<w:b/>");
    expect(x).toContain("eklenen");
    expect(x).not.toMatch(/silinen|w:author|w:ins |w:del |rPrChange|comment|highlight/);
    expect(await oku(s.veri, "docProps/core.xml")).not.toContain("Eski");
    expect(await oku(s.veri, "word/_rels/document.xml.rels")).not.toContain("comments");
    expect(await oku(s.veri, "[Content_Types].xml")).not.toContain("comments");
  });

  it("refuses to hand over a copy in which an old value still stands", async () => {
    const kalan = zipYap([["word/document.xml", b(belge)], ["customXml/item1.xml", b("<a>Eski Kişi</a>")]]);
    expect(await asilKopya(kalan, "docx", [{ eski: "Eski Kişi", yeni: "Yeni" }])).toEqual({ ok: false, neden: "kalinti", kalan: ["Eski Kişi"] });
  });

  it("says so when the file cannot be read", async () => {
    expect(await asilKopya(b("zip değil"), "docx", [])).toEqual({ ok: false, neden: "okunamadi" });
  });
});

describe("asilAlanlar: the fields a model marks", () => {
  it("lists each {{field}} once, wherever runs split it, in Word and in UDF", async () => {
    const d = zipYap([["word/document.xml", b(`<w:document ${W}><w:body><w:p><w:r><w:t>Ad: {{Müvekkil </w:t></w:r><w:r><w:t>adı}} ve {{Tarih}}</w:t></w:r></w:p><w:p><w:r><w:t>{{Tarih}} {{Ücret:tutar}}</w:t></w:r></w:p></w:body></w:document>`)]]);
    expect(await asilAlanlar(d, "docx")).toEqual(["Müvekkil adı", "Tarih", "Ücret:tutar"]);
    const u = zipYap([["content.xml", b('<template><content><![CDATA[{{Adres}}\n]]></content><elements></elements></template>')]]);
    expect(await asilAlanlar(u, "udf")).toEqual(["Adres"]);
    expect(await asilAlanlar(b("x"), "udf")).toEqual([]);
  });
});
