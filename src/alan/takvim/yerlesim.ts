import type { TakvimOgesi } from "./ogeler";

const dk = (saat: string): number => Number(saat.slice(0, 2)) * 60 + Number(saat.slice(3, 5));

/** The hour rows of a week: 08 to 19 (the day ends at 20:00), widened when a timed item falls outside them. */
export function saatAraligi(ogeler: readonly TakvimOgesi[], varsayilan: { bas: number; son: number } = { bas: 8, son: 20 }): { bas: number; son: number } {
  let { bas, son } = varsayilan;
  for (const o of ogeler) {
    if (o.saat === undefined) continue;
    const b = dk(o.saat);
    bas = Math.min(bas, Math.floor(b / 60));
    son = Math.max(son, Math.min(24, Math.ceil((b + Math.max(o.sureDk, 30)) / 60)));
  }
  return { bas, son };
}

export interface Yerlesim {
  oge: TakvimOgesi;
  /** Minutes from midnight and how long it is drawn (never under 30). */
  baslangicDk: number;
  uzunlukDk: number;
  /** Side-by-side lane of the entry among those it overlaps, and how many lanes that group has. */
  serit: number;
  seritSayisi: number;
}

/** The timed entries of one day, each with the lane that keeps it from covering the ones it overlaps. */
export function gunYerlesimi(ogeler: readonly TakvimOgesi[]): Yerlesim[] {
  const liste = ogeler
    .filter((o) => o.saat !== undefined)
    .map((oge) => ({ oge, baslangicDk: dk(oge.saat ?? "00:00"), uzunlukDk: Math.max(oge.sureDk, 30) }))
    .sort((a, b) => a.baslangicDk - b.baslangicDk || a.oge.id.localeCompare(b.oge.id));
  const cikti: Yerlesim[] = [];
  let grup: Yerlesim[] = [];
  let grupSonu = -1;
  const kapat = () => {
    const n = grup.reduce((m, y) => Math.max(m, y.serit + 1), 0);
    for (const y of grup) cikti.push({ ...y, seritSayisi: n });
    grup = [];
  };
  const seritSonlari: number[] = [];
  for (const x of liste) {
    if (grup.length > 0 && x.baslangicDk >= grupSonu) {
      kapat();
      seritSonlari.length = 0;
    }
    let s = seritSonlari.findIndex((son) => son <= x.baslangicDk);
    if (s < 0) s = seritSonlari.length;
    seritSonlari[s] = x.baslangicDk + x.uzunlukDk;
    grup.push({ ...x, serit: s, seritSayisi: 1 });
    grupSonu = Math.max(grupSonu, x.baslangicDk + x.uzunlukDk);
  }
  if (grup.length > 0) kapat();
  return cikti;
}
