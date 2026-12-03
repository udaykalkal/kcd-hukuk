import { kayitTuru, type HesapOkuma } from "../hukuk/hesapDonemi";
import type { HesapSonucu } from "./sonuc";
import { hesapKatalogu, type HesapTanimi } from "./sorguKatalog";

/**
 * 20-K-05: the note a saved calculation becomes, in ONE format for all 74 calculators: "<ad> hesabı", "Sonuç: …", one
 * "<etiket> = <değer>" line per typed field, the steps, the basis, the tariff days; and the note's type column
 * (`tur`) carrying what it read (`kayitTuru`: the table, the day, the period that answered; a calculation that read no table
 * says so as data). Pass `metin` and `tur` to `notEkle`.
 */
export interface KayitNotu {
  metin: string;
  tur: string;
  okumalar: HesapOkuma[];
}

/** The title line of a note and of a print: "<ad> hesabı" (a name that already ends so is not doubled). */
export const hesapBasligi = (ad: string): string => (ad.endsWith(" hesabı") ? ad : `${ad} hesabı`);

/** The first characters of the one machine-readable line of a note. */
const BLOK = "Kayıt verisi (değiştirmeyin): ";
const BORDRO_YILI = "Bordro yılı";
const BORDRO = new Set(["bruttennete", "nettenbrute"]);

/** A saved note as a lawyer reads it: without the machine line. */
export const notuGoster = (metin: string): string => (metin.includes(BLOK) ? metin.split("\n").filter((s) => !s.startsWith(BLOK)).join("\n") : metin);

/** What a note keeps besides the typed fields: the rows of the form's lists (R-1) and the payroll year (R-35). */
export interface NotEki {
  listeler?: Readonly<Record<string, string[][]>>;
  bordroYili?: string;
}

/** A calculator whose form has a list (its rows live outside the typed fields): an old note without the machine line lost them. */
const listeliMi = (h: HesapTanimi): boolean => h.alanlar.some((a) => a.tur === "liste");

/**
 * The note: the human lines, then (for a calculator with lists) ONE machine line that carries every list row and every
 * multi-line text, so the note reopens as it was typed. `blok: false` gives the paragraph a lawyer copies, without the machine line.
 */
export function hesapNotu(h: HesapTanimi, girdi: Readonly<Record<string, string>>, sonuc: HesapSonucu, ek: NotEki = {}, blok = true): KayitNotu {
  const satirlar: string[] = [hesapBasligi(h.ad), `Sonuç: ${sonuc.buyuk}${sonuc.alt ? ` (${sonuc.alt})` : ""}`];
  if (sonuc.ikinci) satirlar.push(`Ayrıca: ${sonuc.ikinci.buyuk}`);
  const metinler: Record<string, string> = {};
  for (const a of h.alanlar) {
    const v = (girdi[a.ad] ?? "").trim();
    if (!v) continue;
    // a list kept as text (mahsup, destek …) and any multi-line value go into the machine line; one-line fields stay readable lines
    if (v.includes("\n") || a.tur === "liste") metinler[a.ad] = v;
    else satirlar.push(`${a.etiket} = ${v}`);
  }
  if (BORDRO.has(h.id) && ek.bordroYili) satirlar.push(`${BORDRO_YILI} = ${ek.bordroYili}`);
  satirlar.push(...sonuc.uyarilar);
  satirlar.push(...sonuc.adimlar.map((x) => (x.dayanak ? `${x.ne} (${x.dayanak})` : x.ne)));
  const dayanak = [...sonuc.dayanak, ...sonuc.tarifeGunleri];
  if (dayanak.length > 0) satirlar.push(`Dayanak: ${dayanak.join("; ")}`);
  if (blok && (listeliMi(h) || Object.keys(metinler).length > 0)) {
    const listeler = Object.fromEntries(Object.entries(ek.listeler ?? {}).map(([ad, r]) => [ad, r.filter((x) => x.some((c) => c.trim() !== ""))]).filter(([, r]) => (r as string[][]).length > 0));
    satirlar.push(`${BLOK}${JSON.stringify({ s: 1, id: h.id, liste: listeler, metin: metinler })}`);
  }
  return { metin: satirlar.join("\n"), tur: kayitTuru(sonuc.okumalar), okumalar: sonuc.okumalar };
}

export interface CozulenNot {
  id: string;
  girdi: Record<string, string>;
  eskiSonuc: string;
  /** The rows of the form's lists, as saved (a note written before 2.22 has none). */
  listeler?: Record<string, string[][]>;
  /** What the note could not keep: an old note of a calculator with lists opens marked, never as a clean replay. */
  eksik?: string;
}

/** A calculation read back from its note (all formats are this one): the calculator, the typed fields and the list rows. Null for another kind of note. */
export function hesapNotunuCoz(metin: string): CozulenNot | null {
  const satirlar = metin.split("\n");
  const ilk = (satirlar[0] ?? "").trim();
  if (!ilk.endsWith(" hesabı")) return null;
  const adaylar = [ilk, ilk.slice(0, -" hesabı".length), ...(ilk.endsWith(" hesabı hesabı") ? [ilk.slice(0, -" hesabı".length)] : [])];
  const h = hesapKatalogu().find((x) => adaylar.includes(x.ad));
  if (!h) return null;
  const girdi: Record<string, string> = {};
  let listeler: Record<string, string[][]> | undefined;
  let blokVar = false;
  let eksik: string | undefined;
  for (const s of satirlar.slice(1)) {
    if (s.startsWith(BLOK)) {
      blokVar = true;
      try {
        const b = JSON.parse(s.slice(BLOK.length)) as { liste?: Record<string, string[][]>; metin?: Record<string, string> };
        const gecerli = (x: unknown): x is string[][] => Array.isArray(x) && x.every((r) => Array.isArray(r) && r.every((c) => typeof c === "string"));
        listeler = Object.fromEntries(Object.entries(b.liste ?? {}).filter(([ad, r]) => gecerli(r) && h.alanlar.some((a) => a.ad === ad)));
        for (const [ad, v] of Object.entries(b.metin ?? {})) if (typeof v === "string" && h.alanlar.some((a) => a.ad === ad)) girdi[ad] = v;
      } catch {
        eksik = "eksik: kayıt verisi okunamadı";
      }
      continue;
    }
    const i = s.indexOf(" = ");
    if (i < 1) continue;
    const etiket = s.slice(0, i).trim();
    if (BORDRO.has(h.id) && etiket === BORDRO_YILI) {
      if (girdi.bordroYili === undefined) girdi.bordroYili = s.slice(i + 3).trim();
      continue;
    }
    const alan = h.alanlar.find((a) => a.etiket === etiket);
    if (alan && girdi[alan.ad] === undefined) girdi[alan.ad] = s.slice(i + 3).trim();
  }
  if (Object.keys(girdi).length === 0 && !listeler) return null;
  if (!blokVar && listeliMi(h)) eksik = "eksik: liste satırları kaydedilmemiş";
  return { id: h.id, girdi, eskiSonuc: (satirlar.find((s) => s.startsWith("Sonuç: ")) ?? "").slice("Sonuç: ".length), ...(listeler ? { listeler } : {}), ...(eksik ? { eksik } : {}) };
}
