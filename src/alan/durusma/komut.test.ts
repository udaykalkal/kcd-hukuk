import { describe, expect, it } from "vitest";
import { SABIT, SEKME, baglam, eklenen, hucreler, type Satir, type SahteSecenek } from "../dosya/sahteDepo";
import type { KomutSonuc } from "../ortak";
import { durusmaAlanDuzenle, durusmaEkle, durusmaIptal, durusmaSonucGir, durusmaTakvimKimligiYaz, durusmaTasi, type DurusmaEkleGirdi } from "./komut";

function plan(r: KomutSonuc) {
  if (r.durum !== "plan") throw new Error(`plan beklenirdi: ${r.kod}`);
  return r;
}
const kod = (r: KomutSonuc) => (r.durum === "reddedildi" ? { kod: r.kod, alanlar: r.alanlar, p: r.p } : { kod: "plan" });

/** The fixed store of, with this repository's names: AY is Ahmet, SK has no e-mail. D-0130 is a mediation. */
const GECMIS: Satir = { kayit: "E-0490-k1", dosya: "D-0118", tarih: "16.11.2026", saat: "10:00", sonuc: "Ertelendi — Bilirkişi raporu bekleniyor", sonucTur: "Ertelendi" };
const F = (p: SahteSecenek = {}): SahteSecenek => ({
  biten: [GECMIS],
  arabuluculuk: [{ kayit: "D-0130", buro: "KCD", durum: "Derdest", muvekkilNo: "M-0007" }],
  ...p,
});
const E = (p: Partial<DurusmaEkleGirdi>): DurusmaEkleGirdi => ({ komutId: "k", dosya: "D-0118", tarih: "2026-12-10", ...p });
const ana = SEKME.durusma;
const biten = SEKME.biten;

describe("durusmaEkle", () => {
  it("E1 adds a hearing with the dosya's court, parties, subject and office; the next hearing stays the same", () => {
    const r = plan(durusmaEkle(baglam(F()), E({ saat: "10:30" })));
    expect(eklenen(r.plan, ana)).toEqual({
      kayitNo: "E-0502-k1",
      degerler: { kayit: "E-0502-k1", tarih: "10.12.2026", gun: "Perşembe", saat: "10:30", mahkeme: "İst. 3. Asliye Hukuk", esas: "2026/41", davaci: "Kurgu Ltd", davali: "Deneme Ltd", konu: "D-0118", ofis: "KCD", katilan: "AY", dosya: "D-0118", kaynak: "uygulama" },
    });
    expect(hucreler(r.plan, SEKME.dava, "D-0118")).toEqual({});
    expect(r.plan.kirli).toEqual([{ dosya: "fDur", sekmeId: ana, kayitNo: "E-0502-k1" }]);
  });
  it("E2 an earlier date moves the dosya list's next hearing", () => {
    const r = plan(durusmaEkle(baglam(F()), E({ tarih: "2026-11-27", saat: "09:00" })));
    expect(eklenen(r.plan, ana)?.degerler.gun).toBe("Cuma");
    expect(hucreler(r.plan, SEKME.dava, "D-0118")).toEqual({ sonraki: ["03.12.2026 10:30", "27.11.2026 09:00"] });
  });
  it("E6 a Saturday with the lawyer's confirmation is written", () => {
    expect(eklenen(plan(durusmaEkle(baglam(F()), E({ tarih: "2026-12-12", kuskuOnay: true }))).plan, ana)?.degerler.gun).toBe("Cumartesi");
  });
  it("E12 a guest with no e-mail is written to KATILAN and warned about", () => {
    const r = plan(durusmaEkle(baglam(F()), E({ katilan: ["AY", "SK"] })));
    expect(eklenen(r.plan, ana)?.degerler.katilan).toBe("AY, SK");
    expect(r.uyarilar).toEqual([{ kod: "davetli_eposta_yok", p: { ad: "SK" } }]);
  });
  it("E13 a date already past goes to the same table as every hearing, with nothing for the Calendar to do", () => {
    const r = plan(durusmaEkle(baglam(F()), E({ tarih: "2026-11-16", saat: "11:00" })));
    expect(eklenen(r.plan, ana)?.kayitNo).toBe("E-0502-k1");
    expect(eklenen(r.plan, biten)).toBeNull();
    expect(r.plan.kirli).toEqual([]);
  });
  it("E14 a past date needs no table of its own: it is saved with no BİTEN tab at all", () => {
    const r = plan(durusmaEkle(baglam(F({ bitenYok: true, bugun: "2027-01-06" })), E({ tarih: "2027-01-05" })));
    expect(eklenen(r.plan, ana)?.degerler.tarih).toBe("05.01.2027");
  });
  it("takes the number after the retired ones and the floor", () => {
    expect(eklenen(plan(durusmaEkle(baglam(F({ tavan: { D: 0, M: 0, E: 700 } })), E({}))).plan, ana)?.kayitNo).toBe("E-0701-k1");
  });
  it.each([
    ["E3", { dosya: "D-0999" }, "dosya_yok", undefined],
    ["E4", { dosya: "D-0130" }, "arabuluculuk_durusmasi_olmaz", undefined],
    ["E5", { tarih: "2026-12-12" }, "durusma_olagan_disi", { neden: "duruşma hafta sonuna düşüyor" }],
    ["E7", { saat: "21:00" }, "durusma_olagan_disi", { neden: "saat olağan dışı (21:00)" }],
    ["E8", { tarih: "2029-01-08" }, "durusma_olagan_disi", { neden: "yıl olağan dışı (2029)" }],
    ["E9", { tarih: "2026-12-03", saat: "10:30" }, "durusma_cakisiyor", undefined],
    ["E10", { saat: "9:5" }, "saat_gecersiz", undefined],
    ["E11", { sekil: "SEGBİS" }, "sekil_gecersiz", undefined],
    ["E15", { onceki: "E-0000-zz" }, "onceki_durusma_yok", undefined],
    ["a date that does not exist", { tarih: "2026-02-30" }, "tarih_gecersiz", undefined],
  ])("%s refuses", (_ad, g, beklenen, p) => {
    const s = kod(durusmaEkle(baglam(F()), E(g)));
    expect(s.kod).toBe(beklenen);
    if (p) expect(s.p).toEqual(p);
  });
});

