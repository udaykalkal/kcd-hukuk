import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { digerHesap } from "../alan/hesap/digerIndeks";
import { hesapModulu } from "../alan/hesap/dizin";
import { isCezaHesabi } from "../alan/hesap/isCezaIndeks";
import { sahteGirdi } from "../alan/hesap/sahteHesapGirdi";
import { sahteTabloDeposu } from "../alan/hesap/sahteTablolar";
import type { HesapTanimi } from "../alan/hesap/sorguKatalog";
import { hesapYurut } from "../alan/hesap/hesapYurut";
import { tabloOkumaci } from "../alan/hesap/tabloOkumaci";
import { eskiGenel, eskiGorunum, eskiModul, eskiSayfa } from "./sahteHesapEskiYol";

/**
 * 20-K-03, the safety net: for each of the 74 calculators one fixed input and today's FULL printed result, read with the
 * made-up tables the old way (what the screens did before every read went through `tabloDegeri`). The files are in
 * `src/alan/hesap/altin/<id>.json`. `HESAP_ALTIN_YAZ=1 npx vitest run src/servis/hesapAltin.test.ts` writes them; a normal run
 * compares. A golden file is changed only by a task that says a printed figure changes.
 */
export const BUGUN = "2026-11-23";
export const ALTIN_KLASOR = fileURLToPath(new URL("../alan/hesap/altin/", import.meta.url));
const yol = (id: string): string => `${ALTIN_KLASOR}${id}.json`;

/** Today's way: the screens' own table reading (copied in `sahteHesapEskiYol.ts`). */
export function eskiYolSonucu(h: HesapTanimi): unknown {
  const depo = sahteTabloDeposu();
  const g = eskiGorunum(depo);
  const girdi = sahteGirdi(h);
  if (h.ekran === "MOD") {
    const m = hesapModulu(h.id);
    if (!m) throw new Error("no module");
    return { girdi, sonuc: eskiModul(m, girdi, g, BUGUN) };
  }
  if (h.ekran === "GEN") {
    const t = isCezaHesabi(h.id) ?? digerHesap(h.id);
    if (!t) throw new Error("no calculator");
    const { ham, sonuc } = eskiGenel(t, girdi.alanlar, g, BUGUN);
    return { girdi: girdi.alanlar, ham, sonuc };
  }
  return { girdi: girdi.alanlar, sonuc: eskiSayfa(h.id as "asgari" | "bilirkisi", girdi.alanlar, g, BUGUN) };
}

/** The new way: every table read goes through the one reader (`tabloOkumaci` → `tabloDegeri`) with the calculation's day. */
export function yeniYolSonucu(h: HesapTanimi): unknown {
  const girdi = sahteGirdi(h);
  const y = hesapYurut(h.id, girdi, tabloOkumaci(sahteTabloDeposu(), BUGUN), BUGUN);
  if (!y) throw new Error("no calculator");
  if (y.tur === "MOD") return { girdi, sonuc: y.sonuc };
  if (y.tur === "GEN") return { girdi: girdi.alanlar, ham: y.ham, sonuc: y.sonuc };
  return { girdi: girdi.alanlar, sonuc: y.sonuc };
}

export function altinOku(id: string): unknown {
  return JSON.parse(readFileSync(yol(id), "utf8")) as unknown;
}

export const json = (x: unknown): unknown => JSON.parse(JSON.stringify(x)) as unknown;
export const altinYolu = yol;
