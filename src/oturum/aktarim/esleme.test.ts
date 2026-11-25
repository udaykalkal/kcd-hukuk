import { describe, expect, it } from "vitest";
import { muvekkilEndeksi } from "../../alan/aktarim/endeks";
import { denetimleriKos } from "../../alan/aktarim/denetim";
import { TUR } from "../../sema/tur";
import { bul, girdi, kos, tablo } from "./sahteOfis.test";

/** docs/VERITABANI.md §8.2d: money rows are tied only when it is certain; the rest stay "Eşleşmemiş". */

const MUV = tablo("muvekkil", "MÜVEKKİLLER", TUR.muvekkil, [
  { "KCD NO": "M-0001", "AD / UNVAN": "Kurgu Ltd. Şti.", "SORUMLU AVUKAT": "AY" },
  { "KCD NO": "M-0010", "AD / UNVAN": "APS Teknoloji Ltd. Şti." },
  { "KCD NO": "M-0011", "AD / UNVAN": "APS Teknoloji A.Ş." },
  { "KCD NO": "M-0030", "AD / UNVAN": "Orhan Kaya", "DİĞER ADLAR": "Orhan Bey" },
]);
const DOSYA = tablo("dosya", "DAVALAR", TUR.dava, [
  { "KCD NO": "D-0001", "MÜVEKKİL NO": "M-0001", DURUM: "Derdest", "ESAS NO": "2024/100", "DAVA TARİHİ": "01.02.2024" },
  { "KCD NO": "D-0030", "MÜVEKKİL NO": "M-0030", DURUM: "Kapandı", "ESAS NO": "2024/777", "KARŞI TARAF": "Karşı Firma A.Ş." },
  { "KCD NO": "D-0050", "MÜVEKKİL": "Bilinmeyen Kişi", DURUM: "Derdest" },
]);
const DURUSMA = tablo("durusma", "DURUŞMALAR", TUR.durusma, [
  { "KCD NO": "E-0030", "TARİH": "20.12.2026", "DOSYA KCD NO": "D-0030", DAVACI: "Hamit Usta", DAVALI: "Karşı Firma A.Ş." },
  { "KCD NO": "E-0050", "TARİH": "21.12.2026", "DOSYA KCD NO": "D-0050" },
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
  { "KCD NO": "T-0014", "TARİH": "05.06.2026", "MÜVEKKİL": "Kurgu Ltd", "NET (TL)": "50,00" },
  { "KCD NO": "T-0015", "TARİH": "05.06.2026", "MÜVEKKİL": "Orhan Bey", "NET (TL)": "60,00" },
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
    { "KCD NO": "G-0050", DURUM: "Açık", "SON TARİH": "01.12.2026", "GÖREV": "Dosya işi", "DOSYA NO": "D-0050" },
  ]),
  tablo("uygulama", "NOTLAR", TUR.not, [{ "KCD NO": "N-0001", "TARİH": "20.11.2026 10:15", "KİM": "AY", NOT: "bir not" }, { "KCD NO": "N-0002", "TARİH": "20.11.2026 10:15", "KİM": "AY", KAYIT: "M-0030", NOT: "müvekkil notu" }], { baslikSatiri: 2 }),
];
const HEPSI = [MUV, DOSYA, DURUSMA, TAHSILAT, MASRAF, ...UYGULAMA];
const s = kos(HEPSI);
const t = (id: string) => bul(s, "tahsilatlar", id);
const o = (id: string) => s.koleksiyonlar.muvekkilOzetleri?.find((x) => x.id === id) as Record<string, any> | undefined; // eslint-disable-line @typescript-eslint/no-explicit-any

