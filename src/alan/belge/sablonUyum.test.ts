import { describe, expect, it } from "vitest";
import { kagitKur } from "./kagit";
import { sablonKalibi, sablonaGeriDon, sablonaUygunMu, type SablonPar } from "./sablonUyum";

const P = (id: string, rol: string, metin: string): SablonPar => ({ id, rol, metin });

const SABLON: SablonPar[] = [
  P("b", "baslik", "[DOLDURULACAK: mahkeme]"),
  P("konu", "taraf", "KONU: [DOLDURULACAK: konu]"),
  P("acik", "bolum", "AÇIKLAMALAR"),
  P("a1", "madde", "1. [DOLDURULACAK: açıklama]"),
  P("a2", "madde", "2. [DOLDURULACAK: açıklama]"),
  P("sonuc-b", "bolum", "SONUÇ VE İSTEM"),
  P("sonuc", "govde", "[DOLDURULACAK: sonuç ve istem]"),
];

const kopya = (): SablonPar[] => SABLON.map((p) => ({ ...p }));

describe("sablonaUygunMu", () => {
  it("accepts the template as it is", () => {
    const r = sablonaUygunMu(SABLON, kopya());
    expect(r).toEqual({ uygun: true, sapmalar: [] });
  });

  it("accepts open parts that were filled, also with several paragraphs in an open paragraph", () => {
    const t = [
      P("b", "baslik", "ANKARA 3. ASLİYE HUKUK MAHKEMESİ’NE"),
      P("konu", "taraf", "KONU: Alacak talebi"),
      P("acik", "bolum", "AÇIKLAMALAR"),
      P("a1", "madde", "1. Davalı borcunu ödemedi."),
      P("a2", "madde", "2.   Vade 01.03.2026   tarihinde doldu."),
      P("sonuc-b", "bolum", "SONUÇ VE İSTEM"),
      P("s1", "govde", "Birinci istem."),
      P("s2", "govde", "İkinci istem."),
    ];
    expect(sablonaUygunMu(SABLON, t).uygun).toBe(true);
  });

  it("finds a fixed word that was changed", () => {
    const t = kopya();
    t[2] = P("acik", "bolum", "AÇIKLAMA");
    const r = sablonaUygunMu(SABLON, t);
    expect(r.uygun).toBe(false);
    expect(r.sapmalar).toHaveLength(1);
    expect(r.sapmalar[0]).toMatchObject({ yer: "Paragraf 3", beklenen: "AÇIKLAMALAR", bulunan: "AÇIKLAMA", tur: "degisti" });
  });

  it("is case sensitive and keeps the Turkish İ apart from I", () => {
    const t = kopya();
    t[5] = P("sonuc-b", "bolum", "SONUÇ VE ISTEM");
    expect(sablonaUygunMu(SABLON, t).uygun).toBe(false);
    const k = kopya();
    k[2] = P("acik", "bolum", "Açıklamalar");
    expect(sablonaUygunMu(SABLON, k).uygun).toBe(false);
  });

  it("finds a fixed paragraph that was deleted", () => {
    const t = kopya().filter((p) => p.id !== "sonuc-b");
    t[t.length - 1] = P("sonuc", "govde", "Hüküm verilmesini talep ederiz.");
    const r = sablonaUygunMu(SABLON, t);
    expect(r.uygun).toBe(false);
    expect(r.sapmalar).toHaveLength(1);
    expect(r.sapmalar[0]).toMatchObject({ tur: "eksik", beklenen: "SONUÇ VE İSTEM", bulunan: "" });
  });

  it("finds a paragraph that was added inside the fixed run", () => {
    const t = kopya();
    t.splice(3, 0, P("x", "govde", "Ek bir paragraf."));
    const r = sablonaUygunMu(SABLON, t);
    expect(r.uygun).toBe(false);
    expect(r.sapmalar).toEqual([{ yer: "Paragraf 4", beklenen: "", bulunan: "Ek bir paragraf.", tur: "fazla" }]);
  });

  it("finds a heading whose role was changed", () => {
    const t = kopya();
    t[2] = P("acik", "govde", "AÇIKLAMALAR");
    const r = sablonaUygunMu(SABLON, t);
    expect(r.uygun).toBe(false);
    expect(r.sapmalar[0]).toMatchObject({ tur: "rol", yer: "Paragraf 3" });
  });

  it("finds numbering that was changed", () => {
    const t = kopya();
    t[4] = P("a2", "madde", "3. İkinci açıklama");
    const r = sablonaUygunMu(SABLON, t);
    expect(r.uygun).toBe(false);
    expect(r.sapmalar[0]).toMatchObject({ yer: "Paragraf 5", tur: "degisti" });
  });

  it("finds a draft switched to another language", () => {
    const t = [
      P("b", "baslik", "THE COURT"),
      P("konu", "taraf", "SUBJECT: Claim"),
      P("acik", "bolum", "EXPLANATIONS"),
      P("a1", "madde", "1. The defendant did not pay."),
      P("a2", "madde", "2. Due date has passed."),
      P("sonuc-b", "bolum", "CONCLUSION AND REQUEST"),
      P("sonuc", "govde", "We request judgment."),
    ];
    const r = sablonaUygunMu(SABLON, t);
    expect(r.uygun).toBe(false);
    expect(r.sapmalar.length).toBeGreaterThanOrEqual(3);
  });

  it("works on a draft made by kagitKur, and lets the dosya's names be corrected", () => {
    const dosya = { tur: "dava" as const, kayitNo: "D-1", merci: "Ankara 3. Asliye Hukuk Mahkemesi", esas: "2026/1", konu: "Alacak", muvekkil: "Ayşe Yılmaz", sifat: "davacı", karsi: "Ali Veli", sorumlu: "Av. Can" };
    const taslak = kagitKur("t1", dosya, "Dilekçe", "", "2026-11-26", "u");
    const kalip = sablonKalibi(taslak.paragraflar);
    expect(sablonaUygunMu(kalip, taslak.paragraflar).uygun).toBe(true);
    const duzeltilmis = taslak.paragraflar.map((p) => (p.id === "taraf1" ? { ...p, metin: "DAVACI: Ayşe Yılmaz Kaya" } : p));
    expect(sablonaUygunMu(kalip, duzeltilmis).uygun).toBe(true);
    const bozuk = taslak.paragraflar.map((p) => (p.id === "acik" ? { ...p, metin: "AÇIKLAMA" } : p));
    expect(sablonaUygunMu(kalip, bozuk).uygun).toBe(false);
  });
});

