import type { HataKodu } from "../cekirdek/hata";
import { kayitAnahtari } from "../cekirdek/kayit";
import { TUR } from "../sema/tur";
import type { DosyaIcerik, Magaza, TabloIcerik } from "./baglan";
import { trKarsilastir } from "../cekirdek/sirala";
import { masrafRolleri } from "./masrafRolleri";
/**
 * The dry-connect report: which files bound, how many rows each tab has, and the
 * KINDS and COUNTS of problems. It carries tab names, field names and numbers, and never a cell value: the tabs hold
 * clients' names and amounts. A lawyer can read it aloud or send it to support.
 */
export type Isik = "bagli" | "degil" | "ulasilamiyor";

export interface TabloRaporu {
  dosya: string;
  ad: string;
  tur: string;
  /** Records read; null when the tab is raw cells (a grid, a formula view) or blank. */
  satir: number | null;
  saltOkunur: boolean;
  hata: HataKodu | null;
  eksikAlanlar: string[];
  bilinmeyenSutun: number;
  sorunlar: Record<string, number>;
}

export interface DosyaRaporu {
  rol: string;
  durum: "okundu" | "bos" | "dil_yanlis";
  hata: HataKodu | null;
  tablo: number;
  satir: number;
  sorun: number;
}

export interface Rapor {
  bagli: boolean;
  isiklar: { tablolar: Isik; drive: Isik; takvim: Isik; eposta: Isik; claude: Isik };
  dosyalar: DosyaRaporu[];
  tablolar: TabloRaporu[];
  /** Every kind of problem with its count over all tabs and the connection file, most frequent first. */
  sorunTurleri: { tur: string; sayi: number }[];
  /** AYARLAR and E-POSTA keys the program does not know: names only, never values (K-074). */
  taninmayan: string[];
  /** Counts only, no amounts (K-115). Null when the ledger was not read. */
  masrafRaporu: { okunan: number; emekli: number; numarasiz: number } | null;
  toplam: { dosya: number; tablo: number; satir: number; sorun: number };
}

function say(sozluk: Record<string, number>, anahtar: string): void {
  sozluk[anahtar] = (sozluk[anahtar] ?? 0) + 1;
}

function tabloRaporu(d: DosyaIcerik, t: TabloIcerik): TabloRaporu {
  const sorunlar: Record<string, number> = {};
  for (const s of t.okuma?.sorunlar ?? []) say(sorunlar, s.tur);
  return {
    dosya: d.rol,
    ad: t.sekme.ad,
    tur: t.sekme.tur,
    satir: t.okuma ? t.okuma.kayitlar.length : null,
    saltOkunur: t.okuma?.tabloSaltOkunur ?? false,
    hata: t.hata,
    eksikAlanlar: t.okuma?.eksikAlanlar ?? [],
    bilinmeyenSutun: t.okuma?.bilinmeyenSutunlar.length ?? 0,
    sorunlar,
  };
}

function masraf(m: Magaza): Rapor["masrafRaporu"] {
  let okunan = 0;
  let emekliSay = 0;
  let numarasiz = 0;
  let bulundu = false;
  for (const rol of masrafRolleri(m)) {
    const dosya = m.dosyalar[rol];
    const defter = dosya?.tablolar.find((t) => t.sekme.tur === TUR.masraf)?.okuma;
    if (!dosya || !defter) continue;
    bulundu = true;
    const emekli = new Set<string>();
    for (const t of dosya.tablolar) {
      if (t.sekme.tur !== TUR.silinen) continue;
      for (const k of t.okuma?.kayitlar ?? []) {
        const no = k.alanlar.kayit?.ham ?? "";
        if (no) emekli.add(kayitAnahtari(no));
      }
    }
    okunan += defter.kayitlar.length;
    emekliSay += defter.kayitlar.filter((k) => emekli.has(kayitAnahtari(k.kayitNo))).length;
    numarasiz += defter.sorunlar.filter((s) => s.tur === "numarasiz_satir").length;
  }
  return bulundu ? { okunan, emekli: emekliSay, numarasiz } : null;
}

const BOS_ISIKLAR: Rapor["isiklar"] = { tablolar: "degil", drive: "degil", takvim: "degil", eposta: "degil", claude: "degil" };

