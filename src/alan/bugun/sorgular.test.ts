import { describe, expect, it } from "vitest";
import { rehberKur } from "../kisi/rehber";
import { benimMi, eskiKayitlar, gelenKutusu, ikiHafta, type BugunVeri, type Parametre } from "./sorgular";

const an = (iso: string) => new Date(new Date(`${iso}:00Z`).getTime() - 3 * 3_600_000);
const BOS: BugunVeri = { kim: "AY", ad: "Ayşe", dosyalar: [], durusmalar: [], sureler: [], gorevler: [], muvekkiller: [], etkinlikler: [], sonGiden: {}, bildirimGerekmiyor: {}, bekleyenler: [], sorunlar: [], pasifler: [] };
const D0118 = { kayitNo: "D-0118", tur: "dava", sorumlu: "AY", durum: "Derdest", muvekkilNo: "M-0007", mahkeme: "İst. 3. Asliye Hukuk", konu: "" };
const M0007 = { kayitNo: "M-0007", ad: "Kurgu Ltd", aktif: true, farkli: [] };
const veri = (p: Partial<BugunVeri> = {}): BugunVeri => ({ ...BOS, dosyalar: [D0118], muvekkiller: [M0007], ...p });
const P = (simdi: string, p: Partial<Parametre> = {}): Parametre => ({ simdi: an(simdi), filtre: "herkes", ...p });
const sure = (no: string, guvenli: string, p: object = {}) => ({ kayitNo: no, baslik: "Süre", dosya: "D-0118", sonGun: guvenli, guvenli, durum: "Onaylandı", sorumlu: "AY", sureKaynagi: "uygulama", kim: "AY", neZaman: "", ...p });
const durusma = (no: string, tarih: string, saat: string, sonuclu = false) => ({ kayitNo: no, dosya: "D-0118", tarih, saat, mahkeme: "İst. 3. Asliye Hukuk", sonuclu });
const gorev = (no: string, son: string, p: object = {}) => ({ kayitNo: no, is: `Görev ${no}`, son, saat: "", dosya: "D-0118", durum: "Açık", sorumlu: "AY", tur: "", ...p });

describe("benimMi", () => {
  it("the record's person, its dosya's person, or nobody", () => {
    expect(benimMi("AY", "SK", "AY")).toBe(true);
    expect(benimMi("", "AY", "AY")).toBe(true);
    expect(benimMi("", "", "AY")).toBe(true);
    expect(benimMi("SK", "SK", "AY")).toBe(false);
  });
  it("every spelling of one lawyer is the same person (initials, first name, full name, e-mail, capitals)", () => {
    const rehber = rehberKur([{ kisa: "AD", gelir: "Asena", ad: "Asena Doğan Kalkal", eposta: "asena@kcd.example" }, { kisa: "SK", ad: "Selim Kaya" }]);
    for (const yazim of ["AD", "Asena", "Asena Doğan Kalkal", "ASENA DOĞAN KALKAL", "asena@kcd.example", "ADK"]) {
      expect(benimMi(yazim, "SK", "AD", rehber), yazim).toBe(true);
      expect(benimMi("", yazim, "AD", rehber), yazim).toBe(true);
    }
    expect(benimMi("Selim Kaya", "SK", "AD", rehber)).toBe(false);
  });
});

describe("ikiHafta: a row always has a title", () => {
  it("2.20: a görev or süre without a title, and a typed note row (`hesap|…`, `borclu-odeme|…`) that reached the list, are never rows", () => {
    const v = veri({
      gorevler: [gorev("G1", "2026-11-25"), gorev("G2", "2026-11-25", { is: "" }), gorev("G3", "2026-11-25", { is: "   " }), gorev("G4", "2026-11-25", { is: 'hesap|[{"tablo":"kidem-tavani"}]' }), gorev("G5", "2026-11-25", { is: 'borclu-odeme|{"gun":"2026-11-20"}' })],
      sureler: [sure("S1", "2026-11-26", { baslik: "" }), sure("S2", "2026-11-26")],
    });
    const satirlar = ikiHafta(v, P("2026-11-23T10:00")).gunler.flatMap((g) => g.satirlar);
    expect(satirlar.map((x) => x.kayitNo).sort()).toEqual(["G1", "S2"]);
    expect(satirlar.every((x) => x.baslik.trim() !== "")).toBe(true);
  });
});

