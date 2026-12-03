import { kayitAnahtari } from "../cekirdek/kayit";
import type { Magaza } from "../oturum/baglan";
import type { AlanBaslik } from "../sema/baslik";
import { TUR } from "../sema/tur";
import type { OkunanKayit } from "../veri/oku";
import { GRUPLAR, kayitlar, satirKalir, tabloListesi, temizBaslangicOku, type Secim, type TabloBilgi } from "./veriKatalog";
import { gunH, gunSaatH, metinH, paraH, sayiH, saatH, xlsxYap, excelGunu, sayfaAdlari, sutunHarfi, HUCRE_AZAMI, type Hucre, type Sayfa } from "./xlsx";

export * from "./veriKatalog";

/** The Excel file of the chosen tables: see `dosyaYap`. Reading only: nothing is written to a sheet, to Drive or to the database. */
// ---------------------------------------------------------------------------------------------------------------------
// names for the ids

type AdHaritasi = Map<string, string>;

const metinAlan = (k: OkunanKayit, alan: string): string => (k.alanlar[alan]?.ham ?? "").trim();

function adHaritalari(m: Magaza): { muvekkil: AdHaritasi; dosya: AdHaritasi } {
  const muvekkil: AdHaritasi = new Map();
  const dosya: AdHaritasi = new Map();
  for (const d of [...Object.values(m.dosyalar), ...(m.baglantiDosyasi ? [m.baglantiDosyasi] : [])]) {
    for (const t of d.tablolar) {
      if (t.hata) continue;
      for (const k of kayitlar(t)) {
        if (!k.kayitNo) continue;
        if (t.sekme.tur === TUR.muvekkil) muvekkil.set(kayitAnahtari(k.kayitNo), metinAlan(k, "ad"));
        else if (t.sekme.tur === TUR.dava || t.sekme.tur === TUR.icra || t.sekme.tur === TUR.sorusturma || t.sekme.tur === TUR.arabuluculuk) {
          const taraflar = [metinAlan(k, "muvekkil"), metinAlan(k, "karsi")].filter(Boolean).join(" / ");
          const yer = [metinAlan(k, "merci"), metinAlan(k, "esas")].filter(Boolean).join(" ");
          dosya.set(kayitAnahtari(k.kayitNo), [taraflar, yer ? `(${yer})` : ""].filter(Boolean).join(" ") || k.kayitNo);
        }
      }
    }
  }
  return { muvekkil, dosya };
}

/** The ids of a link cell, as written. */
function idler(ham: string): string[] {
  return ham.split(/[\s;,]+/).filter(Boolean);
}

// ---------------------------------------------------------------------------------------------------------------------
// columns and rows

export interface SutunBilgi {
  /** The heading as the contract writes it, or a "…adı" heading for a name column. */
  baslik: string;
  anlam: string;
  /** The field the column is read from. */
  alan: string;
  /** `ad:M` / `ad:D`: the name of the record the id in this field points at. */
  ad?: "M" | "D";
  tur: string;
}

const TUR_ANLAMI: Record<string, string> = {
  metin: "Metin",
  secim: "Seçilen değer",
  coklu: "Birden çok değer (+ ile ayrılır)",
  para: "Tutar (TL)",
  tarih: "Tarih",
  saat: "Saat",
  tarihSaat: "Tarih ve saat",
  damga: "Son değişikliğin damgası (tarih · kişi)",
  sayi: "Sayı",
  tamsayi: "Tam sayı",
  oran: "Oran",
  evetHayir: "Evet / Hayır",
  kayitNo: "Kayıt numarası (kimlik)",
  eposta: "E-posta",
  telefon: "Telefon",
  turetilmis: "Programın hesapladığı değer",
  formul: "Tablodaki formülün değeri",
  ayrinti: "Ayrıntı (programın kendi kaydı)",
  json: "Ayrıntı (programın kendi kaydı)",
};

function anlamYaz(a: AlanBaslik): string {
  const t = a.tur ?? "metin";
  const taban = t.startsWith("bag:") ? ({ M: "Müvekkilin kayıt numarası (kimlik)", D: "Dosyanın kayıt numarası (kimlik)", A: "Anlaşmanın kayıt numarası (kimlik)", T: "Tahsilatın kayıt numarası (kimlik)", E: "Duruşma ya da sürenin kayıt numarası (kimlik)" }[t.slice(4)] ?? "Başka bir kaydın numarası (kimlik)") : (TUR_ANLAMI[t] ?? "Metin");
  const kim = a.yazar === "program" ? "programın yazdığı" : a.yazar === "ofis" ? "ofisin elle yazdığı" : "";
  return kim ? `${taban}; ${kim}` : taban;
}

