import { describe, expect, it } from "vitest";
import { katla as cekirdekKatla } from "../../cekirdek/katla";
import { emsalSorgusu, katla } from "./emsalSorgu";

describe("emsalSorgusu", () => {
  it("folds Turkish letters like the search service", () => {
    expect(katla("İŞÇİ Ağır ığ")).toBe("isci agir ig");
  });

  it("labour: names the concepts and the article, drops names, amounts and dates", () => {
    const r = emsalSorgusu(
      "Müvekkil Ahmet Yılmaz, 12.03.2021 tarihinde işveren tarafından haksız yere işten çıkarılmış; 4857 sayılı İş Kanunu'nun 17. maddesi uyarınca ihbar tazminatı ve kıdem tazminatı olarak 85.400,00 TL talep edilmektedir.",
      { tur: "Dilekçe", taraflar: ["Ahmet Yılmaz", "Örnek Tekstil A.Ş."] },
    );
    expect(r.terimler).toEqual(expect.arrayContaining(["kıdem tazminatı", "ihbar tazminatı", "4857 sayılı İş Kanunu 17"]));
    expect(r.sorgu).not.toMatch(/Ahmet|Yılmaz|\b85\b|2021|\bTL\b|Örnek/);
    expect(r.mahkeme).toBe("Yargıtay 9. Hukuk Dairesi");
    expect(r.sorgu).toBe(r.terimler.join(" "));
  });

  it("labour: overtime proof, with a bare 'm.' reference tied to the law of the concept", () => {
    const r = emsalSorgusu("Davacı haftada 6 gün ve günde 11 saat çalışmış olup fazla mesai ücreti ödenmemiştir (m.41). Bordrolarda tahakkuk bulunmamaktadır.", {});
    expect(r.terimler).toContain("fazla çalışma ücreti");
    expect(r.terimler).toContain("4857 sayılı İş Kanunu 41");
    expect(r.terimler.length).toBeLessThanOrEqual(4);
  });

  it("labour: a short selection leans on the court heading and the paragraphs around it", () => {
    const r = emsalSorgusu("Bu talep kabul edilmelidir.", {
      tur: "Dilekçe",
      basliklar: ["ANKARA 5. İŞ MAHKEMESİ'NE"],
      konu: "İşe iade ve boşta geçen süre ücreti",
      cevre: ["İş sözleşmesi geçerli bir neden olmaksızın feshedilmiştir."],
    });
    expect(r.terimler).toContain("işe iade");
    expect(r.mahkeme).toBe("Yargıtay 9. Hukuk Dairesi");
  });

  it("family: divorce, custody and the Medeni Kanun article", () => {
    const r = emsalSorgusu("Evlilik birliği temelinden sarsılmış, davalı kusurludur; TMK m.166 uyarınca boşanmaya ve müşterek çocuğun velayetinin anneye verilmesine karar verilmelidir.", { baslik: "Boşanma dilekçesi" });
    expect(r.terimler).toEqual(expect.arrayContaining(["evlilik birliğinin sarsılması", "velayet", "4721 sayılı Medeni Kanun 166"]));
    expect(r.mahkeme).toBe("Yargıtay 2. Hukuk Dairesi");
  });

  it("family: yoksulluk nafakası is not repeated as a plain nafaka", () => {
    const r = emsalSorgusu("Müvekkil lehine aylık 15.000 TL yoksulluk nafakasına hükmedilmesini talep ederiz.", {});
    expect(r.terimler).toContain("yoksulluk nafakası");
    expect(r.terimler).not.toContain("nafaka");
  });

  it("enforcement: itirazın iptali and icra inkar tazminatı, with the İİK article", () => {
    const r = emsalSorgusu("Borçlunun takibe itirazı haksızdır; İİK 67 uyarınca itirazın iptaline ve %20 icra inkar tazminatına karar verilmesi gerekir. Dosya No: 2024/1583 Esas.", { taraflar: ["Mehmet Kaya"] });
    expect(r.terimler).toEqual(expect.arrayContaining(["itirazın iptali", "icra inkar tazminatı", "2004 sayılı İcra İflas Kanunu 67"]));
    expect(r.sorgu).not.toMatch(/2024|1583|Mehmet/);
    expect(r.mahkeme).toBe("Yargıtay 12. Hukuk Dairesi");
  });

  it("enforcement: menfi tespit from the draft's subject when the selection is plain", () => {
    const r = emsalSorgusu("Senet bedeli ödenmiştir.", { konu: "Menfi tespit davası", davaTuru: "Menfi tespit" });
    expect(r.terimler).toContain("menfi tespit");
  });

  it("criminal: concepts of the offence and the article", () => {
    const r = emsalSorgusu("Sanığın eylemi meşru müdafaa kapsamındadır; haksız tahrik hükümleri de TCK 29 gereği uygulanmalıdır.", { tur: "Dilekçe", basliklar: ["ANKARA 3. AĞIR CEZA MAHKEMESİ'NE"] });
    expect(r.terimler).toEqual(expect.arrayContaining(["meşru müdafaa", "haksız tahrik", "5237 sayılı Ceza Kanunu 29"]));
    expect(r.mahkeme).toBeUndefined();
  });

  it("criminal: a full law reference keeps its own statute number", () => {
    const r = emsalSorgusu("Üzerine atılı suç yönünden 5271 sayılı Ceza Muhakemesi Kanunu'nun 217. maddesi gereği hukuka aykırı delil hükme esas alınamaz.", {});
    expect(r.terimler).toContain("hukuka aykırı delil");
    expect(r.terimler).toContain("5271 sayılı Ceza Muhakemesi Kanunu 217");
  });

  it("with no known concept it falls back to plain legal words and never to names, dates or figures", () => {
    const r = emsalSorgusu("Gökhan Demir, 14.05.2022 tarihinde 250.000 TL bedelli araç alımında satıcının gizlediği hasar nedeniyle bedel iadesi istemektedir.", { taraflar: ["Gökhan Demir"] });
    expect(r.sorgu).not.toMatch(/Gökhan|Demir|250|2022|TL/);
    expect(r.terimler.length).toBeGreaterThan(0);
    expect(r.terimler.length).toBeLessThanOrEqual(4);
  });

  it("a too-short selection with no context gives an empty query", () => {
    expect(emsalSorgusu("Evet.", {})).toMatchObject({ sorgu: "", terimler: [] });
    expect(emsalSorgusu("", {})).toMatchObject({ sorgu: "", terimler: [] });
  });

  it("nothing but names, figures and filler gives an empty query", () => {
    const r = emsalSorgusu("Sayın Mahkeme, davacı ve davalı Ayşe Kaya 12.05.2023 tarihli 45.000 TL ile ilgili olarak bu nedenle", { taraflar: ["Ayşe Kaya"] });
    expect(r.sorgu).toBe("");
  });

  it("is deterministic and keeps at most three concepts plus one article", () => {
    const m = "Kıdem tazminatı, ihbar tazminatı, fazla mesai, yıllık izin, genel tatil ve ücret alacağı; 4857 sayılı İş Kanunu'nun 32. maddesi ve TBK 117.";
    const a = emsalSorgusu(m, {});
    expect(emsalSorgusu(m, {})).toEqual(a);
    expect(a.terimler.length).toBeLessThanOrEqual(4);
    expect(a.terimler.filter((t) => /sayılı/.test(t))).toHaveLength(1);
  });

  it("a selection's concept comes before a concept only the heading names", () => {
    const r = emsalSorgusu("Ücret alacağı ödenmemiştir.", { baslik: "Kıdem tazminatı davası" });
    expect(r.terimler[0]).toBe("ücret alacağı");
    expect(r.terimler).toContain("kıdem tazminatı");
  });

  it("the paper's court is read from the dosya when the paper has no heading", () => {
    const r = emsalSorgusu("Haksız fesih nedeniyle tazminat doğmuştur.", { mahkeme: "İstanbul 12. İş Mahkemesi" });
    expect(r.mahkeme).toBe("Yargıtay 9. Hukuk Dairesi");
  });

  it("rent: the claim's own concepts lead, the dosya subject is only a tiebreaker, the source defaults to Yargıtay", () => {
    const r = emsalSorgusu("Davacının emsal kiralara göre kira fahişliği iddiası yerinde değildir.", { konu: "Kira Tespit", davaTuru: "Kira Tespit", tur: "Dilekçe" });
    expect(r.sorgu).toMatch(/emsal kira|kira bedeli/);
    expect(r.terimler[0]).toBe("emsal kira");
    expect(r.terimler.join(" ")).toContain("6098 sayılı Borçlar Kanunu 344");
    expect(r.kaynak).toBe("yargitay");
    expect(r.sorgu).not.toMatch(/anayasa/i);
  });

  it("source: a constitutional-rights paragraph allows every source (AYM); an administrative paper goes to Danıştay", () => {
    const a = emsalSorgusu("Anayasa'nın 35. maddesindeki mülkiyet hakkı ihlal edilmiştir; bireysel başvuru yolu tüketilmiştir.", { tur: "Dilekçe" });
    expect(a.kaynak).toBe("");
    const d = emsalSorgusu("İdari işlemin iptali gerekir.", { mahkeme: "Ankara 3. İdare Mahkemesi", tur: "Dava dilekçesi" });
    expect(d.kaynak).toBe("danistay");
    expect(emsalSorgusu("Kıdem tazminatı ödenmemiştir.", {}).kaynak).toBe("yargitay");
  });

  it("broader concepts: lease eviction, consumer and labour terms are named", () => {
    expect(emsalSorgusu("Kiracı kira bedelini ödemediği için temerrüt nedeniyle tahliye edilmelidir.", {}).terimler).toContain("tahliye");
    expect(emsalSorgusu("Konut kirası beş yıllık uzama süresi sonunda ihtiyaç nedeniyle tahliye istenmiştir.", {}).terimler.join(" ")).toMatch(/tahliye|ihtiyaç/);
    expect(emsalSorgusu("Ayıplı hizmet nedeniyle tüketici hakem heyeti kararı iptal edilmelidir.", {}).terimler.join(" ")).toMatch(/tüketici/);
  });

  it("'genis' holds the two strongest terms for a second try", () => {
    const r = emsalSorgusu("Davacının emsal kiralara göre kira fahişliği iddiası yerinde değildir.", { konu: "Kira Tespit" });
    expect(r.genis.split(" ").length).toBeLessThanOrEqual(4);
    expect(r.genis).toBe(r.terimler.slice(0, 2).join(" "));
  });
});

/** 16-K1-02 (X2): the folding helper lives in cekirdek; the precedent search still imports it from here. */
describe("katla is re-exported", () => {
  it("is the very function of cekirdek/katla", () => {
    expect(katla).toBe(cekirdekKatla);
  });
});
