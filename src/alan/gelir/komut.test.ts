import { describe, expect, it } from "vitest";
import { SEKME, baglam, eklenen, hucreler, type SahteSecenek } from "../dosya/sahteDepo";
import type { KomutSonuc } from "../ortak";
import { anlasmaKaydet, anlasmaSil, tahsilatDuzenle, tahsilatKaydet, tahsilatSil, taksitDegistir } from "./komut";

/** Fixture G of, without a year grid: the ledger is the only place a payment lives. */
const G: SahteSecenek = {
  bugun: "2026-11-20",
  muvekkil: [
    { kayit: "M-0101", ad: "Ayşe Yılmaz", tur: "Gerçek kişi", durum: "Aktif", buro: "KCD", derdest: "1", toplam: "1", sorumlu: "AY" },
    { kayit: "M-0102", ad: "Can Demir", tur: "Gerçek kişi", durum: "Aktif", buro: "KCD", derdest: "1", toplam: "1", sorumlu: "AY" },
  ],
  dava: [
    { kayit: "D-0118", buro: "KCD", durum: "Derdest", sorumlu: "AY", acilis: "02.03.2026", muvekkil: "Ayşe Yılmaz", muvekkilNo: "M-0101" },
    { kayit: "D-0140", buro: "KCD", durum: "Derdest", sorumlu: "AY", acilis: "02.04.2026", muvekkil: "Can Demir", muvekkilNo: "M-0102" },
  ],
  durusma: [],
  tahsilat: [{ kayit: "T-0650-k1", tarih: "05.10.2026", ay: "Ekim 2026", muvekkil: "Ayşe Yılmaz", muvekkilNo: "M-0101", dosyaNo: "D-0118", net: "10.000,00", anlasma: "A-0201-k1", taksit: "1", durum: "Geçerli" }],
  anlasma: [{ kayit: "A-0201-k1", muvekkil: "Ayşe Yılmaz", muvekkilNo: "M-0101", dosyaNo: "D-0118", tur: "Dosya ücreti", tutar: "30.000,00", paraBirimi: "TL", durum: "Aktif", plan: "3 taksit · 05.10.2026" }],
  taksit: [
    { kayit: "A-0201-k1/1", anlasma: "A-0201-k1", taksit: "1", vade: "05.10.2026", tutar: "10.000,00", durum: "Ödendi", tahsilat: "T-0650-k1" },
    { kayit: "A-0201-k1/2", anlasma: "A-0201-k1", taksit: "2", vade: "05.11.2026", tutar: "10.000,00", durum: "Bekliyor" },
    { kayit: "A-0201-k1/3", anlasma: "A-0201-k1", taksit: "3", vade: "05.12.2026", tutar: "10.000,00", durum: "Bekliyor" },
  ],
};
const g = (s: SahteSecenek = {}) => baglam({ ...G, ...s });

function plan(r: KomutSonuc) {
  if (r.durum !== "plan") throw new Error(`plan beklenirdi: ${r.kod}`);
  return r;
}
const kod = (r: KomutSonuc) => (r.durum === "reddedildi" ? { kod: r.kod, alanlar: r.alanlar } : { kod: "plan" });
const uyari = (r: KomutSonuc) => (r.durum === "plan" ? r.uyarilar.map((u) => u.kod) : []);

