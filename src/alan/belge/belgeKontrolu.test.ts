import { describe, expect, it } from "vitest";
import { kanonikMiktarlar, kanonikTarihler, kanonikTutarlar, kontrolAyraciAyir } from "./kontrolYardim";
import { belgeKontrolu, type KontrolBulgusu, type KontrolTuru } from "./belgeKontrolu";
import { uydurmaBul } from "./agentIstem";
import { KONTROL_KURALLARI, type KontrolKurali } from "../hukuk/kontrolKurallari";

const k = (metin: string, kaynak = "", girdi: Partial<Parameters<typeof belgeKontrolu>[1]> = {}) =>
  belgeKontrolu(metin, { kaynaklar: kaynak ? [{ ad: "Kaynak.pdf", metin: kaynak }] : [], ...girdi });
const tur = (b: readonly KontrolBulgusu[], t: KontrolTuru) => b.filter((x) => x.tur === t);

describe("canonical dates and amounts", () => {
  it("one date in three writings is one date", () => {
    expect(new Set(kanonikTarihler("15.12.2026 ve 2026-12-15 ve 15 Aralık 2026 ve 5/1/2026").map((x) => x.iso))).toEqual(new Set(["2026-12-15", "2026-01-05"]));
  });
  it("50.000 TL, 50.000,00 TL and 50000 TL are one amount; a space-grouped amount too; a year is no amount", () => {
    expect(new Set(kanonikTutarlar("50.000 TL ve 50.000,00 TL ve 50000 TL ve 50 000,00 TL").map((x) => x.kurus))).toEqual(new Set([5_000_000]));
    expect(kanonikTutarlar("2026 yılında 3 kez").length).toBe(0);
    expect(kanonikTutarlar("saat 10 50.000 TL").map((x) => x.kurus)).toEqual([5_000_000]);
  });
  it("splits the lawyer's checks off after a line holding only ---", () => {
    const r = kontrolAyraciAyir("Metin burada.\n\nİkinci paragraf.\n---\nKontrol edilecekler\n- TBK m. 583 el yazısı\n2. Tarihi doğrulayın");
    expect(r.temizMetin).toBe("Metin burada.\n\nİkinci paragraf.");
    expect(r.kontrolNotlari).toEqual(["TBK m. 583 el yazısı", "Tarihi doğrulayın"]);
    expect(kontrolAyraciAyir("Yalnız metin\n---\nbaşka bir çizgi sonrası").kontrolNotlari).toEqual([]);
    expect(kontrolAyraciAyir("Metin\r\n---\r\nKontrol edilecekler:\r\n- bir").kontrolNotlari).toEqual(["bir"]);
    expect(kontrolAyraciAyir("Metin\n---\n- not bir\n- not iki").kontrolNotlari).toEqual(["not bir", "not iki"]);
  });
});

// E07
describe("party side (E07)", () => {
  const DOSYA = { kayitNo: "D-0204", muvekkil: "Kuzey Lojistik A.Ş.", sifat: "Davalı", karsi: "Emre Demir" };
  const DOGRU = "ANKARA 3. ASLİYE HUKUK MAHKEMESİ’NE\nDAVACI: Emre Demir\nDAVALI: Kuzey Lojistik A.Ş.\nVEKİLİ: Av. Selin Kaya\nKONU: Zamanaşımı itirazı";
  it("a defendant's own counsel under the defendant raises nothing", () => {
    expect(tur(k(DOGRU, "", { dosya: DOSYA }).bulgular, "sifat_ters")).toEqual([]);
  });
  it("our client written under the other side's label is an error", () => {
    const b = tur(k("DAVACI: Kuzey Lojistik A.Ş.\nVEKİLİ: Av. Selin Kaya\nDAVALI: Emre Demir", "", { dosya: DOSYA }).bulgular, "sifat_ters");
    expect(b.length).toBeGreaterThan(0);
    expect(b.every((x) => x.seviye === "hata")).toBe(true);
  });
  it("counsel directly under the other side is an error even when the labels are right", () => {
    const b = tur(k("DAVACI: Emre Demir\nVEKİLİ: Av. Selin Kaya\nDAVALI: Kuzey Lojistik A.Ş.", "", { dosya: DOSYA }).bulgular, "sifat_ters");
    expect(b.some((x) => /vekil|müdafi/i.test(x.aciklama))).toBe(true);
  });
  it("a plaintiff client: DAVACI with counsel under it is clean, the same text for a defendant file is not", () => {
    const m = "DAVACI: Ada Aksoy\nVEKİLİ: Av. Can\nDAVALI: Kuzey Ltd";
    expect(tur(k(m, "", { dosya: { muvekkil: "Ada Aksoy", sifat: "Davacı", karsi: "Kuzey Ltd" } }).bulgular, "sifat_ters")).toEqual([]);
    expect(tur(k(m, "", { dosya: { muvekkil: "Kuzey Ltd", sifat: "Davalı", karsi: "Ada Aksoy" } }).bulgular, "sifat_ters").length).toBeGreaterThan(0);
  });
});

