import { describe, expect, it } from "vitest";
import { SEKME, baglam, eklenen, hucreler, sahteDepo, type SahteSecenek } from "../dosya/sahteDepo";
import type { KomutSonuc } from "../ortak";
import { bakiyeKontrol, masrafDefteri, muvekkilBakiyeleri, muvekkilEkstresi, type MasrafVeri } from "./defter";
import { avukataOdendi, makbuzdanMasraf, masrafDuzenle, masrafEkle, masrafIncelendi, masrafSil, masrafSilmeyiKaldir } from "./komut";

/** Fixture M of */
const M: SahteSecenek = {
  bugun: "2026-11-20",
  muvekkil: [
    { kayit: "M-0101", ad: "Ayşe Yılmaz", tur: "Gerçek kişi", durum: "Aktif", buro: "KCD", derdest: "1", toplam: "1", sorumlu: "AY" },
    { kayit: "M-0102", ad: "Can Demir", tur: "Gerçek kişi", durum: "Aktif", buro: "KCD", derdest: "1", toplam: "1", sorumlu: "SK" },
    { kayit: "M-0105", ad: "Eski Sekme", tur: "Gerçek kişi", durum: "Aktif", buro: "KCD", derdest: "0", toplam: "0", sorumlu: "AY" },
  ],
  dava: [
    { kayit: "D-0118", buro: "KCD", durum: "Derdest", sorumlu: "AY", acilis: "02.03.2026", muvekkil: "Ayşe Yılmaz", muvekkilNo: "M-0101" },
    { kayit: "D-0140", buro: "KCD", durum: "Derdest", sorumlu: "SK", acilis: "02.04.2026", muvekkil: "Can Demir", muvekkilNo: "M-0102" },
  ],
  durusma: [],
  eskiMasraf: ["M-0105"],
  bakiyeSatiri: ["M-0101"],
  masraf: [
    { kayit: "X-0802-k1", tarih: "01.10.2026", muvekkilNo: "M-0101", muvekkil: "Ayşe Yılmaz", nevi: "Avans", aciklama: "Masraf avansı", gelir: "5.000,00", odeyen: "Müvekkil" },
    { kayit: "X-0801-k1", tarih: "02.11.2026", muvekkilNo: "M-0101", muvekkil: "Ayşe Yılmaz", dosyaNo: "D-0118", nevi: "Masraf", aciklama: "Bilirkişi ücreti", gider: "1.500,00", odeyen: "Büro" },
    { kayit: "X-0803-k1", tarih: "05.11.2026", muvekkilNo: "M-0101", muvekkil: "Ayşe Yılmaz", dosyaNo: "D-0118", nevi: "Masraf", aciklama: "Keşif harcı", gider: "980,50", odeyen: "Ahmet Kaya (şahsen)" },
    { kayit: "X-0804-k1", tarih: "06.11.2026", nevi: "Masraf", aciklama: "Posta", gider: "25,00", odeyen: "Büro" },
    { kayit: "X-0805-k1", tarih: "20.12.2025", muvekkilNo: "M-0102", muvekkil: "Can Demir", dosyaNo: "D-0140", nevi: "Masraf", aciklama: "1.000 TL", odeyen: "Büro", durum: "İncelenecek", uyari: "Tutar metin olarak yazılmış" },
  ],
};
const g = (s: SahteSecenek = {}) => baglam({ ...M, ...s });
const veri = (s: SahteSecenek = {}): MasrafVeri => {
  const d = sahteDepo({ ...M, ...s });
  return { defter: d.masraf!.defter, adlar: new Map(d.muvekkil.kayitlar.map((k) => [k.kayitNo, String(k.alanlar.ad?.ham ?? "")])) };
};

function plan(r: KomutSonuc) {
  if (r.durum !== "plan") throw new Error(`plan beklenirdi: ${r.kod}`);
  return r;
}
const kod = (r: KomutSonuc) => (r.durum === "reddedildi" ? { kod: r.kod, alanlar: r.alanlar } : { kod: "plan" });
const uyari = (r: KomutSonuc) => (r.durum === "plan" ? r.uyarilar.map((u) => u.kod) : []);

