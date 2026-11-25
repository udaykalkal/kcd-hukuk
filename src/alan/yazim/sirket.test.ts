import { describe, expect, it } from "vitest";
import { alanYaz, tarafAdi } from "./index";

describe("a hyphen in a company name is not two people", () => {
  it("KU-TEM SOSYAL HİZMETLER", () => {
    const r = tarafAdi("KU-TEM SOSYAL HİZMETLER");
    expect(r.deger).toBe("Ku-Tem Sosyal Hizmetler");
    expect(r.soru).toBeUndefined();
  });
  it("a hyphen with a space is two parties, with none it is one name", () => {
    expect(tarafAdi("Ayşe - Ali Yılmaz").parcalar).toEqual(["Ayşe", "Ali Yılmaz"]);
    expect(tarafAdi("Muscan-Gül Kentsel").deger).toBe("Muscan-Gül Kentsel");
  });
});

describe("ve diğerleri at the end of a name", () => {
  it.each([
    ["MEHMET YILMAZ VE DİĞERLERİ", "Mehmet Yılmaz ve diğerleri"],
    ["Mehmet Yılmaz ve diğ.", "Mehmet Yılmaz ve diğerleri"],
    ["Mehmet Yılmaz vd.", "Mehmet Yılmaz ve diğerleri"],
    ["MEHMET YILMAZ V.D.", "Mehmet Yılmaz ve diğerleri"],
    ["Mehmet Yılmaz, ve diğerleri", "Mehmet Yılmaz ve diğerleri"],
    ["ARSAN SANAYİ VE TİCARET A.Ş. VE DİĞERLERİ", "Arsan San. ve Tic. A.Ş. ve diğerleri"],
  ])("%j", (g, b) => {
    const r = tarafAdi(g);
    expect(r.deger).toBe(b);
    expect(r.veDigerleri).toBe(true);
    expect(r.soru).toBeUndefined();
  });
  it("is not a person called Diğerleri, and a plain name has no flag", () => {
    expect(tarafAdi("Ali Veli").veDigerleri).toBeUndefined();
    expect(alanYaz("durusma", "davali", "Ali Veli ve diğerleri", { ekip: [] })?.soru).toBeUndefined();
  });
  it("two persons joined with ve before it are kept as typed, counted", () => {
    expect(tarafAdi("Ali Veli ve Ayşe Kaya ve diğerleri").birakildi).toBe("ikiKisiTekAdda");
  });
});

describe("the company tail comes out one way", () => {
  it.each([
    ["MARBEL SANAYİ TİCARET LİMİTED ŞİRKETİ", "Marbel San. Tic. Ltd. Şti."],
    ["Marbel Sanayi Ticaret Limited Şirketi", "Marbel San. Tic. Ltd. Şti."],
    ["Marbel Sanayi ve Dış Ticaret Limited Şirketi", "Marbel San. ve Dış Tic. Ltd. Şti."],
    ["Marbel Sanayi ve Ticaret Anonim Şirketi", "Marbel San. ve Tic. A.Ş."],
    ["Marbel Ticaret ve Sanayi A.Ş.", "Marbel Tic. ve San. A.Ş."],
    ["Marbel İnş. Sanayi ve Ticaret Ltd. Şti.", "Marbel İnş. San. ve Tic. Ltd. Şti."],
    ["Marbel İnşaat Sanayi ve Ticaret Ltd. Şti.", "Marbel İnşaat San. ve Tic. Ltd. Şti."],
    ["Marbel San. Tic. Ltd. Şti.", "Marbel San. Tic. Ltd. Şti."],
  ])("%j → %j", (g, b) => {
    expect(tarafAdi(g).deger).toBe(b);
  });
  it("outside the tail the words stay whole", () => {
    expect(tarafAdi("BORSAN CNC SANAYİ").deger).toBe("Borsan CNC Sanayi");
    expect(tarafAdi("ANKARA TİCARET ODASI").deger).toBe("Ankara Ticaret Odası");
    expect(tarafAdi("Sanayi Ticaret Bankası A.Ş.").deger).toBe("Sanayi Ticaret Bankası A.Ş.");
  });
});
