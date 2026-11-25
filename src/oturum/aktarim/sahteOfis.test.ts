import { describe, expect, it } from "vitest";
import { TUR, TUR_TANIMI } from "../../sema/tur";
import { kayitlariOku } from "../../veri/oku";
import type { Deger } from "../../cekirdek/kayit";
import { aktarimKur } from "../../alan/aktarim/kur";
import type { AktarimEkip, AktarimGirdisi, AktarimSonucu, KaynakTablo } from "../../alan/aktarim/tip";

export const GUN = "2026-11-25";

export const EKIP: AktarimEkip[] = [
  { kisa: "AY", ad: "Ayşe Örnek", gelir: "AY", rol: "Ortak", buro: "KCD", eposta: "AYSE@Ornek.test", aktif: true },
  { kisa: "GCB", ad: "Gökçe Coşkuner Bayram", rol: "Avukat", buro: "KCD", eposta: "gokce@ornek.test", aktif: true },
  { kisa: "SK", ad: "Selim Kaya", rol: "Avukat", buro: "AYH", aktif: false },
];

type Hucre = Deger | undefined;
export type SatirNesnesi = Record<string, Hucre>;

/** A tab built from rows keyed by their column headings, read the way the session reads it. */
export function tablo(dosya: string, sekme: string, tur: string, satirlar: readonly SatirNesnesi[], secenek: { baslikSatiri?: number } = {}): KaynakTablo {
  const basliklar: string[] = [];
  for (const s of satirlar) for (const k of Object.keys(s)) if (!basliklar.includes(k)) basliklar.push(k);
  const tanim = TUR_TANIMI[tur];
  if (!tanim) throw new Error(`tur yok: ${tur}`);
  const izgara: Deger[][] = [];
  const baslik = secenek.baslikSatiri ?? 1;
  for (let i = 1; i < baslik; i++) izgara.push(["not"]);
  izgara.push(basliklar);
  for (const s of satirlar) izgara.push(basliklar.map((b) => (s[b] === undefined ? "" : (s[b] as Deger))));
  const okuma = kayitlariOku(izgara, tanim.alanlar, { baslikSatiri: baslik, veriBaslangici: baslik + 1, tekil: tanim.tekil, ...(tanim.bilesik ? { bilesik: tanim.bilesik } : {}) });
  return { dosya, sekme, tur, kayitlar: okuma.kayitlar, numarasizlar: okuma.numarasizKayitlar ?? [], sorunlar: okuma.sorunlar };
}

export function girdi(tablolar: KaynakTablo[], ek: Partial<AktarimGirdisi> = {}): AktarimGirdisi {
  return {
    tablolar,
    baglanti: { burolar: [{ kod: "KCD", ad: "Örnek Hukuk Bürosu", renk: "#039be5", ana: true }, { kod: "AYH", ad: "AYH", renk: "#f4511e", ana: false }], ayarlar: {}, numaralar: {} },
    devirGunu: GUN,
    ekip: EKIP,
    ...ek,
  };
}

export function kos(tablolar: KaynakTablo[], ek: Partial<AktarimGirdisi> = {}): AktarimSonucu {
  return aktarimKur(girdi(tablolar, ek));
}

export const bul = (s: AktarimSonucu, koleksiyon: string, id: string): Record<string, unknown> | undefined => s.koleksiyonlar[koleksiyon]?.find((k) => k.id === id);

const DRIVE = "https://drive.google.com/drive/folders/1KurguKlasor0000001?usp=sharing";

