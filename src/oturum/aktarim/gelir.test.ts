import { beforeAll, describe, expect, it } from "vitest";
import { TUR } from "../../sema/tur";
import { sayaclarKur } from "../../alan/aktarim/baglanti";
import { bul, kos, tablo } from "./sahteOfis.test";
import type { AktarimSonucu } from "../../alan/aktarim/tip";

const MUV = tablo("muvekkil", "MÜVEKKİLLER", TUR.muvekkil, [{ "KCD NO": "M-0001", "AD / UNVAN": "Kurgu Ltd. Şti." }]);
const DOSYA = tablo("dosya", "DAVALAR", TUR.dava, [{ "KCD NO": "D-0002", "MÜVEKKİL NO": "M-0001" }]);

let s: AktarimSonucu;
beforeAll(() => {
  s = kos([
    MUV,
    DOSYA,
    tablo("gelir", "KCD Tahsilatlar", TUR.tahsilat, [
      { "KCD NO": "T-0001", "TARİH": "05.11.2026", "MÜVEKKİL": "KURGU LTD ŞTİ", "MÜVEKKİL NO": "M-0001", "DOSYA NO": "D-0002", "NET (TL)": "1.250,50 TL", "BRÜT (TL)": 1500, KDV: "250", STOPAJ: "", "PARA BİRİMİ": "USD", "DÖVİZ TUTARI": "30,00", KUR: "41,6850", "e-SMM": "Kesilmedi", "ÖDEME ŞEKLİ": "havale / eft", SORUMLU: "Ayşe Örnek", "ANLAŞMA NO": "A-0001", "TAKSİT NO": "T1", MAKBUZ: "https://drive.google.com/file/d/1MakbuzDosya0000001/view" },
      { "KCD NO": "T-0002", "TARİH": "06.11.2026", "MÜVEKKİL": "Başka Biri", "MÜVEKKİL NO": "MÜVEKKİL DEĞİL", "NET (TL)": "200", "e-SMM": "Kesildi", "PARA BİRİMİ": "TL", MAKBUZ: "M-123" },
      { "KCD NO": "T-0003", "TARİH": "07.11.2026", "MÜVEKKİL NO": "M-0404", "NET (TL)": "300", "e-SMM": "Belki", DURUM: "Geçerli" },
    ]),
    tablo("gelir", "KCD Anlaşmalar", TUR.anlasma, [
      { "KCD NO": "A-0001", "MÜVEKKİL NO": "M-0001", "DOSYA NO": "D-0002", "TÜR": "dosya ücreti", TUTAR: "10.000,00 TL", "PARA BİRİMİ": "EUR", "NET / BRÜT": "net", KDV: "Var", STOPAJ: "Yok", DURUM: "aktif", SORUMLU: "AY", "SÖZLEŞME TARİHİ": "01/11/2026", "e-SMM GÜNÜ": "5" },
      { "KCD NO": "A-0002", "MÜVEKKİL": "Kurgu Ltd. Şti.", TUTAR: "2000", DURUM: "Aktif" },
    ]),
    tablo("gelir", "TAKSİTLER", TUR.taksit, [
      { "ANLAŞMA NO": "A-0001", "TAKSİT NO": 1, VADE: "05.11.2026", TUTAR: "5.000,00", DURUM: "Ödendi", "TAHSİLAT NO": "T-0001" },
      { "ANLAŞMA NO": "A-0001-k9", "TAKSİT NO": "T2", VADE: "05.12.2026", TUTAR: "5.000,00" },
      { "ANLAŞMA NO": "A-0001", "TAKSİT NO": 1, VADE: "06.12.2026", TUTAR: "1" },
    ]),
    { dosya: "gelir", sekme: "2026", tur: "AY_TABLOSU", kayitlar: [], sorunlar: [] },
    tablo("masraf:2026", "MASRAF DEFTERİ", TUR.masraf, [
      { "KCD NO": "X-0001-k7z", "TARİH": "01.03.2026", "MÜVEKKİL NO": "M-0001", "DOSYA NO": "D-0002", NEVİ: "Harç", GELİR: "500,00", ÖDEYEN: "Ayşe Örnek (şahsen)", "TAHSİL EDİLECEK": "müvekkil", "YARGILAMA GİDERİ": "Evet", SORUMLU: "AY", DURUM: "", "KAYNAK SEKME": "Eski", "KAYNAK SATIR": 7 },
      { "KCD NO": "X-0002", "TARİH": "15/03/2026", "MÜVEKKİL NO": "YOK", GİDER: "1.000", ÖDEYEN: "büro", "TAHSİL EDİLECEK": "büro üstlenir" },
      { "KCD NO": "X-0003", "TARİH": "16.03.2026", "MÜVEKKİL": "Kurgu Ltd. Şti.", GİDER: "bin lira", ÖDEYEN: "bilinmez" },
    ]),
    { dosya: "masraf:2026", sekme: "MÜVEKKİL BAKİYELERİ", tur: "MUVEKKIL_BAKIYELERI", kayitlar: [], sorunlar: [] },
  ]);
});

