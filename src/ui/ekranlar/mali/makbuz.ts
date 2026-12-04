/** What "Makbuzdan oku" offers for the expense form (publish 1.24). The person picks and checks; keeping the file itself is the form's own tick (2.27). */
export function makbuzAlanlari(metin: string, bugun: string): { tutarlar: number[]; tarih: string } {
  const tutarlar = new Set<number>();
  // an amount carries two decimals, or the lira mark after a whole number
  for (const m of metin.matchAll(/(?<![\d.,/])(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{2})(?![\d.,])|(?=\s?(?:TL|TRY|₺)))/g)) {
    const kurus = Number((m[1] ?? "").replace(/\./g, "")) * 100 + Number(m[2] ?? 0);
    if (kurus > 0 && Number.isSafeInteger(kurus)) tutarlar.add(kurus);
  }
  let tarih = "";
  for (const m of metin.matchAll(/(?<!\d)(\d{2})[./](\d{2})[./](20\d{2})(?!\d)/g)) {
    const iso = `${m[3]}-${m[2]}-${m[1]}`;
    const t = new Date(`${iso}T00:00:00Z`);
    if (!Number.isNaN(t.getTime()) && t.toISOString().startsWith(iso) && iso <= bugun) {
      tarih = iso;
      break;
    }
  }
  return { tutarlar: [...tutarlar].sort((a, b) => b - a).slice(0, 8), tarih };
}