describe("tahsilatKaydet", () => {
  const K1 = { komutId: "k", muvekkil: "M-0101", tarih: "2026-11-18", net: 1000000, dosya: "D-0118", anlasma: "A-0201-k1", taksit: "2", yontem: "havale" };
  const K2 = { komutId: "k", muvekkil: "M-0101", tarih: "2026-11-18", net: 250000 };

  it("K1: the ledger row, and the instalment turns Ödendi with the new number", () => {
    const r = plan(tahsilatKaydet(g(), K1));
    expect(eklenen(r.plan, SEKME.tahsilat)).toEqual({
      kayitNo: "T-0651-k1",
      degerler: { kayit: "T-0651-k1", tarih: "18.11.2026", ay: "Kasım 2026", muvekkil: "Ayşe Yılmaz", muvekkilNo: "M-0101", net: "10.000,00", durum: "Geçerli", dosyaNo: "D-0118", odeme: "Havale / EFT", anlasma: "A-0201-k1", taksit: "2" },
    });
    expect(hucreler(r.plan, SEKME.taksit, "A-0201-k1/2")).toEqual({ durum: ["Bekliyor", "Ödendi"], tahsilat: ["", "T-0651-k1"] });
    expect(uyari(r)).toEqual([]);
    expect(r.plan.kirli).toEqual([]);
  });
  it("K2: no dosya, no agreement", () => {
    const d = eklenen(plan(tahsilatKaydet(g(), K2)).plan, SEKME.tahsilat)?.degerler;
    expect(d?.dosyaNo).toBeUndefined();
    expect(d?.anlasma).toBeUndefined();
    expect(d?.net).toBe("2.500,00");
  });
  it("the activity line and the warning never carry the amount", () => {
    const r = plan(tahsilatKaydet(g(), K1));
    expect(r.etkinlik).not.toMatch(/\d\.\d{3}|10\.000|1000000/);
  });
  it("the next number follows the floor and the rows", () => {
    const d = g({ tahsilat: [{ kayit: "T-0700-k2", net: "1,00" }] });
    expect(eklenen(plan(tahsilatKaydet(d, K2)).plan, SEKME.tahsilat)?.kayitNo).toBe("T-0701-k1");
  });
  it.each([
    ["K3 zero", { net: 0 }, "tutar_gecersiz", ["net"]],
    ["K4 a fraction of a kuruş", { net: 2500.5 }, "tutar_kurus_degil", ["net"]],
    ["K5 an instalment already paid", { ...K1, taksit: "1" }, "taksit_odenmis", undefined],
    ["K6 an instalment without an agreement", { taksit: "2" }, "taksit_anlasmasiz", undefined],
    ["K7 a dosya of another client", { dosya: "D-0140" }, "dosya_muvekkile_ait_degil", undefined],
    ["K8 the dosya is checked before the agreement", { ...K1, muvekkil: "M-0102" }, "dosya_muvekkile_ait_degil", undefined],
    ["K9 an agreement of another client", { muvekkil: "M-0102", net: 100000, anlasma: "A-0201-k1" }, "anlasma_muvekkile_ait_degil", undefined],
    ["K11 a currency that is not one", { para: "GBP" }, "para_birimi_gecersiz", ["para"]],
    ["K14 an unknown client", { muvekkil: "M-0999" }, "muvekkil_yok", undefined],
    ["a date that is not one", { tarih: "2026-13-01" }, "tarih_gecersiz", undefined],
    ["a payment way that is not one", { yontem: "kripto" }, "odeme_sekli_gecersiz", ["yontem"]],
    ["an unknown dosya", { dosya: "D-9999" }, "dosya_yok", undefined],
    ["an unknown agreement", { anlasma: "A-9999-k1" }, "anlasma_yok", undefined],
    ["an unknown instalment", { anlasma: "A-0201-k1", taksit: "9" }, "taksit_yok", undefined],
  ])("%s is refused", (_ad, ek, beklenen, alanlar) => {
    expect(kod(tahsilatKaydet(g(), { ...K2, ...ek }))).toEqual({ kod: beklenen, alanlar });
  });
  it("K10: a different amount than the instalment is allowed, with a warning", () => {
    const r = plan(tahsilatKaydet(g(), { ...K1, net: 900000 }));
    expect(uyari(r)).toEqual(["taksit_tutari_farkli"]);
    expect(eklenen(r.plan, SEKME.tahsilat)?.degerler.net).toBe("9.000,00");
  });
  it("publish 1.31: a part payment can leave the rest owed, as a new instalment of the same day", () => {
    const r = plan(tahsilatKaydet(g(), { ...K1, net: 600000, kismi: "kalan" }));
    expect(uyari(r)).toEqual([]);
    expect(hucreler(r.plan, SEKME.taksit, "A-0201-k1/2")).toMatchObject({ tutar: ["10.000,00", "6.000,00"], durum: ["Bekliyor", "Ödendi"] });
    expect(eklenen(r.plan, SEKME.taksit)).toMatchObject({ kayitNo: "A-0201-k1/4", degerler: { vade: "05.11.2026", tutar: "4.000,00", durum: "Bekliyor" } });
    expect(hucreler(r.plan, SEKME.anlasma, "A-0201-k1").plan?.[1]).toMatch(/^4 taksit/);
    expect(kod(tahsilatKaydet(g(), { ...K1, net: 600000, kismi: "kalan", para: "USD" })).kod).toBe("para_birimi_farkli");
  });
  it("a deleted agreement takes no payment", () => {
    const d = g({ anlasma: [{ ...G.anlasma![0]!, durum: "Silindi" }] });
    expect(kod(tahsilatKaydet(d, K1)).kod).toBe("anlasma_silinmis");
  });
  it("an office without the instalment tab refuses an instalment payment", () => {
    expect(kod(tahsilatKaydet(g({ taksitYok: true }), K1)).kod).toBe("sekme_yok");
  });
});

