/**
 * The number of a paragraph in the paper's margin (20-UA-02): the paragraphs that carry words, counted from 1; an empty or blank
 * line has none. The same count is what "Git" of a review answer means by "paragraf 3", so the number the lawyer sees and the
 * number the answer names are one.
 */
export function paragrafNolari(paragraflar: readonly { id: string; metin: string }[]): { id: string; no: number }[] {
  const cikti: { id: string; no: number }[] = [];
  for (const p of paragraflar) if (p.metin.replace(/[\s\u00a0]+/g, "") !== "") cikti.push({ id: p.id, no: cikti.length + 1 });
  return cikti;
}
