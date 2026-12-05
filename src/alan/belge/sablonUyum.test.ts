import { describe, expect, it } from "vitest";
import { BELGE_TURLERI } from "./belgeTurleri";
import { kagitKur, type Sablon } from "./kagit";
import { sabitKalip, sablondanUzaklasir, sablonKalibi, sablonaDuzelt, sablonaGeriDon, sablonaUygunMu, type SablonPar } from "./sablonUyum";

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
  it("flags alignment changes in a locked paragraph",()=>{const p={id:"x",rol:"govde",metin:"Sabit metin."};expect(sablonaUygunMu([p],[{...p,hiza:"sag"}]).uygun).toBe(false);});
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

describe("sablonaGeriDon: the typed value of an open part stays when the fixed text around it was rewritten", () => {
  const T = [P("p", "govde", "Davalı borcunu [DOLDURULACAK: tarih] tarihinde vadesinde ödemedi, bu nedenle temerrüde düşmüştür.")];
  const gerikur = (sablon: SablonPar[], metin: string) => sablonaDuzelt(sablon, [P("p", "govde", metin)]);

  it("keeps the value when the fixed ending was rewritten", () => {
    const r = gerikur(T, "Davalı borcunu 01.03.2026 tarihinde vadesinde ödemedi, bu sebeple temerrüt oluşmuştur.");
    expect(r.paragraflar[0]?.metin).toBe("Davalı borcunu 01.03.2026 tarihinde vadesinde ödemedi, bu nedenle temerrüde düşmüştür.");
    expect(r.belirsiz).toEqual([]);
  });

  it("keeps the value when the fixed start was rewritten", () => {
    const S = [P("p", "govde", "Davacı müvekkilimiz alacağını [DOLDURULACAK: tutar] olarak talep etmektedir.")];
    const r = gerikur(S, "Müvekkilimiz alacağını 5.000 TL olarak talep etmektedir.");
    expect(r.paragraflar[0]?.metin).toBe("Davacı müvekkilimiz alacağını 5.000 TL olarak talep etmektedir.");
    expect(r.belirsiz).toEqual([]);
  });

  it("keeps two values in one paragraph when the ending was rewritten", () => {
    const S = [P("p", "govde", "[DOLDURULACAK: ad] ile [DOLDURULACAK: ad2] arasındaki sözleşme feshedilmiştir, taraflar bilgilendirilmiştir.")];
    const r = gerikur(S, "Ali ile Veli arasındaki sözleşme feshedilmiştir; taraflara bildirim yapıldı.");
    expect(r.paragraflar[0]?.metin).toBe("Ali ile Veli arasındaki sözleşme feshedilmiştir, taraflar bilgilendirilmiştir.");
    expect(r.belirsiz).toEqual([]);
  });

  it("keeps two values when the middle text is intact and the ending was rewritten", () => {
    const S = [P("p", "govde", "Tutar: [DOLDURULACAK: a] ve faiz: [DOLDURULACAK: b] ödenecektir.")];
    const r = gerikur(S, "Tutar: 100 TL ve faiz: %9 ödenecek durumdadır.");
    expect(r.paragraflar[0]?.metin).toBe("Tutar: 100 TL ve faiz: %9 ödenecektir.");
    expect(r.belirsiz).toEqual([]);
  });

  it("open part at the start: its value stays when the ending was rewritten", () => {
    const S = [P("p", "govde", "[DOLDURULACAK: kim] hakkında dava açılmasını talep ediyoruz sayın mahkemeden.")];
    const r = gerikur(S, "Ayşe Yılmaz hakkında dava açılmasını rica ediyoruz.");
    expect(r.paragraflar[0]?.metin).toBe("Ayşe Yılmaz hakkında dava açılmasını talep ediyoruz sayın mahkemeden.");
    expect(r.belirsiz).toEqual([]);
  });

  it("open part at the end: its value stays when the start was rewritten", () => {
    const S = [P("p", "govde", "Dava konusu taşınmazın adresi şudur: [DOLDURULACAK: adres]")];
    const r = gerikur(S, "Taşınmazın adresi şudur: Atatürk Cd. No:5, Çankaya");
    expect(r.paragraflar[0]?.metin).toBe("Dava konusu taşınmazın adresi şudur: Atatürk Cd. No:5, Çankaya");
    expect(r.belirsiz).toEqual([]);
  });

  it("open part in the middle with an intact start and a rewritten ending, punctuation and Turkish İ/ı in the value", () => {
    const r = gerikur(T, "Davalı borcunu İstanbul’da, “ılık” (1/2); 3,5 tarihinde vadesinde ödemedi, nedeni belirsiz kalmıştır.");
    expect(r.paragraflar[0]?.metin).toBe("Davalı borcunu İstanbul’da, “ılık” (1/2); 3,5 tarihinde vadesinde ödemedi, bu nedenle temerrüde düşmüştür.");
  });

  it("a value that looks like the template ending is kept, the real ending is found from the end", () => {
    const S = [P("p", "govde", "Kayıt: [DOLDURULACAK: not] işlem tamamlanmıştır.")];
    const r = gerikur(S, "Kayıt: işlem tamamlanmıştır. işlem tamamlanmıştır.");
    expect(r.paragraflar[0]?.metin).toBe("Kayıt: işlem tamamlanmıştır. işlem tamamlanmıştır.");
  });

  it("a rewritten ending whose start shows up twice is told as unsure, never guessed", () => {
    const r = gerikur(T, "Davalı borcunu şu şekilde tarihinde vadesinde ödemedi, tarihinde vadesinde ödemedi, sayılır.");
    expect(r.belirsiz).toHaveLength(1);
    expect(r.belirsiz[0]).toMatchObject({ belirsiz: true, yer: "Paragraf 1" });
    expect(r.paragraflar[0]?.metin).toBe(T[0]?.metin);
  });

  it("an open part left empty gets its mark back", () => {
    const r = gerikur(T, "Davalı borcunu  tarihinde vadesinde ödemedi, bu sebeple temerrüt oluşmuştur.");
    expect(r.paragraflar[0]?.metin).toBe(T[0]?.metin);
    expect(r.belirsiz).toEqual([]);
  });

  it("when the open part cannot be told after a rewrite, the paragraph is restored and the old text is returned as a note", () => {
    const r = gerikur(T, "Bu alacak hiç ödenmemiş olup 01.03.2026 vadeli olduğundan temerrüt vardır.");
    expect(r.paragraflar[0]?.metin).toBe(T[0]?.metin);
    expect(r.belirsiz).toEqual([{ id: "p", yer: "Paragraf 1", mevcut: "Bu alacak hiç ödenmemiş olup 01.03.2026 vadeli olduğundan temerrüt vardır.", belirsiz: true }]);
    expect(sablonaUygunMu(T, r.paragraflar).uygun).toBe(true);
  });
});

