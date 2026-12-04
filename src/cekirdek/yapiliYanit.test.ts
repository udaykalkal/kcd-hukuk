import { describe, expect, it } from "vitest";
import { esnekJsonNesnesi, etiketliBloklariOku, etiketliKayitlariOku, onTemizle } from "./yapiliYanit";

describe("etiketliKayitlariOku: @@ records", () => {
  it("reads several records of @@KEY: value lines, split by the record heading", () => {
    const k = etiketliKayitlariOku("@@OLGU\n@@TARIH: 12.03.2024\n@@KAYNAK: B1\n@@OLGU\n@@TARIH: 01.04.2024\n@@KAYNAK: B2");
    expect(k).toEqual([
      { tarih: "12.03.2024", kaynak: "B1" },
      { tarih: "01.04.2024", kaynak: "B2" },
    ]);
  });
  it("keeps a value that runs over several lines", () => {
    const k = etiketliKayitlariOku("@@KAYIT\n@@BASLIK: Kısa\n@@METIN: ilk satır\nikinci satır");
    expect(k[0]?.metin).toBe("ilk satır\nikinci satır");
  });
  it("splits when the first key comes again, even with no heading", () => {
    const k = etiketliKayitlariOku("@@TUR: eksik\n@@METIN: a\n@@TUR: tutarsiz\n@@METIN: b");
    expect(k.map((x) => x.tur)).toEqual(["eksik", "tutarsiz"]);
  });
  it("returns nothing for text with no @@ at all, so a caller can fall back to the old form", () => {
    expect(etiketliKayitlariOku("[DURUM]\nGörülüyor\n[YAPILAN]\nx")).toEqual([]);
    expect(etiketliKayitlariOku("Eksik: vekâletname\nTutarsız: tarih")).toEqual([]);
  });
  it("tag names: Turkish letters and plain letters are the same key (@@GEREKÇE = @@GEREKCE)", () => {
    const a = etiketliKayitlariOku("@@KAYIT\n@@GEREKÇE: x");
    const b = etiketliKayitlariOku("@@KAYIT\n@@GEREKCE: x");
    expect(a).toEqual(b);
    expect(a[0]).toEqual({ gerekce: "x" });
  });
});

describe("etiketliBloklariOku: @@SECENEK n blocks and the old ### n form", () => {
  it("reads numbered blocks", () => {
    expect(etiketliBloklariOku("@@SECENEK 1\nBirinci metin\n@@SECENEK 2\nİkinci\nsatır\n@@SECENEK 3\nÜçüncü")).toEqual(["Birinci metin", "İkinci\nsatır", "Üçüncü"]);
  });
  it("a Turkish-letter tag is found by its plain form", () => {
    expect(etiketliBloklariOku("@@SEÇENEK 1\nA\n@@SEÇENEK 2\nB")).toEqual(["A", "B"]);
  });
  it("the old form (### 1) still reads", () => {
    expect(etiketliBloklariOku("### 1\nBir\n### 2\nİki")).toEqual(["Bir", "İki"]);
  });
  it("gives nothing when there is no block at all", () => {
    expect(etiketliBloklariOku("sadece düz yazı")).toEqual([]);
  });
});

describe("esnekJsonNesnesi", () => {
  it("reads bare JSON", () => {
    expect(esnekJsonNesnesi('{"a":1,"b":"x"}')).toEqual({ a: 1, b: "x" });
  });
  it("reads fenced JSON", () => {
    expect(esnekJsonNesnesi('```json\n{"a":[1,2]}\n```')).toEqual({ a: [1, 2] });
  });
  it("repairs a raw line break inside a string", () => {
    expect(esnekJsonNesnesi('{"metin":"birinci\nikinci"}')).toEqual({ metin: "birinci\nikinci" });
  });
  it("takes the first object when prose with braces follows", () => {
    expect(esnekJsonNesnesi('{"a":"{x}"}\nNot: {bu bir JSON değil} ve {"b":2}')).toEqual({ a: "{x}" });
  });
  it("reads JSON after an introductory sentence", () => {
    expect(esnekJsonNesnesi('İşte sonuç: {"a":1}')).toEqual({ a: 1 });
  });
  it("returns null for text with no object, or an unreadable one", () => {
    expect(esnekJsonNesnesi("hiç JSON yok")).toBeNull();
    expect(esnekJsonNesnesi("{bozuk: json}")).toBeNull();
    expect(esnekJsonNesnesi("[1,2,3]")).toBeNull();
  });
});

describe("onTemizle: leaked reasoning and fences", () => {
  it("drops a leading <think> block before any reader", () => {
    expect(onTemizle("<think>önce düşünelim {x}</think>\n@@SECENEK 1\nA")).toBe("@@SECENEK 1\nA");
    expect(etiketliBloklariOku("<think>düşünce\n@@SECENEK 9\nyanlış</think>\n@@SECENEK 1\nDoğru")).toEqual(["Doğru"]);
    expect(esnekJsonNesnesi('<think>{"a":0}</think>{"a":1}')).toEqual({ a: 1 });
    expect(etiketliKayitlariOku("<think>@@KAYIT\n@@X: 1</think>@@KAYIT\n@@Y: 2")).toEqual([{ y: "2" }]);
  });

  it("reads records whose @@ lines the model dressed up as bold, bullets, headings or code", () => {
    const yanit = [
      "**@@KAYIT**",
      "**@@ALAN:** A1",
      "**@@GEREKÇE**: Birinci",
      "- @@KAYIT",
      "- @@ALAN: A2",
      "- **@@GEREKÇE: İkinci**",
      "### @@KAYIT",
      "1. @@ALAN: A3",
      "`@@GEREKÇE:` **önemli** bir not",
      "- madde olarak süren açıklama",
    ].join("\n");
    expect(etiketliKayitlariOku(yanit)).toEqual([
      { alan: "A1", gerekce: "Birinci" },
      { alan: "A2", gerekce: "İkinci" },
      { alan: "A3", gerekce: "**önemli** bir not\n- madde olarak süren açıklama" },
    ]);
    expect(etiketliBloklariOku("**@@SECENEK 1**\nBir metin\n- @@SECENEK 2\n- madde")).toEqual(["Bir metin", "- madde"]);
  });
  it("reads a bare JSON list, with Turkish keys, and leaves an object answer to its own reader", () => {
    expect(etiketliKayitlariOku('Sonuç:\n[{"ALAN":"A1","GEREKÇE":"Değer","PUAN":7,"SOZLER":["a","b"],"ic":{"x":1}},{"ALAN":"A2"}]')).toEqual([
      { alan: "A1", gerekce: "Değer", puan: "7", sozler: "a, b" },
      { alan: "A2" },
    ]);
    expect(etiketliKayitlariOku('{"sorular":[{"kararNo":"1"}]}')).toEqual([]);
    expect(etiketliKayitlariOku("Süre [TARAF-1] için iki yıldır [1].")).toEqual([]);
  });
});
