import { describe, expect, it } from "vitest";
import { muvekkilEndeksi } from "../../alan/aktarim/endeks";
import { denetimleriKos } from "../../alan/aktarim/denetim";
import { girdi } from "./sahteOfis.test";
import { aktarimKur } from "../../alan/aktarim/kur";
import { TUR } from "../../sema/tur";
import { bul, kos, tablo } from "./sahteOfis.test";

/** docs/VERITABANI.md §8.2d: everything is mapped to its müvekkil. */

const MUV = tablo("muvekkil", "MÜVEKKİLLER", TUR.muvekkil, [
  { "KCD NO": "M-0001", "AD / UNVAN": "Kurgu Ltd. Şti.", "SORUMLU AVUKAT": "AY" },
  { "KCD NO": "M-0010", "AD / UNVAN": "APS Teknoloji Ltd. Şti." },
  { "KCD NO": "M-0011", "AD / UNVAN": "APS Teknoloji A.Ş." },
  { "KCD NO": "M-0030", "AD / UNVAN": "Orhan Kaya" },
]);
const DOSYA = tablo("dosya", "DAVALAR", TUR.dava, [
  { "KCD NO": "D-0001", "MÜVEKKİL NO": "M-0001", DURUM: "Derdest", "ESAS NO": "2024/100", "DAVA TARİHİ": "01.02.2024" },
  { "KCD NO": "D-0030", "MÜVEKKİL NO": "M-0030", DURUM: "Kapandı", "ESAS NO": "2024/777", "KARŞI TARAF": "Karşı Firma A.Ş." },
  { "KCD NO": "D-0099" },
]);
const DURUSMA = tablo("durusma", "DURUŞMALAR", TUR.durusma, [
  { "KCD NO": "E-0030", "TARİH": "20.12.2026", "DOSYA KCD NO": "D-0030", DAVACI: "Hamit Usta", DAVALI: "Karşı Firma A.Ş." },
]);
const TAHSILAT = tablo("gelir", "KCD Tahsilatlar", TUR.tahsilat, [
  { "KCD NO": "T-0001", "TARİH": "05.03.2026", "MÜVEKKİL": "Modavizyon", "NET (TL)": "1.000,00" },
  { "KCD NO": "T-0002", "TARİH": "05.04.2026", "MÜVEKKİL": "Modavizyon", "NET (TL)": "2.000,00" },
  { "KCD NO": "T-0003", "TARİH": "05.05.2026", "MÜVEKKİL": "MODAVİZYON", "NET (TL)": "3.000,00" },
  { "KCD NO": "T-0004", "TARİH": "05.06.2026", "MÜVEKKİL": "Modavizyon Şube", "NET (TL)": "4.000,00" },
  { "KCD NO": "T-0005", "TARİH": "05.06.2026", "MÜVEKKİL": "Hamit Usta", "NET (TL)": "500,00" },
  { "KCD NO": "T-0006", "TARİH": "05.06.2026", "MÜVEKKİL": "Yanlış Etiket", "DOSYA NO": "D-0001", "NET (TL)": "600,00" },
  { "KCD NO": "T-0007", "TARİH": "05.06.2026", "MÜVEKKİL": "Kurgu", "DOSYA NO": "D-0030", "NET (TL)": "700,00" },
  { "KCD NO": "T-0008", "TARİH": "05.06.2026", "MÜVEKKİL": "APS", "NET (TL)": "800,00" },
  { "KCD NO": "T-0009", "TARİH": "05.06.2026", "MÜVEKKİL": "Arabuluculuk", "NET (TL)": "900,00" },
  { "KCD NO": "T-0010", "TARİH": "05.06.2026", "MÜVEKKİL": "Deniz Hn.", "NET (TL)": "10,00" },
  { "KCD NO": "T-0011", "TARİH": "05.06.2024", "MÜVEKKİL": "Deniz Hanım", "NET (TL)": "20,00" },
  { "KCD NO": "T-0012", "TARİH": "05.06.2026", "MÜVEKKİL": "Karşı Firma", "NET (TL)": "30,00" },
  { "KCD NO": "T-0013", "TARİH": "05.06.2026", "MÜVEKKİL NO": "M-0001", "NET (TL)": "40,00" },
]);
const MASRAF = tablo("masraf:2026", "MASRAF DEFTERİ", TUR.masraf, [
  { "KCD NO": "X-0001", "TARİH": "01.03.2026", "MÜVEKKİL": "Modavizyon", GİDER: "100,00" },
  { "KCD NO": "X-0002", "TARİH": "01.03.2026", "MÜVEKKİL NO": "M-0001", GELİR: "500,00", GİDER: "", "TAHSİL EDİLECEK": "Müvekkil" },
  { "KCD NO": "X-0003", "TARİH": "02.03.2026", "MÜVEKKİL NO": "M-0001", GİDER: "200,00", "TAHSİL EDİLECEK": "Müvekkil" },
]);
const UYGULAMA = [
  tablo("uygulama", "GÖREVLER", TUR.gorev, [
    { "KCD NO": "G-0001", DURUM: "Açık", "SON TARİH": "01.12.2026", "GÖREV": "2024/777 esas dosyası için dilekçe" },
    { "KCD NO": "G-0002", DURUM: "Açık", "SON TARİH": "01.12.2026", "GÖREV": "Cevap", "DOSYA NO": "D-0001" },
    { "KCD NO": "G-0003", DURUM: "Açık", "SON TARİH": "01.12.2026", "GÖREV": "D-0001 ve D-0030 dosyaları" },
  ]),
  tablo("uygulama", "NOTLAR", TUR.not, [{ "KCD NO": "N-0001", "TARİH": "20.11.2026 10:15", "KİM": "AY", NOT: "bir not" }, { "KCD NO": "N-0002", "TARİH": "20.11.2026 10:15", "KİM": "AY", KAYIT: "M-0030", NOT: "müvekkil notu" }], { baslikSatiri: 2 }),
];
const HEPSI = [MUV, DOSYA, DURUSMA, TAHSILAT, MASRAF, ...UYGULAMA];
const s = kos(HEPSI);
const t = (id: string) => bul(s, "tahsilatlar", id);