describe("tahsilatDuzenle", () => {
  const T = "T-0650-k1";
  it("D1: an amount", () => {
    const r = plan(tahsilatDuzenle(g(), { komutId: "k", kayitNo: T, alanlar: { net: 1100000 } }));
    expect(hucreler(r.plan, SEKME.tahsilat, T)).toEqual({ net: ["10.000,00", "11.000,00"] });
    expect(uyari(r)).toEqual([]);
  });
  it("D2: a date moves the month text too", () => {
    const r = plan(tahsilatDuzenle(g(), { komutId: "k", kayitNo: T, alanlar: { tarih: "2026-11-03" } }));
    expect(hucreler(r.plan, SEKME.tahsilat, T)).toEqual({ tarih: ["05.10.2026", "03.11.2026"], ay: ["Ekim 2026", "Kasım 2026"] });
  });
  it("D4: a note touches no grid", () => {
    const r = plan(tahsilatDuzenle(g(), { komutId: "k", kayitNo: T, alanlar: { aciklama: "Ekim taksidi" } }));
    expect(hucreler(r.plan, SEKME.tahsilat, T)).toEqual({ aciklama: ["", "Ekim taksidi"] });
    expect(uyari(r)).toEqual([]);
  });
  it("D5–D8", () => {
    const d = g({ tahsilat: [{ ...G.tahsilat![0]!, durum: "Silindi" }] });
    expect(kod(tahsilatDuzenle(d, { komutId: "k", kayitNo: T, alanlar: { net: 1 } })).kod).toBe("tahsilat_silinmis");
    expect(kod(tahsilatDuzenle(g(), { komutId: "k", kayitNo: T, alanlar: { net: 1000000 } })).kod).toBe("degisiklik_yok");
    expect(kod(tahsilatDuzenle(g(), { komutId: "k", kayitNo: T, alanlar: { anlasma: "A-0202-k1" } })).kod).toBe("taksit_baglantisi_degismez");
    expect(kod(tahsilatDuzenle(g(), { komutId: "k", kayitNo: T, alanlar: { muvekkil: "M-0102", dosya: "" } })).kod).toBe("anlasma_muvekkile_ait_degil");
    expect(kod(tahsilatDuzenle(g(), { komutId: "k", kayitNo: "T-9999-k1", alanlar: { net: 1 } })).kod).toBe("tahsilat_yok");
  });
  it("D9: a row with no dosya and no agreement changes its client with the number", () => {
    const d = g({ tahsilat: [...G.tahsilat!, { kayit: "T-0655-k1", tarih: "12.10.2026", ay: "Ekim 2026", muvekkil: "Ayşe Yılmaz", muvekkilNo: "M-0101", net: "2.000,00", durum: "Geçerli" }] });
    const r = plan(tahsilatDuzenle(d, { komutId: "k", kayitNo: "T-0655-k1", alanlar: { muvekkil: "M-0102" } }));
    expect(hucreler(r.plan, SEKME.tahsilat, "T-0655-k1")).toEqual({ muvekkilNo: ["M-0101", "M-0102"], muvekkil: ["Ayşe Yılmaz", "Can Demir"] });
  });
  it("a zero amount and a bad currency are refused", () => {
    expect(kod(tahsilatDuzenle(g(), { komutId: "k", kayitNo: T, alanlar: { net: 0 } })).kod).toBe("tutar_gecersiz");
    expect(kod(tahsilatDuzenle(g(), { komutId: "k", kayitNo: T, alanlar: { para: "GBP" } })).kod).toBe("para_birimi_gecersiz");
  });
});