/** `null` before any connection: everything is "Bağlı değil" and empty. */
export function baglantiDurumu(m: Magaza | null, asama: string = "bos"): Rapor {
  const bos: Rapor = { bagli: false, isiklar: { ...BOS_ISIKLAR, tablolar: asama === "ulasilamadi" ? "ulasilamiyor" : "degil" }, dosyalar: [], tablolar: [], sorunTurleri: [], taninmayan: [], masrafRaporu: null, toplam: { dosya: 0, tablo: 0, satir: 0, sorun: 0 } };
  if (!m || m.durum !== "bagli") return bos;

  const tablolar = Object.values(m.dosyalar).flatMap((d) => d.tablolar.map((t) => tabloRaporu(d, t)));
  const tur: Record<string, number> = {};
  for (const t of tablolar) for (const [k, n] of Object.entries(t.sorunlar)) tur[k] = (tur[k] ?? 0) + n;
  for (const s of m.baglantiSorunlari) say(tur, s.tur);

  const dosyalar: DosyaRaporu[] = Object.values(m.dosyalar).map((d) => {
    const bunlar = tablolar.filter((t) => t.dosya === d.rol);
    return {
      rol: d.rol,
      durum: d.localeSorunu ? "dil_yanlis" : d.hata ? "bos" : "okundu",
      hata: d.hata,
      tablo: d.tablolar.length,
      satir: bunlar.reduce((n, t) => n + (t.satir ?? 0), 0),
      sorun: bunlar.reduce((n, t) => n + Object.values(t.sorunlar).reduce((a, b) => a + b, 0), 0),
    };
  });

  const taninmayan = m.baglantiSorunlari.flatMap((s) => (s.tur === "taninmayan_ayar" ? [s.anahtar] : []));
  const sorunSayisi = Object.values(tur).reduce((a, b) => a + b, 0);
  return {
    bagli: true,
    isiklar: { ...BOS_ISIKLAR, tablolar: m.basarisiz.length === Object.keys(m.dosyalar).length ? "ulasilamiyor" : "bagli" },
    dosyalar,
    tablolar,
    sorunTurleri: Object.entries(tur).map(([t, sayi]) => ({ tur: t, sayi })).sort((a, b) => b.sayi - a.sayi || trKarsilastir(a.tur, b.tur)),
    taninmayan,
    masrafRaporu: masraf(m),
    toplam: { dosya: dosyalar.length, tablo: tablolar.length, satir: dosyalar.reduce((n, d) => n + d.satir, 0), sorun: sorunSayisi },
  };
}

/** What each kind of problem means, in the words the screen and the copied report use. */
export const SORUN_METNI: Record<string, string> = {
  baslik_yinelenen: "Aynı başlık iki kez geçiyor (tablo yalnız okunur)",
  kayit_basligi_yok: "Kayıt no başlığı yok (tablo yalnız okunur)",
  kayit_no_yinelenen: "Aynı kayıt no birden çok satırda (satırlar yalnız okunur)",
  numarasiz_satir: "Kayıt no'su olmayan dolu satır",
  deger_okunamadi: "Okunamayan değer (tarih, tutar, seçim)",
  ayrinti_bozuk: "AYRINTI hücresi JSON nesnesi değil",
  ayrinti_no_uyusmuyor: "AYRINTI'daki numara satırın numarasından farklı",
  yinelenen_kayit: "Büro ayarlarında yinelenen kayıt",
  sekme_no: "Büro ayarlarında sekme numarası okunamadı",
  rol_taninmiyor_sekme: "SEKMELER'de tanınmayan dosya rolü",
  numara_gecersiz: "NUMARALAR'da geçersiz tavan",
  kisa_ad_yok: "EKİP'te kısa adı olmayan satır",
  buro_bilinmiyor: "BÜROLAR'da olmayan bir büro adı",
  taninmayan_ayar: "Tanınmayan ayar anahtarı",
  ayar_json_degil: "AYARLAR değeri JSON değil",
  etkin_baska_kopya: "Başka bir kopya etkin görünüyor",
};

/** The report as plain text, to read out or send: kinds, counts and tab names only. */
export function raporMetni(r: Rapor): string {
  if (!r.bagli) return "Kayıtlara bağlı değil.";
  const s: string[] = [`Kayıtlara bağlı: ${r.toplam.dosya} dosya, ${r.toplam.tablo} tablo, ${r.toplam.satir} satır, ${r.toplam.sorun} bulgu.`];
  for (const d of r.dosyalar) s.push(`- ${d.rol}: ${d.durum === "okundu" ? `${d.satir} satır, ${d.sorun} bulgu` : d.durum === "dil_yanlis" ? "dil/saat dilimi yanlış, okunmadı" : `okunamadı (${d.hata ?? "?"})`}`);
  if (r.sorunTurleri.length) {
    s.push("Bulgular:");
    for (const t of r.sorunTurleri) s.push(`- ${SORUN_METNI[t.tur] ?? t.tur}: ${t.sayi}`);
  }
  for (const t of r.tablolar) {
    const kisim: string[] = [];
    if (t.saltOkunur) kisim.push("yalnız okunur");
    if (t.hata) kisim.push(`boş (${t.hata})`);
    if (t.eksikAlanlar.length) kisim.push(`eksik alan ${t.eksikAlanlar.length}`);
    if (t.bilinmeyenSutun) kisim.push(`tanınmayan sütun ${t.bilinmeyenSutun}`);
    if (kisim.length) s.push(`  ${t.dosya}/${t.ad}: ${kisim.join(", ")}`);
  }
  if (r.taninmayan.length) s.push(`Tanınmayan ayar anahtarları: ${r.taninmayan.join(", ")}`);
  if (r.masrafRaporu) s.push(`Masraf defteri: ${r.masrafRaporu.okunan} satır, ${r.masrafRaporu.emekli} emekli, ${r.masrafRaporu.numarasiz} numarasız.`);
  return s.join("\n");
}