// E08
describe("criminal and enforcement files (E08)", () => {
  it("an injured party's counsel is 'vekili', clean", () => {
    const d = { muvekkil: "Bora Ak", sifat: "Müşteki", karsi: "Can Öz" };
    expect(tur(k("MÜŞTEKİ: Bora Ak\nVEKİLİ: Av. Selin Kaya\nŞÜPHELİ: Can Öz", "", { dosya: d }).bulgular, "sifat_ters")).toEqual([]);
  });
  it("counsel under the suspect while our client is the injured party is an error", () => {
    const d = { muvekkil: "Bora Ak", sifat: "Müşteki", karsi: "Can Öz" };
    expect(tur(k("MÜŞTEKİ: Bora Ak\nŞÜPHELİ: Can Öz\nVEKİLİ: Av. Selin Kaya", "", { dosya: d }).bulgular, "sifat_ters").length).toBeGreaterThan(0);
  });
  it("our client the suspect: 'müdafii' is right, 'vekili' is a warning that waits for a lawyer", () => {
    const d = { muvekkil: "Bora Ak", sifat: "Şüpheli", karsi: "Can Öz" };
    expect(tur(k("ŞÜPHELİ: Bora Ak\nMÜDAFİİ: Av. Selin Kaya\nMÜŞTEKİ: Can Öz", "", { dosya: d }).bulgular, "sifat_ters")).toEqual([]);
    const b = tur(k("ŞÜPHELİ: Bora Ak\nVEKİLİ: Av. Selin Kaya\nMÜŞTEKİ: Can Öz", "", { dosya: d }).bulgular, "sifat_ters");
    expect(b).toHaveLength(1);
    expect(b[0]?.seviye).toBe("uyari");
    expect(b[0]?.aciklama).toContain("avukat onayı bekliyor");
  });
  it("an enforcement file: the debtor's counsel under the creditor is an error", () => {
    const d = { muvekkil: "Borç A.Ş.", sifat: "Borçlu", karsi: "Alacak Ltd" };
    expect(tur(k("ALACAKLI: Alacak Ltd\nVEKİLİ: Av. X\nBORÇLU: Borç A.Ş.", "", { dosya: d }).bulgular, "sifat_ters").length).toBeGreaterThan(0);
    expect(tur(k("ALACAKLI: Alacak Ltd\nBORÇLU: Borç A.Ş.\nVEKİLİ: Av. X", "", { dosya: d }).bulgular, "sifat_ters")).toEqual([]);
  });
});

describe("stance (X3)", () => {
  it("a flipped admit / deny statement is its own kind, not a party-side fault", () => {
    const r = k("Davalı borcu kabul etmektedir.", "Davalı borcu reddetmektedir.");
    expect(tur(r.bulgular, "tutum")).toHaveLength(1);
    expect(tur(r.bulgular, "sifat_ters")).toEqual([]);
    expect(tur(r.bulgular, "tutum")[0]?.seviye).toBe("hata");
  });
});

