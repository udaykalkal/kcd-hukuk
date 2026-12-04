import { describe, expect, it } from "vitest";
import { BELGE_TURLERI, BELGE_TURLERI_TUMU, YENI_BELGE_TURLERI, baslatmaEksigi, belgeTuruBul, sablonlariSirala, tarafParagraflari, turlerDosyaIcin } from "./belgeTurleri";
import { alanlar, kagitKur, mahkemeBasligi, taraflar, type KagitDosya } from "./kagit";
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

// ── 16-K1-08 (G1): counsel directly under our own client, in every skeleton, on every side ──────────────────────────
const BAGLAM = (d: KagitDosya) => ({ dosya: d, taraf: taraflar(d), mahkeme: "X", bos: (e: string) => `[DOLDURULACAK: ${e}]`, dolu: (v: string, e: string) => (v.trim() ? v : `[DOLDURULACAK: ${e}]`), esas: "1" });
const SATIRLAR = (d: KagitDosya): string[] => tarafParagraflari(BAGLAM(d)).map((x) => x.metin);

/** Every kind of file with every side our client can have: [file kind, side, label of ours, label of the other side, counsel word]. */
const YANLAR: readonly (readonly [KagitDosya["tur"], string, string, string, string])[] = [
  ["dava", "Davacı", "DAVACI", "DAVALI", "VEKİLİ"],
  ["dava", "Davalı", "DAVALI", "DAVACI", "VEKİLİ"],
  ["icra", "Alacaklı", "ALACAKLI", "BORÇLU", "VEKİLİ"],
  ["icra", "Borçlu", "BORÇLU", "ALACAKLI", "VEKİLİ"],
  ["sorusturma", "Müşteki", "MÜŞTEKİ", "ŞÜPHELİ", "VEKİLİ"],
  ["sorusturma", "Şüpheli", "ŞÜPHELİ", "MÜŞTEKİ", "MÜDAFİİ"],
  ["sorusturma", "Sanık", "SANIK", "MÜŞTEKİ", "MÜDAFİİ"],
  // 2.24: a criminal trial is a "dava" file: the accused has a müdafi there too, and is never printed as "davalı"
  ["dava", "Sanık", "SANIK", "MÜŞTEKİ", "MÜDAFİİ"],
  ["dava", "Suça sürüklenen çocuk", "SUÇA SÜRÜKLENEN ÇOCUK", "MÜŞTEKİ", "MÜDAFİİ"],
  ["dava", "Katılan", "KATILAN", "SANIK", "VEKİLİ"],
  ["dava", "Müşteki", "MÜŞTEKİ", "SANIK", "VEKİLİ"],
  ["sorusturma", "Suça sürüklenen çocuk", "SUÇA SÜRÜKLENEN ÇOCUK", "MÜŞTEKİ", "MÜDAFİİ"],
  ["arabuluculuk", "Başvuran", "BAŞVURAN", "KARŞI TARAF", "VEKİLİ"],
  ["arabuluculuk", "Karşı taraf", "KARŞI TARAF", "BAŞVURAN", "VEKİLİ"],
];

