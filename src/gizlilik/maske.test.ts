import { MaskeTablosu, adAdaylari } from "./maske";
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

// 16-K1-03: the placeholder written back with a suffix inside the brackets, safer name and phone patterns
describe("tolerant restore (G10)", () => {
  const kur = () => {
    const t = new MaskeTablosu();
    const m = t.maskele("Deniz Arslan hesap TR330006100519786457841326", { adlar: ["Deniz Arslan"] });
    return { t, m };
  };
  it("restores a suffix written inside the brackets: [TARAF-1'in] becomes the name plus 'in", () => {
    const { t } = kur();
    expect(t.geri("Ödeme [IBAN-1]'e ve [TARAF-1'in] hesabına")).toBe("Ödeme TR330006100519786457841326'e ve Deniz Arslan'in hesabına");
  });
  it("tolerates the curly apostrophe, lower case, spaces and an underscore or no dash", () => {
    const { t } = kur();
    expect(t.geri("[taraf-1’ın]")).toBe("Deniz Arslan’ın");
    expect(t.geri("[ TARAF - 1 ]")).toBe("Deniz Arslan");
    expect(t.geri("[Taraf_1]")).toBe("Deniz Arslan");
    expect(t.geri("[TARAF1]")).toBe("Deniz Arslan");
  });
  it("leaves an unknown or broken placeholder exactly as written", () => {
    const { t } = kur();
    expect(t.geri("[TARAF-9'in] [TARAF-]")).toBe("[TARAF-9'in] [TARAF-]");
  });
  it("the streamed restore does the same when the pieces arrive apart (X7)", () => {
    const { t } = kur();
    const aldim: string[] = [];
    const akis = t.geriAkis((p) => aldim.push(p));
    for (const p of ["Ödeme [IBAN-1]'e ve [TARAF-1'", "in] hesabına", " [taraf - 1 ", "'ın ] tamam"]) akis.ver(p);
    akis.bitir();
    expect(aldim.join("")).toBe("Ödeme TR330006100519786457841326'e ve Deniz Arslan'in hesabına Deniz Arslan'ın tamam");
  });
});

describe("single words of a party name (D3)", () => {
  it("masks 'Demir Bey' but not 'demir kapı' for the client Demir Kaya", () => {
    const t = new MaskeTablosu();
    const a = adAdaylari(["Demir Kaya"]);
    const m = t.maskele("Demir Bey demir kapıyı kırdı.", { adlar: a.tam, tekAdlar: a.tek });
    expect(m).toContain("demir kapıyı");
    expect(m).not.toContain("Demir Bey");
    expect(m.startsWith("[TARAF-1] Bey")).toBe(true);
    expect(t.geri(m)).toBe("Demir Bey demir kapıyı kırdı.");
  });
  it("masks 'Zeynep Hanım' for the client Zeynep Aksoy", () => {
    const t = new MaskeTablosu();
    const a = adAdaylari(["Zeynep Aksoy"]);
    const m = t.maskele("Zeynep Hanım dün geldi, Aksoy'un vekili de.", { adlar: a.tam, tekAdlar: a.tek });
    expect(m).not.toMatch(/Zeynep|Aksoy/);
    expect(t.geri(m)).toBe("Zeynep Hanım dün geldi, Aksoy'un vekili de.");
  });
  it("still masks the full name as before, wherever it is and however it is cased", () => {
    const t = new MaskeTablosu();
    const a = adAdaylari(["Demir Kaya"]);
    const m = t.maskele("DEMİR KAYA ve demir kaya", { adlar: a.tam, tekAdlar: a.tek });
    expect(m).not.toMatch(/demir|kaya/i);
  });
  it("an occurrence written in lower case is not taken for the name, and a longer word is not cut", () => {
    const t = new MaskeTablosu();
    const a = adAdaylari(["Ali Kaya"]);
    const m = t.maskele("Kaya dedi. Büyük kaya düştü. Kayalık yer. Ali'nin kayası.", { adlar: a.tam, tekAdlar: a.tek });
    expect(m).toBe("[TARAF-1] dedi. Büyük kaya düştü. Kayalık yer. [TARAF-2]'nin kayası.");
    expect(t.geri(m)).toBe("Kaya dedi. Büyük kaya düştü. Kayalık yer. Ali'nin kayası.");
  });
  it("the single words stay out of reach when no tekAdlar is given (the toggle off, or a caller that never asked)", () => {
    expect(new MaskeTablosu().maskele("Demir Bey geldi", { adlar: ["Demir Kaya"] })).toBe("Demir Bey geldi");
  });
  it("candidates: short words, company words and the full name itself are handled", () => {
    const a = adAdaylari(["Kuzey Lojistik A.Ş.", "Al Veli", "  "]);
    expect(a.tam).toEqual(["Kuzey Lojistik A.Ş.", "Al Veli"]);
    expect(a.tek).toEqual(["Lojistik", "Kuzey", "Veli"]);
  });
});