describe("1 · the five steps for a label that fits no müvekkil", () => {
  it("step 5: the label is a client never entered: one record, with the variants as other names", () => {
    const m = s.koleksiyonlar.muvekkiller?.find((x) => x.ad === "Modavizyon");
    expect(m).toMatchObject({ digerAdlar: ["Modavizyon Şube"], eksikBilgi: true, durum: "Aktif", kaynak: { olusturan: "aktarım", neden: "gelir tablosu etiketi" } });
    for (const id of ["T-0001", "T-0002", "T-0003", "T-0004"]) expect(t(id)).toMatchObject({ muvekkil: m?.id, muvekkilEslesme: "olusturuldu" });
    expect(bul(s, "masraflar", "X-0001")).toMatchObject({ muvekkil: m?.id, muvekkilEslesme: "olusturuldu" });
    const o = s.rapor.olusturulanMuvekkiller.find((x) => x.id === m?.id);
    expect(o).toMatchObject({ ad: "Modavizyon", satir: 5, etiketler: [{ ad: "Modavizyon", sayi: 4 }, { ad: "Modavizyon Şube", sayi: 1 }] });
    expect(o?.tahsilat).toBe(1000000);
    expect(o?.masraf).toBe(10000);
  });
  it("the new number is the next free one of the series, above the highest and the counter, and the counter is raised", () => {
    const idler = s.rapor.olusturulanMuvekkiller.map((x) => x.id);
    expect(idler.every((i) => i > "M-0030")).toBe(true);
    expect(new Set(idler).size).toBe(idler.length);
    const son = Math.max(...idler.map((i) => Number(i.slice(2))));
    expect(s.koleksiyonlar.sayaclar?.find((c) => c.id === "M")?.son).toBe(son);
    const yuksek = kos(HEPSI, { baglanti: { ...girdi([]).baglanti, numaralar: { M: 500 } } });
    expect(yuksek.rapor.olusturulanMuvekkiller.every((x) => x.id > "M-0500")).toBe(true);
  });
  it("titles and suffixes do not make two records: Deniz Hn. and Deniz Hanım are one, Pasif when every row is older than two years is not met here", () => {
    const d = s.koleksiyonlar.muvekkiller?.filter((x) => String(x.ad).startsWith("Deniz")) ?? [];
    expect(d).toHaveLength(1);
    expect(d[0]?.digerAdlar).toBeDefined();
    expect(d[0]?.durum).toBe("Aktif");
  });
  it("a record whose every row is older than two years is Pasif", () => {
    const r = kos([MUV, tablo("gelir", "KCD Tahsilatlar", TUR.tahsilat, [{ "KCD NO": "T-0001", "TARİH": "05.03.2020", "MÜVEKKİL": "Eski Müşteri", "NET (TL)": "1" }])]);
    expect(r.koleksiyonlar.muvekkiller?.find((x) => x.ad === "Eski Müşteri")?.durum).toBe("Pasif");
  });
  it("a common noun is created like any label, but marked etiketGibi", () => {
    const m = s.koleksiyonlar.muvekkiller?.find((x) => x.ad === "Arabuluculuk");
    expect(m).toMatchObject({ etiketGibi: true, eksikBilgi: true });
    expect(s.koleksiyonlar.muvekkiller?.find((x) => x.ad === "Modavizyon")?.etiketGibi).toBeUndefined();
    expect(s.rapor.olusturulanMuvekkiller[0]?.etiketGibi).toBe(true);
  });
  it("step 2: the row's own dosya wins over a wrong label", () => {
    expect(t("T-0006")).toMatchObject({ muvekkil: "M-0001", muvekkilEslesme: "dosya" });
  });
  it("step 2 also over a label that fits another müvekkil, and it is reported", () => {
    expect(t("T-0007")).toMatchObject({ muvekkil: "M-0030", muvekkilEslesme: "dosya" });
    expect(s.rapor.dosyaKazandilar).toContainEqual({ koleksiyon: "tahsilatlar", id: "T-0007", etiket: "Kurgu", eski: "M-0001", yeni: "M-0030" });
  });
  it("step 3: a label that is a party (not the karşı taraf) of exactly one dosya", () => {
    expect(t("T-0005")).toMatchObject({ muvekkil: "M-0030", muvekkilEslesme: "taraf" });
    expect(t("T-0012")?.muvekkilEslesme).toBe("olusturuldu");
  });
  it("step 4: a label fitting several müvekkil that are possible duplicates goes to the lowest number; the group says so", () => {
    expect(t("T-0008")).toMatchObject({ muvekkil: "M-0010", muvekkilEslesme: "ciftGrup" });
    const c = s.rapor.olasiCiftMuvekkiller.find((x) => x.muvekkiller.join() === "M-0010,M-0011");
    expect(c).toMatchObject({ kazanan: "M-0010", satirlar: 1 });
  });
  it("an explicit müvekkil number is never changed", () => {
    expect(t("T-0013")?.muvekkil).toBe("M-0001");
  });
  it("every tied row says how", () => {
    const yontemler = s.rapor.eslesmeYontemleri;
    expect(yontemler.dosya).toBe(2);
    expect(yontemler.taraf).toBe(1);
    expect(yontemler.ciftGrup).toBe(1);
    expect(yontemler.olusturuldu).toBe(9);
  });
});

