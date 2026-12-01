import { describe, expect, it } from "vitest";
import { esasAnahtari, eslestir, EVRAK_TURLERI, EVRAK_TURU_ADI, mahkemeAnahtari, okunamadiMi, tani, type EslesenDosya } from "./sorgular";

// Made-up papers in the shape UYAP gives them. No real names, courts' numbers and esas numbers invented.
const BILIRKISI = `T.C.
İSTANBUL 3. ASLİYE TİCARET MAHKEMESİ
ESAS NO : 2025/123
BİLİRKİŞİ RAPORU

DAVACI : Örnek Gıda A.Ş.
DAVALI : Deneme Lojistik Ltd. Şti.

Mahkemenizin 12/09/2026 tarihli ara kararı ile tarafımıza tevdi edilen dosyada inceleme yapılmıştır.
SONUÇ: Davacının alacağı hesaplanmıştır.
RAPOR TARİHİ : 18.11.2026
Bilirkişi`;

const ZABIT = `T.C.
ANKARA 7. ASLİYE HUKUK MAHKEMESİ
DURUŞMA ZAPTI
ESAS NO : 2024/88
CELSE NO : 4
DURUŞMA TARİHİ : 24/11/2026
Açık yargılamaya devam olundu. Taraf vekilleri hazır.
G.D: Davacı vekilinin delillerini sunması için süre verilmesine, duruşmanın 12/03/2027 günü saat 10:30'a bırakılmasına karar verildi.`;

const GEREKCELI = `T.C.
İZMİR 2. İŞ MAHKEMESİ
GEREKÇELİ KARAR
ESAS NO : 2023/456
KARAR NO : 2026/301
HAKİM : Kurgu Hakim
KARAR TARİHİ : 05.11.2026
Davanın kabulüne dair aşağıdaki hüküm kurulmuştur.
HÜKÜM: Gerekçesi yukarıda açıklandığı üzere davanın KABULÜ ile işe iadeye,
Kararın tebliğinden itibaren iki hafta içinde istinaf yolu açık olmak üzere karar verildi.`;

const TENSIP = `T.C.
İSTANBUL 14. ASLİYE HUKUK MAHKEMESİ
TENSİP ZAPTI
ESAS NO: 2026/77
Dava dilekçesi ve eklerinin davalıya tebliğine, cevap için iki hafta süre verilmesine,
Ön inceleme duruşmasının 05.03.2027 günü saat 09:40'da yapılmasına karar verildi. 20.11.2026`;

const TEBLIGAT = `ELEKTRONİK TEBLİGAT BİLGİLERİ
Gönderen: İstanbul 3. Asliye Ticaret Mahkemesi
Dosya: 2025/123 Esas
Evrak: Bilirkişi raporu
Bu tebligat 24.11.2026 tarihinde alıcının adresine ulaşmıştır.`;

const CEVAP = `İSTANBUL 3. ASLİYE TİCARET MAHKEMESİ'NE
DOSYA NO : 2025/123 Esas
CEVABA CEVAP DİLEKÇESİ SUNAN (DAVACI) : Örnek Gıda A.Ş.
Davalı tarafın cevap dilekçesine karşı beyanlarımız aşağıdadır. 21.11.2026`;

