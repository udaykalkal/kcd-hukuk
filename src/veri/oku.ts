import type { Deger } from "../cekirdek/kayit";
import { kayitAnahtari } from "../cekirdek/kayit";
import { hucreBos } from "../cekirdek/metin";
import { baslikEsleGevsek, type AlanBaslik } from "../sema/baslik";
import { degerOku, type Okunan } from "./deger";

/** Why a row may be shown but not written. */
export type SaltOkunurNeden = "yinelenen_kayit_no" | "ayrinti_no_uyusmuyor" | "ayrinti_bozuk" | "tablo";

export interface OkunanKayit {
  /** Canonical kayıt no. For a tab without one (TAKSİTLER) the composite key from `bilesik`. */
  kayitNo: string;
  /** The sheet row, 1-based, as it was read. A row number is only a position; identity is the kayıt no. */
  satir: number;
  alanlar: Record<string, Okunan>;
  saltOkunur: boolean;
  nedenler: SaltOkunurNeden[];
}

/**
 * One inbox item each. A problem names the place (tab position, row, field) and never carries a cell value:
 * the cells may hold client names or amounts.
 */
export type Sorun =
  | { tur: "baslik_yinelenen"; basliklar: string[] }
  | { tur: "kayit_basligi_yok" }
  | { tur: "kayit_no_yinelenen"; kayitNo: string; satirlar: number[] }
  | { tur: "numarasiz_satir"; satir: number }
  | { tur: "deger_okunamadi"; satir: number; kayitNo: string; alan: string }
  | { tur: "ayrinti_bozuk"; satir: number; kayitNo: string }
  | { tur: "ayrinti_no_uyusmuyor"; satir: number; kayitNo: string };

export interface TabloSecenek {
  /** 1-based sheet rows, from SEKMELER (BAŞLIK SATIRI, VERİ BAŞLANGICI). Defaults 1 and 2. */
  baslikSatiri?: number;
  veriBaslangici?: number;
  /** The field holding the kayıt no. Default: the schema's field of type `kayitNo`. */
  kayitAlani?: string;
  /** A tab with no kayıt no of its own: the key is these two fields joined by `/` (TAKSİTLER). */
  bilesik?: readonly [string, string];
  /** `false` for an append-only log: a kayıt no may repeat (SİLİNENLER). Default true. */
  tekil?: boolean;
}

export interface TabloOkuma {
  kayitlar: OkunanKayit[];
  sorunlar: Sorun[];
  /** Duplicate heading or no kayıt-no heading: nothing in this tab may be written. */
  tabloSaltOkunur: boolean;
  /** Schema fields with no column in the sheet: their commands refuse with `sutun_yok`. */
  eksikAlanlar: string[];
  /** Sheet columns no field claims. Kept as they are and never written. */
  bilinmeyenSutunlar: { sutun: number; baslik: string }[];
  /** Non-blank rows with no number: they are inbox items, and kept here with their cells so an importer can still carry them. */
  numarasizKayitlar?: OkunanKayit[];
}

const bosSatir = (satir: readonly Deger[]): boolean =>
  satir.every((h) => h === null || h === undefined || (typeof h === "string" ? hucreBos(h) : false));

/**
 * Turns the cells of one tab into records. `hucreler`
 * starts at sheet row 1. Pure: no plug, no clock. Rules:
 * - a duplicate heading makes the tab read-only (rows are still shown, first column wins);
 * - no kayıt-no heading makes the tab read-only and yields no records (no identity);
 * - a non-blank row without a number is an inbox item, not a record;
 * - a kayıt no found on several rows makes all of those rows read-only, with one inbox item;
 * - a value that cannot be read for its type stays text, the field is flagged, one inbox item;
 * - AYRINTI must be a JSON object, and its `_no` must equal the row's number.
 */
