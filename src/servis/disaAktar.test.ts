import { describe, expect, it } from "vitest";
import { ROL_HIZASI } from "../alan/belge/rol";
import { crc32, disaAktar, zipYap } from "./disaAktar";

/** A reader for the stored zips this module writes: walks the central directory and checks every CRC. */
function ac(z: Uint8Array): Map<string, string> {
  const v = new DataView(z.buffer, z.byteOffset, z.byteLength);
  const son = z.length - 22;
  expect(v.getUint32(son, true)).toBe(0x06054b50);
  const adet = v.getUint16(son + 10, true);
  let m = v.getUint32(son + 16, true);
  const cikti = new Map<string, string>();
  for (let i = 0; i < adet; i++) {
    expect(v.getUint32(m, true)).toBe(0x02014b50);
    const crc = v.getUint32(m + 16, true);
    const boy = v.getUint32(m + 24, true);
    const adB = v.getUint16(m + 28, true);
    const yer = v.getUint32(m + 42, true);
    const ad = new TextDecoder().decode(z.subarray(m + 46, m + 46 + adB));
    expect(v.getUint32(yer, true)).toBe(0x04034b50);
    const bas = yer + 30 + v.getUint16(yer + 26, true) + v.getUint16(yer + 28, true);
    const veri = z.subarray(bas, bas + boy);
    expect(crc32(veri)).toBe(crc);
    cikti.set(ad, new TextDecoder().decode(veri));
    m += 46 + adB;
  }
  return cikti;
}
const p = (...m: string[]) => m.map((metin) => ({ metin }));

describe("zipYap", () => {
  it("the standard check value of CRC-32, and files read back as written", () => {
    expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcbf43926);
    const z = ac(zipYap([["a.txt", new TextEncoder().encode("Şeker")], ["b/c.xml", new TextEncoder().encode("<x/>")]]));
    expect([...z.keys()]).toEqual(["a.txt", "b/c.xml"]);
    expect(z.get("a.txt")).toBe("Şeker");
  });
});