describe("tahsilatSil", () => {
  it("S1: the row is marked, the instalment is free again", () => {
    const r = plan(tahsilatSil(g(), { komutId: "k", kayitNo: "T-0650-k1", neden: "Mükerrer kayıt" }));
    expect(r.plan.adimlar[0]).toMatchObject({ tur: "sil", mod: "durum", neden: "Mükerrer kayıt" });
    expect(hucreler(r.plan, SEKME.taksit, "A-0201-k1/1")).toEqual({ durum: ["Ödendi", "Bekliyor"], tahsilat: ["T-0650-k1", ""] });
  });
  it("S2, S3", () => {
    expect(kod(tahsilatSil(g(), { komutId: "k", kayitNo: "T-0650-k1", neden: "" })).kod).toBe("silme_nedeni_bos");
    const d = g({ tahsilat: [{ ...G.tahsilat![0]!, durum: "Silindi" }] });
    expect(kod(tahsilatSil(d, { komutId: "k", kayitNo: "T-0650-k1", neden: "x" })).kod).toBe("tahsilat_silinmis");
  });
});

describe("anlasmaKaydet", () => {
  const taksitler = [{ vade: "2026-12-01", tutar: 1000000 }, { vade: "2027-01-01", tutar: 1000000 }, { vade: "2027-02-01", tutar: 1000000 }];
  const A1 = { komutId: "k", muvekkil: "M-0102", tutar: 3000000, tur: "dosya", dosya: "D-0140", taksitler };
  it("A1: the agreement and its three instalments", () => {
    const r = plan(anlasmaKaydet(g(), A1));
    expect(eklenen(r.plan, SEKME.anlasma)?.degerler).toMatchObject({ kayit: "A-0202-k1", muvekkil: "Can Demir", muvekkilNo: "M-0102", dosyaNo: "D-0140", tur: "Dosya ücreti", tutar: "30.000,00", paraBirimi: "TL", durum: "Aktif", sorumlu: "AY", plan: "3 taksit · 01.12.2026" });
    const t = r.plan.adimlar.filter((a) => a.tur === "ekle" && a.sekme.sekmeId === SEKME.taksit);
    expect(t.map((a) => (a.tur === "ekle" ? a.kayitNo : ""))).toEqual(["A-0202-k1/1", "A-0202-k1/2", "A-0202-k1/3"]);
  });
  it.each([
    ["A2 the sum does not match", { taksitler: [...taksitler.slice(0, 2), { vade: "2027-02-01", tutar: 999999 }] }, "taksit_toplami_tutmuyor"],
    ["A3 zero", { tutar: 0 }, "tutar_gecersiz"],
    ["A5 a type that is not one", { tur: "saatlik" }, "anlasma_turu_gecersiz"],
    ["an unknown client", { muvekkil: "M-0999" }, "muvekkil_yok"],
    ["an unknown dosya", { dosya: "D-9999" }, "dosya_yok"],
    ["an empty list", { taksitler: [] }, "taksit_listesi_bos"],
  ])("%s is refused", (_ad, ek, beklenen) => {
    expect(kod(anlasmaKaydet(g(), { ...A1, ...ek })).kod).toBe(beklenen);
  });
  it("a new agreement without an amount is refused", () => {
    expect(kod(anlasmaKaydet(g(), { komutId: "k", muvekkil: "M-0102" })).kod).toBe("tutar_bos");
  });
  it("A4: a new amount while the plan sums to the old one", () => {
    expect(kod(anlasmaKaydet(g(), { komutId: "k", kayitNo: "A-0201-k1", tutar: 3500000 })).kod).toBe("taksit_toplami_tutmuyor");
  });
  it("A6: no instalment tab", () => {
    expect(kod(anlasmaKaydet(g({ taksitYok: true }), A1)).kod).toBe("sekme_yok");
  });
  it("A7: one cell changes", () => {
    const r = plan(anlasmaKaydet(g(), { komutId: "k", kayitNo: "A-0201-k1", not: "Sözleşme imzalandı" }));
    expect(hucreler(r.plan, SEKME.anlasma, "A-0201-k1")).toEqual({ not: ["", "Sözleşme imzalandı"] });
  });
  it("A8: no plan, no plan text", () => {
    const d = eklenen(plan(anlasmaKaydet(g(), { komutId: "k", muvekkil: "M-0102", tutar: 1000000, tur: "aylik" })).plan, SEKME.anlasma)?.degerler;
    expect(d?.plan).toBeUndefined();
    expect(d?.tur).toBe("Aylık danışmanlık");
  });
  it("nothing to change, and a deleted agreement", () => {
    expect(kod(anlasmaKaydet(g(), { komutId: "k", kayitNo: "A-0201-k1", tutar: 3000000 })).kod).toBe("degisiklik_yok");
    expect(kod(anlasmaKaydet(g({ anlasma: [{ ...G.anlasma![0]!, durum: "Silindi" }] }), { komutId: "k", kayitNo: "A-0201-k1", not: "x" })).kod).toBe("anlasma_silinmis");
    expect(kod(anlasmaKaydet(g(), { komutId: "k", kayitNo: "A-9999-k1", not: "x" })).kod).toBe("anlasma_yok");
  });
  it("KDV and stopaj are written as Var / Yok", () => {
    const d = eklenen(plan(anlasmaKaydet(g(), { komutId: "k", muvekkil: "M-0102", tutar: 1000000, kdv: true, stopaj: false })).plan, SEKME.anlasma)?.degerler;
    expect(d).toMatchObject({ kdv: "Var", stopaj: "Yok" });
  });
});