const KIMLIK_TURU = (t: string | undefined): boolean => t === "kayitNo" || (t?.startsWith("bag:") ?? false);

/** The columns of a table: the schema's fields the sheet really has, an extra name column beside each müvekkil / dosya id. */
export function sutunlar(t: TabloBilgi, kimlik: boolean): SutunBilgi[] {
  if (!t.alanlar) return [];
  const eksik = new Set(t.kaynak.okuma?.eksikAlanlar ?? []);
  const cikti: SutunBilgi[] = [];
  const kullanilan = { M: 0, D: 0 };
  for (const a of t.alanlar) {
    if (eksik.has(a.alan)) continue;
    const tur = a.tur ?? "metin";
    const baslik = a.basliklar[0] ?? a.alan;
    // the key column of Ayarlar and Ekip is the content itself, not an id: it is always written
    if (!KIMLIK_TURU(tur) || kimlik || t.tur === TUR.ayar || t.tur === TUR.ekip) cikti.push({ baslik, anlam: anlamYaz(a), alan: a.alan, tur });
    if (tur === "bag:M" || tur === "bag:D") {
      const harf = tur === "bag:M" ? "M" : "D";
      const duz = harf === "M" ? "Müvekkil adı" : "Dosya adı";
      cikti.push({ baslik: kullanilan[harf]++ === 0 ? duz : `${duz} (${baslik})`, anlam: `${harf === "M" ? "Müvekkilin" : "Dosyanın"} okunur adı: soldaki kimlikten çözülür`, alan: a.alan, ad: harf, tur: "metin" });
    }
  }
  return cikti;
}

const evetHayir = (b: boolean): string => (b ? "Evet" : "Hayır");

/** One cell: money as a number, dates as real dates, yes/no as words, text as text. */
function hucreYap(k: OkunanKayit, s: SutunBilgi, adlar: { muvekkil: AdHaritasi; dosya: AdHaritasi }): Hucre {
  const o = k.alanlar[s.alan];
  if (!o) return null;
  if (s.ad) {
    const harita = s.ad === "M" ? adlar.muvekkil : adlar.dosya;
    return metinH(idler(o.ham).map((id) => harita.get(kayitAnahtari(id)) ?? "(kayıt bulunamadı)").join("; "), { sar: true });
  }
  if (o.ham === "" && o.deger === null) return null;
  const d = o.deger;
  if (o.ok) {
    switch (s.tur) {
      case "para":
        if (typeof d === "number") return paraH(Math.round(d) / 100);
        break;
      case "tarih":
        if (typeof d === "string") {
          const n = excelGunu(d);
          if (n !== null) return gunH(n);
        }
        break;
      case "tarihSaat":
        if (typeof d === "string") {
          const n = excelGunu(d.slice(0, 10), d.slice(11));
          if (n !== null) return gunSaatH(n);
        }
        break;
      case "saat":
        if (typeof d === "string") {
          const n = excelGunu("1899-12-30", d);
          if (n !== null) return saatH(n - Math.floor(n));
        }
        break;
      case "sayi":
      case "tamsayi":
      case "oran":
        if (typeof d === "number") return sayiH(d);
        break;
      case "evetHayir":
        if (typeof d === "boolean") return metinH(evetHayir(d));
        break;
      case "coklu":
        if (Array.isArray(d)) return metinH(d.join(" + "));
        break;
      default:
        break;
    }
  }
  return metinH(o.ham, { sar: true });
}

function ham2Hucre(v: unknown): Hucre {
  if (v === null || v === undefined || v === "") return null;
  if (typeof v === "number") return sayiH(v);
  if (typeof v === "boolean") return metinH(evetHayir(v));
  return metinH(String(v), { sar: true });
}

interface TabloSayfasi {
  satirlar: Hucre[][];
  sutunlar: SutunBilgi[];
  /** Rows written (after the range). */
  sayi: number;
  baslikSatiri: boolean;
  genislik: number[];
}

