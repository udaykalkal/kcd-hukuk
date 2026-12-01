import { MaskeTablosu } from "./maske";
import { describe, expect, it } from "vitest";
import { hazirla, type Istek } from "./hazirla";
import { maskeSayilari } from "./denet";

it("masks only present party names and restores punctuation-distinct names exactly",()=>{
 const t=new MaskeTablosu();
 const v=t.maskele("AB ve A-B",{adlar:["AB","A-B","Yok"]});
 expect(t.sayilar().TARAF).toBe(2);expect(t.geri(v)).toBe("AB ve A-B");
});
/** M-04: what leaves for a model has IBANs, phones, tax and ID numbers, cards and e-mails masked; the answer gets them back. */
function istek(parca: Partial<Istek> = {}): Istek {
  return { is: "cevap", soru: "Özetle", belgeler: [], gizlenecekTutarlar: [], simdi: "26.11.2026 10:00", kim: "AY", kapi: "k1", ...parca };
}
function git(parca: Partial<Istek> = {}) {
  const s = hazirla(istek(parca));
  if (!s.ok) throw new Error(s.kod);
  return s.deger;
}
const belge = (metin: string) => [{ id: "d1", ad: "Belge.pdf", metin, isaretli: true }];

describe("privacy gate: pattern masks", () => {
  it("masks a Turkish IBAN, with or without spaces, and restores it in the answer", () => {
    const iban = "TR33 0006 1005 1978 6457 8413 26";
    const d = git({ belgeler: belge(`Ödeme ${iban} hesabına, ya da TR320010009999901234567890 hesabına yapılır.`) });
    const istem = String(d.govde.istem);
    expect(istem).not.toContain("0006 1005");
    expect(istem).not.toContain("TR320010009999901234567890");
    expect(istem).toContain("[IBAN-1]");
    expect(istem).toContain("[IBAN-2]");
    expect(d.geri("Hesap [IBAN-1] ve [IBAN-2].")).toBe(`Hesap ${iban} ve TR320010009999901234567890.`);
    expect(maskeSayilari(d.iz)).toEqual({ IBAN: 2 });
  });

  it("gives the same value the same placeholder, in the question and the documents alike", () => {
    const d = git({ soru: "IBAN TR330006100519786457841326 doğru mu?", belgeler: belge("IBAN: TR33 0006 1005 1978 6457 8413 26") });
    expect(String(d.govde.istem).match(/\[IBAN-1\]/g)).toHaveLength(2);
    expect(String(d.govde.istem)).not.toContain("[IBAN-2]");
    expect(maskeSayilari(d.iz)).toEqual({ IBAN: 1 });
  });

  it("masks mobile and landline phones in the usual Turkish writings", () => {
    const metin = "Cep 0532 123 45 67, +90 (533) 222 33 44, 0 544 111 22 33, 555.111.22.33, ev 0212 555 12 34, bitişik 05551234568.";
    const d = git({ belgeler: belge(metin) });
    const istem = String(d.govde.istem);
    for (const parca of ["123 45 67", "222 33 44", "111 22 33", "555.111.22.33", "555 12 34", "05551234568"]) expect(istem, parca).not.toContain(parca);
    expect(maskeSayilari(d.iz)).toEqual({ TELEFON: 6 });
    expect(d.geri("Ara: [TELEFON-1]")).toBe("Ara: 0532 123 45 67");
  });

  it("masks a tax number near 'vergi', not a bare ten-digit number", () => {
    const d = git({ belgeler: belge("Vergi No: 1234567890 ve VKN 9876543210, esas 1111111111 ayrı.") });
    const istem = String(d.govde.istem);
    expect(istem).not.toContain("1234567890");
    expect(istem).not.toContain("9876543210");
    expect(istem).toContain("1111111111");
    expect(maskeSayilari(d.iz)).toEqual({ VKN: 2 });
  });

  it("masks a T.C. number with a valid checksum written with spaces or dashes, or after the T.C. label", () => {
    // 10000000146 is a valid T.C. kimlik number (checksum)
    const d = git({ belgeler: belge("T.C. Kimlik No: 100 000 001 46; ayrıca 10000-000214; sıradan 123 456 789 01 değil.") });
    const istem = String(d.govde.istem);
    expect(istem).not.toContain("100 000 001 46");
    expect(istem).not.toContain("10000-000214");
    expect(istem).toContain("[TCKN-1]");
    expect(maskeSayilari(d.iz).TCKN).toBe(2);
    // a sequence that is not a valid number and has no label is left alone
    expect(istem).toContain("123 456 789 01");
  });

  it("still hides a plain 11-digit run as before", () => {
    const d = git({ belgeler: belge("Vekil 12345678901 imza") });
    expect(String(d.govde.istem)).toContain("[11 haneli no gizlendi]");
    expect(d.iz).toContain("11 haneli no gizlendi: 1");
  });

  it("masks e-mail addresses", () => {
    const d = git({ belgeler: belge("Yazın: ayse.yilmaz@firma.com.tr veya muvekkil+2@gmail.com") });
    expect(String(d.govde.istem)).not.toContain("@");
    expect(maskeSayilari(d.iz)).toEqual({ EPOSTA: 2 });
    expect(d.geri("Gönder: [EPOSTA-2]")).toBe("Gönder: muvekkil+2@gmail.com");
  });

  it("masks a card number that passes the Luhn check, not an ordinary long number", () => {
    const d = git({ belgeler: belge("Kart 4539 1488 0343 6467 ile ödendi; dekont no 1234 5678 9012 3456.") });
    const istem = String(d.govde.istem);
    expect(istem).not.toContain("4539 1488");
    expect(istem).toContain("1234 5678 9012 3456");
    expect(maskeSayilari(d.iz)).toEqual({ KART: 1 });
  });

  it("leaves plate numbers alone unless asked, and keeps names (they are needed to write)", () => {
    const metin = "Davacı Ayşe Yılmaz, 34 ABC 123 plakalı araç.";
    const kapali = git({ belgeler: belge(metin) });
    expect(String(kapali.govde.istem)).toContain("34 ABC 123");
    expect(String(kapali.govde.istem)).toContain("Ayşe Yılmaz");
    const acik = git({ belgeler: belge(metin), maskePlaka: true });
    expect(String(acik.govde.istem)).not.toContain("34 ABC 123");
    expect(String(acik.govde.istem)).toContain("Ayşe Yılmaz");
    expect(maskeSayilari(acik.iz)).toEqual({ PLAKA: 1 });
  });

  it("masks the office-facing blocks too: dosya fields, the open paper, the template and the instruction", () => {
    const d = git({
      dosya: { kayitNo: "D-1", muvekkil: "Ali, ali@x.com" },
      acikBelge: { ad: "Dilekçe", metin: "IBAN TR330006100519786457841326" },
      sablon: { ad: "Şablon", metin: "0532 123 45 67" },
      talimat: "Bilgi: info@buro.com",
    });
    const istem = String(d.govde.istem);
    for (const sizinti of ["ali@x.com", "TR330006100519786457841326", "123 45 67", "info@buro.com"]) expect(istem, sizinti).not.toContain(sizinti);
  });

  it("restores nothing it did not mask: an unknown placeholder in an answer stays as written", () => {
    const d = git({ belgeler: belge("TR330006100519786457841326") });
    expect(d.geri("[IBAN-7] ve [IBAN-1]")).toBe("[IBAN-7] ve TR330006100519786457841326");
  });

  it("restores across the pieces of a streamed answer", () => {
    const d = git({ belgeler: belge("TR330006100519786457841326") });
    const aldim: string[] = [];
    const akis = d.geriAkis((p) => aldim.push(p));
    for (const p of ["Hesap [IB", "AN-", "1] tamam", " [bozuk"]) akis.ver(p);
    akis.bitir();
    expect(aldim.join("")).toBe("Hesap TR330006100519786457841326 tamam [bozuk");
  });
});

