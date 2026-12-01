/** One observation of "Taslağı gözden geçir", with the paragraph it names (1 is the first), or null when it names none. */
export interface Gozlem {
  satir: string;
  sira: number | null;
}

const SIRA = /(?:paragraf\w*|¶|madde|sıra)\s*[:#.]?\s*\(?(\d{1,3})\)?/i;

/** The observation lines of the answer, each with the paragraph number it names ("0" and no number mean none). The program only reads what the answer wrote. */
export function gozlemler(metin: string): Gozlem[] {
  return metin.split("\n").flatMap((h) => {
    const satir = h.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, "").trim();
    if (!satir) return [];
    const m = SIRA.exec(satir);
    const sira = m ? Number(m[1]) : null;
    return [{ satir, sira: sira && sira > 0 ? sira : null }];
  }).filter((g) => g.sira !== null);
}