describe("gelenKutusu", () => {
  it("a hearing past its time with no result is an item; one not yet past is not", () => {
    const v = veri({ durusmalar: [durusma("E-0501-k2", "2026-11-20", "14:00"), durusma("E2", "2026-11-23", "10:30")], sureler: [sure("S9", "2026-12-30")], gorevler: [gorev("G1", "2026-12-01")] });
    const k = gelenKutusu(v, P("2026-11-23T10:00"));
    expect(k[0]).toMatchObject({ id: "sonuc:E-0501-k2", tur: "sonuc", sinif: "isim", baslik: "Duruşma sonucu girilmedi", alt: "20.11.2026 14:00 · İstanbul 3. Asliye Hukuk", dosya: "D-0118" });
    expect(k.some((x) => x.id === "sonuc:E2")).toBe(false);
  });
  it("a süre 3 days away or less asks to be looked at", () => {
    const v = veri({ sureler: [sure("S1", "2026-11-25")], gorevler: [gorev("G1", "2026-12-01")], durusmalar: [durusma("E3", "2026-12-05", "10:00")] });
    expect(gelenKutusu(v, P("2026-11-23T10:00")).map((k) => k.id)).toEqual(["sure-yaklasiyor:S1"]);
  });
  it("a Derdest dosya with nothing coming is 'Sıradaki işi yok'; closing the cause removes the item", () => {
    expect(gelenKutusu(veri(), P("2026-11-23T10:00")).map((k) => k.id)).toEqual(["siradaki-yok:D-0118"]);
    expect(gelenKutusu(veri({ gorevler: [gorev("G1", "2026-12-01")] }), P("2026-11-23T10:00"))).toEqual([]);
  });
  it("what the client has not been told: events after the last letter and after 'Gerek yok'", () => {
    const v = veri({ gorevler: [gorev("G1", "2026-12-01")], etkinlikler: [{ dosya: "D-0118", tarih: "2026-11-10" }, { dosya: "D-0118", tarih: "2026-11-21" }], sonGiden: { "M-0007": "2026-11-15" } });
    expect(gelenKutusu(v, P("2026-11-23T10:00")).find((k) => k.tur === "bildirilmedi")?.baslik).toBe("Müvekkile bildirilmedi: 1 gelişme");
    expect(gelenKutusu({ ...v, bildirimGerekmiyor: { "D-0118": "2026-11-22" } }, P("2026-11-23T10:00")).some((k) => k.tur === "bildirilmedi")).toBe(false);
  });
  it("işim before veri; veri items name the place and carry 'Ofis dosyasında aç'", () => {
    const v = veri({ gorevler: [gorev("G1", "2026-12-01")], sorunlar: [{ tur: "numara_iki_kez", yer: "Dosya listesi", sekme: "DAVALAR", kayitNo: "D-0001" }], durusmalar: [durusma("E1", "2026-11-20", "10:00")] });
    const k = gelenKutusu(v, P("2026-11-23T10:00"));
    expect(k.map((x) => x.sinif)).toEqual(["isim", "veri"]);
    expect(k[1]).toMatchObject({ tur: "numara-iki-kez", alt: "Dosya listesi · DAVALAR", dugmeler: [{ etiket: "Ofis dosyasında aç", git: "tablo" }] });
  });
  it("a dismissed item is left out; Benim leaves out other people's dosyalar but keeps data items", () => {
    const v = veri({ dosyalar: [{ ...D0118, sorumlu: "SK" }], gorevler: [gorev("G1", "2026-12-01", { sorumlu: "SK" })], durusmalar: [durusma("E1", "2026-11-20", "10:00")], sorunlar: [{ tur: "okunamadi", yer: "Dosya listesi", sekme: "DAVALAR", satir: 3 }] });
    expect(gelenKutusu(v, P("2026-11-23T10:00", { filtre: "benim" })).map((k) => k.tur)).toEqual(["okunamadi"]);
    expect(gelenKutusu(v, P("2026-11-23T10:00", { gorulen: new Set(["sonuc:E1"]) })).map((k) => k.tur)).toEqual(["okunamadi"]);
  });
  it("a conflict waits in the inbox with both buttons; a stuck one can be given up", () => {
    const v = veri({ gorevler: [gorev("G1", "2026-12-01")], bekleyenler: [{ id: "k1", kayitNo: "D-0118", alan: "durum", durum: "cakisma" }, { id: "k2", kayitNo: "D-0118", alan: "esas", durum: "takildi" }] });
    const k = gelenKutusu(v, P("2026-11-23T10:00"));
    expect(k.map((x) => x.tur)).toEqual(["tablo-degisti", "bekleyen-takildi"]);
    expect(k[0]?.dugmeler.map((d) => d.etiket)).toEqual(["Benimkini yaz", "Kayıttakini koru"]);
  });
  it("two active clients with the same name that do not list each other, and a vanished row", () => {
    const v = veri({ gorevler: [gorev("G1", "2026-12-01")], muvekkiller: [M0007, { kayitNo: "M-0011", ad: "Ayşe Kaya", aktif: true, farkli: [] }, { kayitNo: "M-0012", ad: "ayşe kaya", aktif: true, farkli: [] }], pasifler: [{ kayitNo: "D-0140", tur: "dosya" }] });
    expect(gelenKutusu(v, P("2026-11-23T10:00")).map((x) => x.tur)).toEqual(["satir-silindi", "ayni-muvekkil"]);
    const isaretli = veri({ gorevler: [gorev("G1", "2026-12-01")], muvekkiller: [M0007, { kayitNo: "M-0011", ad: "Ayşe Kaya", aktif: true, farkli: ["M-0012"] }, { kayitNo: "M-0012", ad: "Ayşe Kaya", aktif: true, farkli: [] }] });
    expect(gelenKutusu(isaretli, P("2026-11-23T10:00")).some((x) => x.tur === "ayni-muvekkil")).toBe(false);
  });
  it("a dosya whose client is not in the list", () => {
    const v = veri({ gorevler: [gorev("G1", "2026-12-01")], muvekkiller: [] });
    expect(gelenKutusu(v, P("2026-11-23T10:00")).map((x) => x.id)).toEqual(["muvekkil-yok:D-0118"]);
  });
});


