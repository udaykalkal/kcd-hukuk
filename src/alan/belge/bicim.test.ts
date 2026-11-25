import { describe, expect, it } from "vitest";
import {
  bicimiTemizle,
  duzMetindenParagraflar,
  enter,
  geriSil,
  girintiUygula,
  hizaUygula,
  ileriSil,
  isaretDurumu,
  isaretUygula,
  listeIsaretleri,
  listeUygula,
  metinDegistirDuz,
  metinDegistirKoru,
  metinEkle,
  paragrafBirlestir,
  paragrafBol,
  parcalarTutarli,
  parcalariDuzelt,
  rolUygula,
  sil,
  yapistir,
  type Secim,
  type YapiParagraf,
} from "./bicim";

const P = (id: string, metin: string, ek: Partial<YapiParagraf> = {}): YapiParagraf => ({ id, rol: "govde", metin, ...ek });
const s = (p1: number, o1: number, p2 = p1, o2 = o1): Secim => ({ bas: { p: p1, o: o1 }, son: { p: p2, o: o2 } });
const duzMetin = (par: readonly YapiParagraf[]) => par.map((p) => p.metin);
const tutarli = (par: readonly YapiParagraf[]) => par.every(parcalarTutarli);

describe("parcalariDuzelt", () => {
  it("merges neighbours with equal marks, drops empty pieces and gives nothing when nothing is marked", () => {
    expect(parcalariDuzelt([{ metin: "a", k: true }, { metin: "", i: true }, { metin: "b", k: true }, { metin: "c" }])).toEqual([{ metin: "ab", k: true }, { metin: "c" }]);
    expect(parcalariDuzelt([{ metin: "a" }, { metin: "b" }])).toBeUndefined();
    expect(parcalariDuzelt([])).toBeUndefined();
  });
});

describe("işaret", () => {
  it("bolds a range, keeps the plain text, and a second toggle removes the mark again", () => {
    const par = [P("a", "Merhaba dünya")];
    const kalin = isaretUygula(par, s(0, 0, 0, 7), "k");
    expect(kalin[0]?.metin).toBe("Merhaba dünya");
    expect(kalin[0]?.parcalar).toEqual([{ metin: "Merhaba", k: true }, { metin: " dünya" }]);
    expect(isaretDurumu(kalin, s(0, 0, 0, 7)).k).toBe(true);
    expect(isaretDurumu(kalin, s(0, 0, 0, 13)).k).toBe(false);
    const geri = isaretUygula(kalin, s(0, 0, 0, 7), "k");
    expect(geri[0]?.parcalar).toBeUndefined();
    expect(par[0]?.parcalar).toBeUndefined();
  });

  it("a mixed range gets the mark on first (every character), a full one loses it", () => {
    const par = isaretUygula([P("a", "abcdef")], s(0, 0, 0, 3), "i");
    const hepsi = isaretUygula(par, s(0, 0, 0, 6), "i");
    expect(hepsi[0]?.parcalar).toEqual([{ metin: "abcdef", i: true }]);
    expect(isaretUygula(hepsi, s(0, 2, 0, 4), "i")[0]?.parcalar).toEqual([{ metin: "ab", i: true }, { metin: "cd" }, { metin: "ef", i: true }]);
  });

  it("works across paragraphs and keeps three marks apart", () => {
    const par = [P("a", "bir"), P("b", "iki"), P("c", "üç")];
    const r = isaretUygula(isaretUygula(isaretUygula(par, s(0, 1, 2, 1), "k"), s(1, 0, 1, 3), "a"), s(1, 1, 1, 2), "i");
    expect(r[0]?.parcalar).toEqual([{ metin: "b" }, { metin: "ir", k: true }]);
    expect(r[1]?.parcalar).toEqual([{ metin: "i", k: true, a: true }, { metin: "k", k: true, a: true, i: true }, { metin: "i", k: true, a: true }]);
    expect(r[2]?.parcalar).toEqual([{ metin: "ü", k: true }, { metin: "ç" }]);
    expect(tutarli(r)).toBe(true);
  });

  it("a caret toggles the word it is in, and does nothing between spaces", () => {
    const par = [P("a", "bir iki  üç")];
    expect(isaretUygula(par, s(0, 5), "k")[0]?.parcalar).toEqual([{ metin: "bir " }, { metin: "iki", k: true }, { metin: "  üç" }]);
    expect(isaretUygula(par, s(0, 8), "k")[0]?.parcalar).toBeUndefined();
  });

  it("the pressed state at a caret is the mark of the character before it", () => {
    const par = isaretUygula([P("a", "abc def")], s(0, 0, 0, 3), "k");
    expect(isaretDurumu(par, s(0, 2)).k).toBe(true);
    expect(isaretDurumu(par, s(0, 5)).k).toBe(false);
  });
});