describe("masrafEkle", () => {
  const E1 = { komutId: "k", muvekkil: "M-0101", tarih: "2026-11-18", nevi: "Masraf", tutar: 45000, dosya: "D-0118", aciklama: "Tebligat gideri", odeyen: "Büro", tahsil: "Müvekkil", yargilamaGideri: true, belgeDurumu: "Var" };
  it("E1: an expense goes to GİDER, with the dosya's person", () => {
    const r = plan(masrafEkle(g(), E1));
    expect(eklenen(r.plan, SEKME.masraf)).toEqual({ kayitNo: "X-0806-k1", degerler: { kayit: "X-0806-k1", tarih: "18.11.2026", muvekkilNo: "M-0101", muvekkil: "Ayşe Yılmaz", dosyaNo: "D-0118", nevi: "Masraf", aciklama: "Tebligat gideri", gider: "450,00", odeyen: "Büro", tahsil: "Müvekkil", yargilama: "Evet", belgeDurumu: "Var", sorumlu: "AY" } });
    expect(r.plan.kirli).toEqual([]);
    expect(uyari(r)).toEqual([]);
  });
  it("E2: an advance goes to GELİR and has no dosya", () => {
    const d = eklenen(plan(masrafEkle(g(), { komutId: "k", muvekkil: "M-0101", tarih: "2026-11-18", nevi: "Avans", tutar: 300000, odeyen: "Müvekkil" })).plan, SEKME.masraf)?.degerler;
    expect(d).toMatchObject({ nevi: "Avans", gelir: "3.000,00" });
    expect(d?.gider).toBeUndefined();
    expect(d?.dosyaNo).toBeUndefined();
  });
  it.each([
    ["E3 zero", { tutar: 0 }, "tutar_gecersiz", ["tutar"]],
    ["E4 half a kuruş", { tutar: 450.5 }, "tutar_kurus_degil", ["tutar"]],
    ["E5 a kind that is not one", { nevi: "Harç" }, "nevi_gecersiz", ["nevi"]],
    ["E6 a dosya of another client", { dosya: "D-0140" }, "dosya_muvekkile_ait_degil", undefined],
    ["E7 no date", { tarih: "" }, "tarih_bos", ["tarih"]],
    ["E8 a payer that is not in the list", { odeyen: "Selin" }, "odeyen_gecersiz", ["odeyen"]],
    ["E9 a client still in an old tab", { muvekkil: "M-0105", dosya: undefined }, "masraf_eski_sekmede", undefined],
    ["an unknown client", { muvekkil: "M-0999" }, "muvekkil_yok", undefined],
    ["an unknown dosya", { dosya: "D-9999" }, "dosya_yok", undefined],
    ["a date that is not one", { tarih: "2026-02-30" }, "tarih_gecersiz", ["tarih"]],
    ["a collector that is not in the list", { tahsil: "Kimse" }, "tahsil_gecersiz", ["tahsil"]],
    ["a document state that is not one", { belgeDurumu: "Belki" }, "belge_durumu_gecersiz", ["belgeDurumu"]],
  ])("%s is refused", (_a, ek, beklenen, alanlar) => {
    expect(kod(masrafEkle(g(), { ...E1, ...ek } as typeof E1))).toEqual({ kod: beklenen, alanlar });
  });
  it("E10: a client with no balance row gets a warning", () => {
    expect(uyari(plan(masrafEkle(g(), { komutId: "k", muvekkil: "M-0102", tarih: "2026-11-18", nevi: "Masraf", tutar: 10000 })))).toEqual(["bakiye_satiri_yok"]);
  });
  it("the live ledger is not written, and a file with no ledger tab says so", () => {
    expect(kod(masrafEkle(g({ masrafKapali: true }), E1)).kod).toBe("masraf_canli_yazilmaz");
    expect(kod(masrafEkle(g({ masrafYok: true }), E1)).kod).toBe("sekme_yok");
  });
  it("the activity line carries no amount", () => {
    expect(plan(masrafEkle(g(), E1)).etkinlik).not.toMatch(/450|45000/);
  });
});