describe("dates, amounts and numbers (E20)", () => {
  const KAYNAK = "Belge: Kira bedeli 50.000,00 TL olarak belirlenmiştir.";
  const DOSYA = { durusmalar: [{ tarih: "2026-12-15", saat: "10:30" }], sureler: [{ baslik: "Cevap", tarih: "2026-12-02" }] };
  const TASLAK = ["1. Taraflar sözleşme yapmıştır.", "2. Kira bedeli 50.000 TL idi.", "10. Duruşma 15.12.2026 günü saat 10:30 olarak belirlendi.", "11. Cevap süresi 02.12.2026.", "12. TBK m. 117 uyarınca temerrüt doğdu."].join("\n");
  it("paragraph numbers, the file's own hearing date, 50.000 TL against 50.000,00 TL and an article number raise no fact finding", () => {
    const r = k(TASLAK, KAYNAK, { dosya: DOSYA });
    expect(tur(r.bulgular, "olgu")).toEqual([]);
    expect(tur(r.bulgular, "mevzuat").every((x) => x.seviye === "bilgi")).toBe(true);
    expect(tur(r.bulgular, "mevzuat")).toHaveLength(1);
  });
  it("an amount and a date that no source holds are warnings, with the words as written", () => {
    const r = k("Davalı 75.000 TL ve 03.03.2020 tarihinde ödeme yaptı.", KAYNAK, { dosya: DOSYA });
    const o = tur(r.bulgular, "olgu");
    expect(o.map((x) => x.metin)).toEqual(expect.arrayContaining([expect.stringContaining("75.000"), "03.03.2020"]));
    expect(o.every((x) => x.seviye === "uyari")).toBe(true);
  });
  it("today's date counts as a source", () => {
    expect(tur(k("Tarih: 01.12.2026", "x", { bugun: "2026-12-01" }).bulgular, "olgu")).toEqual([]);
  });
});

describe("quotes", () => {
  const KAYNAK = "Bilirkişi raporunda şöyle denmiştir: fazla mesai alacağının 112.400 TL olduğu tespit edilmiştir ve bordro kayıtları incelenmiştir.";
  it("a quote that is in the source, with an ellipsis, with other case or Turkish letters, raises nothing", () => {
    expect(tur(k("“Fazla mesai alacağının 112.400 TL olduğu tespit edilmiştir” denmiştir.", KAYNAK).bulgular, "alinti")).toEqual([]);
    expect(tur(k("“fazla mesai alacağının … bordro kayıtları incelenmiştir”", KAYNAK).bulgular, "alinti")).toEqual([]);
  });
  it("a quote that is not in the source is a warning", () => {
    const b = tur(k("Raporda “davacının tüm fazla mesai iddiası aynen kabul edilmiştir” yazar.", KAYNAK).bulgular, "alinti");
    expect(b).toHaveLength(1);
    expect(b[0]?.seviye).toBe("uyari");
  });
  it("no source, no check", () => {
    expect(tur(k("“bu bir uzun alıntı cümlesidir ve kaynağı yoktur”").bulgular, "alinti")).toEqual([]);
  });
});

describe("placeholders and internal codes (E15, X4)", () => {
  it("a mask label left in the text is an error; a restored text has none", () => {
    expect(tur(k("Ödeme [IBAN-1]'e ve [TARAF-1'in] hesabına").bulgular, "etiket").length).toBe(2);
    expect(tur(k("Ödeme TR330006100519786457841326'e ve Deniz Arslan'ın hesabına").bulgular, "etiket")).toEqual([]);
  });
  it("a hidden-value marker or a template slot left in an outside paper is an error", () => {
    expect(tur(k("Tutar [Gelir tutarı gizlendi] TL", "", { disMetinMi: true }).bulgular, "etiket")).toHaveLength(1);
    expect(tur(k("Mahkeme {{mahkeme}} huzurunda").bulgular, "etiket")).toHaveLength(1);
    expect(tur(k("Tarih [DOLDURULACAK: tarih").bulgular, "etiket")).toHaveLength(1);
    expect(tur(k("Tarih [DOLDURULACAK: tarih]").bulgular, "etiket")).toEqual([]);
  });
  it("the program's own record code in an outside paper is an error; 'E-2024' in ordinary text and a four-digit year are not", () => {
    const r = k("Dosyamız D-0118 ve M-0004 sayılı kayıtla yürür.", "", { disMetinMi: true });
    expect(tur(r.bulgular, "uygulama_dili").map((x) => x.metin).sort()).toEqual(["D-0118", "M-0004"]);
    expect(tur(k("E-2024 sayılı makale; Q-0001 ve D-12345 ve OZ-1234", "", { disMetinMi: true }).bulgular, "uygulama_dili")).toEqual([]);
    expect(tur(k("Bkz. D-0118", "", { disMetinMi: false }).bulgular, "uygulama_dili")).toEqual([]);
    for (const kod of ["BK-0007", "YZ-0003-k7z", "HT-0100", "X-0042", "G-0001", "N-0002", "T-0003", "H-0004", "A-0005", "E-0006"]) {
      expect(tur(k(`Kayıt ${kod} içindedir`, "", { disMetinMi: true }).bulgular, "uygulama_dili").length, kod).toBe(1);
    }
  });
});

