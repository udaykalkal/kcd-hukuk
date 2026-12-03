import { kurusOku, liraMetni, type Kurus } from "../../cekirdek/para";
import { RESMI_TABLOLAR } from "../hukuk/tablolar";
import { digerHesap } from "./digerIndeks";
import { hesapModulu } from "./dizin";
import { hesaplaSayfa, type HesapGorunum, type HesTablo } from "./hesapSayfa";
import { isCezaHesabi } from "./isCezaIndeks";
import type { Alan, Hesap, HesapTanim } from "./isCezaKit";
import type { Girdi } from "./modul";
import type { HesapDonus } from "./ortak";
import type { HesapOkumaci } from "./tabloOkumaci";
import { tarifeGunu } from "../hukuk/tarifeGunu";
import { yillikVergiTablosu } from "../hukuk/vergiTarifeYili";

/**
 * What a lawyer typed into one calculator: the fields by name, and the rows of the module forms' lists. For the two bordro
 * calculators `alanlar.bordroYili` is the form's own "Bordro yılı" (default: the year of the calculation day).
 */
export interface HesapGirdisi {
  alanlar: Readonly<Record<string, string>>;
  listeler?: Readonly<Record<string, string[][]>>;
  /** Temporary figures for this calculation only (20-K-09): `"<tablo>|<değer adı>"` → text, for the tables an engine reads by value name. A table-fed FIELD is overridden by typing it. */
  gecici?: Readonly<Record<string, string>>;
}

/** The engine's own answer, before the one result shape (20-K-06) is made of it. */
export type YurutSonuc =
  | { tur: "MOD"; sonuc: HesapDonus }
  | { tur: "GEN"; ham: Record<string, string>; sonuc: Hesap }
  | { tur: "HES"; sonuc: HesapGorunum };

/**
 * The fields of a general calculator as its engine gets them: what the lawyer typed wins; a field fed by a table is read
 * through the table reader with the calculation's own day. (The reading the Hesapla screens did on their own, moved here.)
 */
export function genelHam(tanim: HesapTanim, girdi: Readonly<Record<string, string>>, okuma: HesapOkumaci, gun: string): { ham: Record<string, string>; aylikAsgari: Kurus[] | undefined; bordroYok: boolean } {
  const bordro = tanim.id === "bruttennete" || tanim.id === "nettenbrute";
  const yil = girdi.bordroYili ?? gun.slice(0, 4);
  const tarihli = bordro && okuma.donemliMi("asgari-ucret");
  const aylik = tarihli ? okuma.aylikAsgari(yil) : null;
  const vergiYili = bordro ? yil : girdi.yil ?? (girdi.satisGun ?? girdi.satis ?? "").slice(0, 4);
  const aylikMetin = aylik?.map((k) => liraMetni(k));

  /** The value a table row holds, as the lawyer would type it. A rate table is read by the day the form names, or whole as lines when the value is "*". */
  function tablodan(a: Alan, donemi: (ad: string) => string): string | undefined {
    const t = a.tablo;
    if (!t) return undefined;
    if (t.ad === "kidem-tavani" || RESMI_TABLOLAR.find((x) => x.ad === t.ad)?.tur === "oran") {
      if (t.deger === "*") return okuma.satirMetinleri(t.ad);
      const g = t.donem ? donemi(t.donem) : "";
      if (!g) return undefined;
      return okuma.metin(t.ad, g, t.ad === "kidem-tavani" ? t.deger : undefined);
    }
    return okuma.metin(t.ad, gun, t.deger);
  }

  function deger(a: Alan): string {
    if (tarihli && a.ad === "asgari") return aylikMetin?.[Number(girdi.ilkAy ?? 1) - 1] ?? "";
    if (Object.prototype.hasOwnProperty.call(girdi, a.ad)) return girdi[a.ad] ?? "";
    if (a.tablo && yillikVergiTablosu(a.tablo.ad)) {
      if (!/^\d{4}$/.test(vergiYili)) return "";
      return okuma.metin(a.tablo.ad, `${vergiYili}-01-01`, a.tablo.deger) ?? "";
    }
    const donemi = (ad: string): string => {
      const f = tanim.alanlar.find((x) => x.ad === ad);
      return f ? deger(f) : "";
    };
    return tablodan(a, donemi) ?? a.varsayilan ?? (a.tur === "evet" ? "hayir" : "");
  }
  const ham: Record<string, string> = {};
  for (const a of tanim.alanlar) {
    ham[a.ad] = deger(a);
    if (a.kaynakIsareti) ham[`${a.ad}Kaynak`] = Object.prototype.hasOwnProperty.call(girdi, a.ad) ? "yazilan" : "tablo";
  }
  if (bordro && !Object.prototype.hasOwnProperty.call(girdi, "tavan") && /^\d{4}$/.test(yil)) {
    // the SGK ceiling of each month (R-4): a July ceiling is read for the months it holds; handed over only when it changes inside the year
    const ilk = Math.min(12, Math.max(1, Math.trunc(Number(girdi.ilkAy ?? "1")) || 1));
    const tavanlar: number[] = [];
    for (let m = 1; m <= 12; m++) {
      const t = okuma.oku("sgk-parametreleri", `${yil}-${String(m).padStart(2, "0")}-01`, "SGK aylık prim tavanı");
      if (!t || t.sonrasi) break;
      tavanlar.push(t.deger);
    }
    if (tavanlar.length === 12 && new Set(tavanlar.slice(ilk - 1)).size > 1) ham.tavanAylik = tavanlar.join(";");
  }
  const ayKurus = aylikMetin?.map((v) => kurusOku(v)).flatMap((k) => (k.ok ? [k.deger] : []));
  return { ham, aylikAsgari: ayKurus, bordroYok: tarihli && (!ayKurus || ayKurus.length !== 12) };
}