describe("an assistant version and the şablon (2.33)", () => {
  // a template with no marked place: the paper was only written after its example
  const ISARETSIZ: SablonPar[] = [P("1", "govde", "Sayın ilgili,"), P("2", "govde", "Aşağıdaki hususu bilgilerinize sunarız.")];
  const yazilan = (): SablonPar[] => [P("p1", "govde", "Davacı mermer bedelini ayrı ayrı belirtmiştir."), P("p2", "govde", "Montaj işi üstlenilmemiştir.")];
  const degis = (par: SablonPar[], id: string, metin: string) => par.map((p) => (p.id === id ? { ...p, metin } : p));
  const dolu = (): SablonPar[] => [
    P("b", "baslik", "ANKARA 3. ASLİYE HUKUK MAHKEMESİ’NE"),
    P("konu", "taraf", "KONU: Alacak talebi"),
    P("acik", "bolum", "AÇIKLAMALAR"),
    P("a1", "madde", "1. Davalı borcunu ödemedi."),
    P("ek", "govde", "Avukatın kendi eklediği paragraf burada durur."),
    P("a2", "madde", "2. Vade doldu."),
    P("sonuc-b", "bolum", "SONUÇ VE İSTEM"),
    P("s", "govde", "Kabulünü isteriz."),
  ];

  it("a template with no marked place has no fixed text to guard", () => {
    expect(sabitKalip(ISARETSIZ)).toBeUndefined();
    expect(sabitKalip(undefined)).toBeUndefined();
    expect(sabitKalip(SABLON)).toBe(SABLON);
    expect(sablondanUzaklasir(ISARETSIZ, yazilan(), degis(yazilan(), "p1", "Davacı bedeli ayrı ayrı bildirmiştir."))).toBe(false);
  });

  it("every built-in paper with a check marks open places, so it keeps its guard", () => {
    for (const tur of BELGE_TURLERI.filter((t) => t.kalipVar)) {
      const dosya = { tur: "dava" as const, kayitNo: "", merci: "", esas: "", konu: "", muvekkil: "", sifat: "", karsi: "", sorumlu: "" };
      expect(sabitKalip(kagitKur("b1", dosya, tur.ad as Sablon, "", "2026-12-05T10:00:00Z", "oturum").kalip), tur.ad).toBeDefined();
    }
  });

  it("a paragraph the lawyer added can be reworded", () => {
    expect(sablonaUygunMu(SABLON, dolu()).sapmalar.map((s) => s.tur)).toEqual(["fazla"]);
    expect(sablondanUzaklasir(SABLON, dolu(), degis(dolu(), "ek", "Avukatın eklediği bu paragraf yeniden yazıldı."))).toBe(false);
  });

  it("a fixed paragraph that already left the template can be reworded again", () => {
    const once = degis(dolu(), "acik", "AÇIKLAMALARIMIZ");
    expect(sablondanUzaklasir(SABLON, once, degis(once, "acik", "AÇIKLAMALARIMIZ VE DELİLLERİMİZ"))).toBe(false);
  });

  it("a fixed text that still stands is not given up", () => {
    expect(sablondanUzaklasir(SABLON, dolu(), degis(dolu(), "acik", "OLAYLAR"))).toBe(true);
    const hizali = dolu().map((p) => (p.id === "acik" ? { ...p, hiza: "sag" as const } : p));
    expect(sablondanUzaklasir(SABLON, hizali, degis(hizali, "acik", "OLAYLAR"))).toBe(true);
  });

  it("a paragraph where the template has none is not added", () => {
    const iki = dolu().flatMap((p) => (p.id === "ek" ? [p, P("ek2", "govde", "Bir paragraf daha.")] : [p]));
    expect(sablondanUzaklasir(SABLON, dolu(), iki)).toBe(true);
  });
});