/** The rows of one table as sheet cells. A table with no schema is written as the cells it holds. */
export function tabloSatirlari(t: TabloBilgi, secim: Pick<Secim, "baslangic" | "bitis" | "eskiDahil" | "kimlik">, adlar: { muvekkil: AdHaritasi; dosya: AdHaritasi }, temiz: string | null): TabloSayfasi {
  if (!t.alanlar) {
    const ham = (t.kaynak.ham ?? []).map((r) => r.map(ham2Hucre));
    const en = Math.max(0, ...ham.map((r) => r.length));
    return { satirlar: ham, sutunlar: [], sayi: ham.length, baslikSatiri: false, genislik: Array.from({ length: en }, () => 14) };
  }
  const sut = sutunlar(t, secim.kimlik);
  const baslik: Hucre[] = sut.map((s) => metinH(s.baslik));
  const govde: Hucre[][] = [];
  for (const k of kayitlar(t.kaynak)) {
    const gun = t.tarihAlani ? (k.alanlar[t.tarihAlani]?.deger ?? null) : null;
    if (!satirKalir(typeof gun === "string" ? gun : null, secim, temiz)) continue;
    govde.push(sut.map((s) => hucreYap(k, s, adlar)));
  }
  // widths from the heading and the longest of the first 200 cells; a long text column wraps
  const genislik = sut.map((s, c) => {
    let en = s.baslik.length + 2;
    for (const r of govde.slice(0, 200)) {
      const h = r[c];
      if (h && h.t === "m") en = Math.max(en, ...h.v.split("\n").map((x) => x.length));
      else if (h) en = Math.max(en, 12);
    }
    return Math.min(48, Math.max(10, en + 2));
  });
  return { satirlar: [baslik, ...govde], sutunlar: sut, sayi: govde.length, baslikSatiri: true, genislik };
}

// ---------------------------------------------------------------------------------------------------------------------
// the file

export interface DosyaGirdisi {
  magaza: Magaza;
  secim: Secim;
  /** Who exports (name or short name). */
  kim: string;
  simdi: Date;
  surum: string;
  /** Called before each table is read. */
  ilerleme?: (o: { ad: string; sira: number; toplam: number; satir: number }) => void;
  /** Asked between tables: true stops cleanly and nothing is kept. */
  durdur?: () => boolean;
  /** Lets the page draw between tables. */
  bekle?: () => Promise<void>;
  /** For tests: replaces the reading of one table. */
  oku?: (t: TabloBilgi) => Omit<TabloSayfasi, "genislik"> & { genislik?: number[] };
}

export type DosyaSonucu =
  | { ok: true; bayt: Uint8Array; ad: string; tablo: number; satir: number; hatali: { ad: string; neden: string }[]; sayfalar: string[]; kesilen: number }
  | { ok: false; durduruldu: true };


/** Istanbul time (UTC+3 all year), the parts of a moment. */
export function istanbulParcalari(d: Date): { gun: string; saat: string; ad: string; metin: string } {
  const s = new Date(d.getTime() + 3 * 3_600_000).toISOString();
  const gun = s.slice(0, 10);
  const saat = s.slice(11, 16);
  return { gun, saat, ad: `KCD Veri ${gun} ${saat.replace(":", "-")}.xlsx`, metin: `${gun.slice(8, 10)}.${gun.slice(5, 7)}.${gun.slice(0, 4)} ${saat}` };
}