describe("taksitDegistir", () => {
  const p1 = [{ no: "1", vade: "2026-10-05", tutar: 1000000 }, { no: "2", vade: "2026-11-20", tutar: 1000000 }, { no: "3", vade: "2026-12-20", tutar: 500000 }, { vade: "2027-01-20", tutar: 500000 }];
  it("P1: two instalments move, a fourth is added, the paid one stays", () => {
    const r = plan(taksitDegistir(g(), { komutId: "k", anlasma: "A-0201-k1", taksitler: p1 }));
    expect(hucreler(r.plan, SEKME.taksit, "A-0201-k1/2")).toEqual({ vade: ["05.11.2026", "20.11.2026"] });
    expect(hucreler(r.plan, SEKME.taksit, "A-0201-k1/3")).toEqual({ vade: ["05.12.2026", "20.12.2026"], tutar: ["10.000,00", "5.000,00"] });
    expect(hucreler(r.plan, SEKME.taksit, "A-0201-k1/1")).toEqual({});
    expect(eklenen(r.plan, SEKME.taksit)).toMatchObject({ kayitNo: "A-0201-k1/4", degerler: { vade: "20.01.2027", tutar: "5.000,00", durum: "Bekliyor" } });
    expect(hucreler(r.plan, SEKME.anlasma, "A-0201-k1").plan?.[1]).toMatch(/^4 taksit/);
  });
  it("P2, P3, P5, P6", () => {
    expect(kod(taksitDegistir(g(), { komutId: "k", anlasma: "A-0201-k1", taksitler: [{ ...p1[0]!, tutar: 900000 }, { ...p1[1]! }, { ...p1[2]! }, { vade: "2027-01-20", tutar: 600000 }] })).kod).toBe("odenmis_taksit_degisemez");
    expect(kod(taksitDegistir(g(), { komutId: "k", anlasma: "A-0201-k1", taksitler: [{ no: "2", vade: "2026-11-05", tutar: 1500000 }, { no: "3", vade: "2026-12-05", tutar: 1500000 }] })).kod).toBe("odenmis_taksit_cikarilamaz");
    expect(kod(taksitDegistir(g(), { komutId: "k", anlasma: "A-0201-k1", taksitler: [p1[0]!, p1[1]!, { ...p1[1]! }] })).kod).toBe("taksit_no_tekrar");
    expect(kod(taksitDegistir(g(), { komutId: "k", anlasma: "A-0201-k1", taksitler: [p1[0]!, { no: "2", vade: "2026-13-01", tutar: 2000000 }] })).kod).toBe("vade_gecersiz");
  });
  it("P4: an instalment is dropped, the other grows", () => {
    const r = plan(taksitDegistir(g(), { komutId: "k", anlasma: "A-0201-k1", taksitler: [{ no: "1", vade: "2026-10-05", tutar: 1000000 }, { no: "2", vade: "2026-11-05", tutar: 2000000 }] }));
    expect(hucreler(r.plan, SEKME.taksit, "A-0201-k1/2")).toEqual({ tutar: ["10.000,00", "20.000,00"] });
    expect(r.plan.adimlar.some((a) => a.tur === "sil" && a.mod === "silinenler" && a.ref.kayitNo === "A-0201-k1/3")).toBe(true);
    expect(hucreler(r.plan, SEKME.anlasma, "A-0201-k1").plan?.[1]).toMatch(/^2 taksit/);
  });
  it("an unknown or deleted agreement", () => {
    expect(kod(taksitDegistir(g(), { komutId: "k", anlasma: "A-9999-k1", taksitler: p1 })).kod).toBe("anlasma_yok");
    expect(kod(taksitDegistir(g({ anlasma: [{ ...G.anlasma![0]!, durum: "Silindi" }] }), { komutId: "k", anlasma: "A-0201-k1", taksitler: p1 })).kod).toBe("anlasma_silinmis");
  });
});

