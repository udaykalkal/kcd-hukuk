import { describe, expect, it } from "vitest";
import type { Paragraf } from "./kagit";
import { SECIM_EYLEMLERI, secenekleriOku, secimAyniMi, secimDegistirilmis, secimIstemi, secimMetni, talimatGecmisi } from "./secimAgent";

const par = (...m: string[]): Paragraf[] => m.map((metin, i) => ({ id: `p${i}`, rol: "govde", metin }) as Paragraf);
const imlec = (p: number, o: number) => ({ p, o });

describe("the words the lawyer selected", () => {
  const p = par("Birinci paragraf burada.", "İkinci paragraf orada.", "Üçüncü.");
  it("is exactly the selected part, inside one paragraph", () => {
    expect(secimMetni(p, { bas: imlec(0, 8), son: imlec(0, 16) })).toBe("paragraf");
  });
  it("joins several paragraphs with a blank line, and the end may come before the start", () => {
    expect(secimMetni(p, { bas: imlec(1, 6), son: imlec(0, 17) })).toBe("burada.\n\nİkinci");
  });
  it("is empty when nothing is selected", () => {
    expect(secimMetni(p, { bas: imlec(0, 3), son: imlec(0, 3) })).toBe("");
  });
  it("still matches while the text there is unchanged, and not after an edit", () => {
    const s = { bas: imlec(0, 8), son: imlec(0, 16) };
    expect(secimAyniMi(p, s, "paragraf")).toBe(true);
    expect(secimAyniMi(par("Birinci kısım burada."), s, "paragraf")).toBe(false);
  });
});

describe("the quick actions", () => {
  it("are the five the lawyers asked for, in this order", () => {
    expect(SECIM_EYLEMLERI.map((e) => e.ad)).toEqual(["Yeniden yaz", "Kısalt", "Güçlendir", "Sadeleştir", "Hukuki dili düzelt"]);
  });
});

describe("the request to the model", () => {
  it("carries the instruction and the selected words, and asks for the new words only", () => {
    const q = secimIstemi("daha kısa yaz", "Uzun bir cümle.", 1);
    expect(q).toContain("daha kısa yaz");
    expect(q).toContain("Uzun bir cümle.");
    expect(q).toMatch(/yalnız/i);
    expect(q).not.toContain("###");
  });
  it("asks for numbered versions when more than one is wanted", () => {
    const q = secimIstemi("farklı yaz", "Metin.", 3);
    expect(q).toContain("3");
    expect(q).toContain("### 1");
  });
});

describe("reading the answer", () => {
  it("one plain answer is one alternative, with wrapping quotes taken off", () => {
    expect(secenekleriOku("“Yeni metin.”", 1, "Eski.")).toEqual(["Yeni metin."]);
  });
  it("numbered versions are split, empty and repeated ones dropped, the same as before dropped, at most as many as asked", () => {
    const y = "### 1\nBirinci yol.\n### 2\nBirinci yol.\n### 3\n\n### 4\nEski.\n### 5\nBeşinci yol.\n### 6\nAltıncı yol.";
    expect(secenekleriOku(y, 3, "Eski.")).toEqual(["Birinci yol.", "Beşinci yol.", "Altıncı yol."]);
  });
  it("an answer in several lines with no numbers stays one alternative", () => {
    expect(secenekleriOku("Satır bir.\nSatır iki.", 3, "x")).toEqual(["Satır bir.\nSatır iki."]);
  });
  it("is empty when the model said nothing new", () => {
    expect(secenekleriOku("  ", 1, "x")).toEqual([]);
    expect(secenekleriOku("Eski.", 1, "Eski.")).toEqual([]);
  });
});

describe("putting an alternative in", () => {
  it("replaces only the selected words and keeps the rest of the paragraph", () => {
    const p = par("Birinci paragraf burada.", "İkinci.");
    const r = secimDegistirilmis(p, { bas: imlec(0, 8), son: imlec(0, 16) }, "kısım", () => "yeni");
    expect(r.par.map((x) => x.metin)).toEqual(["Birinci kısım burada.", "İkinci."]);
  });
  it("replaces several paragraphs with the new ones", () => {
    const p = par("Bir.", "İki.", "Üç.");
    let n = 0;
    const r = secimDegistirilmis(p, { bas: imlec(0, 0), son: imlec(1, 4) }, "Yeni bir.\n\nYeni iki.\n\nYeni üç.", () => `n${++n}`);
    expect(r.par.map((x) => x.metin)).toEqual(["Yeni bir.", "Yeni iki.", "Yeni üç.", "Üç."]);
  });
});

describe("what the lawyer told the Agent", () => {
  it("keeps the newest first, no repeats, six at most", () => {
    let l: string[] = [];
    for (const t of ["a", "b", "c", "d", "e", "f", "g"]) l = talimatGecmisi(l, t);
    expect(l).toEqual(["g", "f", "e", "d", "c", "b"]);
    expect(talimatGecmisi(l, " D ")).toEqual(["D", "g", "f", "e", "c", "b"]);
    expect(talimatGecmisi(l, "  ")).toEqual(l);
  });
});
