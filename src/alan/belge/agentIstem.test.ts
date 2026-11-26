import { describe, expect, it } from "vitest";
import { cevapIstemi, gozdenGecirIstemi, gozlemleriOku, GUVENCE, guclendirIstemi, SABLON_KURALI, sablonaAykiri, surumleriOku, surumleriSuz, uydurmaBul } from "./agentIstem";

const KARARLAR = [
  { kunye: "Yargıtay 9. HD, 12.03.2024, E. 2023/1234, K. 2024/567", ementa: "İşçinin fazla çalışma ücreti tanık beyanıyla ispatlanır." },
  { kunye: "Yargıtay HGK, 01.02.2022, E. 2021/10, K. 2022/20", ementa: "Zamanaşımı def'i süresinde ileri sürülmelidir." },
];

describe("prompts carry the guard and exactly what is sent", () => {
  it("strengthen: selection, künyes as given, decisions as sources, guard, şablon rule only for a şablon draft", () => {
    const i = guclendirIstemi({ secili: "Davacı fazla çalışma yaptı.", kararlar: KARARLAR });
    expect(i.soru).toContain(GUVENCE);
    expect(i.soru).toContain("Davacı fazla çalışma yaptı.");
    expect(i.soru).toContain("E. 2023/1234, K. 2024/567");
    expect(i.soru).toContain("listede olmayan hiçbir karara atıf yapma");
    expect(i.soru).not.toContain(SABLON_KURALI);
    expect(i.ekKaynaklar).toHaveLength(2);
    expect(i.ekKaynaklar[0]?.metin).toContain("tanık beyanıyla");
    expect(guclendirIstemi({ secili: "x", kararlar: KARARLAR, sablonlu: true }).soru).toContain(SABLON_KURALI);
  });

  it("strengthen sends at most five decisions and cuts a long ementa", () => {
    const cok = Array.from({ length: 8 }, (_, n) => ({ kunye: `K${n}`, ementa: "a".repeat(900) }));
    const i = guclendirIstemi({ secili: "x", kararlar: cok });
    expect(i.ekKaynaklar).toHaveLength(5);
    expect(i.ekKaynaklar[0]?.metin.length).toBe(400);
  });

  it("reply: the other side's paragraph and the draft's own text, with the guard", () => {
    const i = cevapIstemi({ karsi: "Davalı borcu ödediğini söylüyor.", taslak: "Sayın Hakim, ..." });
    expect(i.soru).toContain(GUVENCE);
    expect(i.soru).toContain("Davalı borcu ödediğini söylüyor.");
    expect(i.soru).toContain("Sayın Hakim");
    expect(i.soru).toContain("üslubunu");
  });

  it("review: the whole numbered draft, the paper type, the guard, and the instruction not to change the text", () => {
    const i = gozdenGecirIstemi({ taslak: ["Başlık", "Birinci"], tur: "Dilekçe" });
    expect(i.soru).toContain(GUVENCE);
    expect(i.soru).toContain("[1] Başlık");
    expect(i.soru).toContain("[2] Birinci");
    expect(i.soru).toContain("(Dilekçe)");
    expect(i.soru).toContain("Metni değiştirme");
  });
});

describe("reading the answers", () => {
  it("versions: at most three, none empty or twice; plain text counts as one version", () => {
    expect(surumleriOku('```json\n{"surumler":["a"," ","a","b","c","d"]}\n```')).toEqual(["a", "b", "c"]);
    expect(surumleriOku("Sadece düz metin")).toEqual(["Sadece düz metin"]);
    expect(surumleriOku('{"baska":1}')).toEqual([]);
  });

  it("observations: kind kept, paragraph number mapped to an id, outside numbers dropped, ten at most", () => {
    const m = JSON.stringify({ gozlemler: [{ tur: "eksik", metin: "Talep bölümü yok", paragraf: 0 }, { tur: "tutarsiz", metin: "Tarih farklı", paragraf: 2 }, { tur: "x", metin: "Dış", paragraf: 9 }, { metin: "" }] });
    expect(gozlemleriOku(m, ["p1", "p2"])).toEqual([
      { tur: "eksik", metin: "Talep bölümü yok" },
      { tur: "tutarsiz", metin: "Tarih farklı", paragrafId: "p2" },
      { tur: "dayanaksiz", metin: "Dış" },
    ]);
    const on = JSON.stringify({ gozlemler: Array.from({ length: 14 }, (_, n) => ({ tur: "eksik", metin: `g${n}` })) });
    expect(gozlemleriOku(on, [])).toHaveLength(10);
    expect(gozlemleriOku("bozuk", [])).toEqual([]);
  });
});

describe("facts guard", () => {
  const KAYNAK = ["Davacı Ahmet Yılmaz 15.03.2021 tarihinde 12.500,00 TL ödedi.", ...KARARLAR.map((k) => `${k.kunye} ${k.ementa}`)];

  it("lets a version that only uses what the sources say", () => {
    expect(uydurmaBul("Ahmet Yılmaz, 15.03.2021 tarihinde 12.500,00 TL ödemiştir; bkz. (Yargıtay 9. HD, 12.03.2024, E. 2023/1234, K. 2024/567).", KAYNAK)).toEqual([]);
  });

  it("refuses an invented number, date, amount or decision number", () => {
    expect(uydurmaBul("Davacı 20.000,00 TL ödedi.", KAYNAK)).toEqual(["20.000,00"]);
    expect(uydurmaBul("Bkz. Yargıtay 9. HD, E. 2023/9999, K. 2024/1.", KAYNAK)).toEqual(["2023/9999", "2024/1"]);
    expect(uydurmaBul("Olay 01.01.2020 günü oldu.", KAYNAK)).toEqual(["01.01.2020"]);
  });

  it("refuses an invented name but not a sentence start, legal words or a Turkish suffix of a known name", () => {
    expect(uydurmaBul("Tanık Mehmet Kaya dinlenmelidir.", KAYNAK)).toEqual(["Mehmet", "Kaya"]);
    expect(uydurmaBul("Ahmet Yılmaz’ın talebi doğrudur. Mahkeme bunu görür.", KAYNAK)).toEqual([]);
    expect(uydurmaBul("Davacıya Ahmet’e ödenmiştir.", KAYNAK)).toEqual([]);
  });

  it("surumleriSuz keeps the clean versions and says what the refused ones invented", () => {
    const r = surumleriSuz(["Ahmet Yılmaz 12.500,00 TL ödedi.", "Ahmet Yılmaz 99.999,00 TL ödedi."], KAYNAK);
    expect(r.kalan).toEqual(["Ahmet Yılmaz 12.500,00 TL ödedi."]);
    expect(r.reddedilen[0]?.uydurma).toEqual(["99.999,00"]);
  });
});

describe("şablon rule", () => {
  const kalip = [
    { id: "k1", rol: "baslik", metin: "DİLEKÇE" },
    { id: "k2", rol: "govde", metin: "Sayın Mahkemeye sunulmuştur." },
  ];
  const par = (a: string) => [
    { id: "p1", rol: "baslik", metin: "DİLEKÇE" },
    { id: "p2", rol: "govde", metin: a },
  ];
  it("a version that changes the fixed text is a conflict; a draft without a şablon never is", () => {
    const p = par("Sayın Mahkemeye sunulmuştur.");
    expect(sablonaAykiri(kalip, p, "p2", "Sayın Mahkemeye sunulmuştur.", "Değerli Mahkemeye arz olunur.")).toBe(true);
    expect(sablonaAykiri(undefined, p, "p2", "Sayın", "Değerli")).toBe(false);
  });
});
