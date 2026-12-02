import { describe, expect, it } from "vitest";
import { alintilar, bilinenIsaretler, kaynagiBul, kaynaklariKur, pasajBul } from "./kaynakIsareti";

const METIN = "Taraflar arasında 01.03.2026 tarihinde kira sözleşmesi yapılmıştır.\nKiracı, aylık kirayı her ayın beşinde ödemeyi kabul etmiştir. Gecikme halinde sözleşme feshedilebilir.";

describe("20-UA-01 source marks", () => {
  it("numbers the sources the way the request did: office documents, then the computer's files and decisions, left-out ones missing", () => {
    const k = kaynaklariKur({
      belgeler: [{ id: "f1", ad: "A.pdf" }, { id: "f2", ad: "B.pdf" }],
      ekler: [{ ad: "Karar 1", metin: "karar metni" }, { ad: "Ek.docx", metin: "ek", belge: true }],
      okunanIdler: ["f1", "f2", "ek1"],
      sigmayan: [],
      metinler: new Map([["f1", "bir"], ["f2", "iki"]]),
    });
    expect(k.map((x) => [x.etiket, x.takma ?? "", x.ad])).toEqual([["B1", "", "A.pdf"], ["B2", "", "B.pdf"], ["B3", "K1", "Karar 1"], ["B4", "", "Ek.docx"]]);
    const az = kaynaklariKur({ belgeler: [{ id: "f1", ad: "A.pdf" }, { id: "f2", ad: "B.pdf" }], ekler: [], okunanIdler: ["f2"], sigmayan: ["A.pdf"], metinler: new Map() });
    expect(az.map((x) => x.ad)).toEqual(["B.pdf"]);
    expect(kaynagiBul(k, "k1")?.ad).toBe("Karar 1");
    expect([...bilinenIsaretler(k)].sort()).toEqual(["B1", "B2", "B3", "B4", "K1"]);
  });

  it("finds the phrase the answer quoted beside the mark and cuts the passage around it", () => {
    const yanit = "Kira her ayın beşinde ödenir [B1]: “aylık kirayı her ayın beşinde ödemeyi kabul etmiştir”.\nBaşka bir cümle [B2].";
    expect(alintilar(yanit, "B1")).toEqual(["aylık kirayı her ayın beşinde ödemeyi kabul etmiştir"]);
    expect(alintilar(yanit, "B2")).toEqual([]);
    const p = pasajBul(yanit, "B1", METIN);
    expect(p?.alinti).toBe("aylık kirayı her ayın beşinde ödemeyi kabul etmiştir");
    expect(p?.once).toContain("Kiracı,");
    expect(p?.sonra).toContain("Gecikme");
  });

  it("matches across line breaks, capital letters and quote styles, but never when the words are not in the text", () => {
    const yanit = 'Şöyle [B1]: "KİRA SÖZLEŞMESİ yapılmıştır. Kiracı, aylık".';
    expect(pasajBul(yanit, "B1", METIN)?.alinti).toBe("kira sözleşmesi yapılmıştır.\nKiracı, aylık");
    expect(pasajBul('Şöyle [B1]: "ödeme her ayın onunda yapılır".', "B1", METIN)).toBeNull();
    expect(pasajBul(yanit, "B1", undefined)).toBeNull();
    expect(pasajBul("Alıntı yok [B1].", "B1", METIN)).toBeNull();
  });
});