describe("counsel under our own client, every file kind and side", () => {
  it.each(YANLAR)("%s / %s: our client is labelled %s, the other side %s, and the line %s sits directly under our client", (tur, sifat, bizEtiket, karsiEtiket, vekilSozu) => {
    const d = DOSYA(tur, { sifat, muvekkil: "Bizim Müvekkil", karsi: "Öbür Taraf", sorumlu: "Av. Can" });
    const s = SATIRLAR(d);
    expect(s).toHaveLength(3);
    const biz = s.findIndex((x) => x.startsWith(`${bizEtiket}: Bizim Müvekkil`));
    const karsi = s.findIndex((x) => x.startsWith(`${karsiEtiket}: Öbür Taraf`));
    const vekil = s.findIndex((x) => x.startsWith(`${vekilSozu}: Av. Can`));
    expect([biz, karsi, vekil].every((i) => i >= 0), JSON.stringify(s)).toBe(true);
    expect(vekil, JSON.stringify(s)).toBe(biz + 1);
  });

  it("the unvan of the signature names our side too: counsel of a suspect or accused is 'müdafii'", () => {
    expect(taraflar(DOSYA("sorusturma", { sifat: "Şüpheli" })).unvan).toBe("Şüpheli müdafii");
    expect(taraflar(DOSYA("sorusturma", { sifat: "Sanık" })).unvan).toBe("Sanık müdafii");
    expect(taraflar(DOSYA("sorusturma", { sifat: "Müşteki" })).unvan).toBe("Müşteki vekili");
    expect(taraflar(DOSYA("dava", { sifat: "Sanık" })).unvan).toBe("Sanık müdafii");
    expect(taraflar(DOSYA("dava", { sifat: "Katılan" })).unvan).toBe("Katılan vekili");
    expect(taraflar(DOSYA("dava", { sifat: "Davalı" })).unvan).toBe("Davalı vekili");
    expect(taraflar(DOSYA("arabuluculuk", { sifat: "Karşı taraf" })).unvan).toBe("Karşı taraf vekili");
    expect(taraflar(DOSYA("icra", { sifat: "Borçlu" })).unvan).toBe("Borçlu vekili");
  });

  it("the side words: sanık, karşı taraf, aleyhine, ihbar olunan, borçlu, davalı, şüpheli all mean the other side of the court", () => {
    for (const s of ["Davalı", "davalı", "Borçlu", "Şüpheli", "ŞÜPHELİ", "Sanık", "sanık", "Karşı taraf", "Karşı Taraf", "X aleyhine", "İhbar olunan", "ihbar olunan"]) {
      expect(taraflar(DOSYA("dava", { sifat: s })).adIki, s).toBe("Ayşe Yılmaz");
    }
    for (const s of ["Davacı", "Alacaklı", "Müşteki", "Başvuran", "", "Mağdur"]) expect(taraflar(DOSYA("dava", { sifat: s })).adBir, s).toBe("Ayşe Yılmaz");
  });

  it("every skeleton with parties puts the counsel line under our client (defendant and suspect files)", () => {
    const kontrol = (ad: string, d: KagitDosya, bizEtiket: string) => {
      const p = kur(ad, d).paragraflar.map((x) => x.metin);
      const i = p.findIndex((x) => x.startsWith(`${bizEtiket}: Ayşe Yılmaz`));
      expect(i, `${ad} ${JSON.stringify(p.slice(0, 7))}`).toBeGreaterThanOrEqual(0);
      expect(p[i + 1], ad).toMatch(/^(VEKİLİ|MÜDAFİİ): /);
    };
    kontrol("Dava dilekçesi", DOSYA("dava", { sifat: "Davalı" }), "DAVALI");
    kontrol("Cevap dilekçesi", DOSYA("dava", { sifat: "Davalı" }), "DAVALI");
    kontrol("Cevap dilekçesi", DOSYA("dava", { sifat: "Davacı" }), "DAVACI");
    kontrol("İtiraz dilekçesi", DOSYA("icra", { sifat: "Alacaklı" }), "ALACAKLI");
    kontrol("İtiraz dilekçesi", DOSYA("icra", { sifat: "Borçlu" }), "BORÇLU");
    kontrol("Soruşturma dilekçesi", DOSYA("sorusturma", { sifat: "Müşteki" }), "MÜŞTEKİ");
    kontrol("Soruşturma dilekçesi", DOSYA("sorusturma", { sifat: "Şüpheli" }), "ŞÜPHELİ");
    kontrol("Soruşturma dilekçesi", DOSYA("sorusturma", { sifat: "Sanık" }), "SANIK");
    kontrol("İstinaf dilekçesi", DOSYA("dava", { sifat: "Davalı" }), "DAVALI");
    kontrol("Temyiz dilekçesi", DOSYA("sorusturma", { sifat: "Sanık" }), "SANIK");
    kontrol("Bilirkişi raporuna itiraz", DOSYA("icra", { sifat: "Borçlu" }), "BORÇLU");
    expect(kur("Soruşturma dilekçesi", DOSYA("sorusturma", { sifat: "Şüpheli" })).paragraflar.map((x) => x.metin).join("\n")).not.toContain("VEKİLİ:");
  });
});

