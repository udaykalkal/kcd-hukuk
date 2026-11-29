import { describe, expect, it } from "vitest";
import type { Paragraf } from "./kagit";
import { kaybolanBilgi, korunanlar, sabitBolumler, SECIM_EYLEMLERI, secenekleriOku, secimAyniMi, secimDegistirilmis, secimIstemi, secimMetni, talimatGecmisi } from "./secimAgent";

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

describe("the facts and the şablon are kept", () => {
  it("numbers, dates, amounts and esas / madde numbers are the facts a rewrite must keep", () => {
    expect(korunanlar("2025/10 E. sayılı dosya, 12.01.2026 tarihli, 1.250,50 TL, TBK m. 344")).toEqual(["2025/10", "12.01.2026", "1.250,50", "344"]);
  });
  it("names the ones the new text lost", () => {
    expect(kaybolanBilgi("TBK 344. madde ve 12.01.2026", "TBK 344. madde ve 13.01.2026")).toEqual(["12.01.2026"]);
    expect(kaybolanBilgi("Kira 500 TL", "Kira 1500 TL")).toEqual(["500"]);
    expect(kaybolanBilgi("Müvekkil borcun tamamını reddetmiştir.", "Müvekkil borcun tamamını kabul etmiştir.")).toEqual(["müvekkil · kabul/ret beyanı değişiyor"]);
    expect(kaybolanBilgi("Kira 5000 TL", "Kira bedeli 5000 TL")).toEqual([]);
  });
  it("names the fixed parts of a şablon the selection touches", () => {
    const p = par("a", "b", "c").map((x, i) => ({ ...x, rol: ["baslik", "govde", "imza"][i] }) as Paragraf);
    expect(sabitBolumler(p, { bas: imlec(0, 0), son: imlec(2, 1) })).toEqual(["başlık", "imza bloğu"]);
    expect(sabitBolumler(p, { bas: imlec(1, 0), son: imlec(1, 1) })).toEqual([]);
  });
  it("a rewrite inside one paragraph keeps that paragraph's role, alignment and the other paragraphs exactly (şablon format survives)", () => {
    const p = [
      { id: "a", rol: "baslik", metin: "SAYIN MAHKEMESİNE", hiza: "orta" },
      { id: "b", rol: "madde", metin: "Davalı borcunu ödemedi.", girinti: 1 },
      { id: "c", rol: "imza", metin: "Davacı vekili", hiza: "sag" },
    ] as Paragraf[];
    const r = secimDegistirilmis(p, { bas: imlec(1, 7), son: imlec(1, 22) }, "ödemekten kaçındı", () => "x");
    expect(r.par[0]).toEqual(p[0]);
    expect(r.par[2]).toEqual(p[2]);
    expect(r.par[1]).toMatchObject({ rol: "madde", girinti: 1, metin: "Davalı ödemekten kaçındı." });
  });
});