describe("privacy gate: addresses with Turkish letters (N-14)", () => {
  it("masks the whole address, Turkish letters and domains included", () => {
    const d = git({ belgeler: belge("Yazışma ayşe.öztürk@örnek-şirket.com.tr ve info@ışık.av.tr adreslerinden yürür.") });
    const istem = String(d.govde.istem);
    expect(istem).not.toMatch(/ayşe|öztürk|örnek-şirket|ışık/);
  });
});

describe("privacy gate: long unbroken text", () => {
  it("does not slow to a crawl on a long run of letters (a scanned page without spaces)", () => {
    const bas = performance.now();
    const d = git({ belgeler: belge(`${"ş".repeat(60_000)} a@örnek.com.tr`) });
    expect(String(d.govde.istem)).not.toContain("a@örnek.com.tr");
    expect(performance.now() - bas).toBeLessThan(1500);
  });
});

// publish 2.1/2.2: the samples shared with the relay's check (araclar/ornekler/numaralar.json) are the single truth
import { readFileSync } from "node:fs";
const ornekler = JSON.parse(readFileSync(new URL("../../araclar/ornekler/numaralar.json", import.meta.url), "utf8")) as { ornekler: { ad: string; metin: string; maske: string[]; sunucu: string | null }[] };
describe("shared number samples", () => {
  it.each(ornekler.ornekler.map((o) => [o.ad, o] as const))("%s", (_ad, o) => {
    const t = new MaskeTablosu();
    const m = t.maskele(o.metin);
    const turler = [...new Set([...m.matchAll(/\[([A-Z]+)-\d+\]/g)].map((x) => x[1]))].sort();
    const beklenen = [...o.maske].sort();
    if (!o.metin.includes("[")) expect(turler).toEqual(beklenen);
    if (beklenen.length === 0) expect(m).toBe(o.metin);
    expect(t.geri(m)).toBe(o.metin); // every placeholder can be restored
  });
});

// publish 2.3: names on letter boundaries, Turkish case rules, never inside a placeholder
describe("party names", () => {
  it("a short name does not change a longer word or a placeholder", () => {
    const t = new MaskeTablosu();
    const m = t.maskele("Ak geldi. Akşam Ak, [TELEFON-1]", { adlar: ["Ak", "TELEFON", "Telefon"] });
    expect(m).toContain("Akşam");
    expect(m).toContain("[TELEFON-1]");
    expect(m.startsWith("[TARAF-1] geldi. Akşam [TARAF-1],")).toBe(true);
    expect(t.geri(m)).toBe("Ak geldi. Akşam Ak, [TELEFON-1]");
  });
  it("is case-insensitive the Turkish way and restores each spelling as written", () => {
    const t = new MaskeTablosu();
    const m = t.maskele("KAYA ile Kaya, IŞIK ile ışık, İlhan ile ilhan", { adlar: ["Kaya", "Işık", "İlhan"] });
    expect(m).not.toMatch(/kaya|ışık|ilhan/i);
    expect(t.geri(m)).toBe("KAYA ile Kaya, IŞIK ile ışık, İlhan ile ilhan");
  });
  it("a placeholder written by the lawyer is not taken for a name, and a name with a dot is escaped", () => {
    const t = new MaskeTablosu();
    const m = t.maskele("A.Ş. ve AxŞ, [TARAF-1]", { adlar: ["A.Ş."] });
    expect(m).toBe("[TARAF-1] ve AxŞ, [TARAF-1]");
  });
});
