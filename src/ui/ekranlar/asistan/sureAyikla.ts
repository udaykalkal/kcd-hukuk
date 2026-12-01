/** One date the answer of "Tarih ve süreleri çıkar" names, with the line it stands in. */
export interface SureSatiri {
  /** As written, GG.AA.YYYY. */
  tarih: string;
  /** The line without its bullet. */
  satir: string;
}

const TARIH = /\b(\d{1,2})[./](\d{1,2})[./](\d{4})\b/;

/**
 * The dates of an answer, one per line that holds one. The program only lists what the answer wrote: the legal last day is
 * never computed here (the deadline form's own calculator does that, from the day of service and the kind of period).
 */
export function sureSatirlari(metin: string): SureSatiri[] {
  return metin.split("\n").flatMap((h) => {
    const satir = h.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, "").trim();
    const m = TARIH.exec(satir);
    if (!m) return [];
    const gun = Number(m[1]);
    const ay = Number(m[2]);
    if (gun < 1 || gun > 31 || ay < 1 || ay > 12) return [];
    return [{ tarih: `${String(gun).padStart(2, "0")}.${String(ay).padStart(2, "0")}.${m[3]}`, satir }];
  });
}
