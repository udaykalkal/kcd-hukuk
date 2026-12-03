import type { eslesmemisListesi } from "../../../oturum/eslesmemisVeri";
import { eslesmemisSatiriYeniMi, gunuCoz } from "../../../oturum/temizBaslangic";

type EslesmemisSonucu = NonNullable<ReturnType<typeof eslesmemisListesi>>;
type EslesmemisTur = keyof EslesmemisSonucu["turler"];

const topla = (a: Record<string, number>, b: Record<string, number>): Record<string, number> => {
  const c = { ...a };
  for (const [k, v] of Object.entries(b)) c[k] = (c[k] ?? 0) + v;
  return c;
};

/**
 * The Eşleşmemiş list as the count of its button counts it: only the rows dated on or after the office's clean start date (2.22.1). The
 * count and the list used to follow two rules (the line said 3, the window held 4, or said none). Each group keeps its own rows, totals and
 * years; a group or a kind with nothing left is dropped. The older rows are one press away ("Eski kayıtlar").
 */
export function yalnizYeniler(l: EslesmemisSonucu, baslangic: string): EslesmemisSonucu {
  const turler: EslesmemisSonucu["turler"] = {};
  for (const t of Object.keys(l.turler) as EslesmemisTur[]) {
    const v = l.turler[t];
    if (!v) continue;
    const gruplar = v.gruplar.flatMap((g) => {
      const satirlar = g.satirlar.filter((r) => eslesmemisSatiriYeniMi(r, baslangic));
      if (satirlar.length === 0) return [];
      const toplam = satirlar.reduce((a, r) => topla(a, r.tutar), {} as Record<string, number>);
      const avans = satirlar.reduce((a, r) => (r.avans ? topla(a, r.avans) : a), {} as Record<string, number>);
      const yillar = [...new Set(satirlar.map((r) => (gunuCoz(r.tarih) !== "" ? gunuCoz(r.tarih).slice(0, 4) : (r.donem ?? "").slice(0, 4))).filter(Boolean))].sort();
      return [{ ...g, satirlar, satir: satirlar.length, toplam, ...(Object.keys(avans).length > 0 ? { avans } : {}), yillar: yillar.length > 0 ? yillar : g.yillar }];
    });
    if (gruplar.length === 0) continue;
    turler[t] = { ...v, gruplar, satir: gruplar.reduce((n, g) => n + g.satir, 0), toplam: gruplar.reduce((a, g) => topla(a, g.toplam), {} as Record<string, number>) };
  }
  return { ...l, turler, toplamSatir: Object.values(turler).reduce((n, v) => n + (v?.satir ?? 0), 0) };
}