describe("a date after the year of the bound ledger", () => {
  const E = { komutId: "k", muvekkil: "M-0101", tarih: "2027-01-05", nevi: "Masraf", tutar: 45000 };
  it("is refused with the year named, on add and on edit; the same or an earlier year is written", () => {
    const r = masrafEkle(g({ masrafYil: 2026, bugun: "2027-01-05" }), E);
    expect(r).toMatchObject({ durum: "reddedildi", kod: "masraf_defteri_yeni_yil", alanlar: ["tarih"], p: { yil: "2027" } });
    expect(masrafDuzenle(g({ masrafYil: 2026, bugun: "2027-01-05" }), { komutId: "k", kayitNo: "X-0801-k1", alanlar: { tarih: "2027-01-05" } })).toMatchObject({ durum: "reddedildi", kod: "masraf_defteri_yeni_yil" });
    expect(plan(masrafEkle(g({ masrafYil: 2026, bugun: "2027-01-05" }), { ...E, tarih: "2026-12-30" })).plan.adimlar).toHaveLength(1);
    expect(plan(masrafEkle(g({ masrafYil: 2027, bugun: "2027-01-05" }), E)).plan.adimlar).toHaveLength(1);
  });
});

describe("masrafDuzenle", () => {
  it("D1, D2, D3", () => {
    expect(hucreler(plan(masrafDuzenle(g(), { komutId: "k", kayitNo: "X-0801-k1", alanlar: { tutar: 175000 } })).plan, SEKME.masraf, "X-0801-k1")).toEqual({ gider: ["1.500,00", "1.750,00"] });
    expect(hucreler(plan(masrafDuzenle(g(), { komutId: "k", kayitNo: "X-0801-k1", alanlar: { nevi: "Avans" } })).plan, SEKME.masraf, "X-0801-k1")).toEqual({ nevi: ["Masraf", "Avans"], gider: ["1.500,00", ""], gelir: ["", "1.500,00"] });
    expect(hucreler(plan(masrafDuzenle(g(), { komutId: "k", kayitNo: "X-0804-k1", alanlar: { dosya: "D-0118" } })).plan, SEKME.masraf, "X-0804-k1")).toEqual({ dosyaNo: ["", "D-0118"], muvekkilNo: ["", "M-0101"], muvekkil: ["", "Ayşe Yılmaz"] });
  });
  it("D4–D7 and the rest", () => {
    expect(kod(masrafDuzenle(g(), { komutId: "k", kayitNo: "X-0801-k1", alanlar: { muvekkil: "M-0102" } })).kod).toBe("muvekkil_degistirilemez");
    const silinmis = g({ masraf: M.masraf!.map((r) => (r.kayit === "X-0801-k1" ? { ...r, durum: "Silindi" } : r)) });
    expect(kod(masrafDuzenle(silinmis, { komutId: "k", kayitNo: "X-0801-k1", alanlar: { tutar: 175000 } })).kod).toBe("masraf_silinmis");
    expect(kod(masrafDuzenle(g(), { komutId: "k", kayitNo: "X-0801-k1", alanlar: { tutar: 150000 } })).kod).toBe("degisiklik_yok");
    expect(kod(masrafDuzenle(g(), { komutId: "k", kayitNo: "X-0801-k1", alanlar: { dosya: "D-0140" } })).kod).toBe("dosya_muvekkile_ait_degil");
    expect(kod(masrafDuzenle(g(), { komutId: "k", kayitNo: "X-9999-k1", alanlar: { tutar: 1 } })).kod).toBe("masraf_yok");
    expect(kod(masrafDuzenle(g(), { komutId: "k", kayitNo: "X-0801-k1", alanlar: { tutar: -5 } })).kod).toBe("tutar_gecersiz");
  });
  it("a line with no client takes one by a person's pick", () => {
    expect(hucreler(plan(masrafDuzenle(g(), { komutId: "k", kayitNo: "X-0804-k1", alanlar: { muvekkil: "M-0102" } })).plan, SEKME.masraf, "X-0804-k1")).toEqual({ muvekkilNo: ["", "M-0102"], muvekkil: ["", "Can Demir"] });
  });
});