describe("durusmaTasi", () => {
  const T = (g: object) => ({ komutId: "k", kayitNo: "E-0501-k2", ...g });
  it("T1 a new day: the date and the weekday change, the time does not, the next hearing follows", () => {
    const r = plan(durusmaTasi(baglam(F({ durusma: [{ ...(SABIT.durusma[0] ?? {}), gun: "Perşembe" }] })), T({ tarih: "2026-12-17" })));
    expect(hucreler(r.plan, ana, "E-0501-k2")).toEqual({ tarih: ["03.12.2026", "17.12.2026"] });
    expect(hucreler(r.plan, SEKME.dava, "D-0118")).toEqual({ sonraki: ["03.12.2026 10:30", "17.12.2026 10:30"] });
    expect(r.plan.kirli).toEqual([{ dosya: "fDur", sekmeId: ana, kayitNo: "E-0501-k2" }]);
  });
  it("T2 a new hour", () => {
    const r = plan(durusmaTasi(baglam(F()), T({ saat: "14:00" })));
    expect(hucreler(r.plan, ana, "E-0501-k2")).toEqual({ saat: ["10:30", "14:00"] });
    expect(hucreler(r.plan, SEKME.dava, "D-0118")).toEqual({ sonraki: ["03.12.2026 10:30", "03.12.2026 14:00"] });
  });
  it("writes GÜN only when that cell is filled", () => {
    const r = plan(durusmaTasi(baglam(F({ durusma: [{ ...(SABIT.durusma[0] ?? {}), gun: "Salı" }] })), T({ tarih: "2026-12-17" })));
    expect(hucreler(r.plan, ana, "E-0501-k2")).toEqual({ tarih: ["03.12.2026", "17.12.2026"], gun: ["Salı", "Perşembe"] });
  });
  it.each([
    ["T3", { tarih: "2026-12-03", saat: "10:30" }, "degisiklik_yok"],
    ["T4", { kayitNo: "E-0490-k1", tarih: "2026-12-17" }, "gecmis_durusma_tasinamaz"],
    ["T6", { tarih: "2026-12-05" }, "durusma_olagan_disi"],
    ["T7", { kayitNo: "E-9999-xx", tarih: "2026-12-17" }, "durusma_yok"],
  ])("%s refuses", (_ad, g, beklenen) => {
    expect(kod(durusmaTasi(baglam(F()), T(g))).kod).toBe(beklenen);
  });
  it("T5 a hearing with a result is history", () => {
    const d = [{ ...(SABIT.durusma[0] ?? {}), sonucTur: "Ertelendi" }];
    expect(kod(durusmaTasi(baglam(F({ durusma: d })), T({ tarih: "2026-12-17" }))).kod).toBe("sonuc_girilmis");
  });
});