const t = (id: string) => bul(s, "tahsilatlar", id);
const sorular = (kol: string, id: string) => s.rapor.koleksiyonlar[kol]?.sorular.filter((x) => x.id === id) ?? [];

describe("Gelir: tahsilatlar", () => {
  it("the amounts are whole kuruş in lira, the foreign amount in its own currency", () => {
    expect(t("T-0001")).toMatchObject({ net: 125050, brut: 150000, kdv: 25000, paraBirimi: "TRY", doviz: 3000, dovizBirimi: "USD", kur: 41.685 });
  });
  it("money written 1.250,50 TL is a storage-form conversion: counted, not listed among the corrections", () => {
    expect(s.rapor.koleksiyonlar.tahsilatlar?.degisiklikler.some((d) => d.alan === "net")).toBe(false);
    expect(s.rapor.bicimCevirileri.para).toBeGreaterThan(0);
  });
  it("a lira row has no foreign currency", () => {
    expect(t("T-0002")?.dovizBirimi).toBeUndefined();
  });
  it("e-SMM Kesildi / Kesilmedi are its list values", () => {
    expect(t("T-0001")?.esmm).toBe("Kesilmedi");
    expect(t("T-0002")?.esmm).toBe("Kesildi");
  });
  it("another word in the e-SMM column is kept under ham and asked about", () => {
    expect(t("T-0003")?.esmm).toBeUndefined();
    expect(t("T-0003")?.ham).toEqual({ esmm: "Belki" });
    expect(sorular("tahsilatlar", "T-0003")[0]).toMatchObject({ alan: "esmm", deger: "Belki" });
  });
  it("the payment way is its list value, the sorumlu the short name", () => {
    expect(t("T-0001")).toMatchObject({ odeme: "Havale / EFT", sorumlu: "AY" });
  });
  it("an empty status is the documented default and is counted", () => {
    expect(t("T-0001")?.durum).toBe("Geçerli");
    expect(s.rapor.varsayilanlar["tahsilatlar.durum"]).toBe(2);
  });
  it("the instalment number loses its T and links go to the anlaşma", () => {
    expect(t("T-0001")).toMatchObject({ taksit: 1, anlasma: "A-0001" });
  });
  it("a Drive receipt is its id, a receipt number stays text", () => {
    expect(t("T-0001")?.makbuz).toBe("1MakbuzDosya0000001");
    expect(t("T-0002")?.makbuz).toBe("M-123");
  });
  it("MÜVEKKİL DEĞİL is a payment of no client, not a broken link", () => {
    expect(t("T-0002")?.muvekkilYok).toBe(true);
    expect(t("T-0002")?.muvekkil).toBeUndefined();
    expect(t("T-0002")?.muvekkilAdi).toBeUndefined();
  });
  it("a payer number with no müvekkil is a broken link", () => {
    expect(s.rapor.kopukBaglantilar).toContainEqual({ koleksiyon: "tahsilatlar", id: "T-0003", alan: "muvekkil", hedef: "M-0404", hedefKoleksiyonlar: ["muvekkiller"], silinmis: false });
  });
  it("the payer's name with a number is dropped, the link kept", () => {
    expect(t("T-0001")?.muvekkil).toBe("M-0001");
    expect(t("T-0001")?.muvekkilAdi).toBeUndefined();
  });
});