describe("masrafSil, silmeyi kaldır, avukata ödendi, incelendi", () => {
  it("S1, S2", () => {
    const r = plan(masrafSil(g(), { komutId: "k", kayitNo: "X-0801-k1", neden: "Yanlış müvekkil" }));
    expect(r.plan.adimlar[0]).toMatchObject({ tur: "sil", mod: "durum" });
    const silinmis = g({ masraf: M.masraf!.map((x) => (x.kayit === "X-0801-k1" ? { ...x, durum: "Silindi" } : x)) });
    expect(kod(masrafSil(silinmis, { komutId: "k", kayitNo: "X-0801-k1" })).kod).toBe("masraf_silinmis");
    expect(hucreler(plan(masrafSilmeyiKaldir(silinmis, { komutId: "k", kayitNo: "X-0801-k1" })).plan, SEKME.masraf, "X-0801-k1")).toEqual({ durum: ["Silindi", ""] });
    expect(kod(masrafSilmeyiKaldir(g(), { komutId: "k", kayitNo: "X-0801-k1" })).kod).toBe("masraf_silinmemis");
  });
  it("P1–P4", () => {
    expect(hucreler(plan(avukataOdendi(g(), { komutId: "k", kayitNo: "X-0803-k1", tarih: "2026-11-19" })).plan, SEKME.masraf, "X-0803-k1")).toEqual({ avukata: ["", "19.11.2026"] });
    const odenmis = g({ masraf: M.masraf!.map((x) => (x.kayit === "X-0803-k1" ? { ...x, avukata: "19.11.2026" } : x)) });
    expect(hucreler(plan(avukataOdendi(odenmis, { komutId: "k", kayitNo: "X-0803-k1" })).plan, SEKME.masraf, "X-0803-k1")).toEqual({ avukata: ["19.11.2026", ""] });
    expect(kod(avukataOdendi(g(), { komutId: "k", kayitNo: "X-0803-k1" })).kod).toBe("degisiklik_yok");
    expect(uyari(plan(avukataOdendi(g(), { komutId: "k", kayitNo: "X-0801-k1", tarih: "2026-11-19" })))).toEqual(["odeyen_avukat_degil"]);
    expect(uyari(plan(avukataOdendi(g(), { komutId: "k", kayitNo: "X-0803-k1", tarih: "2026-11-19" })))).toEqual([]);
  });
  it("a line to be checked is checked, and only such a line", () => {
    expect(hucreler(plan(masrafIncelendi(g(), { komutId: "k", kayitNo: "X-0805-k1" })).plan, SEKME.masraf, "X-0805-k1")).toEqual({ durum: ["İncelenecek", ""] });
    expect(kod(masrafIncelendi(g(), { komutId: "k", kayitNo: "X-0801-k1" })).kod).toBe("masraf_incelenecek_degil");
  });
});

describe("makbuzdanMasraf", () => {
  const K1 = { komutId: "k", muvekkil: "M-0101", metin: "Toplam 250.000,00 TL", makbuz: "drv-1", tutar: 25000000 };
  it("K1: the amount is written when the receipt says it, with the receipt in MAKBUZ", () => {
    const d = eklenen(plan(makbuzdanMasraf(g(), K1)).plan, SEKME.masraf)?.degerler;
    expect(d).toMatchObject({ gider: "250.000,00", makbuz: "drv-1", nevi: "Masraf" });
  });
  it("K2–K4 and K5", () => {
    expect(kod(makbuzdanMasraf(g(), { ...K1, tutar: 25000001 })).kod).toBe("makbuz_tutar_yok");
    expect(kod(makbuzdanMasraf(g(), { ...K1, metin: "Toplam 250.000,001 TL" })).kod).toBe("tutar_kurus_degil");
    expect(kod(makbuzdanMasraf(g(), { ...K1, metin: "" })).kod).toBe("okunamadi");
    expect(kod(makbuzdanMasraf(g({ masrafKapali: true }), K1)).kod).toBe("masraf_canli_yazilmaz");
    expect(kod(makbuzdanMasraf(g(), { ...K1, makbuz: "" })).kod).toBe("zorunlu_alan");
  });
  it("a token with no thousands dot is read too", () => {
    expect(plan(makbuzdanMasraf(g(), { ...K1, metin: "Tutar 250000,00" })).durum).toBe("plan");
  });
});