describe("ikiHafta", () => {
  const S = "2026-11-23T10:00";
  it("15 days from today; rows land on their day, labelled Bugün and Yarın", () => {
    const v = veri({ durusmalar: [durusma("E1", "2026-11-23", "09:30"), durusma("E2", "2026-12-07", "10:00"), durusma("E3", "2026-12-08", "10:00")], gorevler: [gorev("G1", "2026-11-24")] });
    const r = ikiHafta(v, P(S));
    expect(r.gunler).toHaveLength(15);
    expect(r.gunler[0]).toMatchObject({ gun: "2026-11-23", etiket: "Bugün" });
    expect(r.gunler[1]).toMatchObject({ gun: "2026-11-24", etiket: "Yarın" });
    expect(r.gunler[2]?.etiket).toBe("");
    expect(r.gunler[14]?.gun).toBe("2026-12-07");
    expect(r.gunler[0]?.satirlar.map((x) => x.kayitNo)).toEqual(["E1"]);
    expect(r.gunler[1]?.satirlar.map((x) => x.kayitNo)).toEqual(["G1"]);
    expect(r.gunler[14]?.satirlar.map((x) => x.kayitNo)).toEqual(["E2"]);
  });
  it("a hearing says court, müvekkil and dosya; an arabuluculuk dosya and a meeting görev get their kinds", () => {
    const v = veri({ dosyalar: [D0118, { ...D0118, kayitNo: "D-0132", tur: "arabuluculuk" }], durusmalar: [durusma("E1", "2026-11-23", "09:30")], gorevler: [gorev("G1", "2026-11-23", { tur: "Toplantı", saat: "11:00", dosya: "D-0132" }), gorev("G2", "2026-11-23", { tur: "Toplantı", saat: "12:00" })] });
    const s = ikiHafta(v, P(S)).gunler[0]?.satirlar ?? [];
    expect(s[0]).toMatchObject({ tur: "durusma", baslik: "İstanbul 3. Asliye Hukuk", alt: "Kurgu", dosya: "D-0118", sorumlu: "AY", sonucGirilmeli: true });
    expect(s.map((x) => x.tur)).toEqual(["durusma", "arabuluculuk", "toplanti"]);
  });
  it("inside a day: rows with an hour by hour, then süre, then görev", () => {
    const v = veri({ gorevler: [gorev("G1", "2026-11-23"), gorev("G2", "2026-11-23", { tur: "Toplantı", saat: "15:00" })], sureler: [sure("S1", "2026-11-23")], durusmalar: [durusma("E1", "2026-11-23", "09:30")] });
    expect(ikiHafta(v, P(S)).gunler[0]?.satirlar.map((x) => x.kayitNo)).toEqual(["E1", "G2", "S1", "G1"]);
  });
  it("a süre sits on its safe day and names the last day when it differs; urgency 3 and 7 days", () => {
    const v = veri({ sureler: [sure("S1", "2026-11-26", { sonGun: "2026-11-28" }), sure("S2", "2026-11-30"), sure("S3", "2026-12-05")] });
    const r = ikiHafta(v, P(S));
    expect(r.gunler[3]?.satirlar[0]).toMatchObject({ kayitNo: "S1", acil: "kirmizi", alt: "Son gün 28.11 · Kurgu", sonGun: "2026-11-28" });
    expect(r.gunler[7]?.satirlar[0]).toMatchObject({ kayitNo: "S2", acil: "sari" });
    expect(r.gunler[12]?.satirlar[0]).toMatchObject({ kayitNo: "S3", acil: "" });
  });
  it("a süre with no safe day falls back to its last day", () => {
    const v = veri({ sureler: [sure("S1", "", { sonGun: "2026-11-25" })] });
    expect(ikiHafta(v, P(S)).gunler[2]?.satirlar[0]?.kayitNo).toBe("S1");
  });
  it("closed süre and görev are absent", () => {
    const v = veri({ sureler: [sure("S1", "2026-11-24", { durum: "Tamamlandı" })], gorevler: [gorev("G1", "2026-11-24", { durum: "Tamamlandı" })] });
    const r = ikiHafta(v, P(S));
    expect(r.gunler[1]?.satirlar).toEqual([]);
    expect(r.sayilar).toMatchObject({ sure14: 0, geciken: 0 });
  });
  it("overdue süre and görev go to geciken, most overdue first, with days late", () => {
    const v = veri({ sureler: [sure("S1", "2026-11-21")], gorevler: [gorev("G1", "2026-11-18"), gorev("G2", "2026-11-22", { tur: "Toplantı" })] });
    const r = ikiHafta(v, P(S));
    expect(r.geciken.map((x) => [x.kayitNo, x.acil, x.alt])).toEqual([["G1", "kirmizi", "5 gün gecikti · Kurgu"], ["S1", "kirmizi", "2 gün gecikti · Kurgu"]]);
    expect(r.sayilar.geciken).toBe(2);
  });
  it("a row names the parties as they are read, the subject, the esas and the dosya; capitals in the sheet do not reach the page", () => {
    const dosya = { ...D0118, muvekkilNo: "M-0009", konu: "Alacak (işçi–işveren)", esas: "2025/385", karsi: "ÖZER MEHMET" };
    const v = veri({ dosyalar: [dosya], muvekkiller: [{ ...M0007, kayitNo: "M-0009", ad: "AHMET KOCABAŞ; MEHMET YILMAZ" }], durusmalar: [{ ...durusma("E1", "2026-11-23", "09:30"), mahkeme: "İSTANBUL 23. İŞ MAHKEMESİ" }] });
    const s = ikiHafta(v, P(S)).gunler[0]?.satirlar[0];
    expect(s?.baslik).toBe("İstanbul 23. İş Mahkemesi");
    expect(s?.alt).toBe("Kocabaş ve diğ. (2) – Özer Mehmet · Alacak (işçi–işveren) · 2025/385 E.");
  });
  it("an overdue görev about a hearing that has passed goes to gozdenGecir, not to the red block; a süre never does", () => {
    const v = veri({
      durusmalar: [durusma("E1", "2026-11-17", "11:15")],
      gorevler: [gorev("G1", "2026-11-17"), gorev("G2", "2026-11-18", { is: "18.11.2026 09:25 duruşmasına katılım", dosya: "D-9999" }), gorev("G3", "2026-11-19")],
      sureler: [sure("S1", "2026-11-17")],
    });
    const r = ikiHafta(v, P(S));
    expect(r.gozdenGecir.map((x) => x.kayitNo)).toEqual(["G1", "G2"]);
    expect(r.geciken.map((x) => x.kayitNo)).toEqual(["S1", "G3"]);
    expect(r.sayilar.geciken).toBe(4);
  });
  it("Benim keeps my dosyalar; Herkes shows the person in charge", () => {
    const v = veri({ dosyalar: [D0118, { ...D0118, kayitNo: "D-0200", sorumlu: "SK" }], gorevler: [gorev("G1", "2026-11-23"), gorev("G2", "2026-11-23", { dosya: "D-0200", sorumlu: "" })] });
    expect(ikiHafta(v, P(S, { filtre: "benim" })).gunler[0]?.satirlar.map((x) => x.kayitNo)).toEqual(["G1"]);
    const hepsi = ikiHafta(v, P(S)).gunler[0]?.satirlar ?? [];
    expect(hepsi.map((x) => x.sorumlu)).toEqual(["AY", "SK"]);
  });
  it("counts: today, until Sunday, süre in 14 days, overdue; Monday 23.11 has Sunday on the 29th", () => {
    const v = veri({ durusmalar: [durusma("E1", "2026-11-23", "09:30"), durusma("E2", "2026-11-29", "09:30"), durusma("E3", "2026-11-30", "09:30")], sureler: [sure("S1", "2026-12-07"), sure("S2", "2026-12-08"), sure("S3", "2026-11-20")] });
    expect(ikiHafta(v, P(S)).sayilar).toEqual({ bugun: 1, buHafta: 2, sure14: 1, geciken: 1 });
  });
  it("old-hearing and data counts equal what the inbox gives", () => {
    const v = veri({ durusmalar: [durusma("E1", "2026-11-20", "09:30"), durusma("E2", "2026-11-19", "09:30", true)], sorunlar: [{ tur: "numara_yok", yer: "x", sekme: "DAVALAR", satir: 4 }], muvekkiller: [] });
    const r = ikiHafta(v, P(S));
    const kutu = gelenKutusu(v, P(S));
    expect(r.eskiDurusma).toBe(kutu.filter((k) => k.tur === "sonuc").length);
    expect(r.eskiDurusma).toBe(1);
    expect(r.veriBulgu).toBe(kutu.filter((k) => k.sinif === "veri").length);
    expect(r.veriBulgu).toBe(2);
  });
});

