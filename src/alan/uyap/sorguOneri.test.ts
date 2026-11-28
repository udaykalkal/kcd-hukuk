import { describe, expect, it } from "vitest";
import { evrakDosyaAdi, evrakDurumu, farkMetni, kuralSec, oneriler, tebligSayilir, varsayilanSecim, type OneriGirdisi } from "./sorguOneri";

const DOSYA = { kayit: "D-0118", merci: "İst. 3. Asliye Ticaret", esas: "2025/123", sorumlu: "AY", drive: "klasor123", muvekkil: "Örnek Gıda A.Ş." };
const temel: OneriGirdisi = { tur: "bilirkisi", mahkeme: "İSTANBUL 3. ASLİYE TİCARET MAHKEMESİ", tarih: "2026-11-18", durusmaTarihi: "", durusmaSaati: "", dosya: DOSYA, durusmalar: [], bugun: "2026-11-26" };

describe("kuralSec: the deadline rule a paper starts", () => {
  it("follows the kind", () => {
    expect(kuralSec("tensip", "")).toBe("hmk_cevap");
    expect(kuralSec("cevap", "")).toBe("hmk_replik");
    expect(kuralSec("bilirkisi", "")).toBe("hmk_bilirkisi");
    for (const t of ["araKarar", "tebligat", "zabit", "diger"] as const) expect(kuralSec(t, "")).toBeNull();
  });

  it("a gerekçeli karar: istinaf from a first-instance court, temyiz from a regional court, the law by the court", () => {
    expect(kuralSec("gerekceli", "İZMİR 2. İŞ MAHKEMESİ")).toBe("hmk_istinaf");
    expect(kuralSec("gerekceli", "İSTANBUL BÖLGE ADLİYE MAHKEMESİ 12. HUKUK DAİRESİ")).toBe("hmk_temyiz");
    expect(kuralSec("gerekceli", "ANKARA 4. AĞIR CEZA MAHKEMESİ")).toBe("cmk_istinaf");
    expect(kuralSec("gerekceli", "İSTANBUL 2. İDARE MAHKEMESİ")).toBe("iyuk_istinaf");
    expect(kuralSec("gerekceli", "İSTANBUL 5. İCRA HUKUK MAHKEMESİ")).toBe("iik_istinaf");
  });
});

describe("oneriler", () => {
  it("names the rule and its basis; the Drive save needs the dosya's folder", () => {
    const o = oneriler(temel);
    expect(o.sure).toMatchObject({ kuralId: "hmk_bilirkisi", ad: "Bilirkişi raporuna itiraz" });
    expect(o.sure?.neden).toMatch(/^HMK m\. 281\/1/);
    expect(o.belge.mumkun).toBe(true);
    expect(oneriler({ ...temel, dosya: { ...DOSYA, drive: "" } }).belge).toMatchObject({ mumkun: false, neden: expect.stringMatching(/klasörü yok/) });
    expect(o.gorev.neden).toBe("Dosyanın sorumlusu AY için açılır.");
    expect(o.not.metin).toBe("UYAP: Bilirkişi raporu geldi (18.11.2026)");
    expect(varsayilanSecim(o)).toEqual({ belge: true, sure: true, durusma: false, gorev: true, not: true });
  });

  it("a tensip proposes the cevap süre but leaves it off: it applies only when the office acts for the davalı", () => {
    const o = oneriler({ ...temel, tur: "tensip" });
    expect(o.sure).toMatchObject({ kuralId: "hmk_cevap" });
    expect(o.sure?.neden).toMatch(/davalı vekiliyseniz açın/);
    expect(varsayilanSecim(o)).toMatchObject({ sure: false, gorev: false });
  });

  it("a paper that starts no süre proposes none", () => {
    const o = oneriler({ ...temel, tur: "araKarar" });
    expect(o.sure).toBeNull();
    expect(varsayilanSecim(o).sure).toBe(false);
  });

  it("the hearing: new when the list has none ahead, nothing when the same day is there, both days when they differ", () => {
    const g = { ...temel, tur: "zabit" as const, durusmaTarihi: "2027-03-12", durusmaSaati: "10:30" };
    expect(oneriler(g).durusma).toMatchObject({ durum: "yeni", tarih: "2027-03-12", saat: "10:30" });
    expect(oneriler({ ...g, durusmalar: [{ kayit: "E-0501", tarih: "2027-03-12", saat: "10:30" }] }).durusma).toEqual({ durum: "ayni" });
    const f = oneriler({ ...g, durusmalar: [{ kayit: "E-0400", tarih: "2026-10-01", saat: "" }, { kayit: "E-0501", tarih: "2027-03-05", saat: "09:00" }] }).durusma;
    expect(f).toMatchObject({ durum: "farkli", liste: { kayit: "E-0501" }, neden: "UYAP'ta 12.03.2027, listede 05.03.2027" });
    expect(oneriler({ ...g, durusmaTarihi: "2026-01-01" }).durusma).toEqual({ durum: "yok" });
    expect(varsayilanSecim(oneriler(g)).durusma).toBe(true);
  });

  it("no responsible lawyer: the görev is the person's own", () => {
    expect(oneriler({ ...temel, dosya: { ...DOSYA, sorumlu: "" } }).gorev.neden).toMatch(/sizin adınıza/);
  });
});

