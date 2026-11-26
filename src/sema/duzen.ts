import { baslikNorm } from "../cekirdek/metin";

/**
 * The numbered format steps (docs/sozlesme/genel.md §10.3). Data only: the engine in `veri/duzen.ts` reads this table.
 * A step is recognised by its effect and recorded per file as `<id>@<tab role>`. Steps never delete anything.
 */
export type DuzenDosya = "muvekkil" | "dosya" | "durusma" | "uygulama" | "gelir" | "baglanti";
export type SutunBicimi = "metin" | "tarih" | "para" | "sayi" | "tarihSaat";

interface Ortak {
  no: number;
  id: string;
  dosya: DuzenDosya;
  /** Tab kinds the step covers (folded kind words); `BITEN` covers every year tab. */
  sekmeler: readonly string[];
  /** The step is part of a decision still waiting for the owner or the Phase 0 probe: shown, never applied by the run. */
  kosullu?: "probe" | "onay";
}

export type DuzenAdim =
  | (Ortak & {
      tur: "sutunEkle";
      baslik: string;
      /** Where the heading sits: far right (`sag`) or right of another heading. The live office is always written far right until 1.0 is retired (KARARLAR Y-44). */
      yer: "sag" | { sagindaki: string };
      bicim: SutunBicimi;
      takma?: readonly string[];
      liste?: readonly string[] | "ekip";
      /** A dropdown on a `program` column is strict; every other dropdown only warns. */
      sert?: boolean;
    })
  | (Ortak & { tur: "sekmeEkle"; sekmeAd: string; basliklar: readonly string[] })
  | (Ortak & { tur: "dogrulamaKur"; baslik: string; liste: readonly string[] })
  | (Ortak & { tur: "korumaKur"; basliklar: readonly string[] })
  | (Ortak & { tur: "gizliKimlik" })
  | (Ortak & { tur: "geriDoldur"; kural: "sonucTuru"; hedef: string; kaynak: string })
  | (Ortak & { tur: "bicim" });

const DOSYA = ["DAVALAR", "ICRA", "SORUSTURMA", "ARABULUCULUK"] as const;
const DURUSMA = ["DURUSMALAR", "BITEN"] as const;
const KAYIT = ["GOREVLER", "NOTLAR", "SURELER", "TEBLIGAT", "OZET", "ETKINLIK", "EMSALLER", "BELGE_KAYITLARI", "YAZISMALAR", "HATALAR"] as const;
const GELIR = ["TAHSILAT", "ANLASMA"] as const;
const BURO_NO = "<büro> NO";

const s = (no: number, id: string, dosya: DuzenDosya, sekmeler: readonly string[], baslik: string, bicim: SutunBicimi, yer: "sag" | { sagindaki: string } = "sag", ek: { takma?: readonly string[]; liste?: readonly string[] | "ekip"; sert?: boolean; kosullu?: "onay" } = {}): DuzenAdim => ({ no, id, dosya, sekmeler, tur: "sutunEkle", baslik, yer, bicim, ...ek });
const p = (no: number, id: string, dosya: DuzenDosya, sekmeler: readonly string[], tur: "gizliKimlik" | "bicim"): DuzenAdim => ({ no, id, dosya, sekmeler, tur, ...(tur === "gizliKimlik" ? { kosullu: "probe" as const } : {}) });
const k = (no: number, id: string, dosya: DuzenDosya, sekmeler: readonly string[], basliklar: readonly string[]): DuzenAdim => ({ no, id, dosya, sekmeler, tur: "korumaKur", basliklar });
const t = (no: number, id: string, dosya: DuzenDosya, sekmeler: readonly string[], sekmeAd: string, basliklar: readonly string[]): DuzenAdim => ({ no, id, dosya, sekmeler, tur: "sekmeEkle", sekmeAd, basliklar });

