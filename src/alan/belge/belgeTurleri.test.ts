import { describe, expect, it } from "vitest";
import { BELGE_TURLERI, baslatmaEksigi, belgeTuruBul, turlerDosyaIcin } from "./belgeTurleri";
import { alanlar, kagitKur, type KagitDosya } from "./kagit";
import { sablonaUygunMu } from "./sablonUyum";

const DOSYA = (tur: KagitDosya["tur"], ek: Partial<KagitDosya> = {}): KagitDosya => ({
  tur,
  kayitNo: "D-1",
  merci: "Ankara 3. Asliye Hukuk Mahkemesi",
  esas: "2026/1",
  konu: "Alacak",
  muvekkil: "Ayşe Yılmaz",
  sifat: "davacı",
  karsi: "Ali Veli",
  sorumlu: "Av. Can",
  ...ek,
});
const BOS: KagitDosya = DOSYA("dava", { kayitNo: "", merci: "", esas: "", konu: "", muvekkil: "", karsi: "", sorumlu: "", sifat: "" });
const kur = (ad: string, d: KagitDosya = DOSYA("dava")) => kagitKur("t", d, ad as never, "", "2026-11-26", "u");
const yazi = (ad: string, d?: KagitDosya) => kur(ad, d).paragraflar.map((p) => p.metin).join("\n");

describe("the list of kinds", () => {
  it("has the supported kinds, each with a name, a one-line description and unique ids", () => {
    expect(BELGE_TURLERI.map((t) => t.ad)).toEqual(["Dava dilekçesi", "Cevap dilekçesi", "Beyan dilekçesi", "İtiraz dilekçesi", "Soruşturma dilekçesi", "İhtarname", "Sözleşme", "Rapor / görüş", "Karşılaştırma", "Delil incelemesi", "Ek dosyası", "Yazışma", "Boş sayfa"]);
    expect(new Set(BELGE_TURLERI.map((t) => t.id)).size).toBe(13);
    for (const t of BELGE_TURLERI) expect(t.kisa.length).toBeGreaterThan(10);
  });

  it("filters by dosya türü; before a dosya is chosen all show", () => {
    expect(turlerDosyaIcin(null)).toHaveLength(13);
    expect(turlerDosyaIcin("dava").map((t) => t.ad)).toEqual(["Dava dilekçesi", "Cevap dilekçesi", "Beyan dilekçesi", "İhtarname", "Sözleşme", "Rapor / görüş", "Karşılaştırma", "Delil incelemesi", "Ek dosyası", "Yazışma", "Boş sayfa"]);
    expect(turlerDosyaIcin("icra").map((t) => t.ad)).toEqual(["Beyan dilekçesi", "İtiraz dilekçesi", "İhtarname", "Sözleşme", "Rapor / görüş", "Karşılaştırma", "Delil incelemesi", "Ek dosyası", "Yazışma", "Boş sayfa"]);
    expect(turlerDosyaIcin("sorusturma").map((t) => t.ad)).toEqual(["Soruşturma dilekçesi", "İhtarname", "Sözleşme", "Rapor / görüş", "Karşılaştırma", "Delil incelemesi", "Ek dosyası", "Yazışma", "Boş sayfa"]);
    expect(turlerDosyaIcin("arabuluculuk").map((t) => t.ad)).toEqual(["İhtarname", "Sözleşme", "Rapor / görüş", "Karşılaştırma", "Delil incelemesi", "Ek dosyası", "Yazışma", "Boş sayfa"]);
  });

  it("says what is missing before a draft can start", () => {
    expect(baslatmaEksigi(undefined, true)).toBe("Önce belge türünü seçin.");
    expect(baslatmaEksigi(belgeTuruBul("Dava dilekçesi"), false)).toBe("Bu tür için önce hangi dosya olduğunu seçin.");
    expect(baslatmaEksigi(belgeTuruBul("Dava dilekçesi"), true)).toBe("");
    expect(baslatmaEksigi(belgeTuruBul("Sözleşme"), false)).toBe("");
  });

  it("maps the old five names to the new kinds", () => {
    expect(belgeTuruBul("Dilekçe")?.ad).toBe("Dava dilekçesi");
    expect(belgeTuruBul("Talep")?.ad).toBe("Beyan dilekçesi");
    expect(belgeTuruBul("İhtarname")?.ad).toBe("İhtarname");
    expect(belgeTuruBul("Sözleşme")?.ad).toBe("Sözleşme");
    expect(belgeTuruBul("Şablonsuz")?.ad).toBe("Boş sayfa");
    expect(belgeTuruBul("bilinmeyen")).toBeUndefined();
    expect(kur("Şablonsuz").sablon).toBe("Boş sayfa");
    expect(kur("Dilekçe").sablon).toBe("Dava dilekçesi");
  });
});

