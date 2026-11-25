import { baslikNorm } from "../../cekirdek/metin";
import type { TakvimOgesi } from "./ogeler";

export type CakismaTuru = "ayni_saat" | "uzak_sehir";

/** Two entries a person cannot both keep. */
export interface Cakisma {
  tur: CakismaTuru;
  gun: string;
  /** The ids of the two entries (the earlier one first). */
  a: string;
  b: string;
  /** The people both entries concern. */
  kisiler: string[];
}

const dk = (saat: string): number => Number(saat.slice(0, 2)) * 60 + Number(saat.slice(3, 5));

/** The city of a court: its first word, when that is a name (no digit, no dot). `Konya 2. Asliye Ticaret Mahkemesi` gives `konya`. */
export function sehir(mahkeme: string): string {
  const ilk = mahkeme.trim().split(/\s+/)[0] ?? "";
  return /[\d.]/.test(ilk) ? "" : baslikNorm(ilk);
}

/** The gap under which two hearings in two cities cannot both be reached, in minutes. */
export const YOL_DK = 180;

/**
 * The clashes among entries. Only hearings and toplantılar with an hour count, each as 60 minutes: the same person in two
 * of them that overlap is "ayni_saat"; the same person in two hearings of one day, in different cities, starting under
 * 3 hours apart, is "uzak_sehir". A süre whose last day is a weekend or a holiday is not a clash (the süre rules move it)
 * and a görev takes no hour of the person, so neither is looked at.
 */
export function cakismalar(ogeler: readonly TakvimOgesi[]): Cakisma[] {
  const adaylar = ogeler.filter((o) => (o.tur === "durusma" || o.tur === "toplanti") && o.saat !== undefined);
  const cikti: Cakisma[] = [];
  for (let i = 0; i < adaylar.length; i++) {
    for (let j = i + 1; j < adaylar.length; j++) {
      const x = adaylar[i];
      const y = adaylar[j];
      if (!x || !y || x.gun !== y.gun || x.saat === undefined || y.saat === undefined) continue;
      const ortak = x.kisiler.filter((k) => y.kisiler.some((l) => baslikNorm(l) === baslikNorm(k)));
      if (ortak.length === 0) continue;
      const [ilk, son] = dk(x.saat) <= dk(y.saat) ? [x, y] : [y, x];
      const s1 = dk(ilk.saat ?? "00:00");
      const s2 = dk(son.saat ?? "00:00");
      let tur: CakismaTuru | null = null;
      if (s2 < s1 + (ilk.sureDk || 60)) tur = "ayni_saat";
      else if (ilk.tur === "durusma" && son.tur === "durusma") {
        const a = sehir(ilk.yer);
        const b = sehir(son.yer);
        if (a !== "" && b !== "" && a !== b && s2 - s1 < YOL_DK) tur = "uzak_sehir";
      }
      if (tur) cikti.push({ tur, gun: x.gun, a: ilk.id, b: son.id, kisiler: ortak });
    }
  }
  return cikti;
}

/** For each entry that is in a clash, one sentence per clash: what the other entry is and why it is trouble. */
export function cakismaMetinleri(c: readonly Cakisma[], ogeler: readonly TakvimOgesi[]): Map<string, string[]> {
  const bul = (id: string) => ogeler.find((o) => o.id === id);
  const cikti = new Map<string, string[]>();
  const ekle = (id: string, metin: string) => cikti.set(id, [...(cikti.get(id) ?? []), metin]);
  for (const k of c) {
    const a = bul(k.a);
    const b = bul(k.b);
    if (!a || !b) continue;
    const kim = k.kisiler.join(", ");
    const tarif = (o: TakvimOgesi) => `${o.saat ?? ""} ${o.baslik}`.trim();
    const onEk = k.tur === "ayni_saat" ? "Aynı saatte" : "Aynı gün başka şehirde, 3 saatten az arayla";
    ekle(a.id, `${onEk}: ${tarif(b)} (${kim})`);
    ekle(b.id, `${onEk}: ${tarif(a)} (${kim})`);
  }
  return cikti;
}
