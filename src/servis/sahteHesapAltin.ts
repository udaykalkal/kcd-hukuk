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
import { hesapSonucu } from "../alan/hesap/sonuc";
import { liraMetni } from "../cekirdek/para";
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

/** What the golden file printed, as lines and rules, whichever engine made it (the shape of the three engines' own answers). */
function altindanSatirlar(g: { sonuc: Record<string, unknown> }): { buyuk: string; alt?: string; ikinci?: string; kalemler: string[]; satirlar: { ne: string; kural?: string }[]; dayanak: string[]; uyarilar: string[] } {
  const s = g.sonuc as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  if (s.cikti) return { buyuk: s.cikti.buyuk, alt: s.cikti.alt, ikinci: s.cikti.ikinci, kalemler: [], satirlar: s.cikti.satirlar.map((x: { metin: string; kural: string }) => ({ ne: x.metin, kural: x.kural })), dayanak: s.cikti.dayanak, uyarilar: s.cikti.uyarilar };
  if (s.sonuc) return { buyuk: s.sonuc.buyuk, alt: s.sonuc.alt, kalemler: (s.sonuc.kalemler ?? []).map((k: { ad: string; deger: string }) => `${k.ad}|${k.deger}`), satirlar: s.satirlar.map((x: { ne: string; kural?: string }) => ({ ne: x.ne, ...(x.kural ? { kural: x.kural } : {}) })), dayanak: s.dayanak, uyarilar: s.uyarilar };
  return { buyuk: s.buyuk, alt: s.alt, ikinci: s.ikinci, kalemler: [], satirlar: (s.adimlar as string[]).map((x) => ({ ne: x })), dayanak: [], uyarilar: [] };
}

/**
 * 20-K-06: the problems of one calculator's `hesapSonucu` against its golden file (empty list: none). Amounts equal today's
 * printed figures, every step with an amount carries it, every step with a rule names it, `okumalar` names only tables the
 * calculator declares and is not empty when it declares some.
 */
export function sonucSorunlari(h: HesapTanimi): string[] {
  const sorun: string[] = [];
  const g = altinOku(h.id) as { sonuc: Record<string, unknown> };
  const a = altindanSatirlar(g);
  const r = hesapSonucu(h.id, sahteGirdi(h), tabloOkumaci(sahteTabloDeposu(), BUGUN), BUGUN);
  if (!r.ok) return [`refused: ${r.metin}`];
  if (r.buyuk !== a.buyuk) sorun.push(`buyuk ${r.buyuk} != ${a.buyuk}`);
  if ((r.alt ?? undefined) !== (a.alt ?? undefined)) sorun.push("alt differs");
  if ((r.ikinci?.buyuk ?? undefined) !== (a.ikinci ?? undefined)) sorun.push("ikinci differs");
  if (JSON.stringify(r.kalemler.map((k) => `${k.ad}|${k.deger}`)) !== JSON.stringify(a.kalemler)) sorun.push("kalemler differ");
  if (JSON.stringify(r.dayanak) !== JSON.stringify(a.dayanak)) sorun.push("dayanak differs");
  if (JSON.stringify(r.uyarilar) !== JSON.stringify(a.uyarilar)) sorun.push("uyarilar differ");
  if (r.adimlar.length !== a.satirlar.length) sorun.push(`steps ${r.adimlar.length} != ${a.satirlar.length}`);
  r.adimlar.forEach((x, i) => {
    const e = a.satirlar[i];
    if (!e) return;
    if (x.no !== i + 1) sorun.push(`step ${i + 1}: no ${x.no}`);
    if (x.ne !== e.ne) sorun.push(`step ${i + 1}: text differs`);
    if (e.kural !== undefined && x.dayanak !== e.kural) sorun.push(`step ${i + 1}: rule not named`);
    const yazili = x.ne.match(/-?\d{1,3}(?:\.\d{3})*,\d{2} TL/g) ?? [];
    if (JSON.stringify(x.tutarlar.map((k) => `${k < 0 ? "-" : ""}${liraMetni(Math.abs(k) as typeof k)} TL`)) !== JSON.stringify(yazili)) sorun.push(`step ${i + 1}: amounts differ from the printed ones`);
    if (yazili.length > 0 && (x.tutar === undefined || !x.tutarlar.includes(x.tutar))) sorun.push(`step ${i + 1}: has an amount, carries none`);
    if (yazili.length === 0 && x.tutar !== undefined) sorun.push(`step ${i + 1}: carries an amount the line does not print`);
  });
  const okunan = new Set(r.okumalar.map((o) => o.tablo));
  for (const t of okunan) if (!h.tablolar.includes(t)) sorun.push(`read ${t}, which the catalogue does not list`);
  if (h.tablolar.length > 0 && okunan.size === 0) sorun.push("declares tables but read none");
  return sorun;
}