describe("metin değiştirme", () => {
  const kalin = (): YapiParagraf => isaretUygula([P("a", "Sayın Hâkim, talep ederiz")], s(0, 0, 0, 5), "k")[0] as YapiParagraf;

  it("keeps the marks where the old and the new text agree", () => {
    const y = metinDegistirKoru(kalin(), "Sayın Mahkeme, talep ederiz");
    expect(y.metin).toBe("Sayın Mahkeme, talep ederiz");
    expect(y.parcalar).toEqual([{ metin: "Sayın", k: true }, { metin: " Mahkeme, talep ederiz" }]);
    expect(metinDegistirKoru(kalin(), "Sayın Hâkim, talep ederiz")).toEqual(kalin());
  });

  it("text inserted inside a marked word takes the mark; the invariant always holds", () => {
    const y = metinDegistirKoru(kalin(), "Sayıın Hâkim, talep ederiz");
    expect(y.parcalar?.[0]).toEqual({ metin: "Sayıın", k: true });
    expect(tutarli([y])).toBe(true);
    expect(metinDegistirKoru(kalin(), "").parcalar).toBeUndefined();
  });

  it("the plain replacement drops the marks of that paragraph only", () => {
    const y = metinDegistirDuz(kalin(), "Yeni metin");
    expect(y).toEqual({ id: "a", rol: "govde", metin: "Yeni metin" });
    const plain = P("b", "x");
    expect(metinDegistirDuz(plain, "x")).toBe(plain);
  });
});

describe("bölmek ve birleştirmek", () => {
  it("both halves keep their runs and the other fields", () => {
    const p = isaretUygula([P("a", "abcdef", { hiza: "orta" })], s(0, 2, 0, 4), "k")[0] as YapiParagraf;
    const [a, b] = paragrafBol(p, 3);
    expect(a).toMatchObject({ metin: "abc", hiza: "orta", parcalar: [{ metin: "ab" }, { metin: "c", k: true }] });
    expect(b).toMatchObject({ metin: "def", hiza: "orta", parcalar: [{ metin: "d", k: true }, { metin: "ef" }] });
    expect(paragrafBirlestir(a, b)).toEqual(p);
  });

  it("joining takes the first one's fields, or the second's when the first is empty", () => {
    expect(paragrafBirlestir(P("a", "x", { hiza: "sag" }), P("b", "y")).hiza).toBe("sag");
    expect(paragrafBirlestir(P("a", ""), P("b", "y", { hiza: "sag" })).hiza).toBe("sag");
  });
});

describe("silmek ve yazmak", () => {
  it("deletes across paragraphs and joins the ends", () => {
    const par = [P("a", "bir"), P("b", "iki"), P("c", "üç")];
    const r = sil(par, s(0, 1, 2, 1));
    expect(duzMetin(r.par)).toEqual(["bç"]);
    expect(r.secim).toEqual(s(0, 1));
  });

  it("when the first paragraph is emptied the last one's look stays", () => {
    const r = sil([P("a", "bir", { rol: "baslik" }), P("b", "iki", { rol: "govde", hiza: "sag" })], s(0, 0, 1, 0));
    expect(r.par).toHaveLength(1);
    expect(r.par[0]).toMatchObject({ id: "b", metin: "iki", hiza: "sag" });
  });

  it("typed text over a range takes the marks before it", () => {
    const par = isaretUygula([P("a", "abc def")], s(0, 0, 0, 3), "k");
    const r = metinEkle(par, s(0, 1, 0, 2), "XY");
    expect(r.par[0]?.metin).toBe("aXYc def");
    expect(r.par[0]?.parcalar).toEqual([{ metin: "aXYc", k: true }, { metin: " def" }]);
    expect(r.secim).toEqual(s(0, 3));
  });
});