describe("the court header: the vowel is fixed, the apostrophe stays (D9)", () => {
  const D = (tur: KagitDosya["tur"], merci: string) => mahkemeBasligi(DOSYA(tur, { merci }));
  it("front vowels take 'NE', back vowels 'NA', in every kind of file", () => {
    expect(D("dava", "Ankara 3. Asliye Hukuk Mahkemesi")).toBe("ANKARA 3. ASLİYE HUKUK MAHKEMESİ’NE");
    expect(D("icra", "Ankara 5. İcra Dairesi")).toBe("ANKARA 5. İCRA DAİRESİ’NE");
    expect(D("icra", "Ankara İcra Müdürlüğü")).toBe("ANKARA İCRA MÜDÜRLÜĞÜ’NE");
    expect(D("sorusturma", "Ankara Cumhuriyet Başsavcılığı")).toBe("ANKARA CUMHURİYET BAŞSAVCILIĞI’NA");
    expect(D("sorusturma", "Ankara Sulh Ceza Hakimliği")).toBe("ANKARA SULH CEZA HAKİMLİĞİ’NE");
    expect(D("arabuluculuk", "Ankara Arabuluculuk Bürosu")).toBe("ANKARA ARABULUCULUK BÜROSU’NA");
  });
  it("a name that already ends in the suffix is left as it is; an empty one is a gap", () => {

    expect(D("dava", "ANKARA MAHKEMESİ’NE")).toBe("ANKARA MAHKEMESİ’NE");
    expect(D("arabuluculuk", "")).toBe("[DOLDURULACAK: arabuluculuk bürosu]");
    expect(D("icra", "")).toBe("[DOLDURULACAK: icra dairesi]");
    expect(D("dava", "")).toBe("[DOLDURULACAK: mahkeme]");
  });
});

describe("the three new skeletons", () => {
  it("are kept beside the dialog's list, which stays as it was; the full list has them after Soruşturma dilekçesi", () => {
    expect(YENI_BELGE_TURLERI.map((t) => t.ad)).toEqual(["İstinaf dilekçesi", "Temyiz dilekçesi", "Bilirkişi raporuna itiraz"]);
    expect(BELGE_TURLERI.some((t) => YENI_BELGE_TURLERI.includes(t))).toBe(false);
    const adlar = BELGE_TURLERI_TUMU.map((t) => t.ad);
    expect(adlar).toHaveLength(16);
    expect(adlar.slice(4, 8)).toEqual(["Soruşturma dilekçesi", "İstinaf dilekçesi", "Temyiz dilekçesi", "Bilirkişi raporuna itiraz"]);
    expect(new Set(BELGE_TURLERI_TUMU.map((t) => t.id)).size).toBe(16);
    expect(belgeTuruBul("istinaf-dilekcesi")?.ad).toBe("İstinaf dilekçesi");
  });
  it("İstinaf dilekçesi: the appeal court, the decision, the parties, the grounds, the request, nothing legal invented", () => {
    const t = kur("İstinaf dilekçesi");
    const y = t.paragraflar.map((p) => p.metin).join("\n");
    for (const s of ["[DOLDURULACAK: istinaf mahkemesi dairesi]", "KARARI VEREN MAHKEME: Ankara 3. Asliye Hukuk Mahkemesi", "DAVACI: Ayşe Yılmaz", "VEKİLİ: Av. Can", "DAVALI: Ali Veli", "İSTİNAF NEDENLERİ", "SONUÇ VE İSTEM"]) expect(y).toContain(s);
    expect(t.sablon).toBe("İstinaf dilekçesi");
    expect(t.kalip?.length).toBeGreaterThan(5);
  });
  it("Temyiz dilekçesi and Bilirkişi raporuna itiraz", () => {
    const y = yazi("Temyiz dilekçesi");
    for (const s of ["[DOLDURULACAK: yargıtay dairesi]", "TEMYİZ NEDENLERİ", "SONUÇ VE İSTEM", "VEKİLİ: Av. Can"]) expect(y).toContain(s);
    const b = yazi("Bilirkişi raporuna itiraz");
    for (const s of ["ANKARA 3. ASLİYE HUKUK MAHKEMESİ’NE", "BİLİRKİŞİ RAPORUNA İTİRAZLARIMIZ", "1. [DOLDURULACAK: itiraz]", "SONUÇ VE İSTEM"]) expect(b).toContain(s);
  });
  it("the three build with no dosya data: gaps only, nothing invented", () => {
    for (const ad of ["İstinaf dilekçesi", "Temyiz dilekçesi", "Bilirkişi raporuna itiraz"]) {
      const y = yazi(ad, BOS);
      expect(y, ad).toContain("[DOLDURULACAK:");
      expect(y, ad).not.toMatch(/undefined|null/);
    }
  });
});

