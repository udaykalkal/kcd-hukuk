/**
 * The numbers of the lists this program writes into Word files (abstract lists named "KCD", see `disaAktar`), counted back
 * for reading. The office server has the same count (`hizmet/aktarici/drive.mjs`); the tests hold the two together.
 * Lists of any other kind get no prefix here.
 */
export function kcdSayaci(numaralama: string): (paragraf: string) => string {
  const soyut = new Map<string, { madde: boolean[]; bas: number[]; sonraki: number[] }>();
  for (const m of numaralama.matchAll(/<w:abstractNum\b[^>]*w:abstractNumId="(\d+)"[^>]*>([\s\S]*?)<\/w:abstractNum>/g)) {
    if (!m[2]!.includes('<w:name w:val="KCD"/>')) continue;
    const l = { madde: [] as boolean[], bas: [] as number[], sonraki: [] as number[] };
    for (const d of m[2]!.matchAll(/<w:lvl\b[^>]*w:ilvl="(\d)"[^>]*>([\s\S]*?)<\/w:lvl>/g)) {
      const g = Number(d[1]);
      l.madde[g] = /<w:numFmt w:val="bullet"\/>/.test(d[2]!);
      l.bas[g] = Number(/<w:start w:val="(\d+)"\/>/.exec(d[2]!)?.[1] ?? 1);
    }
    l.sonraki = [...l.bas];
    soyut.set(m[1]!, l);
  }
  const liste = new Map(Array.from(numaralama.matchAll(/<w:num\b[^>]*w:numId="(\d+)"[^>]*>\s*<w:abstractNumId w:val="(\d+)"\/>/g), (m) => [m[1]!, soyut.get(m[2]!)]));
  return (paragraf) => {
    const m = /<w:numPr>\s*<w:ilvl w:val="(\d)"\/>\s*<w:numId w:val="(\d+)"\/>/.exec(paragraf);
    const l = m ? liste.get(m[2]!) : undefined;
    const g = Number(m?.[1]);
    if (!l || l.bas[g] === undefined) return "";
    const sayi = l.sonraki[g]!;
    l.sonraki[g] = sayi + 1;
    for (let k = g + 1; k < l.bas.length; k++) l.sonraki[k] = l.bas[k]!;
    return l.madde[g] ? "•" : `${sayi}.`;
  };
}