describe("Enter", () => {
  it("cuts at the caret; the second half is a body paragraph; runs are kept in both", () => {
    const par = isaretUygula([P("a", "abcdef", { rol: "baslik" })], s(0, 2, 0, 5), "k");
    const r = enter(par, s(0, 3), "n1");
    expect(duzMetin(r.par)).toEqual(["abc", "def"]);
    expect(r.par[0]?.rol).toBe("baslik");
    expect(r.par[1]).toMatchObject({ id: "n1", rol: "govde" });
    expect(r.par[0]?.parcalar).toEqual([{ metin: "ab" }, { metin: "c", k: true }]);
    expect(r.par[1]?.parcalar).toEqual([{ metin: "de", k: true }, { metin: "f" }]);
    expect(r.secim).toEqual(s(1, 0));
  });

  it("at the end it adds an empty body paragraph; at the start an empty one above", () => {
    const sonda = enter([P("a", "abc", { rol: "baslik" })], s(0, 3), "n1");
    expect(sonda.par.map((p) => [p.id, p.rol, p.metin])).toEqual([["a", "baslik", "abc"], ["n1", "govde", ""]]);
    const basta = enter([P("a", "abc", { rol: "baslik" })], s(0, 0), "n1");
    expect(basta.par.map((p) => [p.id, p.rol, p.metin])).toEqual([["n1", "baslik", ""], ["a", "baslik", "abc"]]);
    expect(basta.secim).toEqual(s(1, 0));
  });

  it("inside a list the new paragraph is in the same list; Enter on an empty item leaves the list", () => {
    const liste = [P("a", "bir", { liste: "numara", girinti: 1 })];
    const r = enter(liste, s(0, 3), "n1");
    expect(r.par[1]).toMatchObject({ metin: "", liste: "numara", girinti: 1 });
    const cik = enter(r.par, r.secim, "n2");
    expect(cik.par).toHaveLength(2);
    expect(cik.par[1]?.liste).toBeUndefined();
    expect(cik.par[1]?.girinti).toBeUndefined();
    expect(cik.par[1]?.rol).toBe("govde");
  });

  it("Enter over a selection deletes it first", () => {
    const r = enter([P("a", "abcdef")], s(0, 1, 0, 5), "n1");
    expect(duzMetin(r.par)).toEqual(["a", "f"]);
  });
});

describe("Backspace ve Delete", () => {
  it("at a paragraph's start joins it to the one above and puts the caret at the join", () => {
    const r = geriSil([P("a", "bir", { rol: "baslik" }), P("b", "iki")], s(1, 0));
    expect(duzMetin(r?.par ?? [])).toEqual(["biriki"]);
    expect(r?.par[0]?.rol).toBe("baslik");
    expect(r?.secim).toEqual(s(0, 3));
  });

  it("keeps the runs of both when joining", () => {
    const par = isaretUygula(isaretUygula([P("a", "bir"), P("b", "iki")], s(0, 0, 0, 3), "k"), s(1, 0, 1, 3), "i");
    expect(geriSil(par, s(1, 0))?.par[0]?.parcalar).toEqual([{ metin: "bir", k: true }, { metin: "iki", i: true }]);
  });

  it("at the start of a list item it leaves the list instead; in the middle of text it is left to the browser", () => {
    const r = geriSil([P("a", "x"), P("b", "y", { liste: "madde" })], s(1, 0));
    expect(r?.par).toHaveLength(2);
    expect(r?.par[1]?.liste).toBeUndefined();
    expect(geriSil([P("a", "xy")], s(0, 1))).toBeNull();
    expect(geriSil([P("a", "xy")], s(0, 0))).toBeNull();
  });

  it("Delete at the end joins the next paragraph", () => {
    expect(duzMetin(ileriSil([P("a", "bir"), P("b", "iki")], s(0, 3))?.par ?? [])).toEqual(["biriki"]);
    expect(ileriSil([P("a", "bir"), P("b", "iki")], s(0, 1))).toBeNull();
  });
});

