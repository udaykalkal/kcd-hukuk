import { describe, expect, it } from "vitest";
import { klasorOnerisiOzeti, onerilenKlasorBelgeleri, type KlasorOgesi } from "./klasorOnerisi";

const d = (ad: string, tarih: string, ek: Partial<KlasorOgesi> = {}): KlasorOgesi => ({ id: ad, ad, tur: "dosya", tarih, ...ek });
const k = (ad: string, cocuklar: KlasorOgesi[]): KlasorOgesi => ({ id: ad, ad, tur: "klasor", cocuklar });

describe("onerilenKlasorBelgeleri: what to read first from a folder", () => {
  it("decisions and minutes, then petitions, then reports and contracts, then service papers, then receipts and annexes", () => {
    const agac = [
      d("Makbuz.pdf", "2026-11-30"),
      d("Tebligat zarfı.pdf", "2026-11-29"),
      d("Kira sözleşmesi.pdf", "2026-11-28"),
      d("Cevap dilekçesi.udf", "2026-11-27"),
      d("Gerekçeli karar.pdf", "2026-01-02"),
      d("Duruşma tutanağı.pdf", "2026-02-02"),
      d("Bilirkişi raporu.docx", "2026-11-26"),
      d("Ek-1 fotoğraf listesi.pdf", "2026-11-25"),
    ];
    expect(onerilenKlasorBelgeleri(agac, "ozetle").map((x) => x.ad)).toEqual(["Duruşma tutanağı.pdf", "Gerekçeli karar.pdf", "Cevap dilekçesi.udf", "Kira sözleşmesi.pdf", "Bilirkişi raporu.docx", "Tebligat zarfı.pdf", "Makbuz.pdf", "Ek-1 fotoğraf listesi.pdf"]);
  });
  it("newest first inside a tier", () => {
    const l = onerilenKlasorBelgeleri([d("Karar A.pdf", "2026-01-01"), d("Karar B.pdf", "2026-06-01"), d("Karar C.pdf", "2026-03-01")], "ozetle");
    expect(l.map((x) => x.ad)).toEqual(["Karar B.pdf", "Karar C.pdf", "Karar A.pdf"]);
  });
  it("kinds that cannot be read are skipped", () => {
    const l = onerilenKlasorBelgeleri([d("Karar.pdf", "2026-01-01"), d("Saha.jpg", "2026-01-02"), d("Ses.mp3", "2026-01-03"), d("Arşiv.zip", "2026-01-04"), d("Taslak.docx", "2026-01-05"), d("Not.udf", "2026-01-06"), d("Düz.txt", "2026-01-07"), d("Google belge", "2026-01-08", { mime: "application/vnd.google-apps.document" })], "ozetle");
    expect(l.map((x) => x.ad).sort()).toEqual(["Düz.txt", "Google belge", "Karar.pdf", "Not.udf", "Taslak.docx"].sort());
  });
  it("2.24: every level that was listed counts, a template folder still does not", () => {
    const l = onerilenKlasorBelgeleri([d("Üst.pdf", "2026-01-01"), k("Alt", [d("Alt dosya.pdf", "2026-01-02"), k("Derin", [d("Üçüncü seviye.pdf", "2026-01-03")])])], "ozetle");
    expect(l.map((x) => x.ad).sort()).toEqual(["Alt dosya.pdf", "Üst.pdf", "Üçüncü seviye.pdf"]);
  });
  it("a limit that suits the job, and an empty folder gives nothing", () => {
    const cok = Array.from({ length: 30 }, (_, i) => d(`Belge ${i}.pdf`, `2026-01-${String((i % 28) + 1).padStart(2, "0")}`));
    expect(onerilenKlasorBelgeleri(cok, "ozetle")).toHaveLength(12);
    expect(onerilenKlasorBelgeleri(cok, "arastir")).toHaveLength(8);
    expect(onerilenKlasorBelgeleri([], "eksik")).toEqual([]);
  });
  it("the tier is on each entry, and the id is kept for reading", () => {
    const [a] = onerilenKlasorBelgeleri([d("Gerekçeli karar.pdf", "2026-01-01", { id: "X1" })], "ozetle");
    expect(a).toMatchObject({ id: "X1", ad: "Gerekçeli karar.pdf", katman: 1 });
  });
});

