// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { listeIsaretleri, type BicimliParagraf } from "../alan/belge/bicim";
import { wordMetni } from "./asilKopya";
import { disaAktar, zipYap } from "./disaAktar";
import { zipAdlari, zipGirdisi } from "./uyapOku";

// the relay's own reader of Word files, so what the page writes and what the office reads back cannot drift apart
const AKTARICI = "../../hizmet/aktarici/drive.mjs";
const sunucuOku = async (bayt: Uint8Array): Promise<string> => ((await import(/* @vite-ignore */ AKTARICI)) as { docxMetni(b: unknown): string }).docxMetni(Buffer.from(bayt));

const dosya = (par: readonly BicimliParagraf[]) => {
  const r = disaAktar(par, "docx");
  if (!r.ok) throw new Error(r.kod);
  return r.deger;
};
const parca = async (bayt: Uint8Array, ad: string) => new TextDecoder().decode((await zipGirdisi(bayt, ad)) ?? new Uint8Array());
/** What a reader of the paper sees: the list prefix, a tab, the words. */
const beklenen = (par: readonly BicimliParagraf[]) => {
  const isaret = listeIsaretleri(par);
  return par.map((p, i) => (isaret[i] ? `${isaret[i]}\t${p.metin}` : p.metin)).join("\n");
};

const LISTE: BicimliParagraf[] = [
  { metin: "a", liste: "numara" },
  { metin: "b", liste: "numara", girinti: 1 },
  { metin: "c", liste: "numara", girinti: 1 },
  { metin: "d", liste: "numara" },
  { metin: "e", liste: "numara", girinti: 1 },
  { metin: "f", liste: "madde" },
  { metin: "g", liste: "numara" },
  { metin: "düz" },
  { metin: "h", liste: "numara" },
];

describe("2.25 Word downloads: Word's own numbering", () => {
  it("lists are numbered by Word, not typed into the text", async () => {
    const belge = await parca(dosya(LISTE), "word/document.xml");
    expect(belge.match(/<w:numPr>/g)).toHaveLength(8);
    expect(belge).not.toMatch(/<w:t xml:space="preserve">(\d+\.|•)<\/w:t>/);
  });

  it("the page and the office server read the same numbers the paper shows", async () => {
    expect(listeIsaretleri(LISTE)).toEqual(["1.", "1.", "2.", "2.", "1.", "•", "1.", "", "1."]);
    expect(await wordMetni(dosya(LISTE))).toBe(beklenen(LISTE));
    expect(await sunucuOku(dosya(LISTE))).toBe(beklenen(LISTE));
  });

  it("whatever the order of levels, bullets and plain lines, the numbers stay those of the paper", async () => {
    let tohum = 7;
    const zar = (n: number) => ((tohum = (tohum * 48271) % 2147483647) % n);
    for (let deneme = 0; deneme < 150; deneme++) {
      const par = Array.from({ length: 12 }, (_, i): BicimliParagraf => {
        const tur = zar(5);
        return tur === 0 ? { metin: `s${i}` } : { metin: `s${i}`, liste: tur === 1 ? "madde" : "numara", girinti: zar(4) as 0 | 1 | 2 | 3 };
      });
      expect(await sunucuOku(dosya(par)), JSON.stringify(par)).toBe(beklenen(par));
    }
  });

  it("a paper without lists carries no numbering part", async () => {
    expect(zipAdlari(dosya([{ metin: "x" }]))).not.toContain("word/numbering.xml");
  });

  it("numbering of any other kind is still left to Drive to read, as before", async () => {
    const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
    const yaz = (s: string) => new TextEncoder().encode(s);
    const baska = zipYap([
      ["word/document.xml", yaz(`<w:document ${W}><w:body><w:p><w:pPr><w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr></w:pPr><w:r><w:t>x</w:t></w:r></w:p></w:body></w:document>`)],
      ["word/numbering.xml", yaz(`<w:numbering ${W}><w:abstractNum w:abstractNumId="0"><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="lowerRoman"/><w:lvlText w:val="%1)"/></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>`)],
    ]);
    expect(await sunucuOku(baska)).toBe("");
  });
});

describe("2.25 Word downloads: page numbers", () => {
  it("every page carries its number and the page count at the foot", async () => {
    const bayt = dosya([{ metin: "x" }]);
    const alt = await parca(bayt, "word/footer1.xml");
    expect(alt).toMatch(/w:instr=" PAGE "/);
    expect(alt).toMatch(/w:instr=" NUMPAGES "/);
    expect(await parca(bayt, "word/document.xml")).toMatch(/<w:sectPr><w:footerReference w:type="default" r:id="(rId\d+)"\/>/);
    expect(await parca(bayt, "word/_rels/document.xml.rels")).toContain('Target="footer1.xml"');
    expect(await parca(bayt, "[Content_Types].xml")).toContain('PartName="/word/footer1.xml"');
    // the page numbers are not words of the paper
    expect(await wordMetni(bayt)).toBe("x");
    expect(await sunucuOku(bayt)).toBe("x");
  });

  it("every part of the file is well-formed XML", async () => {
    const bayt = dosya(LISTE);
    for (const ad of zipAdlari(bayt)) expect(new DOMParser().parseFromString(await parca(bayt, ad), "application/xml").querySelector("parsererror"), ad).toBeNull();
  });
});