describe("anlasmaSil", () => {
  const A0300: SahteSecenek = {
    anlasma: [...G.anlasma!, { kayit: "A-0300", muvekkil: "Can Demir", muvekkilNo: "M-0102", tur: "Dosya ücreti", tutar: "3.000,00", durum: "Aktif" }],
    taksit: [...G.taksit!, ...[1, 2, 3].map((n) => ({ kayit: `A-0300/${n}`, anlasma: "A-0300", taksit: String(n), vade: `0${n}.12.2026`, tutar: "1.000,00", durum: "Bekliyor" }))],
  };
  it("L1: a paid instalment stops it", () => {
    expect(kod(anlasmaSil(g(), { komutId: "k", kayitNo: "A-0201-k1", neden: "Yanlış müvekkil" })).kod).toBe("odenmis_taksit_var");
  });
  it("L2: the row is marked Silindi and three copies go to SİLİNENLER", () => {
    const r = plan(anlasmaSil(g(A0300), { komutId: "k", kayitNo: "A-0300", neden: "Yanlış müvekkil" }));
    expect(r.plan.adimlar[0]).toMatchObject({ tur: "sil", mod: "durum" });
    expect(r.plan.adimlar.filter((a) => a.tur === "sil" && a.mod === "silinenler")).toHaveLength(3);
  });
  it("L3, L4 and a blank reason", () => {
    const silinmis = { ...A0300, anlasma: A0300.anlasma!.map((a) => (a.kayit === "A-0300" ? { ...a, durum: "Silindi" } : a)) };
    expect(kod(anlasmaSil(g(silinmis), { komutId: "k", kayitNo: "A-0300", neden: "x" })).kod).toBe("anlasma_silinmis");
    const bagli = { ...A0300, tahsilat: [...G.tahsilat!, { kayit: "T-0700-k1", muvekkil: "Can Demir", muvekkilNo: "M-0102", net: "1,00", anlasma: "A-0300", durum: "Geçerli" }] };
    expect(kod(anlasmaSil(g(bagli), { komutId: "k", kayitNo: "A-0300", neden: "x" })).kod).toBe("tahsilat_bagli");
    expect(kod(anlasmaSil(g(A0300), { komutId: "k", kayitNo: "A-0300", neden: " " })).kod).toBe("zorunlu_alan");
  });
});

describe("money faults (publish 1.26)", () => {
  const ikiAyniGun = [{ no: "1", vade: "2026-10-05", tutar: 1000000 }, { no: "2", vade: "2026-11-05", tutar: 1000000 }, { no: "3", vade: "2026-11-05", tutar: 1000000 }];
  it("counts two instalments due on the same day as two", () => {
    const r = plan(taksitDegistir(g(), { komutId: "k", anlasma: "A-0201-k1", taksitler: ikiAyniGun }));
    expect(hucreler(r.plan, SEKME.anlasma, "A-0201-k1").plan?.[1] ?? "3 taksit").toMatch(/^3 taksit/);
    const y = plan(anlasmaKaydet(g(), { komutId: "k2", muvekkil: "M-0102", tutar: 2000000, tur: "dosya", taksitler: [{ vade: "2026-12-01", tutar: 1000000 }, { vade: "2026-12-01", tutar: 1000000 }] }));
    expect(String(eklenen(y.plan, SEKME.anlasma)?.degerler.plan)).toMatch(/^2 taksit/);
  });

  it("moves an agreement to the client chosen in the edit, but not once money has come in", () => {
    expect(kod(anlasmaKaydet(g(), { komutId: "k", kayitNo: "A-0201-k1", muvekkil: "M-0102" })).kod).toBe("anlasma_odemeli");
    const odemesiz = baglam({ ...G, anlasma: [{ ...G.anlasma![0]!, kayit: "A-0300-k1" }], taksit: [], tahsilat: [] });
    const r = plan(anlasmaKaydet(odemesiz, { komutId: "k", kayitNo: "A-0300-k1", muvekkil: "M-0102" }));
    expect(hucreler(r.plan, SEKME.anlasma, "A-0300-k1")).toMatchObject({ muvekkilNo: ["M-0101", "M-0102"] });
  });
});
