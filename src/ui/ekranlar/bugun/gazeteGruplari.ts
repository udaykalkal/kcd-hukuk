import type { GazeteMadde } from "../../../servis/gazete";

/** A run of the day's titles from one court, drawn as one line that opens on a press. */
export type GazeteOgesi = { tur: "madde"; madde: GazeteMadde } | { tur: "grup"; kimlik: string; ad: string; sayi: number; maddeler: GazeteMadde[] };

/** The court's own name for the type the gazette service gives its decisions. */
const KURUM: Record<string, string> = { "AYM kararı": "Anayasa Mahkemesi", Yargıtay: "Yargıtay", Danıştay: "Danıştay", "Uyuşmazlık Mahkemesi": "Uyuşmazlık Mahkemesi" };

/**
 * Decisions of one court on one day (two or more) become one group, "Anayasa Mahkemesi · 7 karar"; everything else stays a row.
 * The order of the day is kept: a group stands where its first decision stood.
 */
export function gazeteGrupla(maddeler: readonly GazeteMadde[]): GazeteOgesi[] {
  const sayac = new Map<string, number>();
  for (const m of maddeler) if (m.bolum === "Yargı" && KURUM[m.tur]) sayac.set(m.tur, (sayac.get(m.tur) ?? 0) + 1);
  const cikti: GazeteOgesi[] = [];
  const grup = new Map<string, Extract<GazeteOgesi, { tur: "grup" }>>();
  for (const m of maddeler) {
    const kurum = m.bolum === "Yargı" ? KURUM[m.tur] : undefined;
    if (!kurum || (sayac.get(m.tur) ?? 0) < 2) {
      cikti.push({ tur: "madde", madde: m });
      continue;
    }
    let g = grup.get(m.tur);
    if (!g) {
      g = { tur: "grup", kimlik: m.tur, ad: kurum, sayi: 0, maddeler: [] };
      grup.set(m.tur, g);
      cikti.push(g);
    }
    g.maddeler.push(m);
    g.sayi += 1;
  }
  return cikti;
}
