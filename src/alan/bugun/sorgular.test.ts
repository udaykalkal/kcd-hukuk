import { describe, expect, it } from "vitest";
import { ajanda, benimMi, bugunGorevleri, bugunSureleri, gelenKutusu, kutucuklar, selamlama, type BugunVeri, type Parametre } from "./sorgular";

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
});

describe("selamlama", () => {
  it("hearings and meetings today, and the nearest open süre in days", () => {
    const v = veri({ durusmalar: [durusma("E1", "2026-11-23", "09:30"), durusma("E2", "2026-11-23", "14:00")], dosyalar: [D0118, { ...D0118, kayitNo: "D-0132", tur: "arabuluculuk" }], gorevler: [gorev("G1", "2026-11-23", { tur: "Toplantı", dosya: "D-0132" })], sureler: [sure("S1", "2026-11-25")] });
    expect(selamlama(v, P("2026-11-23T10:00"))).toMatchObject({ ad: "Ayşe", tarihUzun: "23 Kasım 2026 Pazartesi", durusmaBugun: 2, arabuluculukBugun: 1, enYakinSure: { gun: 2 } });
  });
  it("no open süre leaves the clause out", () => {
    expect(selamlama(veri(), P("2026-11-23T10:00")).enYakinSure).toBeNull();
  });
});

describe("ajanda", () => {
  it("in time order with the now-line between the past and the coming ones", () => {
    const v = veri({ durusmalar: [durusma("E1", "2026-11-23", "09:30"), durusma("E2", "2026-11-23", "14:00")], gorevler: [gorev("G1", "2026-11-23", { tur: "Toplantı", saat: "11:00" })] });
    const a = ajanda(v, P("2026-11-23T10:00"));
    expect(a.bugun.map((s) => [s.saat, s.gecti, s.sonucGirilmeli])).toEqual([["09:30", true, true], ["11:00", false, false], ["14:00", false, false]]);
    expect(a.simdiKonum).toBe(1);
  });
  it("tomorrow is its own list; Benim keeps only my dosyalar", () => {
    const v = veri({ dosyalar: [D0118, { ...D0118, kayitNo: "D-0200", sorumlu: "SK" }], durusmalar: [durusma("E1", "2026-11-24", "10:00"), { ...durusma("E2", "2026-11-24", "11:00"), dosya: "D-0200" }] });
    expect(ajanda(v, P("2026-11-23T10:00")).yarin).toHaveLength(2);
    expect(ajanda(v, P("2026-11-23T10:00", { filtre: "benim" })).yarin).toHaveLength(1);
  });
});

describe("bugunSureleri", () => {
  it("today is red and says 0; a closed one is left out", () => {
    const v = veri({ sureler: [sure("S1", "2026-11-23"), sure("S2", "2026-11-23", { durum: "Yapıldı" })] });
    expect(bugunSureleri(v, P("2026-11-23T10:00")).map((s) => [s.kayitNo, s.kalanGun, s.ton])).toEqual([["S1", 0, "hata"]]);
  });
  it("with no safe day the last day sorts and colours it: 7 days is amber", () => {
    const v = veri({ sureler: [sure("S1", "", { sonGun: "2026-11-30" })] });
    expect(bugunSureleri(v, P("2026-11-23T10:00"))[0]).toMatchObject({ kalanGun: 7, ton: "uyari" });
  });
  it("a hand-set süre says who set it and when", () => {
    const v = veri({ sureler: [sure("S1", "2026-12-17", { sureKaynagi: "elle", kim: "SK", neZaman: "2026-11-20T10:00" })] });
    expect(bugunSureleri(v, P("2026-11-23T10:00"))[0]?.isaret).toBe("Elle belirlendi · SK · 2026-11-20");
  });
});

