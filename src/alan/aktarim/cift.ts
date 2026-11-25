import { anahtar } from "../yazim/harf";
import { adCiftleri, kismiIndeksiKur, temizAd } from "./eslesme";

type Ad = { id: string; ad: string };

/** Every pair of the müvekkil a typed label fits (two or more): the one rule of "a label that fits several". The import calls it row by row. */
export function etiketAdayCiftleri(adaylar: readonly Ad[]): [Ad, Ad][] {
  const cikti: [Ad, Ad][] = [];
  for (let i = 0; i < adaylar.length; i++) for (let j = i + 1; j < adaylar.length; j++) cikti.push([adaylar[i] as Ad, adaylar[j] as Ad]);
  return cikti;
}

export interface BulunanCift {
  /** Smaller id first. */
  a: Ad;
  b: Ad;
  /** The cleaned names are equal, or one begins with the other (whole words). */
  adBenzer: "ayni" | "iceriyor" | null;
  /** The typed labels (Gelir, Masraf, dosya rows with no müvekkil number) that fitted both, with the rows each has. */
  etiketler: { ad: string; sayi: number }[];
}

/**
 * The possible duplicate pairs among müvekkil records, from their names and from the labels typed on rows that carry no number. This is
 * the import report's list ("Olası çift müvekkil") and the Müvekkil birleştir list: both call this one function, so their numbers are
 * equal by construction. `etiketler` are the distinct labels as the import sees them (after the writing rules), with their row counts.
 */
export function ciftleriBul(muvekkiller: readonly { id: string; ad: string; digerAdlar?: readonly string[] }[], etiketler: readonly { ad: string; sayi: number }[]): BulunanCift[] {
  const harita = new Map<string, BulunanCift>();
  const al = (x: Ad, y: Ad): BulunanCift => {
    const [a, b] = x.id < y.id ? [x, y] : [y, x];
    const k = `${a.id}\u0000${b.id}`;
    let c = harita.get(k);
    if (!c) harita.set(k, (c = { a, b, adBenzer: null, etiketler: [] }));
    return c;
  };
  for (const [x, y] of adCiftleri(muvekkiller.map((m) => ({ id: m.id, ad: m.ad })))) al(x, y).adBenzer = temizAd(x.ad) === temizAd(y.ad) ? "ayni" : "iceriyor";
  const kismi = kismiIndeksiKur(muvekkiller.map((m) => ({ id: m.id, ad: m.ad, digerAdlar: [...(m.digerAdlar ?? [])] })));
  const tamAdlar = new Map<string, Set<string>>();
  for (const m of muvekkiller) for (const ad of [m.ad, ...(m.digerAdlar ?? [])]) if (ad !== "") tamAdlar.set(anahtar(ad), (tamAdlar.get(anahtar(ad)) ?? new Set()).add(m.id));
  for (const e of etiketler) {
    // a label that is exactly one müvekkil's name is tied, not offered
    if ((tamAdlar.get(anahtar(e.ad))?.size ?? 0) === 1) continue;
    for (const [x, y] of etiketAdayCiftleri(kismi(e.ad))) {
      const c = al(x, y);
      const var_ = c.etiketler.find((z) => z.ad === e.ad);
      if (var_) var_.sayi += e.sayi;
      else c.etiketler.push({ ad: e.ad, sayi: e.sayi });
    }
  }
  return [...harita.values()];
}