describe("small helpers", () => {
  it("e-tebligat counts as served at the end of the fifth day after it reached the address", () => {
    expect(tebligSayilir(true, "2026-11-24")).toBe("2026-11-29");
    expect(tebligSayilir(false, "2026-11-24")).toBe("2026-11-24");
    expect(tebligSayilir(true, "")).toBe("");
  });

  it("the Drive name follows the office's naming", () => {
    expect(evrakDosyaAdi({ tarih: "2026-11-18", muvekkil: "Örnek Gıda A.Ş.", esas: "2025/123", tur: "bilirkisi", uzanti: "udf" })).toBe("2026-11-18 Örnek Gıda A.Ş. 2025-123 UYAP Bilirkişi raporu v1.udf");
  });

  it("the state of a row", () => {
    expect(evrakDurumu({ okunamadi: true, dosya: "", onaylandi: false })).toBe("Okunamadı");
    expect(evrakDurumu({ okunamadi: false, dosya: "", onaylandi: false })).toBe("Eşleşmedi");
    expect(evrakDurumu({ okunamadi: false, dosya: "D-1", onaylandi: false })).toBe("Tanındı");
    expect(evrakDurumu({ okunamadi: true, dosya: "D-1", onaylandi: true })).toBe("Onaylandı");
    expect(farkMetni("2027-03-12", "2027-03-05")).toBe("UYAP'ta 12.03.2027, listede 05.03.2027");
  });
});

describe("no deadline that may not exist is ticked beforehand (publish 1.30)", () => {
  const girdi = (tur: "cevap" | "gerekceli" | "bilirkisi", mahkeme: string) => ({ tur, mahkeme, tarih: "", durusmaTarihi: "", durusmaSaati: "", dosya: null, durusmalar: [], bugun: "2027-01-01" });
  it("a reply paper and a higher court's decision are offered but left off", () => {
    for (const g of [girdi("cevap", "İZMİR 2. İŞ MAHKEMESİ"), girdi("gerekceli", "İSTANBUL BÖLGE ADLİYE MAHKEMESİ 12. HUKUK DAİRESİ")]) {
      const o = oneriler(g);
      expect(o.sure?.kapali).toBe(true);
      expect(varsayilanSecim(o).sure).toBe(false);
    }
  });
  it("a first-instance decision and an expert report stay ticked", () => {
    for (const g of [girdi("gerekceli", "İZMİR 2. İŞ MAHKEMESİ"), girdi("bilirkisi", "İZMİR 2. İŞ MAHKEMESİ")]) expect(varsayilanSecim(oneriler(g)).sure).toBe(true);
  });
});
