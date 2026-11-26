import { describe, expect, it } from "vitest";
import { gorunenEsas, gorunenMahkeme, gorunenTaraf, mahkemeKisa, tarafKisa } from "./gorunum";

describe("gorunenMahkeme", () => {
  it("writes a court in capitals by the naming rule, numbers kept", () => {
    expect(gorunenMahkeme("İSTANBUL 23. İŞ MAHKEMESİ")).toBe("İstanbul 23. İş Mahkemesi");
    expect(gorunenMahkeme("ANKARA 5. İCRA DAİRESİ")).toBe("Ankara 5. İcra Dairesi");
    expect(gorunenMahkeme("İSTANBUL BÖLGE ADLİYE MAHKEMESİ 12. HUKUK DAİRESİ")).toBe("İstanbul Bölge Adliye Mahkemesi 12. Hukuk Dairesi");
  });
  it("keeps T.C., SGK, AYM, HMK, İİK and the like in capitals", () => {
    expect(gorunenMahkeme("T.C. ANKARA 3. ASLİYE HUKUK MAHKEMESİ")).toBe("T.C. Ankara 3. Asliye Hukuk Mahkemesi");
    expect(gorunenMahkeme("SGK İSTANBUL İL MÜDÜRLÜĞÜ")).toBe("SGK İstanbul İl Müdürlüğü");
    expect(gorunenMahkeme("ANAYASA MAHKEMESİ AYM")).toBe("Anayasa Mahkemesi AYM");
    expect(gorunenMahkeme("HMK İİK AYM MADDESİ")).toBe("HMK İİK AYM Maddesi");
  });
  it("leaves a court already written well, and nothing, alone", () => {
    expect(gorunenMahkeme("İstanbul 5. Sulh Hukuk")).toBe("İstanbul 5. Sulh Hukuk");
    expect(gorunenMahkeme("")).toBe("");
  });
});

describe("gorunenTaraf", () => {
  it("a person and a company, Turkish capitals, trade form in its one spelling", () => {
    expect(gorunenTaraf("ÜMİT GÜMÜŞ")).toBe("Ümit Gümüş");
    expect(gorunenTaraf("TAŞ KASAP ET VE ET ÜRÜNLERİ TİCARET VE SANAYİ LİMİTED ŞİRKETİ")).toBe("Taş Kasap Et ve Et Ürünleri Tic. ve San. Ltd. Şti.");
    expect(gorunenTaraf("ABC İNŞAAT A.Ş.")).toBe("ABC İnşaat A.Ş.");
  });
  it("the foreign-word rule: WILLIAM SMITH is not Turkish-lowered", () => {
    expect(gorunenTaraf("WILLIAM SMITH")).toBe("William Smith");
  });
  it("T.C. stays in capitals", () => {
    expect(gorunenTaraf("T.C. SOSYAL GÜVENLİK KURUMU")).toBe("T.C. Sosyal Güvenlik Kurumu");
  });
});

describe("tarafKisa", () => {
  it("several parties: the first one's surname, 've diğ.' and the count", () => {
    expect(tarafKisa("1- AYDIN KOCABAŞ 2- HASAN MURAT BEZİRCİ 3- AHMET YILMAZ 4- ALİ VELİ")).toBe("Kocabaş ve diğ. (4)");
  });
  it("a company: its name without the trade-form tail", () => {
    expect(tarafKisa("TAŞ KASAP ET VE ET ÜRÜNLERİ TİCARET VE SANAYİ LİMİTED ŞİRKETİ")).toBe("Taş Kasap Et ve Et Ürünleri");
    expect(tarafKisa("BORSAN ULUSLARARASI TAŞIMACILIK ANONİM ŞİRKETİ")).toBe("Borsan Uluslararası Taşımacılık");
  });
  it("one person: the full name; a company first among several keeps its short name; empty is empty", () => {
    expect(tarafKisa("ÜMİT GÜMÜŞ")).toBe("Ümit Gümüş");
    expect(tarafKisa("1- TAŞ KASAP LTD. ŞTİ. 2- ALİ VELİ")).toBe("Taş Kasap ve diğ. (2)");
    expect(tarafKisa("")).toBe("");
  });
  it("'ve diğerleri' on one name is 'X ve diğ.'", () => {
    expect(tarafKisa("AYDIN KOCABAŞ VE DİĞERLERİ")).toBe("Kocabaş ve diğ.");
  });
});