describe("a template is never proposed as one of the case's papers", () => {
  it("leaves out files and sub-folders named as templates, however they are written", () => {
    const agac: KlasorOgesi[] = [
      { id: "1", ad: "Dava dilekçesi.docx", tur: "dosya" },
      { id: "2", ad: "Cevap ŞABLONU.docx", tur: "dosya" },
      { id: "3", ad: "ihtar_sablonu.udf", tur: "dosya" },
      { id: "4", ad: "Şablonlar", tur: "klasor", cocuklar: [{ id: "5", ad: "Vekaletname.docx", tur: "dosya" }] },
      { id: "6", ad: "Evrak", tur: "klasor", cocuklar: [{ id: "7", ad: "Bilirkişi raporu.pdf", tur: "dosya" }] },
    ];
    expect(onerilenKlasorBelgeleri(agac, "dilekce").map((b) => b.id).sort()).toEqual(["1", "7"]);
  });
});

describe("2.35 Y1: service papers reserved & remaining readable count", () => {
  it("reserves up to 2 places for newest service papers (including mazbata) when 8 newer decisions/petitions exist", () => {
    const agac: KlasorOgesi[] = [
      ...Array.from({ length: 5 }, (_, i) => d(`Karar ${i + 1}.pdf`, `2026-11-2${i}`)),
      ...Array.from({ length: 3 }, (_, i) => d(`Cevap dilekçesi ${i + 1}.pdf`, `2026-11-1${i}`)),
      d("UETS eski.pdf", "2026-01-01"),
      d("UETS yeni.pdf", "2026-06-01"),
      d("Tebligat mazbata.pdf", "2026-05-01"),
    ];
    const sonuc = onerilenKlasorBelgeleri(agac, "takvim");
    expect(sonuc).toHaveLength(8);
    expect(sonuc.map((b) => b.ad)).toContain("UETS yeni.pdf");
    expect(sonuc.map((b) => b.ad)).toContain("Tebligat mazbata.pdf");
    expect(sonuc.map((b) => b.ad)).not.toContain("UETS eski.pdf");
    // display order stays tier, then newest
    expect(sonuc.map((b) => b.katman)).toEqual([1, 1, 1, 1, 1, 2, 4, 4]);
    expect(sonuc.slice(6).map((b) => b.ad)).toEqual(["UETS yeni.pdf", "Tebligat mazbata.pdf"]);
  });
  it("recognises mazbata as tier 4", () => {
    const [a] = onerilenKlasorBelgeleri([d("Mazbata örneği.pdf", "2026-05-01")], "takvim");
    expect(a?.katman).toBe(4);
  });
  it("keeps today's order in a folder without service papers", () => {
    const agac: KlasorOgesi[] = [
      ...Array.from({ length: 5 }, (_, i) => d(`Karar ${i + 1}.pdf`, `2026-11-2${i}`)),
      ...Array.from({ length: 5 }, (_, i) => d(`Dilekçe ${i + 1}.pdf`, `2026-11-1${i}`)),
    ];
    const sonuc = onerilenKlasorBelgeleri(agac, "takvim");
    expect(sonuc).toHaveLength(8);
    expect(sonuc.map((b) => b.ad)).toEqual([
      "Karar 5.pdf", "Karar 4.pdf", "Karar 3.pdf", "Karar 2.pdf", "Karar 1.pdf",
      "Dilekçe 5.pdf", "Dilekçe 4.pdf", "Dilekçe 3.pdf",
    ]);
  });
  it("counts only readable non-template documents left out; zero when fewer than limit", () => {
    const az = klasorOnerisiOzeti([d("Karar.pdf", "2026-11-01"), d("Cevap.pdf", "2026-11-02")], "takvim");
    expect(az.kalan).toBe(0);
    const cok = klasorOnerisiOzeti([
      ...Array.from({ length: 10 }, (_, i) => d(`Karar ${i + 1}.pdf`, `2026-11-${String(i + 10).padStart(2, "0")}`)),
      d("Dilekçe şablonu.docx", "2026-11-25"),
      d("Fotoğraf.jpg", "2026-11-26"),
      k("Şablonlar", [d("İhtarname.docx", "2026-11-27")]),
    ], "takvim");
    expect(cok.belgeler).toHaveLength(8);
    expect(cok.kalan).toBe(2);
  });
});


