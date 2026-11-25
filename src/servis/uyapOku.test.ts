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