describe("sablonaGeriDon", () => {
  it("returns the same paragraphs when the draft follows the template", () => {
    const t = kopya();
    expect(sablonaGeriDon(SABLON, t)).toEqual(t);
  });

  it("puts a changed fixed word back and keeps what was written in the open parts", () => {
    const t = [
      P("b", "baslik", "ANKARA MAHKEMESİ’NE"),
      P("konu", "taraf", "KkONU: Alacak"),
      P("acik", "bolum", "AÇIKLAMA"),
      P("a1", "madde", "1. Yazılan açıklama"),
      P("a2", "madde", "2. İkinci"),
      P("sonuc-b", "bolum", "SONUÇ VE İSTEM"),
      P("sonuc", "govde", "Hüküm istenir."),
    ];
    const r = sablonaGeriDon(SABLON, t);
    expect(r.find((p) => p.id === "acik")?.metin).toBe("AÇIKLAMALAR");
    expect(r.find((p) => p.id === "a1")?.metin).toBe("1. Yazılan açıklama");
    expect(r.find((p) => p.id === "b")?.metin).toBe("ANKARA MAHKEMESİ’NE");
    expect(r.find((p) => p.id === "sonuc")?.metin).toBe("Hüküm istenir.");
    expect(sablonaUygunMu(SABLON, r).uygun).toBe(true);
  });

  it("restores a deleted heading, removes an added paragraph and gives the role back", () => {
    const t = kopya();
    t[0] = P("b", "baslik", "ANKARA");
    t.splice(5, 1);
    t[5] = P("sonuc", "govde", "Hüküm istenir.");
    t.splice(3, 0, P("x", "govde", "Fazla"));
    t[2] = P("acik", "govde", "AÇIKLAMALAR");
    const r = sablonaGeriDon(SABLON, t);
    expect(r.map((p) => p.id)).toEqual(["b", "konu", "acik", "a1", "a2", "sonuc-b", "sonuc"]);
    expect(r[2]?.rol).toBe("bolum");
    expect(sablonaUygunMu(SABLON, r).uygun).toBe(true);
  });

  it("keeps the open value when the numbering was changed", () => {
    const t = kopya();
    t[4] = P("a2", "madde", "3. Yazı");
    const r = sablonaGeriDon(SABLON, t);
    expect(r[4]?.metin).toBe("2. Yazı");
  });
});