describe("statute citations are calm (mevzuat)", () => {
  it("a citation not in the sources is information, never an error or a warning, and it never blocks", () => {
    const r = k("TBK m. 117 ve HMK madde 119 uyarınca.", "yok");
    const m = tur(r.bulgular, "mevzuat");
    expect(m).toHaveLength(2);
    expect(m.every((x) => x.seviye === "bilgi")).toBe(true);
  });
  it("a citation that the sources hold is not even listed", () => {
    expect(tur(k("TBK m. 117 uyarınca", "TBK m. 117 hükmü").bulgular, "mevzuat")).toEqual([]);
  });
});

// D4: rows, not literals
describe("rows of kontrolKurallari (D4)", () => {
  it("A1: a law number with another law's short name; a warning while no lawyer has confirmed the row", () => {
    const b = tur(k("6100 sayılı TBK m. 117 uyarınca").bulgular, "mevzuat").filter((x) => x.seviye !== "bilgi");
    expect(b).toHaveLength(1);
    expect(b[0]?.seviye).toBe("uyari");
    expect(b[0]?.aciklama).toContain("avukat onayı bekliyor");
    expect(tur(k("6098 sayılı TBK m. 117 uyarınca").bulgular, "mevzuat").filter((x) => x.seviye !== "bilgi")).toEqual([]);
  });
  it("the same finding is an error once a lawyer has confirmed the row", () => {
    const onayli = [{ ...(require_("A1")), avukatOnayi: "evet, 02.12.2026" }];
    const b = tur(k("6100 sayılı TBK m. 117 uyarınca", "", { kurallar: onayli }).bulgular, "mevzuat").filter((x) => x.seviye !== "bilgi");
    expect(b[0]?.seviye).toBe("hata");
    expect(b[0]?.aciklama).not.toContain("avukat onayı bekliyor");
  });
  it("A3 A4 A5: an old appeal period", () => {
    for (const t of ["Hüküm tefhim edildi; 7 gün içinde istinaf yoluna başvurulabilir (CMK m. 273).", "İİK m. 363 uyarınca 10 gün içinde istinaf yoluna başvurulur.", "Karar tebliğinden itibaren 1 ay içinde temyiz edilebilir (HMK m. 361)."]) {
      const b = tur(k(t).bulgular, "mevzuat").filter((x) => x.seviye !== "bilgi");
      expect(b, t).toHaveLength(1);
      expect(b[0]?.aciklama, t).toContain("iki hafta");
    }
    expect(tur(k("Karar tebliğinden itibaren iki hafta içinde istinaf edilebilir (CMK m. 273).").bulgular, "mevzuat").filter((x) => x.seviye !== "bilgi")).toEqual([]);
    expect(tur(k("Sözleşme 7 gün içinde feshedilir.").bulgular, "mevzuat")).toEqual([]);
  });
});

// E19
describe("case citations and closed chambers (E19)", () => {
  const KUNYE = "Yargıtay 9. HD, 12.03.2024, E. 2023/1234, K. 2024/567";
  it("a citation of a decision that was not supplied is an error; one that was supplied is clean", () => {
    const yok = tur(k("Bkz. Yargıtay 9. HD, 14.03.2025, E. 2025/112, K. 2025/889.", "", { verilenKararlar: [KUNYE] }).bulgular, "atif");
    expect(yok.some((x) => x.seviye === "hata")).toBe(true);
    expect(tur(k("Bkz. (Yargıtay 9. HD, 12.03.2024, E. 2023/1234, K. 2024/567).", "", { verilenKararlar: [KUNYE] }).bulgular, "atif")).toEqual([]);
  });
  it("a decision that stands in a document the lawyer ticked is known too", () => {
    expect(tur(k("Bkz. E. 2022/45, K. 2023/99.", "Mahkeme E. 2022/45 K. 2023/99 sayılı kararında").bulgular, "atif")).toEqual([]);
  });
  it("a closed civil chamber with a 2022 or later date is flagged; before 2022 it is not", () => {
    const b = tur(k("Yargıtay 22. HD, 14.03.2025 tarihli kararı", "").bulgular, "atif");
    expect(b).toHaveLength(1);
    expect(b[0]?.seviye).toBe("uyari");
    expect(b[0]?.aciklama).toContain("avukat onayı bekliyor");
    expect(tur(k("Yargıtay 22. HD, 14.03.2019 tarihli kararı", "").bulgular, "atif")).toEqual([]);
    expect(tur(k("Yargıtay 9. HD, 14.03.2025 tarihli kararı", "").bulgular, "atif")).toEqual([]);
  });
  it("a file's own esas number written 2026/415 E. is not a citation", () => {
    expect(tur(k("Dosya 2026/415 E. sayılı", "").bulgular, "atif")).toEqual([]);
  });
});