describe("2 · every other kind reaches a müvekkil through its dosya, or the row is listed", () => {
  it("a görev, duruşma, not and the rest get muvekkiller from their dosya or müvekkil", () => {
    expect(bul(s, "gorevler", "G-0002")?.muvekkiller).toEqual(["M-0001"]);
    expect(bul(s, "durusmalar", "E-0030")?.muvekkiller).toEqual(["M-0030"]);
    expect(bul(s, "notlar", "N-0002")?.muvekkiller).toEqual(["M-0030"]);
  });
  it("a görev with no dosya that names exactly one esas of one dosya is tied through its text", () => {
    expect(bul(s, "gorevler", "G-0001")).toMatchObject({ dosya: "D-0030", muvekkiller: ["M-0030"], baglanma: "metin" });
  });
  it("a text naming two dosya numbers is not guessed, and a note with nothing is listed with the reason", () => {
    const l = s.rapor.baglanamayanlar;
    expect(l.map((x) => `${x.koleksiyon}:${x.id}`)).toEqual(expect.arrayContaining(["gorevler:G-0003", "notlar:N-0001", "dosyalar:D-0099"]));
    expect(l.find((x) => x.id === "N-0001")?.neden).toMatch(/dosya ve müvekkil yok/);
    expect(l.find((x) => x.id === "D-0099")?.neden).toMatch(/müvekkili yok/);
    expect(s.rapor.toplam.baglanamayan).toBe(l.length);
  });
});