export const DUZEN_ADIMLARI: readonly DuzenAdim[] = [
  p(1, "muvekkil.gizliKimlik", "muvekkil", ["MUVEKKILLER"], "gizliKimlik"),
  s(2, "muvekkil.pasifNedeni", "muvekkil", ["MUVEKKILLER"], "PASİF NEDENİ", "metin", { sagindaki: "DURUM" }),
  s(3, "muvekkil.iletisimNotu", "muvekkil", ["MUVEKKILLER"], "İLETİŞİM NOTU", "metin"),
  s(4, "muvekkil.vergiNo", "muvekkil", ["MUVEKKILLER"], "VERGİ NO", "metin"),
  s(5, "muvekkil.vergiDairesi", "muvekkil", ["MUVEKKILLER"], "VERGİ DAİRESİ", "metin", { sagindaki: "VERGİ NO" }),
  s(6, "muvekkil.yetkili", "muvekkil", ["MUVEKKILLER"], "YETKİLİ", "metin"),
  s(7, "muvekkil.kaynak", "muvekkil", ["MUVEKKILLER"], "KAYNAK", "metin"),
  s(8, "muvekkil.farkliKisiler", "muvekkil", ["MUVEKKILLER"], "FARKLI KİŞİLER", "metin"),
  k(9, "muvekkil.koruma", "muvekkil", ["MUVEKKILLER"], [BURO_NO, "SON GÜNCELLEME", "KAYNAK"]),
  p(10, "muvekkil.baslikSabit", "muvekkil", ["MUVEKKILLER"], "bicim"),
  p(11, "dosya.gizliKimlik", "dosya", DOSYA, "gizliKimlik"),
  s(12, "dosya.etiketler", "dosya", DOSYA, "ETİKETLER", "metin"),
  s(13, "dosya.karsiVekil", "dosya", DOSYA, "KARŞI VEKİL", "metin", { sagindaki: "KARŞI TARAF" }), // the İCRA anchor is `KARŞI TARAF (BORÇLU)`; the column goes far right anyway
  s(14, "dosya.catisma", "dosya", DOSYA, "ÇATIŞMA KONTROLÜ", "metin"),
  s(15, "dosya.kapanisNedeni", "dosya", DOSYA, "KAPANIŞ NEDENİ", "metin", { sagindaki: "KAPANIŞ TARİHİ" }),
  s(16, "dosya.bildirimGerekmiyor", "dosya", DOSYA, "BİLDİRİM GEREKMİYOR", "tarih"),
  s(17, "dosya.alacak", "dosya", ["ICRA"], "ALACAK TUTARI", "para"),
  s(18, "dosya.davaDegeri", "dosya", ["DAVALAR"], "DAVA DEĞERİ", "para"),
  s(19, "dosya.konuIcra", "dosya", ["ICRA"], "KONU", "metin"),
  s(20, "dosya.konuArab", "dosya", ["ARABULUCULUK"], "KONU", "metin"),
  s(21, "dosya.kaynak", "dosya", DOSYA, "KAYNAK", "metin"),
  { no: 22, id: "dosya.durumListe", dosya: "dosya", sekmeler: DOSYA, tur: "dogrulamaKur", baslik: "DURUM", liste: ["Derdest", "İstinaf", "Yargıtay", "Karara çıktı", "Kapandı"] },
  k(23, "dosya.koruma", "dosya", DOSYA, [BURO_NO, "SON GÜNCELLEME", "KAYNAK"]),
  p(24, "dosya.baslikSabit", "dosya", DOSYA, "bicim"),
  p(25, "durusma.gizliKimlik", "durusma", DURUSMA, "gizliKimlik"),
  s(26, "durusma.sonucTuru", "durusma", DURUSMA, "SONUÇ TÜRÜ", "metin", "sag", { liste: ["Ertelendi", "Ara karar", "Karar", "Yapılamadı", "İptal", "Bilirkişi", "Tanık", "Keşif", "Diğer"] }),
  s(27, "durusma.lehe", "durusma", DURUSMA, "LEHE / ALEYHE", "metin", "sag", { takma: ["LEHE ALEYHE"], liste: ["Lehe", "Kısmen", "Aleyhe"] }),
  s(28, "durusma.sekil", "durusma", DURUSMA, "DURUŞMA ŞEKLİ", "metin", "sag", { liste: ["Fiziki", "e-Duruşma"] }),
  s(29, "durusma.onceki", "durusma", DURUSMA, "ÖNCEKİ DURUŞMA", "metin"),
  s(30, "durusma.katilan", "durusma", DURUSMA, "KATILAN", "metin", "sag", { liste: "ekip" }),
  s(31, "durusma.takvimKimligi", "durusma", DURUSMA, "TAKVİM KİMLİĞİ", "metin"),
  { no: 32, id: "durusma.sonucTuruDoldur", dosya: "durusma", sekmeler: DURUSMA, tur: "geriDoldur", kural: "sonucTuru", hedef: "SONUÇ TÜRÜ", kaynak: "SONUÇ" },
  k(33, "durusma.koruma", "durusma", DURUSMA, [BURO_NO, "SON GÜNCELLEME", "KAYNAK", "TAKVİM KİMLİĞİ"]),
  p(34, "durusma.baslikSabit", "durusma", DURUSMA, "bicim"),
  p(35, "kayitlar.gizliKimlik", "uygulama", KAYIT, "gizliKimlik"),
  s(36, "kayitlar.sureKural", "uygulama", ["SURELER"], "KURAL", "metin"),
  s(37, "kayitlar.sureKarsi", "uygulama", ["SURELER"], "KARŞI TARAF SÜRESİ", "metin"), // Y-10: settled, no longer waiting
  s(38, "kayitlar.sureKaynak", "uygulama", ["SURELER"], "SÜRE KAYNAĞI", "metin", "sag", { liste: ["uygulama", "elle"], sert: true }),
  s(39, "kayitlar.sureKim", "uygulama", ["SURELER"], "KİM", "metin"),
  s(40, "kayitlar.sureNeZaman", "uygulama", ["SURELER"], "NE ZAMAN", "tarihSaat"),
  s(41, "kayitlar.sureNeden", "uygulama", ["SURELER"], "NEDEN", "metin"),
  s(43, "kayitlar.sureUyap", "uygulama", ["SURELER"], "UYAP'A VERİLDİ", "metin"),
  s(44, "kayitlar.sureTamamlayan", "uygulama", ["SURELER"], "TAMAMLAYAN", "metin"),
  s(45, "kayitlar.sureTamamlanma", "uygulama", ["SURELER"], "TAMAMLANMA", "tarih"),
  s(46, "kayitlar.gorevBitis", "uygulama", ["GOREVLER"], "BİTİŞ", "tarih"),
  s(47, "kayitlar.gorevTur", "uygulama", ["GOREVLER"], "TÜR", "metin"),
  s(48, "kayitlar.gorevBelge", "uygulama", ["GOREVLER"], "BELGE", "metin"),
  s(49, "kayitlar.tebligatBelge", "uygulama", ["TEBLIGAT"], "BELGE", "metin"),
  s(50, "kayitlar.tebligatKontrol", "uygulama", ["TEBLIGAT"], "EVRAKTAN KONTROL", "metin"),
  t(51, "kayitlar.emsaller", "uygulama", ["EMSALLER"], "EMSALLER", [BURO_NO, "DOSYA NO", "KÜNYE", "BAĞLANTI", "LEHE / ALEYHE", "NOT", "SON GÜNCELLEME"]),
  t(52, "kayitlar.belgeKayitlari", "uygulama", ["BELGE_KAYITLARI"], "BELGE KAYITLARI", [BURO_NO, "DOSYA NO", "BELGE", "DURUM", "GÖNDERİM TARİHİ", "KANAL", "SON GÜNCELLEME"]),
  t(53, "kayitlar.yazismalar", "uygulama", ["YAZISMALAR"], "YAZIŞMALAR", [BURO_NO, "TARİH", "MÜVEKKİL NO", "DOSYA NO", "KANAL", "KONU", "SON GÜNCELLEME"]),
  t(54, "kayitlar.hatalar", "uygulama", ["HATALAR"], "HATALAR", [BURO_NO, "TARİH-SAAT", "CİHAZ", "SÜRÜM", "YER", "HATA"]),
  s(55, "kayitlar.belgeAd", "uygulama", ["BELGE_KAYITLARI"], "AD", "metin", { sagindaki: "DOSYA NO" }),
  s(56, "kayitlar.belgeTur", "uygulama", ["BELGE_KAYITLARI"], "TÜR", "metin", { sagindaki: "AD" }),
  s(57, "kayitlar.belgeKim", "uygulama", ["BELGE_KAYITLARI"], "KİM", "metin"),
  s(58, "kayitlar.belgeNeZaman", "uygulama", ["BELGE_KAYITLARI"], "NE ZAMAN", "tarihSaat", { sagindaki: "KİM" }),
  s(59, "kayitlar.yazismaYon", "uygulama", ["YAZISMALAR"], "YÖN", "metin", { sagindaki: "TARİH" }, { liste: ["Giden", "Gelen"] }),
  s(60, "kayitlar.yazismaKim", "uygulama", ["YAZISMALAR"], "KİM", "metin"),
  k(61, "kayitlar.koruma", "uygulama", KAYIT, [BURO_NO, "SON GÜNCELLEME", "KAYNAK", "SÜRE KAYNAĞI"]),
  p(62, "kayitlar.baslikSabit", "uygulama", KAYIT, "bicim"),
  p(63, "gelir.gizliKimlik", "gelir", GELIR, "gizliKimlik"),
  s(64, "gelir.makbuz", "gelir", ["TAHSILAT"], "MAKBUZ", "metin"),
  s(65, "gelir.tahsilatNot", "gelir", ["TAHSILAT"], "NOT", "metin"),
  s(66, "gelir.anlasmaNo", "gelir", ["TAHSILAT"], "ANLAŞMA NO", "metin"),
  s(67, "gelir.taksitNo", "gelir", ["TAHSILAT"], "TAKSİT NO", "sayi", { sagindaki: "ANLAŞMA NO" }),
  s(68, "gelir.dovizBrut", "gelir", ["TAHSILAT"], "DÖVİZ BRÜT", "para", { sagindaki: "DÖVİZ TUTARI" }),
  s(69, "gelir.anlasmaNot", "gelir", ["ANLASMA"], "NOT", "metin"),
  s(70, "gelir.sozlesme", "gelir", ["ANLASMA"], "SÖZLEŞME", "metin"),
  s(71, "gelir.sozlesmeTarihi", "gelir", ["ANLASMA"], "SÖZLEŞME TARİHİ", "tarih", { sagindaki: "SÖZLEŞME" }),
  s(72, "gelir.esmmGunu", "gelir", ["ANLASMA"], "e-SMM GÜNÜ", "metin"),
  t(73, "gelir.taksitler", "gelir", ["TAKSITLER"], "TAKSİTLER", ["ANLAŞMA NO", "TAKSİT NO", "VADE", "TUTAR", "DURUM", "TAHSİLAT NO"]),
  k(74, "gelir.koruma", "gelir", GELIR, [BURO_NO, "SON GÜNCELLEME", "KAYNAK"]),
  p(75, "gelir.baslikSabit", "gelir", GELIR, "bicim"),
  s(76, "baglanti.ekipGelirKisaltmasi", "baglanti", ["EKIP"], "GELİR KISALTMASI", "metin", { sagindaki: "KISA AD" }),
  s(77, "baglanti.ekipPinOzeti", "baglanti", ["EKIP"], "PIN ÖZETİ", "metin"),
  t(78, "baglanti.ayarlar", "baglanti", ["AYARLAR"], "AYARLAR", ["ANAHTAR", "DEĞER"]),
  s(79, "baglanti.ekipFotograf", "baglanti", ["EKIP"], "FOTOĞRAF", "metin"),
];

/** Steps 42 and the Soorgla column were dropped (Y-09). The ids this program version knows. */
export const BILINEN_ADIM_IDLERI: ReadonlySet<string> = new Set(DUZEN_ADIMLARI.map((a) => a.id));

/** The record in `kcd-duzen`: units `<step id>@<tab role>`. */
export function birimId(adimId: string, sekmeRol: string): string {
  return `${adimId}@${sekmeRol}`;
}

/** SONUÇ → SONUÇ TÜRÜ by the named pure rule (docs/sozlesme/genel.md §10.3 step 32). Blank when the sentence says nothing clear. */
export function sonucTuruKurali(sonuc: string): string {
  const n = baslikNorm(sonuc);
  if (n.includes("ERTELEN")) return "Ertelendi";
  if (n.includes("YAPILMAD") || n.includes("YAPILAMAD")) return "Yapılamadı";
  if (/\bKARAR\b/.test(n)) return "Karar";
  return "";
}

/** The year-tab kind word of the duruşma file. */
export const BITEN_TUR = "BITEN";