describe("each kind builds its own skeleton", () => {
  it("Dava dilekçesi: heading, parties, açıklamalar, hukuki sebepler, deliller, sonuç, imza", () => {
    const y = yazi("Dava dilekçesi");
    for (const s of ["ANKARA 3. ASLİYE HUKUK MAHKEMESİ’NE", "DOSYA NO: 2026/1 E.", "DAVACI: Ayşe Yılmaz", "VEKİLİ: Av. Can", "DAVALI: Ali Veli", "KONU: Alacak", "AÇIKLAMALAR", "HUKUKİ SEBEPLER", "DELİLLER", "SONUÇ VE İSTEM", "Davacı vekili"]) expect(y).toContain(s);
    expect(alanlar(kur("Dava dilekçesi"))).toEqual(["açıklama", "ilgili tarih", "hukuki sebepler", "deliller", "sonuç ve istem"]);
  });

  it("Cevap dilekçesi puts the davalı first and says CEVAPLARIMIZ", () => {
    const y = yazi("Cevap dilekçesi");
    expect(y.indexOf("DAVALI: Ali Veli")).toBeLessThan(y.indexOf("DAVACI: Ayşe Yılmaz"));
    expect(y).toContain("CEVAPLARIMIZ");
    expect(y).toContain("HUKUKİ SEBEPLER");
    expect(y).toContain("DELİLLER");
    expect(y).not.toContain("AÇIKLAMALAR");
  });

  it("Beyan dilekçesi is short and works in an icra dosya too", () => {
    const y = yazi("Beyan dilekçesi", DOSYA("icra", { merci: "Ankara 5. İcra Dairesi", sifat: "alacaklı" }));
    expect(y).toContain("ANKARA 5. İCRA DAİRESİ’NE");
    for (const s of ["DOSYA NO", "SUNAN: Ayşe Yılmaz", "KONU", "AÇIKLAMALAR", "SONUÇ"]) expect(y).toContain(s);
    expect(y).not.toContain("DELİLLER");
  });

  it("İtiraz dilekçesi goes to the icra dairesi with alacaklı and borçlu, whatever the dosya's own label", () => {
    const y = yazi("İtiraz dilekçesi", DOSYA("icra", { merci: "Ankara 5. İcra Dairesi", sifat: "borçlu" }));
    expect(y).toContain("ALACAKLI: Ali Veli");
    expect(y).toContain("BORÇLU: Ayşe Yılmaz");
    expect(y).toContain("İTİRAZ NEDENLERİ");
    expect(yazi("İtiraz dilekçesi", BOS)).toContain("[DOLDURULACAK: icra dairesi]");
  });

  it("Soruşturma dilekçesi goes to the savcılık with müşteki and şüpheli", () => {
    const y = yazi("Soruşturma dilekçesi", DOSYA("sorusturma", { merci: "Ankara Cumhuriyet Başsavcılığı", esas: "2026/77 Soruşturma", sifat: "müşteki" }));
    expect(y).toContain("ANKARA CUMHURİYET BAŞSAVCILIĞI’NA");
    for (const s of ["SORUŞTURMA NO", "MÜŞTEKİ: Ayşe Yılmaz", "ŞÜPHELİ: Ali Veli", "OLAY", "DELİLLER", "NETİCE VE TALEP"]) expect(y).toContain(s);
  });

  it("İhtarname has no court heading and a noterlik gap", () => {
    const t = kur("İhtarname");
    expect(t.paragraflar[0]?.metin).toBe("İHTARNAME");
    const y = yazi("İhtarname");
    for (const s of ["[DOLDURULACAK: noterlik]", "KEŞİDECİ: Ayşe Yılmaz", "MUHATAP: Ali Veli", "KONU: Alacak", "AÇIKLAMALAR", "İHTAR"]) expect(y).toContain(s);
    expect(y).not.toContain("DOSYA NO");
    expect(y).not.toContain("MAHKEME");
  });

  it("Sözleşme has the sections and one signature block for each party; it builds without a dosya", () => {
    const t = kur("Sözleşme", BOS);
    const y = t.paragraflar.map((p) => p.metin).join("\n");
    for (const s of ["SÖZLEŞME", "TARAFLAR", "BEDEL VE ÖDEME", "SÜRE", "GENEL HÜKÜMLER", "[DOLDURULACAK: birinci taraf]", "[DOLDURULACAK: ikinci taraf]"]) expect(y).toContain(s);
    expect(t.paragraflar.filter((p) => p.rol === "imza")).toHaveLength(2);
  });

  it("Boş sayfa is exactly one empty body paragraph with no pattern", () => {
    const t = kur("Boş sayfa");
    expect(t.paragraflar).toEqual([{ id: "p1", rol: "govde", metin: "" }]);
    expect(t.kalip).toBeUndefined();
    expect(t.ad).toBe("Boş sayfa");
  });

  it("a typed instruction becomes a proposal on the first article, or on the body of a blank page", () => {
    const a = kagitKur("t", DOSYA("dava"), "Cevap dilekçesi", "Kısa talimat", "2026-11-26", "u");
    expect(a.oneri).toMatchObject({ paragrafId: "a1", yeni: "Kısa talimat" });
    const b = kagitKur("t", BOS, "Boş sayfa", "Kısa talimat", "2026-11-26", "u");
    expect(b.oneri).toMatchObject({ paragrafId: "p1", yeni: "Kısa talimat" });
    expect(kur("Dava dilekçesi").oneri).toBeUndefined();
  });
});