describe("1 · money rows are tied only when it is certain", () => {
  it("a müvekkil number in the row: numara", () => {
    expect(t("T-0013")).toMatchObject({ muvekkil: "M-0001", muvekkilEslesme: "numara" });
    expect(bul(s, "masraflar", "X-0002")).toMatchObject({ muvekkil: "M-0001", muvekkilEslesme: "numara" });
  });
  it("the exact name of one müvekkil, also without the company kind and among the other names: ad", () => {
    expect(t("T-0014")).toMatchObject({ muvekkil: "M-0001", muvekkilEslesme: "ad" });
    expect(t("T-0015")).toMatchObject({ muvekkil: "M-0030", muvekkilEslesme: "ad" });
  });
  it("the row's own dosya takes that dosya's müvekkil: dosya", () => {
    expect(t("T-0006")).toMatchObject({ muvekkil: "M-0001", muvekkilEslesme: "dosya" });
  });
  it("when the label names another client the dosya wins and the row is reported", () => {
    expect(t("T-0007")).toMatchObject({ muvekkil: "M-0030", muvekkilEslesme: "dosya" });
    expect(s.rapor.dosyaKazandilar).toContainEqual({ koleksiyon: "tahsilatlar", id: "T-0007", etiket: "Kurgu", eski: "M-0001", yeni: "M-0030" });
  });
  it("everything else is eşleşmemiş: the typed name, no link, no record made", () => {
    for (const id of ["T-0001", "T-0002", "T-0003", "T-0004", "T-0009", "T-0010", "T-0011", "T-0012"]) {
      expect(t(id)?.muvekkil).toBeUndefined();
      expect(t(id)).toMatchObject({ muvekkilEslesme: "yok" });
    }
    expect(t("T-0003")?.muvekkilEtiketi).toBe("Modavizyon");
    expect(t("T-0004")?.muvekkilEtiketi).toBe("Modavizyon Şube");
    expect(bul(s, "masraflar", "X-0001")).toMatchObject({ muvekkilEslesme: "yok", muvekkilEtiketi: "Modavizyon" });
    expect(s.koleksiyonlar.muvekkiller).toHaveLength(4);
    expect(s.koleksiyonlar.muvekkiller?.some((m) => m.eksikBilgi !== undefined || m.etiketGibi !== undefined)).toBe(false);
  });
  it("a suggestion is made, never applied: a party of exactly one dosya", () => {
    expect(t("T-0005")).toMatchObject({ muvekkilEslesme: "yok", oneri: { muvekkil: "M-0030", neden: "taraf" } });
    expect(t("T-0005")?.muvekkil).toBeUndefined();
  });
  it("a group of likely duplicates: tied by the program to the lowest number, marked and with the reason", () => {
    expect(t("T-0008")).toMatchObject({ muvekkil: "M-0010", muvekkilEslesme: "otomatik", eslesme: { yol: "kesin_oneri", otomatik: true } });
    expect((t("T-0008")?.eslesme as { neden: string }).neden).toContain("M-0010, M-0011");
  });
  it("the first word of exactly one client's name is tied by the program, a word inside the name stays a suggestion", () => {
    const m = tablo("muvekkil", "MÜVEKKİLLER", TUR.muvekkil, [{ "KCD NO": "M-0001", "AD / UNVAN": "Haksan Otomotiv San. ve Tic. A.Ş." }]);
    const r = kos([m, tablo("gelir", "KCD Tahsilatlar", TUR.tahsilat, [{ "KCD NO": "T-0001", "MÜVEKKİL": "Haksan", "NET (TL)": "1" }, { "KCD NO": "T-0002", "MÜVEKKİL": "Otomotiv", "NET (TL)": "1" }])]);
    expect(bul(r, "tahsilatlar", "T-0001")).toMatchObject({ muvekkil: "M-0001", muvekkilEslesme: "otomatik" });
    expect(bul(r, "tahsilatlar", "T-0002")).toMatchObject({ muvekkilEslesme: "yok", oneri: { muvekkil: "M-0001", neden: "kismi", aciklama: "adın bir bölümü" } });
  });
  it("a party of a dosya is not suggested when it is the karşı taraf", () => {
    expect(t("T-0012")?.oneri).toBeUndefined();
  });
  it("a dosya whose müvekkil fits no record is eşleşmemiş too, with its name", () => {
    expect(bul(s, "dosyalar", "D-0050")).toMatchObject({ muvekkilEslesme: "yok", muvekkilEtiketi: "Bilinmeyen Kişi" });
    expect(bul(s, "dosyalar", "D-0050")?.muvekkiller).toBeUndefined();
    expect(s.rapor.eslesmemis.dosyalar?.gruplar[0]).toMatchObject({ etiket: "Bilinmeyen Kişi", satir: 1, ornekler: ["D-0050"] });
  });
  it("records on such a dosya are reachable through it and counted under it, not lost", () => {
    expect(s.rapor.eslesmemisDosyayaBagli).toMatchObject({ durusmalar: 1, gorevler: 1 });
    expect(s.rapor.baglanamayanlar.some((x) => x.id === "E-0050" || x.id === "G-0050")).toBe(false);
  });
  it("how the rows were tied is counted", () => {
    expect(s.rapor.eslesmeYontemleri).toMatchObject({ numara: 5, ad: 2, dosya: 2 });
    expect(s.rapor.eslesmeYontemleri.yok).toBeGreaterThanOrEqual(10);
  });
});

describe("1a · a pair a person rejected is not tied by the import either", () => {
  it("the key eslesmeReddedilen of the connection file is passed to the rule", () => {
    const r = kos(HEPSI, { baglanti: { burolar: [], ayarlar: { eslesmeReddedilen: ["aps|M-0010"] }, numaralar: {} } });
    expect(bul(r, "tahsilatlar", "T-0008")).toMatchObject({ muvekkilEslesme: "yok" });
    expect(bul(r, "tahsilatlar", "T-0008")?.muvekkil).toBeUndefined();
    expect(bul(r, "tahsilatlar", "T-0008")?.eslesme).toBeUndefined();
  });
});

