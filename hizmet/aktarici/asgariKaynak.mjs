export const ASGARI_KAYNAK = "https://www.csgb.gov.tr/poco-pages/asgari-ucret/";
const sade = (s) =>
  s
    .replace(/<[^>]*>/g, " ")
    .replace(/&#(\d{1,6});/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
function gun(s) {
  const [d, m, y] = s.split("/");
  const iso = y + "-" + m + "-" + d;
  const parsed = new Date(iso + "T00:00:00Z");
  return Number.isFinite(+parsed) && parsed.toISOString().startsWith(iso) ? iso : null;
}
/** The Ministry repeats the same table for desktop and mobile. Agree on period, exact label, amount and unit or withhold the candidate. */
export function asgariOnerileri(html) {
  const baslik = /<h4\b[^>]*>([\s\S]*?)<\/h4>/gi;
  const adaylar = [];
  let previousHeadingEnd = 0;
  for (const h of html.matchAll(baslik)) {
    if (sade(h[1]) !== "ASGARİ ÜCRETİN NETİNİN HESABI (TL / AY)") continue;
    const tarihler = [
      ...sade(html.slice(Math.max(previousHeadingEnd, h.index - 2200), h.index)).matchAll(
        /\b(\d{2}\/\d{2}\/\d{4})\s*[-–]\s*(\d{2}\/\d{2}\/\d{4})\b/g,
      ),
    ];
    previousHeadingEnd = h.index + h[0].length;
    if (tarihler.length !== 1) return null;
    const a = gun(tarihler[0][1]),
      bitis = gun(tarihler[0][2]);
    if (!a || !bitis || bitis < a) return null;
    const block = html.slice(h.index + h[0].length).split(/<h[1-6]\b/i)[0];
    let found = false;
    for (const row of block.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
      const cells = [...row[1].matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)].map((c) => sade(c[1]));
      if (cells[0] !== "ASGARİ ÜCRET" || cells.length !== 2) continue;
      if (!/^(?:\d{1,3}(?:\.\d{3})+|\d+),\d{2}$/.test(cells[1])) return null;
      const b = Number(cells[1].replaceAll(".", "").replace(",", "."));
      if (b <= 0 || !Number.isSafeInteger(Math.round(b * 100))) return null;
      adaylar.push({
        tablo: "asgari-ucret",
        a,
        bitis,
        b,
        kaynak: "ÇSGB · " + ASGARI_KAYNAK,
        alinti: cells.join(" · ") + " TL / ay",
      });
      found = true;
    }
    if (!found) return null;
  }
  const periods = new Map();
  for (const row of adaylar) {
    const prior = periods.get(row.a);
    if (prior && (prior.b !== row.b || prior.bitis !== row.bitis)) return null;
    periods.set(row.a, row);
  }
  const sorted = [...periods.values()].sort((x, y) => x.a.localeCompare(y.a));
  if (!sorted.length || sorted.some((row, i) => i > 0 && sorted[i-1].bitis >= row.a)) return null;
  return sorted;
}
export async function asgariGetir(getir) {
  try {
    const yanit = await getir(ASGARI_KAYNAK, { signal: AbortSignal.timeout(10000), redirect: "error" });
    return yanit.status === 200 ? asgariOnerileri(await yanit.text()) : null;
  } catch {
    return null;
  }
}
