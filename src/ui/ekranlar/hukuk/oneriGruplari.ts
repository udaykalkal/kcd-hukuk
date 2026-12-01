import type { OneriSatiri } from "../../../servis/resmiOran";

/** The proposals of one official table, waiting together for one yes. */
export interface OneriGrubu {
  tablo: string;
  baslik: string;
  satirlar: OneriSatiri[];
  /** The source the rows say they come from (the first one's), shown beside the yes. */
  kaynak: string;
}

/** Groups the proposals by table, in the order the first row of each appeared. `baslikBul` names a table ("Ticari avans faizi"). */
export function oneriGrupla(satirlar: readonly OneriSatiri[], baslikBul: (tablo: string) => string): OneriGrubu[] {
  const gruplar = new Map<string, OneriGrubu>();
  for (const s of satirlar) {
    const g = gruplar.get(s.girdi.tablo) ?? { tablo: s.girdi.tablo, baslik: baslikBul(s.girdi.tablo), satirlar: [], kaynak: s.girdi.kaynak };
    g.satirlar.push(s);
    gruplar.set(s.girdi.tablo, g);
  }
  return [...gruplar.values()];
}
