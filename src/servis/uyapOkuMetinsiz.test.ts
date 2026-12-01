import { describe, expect, it } from "vitest";
import { tani } from "../alan/uyap/sorgular";
import { evrakOku } from "./uyapOku";

describe("2.19 a paper with no readable text", () => {
  it("a PDF with no readable text answers belge_metinsiz and gets no guessed kind", async () => {
    const y = await evrakOku("tarama.pdf", new TextEncoder().encode("%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF"));
    expect(y.metin).toBe("");
    expect(y.kod).toBe("belge_metinsiz");
    expect(tani(y.metin).tur).toEqual({ deger: "diger", emin: false });
  });
});
