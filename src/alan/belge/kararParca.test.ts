import { describe, expect, it } from "vitest";
import { ilgiliParca, PASAJ_ARASI, pasajSiniri } from "./kararParca";

const BASLIK = "İçtihat Metni MAHKEMESİ: SULH HUKUK MAHKEMESİ TARİHİ: 12/03/2021 NUMARASI: 2020/114 E., 2021/88 K. DAVACI: ALİ YILMAZ DAVALI: AYŞE KAYA ";
const DOLGU = "Taraflar arasındaki davada dosya incelendi ve tarafların beyanları dinlendi. Duruşma günü gelen tarafların huzuruyla yapıldı. ".repeat(12);
const KIRA =
  "Gerekçe: Davacı, kira bedelinin emsal kiralara göre belirlenmesini istemiştir. Bilirkişi raporunda aynı bölgedeki rayiç kira bedelinin aylık 12.000 TL olduğu bildirilmiştir. " +
  "TBK 344. madde uyarınca hakkaniyet ilkesi gözetilerek kira bedeli artırılmıştır. Bu nedenle davanın kabulüne karar verilmiştir.";
const SONUC = "HÜKÜM: Yukarıda açıklanan nedenlerle davanın kabulüne, kira bedelinin 12.000 TL olarak tespitine karar verildi. ";

const TAM = BASLIK + DOLGU + KIRA + " " + DOLGU + SONUC;

describe("ilgiliParca", () => {
  it("does not take the court header when the reasoning scores", () => {
    const r = ilgiliParca(TAM, "kira bedeli emsal TBK 344", "Kira bedeli emsal kiralara göre belirlenmelidir");
    expect(r.metin).toContain("rayiç kira bedelinin");
    expect(r.metin).not.toContain("MAHKEMESİ");
    expect(r.guven).toBe("yuksek");
    expect(r.pencereler[0]?.bas).toBeGreaterThan(300);
  });

  it("stays within the cap and joins two windows with the marker", () => {
    const iki = BASLIK + KIRA + " " + DOLGU.repeat(3) + SONUC + " " + KIRA.replace("Gerekçe", "Ayrıca gerekçe");
    const r = ilgiliParca(iki, "kira bedeli hakkaniyet", "");
    expect(r.metin.length).toBeLessThanOrEqual(1600);
    expect(r.pencereler.length).toBe(2);
    expect(r.metin).toContain(PASAJ_ARASI);
    expect(r.pencereler[0]!.son).toBeLessThanOrEqual(r.pencereler[1]!.bas);
  });

  it("folds İ and ı: an upper case search finds lower case text and the reverse", () => {
    const metin = DOLGU + "ISRARLA ileri sürülen zamanaşımı itirazı, kıdem tazminatı bakımından yerinde değildir. " + DOLGU.repeat(2);
    const r = ilgiliParca(metin, "KIDEM TAZMİNATI zamanaşımı", "");
    expect(r.metin).toContain("kıdem tazminatı bakımından");
    expect(r.guven).toBe("yuksek");
    expect(r.eslesen).toBeGreaterThanOrEqual(2);
  });

  it("tolerates suffixes: 'kiralanan' and 'kiracının' answer a search for 'kira'", () => {
    const metin = DOLGU.repeat(2) + "Kiracının temerrüdü nedeniyle kiralanan taşınmazın tahliyesine karar verilmiştir. " + DOLGU.repeat(2);
    const r = ilgiliParca(metin, "kira tahliye", "");
    expect(r.metin).toContain("Kiracının temerrüdü");
    expect(r.eslesen).toBe(2);
  });

  it("matches ş, ğ, ç, ü, ö in either spelling", () => {
    const metin = DOLGU.repeat(2) + "Işçinin fazla çalışma ücreti tanık beyanlarıyla ispatlanmıştır. " + DOLGU.repeat(2);
    const r = ilgiliParca(metin, "fazla calisma ucreti tanik", "");
    expect(r.metin).toContain("fazla çalışma ücreti");
    expect(r.guven).toBe("yuksek");
  });

  it("nothing relevant: still returns one best-effort window and flags low confidence", () => {
    const r = ilgiliParca(TAM, "imar planı ifraz tapu iptali", "");
    expect(r.guven).toBe("dusuk");
    expect(r.eslesen).toBe(0);
    expect(r.metin.length).toBeGreaterThan(300);
    expect(r.metin.length).toBeLessThanOrEqual(1600);
    expect(r.pencereler).toHaveLength(1);
  });

  it("a very short decision comes back whole", () => {
    const kisa = "Kira bedelinin tespiti istemi kabul edilmiştir.";
    const r = ilgiliParca(kisa, "kira", "");
    expect(r.metin).toBe(kisa);
    expect(r.pencereler).toEqual([{ bas: 0, son: kisa.length }]);
  });

  it("a text with no spaces is cut by characters and stays within the cap", () => {
    const r = ilgiliParca("a".repeat(6000), "kira", "");
    expect(r.metin.length).toBeLessThanOrEqual(1600);
    expect(r.metin.length).toBeGreaterThan(0);
    expect(r.guven).toBe("dusuk");
  });

  it("white space is made single before cutting, offsets point into that text", () => {
    const r = ilgiliParca(`${DOLGU}\n\n   Gerekçe:\n\tkira   bedeli emsal  ${DOLGU}`, "kira bedeli", "");
    expect(r.metin).not.toMatch(/\s{2,}/);
    expect(r.metin).toContain("kira bedeli emsal");
  });

  it("the claim's words count too, but less than the search phrase", () => {
    const metin = DOLGU + "Bilirkişi raporu hükme esas alınmıştır, zamanaşımı def'i reddedilmiştir. " + DOLGU + "Kira bedelinin tespiti için emsal araştırması yapılmıştır. " + DOLGU;
    expect(ilgiliParca(metin, "emsal araştırması", "zamanaşımı").metin).toContain("emsal araştırması");
    expect(ilgiliParca(metin, "", "zamanaşımı itirazı").metin).toContain("zamanaşımı def'i");
  });

  it("empty text gives an empty low-confidence passage", () => {
    const r = ilgiliParca("   ", "kira", "");
    expect(r.metin).toBe("");
    expect(r.guven).toBe("dusuk");
  });

  it("the share per decision keeps the total under 5,000", () => {
    expect(pasajSiniri(1)).toBe(1600);
    expect(pasajSiniri(3)).toBe(1600);
    expect(pasajSiniri(5) * 5).toBeLessThanOrEqual(5000);
  });

  it("a decision stored with separate accent marks (NFD) is searched like any other", () => {
    const nfd = ("Başlık ve usul özeti. ".repeat(120) + "GEREKÇE: Çalışanın ücreti ödenmediğinden fesih haklıdır. " + "Dosya sonu anlatımı. ".repeat(40)).normalize("NFD");
    const r = ilgiliParca(nfd, "çalışan ücreti ödenmediği", "", 400);
    expect(r.guven).toBe("yuksek");
    expect(r.metin).toContain("Çalışanın ücreti ödenmediğinden");
  });
});
