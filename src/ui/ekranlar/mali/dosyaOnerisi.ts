import { esasAnahtari, mahkemeAnahtari } from "../../../alan/uyap/sorgular";

/** How well a record's words fit a file: "tam" (its court and esas no are both in the words), "esas" (the esas no only), "yok". */
export type Uyum = "tam" | "esas" | "yok";

/** A file as the picker sees it. */
export interface AdayDosya {
  merci: string;
  esas: string;
}

/**
 * Whether the words of a masraf or tahsilat record ("Konya 3. İcra Müdürlüğü 2026/10435 Esas · Tebligat masrafı") name this file: the esas
 * no compared folded (2026/10435 = 2026-10435 E.), the court compared folded and found inside the words.
 */
export function dosyaUyumu(aciklama: string, d: AdayDosya): Uyum {
  const esas = esasAnahtari(d.esas);
  if (esas === "" || esas !== esasAnahtari(aciklama)) return "yok";
  const mahkeme = mahkemeAnahtari(d.merci);
  return mahkeme !== "" && ` ${mahkemeAnahtari(aciklama)} `.includes(` ${mahkeme} `) ? "tam" : "esas";
}

/** The files with the ones that fit the record's words first (court and esas, then esas only); the office's own order inside a rank. */
export function uyumaGoreSirala<T extends AdayDosya>(aciklama: string, dosyalar: readonly T[]): { dosya: T; uyum: Uyum }[] {
  const sira: Record<Uyum, number> = { tam: 0, esas: 1, yok: 2 };
  return dosyalar
    .map((dosya, i) => ({ dosya, i, uyum: dosyaUyumu(aciklama, dosya) }))
    .sort((a, b) => sira[a.uyum] - sira[b.uyum] || a.i - b.i)
    .map(({ dosya, uyum }) => ({ dosya, uyum }));
}
