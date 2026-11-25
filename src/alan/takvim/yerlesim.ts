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
  /** Side-by-side lane of the entry among those it overlaps (0 or 1), and how many lanes (1 or 2) are drawn for that group. */
  serit: number;
  seritSayisi: number;
  /** True when the group has more entries than the two lanes show: a "+N" chip sits at its right edge. */
  tasmali: boolean;
}

/** The entries of a group that do not fit the two lanes, folded into one "+N" chip at the hour of the first of them. */
export interface Tasan {
  baslangicDk: number;
  ogeler: TakvimOgesi[];
}

/** Most entries drawn side by side; any further overlapping entry is folded into the "+N" chip. */
export const EN_COK_SERIT = 2;

/** The timed entries of one day: each with the lane (at most two) that keeps it from covering the ones it overlaps, and the entries folded into "+N". */
export function gunYerlesimi(ogeler: readonly TakvimOgesi[]): { yerli: Yerlesim[]; tasan: Tasan[] } {
  const liste = ogeler
    .filter((o) => o.saat !== undefined)
    .map((oge) => ({ oge, baslangicDk: dk(oge.saat ?? "00:00"), uzunlukDk: Math.max(oge.sureDk, 30) }))
    .sort((a, b) => a.baslangicDk - b.baslangicDk || a.oge.id.localeCompare(b.oge.id));
  const yerli: Yerlesim[] = [];
  const tasan: Tasan[] = [];
  let grup: { oge: TakvimOgesi; baslangicDk: number; uzunlukDk: number; serit: number }[] = [];
  let grupSonu = -1;
  const kapat = () => {
    const sigan = grup.filter((y) => y.serit < EN_COK_SERIT);
    const fazla = grup.filter((y) => y.serit >= EN_COK_SERIT);
    const n = sigan.reduce((m, y) => Math.max(m, y.serit + 1), 0);
    for (const y of sigan) yerli.push({ ...y, seritSayisi: n, tasmali: fazla.length > 0 });
    const ilk = fazla[0];
    if (ilk) tasan.push({ baslangicDk: ilk.baslangicDk, ogeler: fazla.map((y) => y.oge) });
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
    grup.push({ ...x, serit: s });
    grupSonu = Math.max(grupSonu, x.baslangicDk + x.uzunlukDk);
  }
  if (grup.length > 0) kapat();
  return { yerli, tasan };
}