/** The two page calculators: the table texts they are given, read for the form's day. */
function sayfaTablosu(arac: "bilirkisi" | "asgari", alan: Readonly<Record<string, string>>, okuma: HesapOkumaci, gun: string): HesTablo {
  const tablo: HesTablo = {};
  if (arac === "bilirkisi") {
    const taban = okuma.metin("bilirkisi", gun, "Taban ücret");
    const saat = okuma.metin("bilirkisi", gun, "Saat ücreti");
    if (taban !== undefined) tablo.blkTaban = taban;
    if (saat !== undefined) tablo.blkSaat = saat;
    return tablo;
  }
  const donem = alan.tarih ? alan.tarih : gun;
  const asgari = okuma.metin("asgari-ucret", donem, "Brüt asgari ücret");
  if (asgari !== undefined) tablo.asgariBrut = asgari;
  // the ceiling follows the form's day (20-K-04; it was the newest period): no period for that day, no ceiling shown
  const tavan = okuma.metin("kidem-tavani", donem, "Kıdem tazminatı tavanı");
  if (tavan !== undefined) tablo.kidemTavan = tavan;
  return tablo;
}

/** Runs one calculator of the catalogue on what was typed, reading every table through `okuma` (contract C-tablo). Null for an unknown id. */
export function hesapYurut(id: string, girdi: HesapGirdisi, okuma: HesapOkumaci, gun: string): YurutSonuc | null {
  okuma.geciciBagla(girdi.gecici ?? {});
  okuma.tarifeBagla((tablo, alan) => tarifeGunu(id, girdi.alanlar, tablo, gun, alan, okuma.tarifeOnaylari()));
  const modul = hesapModulu(id);
  if (modul) {
    const g: Girdi = { alanlar: { ...girdi.alanlar }, listeler: { ...(girdi.listeler ?? {}) } };
    return { tur: "MOD", sonuc: modul.hesapla(g, okuma, gun) };
  }
  const genel = isCezaHesabi(id) ?? digerHesap(id);
  if (genel) {
    const { ham, aylikAsgari, bordroYok } = genelHam(genel, girdi.alanlar, okuma, gun);
    const sonuc: Hesap = bordroYok ? { ok: false, metin: "Seçilen bordro yılı için tüm aylarda geçerli onaylı brüt tutar gerekli." } : genel.hesapla(ham, aylikAsgari, gun);
    return { tur: "GEN", ham, sonuc };
  }
  if (id === "bilirkisi" || id === "asgari") {
    const alan: Record<string, string> = { ...(id === "bilirkisi" ? { mod: "resmi", kisi: "gercek", saat: "" } : { brut: "" }), ...girdi.alanlar };
    const resmi = id === "bilirkisi" && alan.mod === "resmi";
    if (resmi && okuma.bozukMu("bilirkisi")) return { tur: "HES", sonuc: { ok: false, metin: "Bilirkişi tablosu okunamadı. Resmî tabloları kontrol edin.", adimlar: [] } };
    return { tur: "HES", sonuc: hesaplaSayfa(id, alan, sayfaTablosu(id, alan, okuma, gun), (tur, g) => okuma.bilirkisiSatiri(tur, g)) };
  }
  return null;
}