describe("phone pattern and long numbers", () => {
  it("leaves a spaced 16-digit MERSİS number alone instead of cutting its first eleven digits", () => {
    const t = new MaskeTablosu();
    for (const s of ["MERSİS 0532 1234 5678 9012", "Mersis No: 0212-3456-7890-0015", "0212 345 6789 0012 3456"]) {
      expect(t.maskele(s)).not.toContain("TELEFON");
    }
  });
  it("still masks a phone followed by a full stop and a sentence", () => {
    const t = new MaskeTablosu();
    expect(t.maskele("Tel 0532 123 45 67. Sonra görüşürüz")).toContain("[TELEFON-1]");
    expect(t.maskele("Tel 0532 123 45 67, 2026 yılında")).toContain("[TELEFON-1]");
  });
});

// 04.12.2026: "DAVACI: AHMET YILMAZ" and "Ahmet Yılmaz" are one person; the model must be able to see that, and each place keeps its own spelling
describe("two spellings of one name share a number", () => {
  const kur = () => {
    const t = new MaskeTablosu();
    const m = t.maskele("DAVACI: AHMET YILMAZ. Davacı Ahmet Yılmaz geldi; AHMET YILMAZ imzaladı. Tanık Ayşe Demir.", { adlar: ["Ahmet Yılmaz", "Ayşe Demir"] });
    return { t, m };
  };
  it("gives the second spelling a variant of the same number, and counts one person", () => {
    const { t, m } = kur();
    expect(m).toBe("DAVACI: [TARAF-1]. Davacı [TARAF-1.2] geldi; [TARAF-1] imzaladı. Tanık [TARAF-2].");
    expect(t.sayilar().TARAF).toBe(2);
  });
  it("restores every place as it was written, also with a suffix inside or outside the brackets", () => {
    const { t, m } = kur();
    expect(t.geri(m)).toBe("DAVACI: AHMET YILMAZ. Davacı Ahmet Yılmaz geldi; AHMET YILMAZ imzaladı. Tanık Ayşe Demir.");
    expect(t.geri("[TARAF-1.2]'ın ve [taraf 1.2’in] ve [TARAF-1]")).toBe("Ahmet Yılmaz'ın ve Ahmet Yılmaz’in ve AHMET YILMAZ");
    expect(t.geri("[TARAF-1.9]")).toBe("[TARAF-1.9]");
  });
  it("a later call of the same request keeps the numbers, and a variant is not masked again", () => {
    const { t } = kur();
    expect(t.maskele("Ahmet Yılmaz ve [TARAF-1.2] için ahmet yılmaz", { adlar: ["Ahmet Yılmaz"] })).toBe("[TARAF-1.2] ve [TARAF-1.2] için [TARAF-1.3]");
  });
  it("is held back whole while an answer streams in", () => {
    const { t } = kur();
    const gelen: string[] = [];
    const a = t.geriAkis((p) => gelen.push(p));
    for (const p of ["Sayın [TARAF-1", ".2]", " bey"]) a.ver(p);
    a.bitir();
    expect(gelen.join("")).toBe("Sayın Ahmet Yılmaz bey");
  });
});