describe("temiz başlangıç: missing-information nags count only records dated on or after the start date", () => {
  const BAS = "2026-11-20";
  const eski = durusma("E-eski", "2026-11-19", "10:00");
  const yeni = durusma("E-yeni", "2026-11-20", "10:00");
  const nowP = (p: Partial<Parametre> = {}) => P("2026-11-23T10:00", { baslangic: BAS, ...p });

  it("an old hearing without a result is not nagged about; the one on the start day is", () => {
    const v = veri({ durusmalar: [eski, yeni], gorevler: [gorev("G1", "2026-12-01")] });
    expect(gelenKutusu(v, nowP()).filter((k) => k.tur === "sonuc").map((k) => k.id)).toEqual(["sonuc:E-yeni"]);
    expect(ikiHafta(v, nowP()).eskiDurusma).toBe(1);
    // with no start date set the old behaviour holds (every hearing counts)
    expect(ikiHafta(v, P("2026-11-23T10:00")).eskiDurusma).toBe(2);
  });
  it("the row's own 'Sonucu gir' flag follows the same rule", () => {
    const v = veri({ durusmalar: [{ ...yeni, tarih: "2026-11-23", saat: "09:00" }, { ...eski, tarih: "2026-11-23", saat: "09:00", kayitNo: "E-b" }] });
    expect(ikiHafta(v, nowP()).gunler[0]?.satirlar.map((s) => s.sonucGirilmeli)).toEqual([true, true]);
  });
  it("data findings: a finding with no date is old, one whose dosya opened on or after the start counts", () => {
    const v = veri({
      dosyalar: [{ ...D0118, acilis: "2026-11-21" }, { ...D0118, kayitNo: "D-0001", acilis: "2020-01-01" }],
      gorevler: [gorev("G1", "2026-12-01")],
      sorunlar: [
        { tur: "numara_yok", yer: "Dosya listesi", sekme: "DAVALAR", satir: 4 },
        { tur: "numara_iki_kez", yer: "Dosya listesi", sekme: "DAVALAR", kayitNo: "D-0118" },
        { tur: "numara_iki_kez", yer: "Dosya listesi", sekme: "DAVALAR", kayitNo: "D-0001" },
      ],
    });
    expect(ikiHafta(v, nowP()).veriBulgu).toBe(1);
    expect(ikiHafta(v, P("2026-11-23T10:00")).veriBulgu).toBe(3);
    expect(eskiKayitlar(v, nowP()).filter((k) => k.sinif === "veri")).toHaveLength(2);
  });
  it("a dosya whose müvekkil is missing counts by the dosya's opening date", () => {
    const v = veri({ dosyalar: [{ ...D0118, muvekkilNo: "M-9999", acilis: "2019-05-05" }], gorevler: [gorev("G1", "2026-12-01")] });
    expect(gelenKutusu(v, nowP()).some((k) => k.tur === "muvekkil-yok")).toBe(false);
    expect(gelenKutusu(v, P("2026-11-23T10:00")).some((k) => k.tur === "muvekkil-yok")).toBe(true);
  });
  it("deliberately left alone: deadlines, overdue work and sync problems still show whatever their date", () => {
    const v = veri({
      sureler: [sure("S1", "2026-11-24")],
      gorevler: [gorev("G1", "2026-01-10")],
      bekleyenler: [{ id: "k1", kayitNo: "D-0118", alan: "durum", durum: "cakisma" }],
      pasifler: [{ kayitNo: "D-0140", tur: "dosya" }],
    });
    const k = gelenKutusu(v, nowP()).map((x) => x.tur);
    expect(k).toEqual(expect.arrayContaining(["sure-yaklasiyor", "tablo-degisti", "satir-silindi"]));
    expect(ikiHafta(v, nowP()).geciken.map((s) => s.kayitNo)).toContain("G1");
  });
  it("eskiKayitlar lists exactly what the start date took out of the counters", () => {
    const v = veri({ durusmalar: [eski, yeni], gorevler: [gorev("G1", "2026-12-01")] });
    expect(eskiKayitlar(v, nowP()).map((k) => k.id)).toEqual(["sonuc:E-eski"]);
  });
});