export function kayitlariOku(hucreler: readonly (readonly Deger[])[], alanlar: readonly AlanBaslik[], secenek: TabloSecenek = {}): TabloOkuma {
  const baslikSatiri = secenek.baslikSatiri ?? 1;
  const veri = secenek.veriBaslangici ?? baslikSatiri + 1;
  const sorunlar: Sorun[] = [];
  const baslikHam = hucreler[baslikSatiri - 1] ?? [];
  const es = baslikEsleGevsek(
    baslikHam.map((h) => (h === null || h === undefined ? "" : String(h))),
    alanlar,
  );
  const bulunan = new Set(es.eslesen.map((e) => e.alan));
  const cikti: TabloOkuma = {
    kayitlar: [],
    numarasizKayitlar: [],
    sorunlar,
    tabloSaltOkunur: false,
    // A heading with a placeholder (`<büro> KLASÖRÜ`) is a family of columns, one per büro: it is never "missing" as a whole.
    eksikAlanlar: alanlar.filter((a) => !bulunan.has(a.alan) && !a.basliklar.some((b) => b.includes("<"))).map((a) => a.alan),
    bilinmeyenSutunlar: es.bilinmeyen.map((i) => ({ sutun: i, baslik: String(baslikHam[i] ?? "") })),
  };

  if (es.yinelenen.length) {
    cikti.tabloSaltOkunur = true;
    sorunlar.push({ tur: "baslik_yinelenen", basliklar: es.yinelenen });
  }

  const kayitAlani = secenek.kayitAlani ?? alanlar.find((a) => a.tur === "kayitNo")?.alan;
  const kimlikAlanlari = secenek.bilesik ?? (kayitAlani ? [kayitAlani] : []);
  if (!kimlikAlanlari.length || !kimlikAlanlari.every((a) => bulunan.has(a))) {
    cikti.tabloSaltOkunur = true;
    sorunlar.push({ tur: "kayit_basligi_yok" });
    return cikti;
  }

  const tur = new Map(alanlar.map((a) => [a.alan, a.tur]));
  const ayrintiVar = bulunan.has("ayrinti") && tur.get("ayrinti") === "json";

  for (let i = veri - 1; i < hucreler.length; i++) {
    const satirHam = hucreler[i] ?? [];
    if (bosSatir(satirHam)) continue;
    const sheetSatiri = i + 1;
    const alanlarSatir: Record<string, Okunan> = {};
    for (const e of es.eslesen) alanlarSatir[e.alan] = degerOku(tur.get(e.alan), satirHam[e.sutun]);

    const parcalar = kimlikAlanlari.map((a) => (alanlarSatir[a]?.ham ?? "").trim());
    if (parcalar.some((p) => p === "")) {
      sorunlar.push({ tur: "numarasiz_satir", satir: sheetSatiri });
      cikti.numarasizKayitlar?.push({ kayitNo: "", satir: sheetSatiri, alanlar: alanlarSatir, saltOkunur: true, nedenler: ["tablo"] });
      continue;
    }
    const kayitNo = secenek.bilesik ? parcalar.join("/") : String(alanlarSatir[kimlikAlanlari[0] ?? ""]?.deger ?? parcalar[0]);
    const nedenler: SaltOkunurNeden[] = [];
    if (cikti.tabloSaltOkunur) nedenler.push("tablo");

    for (const e of es.eslesen) {
      const o = alanlarSatir[e.alan];
      if (o && !o.ok) sorunlar.push({ tur: "deger_okunamadi", satir: sheetSatiri, kayitNo, alan: e.alan });
    }

    if (ayrintiVar) {
      const a = alanlarSatir.ayrinti;
      if (a && a.ham !== "") {
        if (!a.ok || a.deger === null || typeof a.deger !== "object" || Array.isArray(a.deger)) {
          nedenler.push("ayrinti_bozuk");
          sorunlar.push({ tur: "ayrinti_bozuk", satir: sheetSatiri, kayitNo });
        } else {
          const no = (a.deger as Record<string, unknown>)._no;
          if (typeof no === "string" && kayitAnahtari(no) !== kayitAnahtari(kayitNo)) {
            nedenler.push("ayrinti_no_uyusmuyor");
            sorunlar.push({ tur: "ayrinti_no_uyusmuyor", satir: sheetSatiri, kayitNo });
          }
        }
      }
    }
    cikti.kayitlar.push({ kayitNo, satir: sheetSatiri, alanlar: alanlarSatir, saltOkunur: nedenler.length > 0, nedenler });
  }

  if (secenek.tekil !== false) {
    const grup = new Map<string, OkunanKayit[]>();
    for (const k of cikti.kayitlar) {
      const a = kayitAnahtari(k.kayitNo);
      grup.set(a, [...(grup.get(a) ?? []), k]);
    }
    for (const liste of grup.values()) {
      if (liste.length < 2) continue;
      for (const k of liste) {
        k.saltOkunur = true;
        if (!k.nedenler.includes("yinelenen_kayit_no")) k.nedenler.push("yinelenen_kayit_no");
      }
      sorunlar.push({ tur: "kayit_no_yinelenen", kayitNo: liste[0]?.kayitNo ?? "", satirlar: liste.map((k) => k.satir) });
    }
  }
  return cikti;
}

/** The reason of the log line that brings a removed record back. */
export const GERI_GETIRILDI = "Geri getirildi";

/** The numbers a SİLİNENLER log has retired. A retired number is never issued again, even if its source row is gone. */
export function emekliNumaralar(silinenler: TabloOkuma, kayitAlani = "kayit"): Set<string> {
  const s = new Set<string>();
  for (const k of silinenler.kayitlar) {
    const n = k.alanlar[kayitAlani]?.ham ?? "";
    // the log is in the order things happened: a later "Geri getirildi" lifts the retirement, a later removal sets it again
    if (n && String(k.alanlar.neden?.ham ?? "") === GERI_GETIRILDI) s.delete(kayitAnahtari(n));
    else if (n) s.add(kayitAnahtari(n));
  }
  return s;
}