describe("1c · a row that carries the number of a merged müvekkil is tied to the record it went into", () => {
  const muv = tablo("muvekkil", "MÜVEKKİLLER", TUR.muvekkil, [
    { "KCD NO": "M-0081", "AD / UNVAN": "APS", DURUM: "Birleştirildi", NOTLAR: "→ M-0249 ile birleştirildi (25.11.2026, AY)" },
    { "KCD NO": "M-0249", "AD / UNVAN": "APS Teknoloji A.Ş.", DURUM: "Aktif" },
  ]);
  const dosya = tablo("dosya", "DAVALAR", TUR.dava, [{ "KCD NO": "D-0001", "MÜVEKKİL NO": "M-0081", DURUM: "Derdest" }]);
  const gelir = tablo("gelir", "KCD Tahsilatlar", TUR.tahsilat, [{ "KCD NO": "T-0001", "TARİH": "05.03.2026", "MÜVEKKİL NO": "M-0081", "NET (TL)": "1,00" }, { "KCD NO": "T-0002", "TARİH": "05.03.2026", "MÜVEKKİL NO": "M-0249", "NET (TL)": "2,00" }]);
  const masraf = tablo("masraf:2026", "MASRAF DEFTERİ", TUR.masraf, [{ "KCD NO": "X-0001", "TARİH": "01.03.2026", "MÜVEKKİL NO": "M-0081", GİDER: "10,00" }]);
  const r = kos([muv, dosya, gelir, masraf]);
  it("the typed record takes the surviving number, marked birlesen", () => {
    expect(bul(r, "tahsilatlar", "T-0001")).toMatchObject({ muvekkil: "M-0249", muvekkilEslesme: "birlesen", eslesme: { yol: "birlesen" } });
    expect(bul(r, "masraflar", "X-0001")).toMatchObject({ muvekkil: "M-0249", muvekkilEslesme: "birlesen" });
    expect(bul(r, "tahsilatlar", "T-0002")).toMatchObject({ muvekkil: "M-0249", muvekkilEslesme: "numara" });
    expect(bul(r, "dosyalar", "D-0001")).toMatchObject({ muvekkiller: ["M-0249"], muvekkilEslesme: "birlesen" });
  });
});

describe("1b · the report of what stayed eşleşmemiş", () => {
  const e = s.rapor.eslesmemis;
  it("per kind, grouped by the typed name, the biggest total first", () => {
    const g = e.tahsilatlar?.gruplar ?? [];
    expect(g[0]).toMatchObject({ etiket: "Modavizyon", satir: 3, toplam: { TRY: 600000 }, yillar: ["2026"], ornekler: ["T-0001", "T-0002", "T-0003"] });
    expect(g.map((x) => x.etiket)).toEqual(expect.arrayContaining(["Modavizyon Şube", "Hamit Usta", "Arabuluculuk", "Deniz Hn.", "Deniz Hanım", "Karşı Firma"]));
    const toplamlar = g.map((x) => Object.values(x.toplam).reduce((a, b) => a + b, 0));
    expect(toplamlar).toEqual([...toplamlar].sort((a, b) => b - a));
  });
  it("the totals line per kind, and the suggestion is carried on the group", () => {
    expect(e.tahsilatlar?.satir).toBe(9);
    expect(e.tahsilatlar?.toplam.TRY).toBe(1000000 + 50000 + 90000 + 1000 + 2000 + 3000);
    expect(s.rapor.otomatikBaglanan.tahsilatlar).toEqual({ satir: 1, toplam: { TRY: 80000 } });
    expect(e.masraflar).toMatchObject({ satir: 1, toplam: { TRY: 10000 } });
    expect(e.tahsilatlar?.gruplar.find((x) => x.etiket === "Hamit Usta")?.oneri).toMatchObject({ muvekkil: "M-0030", neden: "taraf" });
  });
  it("the index holds one extra document with the same sums", () => {
    expect(o("eslesmemis")?.tahsilat.yilaGore["2026"].TRY).toBe(1000000 + 50000 + 90000 + 1000 + 3000);
    expect(o("eslesmemis")?.tahsilat.yilaGore["2024"].TRY).toBe(2000);
    expect(o("eslesmemis")?.masraf.toplam.TRY).toBe(10000);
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
    expect(l.map((x) => `${x.koleksiyon}:${x.id}`).sort()).toEqual(["gorevler:G-0003", "notlar:N-0001"]);
    expect(l.find((x) => x.id === "N-0001")?.neden).toMatch(/dosya ve müvekkil yok/);
  });
});