describe("disaAktar", () => {
  const metin = p("İSTANBUL 3. ASLİYE HUKUK MAHKEMESİ'NE", "23.11.2026", "DAVACI : Kurgu & Ltd", "1- Dava <haksızdır>.", "Av. Ayşe Örnek");
  it("Word: the parts of a .docx, the text kept with its letters, characters escaped", () => {
    const r = disaAktar(metin, "docx");
    expect(r.ok).toBe(true);
    const z = ac(r.ok ? r.deger : new Uint8Array());
    expect([...z.keys()]).toEqual(["[Content_Types].xml", "_rels/.rels", "word/document.xml", "word/_rels/document.xml.rels", "word/styles.xml", "word/footer1.xml"]);
    const d = z.get("word/document.xml") ?? "";
    expect(d).toContain("İSTANBUL 3. ASLİYE HUKUK MAHKEMESİ&apos;NE".replace("&apos;", "'"));
    expect(d).toContain("Kurgu &amp; Ltd");
    expect(d).toContain("&lt;haksızdır&gt;");
    expect(d).toContain('w:jc w:val="center"');
    expect(d).toContain('w:left="567"');
  });
  it("UDF: the whole text once, one paragraph per line pointing into it", () => {
    const r = disaAktar(metin, "udf");
    const z = ac(r.ok ? r.deger : new Uint8Array());
    const x = z.get("content.xml") ?? "";
    expect(x).toContain("<![CDATA[İSTANBUL 3. ASLİYE HUKUK MAHKEMESİ'NE\n23.11.2026\n");
    expect((x.match(/<paragraph /g) ?? []).length).toBe(5);
    expect(x).toContain(`startOffset="0" length="${"İSTANBUL 3. ASLİYE HUKUK MAHKEMESİ'NE".length}"`);
  });
  it("the letterhead goes on top when the profile has a line; none without a profile", () => {
    const var_ = disaAktar(p("Metin"), "docx", { tamAd: "KCD Hukuk", vekil: "Av. Ayşe Örnek" });
    const yok = disaAktar(p("Metin"), "docx");
    const d = (r: typeof var_) => ac(r.ok ? r.deger : new Uint8Array()).get("word/document.xml") ?? "";
    expect(d(var_).indexOf("KCD Hukuk")).toBeLessThan(d(var_).indexOf("Metin"));
    expect(d(yok)).not.toContain("KCD Hukuk");
  });
  describe("biçimli kâğıt", () => {
    const biçimli = [
      { metin: "Düz bir paragraf." },
      { metin: "Kalın italik altı çizili son", hiza: "orta" as const, girinti: 2 as const, parcalar: [{ metin: "Kalın ", k: true as const }, { metin: "italik ", i: true as const }, { metin: "altı çizili", a: true as const }, { metin: " son" }] },
      { metin: "madde bir", liste: "madde" as const },
      { metin: "sayı bir", liste: "numara" as const },
      { metin: "sayı iki", liste: "numara" as const, girinti: 1 as const },
    ];
    const belge = (b: "docx" | "udf") => {
      const r = disaAktar(biçimli, b);
      return ac(r.ok ? r.deger : new Uint8Array()).get(b === "docx" ? "word/document.xml" : "content.xml") ?? "";
    };
    const paragraflar = (xml: string) => xml.split("<w:p>").slice(1);

    it("Word: bold, italic and underline runs, alignment, indent; a plain paragraph has none of them", () => {
      const [duz, bicimli] = paragraflar(belge("docx"));
      expect(duz).not.toMatch(/<w:b\/>|<w:i\/>|<w:u /);
      expect(duz).toContain('<w:jc w:val="both"/>');
      expect(bicimli).toContain("<w:rPr><w:b/></w:rPr><w:t xml:space=\"preserve\">Kalın </w:t>");
      expect(bicimli).toContain("<w:rPr><w:i/></w:rPr><w:t xml:space=\"preserve\">italik </w:t>");
      expect(bicimli).toContain('<w:rPr><w:u w:val="single"/></w:rPr><w:t xml:space="preserve">altı çizili</w:t>');
      expect(bicimli).toContain('<w:jc w:val="center"/>');
      expect(bicimli).toContain(`<w:ind w:left="${Math.round((2 / 2.54) * 1440)}"/>`);
    });

    it("Word: lists are Word's own numbering, hung 0,6 cm left of the text; no number is typed into the words", () => {
      const [, , madde, sayi, alt] = paragraflar(belge("docx"));
      expect(madde).toContain('<w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr>');
      expect(madde).toContain(`w:hanging="${Math.round((0.6 / 2.54) * 1440)}"`);
      expect(sayi).toContain('<w:ilvl w:val="0"/>');
      expect(alt).toContain('<w:ilvl w:val="1"/>');
      expect(belge("docx")).not.toContain('<w:t xml:space="preserve">1.</w:t>');
    });

    it("UDF: bold, italic and underline on their own content elements, alignment and the list prefix in the text", () => {
      const x = belge("udf");
      expect(x).toContain("<![CDATA[Düz bir paragraf.\nKalın italik altı çizili son\n•\tmadde bir\n1.\tsayı bir\n1.\tsayı iki\n]]>");
      expect(x).toMatch(/<content bold="true" family="Times New Roman" size="12" startOffset="18" length="6" \/>/);
      expect(x).toMatch(/<content italic="true" family="Times New Roman" size="12" startOffset="24" length="7" \/>/);
      expect(x).toMatch(/<content underline="true" family="Times New Roman" size="12" startOffset="31" length="11" \/>/);
      expect(x).toContain('<paragraph Alignment="1"');
      const duz = x.split("<paragraph ")[1] ?? "";
      expect(duz).not.toMatch(/bold|italic|underline/);
    });

    it("the alignment a role has in the file is the one the paper shows (one table for both)", () => {
      const rolHizasi = { sol: "left", orta: "center", sag: "right", iki: "both" } as const;
      for (const rol of ["baslik", "tarih", "taraf", "bolum", "govde", "madde", "ek", "imza"] as const) {
        const r = disaAktar([{ metin: "Bir satır", rol, rolSecildi: true }], "docx");
        const xml = ac(r.ok ? r.deger : new Uint8Array()).get("word/document.xml") ?? "";
        expect(xml, rol).toContain(`<w:jc w:val="${rolHizasi[ROL_HIZASI[rol]]}"/>`);
      }
    });

    it("a style the lawyer chose is used; without the choice the role is still read from the text", () => {
      const sec = disaAktar([{ metin: "Bir başlık gibi", rol: "baslik", rolSecildi: true }, { metin: "Bir başlık gibi", rol: "baslik" }], "docx");
      const ps = paragraflar(ac(sec.ok ? sec.deger : new Uint8Array()).get("word/document.xml") ?? "");
      expect(ps[0]).toContain("<w:b/>");
      expect(ps[1]).not.toContain("<w:b/>");
    });
  });
  it("PDF is not made yet and says so", () => {
    expect(disaAktar(p("x"), "pdf")).toMatchObject({ ok: false, kod: "bicim_yok", p: { bicim: "pdf" } });
  });
});
