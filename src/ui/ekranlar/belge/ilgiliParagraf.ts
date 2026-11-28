const kucult = (s: string) => s.toLocaleLowerCase("tr");

/**
 * The paragraphs of a decision that carry the search words: a word counts by its first five letters (Turkish endings), and
 * with two or more words a paragraph needs two of them.
 */
export function ilgiliParagraflar(metin: string, sorgu: string): { metin: string; ilgili: boolean }[] {
  const kokler = [...new Set(kucult(sorgu).split(/[^\p{L}\d]+/u).filter((x) => x.length >= 4).map((x) => x.slice(0, 5)))];
  const gerek = Math.min(2, kokler.length);
  return metin.split("\n").map((p) => {
    const k = kucult(p);
    return { metin: p, ilgili: gerek > 0 && kokler.filter((x) => k.includes(x)).length >= gerek };
  });
}