describe("turlerDosyaIcin with a context (16-K1-09): first = best fit", () => {
  const ad = (l: readonly { ad: string }[]) => l.map((t) => t.ad);
  it("without the second argument it answers exactly as before (the 13)", () => {
    expect(turlerDosyaIcin("dava")).toHaveLength(11);
    expect(turlerDosyaIcin(null)).toHaveLength(13);
  });
  it("a Davalı client in a dava sees the cevap dilekçesi first, a Davacı client the dava dilekçesi", () => {
    expect(ad(turlerDosyaIcin("dava", { taraf: "Davalı" }))[0]).toBe("Cevap dilekçesi");
    expect(ad(turlerDosyaIcin("dava", { taraf: "Davacı" }))[0]).toBe("Dava dilekçesi");
    const davali = ad(turlerDosyaIcin("dava", { taraf: "Davalı" }));
    expect(davali.indexOf("Dava dilekçesi")).toBeGreaterThan(davali.indexOf("Cevap dilekçesi"));
  });
  it("an icra file: the debtor sees the itiraz dilekçesi first", () => {
    expect(ad(turlerDosyaIcin("icra", { taraf: "Borçlu" }))[0]).toBe("İtiraz dilekçesi");
    expect(ad(turlerDosyaIcin("icra", { taraf: "Alacaklı" }))[0]).toBe("Beyan dilekçesi");
  });
  it("an open deadline outranks the side, and the three appeal kinds can come first", () => {
    expect(ad(turlerDosyaIcin("dava", { taraf: "Davacı", acikSure: "İstinaf süresi" }))[0]).toBe("İstinaf dilekçesi");
    expect(ad(turlerDosyaIcin("dava", { taraf: "Davalı", acikSure: "Temyiz süresi" }))[0]).toBe("Temyiz dilekçesi");
    expect(ad(turlerDosyaIcin("dava", { acikSure: "Bilirkişi raporuna itiraz" }))[0]).toBe("Bilirkişi raporuna itiraz");
  });
  it("only the kinds that fit the file kind are listed, in a stable order for the rest", () => {
    const l = ad(turlerDosyaIcin("arabuluculuk", { taraf: "Başvuran" }));
    expect(l).toEqual(["İhtarname", "Sözleşme", "Rapor / görüş", "Karşılaştırma", "Delil incelemesi", "Ek dosyası", "Yazışma", "Boş sayfa"]);
  });
  it("office templates are ranked by the same words in their names", () => {
    const sablonlar = [{ ad: "Dava dilekçesi 2024" }, { ad: "Genel mektup" }, { ad: "Cevap örneği" }];
    expect(sablonlariSirala(sablonlar, "dava", { taraf: "Davalı" }).map((s) => s.ad)).toEqual(["Cevap örneği", "Genel mektup", "Dava dilekçesi 2024"]);
    expect(sablonlariSirala(sablonlar, "dava").map((s) => s.ad)).toEqual(["Dava dilekçesi 2024", "Genel mektup", "Cevap örneği"]);
  });
});
