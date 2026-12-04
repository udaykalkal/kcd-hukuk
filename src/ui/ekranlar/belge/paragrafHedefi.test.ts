import { describe, expect, it } from "vitest";
import { adliParagrafBaglami } from "./paragrafHedefi";

const METINLER = [
  "ÖRNEK 1. ASLİYE HUKUK MAHKEMESİNE",
  "KONU : Alacak istemidir.",
  "AÇIKLAMALAR",
  "1- Birinci olay anlatılır.",
  "2- İkinci olay anlatılır.",
  "",
  "DELİLLER : Sözleşme ve tanık beyanları.",
  "SONUÇ VE İSTEM",
  "Yukarıda açıklanan nedenlerle davanın kabulüne,",
  "yargılama giderlerinin karşı tarafa yükletilmesine karar verilmesini arz ve talep ederiz.",
  "",
  "05.12.2026",
  "Davacı Vekili",
  "Av. Deneme Kişi",
];
const KAGIT = { secilen: "", hedef: { belge: "t1", surum: 1, secim: { bas: { p: 13, o: 0 }, son: { p: 13, o: 0 } } }, paragraflar: METINLER.map((metin, i) => ({ id: `p${i}`, metin })) };
/** Which paragraphs the sentence aims at, as [first, last]; null when the paper is left as it was. */
const hedef = (yazi: string): [number, number] | null => {
  const b = adliParagrafBaglami(KAGIT, yazi);
  if (b === KAGIT) return null;
  const { bas, son } = b.hedef.secim;
  expect(b.secilen, yazi).toBe(METINLER.slice(bas.p, son.p + 1).join("\n"));
  expect([bas.o, son.o], yazi).toEqual([0, METINLER[son.p]!.length]);
  return [bas.p, son.p];
};

describe("2.24: paragraphs and sections named in the sentence, with nothing selected", () => {
  it("one paragraph, as before", () => {
    expect(hedef("3. paragrafı kısalt")).toEqual([2, 2]);
    expect(hedef("son paragrafı sil")).toEqual([13, 13]);
  });
  it("several paragraphs side by side", () => {
    expect(hedef("2. ve 3. paragrafı birleştir")).toEqual([1, 2]);
    expect(hedef("4-5. paragrafları sadeleştir")).toEqual([3, 4]);
    expect(hedef("3, 4 ve 5. paragrafları kısalt")).toEqual([2, 4]);
    expect(hedef("ikinci ve üçüncü paragrafı birleştir")).toEqual([1, 2]);
    expect(hedef("2. ile 5. paragraflar arasını sadeleştir")).toEqual([1, 4]);
    expect(hedef("son iki paragrafı sil")).toEqual([12, 13]);
    expect(hedef("ilk üç paragrafı düzelt")).toEqual([0, 2]);
  });
  it("paragraphs apart from each other, or numbers the paper does not have, are not guessed", () => {
    expect(hedef("1. ve 4. paragrafı kısalt")).toBeNull();
    expect(hedef("20. ve 21. paragrafı birleştir")).toBeNull();
    expect(hedef("paragrafları kısalt")).toBeNull();
  });
  it("a section by its heading: the words under it, up to the next heading or the signature", () => {
    expect(hedef("sonuç ve isteme faiz talebimizi de ekle")).toEqual([8, 9]);
    expect(hedef("netice ve talep kısmını sadeleştir")).toEqual([8, 9]);
    expect(hedef("açıklamalar bölümünü kısalt")).toEqual([3, 4]);
    expect(hedef("deliller bölümüne tanık listesi ekle")).toEqual([6, 6]);
    expect(hedef("konu kısmını düzelt")).toEqual([1, 1]);
  });
  it("a section the paper does not have, or a word that is not a section, leaves the paper as it was", () => {
    expect(hedef("hukuki sebepler bölümüne madde ekle")).toBeNull();
    expect(hedef("delilleri çıkar")).toBeNull();
    expect(hedef("sonuç ne olur?")).toBeNull();
  });
});