describe("yapıştırmak", () => {
  let n = 0;
  const yeniId = () => `y${++n}`;

  it("one pasted paragraph joins the text at the caret and brings its marks", () => {
    const r = yapistir([P("a", "başsonu")], s(0, 4), [{ metin: "ORTA", parcalar: [{ metin: "ORTA", k: true }] }], yeniId);
    expect(r.par[0]?.metin).toBe("başsORTAonu");
    expect(r.par[0]?.parcalar).toEqual([{ metin: "başs" }, { metin: "ORTA", k: true }, { metin: "onu" }]);
    expect(r.secim).toEqual(s(0, 8));
  });

  it("several paragraphs: the first joins, the last carries the rest, the lists and alignment come along", () => {
    const r = yapistir([P("a", "başsonu", { rol: "baslik" })], s(0, 4), [{ metin: "x" }, { metin: "madde", liste: "madde" }, { metin: "son", hiza: "orta" }], yeniId);
    expect(duzMetin(r.par)).toEqual(["başsx", "madde", "sononu"]);
    expect(r.par[0]?.rol).toBe("baslik");
    expect(r.par[1]).toMatchObject({ rol: "govde", liste: "madde" });
    expect(r.par[2]).toMatchObject({ rol: "govde", hiza: "orta" });
    expect(r.secim).toEqual(s(2, 3));
  });

  it("plain text splits on line breaks and leaves blank lines out", () => {
    expect(duzMetindenParagraflar("bir\r\n\r\niki\nüç")).toEqual([{ metin: "bir" }, { metin: "iki" }, { metin: "üç" }]);
    expect(duzMetindenParagraflar("")).toEqual([{ metin: "" }]);
  });
});

describe("paragraf biçimi", () => {
  it("alignment, indent (0 to 3) and lists apply to the selected paragraphs only", () => {
    const par = [P("a", "1"), P("b", "2"), P("c", "3")];
    const h = hizaUygula(par, s(0, 0, 1, 1), "orta");
    expect(h.map((p) => p.hiza)).toEqual(["orta", "orta", undefined]);
    let g = par;
    for (let i = 0; i < 5; i++) g = girintiUygula(g, s(2, 0), 1);
    expect(g[2]?.girinti).toBe(3);
    expect(girintiUygula(girintiUygula(g, s(2, 0), -1), s(2, 0), -1)[2]?.girinti).toBe(1);
    expect(girintiUygula(girintiUygula(par, s(0, 0), 1), s(0, 0), -1)[0]).not.toHaveProperty("girinti");
    const l = listeUygula(par, s(0, 0, 1, 0), "numara");
    expect(l.map((p) => p.liste)).toEqual(["numara", "numara", undefined]);
    expect(listeUygula(l, s(0, 0, 1, 0), "numara").map((p) => p.liste)).toEqual([undefined, undefined, undefined]);
    expect(listeUygula(l, s(0, 0, 1, 0), "madde").map((p) => p.liste)).toEqual(["madde", "madde", undefined]);
  });

  it("the style marks the role as chosen", () => {
    const r = rolUygula([P("a", "x")], s(0, 0), "baslik");
    expect(r[0]).toMatchObject({ rol: "baslik", rolSecildi: true });
  });

  it("Biçimi temizle removes marks in the selection and the paragraph format, and keeps the text and the role", () => {
    const par = hizaUygula(listeUygula(isaretUygula([P("a", "abcdef", { rol: "madde" })], s(0, 0, 0, 6), "k"), s(0, 0), "madde"), s(0, 0), "sag");
    const bir = bicimiTemizle(par, s(0, 1, 0, 3));
    expect(bir[0]).toEqual({ id: "a", rol: "madde", metin: "abcdef", parcalar: [{ metin: "a", k: true }, { metin: "bc" }, { metin: "def", k: true }] });
    const imlec = bicimiTemizle(par, s(0, 2));
    expect(imlec[0]).toEqual({ id: "a", rol: "madde", metin: "abcdef" });
  });
});

describe("liste işaretleri", () => {
  it("bullets, numbers counted per list and indent, restarted by an interruption", () => {
    const par = [
      P("a", "", { liste: "numara" }),
      P("b", "", { liste: "numara" }),
      P("c", "", { liste: "numara", girinti: 1 }),
      P("d", "", { liste: "numara", girinti: 1 }),
      P("e", "", { liste: "numara" }),
      P("f", ""),
      P("g", "", { liste: "numara" }),
      P("h", "", { liste: "madde" }),
    ];
    expect(listeIsaretleri(par)).toEqual(["1.", "2.", "1.", "2.", "3.", "", "1.", "•"]);
  });
});