describe("bugunGorevleri", () => {
  it("by day, the late one marked, empty days last, meetings out", () => {
    const v = veri({ gorevler: [gorev("G3", ""), gorev("G2", "2026-11-23"), gorev("G1", "2026-11-20"), gorev("G4", "2026-11-23", { tur: "Toplantı" })] });
    const g = bugunGorevleri(v, P("2026-11-23T10:00"));
    expect(g.satirlar.map((s) => [s.kayitNo, s.gecikti])).toEqual([["G1", true], ["G2", false], ["G3", false]]);
  });
  it("the first six and a count of the rest", () => {
    const v = veri({ gorevler: Array.from({ length: 8 }, (_, i) => gorev(`G${i}`, `2026-12-0${i + 1}`)) });
    const g = bugunGorevleri(v, P("2026-11-23T10:00"));
    expect(g.satirlar).toHaveLength(6);
    expect(g.fazlasi).toBe(2);
  });
});

describe("gelenKutusu", () => {
  it("a hearing past its time with no result is an item; one not yet past is not", () => {
    const v = veri({ durusmalar: [durusma("E-0501-k2", "2026-11-20", "14:00"), durusma("E2", "2026-11-23", "10:30")], sureler: [sure("S9", "2026-12-30")], gorevler: [gorev("G1", "2026-12-01")] });
    const k = gelenKutusu(v, P("2026-11-23T10:00"));
    expect(k[0]).toMatchObject({ id: "sonuc:E-0501-k2", tur: "sonuc", sinif: "isim", baslik: "Duruşma sonucu girilmedi", alt: "20.11.2026 14:00 · İst. 3. Asliye Hukuk", dosya: "D-0118" });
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
  it("işim before veri; veri items name the place and carry 'Tabloda aç'", () => {
    const v = veri({ gorevler: [gorev("G1", "2026-12-01")], sorunlar: [{ tur: "numara_iki_kez", yer: "Dosya listesi", sekme: "DAVALAR", kayitNo: "D-0001" }], durusmalar: [durusma("E1", "2026-11-20", "10:00")] });
    const k = gelenKutusu(v, P("2026-11-23T10:00"));
    expect(k.map((x) => x.sinif)).toEqual(["isim", "veri"]);
    expect(k[1]).toMatchObject({ tur: "numara-iki-kez", alt: "Dosya listesi · DAVALAR", dugmeler: [{ etiket: "Tabloda aç", git: "tablo" }] });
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
    expect(k[0]?.dugmeler.map((d) => d.etiket)).toEqual(["Benimkini yaz", "Tablodakini koru"]);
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

describe("kutucuklar", () => {
  it("the four tiles", () => {
    const v = veri({ sureler: [sure("S1", "2026-11-25"), sure("S2", "2026-12-10"), sure("S3", "2026-12-20")], gorevler: [gorev("G1", "2026-11-23"), gorev("G2", "2026-12-05")], durusmalar: [durusma("E1", "2026-11-23", "14:00")] });
    const k = kutucuklar(v, P("2026-11-23T10:00"));
    // the rule (14 days) wins over the spec example, which counts a süre 17 days away
    expect(k.sure14).toMatchObject({ sayi: 1, alt: "en yakın 25.11.2026 · Süre", ton: "hata" });
    expect(k.gorev).toEqual({ sayi: 2, alt: "1 tanesi bugün", ton: "notr" });
    expect(k.bugun).toEqual({ sayi: 1, alt: "14:00 Duruşma · İst. 3. Asliye Hukuk", ton: "notr" });
    expect(k.kararBekleyen).toMatchObject({ sayi: 1, alt: "1 iş · 0 veri", ton: "uyari" });
  });
  it("nothing to do says so", () => {
    const k = kutucuklar(veri({ gorevler: [gorev("G1", "2026-12-20")] }), P("2026-11-23T10:00"));
    expect(k.bugun.alt).toBe("Kalan kayıt yok");
    expect(k.kararBekleyen).toEqual({ sayi: 0, alt: "0 iş · 0 veri", ton: "notr" });
  });
});