describe("tani: what a paper is, from its text", () => {
  it("a bilirkişi raporu: court, esas, kind and the report's date, all certain", () => {
    const t = tani(BILIRKISI);
    expect(t.mahkeme).toEqual({ deger: "İSTANBUL 3. ASLİYE TİCARET MAHKEMESİ", emin: true });
    expect(t.esasNo).toEqual({ deger: "2025/123", emin: true });
    expect(t.tur).toEqual({ deger: "bilirkisi", emin: true });
    expect(t.tarih).toEqual({ deger: "2026-11-18", emin: true });
    expect(t.kararNo.deger).toBe("");
    expect(t.durusmaTarihi.deger).toBe("");
  });

  it("a duruşma zaptı: the session day is its date, the next hearing and its hour come from 'bırakılmasına'", () => {
    const t = tani(ZABIT);
    expect(t.tur.deger).toBe("zabit");
    expect(t.mahkeme.deger).toBe("ANKARA 7. ASLİYE HUKUK MAHKEMESİ");
    expect(t.esasNo.deger).toBe("2024/88");
    expect(t.tarih).toEqual({ deger: "2026-11-24", emin: true });
    expect(t.durusmaTarihi).toEqual({ deger: "2027-03-12", emin: true });
    expect(t.durusmaSaati).toBe("10:30");
  });

  it("a zabıt whose session line is right above the decision: the session day is not taken for the next hearing", () => {
    const t = tani("DURUŞMA ZAPTI\nESAS NO : 2024/88\nDURUŞMA TARİHİ : 20/11/2026\nduruşmanın 12/03/2027 günü saat 10:30'a bırakılmasına karar verildi.");
    expect(t.durusmaTarihi.deger).toBe("2027-03-12");
    expect(t.durusmaSaati).toBe("10:30");
    expect(t.tarih.deger).toBe("2026-11-20");
  });

  it("a gerekçeli karar: karar no and karar tarihi; the HÜKÜM gives the summary", () => {
    const t = tani(GEREKCELI);
    expect(t.tur.deger).toBe("gerekceli");
    expect(t.esasNo.deger).toBe("2023/456");
    expect(t.kararNo).toEqual({ deger: "2026/301", emin: true });
    expect(t.tarih.deger).toBe("2026-11-05");
    expect(t.ozet).toMatch(/^Gerekçesi yukarıda/);
    expect(t.ozet.length).toBeLessThanOrEqual(161);
  });

  it("a tensip: the hearing 'yapılmasına' is the next hearing; an undated label leaves the date doubtful", () => {
    const t = tani(TENSIP);
    expect(t.tur.deger).toBe("tensip");
    expect(t.esasNo.deger).toBe("2026/77");
    expect(t.durusmaTarihi.deger).toBe("2027-03-05");
    expect(t.durusmaSaati).toBe("09:40");
    expect(t.tarih).toEqual({ deger: "2026-11-20", emin: false });
  });

  it("an e-tebligat notice: kind tebligat, the arrival day read from the receipt sentence, esas written after the number", () => {
    const t = tani(TEBLIGAT);
    expect(t.tur.deger).toBe("tebligat");
    expect(t.ulasmaGunu).toBe("2026-11-24");
    expect(t.esasNo.deger).toBe("2025/123");
    expect(t.mahkeme).toEqual({ deger: "İstanbul 3. Asliye Ticaret Mahkemesi", emin: true });
  });

  it("a cevaba cevap dilekçesi counts as cevap; dates written dd.mm.yyyy and dd/mm/yyyy both read", () => {
    const t = tani(CEVAP);
    expect(t.tur.deger).toBe("cevap");
    expect(t.esasNo.deger).toBe("2025/123");
    expect(t.tarih.deger).toBe("2026-11-21");
  });

  it("an unknown paper is 'diğer' and doubtful; an empty text is unreadable", () => {
    const t = tani("Bir dilekçe metni, başlıksız ve numarasız. 01.02.2026");
    expect(t.tur).toEqual({ deger: "diger", emin: false });
    expect(t.mahkeme).toEqual({ deger: "", emin: false });
    expect(t.esasNo).toEqual({ deger: "", emin: false });
    expect(okunamadiMi("  \n ")).toBe(true);
    expect(okunamadiMi(BILIRKISI)).toBe(false);
  });

  it("an impossible day is not a date", () => {
    expect(tani("RAPOR TARİHİ : 31.02.2026").tarih.deger).toBe("");
  });

  it("a kind far down the text is doubtful", () => {
    const t = tani(`${"Uzun bir giriş metni. ".repeat(40)}\nBİLİRKİŞİ RAPORU`);
    expect(t.tur).toEqual({ deger: "bilirkisi", emin: false });
  });
});

const DOSYALAR: EslesenDosya[] = [
  { kayit: "D-0118", merci: "İst. 3. Asliye Ticaret", esas: "2025/0123", durum: "Derdest", sorumlu: "AY" },
  { kayit: "D-0119", merci: "İstanbul 9. Asliye Hukuk Mahkemesi", esas: "2025/123", durum: "Derdest" },
  { kayit: "D-0120", merci: "İstanbul 3. Asliye Ticaret Mahkemesi", esas: "2024/55", durum: "Kapandı" },
  { kayit: "D-0121", merci: "Ankara 7. AHM", esas: "2024/88", durum: "Derdest" },
  { kayit: "D-0122", merci: "", esas: "", durum: "Derdest" },
];

