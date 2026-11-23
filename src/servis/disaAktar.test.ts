import { describe, expect, it } from "vitest";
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
    expect([...z.keys()]).toEqual(["[Content_Types].xml", "_rels/.rels", "word/document.xml", "word/_rels/document.xml.rels", "word/styles.xml"]);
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
  it("PDF is not made yet and says so", () => {
    expect(disaAktar(p("x"), "pdf")).toMatchObject({ ok: false, kod: "bicim_yok", p: { bicim: "pdf" } });
  });
});