// E27B
describe("leftovers of an old sample used as a template (E27B)", () => {
  const SABLON = "Davacı Ahmet Demir, 25.000,00 TL bedelli sözleşmeyi 12.05.2024 tarihinde imzalamıştır. 2024/812 E. sayılı dosya.";
  const DOSYA = { muvekkil: "Zeynep Aksoy", sifat: "Davacı", esas: "2026/65" };
  it("an old name, amount, date or esas number left in the new paper is an error", () => {
    const r = k("Davacı Ahmet Demir 25.000,00 TL ve 12.05.2024 ve 2024/812 E. için", "Bedel 90.000,00 TL", { dosya: DOSYA, sablonMetni: SABLON });
    const b = tur(r.bulgular, "eski_sablon_sizintisi");
    expect(b.every((x) => x.seviye === "hata")).toBe(true);
    expect(b.map((x) => x.metin).join("|")).toMatch(/Ahmet Demir/);
    expect(b.map((x) => x.metin).join("|")).toMatch(/25\.000,00/);
    expect(b.map((x) => x.metin).join("|")).toMatch(/12\.05\.2024/);
    expect(b.map((x) => x.metin).join("|")).toMatch(/2024\/812/);
  });
  it("the new client's name in place of the old one raises nothing; a value that the new file also holds is not a leftover", () => {
    const r = k("Davacı Zeynep Aksoy 90.000,00 TL talep eder.", "Bedel 90.000,00 TL", { dosya: DOSYA, sablonMetni: "Davacı Ahmet Demir, 90.000,00 TL" });
    expect(tur(r.bulgular, "eski_sablon_sizintisi")).toEqual([]);
  });
});

describe("the result", () => {
  it("returns the clean text, the lawyer's checks and the findings; a mask label is looked for in the checks too", () => {
    const r = k("Dilekçe metni.\n---\nKontrol edilecekler\n- TBK m. 583 el yazısı", "x");
    expect(r.temizMetin).toBe("Dilekçe metni.");
    expect(r.kontrolNotlari).toEqual(["TBK m. 583 el yazısı"]);
  });
  it("every finding carries a paragraph number from 1 (0 only for the whole text), a level, a kind, the words and a reason", () => {
    const r = k("Bir.\n\nDavalı 75.000 TL ödedi.", "Bedel 90.000 TL");
    for (const b of r.bulgular) {
      expect(["hata", "uyari", "bilgi"]).toContain(b.seviye);
      expect(b.metin.length).toBeGreaterThan(0);
      expect(b.aciklama.length).toBeGreaterThan(0);
    }
    expect(r.bulgular.find((x) => x.tur === "olgu")?.paragraf).toBe(2);
  });
});

describe("uydurmaBul is a thin caller", () => {
  const KAYNAK = ["Davacı Ahmet Yılmaz 15.03.2021 tarihinde 12.500,00 TL ödedi.", "Yargıtay 9. HD, 12.03.2024, E. 2023/1234, K. 2024/567 Ementa."];
  it("a statute citation or a list number never makes a version 'invented'", () => {
    expect(uydurmaBul("10. Ahmet Yılmaz 12.500,00 TL ödemiştir; TBK m. 117 uyarınca temerrüt doğmuştur.", KAYNAK)).toEqual([]);
  });
  it("an invented amount, date or decision number still is", () => {
    expect(uydurmaBul("Davacı 20.000,00 TL ödedi.", KAYNAK)).toEqual(["20.000,00"]);
    expect(uydurmaBul("Bkz. Yargıtay 9. HD, E. 2023/9999, K. 2024/1.", KAYNAK)).toEqual(["2023/9999", "2024/1"]);
    expect(uydurmaBul("Olay 01.01.2020 günü oldu.", KAYNAK)).toEqual(["01.01.2020"]);
  });
});

function require_(id: string): KontrolKurali {
  const r = KONTROL_KURALLARI.find((x) => x.id === id);
  if (!r) throw new Error(id);
  return r;
}