describe("durusmaAlanDuzenle", () => {
  const A = (alanlar: Record<string, string>) => ({ komutId: "k", kayitNo: "E-0501-k2", alanlar });
  it("A1 a note changes one cell and nothing for the Calendar", () => {
    const r = plan(durusmaAlanDuzenle(baglam(F()), A({ not: "Tanık getirilecek" })));
    expect(hucreler(r.plan, ana, "E-0501-k2")).toEqual({ not: ["", "Tanık getirilecek"] });
    expect(r.plan.kirli).toEqual([]);
  });
  it("A2 the form of the hearing shapes the event, so the row is marked", () => {
    const r = plan(durusmaAlanDuzenle(baglam(F({ durusma: [{ ...(SABIT.durusma[0] ?? {}), sekil: "Fiziki" }] })), A({ sekil: "e-Duruşma" })));
    expect(hucreler(r.plan, ana, "E-0501-k2")).toEqual({ sekil: ["Fiziki", "e-Duruşma"] });
    expect(r.plan.kirli).toHaveLength(1);
  });
  it.each([
    ["A3", { tarih: "2026-12-17" }, "alan_duzenlenemez"],
    ["A4", { yer: "İst. 3. Asliye Hukuk" }, "degisiklik_yok"],
    ["a form that is not one", { sekil: "SEGBİS" }, "sekil_gecersiz"],
  ])("%s refuses", (_ad, a, beklenen) => {
    expect(kod(durusmaAlanDuzenle(baglam(F()), A(a))).kod).toBe(beklenen);
  });
});

describe("durusmaIptal", () => {
  it("I1 removes the row with the reason and the next hearing goes", () => {
    const r = plan(durusmaIptal(baglam(F()), { komutId: "k", kayitNo: "E-0501-k2", neden: "Hâkim izinli" }));
    expect(r.plan.adimlar[0]).toMatchObject({ tur: "sil", mod: "silinenler", neden: "İptal — Hâkim izinli" });
    expect(hucreler(r.plan, SEKME.dava, "D-0118")).toEqual({ sonraki: ["03.12.2026 10:30", ""] });
    expect(r.plan.kirli).toHaveLength(1);
  });
  it("I2 and I3", () => {
    expect(kod(durusmaIptal(baglam(F()), { komutId: "k", kayitNo: "E-0501-k2", neden: "" })).kod).toBe("iptal_nedeni_bos");
    const d = [{ ...(SABIT.durusma[0] ?? {}), sonuc: "Karar — x" }];
    expect(kod(durusmaIptal(baglam(F({ durusma: d })), { komutId: "k", kayitNo: "E-0501-k2", neden: "x" })).kod).toBe("sonuc_girilmis");
  });
});

describe("durusmaTakvimKimligiYaz", () => {
  it("K1 and K2", () => {
    const r = plan(durusmaTakvimKimligiYaz(baglam(F()), { komutId: "k", kayitNo: "E-0501-k2", takvimKimligi: "ev_9f2" }));
    expect(hucreler(r.plan, ana, "E-0501-k2")).toEqual({ takvim: ["", "ev_9f2"] });
    expect(r.plan.kirli).toEqual([]);
    expect(kod(durusmaTakvimKimligiYaz(baglam(F()), { komutId: "k", kayitNo: "E-0501-k2", takvimKimligi: "" })).kod).toBe("takvim_kimligi_bos");
  });
});