describe("the Şablona uygun check works for every structured kind", () => {
  const durumlar: [string, KagitDosya][] = [
    ["Dava dilekçesi", DOSYA("dava")],
    ["Cevap dilekçesi", DOSYA("dava")],
    ["Beyan dilekçesi", DOSYA("icra")],
    ["İtiraz dilekçesi", DOSYA("icra")],
    ["Soruşturma dilekçesi", DOSYA("sorusturma")],
    ["İhtarname", DOSYA("dava")],
    ["Sözleşme", DOSYA("dava")],
  ];
  for (const [ad, dosya] of durumlar) {
    it(`${ad}: a fresh draft conforms, a broken heading does not`, () => {
      const t = kur(ad, dosya);
      expect(t.kalip?.length).toBe(t.paragraflar.length);
      expect(sablonaUygunMu(t.kalip!, t.paragraflar).uygun).toBe(true);
      const bozuk = t.paragraflar.map((p) => (p.rol === "bolum" ? { ...p, metin: `${p.metin} X` } : p));
      expect(sablonaUygunMu(t.kalip!, bozuk).uygun).toBe(false);
    });
  }

  it("the fixed title of an ihtarname is fixed, not an open court line", () => {
    const t = kur("İhtarname");
    expect(t.kalip?.[0]?.metin).toBe("İHTARNAME");
    const duzelt = t.paragraflar.map((p, i) => (i === 0 ? { ...p, metin: "İHTAR" } : p));
    expect(sablonaUygunMu(t.kalip!, duzelt).uygun).toBe(false);
  });
});