describe("eslestir: the dosya a paper belongs to", () => {
  it("folds case, dots, Turkish letters and short forms", () => {
    expect(mahkemeAnahtari("İSTANBUL 3. ASLİYE TİCARET MAHKEMESİ")).toBe(mahkemeAnahtari("İst. 3. Asliye Ticaret"));
    expect(mahkemeAnahtari("ANKARA 7. ASLİYE HUKUK MAHKEMESİ")).toBe(mahkemeAnahtari("Ankara 7. AHM"));
    expect(esasAnahtari("2025/0123")).toBe("2025/123");
    expect(esasAnahtari("2025-123 E.")).toBe("2025/123");
    expect(esasAnahtari("yok")).toBe("");
  });

  it("court and esas together give the one exact match", () => {
    const e = eslestir(tani(BILIRKISI), DOSYALAR);
    expect(e.tam?.kayit).toBe("D-0118");
    expect(e.yakin).toEqual([]);
    expect(eslestir(tani(ZABIT), DOSYALAR).tam?.kayit).toBe("D-0121");
  });

  it("the same esas at another court is not a match: the closest three, the same esas first", () => {
    const e = eslestir({ mahkeme: { deger: "İSTANBUL 5. ASLİYE TİCARET MAHKEMESİ", emin: true }, esasNo: { deger: "2025/123", emin: true } }, DOSYALAR);
    expect(e.tam).toBeNull();
    expect(e.yakin).toHaveLength(3);
    expect(e.yakin.map((d) => d.kayit).slice(0, 2).sort()).toEqual(["D-0118", "D-0119"]);
  });

  it("nothing read: three dosyalar, open ones first", () => {
    const e = eslestir({ mahkeme: { deger: "", emin: false }, esasNo: { deger: "", emin: false } }, DOSYALAR);
    expect(e.tam).toBeNull();
    expect(e.yakin.map((d) => d.kayit)).toEqual(["D-0118", "D-0119", "D-0121"]);
  });

  it("two dosyalar with the same court and esas are not guessed between", () => {
    const iki = [...DOSYALAR, { kayit: "D-0130", merci: "İstanbul 3. Asliye Ticaret Mahkemesi", esas: "2025/123", durum: "Derdest" }];
    const e = eslestir(tani(BILIRKISI), iki);
    expect(e.tam).toBeNull();
    expect(e.yakin.map((d) => d.kayit).slice(0, 2).sort()).toEqual(["D-0118", "D-0130"]);
  });
});

describe("papers as the lawyers' own and the Ministry's printouts write them (found with sample papers)", () => {
  it("a petition addressed to the court in the dative (…MAHKEMESİNE) with 'DOSYA NO : 2026/233 E.'", () => {
    const t = tani(`İSTANBUL 12. İCRA HUKUK MAHKEMESİNE
DOSYA NO : 2026/233 E.
CEVAP DİLEKÇESİ
SUNAN : Av. Örnek Vekil
Talebin reddine karar verilmesini saygıyla arz ve talep ederim. 02/11/2026`);
    expect(t.mahkeme).toEqual({ deger: "İSTANBUL 12. İCRA HUKUK MAHKEMESİ", emin: true });
    expect(t.esasNo).toEqual({ deger: "2026/233", emin: true });
    expect(t.tur.deger).toBe("cevap");
  });

  it("a court with a two-word place before its number is certain (İSTANBUL ANADOLU 21. SULH HUKUK MAHKEMESİ)", () => {
    const t = tani("T.C.\nİSTANBUL ANADOLU 21. SULH HUKUK MAHKEMESİ\nTENSİP ZAPTI\nESAS NO : 2026/312");
    expect(t.mahkeme).toEqual({ deger: "İSTANBUL ANADOLU 21. SULH HUKUK MAHKEMESİ", emin: true });
  });

  it("the next hearing is not taken for the paper's own date (a tensip with no date of its own leaves it empty or doubtful)", () => {
    const t = tani(`T.C.\nİSTANBUL ANADOLU 21. SULH HUKUK MAHKEMESİ\nTENSİP ZAPTI\nESAS NO : 2026/312\n3- Ön inceleme için duruşmanın 18/09/2026 günü saat 10:30'a bırakılmasına,`);
    expect(t.durusmaTarihi.deger).toBe("2026-09-18");
    expect(t.tarih.deger).not.toBe("2026-09-18");
  });
});