describe("3 · the müvekkil index", () => {
  it("a müvekkil's whole picture", () => {
    expect(o("M-0001")).toMatchObject({
      dosyalar: { acik: 1, kapali: 0, liste: ["D-0001"] },
      gorevler: 1,
      masraf: { toplam: { TRY: 20000 }, yansitilan: { TRY: 20000 }, tahsilEdilen: { TRY: 50000 } },
      bakiye: { TRY: 30000 },
      sorumlu: "AY",
    });
    expect(o("M-0001")?.tahsilat.yilaGore["2026"].TRY).toBe((600 + 40 + 50) * 100);
  });
  it("hearings, first and last activity", () => {
    expect(o("M-0030")).toMatchObject({ durusmalar: { gecmis: 0, yaklasan: 1 }, dosyalar: { acik: 0, kapali: 1 }, notlar: 1 });
    expect(o("M-0030")?.ilkIslem).toBe("2026-06-05");
    expect(o("M-0030")?.sonIslem).toBe("2026-12-20");
  });
  it("a müvekkil with nothing is marked, and the extra document is not", () => {
    expect(o("M-0011")?.kayitYok).toBe(true);
    expect(o("eslesmemis")?.kayitYok).toBeUndefined();
    expect(s.koleksiyonlar.muvekkilOzetleri?.length).toBe((s.koleksiyonlar.muvekkiller?.length ?? 0) + 1);
  });
  it("is pure: the same input, the same bytes", () => {
    expect(JSON.stringify(muvekkilEndeksi(s.koleksiyonlar))).toBe(JSON.stringify(muvekkilEndeksi(s.koleksiyonlar)));
  });
});

describe("4 · the checks: eşleşmemiş rows do not block, a real inconsistency does", () => {
  const ad = (n: string) => s.rapor.denetimler.find((x) => x.ad === n);
  it("rows in the tables = records out, per kind", () => {
    expect(ad("Tablodaki satır = veritabanındaki kayıt: tahsilatlar")).toMatchObject({ gecti: true, beklenen: 15, bulunan: 15 });
  });
  it("money kinds: tied + eşleşmemiş = all rows", () => {
    expect(ad("Bağlı + eşleşmemiş = bütün satırlar: tahsilatlar")).toMatchObject({ gecti: true, beklenen: 15, bulunan: 15 });
    expect(ad("Bağlı + eşleşmemiş = bütün satırlar: masraflar")?.gecti).toBe(true);
  });
  it("the sums per year and currency are the same in the tables, the records and the index including the eşleşmemiş document", () => {
    expect(ad("Tahsilat toplamı: tablo = kayıt = müvekkil özetleri")).toMatchObject({ gecti: true });
    expect(ad("Masraf toplamı: tablo = kayıt = müvekkil özetleri")).toMatchObject({ gecti: true });
  });
  it("what is listed or eşleşmemiş is shown and counted but closes nothing", () => {
    expect(ad("Dosyasız kayıt: notlar")).toMatchObject({ gecti: false, tur: "bilgi" });
    expect(ad("Eşleşmemiş dosya (müvekkili belli olmayan)")).toMatchObject({ gecti: false, tur: "bilgi", bulunan: 1 });
    expect(s.rapor.denetimler.filter((x) => !x.gecti && x.tur === "engel")).toEqual([]);
  });
  it("a deliberately broken sum fails the check, names the year and blocks", () => {
    const bozuk = JSON.parse(JSON.stringify(s.koleksiyonlar)) as typeof s.koleksiyonlar;
    const x = bozuk.tahsilatlar?.find((r) => r.id === "T-0001");
    if (x) x.net = 123;
    const d = denetimleriKos(girdi(HEPSI), bozuk, muvekkilEndeksi(bozuk), []);
    const sum = d.find((y) => y.ad === "Tahsilat toplamı: tablo = kayıt = müvekkil özetleri");
    expect(sum).toMatchObject({ gecti: false });
    expect(sum?.tur).toBe("engel");
    expect(sum?.ayrinti).toMatch(/2026/);
  });
  it("a link to a müvekkil that does not exist blocks", () => {
    const k = kos([MUV, tablo("dosya", "DAVALAR", TUR.dava, [{ "KCD NO": "D-0001", "MÜVEKKİL NO": "M-0099" }])]);
    expect(k.rapor.denetimler.find((x) => x.ad === "Var olmayan müvekkile bağlantı yok")).toMatchObject({ gecti: false, bulunan: 1 });
  });
  it("Müvekkile bağlı N / N counts, with the eşleşmemiş apart", () => {
    expect(s.rapor.baglanti.tahsilatlar).toEqual({ bagli: 6, toplam: 15, eslesmemis: 9 });
  });
});
