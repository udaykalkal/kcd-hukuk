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

export function hesapNotu(h: HesapTanimi, girdi: Readonly<Record<string, string>>, sonuc: HesapSonucu): KayitNotu {
  const satirlar: string[] = [`${h.ad} hesabı`, `Sonuç: ${sonuc.buyuk}${sonuc.alt ? ` (${sonuc.alt})` : ""}`];
  if (sonuc.ikinci) satirlar.push(`Ayrıca: ${sonuc.ikinci.buyuk}`);
  for (const a of h.alanlar) {
    const v = (girdi[a.ad] ?? "").trim();
    if (v && a.tur !== "liste" && !v.includes("\n")) satirlar.push(`${a.etiket} = ${v}`);
  }
  satirlar.push(...sonuc.uyarilar);
  satirlar.push(...sonuc.adimlar.map((x) => (x.dayanak ? `${x.ne} (${x.dayanak})` : x.ne)));
  const dayanak = [...sonuc.dayanak, ...sonuc.tarifeGunleri];
  if (dayanak.length > 0) satirlar.push(`Dayanak: ${dayanak.join("; ")}`);
  return { metin: satirlar.join("\n"), tur: kayitTuru(sonuc.okumalar), okumalar: sonuc.okumalar };
}

/** A calculation read back from its note (all three old formats are this one): the calculator and the typed fields. Null for another kind of note. */
export function hesapNotunuCoz(metin: string): { id: string; girdi: Record<string, string>; eskiSonuc: string } | null {
  const satirlar = metin.split("\n");
  const ilk = (satirlar[0] ?? "").trim();
  if (!ilk.endsWith(" hesabı")) return null;
  const ad = ilk.slice(0, -" hesabı".length);
  const h = hesapKatalogu().find((x) => !x.paket && x.ad === ad);
  if (!h) return null;
  const girdi: Record<string, string> = {};
  for (const s of satirlar.slice(1)) {
    const i = s.indexOf(" = ");
    if (i < 1) continue;
    const alan = h.alanlar.find((a) => a.etiket === s.slice(0, i).trim());
    if (alan && girdi[alan.ad] === undefined) girdi[alan.ad] = s.slice(i + 3).trim();
  }
  if (Object.keys(girdi).length === 0) return null;
  return { id: h.id, girdi, eskiSonuc: (satirlar.find((s) => s.startsWith("Sonuç: ")) ?? "").slice("Sonuç: ".length) };
}
