import { ASAMA } from "../../sema/durumlar";
import { TUR } from "../../sema/tur";
import type { YazimTuru } from "../yazim";

/** How one sheet field becomes a record field. `varsayilan` (the field's own type, from the schema) is used where nothing is said. */
export type Islem =
  | { i: "varsayilan" }
  | { i: "hic" }
  | { i: "duz" }
  | { i: "isMetni" }
  | { i: "ekip" }
  /** Who or what wrote the line (a person of the team, a script, a former user): placed when the rules can, otherwise kept as typed, never a question. */
  | { i: "yazan" }
  /** A description of related files: record numbers, or a court and esas, or text. */
  | { i: "bagliDosya" }
  | { i: "ekipListe" }
  | { i: "drive" }
  | { i: "driveVeyaMetin" }
  | { i: "etiketler" }
  | { i: "adListesi" }
  | { i: "vergiNo" }
  | { i: "odeyen" }
  | { i: "paraBirimi" }
  | { i: "secim"; liste: readonly string[]; esanlam?: Readonly<Record<string, string>> }
  | { i: "bag"; koleksiyonlar: readonly string[]; tek?: boolean }
  | { i: "bagHerhangi" }
  | { i: "bagMuvekkilDosya" }
  /** A name typed where a number should be: used only when the row has no link, and then looked up among the müvekkiller. */
  | { i: "tembelAd"; bag: string };

export type Alan = Islem & { hedef?: string; varsayilan?: string };

export interface KaynakSekme {
  /** The tab kind word. */
  tur: string;
  /** Constant fields every record of this tab gets (`tur: "dava"`). */
  ek?: Readonly<Record<string, string>>;
  /** The dosya's kind where a writing rule depends on it. */
  dosyaTuru?: string;
  /** Overrides for this tab only. */
  alanlar?: Readonly<Record<string, Alan>>;
}

export interface Spec {
  koleksiyon: string;
  yazim?: YazimTuru;
  kaynaklar: readonly KaynakSekme[];
  /** The schema field that holds the record number. */
  idAlan: string;
  /** `ilk`: a repeated number keeps its first row; `cogalt`: an append-only log, a repeated number gets a suffix. */
  tekrar: "ilk" | "cogalt";
  alanlar: Readonly<Record<string, Alan>>;
  /** The currency of the money fields: a constant, or the sheet field holding it. */
  para?: { sabit: string } | { alan: string };
}

const v: Alan = { i: "varsayilan" };
const duz: Alan = { i: "duz" };
const ekip: Alan = { i: "ekip" };
const yazan: Alan = { i: "yazan" };
const hic: Alan = { i: "hic" };
const koken = (): Alan => ({ i: "duz", hedef: "koken" });
const bagAd = (koleksiyonlar: string | readonly string[], ad: string, tek = true): Alan => ({ i: "bag", koleksiyonlar: typeof koleksiyonlar === "string" ? [koleksiyonlar] : koleksiyonlar, tek, hedef: ad });
const secim = (liste: readonly string[], esanlam?: Readonly<Record<string, string>>, varsayilan?: string): Alan => ({ i: "secim", liste, ...(esanlam ? { esanlam } : {}), ...(varsayilan ? { varsayilan } : {}) });

export const GOREV_DURUMLARI = ["Açık", "Tamamlandı", "İptal"] as const;
export const SURE_DURUMLARI = ["Onaylandı", "Yapıldı", "İptal"] as const;
export const TEBLIGAT_DURUMLARI = ["Okunmadı", "Okunuyor", "Onay bekliyor", "Onaylandı", "Yoksayıldı"] as const;
export const ESMM = ["Kesildi", "Kesilmedi", "Gerekmez"] as const;

const ASAMALAR = Object.values(ASAMA);