describe("durusmaSonucGir", () => {
  const S = (g: object) => ({ komutId: "k", kayitNo: "E-0501-k2", tur: "Ertelendi", ozet: "Tanık dinlenecek", ...g });
  it("S1 on the day: the result, the next hearing copied from this one, the mirror follows", () => {
    const r = plan(durusmaSonucGir(baglam(F({ bugun: "2026-12-03" })), S({ sonrakiTarih: "2027-01-14" })));
    expect(hucreler(r.plan, ana, "E-0501-k2")).toEqual({ sonucTur: ["", "Ertelendi"], sonuc: ["", "Ertelendi — Tanık dinlenecek"] });
    const yeni = eklenen(r.plan, ana);
    expect(yeni?.degerler).toMatchObject({ tarih: "14.01.2027", gun: "Perşembe", saat: "10:30", onceki: "E-0501-k2", dosya: "D-0118", mahkeme: "İst. 3. Asliye Hukuk", kaynak: "uygulama" });
    expect(hucreler(r.plan, SEKME.dava, "D-0118")).toEqual({ sonraki: ["03.12.2026 10:30", "14.01.2027 10:30"] });
    expect(r.uyarilar).toEqual([]);
    expect(r.plan.kirli).toHaveLength(2);
  });
  it("S2 the day after: the result is written on the same row, nothing is moved or emptied", () => {
    const r = plan(durusmaSonucGir(baglam(F({ bugun: "2026-12-04" })), S({ sonrakiTarih: "2027-01-14" })));
    expect(hucreler(r.plan, ana, "E-0501-k2")).toEqual({ sonucTur: ["", "Ertelendi"], sonuc: ["", "Ertelendi — Tanık dinlenecek"] });
    expect(r.plan.adimlar.filter((a) => a.tur === "ekle")).toHaveLength(1);
    expect(r.plan.adimlar.some((a) => a.tur === "sil")).toBe(false);
    expect(eklenen(r.plan, biten)).toBeNull();
    expect(r.uyarilar).toEqual([]);
    expect(r.plan.kirli.map((x) => [x.sekmeId, x.kayitNo])).toEqual([[ana, "E-0501-k2"], [ana, "E-0502-k1"]]);
  });
  it("S3 a decision with the lawyer's yes sets the dosya status and the mirror empties", () => {
    const r = plan(durusmaSonucGir(baglam(F({ bugun: "2026-12-04" })), S({ tur: "Karar", ozet: "Kabul", leheAleyhe: "Lehe", durumOnay: true })));
    expect(hucreler(r.plan, SEKME.dava, "D-0118")).toEqual({ durum: ["Derdest", "Karara çıktı"], sonraki: ["03.12.2026 10:30", ""] });
    expect(hucreler(r.plan, ana, "E-0501-k2")).toMatchObject({ lehe: ["", "Lehe"], sonuc: ["", "Karar — Kabul"] });
  });
  it("S4 without the yes the status is only proposed", () => {
    const r = plan(durusmaSonucGir(baglam(F({ bugun: "2026-12-04" })), S({ tur: "Karar", ozet: "Kabul", leheAleyhe: "Lehe" })));
    expect(hucreler(r.plan, SEKME.dava, "D-0118").durum).toBeUndefined();
    expect(r.uyarilar).toEqual([{ kod: "dosya_durumu_onerisi" }]);
  });
  it("S12 a new year needs nothing: a 2027 hearing takes its result and next date with no BİTEN 2027 tab", () => {
    const d = [...SABIT.durusma, { kayit: "E-0600-k1", dosya: "D-0118", tarih: "05.01.2027", saat: "10:00" }];
    const r = plan(durusmaSonucGir(baglam(F({ bugun: "2027-01-06", bitenYok: true, durusma: d })), { komutId: "k", kayitNo: "E-0600-k1", tur: "Ertelendi", ozet: "Tanık dinlenecek", sonrakiTarih: "2027-02-10" }));
    expect(hucreler(r.plan, ana, "E-0600-k1").sonuc).toEqual(["", "Ertelendi — Tanık dinlenecek"]);
    expect(eklenen(r.plan, ana)?.degerler.tarih).toBe("10.02.2027");
  });
  it("S13 a next date that has already passed (a result entered late) also stays in the one table", () => {
    const r = plan(durusmaSonucGir(baglam(F({ bugun: "2027-03-01" })), S({ sonrakiTarih: "2027-01-14" })));
    expect(eklenen(r.plan, ana)?.degerler.tarih).toBe("14.01.2027");
    expect(eklenen(r.plan, biten)).toBeNull();
  });
  it("S14 a hearing already kept in an old BİTEN tab is edited where it stands", () => {
    const eski = { kayit: "E-0480-k1", dosya: "D-0118", tarih: "09.11.2026", saat: "10:00" };
    const r = plan(durusmaSonucGir(baglam(F({ biten: [GECMIS, eski] })), { komutId: "k", kayitNo: "E-0480-k1", tur: "Ertelendi", ozet: "Rapor beklenecek" }));
    expect(hucreler(r.plan, biten, "E-0480-k1").sonuc).toEqual(["", "Ertelendi — Rapor beklenecek"]);
    expect(r.plan.adimlar.some((a) => a.tur === "sil" || a.tur === "ekle")).toBe(false);
  });
  it.each([
    ["S5", { leheAleyhe: "Lehe" }, "lehe_yalniz_karar"],
    ["S6", { ozet: " " }, "ozet_bos"],
    ["S7", { tur: "İptal" }, "sonuc_turu_gecersiz"],
    ["S8", { sonrakiTarih: "2026-12-01" }, "sonraki_tarih_once"],
    ["a decision that is not one", { tur: "Karar", leheAleyhe: "Belki" }, "lehe_gecersiz"],
  ])("%s refuses", (_ad, g, beklenen) => {
    expect(kod(durusmaSonucGir(baglam(F()), S(g))).kod).toBe(beklenen);
  });
  it("S11 a result already there", () => {
    const d = [{ ...(SABIT.durusma[0] ?? {}), sonuc: "Ertelendi — x" }];
    expect(kod(durusmaSonucGir(baglam(F({ durusma: d })), S({}))).kod).toBe("sonuc_girilmis");
  });
});