const trGun = (iso: string): string => (iso ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}` : "");

export const UYARI_METNI = "Bu dosya müvekkil bilgileri içerir; güvenli saklayın, paylaşmayın.";

/** The tables, one by one, into one workbook. A table that fails is replaced by a note and listed on the first sheet; the others stay. */
export async function dosyaYap(g: DosyaGirdisi): Promise<DosyaSonucu> {
  const liste = tabloListesi(g.magaza).filter((t) => g.secim.tablolar.has(t.anahtar));
  const adlar = adHaritalari(g.magaza);
  const temiz = temizBaslangicOku(g.magaza);
  const okunan: { t: TabloBilgi; sayfa: Sayfa; sutunlar: SutunBilgi[]; sayi: number; hata: string | null }[] = [];
  for (let i = 0; i < liste.length; i++) {
    const t = liste[i];
    if (!t) continue;
    g.ilerleme?.({ ad: t.ad, sira: i + 1, toplam: liste.length, satir: t.satir });
    if (g.bekle) await g.bekle();
    if (g.durdur?.()) return { ok: false, durduruldu: true };
    try {
      if (t.okunamadi) throw new Error(t.okunamadi);
      const r = g.oku ? g.oku(t) : tabloSatirlari(t, g.secim, adlar, temiz);
      okunan.push({ t, sayfa: { ad: t.ad, satirlar: r.satirlar, baslikSatiri: r.baslikSatiri, genislik: r.genislik ?? [] }, sutunlar: r.sutunlar, sayi: r.sayi, hata: null });
    } catch (e) {
      const neden = e instanceof Error && e.message ? e.message : "Bilinmeyen sorun.";
      okunan.push({ t, sayfa: { ad: t.ad, satirlar: [[metinH(`Bu tablo okunamadı: ${neden}`)]], genislik: [60] }, sutunlar: [], sayi: 0, hata: neden });
    }
  }
  if (g.durdur?.()) return { ok: false, durduruldu: true };

  const adSirasi = sayfaAdlari(["Okunuşu", ...okunan.map((x) => x.t.ad)]);
  const sayfaAd = (i: number): string => adSirasi[i + 1] ?? okunan[i]?.t.ad ?? "";
  const hatali = okunan.filter((x) => x.hata !== null).map((x) => ({ ad: x.t.ad, neden: x.hata ?? "" }));
  const toplamSatir = okunan.reduce((a, x) => a + x.sayi, 0);
  const an = istanbulParcalari(g.simdi);

  const aralik = g.secim.baslangic || g.secim.bitis ? `${trGun(g.secim.baslangic) || "başlangıç yok"} – ${trGun(g.secim.bitis) || "bitiş yok"}` : "yok (bütün kayıtlar)";
  const temizMetni = temiz ? (g.secim.eskiDahil ? `dahil (temiz başlangıç: ${trGun(temiz)})` : `hariç (${trGun(temiz)} öncesi)`) : null;
  // R-29: Excel holds 32,767 characters in a cell and the writer cuts there; every cut cell is named here, so a long note is never lost without a word
  const kesilenler: { sayfa: string; yer: string; uzunluk: number }[] = [];
  okunan.forEach((x, i) => x.sayfa.satirlar.forEach((satir, r) => satir.forEach((h, c) => {
    if (h && h.t === "m" && h.v.length > HUCRE_AZAMI) kesilenler.push({ sayfa: sayfaAd(i), yer: `${sutunHarfi(c)}${r + 1}`, uzunluk: h.v.length });
  })));
  const b = (v: string) => metinH(v, { kalin: true });
  const m = (v: string) => metinH(v, { sar: true });
  const okunus: Hucre[][] = [
    [b("KCD Hukuk · Veri dışa aktarımı")],
    [],
    [b("Dışa aktarma zamanı"), m(an.metin)],
    [b("Dışa aktaran"), m(g.kim || "—")],
    [b("Program sürümü"), m(g.surum)],
    [b("Seçilen tablo"), m(`${okunan.length} tablo · ${toplamSatir.toLocaleString("tr-TR")} kayıt`)],
    [b("Tarih aralığı"), m(aralik)],
    ...(temizMetni ? [[b("Eski kayıtlar"), m(temizMetni)]] : []),
    [b("Kimlik sütunları"), m(g.secim.kimlik ? "yazıldı" : "yazılmadı (okunur adlar yine yazıldı)")],
    [b("Uyarı"), m(UYARI_METNI)],
    [],
    [b("Sayfalar")],
    [b("Sayfa"), b("Grup"), b("Kayıt sayısı"), b("Durum")],
    ...okunan.map((x, i): Hucre[] => [m(sayfaAd(i)), m(GRUPLAR.find((gr) => gr.no === x.t.grup)?.ad ?? ""), sayiH(x.sayi), m(x.hata ? `Okunamadı: ${x.hata}` : x.t.alanlar ? "Tamam" : "Tablodaki hücreler olduğu gibi yazıldı")]),
    [],
    [b("Sütunlar")],
    [b("Sayfa"), b("Sütun"), b("Anlamı")],
    ...okunan.flatMap((x, i) => x.sutunlar.map((s): Hucre[] => [m(sayfaAd(i)), m(s.baslik), m(s.anlam)])),
    ...(kesilenler.length
      ? [
          [],
          [b(`Kesilen hücreler: ${kesilenler.length} hücre Excel'in hücre sınırına (${HUCRE_AZAMI.toLocaleString("tr-TR")} karakter) sığmadığı için sonu kesildi`)],
          [b("Sayfa"), b("Hücre"), b("Asıl uzunluk (karakter)")],
          ...kesilenler.map((k): Hucre[] => [m(k.sayfa), m(k.yer), sayiH(k.uzunluk)]),
        ]
      : []),
  ];
  const sayfalar: Sayfa[] = [{ ad: "Okunuşu", satirlar: okunus, genislik: [34, 48, 18, 60] }, ...okunan.map((x) => x.sayfa)];
  return { ok: true, bayt: xlsxYap(sayfalar), ad: an.ad, tablo: okunan.length, satir: toplamSatir, hatali, sayfalar: adSirasi, kesilen: kesilenler.length };
}