describe("mahkemeKisa", () => {
  it("the big cities by three letters and a dot, the word Mahkemesi dropped: what fits one line of a calendar item", () => {
    expect(mahkemeKisa("İSTANBUL 39. İŞ MAHKEMESİ")).toBe("İst. 39. İş");
    expect(mahkemeKisa("ANKARA 5. ASLİYE TİCARET MAHKEMESİ")).toBe("Ank. 5. Asliye Ticaret");
    expect(mahkemeKisa("İzmir 3. Sulh Hukuk Mahkemesi")).toBe("İzm. 3. Sulh Hukuk");
  });
  it("a district or another city is kept whole", () => {
    expect(mahkemeKisa("KÜÇÜKÇEKMECE 4. İCRA CEZA MAHKEMESİ")).toBe("Küçükçekmece 4. İcra Ceza");
    expect(mahkemeKisa("Konya 2. Asliye Ticaret Mahkemesi")).toBe("Konya 2. Asliye Ticaret");
  });
  it("what has no 'Mahkemesi' is left as it is written, and nothing stays nothing", () => {
    expect(mahkemeKisa("İstanbul 5. İcra Dairesi")).toBe("İst. 5. İcra Dairesi");
    expect(mahkemeKisa("")).toBe("");
  });

  it("Arabic particles: bin, bint, ibn lower case, and the name is lowered the foreign way (HILAL, not Hılal)", () => {
    expect(gorunenTaraf("HILAL NOMAN BIN SALEH")).toBe("Hilal Noman bin Saleh");
    expect(gorunenTaraf("SALEH BIN SALEH; HILAL NOMAN BIN SALEH")).toBe("Saleh bin Saleh; Hilal Noman bin Saleh");
    expect(gorunenTaraf("FATIMA BINT KHALID")).toBe("Fatima bint Khalid");
    expect(gorunenTaraf("AHMED NAEL JAWDAT ASHHAB")).toBe("Ahmed Nael Jawdat Ashhab");
  });
});

describe("gorunenEsas", () => {
  it("shows a court number as 'YYYY/N E.', never in capitals with the word ESAS", () => {
    expect(gorunenEsas("2018/590 ESAS")).toBe("2018/590 E.");
    expect(gorunenEsas("2018/590")).toBe("2018/590 E.");
    expect(gorunenEsas("2023/1 Sor No")).toBe("2023/1 Sor No");
  });
  it("owner decision 26.11: 'E.' only for a plain year/number, everything else exactly as typed", () => {
    expect(gorunenEsas("2026/41")).toBe("2026/41 E.");
    expect(gorunenEsas("2026 / 41")).toBe("2026/41 E.");
    expect(gorunenEsas("2026/41 E.")).toBe("2026/41 E.");
    expect(gorunenEsas("2026/41 e")).toBe("2026/41 E.");
    expect(gorunenEsas("2026/41 Esas")).toBe("2026/41 E.");
    expect(gorunenEsas("2026-41")).toBe("2026/41 E.");
    expect(gorunenEsas("2026/41.")).toBe("2026/41 E.");
    expect(gorunenEsas("2026")).toBe("2026");
    expect(gorunenEsas("26/41")).toBe("26/41");
    expect(gorunenEsas("2026/41 Esas, 2025/9 Karar")).toBe("2026/41 Esas, 2025/9 Karar");
    expect(gorunenEsas("Ankara 3. İş 2026/41")).toBe("Ankara 3. İş 2026/41");
    expect(gorunenEsas("Eski dosya İİ-5")).toBe("Eski dosya İİ-5");
    expect(gorunenEsas("2013/26205 Eski 2025/18866 ESAS")).toBe("2013/26205 Eski 2025/18866 ESAS");
    expect(gorunenEsas("  ")).toBe("");
  });
  it("leaves what is no court number as typed", () => {
    expect(gorunenEsas(" 385 ")).toBe("385");
    expect(gorunenEsas("")).toBe("");
  });
});