describe("a number with a unit word is a fact too (16-K1-07b)", () => {
  const KAYNAK = "Sözleşmede kira bedeli 50.000,00 TL olarak belirlenmiştir.";
  const olgu = (metin: string, kaynak = KAYNAK) => tur(k(metin, kaynak).bulgular, "olgu");

  it("a duration absent from the sources is one olgu warning; present, none", () => {
    const o = olgu("Davalı 45 gün içinde ödeme yapmalıdır.");
    expect(o).toHaveLength(1);
    expect(o[0]?.seviye).toBe("uyari");
    expect(o[0]?.metin).toBe("45 gün");
    expect(olgu("Davalı 45 gün içinde ödeme yapmalıdır.", `${KAYNAK} İhtarda 45 gün süre verilmiştir.`)).toEqual([]);
  });
  it("months, years, working days, instalments, percentages and areas", () => {
    const metin = ["Kira 3 ay gecikti.", "Sözleşme 2 yıl sürdü.", "Süre 10 iş günüdür.", "Faiz %20 uygulanır.", "Oran yüzde 30 olarak belirlendi.", "Taşınmaz 150 m² büyüklüktedir.", "Bedel 3 taksitte ödenecektir."].join("\n");
    expect(olgu(metin).map((x) => x.metin)).toEqual(["3 ay", "2 yıl", "10 iş günü", "%20", "yüzde 30", "150 m²", "3 taksit"]);
  });
  it("the same quantity written another way in the sources counts as seen", () => {
    expect(olgu("Faiz %20 uygulanır.", `${KAYNAK} Yıllık yüzde 20 faiz.`)).toEqual([]);
    expect(olgu("Faiz yüzde 20 uygulanır.", `${KAYNAK} Faiz oranı 20% idi.`)).toEqual([]);
    expect(olgu("Alan 150 m² idir.", `${KAYNAK} Alan 150 metrekare.`)).toEqual([]);
    expect(olgu("Süre 10 iş günüdür.", `${KAYNAK} 10 iş günü içinde.`)).toEqual([]);
    expect(olgu("Süre 45 günlük olup", `${KAYNAK} 45 gün`)).toEqual([]);
  });
  it("paragraph numbers, list numbers, statute citations and years are not quantities", () => {
    const r = k(["10. Davalı sözleşmeyi feshetmiştir.", "11. Bu durumda TBK m. 117 uygulanır.", "12) 2026 yılında dava açılmıştır.", "Madde 5 gereği, 3. kişi, 1. Hukuk Dairesi"].join("\n"), KAYNAK);
    expect(tur(r.bulgular, "olgu")).toEqual([]);
    expect(tur(r.bulgular, "mevzuat")).toHaveLength(1);
    expect(tur(r.bulgular, "mevzuat")[0]?.seviye).toBe("bilgi");
  });
  it("the lawyer's own question counts as a source, and nothing is flagged without any source", () => {
    expect(olgu("45 gün içinde öde.", "Soru: 45 gün içinde ödeme isteyen bir ihtar yaz")).toEqual([]);
    expect(tur(k("45 gün içinde öde.").bulgular, "olgu")).toEqual([]);
  });
  it("the helper reads a quantity once, in one canonical form", () => {
    expect(kanonikMiktarlar("45 gün, %20, yüzde 20, 20 %, 150 m², 150 metrekare, 10 iş günü").map((x) => x.anahtar)).toEqual(["45|gun", "%|20", "%|20", "%|20", "150|m2", "150|m2", "10|isgunu"]);
  });
  it("uydurmaBul, the thin caller, flags such a quantity again", () => {
    expect(uydurmaBul("Davalı 45 gün içinde ödemelidir.", [KAYNAK])).toContain("45 gün");
    expect(uydurmaBul("Davalı 45 gün içinde ödemelidir.", [`${KAYNAK} 45 gün`])).toEqual([]);
  });
});

describe("labels of the privacy gate left in a draft", () => {
  it("an amount or number label that stayed is reported; a template's own [TUTAR] blank is not taken for one", () => {
    const s = belgeKontrolu("Talebimiz [TUTAR-1] TL olup takip no [NUMARA-2] dir.", { kaynaklar: [], bugun: "2026-12-05" });
    expect(s.bulgular.filter((b) => b.tur === "etiket").map((b) => b.metin)).toEqual(["[TUTAR-1]", "[NUMARA-2]"]);
    expect(belgeKontrolu("Bedel [TUTAR] TL", { kaynaklar: [] }).bulgular.filter((b) => b.aciklama.startsWith("Gizlilik etiketi"))).toEqual([]);
  });
});