/** An invented office with the awkward shapes the real one has. Every row of it is on purpose. */
export function ofis(): KaynakTablo[] {
  return [
    tablo("muvekkil", "MÜVEKKİLLER", TUR.muvekkil, [
      { "KCD NO": "M-0001", "AD / UNVAN": "KURGU LTD ŞTİ", "TÜR": "tüzel kişi", TELEFON: "0532 111 22 33", "E-POSTA": "INFO@KURGU.COM", DURUM: "AKTİF", "SORUMLU AVUKAT": "Ayşe Örnek", "KCD KLASÖRÜ": DRIVE, "DİĞER ADLAR": "Kurgu Limited; KURGU HUKUK", "FARKLI KİŞİLER": "M-0002 M-0777" },
      { "KCD NO": "M-0002", "AD / UNVAN": "numan  özbey", "TÜR": "gerçek kişi", DURUM: "Aktif" },
      { "KCD NO": "M-0003", "AD / UNVAN": "1- SERHAT YILMAZ 2- ORHAN YILMAZ", DURUM: "Aktif" },
      { "KCD NO": "", "AD / UNVAN": "Numarasız Kişi", DURUM: "Aktif" },
      { "KCD NO": "M-0005-k7z", "AD / UNVAN": "Selin Demir", DURUM: "Aktif" },
      { "KCD NO": "M-0006", "AD / UNVAN": "Çift Bir", DURUM: "Aktif" },
      { "KCD NO": "M-0006", "AD / UNVAN": "Çift İki", DURUM: "Aktif" },
    ]),
    tablo("dosya", "DAVALAR", TUR.dava, [
      { "KCD NO": "D-0001-k2", "MÜVEKKİL NO": "M-0001", DURUM: "Derdest" },
      { "KCD NO": "D-0001-k7z", "MÜVEKKİL NO": "M-0002", DURUM: "Derdest" },
      { "KCD NO": "D-0002", "MÜVEKKİL NO": "M-0001", "KARŞI TARAF": "KAÇMAZ GRUP", MAHKEME: "ISTANBUL 23 IS MAH.", "ESAS NO": "2023/1581 ESAS", DURUM: "DERDEST", "SORUMLU AVUKAT": "Gökçe Coşkuner Bayram", "DAVA TARİHİ": "17/11/2025", "TEMİNAT TUTARI": "1.250,50 TL", "DAVA KONUSU": "ALACAK (İŞÇİ İLE İŞVEREN İLİŞKİSİNDEN KAYNAKLANAN)", "BÜRO": "KCD+AYH", "ETİKETLER": "acil; vip", "DRIVE KLASÖRÜ": DRIVE, "BAĞLI DOSYA": "D-0003 D-0777", "SON GÜNCELLEME": "22.11.2026 14:05 · AY", KAYNAK: "elle" },
      { "KCD NO": "D-0003", "MÜVEKKİL": "Numan Özbey", DURUM: "Derdest", "ESAS NO": "2024 / 12 E." },
      { "KCD NO": "D-0004", "MÜVEKKİL NO": "M-0099", DURUM: "Derdest" },
      { "KCD NO": "D-0005", "MÜVEKKİL": "Bilinmeyen Kişi", DURUM: "belirsiz" },
    ]),
    tablo("dosya", "İCRA", TUR.icra, [{ "KCD NO": "D-0006", "MÜVEKKİL NO": "M-0001", "İCRA DAİRESİ": "ANKARA 5. İCRA DAİRESİ", DURUM: "Derdest", "BAĞLI DAVA": "D-0002" }]),
    tablo("dosya", "SORUŞTURMA", TUR.sorusturma, [{ "KCD NO": "D-0007", "MÜVEKKİL NO": "M-0002", DURUM: "Derdest", "AŞAMA": "kyok", CMK: "Evet" }]),
    tablo("durusma", "DURUŞMALAR", TUR.durusma, [
      { "KCD NO": "E-0001", "TARİH": "20.11.2026", SAAT: "10:00", MAHKEME: "İstanbul 3. Asliye Hukuk Mahkemesi", "DOSYA NO": "2023/1581", "DOSYA KCD NO": "D-0002" },
      { "KCD NO": "E-0002", "TARİH": "18.11.2026", SAAT: "9:30", "DOSYA KCD NO": "D-0002", "SONUÇ": "ertelendi" },
      { "KCD NO": "E-0003", "TARİH": "02.12.2026", SAAT: "11:00", "DOSYA KCD NO": "D-0002" },
      { "KCD NO": "E-0004", "TARİH": "01.10.2026", "DOSYA KCD NO": "D-0002" },
      { "KCD NO": "E-0005", "TARİH": "10.11.2026", "DOSYA KCD NO": "D-0555" },
    ]),
    tablo("durusma", "BİTEN 2026", TUR.biten, [{ "KCD NO": "E-0006", "TARİH": "05.05.2026", "DOSYA KCD NO": "D-0002", "SONUÇ": "Karar" }]),
    tablo("uygulama", "GÖREVLER", TUR.gorev, [
      { "KCD NO": "G-0001", DURUM: "", "SON TARİH": "20.11.2026", "GÖREV": "dilekçe hazırla", "DOSYA NO": "D-0002", SORUMLU: "Gökçe Coşkuner Bayram", ATAYAN: "ay" },
      { "KCD NO": "G-0002", DURUM: "Açık", "SON TARİH": "01.03.2026", "GÖREV": "Eski iş" },
      { "KCD NO": "G-0003", DURUM: "Tamam", "SON TARİH": "21.11.2026", "GÖREV": "Yapılmış iş" },
      { "KCD NO": "G-0004-kk", DURUM: "Açık", "SON TARİH": "26.11.2026", "GÖREV": "11.11.2026 09:35 duruşmasına katılım (Drive incelemesi — kontrol edin)" },
      { "KCD NO": "G-0005", DURUM: "Açık", "SON TARİH": "27.11.2026", "GÖREV": "Müvekkille görüşme", "TÜR": "Toplantı", SAAT: "14:00" },
      { "KCD NO": "G-0006", DURUM: "Açık", "SON TARİH": "28.11.2026", "GÖREV": "Başkası", SORUMLU: "Bilinmez Kişi" },
    ]),
    tablo("uygulama", "NOTLAR", TUR.not, [
      { "KCD NO": "N-0001", "TARİH": "20.11.2026 10:15", "KİM": "AY", KAYIT: "D-0002", NOT: "ilk  not burada" },
      { "KCD NO": "N-0002", "TARİH": "20.11.2026 10:16", "KİM": "ay", KAYIT: "M-0001", NOT: "Müvekkil notu" },
    ], { baslikSatiri: 2 }),
    tablo("uygulama", "SÜRELER", TUR.sure, [
      { "KCD NO": "E-0010", "DOSYA NO": "D-0002", "SÜRE TÜRÜ": "İstinaf", "BAŞLANGIÇ": "01.11.2026", "SON GÜN": "15.11.2026", DURUM: "Onaylandı", SORUMLU: "AY" },
      { "KCD NO": "E-0011", "DOSYA NO": "D-0002", "SÜRE TÜRÜ": "Cevap", "SON GÜN": "01.10.2026", DURUM: "Onaylandı" },
      { "KCD NO": "E-0012", "DOSYA NO": "D-0002", "SÜRE TÜRÜ": "Beyan", "SON GÜN": "20.11.2026", DURUM: "Yapıldı" },
      { "KCD NO": "E-0013", "DOSYA NO": "D-0002", "SÜRE TÜRÜ": "Temyiz", "SON GÜN": "10.12.2026", DURUM: "Onaylandı" },
      { "KCD NO": "E-0014", "DOSYA NO": "D-0002", "SÜRE TÜRÜ": "Karşı", "SON GÜN": "05.12.2026", KAYNAK: "T-0001", "KARŞI TARAF SÜRESİ": "Evet", "SÜRE KAYNAĞI": "elle" },
    ]),
    tablo("uygulama", "TEBLİGAT", TUR.tebligat, [{ "KCD NO": "T-0001", "DOSYA NO": "D-0002", "TEBLİĞ TARİHİ": "01.11.2026", KONU: "Karar tebliği", KAYNAK: "UETS", DURUM: "onaylandı", "SÜRE KAYIT NO": "E-0010" }]),
    tablo("uygulama", "ÖZET", TUR.ozet, [{ "KCD NO": "OZ-D-0002", "DOSYA NO": "D-0002", "ÖZET": "Dava özeti.", "DÜZENLEYEN": "Ayşe Örnek", "TARİH": "20.11.2026 10:00" }]),
    tablo("uygulama", "EMSALLER", TUR.emsal, [{ "KCD NO": "EM-0001", "DOSYA NO": "D-0002", "KÜNYE": "Yargıtay 9. HD 2020/1", "LEHE / ALEYHE": "lehe" }]),
    tablo("uygulama", "BELGE KAYITLARI", TUR.belge, [{ "KCD NO": "BK-0001", "DOSYA NO": "D-0002", AD: "Cevap dilekçesi", BELGE: "https://drive.google.com/file/d/1BelgeDosya000000001/view", DURUM: "taslak" }]),
    tablo("uygulama", "ETKİNLİK", TUR.etkinlik, [
      { "KCD NO": "H-0001", "TARİH-SAAT": "20.11.2026 10:00", "KİM": "AY", KAYIT: "D-0002", OLAY: "oluşturuldu" },
      { "KCD NO": "H-0001", "TARİH-SAAT": "20.11.2026 10:05", "KİM": "AY", KAYIT: "D-9999", OLAY: "değişti" },
    ]),
    tablo("uygulama", "YAZIŞMALAR", TUR.yazisma, [{ "KCD NO": "YZ-0001", "TARİH": "20.11.2026", "MÜVEKKİL NO": "M-0001", "DOSYA NO": "D-0002", KONU: "Bilgi" }]),
    tablo("uygulama", "HATALAR", TUR.hata, [{ "KCD NO": "HT-0001", "TARİH-SAAT": "20.11.2026 10:00", HATA: "veri.yazma" }]),
    tablo("uygulama", "SİLİNENLER", TUR.silinen, [{ "SİLİNME TARİHİ": "01.11.2026", SİLEN: "AY", NEDEN: "yanlış", "KAYNAK SEKME": "GÖREVLER", "KAYNAK SATIR": "9", "KCD NO": "G-0099" }]),
  ];
}

describe("test yardımcısı", () => {
  it("boş girdi boş sonuç verir", () => {
    const s = kos([]);
    expect(s.koleksiyonlar.burolar?.map((b) => b.id)).toEqual(["KCD", "AYH"]);
    expect(s.rapor.toplam.soru).toBe(0);
  });
});