describe("queries", () => {
  it("Q1: balances per client, the text amount counts nowhere, the unnumbered line is its own row", () => {
    const b = muvekkilBakiyeleri(veri());
    expect(b.satirlar.find((x) => x.muvekkil === "M-0101")).toMatchObject({ avans: 500000, gider: 248050, bakiye: 251950, satir: 3, sonHareket: "2026-11-05" });
    expect(b.satirlar.find((x) => x.muvekkil === "M-0102")).toMatchObject({ avans: 0, gider: 0, bakiye: 0, satir: 1 });
    expect(b.numarasiz).toEqual({ avans: 0, gider: 2500, satir: 1 });
    expect(b.toplam).toEqual({ avans: 500000, gider: 250550, bakiye: 249450 });
  });
  it("Q2: a removed line leaves every total", () => {
    const v = veri({ masraf: M.masraf!.map((x) => (x.kayit === "X-0801-k1" ? { ...x, durum: "Silindi" } : x)) });
    expect(muvekkilBakiyeleri(v).satirlar.find((x) => x.muvekkil === "M-0101")).toMatchObject({ gider: 98050, bakiye: 401950 });
  });
  it("Q3: the statement runs in ledger order, with the earlier years carried over", () => {
    const e = muvekkilEkstresi(veri(), "M-0101", { yil: 2026 });
    expect(e.devir).toBe(0);
    expect(e.satirlar.map((s) => [s.kayitNo, s.bakiye])).toEqual([["X-0802-k1", 500000], ["X-0801-k1", 350000], ["X-0803-k1", 251950]]);
    expect(e.bakiye).toBe(251950);
    const onceki = muvekkilEkstresi(veri(), "M-0101", { yil: 2027 });
    expect(onceki).toMatchObject({ devir: 251950, bakiye: 251950, satirlar: [] });
  });
  it("Q4: lines with no dosya", () => {
    expect(masrafDefteri(veri(), { dosyasiz: true }).satirlar.map((s) => s.kayitNo)).toEqual(["X-0802-k1", "X-0804-k1"]);
  });
  it("the ledger lists removed lines but totals without them; search folds Turkish letters", () => {
    const v = veri({ masraf: M.masraf!.map((x) => (x.kayit === "X-0801-k1" ? { ...x, durum: "Silindi" } : x)) });
    const d = masrafDefteri(v, {});
    expect(d.sayi).toBe(5);
    expect(d.satirlar.find((s) => s.kayitNo === "X-0801-k1")?.silindi).toBe(true);
    expect(d.gider).toBe(98050 + 2500);
    expect(masrafDefteri(veri(), { ara: "KESIF" }).satirlar.map((s) => s.kayitNo)).toEqual(["X-0803-k1"]);
  });
  it("a cancelled or refunded line is listed but not added (publish 1.26)", () => {
    const v = veri({ masraf: M.masraf!.map((x) => (x.kayit === "X-0801-k1" ? { ...x, durum: "İptal" } : x.kayit === "X-0802-k1" ? { ...x, durum: "İade" } : x)) });
    const d = masrafDefteri(v, {});
    expect([d.sayi, d.gelir, d.gider]).toEqual([5, 0, 98050 + 2500]);
  });
  it("Q5: a balance cell a person edited is a difference; a client mid-conversion is not compared", () => {
    expect(bakiyeKontrol(veri(), [{ muvekkil: "M-0101", bakiye: 251950 }])).toEqual([]);
    expect(bakiyeKontrol(veri(), [{ muvekkil: "M-0101", bakiye: 250000 }])).toEqual([{ muvekkil: "M-0101", uygulama: 251950, tablo: 250000 }]);
    expect(bakiyeKontrol(veri(), [{ muvekkil: "M-0101", bakiye: 250000 }], new Set(["M-0101"]))).toEqual([]);
  });
});
