import { describe, expect, it } from "vitest";
import { zipYap } from "./disaAktar";
import { ekOku } from "./ekOku";

/** Publish 1.6: the words of a file dropped from the computer. All made up. */
const b = (s: string) => new TextEncoder().encode(s);

describe("ekOku", () => {
  it("reads Word, UDF and plain text", async () => {
    const docx = zipYap([["word/document.xml", b("<w:document><w:body><w:p><w:r><w:t>Birinci </w:t></w:r><w:r><w:t>satır &amp; devamı</w:t></w:r></w:p><w:p><w:del><w:r><w:t>silinen</w:t></w:r></w:del><w:r><w:t>İkinci</w:t></w:r></w:p></w:body></w:document>")]]);
    expect(await ekOku("a.docx", docx)).toEqual({ ok: true, metin: "Birinci satır & devamı\nİkinci" });
    const udf = zipYap([["content.xml", b("<template><content><![CDATA[Dilekçe metni\n]]></content></template>")]]);
    expect(await ekOku("b.UDF", udf)).toEqual({ ok: true, metin: "Dilekçe metni" });
    expect(await ekOku("c.txt", b("düz yazı"))).toEqual({ ok: true, metin: "düz yazı" });
  });

  it("says why a file cannot be used", async () => {
    expect(await ekOku("eski.doc", b("x"))).toEqual({ ok: false, neden: "eski.doc: eski Word dosyası; Word’de .docx olarak kaydedin." });
    expect(await ekOku("foto.jpg", b("x"))).toEqual({ ok: false, neden: "foto.jpg: bu tür okunamıyor (Word, UDF, PDF ya da metin ekleyin)." });
    expect(await ekOku("tarama.pdf", b("%PDF-1.4 bos"))).toEqual({ ok: false, neden: "tarama.pdf: yazı okunamadı (taranmış olabilir)." });
    expect(await ekOku("buyuk.txt", new Uint8Array(26 * 1024 * 1024))).toEqual({ ok: false, neden: "buyuk.txt: dosya çok büyük (en çok 25 MB)." });
  });
});