describe("Gelir: anlaşmalar and taksitler", () => {
  const a = (id: string) => bul(s, "anlasmalar", id);
  it("an anlaşma has its amount in kuruş and its own currency", () => {
    expect(a("A-0001")).toMatchObject({ tutar: 1000000, paraBirimi: "EUR", netBrut: "Net", kdv: true, stopaj: false, durum: "Aktif", tur: "Dosya ücreti", sozlesmeTarihi: "2026-11-01", esmmGun: "5" });
  });
  it("an anlaşma without a currency is in lira, and that is counted", () => {
    expect(a("A-0002")?.paraBirimi).toBe("TRY");
    expect(s.rapor.varsayilanlar["anlasmalar.paraBirimi"]).toBe(1);
  });
  it("an anlaşma with a client name and no number is tied to the müvekkil", () => {
    expect(a("A-0002")?.muvekkil).toBe("M-0001");
  });
  it("a taksit's id is its anlaşma's and its own number", () => {
    expect(s.koleksiyonlar.taksitler?.map((x) => x.id)).toEqual(["A-0001-1", "A-0001-2"]);
  });
  it("a taksit has its due day, amount, status and the tahsilat that settled it", () => {
    expect(bul(s, "taksitler", "A-0001-1")).toMatchObject({ anlasma: "A-0001", taksit: 1, vade: "2026-11-05", tutar: 500000, durum: "Ödendi", tahsilat: "T-0001", paraBirimi: "TRY" });
  });
  it("an empty taksit status is Bekliyor, the anlaşma's tag is dropped", () => {
    expect(bul(s, "taksitler", "A-0001-2")).toMatchObject({ durum: "Bekliyor", anlasma: "A-0001" });
  });
  it("the same instalment twice is listed as a duplicate and skipped", () => {
    expect(s.rapor.yinelenenler.find((y) => y.koleksiyon === "taksitler")?.id).toBe("A-0001-1");
    expect(bul(s, "taksitler", "A-0001-1")?.tutar).toBe(500000);
  });
});

describe("Masraf", () => {
  const x = (id: string) => bul(s, "masraflar", id);
  it("a line has its amounts in kuruş and its client and dosya links", () => {
    expect(x("X-0001")).toMatchObject({ gelir: 50000, paraBirimi: "TRY", muvekkil: "M-0001", dosya: "D-0002", nevi: "Harç", yargilama: true, tahsil: "Müvekkil", sorumlu: "AY" });
  });
  it("the tag of the number is dropped", () => {
    expect(x("X-0001-k7z")).toBeUndefined();
  });
  it("who paid: a lawyer paying personally is Şahsen with the short name", () => {
    expect(x("X-0001")).toMatchObject({ odeyen: "Şahsen", odeyenKisi: "AY" });
    expect(x("X-0002")?.odeyen).toBe("Büro");
  });
  it("a payer outside the list is kept under ham and asked about", () => {
    expect(x("X-0003")?.ham).toMatchObject({ odeyen: "bilinmez" });
    expect(sorular("masraflar", "X-0003").some((q) => q.alan === "odeyen")).toBe(true);
  });
  it("a line of no client is marked, not broken", () => {
    expect(x("X-0002")?.muvekkilYok).toBe(true);
    expect(s.rapor.kopukBaglantilar.some((k) => k.id === "X-0002")).toBe(false);
  });
  it("the old tab and row of a converted line are kept under their own names", () => {
    expect(x("X-0001")).toMatchObject({ eskiSekme: "Eski", eskiSatir: 7 });
  });
  it("an amount in words cannot be typed and is asked about", () => {
    expect(x("X-0003")?.gider).toBeUndefined();
    expect(x("X-0003")?.ham).toMatchObject({ gider: "bin lira" });
  });
  it("a date written 15/03/2026 is typed and counted as a form conversion", () => {
    expect(x("X-0002")?.tarih).toBe("2026-03-15");
    expect(s.rapor.koleksiyonlar.masraflar?.degisiklikler.some((d) => d.alan === "tarih")).toBe(false);
    expect(s.rapor.bicimCevirileri.tarih).toBeGreaterThan(0);
  });
  it("the name of the client is looked up when the number is missing", () => {
    expect(x("X-0003")?.muvekkil).toBe("M-0001");
  });
  it("each year's file keeps its role in the provenance", () => {
    expect(x("X-0001")?.kaynak).toEqual({ dosya: "masraf:2026", sekme: "MASRAF DEFTERİ", satir: 2 });
  });
});