/** Every collection that comes from the office's sheets. The order is the order the records are built in (müvekkiller first: names are looked up in them). */
export const SPECLER: readonly Spec[] = [
  {
    koleksiyon: "muvekkiller",
    yazim: "muvekkil",
    kaynaklar: [{ tur: TUR.muvekkil }],
    idAlan: "kayit",
    tekrar: "ilk",
    alanlar: {
      adres: duz, not: duz, iletisim: duz, vergiDairesi: duz, pasifNedeni: duz,
      vergi: { i: "vergiNo" }, drive: { i: "drive" }, ayhKlasoru: { i: "drive" }, masrafSayfasi: hic, buroKlasoru: hic,
      digerAdlar: { i: "adListesi" }, farkliKisiler: bagAd("muvekkiller", "farkliKisiler", false), kaynak: koken(),
    },
  },
  {
    koleksiyon: "dosyalar",
    yazim: "dosya",
    kaynaklar: [
      { tur: TUR.dava, ek: { tur: "dava" }, dosyaTuru: "dava" },
      { tur: TUR.icra, ek: { tur: "icra" }, dosyaTuru: "icra" },
      { tur: TUR.sorusturma, ek: { tur: "sorusturma" }, dosyaTuru: "sorusturma", alanlar: { asama: secim(ASAMALAR) } },
      { tur: TUR.arabuluculuk, ek: { tur: "arabuluculuk" }, dosyaTuru: "arabuluculuk" },
    ],
    idAlan: "kayit",
    tekrar: "ilk",
    alanlar: {
      muvekkil: { i: "tembelAd", bag: "muvekkilNo", hedef: "muvekkilEtiketi" },
      muvekkilNo: bagAd("muvekkiller", "muvekkiller", false),
      bagli: { i: "bagliDosya" },
      bagliDava: { i: "bagliDosya" },
      onceki: bagAd("dosyalar", "oncekiDosyalar", false),
      etiket: { i: "etiketler", hedef: "etiketler" },
      drive: { i: "drive" },
      kaynak: koken(),
      sureli: duz, asama: duz, sifat: duz, davaTuru: duz, davaSarti: duz, not: duz, teminatTur: duz, yer: duz, catisma: duz, kapanisNedeni: duz, sonuc: duz,
      basvuran: duz, digerTarafLar: duz, baglantiliIcraDosyasi: duz, takibinMahiyeti: duz, baglantiliDosyaMahkemeEsas: duz, teminatBilgisi: duz,
      teminatSonDurumu: duz, muvekkileGonderilenTarihi: duz, konuMetni: duz, sonraki: duz,
    },
    para: { sabit: "TRY" },
  },
  {
    koleksiyon: "durusmalar",
    yazim: "durusma",
    kaynaklar: [{ tur: TUR.durusma }, { tur: TUR.biten }],
    idAlan: "kayit",
    tekrar: "ilk",
    alanlar: {
      dosya: bagAd("dosyalar", "dosya"),
      onceki: bagAd("durusmalar", "oncekiDurusma"),
      not: { i: "isMetni" }, sonuc: { i: "isMetni" },
      ofis: duz, takvim: { i: "duz", hedef: "takvimKimligi" }, kaynak: koken(),
      katilan: { i: "ekipListe" },
      sonucTur: secim(["Ertelendi", "Ara karar", "Karar", "Yapılamadı", "İptal", "Bilirkişi", "Tanık", "Keşif", "Diğer"]),
      lehe: secim(["Lehe", "Kısmen", "Aleyhe"]),
      sekil: secim(["Fiziki", "e-Duruşma"]),
    },
  },
  {
    koleksiyon: "gorevler",
    yazim: "gorev",
    kaynaklar: [{ tur: TUR.gorev }],
    idAlan: "kayit",
    tekrar: "ilk",
    alanlar: {
      durum: secim(GOREV_DURUMLARI, { tamam: "Tamamlandı", kapali: "Tamamlandı", acik: "Açık" }, "Açık"),
      dosyaNo: bagAd("dosyalar", "dosya"),
      gorev: { i: "isMetni" }, not: { i: "isMetni" },
      sorumlu: ekip, atayan: ekip,
      kaynak: koken(), ayrinti: v, tur: hic, belge: { i: "driveVeyaMetin" },
    },
  },
  {
    koleksiyon: "notlar",
    yazim: "not",
    kaynaklar: [{ tur: TUR.not }],
    idAlan: "no",
    tekrar: "ilk",
    alanlar: { kim: yazan, kayit: { i: "bagMuvekkilDosya" }, not: { i: "isMetni" }, tur: duz, kayitAdi: hic },
  },
  {
    koleksiyon: "sureler",
    yazim: "sure",
    kaynaklar: [{ tur: TUR.sure }],
    idAlan: "kayit",
    tekrar: "ilk",
    alanlar: {
      dosyaNo: bagAd("dosyalar", "dosya"),
      tur: duz, dayanak: duz, kural: duz, neden: duz, uyap: duz,
      durum: secim(SURE_DURUMLARI),
      sorumlu: ekip, onaylayan: yazan, kim: yazan, tamamlayan: yazan,
      kaynak: bagAd("tebligatlar", "tebligat"),
      sureKaynagi: { ...secim(["uygulama", "elle"]), hedef: "sureKoken" },
    },
  },
  {
    koleksiyon: "tebligatlar",
    kaynaklar: [{ tur: TUR.tebligat }],
    idAlan: "kayit",
    tekrar: "ilk",
    alanlar: {
      dosyaNo: bagAd("dosyalar", "dosya"),
      konu: duz, evrak: duz,
      kaynak: { i: "duz", hedef: "kanal" },
      belge: { i: "driveVeyaMetin" },
      sureKayit: bagAd("sureler", "sure"),
      durum: secim(TEBLIGAT_DURUMLARI),
    },
  },
  {
    koleksiyon: "ozetler",
    kaynaklar: [{ tur: TUR.ozet }],
    idAlan: "kayit",
    tekrar: "ilk",
    alanlar: { dosyaNo: bagAd("dosyalar", "dosya"), ozet: duz, duzenleyen: yazan },
  },
  {
    koleksiyon: "emsaller",
    kaynaklar: [{ tur: TUR.emsal }],
    idAlan: "kayit",
    tekrar: "ilk",
    alanlar: { dosyaNo: bagAd("dosyalar", "dosya"), kunye: duz, baglanti: duz, not: duz, lehe: secim(["Lehe", "Aleyhe"]) },
  },
  {
    koleksiyon: "belgeKayitlari",
    kaynaklar: [{ tur: TUR.belge }],
    idAlan: "kayit",
    tekrar: "ilk",
    alanlar: {
      dosyaNo: bagAd("dosyalar", "dosya"),
      ad: duz, tur: duz, kanal: duz, kim: yazan,
      belge: { i: "drive" },
      durum: secim(["Taslak", "Gönderildi"]),
    },
  },
  {
    koleksiyon: "yazismalar",
    kaynaklar: [{ tur: TUR.yazisma }],
    idAlan: "kayit",
    tekrar: "ilk",
    alanlar: {
      muvekkilNo: bagAd("muvekkiller", "muvekkil"), dosyaNo: bagAd("dosyalar", "dosya"),
      kanal: duz, konu: duz, kim: yazan,
      yon: secim(["Giden", "Gelen"], undefined, "Giden"),
    },
  },
  {
    koleksiyon: "etkinlikler",
    kaynaklar: [{ tur: TUR.etkinlik }],
    idAlan: "no",
    tekrar: "cogalt",
    alanlar: { kim: yazan, cihaz: duz, olay: duz, kayit: { i: "bagHerhangi" } },
  },
  {
    koleksiyon: "hatalar",
    kaynaklar: [{ tur: TUR.hata }],
    idAlan: "kayit",
    tekrar: "cogalt",
    alanlar: { cihaz: duz, surum: duz, yer: duz, hata: duz },
  },
  {
    koleksiyon: "silinenler",
    kaynaklar: [{ tur: TUR.silinen }],
    idAlan: "kayit",
    tekrar: "ilk",
    alanlar: { silen: yazan, neden: duz, kaynakSekme: duz, ozet: duz },
  },
  {
    koleksiyon: "anlasmalar",
    kaynaklar: [{ tur: TUR.anlasma }],
    idAlan: "kayit",
    tekrar: "ilk",
    alanlar: {
      muvekkil: { i: "tembelAd", bag: "muvekkilNo", hedef: "muvekkilEtiketi" },
      muvekkilNo: bagAd("muvekkiller", "muvekkil"), dosyaNo: bagAd("dosyalar", "dosya"),
      tur: secim(["Aylık danışmanlık", "Dosya ücreti", "Başarı / karşı vekâlet", "Arabuluculuk / diğer"]),
      aciklama: duz, not: duz, esmmGun: duz,
      paraBirimi: { i: "paraBirimi" },
      netBrut: secim(["Net", "Brüt"]),
      durum: secim(["Aktif", "Pasif", "Silindi"]),
      sorumlu: ekip,
      sozlesme: { i: "driveVeyaMetin" },
    },
    para: { alan: "paraBirimi" },
  },
  {
    koleksiyon: "taksitler",
    kaynaklar: [{ tur: TUR.taksit }],
    idAlan: "anlasma",
    tekrar: "ilk",
    alanlar: {
      anlasma: bagAd("anlasmalar", "anlasma"), tahsilat: bagAd("tahsilatlar", "tahsilat"),
      durum: secim(["Bekliyor", "Ödendi"], undefined, "Bekliyor"),
    },
    para: { sabit: "TRY" },
  },
  {
    koleksiyon: "tahsilatlar",
    kaynaklar: [{ tur: TUR.tahsilat }],
    idAlan: "kayit",
    tekrar: "ilk",
    alanlar: {
      muvekkil: { i: "tembelAd", bag: "muvekkilNo", hedef: "muvekkilEtiketi" },
      muvekkilNo: bagAd("muvekkiller", "muvekkil"), dosyaNo: bagAd("dosyalar", "dosya"),
      anlasma: bagAd("anlasmalar", "anlasma"),
      aciklama: duz, not: duz,
      paraBirimi: { i: "paraBirimi", hedef: "dovizBirimi" },
      esmm: secim(ESMM, { evet: "Kesildi", hayir: "Kesilmedi", "gerek yok": "Gerekmez" }),
      odeme: secim(["Havale / EFT", "Nakit", "Kredi kartı", "Çek / senet"]),
      sorumlu: ekip,
      durum: secim(["Geçerli", "Silindi", "Tabloda yok"], undefined, "Geçerli"),
      makbuz: { i: "driveVeyaMetin" },
    },
    para: { sabit: "TRY" },
  },
  {
    koleksiyon: "masraflar",
    kaynaklar: [{ tur: TUR.masraf }],
    idAlan: "kayit",
    tekrar: "ilk",
    alanlar: {
      muvekkil: { i: "tembelAd", bag: "muvekkilNo", hedef: "muvekkilEtiketi" },
      muvekkilNo: bagAd("muvekkiller", "muvekkil"), dosyaNo: bagAd("dosyalar", "dosya"),
      nevi: duz, aciklama: duz, belgeDurumu: duz, uyari: duz,
      odeyen: { i: "odeyen" },
      tahsil: secim(["Müvekkil", "Karşı taraf", "Büro üstlenir"]),
      makbuz: { i: "driveVeyaMetin" },
      sorumlu: ekip,
      durum: secim(["İncelenecek", "Silindi"]),
      kaynakSekme: { i: "duz", hedef: "eskiSekme" },
      kaynakSatir: { i: "varsayilan", hedef: "eskiSatir" },
    },
    para: { sabit: "TRY" },
  },
];
