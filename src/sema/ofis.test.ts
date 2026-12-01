import { describe, expect, it } from "vitest";
import type { AlanBaslik } from "./baslik";
import { ANLASMA_ALAN, GELIR_AY_CIFT, GELIR_AYLAR, TAHSILAT_ALAN, TAKSIT_ALAN } from "./gelir";
import { ANAHTAR_ALAN, HESAP_ALAN } from "./hesap";
import { BELGE_ALAN, EMSAL_ALAN, ETKINLIK_ALAN, GOREV_ALAN, HATA_ALAN, NOT_ALAN, OZET_ALAN, SURE_ALAN, TEBLIGAT_ALAN, YAZISMA_ALAN } from "./kayitlar";
import { ARABULUCULUK_ALAN, DAVA_ALAN, DURUSMA_ALAN, ICRA_ALAN, MUVEKKIL_ALAN, SORUSTURMA_ALAN } from "./listeler";
import { BAKIYE_ALAN, EKSTRE_ALAN, EKSTRE_SECIM_ALAN, MASRAF_DEFTER_ALAN, MUTABAKAT_ALAN } from "./masraf";
import { tabloOku } from "./oku";
import { SILINEN_ALAN } from "./silinen";

function tam(baslik: readonly string[], alanlar: readonly AlanBaslik[]) {
  const s = tabloOku(baslik, [baslik.map(() => "x")], alanlar);
  expect(s.ok).toBe(true);
  if (!s.ok) return;
  expect(s.deger.eksik).toEqual([]);
  expect(s.deger.bilinmeyen).toEqual([]);
}

function acik(baslik: readonly string[], alanlar: readonly AlanBaslik[], bilinmeyen: number[], eksik: string[] = []) {
  const s = tabloOku(baslik, [baslik.map(() => "x")], alanlar);
  expect(s.ok).toBe(true);
  if (!s.ok) return;
  expect(s.deger.eksik).toEqual(eksik);
  expect(s.deger.bilinmeyen).toEqual(bilinmeyen);
}

const SILINEN = ["SİLİNME TARİHİ", "SİLEN", "NEDEN", "KAYNAK SEKME", "KAYNAK SATIR", "KCD NO", "ÖZET"];

const DURUSMA = ["TARİH", "GÜN", "SAAT", "DAVACI", "DAVALI", "MAHKEME", "DOSYA NO", "DAVA KONUSU", "OFİS", "NOT", "SONUÇ", "KCD NO", "DOSYA KCD NO", "SON GÜNCELLEME", "KAYNAK", "SONUÇ TÜRÜ", "LEHE / ALEYHE", "DURUŞMA ŞEKLİ", "ÖNCEKİ DURUŞMA", "KATILAN", "TAKVİM KİMLİĞİ"];