describe("3 · the müvekkil index", () => {
  const ozet = (id: string) => s.koleksiyonlar.muvekkilOzetleri?.find((x) => x.id === id) as Record<string, any> | undefined; // eslint-disable-line @typescript-eslint/no-explicit-any
  it("a müvekkil's whole picture", () => {
    expect(ozet("M-0001")).toMatchObject({
      dosyalar: { acik: 1, kapali: 0, liste: ["D-0001"] },
      gorevler: 1,
      masraf: { toplam: { TRY: 20000 }, yansitilan: { TRY: 20000 }, tahsilEdilen: { TRY: 50000 } },
      bakiye: { TRY: 30000 },
      sorumlu: "AY",
    });
    expect(ozet("M-0001")?.tahsilat.yilaGore["2026"].TRY).toBe(600 * 100 + 40 * 100);
  });
  it("hearings, first and last activity", () => {
    expect(ozet("M-0030")).toMatchObject({ durusmalar: { gecmis: 0, yaklasan: 1 }, dosyalar: { acik: 0, kapali: 1 }, notlar: 1 });
    expect(ozet("M-0030")?.ilkIslem).toBe("2026-06-05");
    expect(ozet("M-0030")?.sonIslem).toBe("2026-12-20");
  });
  it("every müvekkil has one, a müvekkil with nothing is marked", () => {
    expect(ozet("M-0011")?.kayitYok).toBe(true);
    expect(s.koleksiyonlar.muvekkilOzetleri?.length).toBe(s.koleksiyonlar.muvekkiller?.length);
  });
  it("is pure: the same input, the same bytes", () => {
    expect(JSON.stringify(muvekkilEndeksi(s.koleksiyonlar))).toBe(JSON.stringify(muvekkilEndeksi(s.koleksiyonlar)));
  });
});

describe("4 · the checks", () => {
  const ad = (n: string) => s.rapor.denetimler.find((x) => x.ad === n);
  it("rows in the tables = records out, per kind", () => {
    expect(ad("Tablodaki satır = veritabanındaki kayıt: tahsilatlar")).toMatchObject({ gecti: true, beklenen: 13, bulunan: 13 });
    expect(ad("Tablodaki satır = veritabanındaki kayıt: gorevler")?.gecti).toBe(true);
  });
  it("records reachable from a müvekkil = records: fails while a row is left over, and says which", () => {
    expect(ad("Müvekkilden ulaşılan kayıt: notlar")).toMatchObject({ gecti: false, beklenen: 2, bulunan: 1 });
    expect(ad("Müvekkilden ulaşılan kayıt: tahsilatlar")?.gecti).toBe(true);
  });
  it("tahsilat and masraf sums per year and currency: tables = records = index", () => {
    expect(ad("Tahsilat toplamı: tablo = kayıt = müvekkil özetleri")).toMatchObject({ gecti: true });
    expect(ad("Masraf toplamı: tablo = kayıt = müvekkil özetleri")).toMatchObject({ gecti: true });
  });
  it("no müvekkil number twice, no link to a missing müvekkil", () => {
    expect(ad("Müvekkil numarası tek")?.gecti).toBe(true);
    expect(ad("Var olmayan müvekkile bağlantı yok")?.gecti).toBe(true);
    const k = kos([MUV, tablo("dosya", "DAVALAR", TUR.dava, [{ "KCD NO": "D-0001", "MÜVEKKİL NO": "M-0099" }])]);
    expect(k.rapor.denetimler.find((x) => x.ad === "Var olmayan müvekkile bağlantı yok")).toMatchObject({ gecti: false, bulunan: 1 });
  });
  it("a deliberately broken sum fails the check and names the year", () => {
    const bozuk = JSON.parse(JSON.stringify(s.koleksiyonlar)) as typeof s.koleksiyonlar;
    const x = bozuk.tahsilatlar?.find((r) => r.id === "T-0001");
    if (x) x.net = 123;
    const g = girdi(HEPSI);
    const d = denetimleriKos(g, bozuk, muvekkilEndeksi(bozuk), []);
    const sum = d.find((y) => y.ad === "Tahsilat toplamı: tablo = kayıt = müvekkil özetleri");
    expect(sum?.gecti).toBe(false);
    expect(sum?.ayrinti).toMatch(/2026/);
  });
  it("the whole run passes when everything is tied", () => {
    const iyi = kos([MUV, DOSYA.kayitlar.length ? tablo("dosya", "DAVALAR", TUR.dava, [{ "KCD NO": "D-0001", "MÜVEKKİL NO": "M-0001" }]) : DOSYA, tablo("gelir", "KCD Tahsilatlar", TUR.tahsilat, [{ "KCD NO": "T-0001", "TARİH": "05.03.2026", "MÜVEKKİL": "Modavizyon", "NET (TL)": "10" }])]);
    expect(iyi.rapor.denetimler.every((x) => x.gecti)).toBe(true);
    expect(iyi.rapor.baglanti.tahsilatlar).toEqual({ bagli: 1, toplam: 1 });
    void aktarimKur;
  });
});
