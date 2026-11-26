import { deflateRawSync, deflateSync } from "node:zlib";
import { zipYap } from "./uyap.sahte";
import { describe, expect, it } from "vitest";
import { bicimBul, evrakiDriveKaydet, evrakOku, pdfMetni, udfMetni, zipGirdisi } from "./uyapOku";
import type { DrivePlug } from "../google/drive";
import type { Magaza } from "../oturum/baglan";

const ICERIK = `<?xml version="1.0" encoding="UTF-8"?><template format_id="1.8"><content><![CDATA[T.C.
İSTANBUL 3. ASLİYE TİCARET MAHKEMESİ
ESAS NO : 2025/123
BİLİRKİŞİ RAPORU]]></content><properties/></template>`;

describe("reading a UYAP paper on this device", () => {
  it("a .udf: the CDATA text of content.xml, deflated or stored", async () => {
    for (const sik of [true, false]) {
      const b = zipYap({ "sign.sgn": "x", "content.xml": ICERIK }, sik ? (x) => new Uint8Array(deflateRawSync(x)) : undefined);
      expect(await udfMetni(b)).toBe("T.C.\nİSTANBUL 3. ASLİYE TİCARET MAHKEMESİ\nESAS NO : 2025/123\nBİLİRKİŞİ RAPORU");
    }
    expect(await zipGirdisi(zipYap({ "a.txt": "x" }), "content.xml")).toBeNull();
    expect(await udfMetni(new Uint8Array([1, 2, 3]))).toBe("");
  });

  it("a PDF: the strings of its compressed page stream, line by line", async () => {
    const sayfa = "BT /F1 12 Tf 72 720 Td (ESAS NO : 2025/123) Tj 0 -14 Td [(B\\304L\\260R) -20 (K\\304\\260\\305\\236\\304\\260)] TJ T* (RAPOR TAR\\304\\260H\\304\\260 : 18.11.2026) Tj ET";
    const akis = deflateSync(Buffer.from(sayfa, "latin1"));
    const pdf = Buffer.concat([Buffer.from(`%PDF-1.4\n1 0 obj\n<< /Length ${akis.length} /Filter /FlateDecode >>\nstream\n`, "latin1"), akis, Buffer.from("\nendstream\nendobj\n%%EOF", "latin1")]);
    const metin = await pdfMetni(new Uint8Array(pdf));
    expect(metin.split("\n")[0]).toBe("ESAS NO : 2025/123");
    expect(metin).toContain("RAPOR TAR");
    expect(metin).toContain("18.11.2026");
  });

  const pdfYap = (akis: string, sozluk = "/Type /XObject /Subtype /Form /BBox [0 0 595 842]"): Uint8Array => {
    const z = deflateSync(Buffer.from(akis, "latin1"));
    return new Uint8Array(Buffer.concat([Buffer.from(`%PDF-1.4\n1 0 obj\n<< ${sozluk} /Length ${z.length} /Filter /FlateDecode >>\nstream\n`, "latin1"), z, Buffer.from("\nendstream\nendobj\n%%EOF", "latin1")]));
  };

  it("a PDF whose text sits in a page form (what the Ministry's own printouts do) is read, not skipped", async () => {
    const metin = await pdfMetni(pdfYap("BT /F1 12 Tf 1 0 0 1 71 700 Tm (ESAS NO : 2025/123) Tj ET"));
    expect(metin).toContain("ESAS NO : 2025/123");
  });

  it("Turkish letters in the Turkish single-byte code page come out right (İ Ş Ğ ı ş ğ, not Ý Þ Ð ý þ ð)", async () => {
    // B İ L İ R K İ Ş İ L İ K = B\335L\335RK\335\336\335L\335K ; Ğ = \320 ; ı = \375 ; ş = \376 ; ğ = \360
    const metin = await pdfMetni(pdfYap("BT 1 0 0 1 71 700 Tm (B\\335L\\335RK\\335\\336\\335L\\335K \\320 \\375 \\376 \\360) Tj ET"));
    expect(metin).toBe("BİLİRKİŞİLİK Ğ ı ş ğ");
  });

  it("text placed letter by letter (one Tm per letter, real Times widths) is joined into words and lines by position", async () => {
    const W: Record<string, number> = { T: 0.611, ".": 0.25, C: 0.667, A: 0.722, N: 0.722, K: 0.722, R: 0.667, E: 0.611, S: 0.556, O: 0.722, ":": 0.278, " ": 0.25 };
    const gen = (h: string): number => (W[h] ?? 0.5) * 12;
    // one piece per letter at its true advance; returns the pieces and where the line ends
    const harfler = (metin: string, x0: number, y: number): { akis: string; son: number } => {
      let x = x0;
      const par: string[] = [];
      for (const h of metin) {
        par.push(`BT /F1 12 Tf 1 0 0 1 ${x.toFixed(2)} ${y} Tm (${h}) Tj ET`);
        x += gen(h);
      }
      return { akis: par.join("\n"), son: x };
    };
    const ankara = harfler("ANKARA", 71, 786);
    const akis = [
      harfler("T.C.", 71, 800).akis,
      ankara.akis,
      // the next word starts one space width after the last letter, with no space character between them
      `BT /F1 12 Tf 1 0 0 1 ${(ankara.son + 3).toFixed(2)} 786 Tm (B\\335L\\335RK\\335\\336\\335L\\335K) Tj ET`,
      harfler("ESAS NO: 2025/18", 71, 772).akis,
    ].join("\n");
    const satirlar = (await pdfMetni(pdfYap(akis))).split("\n").filter(Boolean);
    expect(satirlar).toEqual(["T.C.", "ANKARA BİLİRKİŞİLİK", "ESAS NO: 2025/18"]);
  });

  it("a scan (an image only) gives no text", async () => {
    const pdf = Buffer.from("%PDF-1.4\n1 0 obj\n<< /Type /XObject /Subtype /Image /Length 4 >>\nstream\nÿØÿà\nendstream\nendobj\n", "latin1");
    expect((await evrakOku("tarama.pdf", new Uint8Array(pdf))).metin).toBe("");
  });

  it("the kind comes from the first bytes, then the name", () => {
    expect(bicimBul("x.bin", new Uint8Array([0x25, 0x50, 0x44, 0x46]))).toBe("pdf");
    expect(bicimBul("x.bin", new Uint8Array([0x50, 0x4b, 3, 4]))).toBe("udf");
    expect(bicimBul("evrak.UDF", new Uint8Array([0]))).toBe("udf");
    expect(bicimBul("resim.png", new Uint8Array([0]))).toBe("diger");
  });
});