describe("office heading lists", () => {
  it("reads every mapped case heading and leaves the unnamed columns unknown", () => {
    acik(["BÜRO", "DURUM", "SORUMLU AVUKAT", "DAVA TARİHİ", "DAVA YERİ", "MAHKEME", "ESAS NO", "MÜVEKKİL", "KARŞI TARAF", "DAVA KONUSU", "HANGİ AŞAMADA", "DURUŞMA TARİHİ", "BAĞLI DOSYA", "BAĞLANTILI İCRA DOSYASI", "TEMİNAT TÜRÜ", "TEMİNAT TUTARI", "NOTLAR", "SÜRELİ İŞ", "KCD NO", "MÜVEKKİL NO", "KAPANIŞ TARİHİ", "DRIVE KLASÖRÜ", "SON GÜNCELLEME", "KAYNAK", "DAVA TÜRÜ", "ÖNCEKİ DOSYA", "ETİKETLER", "KARŞI VEKİL", "ÇATIŞMA KONTROLÜ", "KAPANIŞ NEDENİ", "BİLDİRİM GEREKMİYOR", "DAVA DEĞERİ"], DAVA_ALAN, [], ["sifat"]);
    acik(["BÜRO", "DURUM", "SORUMLU AVUKAT", "TAKİP TARİHİ", "ADLİYE", "İCRA DAİRESİ", "ESAS NO", "MÜVEKKİL", "KARŞI TARAF (BORÇLU)", "TAKİP TÜRÜ", "SAFAHAT", "TAKİBİN MAHİYETİ", "TAKİPTE KESİNLEŞEN MİKTAR", "BAĞLANTILI DOSYA (MAHKEME / ESAS)", "TEMİNAT BİLGİSİ", "TEMİNAT TUTARI", "TEMİNAT SON DURUMU", "MEKTUP TESLİM TARİHİ / TESLİM ALAN", "VEKALET ÜCRETİ", "ÖDEME TARİHİ", "MÜVEKKİLE GÖNDERİLEN / TARİHİ", "NOTLAR", "SÜRELİ İŞ", "KCD NO", "MÜVEKKİL NO", "KAPANIŞ TARİHİ", "DRIVE KLASÖRÜ", "SON GÜNCELLEME", "KAYNAK", "BAĞLI DAVA", "ETİKETLER", "KARŞI VEKİL", "ÇATIŞMA KONTROLÜ", "KAPANIŞ NEDENİ", "BİLDİRİM GEREKMİYOR", "ALACAK TUTARI", "KONU"], ICRA_ALAN, [], ["sifat"]);
    acik(["BÜRO", "DURUM", "SORUMLU AVUKAT", "BAŞVURU TARİHİ", "ADLİYE", "SAVCILIK", "SORUŞTURMA NO", "MÜVEKKİL", "KARŞI TARAF", "SORUŞTURMA KONUSU", "MÜVEKKİLİN SIFATI", "CMK", "AŞAMA", "SONUÇ", "AÇIKLAMALAR", "KCD NO", "MÜVEKKİL NO", "BAĞLI DAVA", "KAPANIŞ TARİHİ", "DRIVE KLASÖRÜ", "SON GÜNCELLEME", "KAYNAK", "ETİKETLER", "KARŞI VEKİL", "ÇATIŞMA KONTROLÜ", "KAPANIŞ NEDENİ", "BİLDİRİM GEREKMİYOR"], SORUSTURMA_ALAN, []);
    acik(["BÜRO", "DURUM", "SORUMLU AVUKAT", "BAŞVURU TARİHİ", "ADLİYE", "ARABULUCULUK BÜROSU", "BÜRO NO", "MÜVEKKİL", "KARŞI TARAF", "ROL", "UYUŞMAZLIK TÜRÜ", "DAVA ŞARTI / İHTİYARİ", "BAŞVURAN", "DİĞER TARAF(LAR)", "TOPLANTI TARİHLERİ", "SONUÇ", "SON TUTANAK TARİHİ", "NOTLAR", "KCD NO", "MÜVEKKİL NO", "BAĞLI DAVA", "KAPANIŞ TARİHİ", "DRIVE KLASÖRÜ", "SON GÜNCELLEME", "KAYNAK", "ETİKETLER", "KARŞI VEKİL", "ÇATIŞMA KONTROLÜ", "KAPANIŞ NEDENİ", "BİLDİRİM GEREKMİYOR", "KONU"], ARABULUCULUK_ALAN, []);
  });

  it("reads the client's side on dava and icra files, and an old file without the column keeps working (17-K-07)", () => {
    for (const alanlar of [DAVA_ALAN, ICRA_ALAN]) {
      const tam_ = ["KCD NO", "DURUM", "MÜVEKKİLİN SIFATI"];
      const yeni = tabloOku(tam_, [["D-0001", "Derdest", "Davalı"]], alanlar);
      expect(yeni.ok && yeni.deger.satirlar).toEqual([{ kayit: "D-0001", durum: "Derdest", sifat: "Davalı" }]);
      expect(yeni.ok && yeni.deger.bilinmeyen).toEqual([]);
      const eski = tabloOku(["KCD NO", "DURUM"], [["D-0001", "Derdest"]], alanlar);
      expect(eski.ok && eski.deger.satirlar).toEqual([{ kayit: "D-0001", durum: "Derdest" }]);
      expect(eski.ok && eski.deger.eksik).toContain("sifat");
      const kisa = tabloOku(["KCD NO", "SIFAT"], [["D-0001", "Borçlu"]], alanlar);
      expect(kisa.ok && kisa.deger.satirlar).toEqual([{ kayit: "D-0001", sifat: "Borçlu" }]);
    }
  });

  it("reads the müvekkil headings, including both office folders", () => {
    acik(["KCD NO", "AD / UNVAN", "TÜR", "BÜRO", "DURUM", "SORUMLU AVUKAT", "TELEFON", "E-POSTA", "ADRES", "VERGİ NO", "DİĞER ADLAR", "KCD KLASÖRÜ", "AYH KLASÖRÜ", "DERDEST DOSYA", "TOPLAM DOSYA", "MASRAF SAYFASI", "NOTLAR", "SON GÜNCELLEME", "KAYNAK", "PASİF NEDENİ", "İLETİŞİM NOTU", "VERGİ DAİRESİ", "YETKİLİ", "FARKLI KİŞİLER"], MUVEKKIL_ALAN, [], ["buroKlasoru"]);
  });

  it("uses one hearing list for DURUŞMALAR and the BİTEN tabs", () => {
    tam(DURUSMA, DURUSMA_ALAN);
  });

  it("reads the shared archive headings", () => {
    tam(SILINEN, SILINEN_ALAN);
  });

  it("reads the masraf ledger, balances, statement and reconciliation", () => {
    tam(["KCD NO", "TARİH", "MÜVEKKİL NO", "MÜVEKKİL", "DOSYA NO", "NEVİ", "AÇIKLAMA", "GELİR", "GİDER", "ÖDEYEN", "AVUKATA ÖDENDİ", "TAHSİL EDİLECEK", "YARGILAMA GİDERİ", "BELGE DURUMU", "MAKBUZ", "SORUMLU", "DURUM", "SON GÜNCELLEME", "KAYNAK SEKME", "KAYNAK SATIR", "UYARI"], MASRAF_DEFTER_ALAN);
    tam(["MÜVEKKİL NO", "MÜVEKKİL", "AVANS", "MASRAF", "BAKİYE", "SATIR"], BAKIYE_ALAN);
    tam(["MÜVEKKİL NO", "MÜVEKKİL", "BAKİYE", "ARAMA METNİ"], EKSTRE_SECIM_ALAN);
    tam(["SATIR", "TARİH", "KCD NO", "DOSYA NO", "NEVİ", "AÇIKLAMA", "GELİR", "GİDER", "BAKİYE", "DURUM"], EKSTRE_ALAN);
    tam(["SEKME", "MÜVEKKİL NO", "ESKİ Σ GELİR", "ESKİ Σ GİDER", "ESKİ SON BAKİYE", "DEFTER Σ GELİR", "DEFTER Σ GİDER", "DEFTER BAKİYE", "FARK GELİR", "FARK GİDER", "FARK BAKİYE", "ESKİ DOLU SATIR", "DEFTER SATIR", "FARK SATIR", "İŞARETLİ SATIR", "TABLO DIŞI DOLU HÜCRE"], MUTABAKAT_ALAN);
  });

  it("reads tahsilat, anlaşma and taksit headings, and the year-grid pair", () => {
    tam(["KCD NO", "TARİH", "AY", "MÜVEKKİL", "MÜVEKKİL NO", "DOSYA NO", "AÇIKLAMA", "NET (TL)", "BRÜT (TL)", "KDV", "STOPAJ", "PARA BİRİMİ", "DÖVİZ TUTARI", "KUR", "e-SMM", "ÖDEME ŞEKLİ", "SORUMLU", "AY TABLOSU HÜCRESİ", "DURUM", "SON GÜNCELLEME", "MAKBUZ", "NOT", "ANLAŞMA NO", "TAKSİT NO", "DÖVİZ BRÜT"], TAHSILAT_ALAN);
    tam(["KCD NO", "MÜVEKKİL", "MÜVEKKİL NO", "DOSYA NO", "TÜR", "AÇIKLAMA", "TUTAR", "PARA BİRİMİ", "NET / BRÜT", "KDV", "STOPAJ", "ÖDEME PLANI", "AAÜT", "DURUM", "SORUMLU", "SON GÜNCELLEME", "NOT", "SÖZLEŞME", "SÖZLEŞME TARİHİ", "e-SMM GÜNÜ"], ANLASMA_ALAN);
    tam(["ANLAŞMA NO", "TAKSİT NO", "VADE", "TUTAR", "DURUM", "TAHSİLAT NO"], TAKSIT_ALAN);
    expect([...GELIR_AYLAR]).toEqual(["OCAK", "ŞUBAT", "MART", "NİSAN", "MAYIS", "HAZİRAN", "TEMMUZ", "AĞUSTOS", "EYLÜL", "EKİM", "KASIM", "ARALIK"]);
    expect([...GELIR_AY_CIFT]).toEqual(["MÜVEKKİL", "NET"]);
  });

  it("reads the app-record headings the screens already use", () => {
    tam(["KCD NO", "DURUM", "SON TARİH", "SAAT", "GÖREV", "DOSYA", "DOSYA NO", "MÜVEKKİL NO", "SORUMLU", "ATAYAN", "OLUŞTURMA", "TAMAMLANMA", "KAYNAK", "NOT", "AYRINTI", "SON GÜNCELLEME", "BİTİŞ", "TÜR", "BELGE"], GOREV_ALAN);
    tam(["KCD NO", "TARİH", "KİM", "KAYIT", "KAYIT ADI", "NOT", "TÜR", "AYRINTI", "SON GÜNCELLEME"], NOT_ALAN);
    tam(["KCD NO", "DOSYA NO", "DOSYA", "SÜRE TÜRÜ", "BAŞLANGIÇ", "SON GÜN", "GÜVENLİ SON GÜN", "DAYANAK", "DURUM", "SORUMLU", "ONAYLAYAN", "ONAY TARİHİ", "KAYNAK", "AYRINTI", "SON GÜNCELLEME", "KURAL", "KARŞI TARAF SÜRESİ", "SÜRE KAYNAĞI", "KİM", "NE ZAMAN", "NEDEN", "UYAP'A VERİLDİ", "TAMAMLAYAN", "TAMAMLANMA"], SURE_ALAN);
    tam(["KCD NO", "DOSYA NO", "DOSYA", "TEBLİĞ TARİHİ", "KONU", "KAYNAK", "BELGE", "SÜRE KAYIT NO", "DURUM", "AYRINTI", "SON GÜNCELLEME", "EVRAKTAN KONTROL"], TEBLIGAT_ALAN);
    tam(["KCD NO", "TARİH-SAAT", "KİM", "CİHAZ", "KAYIT", "OLAY"], ETKINLIK_ALAN);
    tam(["KCD NO", "DOSYA NO", "AD", "TÜR", "BELGE", "DURUM", "GÖNDERİM TARİHİ", "KANAL", "KİM", "NE ZAMAN", "SON GÜNCELLEME"], BELGE_ALAN);
    tam(["KCD NO", "TARİH", "YÖN", "MÜVEKKİL NO", "DOSYA NO", "KANAL", "KONU", "KİM", "SON GÜNCELLEME"], YAZISMA_ALAN);
    tam(["KCD NO", "DOSYA NO", "DOSYA", "ÖZET", "DÜZENLEYEN", "TARİH", "AYRINTI", "SON GÜNCELLEME"], OZET_ALAN);
    tam(["KCD NO", "DOSYA NO", "KÜNYE", "BAĞLANTI", "LEHE / ALEYHE", "NOT", "SON GÜNCELLEME"], EMSAL_ALAN);
    tam(["KCD NO", "TARİH-SAAT", "CİHAZ", "SÜRÜM", "YER", "HATA"], HATA_ALAN);
  });

  it("reads the account headings and does not treat them as a cache grid", () => {
    tam(["E-POSTA", "AD", "ŞİFRE"], HESAP_ALAN);
    tam(["E-POSTA", "SAĞLAYICI", "HAT", "ANAHTAR"], ANAHTAR_ALAN);
  });
});