describe("tabs that are not read", () => {
  it("the year grid and the helper view are listed as not imported, with why", () => {
    expect(s.rapor.okunmayanSekmeler).toEqual([
      { dosya: "gelir", sekme: "2026", neden: "Aylık yıl tablosu: tahsilatlar sekmesinden yeniden hesaplanır, aktarılmaz." },
      { dosya: "masraf:2026", sekme: "MÜVEKKİL BAKİYELERİ", neden: "Yardımcı görünüm: veritabanında sorgu olur, aktarılmaz." },
    ]);
  });
});

describe("bağlantı dosyası", () => {
  const b = kos([MUV, DOSYA, tablo("silinen", "SİLİNENLER", TUR.silinen, [{ "KCD NO": "D-0050" }])], {
    baglanti: {
      burolar: [{ kod: "KCD", ad: "KCD", renk: "#039be5", ana: true }],
      ayarlar: { masrafCanliYaz: true, "takvimBuro.KCD": { renk: "7" }, "a/b": 1 },
      numaralar: { D: 1139, e: 2000 },
      klasorler: [{ rol: "müvekkil kökü", buro: "KCD", id: "klasor1", ad: "8- MÜVEKKİL LİSTESİ", yazma: true }],
      takvimler: { KCD: { durusma: "kcd.durusma@example.test" } },
      eposta: { "ofis gmail adresi": "ofis@example.test" },
    },
  });
  it("each setting is a document by its key, and a key that cannot be an id is listed", () => {
    expect(b.koleksiyonlar.ayarlar?.map((x) => x.id)).toEqual(["masrafCanliYaz", "takvimBuro.KCD", "klasorler", "takvimler", "eposta"]);
    expect(bul(b, "ayarlar", "masrafCanliYaz")?.deger).toBe(true);
    expect(b.rapor.atlananlar.some((a) => a.koleksiyon === "ayarlar" && /a\/b/.test(a.neden))).toBe(true);
  });
  it("people become kisiler by their short name, with the e-mail written by the rule", () => {
    const k = kos([]).koleksiyonlar.kisiler;
    expect(k?.map((x) => x.id)).toEqual(["AY", "GCB", "SK"]);
    expect(k?.[0]).toMatchObject({ ad: "Ayşe Örnek", eposta: "ayse@ornek.test", aktif: true, buro: "KCD" });
    expect(k?.[2]?.aktif).toBe(false);
  });
  it("offices become burolar", () => {
    expect(b.koleksiyonlar.burolar).toEqual([{ id: "KCD", ad: "KCD", renk: "#039be5", ana: true, kaynak: { dosya: "baglanti", sekme: "BÜROLAR", satir: 2 } }]);
  });
  it("a counter is the highest number in use or the hand-kept floor, whichever is higher", () => {
    const d = b.koleksiyonlar.sayaclar?.find((x) => x.id === "D");
    const e = b.koleksiyonlar.sayaclar?.find((x) => x.id === "E");
    expect(d?.son).toBe(1139);
    expect(e?.son).toBe(2000);
    expect(b.koleksiyonlar.sayaclar?.find((x) => x.id === "M")?.son).toBe(1);
  });
  it("the retired numbers of the removal log count", () => {
    expect(sayaclarKur(["D-0002", "G-0099", "OZ-D-0002", "E-0508-k2", "A-0001-1"], {})).toEqual([
      { id: "D", son: 2 },
      { id: "E", son: 508 },
      { id: "G", son: 99 },
    ]);
  });
});