describe("saving the paper in the dosya's Drive folder", () => {
  const magaza = (drive: string) => ({ dosyalar: { dosya: { tablolar: [{ okuma: { kayitlar: [{ kayitNo: "D-0118", alanlar: { drive: { ham: drive } } }] } }] } } }) as unknown as Magaza;

  it("creates one new file in the folder; it never replaces or removes anything", async () => {
    const cagri: string[] = [];
    const drive = {
      yukle: async (g: { ad: string; ust: string }) => {
        cagri.push(`yukle ${g.ust} ${g.ad}`);
        return { ok: true as const, deger: { id: "yeni1", ad: g.ad, url: "u", mime: "m" } };
      },
      copeAt: async () => {
        cagri.push("copeAt");
        return { ok: false as const, kod: "silme_yasak" as const };
      },
    } as unknown as DrivePlug;
    const y = await evrakiDriveKaydet(drive, magaza("klasor9"), { dosya: "D-0118", ad: "a v1.udf", bicim: "udf", bayt: new Uint8Array([1]) });
    expect(y).toEqual({ ok: true, deger: { ad: "a v1.udf", driveId: "yeni1" } });
    expect(cagri).toEqual(["yukle klasor9 a v1.udf"]);
  });

  it("a dosya without a folder is refused before anything is sent", async () => {
    let gitti = false;
    const drive = { yukle: async () => ((gitti = true), { ok: true, deger: {} }) } as unknown as DrivePlug;
    expect(await evrakiDriveKaydet(drive, magaza(""), { dosya: "D-0118", ad: "a", bicim: "pdf", bayt: new Uint8Array() })).toMatchObject({ ok: false, kod: "klasor_yok" });
    expect(gitti).toBe(false);
  });
});

describe("hostile papers (audit L-01)", () => {
  const MB = 1024 * 1024;
  const sikistir = (x: Uint8Array) => new Uint8Array(deflateRawSync(x));

  it("a .udf that inflates past the cap is refused, even when its table lies about the size", async () => {
    const zip = zipYap({ "content.xml": "a".repeat(40 * MB) }, sikistir);
    // the central directory says the entry is 100 bytes
    const v = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
    for (let i = 0; i + 28 < zip.length; i++) if (v.getUint32(i, true) === 0x02014b50) v.setUint32(i + 24, 100, true);
    expect(await udfMetni(zip)).toBe("");
  });

  it("a .udf whose table declares an enormous entry is refused before anything is inflated", async () => {
    expect(await zipGirdisi(zipYap({ "content.xml": "b".repeat(40 * MB) }, sikistir), "content.xml")).toBeNull();
  });

  it("a stored paper above 25 MB is not read at all", async () => {
    const buyuk = zipYap({ "content.xml": `<content><![CDATA[${"x".repeat(26 * MB)}]]></content>` });
    expect((await evrakOku("buyuk.udf", buyuk)).metin).toBe("");
  });

  it("a PDF stream that inflates past the cap is skipped", async () => {
    const z = deflateSync(Buffer.alloc(40 * MB, 32));
    const pdf = new Uint8Array(Buffer.concat([Buffer.from(`%PDF-1.4\n1 0 obj\n<< /Length ${z.length} /Filter /FlateDecode >>\nstream\n`, "latin1"), z, Buffer.from("\nendstream\nendobj\n%%EOF", "latin1")]));
    expect(await pdfMetni(pdf)).toBe("");
  });

  it("a normal paper still reads", async () => {
    expect(await udfMetni(zipYap({ "content.xml": ICERIK }, sikistir))).toContain("BİLİRKİŞİ RAPORU");
  });
});