describe("a cancelled or left hearing day is not taken for the next one (publish 1.30)", () => {
  it("skips the day that is cancelled or being left", () => {
    expect(tani("Duruşmanın 05/03/2027 günlü celsesinin iptal edilmesine, duruşmanın 12/03/2027 günü saat 10:00'a bırakılmasına").durusmaTarihi.deger).toBe("2027-03-12");
    expect(tani("Duruşmanın 05/03/2027 tarihinden ertelenmesine, duruşmanın 12/03/2027 günü saat 10:00'a bırakılmasına").durusmaTarihi.deger).toBe("2027-03-12");
    expect(tani("Duruşma tarihi: 05.03.2027 (iptal edildi)").durusmaTarihi.deger).toBe("");
  });
});

describe("2.19 the kinds of UYAP papers of an enforcement file and of the appeal", () => {
  const ORNEKLER: [string, string, string][] = [
    ["odemeEmri", "T.C.\nİSTANBUL 5. İCRA DAİRESİ\nÖDEME EMRİ\nDOSYA NO : 2026/1234", "Ödeme emri"],
    ["icraEmri", "T.C.\nANKARA 3. İCRA DAİRESİ\nİCRA EMRİ\nDOSYA NO : 2026/55", "İcra emri"],
    ["haciz89", "T.C.\nKONYA 2. İCRA DAİRESİ\n89/1 HACİZ İHBARNAMESİ\nDOSYA NO : 2026/77", "89/1 haciz ihbarnamesi"],
    ["istinaf", "İSTANBUL BÖLGE ADLİYE MAHKEMESİ'NE\nİSTİNAF DİLEKÇESİ\nDOSYA NO : 2025/123 Esas", "İstinaf dilekçesi"],
    ["temyiz", "YARGITAY 11. HUKUK DAİRESİ'NE\nTEMYİZ DİLEKÇESİ\nDOSYA NO : 2025/123 Esas", "Temyiz dilekçesi"],
    ["muhtira", "T.C.\nİZMİR 4. İCRA DAİRESİ\nMUHTIRA\nDOSYA NO : 2026/90", "Muhtıra"],
  ];
  it.each(ORNEKLER)("%s is recognised from its title", (tur, metin, ad) => {
    expect(tani(metin).tur).toEqual({ deger: tur, emin: true });
    expect(EVRAK_TURU_ADI[tur as keyof typeof EVRAK_TURU_ADI]).toBe(ad);
    expect(EVRAK_TURLERI).toContain(tur);
  });

  it("the earlier kinds keep their order: a gerekçeli karar that mentions the istinaf way, a tebligat that names an ödeme emri", () => {
    expect(tani(GEREKCELI).tur.deger).toBe("gerekceli");
    expect(tani(TEBLIGAT).tur.deger).toBe("tebligat");
    expect(tani("ELEKTRONİK TEBLİGAT BİLGİLERİ\nEvrak: Ödeme emri\nBu tebligat 24.11.2026 tarihinde alıcının adresine ulaşmıştır.").tur.deger).toBe("tebligat");
    for (const [metin, tur] of [[BILIRKISI, "bilirkisi"], [ZABIT, "zabit"], [TENSIP, "tensip"], [CEVAP, "cevap"]] as const) expect(tani(metin).tur.deger).toBe(tur);
  });

  it("a PDF with no readable text answers belge_metinsiz and gets no guessed kind", async () => {
    const { evrakOku } = await import("../../servis/uyapOku");
    const y = await evrakOku("tarama.pdf", new TextEncoder().encode("%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF"));
    expect(y.metin).toBe("");
    expect(y.kod).toBe("belge_metinsiz");
    expect(tani(y.metin).tur).toEqual({ deger: "diger", emin: false });
  });
});
