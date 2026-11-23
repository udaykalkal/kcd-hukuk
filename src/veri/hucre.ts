import type { Deger } from "../cekirdek/kayit";
import { degerOku } from "./deger";

/** Types the executor never compares: the program rewrites them with every write (docs/MIMARI.md §4). */
const KARSILASTIRILMAZ = new Set(["damga", "formul", "turetilmis"]);

export function karsilastirilir(tur: string | undefined): boolean {
  return !(tur && KARSILASTIRILMAZ.has(tur));
}

/**
 * A cell as a comparable string, by the schema's type: 1.250,50 and 1250.5 are one amount, 22.11.2026 and the sheet
 * serial of that day are one date, "Evet" and true are one answer. Text compares after trimming and NFC. An empty cell
 * and a placeholder (`-`, `N/A`) are the same empty. Two values are "the same cell" iff their canonical strings match.
 */
export function kanonik(tur: string | undefined, deger: Deger | undefined): string {
  const o = degerOku(tur, deger);
  if (o.deger === null) return "";
  if (!o.ok) return `m:${o.ham}`;
  return `${tur ?? "metin"}:${JSON.stringify(o.deger)}`;
}

const METIN_TURLERI = new Set(["metin", "telefon", "kayitNo", "eposta", "secim", "coklu", "json"]);

/**
 * What goes into the cell. Sheets parses what is typed (USER_ENTERED): a text that looks like a formula, a number, a
 * date or a yes/no would change meaning, and a leading zero would be lost. A text field is therefore written with a
 * leading apostrophe whenever it could be parsed; the apostrophe is not stored, so the cell holds exactly the text
 * (docs/sozlesme/genel.md §6.2 `metin`). Other types are written as the planner built them.
 */
export function yazilacak(tur: string | undefined, deger: Deger): Deger {
  if (typeof deger !== "string") return deger;
  const metinMi = tur === undefined || METIN_TURLERI.has(tur) || tur.startsWith("bag:");
  if (!metinMi || deger === "") return deger;
  const riskli = /^[=+\-@']/.test(deger) || /^[\d.,\s/:%-]+$/.test(deger) || /^(true|false|doğru|yanlış)$/i.test(deger.trim());
  return riskli ? `'${deger}` : deger;
}
